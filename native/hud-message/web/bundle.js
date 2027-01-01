'use strict';
// node bundle.js <the car app's built sources (dev-test.sh's stage)/source/javascript> <out dir>: index.html, app.js, app.css
const esbuild = require('esbuild'), fs = require('fs'), path = require('path'), [car, out] = process.argv.slice(2).map((p) => path.resolve(p)), here = __dirname;
const EMPTY = /^(crypto|http|https|net|os|v8|vm|child_process|dgram|tls|url|perf_hooks|inspector|worker_threads)$/, HEAVY = /\/(speed-cams-data|fine-cams-data|traffic-lights-data|lyrics-net|worker|settings-bg|car-meter-frames|my-picture-source|report)$/;
// (1.64) the black Hangul (more-glyphs.pack, 3.4 MB): here only the letters in the car app's and this app's own words
function glyphs() {
    const src = fs.readFileSync(path.join(car, 'more-glyphs.pack')), zlib = require('zlib'), PER = 64, HEAVY = 0x110000, used = new Set(), size = src.readUInt16BE(4), per = src.readUInt16BE(6), count = src.readUInt32BE(8), n = Math.ceil(count / per), from = 12 + (count + n) * 4;
    [car, here].forEach((d) => fs.readdirSync(d).filter((f) => /\.js$/.test(f)).forEach((f) => { for (const c of fs.readFileSync(path.join(d, f), 'utf8')) used.add(c.codePointAt(0)); }));
    const codes = [], heads = [], bodies = [];
    for (let p = 0, at = 0; p < n; p++) {
        const end = src.readUInt32BE(12 + (count + p) * 4), d = zlib.inflateSync(src.subarray(from + at, from + end)), k = Math.min(per, count - p * per); at = end;
        for (let i = 0, b = k * 6; i < k; i++) { const code = src.readUInt32BE(12 + (p * per + i) * 4), len = (d[i * 6] * d[i * 6 + 1] + 1) >> 1; if (used.has(code >= HEAVY ? code - HEAVY : code)) { codes.push(code); heads.push(d.subarray(i * 6, i * 6 + 6)); bodies.push(d.subarray(b, b + len)); } b += len; }
    }
    const pages = []; for (let i = 0; i < codes.length; i += PER) pages.push(zlib.deflateSync(Buffer.concat(heads.slice(i, i + PER).concat(bodies.slice(i, i + PER))), { level: 9 }));
    const top = Buffer.alloc(12 + (codes.length + pages.length) * 4); top.write('RGL1', 0, 'latin1'); top.writeUInt16BE(size, 4); top.writeUInt16BE(PER, 6); top.writeUInt32BE(codes.length, 8);
    codes.forEach((c, i) => top.writeUInt32BE(c, 12 + i * 4)); let end = 0; pages.forEach((p, i) => top.writeUInt32BE(end += p.length, 12 + (codes.length + i) * 4));
    return Buffer.concat([top].concat(pages)).toString('base64');
}
esbuild.build({
    entryPoints: [path.join(here, 'app.js')], bundle: true, minify: true, platform: 'browser', target: 'chrome80', charset: 'utf8', outfile: path.join(out, 'app.js'), define: { __dirname: '"/car"', __filename: '"/car/x.js"', global: 'window' }, inject: [path.join(here, 'shim/globals.js')], nodePaths: [path.join(here, 'node_modules')], logLevel: 'error', legalComments: 'none',
    plugins: [{ name: 'car', setup(b) {
        b.onResolve({ filter: /^car\// }, (a) => { const f = path.join(car, a.path.slice(4)); return { path: [f, f + '.js'].find((x) => fs.existsSync(x) && fs.statSync(x).isFile()) }; });
        b.onResolve({ filter: /^(fs|path|zlib|events)$/ }, (a) => ({ path: path.join(here, 'shim', a.path + '.js') }));
        // its picture files are chosen by name while running: said here one by one, so that they come into the bundle
        b.onLoad({ filter: /\/hud-art\.js$/ }, (a) => { const from = "require(SET_FILES[st] || './hud-art-cars')", s = fs.readFileSync(a.path, 'utf8'); if (!s.includes(from)) throw new Error('hud-art.js: its pictures are read in another way now'); return { contents: s.replace(from, "({ nav: () => require('./hud-art-nav'), neon: () => require('./hud-art-neon'), veh: () => require('./hud-art-veh'), lane: () => require('./hud-art-lane') }[st] || (() => require('./hud-art-cars')))()"), loader: 'js' }; });
        b.onResolve({ filter: /^car-glyphs$/ }, () => ({ path: 'car-glyphs', namespace: 'glyphs' })); b.onLoad({ filter: /./, namespace: 'glyphs' }, () => ({ contents: `module.exports = ${JSON.stringify(glyphs())};` }));
        b.onResolve({ filter: EMPTY }, () => ({ path: path.join(here, 'shim/none.js') }));
        b.onResolve({ filter: /^\./ }, (a) => (HEAVY.test(a.path) && a.importer.startsWith(car) ? { path: path.join(here, 'shim/none.js') } : undefined));
    } }],
}).then(() => { ['index.html', 'app.css'].forEach((f) => fs.copyFileSync(path.join(here, f), path.join(out, f))); fs.copyFileSync(path.join(car, 'kit/fonts/OFL-NotoSansKR.txt'), path.join(out, 'OFL-NotoSansKR.txt')); fs.copyFileSync(path.join(here, 'node_modules/jsqr/LICENSE'), path.join(out, 'LICENSE-jsQR.txt')); console.log('web: ' + Math.round(fs.statSync(path.join(out, 'app.js')).size / 1024) + ' KB'); }, () => process.exit(1));
