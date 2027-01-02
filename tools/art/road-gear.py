"""Original 28-pixel regional gear. python -B tools/art/road-gear.py [--check]"""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

# Midnight cloth, tarnished silver and marsh light. Moss, wrought iron and amber.
MATERIALS = [
    "121426 24213e 39305b 46518b 528cb7 82c7df c4f8ff 936258 e4a864 fff0b2 32dcce b3fff1",
    "11191d 232637 314348 47635a 75936a aaba86 e8e8bc 844C37 d78b42 ffe8a1 f8a12c fff284",
]

def jewel(x,y,w=2):
    b.poly(dark,(x-w-1,y),(x,y-w-1),(x+w+1,y),(x,y+w+1))
    b.poly(gold,(x-w,y),(x,y-w),(x+w,y),(x,y+w))
    b.line(gem,(x-w+1,y),(x+w-1,y))
    b.line(gem,(x,y-w+1),(x,y+w-1))
    b.dot(shine,(x,y-1),(x-1,y),(x,y))

def badge(x,y):
    # Repeated one-pixel heraldry on the bezel, tongue and cuff.
    paths = [[(-2,-2),(-2,0),(0,2),(2,0),(2,-2)],
             [(0,-2),(-2,0),(0,2),(2,0),(0,-2)],
             [(-2,2),(2,-2),(2,0),(0,0),(0,-2)],
             [(-2,0),(-1,-1),(0,0),(1,-1),(2,0),(0,2),(-2,0)]]
    b.line(trim,*[(x+dx,y+dy) for dx,dy in paths[role]])
    b.dot(shine,(x,y-1))

def half(x,y,r):
    b.ellipse(mid,x-r,y-r,x+r,y+r)
    b.ellipse(light,x-r,y-r,x+r-1,y+r-1)
    b.ellipse(dark,x-r+2,y-r+1,x+r,y+r-1)
    b.dot(shine,(x-r+1,y-2),(x-r,y))

def weapon():
    if role==2:
        if marsh:
            # Reflex bow and recurved silver tips.
            b.line(gold,(4,4),(8,4),(10,7),(13,8),(20,14),(21,19),(24,21),(24,24),width=3)
            b.line(light,(4,3),(8,3),(12,6),(15,6),(22,13),(22,18),(25,21))
            b.line(trim,(3,6),(22,25))
            b.line(bright,(9,22),(22,8))
            b.poly(gem,(18,8),(24,5),(21,11),(20,9))
            b.line(shine,(20,8),(24,5))
            b.line(mid,(8,18),(9,20),(6,21),(10,22),(8,24))
            jewel(16,11,1)
        else:
            # Ironwood arbalest, with a square stirrup.
            b.line(dark,(5,22),(21,6),width=6)
            b.line(copper,(4,21),(20,5),width=3)
            b.line(gold,(4,21),(10,15))
            b.poly(mid,(3,6),(10,5),(22,17),(21,24),(18,17),(10,9))
            b.line(gold,(3,6),(6,5),(10,5),(22,17),(22,21))
            b.line(bright,(6,4),(10,4),(22,16))
            b.line(light,(4,8),(8,19),(20,23))
            b.line(bright,(8,18),(21,5))
            b.poly(gem,(18,4),(24,3),(23,9),(21,6))
            jewel(13,14)
        return
    if role==3 and marsh:
        # Loose wraps leave the thumb and all four knuckles distinct.
        b.poly(dark,(5,10),(10,6),(19,6),(23,9),(22,17),(16,23),(8,22),(4,16))
        for i in range(4):
            x=7+4*i
            y=[7,4,5,7][i]
            b.rect(deep,x,y,x+3,14)
            b.rect(mid,x,y,x+2,y+5)
            b.line(light,(x,y+1),(x+2,y+1))
            b.line(gold,(x,y+3),(x+2,y+3))
            b.dot(trim,(x,y))
        b.poly(base,(5,11),(10,14),(18,12),(21,15),(16,21),(9,20),(5,16))
        b.line(light,(6,15),(16,20),(19,19),width=2)
        b.line(gem,(5,14),(16,20))
        half(15,14,4)
        b.line(gold,(8,21),(14,23),(19,21),width=2)
        return
    b.line(dark,(4,24),(21,7),width=4)
    b.line(copper,(4,23),(21,6),width=2)
    b.line(trim,(4,22),(10,16))
    for x in (4,7,10,14,17,20):
        b.line(gold,(x,25-x),(x+2,27-x))
    if role==0:
        if marsh:
            b.poly(base,(11,4),(15,5),(21,4),(24,9),(25,15),(21,20),(16,21),(19,17),(19,14),(13,10))
            b.poly(light,(14,6),(21,5),(24,9),(24,15),(20,19),(21,13),(18,10))
            b.line(bright,(20,5),(23,8),(24,11),(24,15),(21,19),(17,21))
            b.line(gold,(12,6),(17,10),(21,15))
            jewel(17,9)
        else:
            b.poly(deep,(9,6),(13,3),(18,7),(19,6),(22,8),(21,10),(25,14),(20,19),(15,14),(14,15),(10,11))
            b.poly(mid,(10,6),(13,4),(24,14),(21,17))
            b.line(light,(12,4),(17,8),(21,11),(24,14))
            b.line(gold,(10,10),(15,5),width=2)
            b.line(gold,(18,17),(23,12),width=2)
            b.line(trim,(10,9),(14,5))
            jewel(16,10)
    elif role==1:
        if marsh:
            half(18,9,6)
            b.line(gold,(11,12),(16,17),(18,16))
            b.line(gem,(17,5),(21,6),(23,9),(22,12))
            jewel(19,9,3)
            b.dot(bright,(24,5),(16,4),(12,6),(14,18))
        else:
            b.line(base,(12,11),(13,5),(17,3),(22,4),(24,8),(23,12),(20,13),width=3)
            b.line(light,(12,9),(13,5),(17,3),(22,4),(24,7))
            b.line(gold,(11,12),(14,16),(19,15))
            b.line(mid,(13,13),(9,10),(7,6),(9,5),(13,8),width=2)
            jewel(18,9,3)
    else:
        b.line(mid,(4,23),(23,4),width=3)
        b.line(light,(4,22),(22,4))
        for x,y in [(5,22),(21,6)]:
            b.poly(gold,(x-3,y),(x,y-3),(x+3,y),(x,y+3))
            jewel(x,y)
        b.line(copper,(10,17),(17,10),width=3)
        for x in [9,12,15]:
            b.line(trim,(x,25-x),(x+2,27-x))

