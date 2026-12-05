import math
from PIL import Image, ImageDraw, ImageFilter, ImageFont
F=ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',17)
FB=ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',26)
base=Image.open('turn-off-own.png').convert('RGBA')
def ar(w,h,pre,turn,side,phase,col=(61,139,255)):
    # pre: straight length before the bend (path units), turn: remaining bend (deg) 0..90
    S=3; W,H=w*S,h*S; g=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(g)
    unit=H/6.6; x0=W/2-side*W*0.14*(turn/90); y0=H*0.93
    proj=lambda X,Z:(x0+X*unit*1.9/(1+Z*0.07), y0-Z*unit*0.82/(1+Z*0.07))
    seg=0.1; pts=[(0.0,0.0,0.0)]; R=1.6; ang=math.radians(turn)*side; ARM=1.7; endlen=max(4.0,pre+R*abs(ang)+ARM); total=endlen+0.5
    s=0
    while s<total:
        x,z,th=pts[-1]
        if s>=pre and abs(th)<abs(ang): th=th+ (seg/R)*(1 if side>0 else -1); th=max(-abs(ang),min(abs(ang),th))
        pts.append((x+math.sin(th)*seg,z+math.cos(th)*seg,th)); s+=seg
    end=int(endlen/seg); half=0.42
    L=[];Rr=[]
    for x,z,th in pts[:end:2]:
        nx,nz=math.cos(th),-math.sin(th); L.append(proj(x-nx*half,z-nz*half)); Rr.append(proj(x+nx*half,z+nz*half))
    x,z,th=pts[end]; tx,tz=math.sin(th),math.cos(th); nx,nz=math.cos(th),-math.sin(th)
    head=[proj(x-nx*1.0,z-nz*1.0),proj(x+tx*1.3,z+tz*1.3),proj(x+nx*1.0,z+nz*1.0)]
    d.polygon(L+[proj(x-nx*half,z-nz*half)]+[proj(x+nx*half,z+nz*half)]+Rr[::-1],fill=col+(150,))
    d.polygon(head,fill=col+(255,))
    # moving light stripes along the ribbon
    for k in range(6):
        u=((k+phase)/6)*6.0; i=int(u/seg)
        if i>=end: continue
        x2,z2,th2=pts[i]; nx2,nz2=math.cos(th2),-math.sin(th2)
        d.line([proj(x2-nx2*half,z2-nz2*half),proj(x2+nx2*half,z2+nz2*half)],fill=(200,225,255,230),width=int(3*S))
    glow=g.filter(ImageFilter.GaussianBlur(4*S))
    return Image.alpha_composite(glow,g).resize((w,h),Image.LANCZOS)
steps=[('① 좌회전 150m 전',3.5,90,'150 m'),('② 50m 전',1.2,90,'50 m'),('③ 교차로 진입',0,90,'지금'),
       ('④ 30° 돌았음',0,60,''),('⑤ 60° 돌았음',0,30,''),('⑥ 다 돌았음 → 직진',0,0,'')]
def frame(t,pre,turn,dist,phase=0.3):
    im=base.copy(); im.alpha_composite(ar(360,160,pre,turn,-1,phase),(220,250)); im=im.crop((0,80,800,420))
    dd=ImageDraw.Draw(im); dd.text((10,8),t,fill=(230,230,230),font=F)
    if dist: dd.text((560,210),dist,fill=(255,255,255),font=FB)
    return im
sheet=Image.new('RGB',(1610,1050),(40,40,40))
for i,s in enumerate(steps): sheet.paste(frame(*s),((i%2)*810,(i//2)*350))
sheet.save('nav-ar-steps.png')
fr=[]; seq=[]
for p in [3.5,3,2.5,2,1.5,1,0.5,0]: seq.append((p,90))
for tdeg in range(90,-1,-6): seq.append((0,tdeg))
seq+= [(0,0)]*6
for i,(p,t) in enumerate(seq):
    lab='좌회전 안내 · 교차로까지' if p>0 else f'좌회전 중 · 남은 각도 {t}°'
    fr.append(frame(lab,p,t,f'{int(p*40)} m' if p>0 else '',(i%10)/10).convert('RGB'))
fr[0].save('nav-ar-anim.gif',save_all=True,append_images=fr[1:],duration=110,loop=0)
def seqfor(side,name):
    out=[];ph=0
    for p in [3.5]*6+[3.5-0.25*i for i in range(15)]+[0]*5: out.append((p,90,f'{name} 안내 · 교차로까지',f'{int(p*40)} m' if p>0 else '지금'))
    for t in range(90,-1,-5): out.append((0,t,f'{name} 중 · 남은 각도 {t}°',''))
    for _ in range(10): out.append((0,0,f'{name} 끝 → 직진',''))
    fr=[]
    for i,(p,t,lab,dist) in enumerate(out):
        im=base.copy(); im.alpha_composite(ar(360,160,p,t,side,(i%10)/10),(220,250)); im=im.crop((0,80,800,420))
        dd=ImageDraw.Draw(im); dd.text((10,8),lab,fill=(230,230,230),font=F)
        if dist: dd.text((560 if side<0 else 130,210),dist,fill=(255,255,255),font=FB)
        fr.append(im.convert('RGB'))
    return fr
fr=seqfor(-1,'좌회전')+seqfor(1,'우회전')
fr[0].save('nav-ar-turn.gif',save_all=True,append_images=fr[1:],duration=100,loop=0)
print(len(fr))
