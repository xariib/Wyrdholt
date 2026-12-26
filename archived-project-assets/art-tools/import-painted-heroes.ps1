Add-Type -AssemblyName System.Drawing
$sourceDir = 'C:/Users/xarib/.codex/generated_images/01a1cf62-a655-7232-b18f-7d347c934825'
$targetDir = 'C:/Users/xarib/Documents/ChatGPT/Wyrdholt/apps/mobile/public/art/painted'
[System.IO.Directory]::CreateDirectory($targetDir) | Out-Null
$entries = @(
  @{Name='warrior';File='exec-106421c7-5331-4b14-bb86-358442b36e5a.png';Heads=@(430,1098);Height=49;Top=20},
  @{Name='monk';File='exec-9971202c-2448-4af2-8b91-acc540c76bc3.png';Heads=@(420,1115);Height=47;Top=39},
  @{Name='mage';File='exec-d5f88af7-63fe-4e46-bfcd-062ea7b337de.png';Heads=@(420,1084);Height=51;Top=26},
  @{Name='ranger';File='exec-7d611fa8-2023-4742-b34c-569739e8eabb.png';Heads=@(415,1085);Height=49;Top=20}
)
foreach ($entry in $entries) {
  $source = [System.Drawing.Bitmap]::new("$sourceDir/$($entry.File)")
  $target = [System.Drawing.Bitmap]::new(384,256)
  $g = [System.Drawing.Graphics]::FromImage($target)
  $g.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $scale = $entry.Height * 4 / (1004 - $entry.Top)
  for ($i=0; $i -lt 2; $i++) {
    $g.SetClip([System.Drawing.Rectangle]::new($i*192,0,192,256))
    $dest = [System.Drawing.RectangleF]::new(($i*192+96+(768*$i-$entry.Heads[$i])*$scale),(240-1004*$scale),(768*$scale),(1024*$scale))
    $g.DrawImage($source,$dest,[System.Drawing.RectangleF]::new(($i*768),0,768,1024),[System.Drawing.GraphicsUnit]::Pixel)
    $g.ResetClip()
  }
  $target.Save("$targetDir/$($entry.Name)-outfits-v1.png",[System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $target.Dispose(); $source.Dispose()
}
