#!/usr/bin/env python3
"""(1.6.55) Which way each camera of the public list faces. The list has no angle, but:
 - its place text often says it: "부광초교정문 앞(신중동행정복지센터→계남공원)" checks the cars going from the one to the other.
   The two names are looked up on the map: both found and in line = 'both', one of them = 'A' or 'B';
 - the road's shape: Korea drives on the right, so a camera at the right of a road's middle, or beside a one way carriageway,
   faces that side's cars. How often each case is right is learned from the 'both' cameras (each case 88-95 % at best);
 - its neighbours: 1-3 m apart mostly the same way, more than 15 m apart along the road mostly the other way.
These are added up as odds. Checked on places left out of the learning, 2026-12.

    python3 tools/speed-cams/directions.py cams.csv <folder with overture.py's four files> directions.json
Then: python3 tools/speed-cams/build.py cams.csv directions.json     Needs pyarrow, numpy, shapely.
directions.json: {row of the CSV: [way the checked cars go in degrees, how sure 0.5-1]}. The map itself is not in the app."""
import collections as C,csv,json,math,re,sys
import numpy as np,pyarrow.parquet as pq,shapely
S=sys.argv[2]
num=lambda s:float(s) if re.fullmatch(r'\d+(\.\d+)?',s or '') else 0
g=lambda r,k:(r.get(k) or '').strip()
cd=lambda a,b:abs((a-b+180)%360-180)
R=list(csv.DictReader(open(sys.argv[1],encoding='cp949',newline='')))

# --- the names on the map
def names():
    out=[]
    for f in('places','infra','div'):
        t=pq.read_table(f'{S}/{f}.parquet')
        kind=['']*t.num_rows if f=='places' else t['class'].to_pylist() if f=='infra' else t['subtype'].to_pylist()
        for n,b,k in zip(t['names'].to_pylist(),t['bbox'].to_pylist(),kind):
            if not n:continue
            if isinstance(k,dict):k=k.get('primary')
            ns={n.get('primary')}
            cm=n.get('common') or []
            ns|={v for q,v in (cm.items() if isinstance(cm,dict) else cm) if q=='ko'}
            for r in n.get('rules') or []:ns.add(r.get('value'))
            for x in ns:
                if x and any('가'<=ch<='힣' for ch in x):out.append((x,(b['ymin']+b['ymax'])/2,(b['xmin']+b['xmax'])/2,f+':'+str(k)))
    return out
AR=r'\s*(?:→|-+>|=+>|⇒|➔|➝|▶)\s*'
def norm(s):
    s=re.sub(r'\(.*?\)|[\s·.,\[\]()@\'"]|아파트','',s);s=re.sub(r'\d+(,\d+)*차로.*$','',s);s=re.sub(r'(방면|방향|쪽|앞|입구|건너편|맞은편|옆|정문|후문|에서|부근|인근)+$','',s)
    s=re.sub(r'네거리|4거리','사거리',s).replace('3거리','삼거리').replace('5거리','오거리')
    s=re.sub(r'초등학교|초교','초',s);s=re.sub(r'여자중학교|여중','여중',s);s=re.sub(r'중학교|중교','중',s);s=re.sub(r'여자고등학교|여고','여고',s);s=re.sub(r'고등학교|고교','고',s);s=re.sub(r'대학교','대',s)
    s=re.sub(r'행정복지센터|주민자치센터|주민센터|동사무소|읍사무소|면사무소','센터',s);s=re.sub(r'나들목','IC',s);s=re.sub(r'(?<=.)(\d)호선$','',s);return s.upper()
G=C.defaultdict(list)
for n,la,lo,k in names():
    m=norm(n)
    if len(m)>=2:G[m].append((la,lo,k))
    if k.startswith('div') and re.search(r'.(시|군|구|읍|면|동|리)$',n) and len(n)>=3:G[norm(n[:-1])].append((la,lo,k))
cams=[]
for i,r in enumerate(R):
    la,lo=num(g(r,'위도')),num(g(r,'경도'))
    if not(33<=la<=39 and 124<=lo<=132):continue
    p=(la,lo);w=g(r,'설치장소');h=norm(re.split(r'[(]',w)[0])
    if len(h)>=2 and not re.search(AR,re.split(r'[(]',w)[0]):G[h].append((la,lo,'cam%d'%i))
    if g(r,'단속구분').lstrip('0') not in('3','4') and 0<num(g(r,'제한속도'))<=130:cams.append((i,p,w,r))
def alts(n):
    yield n
    for a in(r'(사거리|삼거리|오거리|교차로|IC|JC|역|시청|군청|구청|센터|초|중|고)$',):
        m=re.sub(a,'',n)
        if m!=n and len(m)>=3:yield m
    if n.endswith('사거리') or n.endswith('삼거리') or n.endswith('오거리'):yield n[:-3]+'교차로'
    if n.endswith('교차로'):yield n[:-3]+'사거리';yield n[:-3]+'삼거리'
    if n.endswith('역'):yield n+'교차로'
