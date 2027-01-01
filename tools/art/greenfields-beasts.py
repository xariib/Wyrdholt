"""Repaint existing Greenfields creatures. Run with python -B, --ship to publish."""
from argparse import ArgumentParser
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

enemies = root / "apps/mobile/public/art/refined-pixel/enemies"
# Native deltas from pose 0. Slots 4..7 are the charge. The snout, brow and
# shoulders have different trajectories as the forelegs take the weight.
heads = {
    "boar": [(0,0),(0,1),(1,0),(0,-1),(2,2),(-9,3),(-7,6),(1,0),(2,-2),(1,1),(2,-1),(1,3),(0,6),(-1,7)],
    "boar_elite": [(0,0),(1,0),(1,0),(0,-1),(2,2),(-7,-6),(-6,-3),(0,0),(1,-1),(0,0),(1,-1),(1,3),(0,6),(-1,7)],
    "root_boss": [(0,0),(1,-1),(3,-1),(-1,0),(2,2),(13,-6),(13,-3),(1,0),(1,-2),(0,1),(1,-1),(1,3),(0,7),(-3,9)],
}
withers = [(0,0),(1,0),(3,-1),(-1,-1),(3,2),(-11,-7),(-10,-4),(1,0),(2,-2),(1,1),(2,-1),(1,5),(0,11),(-2,13)]
idle_ms = {"boar":[840,420,340,720], "boar_elite":[940,500,400,780], "root_boss":[1060,600,840,620]}
ink, shadow, bronze, honey, bone = "#1c1b2b","#513138","#97573b","#e4a95c","#ffebac"
pine, jade, sage, mint = "#18333a","#336059","#78a789","#c9f3b4"


