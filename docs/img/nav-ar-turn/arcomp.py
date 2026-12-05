import math
from PIL import Image, ImageDraw, ImageFilter, ImageFont
def ar(w,h,steer,side,phase,col=(47,214,90)):
    S=3; W,H=w*S,h*S
    g=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(g)
    # mild perspective: ground seen from above at a slant; far things smaller and higher
    unit=H/6.0; x0=W/2-side*W*0.12; y0=H*0.93
    def proj(X,Z):
        sc=1/(1+Z*0.07); return (x0+X*unit*1.9*sc, y0-Z*unit*0.82*sc)
    ang=math.sqrt(min(abs(steer),270)/270)*1.5*side   # total bend over the path (rad), 300 deg wheel = ~83 deg
    n=5; seg=1.6
    pts=[(0.0,0.0,0.0)]
    for i in range(1,n*4+1):
        th=ang*i/(n*4); x,z,_=pts[-1]; st=seg*n/(n*4)
        pts.append((x+math.sin(th)*st,z+math.cos(th)*st,th))
    for i in range(n):
        x,z,th=pts[(i)*4+2]
        lit=((phase*n)-i)%n; a=max(0.25,1-lit/3) if lit<3 else 0.25
        sc=1/(1+z*0.09); L,Wd,T=1.25,0.95,0.6
        tx,tz=math.sin(th),math.cos(th); nx,nz=math.cos(th),-math.sin(th)
        P=lambda a_,b:proj(x+tx*a_+nx*b,z+tz*a_+nz*b)
        d.polygon([P(-L/2,-Wd),P(L/2,0),P(-L/2,Wd),P(-L/2+T,Wd),P(L/2-T,0),P(-L/2+T,-Wd)],fill=col+(int(255*a),))
    glow=g.filter(ImageFilter.GaussianBlur(4*S))
    return Image.alpha_composite(glow,g).resize((w,h),Image.LANCZOS)
base=Image.open('turn-off-own.png').convert('RGBA')
F=ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',17)
def panel(title,boxes):
    im=base.copy()
    for (x,y,w,h,st,sd) in boxes: im.alpha_composite(ar(w,h,st,sd,0.3),(x,y))
    im=im.crop((0,80,800,420)); ImageDraw.Draw(im).text((10,8),title,fill=(230,230,230),font=F)
    return im
rows=[
 panel('A  깜빡이 자리 (작게)  · 왼쪽 핸들 120°',[(225,238,150,100,120,-1)]),
 panel('A  깜빡이 자리 (작게)  · 오른쪽 핸들 20°',[(425,238,150,100,20,1)]),
 panel('B  게이지 아래 가운데 (크게) · 왼쪽 핸들 120°',[(250,250,300,160,120,-1)]),
 panel('B  게이지 아래 가운데 (크게) · 왼쪽 직진 0°',[(250,250,300,160,0,-1)]),
]
sheet=Image.new('RGB',(1610,690),(40,40,40))
for i,r in enumerate(rows): sheet.paste(r,((i%2)*810,(i//2)*350))
sheet.save('ar-final-hud.png')
fr=[]
seq=[(a,-1) for a in list(range(0,181,15))+list(range(180,-1,-15))]
for i,(a,sd) in enumerate(seq):
    im=base.copy(); im.alpha_composite(ar(300,160,a,sd,(i%10)/10),(250,250)); im=im.crop((0,80,800,420))
    ImageDraw.Draw(im).text((10,8),f'왼쪽 깜빡이 · 핸들 {a}°',fill=(230,230,230),font=F); fr.append(im.convert('RGB'))
fr[0].save('ar-final-anim.gif',save_all=True,append_images=fr[1:],duration=90,loop=0)
