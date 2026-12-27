# Turns the inflated PDF content streams (from pdf-text.ps1) into text lines.
# Each BT..ET block / Td move starts a new line; tracks x,y so we can sort by position.
param([string]$In, [string]$Out)
$latin = [Text.Encoding]::GetEncoding(28591)
$t = [IO.File]::ReadAllText($In, $latin)
$streams = [regex]::Split($t, '=== stream \d+ ') | Where-Object { $_ -match '^\(<</Filter/FlateDecode(/Length \d+)?>>' }
$sb = [Text.StringBuilder]::new()
$page = 0
foreach ($s in $streams) {
  $page++
  [void]$sb.AppendLine("##### PAGE $page")
  $items = [Collections.Generic.List[object]]::new()
  $x = 0.0; $y = 0.0; $cur = ''
  $tok = [regex]'\[((?:\\.|[^\]\\])*)\]\s*TJ|\(((?:\\.|[^)\\])*)\)\s*Tj|(-?[\d.]+)\s+(-?[\d.]+)\s+T[dD]|([\d.\-]+\s+){5}(-?[\d.]+)\s+Tm|\bET\b|T\*'
  $flush = { if ($cur.Trim()) { $items.Add([pscustomobject]@{ y = $y; x = $x; t = $cur }) }; $script:cur = '' }
  foreach ($m in $tok.Matches($s)) {
    $v = $m.Value
    if ($m.Groups[1].Success -or $m.Groups[2].Success) {
      $body = if ($m.Groups[1].Success) { $m.Groups[1].Value } else { "($($m.Groups[2].Value))" }
      foreach ($p in [regex]::Matches($body, '\(((?:\\.|[^)\\])*)\)')) {
        $str = $p.Groups[1].Value -replace '\\\(', '(' -replace '\\\)', ')' -replace '\\\\', '\'
        $cur += $str
      }
    } elseif ($v -match 'Tm$') {
      if ($cur.Trim()) { $items.Add([pscustomobject]@{ y = $y; x = $x; t = $cur }) }; $cur = ''
      $nums = $v -split '\s+'
      $x = [double]$nums[4]; $y = [double]$nums[5]
    } elseif ($v -match 'T[dD]$') {
      if ($cur.Trim()) { $items.Add([pscustomobject]@{ y = $y; x = $x; t = $cur }) }; $cur = ''
      $x += [double]$m.Groups[3].Value; $y += [double]$m.Groups[4].Value
    } else {
      if ($cur.Trim()) { $items.Add([pscustomobject]@{ y = $y; x = $x; t = $cur }) }; $cur = ''
    }
  }
  if ($cur.Trim()) { $items.Add([pscustomobject]@{ y = $y; x = $x; t = $cur }) }
  foreach ($it in $items) { [void]$sb.AppendLine(('{0,7:F1} {1,7:F1} | {2}' -f $it.y, $it.x, $it.t.Trim())) }
}
[IO.File]::WriteAllText($Out, $sb.ToString(), [Text.Encoding]::UTF8)
"pages: $page"
