'use strict';
// The last step of tools/verify-app.sh: the two versions' pictures, numbers and version lines side by side.
//   node tools/verify-compare.js <work dir> <repo> <base commit> <tests' exit code>
// It states what differs; whether a difference was asked for is for the reader (.claude/agents/verifier.md) to say.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), cp = require('child_process');
const [W, REPO, BASE, TESTS] = process.argv.slice(2), report = path.join(W, 'report');
const { Canvas } = require(path.join(W, 'new/up/dist/cluster_redline/source/javascript/kit/canvas'));
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } }, json = (f) => { const t = read(f); return t ? JSON.parse(t) : null; };
const git = (...a) => cp.execFileSync('git', a, { cwd: REPO, encoding: 'utf8' }).trim();
const old = (f) => { try { return cp.execFileSync('git', ['show', BASE + ':' + f], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }); } catch (e) { return null; } };
const out = { tests: Number(TESTS) === 0 ? 'passed' : 'FAILED', incomplete: [], pictures: {}, problems: { new: [], before: [] }, errors: { new: [], before: [] }, cost: {}, versions: {}, files: [] };

// our own PNGs (kit/canvas.js: RGBA, no filter)
function png(f) { const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), parts = []; for (let i = 8; i < b.length;) { const n = b.readUInt32BE(i); if (b.toString('ascii', i + 4, i + 8) === 'IDAT') parts.push(b.slice(i + 8, i + 8 + n)); i += 12 + n; }
    const raw = zlib.inflateSync(Buffer.concat(parts)), d = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) raw.copy(d, y * w * 4, y * (w * 4 + 1) + 1, (y + 1) * (w * 4 + 1)); return { w, h, d }; }
function sideBySide(a, b, file) {
    const w = b.w, h = b.h, cv = new Canvas(w, h * 3 + 20), put = (im, y0) => im && Buffer.from(im.d.buffer, im.d.byteOffset, im.d.length).copy(cv.d, y0 * w * 4); cv.clear('#404040');
    const mark = Buffer.from(b.d); let n = 0, box = [w, h, 0, 0]; if (a && (a.w !== w || a.h !== h)) a = null;
    for (let i = 0; i < mark.length; i += 4) { const x = i / 4 % w, y = Math.floor(i / 4 / w), diff = !a || a.d[i] !== b.d[i] || a.d[i + 1] !== b.d[i + 1] || a.d[i + 2] !== b.d[i + 2];
        if (diff) { n++; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; mark[i] = 255; mark[i + 1] = mark[i + 2] = 40; } else for (let c = 0; c < 3; c++) mark[i + c] = mark[i + c] >> 2; }
    put(a, 0); put(b, h + 10); put({ d: mark }, 2 * h + 20); fs.writeFileSync(file, cv.png(1)); return { pixels: n, box: { x: box[0], y: box[1], w: box[2] - box[0] + 1, h: box[3] - box[1] + 1 } };
}
for (const kind of ['screens', 'hud']) {
    const a = json(path.join(W, 'base-out', kind + '.json')), b = json(path.join(W, 'new-out', kind + '.json')), r = out.pictures[kind] = { same: 0, changed: [], added: [], gone: [] };
    if (!a || !b) { out.incomplete.push(kind + ': ' + (b ? 'the base' : 'the change') + ' was not drawn: ' + (read(path.join(W, (b ? 'base-' : 'new-') + kind + '.txt')) || '').trim().slice(0, 600)); continue; }
    fs.mkdirSync(path.join(report, kind), { recursive: true }); fs.mkdirSync(path.join(report, 'after', kind), { recursive: true });
    for (const n of Object.keys(b[kind])) { const f = path.join('new-out', kind, n + '.png'), to = path.join(report, kind, n + '.png'); fs.copyFileSync(path.join(W, f), path.join(report, 'after', kind, n + '.png'));
        if (!a[kind][n]) r.added.push(n); else if (a[kind][n] === b[kind][n]) r.same++; else r.changed.push(Object.assign({ name: n }, sideBySide(png(path.join(W, 'base-out', kind, n + '.png')), png(path.join(W, f)), to))); }
    r.gone = Object.keys(a[kind]).filter((n) => !b[kind][n]);
    for (const k of ['problems', 'errors']) b[k].forEach((p) => (a[k].includes(p) ? out[k].before : out[k].new).push(p));
}
// the counts are the same every run; the CPU time is the best of three runs in turns, and only a clear difference counts
const runs = (v) => [1, 2, 3].map((i) => json(path.join(W, v + '-out', 'run' + i, 'perf.json'))).filter(Boolean).map((x) => x.perf), A = runs('base'), B = runs('new');
if (A.length < 3 || B.length < 3) out.incomplete.push('cost of a frame: ' + (read(path.join(W, 'new-perf.txt')) || '').trim().slice(0, 600));
else for (const name of Object.keys(B[0])) { const best = (R, k) => Math.min(...R.map((x) => x[name][k])), row = out.cost[name] = {}, worse = [];
    if (!A[0][name]) continue;
    for (const k of ['cpuMs', 'sentKBs', 'uploads', 'layers', 'layerMB', 'heapGrowthKB']) { const a = best(A, k), b = best(B, k); row[k] = [a, b];
        if (k === 'cpuMs' ? b > a * 1.15 && b - a > 0.05 : k === 'heapGrowthKB' ? b > a + 500 : b > a * 1.05 + (k === 'layerMB' ? 0.05 : 0)) worse.push(k); }
    // far less drawn than before is no gain until someone has said why: a display that went off costs nothing
    row.worse = worse; for (const k of ['uploads', 'layers']) if (row[k][1] < row[k][0] * 0.6) out.problems.new.push('far less drawn | cost ' + name + ' | ' + k + ' ' + row[k].join(' -> ')); }

