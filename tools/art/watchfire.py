"""Original bronze way brazier. Wet Pixels and PixelFX, no engine runtime."""
from pathlib import Path
import subprocess
import sys
import tempfile
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

out = Path(tempfile.mkdtemp(dir=ROOT/"artifacts",prefix="watchfire-"))
print(out)
doc = Drawing(32,32,count=8,ms=120,pivot=(16,29),clip="watchfire")
doc.add_layer("embers")
code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for(let i=0;i<8;i++){
  const f=createFrame(32,32),p=painterFor(f);
  for(const [x,y,t] of [[7,9,0],[24,7,5],[22,6,3]]){
    const age=(i+t)%8;
    if(age<5)sparkle(p,x,y-age,age===2?2:1,hex("#ffffcf"),hex("#ffb34e"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
rgba=subprocess.check_output(["node","--input-type=module","-e",code],cwd=ROOT)
for i,lean in enumerate((0,-1,-2,0,1,2,2,1)):
    b=doc.cel("ink",i)
    b.ellipse("#11131f",3,24,28,30)
    for x,w,y in [(8,16,27),(10,12,24),(12,8,21)]:
        b.rect("#192131",x,y,x+w-1,y+2)
        b.line("#64737c",(x,y),(x+w-1,y))
        b.line("#b9bcb0",(x+1,y),(x+3,y))
        b.dot("#385766",(x+4,y+1),(x+w-2,y+2))
    b.poly("#321f29",(4,13),(27,13),(23,21),(18,24),(12,24),(7,21))
    b.poly("#90543a",(6,16),(25,16),(21,21),(15,23),(9,20))
    for x in (9,12,18,21):
        b.line("#edaf56",(x,17),(x+(1 if x<16 else -1),20))
    for x in (5,25):
        b.rect("#46292d",x,11,x+1,17)
        b.line("#ffbf56",(x,11),(x,15))
    b.dot("#cb8046",(8,18),(22,18),(11,20),(19,20))
    b.line("#aa7653",(10,25),(13,25))
    b.line("#6d9895",(19,25),(21,25))
    b.dot("#c4d6c6",(9,27),(11,24),(20,21))
    b.rect("#f5b64a",6,15,25,16)
    b.line("#ffe798",(8,15),(21,15))
    b.poly("#263342",(15,17),(19,20),(15,25),(12,20))
    b.dot("#b6fae1",(15,18),(15,24))
    b.line("#7ed7c6",(15,19),(17,20),(15,23),(14,20),(15,19))
    h=(4,3,4,5,4,2,3,4)[i]
    b.dot("#fb843f",(8+i%2,7+i%4),(23,11-i%3))
    b.poly("#b83d2d",(8,14),(7,9),(12,12),(12,8),(16+lean,h),(16+lean,1+h),(18,9),(23,7),(22,12),(24,14))
    b.poly("#ff7b32",(9,14),(11,11),(13,12),(14,8),(16+lean,h+2),(17,11),(21,9),(19,13),(21,14))
    b.poly("#ffce51",(11,14),(15,9),(16+lean,h+5),(18,12),(20,14))
    b.poly("#fffad1",(13,14),(16,10+i%2),(18,14))
    doc.cel("embers",i).image.frombytes(rgba[4096*i:4096*(i+1)])
doc.save(out/"source",sheets=(8,1))
meta=export(doc,out/"atlas",columns=8,godot=False)
assert tuple(meta["pivot"])==(16,29)
atlas=Image.open(out/"atlas/watchfire.png").convert("RGBA")
frames=[atlas.crop((32*i,0,32*(i+1),32)) for i in range(8)]
frames[0].save(out/"watchfire.webp",save_all=True,append_images=frames[1:],lossless=True,duration=120,loop=0)
sheet=Image.new("RGBA",(512,256),"#192331")
for i,frame in enumerate(frames):
    sheet.alpha_composite(frame.resize((128,128),Image.Resampling.NEAREST),(128*(i%4),128*(i//4)))
sheet.save(out/"proof.png")
ImageOps.grayscale(atlas).save(out/"value.png")
dest=ROOT/"apps/mobile/src/ui/components/watchfire.png"
if "--ship" in sys.argv: atlas.save(dest,optimize=True)
if "--check" in sys.argv: assert Image.open(dest).convert("RGBA").tobytes()==atlas.tobytes()
