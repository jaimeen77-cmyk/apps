'use strict';
// node bundle.js <the car app's built sources (dev-test.sh's stage)/source/javascript> <out dir>: index.html, app.js, app.css
const esbuild = require('esbuild'), fs = require('fs'), path = require('path'), [car, out] = process.argv.slice(2).map((p) => path.resolve(p)), here = __dirname;
const EMPTY = /^(crypto|http|https|net|os|v8|vm|child_process|dgram|tls|url|perf_hooks|inspector|worker_threads)$/, HEAVY = /\/(speed-cams-data|fine-cams-data|traffic-lights-data|lyrics-net|worker|settings-bg|car-meter-frames|my-picture-source|report)$/;
esbuild.build({
    entryPoints: [path.join(here, 'app.js')], bundle: true, minify: true, platform: 'browser', target: 'chrome80', charset: 'utf8', outfile: path.join(out, 'app.js'), define: { __dirname: '"/car"', __filename: '"/car/x.js"', global: 'window' }, inject: [path.join(here, 'shim/globals.js')], nodePaths: [path.join(here, 'node_modules')], logLevel: 'error', legalComments: 'none',
    plugins: [{ name: 'car', setup(b) {
        b.onResolve({ filter: /^car\// }, (a) => { const f = path.join(car, a.path.slice(4)); return { path: [f, f + '.js'].find((x) => fs.existsSync(x) && fs.statSync(x).isFile()) }; });
        b.onResolve({ filter: /^(fs|path|zlib|events)$/ }, (a) => ({ path: path.join(here, 'shim', a.path + '.js') }));
        // its picture files are chosen by name while running: said here one by one, so that they come into the bundle
        b.onLoad({ filter: /\/hud-art\.js$/ }, (a) => { const from = "require(SET_FILES[st] || './hud-art-cars')", s = fs.readFileSync(a.path, 'utf8'); if (!s.includes(from)) throw new Error('hud-art.js: its pictures are read in another way now'); return { contents: s.replace(from, "({ nav: () => require('./hud-art-nav'), neon: () => require('./hud-art-neon'), veh: () => require('./hud-art-veh'), lane: () => require('./hud-art-lane') }[st] || (() => require('./hud-art-cars')))()"), loader: 'js' }; });
        b.onResolve({ filter: EMPTY }, () => ({ path: path.join(here, 'shim/none.js') }));
        b.onResolve({ filter: /^\./ }, (a) => (HEAVY.test(a.path) && a.importer.startsWith(car) ? { path: path.join(here, 'shim/none.js') } : undefined));
    } }],
}).then(() => { ['index.html', 'app.css'].forEach((f) => fs.copyFileSync(path.join(here, f), path.join(out, f))); fs.copyFileSync(path.join(car, 'kit/fonts/OFL-NotoSansKR.txt'), path.join(out, 'OFL-NotoSansKR.txt')); fs.copyFileSync(path.join(here, 'node_modules/jsqr/LICENSE'), path.join(out, 'LICENSE-jsQR.txt')); console.log('web: ' + Math.round(fs.statSync(path.join(out, 'app.js')).size / 1024) + ' KB'); }, () => process.exit(1));
