# Temporary: finds out why the installer hangs on the machine that built it.
$ErrorActionPreference = "Continue"
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Win {
  delegate bool Cb(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(Cb c, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h, Cb c, IntPtr p);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int InternalGetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, StringBuilder l, uint f, uint t, out IntPtr r);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr h);
  static string D(IntPtr h, string pad) { uint p; GetWindowThreadProcessId(h, out p); var c = new StringBuilder(99); GetClassName(h, c, 99); var t = new StringBuilder(400); InternalGetWindowText(h, t, 400);
    if (t.Length == 0) { IntPtr r; SendMessageTimeout(h, 0x0D, (IntPtr)400, t, 2, 300, out r); }
    return pad + "pid " + p + " " + c + " vis=" + IsWindowVisible(h) + " hung=" + IsHungAppWindow(h) + " '" + t.ToString().Replace("\n", "|") + "'"; }
  public static List<string> All(uint only) { var o = new List<string>(); EnumWindows((h, x) => { uint p; GetWindowThreadProcessId(h, out p);
    if (p == only) { o.Add(D(h, "")); EnumChildWindows(h, (k, y) => { o.Add(D(k, "   ")); return true; }, IntPtr.Zero); } else if (IsHungAppWindow(h) || IsWindowVisible(h)) o.Add(D(h, "other ")); return true; }, IntPtr.Zero); return o; }
}
"@
$un = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall"
$shot = 0
function State($id) {
  $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $i = [Drawing.Bitmap]::new($b.Width, $b.Height)
  [Drawing.Graphics]::FromImage($i).CopyFromScreen(0, 0, 0, 0, $b.Size); $script:shot++; $i.Save("$PWD\diag-$shot.png")
  [Win]::All($id) | ForEach-Object { Write-Host $_ }
  Get-ChildItem $un | ForEach-Object { Write-Host "entry: $($_.PSChildName)" }
  Get-ChildItem "$env:LOCALAPPDATA\Live Downloader", "$env:LOCALAPPDATA\SimpleStreamRec" -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "$($_.LastWriteTime.ToString('HH:mm:ss')) $($_.Length) $($_.FullName)" }
  Get-CimInstance Win32_Process -Filter "ParentProcessId=$id" | ForEach-Object { Write-Host "child: $($_.CommandLine)" }
  (Get-Process -Id $id).Threads | ForEach-Object { Write-Host "thread $($_.Id) $($_.ThreadState) $($_.WaitReason) cpu $($_.TotalProcessorTime)" }
}
Write-Host "PATH-like env: TEMP=$env:TEMP"
Write-Host "Run key exists: $(Test-Path HKCU:\Software\Microsoft\Windows\CurrentVersion\Run)"
$ErrorActionPreference = "Stop"

# The original check, unchanged except for reporting a stuck installer.
$uninstall = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall"
$vendor = "HKCU:\Software\livedownloader"
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
$programs = [Environment]::GetFolderPath("Programs")
$folder = "$env:LOCALAPPDATA\Live Downloader"
$app = "$folder\live-downloader.exe"
$marker = "$folder\Live Downloader\data\marker.txt"
function Install($installer, $arguments) {
  $process = Start-Process $installer $arguments -PassThru
  if (-not $process.WaitForExit(60000)) { Write-Host "HUNG $(Get-Date -Format HH:mm:ss)"; State $process.Id; Start-Sleep 20; State $process.Id; throw "$installer did not finish." }
  if ($process.ExitCode -ne 0) { throw "$installer failed: $($process.ExitCode)" }
}
function Assert($what, $condition) {
  if (-not $condition) { throw "Failed: $what" }
  Write-Host "ok: $what"
}

gh release download v1.5.0 --pattern "*-setup.exe" --dir old-release
$oldInstaller = (Get-Item old-release/*-setup.exe).FullName
$newInstaller = (Get-Item src-tauri/target/release/bundle/nsis/SimpleStreamRec_*_x64-setup.exe).FullName

foreach ($oldName in "Live Downloader", "DB Live Downloader") {
  Write-Host "Upgrading from $oldName"
  Install $oldInstaller "/S"
  if ($oldName -ne "Live Downloader") {
    # No release has this name, so give the installed app its entries.
    Rename-Item "$uninstall\Live Downloader" $oldName
    Rename-Item "$vendor\Live Downloader" $oldName
    Rename-Item "$programs\Live Downloader.lnk" "$oldName.lnk"
  }
  Assert "the old version is installed" (Test-Path "$uninstall\$oldName")
  New-Item -ItemType Directory (Split-Path $marker) -Force | Out-Null
  Set-Content $marker "keep"
  Set-ItemProperty $run $oldName "$app --background"

  # The flags used by the in-app updater, without restarting the app.
  Install $newInstaller "/P /UPDATE"
  $entry = Get-ItemProperty "$uninstall\SimpleStreamRec"
  Assert "the update stays in the same folder" ($entry.InstallLocation -eq "`"$folder`"")
  Assert "no second folder is left" (-not (Test-Path "$env:LOCALAPPDATA\SimpleStreamRec"))
  Assert "the old entry is gone" (-not (Test-Path "$uninstall\$oldName"))
  Assert "the Start menu shortcut is renamed" (
    (Test-Path "$programs\SimpleStreamRec.lnk") -and
    -not (Test-Path "$programs\$oldName.lnk"))
  Assert "user data is kept" (Test-Path $marker)

  $process = Start-Process $app "--background" -PassThru
  for ($i = 0; $i -lt 30 -and (Get-Item $run).GetValue($oldName); $i++) { Start-Sleep 1 }
  Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
  Assert "the startup entry is renamed" (
    (Get-Item $run).GetValue("SimpleStreamRec") -and
    -not (Get-Item $run).GetValue($oldName))

  Install "$folder\uninstall.exe" "/S _?=$folder"
  Assert "uninstalling removes the app" (
    -not (Test-Path "$uninstall\SimpleStreamRec") -and -not (Test-Path $app))
  Assert "uninstalling keeps user data" (Test-Path $marker)
}
