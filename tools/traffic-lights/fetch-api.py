#!/usr/bin/env python3
"""The whole traffic light list through the portal's Open API (the file and grid downloads stop at 50 000 rows).
Run on your own computer with your 인증키 (일반 인증키 Decoding, from 마이페이지 → 데이터활용 → Open API →
활용신청 현황 → 전국신호등표준데이터); the key stays on your computer. Python 3 only, nothing to install.

    python3 fetch-api.py 인증키 [End Point]
writes traffic-lights-small.json next to it (only what the app needs, a few MB; zip it to send). The End Point is the 요청주소 shown on the
same page; without it the usual one is tried.
"""
import json, math, sys, time, urllib.error, urllib.parse, urllib.request
END = 'https://api.data.go.kr/openapi/tn_pubr_public_traffic_light_api'
# (the user's 403 Forbidden) the portal turns away Python's own User-Agent: a browser's is sent; https, then http
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', 'Accept': 'application/json, */*'}
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read().decode('utf-8')
def page(end, key, n, rows):
    # the key as given: a Decoding key (with + / =) is encoded here; an Encoding key (with %) is sent as it is
    kq = key if '%' in key else urllib.parse.quote(key, safe='')
    q = 'serviceKey=' + kq + '&' + urllib.parse.urlencode({'pageNo': n, 'numOfRows': rows, 'type': 'json'})
    ends = [end] + ([end.replace('https://', 'http://', 1)] if end.startswith('https://') else [])
    for attempt in range(5):
        try:
            last = None
            for e in ends:
                try: text = get(e + '?' + q); break
                except urllib.error.HTTPError as he:
                    last = he; body = he.read().decode('utf-8', 'replace')[:300]
                    print('  HTTP', he.code, e, '->', body.replace('\n', ' '))
                    if he.code in (401, 403) and e is ends[-1]:
                        raise SystemExit('refused (%d): check the key (일반 인증키, Decoding) and that 전국신호등표준데이터 is approved; '
                                         'a new key can take 1-2 hours to work.' % he.code)
            else:
                raise last
            # (the user's "no rows: {}") the answer's shape varies: response.body.items.item, body at the top, a data
            # list (odcloud), or XML; the count and the rows are looked for wherever they are
            try: body = json.loads(text)
            except ValueError:
                raise SystemExit('not JSON (the start of the answer):\n' + text[:600])
            def find(o, names):
                if isinstance(o, dict):
                    for k, v in o.items():
                        if k in names: return v
                    for v in o.values():
                        r = find(v, names)
                        if r is not None: return r
                return None
            total = find(body, ('totalCount', 'totalcount', 'matchCount'))
            items = find(body, ('item', 'data', 'items'))
            if isinstance(items, dict): items = find(items, ('item',)) or [items]
            head = find(body, ('header', 'cmmMsgHeader')) or {}
            if not total and not items:
                print('  the answer (start):', text[:600].replace('\n', ' '))
            return int(total or (len(items) if isinstance(items, list) else 0)), items if isinstance(items, list) else [], head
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
        for ko, en in (('신호등구분', 'tfclghtse'), ('위도', 'latitude'), ('경도', 'longitude'), ('데이터기준일자', 'referencedate')):
            if ko in r and en not in low: low[en] = r[ko]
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
