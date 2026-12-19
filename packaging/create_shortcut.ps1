$ErrorActionPreference = "Stop"
$orbitRoot = Split-Path -Parent $PSScriptRoot
$exePath = Join-Path $orbitRoot "Orbit.exe"
$wsh = New-Object -ComObject WScript.Shell
$targets = @(
  (Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Orbit.lnk"),
  (Join-Path ([Environment]::GetFolderPath("Desktop")) "Orbit.lnk")
)
foreach ($lnkPath in $targets) {
  $shortcut = $wsh.CreateShortcut($lnkPath)
  $shortcut.TargetPath = $exePath
  $shortcut.WorkingDirectory = $orbitRoot
  $shortcut.Description = "Orbit"
  $shortcut.IconLocation = "$exePath,0"
  $shortcut.Save()
}
Write-Output "Orbit.exe kisayollari guncellendi."
