exec(open('gif.py').read().split("def seq(")[0])
PRE=3.6   # 200 m -> the bend at the far end of the arrow
def seq(side,name,road,start):
    out=[]
    for m in range(start,200,-25): out.append((0,0,f'{m} m' if m<1000 else f'{m/1000:.1f} km',road,50,f'직진 표시 · {name}까지 {m} m (200 m 밖)'))
    for m in range(200,-1,-10): out.append((PRE*m/200,90,f'{m} m' if m>0 else '지금',road,int(20+m/8),f'{name} 안내 (200 m 안)'))
    out+=[(0,90,'지금',road,20,f'{name} 안내')]*3
    for t in range(90,-1,-5): out.append((0,t,' ',road,int(18+(90-t)/8),f'{name} 중'))
    for _ in range(10): out.append((0,0,' ',road,30,f'{name} 끝 → 직진'))
    return [o+(side,) for o in out]
frames=[(0,0,' ','올림픽대로',60,'길안내 없음 → 직진',-1)]*12+seq(-1,'좌회전','테헤란로',400)+seq(1,'우회전','강남대로',350)
imgs=[layout(p,t,side,dist,road,sp,(i%10)/10,lab) for i,(p,t,dist,road,sp,lab,side) in enumerate(frames)]
imgs[0].save('ar-layout2.gif',save_all=True,append_images=imgs[1:],duration=100,loop=0,optimize=True)
print(len(imgs))
