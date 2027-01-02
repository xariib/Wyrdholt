"""Wet Pixels. Eight hidden roads, their battle stages and souvenirs.

python -B tools/art/forgotten.py [--ship | --check] [--proof PATH]
"""
import argparse
from math import cos, radians, sin
from pathlib import Path
from random import Random
import subprocess
import sys
import tempfile

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".agents/skills/pixel/scripts"))
from wet_pixels.drawing import Drawing
from wet_pixels.export import export

PUBLIC = ROOT / "apps/mobile/public/art/delves"
INK, SLATE, BLUE, GREY = "#101322", "#2c3345", "#485d76", "#81a7b9"
COAL, LOG, OAK, LEAF = "#422432", "#643533", "#a85739", "#ff9d58"
BEAM, GOLD, CREAM = "#d78947", "#ffcf74", "#fff4c0"
PINE, MOSS, LIME, WAX = "#153539", "#36745b", "#9dbe62", "#e5f693"
TEAL, SEA, SKY, MINT = "#175467", "#36999b", "#6edebe", "#d0ffdf"
SCARLET, RED, HEAT = "#842a28", "#db4632", "#ff752d"
INDIGO, PURPLE, LILAC, FROST = "#412c5c", "#835996", "#d5a5eb", "#ebfaff"


def band(b,colors):
    for y,col in colors:
        b.rect(col,0,y,255,231)


