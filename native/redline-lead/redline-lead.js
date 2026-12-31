#!/usr/bin/env node
'use strict';
// redline-lead (Cluster Redline's helper, root): the car ahead for the HUD headway badge on cars whose SOME/IP policy
// keeps the driving assistant's services from apps (Cluster Redline's uid sees them "not offered"; uid 0 receives them,
// tested on the user's car 2026-11-26). It runs redline-someip (our own subscriber, read only) and decodes:
//   0xF139 ObjectRecognitionFrontCamera2 (major 2, eventgroup 1)
//     0x8001 ObjectRecognition: length u16, counter u16, dataID u32, crc u32, timestamp {ns u32, s u32, sync u8},
//            eventDataQualifier u8, extendedQualifier u8, numberOfObjects u8, 20 x {statusMeasurement, statusMovement,
//            classificationType, modeLateral, drivingTubeMapping, objectID, referencePoint} (u8 each)
//     0x8002 ObjectPosition: the same header without extendedQualifier, numberOfObjects u8,
//            20 x {invalidFlags u8, positionX f32, positionY f32} (metres), then the dimensions
//   0x3539 GapVehicleAhead (major 1): 0x8001 GapVehicleDrivingAhead {qualifier, status, gap u8, type, lamp},
//            0x8002 DataFrontVehicle {objectID u8, speedX, speedY, gapX, gapY u16, qualifier, extQualifier}
// all big endian (SOME/IP); the layouts are the car's catalog's (as BimmerVision's published schema lists them), the
// length fields checked against them. The car followed: the nearest vehicle the camera puts in our lane.
//   0xD024 LaneBoundaries (0.2.0): the lane lines the camera sees (decodeLanes)
// 0.3.0: also every object the camera measures (cam.objects: id, class, place, lane), not only the car followed: for
// Cluster Redline's lead car departure (the car in front when the camera's lane is unknown) and the warnings to come
// 0.6.0: the car's GPS position while the app asks for it ({t: 'cmd', position: true}): 0xFB0C Positioning (major 4,
// instance 128 = Main_Instance; tested on the user's car 2026-11-28: offered to uid 0, not to the app),
//   0x8001 currentLocation (eventgroup 1, a field: PositioningTypes.CurrentLocation, the map-matched position)
//   0x8004 rawPositionData (eventgroup 4: RawGNSSPositionData {fixType, utcDateTime, heading, position})
// each holding a Wgs84Coordinate3D {coordinatesValid bool, heightValid bool, longitude double, latitude double, height}
// (decodeWgs finds it). A second redline-someip runs only while asked; the position is never written anywhere.
// 0.7.0: whether the cruise control (ACC) shows on the cluster, while the app asks ({t: 'cmd', acc: true}), so Cluster
// Redline gives the cluster back to the car's own ACC display: 0xB50E FASuS (major 1) 0x8002
// displayDriverAssistenceSystemLongitudinalGuidance (eventgroup 2, a field): crc u8, alive u8, chl u8, displayXCC u16,
// activeFunctionDriverAssistenceSystemLDM u8 (XCC_AKTIV 1), ... On the user's car (2026-11-28): bytes 3-5 all 0 with
// ACC off, 13 00 20 with it on (decodeAcc: on when any is not 0).
// 0.8.0: share.js gives both of the app's logs (nav-probe.log, road-alerts.log) and both together, from {share, dir}.
// 0.10.0: the front camera's traffic light (0xd536) for Cluster Redline's HUD traffic light and green light alert.
// 0.10.1: the QR log page on port 18889 (18885 was taken by another app on the user's car).
// 0.9.0: share.js also gives services.txt (services.js): the car's SOME/IP interface descriptions, read only, to find new features.
// 0.11.0: probe.js reads, while the app asks ({t: 'cmd', probe: true}), fields the car does not give the app: the
// weather recognition (0xd028) and the park distance (0x3532, 0x300e), numbers from the car's interface descriptions,
// sent raw (hex) for the app's QR log: to see what they carry before the HUD parking radar is made.
// 0.11.1: probe.txt on the QR page (why a probed value comes or not) and the instances the car offers them on.
// 0.11.3: the parking interfaces of the car's whole catalog subscribed too (explore.js), their values in probe.txt.
// Serves /run/redline-lead/lead.sock (0666, JSON lines). Subscribes only while a client is connected.
const net = require('net'), fs = require('fs'), path = require('path'), spawnRaw = require('child_process').spawn;
// 0.13.37 (the user's System Monitor: 16, then 17 redline-someip) every redline-someip kept, so none is left behind: the
// helper's exit ended them 1 s later, after it had gone (0.3 s); and one that does not end on SIGTERM is killed 3 s later
const kids = new Set();
function spawn(bin, args, opts) { const c = spawnRaw(bin, args, opts); kids.add(c); c.on('exit', () => kids.delete(c)); return c; }
const DIR = process.env.REDLINE_LEAD_DIR || '/run/redline-lead', SOCK = path.join(DIR, 'lead.sock');
// (0.14.0, then the user: 4, not 5) the media player not looked for on any instance; its known instances started at once, so the any-instance look shares a process with one of them
// 0.14.8 (app 1.5.97, B-0): probe.txt shows the app's frame by part (where the frame goes without a repaint), in each sample and over the minute
// 0.14.12 (app 1.5.104): 0.14.9's probe lines again (a repaint by stage, the drawing's V8 status)
// 0.14.11 (app 1.5.102): probe.txt ends with cluster-render's version, status file (its loss guard) and local settings
// 0.14.10 (app 1.5.101): 0.14.8 again (app 1.5.100 did not start on the car; it and 0.14.9 taken back)
// 0.14.7 (app 1.5.96, the user: the CPU while driving): probe.txt shows what made the displays repaint (what in the frame changed), in each sample and over the minute
// 0.14.6 (app 1.5.91, the user: the CPU too high): the probe's values once a second again, as 0.13.29 (0.14.5's on change taken back)
// 0.14.5 (app 1.5.88): the probe's values sent as soon as one changes (100 ms), not once a second (0.13.29); the cover pictures still once a second
// 0.14.4 (app 1.5.86): probe.txt names the functions the app keeps V8 from optimizing
// 0.14.3 (app 1.5.85, probe-8: still a compile every 30-60 s): probe.txt lists the functions V8 optimized again and again, and each sample those optimized in it
// 0.14.2 (app 1.5.84): probe.txt says which V8 flags the app set to keep its compiled code
// 0.14.1 (probe-6: jumps every ~30 s on one thread beside the JS one, no major collection with them): each sample's V8 compiler memory (the highest malloced) and code, and the busiest thread's start after the process's (V8's helpers at 0 s)
// 0.14.0 (the user: 18 down to 9 made the CPU and the memory better; only as many as asked?): the readers share redline-someip processes (bus.js): one for the main ones, more only for one service on two instances (the media player's)
// (and, first made as 0.13.44, probe-4: the jumps in the other threads, 30-59 %, the app 20-40 MB bigger for a moment): each sample's thread count and busiest other thread; the app's V8 collections (gc minor/major, how many) as parts
// 0.13.43 (probe-3: the car's signals 0.2 %, the CPU in 'the rest'): the app's JS thread apart from its other threads, in each sample
// 0.13.42 (the user: 8 with USB and Android Auto alike): only the known song instances (USB 2, CarPlay 10, Android Auto 41) from the start; others only when the HMI's song changes elsewhere
// 0.13.41 (probe: 'playing no' with the music on): the media player listened to again when the HMI's song changes elsewhere, not every 5 minutes
// 0.13.40 (app 1.5.78): probe.txt shows the car's signals' handlers (CPU, a second), by interface
// 0.13.39 (the user: still 17): not listened to again right after a prune; the helper and its media player readers at the top of probe.txt
// 0.13.38: the media player's instances listened to for a minute, then only those with a song (all ten were offered: 10 of 17 redline-someip)
const BIN = process.env.REDLINE_SOMEIP || path.join(__dirname, 'redline-someip');
// 0.14.0 (the user: 18 down to 9 made the CPU and the memory better): the readers share redline-someip processes (bus.js)
const bus = new (require('./bus').Bus)(spawn, BIN, { debounce: Number(process.env.REDLINE_BUS_MS) > 0 ? Number(process.env.REDLINE_BUS_MS) : undefined });   // (a test's shorter wait)
function someip(specs, name, kind) { const v = bus.open(specs, kind); v.name = name; return v; }
// 0.5.0: the app's nav-probe.log for a phone (share.js), while the app asks for it (0.4.0's scene clips are gone)
// 0.13.24 (app 1.5.60, the user): ar.log, the AR turn check's values written as root (ar-log.js), on the QR log page
// 0.13.25: the AR log's state in probe.txt (subscriptions, values received, lines written)
// 0.13.37 (app 1.5.75): each probe sample shows the repaints a second next to the paint's CPU
// 0.13.36: probe.txt lists the redline-someip readers running (main, position, probe, discover, each media player instance ...)
// 0.13.35: the media player's other instances get their redline-someip only once the car offers them (was ten at once)
// 0.13.34: probe.txt shows the app's CPU by part (its frame, the helper's messages, the settings screen, the rest) and by thread (app 1.5.73)
// 0.13.33: the same as 0.13.31, back with app 1.5.72 (after the 1.5.71 rollback)
// 0.13.31: the economy gauges' group subscribes only the four fields the gauges read (probe.js wanted; app 1.5.70)
// 0.13.30: the probe subscribes only the fields of the app's features on (probeNeed); probe.txt only the app's CPU and memory, when the probe log is on (probeLog) (app 1.5.69)
// 0.13.29: the QR log's and ar.log's status once a second, keep: 1 between (app 1.5.67)
// 0.13.28: the wheel to the app in its own small line, when it moved 1 ° (app 1.5.64)
// 0.13.27: the wheel angle (root SteeringAngle) to the app while its AR navigation layout shows; ar.log only when asked (app 1.5.63)
// 0.13.26: the address in currentLocation (the dong) sent with the position (placeOf; app 1.5.62)
// 0.14.24 (app 1.6.36, the user's nav-capture.log: Android Auto's services not offered on instance 1): nav-capture asks each service on any instance and subscribes it where the car offers it
// 0.14.23 (app 1.6.35, the user: does Android Auto / CarPlay send the speed limit?): nav-capture.log (nav-capture.js)
// 0.14.13 (app 1.5.110, the user: Comfort's carOn for the engine-off?): power.log, the power-off value check (power-log.js)
// 0.14.25 (app 1.6.37, the user: Android Auto sends no speed limit or camera, put it back): 0.14.23-0.14.24's nav-capture.log taken out
// 0.14.26 (app 1.6.40, the user: a seat belt alert): the seat belt / seat occupancy value check (explore.js BELT), with the probe log
// 0.14.27 (app 1.6.43, the user): the phone's settings page and the problem report's (setup.js)
// 0.14.28 (app 1.6.61, the user: a log with the car's own navigation, then without it): nav-capture.log back, for the car's speed cameras
// 0.15.14 (app 1.6.91): the phone app 1.12 paired with six digits instead of the QR (pair.js)
// 0.15.21 (app 1.6.109): the phone app 1.18 only
// 0.15.22 (app 1.6.112): the phone app 1.19 only
// 0.15.23 (app 1.6.114): the album cover check in probe.txt while the probe log is on (cover-log.js)
// 0.15.24 (app 1.6.115): CarPlay's album covers read (probe.js COVER_DIRS)
// 0.15.25 (app 1.6.116): the phone app 1.20 only
// 0.15.26 (app 1.7.0): the phone app 1.21 only
// 0.15.27 (app 1.7.2), 0.15.28 (app 1.7.3): the phone app 1.22, 1.23 only
// 0.15.33 (app 1.7.10): the phone app 1.27 only
// 0.15.53 (app 1.7.44): the phone app 1.46 only
// 0.15.54 (app 1.7.46): the phone app 1.47 only
// 0.15.55 (app 1.7.47): the phone app 1.48 only
// 0.15.51 (app 1.7.41): the phone app 1.45 only
// 0.15.52 (app 1.7.43): the settings page names the car's button as it is now
// 0.15.50 (app 1.7.38): the lyrics' site asked over the phone's internet, phone app 1.44 (lyrics-way.js)
// 0.15.49 (app 1.7.32): the public speed camera list's own CSV, uploaded the same way (cams.js)
// 0.15.48 (app 1.7.31): the phone app 1.42 only
// 0.15.47 (app 1.7.29): the phone app 1.41 only
// 0.15.46 (app 1.7.27): the phone app 1.40 only
// 0.15.45 (app 1.7.26): the phone app 1.39 only
// 0.15.44 (app 1.7.25): eight saved screens (screens.js), the phone app 1.38
// 0.15.43 (app 1.7.24): the phone app 1.37 only
// 0.15.42 (app 1.7.23): the phone's battery kept for an app that connects later (messages.js known); the phone app 1.36
// 0.15.41 (app 1.7.22): the phone app 1.35 only
// 0.15.40 (app 1.7.20): the phone app 1.34 only
// 0.15.39 (app 1.7.19): the phone app 1.33 only
// 0.15.38 (app 1.7.16): the phone app 1.32, the HUD screen with whether the car is a diesel (screens.js)
// 0.15.37 (app 1.7.15): the phone app 1.31 only
// 0.15.36 (app 1.7.13): the phone app 1.30 only
// 0.15.35 (app 1.7.12): the phone app 1.29 only
// 0.15.34 (app 1.7.11): the phone app 1.28 only
// 0.15.32 (app 1.7.8): the page for a shared HUD screen without the phone app (screen-in.js, jsqr.js); the phone app 1.26
// 0.15.31 (app 1.7.7): the phone app 1.25 only
// 0.15.30 (app 1.7.6): a speed camera file from the phone app 1.24 too (messages.js, /msg/cams)
// 0.15.29 (app 1.7.5): the page for a speed camera file of the driver's own (cams.js)
// 0.15.16 (app 1.6.103): the phone app 1.14 only
// 0.15.15 (app 1.6.98): the HUD screens kept on the phone (screens.js), and the car's own to it
// 0.15.13 (app 1.6.88): a ringing call declined, answered or texted by the phone app 1.11 (messages.js)
// 0.15.12 (app 1.6.85): the phone app 1.10 (finds the car sooner); the page's firewall rule tried again (share.js)
// 0.15.11 (app 1.6.83): the phone's battery and weather; the car's place, rounded, for it (messages.js)
// 0.15.8 (app 1.6.77): the ready replies as written in the phone app 1.6 (messages.js)
// 0.15.7 (app 1.6.74): a ready reply, chosen with the roller held, handed to the phone app 1.5 (messages.js)
// 0.15.1 (app 1.6.66): phone-check.log, what the head unit itself gives of a phone's messages and calls (phone-check.js)
// 0.15.0 (app 1.6.65): a phone's messages and the steering wheel's roller for them (messages.js)
// 0.14.29 (app 1.6.62): nav-capture.log without road names or coordinates in the raw values, before the junction values join it (nav-capture.js)
// 0.15.9 (app 1.6.78): the phone app 1.7 (tabs, updates itself)
// 0.15.10 (app 1.6.81): the phone app 1.8 (says whether the car answers now)
// 0.15.56 (app 1.7.57): the phone app 1.49 only
// 0.15.58 (app 1.7.59): the phone app 1.51 only
// 0.15.59 (app 1.7.60): the phone app 1.52 only
// 0.15.60 (app 1.7.61): the phone app 1.53 only
// 0.15.61 (app 1.7.62, the user: another user's G30, ID6.5, sends no ACC display?): the ACC value check in probe.txt, with the probe log (acc-check.js)
// 0.15.62 (app 1.7.63): the phone app 1.54 only
// 0.15.63 (app 1.7.64): the phone app 1.55 only
// 0.15.64 (app 1.7.65, that G30's probe.txt: the ACC on, its display value never sent): the ACC value check looks wider (acc-check.js); a
// reader that comes back is told what its process already knows (bus.js)
// 0.15.65 (app 1.7.67, the user: nothing else to look at?): the ACC value check goes through every service the car offers (acc-sweep.js)
// 0.15.66 (app 1.7.69): the phone app 1.56 only
const VERSION = '0.15.66', { Share } = require('./share'), { Probe, SOURCES } = require('./probe');
// 0.13.2: the app's memory (its command's mem), kept for probe.txt (memory.js)
const memory = new (require('./memory').MemoryLog)();
// 0.10.0: 0xd536 TrafficLightRecognitionFrontCameraLegacy (major 1, eventgroup 1): 0x8001 RecognitionTrafficLightCamera
const SPECS = ['0xf139:1:2:1:0x8001,0x8002', '0x3539:1:1:1:0x8001:f', '0x3539:1:1:2:0x8002:f', '0xd024:1:1:3:0x8003', '0xd536:1:1:1:0x8001'];
const ACC_SPECS = ['0xb50e:1:1:2:0x8002:f'];   // instance 1 (offered on the user's car)
// 0.11.8: the parking radar (Cluster Redline 1.4.45), read all the time while the app asks ({pdc: true}): front and rear
// from ParkDistanceInformation (0x3532, event group 2: 0x8003 front, 0x8004 rear, 8 UInt8: sectors 1-4 left half, then
// 1-4 right half, 1 the corner), the sides from FASuS (0xb50e group 1: 0x8022 left, 0x8023 right, 6 UInt8). cm; 253
// nothing in range, 254 not measured (the user's probe.txt, 2026-12-01; docs/PDC-RADAR-PLAN.md).
const PDC_SPECS = ['0x3532:1:1:2:0x8003,0x8004:f', '0xb50e:1:1:1:0x8022,0x8023:f'];
// 0.12.0: the light module's Indicators (Light 0x5532 group 1, 0x8001), root only, for cars whose indicator fields
// (StatusFunctionsIndicators / 2) send the app nothing (another user's ID6.5 5 Series with an ID7 head unit): 5 bytes,
// the second the direction (1 left, 2 right, 3 hazards, 0 off), confirmed with that car's probe.txt (0.11.9). Read while
// the app asks ({turn: true}); sent as turn: {hex, at, rx}.
const TURN_SPECS = ['0x5532:1:1:1:0x8001:f'];
const PDC_FIELDS = { '0x3532 0x8003': ['front', 8], '0x3532 0x8004': ['rear', 8], '0xb50e 0x8022': ['left', 6], '0xb50e 0x8023': ['right', 6] };
/** One radar value: {key, gaps: [cm...]} or null (fewer bytes than the sectors) */
function decodePdc(sid, evt, b) { const f = PDC_FIELDS[sid + ' ' + evt]; return f && b && b.length >= f[1] ? { key: f[0], gaps: Array.prototype.slice.call(b, 0, f[1]) } : null; }
const POS_SPECS = ['0xfb0c:128:4:1:0x8001:f', '0xfb0c:128:4:4:0x8004:f'];
const VEHICLE = [2, 3, 4, 5, 6], MEASURED = [0, 1, 2], IDLE_STOP_MS = 15000, SEND_MS = 100;
const log = (s) => { try { process.stdout.write(new Date().toISOString() + ' ' + s + '\n'); } catch (e) {} };

