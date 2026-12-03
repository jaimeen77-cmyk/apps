'use strict';
// My design (1.3.50): the GIFs come from the GIF player (gif_home 0.4.3+), which lends them on this head unit only
// (its redline-share.js: http://127.0.0.1:18884, GET /list and /gif?id=). The ones chosen for the three scenes are
// copied into this app's data folder, my-pictures/ (<scene>.mpic, fitted to the picture's box by my-picture.js), where
// my-picture.js reads them; so the GIF player is needed only while choosing. Read only towards the GIF player; nothing
// leaves the head unit.
const http = require('http'), fs = require('fs'), path = require('path');
const MP = require('./my-picture');
const PORT = 18884, HOST = '127.0.0.1', TIMEOUT_MS = 4000;
// the picture's box on the cluster (the Car layout's picture: 320 x 180) and the limits (my-picture.js)
const RECOMMENDED = MP.BOX;

function get(p, max, done) {
    let finished = false;const end = (e, v) => { if (!finished) { finished = true; done(e, v); } };
    const req = http.get({ host: HOST, port: PORT, path: p, agent: false, timeout: TIMEOUT_MS }, (res) => {
        const parts = []; let n = 0;
        res.on('data', (d) => { n += d.length; if (n > max) { req.abort(); end(new Error('too_large')); } else parts.push(d); });
        res.on('end', () => res.statusCode === 200 ? end(null, Buffer.concat(parts)) : end(new Error('http_' + res.statusCode)));
    });
    req.on('timeout', () => { req.abort(); end(new Error('timeout')); });
    req.on('error', (e) => end(new Error(e && e.code === 'ECONNREFUSED' ? 'not_running' : 'unreachable')));
}
/** The GIF player's GIFs: done(error, [{id, name, bytes, width, height, preset}]). */
function list(done) {
    get('/list', 256 * 1024, (e, b) => {
        if (e) return done(e);
        let v = null; try { v = JSON.parse(b.toString('utf8')); } catch (x) {}
        if (!v || !Array.isArray(v.files)) return done(new Error('bad_reply'));
        done(null, v.files.filter((f) => f && typeof f.id === 'string').map((f) => ({ id: f.id, name: String(f.name || f.id), bytes: f.bytes | 0, width: f.width | 0, height: f.height | 0, preset: !!f.preset })));
    });
}
// (1.4.53, helper 0.13.0) GIFs uploaded from a phone (the helper's My GIFs page) into the data folder's phone-gifs/:
// listed with the GIF player's, their ids 'phone:<name>', copied from the folder instead of the GIF player
const PHONE = 'phone-gifs', PHONE_ID = /^phone:([0-9A-Za-z\uac00-\ud7a3._-]+\.gif)$/;
function phoneFile(dataDir, id) { const m = PHONE_ID.exec(String(id || '')); return dataDir && m && !/^\./.test(m[1]) ? path.join(dataDir, PHONE, m[1]) : null; }
/** The phone's GIFs: [{id, name, bytes, width, height, phone: true}], newest first. */
function phoneList(dataDir) {
    if (!dataDir) return [];
    let names = []; try { names = fs.readdirSync(path.join(dataDir, PHONE)); } catch (e) { return []; }
    const out = [];
    names.forEach((n) => {
        const p = phoneFile(dataDir, 'phone:' + n); if (!p) return;
        let st = null; try { st = fs.lstatSync(p); } catch (e) { return; } if (!st.isFile()) return;
        let w = 0, h = 0, fd = null; try { const b = Buffer.alloc(10); fd = fs.openSync(p, 'r'); fs.readSync(fd, b, 0, 10, 0); if (/^GIF8[79]a/.test(b.toString('latin1'))) { w = b.readUInt16LE(6); h = b.readUInt16LE(8); } } catch (e) {} finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
        out.push({ id: 'phone:' + n, name: n, bytes: st.size, width: w, height: h, phone: true, at: st.mtimeMs || 0 });
    });
    return out.sort((a, b) => b.at - a.at);
}
/** Both: the phone's first, then the GIF player's; done(playerError, files) (the phone's even when the player fails). */
function listAll(dataDir, done) {
    const phone = phoneList(dataDir);
    list((e, files) => done(e, phone.concat(files || [])));
}
/** Whether a GIF can be used (before it is fetched): 'ok', 'too_large' (bytes) or 'too_big' (width / height). Any
 *  size up to the GIF player's own limits is fitted to the picture's box when it is copied (my-picture.js fit). */