def find(name,p,me):
    n=norm(name)
    if len(n)<2:return None
    for v in alts(n):
        c=[]
        for la,lo,k in G.get(v,()):
            if k=='cam%d'%me:continue
            x,y=(lo-p[1])*88300,(la-p[0])*110540;d=math.hypot(x,y);div=k.startswith('div')
            if (800 if div else 90)<d<(60000 if div else 9000):c.append((d,x,y,k))
        if not c:continue
        c.sort();b=math.atan2(c[0][1],c[0][2]);lim=max(c[0][0]*2.5,c[0][0]+300)
        if any(q[0]<lim and abs((math.atan2(q[1],q[2])-b+math.pi)%(2*math.pi)-math.pi)>0.8 for q in c[1:]):return None
        return math.degrees(b)%360,c[0][0],c[0][3].split(':')[0][:3]
    return None
res={}
def cd(a,b):return abs((a-b+180)%360-180)
for i,p,w,r in cams:
    m=re.search(r'([^()→>]+?)'+AR+r'([^()→>]+)',w);a=b=None
    if m:a=find(m.group(1),p,i);b=find(m.group(2),p,i)
    else:
        m=re.search(r'([가-힣A-Za-z0-9]+)\s*(?:방면|방향)',w)
        if m:b=find(m.group(1),p,i)
    fa=(a[0]+180)%360 if a else None;fb=b[0] if b else None
    if a and b:
        d=cd(fa,fb)
        if d<=80:q=[math.radians(fa),math.radians(fb)];res[i]=(math.degrees(math.atan2(sum(map(math.sin,q)),sum(map(math.cos,q))))%360,'both')
    elif b:res[i]=(fb,'B')
    elif a:res[i]=(fa,'A')
D={str(k):v for k,v in res.items()}   # from the words

# --- the roads within 40 m of each camera: bearing, distance, side, one way, class, name
t=pq.read_table(S+'/road.parquet')
OK={'motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service'}
cl=np.array(t['class'].to_pylist(),dtype=object);m=np.array([c in OK for c in cl]);t=t.filter(m);cl=cl[m]
geo=shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False));k=shapely.get_type_id(geo)==1
geo=shapely.transform(geo,lambda c:np.stack([c[:,0]*88300,c[:,1]*110540],1))
def ow(a):
    # +1 only along the line, -1 only against it, 0 both
    f=b=False
    for r in a or []:
        if r.get('access_type')=='denied':
            w=r.get('when') or {};h=w.get('heading')
            if any(w.get(x) for x in('during','mode','using','recognized','vehicle')):continue
            if h=='backward':b=True
            if h=='forward':f=True
    return 1 if b and not f else -1 if f and not b else 0
one=[ow(a) for a in t['access_restrictions'].to_pylist()];nm=[(n or {}).get('primary') for n in t['names'].to_pylist()]
tree=shapely.STRtree(geo);ids=[];P=[]
for i,r in enumerate(R):
    la,lo=num(r['위도']),num(r['경도'])
    if r['단속구분'].lstrip('0') in('3','4') or not 0<num(r['제한속도'])<=130 or not(33<=la<=39 and 124<=lo<=132):continue
    ids.append(i);P.append(shapely.Point(lo*88300,la*110540))
P=np.array(P);a,b=tree.query(P,predicate='dwithin',distance=40);out={}
for x,y in zip(a,b):
    l=geo[y];p=P[x];s=l.project(p);e=min(8,l.length/2);u=l.interpolate(max(0,s-e));v=l.interpolate(min(l.length,s+e));dx,dy=v.x-u.x,v.y-u.y
    q=l.interpolate(s);side=dx*(p.y-q.y)-dy*(p.x-q.x)
    out.setdefault(str(ids[x]),[]).append([round(math.degrees(math.atan2(dx,dy))%360,1),round(l.distance(p),1),'L' if side>0 else 'R',one[y],cl[y],nm[y]])
for v in out.values():v.sort(key=lambda z:z[1])
Q=out
def road(i):
    v=Q.get(i);
    if not v:return None
    n=(R[int(i)]['도로노선명'] or '').strip();w=[z for z in v if n and z[5] and (z[5]==n or n in z[5] or z[5] in n)]
    big=[z for z in v if z[4] in('motorway','trunk','primary','secondary','tertiary')]
    return (w,'name') if w else (big,'big') if big else (v,'any')
def guess(i):
    """road axis, road sense (deg), key"""
    if i not in Q:return None
    w,how=road(i);z=w[0]
    if z[3]:
        f=lambda y:y[0] if y[3]>0 else (y[0]+180)%360
        h=f(z);gap=min([y[1]-z[1] for y in w if y[3] and cd(h,f(y))>140] or [99]);key=('oneway',how=='any','8+' if gap>=8 else '4-8' if gap>=4 else '<4')
    else:
        h=z[0] if z[2]=='R' else (z[0]+180)%360;d=z[1];key=('side',how=='any','<3' if d<3 else '3-6' if d<6 else '6-12' if d<12 else '12-20' if d<20 else '>20')
    return z[0],h,key
