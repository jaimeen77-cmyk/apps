#!/usr/bin/env python3
"""(1.7.5) Cameras of the public list that stand off the road, put on it from the list itself and the map only. More than
30 m from any road the coordinates are those of an address (a school, a block of flats), not of the camera, and the app, which
looks 25 m to the side, hardly ever showed it. Moved to the nearest point of the road the row names, where the map has a road
of that very name within 250 m; else left as it is. (Rows far from the town they are listed for are not touched: read one by
one, it is mostly the town's column that is wrong, not the place.)

    python3 tools/speed-cams/places.py cams.csv <folder with overture.py's files> cams-placed.csv
Then directions.py, sections.py and build.py with cams-placed.csv (same rows, same order).    Needs pyarrow, numpy, shapely."""
import csv, sys
import numpy as np, pyarrow.parquet as pq, shapely
OFF_M, NAMED_M = 30, 250
K = np.array([89700, 110940.])   # metres a degree at 36 N
ROADS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']
def num(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return 0
def main():
    with open(sys.argv[1], encoding='cp949', newline='') as f:
        rd = csv.DictReader(f)
        head, rows = rd.fieldnames, list(rd)
    ok = [i for i, r in enumerate(rows) if r['단속구분'].lstrip('0') not in ('3', '4') and num(r['제한속도']) and 33 <= num(r['위도']) <= 39 and 124 <= num(r['경도']) <= 132]
    P = np.array([[num(rows[i]['경도']), num(rows[i]['위도'])] for i in ok]) * K
    t = pq.read_table(sys.argv[2] + '/road.parquet', columns=['geometry', 'class', 'names'])
    t = t.filter(np.isin(np.array(t['class'].to_pylist(), dtype=object).astype(str), ROADS))
    g = shapely.transform(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)), lambda a: a * K)
    road = [(x or {}).get('primary') or '' for x in t['names'].to_pylist()]
    tree, pts = shapely.STRtree(g), shapely.points(P)
    near = tree.query_nearest(pts, return_distance=True, all_matches=False)
    off = np.zeros(len(ok)); off[near[0][0]] = near[1]
    moved, left = [], 0
    for n in np.nonzero(off > OFF_M)[0]:
        name = rows[ok[n]]['도로노선명'].strip()
        same = [j for j in tree.query(pts[n], predicate='dwithin', distance=NAMED_M) if name and road[j] == name]
        if not same:
            left += 1
            continue
        j = min(same, key=lambda j: g[j].distance(pts[n]))
        q = g[j].interpolate(g[j].project(pts[n]))
        moved.append((n, off[n], np.hypot(q.x - P[n][0], q.y - P[n][1])))
        rows[ok[n]]['경도'], rows[ok[n]]['위도'] = '%.7f' % (q.x / K[0]), '%.7f' % (q.y / K[1])
    print('off the road', len(moved) + left, 'moved to the road they name', len(moved), 'median %.0f m' % np.median([m[2] for m in moved]), 'as they are', left)
    with open(sys.argv[3], 'w', encoding='cp949', newline='') as f:
        w = csv.DictWriter(f, head)
        w.writeheader()
        w.writerows(rows)
if __name__ == '__main__':
    main()
