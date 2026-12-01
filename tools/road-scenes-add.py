#!/usr/bin/env python3
"""Add a car's road-alerts.log (QR log collection -> Warning recording) to the recorded scenes the road-alerts rules
are replayed on (tests/cluster_redline/road-scenes.test.js).

Only what the rules read is kept: each frame's time, speed, camera objects and lane lines. The traffic light, the ACC,
the turn signal and the compass's source are dropped; the log holds no position. A clip already in the scenes (the
same recording time and clip number: a phone fetches the whole log each time) is skipped. Each new clip gets a label
in labels.json as 'unknown' until the driver (or the replay's reading) says what it was.

    python3 tools/road-scenes-add.py road-alerts.log [more logs...]
"""
import gzip, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent / 'tests/cluster_redline/fixtures/road-scenes'
SCENES, LABELS = HERE / 'scenes.jsonl.gz', HERE / 'labels.json'


def clips_of(path):
    clips, cur = [], None
    for line in Path(path).read_text(encoding='utf-8', errors='replace').splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            o = json.loads(line)
        except ValueError:
            continue
        if 'clip' in o:
            cur = {'key': '%s#%s' % (o.get('at'), o.get('clip')), 'why': o.get('why'), 'at': o.get('at'), 'app': o.get('app'),
                   'id': o.get('id'), 'kind': o.get('kind'), 'frames': []}
            clips.append(cur)
        elif cur is not None and 't' in o:
            cur['frames'].append([o['t'], o.get('v'), o.get('o') or [], o.get('ln') or []])
    return clips


def main(paths):
    HERE.mkdir(parents=True, exist_ok=True)
    have = []
    if SCENES.exists():
        with gzip.open(SCENES, 'rt', encoding='utf-8') as f:
            have = [json.loads(l) for l in f if l.strip()]
    labels = json.loads(LABELS.read_text(encoding='utf-8')) if LABELS.exists() else {}
    keys = {c['key'] for c in have}
    added = 0
    for p in paths:
        for c in clips_of(p):
            if c['key'] in keys or not c['frames']:
                continue
            have.append(c); keys.add(c['key']); added += 1
            labels.setdefault(c['key'], {'why': c['why'], 'verdict': 'unknown', 'note': ''})
    if not added:
        print('added 0 clip(s); %d in all (nothing written)' % len(have))
        return
    have.sort(key=lambda c: c['key'])
    # (no time in the gzip header: the same scenes give the same file)
    text = ''.join(json.dumps(c, separators=(',', ':')) + '\n' for c in have).encode('utf-8')
    SCENES.write_bytes(gzip.compress(text, compresslevel=9, mtime=0))
    LABELS.write_text(json.dumps(dict(sorted(labels.items())), ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('added %d clip(s); %d in all' % (added, len(have)))


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