G={i:guess(i) for i in Q};G={i:v for i,v in G.items() if v}
def learn(sel):
    a=C.defaultdict(lambda:[2,3])  # right, all (a weak prior)
    for i,(ax,h,k) in G.items():
        if sel(i) and i in D and D[i][1]=='both' and min(cd(D[i][0],ax),180-cd(D[i][0],ax))<45:a[k][1]+=1;a[k][0]+=cd(h,D[i][0])<90
    return {k:min(.96,v[0]/v[1]) for k,v in a.items()}
T=learn(lambda i:True)
lo=lambda p:math.log(p/(1-p))
TX={'both':.97,'A':.88,'B':.88}
def final(i,T,text=True):
    g=G.get(i);t=D.get(i) if text else None
    if not g:return (t[0],.9 if t[1]=='both' else .7) if t else None
    ax,h,k=g;L=lo(T.get(k,.5));ang=min(cd(t[0],ax),180-cd(t[0],ax)) if t else None
    if t and ang<60:L+=lo(TX[t[1]])*(1 if ang<45 else .5)*(1 if cd(h,t[0])<90 else -1)
    if L<0:h=(h+180)%360;L=-L
    return h,1/(1+math.exp(-L))

# --- the neighbours
ids=[str(i) for i,r in enumerate(R) if r['단속구분'].lstrip('0') not in('3','4') and num(r['위도'])]
P={i:(num(R[int(i)]['경도'])*88300,num(R[int(i)]['위도'])*110540) for i in ids}
F={i:final(i,T) for i in ids};F={i:v for i,v in F.items() if v}
cell=C.defaultdict(list)
for i in ids:cell[(int(P[i][0]//60),int(P[i][1]//60))].append(i)
NB={}
for i in ids:
    x,y=int(P[i][0]//60),int(P[i][1]//60);NB[i]=[(math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1]),j) for a in(-1,0,1) for b in(-1,0,1) for j in cell[(x+a,y+b)] if j!=i]
    NB[i]=[(d,j) for d,j in NB[i] if d<60]
def axd(a,b):x=cd(a,b);return min(x,180-x)
def bnd(d):return 0 if d<1.5 else 1 if d<3 else 2 if d<5 else 3 if d<8 else 4 if d<12 else 5 if d<16 else 6 if d<25 else 7 if d<40 else 8
def rel(sel):
    a=[[1,2] for _ in range(9)]
    for i in D:
        if not sel(i) or D[i][1]!='both' or i not in NB:continue
        for d,j in NB[i]:
            if j<i and j in D and D[j][1]=='both' and sel(j) and axd(D[i][0],D[j][0])<40:q=a[bnd(d)];q[1]+=1;q[0]+=cd(D[i][0],D[j][0])<90
    return [v[0]/v[1] for v in a],[v[1] for v in a]
def lod(p):p=min(max(p,.01),.99);return math.log(p/(1-p))
def spread(F0,PR,rounds=4,damp=.75):
    ax={i:(G[i][0] if i in G else F0[i][0] if i in F0 else None) for i in ids};own={}
    for i in ids:f=F0.get(i);own[i]=0 if not f or ax[i] is None else (lod(f[1]) if cd(f[0],ax[i])<90 else -lod(f[1]))
    msg={};L=dict(own);E=[]
    for i in ids:
        if ax[i] is None:continue
        for d,j in NB[i]:
            if ax[j] is not None and axd(ax[i],ax[j])<35:E.append((i,j,PR[bnd(d)] if cd(ax[i],ax[j])<90 else 1-PR[bnd(d)]))
    for _ in range(rounds):
        new={}
        for i,j,p in E:   # j tells i
            m=L[j]-msg.get((j,i),0);q=1/(1+math.exp(-m));r=q*p+(1-q)*(1-p);new[(i,j)]=damp*lod(r)
        L=dict(own);cnt=C.Counter()
        for (i,j),m in new.items():L[i]+=max(-2.2,min(2.2,m)) if False else m
        msg=new
    return {i:(ax[i] if L[i]>=0 else (ax[i]+180)%360,1/(1+math.exp(-min(30,abs(L[i]))))) for i in ids if ax[i] is not None}
PR,_=rel(lambda i:True);F=spread(F,PR,4,.75)
F={i:(v[0],v[1] if i in D else min(v[1],.94)) for i,v in F.items()}   # without words never 'certain': 93 % were right there
json.dump({i:[round(v[0]%360,1),round(v[1],3)] for i,v in F.items() if v[1]>=.6},open(sys.argv[3],'w'))
c=C.Counter('certain' if v[1]>=.95 else 'likely' if v[1]>=.85 else 'unknown' for v in F.values());print(len(ids),'cameras',dict(c))
