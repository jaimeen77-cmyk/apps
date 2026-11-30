#!/usr/bin/env python3
"""신호등 데이터 받기 (계기판 레드라인 HUD 신호등용) - 공공데이터포털 '전국신호등표준데이터' 전체를 Open API로 받습니다.
(파일 내려받기는 5만 줄까지만 되어 일부 지역만 들어갑니다.)

준비: data.go.kr 에서 '전국신호등표준데이터' 검색 -> 오픈API -> 활용신청 (보통 자동 승인, 반영까지 1~2시간).
      마이페이지 -> 데이터활용 -> Open API -> 활용신청 현황 -> 전국신호등표준데이터 -> '일반 인증키(Decoding)' 복사.
      (단속카메라 데이터의 키로는 안 됩니다: 데이터마다 활용신청이 따로입니다.)
실행: py get-traffic-lights.py        (인증키를 물어보면 붙여 넣기. 화면에 보이지 않습니다)
      py get-traffic-lights.py 인증키 [요청주소]
결과: 같은 폴더의 traffic-lights-small.json (차량 신호등만, 교차로별로 합침, 수 MB) -> zip으로 압축해서 보내 주세요.
인증키는 이 컴퓨터에서만 쓰이고 결과 파일에는 들어가지 않습니다. Python 3만 있으면 되고 설치할 것은 없습니다.
"""
import getpass, json, math, sys, time, urllib.error, urllib.parse, urllib.request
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
                        raise SystemExit('거절됨 (%d): 인증키를 확인하세요. 전국신호등표준데이터에 활용신청·승인된 일반 인증키(Decoding)여야 하고, '
                                         '승인 직후에는 1~2시간 뒤에 됩니다. (SERVICE_KEY_IS_NOT_REGISTERED = 이 데이터에 등록되지 않은 키)' % he.code)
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
    print(__doc__)
    key = sys.argv[1] if len(sys.argv) > 1 else getpass.getpass('전국신호등표준데이터 일반 인증키(Decoding)를 붙여 넣고 Enter: ').strip()
    if not key: raise SystemExit('인증키가 없습니다.')
    end, rows = (sys.argv[2] if len(sys.argv) > 2 else END), 1000
    print('받는 중... (전체가 수십만 줄이면 몇 분 걸립니다)')
    total, items, head = page(end, key, 1, rows)
    if not total: raise SystemExit('받은 데이터가 없습니다: %s (인증키와 요청주소 확인; 위의 the answer 줄을 보내 주세요)' % json.dumps(head, ensure_ascii=False))
    out = list(items); n = 1
    while len(out) < total and n < 2000:
        n += 1; _, items, _ = page(end, key, n, rows)
        if not items: break
        out += items
        if n % 20 == 0: print('   받음', len(out), '/', total)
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
    print('완료: 전체', len(out), '/', total, '줄 · 차량 신호등', len(pts), '· 교차로', len(places), '곳 -> traffic-lights-small.json (이 파일을 zip으로 보내 주세요)')
if __name__ == '__main__':
    main()
