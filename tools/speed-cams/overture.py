#!/usr/bin/env python3
"""The rows in Korea of one Overture Maps type (https://overturemaps.org; roads and most names from OpenStreetMap, ODbL),
read straight from its public bucket: only the parts that touch Korea are fetched. Needs pyarrow and requests.

    python3 overture.py theme=places/type=place places.parquet names,bbox
    python3 overture.py theme=base/type=infrastructure infra.parquet names,class,bbox
    python3 overture.py theme=divisions/type=division div.parquet names,subtype,bbox
    python3 overture.py theme=transportation/type=segment road.parquet geometry,class,names,access_restrictions,bbox

REL is the release (the two newest are kept there): set it to the newest first."""
import sys,re,io,requests,pyarrow as pa,pyarrow.parquet as pq,pyarrow.compute as pc,time
from concurrent.futures import ThreadPoolExecutor as T
U='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/';REL='release/2026-12-16.0/';BB=(124.5,33.0,131.0,38.7)
class H(io.RawIOBase):
    def __init__(s,k,n):s.k,s.n,s.p,s.s=k,n,0,requests.Session()
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
    def read(s,n=-1):
        n=s.n-s.p if n is None or n<0 else min(n,s.n-s.p)
        if n<=0:return b''
        for a in range(5):
            try:
                r=s.s.get(U+s.k,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=90);r.raise_for_status();assert len(r.content)==n;break
            except Exception as e:
                if a==4:raise
                time.sleep(1+a)
        s.p+=n;return r.content
    def readinto(s,b):d=s.read(len(b));b[:len(d)]=d;return len(d)
x=requests.get(U,params={'list-type':'2','prefix':REL+sys.argv[1]+'/'},timeout=30).text
F=[(k,int(n)) for k,n in re.findall(r'<Key>([^<]+\.parquet)</Key>.*?<Size>(\d+)',x)];cols=sys.argv[3].split(',')
def groups(f):
    p=pq.ParquetFile(pa.PythonFile(H(*f),'r'));m=p.metadata;out=[];ix={m.schema.column(i).path:i for i in range(len(m.schema))}
    for g in range(m.num_row_groups):
        st=lambda c:m.row_group(g).column(ix['bbox.'+c]).statistics
        if st('xmin').min<=BB[2] and st('xmax').max>=BB[0] and st('ymin').min<=BB[3] and st('ymax').max>=BB[1]:out.append((f,g,m.row_group(g).total_byte_size))
    return out
def get(j):
    f,g,_=j;t=pq.ParquetFile(pa.PythonFile(H(*f),'r'),pre_buffer=True).read_row_group(g,columns=cols);b=t['bbox'].combine_chunks()
    x=b.field('xmin');y=b.field('ymin');return t.filter(pc.and_(pc.and_(pc.greater(x,BB[0]),pc.less(x,BB[2])),pc.and_(pc.greater(y,BB[1]),pc.less(y,BB[3]))))
t0=time.time()
with T(12) as e:J=[g for v in e.map(groups,F) for g in v]
print(len(F),'files',len(J),'groups',round(time.time()-t0),'s',flush=True)
with T(8) as e:R=[t for t in e.map(get,J) if t.num_rows]
t=pa.concat_tables(R);pq.write_table(t,sys.argv[2]);print(t.num_rows,'rows',round(time.time()-t0),'s')
