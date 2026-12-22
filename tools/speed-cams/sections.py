#!/usr/bin/env python3
"""(1.6.56) The section cameras the public list does not mark or give a length for.
 1. A camera whose place says 시점 (start) or 종점 (end) is one, also when the section column is empty (148) or says the other.
 2. 한국도로공사's list of expressway sections (expressway-sections.json: 공공데이터포털 15104214, 2026-08; the limits of 2023-09)
    gives km posts, no places. A start in the public list at that km post gets the section's length.
 3. A section start in neither way in the list is placed by its km post: cameras with their km post written are the marks, and
    the road between two of them (the map's expressways) must be as long as the posts say. Only with two agreeing pairs and
    the junction or rest area named for it within 4.2 km. Checked on 57 known starts: median 92 m off, 88 % within 500 m.

    python3 tools/speed-cams/sections.py cams.csv <folder with overture.py's files> sections.json
Then: build.py cams.csv directions.json sections.json      Needs pyarrow, numpy, scipy, shapely."""
import collections as C,csv,json,math,os,re,sys
import numpy as np,pyarrow.parquet as pq,shapely
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
M=sys.argv[2]
num=lambda s:float(s) if re.fullmatch(r'\d+(\.\d+)?',str(s or '').strip()) else 0
cd=lambda a,b:abs((a-b+180)%360-180)
POST=re.compile(r'(?<![\d.])(\d{1,3}(?:\.\d{1,2})?)\s*(?:[kK㎞]|키로)')
# the expressway as the public list writes it
RT={'경부선':'경부','중부내륙선':'중부내륙(?!.*지선)','서해안선':'서해안','당진영덕선(청주영덕)':'청주영덕|당진영덕|서산영덕|청주상주|청원상주','영동선':'영동고속|영동선|영동$|^영동','중앙선':'중앙고속|중앙선(?!.*지선)|55번','호남선':'호남(?!.*지선)','순천완주선':'순천완주|완주순천|순천.?완주','통영대전선':'통영대전|대전통영|통영.?대전|중부고속도로.*통영|35번','서울양양선':'서울양양|서울.?양양|춘천','동해선(부산포항)':'동해고속|부산포항|부산.?포항|동해선','당진영덕선(당진대전)':'당진대전|대전당진|당진영덕|서산영덕','새만금포항선(대구포항)':'대구포항|대구.?포항|새만금포항|익산포항','남해선(순천부산)':'남해(?!.*지선)','부산외곽순환선':'부산외곽','함양울산선':'함양울산|울산함양|함양.?울산','평택제천선':'평택제천|평택.?제천|평택음성','중부선':'중부고속|중부선|^중부(?!내륙)','세종포천선':'세종포천|구리포천|안성구리|구리안성|세종.?포천','수도권제1순환선':'수도권제1|서울외곽|외곽순환','수도권제2순환선(화도-양평)':'수도권제2|화도','호남지선':'호남.*지선','당진청주선(아산-천안)':'당진청주|아산청주|아산.?천안','서천공주선':'서천공주|공주서천','남해선(영암순천)':'남해|영암순천','광주대구선':'광주대구|대구광주|88','남해제2지선':'남해.*2.?지선|남해2지선','수도권제2순환선(파주-양주)':'수도권제2|파주','제2중부선':'제2중부','새만금포항선(완주장수)':'익산장수|완주장수|장수익산|새만금','무안광주선':'무안광주|광주무안','고창담양선':'고창담양|담양고창','동해선(포항영덕)':'포항영덕|포항.?영덕|동해','울산선':'울산고속|울산선','중부내륙지선':'중부내륙.*지선|대구.*지선'}
# where each way goes, to check that the section runs that way
TO={'서울':(37.55,127.0),'부산':(35.2,129.05),'대전':(36.33,127.4),'창원':(35.25,128.6),'양평':(37.49,127.5),'목포':(34.8,126.4),'순천':(34.95,127.5),'완주':(35.9,127.2),'천안':(36.8,127.15),'강릉':(37.75,128.9),'인천':(37.45,126.7)}
def roads():
    t=pq.read_table(M+'/road.parquet',columns=['class','geometry','bbox','access_restrictions']);m=np.array([c=='motorway' for c in t['class'].to_pylist()]);b=t['bbox'].combine_chunks();m&=(np.asarray(b.field('xmin'))<129.75)&(np.asarray(b.field('xmin'))>125.9)&(np.asarray(b.field('ymin'))<38.4)&(np.asarray(b.field('ymin'))>34.2);t=t.filter(m)
    return shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)),t['access_restrictions'].to_pylist()
