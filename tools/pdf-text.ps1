# Rough PDF text dump: inflates FlateDecode streams and prints text operators.
param([string]$Pdf, [string]$Out)
$bytes = [IO.File]::ReadAllBytes($Pdf)
$latin = [Text.Encoding]::GetEncoding(28591)
$raw = $latin.GetString($bytes)
$sb = [Text.StringBuilder]::new()
$rx = [regex]'stream\r?\n'
$pos = 0; $n = 0
while (($m = $rx.Match($raw, $pos)).Success) {
  $s = $m.Index + $m.Length
  $e = $raw.IndexOf('endstream', $s)
  if ($e -lt 0) { break }
  $pos = $e + 9
  $dictStart = $raw.LastIndexOf('<<', $m.Index)
  $dict = $raw.Substring($dictStart, $m.Index - $dictStart)
  if ($dict -notmatch 'FlateDecode') { continue }
  try {
    $ms = [IO.MemoryStream]::new($bytes, $s + 2, $e - $s - 2)
    $ds = [IO.Compression.DeflateStream]::new($ms, [IO.Compression.CompressionMode]::Decompress)
    $outMs = [IO.MemoryStream]::new()
    $ds.CopyTo($outMs)
    $txt = $latin.GetString($outMs.ToArray())
    $n++
    [void]$sb.AppendLine("=== stream $n ($($dict -replace '\s+', ' '))")
    [void]$sb.AppendLine($txt)
  } catch { }
}
[IO.File]::WriteAllText($Out, $sb.ToString(), $latin)
"streams: $n"