def head():
    crown=[3,2,4,6][role]
    b.poly(deep,(4,14),(7,7),(12,crown),(17,crown+1),(22,7),(24,16),(21,22),(16,23),(13,18),(8,23),(4,22))
    b.poly(base,(5,13),(8,7),(13,crown),(18,crown+2),(22,10),(19,13),(13,11),(8,13),(6,20))
    b.line(light,(5,14),(8,7),(13,crown),(16,crown+1))
    b.line(mid,(12,crown+1),(10,10),(17,8),(14,crown+1))
    b.poly(ink,(7,14),(14,11),(21,14),(19,20),(15,23),(10,21))
    b.line(gold,(6,13),(14,10),(22,13),width=2)
    b.line(trim,(6,12),(14,9),(18,11))
    if role==0:
        b.line(mid,(7,17),(14,20),(20,17),(17,22),(14,24),(10,22),(7,18),width=2)
        b.line(bright,(8,17),(14,19),(19,17))
        b.line(gold,(14,13),(14,21),width=2)
    elif role==1:
        b.poly(mid,(5,15),(3,12),(4,7),(9,5),(14,2),(21,3),(17,6),(9,9))
        b.line(bright,(5,8),(14,2),(19,3))
        b.line(gem,(5,16),(4,23),(7,25))
    elif role==2:
        b.poly(mid,(5,13),(4,7),(10,2),(17,5),(8,9))
        b.line(trim,(4,9),(9,5),(13,5))
        b.poly(mid,(9,17),(14,18),(20,16),(19,21),(15,24),(10,21))
        b.line(light,(10,17),(14,18),(19,16))
    else:
        b.ellipse(deep,11,2,17,7)
        b.line(mid,(10,5),(12,3),(15,3))
        b.line(gold,(10,6),(18,6))
        b.line(light,(8,17),(13,18),(18,17))
    if marsh:
        for x,d in [(6,-1),(21,1)]:
            b.poly(light,(x,16),(x+3*d,12),(x+4*d,7),(x+d,9),(x,12))
            b.line(gem,(x,18),(x+2*d,15),(x+3*d,10))
    else:
        for x,d in [(6,-1),(21,1)]:
            b.line(copper,(x,15),(x+2*d,9),(x+2*d,5),width=2)
            b.line(gold,(x,8),(x+4*d,5))
            b.dot(trim,(x+4*d,5),(x+2*d,4))
    b.dot(gem,(10,15),(11,15),(16,15),(17,15))
    jewel(14,11)

