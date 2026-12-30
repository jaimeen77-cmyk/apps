#!/usr/bin/env python3
"""Bake apps/cluster_redline/more-glyphs.pack: the letters the kit's font atlases lack (more-glyphs.js reads it).

  tools/dev-test.sh /tmp/redline-dev alert-clear      (a built app: its strings.js has the badge's words)
  python3 tools/more-glyphs/build.py NotoSansJP-Bold.otf NotoSansCJKkr-Bold.otf /tmp/redline-dev/up/dist/cluster_redline

Both fonts: https://github.com/notofonts/noto-cjk (SIL OFL 1.1), Sans/SubsetOTF/JP and Sans/OTF/Korean. Needs Pillow and
fontTools, and node.

What is in it: the Japanese of JIS X 0208 (kana, 6,355 kanji), accented Latin, Greek, Cyrillic, signs and the single Hangul
letters; and, under HEAVY + code, the Hangul of the badge's own words in the bold face (the Korean atlas is regular).
The file: 'RGL1', u16 size, u16 glyphs in a page, u32 count, count x u32 code (rising), pages x u32 end of the page, the pages.
A page, deflated: for each glyph u8 w, u8 h, i8 ox, i8 oy, u16 advance x 256; then each glyph's 4-bit pixels, two in a byte.
"""
import json, struct, subprocess, sys, zlib
from pathlib import Path
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SIZE, PAGE, HEAVY = 36, 64, 0x110000
BADGE = ['Signal/speed camera', 'Speed camera', 'Section camera', 'School zone', 'Elderly zone', 'Slow down', 'Average',
         'In the section', 'Sign detected', 'In the zone', 'Speeding', 'Over limit', 'Now', 'left']
SIGNS = [(0xa1, 0x24f), (0x370, 0x52f), (0x1e00, 0x1eff), (0x2010, 0x2027), (0x2030, 0x205e), (0x2070, 0x22ff), (0x2300, 0x23ff),
         (0x2460, 0x24ff), (0x2500, 0x27bf), (0x2900, 0x2bff), (0x3000, 0x30ff), (0x3131, 0x318e), (0x31f0, 0x31ff),
         (0x321c, 0x321c), (0xff01, 0xffee)]


def main(jp_file, kr_file, stage):
    words = subprocess.run(['node', '-e', 'const {KO}=require(%s);console.log(JSON.stringify(%s.map(w=>KO[w])))' % (
        json.dumps(str(Path(stage).resolve() / 'source/javascript/strings.js')), json.dumps(BADGE))], check=True, capture_output=True, text=True).stdout
    want = set()
    for r in range(1, 85):
        for c in range(1, 95):
            try: want.add(ord(bytes([0xa0 + r, 0xa0 + c]).decode('euc_jp')))
            except (UnicodeDecodeError, TypeError): pass
    for a, b in SIGNS: want.update(range(a, b + 1))
    fonts = [(set(TTFont(f).getBestCmap()), ImageFont.truetype(f, SIZE)) for f in (jp_file, kr_file)]
    glyphs = {}
    for cp in want:
        for have, font in fonts:
            if cp in have and cp > 0x7e: glyphs[cp] = (chr(cp), font); break
    for ch in set(''.join(json.loads(words))):
        if 0xac00 <= ord(ch) <= 0xd7a3: glyphs[HEAVY + ord(ch)] = (ch, fonts[1][1])
    codes = sorted(glyphs); pages = []
    for i in range(0, len(codes), PAGE):
        head, body = b'', b''
        for cp in codes[i:i + PAGE]:
            ch, font = glyphs[cp]; x0, y0, x1, y1 = font.getbbox(ch, anchor='ls'); w, h = x1 - x0, y1 - y0
            if w <= 0 or h <= 0: w = h = x0 = y0 = 0
            head += struct.pack('>BBbbH', w, h, x0, y0, round(font.getlength(ch) * 256))
            if not w: continue
            im = Image.new('L', (w, h)); ImageDraw.Draw(im).text((-x0, -y0), ch, font=font, fill=255, anchor='ls')
            q = [(v * 15 + 127) // 255 for v in im.tobytes()] + [0] * (w * h & 1)
            body += bytes(q[j] << 4 | q[j + 1] for j in range(0, len(q), 2))
        pages.append(zlib.compress(head + body, 9))
    out = b'RGL1' + struct.pack('>HHI', SIZE, PAGE, len(codes)) + struct.pack('>%dI' % len(codes), *codes)
    end = 0
    for p in pages: end += len(p); out += struct.pack('>I', end)
    out += b''.join(pages); (ROOT / 'apps/cluster_redline/more-glyphs.pack').write_bytes(out)
    print(len(codes), 'glyphs,', len(out), 'bytes')


main(*sys.argv[1:4])
