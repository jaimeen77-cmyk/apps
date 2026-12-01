#!/usr/bin/env python3
"""Add new app.json "signals" interfaces to an app's SDK-free Store templates (store/runtime/<id>[.en].tgz parts),
without an SDK build.

tools/prepare-store.py remakes a template from a full SDK build. When the only change to app.json since the template was
made is one or more new signals interfaces (nothing else: not the screens, settings, texts or an existing interface),
the template's only difference is its manifest.json "proxies": this adds them there, as build.py writes them
(instances: "_instances" or "1"; attributes: the fields and their modes; methods: "_methods"; broadcasts:
"_broadcasts"), and refreshes the template's record (ui_sha256, size, sha256, parts). On the car, store-build.js still
drops an "_optional" interface the head unit does not have.

Refused, with nothing written, when app.json without the new interfaces does not give the template's ui_sha256
(anything else changed: use prepare-store.py then).

    python3 tools/store-template-signals.py cluster_redline
"""
import gzip, hashlib, io, json, subprocess, sys, tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RUNTIME = ROOT / 'store/runtime'
PART = 192 * 1024


def fingerprint(spec, template):
    code = ("const b=require(process.argv[1]+'/tools/store-build.js');let s='';process.stdin.on('data',d=>s+=d);"
            "process.stdin.on('end',()=>process.stdout.write(b.fingerprint(JSON.parse(s),process.argv[2])));")
    return subprocess.run(['node', '-e', code, str(ROOT), template], input=json.dumps(spec), capture_output=True, text=True, check=True).stdout.strip()


def proxy_of(entry):
    out = {'instances': entry.get('_instances', '1')}
    attrs = {k: v for k, v in entry.items() if not k.startswith('_')}
    if attrs:
        out['attributes'] = attrs
    if entry.get('_methods'):
        out['methods'] = list(entry['_methods'])
    if entry.get('_broadcasts'):
        out['broadcasts'] = list(entry['_broadcasts'])
    return out


def main(app_id):
    spec = json.loads((ROOT / 'apps' / app_id / 'app.json').read_text(encoding='utf-8'))
    signals = spec.get('signals', {})
    for record in sorted(RUNTIME.glob(app_id + '*.json')):
        if record.name not in (app_id + '.json', app_id + '.en.json'):
            continue
        meta = json.loads(record.read_text(encoding='utf-8'))
        data = b''.join((RUNTIME / p).read_bytes() for p in meta['parts'])
        if len(data) != meta['size'] or hashlib.sha256(data).hexdigest() != meta['sha256']:
            sys.exit('%s: the parts do not give the recorded archive' % record.name)
        files = {}
        with tarfile.open(fileobj=io.BytesIO(data), mode='r:gz') as tar:
            for m in tar:
                if m.isfile():
                    files[m.name] = tar.extractfile(m).read()
        manifest = json.loads(files['package/manifest.json'])
        proxies = manifest['proxies']
        new = [k for k in signals if k not in proxies]
        if not new:
            print('%s: nothing new' % record.name)
            continue
        old = dict(spec, signals={k: v for k, v in signals.items() if k not in new})
        if fingerprint(old, app_id) != meta['ui_sha256']:
            sys.exit('%s: app.json changed besides the new interfaces %s: rebuild with the SDK and run tools/prepare-store.py' % (record.name, new))
        for k in new:
            proxies[k] = proxy_of(signals[k])
        files['package/manifest.json'] = (json.dumps(manifest, indent=2) + '\n').encode('utf-8')
        # the same packing as prepare-store.py: sorted, 0644, no times
        raw = io.BytesIO()
        with gzip.GzipFile(fileobj=raw, mode='wb', mtime=0) as gz:
            with tarfile.open(fileobj=gz, mode='w') as tar:
                for name in sorted(files):
                    info = tarfile.TarInfo(name)
                    info.size = len(files[name])
                    info.mode = 0o644
                    tar.addfile(info, io.BytesIO(files[name]))
        data = raw.getvalue()
        for p in meta['parts']:
            (RUNTIME / p).unlink()
        base = record.name[:-len('.json')]
        meta['parts'] = []
        for i, off in enumerate(range(0, len(data), PART)):
            name = '%s.tgz.part-%02d' % (base, i)
            (RUNTIME / name).write_bytes(data[off:off + PART])
            meta['parts'].append(name)
        meta.update(ui_sha256=fingerprint(spec, app_id), size=len(data), sha256=hashlib.sha256(data).hexdigest())
        record.write_text(json.dumps(meta, indent=2) + '\n', encoding='utf-8')
        print('%s: added %s' % (record.name, ', '.join(new)))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
