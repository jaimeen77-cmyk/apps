exec(open('mock.py').read().split("steps=[")[0])
def layout(pre,turn,side,dist,road,speed,phase,label):
    im=Image.new('RGBA',(800,480),BG+(255,)); d=ImageDraw.Draw(im)
    ctext(d,262,112,str(speed),f(56),(240,240,240)); ctext(d,262,172,'km/h',f(15),(150,150,160))
    ctext(d,400,110,dist,f(48),(255,255,255)); ctext(d,400,168,road,f(19),(190,200,215))
    ctext(d,540,112,'D',f(56),(240,240,240)); ctext(d,540,172,'기어',f(15),(150,150,160))
    lit=int(4+speed/8)
    for i in range(30):
        c=(61,139,255) if i<lit else ((70,20,30) if i>25 else (40,44,55)); d.rectangle((250+i*10,200,257+i*10,205),fill=c)
    im.alpha_composite(ar(480,200,pre,turn,side,phase),(160,226))
    d.text((10,90),label,font=f(17),fill=(150,150,150))
    return im.crop((0,80,800,430)).convert('RGB').resize((640,280),Image.LANCZOS)
def seq(side,name,road):
    out=[]
    for p in [3.5]*6+[3.5-0.25*i for i in range(15)]+[0]*5:
        m=int(p*43); out.append((p,90,f'{m} m' if p>0 else '지금',road,int(22+p*5),f'{name} 안내 · 교차로까지'))
    for t in range(90,-1,-5): out.append((0,t,' ',road,int(18+(90-t)/8),f'{name} 중'))
    for _ in range(12): out.append((0,0,' ',road,30,f'{name} 끝 → 직진'))
    return out
frames=seq(-1,'좌회전','테헤란로')+seq(1,'우회전','강남대로')
imgs=[layout(p,t,(-1 if i<len(frames)//2 else 1),dist,road,sp,(i%10)/10,lab) for i,(p,t,dist,road,sp,lab) in enumerate(frames)]
imgs[0].save('ar-layout.gif',save_all=True,append_images=imgs[1:],duration=100,loop=0,optimize=True)
print(len(imgs))