def paint(p, name, i):
    dx,dy = heads[name][i]
    def poly(col,*v):
        p.poly(col,*[(x+dx,y+dy) for x,y in v])
    def line(col,*v):
        p.line(col,*[(x+dx,y+dy) for x,y in v])

    spent = i >= 11
    charge = i in (5,6)
    if name == "boar":
        # A broken sun-bleached ridge. Let the ear cut the light band.
        poly(ink,(32,73),(34,58),(38,65),(45,51),(47,58),(56,48),(54,61),(44,67))
        poly(bronze,(33,71),(35,61),(38,68),(45,54),(46,61),(54,51),(50,61))
        poly(honey,(35,63),(35,69),(37,68))
        poly(honey,(40,65),(45,54),(44,61))
        line(bone,(46,60),(53,52),(50,57))
        line(shadow,(37,70),(44,61),(42,66),(49,60))
        line("#c47a59",(34,73),(40,69),(45,64))
        line(honey,(38,71),(41,69))
        poly("#ffd293",(43,72),(48,69),(44,73),(35,77))
        line(shadow,(49,91),(55,95),(53,91),(59,93))
        line(honey,(49,86),(56,89),(54,86),(61,88))
        if not spent:
            line(ink,(36,84),(43,80),(42,84),(39,86))
            line(bone,(38,84),(41,82),(40,84))
    elif name == "boar_elite":
        # The briar hooks back through its old growth, never through an ear.
        poly(ink,(23,82),(26,74),(32,72),(29,60),(37,64),(44,47),(43,61),(47,62),(58,53),(54,66),(35,83))
        poly(pine,(25,80),(28,75),(34,74),(31,63),(37,67),(42,54),(41,64),(47,64),(55,57),(52,65),(35,81))
        poly(jade,(26,80),(39,67),(52,62),(41,70),(33,81))
        line(honey,(26,78),(37,68),(42,55))
        line(sage,(27,80),(37,70),(49,65),(51,63))
        line(bone,(31,63),(36,67))
        line(bronze,(24,83),(34,83),(49,68),(46,74))
        if not spent:
            line(ink,(36,86),(44,81),(43,85),(39,87))
            line(mint,(38,86),(42,83),(41,85))
        # Twisted hawthorn, pale broken tips and a lozenge of trapped sap.
        dx,dy = withers[i]
        poly(ink,(54,66),(65,47),(59,34),(68,41),(80,25),(77,42),(89,39),(101,28),(96,43),(83,49),(76,60),(64,74))
        poly(shadow,(57,64),(68,47),(62,38),(69,44),(78,30),(74,45),(91,40),(99,32),(94,42),(82,48),(73,61))
        poly(bronze,(59,63),(66,48),(75,37),(72,48),(87,42),(76,52),(68,65))
        line(honey,(61,56),(72,44),(78,31))
        line(bone,(78,31),(80,26))
        line(honey,(75,47),(90,40),(99,32))
        line(bone,(91,39),(100,30))
        line("#c47a59",(62,60),(64,56),(71,52),(78,45))
        line(ink,(71,46),(69,51),(73,49))
        line(honey,(85,45),(91,43),(88,46))
        line(shadow,(70,38),(72,35),(72,38))
        line(bronze,(82,46),(84,42),(83,38))
        line(bone,(81,45),(83,42))
        poly(pine,(66,54),(62,49),(55,47),(59,54))
        line(sage,(57,48),(64,53))
        poly(pine,(49,56),(74,54),(87,64),(74,85),(60,72))
        poly(jade,(53,58),(72,56),(84,64),(73,80),(68,68))
        line(sage,(55,58),(72,56),(83,64))
        line(honey,(58,62),(68,67),(74,82),(84,65))
        poly(ink,(66,65),(73,57),(80,65),(73,76))
        poly(sage,(68,65),(73,60),(78,65),(73,73))
        poly(mint if not spent else jade,(70,65),(73,61),(74,67),(73,70))
        line(bone,(72,63),(70,65))
        line(bronze,(59,58),(72,55),(80,59))
        line(honey,(61,57),(68,56))
        line(bone,(63,57),(65,56))
        line(ink,(62,61),(65,62),(64,64))
        line(sage,(76,71),(79,69),(77,73))
        line(jade,(75,65),(75,69),(72,72))
        line(honey,(85,66),(88,68),(85,70))
    else:
        # Spreading canopy in three planes. Swing the hanging lichen away
        # from the thrust. Cleft amber heart opens as the hand reaches out.
        for n,(x,y,s) in enumerate([(30,36,1),(94,34,-1),(44,26,1),(80,30,-1),(36,40,-1),(88,41,1)]):
            if charge and x > 80:
                x -= 9
            tip = -3 if charge else (0,1,2,1)[i%4]
            poly(pine,(x,y+3),(x-11,y+2),(x-8,y-4),(x-2,y-5),(x+1,y-9),(x+7,y-8),(x+11,y-1),(x+6,y+4))
            poly("#496441",(x-10,y),(x-6,y-4),(x-1,y-4),(x+2,y-8),(x+6,y-7),(x+9,y-1),(x+4,y-2),(x,y+1))
            poly("#98ad58",(x-6,y-4),(x+1,y-5),(x+2,y-8),(x+6,y-7),(x+8,y-4),(x+2,y-5),(x,y-2))
            line(honey,(x-6,y-4),(x-3,y-5),(x,y-5))
            line(jade,(x+6*s,y),(x+8*s,y+6),(x+8*s+tip,y+12))
            line(sage,(x+6*s,y+3),(x+7*s,y+6))
            line("#70844b",(x-7,y+1),(x-3,y-1),(x-1,y),(x+3,y-4))
            line("#a6bd62",(x-7,y-1),(x-4,y-2))
            line(pine,(x+1,y+1),(x+6,y-2),(x+7,y-1))
            if n in (1,2,4):
                poly("#496441",(x-12,y),(x-12,y-6),(x-6,y-9),(x-2,y-5),(x-7,y-2))
                line("#98ad58",(x-13,y-4),(x-8,y-7),(x-5,y-7))
                line(honey,(x-10,y-7),(x-6,y-8))
            if n in (0,3,5) and not spent:
                line(bronze,(x-3,y+1),(x-2+tip,y+6))
                line(honey,(x-4+tip,y+6),(x-2+tip,y+4),(x+tip,y+6),(x-2+tip,y+9),(x-4+tip,y+6))
                line(bone,(x-2+tip,y+5),(x-2+tip,y+7))
        poly(ink,(43,47),(44,38),(52,35),(57,21),(62,36),(73,38),(66,47),(57,51))
        poly(bronze,(44,43),(54,37),(57,26),(61,39),(70,40),(58,49))
        line(honey,(45,41),(53,37),(57,25),(59,35))
        line(bone,(56,31),(57,25))
        line(honey,(61,37),(71,39),(63,43))
        poly(pine,(50,40),(57,34),(64,40),(57,48))
        poly(jade,(52,40),(57,37),(62,40),(57,45))
        line(mint if not spent else jade,(55,40),(57,38),(59,40),(57,43),(55,40))
        if not spent:
            line(ink,(47,53),(51,55),(53,55),(51,57))
            line(ink,(57,55),(66,51),(64,55),(58,57))
            line(bone,(48,54),(51,55))
            line(bone,(59,55),(64,53))
        x,y = (61,68) if charge else (57,69)
        poly(shadow,(x-7,y),(x-2,y-9),(x+1,y-5),(x+5,y-8),(x+8,y+1),(x,y+15))
        poly("#b14927",(x-5,y),(x-2,y-6),(x,y),(x+5,y-5),(x+4,y+3),(x,y+11))
        if not spent:
            poly("#ff922e",(x-3,y),(x,y+2),(x+4,y-4),(x+2,y+4),(x,y+9))
            line(bone,(x-3,y),(x,y+4),(x+3,y-2))
            if charge:
                line("#fffdd1",(x,y-5),(x,y+9))
                line(bone,(x-8,y+2),(x+8,y+2))


