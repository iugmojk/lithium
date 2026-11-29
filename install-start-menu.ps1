$ErrorActionPreference = "Stop"

$projectDirectory = Split-Path -Parent $MyInvocation.MyCommand.Path
$launcherPath = Join-Path $projectDirectory "launch.vbs"
$iconPath = Join-Path $projectDirectory "public\app-icon.ico"
$localIconPath = Join-Path $projectDirectory "local-icons\app-icon.ico"
if (Test-Path -LiteralPath $localIconPath -PathType Leaf) {
    $iconPath = $localIconPath
}
$programsDirectory = Join-Path ([Environment]::GetFolderPath("StartMenu")) "Programs"
$shortcutPath = Join-Path $programsDirectory "Kraken GIF Optimizer.lnk"
$wscriptPath = Join-Path $env:WINDIR "System32\wscript.exe"

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = $wscriptPath
$shortcut.Arguments = '"' + $launcherPath + '"'
$shortcut.WorkingDirectory = $projectDirectory
$shortcut.Description = "Convertir des videos en GIF pour NZXT Kraken"
$shortcut.IconLocation = $iconPath + ",0"
$shortcut.Save()

Write-Output $shortcutPath
