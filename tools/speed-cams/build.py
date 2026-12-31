#!/usr/bin/env python3
"""The public speed camera list -> apps/cluster_redline/speed-cams-data.js (Cluster Redline's speed camera alerts).

Kept, with a speed limit: 단속구분 1 (speed), 2 (signal: nearly all have a limit and are the police's, the junction cameras
that check the signal and the speed; 1.6.54), 1+2 and 99 (other: mostly sections). Left out: 4 (parking: some have their
road's limit filled in, taken for speed cameras until 1.6.53), 3 (bus lanes and the like), and those without a limit.
The list as fetch.py's JSON or the portal's CSV file (cp949): build.py <places.py's CSV> <directions> <sections> <the CSV before places.py>.
Each camera: 12 bytes, little endian: lat int32 and lon int32 (millionths of a degree), limit u8, flags u8 (1 children's
zone, 2 elderly zone, 4 section start, 8 section end, 16 checks the signal too), section length u16 (metres / 10).
"""
import base64, collections, csv, json, os, re, struct, sys
SPEED = {'1', '01', '99'}
SIGNAL = {'2', '02', '1+2', '01+02'}
CSV = {'LATITUDE': '위도', 'LONGITUDE': '경도', 'LMTT_VE': '제한속도', 'REGLT_SE': '단속구분', 'PRTCAREA_TYPE': '보호구역구분',
       'REGLT_SCTN_LC_SE': '단속구간위치구분', 'OVRSPD_REGLT_SCTN_LT': '과속단속구간길이', 'REFERENCE_DATE': '데이터기준일자', 'PLACE': '설치장소', 'ROUTE_WAY': '도로노선방향'}
def read(name):
    if not name.lower().endswith('.csv'):
        return json.load(open(name))
    with open(name, encoding='cp949', newline='') as f:
        return [{k: r.get(v) for k, v in CSV.items()} for r in csv.DictReader(f)]
CHILD, ELDER = {'2', '02'}, {'1', '01'}
def num(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return None
# (1.6.58) checks both ways: its place says so (A↔B, 양방향; not 안양방향, 밀양방향), or the up / down column does (3) with no
# one way in the words (87 % of the 3s name one way: there the words count). Never left out, whatever was worked out.
def both_ways(r):
    w = r.get('PLACE') or ''
    if re.search(r'↔|<-+>|⇔|(?<![가-힣])(양|쌍)\s?방향', w):
        return True
    return (r.get('ROUTE_WAY') or '').strip().lstrip('0') == '3' and not re.search(r'→|-+>|=+>|⇒|➔|➝|▶|방면|방향', w)
def main():
    rows = read(sys.argv[1])
    ways = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {}   # directions.py's, by row
    more = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {'flags': {}, 'lengths': {}, 'add': []}   # sections.py's
    out, kinds, dates = [], collections.Counter(), collections.Counter()
    seen = {}
    for row, r in enumerate(rows):
        lat, lon, limit = num(r.get('LATITUDE')), num(r.get('LONGITUDE')), num(r.get('LMTT_VE'))
        if lat is None or lon is None or not (33 <= lat <= 39 and 124 <= lon <= 132) or not limit or limit <= 0 or limit > 130:
            continue
        se, zone = (r.get('REGLT_SE') or '').strip(), (r.get('PRTCAREA_TYPE') or '').strip()
        flags = (1 if zone in CHILD else 0) | (2 if zone in ELDER else 0)
        if se in SIGNAL:
            flags |= 16
        elif se not in SPEED:
            continue
        sec = (r.get('REGLT_SCTN_LC_SE') or '').strip()
        sec = str(more['flags'].get(str(row), sec))
        flags |= 4 if sec in ('1', '01') else 8 if sec in ('2', '02') else 0
        length = num(r.get('OVRSPD_REGLT_SCTN_LT')) or more['lengths'].get(str(row), 0)
        # some rows give the section's length in metres instead of km; a section is 30 km at most
        if length > 100:
            length /= 1000
        if length > 30:
            length = 0
        way = ways.get(str(row))   # [degrees, how sure]; under 80 % it counts as not known (85 % until 1.6.57: a likely one still shows over the limit)
        way = way if way and way[1] >= 0.8 else None
        if both_ways(r):
            way = 0
        key = (round(lat * 1e5), round(lon * 1e5), int(limit), flags & 12)
        if key in seen:   # the same place twice (a row each lane, or one for the speed and one for the signal)
            c = seen[key]
            c[3] |= flags
            c[4] = c[4] or (round(length * 100) if flags & 12 else 0)
            if way == 0 or way and c[5] and abs((way[0] - c[5][0] + 180) % 360 - 180) > 60:
                c[5] = 0   # one for each way at the same place: for both
            elif way and c[5] is None or way and c[5] and way[1] > c[5][1]:
                c[5] = way
            continue
        seen[key] = [round(lat * 1e6), round(lon * 1e6), int(limit), flags, round(length * 100) if flags & 12 else 0, way]
        out.append(seen[key])
        kinds['section' if flags & 12 else 'child' if flags & 1 else 'elder' if flags & 2 else 'speed'] += 1
        dates[(r.get('REFERENCE_DATE') or '')[:10]] += 1
    for lat, lon, limit, length, way in more['add']:   # a section start placed by its km post
        out.append([round(lat * 1e6), round(lon * 1e6), limit, 4, round(length * 100), [way, 1]])
        kinds['section'] += 1
    # (1.7.32) what places.py moved, where the public list has it: a newer list uploaded in the car (speed-cams.js, Update) is matched by that
    moved = []
    if len(sys.argv) > 4:
        for a, b in zip(read(sys.argv[4]), rows):
            p = [round(num(r.get(k)) * 1e6) if num(r.get(k)) else 0 for r in (b, a) for k in ('LATITUDE', 'LONGITUDE')]
            if p[:2] != p[2:]:
                moved.append(struct.pack('<iiii', *p))
    print('section starts', sum(1 for c in out if c[3] & 4), 'without a length', sum(1 for c in out if c[3] & 4 and not c[4]))
    out.sort(key=lambda c: c[:5])
    # the way: 0 not known, 1-120 certain (3 degrees each), 121-240 likely
    code = lambda w: 0 if not w else 1 + round(w[0] / 3) % 120 + (0 if w[1] >= 0.95 else 120)
    blob = b''.join(struct.pack('<iiBBHB', *c[:5], code(c[5])) for c in out)
    print('ways:', collections.Counter('not known' if not c[5] else 'certain' if c[5][1] >= 0.95 else 'likely' for c in out))
    newest = max(d for d in dates if d)
    here = os.path.dirname(os.path.abspath(__file__))
    target = os.path.join(here, '..', '..', 'apps', 'cluster_redline', 'speed-cams-data.js')
    with open(target, 'w') as f:
        f.write("'use strict';\n// Generated by tools/speed-cams/build.py from 공공데이터포털 전국무인교통단속카메라표준데이터 (publicDataPk 15028200,\n"
                "// 공공누리 제1유형); the way each camera faces worked out with Overture Maps / OpenStreetMap (ODbL, directions.py). Do not edit; rebuild with tools/speed-cams/fetch.py and build.py.\n")
        f.write('module.exports = %s;\n' % json.dumps({'date': newest, 'count': len(out), 'record': 13, 'moved': base64.b64encode(b''.join(moved)).decode(), 'b64': base64.b64encode(blob).decode()}))
    print(len(out), 'cameras', dict(kinds), 'newest', newest, os.path.getsize(target), 'bytes')
if __name__ == '__main__':
    main()
