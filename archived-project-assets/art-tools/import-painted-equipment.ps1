Add-Type -AssemblyName System.Drawing
$sourceDir='C:/Users/xarib/.codex/generated_images/01a1cf62-a655-7232-b18f-7d347c934825'
$targetDir='C:/Users/xarib/Documents/ChatGPT/Wyrdholt/apps/mobile/public/art/painted'
foreach($spec in @(@{Name='weapons';File='exec-1e8ae180-edaa-42f9-b6ea-1f5b6e1658e9.png';Count=3;Height=256},@{Name='headgear';File='exec-50884c7d-5190-44e6-b673-5fbf3a0191d1.png';Count=4;Height=128})) {
  $im=[System.Drawing.Bitmap]::new("$sourceDir/$($spec.File)")
  $out=[System.Drawing.Bitmap]::new(($spec.Count*128),$spec.Height)
  $g=[System.Drawing.Graphics]::FromImage($out)
  $g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode=[System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $cellW=$im.Width/$spec.Count
  for($i=0;$i -lt $spec.Count;$i++) {
    $left=[int](($i+1)*$cellW);$right=0;$top=$im.Height;$bottom=0
    for($y=0;$y -lt $im.Height;$y++) {for($x=[int]($i*$cellW);$x -lt [int](($i+1)*$cellW);$x++) {
      if($im.GetPixel($x,$y).A -gt 32) {$left=[Math]::Min($left,$x);$right=[Math]::Max($right,$x);$top=[Math]::Min($top,$y);$bottom=[Math]::Max($bottom,$y)}
    }}
    $crop=$im.Clone([System.Drawing.Rectangle]::new($left,$top,($right-$left+1),($bottom-$top+1)),$im.PixelFormat)
    if($spec.Name -eq 'weapons' -and $i -eq 0) {$crop.RotateFlip([System.Drawing.RotateFlipType]::Rotate180FlipNone)}
    if($spec.Name -eq 'weapons' -and $i -eq 2) {$crop.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipX)}
    $scale=[Math]::Min(116/$crop.Width,($spec.Height-20)/$crop.Height)
    $w=$crop.Width*$scale;$h=$crop.Height*$scale
    $g.DrawImage($crop,[System.Drawing.RectangleF]::new(($i*128+(128-$w)/2),(($spec.Height-$h)/2),$w,$h))
    $crop.Dispose()
  }
  $out.Save("$targetDir/$($spec.Name)-v1.png",[System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose();$out.Dispose();$im.Dispose()
}