function decodeRecognition(b) {
    if (b.length < 24) return null;
    const n = Math.min(20, b[23]), out = [];
    for (let i = 0; i < n && 24 + i * 7 + 7 <= b.length; i++) { const o = 24 + i * 7;
        out.push({ status: b[o], movement: b[o + 1], type: b[o + 2], lateral: b[o + 3], tube: b[o + 4], id: b[o + 5], ref: b[o + 6] }); }
    return { ns: b.readUInt32BE(12), s: b.readUInt32BE(16), qualifier: b[21], ext: b[22], n, objects: out };
}
function decodePosition(b) {
    if (b.length < 23) return null;
    const n = Math.min(20, b[22]), out = [];
    for (let i = 0; i < n && 23 + i * 9 + 9 <= b.length; i++) { const o = 23 + i * 9;
        out.push({ flags: b[o], x: b.readFloatBE(o + 1), y: b.readFloatBE(o + 5) }); }
    return { ns: b.readUInt32BE(12), s: b.readUInt32BE(16), qualifier: b[21], n, objects: out };
}
function decodeFront(b) {
    if (b.length < 11) return null;
    return { id: b[0], speedX: b.readUInt16BE(1), speedY: b.readUInt16BE(3), gapX: b.readUInt16BE(5), gapY: b.readUInt16BE(7), qualifier: b[9], ext: b[10] };
}
// 0xD024 LaneBoundaries (0.2.0), eventgroup 3, event 0x8003: length u16, counter u16, dataID u32, crc u32, timestamp u32,
// eventDataQualifier u8, extendedQualifier u8, laneRecognitionFront {flags u8, widthEgoLane f32, routing u8, visibility u8},
// laneBoundaryFront 4 x 53 bytes {flags u8, status u8, existence f32, vCurv f32, vCurvChange f32, modelQualifier u8,
// point {flags u8, x f32, y f32}, base {flags u8, angle f32, curvature f32}, seg1 {flags u8, curvChange f32, validLength f32},
// seg2 {...}, id u8, accuracy u8}, laneBoundaryPropertiesFront 4 x 34 bytes {flags u8, width f32, typeInfo {flags u8, type u8,
// existence f32, elevated u8, elevation f32, entranceExit u8, pattern {flags u8, length f32, ratio f32}}, mergeSplit {flags u8,
// kind u8, distance f32, toID u8}, color u8}, then the rear boundaries and the deviations (not read). 1193 bytes (length 1201,
// checked on the user's car). y: metres to the left of the car's axis at x metres ahead.
function decodeLanes(b) {
    if (b.length < 373) return null;
    const lines = [];
    for (let i = 0; i < 4; i++) {
        const o = 25 + i * 53, q = 237 + i * 34;
        const line = { status: b[o + 1], existence: b.readFloatBE(o + 2), model: b[o + 14], x: b.readFloatBE(o + 16), y: b.readFloatBE(o + 20),
            angle: b.readFloatBE(o + 25), curvature: b.readFloatBE(o + 29), length: b.readFloatBE(o + 38), id: b[o + 51],
            type: b[q + 6], color: b[q + 33], pflags: b[q], width: b.readFloatBE(q + 1) };
        if (line.model >= 2 || line.status > 5 || !isFinite(line.y) || Math.abs(line.y) > 10 || !(line.existence > 0.3)) continue;
        Object.keys(line).forEach((k) => { if (typeof line[k] === 'number' && !Number.isInteger(line[k])) line[k] = Math.round(line[k] * 1000) / 1000; });
        lines.push(line);
    }
    return { qualifier: b[16], ext: b[17], width: Math.round(b.readFloatBE(19) * 100) / 100, routing: b[23], visibility: b[24], lines };
}
/** Every object the camera measures now (0.3.0): {id, type, x (m ahead), y (m left), tube (1 our lane, 2 / 4 the lanes
 *  beside ...), mv (statusMovement), lat (modeLateral)}; the same instant's two lists, as leadOf. */
