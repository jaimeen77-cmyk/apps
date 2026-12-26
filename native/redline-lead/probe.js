'use strict';
// redline-lead 0.11.0: fields the car does not give the app, read as root to see what they carry (the user's weather and
// parking radar on the HUD): the car's weather recognition, the park distance (rear, front, the sides left and right) and whether PDC is on. Their
// numbers (service id, major version, the field's notifier and its event group) come from the car's own interface
// descriptions (/var/opt/public/oap/oap_<n>/someipInterfaces/<name>.json, as services.js reads them); a field
// without a notifier there is left out. Only subscribed: nothing is sent to the car. The values go to the app as
// received (hex, at most MAX_BYTES), with how many came, for the app's QR log.
// 0.11.1 (the user's car: the weather came as root, the park distance not, its beeps going): probe.txt on the QR page
// says why: each interface's description as the car has it, the subscriptions made, every line redline-someip printed
// (offered or not, any event that came, also one not asked for), and the instances the car offers (a second
// redline-someip asks for any instance, availability only used); a park distance service offered on another instance
// than 1 is then subscribed there.
const fs = require('fs'), path = require('path');
const ROOT = '/var/opt/public/oap', APP = /^oap_\d+$/, MAX_FILE = 2 * 1024 * 1024, MAX_BYTES = 64;
// 0.11.6 (the user: the side distances for the cut-in / pedestrian warnings): FASuS's side protection, left and right,
// recorded with each frame of the warning recording. The apps' FASuS descriptions hold only the fields those apps asked
// for, so when a field is not described its numbers come from KNOWN: the car's own catalog as the explore found it on
// the user's car (probe.txt, 2026-12-01: 0x8022 / 0x8023, event group 1, FASuS v1, offered to root on instance 1).
const KNOWN = {
    'de.bmw.infotainment.fasus.FASuS.statusDistanceSideProtectionLeft': { sid: 0xb50e, major: 1, group: 1, event: 0x8022 },
    'de.bmw.infotainment.fasus.FASuS.statusDistanceSideProtectionRight': { sid: 0xb50e, major: 1, group: 1, event: 0x8023 },
    // 0.13.15 (the user's probe.txt in the rain, 2026-12-05): the wiper module, Wiper v1 0x5531 on instance 1, offered to
    // root: wiper 0x8001 in group 1 (0e at rest, 0d for each wipe, about 1.2 s), rainSensorWiperSpeed 0x8003 in group 3
    'de.bmw.body.Wiper.wiper': { sid: 0x5531, major: 1, group: 1, event: 0x8001 },
    'de.bmw.body.Wiper.rainSensorWiperSpeed': { sid: 0x5531, major: 1, group: 3, event: 0x8003 },
    // ResetLogic v1 0xb048 (the car's description, probe.txt 2026-12-05): bcDataAll 0x8001 in group 1
    'de.bmw.infotainment.resetlogic.ResetLogic.bcDataAll': { sid: 0xb048, major: 1, group: 1, event: 0x8001 },
    // 0.13.24 (ar-log.js): the map-matched location as the helper's position reads it (0.6.0: 0xfb0c major 4, group 1)
    'de.bmw.infotainment.navigation.positioning.Positioning.currentLocation': { sid: 0xfb0c, major: 4, group: 1, event: 0x8001 },
};
const TARGETS = [
    ['de.bmw.environmentalmodel.environmentalconditions.Weather', ['RecognitionWeather']],
    ['de.bmw.dass.ParkDistanceInformation', ['RearDistanceNotificationPDC2', 'FrontDistanceNotificationPDC2']],
    ['de.bmw.dass.parking.PDCFunctions', ['statusFunctionActivePDC', 'distanceNotificationFlankProtectionLeft', 'distanceNotificationFlankProtectionRight']],
    ['de.bmw.infotainment.fasus.FASuS', ['statusDistanceSideProtectionLeft', 'statusDistanceSideProtectionRight']],
    // 0.13.14 (app 1.5.41, the user's car: the app's Fuel economy check got none of them): the coming fuel economy gauge's
    // fields as root, their numbers from the descriptions the app's install made (economy-config.js)
    // 0.13.15 (app 1.5.42): currentConsumption / averageConsumption came once as zeros and never again on the user's car;
    // the trip computer's own list (bcDataAll: per reset option its average and current consumption) tried as well
    ['de.bmw.infotainment.resetlogic.ResetLogic', ['currentConsumption', 'averageConsumption', 'statusCoastingIgr', 'bcDataAll']],
    ['de.bmw.infotainment.drivingexcitement.Efficiencytainment', ['statusPowerRelativRecuperation']],
    ['de.bmw.infotainment.drivingexcitement.Efficiencytainment2', ['statusPowerRelativHybrid']],
    ['de.bmw.powertrain.AcceleratorPedal', ['AngleAcceleratorPedal']],
    // 0.13.16 (app 1.5.43, the user's economy.log 2026-12-05: ResetLogic's fields, bcDataAll too, are all zeros on an
    // iDrive 7 car): other places the km/L may be, from the car's descriptions (services.txt): the consumption history,
    // the range calculation, the vehicle information's range and powertrain data, the cluster's range / tank status, the
    // powertrain's drive information
    ['de.bmw.infotainment.ConsumptionHistory2', ['consumptionHistoryFull', 'counterDistance', 'counterDistanceCoasting']],
    ['de.bmw.powertrain.Range', ['dataRangeCalculation', 'dataRangeDisplay']],
    ['de.bmw.infrastructure.VehicleInformation', ['Range', 'DataPowerTrain2']],
    ['de.bmw.infotainment.KombiIF', ['statusRangeTankStatus', 'statusBordcomputerAverage']],
    // 0.13.17 (app 1.5.45, the user: a BMW-like economy gauge, its live km/L and the trip average Ø): the cluster's trip
    // average above, and the injected fuel (CDS2, a counter the Live Data app turns into l/h), as root
    ['de.bmw.infotainment.vehicle.CDS2', ['statusInjectionVolume']],
    ['de.bmw.powertrain.Powertrain', ['InformationVehicleDrive']],
    // 0.13.15: the wipers for the HUD rain badge (the camera's weather recognition stays "clear" in the rain)
    ['de.bmw.body.Wiper', ['wiper', 'rainSensorWiperSpeed']],
    // 0.13.18 (app 1.5.50, the user: the music on the HUD): what is playing, as the car's own screens show it: the HMI's
    // media state (any source), the media player's item, the radio station; each change kept in order for probe.txt
    ['de.bmw.infotainment.hmi.hmimediastate.HmiMediaState', ['playerMetadata', 'trackProgress']],
    // 0.13.20 (the user's probe.txt, 1.5.51: Android and USB music played, the item on instance 1 empty): the player's state
    // too, and both on the sources' own instances (MULTI)
    // 0.13.22 (the user: a line from the song's start to its end): the play position too, a value check (probe.txt)
    ['de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer', ['currentItemMetadata', 'playerState', 'currentItemTime']],
    ['de.bmw.infotainment.tuner.fmamdab.tunerfmamdab.TunerFmAmDab', ['currentStationFmDab']],
];
// 0.13.20: the media player has an instance per source (the car's description: 1 the online entertainment, 2 / 3 USB
// front, 4 / 5 Bluetooth, 7 the music collection, 10 CarPlay, 33 / 34 USB single, 40 the OAP media, 41 Android Auto),
// and redline-someip's event lines do not say the instance: one more redline-someip for each of them, its lines kept as
// field@instance
const MULTI = { 'de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer': [2, 3, 4, 5, 7, 10, 33, 34, 40, 41] };
// 0.13.19 (the user: the QR page gave "null" on 0.13.18): letters by their ranges, not \\p{L}, which the car's Node 8
// cannot parse (the helper stopped at its start): Latin, Greek / Cyrillic, Hangul, kana, CJK
const L = 'A-Za-z\\u00c0-\\u024f\\u0370-\\u04ff\\u1100-\\u11ff\\u3040-\\u30ff\\u3130-\\u318f\\u4e00-\\u9fff\\uac00-\\ud7a3';
const WORDS = new RegExp('^[' + L + '0-9 \\-\'.,&()!?:]+$'), LETTERS2 = new RegExp('[' + L + ']{2}');
// 0.13.18: the music fields, each change kept (at most MEDIA_MAX) with the text found in it, for probe.txt
// 0.13.20: the player's state too, and more changes kept (one per instance and source)
const MEDIA = ['playerMetadata', 'trackProgress', 'currentItemMetadata', 'playerState', 'currentStationFmDab'], MEDIA_MAX = 200;
// 0.13.23 (the user: the music works, no more music in the probe log): the music services are still read for the HUD,
// but probe.txt no longer lists them (subscriptions, events, changes, covers, the song, redline-someip lines, descriptions)
const MUSIC_LOG = false, MUSIC_SIDS = ['0xb042', '0xb034'], MUSIC_IFACES = /hmimediastate|mediaplayer|tunerfmamdab/i;
const musicLine = (l) => !MUSIC_LOG && (MUSIC_SIDS.some((s) => String(l).indexOf(s) >= 0) || MUSIC_IFACES.test(String(l)));
/** The readable text in a value's bytes: UTF-8 runs, and UTF-16 (BE / LE) when every other byte is 0. */
function textOf(h) {
    if (typeof h !== 'string' || !h) return '';
    const b = Buffer.from(h, 'hex'), out = [];
    const runs = (t) => t.replace(/[\u0000-\u001f\u007f\ufffd]+/g, '|').split('|').map((x) => x.trim()).filter((x) => x.length >= 2);
    const u8 = runs(b.toString('utf8')); if (u8.length) out.push('utf8: ' + u8.join(' / '));
    let z = 0; for (let i = 0; i < b.length; i++) if (!b[i]) z++;
    // UTF-16 tried too (Korean has no zero bytes there), kept only where whole words of letters come out
    if (b.length >= 4 && b.length % 2 === 0 || z / b.length >= 0.25) {
        const le = runs(b.toString('utf16le')), sw = Buffer.from(b); for (let i = 0; i + 1 < sw.length; i += 2) { const x = sw[i]; sw[i] = sw[i + 1]; sw[i + 1] = x; }
        const be = runs(sw.toString('utf16le')), pick = (l) => l.filter((x) => WORDS.test(x) && LETTERS2.test(x));
        if (pick(be).length) out.push('utf16be: ' + pick(be).join(' / ')); if (pick(le).length) out.push('utf16le: ' + pick(le).join(' / '));
    }
    return out.join('  ·  ').slice(0, 400);
}
// 0.13.21 (the user's probe.txt, 1.5.52: Android Auto on instance 41 and USB on 2 sent the songs): the media player's
// item is [u32 length] then entries [u8 key][u32 length][u32 type][value]; type 2 a string ([u32 length] UTF-16 BE with
// its BOM, 0-terminated). Keys seen: 3 title, 5 artist, 7 album, 0x11 the cover picture's file (Android Auto
// /var/cache/projectedmodes/aapd-cover-art-<n>.png, USB /mnt/share/ent/covers/...).
const ITEM_KEYS = { 3: 'title', 5: 'artist', 7: 'album', 0x11: 'cover' };
function itemOf(h) {
    if (typeof h !== 'string' || h.length < 16) return null;
    const b = Buffer.from(h, 'hex'), out = {}; let i = 4, any = false;
    while (i + 9 <= b.length) {
        const k = b[i], ln = b.readUInt32BE(i + 1), typ = b.readUInt32BE(i + 5), v = b.slice(i + 9, i + 9 + ln); i += 9 + ln;
        if (typ !== 2 || !ITEM_KEYS[k] || v.length < 4) continue;
        let s = v.slice(4, 4 + v.readUInt32BE(0));
        if (s[0] === 0xfe && s[1] === 0xff) { s = Buffer.from(s.slice(2)); for (let j = 0; j + 1 < s.length; j += 2) { const x = s[j]; s[j] = s[j + 1]; s[j + 1] = x; } s = s.toString('utf16le'); } else s = s.toString('utf8');
        out[ITEM_KEYS[k]] = s.replace(/\u0000+$/, '').trim(); any = true;
    }
    return any ? out : null;
}
// the cover picture's file, read only where the car keeps them: its size, kind and pixel size (PNG / JPEG headers)
// 0.15.24 (the user's probe.txt, 1.6.114): CarPlay's /tmp/mediaramdisk_hu/covers/cover_MGU_MediaEngineWifi_<n>.jpg, a baseline JPEG 544 x 544
const COVER_DIRS = ['/var/cache/projectedmodes/', '/mnt/share/ent/covers/', '/tmp/mediaramdisk_hu/covers/'];
function coverOf(p) {
    if (typeof p !== 'string' || !COVER_DIRS.some((d) => p.indexOf(d) === 0) || p.indexOf('..') >= 0) return 'not read (' + p + ')';
    let st, b; try { st = fs.statSync(p); const fd = fs.openSync(p, 'r'); b = Buffer.alloc(Math.min(st.size, 65536)); fs.readSync(fd, b, 0, b.length, 0); fs.closeSync(fd); } catch (e) { return p + ': ' + (e.code || 'error'); }
    let kind = b.slice(0, 8).toString('hex'), wh = '';
    if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) { kind = 'png'; wh = b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); }
    else if (b[0] === 0xff && b[1] === 0xd8) { kind = 'jpeg'; for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) break; const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { wh = b.readUInt16BE(i + 7) + 'x' + b.readUInt16BE(i + 5) + (m === 0xc2 ? ' progressive' : ''); break; } i += 2 + n; } }
    return p + ': ' + st.size + ' bytes · ' + kind + (wh ? ' ' + wh : '');
}
// 0.13.22 (the user: the music on the HUD, a line under the layout and a layout of its own): the song now for the app:
// the instance playing (playerState 01), else the one changed last; its title, artist, album, source; the cover picture
// (PNG) made small here (png.js) and handed over once for each new one (the app says which it has: coverWant)
const SOURCES = { 1: 'Online', 2: 'USB', 3: 'USB', 33: 'USB', 34: 'USB', 4: 'Bluetooth', 5: 'Bluetooth', 7: 'Music', 10: 'CarPlay', 40: 'OAP', 41: 'Android Auto' };
// 0.14.17 (app 1.6.17, the user: the cluster filled with the cover): 192 x 192 when the app asks for it (coverSize; an
// older app keeps 96, its reading buffer being 64 KB)
const COVER_SIZE = 96, COVER_BIG = 192, COVER_MAX = 4 * 1024 * 1024, COVER_CHECK_MS = 1000;
/** 0.13.23 (probe-2, USB: 0000a9d4 0002f60f = 43.5 s of 3:14 "bad guy"): currentItemTime as [u32 position ms][u32 length ms],
 *  with when it came; null while the length is 0 (nothing playing, or a source that does not tell it). */