geo,acc=roads();ix={};XY=[];E={};line=[]
K=np.array([88300,110540.])
for n,l in enumerate(geo):
    if l.geom_type!='LineString':continue
    c=shapely.get_coordinates(shapely.segmentize(l,60/100000));p=None
    for q in c:
        k=(round(q[0]*1e7),round(q[1]*1e7))
        if k not in ix:ix[k]=len(XY);XY.append(((q[0])*111320*math.cos(math.radians(q[1])) if False else q[0]*88300,q[1]*110540));
        i=ix[k]
        if p is not None and p!=i:E[(p,i)]=None
        p=i
XY=np.array(XY);LA=XY[:,1]/110540
def dist(i,j):
    s=math.cos(math.radians((LA[i]+LA[j])/2))*111320/88300;return math.hypot((XY[i,0]-XY[j,0])*s,XY[i,1]-XY[j,1])
I=[];J=[];W=[]
for i,j in E:I.append(i);J.append(j);W.append(dist(i,j)+.01)
T=cKDTree(XY)
for i,j in T.query_pairs(45):
    if (i,j) not in E and (j,i) not in E:I.append(i);J.append(j);W.append(dist(i,j)*1.05+3)
N=len(XY);A=coo_matrix((W,(I,J)),shape=(N,N)).tocsr()
R=list(csv.DictReader(open(sys.argv[1],encoding='cp949',newline='')));anc=C.defaultdict(list)
for i,r in enumerate(R):
    w=r['설치장소']+' '+r['도로노선명'];m=re.search(r'(?<![\d.])(\d{1,3}(?:\.\d{1,2})?)\s*(?:[kK㎞]|키로)',r['설치장소'])
    if not m or not('고속' in w or '선 ' in w) or '구간길이' in w:continue
    la,lo=num(r['위도']),num(r['경도'])
    if not 33<la<39:continue
    d,n=T.query((lo*88300,la*110540))
    if d>150:continue
    for k,x in RT.items():
        if re.search(x,w):anc[k].append((float(m.group(1)),n,i))
