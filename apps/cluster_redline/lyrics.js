'use strict';
// (1.6.45, the user: the lyrics on the HUD's Music layout) The song's time-synced lyrics from LRCLIB (lrclib.net, a free
// community database), off until switched on. The car's music sources give no lyrics; the helper gives the title, the artist,
// the length and the position (probe.js music). A song heard is looked for once the internet is there (the MGU Store's
// uplink, lyrics-net.js), kept in the app's data folder (lyrics/) and shown from there the next time. A song heard without
// the internet waits in the list and is fetched when it is back. Sent: the title and the artist. Nothing else.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const isNum = (x) => typeof x === 'number' && isFinite(x);
const MAX_SONGS = 500, MAX_LINES = 400, MAX_LINE = 160, SETTLE_MS = 2500, GAP_MS = 1500, NONE_MS = 14 * 86400000, NEAR_S = 3, BACKOFF = [20000, 60000, 180000, 600000];
const HAN = /[\uac00-\ud7a3]/;

/** "[01:02.30]words" lines as [[ms, text]], in order; word times (<01:02.30>) and the tags left out. */
/** (1.6.49) curly quotes as straight ones: the fonts have no curly ones ("don't" came out as "don?t"). */
function plain(s) { return typeof s === 'string' ? s.replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"') : s; }
function parse(text) {
    const out = []; let shift = 0;
    String(text || '').split(/\r?\n/).forEach((line) => {
        const off = /^\s*\[offset:\s*([+-]?\d+)\s*\]/i.exec(line); if (off) { shift = Number(off[1]); return; }
        const times = []; let rest = line.trim(), m;
        while ((m = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]\s*/.exec(rest))) { times.push(Number(m[1]) * 60000 + Number(m[2]) * 1000 + (m[3] ? Math.round(Number('0.' + m[3]) * 1000) : 0)); rest = rest.slice(m[0].length); }
        if (!times.length) return;
        const words = plain(rest).replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/^[♪♫\s]+$/, '').replace(/\s+/g, ' ').trim().slice(0, MAX_LINE);
        times.forEach((t) => out.push([t, words]));
    });
    // (a positive offset: the words come earlier)
    return out.map((l) => [Math.max(0, l[0] - shift), l[1]]).sort((a, b) => a[0] - b[0]).slice(0, MAX_LINES);
}
/** What shows at pos (ms): { now, next, dots }; dots null, or how many of three are lit before the next words. */
function at(lines, pos) {
    let i = -1; while (i + 1 < lines.length && lines[i + 1][0] <= pos) i++;
    let n = i + 1; while (n < lines.length && !lines[n][1]) n++;
    const now = i >= 0 ? lines[i][1] : '', next = n < lines.length ? lines[n] : null;
    if (now) return { now, next: next ? next[1] : '', dots: null };
    if (!next) return { now: '', next: '', dots: null };
    const left = next[0] - pos;
    return { now: '', next: next[1], dots: left > 3000 ? 0 : left > 2000 ? 1 : left > 1000 ? 2 : 3 };
}
// the line sung before the one at pos (the three-line look)
function before(lines, pos) { let i = -1; while (i + 1 < lines.length && lines[i + 1][0] <= pos) i++; if (i >= 0 && lines[i][1]) i--; while (i >= 0 && !lines[i][1]) i--; return i >= 0 ? lines[i][1] : ''; }
const STYLES = ['cover', 'big', 'lines', 'only'];
// the title and the artist as they are looked for: without "(Official Video)", "[MV]", "feat. ..", " - Topic", "가수 • 앨범"
const NOISE = /\s*[(\[][^)\]]*\b(?:official|video|audio|lyrics?|m\/?v|visuali[sz]er|remaster(?:ed)?|feat\.?|ft\.?|prod\.?|hd|4k)\b[^)\]]*[)\]]/ig;
function cleanTitle(s) { const t = String(s || '').replace(NOISE, '').replace(/\s+(?:feat|ft)\.\s.*$/i, '').replace(/\s+/g, ' ').trim(); return t || String(s || '').trim(); }
function cleanArtist(s) { return String(s || '').split(/\s*[•·|]\s*/)[0].replace(/\s+-\s+Topic$/i, '').split(/\s*(?:,|;|&|\bfeat\.?\s|\bft\.?\s)\s*/i)[0].trim(); }
// "모든 날, 모든 순간 (Every day, Every Moment)": the name without its translation, for the second way of asking
function shortTitle(s) { const t = cleanTitle(s), m = /^(.{2,}?)\s*[(\[].*$/.exec(t); return m ? m[1].trim() : t; }
// (1.6.46) a video's title as YouTube gives it: "가수 '제목' MV", "가수 - 제목", "[MV] 가수 _ 제목(Title)": the names the song may have,
// and what to ask for (the channel is not the artist there); null for a plain title
function videoTitle(s) {
    const t = cleanTitle(s).replace(/\s*\b(?:official\s*)?(?:M\/?V|music video|video)\b\s*$/i, '').trim(), first = (x) => x.replace(/[(\[].*$/, '').trim().split(/\s+/)[0] || '';
    let m = /^(.*?)\s*['"‘“]([^'"’”]{2,})['"’”]\s*(?:\S.*)?$/.exec(t); if (m && /^(?:|.*\s|.*\))$/.test(t.slice(0, t.indexOf(m[2]) - 1))) return { names: [m[2]], q: (m[2] + ' ' + first(m[1])).trim() };
    m = /^(.{2,}?)\s+[-–_]\s+(.{2,})$/.exec(t); if (!m) return null;
    const names = [m[2], shortTitle(m[2]), m[1], shortTitle(m[1])], b = /\(([^)]{2,})\)\s*$/.exec(m[2]); if (b) names.push(b[1]);
    return { names, q: (b && HAN.test(b[1]) ? b[1] : shortTitle(m[2])) + ' ' + shortTitle(m[1]) };
}
const bare = (s) => String(s || '').toLowerCase().replace(/[\s.,'’"“”!?~\-_()[\]]/g, '');
function keyOf(title, artist) { return crypto.createHash('sha1').update(bare(cleanTitle(title)) + '\u0001' + bare(cleanArtist(artist))).digest('hex').slice(0, 20); }
/** The best of LRCLIB's answers: time-synced, the same title, as long as the song played (another version runs apart). */
function pick(list, title, dur) {
    if (!Array.isArray(list)) return null;
    const want = bare(cleanTitle(title)), v = videoTitle(title), more = v ? v.names.map(bare).filter((x) => x.length > 1) : [], fit = list.filter((x) => {
        if (!x || typeof x.syncedLyrics !== 'string' || !x.syncedLyrics || !isNum(x.duration) || Math.abs(x.duration - dur / 1000) > NEAR_S) return false;
        const n = bare(cleanTitle(x.trackName || x.name)); return !!n && !!want && (n.indexOf(want) >= 0 || want.indexOf(n) >= 0 || more.indexOf(n) >= 0 || more.indexOf(bare(shortTitle(x.trackName || x.name))) >= 0 || more.indexOf(bare((/\(([^)]{2,})\)\s*$/.exec(x.trackName || x.name || '') || [])[1])) >= 0);
    });
    // (Korean songs are also there in Latin letters: the Hangul one first)
    const score = (x) => Math.abs(x.duration - dur / 1000) + (HAN.test(x.syncedLyrics) ? 0 : 10);
    return fit.sort((a, b) => score(a) - score(b))[0] || null;
}
/** Whether the app's fonts have the words (1.7.42: Japanese too, more-glyphs.js; what neither has would come out as '?'). */
function drawable(lines) {
    let all = 0, miss = 0;
    const fonts = require('./kit/fonts'), more = require('./more-glyphs');
    lines.forEach((l) => { const f = l[1] && fonts.get('bold', 40, l[1]); if (!f) return; for (const c of l[1]) { if (c === ' ') continue; all++; if (!f.glyphs[c.codePointAt(0)] && !more.has(c.codePointAt(0))) miss++; } });
    return !all || miss / all <= 0.05;
}
/** Asked by the name alone (the site may have the artist in other letters: 아이유, IU): only if every fitting song is one artist's. */
function onlyOne(list, title, dur) {
    const hit = pick(list, title, dur); if (!hit) return null; const who = (x) => bare(cleanArtist(x.artistName).replace(/\(.*$/, ''));
    return list.every((x) => !x || !pick([Object.assign({}, x, { syncedLyrics: 'x' })], title, dur) || who(x) === who(hit)) ? hit : null;
}
const online = (s) => s === 'ok' || s === 'phone';
class Lyrics {
    /** net: { ready() -> 'ok' | 'phone' (1.7.38, over the phone app) | 'offline' | 'unrouted', get(path) -> Promise<{status, body}> } */
    constructor(dataDir, net, canDraw) {
        this.dir = path.join(dataDir, 'lyrics'); this.net = net; this.canDraw = canDraw || drawable; this.songs = null; this.song = null; this.busy = false; this.nextAt = 0; this.fails = 0; this.error = null; this.state = 'offline'; this.lookedAt = -Infinity; this.gen = 0;
    }
    load() {
        if (this.songs) return; this.songs = {};
        try { const j = JSON.parse(fs.readFileSync(path.join(this.dir, 'index.json'), 'utf8')); if (j && j.songs && typeof j.songs === 'object') Object.keys(j.songs).forEach((k) => { const s = j.songs[k]; if (/^[0-9a-f]{20}$/.test(k) && s && /^(have|none|want)$/.test(s.state)) this.songs[k] = s; }); } catch (e) { /* none yet */ }
    }
    write(name, text) { try { fs.mkdirSync(this.dir); } catch (e) { /* there */ } const p = path.join(this.dir, name); fs.writeFileSync(p + '.part', text); fs.renameSync(p + '.part', p); }
    save() {
        const keys = Object.keys(this.songs).sort((a, b) => (this.songs[a].heard || 0) - (this.songs[b].heard || 0));
        while (keys.length > MAX_SONGS) { const k = keys.shift(); delete this.songs[k]; try { fs.unlinkSync(path.join(this.dir, k + '.lrc')); } catch (e) { /* none */ } }
        try { this.write('index.json', JSON.stringify({ v: 1, songs: this.songs })); } catch (e) { this.error = 'disk'; }
    }
    linesOf(k) { try { const l = parse(fs.readFileSync(path.join(this.dir, k + '.lrc'), 'utf8')); return l.length ? l : null; } catch (e) { return null; } }
    /** Each frame while on. song: { title, artist, time: {pos, dur} } or null; wall: Date.now(). */
    tick(wall, song) {
        this.load();
        const dur = song && song.time && song.time.dur > 0 ? song.time.dur : 0, id = song && song.title ? song.title + '\u0001' + (song.artist || '') : null;
        if (!id) this.song = null;
        else if (!this.song || this.song.id !== id) { const key = keyOf(song.title, song.artist); this.song = { id, key, since: wall, dur: 0, lines: null, listed: false }; }
        const s = this.song;
        if (s && dur && !s.listed) {
            const e = this.songs[s.key];
            // (settled: a new song's length can come a moment after its title)
            if (s.dur !== dur) { s.dur = dur; s.durAt = wall; }
            if (wall - s.since >= SETTLE_MS && wall - s.durAt >= SETTLE_MS || e && e.dur && Math.abs(e.dur - dur) <= NEAR_S * 1000) {
                s.listed = true;
                if (!e || e.dur && Math.abs(e.dur - dur) > NEAR_S * 1000 || e.state === 'none' && wall - (e.at || 0) > NONE_MS) this.songs[s.key] = { title: String(song.title).slice(0, 120), artist: String(song.artist || '').slice(0, 120), dur, state: 'want', heard: wall };
                else e.heard = wall;
                if (this.songs[s.key].state === 'have') { s.lines = this.linesOf(s.key); if (!s.lines) this.songs[s.key].state = 'want'; }
                if (this.songs[s.key].state === 'want') this.nextAt = Math.min(this.nextAt, wall + (this.fails ? 5000 : 0));
                this.save();
            }
        }
        if (wall - this.lookedAt >= 5000 || wall < this.lookedAt) { this.lookedAt = wall; const was = this.state; try { this.state = this.net.ready(); } catch (e) { this.state = 'offline'; } if (online(this.state) && !online(was)) { this.fails = 0; this.nextAt = wall; } }
        if (!this.busy && online(this.state) && wall >= this.nextAt) this.fetchOne(wall);
    }
    wanted() { const s = this.song; if (s && this.songs[s.key] && this.songs[s.key].state === 'want') return s.key; return Object.keys(this.songs).filter((k) => this.songs[k].state === 'want').sort((a, b) => this.songs[b].heard - this.songs[a].heard)[0] || null; }
    fetchOne(wall) {
        const k = this.wanted(); if (!k) return;
        const e = this.songs[k], gen = this.gen, title = cleanTitle(e.title), artist = cleanArtist(e.artist), q = (o) => '/api/search?' + Object.keys(o).map((n) => n + '=' + encodeURIComponent(o[n])).join('&');
        const ask = (p) => this.net.get(p).then((r) => { if (r.status === 404) return []; if (r.status !== 200) throw Object.assign(new Error('HTTP ' + r.status), { code: 'HTTP ' + r.status }); return JSON.parse(r.body); });
        this.busy = true;
        return ask(q(artist ? { track_name: title, artist_name: artist } : { track_name: title })).then((l) => { const hit = pick(l, title, e.dur); return hit || !artist ? hit : ask(q({ q: shortTitle(e.title) + ' ' + artist })).then((l2) => pick(l2, title, e.dur)); }).then((hit) => { if (hit) return hit; const v = videoTitle(e.title), name = shortTitle(e.title); if (v) return ask(q({ q: v.q })).then((l) => pick(l, title, e.dur)); return artist && bare(name).length >= 3 ? ask(q({ q: name })).then((l) => onlyOne(l, name, e.dur)) : null; }).then((hit) => {
            this.busy = false; if (gen !== this.gen || this.songs[k] !== e) return;
            const lines = hit ? parse(hit.syncedLyrics) : [], ok = lines.length >= 3 && this.canDraw(lines);
            if (ok) this.write(k + '.lrc', hit.syncedLyrics);
            e.state = ok ? 'have' : 'none'; e.at = wall; e.why = ok ? undefined : lines.length >= 3 ? 'letters' : undefined;
            if (ok && this.song && this.song.key === k && this.song.listed) this.song.lines = lines;
            this.fails = 0; this.error = null; this.nextAt = wall + GAP_MS; this.save();
        }).catch((err) => { this.busy = false; this.error = String(err && (err.code || err.message) || err).slice(0, 60); this.nextAt = wall + BACKOFF[Math.min(this.fails, BACKOFF.length - 1)]; this.fails++; });
    }
    /** Now: the songs waiting, and those the site did not have, are asked for again. */
    retry(wall) { this.load(); Object.keys(this.songs).forEach((k) => { if (this.songs[k].state === 'none') this.songs[k].state = 'want'; }); this.fails = 0; this.nextAt = wall; this.lookedAt = -Infinity; this.save(); }
    clear() { this.load(); this.gen++; this.songs = {}; this.song = null; this.fails = 0; this.error = null; try { fs.readdirSync(this.dir).forEach((n) => { if (/^([0-9a-f]{20}\.lrc|index\.json)(\.part)?$/.test(n)) fs.unlinkSync(path.join(this.dir, n)); }); } catch (e) { /* none */ } }
    /** One song's own timing, 'key|ms' from the settings, kept with the song. */
    adjust(text) { const m = /^([0-9a-f]{20})\|(-?\d+)$/.exec(String(text || '')); this.load(); const e = m && this.songs[m[1]]; if (!e || e.state !== 'have') return; e.shift = Math.max(-10000, Math.min(10000, +m[2])); this.save(); }
    /** The lyrics now for the Music layout, or null (none, not here yet). shift: ms, + later. */
    view(song, shift, style) { const s = this.song; if (!s || !s.lines || !song || !song.time) return null; const pos = song.time.pos - (shift || 0) - ((this.songs[s.key] || {}).shift || 0); return Object.assign(at(s.lines, pos), { style: STYLES.includes(style) ? style : 'cover' }, style === 'lines' ? { prev: before(s.lines, pos) } : null); }
    status() {
        const n = { have: 0, want: 0, none: 0 }; Object.keys(this.songs || {}).forEach((k) => { n[this.songs[k].state]++; });
        const s = this.song, e = s && this.songs && this.songs[s.key];
        return { net: this.state, busy: this.busy, error: this.error, have: n.have, want: n.want, none: n.none, song: !s ? null : !s.listed ? (s.dur ? 'wait' : 'length') : e ? e.why || e.state : null, key: s ? s.key : null, shift: e && e.shift || 0 };
    }
}
/** (1.6.47, the user: to choose) what a look with lyrics shows for a song without them: null the layout as before; 'full' the HUD's
 *  whole cover; 'cover' the cluster's small cover with the name; 'name' the title and the artist alone, in the lyrics' place. */
function without(song, kind, cluster) {
    if (!song || !song.title || kind === 'title' || kind === 'fill') return null; if (kind === 'full') return { style: 'full' };
    return Object.assign({ prev: '', now: song.title, next: song.artist || '', dots: null, style: 'lines', name: true }, cluster ? { look: kind === 'cover' ? 'cover' : 'words' } : null);
}
const INTRO_MS = 5000;
/** (1.6.48, the user) a song's first five seconds show the screen for songs without lyrics, lyrics here or not: since it came
 *  (since: ms), and while it plays from its start (played again, or wound back). */
function intro(song, since) { return since < INTRO_MS || !!(song && song.time) && song.time.pos < INTRO_MS; }
/** Words of the app's own for the settings' preview (no song's). */
function sampleView(style) { const ko = require('./strings').language() === 'ko'; return { now: ko ? '골목 끝 불빛이 켜지면' : 'When the street lights come on', next: ko ? '천천히 걸어가 볼게' : 'I will take the slow way home', dots: null, style: STYLES.includes(style) ? style : 'cover', prev: ko ? '발걸음을 조금 늦추고' : 'I slow my steps a little' }; }
module.exports = { Lyrics, parse, at, before, pick, cleanTitle, cleanArtist, shortTitle, videoTitle, onlyOne, plain, without, intro, keyOf, drawable, sampleView, MAX_SONGS, NEAR_S };
