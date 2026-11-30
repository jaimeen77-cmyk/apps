#!/usr/bin/env python3
"""The whole traffic light list through the portal's Open API (the file and grid downloads stop at 50 000 rows).
Run on your own computer with your 인증키 (일반 인증키 Decoding, from 마이페이지 → 데이터활용 → Open API →
활용신청 현황 → 전국신호등표준데이터); the key stays on your computer. Python 3 only, nothing to install.

    python3 fetch-api.py 인증키 [End Point]
writes traffic-lights-small.json next to it (only what the app needs, a few MB; zip it to send). The End Point is the 요청주소 shown on the
same page; without it the usual one is tried.
"""
import json, math, sys, time, urllib.parse, urllib.request
END = 'https://api.data.go.kr/openapi/tn_pubr_public_traffic_light_api'
def page(end, key, n, rows):
    q = urllib.parse.urlencode({'serviceKey': key, 'pageNo': n, 'numOfRows': rows, 'type': 'json'})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(end + '?' + q, timeout=120) as r:
                body = json.loads(r.read().decode('utf-8'))
            b = body.get('response', {}).get('body', {})
            items = b.get('items')
            if isinstance(items, dict): items = items.get('item', [])
            return int(b.get('totalCount') or 0), items or [], body.get('response', {}).get('header', {})
        except Exception as e:
            print('  retry', n, e); time.sleep(3 * (attempt + 1))
    raise SystemExit('failed at page %d' % n)
def merge(pts, m=15.0):
    """heads within m metres of one another as one place (as build.py)"""
    cell = m / 111000.0; grid, kept = {}, []
    for lat, lon in sorted(pts):
        i, j = int(lat / cell), int(lon / cell)
        near = any(math.hypot((lat - kept[k][0]) * 111000, (lon - kept[k][1]) * 111000 * math.cos(math.radians(lat))) < m
                   for di in (-1, 0, 1) for dj in (-1, 0, 1) for k in grid.get((i + di, j + dj), ()))
        if not near: grid.setdefault((i, j), []).append(len(kept)); kept.append((lat, lon))
    return kept
def main():
    if len(sys.argv) < 2: raise SystemExit(__doc__)
    key, end, rows = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else END), 1000
    total, items, head = page(end, key, 1, rows)
    if not total: raise SystemExit('no rows: %s (check the key and the End Point)' % json.dumps(head, ensure_ascii=False))
    out = list(items); n = 1
    while len(out) < total and n < 2000:
        n += 1; _, items, _ = page(end, key, n, rows)
        if not items: break
        out += items
        if n % 20 == 0: print('  ', len(out), '/', total)
    # (the user: the whole list is too large to upload) only what the app needs: vehicle lights, the heads at one
    # junction as one place (15 m), 6 decimals -> traffic-lights-small.json, a few MB at most (zip it to send)
    pts, date = [], ''
    for r in out:
        low = {str(k).lower().replace('_', ''): v for k, v in r.items()}
        if str(low.get('tfclghtse', '')).lstrip('0') != '1': continue
        try: lat, lon = float(low.get('latitude')), float(low.get('longitude'))
        except (TypeError, ValueError): continue
        if not (33.0 < lat < 39.0 and 124.0 < lon < 132.0): continue
        pts.append((lat, lon)); date = max(date, str(low.get('referencedate') or ''))
    places = merge(pts)
    json.dump({'date': date[:10], 'rows': len(out), 'heads': len(pts), 'places': [[round(a, 6), round(b, 6)] for a, b in places]},
              open('traffic-lights-small.json', 'w', encoding='utf-8'), separators=(',', ':'))
    print('rows', len(out), 'of', total, '· vehicle heads', len(pts), '· places', len(places), '-> traffic-lights-small.json (send this one)')
if __name__ == '__main__':
    main()
