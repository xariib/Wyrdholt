"""Wearable regional cuts for the seven Path guardians. Wet Pixels native-grid export."""
import argparse
from pathlib import Path
import sys
import tempfile
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

DEST = ROOT / "apps/mobile/public/art/refined-pixel/enemies"
INK, SHADE, OXIDE, BRONZE, BRASS, RIM, EDGE = "#110e21","#382035","#672f29","#9d4f30","#dd8940","#ffcd77","#fff4c4"
STEEL, SILVER, COLD = "#39354e","#7995ae","#d8f6ff"
VINE, LEAF, BUD, MINT = "#113545","#247a68","#64b786","#bcffc3"
BLOOD, RED, AMBER = "#781633","#e5372d","#ff933a"
AMETHYST, LILAC, LIGHT = "#5c305c","#b54c85","#ff98b7"
CUTS = [
    ("wandering_path","wolf"), ("wandering_path","boar_elite"), ("last_stand","root_boss"),
    ("forge_anvil","wolf"), ("forge_furnace","boar_elite"), ("forge_foundry","root_boss"),
    ("cursed_vault","root_boss"),
]
# Neck, shoulder guard and brow. Idle, gather, release, hit, defeat.
MOUNTS = {
    "wolf":[(46,39),(46,37),(46,36),(46,37),(56,48),(50,56),(47,58),(55,48),
            (50,36),(46,39),(46,39),(46,43),(48,51),(47,54)],
    "boar_elite":[(71,65),(71,64),(71,63),(71,64),(71,68),(61,56),(60,60),(71,67),
                  (76,65),(71,65),(71,65),(71,70),(70,75),(67,82)],
    "root_boss":[(57,42),(57,41),(57,40),(57,41),(57,43),(70,36),(61,38),(57,42),
                 (62,43),(57,42),(57,42),(57,49),(57,61),(55,68)],
}
SWAY = [0,-1,-2,-1,1,6,9,3,-4,-1,0,2,7,10]


def line_raised(b, pts, base=BRONZE, lit=RIM):
    b.line(INK,*pts,width=5)
    b.line(base,*pts,width=3)
    b.line(lit,*[(x-1,y-1) for x,y in pts])


def jewel(b,x,y,ramp,r=6):
    for radius, color in [(r+2,INK),(r+1,BRASS),(r,ramp[0]),(r-2,ramp[1])]:
        b.poly(color,(x,y-radius-2),(x+radius,y),(x,y+radius+2),(x-radius,y))
    b.poly(ramp[2],(x,y-r+2),(x-r+2,y),(x,y-2),(x+r-3,y))
    b.poly(ramp[0],(x,y+r-2),(x+r-3,y+1),(x+1,y+1))
    b.line(ramp[2],(x,y+1),(x,y+r-3))
    b.line(ramp[3],(x-r+2,y),(x-1,y-r+3))
    b.line(RIM,(x-r-1,y),(x,y-r-3),(x+3,y-r))
    b.line(ramp[3],(x-1,y-r+3),(x-2,y-r+4))
    b.dot(EDGE,(x-1,y-r+3),(x+1,y+r-2))


