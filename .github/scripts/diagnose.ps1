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
$attempt = [int]$args[0]
$cdb = "${env:ProgramFiles(x86)}\Windows Kits\10\Debuggers\x86\cdb.exe", "${env:ProgramFiles(x86)}\Windows Kits\10\Debuggers\x64\cdb.exe"
function Inspect($p) {
  Write-Host "responding $($p.Responding) cpu $($p.CPU)"
  State $p.Id
  $tool = $cdb[[int]($p.ProcessName -like "live-*")]
  if (Test-Path $tool) { & $tool -p $p.Id -c "~*k 30; qd" 2>&1 | Out-String | Write-Host } else { Write-Host "no cdb" }
}
$results = [Collections.Generic.List[string]]::new()
function Test-Installer($label, $exe, $arguments) {
  $t = Get-Date; $p = Start-Process $exe $arguments -PassThru
  $ok = $p.WaitForExit(60000)
  $s = [int]((Get-Date) - $t).TotalSeconds
  $results.Add("RESULT $label $(if ($ok) { "ok exit $($p.ExitCode)" } else { "HUNG" }) ${s}s"); Write-Host $results[-1]
  if (-not $ok) { Inspect $p; $late = $p.WaitForExit(60000); Write-Host "RESULT $label finished after another minute: $late"; if (-not $late) { Stop-Process -Id $p.Id -Force } }
}
gh release download v1.5.0 --pattern "*-setup.exe" --dir old-release
$old = (Get-Item old-release/*.exe).FullName; $new = (Get-Item src-tauri/target/release/bundle/nsis/*-setup.exe).FullName
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"; $folder = "$env:LOCALAPPDATA\Live Downloader"; $app = "$folder\live-downloader.exe"
if (-not (Test-Path $run)) { New-Item $run | Out-Null }
function Test-App($label, $name) {
  $t = Get-Date; $p = Start-Process $app "--background" -PassThru
  for ($i = 0; $i -lt 60 -and -not $p.HasExited -and (Get-Item $run).GetValue($name) ; $i++) { Start-Sleep 1 }
  $left = (Get-Item $run).GetValue($name); $s = [int]((Get-Date) - $t).TotalSeconds
  $results.Add("RESULT $label $(if ($left) { "NOT RENAMED exited=$($p.HasExited) code=$($p.ExitCode)" } else { "ok" }) ${s}s"); Write-Host $results[-1]
  if ($left -and -not $p.HasExited) { Inspect $p }
  Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
}
for ($n = 1; $n -le 6; $n++) {
  Write-Host "=== round $n $(Get-Date -Format HH:mm:ss)"
  Test-Installer "old-silent" $old "/S"
  if ($attempt % 2 -or $n -gt 1) { Test-Installer "old-passive" $old "/P /UPDATE" }
  Set-ItemProperty $run "Live Downloader" "$app --background"
  Test-Installer "new-passive" $new "/P /UPDATE"
  Test-App "new-app" "Live Downloader"
  Test-Installer "uninstall" "$folder\uninstall.exe" "/S _?=$folder"
}
Write-Host "=== summary"; $results | Group-Object { ($_ -replace ' \d+s$', '') } | ForEach-Object { Write-Host "SUMMARY $($_.Count) x $($_.Name)" }
exit 0
