#!/usr/bin/env python3
"""(1.6.55) Which way each camera of the public list faces. The list has no angle, but:
 - its place text often says it: "부광초교정문 앞(신중동행정복지센터→계남공원)" checks the cars going from the one to the other.
   The two names are looked up on the map: both found and in line = 'both', one of them = 'A' or 'B';
   (1.6.57) a name the map writes a little differently is taken from the nearest one like it within 5 km, and a town from
   further away than 60 km ('A~' / 'B~' alone; 'X': only one of two found exactly, and the other does not line up with it);
 - the road's shape: Korea drives on the right, so a camera at the right of a road's middle, or beside a one way carriageway,
   faces that side's cars. How often each case is right is learned from the 'both' cameras (each case 88-95 % at best);
 - (1.6.57) a signal camera stands past its junction: 8-25 m from one, about 85 % (from the traffic lights about 88 %);
   'across from' a building it is on the far side; and the list's up / down column (도로노선방향), right 69 % alone, more
   where the province and the kind of road make it plain. Each clue's weight is learned from the 'both' cameras too;
 - its neighbours: 1-3 m apart mostly the same way, more than 15 m apart along the road mostly the other way.
These are added up as odds. Checked on places left out of the learning, 2026-12.

    python3 tools/speed-cams/directions.py cams.csv <folder with overture.py's four files> directions.json
Then: python3 tools/speed-cams/build.py cams.csv directions.json     Needs pyarrow, numpy, scipy, shapely.
directions.json: {row of the CSV: [way the checked cars go in degrees, how sure 0.5-1]}. The map itself is not in the app."""
import collections as C,csv,json,math,re,sys
import numpy as np,pyarrow.parquet as pq,shapely
from scipy.optimize import minimize
from scipy.spatial import cKDTree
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
# the building the place is named after, when the camera is across from it: (east, north) in metres
across={}
for i,p,w,r in cams:
    n=re.sub(r'\(.*','',w)
    if re.search(AR,n) or not re.search(r'건너|맞은|반대',n):continue
    n=norm(re.sub(r'(건너편?|맞은편|반대편).*','',n))
    if len(n)<3:continue
    for v in alts(n):
        c=[((lo-p[1])*88300,(la-p[0])*110540) for la,lo,k in G.get(v,()) if not k.startswith(('cam','div'))];c=[q for q in c if math.hypot(*q)<300]
        if c:across[str(i)]=min(c,key=lambda q:math.hypot(*q));break
near=C.defaultdict(list)   # the names by 1 km cells
for n,l in G.items():
    if len(n)>=3:
        for la,lo,k in l:
            if not k.startswith('div'):near[(int(la*110.54),int(lo*88.3))].append((n,la,lo,k))
def pairs(s):return {s[j:j+2] for j in range(len(s)-1)}
def like(name,p,me):
    n=norm(name)
    if len(n)<3:return None
    best=None;y,x=int(p[0]*110.54),int(p[1]*88.3);q=pairs(n)
    for u in range(y-5,y+6):
        for v in range(x-5,x+6):
            for m,la,lo,k in near.get((u,v),()):
                if k=='cam%d'%me:continue
                if n in m or m in n and len(m)>=max(3,.6*len(n)):t=min(len(n),len(m))/max(len(n),len(m))*.5+.5
                else:
                    if abs(len(m)-len(n))>3 or m[0]!=n[0]:continue
                    o=pairs(m);t=2*len(q&o)/(len(q)+len(o))
                if t<.66:continue
                e,o=(lo-p[1])*88300,(la-p[0])*110540;d=math.hypot(e,o)
                if d>=90 and (best is None or t-d/9000>best[0]):best=(t-d/9000,math.degrees(math.atan2(e,o))%360)
    return best and best[1]
def town(name,p):
    c=[(math.hypot((lo-p[1])*88300,(la-p[0])*110540),math.degrees(math.atan2((lo-p[1])*88300,(la-p[0])*110540))%360) for la,lo,k in G.get(norm(name),()) if k.startswith('div')]
    c=[q for q in c if q[0]>800];return min(c)[1] if c else None
def look(name,p,me):   # the way to it and '' (exactly that name) or '~'
    t=find(name,p,me)
    if t:return t[0],''
    t=like(name,p,me)
    if t is None:t=town(name,p)
    return None if t is None else (t,'~')