def wolf(b,x,y,k,anvil):
    wobble = SWAY[k]
    # The swordsmith wraps a steel gorget and two vanes around the shoulder.
    # Briarhowl carries a forked woody growth with counter-moving leaves.
    for i in range(2):
        u, v = x+2+i*11, y-4+i*3
        t = 10-i*4+wobble
        if anvil:
            b.poly(INK,(u-5,v),(u+t-3,v-18),(u+t+10,v-26),(u+t+8,v-13),(u+3,v+4))
            b.poly(STEEL,(u-3,v),(u+t-2,v-17),(u+t+8,v-24),(u+t+6,v-13),(u+3,v+2))
            b.line(COLD,(u-3,v),(u+t-2,v-17),(u+t+7,v-23))
            b.line(SILVER,(u+1,v+2),(u+t+7,v-22))
            b.line(BRASS,(u+2,v-11),(u+11,v-6),width=2)
        else:
            line_raised(b,[(u,v),(u+t,v-9),(u+t-1,v-16),(u+t+5,v-22)])
            line_raised(b,[(u+t,v-9),(u+t+9,v-12),(u+t+11,v-17)],VINE,BUD)
            for a,c in [(t+10,-13),(t-1,-14)]:
                b.poly(INK,(u+a,v+c),(u+a+2,v+c-7),(u+a+9,v+c-7),(u+a+5,v+c-2))
                b.poly(LEAF,(u+a+1,v+c-1),(u+a+3,v+c-6),(u+a+7,v+c-6))
                b.line(MINT,(u+a+1,v+c-2),(u+a+6,v+c-6))
    b.poly(INK,(x-12,y+5),(x+2,y-9),(x+21,y-2),(x+15,y+9),(x+10,y+11),(x+6,y+21),(x-5,y+14))
    b.poly(STEEL if anvil else VINE,(x-10,y+5),(x+2,y-7),(x+19,y-2),(x+14,y+7),(x+9,y+8),(x+6,y+18),(x-4,y+12))
    b.line(RIM,(x-10,y+5),(x+1,y-7),(x+18,y-2))
    b.line(BRASS,(x-6,y+11),(x+6,y+18),(x+10,y+8),(x+15,y+7))
    for n in range(3):
        u,v=x-5+n*5,y+13+n*2
        b.line(INK,(u,v),(u-1,v+4+int(n==1)),width=3)
        b.line(RIM,(u,v),(u-1,v+3+int(n==1)))
    b.line(INK,(x+6,y+13),(x+14,y-3))
    b.line(BRASS,(x+7,y+13),(x+15,y-3))
    if anvil:
        b.line(INK,(x+1,y-2),(x+1,y+12),width=8)
        b.line(AMBER,(x+1,y-2),(x+1,y+9),width=3)
        b.line(RIM,(x-5,y),(x+7,y),width=2)
        b.line(EDGE,(x,y),(x,y+8))
        b.dot(RED,(x+1,y+10))
    else:
        jewel(b,x+1,y+4,(VINE,LEAF,BUD,MINT))


def boar(b,x,y,k,furnace):
    s = SWAY[k]//2
    if furnace:
        for i in range(3):
            u,v = x-5+i*10,y-34+i*3
            b.poly(INK,(u,v),(u+9,v),(u+7-s,y),(u-3-s,y))
            b.poly(STEEL,(u+1,v+1),(u+8,v+1),(u+6-s,y),(u-2-s,y))
            b.line(SILVER,(u+2,v+2),(u-s,y-5))
            for j in (0,5,13):
                b.line(BRONZE,(u-1,v+j),(u+9,v+j),width=3)
                b.line(RIM,(u-1,v+j-1),(u+8,v+j-1))
            for j in range(3):
                h = 2+(k*2+i*3+j)%6+(4 if k in (4,5,6) else 0)
                b.line((RED,AMBER,RIM)[j],(u+3+j,v-2),(u+j+3+s,v-2-h))
    else:
        for i in range(3):
            u,v = x-5+i*12,y-11+i*3
            b.poly(INK,(u-6,v+5),(u-3,v-9),(u+8+s,v-22),(u+5,v-7),(u+4,v+4))
            b.poly(OXIDE,(u-5,v+4),(u-2,v-9),(u+6+s,v-18),(u+3,v+3))
            b.line(RIM,(u-5,v+3),(u-2,v-8),(u+6+s,v-18))
            b.line(BRASS,(u-1,v+3),(u+5+s,v-16))
    b.poly(INK,(x-23,y-13),(x-8,y-18),(x+20,y-12),(x+25,y-3),(x+19,y+11),(x+2,y+22),(x-10,y+5))
    b.poly(STEEL if furnace else BLOOD,(x-19,y-12),(x-8,y-16),(x+19,y-10),(x+23,y-3),(x+17,y+10),(x+3,y+19),(x-8,y+5))
    for i in range(3):
        a,c=x+21-i*3,y-5+i*6
        b.line(INK,(a-9,c+5),(a,c),width=4)
        b.line(BRASS,(a-9,c+7),(a,c+2))
        b.line(AMBER if furnace else RED,(a-9,c+5),(a,c))
    b.line(RIM,(x-19,y-12),(x-8,y-16),(x+18,y-10),(x+23,y-3))
    b.line(BRASS,(x+16,y+10),(x+3,y+19),(x-8,y+5))
    for i in range(3):
        a,c=x+10+i*4,y-8-i
        b.line(INK,(a,c),(a+2,c+3))
        b.dot(RIM,(a+1,c))
    jewel(b,x,y,(BLOOD,RED,AMBER,EDGE) if furnace else (STEEL,SILVER,COLD,EDGE),10)