{ const e = (v) => new Set([].concat(...[1, 2, 3].map((i) => (json(path.join(W, v + '-out', 'run' + i, 'perf.json')) || { errors: [] }).errors))), a = e('base'); e('new').forEach((x) => { const k = a.has(x) ? 'before' : 'new'; if (!out.errors[k].includes(x)) out.errors[k].push(x); }); }

// versions: facts, each line { what, value, ok }
out.files = (git('diff', '--name-only', BASE) + '\n' + git('ls-files', '--others', '--exclude-standard')).split('\n').filter(Boolean);
const now = (f) => read(path.join(REPO, f)), ver = (t) => (t && (/"version": *"([^"]+)"/.exec(t) || [])[1]) || null, lines = out.versions.lines = [];
const say = (what, value, ok) => lines.push({ what, value, ok: !!ok }), changed = (re) => out.files.some((f) => re.test(f));
const APP = 'apps/cluster_redline/app.json', HELPER = 'native/redline-lead/component.json', v = ver(now(APP)), v0 = ver(old(APP)), h = ver(now(HELPER)), h0 = ver(old(HELPER));
const app = changed(/^apps\/cluster_redline\/(?!README)/), helper = changed(/^native\/redline-lead\/(?!README)/), has = (f, x) => { const t = now(f); return !!t && t.includes(x); };
if (app || helper) { say('app version', v0 + ' -> ' + v, v !== v0);
    say('store English edition', ver(now('store/apps/cluster_redline_en/app.json')), ver(now('store/apps/cluster_redline_en/app.json')) === v);
    say('CHANGELOG.md, first entry', (/^## .*$/m.exec(now('CHANGELOG.md') || '') || [''])[0], (/^## .*$/m.exec(now('CHANGELOG.md') || '') || [''])[0].includes(v));
    for (const f of ['README.md', 'README.ko.md', 'docs/CLUSTER-REDLINE.md', 'docs/CLUSTER-REDLINE.ko.md', 'docs/INSTALL.md', 'docs/INSTALL.ko.md', 'docs/WHATS-NEW.md', 'docs/WHATS-NEW.ko.md']) say(f + ' names ' + v, has(f, v) ? 'yes' : 'no', has(f, v)); }
if (helper) say('helper version', h0 + ' -> ' + h, h !== h0);
if (app || helper) { const js = (/VERSION *= *['"]([^'"]+)/.exec(now('native/redline-lead/redline-lead.js') || '') || [])[1]; say('helper: component.json / redline-lead.js', h + ' / ' + js, h === js);
    const need = JSON.parse(now('mgu-repo.json')).components.filter((c) => c.requires && c.requires['redline-lead']).map((c) => c.id + ' ' + c.requires['redline-lead']); say('mgu-repo.json asks for helper ' + h, need.join(', '), need.length && need.every((x) => x.endsWith(' ' + h))); }
fs.writeFileSync(path.join(report, 'report.json'), JSON.stringify(out, null, 1) + '\n');

const P = out.pictures, line = (k) => k + ': ' + P[k].same + ' the same, ' + P[k].changed.length + ' changed' + (P[k].changed.length ? ' (' + P[k].changed.map((c) => c.name).join(', ') + ')' : '') + ', ' + P[k].added.length + ' new' + (P[k].added.length ? ' (' + P[k].added.join(', ') + ')' : '') + ', ' + P[k].gone.length + ' gone' + (P[k].gone.length ? ' (' + P[k].gone.join(', ') + ')' : '');
console.log(['tests: ' + out.tests, line('screens'), line('hud'), 'new problems: ' + (out.problems.new.join('; ') || 'none') + ' (' + out.problems.before.length + ' there before)', 'new errors: ' + (out.errors.new.join('; ') || 'none') + ' (' + out.errors.before.length + ' there before)']
    .concat(Object.keys(out.cost).map((n) => 'cost ' + n + ': ' + Object.keys(out.cost[n]).filter((k) => k !== 'worse').map((k) => k + ' ' + out.cost[n][k].join(' -> ')).join(', ') + (out.cost[n].worse && out.cost[n].worse.length ? '  WORSE: ' + out.cost[n].worse.join(', ') : '')))
    .concat(lines.filter((l) => !l.ok).map((l) => 'version, to look at: ' + l.what + ': ' + l.value)).concat(out.incomplete.map((x) => 'NOT CHECKED ' + x)).concat('report: ' + report).join('\n'));
process.exit(out.tests === 'passed' && !out.incomplete.length && !out.errors.new.length && !out.problems.new.some((p) => /^(nothing drawn|no turn guidance|far less drawn)/.test(p)) ? 0 : 1);
