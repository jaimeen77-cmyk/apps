"""Build a Simplified Chinese package from an upstream Store runtime template."""
import argparse
from copy import deepcopy
import gzip
import io
import json
from pathlib import Path
import subprocess
import tarfile

ROOT = Path(__file__).resolve().parents[1]

def load(path):
    return json.loads(path.read_bytes())

def json_bytes(obj):
    return (json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode('utf-8')

def localize_spec(spec, words):
    def change(obj):
        for key in ('title','label','name'):
            if isinstance(obj.get(key),str):
                obj[key]=words.get(obj[key],obj[key])
    result=deepcopy(spec)
    change(result)
    for screen in result.get('screens') or []:
        change(screen)
        for b in screen.get('buttons',[]):
            b[1]=words.get(b[1],b[1])
        for i in screen.get('items',[]):
            if len(i)>2 and isinstance(i[2],str):
                i[2]=words.get(i[2],i[2])
    for setting in result.get('settings') or []:
        change(setting)
        for o in setting.get('options',[]):
            o[1]=words.get(o[1],o[1])
    if result.get('startWidget'):
        change(result['startWidget'])
    return result

def localize_resources(files,words):
    for n in list(files):
        if '/texts/' not in n or not n.endswith('.json'):
            continue
        body,mode=files[n]
        data=json.loads(body)
        if isinstance(data,dict):
            files[n]=(json_bytes({k:words.get(v,v) if isinstance(v,str) else v for k,v in data.items()}),mode)

def build(ident,output,node='node',version=None):
    spec=load(ROOT/'apps'/ident/'app.json')
    base=spec['version']
    wanted=version or base
    base_language='en' if ident=='storage' else 'ko'
    output=output.resolve()
    output.mkdir(parents=True,exist_ok=True)
    from tempfile import TemporaryDirectory
    with TemporaryDirectory(prefix='mgu-zh-cn-') as tmp:
        command=[node,str(ROOT/'tools/store-build.js'),'--template',ident,'--id',ident,
                 '--version',base,'--dir','apps/'+ident,'--language',base_language,'--out',tmp]
        subprocess.run(command,cwd=ROOT,check=True,timeout=60)
        archive=Path(tmp)/(ident+'@'+base+'.tgz')
        with tarfile.open(archive) as t:
            files={m.name.removeprefix('package/'):(t.extractfile(m).read(),m.mode)
                   for m in t if m.isfile() and '/node_modules/' not in m.name}
    assert 'manifest.json' in files
    translations=load(ROOT/'localization'/f'{ident}.zh-CN.json')
    reverse={v:k for k,v in spec.get('translations',{}).get('ko',{}).items()}
    assets={**translations,**{k:translations[v] for k,v in reverse.items() if v in translations}}
    localize_resources(files,assets)
    runtime='javascript/kit/'
    compiled=json.loads(files[runtime+'app-spec.json'][0])
    compiled=localize_spec(compiled,assets)
    compiled['version']=wanted
    files[runtime+'app-spec.json']=(json_bytes(compiled),0o644)
    files[runtime+'locale.json']=(json_bytes({'language':'zh-CN','strings':translations}),0o644)
    for filename in ('cjk.json','OFL-NotoSansSC.txt'):
        files[runtime+'fonts/'+filename]=((ROOT/'localization/fonts'/filename).read_bytes(),0o644)
    for n in ('package.json','npm-shrinkwrap.json','rhmiData/application.json','rhmiDataStartWidget/application.json'):
        if n not in files:
            continue
        doc=json.loads(files[n][0])
        (doc['application'] if 'application' in doc else doc)['version']=wanted
        if n=='package.json':
            doc['displayName']=translations[spec['title']]
            doc['productName']=doc['displayName']
        files[n]=(json_bytes(doc),0o644)
    for f in ('LICENSE','LICENSE.appsKOR'):
        if (ROOT/f).is_file():
            files[f]=((ROOT/f).read_bytes(),0o644)
    tar_path=output/(ident+'@'+wanted+'.tgz')
    with tar_path.open('wb') as stream,gzip.GzipFile(filename='',fileobj=stream,mode='wb',mtime=0) as gz,tarfile.open(fileobj=gz,mode='w') as tar:
        for name,(data,mode) in sorted(files.items()):
            member=tarfile.TarInfo(name)
            member.size=len(data);member.mode=mode
            tar.addfile(member,io.BytesIO(data))
    return tar_path

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('app',choices=['storage','parked_games'])
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--node',default='node')
    parser.add_argument('--version')
    args=parser.parse_args()
    print(build(args.app,args.out,args.node,args.version))
