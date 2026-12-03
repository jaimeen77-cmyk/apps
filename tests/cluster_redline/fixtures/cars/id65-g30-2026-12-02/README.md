# Another user's car: ID6.5 5 Series with an ID7 head unit (2026-12-02)

services.txt and probe.txt from QR log collection (lead-car helper 0.11.7), sent by the user for a friend's car.
No position or VIN values are in them.

What they show:

- **Weather**: `environmentalconditions.Weather` 0xd028 is described but **not offered** on any instance (probe
  `offered: false`, no value). The front camera does not send it, so the HUD weather cannot show on this car.
  `BlockageAndWeatherFrontCameraMain` 0xd103 (event 0x8001) is described too: not probed yet.
- **Turn signals**: `de.bmw.body.Light` is offered, but `StatusFunctionsIndicators` / `StatusFunctionsIndicators2`
  (what the app reads) never came. Two other fields changed with the indicators:
  - `IndicatorSteeringColumn` 0x8005 (group 5): `01`, `02`, `04`, `08`, `00`, the same numbers as the app's
    controlIndicateDirection (1 / 3 left, 2 / 4 right, 8 both, 0 off). It is in the apps' descriptions (services.txt),
    so the app can read it.
  - `Indicators` 0x8001 (group 1), root only: 5 bytes, e.g. `01 01 02 00 01`, `01 02 01 00 02`, `01 03 02 00 01`; the
    second byte looks like 1 left, 2 right, 3 both. To be confirmed.
- **Confirmed with probe-turns.txt** (redline-lead 0.11.9, the turn signal changes in order; left, right, a left tap,
  the hazards): the stalk's `04` / `08` are left (tap / latched), `01` / `02` right; Indicators' second byte 1 left,
  2 right, 3 hazards (the stalk unchanged), third byte the flash (02 at the start, then 00 / 01). BlockageAndWeatherFront-
  CameraMain 0xd103 is not offered either: no weather on this car.
- **Park distance**: front / rear (0x3532 group 2) and sides (FASuS 0x8022 / 0x8023) all came, as on the user's car:
  the parking radar should work there.