function objectsOf(rec, pos) {
    if (!rec || !pos || rec.ns !== pos.ns || rec.s !== pos.s || rec.qualifier >= 2 || pos.qualifier >= 2) return [];
    const out = [];
    for (let i = 0; i < Math.min(rec.objects.length, pos.objects.length); i++) {
        const r = rec.objects[i], p = pos.objects[i];
        if (r.id === 255 || MEASURED.indexOf(r.status) < 0 || (p.flags & 3) || !isFinite(p.x) || !isFinite(p.y) || p.x < -5 || p.x > 250) continue;
        out.push({ id: r.id, type: r.type, x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, tube: r.tube, mv: r.movement, lat: r.lateral });
    }
    return out.sort((a, b) => a.x - b.x);
}
function decodeGap(b) { return b.length < 5 ? null : { qualifier: b[0], status: b[1], gap: b[2], type: b[3], lamp: b[4] }; }
/** The nearest vehicle the camera puts in our lane: {m, y, id, type, n} or null; the pair must be of one instant. */
function leadOf(rec, pos) {
    if (!rec || !pos || rec.ns !== pos.ns || rec.s !== pos.s || rec.qualifier >= 2 || pos.qualifier >= 2) return null;
    let best = null;
    for (let i = 0; i < Math.min(rec.objects.length, pos.objects.length); i++) {
        const r = rec.objects[i], p = pos.objects[i];
        if (r.id === 255 || MEASURED.indexOf(r.status) < 0 || r.tube !== 1 || VEHICLE.indexOf(r.type) < 0 || (p.flags & 3)) continue;
        if (!isFinite(p.x) || p.x < 0.4 || p.x > 250) continue;
        if (!best || p.x < best.m) best = { m: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, id: r.id, type: r.type };
    }
    return best;
}
// A Wgs84Coordinate3D inside b: {lat, lon, valid, off, endian} or null. The first place where a bool byte, a bool byte,
// then two doubles read as a longitude and a latitude on Earth (not 0 / 0); big endian (SOME/IP) first.
function decodeWgs(b) {
    if (!b || b.length < 18) return null;
    // coordinatesValid set first (a fix), then any; big endian first
    for (const valid of [1, 0]) for (const be of [true, false]) {
        for (let o = 0; o + 18 <= b.length; o++) {
            if (b[o] !== valid || b[o + 1] > 1) continue;
            const lon = be ? b.readDoubleBE(o + 2) : b.readDoubleLE(o + 2), lat = be ? b.readDoubleBE(o + 10) : b.readDoubleLE(o + 10);
            // on Earth, both away from 0 (other bytes read as doubles are mostly tiny, huge or not numbers)
            if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || Math.abs(lat) < 1e-4 || Math.abs(lon) < 1e-4) continue;
            return { lat, lon, valid: valid === 1, off: o, endian: be ? 'be' : 'le' };
        }
    }
    return null;
}
/** The ACC display state in FASuS displayDriverAssistenceSystemLongitudinalGuidance: {on, xcc, active} or null. */
// (0.10.0) the front camera's traffic light: nine UInt8s {trafficLightID, PositionX, PositionY, PositionZ, Status, Arrow,
// IndicateDirection, Color, qualityRecognitionTrafficLight}; ID 63 with Color 15 (and the place 255) is none. On a G20
// in Korea (another developer's drives, 2026-11-29): Color 0 red, 2 green, 3 yellow; the arrow always 0.
function decodeLight(b) { return b.length < 8 ? null : { id: b[0], x: b[1], y: b[2], z: b[3], status: b[4], arrow: b[5], dir: b[6], color: b[7], q: b.length > 8 ? b[8] : null }; }
function decodeAcc(b) {
    if (!b || b.length < 6) return null;
    // 0.11.4 (another user's car: 00 40 00 with the ACC off, 13 40 80 on): byte 4 is set with the ACC off too, so only
    // bytes 3 and 5 count (the user's car: 00 00 00 off, 13 00 20 on)
    return { on: (b[3] | b[5]) !== 0, xcc: b.readUInt16BE(3), active: b[5] };
}

const state = { light: { rx: 0, data: null, at: null }, lane: { rx: 0, data: null, at: null }, cam: { rx: 0, lead: null, n: null, at: null, objects: [] }, radar: { rx: 0, front: null, gap: null, at: null }, avail: {}, child: 'off', error: null,
    position: { on: false, child: 'off', rx: 0, avail: null, map: null, raw: null },
    acc: { on: false, child: 'off', rx: 0, avail: null, value: null }, pdc: { on: false, child: 'off', rx: 0, avail: {}, front: null, rear: null, left: null, right: null, at: null }, turn: { on: false, child: 'off', rx: 0, avail: null, hex: null, at: null } };
const share = new Share(log);
let posChild = null, posBuf = '', posWanted = false, child = null, buf = '', rec = null, pos = null, clients = new Set(), stopTimer = null, sendTimer = null, restartTimer = null;
function onLine(l) {
    const p = l.split(' ');
    if (p[0] === 'ok') { state.child = 'registered'; return; }
    if (p[0] === 'av') { state.avail[p[1]] = p[3] === '1'; return; }
    if (p[0] === 'error') { state.error = l.slice(0, 120); return; }
    if (p[0] !== 'ev' || p.length < 4) return;
    let b; try { b = Buffer.from(p[3], 'hex'); } catch (e) { return; }
    const now = Date.now();
    if (p[1] === '0xf139') {
        state.cam.rx++;
        if (p[2] === '0x8001') rec = decodeRecognition(b); else if (p[2] === '0x8002') pos = decodePosition(b);
        if (rec && pos && rec.ns === pos.ns && rec.s === pos.s) { state.cam.lead = leadOf(rec, pos); state.cam.objects = objectsOf(rec, pos); state.cam.n = rec.n; state.cam.at = now; }
    } else if (p[1] === '0xd024') {
        state.lane.rx++; if (p[2] === '0x8003') { state.lane.data = decodeLanes(b); state.lane.at = now; }
    } else if (p[1] === '0xd536') {
        state.light.rx++; if (p[2] === '0x8001') { state.light.data = decodeLight(b); state.light.at = now; }
    } else if (p[1] === '0x3539') {
        state.radar.rx++; state.radar.at = now;
        if (p[2] === '0x8002') state.radar.front = decodeFront(b); else if (p[2] === '0x8001') state.radar.gap = decodeGap(b);
    }
    schedule();
}
// 0.13.26 (app 1.5.62, the user: "the dong name with no guidance"; ar.log 2026-12-05): currentLocation holds the address
// as strings, each [u32 length][EF BB BF + UTF-8]: 서울특별시 / 성동구 / 대한민국 / 금호동2가 / KOR / 서울특별시 (no road name).
/** The address strings in order, and the dong (the first ending 동 / 가 / 읍 / 면 / 리, the country left out), or null. */
function placeOf(b) {
    const list = [];
    for (let i = 4; i + 3 <= b.length; i++) {
        if (b[i] !== 0xef || b[i + 1] !== 0xbb || b[i + 2] !== 0xbf) continue;
        const n = b.readUInt32BE(i - 4); if (n < 4 || n > 200 || i + n > b.length) continue;
        const t = b.slice(i + 3, i + n).toString('utf8').replace(/\u0000+$/, '').trim(); if (t) list.push(t); i += n - 1;
    }
    if (!list.length) return null;
    const dong = list.find((t) => /[\uac00-\ud7a3][0-9]*[동가읍면리]$/.test(t) && !/국$/.test(t)) || null;
    return { dong, list: list.slice(0, 8) };
}
function onPosLine(l) {
    const p = l.split(' '), P = state.position;
    if (p[0] === 'ok') { P.child = 'registered'; return; }
    if (p[0] === 'av') { if (p[1] === '0xfb0c') P.avail = p[3] === '1'; return; }
    if (p[0] === 'error') { P.child = 'error'; return; }
    if (p[0] !== 'ev' || p.length < 4 || p[1] !== '0xfb0c') return;
    let b; try { b = Buffer.from(p[3], 'hex'); } catch (e) { return; }
    P.rx++; const w = decodeWgs(b), at = Date.now();
    const v = w ? { lat: w.lat, lon: w.lon, valid: w.valid, off: w.off, endian: w.endian, len: b.length, at } : { lat: null, lon: null, valid: false, len: b.length, at };
    if (p[2] === '0x8001') { P.map = v; const pl = placeOf(b); if (pl) P.place = Object.assign({ at }, pl); } else if (p[2] === '0x8004') { v.fix = b[0] <= 3 ? b[0] : null; P.raw = v; }
    schedule();
}
function startPos() {
    if (posChild) return;
    try { posChild = someip(POS_SPECS, 'position'); } catch (e) { state.position.child = 'error'; return; }
    const c = posChild; state.position.child = 'starting'; posBuf = '';
    c.stdout.on('data', (d) => { if (posChild !== c) return; posBuf += d; let i; while ((i = posBuf.indexOf('\n')) >= 0) { const l = posBuf.slice(0, i); posBuf = posBuf.slice(i + 1); onPosLine(l.trim()); } if (posBuf.length > 1e6) posBuf = ''; });
    c.on('error', () => { state.position.child = 'error'; });
    c.on('exit', () => { if (posChild === c) { posChild = null; state.position.child = 'off'; } });
}
function stopPos() { const c = posChild; posChild = null; state.position.child = 'off'; state.position.map = null; state.position.raw = null; state.position.place = null; state.position.rx = 0; state.position.avail = null;
    if (!c) return; endChild(c); }
