# Recorded road scenes

The cut-in and pedestrian / cyclist rules (`apps/cluster_redline/road-alerts.js`) are replayed on every scene here by
`tests/cluster_redline/road-scenes.test.js`, so a change to them is checked on all the recordings so far, not only on
the latest.

- `scenes.jsonl.gz`: one clip a line, from the car's `road-alerts.log` (QR log collection → Warning recording: a warning's
  5 s before and 3 s after, or Save a miss's last 20 s). Only what the rules read is kept: each frame's time (ms from the
  warning / the press), our speed (km/h), the front camera's objects `[id, type, x m ahead, y m left]` and lane lines
  `[y, angle]`. The log has no position; the traffic light, ACC, turn signal and compass values are left out.
- `labels.json`: what each clip was. `right`: a real warning, it must still come; `wrong`: it must not; `quiet`: saved by
  hand for something else, nothing must warn; `unsure` / `unknown`: reported only. `by` says who judged it (the driver,
  or a reading of the replay not yet confirmed by the driver).

Adding a new log: `python3 tools/road-scenes-add.py road-alerts.log`, then set the new clips' labels, then
`SCENES_VERBOSE=1 node tests/cluster_redline/road-scenes.test.js`.

Kept so far: 2026-12-01 (18 clips: 4 cut-ins, 6 pedestrians, 8 saved by hand). The 2026-11-27 / 28 recordings (32
scenes, 37 warnings) that 1.3.100 and 1.3.106 were worked out on were not kept; send them again to add them.