def chest():
    b.poly(deep,(8,6),(13,9),(20,6),(22,12),(19,18),(22,23),(17,25),(13,22),(8,25),(6,23),(8,18),(5,11))
    b.poly(base,(6,9),(13,11),(20,9),(18,16),(8,16))
    b.line(mid,(6,12),(13,15),(19,12),width=2)
    if role==0:
        b.line(bright,(6,11),(13,14),(20,11))
        b.line(gold,(7,14),(13,17),(19,14))
    if role==1:
        b.poly(mid,(9,7),(15,12),(10,24),(7,23),(10,14))
        b.line(light,(18,8),(13,13),(10,24))
        b.line(gem,(17,14),(16,19),(18,23))
    if role==2:
        b.line(copper,(7,9),(18,17),width=3)
        b.line(gold,(8,9),(19,17))
        b.line(light,(21,12),(18,15),(9,20))
    if role==3:
        b.line(mid,(9,9),(19,17),width=3)
        b.line(trim,(18,9),(9,18),width=2)
        b.line(gold,(10,17),(6,23))
    b.line(copper,(8,17),(13,18),(19,17),width=3)
    b.line(gold,(8,16),(13,17),(19,16))
    b.rect(trim,12,17,14,18)
    b.line(light,(7,21),(9,22),(12,20))
    b.line(mid,(14,20),(18,23),(20,21))
    for x,d in [(8,-1),(19,1)]:
        reach=[6,4,5,3][role]
        b.poly(base,(x-d,5),(x+3*d,5),(x+reach*d,8),(x+reach*d,12),(x+3*d,13),(x,11))
        b.line(mid,(x+reach*d,10),(x+2*d,9),(x,6),width=2)
        b.line(bright,(x+reach*d,9),(x+3*d,5),(x-d,5))
        b.line(gold,(x+reach*d,12),(x+2*d,10),(x-d,6))
        if not marsh:
            b.dot(trim,(x+2*d,8),(x+4*d,10))
            b.line(copper,(x+2*d,14),(x+d,12))
        else:
            b.line(gem,(x+d,4),(x+reach*d,3),(x+3*d,7))
    b.line(gold,(9,5),(13,8),(18,5),width=2)
    b.line(trim,(9,4),(13,7),(18,4))
    if marsh: half(13,10,3)
    else: jewel(13,11)
    badge(13,11)

def glove():
    b.poly(deep,(4,15),(9,14),(9,7),(13,6),(17,4),(23,8),(22,14),(17,20),(15,24),(6,22))
    b.poly(base,(6,14),(12,10),(20,9),(21,15),(14,21),(7,20))
    for i in range(4):
        x,y=8+4*i,[7,4,3,6][i]
        length=[5,4,3,2][role]
        b.rect(dark,x,y,x+3,y+6)
        b.rect(mid,x,y,x+2,y+length)
        b.line(light,(x,y+length-1),(x+2,y+length-1))
        b.dot(trim,(x,y))
        if not marsh: b.line(gold,(x,y+2),(x+2,y+2))
    b.poly(mid,(3,11),(6,11),(10,14),(9,17),(6,17),(3,14))
    b.line(light,(3,11),(6,11),(9,14))
    b.poly(deep,(10,13),(16,10),(21,12),(16,18),(10,17))
    badge(15,14)
    b.poly(copper,(5,17),(16,20),(14,24),(4,21))
    b.line(gold,(5,17),(16,20))
    b.line(trim,(5,18),(11,19))
    b.line(light,(4,21),(14,24))
    jewel(10,21,1)
    if marsh: b.line(gem,(19,17),(22,12),(24,10))
    else:
        b.line(copper,(18,17),(21,15),(24,11),width=2)
        b.dot(trim,(19,17),(21,15),(23,12))
    if role==0:
        b.line(mid,(6,15),(15,18),(20,16),width=2)
        b.line(bright,(8,15),(15,17),(20,15))
    elif role==1:
        b.line(light,(14,23),(17,21),(21,21),(23,17))
        jewel(22,18,1)
    elif role==2:
        b.line(mid,(14,23),(20,20),(24,14),width=2)
        b.line(bright,(17,22),(22,19),(24,14))
    else:
        b.line(trim,(6,16),(15,20),(19,17))
        b.line(mid,(6,17),(14,22),(18,20))