def build(name, folder):
    doc = Drawing(144,128,pivot=(64,120),count=15,clip=name,loop=False)
    doc.add_layer("growth")
    original = Image.open(enemies / f"{name}-v1.png").convert("RGBA")
    for i, duration in enumerate(idle_ms[name]+[480,192,352,480,80,120,90,90,90,90,50]):
        doc.frames[i].ms = duration
        if i == 14:
            flash = Image.new("RGBA",doc.size,"#ffefd4")
            flash.putalpha(doc.flatten(0).getchannel("A"))
            doc.cel(i=i).image.paste(flash)
        else:
            x,y = i%4*144,i//4*128
            doc.cel(i=i).image.paste(original.crop((x,y,x+144,y+128)))
            paint(doc.cel("growth",i),name,i)
        cel = doc.flatten(i)
        l,t,r,b = cel.getbbox()
        assert 2 <= l < r <= 126 and 2 <= t < b <= 126, (name,i,cel.getbbox())
        assert set(cel.getchannel("A").tobytes()) <= {0,255}
    doc.save(folder/name, sheets=(4,4))
    return doc


def main():
    parser = ArgumentParser()
    parser.add_argument("--out",type=Path)
    parser.add_argument("--ship",action="store_true")
    opt = parser.parse_args()
    with TemporaryDirectory() as tmp:
        folder = opt.out or Path(tmp)
        docs = [build(name,folder) for name in heads]
        export(docs,folder/"wet",columns=4,godot=False)
        review = Image.new("RGB",(6*128,6*128),"#46545d")
        for row,d in enumerate(docs):
            image = Image.open(folder/"wet"/f"{d.clip}.png").convert("RGBA")
            assert image.size == (576,512)
            for col,i in enumerate((0,4,5,6,8,13)):
                cel = d.flatten(i)
                for j,img in enumerate((cel,ImageOps.grayscale(cel))):
                    review.paste(img,(col*128,(row*2+j)*128),cel)
            target = enemies / f"greenfields-{d.clip}.png"
            if opt.ship:
                image.save(target,optimize=True)
            elif not opt.out:
                assert Image.open(target).convert("RGBA").tobytes() == image.tobytes()
        review.save(folder/"review.png")
        print("Checked all three silhouettes, 45 cels and 64/120 pivots.")


if __name__ == "__main__":
    main()