class Route:
    def __init__(s,k):
        a={};[a.setdefault((round(km,1),n//1),(km,n,i)) for km,n,i in anc.get(k,[])];s.a=list(a.values());s.n=[x[1] for x in s.a]
        if s.a:s.D,s.P=dijkstra(A,directed=False,indices=s.n,return_predecessors=True,limit=130000)
    def ok(s,i,j):
        d=s.D[i][s.n[j]]/1000;k=abs(s.a[i][0]-s.a[j][0]);return k>.3 and abs(d-k)<.25+.02*k
    def at(s,km,skip=()):
        """places for a km post: from each pair of anchors either side that agrees with the road's length"""
        out=[];I=[i for i in range(len(s.a)) if s.a[i][2] not in skip]
        lo=sorted([i for i in I if s.a[i][0]<=km],key=lambda i:-s.a[i][0])[:10];hi=sorted([i for i in I if s.a[i][0]>km],key=lambda i:s.a[i][0])[:10]
        for i in lo:
            for j in hi:
                if not s.ok(i,j):continue
                ka,kb=s.a[i][0],s.a[j][0];t=(km-ka)/(kb-ka)*s.D[i][s.n[j]];n=s.n[j];pr=n
                while n>=0 and s.D[i][n]>t:pr=n;n=s.P[i][n]
                if n<0:n=pr
                gap=min(km-ka,kb-km);h=math.degrees(math.atan2(XY[pr][0]-XY[n][0],XY[pr][1]-XY[n][1]))%360 if pr!=n else None
                out.append((gap,kb-ka,n,h))
        # one side only: beyond the last anchor is left alone
        if not out:return None
        out.sort();P=np.array([XY[o[2]] for o in out[:9]]);m=np.median(P,0);near=[o for o in out[:9] if math.hypot(*(XY[o[2]]-m))<600]
        if len(near)<max(1,len(out[:9])*.5):return None
        b=near[0];return dict(xy=(float(XY[b[2]][0]),float(XY[b[2]][1])),head=b[3],pairs=len(near),of=len(out[:9]),gap=round(b[0],1))

# --- 1. what the place says
def said(w):
    s,e=re.search(r'시점|시작|구간\s*시|진입\s*지점',w),re.search(r'종점|종료|구간\s*종',w)
    return 0 if bool(s)==bool(e) or re.search(r'버스\s*종점|종점\s*(부근|사거리)|종점사거리',w) else 1 if s else 2
flags,lengths,L={},{},[]
for i,r in enumerate(R):
    v=num(r['제한속도'])
    if r['단속구분'].lstrip('0') in('3','4') or not v or not 33<num(r['위도'])<39:continue
    f=num(r['단속구간위치구분']);w=said(r['설치장소'])
    if w and w!=f and (f or v>=60):flags[str(i)]=w;f=w
    L.append((i,num(r['경도'])*88300,num(r['위도'])*110540,f,v,r['설치장소'],r['도로노선명'],num(r['과속단속구간길이'])))
print('marked by their words',len(flags),C.Counter(flags.values()))
# --- the junctions, rest areas and tunnels beside the expressways
def key(s):
    s=re.sub(r'\(.*?\)|\s|인근|부근|입구|출구|\d+k?$','',s.replace('㈜','휴게소').replace('주)','휴게소'));s=re.sub(r'(?i)jct|jc$','분기점',s);s=re.sub(r'(?i)ic$|나들목','IC',s);s=re.sub(r'(?i)sa$|졸음쉼터','휴게소',s);s=re.sub(r'(?i)tn$','터널',s);return re.sub(r'\d+(?=터널)','',s) or s
F=C.defaultdict(list)
for f in('places','infra','div'):
    t=pq.read_table(f'{M}/{f}.parquet',columns=['names','bbox'])
    for n,b in zip(t['names'].to_pylist(),t['bbox'].to_pylist()):
        n=(n or {}).get('primary')
        if n and re.search(r'(?i)(ic|나들목|jct?|분기점|휴게소|터널|tn)(\(|$|\s)',n):
            x,y=(b['xmin']+b['xmax'])/2*88300,(b['ymin']+b['ymax'])/2*110540
            if T.query((x,y))[0]<700:F[key(n)].append((x,y))
# --- 2. and 3.
P=np.array([(x[1],x[2]) for x in L]);cache,add,left={},[],0
far=lambda g,h:math.hypot(g['xy'][0]-h[0],g['xy'][1]-h[1])
for q in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'expressway-sections.json'),encoding='utf-8')):
    k,a,b,long=q['노선'],num(q['시점']),num(q['종점']),num(q['연장']);r=cache.get(k) or cache.setdefault(k,Route(k));g,e=r.at(a),r.at(b);listed=False
    if not .1<long<30 or abs(abs(a-b)-long)>1:continue
    for x in L:
        m=POST.search(x[5]);at=float(m.group(1)) if m else None
        near=at is not None and re.search(RT[k],x[5]+' '+x[6]) and min(abs(at-a),abs(at-b))<.35 and x[4]>=80
        if near and g and e and min(far(g,x[1:3]),far(e,x[1:3]))>3000:near=False
        if x[3]==1 and near:
            listed=listed or abs(at-a)<.35
            if not x[7]:lengths[str(x[0])]=long
        elif x[3]==0 and near and abs(at-a)<.35 and not said(x[5]) and not re.search('종점',x[5]):listed=True   # a plain camera there: not known which way
        elif x[3]==2 and near and abs(at-a)<.35:listed=True   # the two lists have its ends the other way round: the public one holds
    if g:
        way=math.degrees(math.atan2(e['xy'][0]-g['xy'][0],e['xy'][1]-g['xy'][1]))%360 if e else None
        d=np.hypot(*(P-np.array(g['xy'])).T)
        for j in np.where(d<2500)[0]:
            if L[j][3]==1 and L[j][4]>=80 and re.search('고속|선|IC|JC|TG|터널|TN|[Kk]',L[j][5]+L[j][6]):listed=True
    if listed:continue
    fg,fe=F.get(key(q['시점인근시설물'])),F.get(key(q['종점인근시설물']))
    near=[min(far(p,h) for h in f) for p,f in((g,fg),(e,fe)) if p and f]
    ch=far(g,e['xy'])/1000 if g and e else None;to=TO.get(q['방향'])
    if not e or not g or g['pairs']<2 or not near or max(near)>4200 or not .6*long<ch<=long+.6 or not to:left+=1;continue
    if cd(math.degrees(math.atan2(to[1]*88300-g['xy'][0],to[0]*110540-g['xy'][1])),way)>90:print('runs the other way:',k,q['방향'],q['시점']);left+=1;continue
    n=r.at(a+(.4 if b>a else -.4));h=math.degrees(math.atan2(n['xy'][0]-g['xy'][0],n['xy'][1]-g['xy'][1]))%360 if n else way;h=h if cd(h,way)<75 else way
    limit=q['제한속도'] or next((int(x[4]) for x in L if x[3]==2 and x[4]>=80 and far(e,x[1:3])<2500),None)
    if not limit:left+=1;continue
    add.append([round(g['xy'][1]/110540,6),round(g['xy'][0]/88300,6),limit,long,round(h)]);print('placed',k,q['방향'],q['시점'],q['시점인근시설물'],add[-1])
json.dump({'flags':flags,'lengths':lengths,'add':add},open(sys.argv[3],'w'))
print('lengths',len(lengths),'placed',len(add),'not found',left)
