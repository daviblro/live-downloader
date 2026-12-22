# Installs 1.5.0, upgrades it, and checks that the renamed app replaced it.
# Changes the current user's installed apps, so it runs only on GitHub runners.
param([string]$OldInstaller, [string]$NewInstaller)
if (-not $env:GITHUB_ACTIONS) { throw "This check runs only on GitHub Actions." }
$ErrorActionPreference = "Stop"

$uninstall = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall"
$vendor = "HKCU:\Software\livedownloader"
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
$programs = [Environment]::GetFolderPath("Programs")
$folder = "$env:LOCALAPPDATA\Live Downloader"
$app = "$folder\live-downloader.exe"
$marker = "$folder\Live Downloader\data\marker.txt"

function Show-State {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $bounds = [Windows.Forms.Screen]::PrimaryScreen.Bounds
  $image = [Drawing.Bitmap]::new($bounds.Width, $bounds.Height)
  [Drawing.Graphics]::FromImage($image).CopyFromScreen(0, 0, 0, 0, $bounds.Size)
  $image.Save("$PWD\upgrade-failure.png")
  Get-Process | Where-Object MainWindowTitle | Format-Table Id, ProcessName, MainWindowTitle | Out-Host
  Get-ChildItem $uninstall | ForEach-Object { Write-Host "entry: $($_.PSChildName)" }
  Get-ChildItem $folder, "$env:LOCALAPPDATA\SimpleStreamRec" -ErrorAction SilentlyContinue |
    Format-Table LastWriteTime, Length, FullName | Out-Host
}

function Install($installer, $arguments) {
  Write-Host "running: $(Split-Path $installer -Leaf) $arguments"
  $process = Start-Process $installer $arguments -PassThru
  if (-not $process.WaitForExit(90000)) {
    Show-State
    throw "$installer did not finish."
  }
  if ($process.ExitCode -ne 0) { throw "$installer failed: $($process.ExitCode)" }
}

function Assert($what, $condition) {
  if (-not $condition) { throw "Failed: $what" }
  Write-Host "ok: $what"
}

foreach ($oldName in "Live Downloader", "DB Live Downloader") {
  Write-Host "Upgrading from $oldName"
  Install $OldInstaller "/S"
  if ($oldName -ne "Live Downloader") {
    # No release has this name, so give the installed app its entries.
    Rename-Item "$uninstall\Live Downloader" $oldName
    Rename-Item "$vendor\Live Downloader" $oldName
    Rename-Item "$programs\Live Downloader.lnk" "$oldName.lnk"
  }
  Assert "the old version is installed" (Test-Path "$uninstall\$oldName")
  New-Item -ItemType Directory (Split-Path $marker) -Force | Out-Null
  Set-Content $marker "keep"
  if (-not (Test-Path $run)) { New-Item $run | Out-Null }
  Set-ItemProperty $run $oldName "$app --background"

  # The flags used by the in-app updater, without restarting the app.
  Install $NewInstaller "/P /UPDATE"
  $entry = Get-ItemProperty "$uninstall\SimpleStreamRec"
  Assert "the update stays in the same folder" ($entry.InstallLocation -eq "`"$folder`"")
  Assert "no second folder is left" (-not (Test-Path "$env:LOCALAPPDATA\SimpleStreamRec"))
  Assert "the old entry is gone" (-not (Test-Path "$uninstall\$oldName"))
  Assert "the Start menu shortcut is renamed" (
    (Test-Path "$programs\SimpleStreamRec.lnk") -and -not (Test-Path "$programs\$oldName.lnk"))
  Assert "user data is kept" (Test-Path $marker)

  # The first start on a fresh machine can take more than 30 seconds.
  $process = Start-Process $app "--background" -PassThru
  for ($i = 0; $i -lt 90 -and (Get-Item $run).GetValue($oldName); $i++) { Start-Sleep 1 }
  Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
  Assert "the startup entry is renamed" (
    (Get-Item $run).GetValue("SimpleStreamRec") -and -not (Get-Item $run).GetValue($oldName))

  Install "$folder\uninstall.exe" "/S _?=$folder"
  Assert "uninstalling removes the app" (
    -not (Test-Path "$uninstall\SimpleStreamRec") -and -not (Test-Path $app))
  Assert "uninstalling keeps user data" (Test-Path $marker)
}