function timeOf(v) {
    if (!v || !v.hex || v.hex.length < 16 || !/^[0-9a-f]+$/.test(v.hex)) return null;
    const pos = parseInt(v.hex.slice(0, 8), 16), dur = parseInt(v.hex.slice(8, 16), 16);
    return dur > 0 && dur < 24 * 3600 * 1000 ? { pos: Math.min(pos, dur), dur, at: v.at || 0 } : null;
}
/** The song now from the probe's values, or null. */
function songOf(values) {
    let best = null;
    Object.keys(values || {}).forEach((k) => {
        const m = /^currentItemMetadata(@(\d+))?$/.exec(k); if (!m) return;
        const v = values[k], it = v && itemOf(v.hex); if (!it || !(it.title || it.artist)) return;
        if (it.title === 'Android Auto' && !it.artist) return;   // (Android Auto's own name while nothing plays)
        const st = values['playerState' + (m[1] || '')], playing = !!(st && st.hex === '01'), at = Math.max(v.at || 0, st && st.at || 0), inst = m[2] ? Number(m[2]) : 1;
        if (!best || playing > best.playing || playing === best.playing && at > best.at) best = { inst, source: SOURCES[inst] || String(inst), playing, title: it.title || '', artist: it.artist || '', album: it.album || '', cover: it.cover || '', at, time: timeOf(values['currentItemTime' + (m[1] || '')]) };
    });
    return best;
}
class Cover {
    constructor() { this.seq = 0; this.key = null; this.checkedAt = -Infinity; this.info = { seq: 0 }; this.data = null; this.size = COVER_SIZE; }
    /** The cover file looked at (at most once a second): a new one read, made small, its seq counted up. */
    update(p, now) {
        if (!p) { if (this.key !== '') { this.key = ''; this.seq++; this.info = { seq: this.seq }; this.data = null; } return; }
        if (now - this.checkedAt < COVER_CHECK_MS && this.key && this.key.indexOf(p + '|') === 0) return;
        this.checkedAt = now; let st = null;
        if (COVER_DIRS.some((d) => p.indexOf(d) === 0) && p.indexOf('..') < 0) { try { st = fs.statSync(p); } catch (e) {} }
        const key = p + '|' + (st ? this.size + '|' + st.size + '|' + st.mtime.getTime() : 'none'); if (key === this.key) return;
        this.key = key; this.seq++; this.data = null; this.info = { seq: this.seq };
        if (!st) { this.info.error = 'no file'; return; }
        if (st.size > COVER_MAX) { this.info.error = 'too large'; return; }
        try {
            const b = fs.readFileSync(p);
            // 0.13.23: USB covers are JPEG (probe-2: 300 x 300), read by jpeg.js
            const jpg = b[0] === 0xff && b[1] === 0xd8, PNG = require('./png'); this.info.kind = jpg ? 'jpeg' : 'png';
            const img = jpg ? require('./jpeg').decode(b) : PNG.decode(b);
            const n = this.size === COVER_BIG ? COVER_BIG : COVER_SIZE; this.data = PNG.thumb(img, n).toString('base64'); Object.assign(this.info, { w: n, h: n, from: img.w + 'x' + img.h });
        } catch (e) { this.info.error = String(e && e.message || e).slice(0, 60); }
    }
}
// the wiper's value at rest (anything else counted as a wipe when it comes, for the app's rain badge)
const WIPER_REST = '0e';
// 0.13.15: fields longer than MAX_BYTES kept whole up to their own size (bcDataAll: a list of the trip computer's resets)
const LONG = { playerState: 64, playerMetadata: 1024, currentItemMetadata: 1024, currentStationFmDab: 512, trackProgress: 64, bcDataAll: 512, consumptionHistoryFull: 512, dataRangeCalculation: 256, dataRangeDisplay: 256, Range: 256, DataPowerTrain2: 256, InformationVehicleDrive: 256 };
const hex = (n) => '0x' + n.toString(16).padStart(4, '0');
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && /^(0x[0-9a-f]+|\d+)$/i.test(v) ? Number(v) : null);
const ANY = 0xffff, LOG_MAX = 120, DESC_MAX = 12000;
function readJson(p) {
    try { const st = fs.lstatSync(p); if (!st.isFile() || st.size > MAX_FILE) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; }
}
/** The interface's description on the car (the first app folder that has it), or null; where: its folder.
 *  0.13.17: with field, the first folder whose description has that field (each app's description holds only the fields
 *  it asked for: on the user's car the first KombiIF one had statusRangeTankStatus but not statusBordcomputerAverage),
 *  else the first one. */
