"""런처 그림. python art.py 로 전부 다시 만든다. 색과 도트 방식은 제작/로고/build.py, 버튼은 제작/대화창/art.py 와 같다."""
import os,sys,math,random
from PIL import Image,ImageDraw,ImageFont
os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,'../../로고')
from build import *
IMG='../app/assets/images/'; C=IMG+'city/'
def hero():
    """1칸이 화면 3픽셀. 가운데 350칸이 기본 창에 보이고, 창을 키우면 양옆이 더 보인다."""
    W_,H_=720,250; hz=128; im=Image.new('RGB',(W_,H_)); grad(im,0,hz+30,SKY); d=ImageDraw.Draw(im); r=random.Random(5); lx=430
    x=-6; i=0
    while x<W_:
        w=r.randint(16,30); tower(d,x,w,r.randint(56,92),hz+2,FAR,0,i); x+=w+r.randint(1,10); i+=1
    beam(im,lx,62,math.pi*.985,.10,330); beam(im,lx,62,-.05,.12,260)
    x=4
    while x<W_:
        w=r.randint(18,30)
        if not lx-46<x<lx+30: tower(d,x,w,r.randint(40,84),hz+2,MID,r.choice((0,0,2,3,-2,-3)),100+i,.045,EDGE)
        x+=w+r.randint(12,34); i+=1
    cx=lx-46
    for y in range(76,hz): d.point((cx+(y%2),y),NEAR); d.point((cx+6-(y%2),y),NEAR); y%4 or d.line([cx,y,cx+6,y],fill=NEAR)
    d.line([cx-24,84,cx+24,72],fill=NEAR); d.line([cx-24,87,cx+24,75],fill=NEAR); d.line([cx-20,86,cx-20,102],fill=NEAR)
    d.polygon([(lx-32,hz+4),(lx-20,hz-8),(lx-6,hz-13),(lx+14,hz-12),(lx+27,hz-4),(lx+34,hz+4)],fill=NEAR)
    lighthouse(d,lx,hz-11,48,1.25); glow(im,lx,62,34); lighthouse(d,lx,hz-11,48,1.25)
    sea(im,hz+2,light=lx)
    # 물 위로 남은 지붕과 떠다니는 배
    for bx,by,s in((500,hz+26,1),(250,hz+18,1),(610,hz+40,1)):
        d.polygon([(bx-15,by),(bx+17,by),(bx+12,by+6),(bx-11,by+6)],fill=NEAR); d.rectangle([bx-6,by-6,bx+3,by-1],fill=MID); d.rectangle([bx-3,by-4,bx-2,by-3],fill=AMB[2]); d.line([bx+8,by-13,bx+8,by-1],fill=NEAR); d.line([bx-16,by+7,bx+18,by+7],fill=FOAM[1])
    p=im.load()
    for _ in range(420):
        x,y,n=r.randrange(8,W_),r.randrange(H_-8),r.randint(3,6)
        for k in range(n): q=p[x-k//3,y+k]; p[x-k//3,y+k]=tuple(int(q[j]*.7+SKY[6][j]*.3) for j in range(3))
    return im
def plate(w,h,top,mid,low,line):
    im=Image.new('RGBA',(w,h)); d=ImageDraw.Draw(im); A=lambda c:c+(255,)
    d.rectangle([0,0,w-1,h-1],fill=A(INK)); d.rectangle([1,1,w-2,h-2],fill=A(EDGE)); d.rectangle([2,2,w-3,h-3],fill=A(INK)); a,b,c,e=3,3,w-4,h-4; n=e-b
    p=im.load()
    for y in range(b,e+1):
        t=(y-b)/n*2
        for x in range(a,c+1): i=min(int(t),1); f=t-i; p[x,y]=A((top,mid,low)[i+1] if f*16>B4[y%4][x%4]+.5 else (top,mid,low)[i])
    d.line([a,b,c,b],fill=A(line)); d.line([a,e,c,e],fill=A(tuple(v//2 for v in low)))
    r=random.Random(w)
    for _ in range(w//9):
        x=r.randrange(a,c-6); y=r.choice((e-1,e-2,b+1)); d.line([x,y,x+r.randint(2,6),y],fill=A(H('#6e3417')))
    for x,y in((6,6),(w-7,6),(6,h-7),(w-7,h-7)): d.rectangle([x-1,y-1,x,y],fill=A(STEEL[1])); d.point((x+1,y+1),fill=A(INK))
    for X in(0,1,w-2,w-1):
        for Y in(0,1,h-2,h-1):
            if (X in(0,w-1))or(Y in(0,h-1)): p[X,Y]=(0,0,0,0)
    return im
FONT='../app/assets/fonts/GmarketSansBold.ttf'
def ktext(t,size,cols,out=INK):
    f=ImageFont.truetype(FONT,size); l,tp,r_,b=f.getbbox(t); m=Image.new('L',(r_-l+4,b-tp+4)); ImageDraw.Draw(m).text((2-l,2-tp),t,font=f,fill=255); q=m.load(); im=Image.new('RGBA',m.size); p=im.load(); on=lambda x,y:0<=x<m.width and 0<=y<m.height and q[x,y]>118
    for y in range(m.height):
        for x in range(m.width):
            if on(x,y): p[x,y]=cols[min(len(cols)-1,(y-2)*len(cols)//max(1,m.height-4))]+(255,)
            elif out and any(on(x+i,y+j) for i in(-1,0,1) for j in(-1,0,1)): p[x,y]=out+(255,)
    return im
def anchor(im,x,y,c):
    d=ImageDraw.Draw(im); c=c+(255,)
    d.rectangle([x-2,y-9,x+1,y-6],outline=c); d.rectangle([x-1,y-6,x,y+8],fill=c); d.rectangle([x-4,y-4,x+3,y-3],fill=c)
    for i in range(7): yy=y+8-(i*i)//7; d.rectangle([x-1-i,yy-1,x-1-i,yy],fill=c); d.rectangle([x+i,yy-1,x+i,yy],fill=c)
    d.rectangle([x-9,y+1,x-7,y+2],fill=c); d.rectangle([x+6,y+1,x+8,y+2],fill=c)
def play():
    im=plate(200,50,AMB[2],AMB[1],AMB[0],AMB[3]); t=ktext('게임 시작',19,(AMB[4],(255,255,255),AMB[4])); x=(200-t.width)//2+6; im.alpha_composite(t,(x,(50-t.height)//2)); anchor(im,x-16,25,INK); anchor(im,x-17,24,AMB[4])
    d=ImageDraw.Draw(im); X=x+t.width+8
    for o,c in((1,INK),(0,AMB[4])): [d.line([X+i+o,25-6+i+o,X+i+o,25+6-i+o],fill=c+(255,)) for i in range(7)]
    return im
def ic(rows,cols):
    im=Image.new('RGBA',(max(map(len,rows)),len(rows)))
    for y,l in enumerate(rows):
        for x,c in enumerate(l):
            if c in cols: im.putpixel((x,y),cols[c]+(255,))
    return im
L,M_,S,A2,A3,K=STEEL[0],STEEL[2],STEEL[3],AMB[2],AMB[3],INK
P={'#':L,'+':M_,'-':S,'a':A2,'A':A3,'k':K,'w':WET[0],'W':WET[1],'v':WET[2],'r':RUST,'g':H('#6fd59a'),'G':H('#2f8f6a'),'d':H('#1b5a48')}
ICONS={
'nav_home':["......#......",".....###.....","....##+##....","...##+++##...","..##+++++##..",".##+++++++##.","##+++++++++##","..+++++++++..","..+++aAa+++..","..+++aAa+++..","..+++aAa+++..","..---aAa---..","............."],
'nav_server':["......A......",".#...aAa...#.","#..#..a..#..#","#.#..###..#.#","#..#.#+#.#..#",".#...#+#...#.",".....r+r.....",".....#+#.....","....##+##....","....rr+rr....","....##+##....","...##+++##...","wvwwvwwvwwvww"],
'nav_update':["......#......","......#+.....","......#+.....","......#+.....","...#..#+.#...","...##.#+##...","....##+##....",".....###.....","......#......","##....+....##","#+.........+#","#+++++++++++#","-------------"],
'nav_mods':["#############","#+r+++++++r+#","#r+r+++++r+r#","#############","#+++#+++#+++#","#+++#+a+#+++#","#+++#aAa#+++#","#+++#+a+#+++#","#+++#+++#+++#","#############","#r+r+++++r+r#","#+r+++++++r+#","#############"],
'nav_settings':[".....###.....",".##..#+#..##.",".#+###+###+#.","..#+++++++#..","..#++---++#..","###+-...-+###","#+++-.a.-+++#","###+-...-+###","..#++---++#..","..#+++++++#..",".#+###+###+#.",".##..#+#..##.",".....###....."],
'ic_camera':["....#####....","...##+++##...","#############","#+++++++++aA#","#+++##k##+++#","#++#kwWk#+++#","#++#kWvk#+++#","#++#kvvk#+++#","#+++#kk#++++#","#############","-------------"],
'ic_folder':["#####........","#+++##.......","#++++########","#+++++++++++#","#############","#+++++++++++#","#+++++++++++#","#++++aaa++++#","#+++++++++++#","#############","-------------"],
'ic_players':["......####......","......#++#......","..##..#++#..##..",".#++#.####.#++#.",".#++#.#aa#.#++#.","..##.######.##..",".####+++++++###.","#+++#+++++++#++#","#+++#++rr+++#++#","#+++#++rr+++#++#","#+++#+++++++#++#","----#+++++++#---","....---------..."],
'ic_server':["......A.......",".....aAa......","......#...w...","..w...#....w..",".w....#..w..w.",".w.w..#..w..w.","..w..###...w..","#############.","#++++++++++g#.","#+-----++++g#.","#++++++++++a#.","#############.",".--.......--.."],
}
def check(n):
    im=Image.new('RGBA',(n,n)); d=ImageDraw.Draw(im); d.ellipse([0,0,n-1,n-1],fill=P['d']+(255,),outline=INK+(255,)); d.ellipse([1,1,n-2,n-2],fill=P['G']+(255,),outline=P['g']+(255,)); k=n/11
    pts=[(3*k,5.6*k),(4.7*k,7.3*k),(8*k,3.6*k)]; w=max(1,round(k*1.1)); d.line(pts,fill=L+(255,),width=w); return im
def block():
    """젖은 아스팔트 한 칸: 위에는 물이 고이고 옆은 부서진 벽돌."""
    n=30; im=Image.new('RGBA',(n,34)); r=random.Random(8); p=im.load()
    for x in range(n):
        for y in range(34):
            u=(x-14.5)/15; top=8-8*(1-abs(u)); bot=8+8*(1-abs(u))
            if top<=y<=bot: c=r.choice((WET[1],WET[1],WET[0],WET[2])) if (x+y*2)%7 else FOAM[0]
            elif bot<y<=bot+17:
                h=y-bot; a=((x if h<9 else x+4)%8==0) or int(h)%5==4; c=(H('#4b5a5c') if x<15 else H('#33444a')); c=NEAR if a else c
                if h<3: c=WET[2] if x<15 else WET[3]
                elif r.random()<.07: c=RUST
            else: continue
            p[x,y]=c+(255,)
    return im
def side_title():
    im=Image.new('RGBA',(98,42)); t=ktext('마지막 항구',14,(STEEL[0],STEEL[1],STEEL[2])); im.alpha_composite(t,((98-t.width)//2,0)); m=word('DROWNED CITY',5,7,1,1,3); x=(98-m.width)//2
    for a in range(m.width):
        for b in range(7):
            if m.getpixel((a,b)): im.putpixel((x+a,21+b),AMB[3 if b<3 else 2]+(255,))
    d=ImageDraw.Draw(im)
    for i in range(30): c=(AMB[2] if i<10 else AMB[1] if i<20 else AMB[0])+(255,); d.point((46-i,35),fill=c); d.point((52+i,35),fill=c)
    d.rectangle([48,34,50,36],fill=AMB[3]+(255,)); return im
def side_bottom():
    """부두 말뚝 위의 등불과 물결. 위쪽은 투명."""
    im=Image.new('RGB',(116,122),SKY[1]); d=ImageDraw.Draw(im); grad(im,0,90,[SKY[1],SKY[2],SKY[3]])
    for i,(x,w,t) in enumerate(((56,16,42),(78,20,30),(100,18,48))): tower(d,x,w,t,92,(FAR,MID,FAR)[i],(0,2,0)[i],60+i,.06,EDGE if i==1 else None)
    glow(im,37,52,40); sea(im,92,9,light=37)
    for x,t in((20,72),(48,78)): d.rectangle([x,t,x+7,121],fill=H('#3a2618')); d.line([x,t,x,121],fill=H('#6b4428')); d.rectangle([x-1,t-2,x+8,t],fill=H('#7b5130'))
    d.rectangle([4,80,68,85],fill=H('#5e3a22')); d.line([4,80,68,80],fill=H('#8a5a34')); [d.line([x,81,x,85],fill=INK) for x in range(14,68,11)]
    d.rectangle([30,64,45,79],fill=NEAR); d.rectangle([31,42,43,44],fill=INK); d.line([37,36,37,41],fill=INK); d.rectangle([32,45,42,61],fill=AMB[2]); d.rectangle([33,46,41,60],fill=AMB[3]); d.rectangle([35,48,39,58],fill=AMB[4]); d.line([37,45,37,61],fill=INK); d.rectangle([30,62,44,64],fill=INK)
    return im.convert('RGBA')
def side_top():
    """머리 위로 늘어진 녹슨 쇠사슬과 밧줄."""
    im=Image.new('RGBA',(50,84)); d=ImageDraw.Draw(im); A=lambda c:c+(255,)
    for x,n in((8,11),(20,6),(33,3)):
        for i in range(n):
            y=i*6-2
            if i%2: d.rectangle([x,y,x+1,y+6],fill=A(STEEL[3]))
            else: d.rectangle([x-2,y,x+3,y+6],outline=A(RUST if i%4 else STEEL[3]))
    y=11*6-3; d.rectangle([8,y,9,y+5],fill=A(STEEL[2])); [d.point((8+a,y+b),fill=A(STEEL[2])) for a,b in((-3,5),(-3,6),(-2,8),(-1,9),(0,9),(1,9),(2,8),(3,7),(3,6))]
    return im
def ring():
    im=Image.new('RGBA',(1120,1120)); f=ImageFont.truetype(FONT,44); t='DROWNED CITY  ·  LAST HARBOR  ·  '*3; n=len(t)
    for i,ch in enumerate(t):
        g=Image.new('RGBA',(1120,1120)); ImageDraw.Draw(g).text((560,40),ch,font=f,fill=AMB[3]+(255,),anchor='mt'); im.alpha_composite(g.rotate(-360*i/n,resample=Image.BICUBIC))
    return im
if __name__=='__main__':
    h=hero(); h.save(C+'hero.png'); up(play(),2).save(C+'play_button.png')
    for n,r_ in ICONS.items(): up(ic(r_,P),4).save(C+n+'.png')
    check(11).resize((22,22),0).save(C+'ic_check.png'); up(check(23),2).save(C+'ic_check_big.png'); up(block(),2).save(C+'ic_block.png')
    I=icon(); up(I,3).save(C+'server_icon.png'); up(side_title(),2).save(C+'side_title.png'); up(side_bottom(),2).save(C+'side_bottom.png'); up(side_top(),2).save(C+'side_top.png'); clear().save(C+'title.png')
    b=up(I,8); b.save(IMG+'LoadingSeal.png'); b.save(IMG+'SealCircle.png'); b.save('../build/icon.png'); b.save(IMG+'SealCircle.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
    h.crop((190,30,510,210)).resize((1280,720),0).save(IMG+'backgrounds/0.jpg',quality=88); ring().save(IMG+'LoadingText.png')
    W=Image.new('RGB',(1460,900),(20,38,50)); W.paste(up(h,2).crop((0,0,1440,500)),(0,0)); x=6
    for f in('server_icon','side_title','side_bottom','side_top','play_button','ic_block','ic_check','ic_check_big','title'): i=Image.open(C+f+'.png').convert('RGBA'); W.paste(i,(x,506),i); x+=i.width+8
    x=6
    for n in ICONS: i=Image.open(C+n+'.png'); W.paste(i,(x,790),i); x+=i.width+20
    W.save(sys.argv[1])
