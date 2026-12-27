# One-button window: "סרוק עכשיו" runs scripts/auto-update-local.sh (find new @burgers.il videos, cut
# their teasers, publish them) and shows what happens. Opened by the desktop shortcut "סריקת BURGERS.IL"
# (scripts/install-scan-shortcut.ps1). Windows PowerShell 5.1 needs this file saved as UTF-8 with BOM.
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$repo = Split-Path -Parent $PSScriptRoot
$work = Join-Path $env:USERPROFILE "burgers-work"
$bash = @("$env:ProgramFiles\Git\bin\bash.exe", "${env:ProgramFiles(x86)}\Git\bin\bash.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$site = "https://dor2500.github.io/burgers-il/"
$logFile = Join-Path $env:TEMP "burgers-scan-now.log"

$dark = [System.Drawing.Color]::FromArgb(17, 24, 39)
$panel = [System.Drawing.Color]::FromArgb(28, 37, 55)
$ember = [System.Drawing.Color]::FromArgb(249, 115, 22)
$text = [System.Drawing.Color]::FromArgb(241, 245, 249)
$muted = [System.Drawing.Color]::FromArgb(148, 163, 184)

$form = New-Object System.Windows.Forms.Form
$form.Text = "סריקת BURGERS.IL"
$form.Size = New-Object System.Drawing.Size(560, 520)
$form.MinimumSize = New-Object System.Drawing.Size(420, 400)
$form.StartPosition = "CenterScreen"
$form.BackColor = $dark
$form.RightToLeft = "Yes"
$form.RightToLeftLayout = $true
$form.Font = New-Object System.Drawing.Font("Segoe UI", 11)

$title = New-Object System.Windows.Forms.Label
$title.Text = "🍔 סריקת סרטונים חדשים"
$title.ForeColor = $text
$title.Font = New-Object System.Drawing.Font("Segoe UI", 17, [System.Drawing.FontStyle]::Bold)
$title.AutoSize = $true
$title.Location = New-Object System.Drawing.Point(20, 16)
$form.Controls.Add($title)

$sub = New-Object System.Windows.Forms.Label
$sub.Text = "בודק באינסטגרם של burgers.il, מכין טיזרים לסרטונים החדשים ומעלה אותם לאתר."
$sub.ForeColor = $muted
$sub.AutoSize = $false
$sub.Size = New-Object System.Drawing.Size(505, 44)
$sub.Location = New-Object System.Drawing.Point(20, 58)
$sub.Anchor = "Top, Left, Right"
$form.Controls.Add($sub)

$button = New-Object System.Windows.Forms.Button
$button.Text = "סרוק עכשיו"
$button.Font = New-Object System.Drawing.Font("Segoe UI", 15, [System.Drawing.FontStyle]::Bold)
$button.Size = New-Object System.Drawing.Size(505, 62)
$button.Location = New-Object System.Drawing.Point(20, 108)
$button.Anchor = "Top, Left, Right"
$button.FlatStyle = "Flat"
$button.FlatAppearance.BorderSize = 0
$button.BackColor = $ember
$button.ForeColor = [System.Drawing.Color]::FromArgb(26, 15, 0)
$button.Cursor = "Hand"
$form.Controls.Add($button)

$status = New-Object System.Windows.Forms.Label
$status.Text = "מוכן."
$status.ForeColor = $text
$status.Font = New-Object System.Drawing.Font("Segoe UI", 12, [System.Drawing.FontStyle]::Bold)
$status.AutoSize = $false
$status.Size = New-Object System.Drawing.Size(505, 52)
$status.Location = New-Object System.Drawing.Point(20, 180)
$status.Anchor = "Top, Left, Right"
$form.Controls.Add($status)

$log = New-Object System.Windows.Forms.TextBox
$log.Multiline = $true
$log.ReadOnly = $true
$log.ScrollBars = "Vertical"
$log.RightToLeft = "No"
$log.BackColor = $panel
$log.ForeColor = $muted
$log.BorderStyle = "None"
$log.Font = New-Object System.Drawing.Font("Consolas", 9)
$log.Location = New-Object System.Drawing.Point(20, 236)
$log.Size = New-Object System.Drawing.Size(505, 180)
$log.Anchor = "Top, Bottom, Left, Right"
$form.Controls.Add($log)

$open = New-Object System.Windows.Forms.Button
$open.Text = "לפתוח את האתר"
$open.Size = New-Object System.Drawing.Size(160, 38)
$open.Location = New-Object System.Drawing.Point(20, 428)
$open.Anchor = "Bottom, Left"
$open.FlatStyle = "Flat"
$open.ForeColor = $text
$open.FlatAppearance.BorderColor = $muted
$open.Add_Click({ Start-Process $site })
$form.Controls.Add($open)

$script:proc = $null
$script:started = $null
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 700

function Read-ScanLog {
  if (-not (Test-Path $logFile)) { return "" }
  try {
    $fs = [System.IO.File]::Open($logFile, "Open", "Read", "ReadWrite")
    $reader = New-Object System.IO.StreamReader($fs, [System.Text.Encoding]::UTF8)
    $all = $reader.ReadToEnd()
    $reader.Close()
    return $all
  } catch { return "" }
}

$timer.Add_Tick({
  $all = Read-ScanLog
  if ($all.Length -ne $log.TextLength) {
    $log.Text = $all
    $log.SelectionStart = $log.TextLength
    $log.ScrollToCaret()
  }
  $secs = [int]((Get-Date) - $script:started).TotalSeconds
  if (-not $script:proc.HasExited) {
    $step = "מחפש סרטונים חדשים באינסטגרם"
    if ($all -match "refreshing the numbers") { $step = "מעדכן צפיות ולייקים של הסרטונים האחרונים" }
    if ($all -match "stats: \d+ videos from their own pages" -and $all -match "new videos: [1-9]") { $step = "מוריד ומכין טיזרים לסרטונים החדשים" }
    if ($all -match "stamped") { $step = "מעלה לאתר" }
    $status.ForeColor = $text
    $status.Text = "$step… ($secs שניות)"
    return
  }
  $timer.Stop()
  $button.Enabled = $true
  $button.Text = "סרוק שוב"
  $code = $script:proc.ExitCode
  if ($all -match "published (\d+) new") {
    $status.ForeColor = [System.Drawing.Color]::FromArgb(74, 222, 128)
    $status.Text = "✓ נוספו $($Matches[1]) סרטונים חדשים לאתר. הם יופיעו בו בעוד כדקה."
  } elseif ($all -match "new videos: 0") {
    $status.ForeColor = [System.Drawing.Color]::FromArgb(74, 222, 128)
    $status.Text = "✓ אין סרטונים חדשים. הצפיות והלייקים של האחרונים עודכנו."
  } elseif ($all -match "another scan is running") {
    $status.ForeColor = [System.Drawing.Color]::FromArgb(251, 191, 36)
    $status.Text = "סריקה אחרת כבר רצה עכשיו. נסו שוב בעוד כמה דקות."
  } elseif ($all -match "discovery failed") {
    $status.ForeColor = [System.Drawing.Color]::FromArgb(248, 113, 113)
    $status.Text = "✗ אינסטגרם לא ענה הפעם. נסו שוב מאוחר יותר."
  } elseif ($code -eq 0) {
    $status.ForeColor = [System.Drawing.Color]::FromArgb(74, 222, 128)
    $status.Text = "✓ הסריקה הסתיימה."
  } else {
    $status.ForeColor = [System.Drawing.Color]::FromArgb(248, 113, 113)
    $status.Text = "✗ משהו נכשל (קוד $code). הפרטים בחלון למטה."
  }
  # Keep a copy in the scheduled task's log too.
  Add-Content -Path (Join-Path $work "auto-update.log") -Value $all -Encoding UTF8
})

$button.Add_Click({
  if (-not $bash) {
    $status.Text = "✗ לא נמצא Git Bash במחשב."
    return
  }
  $button.Enabled = $false
  $button.Text = "סורק…"
  $log.Text = ""
  Set-Content -Path $logFile -Value "" -Encoding UTF8
  $script:started = Get-Date
  $sh = (Join-Path $repo "scripts/auto-update-local.sh") -replace "\\", "/"
  $out = $logFile -replace "\\", "/"
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $bash
  $psi.Arguments = "-lc `"bash '$sh' > '$out' 2>&1`""
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $script:proc = [System.Diagnostics.Process]::Start($psi)
  $timer.Start()
})

[void]$form.ShowDialog()