function describe(iface, root, where, field) {
    const file = iface.replace(/\./g, '_') + '.json';
    let apps = []; try { apps = fs.readdirSync(root).filter((n) => APP.test(n)).sort(); } catch (e) { return null; }
    let first = null, firstApp = null;
    for (const a of apps) {
        const j = readJson(path.join(root, a, 'someipInterfaces', file)); if (!j || typeof j !== 'object') continue;
        if (!field || fieldOf(j, field)) { if (where) where.app = a; return j; }
        if (!first) { first = j; firstApp = a; }
    }
    if (first && where) where.app = firstApp;
    return first;
}
function fieldOf(j, name) {
    const f = j && j.fields; if (!f) return null;
    if (Array.isArray(f)) return f.find((x) => x && x.name === name) || null;
    return f[name] || null;
}
// the field's notifier: its own part when it has one (spellings vary), else the field itself when it carries the id
function notifierOf(f) {
    if (!f || typeof f !== 'object') return null;
    for (const k of ['notifier', 'notification', 'event', 'notifierEvent']) if (f[k] && typeof f[k] === 'object') return f[k];
    return idOf(f) !== null ? f : null;
}
function idOf(n) { for (const k of ['id', 'eventId', 'notifierId', 'notificationId', 'eventID']) { const v = num(n[k]); if (v !== null) return v; } return null; }
// the description as it is (keys and numbers, at most 300 characters), when the numbers are not where they are looked for
function shape(f) { let t = ''; try { t = JSON.stringify(f); } catch (e) {} return t.length > 300 ? t.slice(0, 300) + '…' : t; }
function major(v) { if (v && typeof v === 'object') return num(v.major !== undefined ? v.major : v.majorVersion); return num(v) !== null ? Math.floor(num(v)) : null; }
// the notifier's event group: given in the description when it is (a few spellings), else its id's low part (as the
// fields the helper reads already: 0x8002 in event group 2, 0x8004 in 4)
function groupOf(n) {
    // 0.11.2: the car's descriptions say "groups" ({"event": {"id": 32772, "groups": [2]}}, the user's probe.txt): 0.11.1 took the
    // id's low part instead (4 for 0x8004), so the park distance was asked in the wrong event group and never came
    for (const k of ['groups', 'eventGroups', 'eventgroups', 'eventGroupIds', 'eventGroup', 'eventgroup']) {
        const v = n[k]; const g = Array.isArray(v) ? num(v[0]) : num(v); if (g !== null) return g;
    }
    const id = idOf(n); return id !== null && id >= 0x8000 ? id - 0x8000 : null;
}
/** [{iface, field, sid, major, group, event, spec}] for redline-someip, and what could not be found ([iface.field: why]). */
function specs(root, inst, targets) {
    root = root || ROOT; inst = inst || {}; const out = [], missing = [];
    // 0.13.24: other targets too (ar-log.js), each with its own instance when given ({inst})
    for (const [iface, fields, opt] of targets || TARGETS) {
        for (const name of fields) {
            const j = describe(iface, root, null, name);
            const sid0 = j ? num(j.serviceId) : null, mj0 = j ? major(j.version) : null;
            const k = KNOWN[iface + '.' + name], f = j ? fieldOf(j, name) : null;
            if (!j && !k) { missing.push(iface + '.' + name + ': no description'); continue; }
            const n = notifierOf(f), described = n && idOf(n) !== null && groupOf(n) !== null;
            const sid = described ? sid0 : k ? k.sid : sid0, mj = described ? mj0 : k ? k.major : mj0;
            const ev = described ? idOf(n) : k ? k.event : null, g = described ? groupOf(n) : k ? k.group : null;
            if (sid === null || mj === null || ev === null || g === null) { missing.push(iface + '.' + name + ': ' + (!j ? 'no description' : !f ? 'no such field' : !n ? 'no notifier ' + shape(f) : 'no numbers ' + shape({ serviceId: j.serviceId, version: j.version, field: f }))); continue; }
            const i = opt && opt.inst || inst[hex(sid)] || 1;
            out.push({ iface, field: name, sid, inst: i, major: mj, group: g, event: ev, spec: [hex(sid), i, mj, g, hex(ev), 'f'].join(':') });
        }
    }
    return { list: out, missing };
}
/** 0.13.30: which of the app's features a target is for: weather (the weather HUD), pdc, music, eco (the gauges). */
function needOf(iface) { return /environmentalconditions\.Weather|body\.Wiper/.test(iface) ? 'weather' : /ParkDistanceInformation|PDCFunctions|fasus\.FASuS/.test(iface) ? 'pdc' : MUSIC_IFACES.test(iface) ? 'music' : 'eco'; }
// 0.13.31 (app 1.5.70, the user: the Pedal / Fuel economy gauges' CPU) the gauges read only these four (economy-gauge.js);
// the rest of the economy fields (InformationVehicleDrive ten times a second, DataPowerTrain2...) were for the Fuel
// economy check, gone since app 1.5.69: subscribed only when the app asks for all (an older app, no need sent)
const ECO_FIELDS = ['AngleAcceleratorPedal', 'statusPowerRelativRecuperation', 'statusInjectionVolume', 'statusBordcomputerAverage'];
/** The targets for the app's features' groups: [iface, fields] with only the fields they read. */
function wanted(need) {
    return TARGETS.filter(([iface]) => need.indexOf(needOf(iface)) >= 0).map(([iface, fields, opt]) => [iface, needOf(iface) === 'eco' ? fields.filter((f) => ECO_FIELDS.indexOf(f) >= 0) : fields, opt]).filter((t) => t[1].length > 0);
}
/** The probe's state for the app: {on, child, avail: {sid: bool}, values: {field: {n, hex, at}}, missing}. */
class Probe {
    constructor(root) { this.root = root || ROOT; this.coverLog = new (require('./cover-log').CoverLog)(); this.reset(); }   // 0.15.23: the cover check outlives a restart of the probe
    reset() { this.coverWant = this.coverWant || 0; this.coverArt = this.coverArt || new Cover(); this.on = false; this.child = 'off'; this.avail = {}; this.values = {}; this.missing = []; this.list = []; this.lines = []; this.seen = {}; this.found = {}; this.inst = {}; this.since = null; this.media = []; }
    // 0.13.30 (the user: no log collection but what the app's features need): this.need, the app's features' groups
    // (needOf), subscribes only their fields; null: all (as before)
    start(now) { const r = specs(this.root, this.inst, this.need ? wanted(this.need) : null); this.list = r.list; this.missing = r.missing; this.since = this.since || now || Date.now(); return r.list.map((s) => s.spec); }
    /** 0.13.20: the media player's other instances, one redline-someip each: [{inst, specs}] (from this.list, after start). */
    multiSpecs() {
        const out = [];
        Object.keys(MULTI).forEach((iface) => { const own = this.list.filter((s) => s.iface === iface); if (!own.length) return;
            MULTI[iface].forEach((i) => { if (own.some((s) => s.inst === i)) return; out.push({ inst: i, specs: own.map((s) => [hex(s.sid), i, s.major, s.group, hex(s.event), 'f'].join(':')) }); }); });
        return out;
    }
    /** The second redline-someip's specs: each service on any instance (only its availability lines are read). */
    discoverSpecs() { const by = {}; this.list.forEach((s) => { if (!by[s.sid]) by[s.sid] = [hex(s.sid), ANY, s.major, s.group, hex(s.event), 'f'].join(':'); }); return Object.keys(by).map((k) => by[k]); }
    note(l, now) { if (musicLine(l) || !MUSIC_LOG && /^i\d+: /.test(l)) return; if (this.lines.length < LOG_MAX) this.lines.push(new Date(now || Date.now()).toISOString().slice(11, 19) + ' ' + l.slice(0, 160)); }
    /** A line of the second one: 'av <sid> <inst> 1' for an instance offered. Returns a service to subscribe again on another instance (its sid), or null. */
    discover(l, now) {
        const p = l.split(' '); this.note('any: ' + l, now);
        if (p[0] !== 'av' || p.length < 4) return null;
        const inst = Number(p[2]), f = this.found[p[1]] || (this.found[p[1]] = {}); f[inst] = p[3] === '1';
        if (p[3] !== '1' || inst === ANY || inst === 1 || this.avail[p[1] + '/1'] === true || this.inst[p[1]]) return null;
        if (this.list.some((s) => hex(s.sid) === p[1] && this.values[s.field])) return null;
        this.inst[p[1]] = inst; return p[1];
    }
    /** One line from redline-someip: 'ok', 'av <sid> <inst> <0|1>', 'error ...', 'ev <sid> <event> <hex>'. Returns true on a new value. */
    line(l, now, inst) {
        const p = l.split(' ');
        if (p[0] !== 'ev') this.note(inst ? 'i' + inst + ': ' + l : l, now);
        // 0.13.20: a line of one instance's own redline-someip (multiSpecs): its values as field@instance
        if (inst && p[0] !== 'ev' && p[0] !== 'av') return false;
        if (p[0] === 'ok') { this.child = 'registered'; return false; }
        if (p[0] === 'error') { this.child = 'error'; return false; }
        if (p[0] === 'av' && p.length >= 4) { if (!inst) this.avail[p[1]] = p[3] === '1'; this.avail[p[1] + '/' + p[2]] = p[3] === '1'; return false; }
        if (p[0] !== 'ev' || p.length < 4) return false;
        const k = p[1] + ' ' + p[2], seen = this.seen[k] || (this.seen[k] = { n: 0, hex: '' }); seen.n++; seen.hex = p[3].slice(0, 64);
        const s = this.list.find((x) => hex(x.sid) === p[1] && hex(x.event) === p[2]); if (!s) return false;
        const h = /^[0-9a-f]*$/i.test(p[3]) ? p[3].slice(0, (LONG[s.field] || MAX_BYTES) * 2).toLowerCase() : '', key = inst ? s.field + '@' + inst : s.field;
        if (s.field === 'currentItemMetadata' && this.coverLog.on) this.coverLog.item(inst || s.inst, p[3], LONG.currentItemMetadata, now || Date.now());   // 0.15.23
        const v = this.values[key] || (this.values[key] = { n: 0, hex: null, at: null });
        const changed = v.hex !== h; v.n++; v.hex = h; v.at = now || Date.now();
        // 0.13.15: each wipe counted (its start), so the app sees every one though it reads the values once a second
        if (s.field === 'wiper' && changed && h && h !== WIPER_REST) v.wipes = (v.wipes || 0) + 1;
        if (MUSIC_LOG && changed && MEDIA.indexOf(s.field) >= 0 && this.media.length < MEDIA_MAX) this.media.push({ at: now || Date.now(), field: key, hex: h });
        return changed;
    }
    /** The source names the car's description gives an instance of the media player. */
    instNames(i) { const r = []; Object.keys(MULTI).forEach((iface) => { const j = describe(iface, this.root), n = j && j.instances; if (n && typeof n === 'object') Object.keys(n).forEach((k) => { if (num(n[k]) === i) r.push(k); }); }); return r.join(', '); }
    /** 0.13.22: the song now, its cover's state, and the cover itself while the app does not have this one yet. */
    music(now, light) {
        const s = songOf(this.values); if (!s) return null;
        this.coverArt.update(s.cover, now || Date.now()); this.coverLog.look(s.inst, this.coverArt.info, now || Date.now()); const c = Object.assign({}, this.coverArt.info);
        // (0.14.5) the cover's pixels only in the once-a-second messages, not in each value change's; (0.14.21, app 1.6.27, the
        // user: the cluster's Music a second late on a new song) a new cover's pixels once at once in the next one too
        if (this.coverArt.data && this.coverWant !== c.seq && (!light || this.coverArt.sent !== c.seq)) { c.data = this.coverArt.data; this.coverArt.sent = c.seq; }
        return { inst: s.inst, source: s.source, playing: s.playing, title: s.title, artist: s.artist, album: s.album, at: s.at, time: s.time, cover: c };
    }
    status(light) { return { music: this.music(undefined, light), on: this.on, child: this.child, avail: this.avail, values: this.values, missing: this.missing, specs: this.list.map((s) => s.field + '=' + s.spec), found: this.found }; }
    /** probe.txt: why a value comes or not. */
    text(now) {
        const out = ['# Cluster Redline helper · probe (read only) · ' + new Date(now || Date.now()).toISOString() + (this.on ? ' · running since ' + new Date(this.since || 0).toISOString() : ' · not running (QR log collection or the warning recording on starts it)'), ''];
        out.push('## subscriptions'); this.list.filter((s) => MUSIC_LOG || !MUSIC_IFACES.test(s.iface)).forEach((s) => out.push(s.field + '  ' + s.spec + '  offered: ' + (this.avail[hex(s.sid) + '/' + s.inst] === undefined ? '?' : this.avail[hex(s.sid) + '/' + s.inst]) + '  values: ' + (this.values[s.field] ? this.values[s.field].n + ' last ' + this.values[s.field].hex : 0)));
        // 0.13.20: the media player on each source's instance, named as the car's description names it
        if (MUSIC_LOG) this.multiSpecs().forEach((m) => { const names = this.instNames(m.inst);
            this.list.filter((s) => MULTI[s.iface]).forEach((s) => { const k = s.field + '@' + m.inst, a = this.avail[hex(s.sid) + '/' + m.inst];
                out.push(k + (names ? ' (' + names + ')' : '') + '  ' + [hex(s.sid), m.inst, s.major, s.group, hex(s.event), 'f'].join(':') + '  offered: ' + (a === undefined ? '?' : a) + '  values: ' + (this.values[k] ? this.values[k].n + ' last ' + this.values[k].hex : 0)); }); });
        this.missing.filter((m) => !musicLine(m)).forEach((m) => out.push('not subscribed: ' + m));
        out.push('', '## instances offered (any instance asked)'); Object.keys(this.found).filter((k) => !musicLine(k)).forEach((k) => out.push(k + ': ' + JSON.stringify(this.found[k])));
        if (Object.keys(this.inst).length) out.push('subscribed on another instance: ' + JSON.stringify(this.inst));
        out.push('', '## events that came (service event: count, last bytes)'); Object.keys(this.seen).filter((k) => !musicLine(k)).forEach((k) => out.push(k + ': ' + this.seen[k].n + ' ' + this.seen[k].hex));
        if (MUSIC_LOG) {
        // 0.13.18: the music fields' changes in order, with the text in them
        // 0.13.21: the media player's items read (title, artist, album, cover), and each cover file's kind and size
        const covers = {};
        out.push('', '## music changes in order (field, bytes, text)'); this.media.forEach((m) => { const it = /^currentItemMetadata/.test(m.field) ? itemOf(m.hex) : null; if (it && it.cover) covers[it.cover] = true;
            out.push(new Date(m.at).toISOString().slice(11, 19) + ' ' + m.field + ' ' + m.hex + (it ? '\n    item: ' + JSON.stringify(it) : textOf(m.hex) ? '\n    ' + textOf(m.hex) : '')); });
        out.push('', '## cover pictures (as the probe.txt is made)'); Object.keys(covers).forEach((c) => out.push(coverOf(c)));
        // 0.13.22: the song the app shows now and its cover as handed over
        { const m = this.music(now); if (m) { delete m.cover.data; out.push('song now: ' + JSON.stringify(m)); } else out.push('song now: none'); }
        }
        out.push('', '## redline-someip lines'); this.lines.forEach((l) => out.push(l));
        out.push('', '## the descriptions on the car');
        // 0.13.17: each folder a target's fields were found in, once
        TARGETS.filter(([iface]) => MUSIC_LOG || !MUSIC_IFACES.test(iface)).forEach(([iface, fields]) => { const done = {}; fields.forEach((name) => { const w = {}, j = describe(iface, this.root, w, name); if (done[w.app || '-']) return; done[w.app || '-'] = true; let t = j ? JSON.stringify(j) : 'none'; if (t.length > DESC_MAX) t = t.slice(0, DESC_MAX) + '… (cut)'; out.push(iface + (w.app ? ' [' + w.app + ']' : '') + ': ' + t); }); });
        return out.join('\n') + '\n';
    }
}
module.exports = { COVER_SIZE, COVER_BIG, needOf, wanted, ECO_FIELDS, MUSIC_LOG, timeOf, songOf, Cover, SOURCES, itemOf, coverOf, MULTI, MEDIA, textOf, WIPER_REST, LONG, KNOWN, Probe, specs, describe, TARGETS, groupOf, notifierOf, idOf, major, num, MAX_BYTES, ANY };