def pine(b,x,y,h,c,light=None):
    b.line(c,(x,y-h),(x,y),width=3)
    for i in range(1,6):
        v=y-h+i*h//6
        w=i*h//25
        b.poly(c,(x,v-h//5),(x-w-2,v),(x+w+2,v))
        if light:
            b.line(light,(x-w,v-2),(x,v-h//5),(x+w//2,v-h//9))
            b.dot(light,(x-w//2,v-1),(x+2,v-h//10))


def dotstar(b,x,y,c):
    b.line(c,(x-2,y),(x+2,y))
    b.line(c,(x,y-2),(x,y+2))
    b.dot(CREAM,(x,y))


def lantern(b,x,y,col=HEAT,light=GOLD):
    b.ellipse(COAL,x-5,y-6,x+5,y+5)
    b.ellipse(col,x-3,y-4,x+3,y+3)
    b.line(light,(x-1,y-2),(x-1,y+2),width=2)
    b.line(INK,(x-5,y-5),(x+5,y-5),width=2)
    b.line(BEAM,(x-2,y-6),(x+3,y-6))
    b.line(INK,(x-3,y+4),(x+3,y+4))
    b.dot(CREAM,(x,y-2),(x,y))


def arch(b,x,y,w,h,body,shade,rim):
    b.ellipse(shade,x-w-4,y-h-w-4,x+w+4,y-h+w)
    b.rect(shade,x-w-4,y-h,x+w+4,y)
    b.ellipse(rim,x-w-2,y-h-w-2,x+w+2,y-h+w)
    b.rect(rim,x-w-2,y-h,x+w+2,y)
    b.ellipse(body,x-w,y-h-w,x+w,y-h+w)
    b.rect(body,x-w,y-h,x+w,y)
    b.ellipse(shade,x-w+4,y-h-w+4,x+w-4,y-h+w)
    b.rect(shade,x-w+4,y-h,x+w-4,y)
    b.line(body,(x-w-5,y-h),(x-w+5,y-h),width=3)
    b.line(body,(x+w-5,y-h),(x+w+5,y-h),width=3)
    b.line(rim,(x-w-3,y-h),(x-w+3,y-h))
    b.line(rim,(x+w-3,y-h),(x+w+3,y-h))
    for i in range(12,180,24):
        def q(r):
            return (round(x+r*cos(radians(i))),round(y-h-r*sin(radians(i))))
        b.line(shade,q(w-4),q(w+1))


def ground(b,seed,c,mid,shadow,edge,reflect,wood=False):
    rng=Random(seed+76)
    b.rect(shadow,0,162,255,231)
    for y in range(162,175,4):
        b.line(mid,(0,y),(255,y))
        b.line(c,(0,y+1),(255,y+1))
    y=174
    while y<232:
        x=-rng.randrange(22)
        h=(y-174)//9+3
        while x<256:
            w=rng.randrange(19,40)+(85 if wood else 0)
            b.rect(c,x,y,x+w,y+h)
            b.line(mid,(x+1,y),(x+w-3,y))
            b.line(shadow,(x,y+h),(x+w,y+h))
            if wood:
                for j in range(3):
                    u=x+rng.randrange(20,w-18)
                    b.line(shadow,(u,y+1+j),(u+8,y+1+j))
            elif rng.randint(0,3)==1:
                b.line(shadow,(x+11,y+h),(x+13,y+1),(x+16,y))
            if rng.randrange(3)==0:
                b.line(edge,(x+3,y),(x+6,y))
            x+=w+2
        y+=h+1
    for y in range(162,225,2):
        n=rng.randrange(1,10)
        x=128+rng.randint(-6,6)
        b.line(reflect if y<170 else edge,(x-n,y),(x+n,y))
    for i in range(50):
        x=rng.choice((rng.randrange(0,64),rng.randrange(185,256)))
        y=rng.randrange(159,177)
        b.line(mid,(x-4,y),(x,y-2),(x+4,y))
        b.dot(edge,(x,y-2))


def watch(b):
    band(b,[(0,"#153240"),(34,"#235153"),(65,"#38736d"),(90,"#68977d"),(113,"#9dba7a")])
    b.ellipse("#f1e39a",79,51,117,89)
    for x in range(0,256,7):
        pine(b,x,148,44+(x*43)%60,"#2f625c")
    for x in range(0,256,16):
        pine(b,x,160,40+(x*29)%70,"#1d4947")
    for x in (11,43,73,203,246):
        pine(b,x,165,101+(x*47)%63,INK,PINE)
    b.rect(PINE,0,137,255,161)
    for x in (99,157):
        b.rect(INK,x-10,81,x+10,163)
        b.rect(SLATE,x-7,81,x+7,155)
        for y in range(83,155,5):
            b.line(PINE,(x-7,y),(x+7,y))
            b.line("#3f595c",(x-7,y-1),(x+3,y-1))
        b.poly(INK,(x-17,84),(x,58),(x+19,84))
        b.poly(TEAL,(x-12,80),(x,60),(x-2,80))
        b.line(SEA,(x-11,79),(x,60))
        b.line(INK,(x,62),(x,51))
        b.poly(MOSS,(x,51),(x+14,55),(x+3,57),(x,59))
        b.line(WAX,(x,53),(x+8,55))
    arch(b,128,160,23,27,"#345055",INK,"#658278")
    for x in range(112,146,5):
        b.line("#324449",(x,123),(x,154),width=2)
    b.line(OAK,(112,125),(144,125))
    # Six silver threads caught by a branch.
    b.line(INK,(65,72),(96,87),(130,90),(147,83),(177,79),width=5)
    b.line(MOSS,(67,70),(97,85),(129,88),(145,81))
    for i,x in enumerate((99,111,123,136,149,158)):
        y=105+(i*7%14)
        b.line(GREY,(x,84+min(i,2)*2),(x,y))
        b.ellipse(SEA,x-2,y-2,x+2,y+2)
        b.line(MINT,(x-1,y-2),(x+1,y+1))
    for x in (76,181):
        b.line(INK,(x,95),(x,159),width=2)
        lantern(b,x,126)
    for x in (26,48,82,162,188,216):
        for y in range(133,159,5):
            u=x+(x*19+y*13)%17-9
            b.ellipse(PINE,u-12,y-4,u+10,y+6)
            b.ellipse("#2c5841",u-5,y-5,u+6,y)
            b.dot(MOSS,(u-5,y-1),(u-2,y-4),(u+1,y-4))
            b.dot("#82a259",(u+2,y-4),(u+4,y-3))
    for x in (85,168):
        for i in range(6):
            b.line("#43525a",(x,85),(x+7,85+i*5))
            b.line("#43525a",(x,95),(x+7,95+i*2))
    for x in (110,145):
        b.line(MOSS,(x,122),(x-2,130),(x+2,138),(x-2,142))
        b.dot(LIME,(x-3,131),(x+3,137),(x,141))
    ground(b,0,"#18282f","#223d3c",INK,"#335b4a",SEA)


def bell(b,x,y,r):
    b.ellipse(COAL,x-r,y-r,x+r,y+r)
    b.ellipse(LOG,x-r+2,y-r+2,x+r-2,y+r-2)
    b.poly(OAK,(x-r+2,y),(x-r//2,y-r+4),(x+2,y-r+2),(x+r-4,y-r//2),
           (x+r,y+r//2),(x+r+4,y+r),(x-r-4,y+r))
    b.poly(BEAM,(x-r+4,y),(x-r//2,y-r+5),(x-2,y-r+3),(x-r//2,y),(x-r//2,y+r-1),(x-r+1,y+r-1))
    b.poly(LOG,(x+r//2,y-r+5),(x+r,y+r-4),(x+3,y+r-4),(x+r//2,y))
    b.ellipse(INK,x-r-5,y+r-2,x+r+5,y+r+5)
    b.line(GOLD,(x-r-3,y+r-4),(x+r+3,y+r-4))
    b.ellipse(COAL,x-5,y+r,x+5,y+r+9)
    b.ellipse(OAK,x-4,y+r+2,x+4,y+r+8)
    b.dot(GOLD,(x-2,y+r+5))
    b.line(GOLD,(x-2,y-r//2),(x+3,y),(x-2,y+3),(x-2,y-r//2))


def kiln(b):
    band(b,[(0,"#210f24"),(70,"#2d1526"),(119,"#4c1e2d"),(145,"#7e302c")])
    for x in (25,81,175,231):
        b.rect(INK,x-12,0,x+12,161)
        for y in range(0,156,9):
            b.rect(COAL,x-10,y,x+10,y+7)
            b.line(LOG,(x-10,y+1),(x+10,y+1))
            b.line(SCARLET,(x-9,y+6),(x-3,y+6))
        for y in (58,92,134):
            b.rect(INK,x-14,y,x+14,y+7)
            b.line(OAK,(x-12,y+5),(x+12,y+5))
    for x in (54,128,202):
        arch(b,x,158,22,10,LOG,INK,OAK)
        for k in range(14):
            u=x-15+2*k
            b.poly(SCARLET,(u-2,159),(u+1,134+k*7%15),(u+4,159))
            b.poly(HEAT,(u-1,160),(u,147+k*11%9),(u+2,160))
            b.line(GOLD,(u,158),(u+2,159))
    for x,y,r in ((54,82,11),(202,82,11),(128,103,18)):
        for i in range(1,y-r,6):
            b.ellipse(OAK,x-2,i,x+2,i+7)
            b.ellipse(INK,x-1,i+1,x+1,i+6)
        bell(b,x,y,r)
    for x in range(40,222,11):
        b.dot(HEAT,(x,126+(x*13)%26))
    ground(b,1,"#30222a","#453039","#160f1d","#74362f",RED)


def fen(b):
    band(b,[(0,"#171b31"),(34,"#252b4c"),(58,"#404165"),(75,"#655678"),(90,"#9b717e"),
            (102,"#46506e"),(117,"#405576"),(131,"#2f475f"),(146,"#1b3853")])
    b.ellipse("#ebbd9d",111,62,143,94)
    for y in range(103,159,2):
        x=(y*53)%213
        b.line(BLUE,(x,y),(x+28,y))
        b.line("#77637b",(105+y%17,y),(141-y%13,y))
    for sign in (-1,1):
        def q(x,y):
            return (128+x*sign,y)
        b.poly(INK,q(65,150),q(74,58),q(53,16),q(93,56),q(99,119),q(116,155))
        b.line(PINE,q(80,125),q(81,58),q(68,42),width=3)
        b.line(INK,q(84,74),q(62,59),q(31,59),q(12,43),width=6)
        for x in range(24,92,5):
            y=x*31%13+54
            b.ellipse(PINE,*q(x-sign*13,y-12),*q(x+sign*13,y+6))
            b.line(PINE,q(x,y),q(x,y+24+x%15))
            b.line(TEAL,q(x+1,y),q(x+1,y+19+x%17))
        for x in range(52,127,4):
            b.line(INK,q(x,159),q(x-3,130+x*19%21))
            b.line(MOSS,q(x,158),q(x+5,137+x*11%22))
    b.poly(INK,(96,115),(111,123),(151,123),(164,114),(155,130),(104,130))
    b.line(BEAM,(99,119),(109,123),(153,123),(162,118))
    b.line(INK,(133,122),(133,87),(146,87),(146,94),width=3)
    b.line(GREY,(118,111),(102,135),width=2)
    for x,y in ((146,99),(113,115),(70,111),(181,92),(96,137),(164,130)):
        lantern(b,x,y,SEA,SKY)
        for u in range(max(y+8,132),157,3):
            b.line(SEA,(x-u%5,u),(x+3,u))
    ground(b,2,"#212638","#364055","#111523","#344960",TEAL,True)


def court(b):
    band(b,[(0,"#21101f"),(81,"#331c2c"),(121,"#4d2335")])
    for x in (22,76,180,234):
        b.rect(INK,x-14,0,x+14,160)
        b.rect(COAL,x-10,0,x+10,160)
        b.line(LOG,(x-8,0),(x-8,160),width=4)
        b.line(OAK,(x-4,0),(x-4,160))
        for y in (68,139):
            b.rect(LOG,x-12,y,x+12,y+8)
            b.line(BEAM,(x-12,y),(x+12,y))
            b.line(OAK,(x-10,y+7),(x+10,y+7))
    for x in (50,128,206):
        arch(b,x,156,30 if x==128 else 13,59,LOG,INK,OAK)
        b.poly("#702033",(x-10,54),(x+10,54),(x+10,131),(x,122),(x-10,131))
        for s in (-1,1):
            b.line(BEAM,(x+s*8,54),(x+s*8,126))
    # Cracked crown above the last place setting.
    b.poly(BEAM,(105,86),(117,98),(125,86),(127,99),(124,110),(113,109))
    b.poly(OAK,(131,89),(138,99),(151,86),(144,109),(128,110),(132,101))
    b.line(GOLD,(105,86),(114,109),(124,110))
    b.line(LEAF,(128,109),(143,108),(151,86))
    for x in (116,138):
        b.ellipse(SCARLET,x-2,102,x+2,106)
        b.dot(LEAF,(x-1,103))
    b.rect(INK,56,138,200,163)
    b.rect(LOG,59,139,197,143)
    b.rect("#761e34",109,139,147,161)
    b.line(BEAM,(59,138),(197,138))
    b.line(BEAM,(112,139),(112,161))
    b.line(BEAM,(144,139),(144,161))
    for i in range(2):
        b.line(OAK,(121+i,151),(128,143+i),(135-i,151),(128,159-i),(121+i,151))
        b.dot(BEAM,(126+i,151),(129+i,151))
    for x in (84,104,152,172):
        b.line(COAL,(x,145),(x,159),width=3)
        b.line(LOG,(x-1,145),(x-1,151),(x+3,155))
    for x in (65,88,105,143,163,187):
        b.rect(BEAM,x,125,x+1,137)
        b.ellipse(HEAT,x-1,119,x+2,124)
        b.line(CREAM,(x,121),(x,124))
        b.ellipse(OAK,x-5,136,x+5,137)
    for x in (74,97,128,153,176):
        b.ellipse(LOG,x-6,133,x+6,137)
        b.line(BEAM,(x-6,133),(x+6,133))
    ground(b,3,"#241c2a","#392733","#140e18","#5a3540",OAK)


def peaks(b):
    band(b,[(0,INK),(47,"#132337"),(67,"#203551"),(89,"#305977"),(104,"#49818e"),(117,"#6b9da7")])
    for x in range(256):
        y=round(89+14*sin(x/18)+4*sin(x/6))
        b.line("#235974",(x,y-12-x%5),(x,y+3))
        b.line("#307b85",(x,y-7-x%3),(x,y+2))
        if x%4:
            b.line("#4ab599",(x,y-4-x%4),(x,y))
            b.dot(SKY,(x,y))
    for x in range(7,246,13):
        b.dot(GREY,(x,29+x*29%80))
    for x,y,w in ((24,68,62),(68,95,60),(116,117,43),(174,90,54),(198,81,45),(219,68,59),(242,87,56)):
        b.poly("#1e3550",(x-w,162),(x,y),(x+w,162))
        b.poly("#416887",(x,y),(x-3,y+21),(x+8,y+33),(x-w+8,158))
        b.poly("#84a8b6",(x-w//2,(y+162)//2),(x,y),(x+5,y+14),(x,y+10),
               (x-7,y+24),(x-10,y+19))
        b.line("#bdd8e0",(x-3,y+6),(x,y),(x+4,y+11))
    for x in range(0,256,11):
        pine(b,x,165,11+(x*19)%19,"#13233a","#42607a")
    for x in (11,43,69,177,190,224,241):
        pine(b,x,164,45+(x*43)%31,INK,"#507995")
    b.poly("#223853",(0,138),(78,144),(130,156),(182,151),(255,132),(255,169),(0,169))
    b.line("#7395a9",(0,138),(78,144),(130,156),(182,151),(255,132),width=2)
    for i,w in enumerate((16,13,9,6,4)):
        x,y=128+i%2,149-i*7
        b.ellipse(INK,x-w,y-5,x+w,y+5)
        b.ellipse(BLUE,x-w+2,y-4,x+w-2,y+2)
        b.ellipse("#8cb6c1",x-w+2,y-4,x+w-3,y-1)
        b.line(FROST,(x-w+4,y-4),(x+1,y-4))
    dotstar(b,121,108,SKY)
    dotstar(b,138,99,FROST)
    b.line(GREY,(128,118),(151,97),width=2)
    b.line(INK,(151,97),(151,104))
    lantern(b,151,108,SEA,MINT)
    ground(b,4,"#324963","#476283","#1e3047","#62869c",SKY)
    for x in (12,55,160,197,225):
        y=163+x%3
        b.ellipse("#4c6984",x-12,y-5,x+15,y+2)
        b.ellipse("#85a7b6",x-11,y-6,x+12,y-3)


def below(b):
    band(b,[(0,"#237f96"),(45,"#205f80"),(74,"#194665"),(119,"#112f4f"),(140,"#111f37")])
    for x in range(18,320,45):
        b.poly("#1a4c6a",(x,55),(x+15,55),(x-22,111),(x-54,118))
        b.poly("#266583",(x+1,23),(x+4,23),(x-36,92))
    for x in (43,73,112,150,179,213):
        h=83+x*53%33
        b.rect("#12293e",x-13,h,x+13,156)
        b.poly("#12293e",(x-15,h),(x,h-17),(x+14,h))
        for i in range(-1,2):
            b.rect(TEAL,x+6*i,h+4,x+2+6*i,h+8)
    # The palace is shaped after a scallop shell.
    for r in range(0,13):
        a=radians(-160+r*12)
        x,y=128+round(39*cos(a)),123+round(42*sin(a))
        b.ellipse("#17273b",x-8,y-7,x+8,y+9)
        b.ellipse("#447089",x-6,y-5,x+6,y+6)
        b.poly("#29445a",(128,123),(x-4,y),(x+5,y-3))
        b.line(SEA,(128,123),(x,y))
        b.dot(SKY,(x-1,y-3))
    b.rect("#14273a",82,119,174,157)
    for x in (95,111,128,145,161):
        arch(b,x,155,8,24,TEAL,INK,BLUE)
        b.rect(SEA,x-2,128,x+2,144)
        b.line(SKY,(x-1,129),(x-1,139))
    b.ellipse(TEAL,116,100,140,124)
    b.ellipse(SEA,118,102,138,122)
    b.ellipse(SKY,119,103,135,118)
    b.ellipse(MINT,122,103,128,110)
    for x in (21,68,188,234):
        b.rect(INK,x-9,0,x+9,159)
        b.rect("#142638",x-5,0,x+6,150)
        b.line(TEAL,(x,10),(x,144),width=2)
        for y in (58,92,139):
            b.rect(INK,x-12,y,x+12,y+5)
            b.line(BLUE,(x-9,y),(x+11,y))
    for x in (45,78,171,210):
        b.line(TEAL,(x,158),(x+7,138),(x+2,120),width=3)
        b.line(TEAL,(x+6,137),(x+12,129),(x+12,124),width=2)
        b.line(SEA,(x+1,119),(x+5,128))
        b.line(INK,(x+12,125),(x+12,117))
        lantern(b,x+12,118)
    for x in range(4,251,13):
        y=70+x*37%75
        b.ellipse(TEAL,x-1,y-1,x+1,y+1)
        b.dot(GREY,(x,y-1))
    ground(b,5,"#122134","#193549","#0b182c","#214c61",SEA)


def mirror(b):
    band(b,[(0,"#1b1529"),(65,"#291f38"),(91,"#493257"),(138,"#281f3b")])
    for x in (24,72,184,232):
        arch(b,x,164,21,81,INDIGO,INK,PURPLE)
        b.rect(INDIGO,x-12,94,x+12,156)
        for i in range(20):
            y=92+4*i
            u=x-13+(1 if i<10 else -1)*(i%10)*2
            b.line(PURPLE,(u,y),(u+17,y))
            b.line("#593761",(u+2,y+1),(u+18,y+1))
            b.line(SLATE,(u+19,y),(u+21,y+3))
    b.poly(INK,(128,51),(168,108),(128,162),(87,108))
    b.poly("#ab7049",(128,57),(164,108),(128,157),(91,108))
    b.poly(INDIGO,(128,60),(162,108),(128,153),(93,108))
    b.poly("#362051",(128,80),(148,108),(128,138),(108,108))
    b.poly("#76518c",(128,80),(148,108),(134,109),(128,138),(108,108))
    b.poly("#2d395d",(128,82),(123,104),(109,108))
    b.poly("#4a7b96",(129,84),(124,105),(146,108))
    b.poly("#333766",(126,112),(133,111),(128,136),(109,109))
    b.line(LILAC,(108,108),(128,79),(148,108),(128,138),(108,108))
    b.line(MINT,(113,100),(119,105),(139,88))
    b.line(SKY,(143,102),(115,123))
    b.line(INK,(132,77),(128,93),(134,98),(118,118),(124,124),(123,134),width=2)
    b.line(GOLD,(133,77),(129,93),(135,98),(119,118),(125,124),(124,134))
    for x,y in ((68,109),(94,83),(106,131),(145,143),(154,87),(180,103),(168,132)):
        b.poly(PURPLE,(x,y-10),(x+5,y),(x-1,y+7),(x-5,y))
        b.line(LILAC,(x-5,y),(x,y-10),(x,y+5))
        b.line(BLUE,(x,y+4),(x-2,y-1))
    ground(b,6,"#211a33","#332448","#100e21","#4a335e",PURPLE)


def root(b):
    band(b,[(0,"#50323e"),(75,"#785344"),(92,"#a06c45"),(105,"#d99454"),(119,"#855141")])
    b.ellipse("#e2ab62",94,71,162,140)
    b.ellipse("#915038",103,83,153,132)
    b.ellipse("#4c3032",109,89,147,127)
    for side in (-1,1):
        def q(x,y):
            return (128+x*side,y)
        b.poly(INK,q(133,0),q(41,0),q(52,47),q(23,82),q(53,110),q(43,142),q(0,145),q(0,168),q(133,168))
        for x,y,h in ((94,12,30),(38,49,26),(61,85,23),(14,131,12),(90,145,9)):
            path=((x+24,y-52),(x,y-14),(x+4,y+13),(x-24,y+31),(x-49,y+34))
            for dx,stroke,col in ((0,h,COAL),(-3,h//2,LOG),(-4,h//6,OAK),(-6,1,BEAM)):
                b.line(col,*(q(u+dx,v) for u,v in path),width=stroke)
            for i in range(1,6):
                b.line(PINE,q(x-i*3,y+28),q(x-i*3,y+41+i*7%25))
                b.dot(MOSS,q(x-i*3+1,y+37),q(x-i*3-1,y+31))
        for x,y in ((48,56),(26,88),(66,119),(40,146),(86,112),(95,143)):
            b.line(OAK,q(x,y),q(x-9,y-7),q(x-13,y-17),width=2)
            b.poly(MOSS,q(x-10,y-9),q(x-24,y-10),q(x-21,y-15))
            b.poly(LIME,q(x-13,y-16),q(x-16,y-27),q(x-10,y-24))
            b.dot(WAX,q(x-13,y-24),q(x-16,y-12))
    # Seed hanging by the final thread.
    b.line(GOLD,(128,0),(128,99))
    b.poly(INK,(128,93),(142,113),(137,125),(126,134),(114,115))
    b.poly("#a86532",(128,95),(140,114),(136,123),(126,131),(116,114))
    b.poly(GOLD,(128,98),(132,114),(126,130),(117,114))
    b.line(CREAM,(127,99),(119,114),(126,128))
    b.line(MOSS,(127,129),(130,116),(134,112))
    b.poly(SKY,(130,118),(132,108),(138,109))
    for x in range(15,236,13):
        dotstar(b,x,71+(x*19)%67,GOLD)
    ground(b,7,"#281e27","#443032","#161521","#613d2b",BEAM,True)


PLATES = (
    ("forgotten_watch",watch),("silent_kiln",kiln),("drowned_lanterns",fen),("broken_crown",court),
    ("white_silence",peaks),("city_below",below),("mirror_kingdom",mirror),("first_root",root),
)


def stages():
    for name,draw in PLATES:
        d=Drawing(256,232,clip=name,pivot=(128,184))
        draw(d.cel())
        yield d


def souvenirs():
    d=Drawing(24,24,clip="souvenirs",pivot=(12,20),count=8)
    # Green Watch Pennant.
    b=d.cel("ink",0)
    b.rect(INK,4,1,7,23)
    b.rect(BEAM,5,3,6,21)
    b.line(CREAM,(5,5),(5,18))
    b.ellipse(GOLD,4,1,7,4)
    b.poly(INK,(7,3),(12,2),(22,6),(18,11),(22,15),(16,16),(7,13))
    b.poly(MOSS,(7,4),(12,3),(20,6),(16,11),(20,14),(16,15),(7,12))
    b.line(SKY,(7,4),(12,3),(19,6))
    b.line(GOLD,(8,11),(14,13),(18,13))
    b.line(CREAM,(10,6),(14,10),(10,9),(14,6))
    b.dot(WAX,(12,10),(16,8))
    # Tuning Bell.
    b=d.cel("ink",1)
    b.ellipse(INK,9,0,15,7)
    b.line(GOLD,(10,3),(12,1),(14,3))
    b.ellipse(COAL,8,14,16,22)
    b.ellipse(OAK,10,16,14,20)
    b.dot(GOLD,(11,19))
    b.poly(INK,(2,17),(5,13),(6,7),(9,4),(15,4),(18,7),(19,13),(22,17))
    b.poly(OAK,(4,16),(7,12),(8,7),(10,5),(14,5),(17,8),(18,14),(20,16))
    b.poly(BEAM,(6,15),(9,7),(13,6),(11,11),(12,15))
    b.line(GOLD,(5,15),(19,15))
    b.line(CREAM,(10,6),(9,9),(9,12))
    b.dot(GOLD,(12,10),(13,11),(14,10))
    # Ferry Lamp.
    b=d.cel("ink",2)
    b.ellipse(BEAM,8,1,15,8)
    b.ellipse(INK,9,2,14,7)
    b.poly(INK,(2,9),(12,3),(21,9),(18,10),(17,21),(6,21),(5,10))
    b.line(GOLD,(4,8),(12,4),(19,8))
    b.rect(TEAL,7,10,16,18)
    b.ellipse(SEA,8,11,15,18)
    b.poly(SKY,(10,17),(10,13),(14,10),(13,14),(15,17))
    b.line(MINT,(12,12),(11,17))
    for y in (9,19):
        b.line(BEAM,(6,y),(17,y))
        b.line(GOLD,(7,y),(10,y))
    # Copper Crown.
    b=d.cel("ink",3)
    b.poly(INK,(1,4),(7,10),(12,2),(17,10),(22,4),(20,20),(4,20))
    b.poly(OAK,(2,6),(7,12),(12,4),(17,12),(21,6),(19,18),(5,18))
    b.line(LEAF,(3,8),(7,12),(12,4),(17,12),(20,8))
    b.line(GOLD,(4,14),(19,14))
    b.line(BEAM,(4,18),(19,18))
    for x in (6,12,17):
        b.ellipse(SCARLET,x-1,13,x+1,17)
        b.dot(CREAM,(x,14))
    # Silver Star with a cold blue core.
    b=d.cel("ink",4)
    for a in range(0,360,45):
        r=11 if a%90==0 else 8
        dx,dy=cos(radians(a)),sin(radians(a))
        def q(u,v):
            return round(12+u*dx-v*dy),round(12+u*dy+v*dx)
        b.poly(INK,q(0,-4),q(r,0),q(0,4))
        b.poly(GREY,q(2,-2),q(r-1,0),q(2,2))
        b.line(FROST,q(2,-1),q(r-1,0))
    b.ellipse(TEAL,8,8,15,15)
    b.ellipse(SKY,10,10,13,13)
    b.dot(FROST,(10,10))
    # Spiral Horn.
    b=d.cel("ink",5)
    b.ellipse(INK,2,3,22,22)
    b.poly(GREY,(2,10),(15,2),(21,9),(20,17),(12,21),(8,20))
    b.ellipse(SEA,7,6,19,18)
    b.line(MINT,(4,10),(9,5),(15,5),(19,10),(16,16),(10,16),(8,11),(13,9),(14,12),(12,13))
    b.line(TEAL,(4,14),(7,17),(11,19))
    for x in (8,11,15):
        b.dot(GOLD,(x,18))
    # Gilt Mirror.
    b=d.cel("ink",6)
    b.rect(INK,9,11,14,23)
    b.rect(BEAM,11,15,12,22)
    b.ellipse(INK,3,0,20,18)
    b.ellipse(BEAM,4,1,19,17)
    b.ellipse(GOLD,5,2,18,16)
    b.ellipse(INDIGO,6,3,17,15)
    b.ellipse(PURPLE,7,4,15,14)
    b.line(LILAC,(7,10),(13,4),width=2)
    b.line(SKY,(10,14),(16,8))
    dotstar(b,13,7,MINT)
    # First Seed.
    b=d.cel("ink",7)
    b.poly(INK,(11,2),(20,9),(21,14),(15,21),(10,22),(3,15),(4,8))
    b.poly(OAK,(11,4),(18,9),(19,14),(13,20),(9,20),(5,14),(5,9))
    b.poly(BEAM,(10,5),(14,8),(11,17),(10,20),(5,14),(6,8))
    b.line(CREAM,(9,7),(7,10),(7,14))
    b.line(GOLD,(12,19),(11,14),(16,5))
    b.poly(MOSS,(14,9),(14,4),(22,2),(19,8))
    b.line(WAX,(15,7),(20,3))
    return d


def routes(plates):
    d=Drawing(192,52,clip="routes",pivot=(96,46),count=8)
    for i,p in enumerate(plates):
        b=d.cel("ink",i)
        b.image.paste(p.flatten(0).crop((32,90,224,142)))
        # A low berm and two charted roads. Keep both paths in the 320px crop.
        for sign,tone in ((-1,SKY),(1,GOLD)):
            def q(x,y):
                return (96+x*sign,y)
            base=(PINE,COAL,TEAL,COAL,BLUE,TEAL,INDIGO,LOG)[i]
            b.poly(INK,q(99,16),q(67,21),q(51,32),q(24,36),q(4,51),q(99,51))
            b.poly(base,q(99,21),q(68,23),q(50,34),q(26,38),q(11,51),q(99,51))
            for x in range(39,93,9):
                y=36+(x*37)%11
                b.line(INK,q(x,y),q(x+3,y-1),q(x+7,y-1))
            path=((11,51),(26,45),(39,45),(56,36),(49,31),(49,25),(54,20))
            b.line(INK,*(q(x,y) for x,y in path),width=5)
            b.line(tone,*(q(x,y) for x,y in path),width=1)
            for x,y in path[1:-1]:
                b.ellipse(INK,*q(x-sign*2,y-2),*q(x+sign*2,y+2))
                b.dot(CREAM,q(x,y))
            b.poly(INK,q(54,5),q(63,14),q(54,24),q(45,14))
            b.line(tone,q(54,7),q(61,14),q(54,21),q(47,14),q(54,7))
            b.line(tone,q(52,11),q(56,14),q(52,17))
            b.dot(CREAM,q(54,14))
    return d


def halo():
    d=Drawing(32,32,clip="heirloom",pivot=(16,16),count=10,ms=160)
    code = """
import { createFrame, painterFor, sparkle, hex } from "./.agents/skills/pixelfx/src/core/index.js";
for(let i=0;i<10;i++){
  const f=createFrame(32,32);
  for(const [x,y,t] of [[5,10,3],[10,5,5],[25,7,7],[27,24,2],[9,27,6]]){
    const r=[1,2,1][i-t+1]??0;
    if(r) sparkle(painterFor(f),x,y,r,hex("#ffffcc"),hex("#6edebe"),0);
  }
  process.stdout.write(new Uint8Array(f.color.buffer));
}"""
    rgba=subprocess.check_output(["node","--input-type=module","-e",code],cwd=ROOT)
    for i in range(d.count):
        d.cel("ink",i).image.frombytes(rgba[4096*i:4096*(i+1)])
    return d


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--ship", action="store_true")
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--proof", type=Path)
    args = parser.parse_args()
    (ROOT / "artifacts").mkdir(exist_ok=True)
    out = args.proof or Path(tempfile.mkdtemp(dir=ROOT / "artifacts", prefix="delve-"))
    out.mkdir(exist_ok=True,parents=True)
    size = 0
    plates=list(stages())
    maps,tokens,glint=routes(plates),souvenirs(),halo()
    for doc in [*plates,maps,tokens,glint]:
        columns=1 if doc is maps else doc.count
        doc.save(out / doc.clip, sheets=(columns,doc.count//columns))
        dest = out / (doc.clip+"-atlas")
        meta = export(doc, dest, columns=columns, godot=False)
        assert tuple(meta["pivot"]) == tuple(doc.pivot)
        name = doc.clip+".png"
        with Image.open(dest / name) as png:
            image = png.convert("RGBA")
        assert not any(image.getchannel("A").histogram()[1:-1])
        for i, frame in enumerate(meta["clips"][doc.clip]["frames"]):
            assert frame["rect"] == [doc.width*(i%columns),doc.height*(i//columns),doc.width,doc.height]
            assert frame["ms"] == doc.frames[i].ms
        size += image.width*image.height*4
        if args.ship:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            image.save(PUBLIC / name, optimize=True)
        if args.check or args.ship:
            with Image.open(PUBLIC / name) as shipped:
                assert image.size == shipped.size and image.tobytes() == shipped.convert("RGBA").tobytes(), name
    sheet=Image.new("RGBA",(640,392),INK)
    frames=[]
    for i,plate in enumerate(plates):
        x,y=160*(i%4),196*(i//4)
        sheet.paste(plate.flatten(0).crop((48,74,208,202)),(x,y))
        sheet.paste(maps.flatten(i).crop((16,0,176,52)),(x,y+132))
        sheet.alpha_composite(tokens.flatten(i),(x+68,y+168))
    for i in range(glint.count):
        frame=Image.new("RGBA",(256,32),INK)
        for j in range(tokens.count):
            frame.alpha_composite(tokens.flatten(j),(j*32+4,4))
            frame.alpha_composite(glint.flatten(i),(j*32,0))
        frames.append(frame.resize((1024,128),Image.Resampling.NEAREST))
    sheet=sheet.resize((1280,784), Image.Resampling.NEAREST)
    sheet.save(out / "contact.png")
    ImageOps.grayscale(sheet).save(out / "value.png")
    frames[4].save(out / "icons.png")
    frames[0].save(out / "icons.webp", save_all=True, append_images=frames[1:], duration=160, lossless=True, loop=0)
    print(f"{size:,} decoded RGBA bytes")


if __name__ == "__main__":
    main()
