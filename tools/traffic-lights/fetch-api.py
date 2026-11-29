#!/usr/bin/env python3
"""The whole traffic light list through the portal's Open API (the file and grid downloads stop at 50 000 rows).
Run on your own computer with your 인증키 (일반 인증키 Decoding, from 마이페이지 → 데이터활용 → Open API →
활용신청 현황 → 전국신호등표준데이터); the key stays on your computer. Python 3 only, nothing to install.

    python3 fetch-api.py 인증키 [End Point]
writes traffic-lights-all.json next to it (about 10-60 MB; zip it to send). The End Point is the 요청주소 shown on the
same page; without it the usual one is tried.
"""
import json, sys, time, urllib.parse, urllib.request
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
    json.dump(out, open('traffic-lights-all.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print('rows', len(out), 'of', total, '-> traffic-lights-all.json')
if __name__ == '__main__':
    main()
