# Draws the app icons (a 3x3 face) into icons/. Re-run if you change the design.
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\icons'
New-Item -ItemType Directory -Force -Path $out | Out-Null

$colors = @('#ffd500','#ffd500','#009b48','#ffd500','#ffd500','#b71234','#0046ad','#ffd500','#ffd500')

foreach ($spec in @(@{n='icon-192.png';s=192}, @{n='icon-512.png';s=512}, @{n='apple-touch-icon.png';s=180})) {
  $s = $spec.s
  $bmp = New-Object System.Drawing.Bitmap $s, $s
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#000000'))
  $pad = $s * 0.14; $gap = $s * 0.03
  $cell = ($s - 2 * $pad - 2 * $gap) / 3
  for ($i = 0; $i -lt 9; $i++) {
    $x = $pad + ($i % 3) * ($cell + $gap)
    $y = $pad + [math]::Floor($i / 3) * ($cell + $gap)
    $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($colors[$i]))
    $r = $cell * 0.18
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc($x, $y, 2*$r, 2*$r, 180, 90)
    $path.AddArc($x + $cell - 2*$r, $y, 2*$r, 2*$r, 270, 90)
    $path.AddArc($x + $cell - 2*$r, $y + $cell - 2*$r, 2*$r, 2*$r, 0, 90)
    $path.AddArc($x, $y + $cell - 2*$r, 2*$r, 2*$r, 90, 90)
    $path.CloseFigure()
    $g.FillPath($brush, $path)
  }
  $bmp.Save((Join-Path $out $spec.n), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
Write-Host "Icons written to $out"