// 0.7.0: the ACC display, a third redline-someip of the same kind as the position's, only while the app asks
const { MAIN, ANY_SPEC } = require('./acc-check');
let accChild = null, accBuf = '', accAskedAt = 0;
function onAccLine(l) {
    const p = l.split(' '), A = state.acc;
    if (p[0] === 'ok') { A.child = 'registered'; return; }
    if (p[0] === 'av') { if (p[1] === "0xb50e") A.avail = p[3] === "1"; return; }
    if (p[0] === 'error') { A.child = 'error'; return; }
    if (p[0] !== 'ev' || p.length < 4 || p[1] !== '0xb50e' || p[2] !== '0x8002') return;
    let b; try { b = Buffer.from(p[3], 'hex'); } catch (e) { return; }
    A.rx++; const v = decodeAcc(b); if (v) { v.at = Date.now(); const changed = !A.value || A.value.on !== v.on; A.value = v; if (changed) schedule(); }
}
function syncAcc(on) {
    state.acc.on = on;
    if (on) { accAskedAt = Date.now(); if (accChild) return;
        try { accChild = someip(ACC_SPECS, 'acc'); } catch (e) { state.acc.child = 'error'; return; }
        const c = accChild; state.acc.child = 'starting'; accBuf = '';
        c.stdout.on('data', (d) => { if (accChild !== c) return; accBuf += d; let i; while ((i = accBuf.indexOf('\n')) >= 0) { const l = accBuf.slice(0, i); accBuf = accBuf.slice(i + 1); onAccLine(l.trim()); } if (accBuf.length > 1e6) accBuf = ''; });
        c.on('error', () => { state.acc.child = 'error'; });
        c.on('exit', () => { if (accChild === c) { accChild = null; state.acc.child = 'off'; } });
        return; }
    const c = accChild; accChild = null; Object.assign(state.acc, { child: 'off', rx: 0, avail: null, value: null });
    if (c) { endChild(c); }
}
// 0.15.61: the ACC value check (acc-check.js), while the app's probe log is on (asked every second; 5 s without it ends it)
const accCheck = new (require('./acc-check').AccCheck)(process.env.REDLINE_CATALOG, process.env.REDLINE_OAP_ROOT, decodeAcc);
let accReaders = [], accCheckAt = 0;
// 0.15.65: and every service the car offers (acc-sweep.js), each of its readers a process of its own
const accSweep = new (require('./acc-sweep').AccSweep)((specs, name, onLine) => { let c, open = true; try { c = someip(specs, name, 'alone'); } catch (e) { return null; }
    lines(c, () => open, onLine); c.on('error', () => {}); c.on('exit', () => {}); return { close: () => { if (open) { open = false; endChild(c); } } }; }, process.env.REDLINE_SWEEP_MS ? { batchMs: Number(process.env.REDLINE_SWEEP_MS), learnMs: Number(process.env.REDLINE_SWEEP_MS), settleMs: 20 } : {});
function accReader(specs, name, onLine) {
    let c; try { c = someip(specs, name, 'extra'); } catch (e) { accCheck.errors.push(String(e.message || e).slice(0, 100)); return; }
    accReaders.push(c); lines(c, () => accReaders.indexOf(c) >= 0, onLine); c.on('error', () => {}); c.on('exit', () => {});
}
function syncAccCheck(on) {
    if (on) { accCheckAt = Date.now(); if (accCheck.on) return;
        accReader(accCheck.start(), 'acc check', (l) => accCheck.line(l));
        accReader([ANY_SPEC], 'acc check, any instance', (l) => { const n = accCheck.anyLine(l); if (n !== null) accReader([MAIN.replace(':1:', ':' + n + ':')], 'acc check ' + n, (x) => accCheck.line(x, undefined, n)); });
        { const skip = {}; accCheck.list.forEach((x) => { skip[x.key] = true; }); accSweep.start(accCheck.whole, skip); accCheck.whole = []; }
        return; }
    if (!accCheck.on) return;
    accCheck.stop(undefined, accSweep.text()); accSweep.stop(); const r = accReaders; accReaders = []; r.forEach(endChild);
}
// 0.11.0: the probe, one more redline-someip of the same kind, only while the app asks (every second; 5 s without it ends it)
// 0.11.1: and a second one asking for the services on any instance (its availability lines only), to find where the car
// offers them; a service offered elsewhere than instance 1 is subscribed there (the first one started again)
const probe = new Probe(process.env.REDLINE_OAP_ROOT);
// 0.11.3: and the parking interfaces of the car's catalog (explore.js), a third redline-someip of its own
const explore = new (require('./explore').Explore)(process.env.REDLINE_CATALOG, process.env.REDLINE_OAP_ROOT);
let exploreChild = null;
function startExplore() {
    explore.mode = exploreWanted === 'steer' ? 'steer' : null;
    let list = []; try { list = explore.start(); } catch (e) { explore.child = 'error'; return; }
    if (!list.length) { explore.child = 'none'; return; }
    try { exploreChild = someip(list, 'explore', 'alone'); } catch (e) { explore.child = 'error'; return; }
    const c = exploreChild; explore.child = 'starting';
    lines(c, () => exploreChild === c, (l) => explore.line(l));
    c.on('error', () => { explore.child = 'error'; }); c.on('exit', () => { if (exploreChild === c) { exploreChild = null; explore.child = 'exited'; } });
    log('explore started: ' + list.length + ' subscriptions');
}
// 0.13.6 (the user: the app closes as the QR screen opens): the explore (the whole catalog read, ~160 subscriptions, some
// 50-100 a second: the turn signal, parking and brake checks) only when the app asks for it ({explore: true}), no longer
// with every QR log collection: its load fell on the same SOME/IP the app uses
let exploreWanted = false;
let probeChild = null, probeBuf = '', probeAskedAt = 0, discChild = null, discBuf = '', probeLast = null;
const endChild = (c) => { if (!c) return; try { c.stdin.end(); } catch (e) {} setTimeout(() => { if (!kids.has(c)) return; try { c.kill('SIGTERM'); } catch (e) {} setTimeout(() => { if (kids.has(c)) try { c.kill('SIGKILL'); } catch (e) {} }, 3000); }, 1000); };
function lines(c, take, onLine) { let b = ''; c.stdout.on('data', (d) => { if (!take()) return; b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); onLine(l.trim()); } if (b.length > 1e6) b = ''; }); }
function startProbeChild() {
    const list = probe.start(); if (!list.length) { probe.child = 'none'; schedule(); return; }
    try { probeChild = someip(list, 'probe'); } catch (e) { probe.child = 'error'; return; }
    const c = probeChild; probe.child = 'starting';
    lines(c, () => probeChild === c, (l) => { if (probe.line(l)) schedule(); });
    c.on('error', () => { probe.child = 'error'; });
    c.on('exit', () => { if (probeChild === c) { probeChild = null; probe.child = 'exited'; } });
    log('probe started: ' + list.join(' '));
}
// 0.13.20 (the user's probe.txt: Android and USB music played, the media player's instance 1 sent an empty item): one more
// redline-someip for each of the media player's other instances (probe.js MULTI), its lines kept as field@instance
let multiChildren = [];
// 0.13.35 (the user's System Monitor: 16 redline-someip with the music on, ten of them for these instances, each one a
// SOME/IP client of its own whether the car offers that instance or not) one only for an instance the car says it
// offers (the second redline-someip's 'av <sid> <inst> 1', discover), never two for one instance
// 0.13.38 (the user's probe: all ten offered, 10 of 17 redline-someip, 67 MB and 70 threads for them) the instances are
// listened to for MULTI_SCAN_MS; then only those with a song stay, the rest end and are not started again until no
// instance plays for MULTI_QUIET_MS (another source, or paused), at most once every MULTI_RESCAN_MS
const MULTI_SCAN_MS = 60000, MULTI_QUIET_MS = 20000, MULTI_RESCAN_MS = 300000;
const multiState = { scanAt: null, pruned: new Set(), offered: [], playAt: 0, rescanAt: -Infinity, seenPlaying: false, hmi: null, hmiAt: null };
// (0.13.41, the user's probe: 'playing no' with the music on, so the instances were listened to again every 5 minutes)
// the HMI's own song (HmiMediaState playerMetadata) changing while no kept instance's song changed within HMI_WAIT_MS:
// the song comes from another source, listened to again then (at most every MULTI_HMI_MS); the 20 s quiet rule only
// once a playing state was ever seen
const HMI_WAIT_MS = 5000, MULTI_HMI_MS = 15000;   // (0.14.19: 15 s, was 60: only the source playing is read, so another one is looked for sooner)
// (0.13.42, the user: 8 with USB and with Android Auto alike, so why all ten?) only the instances known to carry a song
// are listened to from the start: USB on 2, CarPlay on 10, Android Auto on 41 (the user's probe of 0.13.21; CarPlay asked by the user); the others only when the
// HMI's song changes elsewhere (Bluetooth, ...), and one found with a song then is kept from then on
const MULTI_KNOWN = [2, 10, 41];   // (the user: CarPlay too, on 10)
// 0.14.19/0.14.20 (apps 1.6.25/1.6.26) kept only the source playing and started all the others at once on a look: on the
// user's busy head unit (probe-1: 12 redline-someip, CPU 70 %) a source switch took over 10 s. 0.14.21 (app 1.6.27, the
// user: "B, and the ones not found 3 at a time"): the known instances (MULTI_KNOWN, and those found with a song) always
// stay, as before 0.14.19; the others are looked at MULTI_BATCH at a time, MULTI_BATCH_MS each (one playing ends the
// look; one with a song is kept and known from then on; the rest end, their values forgotten), once nothing has played
// for MULTI_IDLE_MS (MULTI_START_MS after the probe's start), once until something plays again
// 0.14.22 (app 1.6.28, the user: "only Android Auto, CarPlay and USB were to be read, why more? not unless the centre-box
// USB is on"; probe-2: 3, 4 and 5 opened while the USB played): no other instance is opened any more, neither when nothing
// plays nor when the HMI's song changes; only MULTI_KNOWN, and the centre-box USB's (usbOpen) when its setting is on
const multiKnown = new Set(MULTI_KNOWN);
function multiSong(inst) { const P = require('./probe'), v = probe.values['currentItemMetadata@' + inst], it = v && P.itemOf(v.hex); return !!(it && (it.title || it.artist) && !(it.title === 'Android Auto' && !it.artist)); }
function multiPlaying() { return Object.keys(probe.values).some((k) => /^playerState(@\d+)?$/.test(k) && probe.values[k] && probe.values[k].hex === '01'); }
function multiTick(now) {
    if (!probe.on) return;
    if (multiPlaying()) { multiState.playAt = now; multiState.seenPlaying = true; }
    const hv = probe.values.playerMetadata, hh = hv && hv.hex || null;
    if (multiState.hmi === null) multiState.hmi = hh; else if (hh !== multiState.hmi) { multiState.hmi = hh; multiState.hmiAt = now; }
    if (multiState.hmiAt !== null && now - multiState.hmiAt >= HMI_WAIT_MS) { const at = multiState.hmiAt; multiState.hmiAt = null;
        const kept = multiChildren.some((c) => { const v = probe.values['currentItemMetadata@' + c.inst]; return v && v.at && Math.abs(v.at - at) <= HMI_WAIT_MS + 1000; }) || (probe.values.currentItemMetadata && Math.abs((probe.values.currentItemMetadata.at || 0) - at) <= HMI_WAIT_MS + 1000);
        if (!kept) log('probe: the HMI\'s song changed elsewhere (no other instance opened, 0.14.22)'); }
    if (multiState.scanAt !== null && now - multiState.scanAt >= MULTI_SCAN_MS) { multiState.scanAt = null;
        multiState.rescanAt = now;   // (0.13.39) not listened to again at once: with nothing seen playing, the prune was undone the next second
        multiChildren.forEach((c) => { if (multiSong(c.inst)) multiKnown.add(c.inst); });
        multiChildren.filter((c) => !multiKnown.has(c.inst)).forEach((c) => { multiState.pruned.add(c.sid + '/' + c.inst); multiChildren.splice(multiChildren.indexOf(c), 1); endChild(c); log('probe: instance ' + c.inst + ' without a song, its redline-someip ended'); }); }
    // (0.13.42) no rescan for a quiet player: the known instances stay, and another source shows in the HMI's song
    usbTick();
}
// 0.14.14 (another user: the music from the USB inside the centre box not shown; their probe: only 2, 10 and 41 read, the
// HMI's song never changed, so 3, 33 and 34 never listened to): the app's music setting Centre-box USB ({usbMore: true})
// opens the USB's other instances; the first with a song stays, the other two end, and that one is remembered (USB_FILE),
// so the next start opens only it; USB_MISSES sessions of USB_MISS_MS or more with no song there forget it
const USB_MORE = [3, 33, 34], USB_FILE = process.env.REDLINE_USB_FILE || '/var/opt/redline-lead/usb-instance.json', USB_MISS_MS = 300000, USB_MISSES = 3;
let usbStart = (sid, i) => startMultiFor(sid, i);
const usb = { want: false, inst: null, misses: 0, added: new Set(), song: false, since: 0, loaded: false };
function usbLoad() { if (usb.loaded) return; usb.loaded = true; try { const j = JSON.parse(fs.readFileSync(USB_FILE, 'utf8')); if (USB_MORE.indexOf(j.inst) >= 0) usb.inst = j.inst; usb.misses = Math.max(0, Number(j.misses) || 0); } catch (e) {} }
function usbSave() { try { fs.writeFileSync(USB_FILE, JSON.stringify({ inst: usb.inst, misses: usb.misses })); } catch (e) {} }
function usbDrop(i) { usb.added.delete(i); multiKnown.delete(i); multiChildren.filter((c) => c.inst === i).forEach((c) => { multiChildren.splice(multiChildren.indexOf(c), 1); multiState.pruned.add(c.sid + '/' + i); endChild(c); }); }
function usbOpen(now) { if (!usb.want || !probe.on) return; usbLoad(); usb.song = false; usb.since = now || Date.now();
    const sids = {}; probe.multiSpecs().forEach((m) => { if (m.specs.length) sids[m.inst] = m.specs[0].split(':')[0]; });
    (usb.inst ? [usb.inst] : USB_MORE).forEach((i) => { const sid = sids[i]; if (!sid) return; if (!multiKnown.has(i)) { multiKnown.add(i); usb.added.add(i); } multiState.pruned.delete(sid + '/' + i); usbStart(sid, i); });
    log('probe: centre-box USB on, listening to ' + (usb.inst ? 'instance ' + usb.inst + ' (remembered)' : 'instances ' + USB_MORE.join(', '))); }
