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
function Test-Installer($label, $exe, $arguments) {
  Write-Host "=== $label $(Get-Date -Format HH:mm:ss)"
  $p = Start-Process $exe $arguments -PassThru
  if ($p.WaitForExit(45000)) { Write-Host "finished, exit $($p.ExitCode), $(Get-Date -Format HH:mm:ss)" }
  else { Write-Host "HUNG"; State $p.Id; Stop-Process -Id $p.Id -Force }
}
gh release download v1.5.0 --pattern "*-setup.exe" --dir old-release
$old = (Get-Item old-release/*.exe).FullName; $new = (Get-Item src-tauri/target/release/bundle/nsis/*-setup.exe).FullName
Get-Item HKCU:\Software\Microsoft\Windows\CurrentVersion\Run | Out-Host
Write-Host "PATH-like env: TEMP=$env:TEMP"
Test-Installer "1.5.0 silent" $old "/S"
Test-Installer "1.5.0 passive" $old "/P /UPDATE"
Test-Installer "1.6.0 passive over 1.5.0" $new "/P /UPDATE"
Copy-Item $new "$env:TEMP\copy-setup.exe"
Test-Installer "1.6.0 passive from TEMP" "$env:TEMP\copy-setup.exe" "/P /UPDATE"
Get-Process vctip, mspdbsrv, cargo, node -ErrorAction SilentlyContinue | Stop-Process -Force
Test-Installer "1.6.0 passive after stopping build tools" $new "/P /UPDATE"
exit 0
