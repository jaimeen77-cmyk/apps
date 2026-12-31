'use strict';
// 1.6.113: an eDrive car recognised by its high-voltage battery, the rpm bar as its electric power, the battery's charge as
// an additional info item, the car's own navigation's lanes added at install.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
if (!process.argv[2]) { console.error('needs the built package dir'); process.exit(1); }
const dir = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (n) => require(dir + '/' + n);
const HV = R('hv-battery'), EP = R('electric-power'), EC = R('electric-check'), D = R('display-config'), HUD = R('hud-compose'), { settings } = R('policy'), { demand } = R('data-demand');
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
(async () => {
  // the reply
  const [phev, bev] = HV.DIDS;
  assert.strictEqual(HV.parse([0x62, 0xDD, 0xBC, 0x02, 0xD0], phev), 72); assert.strictEqual(HV.parse([0x62, 0xE5, 0xCE, 0x1C, 0x20], bev), 72);
  assert.strictEqual(HV.parse([0x62, 0xDD, 0xBC, 0, 0], phev), 'absent', 'zero is no charge'); assert.strictEqual(HV.parse([0x7F, 0x22, 0x31], phev), 'absent'); assert.strictEqual(HV.parse([0x7F, 0x22, 0x78], phev), null);
  [null, [], [0x62, 0xDD, 0xBC], [0x62, 0xE5, 0xCE, 1, 1], [0x62, 0xDD, 0xBC, 0xFF, 0xFF]].forEach((u) => assert(typeof HV.parse(u, phev) !== 'number'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'edrive-'));
  const car = (answer, d) => { const log = { reads: [], links: 0, cancelled: 0 }, h = new HV.HvBattery(null, null, d, () => { log.links++; return { ready: false, init() { this.ready = true; return Promise.resolve(); }, wake() {}, cancel() { log.cancelled++; }, read: (ecu, did) => { log.reads.push([ecu, did]); return Promise.resolve(answer(did)); } }; }); return { h, log }; };
  const run = async (h, from, to, awake, probe, wanted) => { for (let t = from; t <= to; t += 500) { h.tick(t, awake, probe, wanted); await flush(); } };
  { // a plug-in hybrid: recognised, kept, read on only while shown
    const { h, log } = car((d) => d === 0xDDBC ? [0x62, 0xDD, 0xBC, 0x02, 0xD0] : null, tmp);
    await run(h, 0, 5000, false, true, false); assert.strictEqual(log.reads.length, 0, 'the car asleep: nothing sent');
    await run(h, 5500, 60000, true, true, false); assert(h.known); assert.strictEqual(log.reads.length, 1); assert.strictEqual(log.cancelled, 1, 'the link closed again'); assert.deepStrictEqual(log.reads[0], [0x07, 0xDDBC]);
    await run(h, 60500, 120000, true, false, true); assert.strictEqual(h.read(120000), 72); assert(log.reads.length >= 4 && log.reads.length <= 6, 'every 15 s: ' + log.reads.length); assert.strictEqual(h.read(120000 + HV.FRESH_MS + 15000), null, 'an old one is not shown');
    const again = car(() => null, tmp); assert(again.h.known && !again.h.asking(), 'known at the next start'); await run(again.h, 0, 60000, true, true, false); assert.strictEqual(again.log.links, 0);
  }
  { // fully electric: the second identifier
    const { h } = car((d) => d === 0xE5CE ? [0x62, 0xE5, 0xCE, 0x1C, 0x20] : [0x7F, 0x22, 0x31]); await run(h, 0, 5000, true, true, false); assert(h.known); assert.strictEqual(h.read(5000), 72); }
  { // petrol: silent or refusing; asked a few times, then left alone, asked again after the car has been off
    for (const a of [() => null, () => [0x7F, 0x22, 0x31], () => [0x62, 0xDD, 0xBC, 0, 0]]) {
      const { h, log } = car(a); await run(h, 0, 300000, true, true, false); const n = log.reads.length; assert(!h.known && !h.asking() && n <= 2 * HV.TRIES, 'reads ' + n);
      await run(h, 300500, 900000, true, true, false); assert.strictEqual(log.reads.length, n); await run(h, 900500, 1300000, false, true, false); assert(h.asking()); } }
  { // no diagnostics at all: nothing thrown, given up
    const h = new HV.HvBattery(null, null, null, () => { throw new Error('none'); }); await run(h, 0, 400000, true, true, true); assert(!h.known && !h.asking()); assert.strictEqual(h.read(400000), null); }
  fs.rmSync(tmp, { recursive: true });

  // the needle
  const val = (d, r) => ({ displayActualValuePowerRelativeHybrid: [{ [EC.DRIVE]: d, [EC.RECUP]: r }] }), settle = (p) => { p.read(0); p.read(5000); return p.read(10000); };
  { const p = new EP.ElectricPower(); p.sample(val(15, 15)); assert(!p.seen && settle(p).f === 0); p.sample(val(5, 0)); assert(p.seen); assert.deepStrictEqual(settle(p), { f: 0.5, regen: false });
    p.sample(val(14, 0)); assert.strictEqual(settle(p).f, 1); p.sample(val(7, 0)); assert.strictEqual(settle(p).f, 0.5, 'the largest seen is full'); p.sample(val(0, 7)); assert.deepStrictEqual(settle(p), { f: 0.5, regen: true });
    p.sample(val(50, 0)); assert.strictEqual(settle(p).f, 0.5, 'per cent'); p.sample(val(255, 255)); assert.strictEqual(settle(p).f, 0); p.sample(null);
    // (1.7.18, the bar empty under power) over 100 is full, not empty
    { const o = new EP.ElectricPower(), to = (d, r) => { o.sample(val(d, r)); return settle(o); };
      [60, 90, 100, 101, 180, 254].forEach((x) => assert.strictEqual(to(x, 0).f, Math.min(1, x / 100), 'per cent and over: ' + x)); assert.strictEqual(to(15, 0).f, 0.16, 'per cent: 15 is 15 %'); assert.strictEqual(to(255, 0).f, 0, 'no value'); assert.deepStrictEqual(to(0, 130), { f: 1, regen: true }); }
    { const o = new EP.ElectricPower(), to = (d, r) => { o.sample(val(d, r)); return settle(o); }; to(12, 0); assert.strictEqual(to(15, 0).f, 0, 'not per cent: 15 is no value, no power made up'); assert.deepStrictEqual(to(15, 6), { f: 0.5, regen: true }); }
    p.sample(null); p.clear(); assert.strictEqual(p.read(0).f, 0);
    const q = new EP.ElectricPower(); q.sample(val(10, 0)); q.read(0); const a = q.read(60).f; assert(a > 0 && a < 1, 'it glides'); }

  // (1.7.45) the battery's power: the motor's kW
  { const HP = R('hv-power'), b4 = (a) => { const n = Math.round(a * 100) >>> 0; return [0x62, 0xDD, 0x69, n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255]; }, b2 = (did, x) => [0x62, did >> 8, did & 255, x >> 8, x & 255];
    assert.strictEqual(HP.volts(b2(0xDDB4, 35600), HP.VOLTS[0]), 356); assert.strictEqual(HP.volts(b2(0xDDB4, 4800), HP.VOLTS[0]), null, '48 V: no plug-in hybrid'); assert.strictEqual(HP.volts(b2(0xDDEF, 356), HP.VOLTS[3]), 356);
    assert.strictEqual(HP.amps(b4(-100)), -100); assert.strictEqual(HP.amps(b4(55.5)), 55.5); assert.strictEqual(HP.amps(b4(900)), null); [null, [], [0x7F, 0x22, 0x31], [0x62, 0xDD, 0x69, 0, 0]].forEach((u) => assert.strictEqual(HP.amps(u), null));
    const make = (answer) => { const log = { reads: [], links: 0 }; return { log, h: new HP.HvPower(null, null, () => { log.links++; return { ready: false, init() { this.ready = true; return Promise.resolve(); }, wake() {}, cancel() {}, read: (e, did) => { log.reads.push(did); return Promise.resolve(answer(did)); } }; }) }; };
    const go = async (h, from, to, on, speed, engine) => { for (let t = from; t <= to; t += 100) { h.tick(t, on, typeof speed === 'function' ? speed(t) : speed, engine); await flush(); } };
    let amp = -5.62; const at356 = (did) => did === 0xDD68 ? b2(did, 35600) : did === 0xDD69 ? b4(amp) : [0x7F, 0x22, 0x31];
    { const { h, log } = make(at356); await go(h, 0, 3000, false, 50); assert.strictEqual(log.links, 0, 'not wanted: nothing sent');
      await go(h, 3100, 13000, true, null); assert.strictEqual(h.read(13000), 0, 'standing: the air conditioning, not the motor'); assert(Math.abs(h.aux - 2) < 0.05, 'learned: ' + h.aux);
      assert.deepStrictEqual(log.reads.slice(0, 3), [0xDDB4, 0xDD68, 0xDD69]); const n = log.reads.length, v = log.reads.filter((d) => d !== 0xDD69).length; assert(n < 45 && v <= 4, 'mostly the current alone, ' + n + ' / ' + v);
      amp = -100; await go(h, 13100, 14000, true, 50); assert(Math.abs(h.read(14000) - 33.6) < 0.1, 'driving: the draw taken off: ' + h.read(14000));
      amp = -5; await go(h, 14100, 16000, true, 50); assert(Math.abs(h.read(16000) - 0.89) < 0.01, 'at most half');
      await go(h, 16100, 17500, true, (t) => 50 - (t - 16000) / 200); assert(h.read(17500) < 0 || h.read(17500) === 0, 'slowing: no drive'); amp = 50; await go(h, 17600, 18500, true, 40); assert(Math.abs(h.read(18500) + 19.8) < 0.1, 'coming back');
      const before = log.reads.length; await go(h, 18600, 25000, true, 60, true); assert.strictEqual(log.reads.length, before, 'the engine runs: nothing asked'); assert.strictEqual(h.read(25000), null); assert.strictEqual(log.links, 1, 'the link kept');
      amp = -50; await go(h, 25100, 25600, true, 60, false); assert(h.read(25600) > 10, 'back at once'); assert.strictEqual(h.read(25600 + HP.STALE_MS + 500), null, 'an old one is not drawn'); }
    for (const a of [() => null, () => [0x7F, 0x22, 0x31]]) { const { h, log } = make(a); await go(h, 0, 600000, true, 50); assert(!h.known && log.reads.length < 220, 'no such car: left mostly alone, ' + log.reads.length); assert.strictEqual(h.read(600000), null); }
    { const h = new HP.HvPower(null, null, () => { throw new Error('none'); }); await go(h, 0, 5000, true, 50); assert.strictEqual(h.read(5000), null); }
    const p = new EP.ElectricPower(), bar = (kw) => { p.power(kw, 0); p.read(0); p.read(5000); return p.read(10000); };
    p.sample(val(15, 15)); assert.deepStrictEqual(bar(40), { f: 0.5, regen: false }, 'whatever the needle says'); assert.deepStrictEqual(bar(-20), { f: 0.5, regen: true }); p.clear(); assert.strictEqual(p.read(11000).f, 0.5, 'the needle gone: the battery stays');
    p.power(100, 1000); p.power(120, 1300); p.power(100, 1700); assert.strictEqual(p.fullKw, 100, 'held: a stronger motor'); p.power(50, 1800); assert.strictEqual(p.fullKw, 100); p.power(null, 1900); p.sample(val(5, 0)); assert.deepStrictEqual(settle(p), { f: 0.5, regen: false }, 'no answer: the needle'); }

  // what is asked for: a car recognised as one, whatever the vehicle type
  const F = EC.IFACE + '.' + EC.FIELD, on = (o) => settings(Object.assign({ appEnabled: true }, o));
  assert(!demand(on({}), null).fields.has(F)); assert(demand(on({}), null, true).fields.has(F)); assert(demand(on({}), null, true).electric && !demand(on({}), null).electric);
  assert(!demand(on({ appEnabled: false }), null, true).fields.has(F));
  { const p = new (R('policy').Policy)(); p.rpmSample(0, 1000); p.modeSample('COMFORT', 1000); const c = on({ displayMode: 'all' }), show = () => p.evaluate(1100, true, c); assert.strictEqual(show().reason, 'engine_stopped'); p.eDrive = true; assert(show().show, 'shown at 0 rpm'); }

  // the additional info item
  assert(D.METRICS.includes ? D.METRICS.includes('hvCharge') : 'hvCharge' in D.METRICS);
  const aux = JSON.stringify({ mode: 'values', items: ['coolant', 'oil', 'hvCharge', 'economy'] });
  assert(demand(on({ allHudOutput: 'redline', sportHudOutput: 'redline', hudDesign: 'rl-standard', hudAuxConfig: aux }), null).aux.has('hvCharge'));

  { // its Korean name comes from strings.js: whole, on the cluster and in the settings (the kit's own words make 'High-전압' of it)
    const { Canvas } = R('kit/canvas'), said = [], text = Canvas.prototype.text; Canvas.prototype.text = function (t) { said.push(String(t)); return text.apply(this, arguments); };
    R('draw').draw({ renderRpm: true, rpm: 0, gear: 'D5', mode: 'COMFORT', config: on({ clusterDesign: 'own', clusterAuxConfig: aux }), aux: { hvCharge: 72 } });
    R('draw').draw({ renderRpm: true, rpm: 0, gear: 'D5', mode: 'COMFORT', config: on({ clusterDesign: 'own', clusterAuxConfig: JSON.stringify({ mode: 'gauges', items: ['hvCharge', 'oil'] }) }), aux: { hvCharge: 72 } });
    Canvas.prototype.text = text; assert(said.includes('고전압 배터리') && !said.some((x) => /High/.test(x)), said.join('|')); }

  // every HUD layout: the engine running looks as before, on electricity it changes and never leaves its own layout's box
  const designs = D.HUD_DESIGNS.filter((d) => settings({ hudDesign: d, hudAnimation: 'on' }).hudDesign === d);
  const face = (d, ev, rpm) => HUD.draw({ renderRpm: true, rpm, gear: 'D5', mode: 'COMFORT', config: on({ hudDesign: d }), torqueNm: 100, aux: { oil: 63, coolant: 54, hvCharge: 72, economy: 5 }, ev });
  const blue = (c) => { let n = 0; for (let i = 0; i < c.d.length; i += 4) if (c.d[i + 3] > 120 && c.d[i + 2] > 170 && c.d[i] < 110 && c.d[i + 1] < 190 && c.d[i + 2] - c.d[i] > 100) n++; return n; }, same = (a, b) => Buffer.from(a.d.buffer, a.d.byteOffset, a.d.byteLength).equals(Buffer.from(b.d.buffer, b.d.byteOffset, b.d.byteLength));
  { const T = new Date(2026, 11, 26, 16, 45, 10).getTime(), Real = Date; global.Date = class extends Real { constructor(...x) { x.length ? super(...x) : super(T); } static now() { return T; } }; }   // the clock layouts: one moment
  const report = [];
  designs.forEach((d) => { assert(same(face(d, null, 3000), face(d, undefined, 3000)), d); const off = face(d, null, 0), full = face(d, { f: 0.8, regen: false }, 0), low = face(d, { f: 0.2, regen: false }, 0); report.push([d, blue(full) - blue(off), blue(full) - blue(low)]); });
  for (const d of ['own', 'rl-standard', 'rl-digital', 'rl-arc', 'rl-ramp', 'rl-dial', 'rl-rings', 'rl-ribbon', 'rl-hexagon', 'rl-sporthud', 'rl-logger']) { const r = report.find((x) => x[0] === d); if (r) assert(r[1] > 60 && r[2] > 40, 'blue bar: ' + r); }
  if (process.env.REPORT) console.log(JSON.stringify(report));

  // the car's own lanes: added where the catalog has them, nowhere else
  const { filterTraffic } = R('traffic-config'), G = 'de.bmw.infotainment.navigation.guiding.Guidance', m = () => ({ proxies: { [G]: { instances: 'Main_Instance', attributes: { guidanceState: 'rs' } } } });
  const cat = (fields) => ({ interfaces: { [G]: { fields } }, instanceIDs: { [G]: { Main_Instance: 1 } } });
  assert.strictEqual(filterTraffic(m(), cat({ currentLaneGuiding: { getter: { id: 9 }, notifier: { id: 32777 } } })).proxies[G].attributes.currentLaneGuiding, 'rs');
  assert.deepStrictEqual(filterTraffic(m(), cat({})).proxies[G].attributes, { guidanceState: 'rs' });
  console.log('PASS: eDrive (1.6.113): recognised by the battery, the electric power, demand, layouts, own lanes');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
