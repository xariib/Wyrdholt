"""Six Four Paths encounter plates in Wet Pixels.

python -B tools/art/path-scenes.py [--check | --ship] [--proof PATH]

The 256×232 crop shares the secret chambers' 128,184 foot pin. Keep details
between the fighters, the combat lane low in contrast and the HUD clear.
The eight 48px cels sit at (104,96); the first cel doubles as the still.
"""
import argparse
import math
import random
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/four-paths"
SIZE = 256, 232
FEET = 128, 184
MOTION = 104, 96
NAMES = ("wandering_path", "last_stand", "forge_anvil", "forge_furnace", "forge_foundry", "cursed_vault")
INK, EBONY, SLATE, STEEL, SILVER = "#111926","#1e2635","#374150","#677990","#aeccda"
IRON, OAK, RUST, BRASS = "#252031","#503239","#88513d","#c17f4b"
EMBER, FIRE, GOLD, DAY = "#b83429","#fa6733","#ffb65c","#fff29d"
PINE, MOSS, LEAF, DRY = "#1a3539","#344d41","#65834f","#aaab58"
NEAREST = Image.Resampling.NEAREST


def plane(doc, name):
    doc.add_layer(name)
    return doc.cel(name)


def wash(doc, lights):
    """Stepped illumination, with a dark foreground below the combat floor."""
    src = doc.flatten().load()
    shadow = (9,18,33)
    dest = plane(doc,"light").image.load()
    for y in range(SIZE[1]):
        for x in range(SIZE[0]):
            fade = max(0, (abs(x-128)-59)//10, (70-y)//9, (y-187)//6)*.064
            rgb = src[x,y][:3]
            for u, v, w, h, color, strength in lights:
                dx, dy = abs(x-u), abs(y-v)
                if dx>w or dy>h:
                    continue
                r = math.hypot(dx/w,dy/h)
                if r < 1:
                    a = round(14*(1-r)**2)/14 * strength
                    rgb = tuple(k*(1-a)+t*a for k,t in zip(rgb,color))
            dest[x,y] = tuple(round(k*(1-fade)+t*fade) for k,t in zip(rgb,shadow))+(255,)


def bands(b, colors):
    for (y,c),(v,d) in zip(colors,colors[1:]):
        mid = tuple((n+m)//2 for n,m in zip(bytes.fromhex(c[1:]),bytes.fromhex(d[1:])))
        b.rect(c,0,y,255,v)
        b.rect(mid,0,(y+v)//2,255,v)


def course(b,rng,left,top,right,bottom,w,h,ramp):
    """Split, bevel and chip bricks or paving, retaining one dark joint."""
    shadow, face, other, rim = ramp
    b.rect(shadow,left,top,right,bottom)
    for y in range(top,bottom,h):
        x = left
        v = min(y+h-2,bottom)
        while x < right:
            u = min(x+rng.randrange(w//2,w*3//2),right)
            b.rect(rng.choice((face,face,other)),x,y,u,v)
            if u-x>6 and v-y>=2:
                b.line(rim,(x+1,y),(x+rng.randrange(2,u-x),y))
                b.dot(shadow,(x,y),(u,v))
                for _ in range((u-x)//8):
                    i,j=rng.randint(x+1,u-2),rng.randint(y+1,v-1)
                    b.line(rng.choice((face,other)),(i,j),(i+1,j))
            x = u+2


def conifer(b,rng,x,y,h,c,light=None):
    b.line(c,(x,y-h),(x,y))
    for j in range(2,h-h//7):
        r = (2*j+rng.randrange(9))//11
        v = y-h+j
        b.line(c,(x-r,v),(x+r,v))
        if light and (j+rng.randrange(2))%3==0:
            b.line(light,(x+r//2,v),(x+r,v))


def fronds(b,rng,x,y,w,h,colors):
    shade, base, face = colors
    for _ in range(w*h//13+3):
        u,v = rng.randrange(-w,w+1),rng.randrange(-h,h+1)
        if u*u*h*h+v*v*w*w>w*w*h*h:
            continue
        i,j=x+u,y+v
        b.poly(shade,(i-5,j),(i+2,j-2),(i+6,j+2),(i-1,j+3))
        b.line(base,(i-2,j),(i,j-1),(i+2,j))
        if rng.randrange(3)==0:
            b.dot(face,(i,j-1),(i+1,j-1),(i+2,j+1))


def tuft(b,rng,x,y,h):
    for _ in range(5):
        a,bend,r=x+rng.randint(-6,6),rng.randint(-3,3),rng.randint(2,h)
        b.line(rng.choice((PINE,PINE,MOSS,LEAF)),(a,y),(a+bend,y-r))
        if rng.randrange(5)==0:
            b.line(DRY,(a+bend,y-r),(a+bend+1,y-r-1))


def stony_road(b,rng):
    b.rect("#2e2f34",0,175,255,231)
    for y,c in [(173,"#454036"),(178,"#57493b"),(189,"#4c4139"),(193,"#393636"),(198,"#232e31")]:
        b.rect(c,0,y,255,231)
    for _ in range(370):
        x,y = rng.randrange(256),rng.randrange(174,199)
        w = rng.randrange(1,11)
        color = rng.choice(("#69604a","#5b4b3b","#3c3834","#333238") if y<192 else ("#323133","#293031","#192933"))
        b.line(color,(x,y),(x+w,y))
        if rng.randrange(8)==0:
            b.line("#857455" if y<192 else "#494c41",(x+1,y-1),(x+w//2,y-1))
    for x in range(0,256,3):
        y = 199+rng.randint(-3,4)
        tuft(b,rng,x,y,6)
        tuft(b,rng,x,y-23,5)
    for x in range(0,256,4):
        tuft(b,rng,x,rng.randint(204,222),15)


def dawn(b,rng):
    bands(b, [(0,"#1c3048"),(36,"#425370"),(55,"#68688a"),(75,"#b77a80"),
              (86,"#e39977"),(98,"#ffbe78"),(117,"#ffdd9c"),(232,"#243747")])
    for x,y,w,c,rim in [(70,60,35,"#795d74","#e4a178"), (176,73,53,"#926777","#ffbc78"),
                         (52,84,38,"#b97374","#ffcf83"),(221,94,46,"#d28b74","#ffcb7a")]:
        for _ in range(w//2):
            u=x+rng.randrange(-w,w)
            a=rng.randrange(3,19)
            v=y-(u-x)//9+rng.randint(-2,3)
            b.line(rim,(u,v+1),(u+a,v+1))
            b.rect(c,u,v-1,u+a,v)
    for r,c in [(13,"#ffce83"),(10,"#ffe09b"),(7,"#fff4bc")]:
        b.ellipse(c,142-r,94-r,142+r,94+r)
    b.line("#ffd58c",(129,97),(151,97))
    b.line("#ffe59b",(141,91),(158,91))
    b.poly("#ba7975",(0,118),(0,56),(28,70),(42,64),(84,91),(92,87),(125,106),
           (138,102),(158,106),(188,83),(199,86),(233,64),(255,85),(255,140))
    b.poly("#875f70",(0,128),(0,80),(36,65),(75,93),(94,100),(102,97),(123,110),
           (142,111),(160,106),(178,93),(192,99),(214,83),(255,70),(255,139))
    b.poly("#d78b72",(152,110),(178,93),(175,101),(172,99),(165,105),(167,102))
    b.poly("#ab7071",(68,88),(104,104),(80,99),(84,97))
    for i,c in enumerate(("#61556a","#465063","#2a414b")):
        for x in range(256):
            y = 116+i*6 - min(59,abs(x-138)*(3+i)//8)+round(2*math.cos(x/10+i))
            b.line(c,(x,y),(x,144))
            if rng.randrange(3)==0:
                conifer(b,rng,x,y,rng.randrange(3,8+i*5),c)


def bridge(b):
    # Three joined trestles, a bowed deck and a single rope handrail.
    for x,foot in [(90,151),(108,151),(151,152),(168,146)]:
        b.line(EBONY,(x-3,foot),(x+8,137),width=3)
        b.line(EBONY,(x,foot),(x,128),width=4)
        b.line("#906248",(x-1,foot-1),(x-1,129))
        b.line(RUST,(x,136),(x+8,foot))
        b.line(BRASS,(x-2,130),(x+1,130))
    b.poly(INK,(81,137),(108,133),(151,133),(175,136),(175,141),(151,139),(108,139),(81,142))
    b.line(RUST,(81,137),(108,133),(151,133),(175,136),width=3)
    b.line("#db9754",(81,136),(108,132),(151,132),(175,135))
    for x in range(84,175,5):
        y=133+max(0,(abs(x-129)-20)//6)
        b.line(OAK,(x,y),(x-1,y+3))
    for x in (88,108,151,170):
        b.line(EBONY,(x,121),(x,138),width=3)
        b.line(BRASS,(x-1,120),(x-1,126))
    b.line(OAK,(88,123),(96,127),(108,123),(123,128),(135,128),(151,123),(161,126),(170,123))
    b.line("#d59a5e",(88,122),(96,126),(108,122),(123,127),(135,127),(151,122),(161,125),(170,122))
    for x in (108,151):
        b.rect(INK,x-3,115,x+3,122)
        b.rect(GOLD,x-2,116,x+2,120)
        b.rect(DAY,x-1,116,x,119)
        b.poly("#402e34",(x-4,115),(x,111),(x+4,115))


def wandering(doc):
    rng = random.Random(226)
    dawn(doc.cel(),rng)
    b = plane(doc,"river")
    for y in range(124,174):
        w = min(66, (y-116)*2)
        x = 132+round(10*math.cos(y/7))
        b.line("#476576" if y<140 else "#2b4959",(x-w,y),(x+w,y))
        for _ in range(6):
            u = rng.randrange(x-w,x+w)
            c = "#6c8284" if rng.random()<.36 else "#3c5867"
            b.line(c,(u,y),(u+rng.randrange(2,8),y))
        if rng.random()<.69:
            u=142+rng.randrange(-10,6)
            b.line(rng.choice(("#9b7a67","#d19865","#8f7774")),(u,y),(u+rng.randint(3,13),y))
    bridge(plane(doc,"bridge"))
    b=plane(doc,"banks")
    b.rect("#283e38",0,168,255,184)
    for sign in (-1,1):
        for d in range(32,132):
            x = 126 + d*sign
            y = 159 - min(41,(d-31)//2) + round(5*math.sin(d/7))
            b.line("#2e4340",(x,y),(x,176))
            if d%3==0:
                tuft(b,rng,x,y+1,6)
            if d>54 and d%6==0:
                conifer(b,rng,x,y-4,rng.randint(23,54),PINE,MOSS)
        for x,y in [(62,141),(48,162),(95,132),(77,157)]:
            fronds(b,rng,128+x*sign,y,19,8,(PINE,MOSS,LEAF))
    b = plane(doc,"oak")
    for side in (-1,1):
        p=lambda u,v:(128+u*side,v)
        b.poly(INK,p(74,176),p(82,121),p(78,93),p(54,58),p(78,62),p(105,92),p(118,176))
        b.poly("#1c2a33",p(78,173),p(85,109),p(57,60),p(78,66),p(96,102),p(93,169))
        b.line("#4d4641",p(87,165),p(89,112),p(80,85),width=2)
        b.line("#35373a",p(83,140),p(85,107),p(78,89))
        b.line(MOSS,p(80,106),p(64,84),p(44,79),width=3)
        for x,y in [(68,64),(98,75),(119,89),(101,105),(50,60),(31,48),(92,35),(115,45)]:
            fronds(b,rng,*p(x,y+(8 if side==1 else 0)),28,15,("#132832","#203940","#405845"))
        for x,y in [(51,65),(84,81),(64,74),(30,62),(93,120)]:
            fronds(b,rng,*p(x,y),16,6,("#213940","#435944","#787645"))
        for x,y in [(56,153),(73,170),(99,160)]:
            fronds(b,rng,*p(x,y),16,7,(PINE,MOSS,LEAF))
    for x,y in [(60,132),(196,142)]:
        b.poly(INK,(x-8,173),(x-5,y+5),(x+1,y),(x+7,y+3),(x+10,173))
        b.poly(SLATE,(x-6,168),(x-4,y+6),(x+1,y+1),(x+6,y+4),(x+6,163))
        b.line("#7d815f",(x-5,y+7),(x+1,y+1),(x+5,y+4))
        b.line(BRASS,(x-3,y+11),(x+1,y+14),(x+4,y+10))
        b.line("#ffdc7f",(x+1,y+8),(x+1,y+21))
        fronds(b,rng,x+1,y+4,8,3,(MOSS,LEAF,DRY))
    for x in (74,84,172,184):
        for i in range(5):
            u,y=x+rng.randint(-6,6),rng.randint(155,164)
            b.line(MOSS,(u+1,174),(u,y))
            b.line(LEAF,(u,y+6),(u+3,y+3))
            b.dot("#cd7350",(u-1,y),(u+1,y),(u,y+1))
            b.dot("#ffb75a",(u,y),(u+1,y-1))
    stony_road(plane(doc,"trail"),rng)
    wash(doc,[(142,94,75,47,(255,199,112),.23),
              (108,117,23,26,(255,170,75),.36),(151,117,23,26,(255,170,75),.36)])



def torch(b,x,y):
    b.poly(IRON,(x-8,y),(x+8,y),(x+4,y+6),(x-3,y+6))
    b.line(BRASS,(x-6,y+1),(x+6,y+1))
    b.line(RUST,(x-3,y+3),(x+3,y+3))
    b.poly(EMBER,(x-6,y),(x-7,y-8),(x-3,y-6),(x-2,y-14),(x+2,y-10),
           (x+3,y-18),(x+6,y-9),(x+6,y))
    b.poly(FIRE,(x-4,y),(x-4,y-6),(x-1,y-4),(x+3,y-14),(x+4,y))
    b.poly(DAY,(x-3,y),(x-1,y-7),(x,y-3),(x+2,y-6),(x+2,y))
    b.dot(GOLD,(x-2,y-17),(x+1,y-22),(x+6,y-14))


def stand(doc):
    rng = random.Random(335)
    b = doc.cel()
    bands(b,[(0,"#172039"),(30,"#313c5d"),(64,"#536078"),(85,"#a76a74"),
             (99,"#d67263"),(114,"#f2a470"),(128,"#ffc074"),(232,"#512837")])
    for y,c,lip in ((45,"#25364d","#776077"),(71,"#404158","#ce7366"),
                    (81,"#52445c","#ef845a"),(96,"#815064","#e27857")):
        for i in range(26):
            x = rng.randrange(0,231)
            v = y+round(5*math.sin(x/37))+rng.randint(-4,3)
            w = rng.randrange(8,30)
            b.line(lip,(x,v+1),(x+w,v+1))
            b.rect(c,x,v-rng.randrange(1,4),x+w,v)
    for i,c in enumerate(["#98515b","#67415c","#38374c"]):
        for x in range(256):
            y=106+round(10*math.sin(x/22+i))+i*13+rng.randrange(4)
            b.line(c,(x,y),(x,163))
    for x,y in [(47,111),(74,124),(187,121),(218,99)]:
        b.rect("#423548",x-7,y-12,x+7,y+35)
        b.poly("#423548",(x-9,y-11),(x-3,y-21),(x+8,y-11))
        for _ in range(3):
            u,v=x+rng.randint(-6,6),rng.randint(y-16,y-10)
            b.line("#f49756",(u,v),(u,v+4))
        for i in range(22):
            u,v=x-i+rng.randrange(8)+round(3*math.sin(i/4+x)),y-23-i
            b.ellipse("#54435b",u-3,v-3,u+6,v+3)
    b = plane(doc,"gate")
    basalt = ("#1e2133","#36354a","#302f44","#665061")
    course(b,rng,0,133,255,177,20,7,basalt)
    course(b,rng,90,120,165,168,18,6,basalt)
    for x in range(89,166,10):
        b.rect(EBONY,x,114,x+6,122)
        b.rect("#504354",x+1,114,x+5,120)
        b.line("#dc8052",(x,114),(x+6,114))
    for y,c in [(121,"#c96948"),(122,"#794f51"),(125,INK)]:
        b.line(c,(90,y),(165,y))
    for i,c in enumerate([IRON,"#9d5a4b",SLATE,INK]):
        x=106+i*2
        y=124+i*2
        b.ellipse(c,x,y,255-x,165-i*2)
        b.rect(c,x,144,255-x,169)
    for x in range(116,142,5):
        b.line("#3f3440",(x,134),(x,153),width=2)
        b.line(EBONY,(x,153),(x,157))
    b.line("#4b3944",(115,145),(141,145),width=2)
    for x,y in [(82,87),(174,78)]:
        course(b,rng,x-14,y,x+14,166,14,6,basalt)
        b.rect("#202334",x-13,y+2,x-7,165)
        b.line("#503e4f",(x+9,y+8),(x+9,163),width=3)
        for j in range(-2,3):
            u=x+7*j
            b.rect(IRON,u-2,y-7,u+2,y+2)
            b.rect("#514356",u-1,y-6,u+2,y+1)
            b.line("#cc7953",(u-2,y-7),(u+2,y-7))
        for j,c in enumerate([RUST,"#514054",INK,SLATE]):
            b.line(c,(x-16,y+j),(x+16,y+j))
        for v in (y+12,y+42):
            b.rect(INK,x-2,v,x+2,v+10)
            b.rect("#884342",x-1,v+2,x+1,v+8)
            b.line("#f58646",(x,v+4),(x,v+8))
        b.line(IRON,(x,y-8),(x,y-27))
        b.poly("#802f42",(x-1,y-26),(x-10,y-26),(x-19,y-22),(x-14,y-21),
               (x-19,y-17),(x-6,y-20),(x-1,y-19))
        b.line("#dc5642",(x-1,y-25),(x-6,y-25),(x-12,y-23))
    # A forked war standard in front of the gatehouse.
    b = plane(doc,"standard")
    b.line(INK,(128,128),(128,76),width=3)
    b.line(BRASS,(127,80),(127,122))
    b.poly(IRON,(128,69),(133,77),(128,83),(123,77))
    b.poly(BRASS,(128,70),(130,77),(128,81),(125,77))
    b.line(DAY,(126,76),(128,71))
    b.line(INK,(108,85),(148,85),width=4)
    b.line(BRASS,(108,84),(148,84))
    for x in (110,146):
        b.ellipse(GOLD,x-1,84,x+1,86)
        b.line(RUST,(x,87),(x-2,96))
    b.poly("#742635",(114,85),(142,85),(142,101),(138,109),(118,109),(114,101))
    b.rect("#a62d37",119,86,138,101)
    # The upper selvage remains when the optional motion strip is absent.
    b.poly("#822736",(116,98),(138,98),(135,117),(125,124),(115,117))
    b.line("#d74936",(119,86),(119,101),width=2)
    b.line("#e99e54",(116,87),(116,100))
    b.line("#e99e54",(140,87),(140,100))
    b.line(BRASS,(124,93),(128,88),(132,93))
    b.line(DAY,(127,90),(127,94))
    b = plane(doc,"defenses")
    # Splintered palisade and dry thorns on the lower wall.
    for sign in (-1,1):
        for i in range(11):
            x,v=128+sign*(31+9*i),rng.randrange(123,143)
            b.poly(INK,(x-3,175),(x+2,175),(x+6*sign,v+7),(x+4*sign,v))
            b.line("#513642",(x,172),(x+5*sign,v+6))
            b.line(RUST,(x+4*sign,v),(x+4*sign,v+5))
        x = 128+sign*64
        b.rect(IRON,x-5,145,x+5,174)
        torch(b,x,147)
        b.line(IRON,(x,167),(x+42*sign,145),width=5)
        for i in range(14):
            u=x+sign*rng.randint(12,48)
            v=rng.randint(146,164)
            b.line(SLATE,(u-8,v+9),(u+6,v-3))
            b.line(EBONY,(u,v+3),(u+2,v-5),width=2)
        for i in range(7):
            u,v=x+sign*rng.randint(-35,52),rng.randrange(159,175)
            b.poly(INK,(u-8,v+2),(u-5,v-4),(u+2,v-7),(u+8,v))
            b.line("#6b5150",(u-5,v-4),(u+2,v-7),(u+7,v))
    floor(doc,rng,"#4c3a3b","#493539","#694f43")
    wash(doc,[(64,143,41,38,(255,115,41),.42),(192,143,41,38,(255,115,41),.42),
              (104,111,55,43,(255,139,82),.12)])


def floor(doc,rng,stone,shade,edge):
    b = plane(doc,"floor")
    b.rect(INK,0,169,255,231)
    course(b,rng,0,170,255,179,26,5,(EBONY,shade,stone,edge))
    course(b,rng,0,180,255,201,37,8,(EBONY,shade,stone,edge))
    course(b,rng,0,204,255,231,51,13,(INK,shade,stone,edge))
    b.rect(IRON,0,201,255,203)
    for _ in range(28):
        x,y = rng.randrange(256),rng.randint(204,222)
        b.line(EBONY,(x,y),(x+7,y-3),(x+9,y-7),(x+13,y-8))
        b.line(edge,(x+5,y-3),(x+7,y-6))



def chain(b,start,end,rim=STEEL):
    x,y = start
    u,v = end
    n = max(1,round(math.hypot(u-x,v-y)/5))
    b.line(INK,start,end,width=6)
    for i in range(n+1):
        a,bend=x+round((u-x)*i/n),y+round((v-y)*i/n)
        if i%2==0:
            b.ellipse(SLATE,a-3,bend-3,a+3,bend+3)
            b.ellipse(INK,a-2,bend-2,a+2,bend+2)
            b.line(rim,(a-3,bend-1),(a-1,bend-3),(a+1,bend-3))
        else:
            b.line(SLATE,(a-1,bend-3),(a+1,bend+3),width=3)
            b.line(rim,(a-1,bend-2),(a,bend+2))


def iron_band(b,x,y,w,c=RUST):
    b.rect(INK,x-w,y,x+w,y+6)
    b.rect(EBONY,x-w+1,y+1,x+w-1,y+5)
    b.line(c,(x-w+2,y+1),(x+w-2,y+1))
    for a in range(x-w+3,x+w-1,8):
        b.rect(SLATE,a,y+2,a+2,y+4)
        b.dot(c,(a,y+2))


def forge(doc,index):
    rng = random.Random(480+index)
    b = doc.cel()
    colors = [(INK,"#373343","#312937","#544044"),
              (IRON,"#4f2c34","#422832","#673637"),
              (INK,"#223443","#282942","#485361")][index]
    course(b,rng,0,0,255,177,25,11,colors)
    for x in range(0,256,28):
        for i in range(9):
            b.line(IRON,(x+i,0),(x+i,rng.randint(35,82)))
    # Overhead rafters, joined timber and oxidized iron straps.
    for sign in (-1,1):
        x = 128+sign*79
        b.rect(INK,x-10,15,x+10,176)
        for i in range(-8,9):
            b.line(rng.choice((OAK,IRON,"#402633")),(x+i,16),(x+i,173))
        b.line(RUST,(x-sign*9,13),(x-sign*9,149))
        b.line(INK,(x,113),(x-sign*67,51),width=13)
        b.line(OAK,(x,106),(x-sign*65,48),width=8)
        b.line("#8c4a3c",(x,112),(x-sign*64,56))
        for y in (22,63,104,121,160):
            iron_band(b,x,y,10)
    iron_band(b,128,54,130)
    b.rect(OAK,0,60,255,69)
    b.line(INK,(0,65),(255,65))
    b.line(RUST,(0,69),(255,69))
    b.line(IRON,(0,70),(255,70),width=2)
    for x in (20,52,84,108,148,174,205,235):
        b.rect(INK,x-3,52,x+3,72)
        b.rect(SLATE,x-2,54,x+2,69)
        for y in (57,66):
            b.rect(INK,x-1,y,x+1,y+1)
            b.dot(BRASS,(x,y))
    lights = []
    b = plane(doc,"tools")
    if index == 0:
        anvil(b,lights)
    elif index == 1:
        furnace(b,lights)
    else:
        foundry(b,lights)
    b = plane(doc,"coals")
    for x in (32,225):
        b.rect(IRON,x-25,142,x+25,171)
        iron_band(b,x,136,28)
        for i in range(42):
            u,v=x+rng.randint(-25,25),rng.randrange(130,139)
            b.poly(INK,(u-4,v),(u-2,v-5),(u+3,v-3),(u+5,v+2))
            b.line(rng.choice((RUST,EMBER,OAK)),(u-3,v-1),(u-2,v-5),(u+3,v-3))
        for u in (-8,6,14):
            torch(b,x+u,130)
        lights.append((x,125,54,60,(255,97,32),.52))
    floor(doc,rng,
          ("#49323a","#483036","#34313c")[index],
          ("#392b33","#412731","#2b2838")[index],
          ("#64403a","#7e4736","#58414b")[index])
    b=plane(doc,"reflection")
    for _ in range(32):
        y,x = rng.randrange(173,216),rng.randint(92,144)
        c=rng.choice((OAK,RUST,"#744039"))
        b.line(c,(x,y),(x+rng.randint(2,17),y))
    wash(doc,lights)


def anvil(b,lights):
    # Wall-hung weapons hang from a gold crossguard and dark hilt.
    for x,high in [(69,91),(85,104),(169,90),(187,102)]:
        b.line(IRON,(x,high-13),(x,high-1),width=5)
        b.line(RUST,(x-1,high-13),(x-1,high-2))
        b.ellipse(BRASS,x-2,high-15,x+2,high-11)
        b.poly(INK,(x-5,high),(x+5,high),(x+4,high+33),(x,high+42),(x-4,high+33))
        b.poly(STEEL,(x-3,high),(x,high),(x,high+39),(x-3,high+32))
        b.poly(SLATE,(x,high),(x+3,high),(x+3,high+32),(x,high+39))
        b.line(SILVER,(x-3,high+3),(x-3,high+30))
        b.line(RUST,(x-9,high-2),(x,high+1),(x+9,high-2),width=4)
        b.line(BRASS,(x-9,high-3),(x,high),(x+9,high-3))
        b.line(INK,(x,high+2),(x,high+9))
    chain(b,(137,62),(137,88),RUST)
    chain(b,(90,63),(90,81),RUST)
    # The hammer rests on a glowing billet, face down and handle at a rake.
    b.line(INK,(126,106),(165,81),width=8)
    b.line(OAK,(126,106),(165,81),width=5)
    b.line(BRASS,(127,103),(165,79))
    for x,y in [(147,93),(155,88),(162,83)]:
        b.line(RUST,(x-2,y-2),(x+1,y+3),width=2)
    b.poly(INK,(110,97),(132,90),(140,103),(120,113))
    b.poly(SLATE,(113,98),(130,92),(137,103),(121,111))
    b.poly(STEEL,(113,98),(120,96),(127,108),(121,110))
    b.line(BRASS,(115,98),(130,93))
    b.line(RUST,(121,110),(137,103),width=2)
    b.line(GOLD,(121,110),(126,108))
    # Horn projects to the right of a broad anvil waist.
    b.rect(IRON,98,148,154,168)
    for i in range(4):
        x=101+13*i
        b.rect("#563332",x,147,x+10,167)
        b.line("#754537",(x+1,151),(x+1,164))
    iron_band(b,126,150,31)
    b.poly(INK,(90,113),(171,113),(165,123),(150,129),(138,130),(138,134),(155,143),
           (155,149),(94,149),(94,142),(111,135),(111,127),(92,125))
    b.poly("#383345",(94,116),(166,116),(161,122),(149,127),(133,127),(134,136),
           (151,144),(98,144),(115,135),(115,125),(94,123))
    b.poly(STEEL,(93,113),(167,113),(163,118),(93,118))
    b.line(SILVER,(93,114),(128,114))
    b.line("#9f6351",(96,123),(114,125),(114,136),(100,143))
    b.line("#845342",(137,131),(137,134),(154,143))
    b.line("#b87b55",(94,143),(155,143))
    b.line(FIRE,(102,111),(146,111),width=4)
    b.line(DAY,(108,110),(135,110))
    # A ridged steel border catches the last arc of the sunset.
    b.line("#9f624a",(94,120),(145,120),(158,118))
    b.line("#342d3b",(107,122),(121,123),(120,136),(108,141))
    b.line("#9a5c4c",(150,125),(139,125),(134,130))
    b.line(BRASS,(121,127),(125,131),(130,125))
    b.line(GOLD,(125,126),(125,137))
    b.line(RUST,(120,139),(125,136),(130,139))
    b.line(BRASS,(123,146),(131,146))
    for x in (100,104,144,148):
        b.line("#995340",(x,145),(x,147))
    for x in (149,156,163):
        b.line(IRON,(x-3,190-2*x//3),(x,195-2*x//3))
    b.poly(IRON,(119,96),(125,94),(132,105),(128,107))
    b.line(BRASS,(120,96),(127,106))
    b.line("#f9a860",(118,99),(121,106))
    lights.append((121,112,52,37,(255,102,36),.38))


def furnace(b,lights):
    # Tapered chimney and a recessed, superheated combustion chamber.
    b.poly(INK,(88,174),(88,89),(106,69),(111,0),(145,0),(150,67),(168,89),(168,174))
    b.poly("#673339",(90,172),(90,91),(109,69),(114,0),(142,0),(146,70),(166,91),(166,172))
    for y in range(16,87,13):
        iron_band(b,128,y,16+max(0,(y-46)//3))
    for i,c in enumerate([IRON,RUST,BRASS,IRON,"#793239",EMBER,FIRE]):
        x=90+3*i
        b.ellipse(c,x,78+3*i,256-x,154-i*2)
        b.rect(c,x,113,256-x,148)
    b.rect(GOLD,109,138,147,148)
    for x in range(111,148,7):
        b.poly(GOLD,(x-4,143),(x,128),(x+2,120),(x+5,143))
    b.line(DAY,(110,146),(147,146),width=2)
    for x in range(108,150,8):
        b.rect(IRON,x,92,x+2,108+abs(128-x)//2)
        b.line(RUST,(x+2,98),(x+2,108+abs(128-x)//2))
    iron_band(b,128,147,42)
    for sign in (-1,1):
        x=128+56*sign
        chain(b,(x,61),(x,105),RUST)
        # Riveted breastplates with separate cheek guards and skirt lames.
        b.poly(INK,(x-16,109),(x-8,102),(x+8,102),(x+16,109),
               (x+10,115),(x+9,132),(x-9,132),(x-10,115))
        b.poly(SLATE,(x-12,109),(x-7,104),(x,109),(x+7,104),(x+12,109),
               (x+8,115),(x+6,127),(x,131),(x-6,127),(x-8,115))
        b.poly("#635061",(x-7,108),(x,113),(x,128),(x-5,125))
        b.line(BRASS,(x-7,105),(x,111),(x+7,105))
        b.line(RUST,(x-6,119),(x,123),(x+6,119))
        b.line(STEEL,(x-8,114),(x-6,123))
        for j in range(3):
            y=127+4*j
            b.line(INK,(x-7,y),(x,y+3),(x+7,y),width=5)
            b.line("#7a4d49",(x-7,y),(x,y+3),(x+7,y),width=2)
    for x in range(92,165,11):
        b.line(EMBER,(x,156),(x,163),width=4)
        b.line(GOLD,(x+1,159),(x+1,163))
    for sign in (-1,1):
        for y in range(109,147,8):
            x=128+sign*33
            b.line(IRON,(x-5,y),(x+6,y))
            b.line("#aa5842",(x-4,y+1),(x+5,y+1))
            b.rect(EBONY,x,y+3,x+2,y+5)
            b.dot(BRASS,(x,y+3))
        x = 128+sign*51
        b.poly(IRON,(x-9,119),(x-4,106),(x+8,110),(x+9,118))
        b.line(RUST,(x-6,117),(x-3,109),(x+6,112))
        b.line(BRASS,(x-6,118),(x+7,118))
    for angle in range(188,360,16):
        c,s = math.cos(math.radians(angle)),math.sin(math.radians(angle))
        b.line(IRON,(128+round(22*c),116+round(23*s)),(128+round(36*c),116+round(35*s)))
    b.poly(IRON,(121,74),(136,74),(133,92),(128,98),(123,92))
    b.line(BRASS,(123,77),(125,91),(128,94),(131,91),(134,77))
    b.line(GOLD,(126,82),(128,88),(130,82))
    lights.append((128,128,77,76,(255,107,27),.37))


def foundry(b,lights):
    for x in (71,181):
        for dx in (-9,0,9):
            chain(b,(x+dx,58),(x+dx,88+abs(dx)),RUST)
            y=92+abs(dx)
            b.ellipse(BRASS,x+dx-4,y-4,x+dx+4,y+4)
            b.ellipse(INK,x+dx-2,y-2,x+dx+2,y+2)
            b.line(GOLD,(x+dx-3,y-2),(x+dx-1,y-4))
            b.dot(SILVER,(x+dx,y+4))
        for y in (120,151):
            iron_band(b,x,y,19)
            for u in (x-10,x+1,x+13):
                b.poly(IRON,(u-4,y),(u-3,y-9),(u+3,y-9),(u+4,y))
                b.line("#916149",(u-4,y-8),(u+3,y-8))
                b.dot(GOLD,(u+1,y-8))
    # Hanging ladle and lip, tipped toward a low octagonal casting basin.
    chain(b,(93,56),(93,91))
    chain(b,(140,50),(140,101))
    b.poly(INK,(86,75),(145,94),(143,107),(125,120),(94,111))
    b.poly(SLATE,(90,78),(142,95),(140,105),(124,117),(96,110))
    b.poly("#635058",(94,81),(143,96),(137,101),(97,91))
    b.line(RUST,(92,87),(139,103),width=4)
    b.line(BRASS,(91,85),(142,102))
    b.line("#171e30",(99,107),(124,114),(136,104),width=4)
    b.poly(EMBER,(90,76),(106,74),(138,85),(145,95),(126,94))
    b.poly(GOLD,(96,78),(107,76),(136,86),(145,96),(128,92))
    b.line(DAY,(99,78),(132,89),(141,94))
    b.ellipse(IRON,105,90,120,105)
    b.ellipse(STEEL,108,93,117,102)
    b.ellipse(EBONY,110,95,116,101)
    b.poly(INK,(90,137),(105,131),(151,131),(167,138),(160,158),(140,165),(108,162))
    b.poly("#694541",(93,138),(104,135),(157,137),(164,140),(155,156),(136,160),(110,158))
    b.poly(EMBER,(92,138),(105,132),(151,132),(165,138),(152,145),(108,145))
    b.poly(GOLD,(99,138),(108,134),(151,134),(159,138),(150,143),(110,143))
    b.ellipse("#b44c35",109,136,147,141)
    b.ellipse(FIRE,114,137,142,140)
    b.line(BRASS,(94,139),(110,146),(151,146),(164,139))
    b.line(OAK,(105,146),(111,157),(136,160),width=3)
    b.line(STEEL,(143,148),(140,156))
    b.line(GOLD,(142,94),(138,137),width=3)
    b.line(FIRE,(144,95),(140,135))
    b.rect(INK,105,159,153,170)
    iron_band(b,129,160,29)
    b.line(IRON,(95,140),(109,152),(150,152),(162,142))
    b.line(BRASS,(111,151),(147,151))
    for x in range(112,151,7):
        b.line(IRON,(x,153),(x-2,159),width=2)
        b.line("#976550",(x+1,153),(x,156))
    b.line("#e38b49",(118,100),(132,108),(137,104))
    b.line("#af5440",(102,97),(105,104))
    b.dot(GOLD,(102,96),(116,104),(133,105))
    lights.extend([(140,103,53,43,(255,101,39),.28),(135,140,68,34,(255,131,45),.34)])



def vault(doc):
    rng = random.Random(851)
    b = doc.cel()
    course(b,rng,0,0,255,177,23,10,("#12172a","#252337","#2b283d","#423752"))
    b = plane(doc,"gate")
    # Three nested hoops inlaid with iron teeth.
    for r,c in [(78,INK),(73,"#584963"),(72,"#362e50"),(68,"#241b30"),
                (61,"#51425f"),(59,"#2c2743"),(54,"#6b4e5e"),(53,"#281f3a"),
                (51,"#18172e"),(47,"#32233e"),(39,"#4d3151"),(37,"#1d1b32")]:
        b.ellipse(c,128-r,119-r,128+r,119+r)
    for i in range(32):
        angle=i*math.pi/16
        def p(radius,shift=0):
            return 128+round(math.cos(angle+shift)*radius),119+round(math.sin(angle+shift)*radius)
        b.line("#272034",p(67),p(73),width=2)
        b.line("#61435e",p(77),p(82))
        b.line("#17192b",p(53),p(62),width=2)
        b.line("#805265",p(54,.02),p(61,.02))
        b.poly(INK,p(50),p(48,.065),p(41,.065),p(40),p(41,-.065),p(48,-.065))
        b.line("#694269",p(49),p(43))
        b.line("#a65376" if i%2 else "#cf6374",p(49,-.02),p(46,-.02))
        b.line("#3f2a4b",p(37),p(33))
    for sign in (-1,1):
        for v in (1,-1):
            chain(b,(128+78*sign,119+59*v),(128+23*sign,119+11*v),"#8a576e")
        x=128+69*sign
        course(b,rng,x-10,0,x+10,170,24,16,(INK,"#29233d","#2c273d","#524361"))
        b.line("#655573",(x-7*sign,17),(x-7*sign,164))
        b.line(INK,(x-5*sign,17),(x-5*sign,164),width=2)
        for y in (18,63,137,156):
            iron_band(b,x,y,14,"#7f5568")
        b.poly(INK,(x-8,127),(x,104),(x+8,127),(x+6,137),(x-6,137))
        b.poly("#b7556f",(x-5,127),(x,108),(x+5,127),(x+3,130),(x-3,130))
        b.poly("#fa827c",(x-3,126),(x,115),(x+1,129))
        b.line("#ffe89e",(x-2,126),(x-1,120))
    # Six wards around the sealed eye, one for each possible curse.
    b = plane(doc,"wards")
    runes = [
        [(0,-6),(-3,-3),(2,0),(-1,5),(3,2)],
        [(-4,-2),(0,-5),(4,-2),(0,1),(-4,-2),(0,4),(4,-2)],
        [(-4,0),(0,5),(4,0),(0,-5),(0,5)],
        [(-4,-3),(-4,2),(0,5),(4,2),(4,-3),(0,0),(-4,-3)],
        [(0,5),(-1,-5),(-4,-2),(3,3),(4,-2),(-3,4)],
        [(4,-3),(0,-5),(-4,-3),(-4,3),(0,5),(4,3),(-1,1),(-1,-2),(4,-3)],
    ]
    for i,rune in enumerate(runes):
        rad=i*math.pi/3
        x=128+round(31*math.sin(rad))
        y=119-round(31*math.cos(rad))
        for r,c in [(10,INK),(9,"#69415e"),(8,"#3d233e"),(7,"#241c34")]:
            b.ellipse(c,x-r,y-r,x+r,y+r)
        b.line("#9f345c",*((x+a,y+v) for a,v in rune),width=2)
        b.line("#ff8e86",*((x+a,y+v) for a,v in rune))
        b.dot("#ffe4ab",(x,y-4))
    for r,c in [(27,INK),(24,"#805065"),(20,"#281833"),(18,"#b23958"),(16,"#641f46")]:
        b.poly(c,(128-r,119),(128,119-r),(128+r,119),(128,119+r))
    b.poly("#351634",(114,119),(128,110),(142,119),(128,127))
    b.line("#ee7065",(114,119),(128,110),(142,119))
    b.ellipse("#f55253",124,111,132,126)
    b.line(GOLD,(128,114),(128,123),width=2)
    floor(doc,rng,"#342639","#2c2233","#57405b")
    b = plane(doc,"garnets")
    for x in (8,21,34,205,224,237):
        for i in range(3):
            u,v=x+rng.randint(-8,8),rng.randrange(167,178)
            w,h=rng.randrange(4,8),rng.randrange(9,24)
            b.poly(INK,(u-w,v),(u-w,v-h+7),(u+3,v-h),(u+w,v-3),(u,v+2))
            b.poly("#6c2a52",(u-w+1,v-1),(u-w+1,v-h+7),(u+2,v-h+2),(u+w-1,v-3),(u,v+1))
            b.poly("#b14c62",(u-w+1,v-h+8),(u+1,v-h+4),(u,v))
            b.line("#fe876f",(u-w+1,v-h+7),(u+2,v-h+2))
    for y in range(178,215,2):
        x,w=rng.randint(115,132),rng.randint(4,19)
        b.line("#81344c" if y<192 else "#4b253d",(x,y),(x+w,y))
    wash(doc,[(128,119,51,59,(254,58,102),.27),(59,124,39,42,(231,62,81),.42),
              (197,124,39,42,(231,62,81),.42)])


def motion(index):
    doc = Drawing(48,48,count=8,clip=NAMES[index].replace("_","-")+"-motion",
                  ms=150,pivot=(0,0),loop=True)
    for i in range(8):
        b=doc.cel("ink",i)
        if index==0:
            # Lantern reflection, and a ripple moving down the little weir.
            for x in (4,47):
                v=[1,2,1,1,0,1,2,0][(i+x)%8]
                b.line("#fff5bb",(x-1,23),(x-1,20-v))
                b.dot("#ffbd4f",(x-2,21-v))
            for x,y in ((33,29),(21,31),(28,44),(18,46),(39,45)):
                k=(i+x)%8
                w=4-abs(4-k)
                if w:
                    u=min(46,x+k//2)
                    b.line("#e4a95c" if k<5 else "#9a795d",(u-w,y),(min(47,u+w),y))
        elif index==1:
            # Keep the seam pinned and propagate the fold to the torn hem.
            for j in range(36):
                u=round((.9+j*.085)*math.sin((i-j/10)*math.pi/4))
                x=10+u-j//7
                y=j
                v=12+round(5*math.sin((i-j/8)*math.pi/4))
                if j<28:
                    b.line("#8a2636",(x,y),(x+28,y))
                    b.line("#bd3835",(x+v-6,y),(x+v+2,y))
                    b.line("#d4613d",(x+v-4,y),(x+v-3,y))
                    b.dot("#ffc165",(x+2,y),(x+26,y))
                    if j<=16:
                        w=8-abs(8-j)
                        b.line("#ffd575",(x+14-w,y),(x+15-w,y))
                        b.line("#e38e46",(x+14+w,y),(x+15+w,y))
                    if 5<=j<=19:
                        b.line("#ffc366",(x+14,y),(x+15,y))
                else:
                    for m,t in ((0,6),(10,4),(22,7)):
                        if j-28<t:
                            b.line("#922935",(x+m,y),(x+m+t-(j-28),y))
        elif index==2:
            # Brightening the steel releases a few cooling sparks.
            k=(i+1)%8
            w=[6,11,15,12,10,8,7,5][k]
            b.line("#fff1ac" if k<5 else "#ffd16f",(18-w,14),(18+w,14))
            for x,dx,lag in ((13,-1,1),(24,1,3),(6,-1,5),(31,2,0),(35,1,4)):
                n=(i+lag)%8
                if n<6:
                    h=12-2*n
                    b.line(DAY if n<2 else GOLD if n<4 else FIRE,
                           (x+dx*n,h),(x+dx*n,h+1))
        elif index==3:
            # Fire along the furnace throat, with cooler tongues near the rim.
            for n,x in enumerate(range(8,45,6)):
                phase=(i+3*n)%8
                h=[24,30,27,19,21,32,28,21][phase]
                dx=[0,-2,-3,-1,1,3,2,1][phase]
                b.poly(GOLD,(x-4,47),(x-3,35),(x+dx,47-h),(x+3,33),(x+4,47))
                b.poly("#ffbd61",(x-3,47),(x,31),(x+dx,52-h),(x+3,47))
                b.poly("#ffe18a",(x-2,47),(x+dx//2,54-h),(x+2,47))
                b.dot("#ffd686",(x+dx,43-h))
            b.line(DAY,(6,47),(42,47),width=2)
        elif index==4:
            # Continuous descending highlights and spreading rings in the mould.
            for j in range(42):
                x=38-j//9
                y=j
                b.dot(GOLD,(x,y))
                if (y-i*6)%15 < 8:
                    b.dot(DAY,(x-1,y))
            k=i%4
            b.ellipse("#ffbe54",29-k*2,39-k//2,38+k,43+k//2)
            b.ellipse("#ff882d",30-k*2,40-k//2,37+k,42+k//2)
            b.line("#fffabc",(30,41),(36,41))
            for n in (0,3,5):
                p=(i+n)%8
                b.dot("#fffabb" if p<4 else FIRE,(33-2*p,39-p*(8-p)//3))
        else:
            # Watchful eye, constricted to a slit before opening again.
            h = [6,7,7,6,6,4,0,3][i]
            x = [23,23,24,25,25,24,24,23][i]
            b.poly("#38192f",(11,23),(24,15),(37,23),(24,30))
            b.poly("#ee534f",(12,23),(24,23-h),(36,23),(24,23+h))
            b.line("#ffbf7e",(12,23),(24,23-h),(36,23))
            if h>0:
                b.ellipse("#ff9a4f",x-3,23-h+1,x+3,23+h-1)
                b.line("#471a33",(x,23-h+1),(x,23+h-1),width=2)
                b.dot("#ffffba",(x-2,22),(x-1,21))
            for sign in (-1,1):
                k=(i*2)%16
                b.dot("#ffb591",(24+sign*k,5+k),(24+sign*(15-k),40-(15-k)))
    return doc


def render(doc, out, file, args):
    doc.save(out/doc.clip, sheets=(doc.count,1))
    dest=out/(doc.clip+"-atlas")
    meta=export(doc,dest,columns=doc.count,godot=False)
    assert tuple(meta["pivot"])==doc.pivot
    for i,frame in enumerate(meta["clips"][doc.clip]["frames"]):
        assert frame["rect"]==[doc.width*i,0,doc.width,doc.height]
        assert frame["ms"]==doc.frames[i].ms
    with Image.open(dest/(doc.clip+".png")) as png:
        sheet=png.convert("RGBA")
    assert sheet.size == (doc.width*doc.count,doc.height)
    assert not any(sheet.getchannel("A").histogram()[1:-1])
    path=PUBLIC/file
    if args.ship:
        sheet.save(path,optimize=True)
    if args.ship or args.check:
        with Image.open(path) as packed:
            assert packed.size==sheet.size and packed.convert("RGBA").tobytes()==sheet.tobytes(),file
    return sheet


def crop_scene(image, width, height):
    """Approximate the centered combat view and its 12 CSS px margins.

    On short phones the battle viewport crops the 170px-tall logical canvas.
    """
    w, h = width//2-12, height//2
    logical = max(170,h)
    ground = logical - int(logical*.2+.5) + 1
    top = FEET[1] - ground + (logical-h)//2
    left = FEET[0] - w//2
    return image.crop((left,top,left+w,top+h)).resize((w*2,h*2), NEAREST)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--ship",action="store_true")
    mode.add_argument("--check",action="store_true")
    parser.add_argument("--proof",type=Path)
    args=parser.parse_args()
    base=ROOT/"artifacts/finish/path-scenes"
    base.mkdir(exist_ok=True,parents=True)
    out=args.proof or Path(tempfile.mkdtemp(dir=base))
    out.mkdir(exist_ok=True,parents=True)
    contacts = {(w,h):Image.new("RGBA",((w-24)*3,h*2)) for w,h in
                [(320,258),(360,324),(390,380),(412,390)]}
    changes=Image.new("RGBA",(384,288))
    for index,name in enumerate(NAMES):
        doc=Drawing(*SIZE,pivot=FEET,clip=name.replace("_","-"),loop=False)
        if index==0:
            wandering(doc)
        elif index==1:
            stand(doc)
        elif index==5:
            vault(doc)
        else:
            forge(doc,index-2)
        plate=render(doc,out,name+".png",args)
        assert plate.getchannel("A").getextrema()==(255,255)
        strip=render(motion(index),out,name+"-motion.png",args)
        frames=[]
        for i in range(8):
            cel=strip.crop((48*i,0,48*(i+1),48))
            combined=plate.copy()
            combined.alpha_composite(cel,MOTION)
            x,y=MOTION
            changes.paste(combined.crop((x,y,x+48,y+48)),(48*i,48*index))
            frames.append(combined)
        assert len({frame.tobytes() for frame in frames})==8,name
        first=frames[0]
        first.save(out/(name+".apng"),save_all=True,append_images=frames[1:],duration=150,loop=0)
        first.resize((512,464),NEAREST).save(out/(name+".png"))
        for (w,h),contact in contacts.items():
            crop=crop_scene(first,w,h)
            contact.paste(crop,((index%3)*crop.width,(index//3)*crop.height))
    for (w,h),sheet in contacts.items():
        sheet.save(out/f"crop-{w}.png")
    contact=contacts[320,258]
    contact.save(out/"contact.png")
    ImageOps.grayscale(contact).save(out/"values.png")
    changes.resize((768,576),NEAREST).save(out/"animation.png")
    print(f"{(256*232+384*48)*4:,} decoded bytes per encounter. Review {out}")


if __name__=="__main__":
    main()