function usbTick() { if (!usb.want || !probe.on || usb.song) return;
    const hit = USB_MORE.filter((i) => multiChildren.some((c) => c.inst === i) && multiSong(i))[0]; if (hit === undefined) return;
    usb.song = true; if (usb.inst !== hit || usb.misses) { usb.inst = hit; usb.misses = 0; usbSave(); }
    USB_MORE.filter((i) => i !== hit && usb.added.has(i)).forEach(usbDrop); log('probe: centre-box USB on instance ' + hit + ', remembered; the others ended'); }
function usbEnd(now) { if (!usb.want || !usb.inst || usb.song || now - usb.since < USB_MISS_MS) return;
    usb.misses++; if (usb.misses >= USB_MISSES) { usb.inst = null; usb.misses = 0; log('probe: centre-box USB: no song on the remembered instance, all three looked at next time'); } usbSave(); }
function usbSet(want) { if (want === usb.want) return; usb.want = want; if (want) usbOpen(); else Array.from(usb.added).forEach(usbDrop); }
// (0.13.39, the user: still 17 with 0.13.38) the helper's version and the media player readers at the top of probe.txt
memory.extra = () => 'helper ' + VERSION + ' · media player readers ' + multiChildren.length + (multiChildren.length ? ' on ' + multiChildren.map((c) => c.inst).join(',') : '') + ' · with a song ' + Object.keys(probe.values).filter((k) => /^currentItemMetadata@\d+$/.test(k) && multiSong(Number(k.split('@')[1]))).map((k) => k.split('@')[1]).join(',') +
    ' · playing ' + (multiPlaying() ? 'yes' : multiState.seenPlaying ? 'no' : 'never seen') + ' · known ' + Array.from(multiKnown).join(',') + ' · not listened to ' + multiState.pruned.size + (usb.want ? ' · centre-box USB ' + (usb.inst ? usb.inst + (usb.song ? '' : ' (remembered, no song yet)') : 'looking at ' + USB_MORE.join(',')) : '') + (multiState.scanAt !== null ? ' · listening to all since ' + Math.round((Date.now() - multiState.scanAt) / 1000) + ' s' : '');
