param(
  [switch]$RemoveData = $false
)
$ErrorActionPreference = "Stop"
$userBin = Join-Path $env:LOCALAPPDATA "ORBIT\bin"
$startMenuLnk = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\ORBIT.lnk"

if (Test-Path $startMenuLnk) {
  Remove-Item -Force $startMenuLnk
  Write-Output "Removed Start Menu shortcut."
}
if (Test-Path $userBin) {
  Remove-Item -Recurse -Force $userBin
  Write-Output "Removed ORBIT CLI shim directory: $userBin"
}

$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($currentPath -and $currentPath -like "*$userBin*") {
  $parts = $currentPath.Split(';') | Where-Object { $_ -and $_ -ne $userBin }
  [Environment]::SetEnvironmentVariable("Path", ($parts -join ';'), "User")
  Write-Output "Cleaned user PATH."
}

if ($RemoveData) {
  $dataDir = Join-Path $env:LOCALAPPDATA "ORBIT"
  if (Test-Path $dataDir) {
    Remove-Item -Recurse -Force $dataDir
    Write-Output "Removed ORBIT local database and backups: $dataDir"
  }
} else {
  Write-Output "Preserved ORBIT backups and database at $env:LOCALAPPDATA\ORBIT (pass -RemoveData to delete)."
}
Write-Output "Existing AI agent configurations were NOT modified."
