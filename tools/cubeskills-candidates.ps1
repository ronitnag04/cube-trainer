# Rebuilds algorithm lines from the positioned PDF fragments (cubeskills-lines.txt)
# and writes every line that looks like move notation to cubeskills-candidates.json.
# Which slot/case each line solves is decided later by simulation, not by layout.
$in = Join-Path $PSScriptRoot 'sources\cubeskills-lines.txt'
$out = Join-Path $PSScriptRoot 'sources\cubeskills-candidates.json'
$page = 0
$frags = foreach ($line in Get-Content $in -Encoding UTF8) {
  if ($line -match '^##### PAGE (\d+)') { $page = [int]$Matches[1]; continue }
  if ($line -match '^\s*(-?[\d.]+)\s+(-?[\d.]+)\s+\|\s?(.*)$') {
    [pscustomobject]@{ page = $page; y = [double]$Matches[1]; x = [double]$Matches[2]; t = $Matches[3] }
  }
}

$lines = $frags | Group-Object { '{0}|{1}|{2:F1}' -f $_.page, [int]($_.x -ge 300), $_.y } | ForEach-Object {
  $parts = $_.Group | Sort-Object x
  $text = ($parts | ForEach-Object t) -join ' '
  $text = $text -replace "\s+'", "'" -replace '([A-Za-z])\s+(2)', '$1$2' -replace "2\s+'", "2'"
  $text = $text -replace '\(\s+', '(' -replace '\s+\)', ')' -replace '\s+', ' '
  [pscustomobject]@{ page = $parts[0].page; col = [int]($parts[0].x -ge 300); y = $parts[0].y; text = $text.Trim() }
}

$moveTok = "^[\(]*[URFDLBurfdlbMESxyz]w?2?'?[\)]*$"
$cands = $lines | Where-Object {
  $toks = $_.text -split ' ' | Where-Object { $_ }
  $toks.Count -ge 1 -and -not ($toks | Where-Object { $_ -notmatch $moveTok })
} | Sort-Object page, col, @{ e = { -$_.y } }

$cands | ConvertTo-Json | Set-Content -Encoding UTF8 $out
"candidates: $(@($cands).Count)"
$cands | ForEach-Object { "p$($_.page) c$($_.col) $($_.text)" }