function fits(f) {
    if (f.bytes && f.bytes > MP.SOURCE.maxBytes) return 'too_large';
    if (f.width && f.height && (f.width > MP.SOURCE.maxW || f.height > MP.SOURCE.maxH)) return 'too_big';
    return 'ok';
}
/** Whether a GIF's size is changed when it is copied (bigger than the box). */
const resized = (f) => !!(f.width && f.height && (f.width > MP.BOX.w || f.height > MP.BOX.h));
/**
 * Copies the chosen GIFs (choice: {stop, drive, reverse}: an id, or '' for none) into my-pictures/, each fitted to the
 * picture's box (<scene>.mpic); done({stop: {ok, w, h, frames, source} | {error}, ...}). The drive GIF is required
 * (done({error: 'need_drive'}) without it): a scene without its own GIF shows it. Nothing chosen: every copy removed
 * (done({cleared: true})), the Car layout's own picture shows. A GIF that cannot be used is not
 * kept (its old copy stays).
 */
function fetchChosen(dataDir, choice, done) {
    const dir = path.join(dataDir, 'my-pictures'), out = {};
    // nothing chosen at all (1.3.54): the copies removed, so the layout shows the Car layout's own picture again
    if (!choice || !MP.NAMES.some((n) => choice[n])) {
        MP.NAMES.forEach((n) => ['.mpic', '.gif'].forEach((x) => { try { fs.unlinkSync(path.join(dir, n + x)); } catch (e) {} }));
        MP.scan(Date.now(), true); return done({ cleared: true });
    }
    if (!choice.drive) return done({ error: 'need_drive' });
    try { fs.mkdirSync(dir); } catch (e) {}
    const names = MP.NAMES.slice(), drop = (n) => ['.mpic', '.gif'].forEach((x) => { try { fs.unlinkSync(path.join(dir, n + x)); } catch (e) {} });
    const next = () => {
        const n = names.shift(); if (!n) { MP.scan(Date.now(), true); return done(out); }
        const id = choice[n];
        if (!id) { drop(n); out[n] = { none: true }; return next(); }
        const local = phoneFile(dataDir, id);
        const from = local ? (cb) => { let b = null; try { const st = fs.lstatSync(local); if (!st.isFile()) throw new Error('missing'); if (st.size > MP.SOURCE.maxBytes) return cb(new Error('too_large')); b = fs.readFileSync(local); } catch (x) { return cb(new Error(x.message === 'too_large' ? 'too_large' : 'missing')); } cb(null, b); }
            : /^phone:/.test(String(id)) ? (cb) => cb(new Error('missing')) : (cb) => get('/gif?id=' + encodeURIComponent(id), MP.SOURCE.maxBytes, cb);
        from((e, b) => {
            if (e) { out[n] = { error: e.message }; return next(); }
            let p; try { p = MP.prepare(b); } catch (x) { out[n] = { error: x.code || 'broken' }; return next(); }
            const file = path.join(dir, n + '.mpic');
            try { fs.writeFileSync(file + '.tmp', p.file); fs.renameSync(file + '.tmp', file); try { fs.unlinkSync(path.join(dir, n + '.gif')); } catch (x) {}
                out[n] = { ok: true, w: p.w, h: p.h, frames: p.frames, source: p.source }; } catch (x) { out[n] = { error: 'write_failed' }; }
            next();
        });
    };
    next();
}
module.exports = { list, listAll, phoneList, phoneFile, PHONE, fits, resized, fetchChosen, RECOMMENDED, PORT };
