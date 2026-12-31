param(
  [string]$AppUrl = "https://amapchiba-png.github.io/melosync/"
)

$ErrorActionPreference = "Stop"

# Find Edge or Chrome executable for standalone --app window mode
$candidates = @(
  "$env:ProgramFiles (x86)\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles (x86)\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)

$browserExe = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browserExe) {
  Write-Error "Microsoft Edge または Google Chrome が見つかりませんでした。"
  exit 1
}

# Copy icon to persistent AppData location so shortcut icon never breaks
$appDataDir = Join-Path $env:LOCALAPPDATA "MeloSync"
New-Item -ItemType Directory -Path $appDataDir -Force | Out-Null
$sourceIcon = Join-Path $PSScriptRoot "melosync.ico"
$destIcon = Join-Path $appDataDir "melosync.ico"
if (Test-Path $sourceIcon) {
  Copy-Item -Path $sourceIcon -Destination $destIcon -Force
}

$wsh = New-Object -ComObject WScript.Shell

function New-AppShortcut([string]$ShortcutPath) {
  $shortcut = $wsh.CreateShortcut($ShortcutPath)
  $shortcut.TargetPath = $browserExe
  $shortcut.Arguments = "--app=$AppUrl"
  $shortcut.Description = "MeloSync — クラウド音楽プレイヤー"
  if (Test-Path $destIcon) {
    $shortcut.IconLocation = "$destIcon,0"
  }
  $shortcut.Save()
}

# Desktop shortcut (works even with OneDrive Desktop redirection)
$desktopDir = [Environment]::GetFolderPath("Desktop")
$desktopShortcut = Join-Path $desktopDir "MeloSync.lnk"
New-AppShortcut $desktopShortcut

# Start Menu shortcut
$startMenuDir = Join-Path ([Environment]::GetFolderPath("Programs")) "MeloSync"
New-Item -ItemType Directory -Path $startMenuDir -Force | Out-Null
$startMenuShortcut = Join-Path $startMenuDir "MeloSync.lnk"
New-AppShortcut $startMenuShortcut

Write-Output "OK: Desktop shortcut created at $desktopShortcut"
Write-Output "OK: Start Menu shortcut created at $startMenuShortcut"
Write-Output "OK: Launcher uses $browserExe --app=$AppUrl"