def boot():
    heel=[21,20,19,18][role]
    b.poly(deep,(6,4),(19,5),(18,10),(16,16),(22,19),(25,20),(24,23),(10,24),(6,23),(6,19),(8,15))
    b.poly(base,(8,6),(17,7),(14,16),(19,20),(11,21),(8,20),(10,13))
    b.line(mid,(12,6),(11,13),(10,16),(14,19),width=3)
    b.line(light,(8,10),(9,15),(7,19))
    b.line(copper,(9,11),(16,12),(9,14),(15,15))
    b.line(gold,(9,11),(16,12))
    b.poly(mid,(16,17),(23,19),(24,21),(17,21),(14,20))
    b.line(bright,(16,17),(20,18),(22,19))
    b.rect(copper,6,heel,10,23)
    b.line(gold,(6,22),(11,22),(14,21),(19,22),(24,22))
    b.line(trim,(17,22),(22,22))
    b.poly(mid,(4,4),(13,5),(20,3),(18,9),(12,10),(6,9))
    b.line(bright,(4,4),(13,5),(20,3))
    b.line(gold,(5,8),(12,10),(18,8))
    if marsh:
        b.poly(light,(7,17),(3,13),(2,8),(6,11),(10,14))
        b.line(gem,(3,10),(7,14))
    else:
        b.line(copper,(6,6),(8,11),(7,18),width=2)
        b.line(gold,(6,7),(9,11))
        b.dot(trim,(5,15),(6,12),(7,9))
    badge(12,7)
    jewel(12,15,1)
    if role==0:
        b.poly(base,(11,18),(16,14),(20,16),(17,20),(11,20))
        b.line(bright,(11,18),(16,14),(20,16))
        b.line(gold,(16,18),(20,16))
    elif role==1:
        b.line(light,(18,8),(20,11),(20,14))
        jewel(20,14)
    elif role==2:
        b.poly(mid,(9,16),(3,17),(2,20),(7,20))
        b.line(bright,(2,20),(9,16))
    else:
        b.line(trim,(8,11),(16,13),(10,15),(15,17),(11,19))

def ring():
    b.ellipse(dark,4,7,23,24)
    b.ellipse(copper,5,7,22,23)
    b.ellipse(gold,6,9,21,22)
    b.ellipse(trim,6,9,19,21)
    b.ellipse(deep,8,10,19,20)
    b.ellipse("#00000000",9,12,18,19)
    b.line(mid,(5,13),(5,17),(8,21))
    b.line(light,(6,12),(6,17),(8,19))
    b.line(bright,(6,13),(6,15))
    if marsh:
        half(13,8,6)
        b.ellipse(base,13,5,20,12)
        b.line(gem,(14,6),(17,5),(19,8))
        b.line(gold,(20,12),(23,8),(24,5),(21,7))
        badge(16,9)
    else:
        for x,d in [(7,-1),(20,1)]:
            b.line(mid,(x,14),(x+2*d,11),(x+3*d,6),width=3)
            b.line(gold,(x,10),(x+4*d,8))
            b.line(light,(x,9),(x+2*d,5))
        jewel(13,8,5)
        b.ellipse(base,10,5,16,11)
        badge(13,8)
    b.dot(shine,(5,12),(6,11),(17,22),(18,22))

def outline():
    mask=b.image.getchannel("A")
    left,top,right,bottom=mask.getbbox()
    assert min(left,top)>=2 and max(right,bottom)<=26,(i,mask.getbbox())
    edge=[]
    for y in range(top-1,bottom+1):
        for x in range(left-1,right+1):
            if mask.getpixel((x,y)): continue
            if any(mask.getpixel((x+a,y+c)) for a,c in ((1,0),(-1,0),(0,1),(0,-1))):
                edge.append((x,y))
    b.dot(ink,*edge)

doc=Drawing(28,28,count=48,clip="regional-gear",ms=100,pivot=(14,14))
for i in range(48):
    marsh = i<24
    role = (i//6)%4
    ink,dark,deep,base,mid,light,bright,copper,gold,trim,gem,shine = ["#"+s for s in MATERIALS[i//24].split()]
    b=doc.cel("ink",i)
    [weapon,head,chest,glove,boot,ring][i%6]()
    outline()

with TemporaryDirectory() as tmp:
    path=Path(tmp)/"art"
    meta=export(doc,path,columns=48,godot=False)["clips"][doc.clip]
    sheet=Image.open(path/meta["sheets"]["paint"]).convert("RGBA")
    assert sheet.size==(1344,28)
    assert not sum(sheet.getchannel("A").histogram()[1:-1])
    target=ROOT/"apps/mobile/public/art/regional-gear.png"
    if "--check" in sys.argv:
        assert Image.open(target).convert("RGBA").tobytes()==sheet.tobytes()
    else:
        sheet.save(target,optimize=True)
    proof=Image.new("RGBA",(6*32,8*32),"#282638")
    native=set()
    for i in range(48):
        cell=sheet.crop((28*i,0,28*i+28,28))
        native.add(cell.tobytes())
        proof.alpha_composite(cell,(i%6*32+2,i//6*32+2))
    assert len(native)==48,len(native)
    dest=ROOT/"artifacts/road-gear-art"
    dest.mkdir(exist_ok=True,parents=True)
    proof.resize((768,1024),Image.Resampling.NEAREST).save(dest/"proof.png")
    print("48 original Wet Pixels cuts, 147 KiB decoded")
