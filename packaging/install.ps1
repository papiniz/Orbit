param(
  [switch]$CreateShortcut = $true
)
$ErrorActionPreference = "Stop"
$orbitRoot = Split-Path -Parent $PSScriptRoot
$userBin = Join-Path $env:LOCALAPPDATA "ORBIT\bin"
New-Item -ItemType Directory -Force -Path $userBin | Out-Null

$shimContent = "@echo off`r`nnode `"$orbitRoot\bin\orbit.mjs`" %*`r`n"
Set-Content -Path (Join-Path $userBin "orbit.cmd") -Value $shimContent -Encoding ASCII

$currentPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($currentPath -notlike "*$userBin*") {
  [Environment]::SetEnvironmentVariable("Path", "$currentPath;$userBin", "User")
  Write-Output "Added $userBin to user PATH (restart terminal to use 'orbit' directly)."
}

node "$orbitRoot\bin\orbit.mjs" setup

if ($CreateShortcut) {
  $wsh = New-Object -ComObject WScript.Shell
  $startMenu = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
  $shortcut = $wsh.CreateShortcut((Join-Path $startMenu "ORBIT.lnk"))
  $shortcut.TargetPath = "node"
  $shortcut.Arguments = "`"$orbitRoot\apps\desktop\launch.mjs`""
  $shortcut.WorkingDirectory = $orbitRoot
  $shortcut.Description = "ORBIT Universal AI Agent Infrastructure"
  $shortcut.Save()
  Write-Output "Created Start Menu shortcut: ORBIT.lnk"
}
Write-Output "ORBIT user-level installation complete (no administrator rights required)."