res={}
def cd(a,b):return abs((a-b+180)%360-180)
for i,p,w,r in cams:
    m=re.search(r'([^()→>]+?)'+AR+r'([^()→>]+)',w);a=b=None
    if m:a=look(m.group(1),p,i);b=look(m.group(2),p,i)
    else:
        m=re.search(r'([가-힣A-Za-z0-9]+)\s*(?:방면|방향)',w)
        if m:b=look(m.group(1),p,i)
    fa=((a[0]+180)%360,a[1]) if a else None
    if a and b:
        if cd(fa[0],b[0])<=80:q=[math.radians(fa[0]),math.radians(b[0])];res[i]=(math.degrees(math.atan2(sum(map(math.sin,q)),sum(map(math.cos,q))))%360,'both')
        elif fa[1]!=b[1]:res[i]=((fa if not fa[1] else b)[0],'X')
    elif b:res[i]=(b[0],'B'+b[1])
    elif a:res[i]=(fa[0],'A'+fa[1])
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
# --- the clues, each + for the way h of guess() and - against it
rd=np.array([c not in('service','living_street') for c in cl]);co,ix=shapely.get_coordinates(geo[rd],return_index=True)
first=np.r_[True,ix[1:]!=ix[:-1]];last=np.r_[ix[1:]!=ix[:-1],True]
u,inv=np.unique(np.round(co*2).astype(np.int64),axis=0,return_inverse=True)
JN=u[np.bincount(inv.ravel(),weights=np.where(first|last,1,2))>=3]/2.   # three road ends or more meet
z=pq.read_table(S+'/infra.parquet');SG=np.array([((b['xmin']+b['xmax'])/2*88300,(b['ymin']+b['ymax'])/2*110540) for b,k in zip(z['bbox'].to_pylist(),z['class'].to_pylist()) if k=='traffic_signals'])
trees=[(JN,cKDTree(JN),12),(SG,cKDTree(SG),25)]
KEYS={k:n for n,k in enumerate(sorted({v[2] for v in G.values()},key=str))}
SIDO={k:n for n,k in enumerate(sorted({g(r,'시도명') for r in R}))};KIND={k:n for n,k in enumerate(sorted({g(r,'도로종류') for r in R}))}
nK,nJ,nA=len(KEYS),2*2*7,4;NF=nK+nJ+nA+3*(1+len(SIDO)+len(KIND))
def clues(i):
    ax,h,k=G[i];r=R[int(i)];x=np.zeros(NF);x[KEYS[k]]=1;a=math.radians(h);p=(num(r['경도'])*88300,num(r['위도'])*110540)
    for n,(pts,tr,wide) in enumerate(trees):
        z=[]
        for j in tr.query_ball_point(p,90):
            e,o=pts[j][0]-p[0],pts[j][1]-p[1]
            if abs(e*math.cos(a)-o*math.sin(a))<wide:z.append(e*math.sin(a)+o*math.cos(a))
        if z:q=min(z,key=abs);x[nK+n*14+(7 if g(r,'단속구분').lstrip('0')=='2' else 0)+sum(abs(q)>=e for e in(4,8,15,25,40,60))]=1 if q>0 else -1
    if i in across:
        e,o=across[i];q=e*math.cos(a)-o*math.sin(a);x[nK+nJ+sum(abs(q)>=e for e in(15,40,90))]=1 if q>0 else -1
    v=g(r,'도로노선방향').lstrip('0')
    if v in('1','2'):
        b=a-math.atan2((126.98-num(r['경도']))*.79,37.55-num(r['위도']));q=np.array([math.cos(a),math.sin(a),math.cos(b)])*(1 if v=='1' else -1);n=nK+nJ+nA
        for m in(0,1+SIDO[g(r,'시도명')],1+len(SIDO)+KIND[g(r,'도로종류')]):x[n+3*m:n+3*m+3]=q
    return x
X={i:clues(i) for i in G}
def learn(sel):
    l=[i for i in G if sel(i) and i in D and D[i][1]=='both' and min(cd(D[i][0],G[i][0]),180-cd(D[i][0],G[i][0]))<45]
    A=np.array([X[i]*(1 if cd(G[i][1],D[i][0])<90 else -1) for i in l])
    w=minimize(lambda w:(np.logaddexp(0,-A@w).sum()+w@w,-(A.T@(1/(1+np.exp(np.clip(A@w,-50,50)))))+2*w),np.zeros(NF),jac=True,method='L-BFGS-B').x
    return {i:1/(1+math.exp(-max(-3.5,min(3.5,X[i]@w)))) for i in G}   # how likely h is the way, .97 at most
T=learn(lambda i:True)
lo=lambda p:math.log(p/(1-p))
TX={'both':.97,'A':.88,'B':.88,'A~':.82,'B~':.82,'X':.7}
for k in TX:   # how often the words agree with the road's side
    v=[cd(D[i][0],G[i][1])<90 for i in D if D[i][1]==k and i in G and min(cd(D[i][0],G[i][0]),180-cd(D[i][0],G[i][0]))<45];print('words',k,len(v),'agree with the side %.1f %%'%(100*sum(v)/max(1,len(v))))
def final(i,T,text=True):
    g=G.get(i);t=D.get(i) if text else None
    if not g:return (t[0],.9 if t[1]=='both' else .7) if t else None
    ax,h,k=g;L=lo(T[i]);ang=min(cd(t[0],ax),180-cd(t[0],ax)) if t else None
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
if '--check' in sys.argv:   # the places left out of the learning, their words not read
    fold=lambda i:hash((int(P[i][0]//20000),int(P[i][1]//20000)))%5;res=[]
    for q in range(5):
        T2=learn(lambda i:fold(i)!=q);PR,_=rel(lambda i:fold(i)!=q)
        F2={i:final(i,T2,fold(i)!=q) for i in ids};F2=spread({i:v for i,v in F2.items() if v},PR)
        res+=[(F2[i][1],cd(F2[i][0],D[i][0])<90) for i in D if D[i][1]=='both' and i in F2 and fold(i)==q]
    print('check',len(res),'cameras, right %.1f %%'%(100*sum(b for a,b in res)/len(res)))
    for lo_,hi in((.6,.7),(.7,.8),(.8,.85),(.85,.9),(.9,.95),(.95,1.01)):
        v=[b for a,b in res if lo_<=a<hi];print('  said %.2f-%.2f: %5d (%4.1f %%), right %.1f %%'%(lo_,hi,len(v),100*len(v)/len(res),100*sum(v)/max(1,len(v))))
PR,_=rel(lambda i:True);F=spread(F,PR,4,.75)
F={i:(v[0],v[1] if i in D else min(v[1],.94)) for i,v in F.items()}   # without words never 'certain': 93 % were right there
json.dump({i:[round(v[0]%360,1),round(v[1],3)] for i,v in F.items() if v[1]>=.6},open(sys.argv[3],'w'))
c=C.Counter('certain' if v[1]>=.95 else 'likely' if v[1]>=.8 else 'unknown' for v in F.values());print(len(ids),'cameras',dict(c))
