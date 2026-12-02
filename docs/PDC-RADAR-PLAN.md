# HUD parking radar: what is known, what is next

The user wants a parking radar on the HUD that shows the near side while reversing, with the sides too. It comes soon,
after the sound test. This page keeps what the value-check versions (Cluster Redline 1.4.29–1.4.36, lead-car helper
0.11.0–0.11.5) found on the user's car (2026-12-01, probe.txt 1–3), so the radar is built from it.

## Where the values come from

None of these are offered to the app's uid. All of them come to root, so the radar is read by the lead-car helper.

| What | Service | Field (notifier / event group) | Layout |
|---|---|---|---|
| Front | `de.bmw.dass.ParkDistanceInformation` 0x3532 v1, instance 1 | `FrontDistanceNotificationPDC2` 0x8003 / 2 | 8 × UInt8: sectors 1–4 left half, then 1–4 right half |
| Rear | same | `RearDistanceNotificationPDC2` 0x8004 / 2 | same |
| Left side | `de.bmw.infotainment.fasus.FASuS` 0xb50e v1, instance 1 | `statusDistanceSideProtectionLeft` 0x8022 / 1 | 6 × UInt8 |
| Right side | same | `statusDistanceSideProtectionRight` 0x8023 / 1 | 6 × UInt8 |
| Front / rear (again) | FASuS | `statusPDCDistanceFront2` 0x8025 / 1, `statusPDCDistanceRear2` 0x8027 / 1 | the same bytes as 0x3532 |

- The event groups are those in the car's descriptions (`"event": {"id": …, "groups": [2]}`). 0.11.1 guessed them from the id and got nothing.
- FASuS is the service the helper already reads for the ACC display (0x8002, group 2), so a single redline-someip can take all of it. Both front / rear sources carry the same bytes; FASuS alone would do.
- Not offered on that car on any instance: `de.bmw.dass.parking.PDCFunctions` 0x300e (where the app catalog puts `distanceNotificationFlankProtectionLeft / Right` and `statusFunctionActivePDC`), and `de.bmw.sensors.objects.ParkingObjects` 0x3014.

## What the bytes mean

- **cm**, as read: the rear went 100 → 90 → 122 → 129 → 133 while moving, the front 84 / 88 / 90.
- **253 (0xfd)**: nothing in range.
- **254 (0xfe)**: not measured. It came once for all sectors when PDC starts. On the sides it is the middle sectors (2–5) most of the time.
- **255**: the descriptions' default (no value).
- **Front / rear sectors:** 1 is the corner and 4 the middle. The left and right halves' sector 4 read the same 122, the same object.
- **Sides:** 6 sectors. Only 1 and 6 had values in the recording (left 84 / 100, right 66 / 70, also 81, 114). Probably 1 is the front end and 6 the rear end: **to confirm** against the car's own PDC screen.

Examples from the probe:

- rear `64 fd fd 7a | 5a fd fd 7a`
- front `5a fd fd fd fd fd fd fd`
- left `54 fe fe fe fe 64`
- right `42 fe fe fe fe 46`

## The radar (mock-ups shown to the user, agreed in outline)

- **Shape:** the car seen from above (door-alert.js's top view), with fans of 8 sectors at the front and the rear and 6 bars on each side.
- **Bands:** each sector has 3 bands, the near one lit when close. ≤150 cm green, ≤80 orange, ≤40 red. 253 / 254 stay dark.
- **Readout:** the nearest distance in cm under the car, in its colour. "R" in a corner in reverse.
- **When it shows (agreed, 1.4.45):** from R; kept while parking back and forth; ends in P, above 10 km/h for 3 s, or 5 s with nothing within 150 cm (out of R).
- **Placing:** a HUD feature like the weather badge: Basic → HUD lamps → on / off, and its own Position / size part (HUD features).
- **Already on the QR log screen:** the 주차 센서 line, which decodes front and rear as `30 40 - - | 50 - - 10`. Still to do there: show 253 / 254 as `-`.

## Built (Cluster Redline 1.4.45, helper 0.11.8)

- Helper: `PDC_SPECS` (0x3532 group 2 front / rear, FASuS group 1 sides), `{pdc: true}` command, `pdc: {front, rear, left, right, at}` on the socket.
- App: `pdc-radar.js` (when it shows), `pdc-draw.js` (the bumper-following picture the user chose: corner sectors round the car's corners), `pdc-overlay.js`, `display-config` `pdcRect` (the HUD's middle, 240 × 264), Basic → HUD lamps → Parking radar, HUD features → Parking radar.
- While it shows, the HUD parts under it are hidden (worker `controller.pdcAvoid`; `hud-compose.js` leaves out the layout / navigation / turn parts under it).
- Checked on the car (2026-12-02, the user): left and right are right (one corner near a wall lights that corner), and the sides' order (sector 1 at the front).

## To do

1. **Helper:** read the four FASuS fields (or 0x3532 plus FASuS side) all the time while the app asks for the radar, not only during the probe. Decode them as above and send `pdc: {front: [8], rear: [8], left: [6], right: [6], at}` on the socket.
2. **App:**
   - `pdc-radar.js`: decide when it shows, from the gear, the speed and the nearest distance.
   - `pdc-draw.js`: the picture, from the mock-up `tools/mockups/pdc-radar.js` (front / rear fans, side bars).
   - A HUD overlay with its own Position / size.
   - Its screen under HUD lamps.
   - Helper version requirement raised, so it comes with the app (store.test checks this).
3. **Check on the car:** the side sectors' order and when the middle sectors read; whether R comes from the gear the app already reads.
