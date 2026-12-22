param([string]$In, [string]$Out, [int]$W = 0, [int]$H = 0, [int]$Square = 0)
# Oreze priehladne okraje (alfa > 16) a zmensi: -W sirka, -H vyska, -Square stvorcove platno (obsah v strede dole). PNG-32.
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Bitmap]::FromFile($In)
$rect = New-Object System.Drawing.Rectangle 0, 0, $src.Width, $src.Height
$d = $src.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$b = New-Object byte[] ($d.Stride * $src.Height)
[System.Runtime.InteropServices.Marshal]::Copy($d.Scan0, $b, 0, $b.Length); $src.UnlockBits($d)
$x0 = $src.Width; $y0 = $src.Height; $x1 = -1; $y1 = -1
for ($y = 0; $y -lt $src.Height; $y++) { $r = $y * $d.Stride
  for ($x = 0; $x -lt $src.Width; $x++) { if ($b[$r + $x * 4 + 3] -gt 16) {
    if ($x -lt $x0) { $x0 = $x }; if ($x -gt $x1) { $x1 = $x }; if ($y -lt $y0) { $y0 = $y }; if ($y -gt $y1) { $y1 = $y } } } }
$cw = $x1 - $x0 + 1; $ch = $y1 - $y0 + 1
if ($Square) { $k = $Square / [Math]::Max($cw, $ch) } elseif ($H) { $k = $H / $ch } else { $k = $W / $cw }
$tw = [int][Math]::Round($cw * $k); $th = [int][Math]::Round($ch * $k)
$pw = $tw; $ph = $th; if ($Square) { $pw = $Square; $ph = $Square }
$dst = New-Object System.Drawing.Bitmap $pw, $ph, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($dst)
$g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
$g.DrawImage($src, (New-Object System.Drawing.Rectangle ([int](($pw - $tw) / 2)), ($ph - $th), $tw, $th), (New-Object System.Drawing.Rectangle $x0, $y0, $cw, $ch), [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose(); $src.Dispose(); $dst.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png); $dst.Dispose()
"$([IO.Path]::GetFileName($Out)) ${pw}x$ph $((Get-Item $Out).Length) B"