function startMultiFor(sid, inst, scanning) {
    if (multiChildren.some((c) => c.inst === inst && c.sid === sid) || probe.inst[sid] === inst || multiState.pruned.has(sid + '/' + inst)) return;
    if (!multiKnown.has(inst) && !scanning) { if (probe.multiSpecs().some((m) => m.specs.length && m.specs[0].split(':')[0] === sid)) multiState.pruned.add(sid + '/' + inst); return; }   // (0.13.43, probe-3: 'not listened to 23', other services' instances counted)
    if (scanning === true && multiState.scanAt === null) multiState.scanAt = Date.now();
    probe.multiSpecs().filter((m) => m.inst === inst && m.specs.length && m.specs[0].split(':')[0] === sid).forEach((m) => { let c = null; try { c = someip(m.specs, 'media player ' + sid + '@' + inst, 'extra'); } catch (e) { return; }
        c.inst = inst; c.sid = sid; multiChildren.push(c); lines(c, () => multiChildren.indexOf(c) >= 0, (l) => { if (probe.line(l, null, m.inst)) schedule(); });
        c.on('error', () => {}); c.on('exit', () => { const i = multiChildren.indexOf(c); if (i >= 0) multiChildren.splice(i, 1); });
        log('probe: ' + sid + ' offered on instance ' + inst + ', its own redline-someip'); });
}
function syncProbe(on) {
    if (on) { probeAskedAt = Date.now(); if (probe.on) return; probe.reset(); probe.on = true; startProbeChild(); explore.reset(); if (exploreWanted) startExplore();
        // (0.14.0, the user: 4 redline-someip, not 5) the media player not looked for on any instance: its known instances
        // (USB 2, CarPlay 10, Android Auto 41) started at once, the others kept for a rescan when the HMI's song changes
        // elsewhere; so the any-instance look has no service of theirs and shares a process with one of them (bus.js)
        const ms = probe.multiSpecs(), mSids = {}; ms.forEach((m) => { if (m.specs.length) mSids[m.specs[0].split(':')[0]] = true; });
        const any = probe.discoverSpecs().filter((x) => !mSids[x.split(':')[0]]);
        if (any.length) { try { discChild = someip(any, 'discover', 'extra'); } catch (e) { discChild = null; }
            const c = discChild; if (c) { lines(c, () => discChild === c, (l) => { const sid = probe.discover(l), av = /^av (0x[0-9a-f]+) (\d+) 1$/.exec(l);
                if (av && probe.on && Number(av[2]) !== 1) startMultiFor(av[1], Number(av[2]));
                if (sid && probe.on) { log('probe: ' + sid + ' offered on instance ' + probe.inst[sid] + ', subscribed there'); const old = probeChild; probeChild = null; endChild(old); startProbeChild(); } });
                c.on('error', () => {}); c.on('exit', () => { if (discChild === c) discChild = null; }); } }
        ms.forEach((m) => { if (m.specs.length) startMultiFor(m.specs[0].split(':')[0], m.inst); });
        usbOpen();
        return; }
    if (!probe.on) return;
    usbEnd(Date.now());
    probeLast = memory.text() + require('./memory').appLog(share.dir, memory.sentLog, memory.sentLogAt) + mainText() + probe.text() + '\n' + explore.text();
    const c = probeChild, d = discChild, e = exploreChild; probeChild = null; discChild = null; exploreChild = null; probe.reset(); explore.reset(); endChild(c); endChild(d); endChild(e);
    const m = multiChildren; multiChildren = []; m.forEach(endChild); multiState.scanAt = null; multiState.pruned.clear(); multiState.rescanAt = -Infinity; multiState.seenPlaying = false; multiState.hmi = null; multiState.hmiAt = null;
}
// 0.13.24: the AR log (ar-log.js), one more redline-someip while the app's AR turn check asks ({ar: {...}}, every
// second; 5 s without it ends it), a line of ar.log a second in the app's (checked) data folder
const arLog = new (require('./ar-log').ArLog)(process.env.REDLINE_OAP_ROOT);
let arChild = null;
function syncAr(ar, c) {
    const now = Date.now();
    if (ar) {
        const dir = require('./share').folderOf(c);
        if (!arLog.ask(ar, dir, now)) return;
        let list = []; try { list = arLog.start(); } catch (e) { arLog.child = 'error'; return; }
        if (!list.length) { arLog.child = 'none'; return; }
        try { arChild = someip(list, 'ar'); } catch (e) { arLog.child = 'error'; return; }
        const k = arChild; arLog.child = 'starting';
        lines(k, () => arChild === k, (l) => { arLog.line(l, Date.now()); if (/^ev 0x7532 /.test(l)) sendWheel(); });
        k.on('error', () => { arLog.child = 'error'; }); k.on('exit', () => { if (arChild === k) { arChild = null; arLog.child = 'exited'; } });
        log('ar log started: ' + list.join(' '));
        return;
    }
    if (!arLog.on) return;
    const k = arChild; arChild = null; arLog.reset(); endChild(k);
}
// 0.14.23 (app 1.6.35, the user: does Android Auto / CarPlay send the speed limit?): nav-capture.log (nav-capture.js),
// every field and event of the navigation, phone projection and display services, its own redline-someip while the app asks
const navCapture = new (require('./nav-capture').NavCapture)(process.env.REDLINE_CATALOG, process.env.REDLINE_OAP_ROOT);
// 0.15.1: one of these for each such log: {sync(command, c), tick(now)}
function capture(cap, name, title) {
    let kid = null, anyKid = null;
    const start = (list) => {
        try { kid = someip(list, name, 'alone'); } catch (e) { cap.child = 'error'; return false; }
        const k = kid; cap.child = 'starting';
        lines(k, () => kid === k, (l) => cap.line(l, Date.now()));
        k.on('error', () => { cap.child = 'error'; }); k.on('exit', () => { if (kid === k) { kid = null; cap.child = 'exited'; } });
        return true;
    };
    // 0.14.24: the services on any instance (availability only); those offered elsewhere subscribed there (move)
    const anyStart = () => {
        const any = cap.anySpecs(); if (!any.length) return;
        try { anyKid = someip(any, name + '-any', 'alone'); } catch (e) { anyKid = null; return; }
        const k = anyKid; lines(k, () => anyKid === k, (l) => cap.discover(l, Date.now()));
        k.on('error', () => {}); k.on('exit', () => { if (anyKid === k) anyKid = null; });
    };
    const move = (now) => {
        const list = cap.move(now); if (!list) return;
        const k = kid; kid = null; endChild(k);
        if (start(list)) log(title + ' subscribed again: ' + list.length + ' subscriptions');
    };
    const sync = (o, c) => {
        const now = Date.now();
        if (o) {
            if (!cap.ask(o, require('./share').folderOf(c), now)) return;
            let list = []; try { list = cap.start(); } catch (e) { cap.child = 'error'; return; }
            if (!list.length) { cap.child = 'none'; cap.write(); return; }
            if (!start(list)) return;
            anyStart();
            log(title + ' started: ' + list.length + ' subscriptions');
            return;
        }
        if (!cap.on) return;
        cap.add({ t: now, src: 'log', k: 'stop', v: null }); cap.write();
        const k = kid, a = anyKid; kid = null; anyKid = null; cap.reset(); endChild(k); endChild(a);
    };
    const tick = (now) => { if (!cap.on) return; if (!cap.wanted(now)) { sync(null); return; } if (cap.due(now)) move(now); if (cap.look) cap.look(now); cap.write(); };
    return { sync, tick, child: () => kid };
}
const navCap = capture(navCapture, 'capture', 'nav capture'), syncCapture = navCap.sync;
// 0.15.1 (app 1.6.66, the user: messages without an app on the phone?): phone-check.log (phone-check.js)
const phoneCheck = new (require('./phone-check').PhoneCheck)(process.env.REDLINE_CATALOG, process.env.REDLINE_OAP_ROOT);
const phoneCap = capture(phoneCheck, 'phone-check', 'phone check'), syncPhoneCheck = phoneCap.sync;
// 0.14.13: the power-off check (power-log.js), one more redline-someip while the app asks ({power: {...}}, every
// second) and for 2 minutes after: the app and its HUD may go before the car's power state does
const powerLog = new (require('./power-log').PowerLog)(process.env.REDLINE_OAP_ROOT, { socketPath: process.env.REDLINE_COMFORT_SOCK || undefined });
let powerChild = null;
function syncPower(power, c) {
    const now = Date.now();
    if (power) {
        const dir = require('./share').folderOf(c);
        if (!powerLog.ask(power, dir, now)) return;
        let list = []; try { list = powerLog.start(); } catch (e) { powerLog.child = 'error'; return; }
        if (!list.length) { powerLog.child = 'none'; return; }
        try { powerChild = someip(list, 'power'); } catch (e) { powerLog.child = 'error'; return; }
        const k = powerChild; powerLog.child = 'starting';
        lines(k, () => powerChild === k, (l) => powerLog.line(l, Date.now()));
        k.on('error', () => { powerLog.child = 'error'; }); k.on('exit', () => { if (powerChild === k) { powerChild = null; powerLog.child = 'exited'; } });
        log('power log started: ' + list.join(' '));
        return;
    }
    if (!powerLog.on) return;
    powerLog.add({ t: now, src: 'log', k: 'stop', v: null }); powerLog.write();
    const k = powerChild; powerChild = null; powerLog.reset(); endChild(k);
}
// 0.13.28 (app 1.5.64, the user's probe-4: the app's lead-helper.js at 6.5 % CPU parsing the whole message up to 10
// times a second): the wheel alone in a small line {t: 'wheel', hex, at}, when it moved 1 ° (23 steps) or more, at most
// every 80 ms (and at least once a second)
let wheelSent = { raw: null, at: 0 };
function sendWheel() {
    const w = arLog.wheel(), now = Date.now(); if (!w || !clients.size || now - wheelSent.at < 80) return;
    const raw = parseInt(w.hex.slice(4, 6), 16) | (parseInt(w.hex.slice(6, 8), 16) << 8);
    if (wheelSent.raw !== null && Math.abs(raw - wheelSent.raw) < 23 && now - wheelSent.at < 1000) return;
    wheelSent = { raw, at: now }; const m = JSON.stringify({ t: 'wheel', hex: w.hex, at: w.at }) + '\n';
    clients.forEach((s) => { try { s.write(m); } catch (e) {} });
}
// probe.txt for the QR page: the running probe's, else the last one's
// 0.13.14: economy.log on the QR log page (share.js; app 1.5.41)
// 0.13.15: the wipers (Wiper.wiper, its wipes counted) and the trip computer's bcDataAll read by the probe (probe.js; app 1.5.42)
// 0.13.22: the song now and its PNG cover (made small) for the Music layout and line (app 1.5.53)
// 0.13.21: probe.txt reads the songs (title, artist, album, cover file) and checks the cover pictures' files (app 1.5.53)
// 0.13.20: the media player's item and state on each source's instance (USB, Bluetooth, CarPlay, Android Auto; app 1.5.52)
// 0.13.19: probe.js back on the car's Node 8 (0.13.18's \\p{L} regex stopped the helper at its start)
// 0.13.18: the probe reads what is playing (the HMI's media state, the media player, the radio) for the music on the HUD (app 1.5.50)
// 0.13.17: the probe reads the cluster's trip average and the injected fuel (app 1.5.45, a BMW-like economy gauge)
// 0.13.16: the probe reads more places the km/L may be (consumption history, range, vehicle information, cluster tank status; app 1.5.43)
// 0.13.13: the app's memory map by kind and its own profiles (memory.js; app 1.5.28)
// 0.13.12: nav-probe.log no longer listed on the QR log page (share.js; app 1.5.22)
// 0.13.11: the app's and the head unit's CPU, the app's longest stops (memory.js; app 1.5.18)
// 0.13.10: the canvases the app made (memory.js; app 1.5.15)
// 0.13.9: the system journal's lines about this app (why the app manager restarts it)
// 0.13.8: what the app's memory cgroup holds (processes / file cache / RAM disk) and /tmp's use and biggest entries
// 0.13.7: who uses the app's memory cgroup (every OAP Node app shares it): each process, its size and its app
// 0.13.6: the explore (catalog-wide subscriptions) only on the app's request, not with every QR log collection
// 0.13.5: the app sends its own log (its id as installed can differ); the folder's .log files listed
// 0.13.4: the app's log: the files found, how the app ended each time, the last lines
// 0.13.3: the app's own log (crashes, errors) in probe.txt (memory.js appLog)
// 0.13.2: the app's memory for probe.txt (memory.js)
// 0.13.1: the explore also reads the brake lamps and the stability control (explore.js, value check)
// 0.13.0: share.js also takes GIFs from a phone for My GIFs (gifs.js): {gif: true}, while the app's My GIFs QR screen
// is open; {logs: false} keeps the logs closed then.
// 0.12.1 (the user: to tell from probe.txt alone whether lane lines and the rest work on another car): the helper's own
// subscriptions at the top, what each feature reads and how much came (counts and ages only, no position)
// 0.13.36 (the user's System Monitor: still 16 redline-someip with 0.13.35) which ones run, so the probe says why
function readers() { const r = [];
    [['main', child], ['position', posChild], ['acc', accChild], ['explore', exploreChild], ['probe', probeChild], ['discover', discChild], ['ar', arChild], ['nav capture', navCap.child()], ['phone check', phoneCap.child()], ['turn', turnChild], ['pdc', pdcChild]].forEach((x) => { if (x[1]) r.push(x[0]); });
    multiChildren.forEach((c) => r.push('media player ' + c.sid + '@' + c.inst)); return r; }
