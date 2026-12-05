import math,sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
Z='/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
f=lambda n:ImageFont.truetype(Z,n)
def ar(w,h,pre,turn,side,phase,col=(61,139,255),streak=True):
    S=3; W,H=w*S,h*S; g=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(g)
    unit=H/6.6; x0=W/2-side*W*0.14*(turn/90); y0=H*0.93
    proj=lambda X,Z:(x0+X*unit*1.9/(1+Z*0.07), y0-Z*unit*0.82/(1+Z*0.07))
    seg=0.1; pts=[(0.0,0.0,0.0)]; R=1.6; ang=math.radians(turn)*side; ARM=1.7; endlen=max(4.0,pre+R*abs(ang)+ARM); total=endlen+0.5; s=0
    while s<total:
        x,z,th=pts[-1]
        if s>=pre and abs(th)<abs(ang): th=th+(seg/R)*(1 if side>0 else -1); th=max(-abs(ang),min(abs(ang),th))
        pts.append((x+math.sin(th)*seg,z+math.cos(th)*seg,th)); s+=seg
    end=int(endlen/seg); half=0.42; L=[];Rr=[]
    for x,z,th in pts[:end:2]:
        nx,nz=math.cos(th),-math.sin(th); L.append(proj(x-nx*half,z-nz*half)); Rr.append(proj(x+nx*half,z+nz*half))
    x,z,th=pts[end]; tx,tz=math.sin(th),math.cos(th); nx,nz=math.cos(th),-math.sin(th)
    head=[proj(x-nx*1.0,z-nz*1.0),proj(x+tx*1.3,z+tz*1.3),proj(x+nx*1.0,z+nz*1.0)]
    d.polygon(L+[proj(x-nx*half,z-nz*half),proj(x+nx*half,z+nz*half)]+Rr[::-1],fill=col+(150,)); d.polygon(head,fill=col+(255,))
    if streak:
      for k in range(6):
        i=int(((k+phase)/6)*6.0/seg)
        if i>=end: continue
        x2,z2,th2=pts[i]; nx2,nz2=math.cos(th2),-math.sin(th2)
        d.line([proj(x2-nx2*half,z2-nz2*half),proj(x2+nx2*half,z2+nz2*half)],fill=(220,235,255,230),width=int(3*S))
    glow=g.filter(ImageFilter.GaussianBlur(4*S))
    return Image.alpha_composite(glow,g).resize((w,h),Image.LANCZOS)
BG=(5,8,14)
def ctext(d,x,y,t,fn,fill,anchor='ma'): d.text((x,y),t,font=fn,fill=fill,anchor=anchor)
def layoutA(pre,turn,dist,road,speed,col=(61,139,255),streak=True,phase=0.3,label=''):
    im=Image.new('RGBA',(800,480),BG+(255,)); d=ImageDraw.Draw(im)
    # top strip (layout box ~ x200-600, y100-226): speed | distance + road | gear
    ctext(d,262,112,str(speed),f(56),(240,240,240)); ctext(d,262,172,'km/h',f(15),(150,150,160))
    ctext(d,400,110,dist,f(48),(255,255,255)); ctext(d,400,168,road,f(19),(190,200,215))
    ctext(d,540,112,'D',f(56),(240,240,240)); ctext(d,540,172,'기어',f(15),(150,150,160))
    # thin rpm line
    for i in range(30):
        c=(61,139,255) if i<9 else ((70,20,30) if i>25 else (40,44,55))
        d.rectangle((250+i*10,200,257+i*10,205),fill=c)
    im.alpha_composite(ar(480,200,pre,turn,-1,phase,col,streak),(160,226))
    if label: d.text((10,8),label,font=f(17),fill=(230,230,230))
    return im
steps=[('① 좌회전 150 m 전',3.5,90,'150 m'),('② 50 m 전',1.2,90,'50 m'),('③ 교차로',0,90,'지금'),('④ 도는 중(남은 40°)',0,40,'')]
sheet=Image.new('RGB',(1610,710),(40,40,40))
for i,(lab,p,t,dist) in enumerate(steps):
    im=layoutA(p,t,dist or ' ','테헤란로',38 if p>0 else 22,label=lab).crop((0,80,800,430)); sheet.paste(im.convert('RGB'),((i%2)*810,(i//2)*360))
sheet.save('A-steps.png')
cols=[('파랑(길안내색)',(61,139,255),True),('하늘색',(40,200,230),True),('흰색',(235,235,240),True),('파랑 · 빛줄기 없음',(61,139,255),False)]
sheet=Image.new('RGB',(1610,710),(40,40,40))
for i,(lab,c,s) in enumerate(cols):
    im=layoutA(1.2,90,'50 m','테헤란로',38,c,s,label=lab).crop((0,80,800,430)); sheet.paste(im.convert('RGB'),((i%2)*810,(i//2)*360))
sheet.save('A-colours.png')
