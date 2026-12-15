# Puts a "סריקת BURGERS.IL" shortcut on the desktop that opens scripts/scan-gui.ps1 (no console window).
$gui = Join-Path $PSScriptRoot "scan-gui.ps1"
$link = Join-Path ([Environment]::GetFolderPath("Desktop")) "סריקת BURGERS.IL.lnk"
$shell = New-Object -ComObject WScript.Shell
$s = $shell.CreateShortcut($link)
$s.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$s.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$gui`""
$s.WorkingDirectory = Split-Path -Parent $PSScriptRoot
$s.IconLocation = "$env:SystemRoot\System32\shell32.dll,238"
$s.Description = "סורק את האינסטגרם של burgers.il ומעלה סרטונים חדשים לאתר"
$s.Save()
Write-Output "shortcut: $link"