function mainText(now) {
    now = now || Date.now(); const age = (at) => (typeof at === 'number' ? Math.round((now - at) / 1000) + ' s ago' : 'never');
    const av = (sid) => (state.avail[sid] === undefined ? '?' : state.avail[sid] ? 'yes' : 'NO');
    const ln = state.lane.data && Array.isArray(state.lane.data.lines) ? state.lane.data.lines.length : 0, P = state.position, A = state.acc, D = state.pdc, T = state.turn;
    const out = ['## the helper\'s subscriptions (0.12.1: offered by the car, received, the last value\'s age)',
        'subscriber ' + state.child + (state.error ? ' · ' + state.error : '') + ' · helper ' + VERSION,
        'redline-someip running ' + bus.list().length + ' for ' + readers().length + ' readers: ' + bus.list().map((p) => (p.running ? '' : '(starting) ') + p.readers.join('+') + ' (' + p.specs + ')').join(' · '),
        'front camera objects (lane lines, cut-in, side lanes, headway)  0xf139 offered ' + av('0xf139') + ' · received ' + state.cam.rx + ' · objects ' + (Array.isArray(state.cam.objects) ? state.cam.objects.length : 0) + (state.cam.lead ? ' · car ahead' : '') + ' · ' + age(state.cam.at),
        'lane lines  0xd024 offered ' + av('0xd024') + ' · received ' + state.lane.rx + ' · lines ' + ln + ' · ' + age(state.lane.at),
        'radar car ahead (headway)  0x3539 offered ' + av('0x3539') + ' · received ' + state.radar.rx + ' · ' + age(state.radar.at),
        'traffic light camera  0xd536 offered ' + av('0xd536') + ' · received ' + state.light.rx + ' · ' + age(state.light.at),
        'position (cameras, light list, compass)  ' + (P && P.on ? P.child + ' · received ' + (P.rx || 0) : 'not asked'),
        'ACC display  ' + (A.on ? A.child + ' · offered ' + (A.avail === null ? '?' : A.avail ? 'yes' : 'NO') + ' · received ' + A.rx + (A.value ? ' · on ' + A.value.on : '') : 'not asked'),
        'parking radar  ' + (D.on ? D.child + ' · received ' + D.rx + ' · ' + age(D.at) : 'not asked (Parking radar off)'),
        'turn signal Indicators  ' + (T.on ? T.child + ' · received ' + T.rx + (T.hex ? ' · ' + T.hex : '') : 'not asked'),
        // 0.13.25: the AR log (ar-log.js) as it is now
        'AR log (ar.log)  ' + (arLog.on ? arLog.child + ' · lines ' + arLog.lines + (arLog.error ? ' · ' + arLog.error : '') + ' · ' + (arLog.dir ? 'folder ok' : 'no folder') + ' · subscribed ' + arLog.list.map((s) => s.field + (arLog.values[s.field] ? ' ' + arLog.values[s.field].n : ' 0')).join(', ') + (arLog.missing.length ? ' · not: ' + arLog.missing.join('; ') : '') : 'not asked (AR turn check off)'),
        // 0.14.13: the power-off check (power-log.js) as it is now
        'Power-off log (power.log)  ' + (powerLog.on ? powerLog.child + ' · lines ' + powerLog.lines + (powerLog.error ? ' · ' + powerLog.error : '') + ' · Comfort ' + powerLog.comfort.state + ' · subscribed ' + powerLog.list.map((s) => s.field + (powerLog.values[s.field] ? ' ' + powerLog.values[s.field].n : ' 0')).join(', ') + (powerLog.missing.length ? ' · not: ' + powerLog.missing.join('; ') : '') : 'not asked (power-off check off)'), ''];
    return out.join('\n') + '\n';
}
// 0.13.30 (the user: the probe log only the app's CPU and memory, switched on the QR page): nothing else in probe.txt
let probeLogOn = false;
// (0.14.11, app 1.5.102; the user: the HUD empty with 1.5.99's code too, after cluster-render 0.9.x and its loss guard)
// cluster-render's own state at the end of probe.txt, the probe log on or off: its version, its status file (the loss
// guard's strikes and quarantines, the targets and slots) and the local settings; read only
function rendererState(io) {
    const F = io || fs, base = '/var/opt/cluster-render', out = ['', '## cluster-render (helper 0.14.11, read only)'];
    const read = (file, max) => { try { return F.readFileSync(file, 'utf8').slice(0, max); } catch (e) { return null; } };
    let ver = null; [base + '/current/component.json', base + '/component.json'].some((f) => { const t = read(f, 65536); if (!t) return false; try { ver = JSON.parse(t).version || '?'; } catch (e) { ver = 'unreadable'; } return true; });
    out.push('version: ' + (ver || 'not installed (no component.json)'));
    const st = read('/run/cluster-render/status.txt', 24576); out.push('status (/run/cluster-render/status.txt): ' + (st === null ? 'none' : ''));
    if (st) out.push(st.replace(/\s+$/, ''));
    const lc = read(base + '/cluster-render.local.conf', 8192); out.push('local settings (cluster-render.local.conf): ' + (lc === null ? 'none' : ''));
    if (lc) out.push(lc.replace(/\s+$/, ''));
    return out.join('\n') + '\n';
}
share.probeText = () => (probeLogOn ? memory.text() + require('./memory').appLog(share.dir, memory.sentLog, memory.sentLogAt) + probe.coverLog.text(SOURCES, multiChildren.map((x) => x.inst)) + accCheck.text(undefined, false, state.acc, accSweep.text()) : '# probe log off (QR page: Probe log)\n') + rendererState();
// 0.11.8: the parking radar, one more redline-someip of the same kind as the ACC's, only while the app asks
// 0.12.0: the turn signal's Indicators, one more redline-someip of the same kind, only while the app asks
// 0.15.0 (app 1.6.65): a phone's messages (messages.js, over share.js's page) and the steering wheel's right roller, one more
// redline-someip of the same kind, only while the app asks ({msg: true}); 5 s without asking ends it
const messages = share.messages = new (require('./messages').Messages)((m) => { const l = JSON.stringify(m) + '\n'; clients.forEach((s) => { try { s.write(l); } catch (e) {} }); }, { place: () => state.position });
let msgChild = null, msgAskedAt = 0;
function syncMsg(on, c) {
    messages.weather = on && !!(c && c.linkWeather === true);   // 0.15.11
    messages.sync(on, on ? require('./share').folderOf(c) : null, !!(c && c.msgPair === true), !!(c && c.msgRec === true), c && c.msgPairAt); messages.lyrics.sync(on && !!(c && c.lyrics === true));   // 0.15.50
    if (messages.on) { msgAskedAt = Date.now(); if (msgChild || messages.roller.child === 'none') return;
        let list = []; try { list = messages.specs(process.env.REDLINE_OAP_ROOT); } catch (e) {}
        if (!list.length) { messages.roller.child = 'none'; messages.note('car', 'roller: not in this car\'s descriptions'); return; }
        try { msgChild = someip(list, 'roller'); } catch (e) { messages.roller.child = 'error'; return; }
        const k = msgChild; messages.roller.child = 'starting';
        lines(k, () => msgChild === k, (l) => messages.line(l));
        k.on('error', () => { messages.roller.child = 'error'; }); k.on('exit', () => { if (msgChild === k) { msgChild = null; messages.roller.child = 'off'; } });
        return; }
    messages.roller.child = 'off'; const k = msgChild; msgChild = null; endChild(k);
}
let turnChild = null, turnAskedAt = 0;
function onTurnLine(l) {
    const p = l.split(' '), T = state.turn;
    if (p[0] === 'ok') { T.child = 'registered'; return; }
    if (p[0] === 'av') { if (p[1] === '0x5532') T.avail = p[3] === '1'; return; }
    if (p[0] === 'error') { T.child = 'error'; return; }
    if (p[0] !== 'ev' || p.length < 4 || p[1] !== '0x5532' || p[2] !== '0x8001' || !/^[0-9a-f]{4,64}$/i.test(p[3])) return;
    T.rx++; const h = p[3].toLowerCase(), same = T.hex === h; T.hex = h; T.at = Date.now(); if (!same) schedule();
}
function syncTurn(on) {
    state.turn.on = on;
    if (on) { turnAskedAt = Date.now(); if (turnChild) return;
        try { turnChild = someip(TURN_SPECS, 'turn'); } catch (e) { state.turn.child = 'error'; return; }
        const c = turnChild; state.turn.child = 'starting';
        lines(c, () => turnChild === c, onTurnLine);
        c.on('error', () => { state.turn.child = 'error'; });
        c.on('exit', () => { if (turnChild === c) { turnChild = null; state.turn.child = 'off'; } });
        return; }
    const c = turnChild; turnChild = null; Object.assign(state.turn, { child: 'off', rx: 0, avail: null, hex: null, at: null });
    endChild(c);
}
let pdcChild = null, pdcAskedAt = 0;
function onPdcLine(l) {
    const p = l.split(' '), P = state.pdc;
    if (p[0] === 'ok') { P.child = 'registered'; return; }
    if (p[0] === 'av') { P.avail[p[1]] = p[3] === '1'; return; }
    if (p[0] === 'error') { P.child = 'error'; return; }
    if (p[0] !== 'ev' || p.length < 4) return;
    let b; try { b = Buffer.from(p[3], 'hex'); } catch (e) { return; }
    const v = decodePdc(p[1], p[2], b); if (!v) return;
    P.rx++; const same = P[v.key] && P[v.key].join(',') === v.gaps.join(','); P[v.key] = v.gaps; P.at = Date.now(); if (!same) schedule();
}
function syncPdc(on) {
    state.pdc.on = on;
    if (on) { pdcAskedAt = Date.now(); if (pdcChild) return;
        try { pdcChild = someip(PDC_SPECS, 'pdc'); } catch (e) { state.pdc.child = 'error'; return; }
        const c = pdcChild; state.pdc.child = 'starting';
        lines(c, () => pdcChild === c, onPdcLine);
        c.on('error', () => { state.pdc.child = 'error'; });
        c.on('exit', () => { if (pdcChild === c) { pdcChild = null; state.pdc.child = 'off'; } });
        return; }
    const c = pdcChild; pdcChild = null; Object.assign(state.pdc, { child: 'off', rx: 0, avail: {}, front: null, rear: null, left: null, right: null, at: null });
    endChild(c);
}
// the app asks again every second while it wants the position; 5 s without asking ends it
let posAskedAt = 0;
function syncPos(on) { posWanted = on; state.position.on = on; if (on) { posAskedAt = Date.now(); startPos(); } else stopPos(); }
function startChild() {
    if (child) return;
    try { child = someip(SPECS, 'main'); } catch (e) { state.error = String(e.message || e); return; }
    state.child = 'starting'; buf = ''; rec = null; pos = null;
    child.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); onLine(l.trim()); } if (buf.length > 1e6) buf = ''; });
    child.on('error', (e) => { state.error = String(e.message || e); });
    child.on('exit', (c) => { log('redline-someip exited ' + c); child = null; state.child = 'off';
        if (clients.size && !restartTimer) restartTimer = setTimeout(() => { restartTimer = null; if (clients.size) startChild(); }, 5000); });
    log('redline-someip started');
}
function stopChild() { if (!child) return; endChild(child); }
// (0.13.29, probe-6: reading these messages took 7.8 % of the app's CPU) the QR log's and ar.log's status, the big
// parts, once a second; the messages between say keep: 1 (the app keeps the last ones)
// (0.14.5, the user: the Pedal gauge lagged; 0.13.29 sent the probe's values once a second too) the probe's values go
// out in the next message (100 ms) whenever one changed; the QR log's and ar.log's status stay once a second
// (0.14.6, the user: the CPU too high) taken back: nothing sets probeChanged now, the probe's values go once a second (slow)
const SLOW_MS = 1000; let slowAt = 0, probeChanged = false;
function message(full) { const now = Date.now(), slow = !!full || now - slowAt >= SLOW_MS; if (slow) slowAt = now; const probeDirty = probeChanged; probeChanged = false; return JSON.stringify({ t: 'lead', v: VERSION, at: Date.now(), child: state.child, error: state.error, avail: state.avail, cam: state.cam, radar: state.radar, lane: state.lane, light: state.light, share: share.status(), position: state.position.on ? state.position : undefined, acc: state.acc.on ? state.acc : undefined, pdc: state.pdc.on ? state.pdc : undefined, turn: state.turn.on ? state.turn : undefined, probe: slow || probeDirty ? (probe.on ? probe.status(!slow) : undefined) : undefined, ar: slow ? (arLog.on ? arLog.status() : undefined) : undefined, power: slow ? (powerLog.on ? powerLog.status() : undefined) : undefined, capture: slow ? (navCapture.on ? navCapture.status() : undefined) : undefined, phoneCheck: slow && phoneCheck.on ? phoneCheck.status() : undefined, keep: slow ? undefined : 1 }) + '\n'; }
// the app's commands (0.5.0), one JSON line each: {t: 'cmd', share: bool, file: its nav-probe.log}
function command(l) { let c = null; try { c = JSON.parse(l); } catch (e) { return; } if (c && c.t === 'hold') { messages.hold(Number(c.ms) || 0); return; } if (c && c.t === 'reply') { messages.replyTo(c); return; } if (c && c.t === 'screenNow') { messages.screens.screenNow(c); return; } if (c && c.t === 'screensGet') { messages.screens.tell(); return; } if (c && c.t === 'lyricsGet') { messages.lyrics.ask(c); return; } if (c && c.t === 'msgLog') { messages.note('hud', c.s); return; } if (!c || c.t !== 'cmd') return;
    if (typeof c.share === 'boolean') share.sync(c.share, c);   // 0.8.0: {dir} (its two logs); 0.5.0's {file} still taken
    if (c.msg === true || messages.on) syncMsg(c.msg === true, c);
    if (typeof c.position === 'boolean') syncPos(c.position);
    if (typeof c.acc === 'boolean') syncAcc(c.acc);
    if (typeof c.pdc === 'boolean') syncPdc(c.pdc);
    if (typeof c.turn === 'boolean') syncTurn(c.turn);
    // 0.13.30 (app 1.5.69): the fields of only the features the app has on; changed while on: subscribed again
    if (Array.isArray(c.probeNeed)) { const need = c.probeNeed.filter((x) => typeof x === 'string').sort(); if (String(need) !== String(probe.need || '')) { probe.need = need; if (probe.on) { syncProbe(false); } } }
    if (typeof c.probeLog === 'boolean') { probeLogOn = c.probeLog; probe.coverLog.sync(probeLogOn); syncAccCheck(probeLogOn); }
    if (typeof c.usbMore === 'boolean') usbSet(c.usbMore);   // 0.14.14 (app 1.6.12): the centre-box USB
    if (typeof c.probe === 'boolean') syncProbe(c.probe);
    if (c.ar && typeof c.ar === 'object') syncAr(c.ar, c);
    if (c.power && typeof c.power === 'object') syncPower(c.power, c);
    if (c.navCapture && typeof c.navCapture === 'object') syncCapture(c.navCapture, c);   // 0.14.23
    if (c.phoneCheck && typeof c.phoneCheck === 'object') syncPhoneCheck(c.phoneCheck, c);   // 0.15.1
    // 0.13.22: the cover picture the app has (probe.js music: sent again only for a new one)
    if (typeof c.coverSeq === 'number') probe.coverWant = c.coverSeq;
    // 0.14.17 (app 1.6.17): the cover at 192 x 192 when the app asks (its buffer takes it); a change reads the file again
    { const n = c.coverSize === 192 ? 192 : 96; if (probe.coverArt && probe.coverArt.size !== n) { probe.coverArt.size = n; probe.coverArt.key = null; probe.coverArt.checkedAt = -Infinity; } }
    // 0.14.15 (app 1.6.13): 'steer', the steering wheel warning check (explore.js), while the app's probe log is on;
    // 0.14.16 (app 1.6.17): with it the headlight / night values (explore.js NIGHT)
    if ((typeof c.explore === 'boolean' || c.explore === 'steer') && c.explore !== exploreWanted) { if (exploreChild) { const e = exploreChild; exploreChild = null; explore.reset(); endChild(e); } exploreWanted = c.explore;
        if (exploreWanted && probe.on && !exploreChild) { explore.reset(); startExplore(); }
        else if (!exploreWanted && exploreChild) { const e = exploreChild; exploreChild = null; explore.reset(); endChild(e); } }
    if (c.mem) memory.app(c.mem, Date.now());
    if (c.appLog && typeof c.appLog === 'object') { memory.sentLog = c.appLog; memory.sentLogAt = Date.now(); } }
