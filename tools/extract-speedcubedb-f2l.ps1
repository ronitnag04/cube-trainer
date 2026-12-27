# Extracts every F2L case, its setup, and the per-slot algorithm lists (with
# community votes) from a saved copy of https://www.speedcubedb.com/a/3x3/F2L
# Output: tools/sources/speedcubedb-f2l.json
$src = Join-Path $PSScriptRoot 'sources\speedcubedb-f2l.html'
$h = [IO.File]::ReadAllText($src)
$slotByOri = @{ '0' = 'FR'; '1' = 'FL'; '2' = 'BL'; '3' = 'BR' }

$blocks = [regex]::Split($h, '(?=<div class="row singlealgorithm)') | Select-Object -Skip 1
$cases = foreach ($b in $blocks) {
  $name = [regex]::Match($b, 'data-alg="(F2L \d+)"').Groups[1].Value
  $group = [regex]::Match($b, 'data-subgroup="([^"]+)"').Groups[1].Value
  $setup = [regex]::Match($b, '<div>setup:</div>\s*([^<]+)</div>').Groups[1].Value.Trim()
  $slots = [ordered]@{}
  foreach ($ori in '0', '1', '2', '3') {
    $m = [regex]::Match($b, "<div data-ori='$ori'[^>]*>")
    if (-not $m.Success) { continue }
    $start = $m.Index
    $end = $b.IndexOf('<div data-ori=', $start + 10)
    $seg = if ($end -gt 0) { $b.Substring($start, $end - $start) } else { $b.Substring($start) }
    $items = [regex]::Split($seg, "<li class='list-group-item'>") | Select-Object -Skip 1
    $slots[$slotByOri[$ori]] = @(foreach ($it in $items) {
      $alg = [regex]::Match($it, 'class="formatted-alg">([^<]+)<').Groups[1].Value.Trim()
      $votes = [regex]::Match($it, 'fa-thumbs-up me-1''></i>(\d+)').Groups[1].Value
      if ($alg) { [ordered]@{ alg = [Net.WebUtility]::HtmlDecode($alg); votes = [int]("0$votes") } }
    })
  }
  [ordered]@{ id = [int]($name -replace '^F2L ', ''); group = $group; setup = $setup; slots = $slots }
}

$cases = $cases | Sort-Object { $_.id }
$out = Join-Path $PSScriptRoot 'sources\speedcubedb-f2l.json'
$cases | ConvertTo-Json -Depth 6 | Set-Content -Encoding UTF8 $out
"cases: $($cases.Count)"
foreach ($c in $cases) {
  "F2L $($c.id) [$($c.group)] setup=$($c.setup) :: " + (($c.slots.Keys | ForEach-Object { "$_=$($c.slots[$_].Count)" }) -join ' ')
}