def monarch(b,x,y,k,region):
    vault, keep = region=="cursed_vault", region=="last_stand"
    s=SWAY[k]
    for sign in (-1,1):
        a=x+sign*16
        if vault:
            # Tarnished chain suspended between two broken rune stones.
            for j in range(6):
                u,v = a+sign*(3*j)+s//2, y-2*j-(j*j)//2+2
                b.line(INK,(u,v-2),(u,v+2),width=6)
                b.line(LILAC if j%2 else BRASS,(u,v-2),(u,v+2),width=3)
                b.dot(EDGE,(u-1,v-2))
            u,v = a+sign*18+s//2, y-21
            jewel(b,u,v,(SHADE,AMETHYST,LILAC,LIGHT),6)
        elif keep:
            u=a+sign*9
            line_raised(b,[(a,y+4),(u,y-22)])
            b.line(BRASS,(u-7,y-20),(u+7,y-20),width=2)
            b.line(RIM,(u-7,y-21),(u+7,y-21))
            b.poly(INK,(u-6,y-19),(u+6,y-19),(u+6+s,y+10),(u+s,y+4),(u-6+s,y+11))
            b.poly(BLOOD,(u-5,y-18),(u+5,y-18),(u+5+s,y+7),(u+s,y+2),(u-5+s,y+8))
            b.line(RED,(u-4,y-18),(u+s-4,y+3),width=2)
            b.line(SHADE,(u+4,y-18),(u+s+4,y+4),width=2)
            b.line(RIM,(u,y-17),(u+s//2,y-3))
            b.line(RIM,(u-3+s//2,y-9),(u+s//2,y-12),(u+3+s//2,y-9))
        else:
            for i in range(3):
                u,v=a+sign*(i*8-4),y-23+i*4
                b.poly(INK,(u-6,v),(u+6,v),(u+6,y),(u-5,y))
                b.poly(STEEL,(u-4,v+2),(u+4,v+2),(u+4,y),(u-4,y))
                b.line(BRASS,(u-6,v),(u+5,v),width=3)
                b.line(RIM,(u-5,v-1),(u+5,v-1))
                b.line(INK,(u-3,v+4),(u-3,v+14),width=5)
                b.line(SILVER,(u+3,v+4),(u+3,v+11))
                b.line(RED,(u-1,v+4),(u-1,v+13),width=3)
                b.line(RIM,(u-2,v+4),(u-2,v+13))
                b.dot(AMBER,(u+(k%4),v-4-i))
    b.poly(INK,(x-22,y-8),(x-10,y-5),(x-6,y-14),(x,y-24),(x+6,y-14),(x+10,y-5),(x+21,y-8),(x+12,y+4),(x,y+9),(x-11,y+4))
    b.poly(AMETHYST if vault else BRONZE,(x-18,y-6),(x-8,y-3),(x,y-21),(x+8,y-3),(x+17,y-5),(x+10,y+2),(x,y+7),(x-11,y+2))
    b.line(RIM,(x-18,y-6),(x-8,y-3),(x,y-21),(x+8,y-3),(x+17,y-5))
    ramp = (AMETHYST,LILAC,LIGHT,EDGE) if vault else (VINE,LEAF,BUD,MINT) if keep else (BLOOD,RED,AMBER,EDGE)
    if vault:
        # The same sealed eye seen on the vault's door.
        b.poly(INK,(x-13,y-4),(x,y-12),(x+13,y-4),(x,y+5))
        b.poly(LILAC,(x-10,y-4),(x,y-10),(x+10,y-4),(x,y+3))
        b.line(LIGHT,(x-6,y-4),(x,y-8),(x+6,y-4))
        b.line(INK,(x,y-9),(x,y+2),width=3)
        b.line(EDGE,(x+2,y-8),(x+2,y))
        b.dot(EDGE,(x-2,y-7))
    elif keep:
        jewel(b,x,y-3,ramp,7)
    else:
        # Furnace grille, open wider during the strike.
        b.poly(INK,(x-7,y-7),(x-3,y-14),(x+3,y-14),(x+7,y-7),(x+5,y+4),(x-5,y+4))
        for i in (-3,0,3):
            b.line(RED,(x+i,y-9),(x+i,y+2),width=2)
            b.line(EDGE if k in (4,5,6) else AMBER,(x+i,y-7-abs(i)),(x+i,y+1))
        b.line(RIM,(x-6,y-8),(x-3,y-13),(x+2,y-13))


def build(out, region, actor):
    source = {"wolf":"wolf-v1","boar_elite":"greenfields-boar_elite","root_boss":"greenfields-root_boss"}[actor]
    native = Image.open(DEST / (source+".png")).convert("RGBA")
    name = region+"-"+actor
    doc = Drawing(144,128,count=16,clip=name,pivot=(64,88 if actor=="wolf" else 120))
    base = doc.add_layer("base",before="ink")
    for k,(x,y) in enumerate(MOUNTS[actor]):
        a,c=k%4*144,k//4*128
        frame = native.crop((a,c,a+144,c+128))
        base.images[k].paste(frame)
        b = doc.cel("ink",k)
        if actor=="wolf":
            wolf(b,x,y,k,region=="forge_anvil")
        elif actor=="boar_elite":
            boar(b,x,y,k,region=="forge_furnace")
        else:
            monarch(b,x,y,k,region)
        result = doc.flatten(k)
        assert result.getbbox()[3] == frame.getbbox()[3]
        left,top,right,bottom = result.getbbox()
        assert min(left,top)>=2 and right<=126 and bottom<=126,(name,k,result.getbbox())
        assert not any(result.getchannel("A").histogram()[1:-1])
    white=Image.new("RGBA",doc.size,"white")
    white.putalpha(doc.flatten(0).getchannel("A"))
    base.images[14].paste(white)
    # Pose frame sizes and footprints are inherited from refinedEnemies.ts.
    doc.save(out/(name+"-layers"),sheets=(4,4))
    meta=export(doc,out/name,columns=4,godot=False)
    for k,f in enumerate(meta["clips"][name]["frames"]):
        assert f["rect"] == [k%4*144,k//4*128,144,128]
    return name, Image.open(out/name/(name+".png")).convert("RGBA")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--proof",type=Path)
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument("--ship",action="store_true")
    modes.add_argument("--check",action="store_true")
    args=parser.parse_args()
    out=args.proof or Path(tempfile.mkdtemp())
    out.mkdir(exist_ok=True,parents=True)
    sheet = Image.new("RGB",(5*144,len(CUTS)*128),"#213343")
    for row,(region,actor) in enumerate(CUTS):
        name,image=build(out,region,actor)
        dest=DEST/(name+".png")
        if args.ship:
            image.save(dest,optimize=True)
        if args.ship or args.check:
            with Image.open(dest) as saved:
                assert saved.size==image.size and image.tobytes()==saved.convert("RGBA").tobytes()
        frames = []
        for k in range(14):
            x,y=k%4*144,k//4*128
            frame=image.crop((x,y,x+144,y+128))
            frames.append(frame)
            cells=(0,4,5,8,13)
            if k in cells:
                sheet.paste(frame,(cells.index(k)*144,row*128),frame)
        frames[0].save(out/(name+".webp"),save_all=True,append_images=frames[1:],loop=0,lossless=True,
                       duration=[200,200,160,200,150,60,110,150,80,120,100,140,170,300])
    sheet.save(out/"contact.png")
    ImageOps.grayscale(sheet).save(out/"values.png")


if __name__=="__main__":
    main()