function schedule() { if (sendTimer || !clients.size) return; sendTimer = setTimeout(() => { sendTimer = null; const m = message(); clients.forEach((s) => { try { s.write(m); } catch (e) {} }); }, SEND_MS); }

function serve() {
    try { fs.mkdirSync(DIR); } catch (e) {}   // (systemd's RuntimeDirectory makes it; Node 8 has no recursive)
    try { fs.unlinkSync(SOCK); } catch (e) {}
    const server = net.createServer((s) => {
        clients.add(s); if (stopTimer) { clearTimeout(stopTimer); stopTimer = null; } startChild(); s.write(message(true)); { const k = messages.known(); if (k) s.write(JSON.stringify(k) + '\n'); }
        let cb = ''; s.on('error', () => {}); s.on('data', (d) => { cb += d; let i; while ((i = cb.indexOf('\n')) >= 0) { const l = cb.slice(0, i); cb = cb.slice(i + 1); command(l); } if (cb.length > 65536) cb = ''; });
        s.on('close', () => { clients.delete(s); if (!clients.size && !stopTimer) stopTimer = setTimeout(() => { stopTimer = null; if (!clients.size) { stopChild(); share.sync(false); syncPos(false); syncAcc(false); syncPdc(false); syncTurn(false); syncMsg(false); syncProbe(false); } }, IDLE_STOP_MS); });
    });
    server.listen(SOCK, () => { try { fs.chmodSync(SOCK, 0o666); } catch (e) {} log('listening ' + SOCK); });
    // 0.13.24: a line of ar.log a second while the app asks, and the log stopped 5 s after it no longer does
    setInterval(() => { const now = Date.now(); if (!arLog.on) return; if (!arLog.wanted(now)) syncAr(null); else arLog.write(now); }, 1000);
    // 0.14.13: power.log's lines once a second, the check stopped 2 minutes after the app last asked
    // 0.14.23: nav-capture.log's lines once a second, the capture stopped 5 s after the app no longer asks
    setInterval(() => { const now = Date.now(); navCap.tick(now); phoneCap.tick(now); }, 1000);
    setInterval(() => { if (!powerLog.on) return; if (!powerLog.wanted(Date.now())) syncPower(null); else powerLog.write(); }, 1000);
    setInterval(() => { if (clients.size) schedule(); if (posWanted && Date.now() - posAskedAt > 5000) syncPos(false); if (state.acc.on && Date.now() - accAskedAt > 5000) syncAcc(false); if (state.pdc.on && Date.now() - pdcAskedAt > 5000) syncPdc(false); if (state.turn.on && Date.now() - turnAskedAt > 5000) syncTurn(false); if (messages.on && Date.now() - msgAskedAt > 5000) syncMsg(false); if (probe.on && Date.now() - probeAskedAt > 5000) syncProbe(false); if (accCheck.on && Date.now() - accCheckAt > 5000) syncAccCheck(false); try { multiTick(Date.now()); } catch (e) {} }, 1000);   // a heartbeat with the counts, also when nothing comes
    const bye = () => { stopChild(); stopPos(); syncAcc(false); syncPdc(false); syncTurn(false); syncMsg(false); syncProbe(false); syncAccCheck(false); syncAr(null); syncPower(null); syncCapture(null); syncPhoneCheck(null); share.stop(); try { fs.unlinkSync(SOCK); } catch (e) {} kids.forEach((c) => { try { c.kill('SIGTERM'); } catch (e) {} }); setTimeout(() => { kids.forEach((c) => { try { c.kill('SIGKILL'); } catch (e) {} }); process.exit(0); }, 300); };
    process.on('SIGTERM', bye); process.on('SIGINT', bye);
}
if (require.main === module) serve();
module.exports = { accCheck, accSweep, syncAccCheck, usb, usbSet, usbTick, _usbEnd: usbEnd, _usbOpen: usbOpen, _setStart: (f) => { usbStart = f; }, USB_MORE, rendererState, bus, multiKnown, multiTick, multiState, multiChildren: () => multiChildren, startMultiFor, probe, kids, placeOf, memory, VERSION, syncProbe, command, message, probeText: () => share.probeText(), decodeLight, decodeRecognition, decodePosition, decodeFront, decodeGap, decodeLanes, leadOf, objectsOf, decodeWgs, decodeAcc, decodePdc, syncPdc, syncTurn, messages, mainText, onTurnLine, state, SPECS, POS_SPECS, ACC_SPECS, PDC_SPECS, TURN_SPECS };
