# redline-lead (Cluster Redline lead-car helper)

The car ahead for Cluster Redline's HUD headway badge on cars whose head unit keeps the driving assistant's SOME/IP
services from apps. On the user's car (2026-11-26) Cluster Redline's uid saw the radar's `GapVehicleAhead`, the Drive
assist view's sources and the front camera's `ObjectRecognitionFrontCamera2` all "not offered", while a root process
received the camera's object list (0xF139, events 0x8001 / 0x8002) and `GapVehicleAhead` (0x3539).

- `redline-someip` (src/, MIT, our own): a minimal vsomeip client. It requests the services, subscribes the eventgroups
  and prints each notification as `ev 0xSVC 0xEVT HEX`. Read only: no requests, no field writes. Built by `build.sh`
  in Ubuntu 18.04 (the unit's gcc 7.5 / glibc 2.27) against a stub of the unit's libvsomeip3 3.1.34 and checked with
  idrive-apps' `abi.py` (glibc <= 2.27, libstdc++ <= 6.0.24, only symbols the unit's library exports).
- `redline-lead.js` (root, systemd): runs it while a client is connected, decodes the payloads (big endian; the
  catalog's layouts as BimmerVision's published schema lists them, the length fields checked against them) and
  serves `/run/redline-lead/lead.sock` (0666, JSON lines). The car followed: the nearest vehicle the camera puts in our
  lane (driving-tube mapping 1), metres as sent.
- 0.2.0: also the lane lines for Cluster Redline 1.3.77's HUD Lane lines: `LaneBoundaries` (0xD024, eventgroup 3,
  event 0x8003, 1193 bytes; open to root at about 16 Hz on the user's car). Sent as `lane: {rx, at, data: {width,
  visibility, lines: [{y, type, color, existence, ...}]}}`; y: metres to the left of the car's axis.

Test by hand on the unit (root): `/var/opt/redline-lead/current/redline-someip 0xf139:1:2:1:0x8001,0x8002`
- 0.3.0: also every object the camera measures, not only the car followed: `cam.objects` = [{id, type (0 pedestrian,
  1 cyclist, 2 motorbike, 3 car, 4 truck / bus / van, 5 other, 6 unknown), x (m ahead), y (m left), tube (1 our lane,
  2 / 4 beside), mv, lat}], nearest first. For Cluster Redline's pedestrian / cyclist and cut-in warnings and the road
  users around. `log-objects.js [seconds] [file]` records them from the socket (default 20 s to
  `/var/opt/public/redline-objects.log`), to see how they come while driving.
- 0.4.0 had scene clips (clips.js) and `log-objects.js`; **0.5.0 removes them** (the user's clean-up: the warnings'
  criteria are set from the clips already taken).
- 0.5.0: `share.js` gives Cluster Redline's `nav-probe.log` to a phone, read only, while the app's "Download by QR"
  is on (`{t: 'cmd', share: true, file}` on the socket; only `/var/opt/public/oap/oap_<n>/data/nav-probe.log` can be
  given). A page on port 18889 (0.10.1; 18885 until then, taken by another app on a user's car; 18884 is the GIF player's own, for Cluster Redline's GIFs) and one firewall rule of its own (tag `redline-lead-share`, private senders, any
  interface: the car's own Wi-Fi or one it joined), both gone when the app stops asking or leaves.
- 0.6.0: the car's GPS position for Cluster Redline's Position check (and the speed camera warnings to come), while
  the app asks for it (`{t: 'cmd', position: true}` each second; 5 s without it and it stops). A second
  redline-someip subscribes `0xfb0c:128:4:1:0x8001:f` (Positioning.currentLocation, map matched) and
  `0xfb0c:128:4:4:0x8004:f` (rawPositionData, GNSS); `decodeWgs` finds the Wgs84Coordinate3D {coordinatesValid,
  heightValid, longitude double, latitude double} in each. Sent on the socket as `position: {on, child, rx, avail, map,
  raw}`; never written to a file or the log. Checked on the user's car (2026-11-28): Positioning is offered on instance
  128 to uid 0 (the app's uid gets nothing); NavigationStatus and PositioningCAN are not offered on any instance.
  Test by hand: `sleep 20 | /var/opt/redline-lead/current/redline-someip 0xfb0c:128:4:1:0x8001:f`
- 0.7.0: whether the cruise control (ACC) shows on the cluster, while Cluster Redline asks (`{t: 'cmd', acc: true}`
  each second; 5 s without it and it stops), so the app can give the cluster back to the car's own ACC display. A third
  redline-someip subscribes `0xb50e:1:1:2:0x8002:f` (FASuS displayDriverAssistenceSystemLongitudinalGuidance: crc,
  alive, chl, displayXCC u16, activeFunction...). On the user's car (2026-11-28, instance 1): bytes 3-5 `00 00 00` with
  ACC off, `13 00 20` with it on; `decodeAcc` reads on when any of them is not 0. Sent as `acc: {on, child, rx, avail,
  value: {on, xcc, active, at}}`.
- 0.8.0: `share.js` gives both of Cluster Redline's logs from its data folder (`{t: 'cmd', share: true, dir}`; 0.5.0's
  `{file}` still taken): `nav-probe.log` and `road-alerts.log` (the cut-in / pedestrian warning recording), each with its
  older `.1` part first, and both together as `redline-logs.tar.gz`. Only those two names in an
  `/var/opt/public/oap/oap_<n>/data` folder; a symlink is never followed (the app's folder is the app's to write, the
  helper reads as root).
- 0.8.1: the shared folder's path is tidied (a trailing slash, `..`) and its real place (symlinks resolved) checked and
  then used; a refused folder is reported with its path (`folder not allowed: ...`), which the app shows. On the user's
  car the 0.8.0 page did not open.
- 0.9.0: `services.js` gives `services.txt` on the QR page (and in `redline-logs.tar.gz`): every SOME/IP interface
  description the head unit keeps for its apps (`/var/opt/public/oap/oap_<n>/someipInterfaces/*.json`), one line an
  interface (name, service id, version, the apps that have it) with its events, fields and methods by name. Read only:
  plain files (no symlink followed), at most 2 MB each and 4000 files; nothing is subscribed, asked or written. To find
  what else the car offers (new root features).
- 0.9.1: the service list made for the phone is dropped when the page closes (not kept in memory).
- 0.10.1: the QR log page on port 18889 (on a user's car another app answered on 18885 with "Invalid link").
- 0.11.0: `probe.js`, a value check for Cluster Redline 1.4.29 (the HUD parking radar to come, and the weather):
  while the app asks (`{t: 'cmd', probe: true}` each second, while QR log collection or the warning recording is on;
  5 s without it and it stops) one more redline-someip subscribes `RecognitionWeather` (0xd028),
  `RearDistanceNotificationPDC2` / `FrontDistanceNotificationPDC2` (0x3532) and `statusFunctionActivePDC` / `distanceNotificationFlankProtectionLeft` / `Right` (0x300e, the sides) on
  instance 1. Their numbers (service id, major, the field's notifier and event group) come from the car's interface
  descriptions (the files services.js reads); a field not found there is listed in `probe.missing` with its
  description's shape. Sent as `probe: {on, child, avail, values: {field: {n, hex, at}}, missing, specs}`, the payloads
  raw (hex, at most 64 bytes). Read only: nothing is sent to the car.
- 0.11.1: on the user's car the weather came this way, the park distance not (PDC on, beeping). `probe.txt` on the QR
  page (and in the archive) has the subscriptions, whether each service is offered, every event that came (asked for
  or not), redline-someip's lines and the car's descriptions of the interfaces. A second redline-someip asks for the
  services on any instance (0xffff, availability only); a service offered elsewhere than instance 1 is subscribed there.
- 0.13.14: economy.log on the QR log page (app 1.5.41, the Fuel economy check's values, one line a second while it is on);
- 0.13.15: the probe reads the wipers (Wiper.wiper, each wipe counted, for the app's HUD rain badge) and the trip computer's bcDataAll (app 1.5.42);
- 0.13.25: the AR log's state in probe.txt (subscriptions, values received, lines written; app 1.5.61);
- 0.13.26: the dong name in Positioning.currentLocation sent with the position (`placeOf`; app 1.5.62, the AR navigation without guidance);
- 0.13.27: the wheel angle (root SteeringAngle) to the app while its AR navigation layout shows (`status().wheel`), ar.log only when the app's AR log is on (app 1.5.63; the app's own read had no value);
- 0.14.8: probe.txt shows the app's frame by part, in each sample and over the minute (app 1.5.97, B-0: where the frame goes without a repaint).
- 0.14.10: 0.14.8 again (app 1.5.101; app 1.5.100 did not start on the car, it and 0.14.9 taken back).
- 0.14.11: probe.txt ends with cluster-render's version, its status file (the loss guard's strikes and quarantines) and its local settings (app 1.5.102).
- 0.14.13: power.log, the power-off value check: Lifecycle and VehicleCondition as root, Comfort's carOn (its socket, get only) and the app's engine, gear and displays, each change with its time, kept 2 minutes after the app last asks (app 1.5.110).
- 0.14.14: the centre-box USB (app 1.6.12): with the app's music setting on, the media player's USB instances 3, 33 and 34 are read too; the first with a song stays, the others end, and it is remembered in /var/opt/redline-lead/usb-instance.json, so the next start opens only it (three sessions of 5 min or more with no song there forget it).
- 0.14.15: the steering wheel warning check (app 1.6.13): while the app's probe log is on the explore subscribes only the driving assistant's interfaces (HMIControlAD, the assisted driving view, FASuS's assistant displays, the driver model, anything named hands-on / take-over / steering wheel LED) and keeps their changes in order in probe.txt, busy bytes masked.
- 0.14.16: the headlight / night check (app 1.6.17): with the steering wheel check, the low beam (Light.LowBeam), the exterior light switch, the light sensor's brightness (StatusBrightnessEnvironment / statusBrightnessPrefield) and the map's day / night (dayNightMode) are subscribed too, read only, and each change is kept in order in probe.txt, to find which one says it is dark.
- 0.14.23: nav-capture.log (app 1.6.35): every field and event of the navigation, phone projection (CarPlay, Android Auto) and display services, subscribed only while the app's switch on the QR log page is on, each change written as raw hex with the text found in it; nothing named for the position, destination, addresses or contacts is subscribed. To see whether the phone's guidance passes a speed limit or camera to the car.
- 0.14.24: nav-capture.log (app 1.6.36): each service also asked on any instance; one the car offers only on another instance (Android Auto, Guidance on 128 rather than 1) is subscribed there, each move a line ("instance 0xfb1a 1 -> 128")
- 0.14.26: the seat belt / seat occupancy value check (app 1.6.40): with the probe log on, every belt and seat occupancy member found in the catalog (CDS2.statusBeltContacts2, BeltContactSeatOccupancy, ...) is subscribed first in the explore, each change kept in order in probe.txt's *seat belt / seat occupancy changes*.
- 0.14.29: nav-capture.log without place names or coordinates in the raw values (app 1.6.62): a member that carries the turn, the road or the route is written only as changed, with its size, and so is any other value with Korean words or a pair of coordinates in Korea in it. The app adds the turn's shape and angle itself. It keeps five parts of 2 MB (.1 to .4), and the phone's page lists every part of every log as its own download.
- 0.14.28: nav-capture.log back (app 1.6.61), to see whether the car gives its speed cameras to apps, with its own navigation guiding and without: services named for cameras or the map's ADAS data are subscribed first and the phone's last, and the app's own lines (who guides, the route events, the car's HUD views, the public list's camera ahead) go into the same file. Read only; no position, destination, address or contact.
- 0.14.27: two more phone pages (setup.js, app 1.6.43), each only while the app's own screen is open: `/setup` (the app's settings as a file, and one sent back; the app checks it and asks before using it) and `/report` (one zip: the app's report.txt and road-alerts.log).
- 0.14.25: nav-capture.log taken out again (app 1.6.37): Android Auto sent the next turn, which the app already reads, and no speed limit or camera; the app's Delete logs removes a nav-capture.log left behind
- 0.14.22: only the known music sources read (USB, CarPlay, Android Auto; app 1.6.28): no other one is opened, neither when nothing plays nor when the HMI's song changes, unless the app's centre-box USB setting is on.
- 0.14.21: the known music sources (USB, CarPlay, Android Auto, and any found with a song) always read again, as before 0.14.19, so a switch is instant (app 1.6.27); the other sources are looked at 3 at a time, 8 s each, once nothing has played for 3 s (0.14.19/0.14.20 started them all at once and took over 10 s on a busy head unit); a new cover's pixels sent at once in the next message, not only in the once-a-second one.
- 0.14.20: a new music source looked for once the kept one is quiet for 3 s (was 20 s; app 1.6.26): the HMI's song, the other trigger, never comes on this car.
- 0.14.19: only the music source playing is read (app 1.6.25): the media player's known sources (USB, CarPlay, Android Auto) are all started at the probe's start and when the HMI's song changes elsewhere, and 10 s later only the one with the song stays; the kept source quiet for 20 s looks at the others once. One or two redline-someip for the music instead of three or more.
- 0.14.17: the music cover at 192 x 192 (was 96) when the app asks for it (`coverSize: 192`, app 1.6.17, the cluster's Music layout filled with the cover); an older app keeps 96.
- 0.14.12: 0.14.9's probe lines again: a repaint by stage and the drawing's V8 status (app 1.5.104).
- 0.14.7: probe.txt shows what made the displays repaint (what in the frame changed), in each sample and over the minute (app 1.5.96; the user: the CPU while driving).
- 0.14.6: the probe's values once a second again, as 0.13.29 (app 1.5.91; the user: the CPU too high).
- 0.14.5: the probe's values (accelerator pedal, recuperation, injected fuel, music, weather) go to the app as soon as one
  changes, within 100 ms, instead of once a second (0.13.29); the cover pictures and the QR log status stay once a second (app 1.5.88).
- 0.14.4: probe.txt names the functions the app keeps V8 from optimizing (app 1.5.86: the outputs' tick, optimized 23 times and thrown away 22 times in 8 minutes in probe-9).
- 0.14.3: probe.txt lists the functions V8 optimized again and again (app 1.5.85, opt-watch.js), and each 10 s sample those optimized in it (probe-8: with the memory reducer and code flushing off, still a compile of 20-48 MB every 30-60 s).
- 0.14.2: probe.txt says which V8 flags the app set to keep its compiled code (app 1.5.84; probe-7: each CPU jump was V8 compiling again, 22-47 MB of compiler memory, after its code was thrown away).
- 0.14.1: each 10 s probe sample shows V8's memory outside its heap (the optimizing compiler's and the parser's zones, the highest of the app's reports) and its compiled code, and when the busiest other thread started after the app (V8's helper threads at 0 s, libuv's pool at its first job) (probe-6: the jumps every ~30 s on one thread beside the JS one, without a major collection).
- 0.14.0: the readers share redline-someip processes (bus.js): one for the main ones (the car ahead, position, ACC, parking radar, turn signal, probe, AR log), one more for each media player instance (redline-someip's lines carry no instance), started at once, the any-instance look (no longer for the media player) sharing one of theirs, the explore apart: 4 in all; a reader added restarts the process it joins once, a reader gone does not (probe-5: 10 processes, 67 MB and 70 threads; the user: 18 down to 9 made the CPU and the memory better and the app closed less often). Also each 10 s probe sample shows the app's thread count and its busiest other thread (id, % of a core), and the app's V8 collections (minor and major, CPU and how many a second) as parts (probe-4: the jumps in the threads beside the JS one, with the app 20-40 MB bigger for a moment).
- 0.13.43: each 10 s probe sample shows the app's JS thread apart from its other threads (V8's collector, libuv's pool), so 'the rest' is told apart; only the media player's instances counted as not listened to (probe-3: 23 with other services').
- 0.13.42: the media player's instances known to carry a song (USB on 2, CarPlay on 10, Android Auto on 41) are listened to from the start, the other seven not (no scan of all ten); those only when the HMI's song changes and no kept instance's with it (Bluetooth, ...), and one found with a song is kept from then on; no rescan for a quiet player (the user: 8 redline-someip with USB and with Android Auto alike).
- 0.13.41: the media player's instances are listened to again when the HMI's own song (HmiMediaState playerMetadata) changes and no kept instance's song changed with it (another source), at most once a minute; the 20 s quiet rule only once a playing state was ever seen (the user's probe: 'playing no' with the music on, the instances listened to again every 5 minutes).
- 0.13.40: probe.txt shows the app's car signal handlers: in each 10 s sample (CPU, how many a second) and by interface over the last minute (app 1.5.78).
- 0.13.39: after the media player's instances are let go, none listened to again for 5 minutes (with nothing seen playing, 0.13.38 started them again the next second); probe.txt's redline-someip line shows the helper's version and its media player readers.
- 0.13.38: the media player's instances (music) listened to for a minute; then only those with a song keep their redline-someip, the others end and come back when nothing plays for 20 s (at most every 5 min). The user's probe: the car offers all ten, 10 of 17 redline-someip (67 MB, 70 threads).
- 0.13.37: each 10 s probe sample shows the app's repaints a second next to the paint's CPU (app 1.5.75 measures its parts in CPU time, not clock time); every redline-someip on the head unit listed at the top of probe.txt (parent, threads, memory, CPU); the ones it starts ended when it exits and killed if SIGTERM does not end them.
- 0.13.36: probe.txt lists which redline-someip readers run (the user's System Monitor still showed 16 with 0.13.35), so the next probe says whether the car offers all ten media player instances; and each 10 s memory sample ends with the app's CPU by part (frame, menu, helper) for those 10 s.
- 0.13.35: the media player's other instances (music) get their own redline-someip only once the car says it offers that instance; before, ten started at once with the music on, offered or not (the user's System Monitor: 16 redline-someip).
- 0.13.34: probe.txt shows the app's CPU split by part (the app's own measurement: its frame, the helper's messages, the settings screen, and the rest) and by thread (`/proc/<pid>/task`), with the probe log on (app 1.5.73).
- 0.13.33: the same as 0.13.31, back with app 1.5.72 (the 1.5.71 rollback undone).
- 0.13.31: the probe's economy group subscribes only the four fields the Pedal / Fuel economy gauges read (AngleAcceleratorPedal, statusPowerRelativRecuperation, statusInjectionVolume, statusBordcomputerAverage); InformationVehicleDrive (ten a second) and the rest of the old Fuel economy check's fields no longer (app 1.5.70).
- 0.13.30: the probe subscribes only the fields of the app's features that are on (`probeNeed`: weather, pdc, music, eco); probe.txt holds only the app's CPU and memory, and only while the probe log is on (`probeLog`, app 1.5.69).
- 0.13.29: the QR log's and ar.log's status (the big parts of the message) once a second; the messages between carry `keep: 1` and the app keeps the last ones (probe-6: reading the messages took 7.8 % of the app's CPU).
- 0.13.28: the wheel to the app in its own small line (`{t: 'wheel'}`), when it moved 1 ° or a second passed, at most every 80 ms: the app no longer parses the whole message ten times a second (app 1.5.64, the user's probe-4);
- 0.13.24: ar.log on the QR log page (app 1.5.60, the AR turn check): written by the helper as root in the app's data folder, a line a second while the app asks: the app's guidance, arrow, yaw rate, wheel angle and heading, and the car's SteeringAngle and yaw rate raw, the map-matched location (Positioning.currentLocation, instance 128) and the projected guidance's current road when they change, with the text found in them (ar-log.js);
- 0.13.23: USB song covers (JPEG) read too (jpeg.js, baseline), and the song's time (currentItemTime: position and length in ms) for the Music layout's line (app 1.5.55); the music services no longer written to probe.txt (MUSIC_LOG).
- 0.13.22: the song now for the app's Music layout and line (probe.js songOf, the playing source first), its PNG cover made small (png.js) and sent once for each new one (the app's coverSeq).
- 0.13.21: probe.txt reads the media player's item (title, artist, album, cover file) and gives each cover file's size, kind and pixel size (only under /var/cache/projectedmodes and /mnt/share/ent/covers).
- 0.13.20: the media player's item and state also on each source's instance (USB, Bluetooth, CarPlay, Android Auto and more), one more redline-someip each while the probe runs; probe.txt lists them as `field@instance`.
- 0.13.19: 0.13.18 did not start on the car's Node 8 (a regex `\p{L}` in probe.js): letter ranges instead.
- 0.13.18: the probe also reads what is playing (HmiMediaState playerMetadata / trackProgress, MediaPlayer currentItemMetadata, TunerFmAmDab currentStationFmDab) and writes each change in order, with the text found in it, into probe.txt (app 1.5.50, music on the HUD).
- 0.13.17: the probe also reads KombiIF statusBordcomputerAverage (the trip average) and CDS2 statusInjectionVolume (the injected fuel) for the Fuel economy check (app 1.5.45); each field's numbers come from the first app folder whose description has that field.
- 0.13.16: the probe also reads ConsumptionHistory2, Range, VehicleInformation, KombiIF statusRangeTankStatus and Powertrain InformationVehicleDrive for the Fuel economy check (app 1.5.43);
  the probe also reads the fuel economy fields (ResetLogic, Efficiencytainment / 2, AcceleratorPedal) as root while the app asks;
  the explore also finds the wipers and rain members and writes their changes in order into probe.txt (app's Wiper check).
- 0.13.13: the app's memory map (/proc/<pid>/smaps, read only, once a minute) by kind, and the app's own profiles (app
  1.5.28): the JS heap by the line that allocated it, the CPU by function, what it keeps on purpose.
- 0.13.12: nav-probe.log is no longer listed on the QR log page (app 1.5.22 no longer records it).
- 0.13.11: the app's CPU (% of one core) and the head unit's (all cores) every 10 s, and the longest stop of the app's
  event loop (app 1.5.18), beside its memory and before each restart.
- 0.13.10: the canvases the app made every 30 s (MB, how many, the biggest makers) and whether its JS heap's new space was
  capped (app 1.5.15).
- 0.13.9: the system journal's lines about the app (its id and user, killing / memory / watchdog / restart) and the app's JS heap by space with its Node version (sent by Cluster Redline 1.5.13), in probe.txt. Read only.
- 0.13.8: what the app's memory cgroup holds (memory.stat: processes, file cache, RAM disk / shared) and the RAM disk /tmp's use and biggest entries (df, du), in probe.txt (the user's car: the cgroup at 842 MB with only 235 MB of processes in it). Read only.
- 0.13.7: who uses the app's memory cgroup (`/oap.slice/nodejs.slice` on the user's car: every OAP Node app shares it, 1000 MB, found full with 316785 failed allocations): each process with its resident size and its app (package.json above its working folder, else its command line), in probe.txt. Read only.
- 0.13.6: the explore (the car's whole catalog read, ~160 subscriptions, some 50-100 a second: the turn signal, parking and brake checks) runs only when the app asks for it (`{explore: true}`), no longer with every QR log collection (the user: the app closed as the QR screen opened; its load fell on the SOME/IP the app uses).
- 0.13.5: the app's memory cgroup (limit, now, highest, out-of-memory kills) and the kernel's out-of-memory lines (dmesg) in probe.txt, read only; and the app reads its own log and sends it with its command (Cluster Redline 1.5.10: its id as installed can differ from `cluster_redline`, so 0.13.3-0.13.4 read an old file); probe.txt also lists the folder's .log files (a link named, not read).
- 0.13.4: the app's log in probe.txt also lists the files found, how the app started and ended each time (exit codes, signals, the app's blocked moments, written by Cluster Redline 1.5.9) and the last 25 lines (the user's restarts had no error in the log).
- 0.13.3: the app's own log in probe.txt (Cluster Redline 1.5.8; the app closed again with its memory fine): the kit writes an uncaught error to `<data>/<id>.log` (`FATAL uncaught: <stack>`) before the app exits; probe.txt shows the crashes in full and the last 30 errors / warnings. Read only, the app's data folder only, the end of each file.
- 0.13.2: memory (Cluster Redline 1.5.7; the user: how much memory does the app use, and what was it when it closed?): the app sends its own memory with its command every second; `memory.js` keeps a sample every 10 s for an hour (the app's, the helper's, the head unit's free memory, the app's resident size from /proc), the highest values and each restart of the app's process with its last report. At the top of probe.txt. Read only.
- 0.13.1: brake value check (Cluster Redline 1.5.0; the user: is the car braking while ACC drives?): while the probe runs, the light module's exterior lamps (`LampExterior` / `LampExterior2`) and the stability control's `StabilizationManagement` (`statusBrakingDriver`) are subscribed with the explore, and probe.txt lists their changes in order with the bytes that change all the time (counters, checksums) shown as `..`, plus each byte's values. Read only.
- 0.13.0: GIFs from a phone for Cluster Redline's My GIFs (`gifs.js`): the page has two tabs (Logs, My GIFs); while the
  app's My GIFs QR screen is open (`{gif: true}`, 30 minutes) the phone uploads GIFs (GIF87a / GIF89a only, at most
  6 MB and 640 x 360, 30 files and 60 MB in all) into the app's data folder `phone-gifs/` (owned like that folder),
  sees them with a preview and deletes them. The logs are served only while QR log collection is on (`{logs: false}`).
- 0.12.1: probe.txt starts with the helper's own subscriptions: whether the car offers each (front camera objects,
  lanes, radar, traffic light camera), how many came and the last one's age, and the position / ACC / parking radar /
  turn signal requests (counts and ages only, no position), to tell from one file what works on another car.
- 0.12.0: the light module's Indicators (Light 0x5532 group 1, 0x8001) while the app asks (`{turn: true}`), sent as
  `turn: {hex, at, rx}`: Cluster Redline 1.4.50 shows the turn signals and the hazards from it on cars whose indicator
  fields send the app nothing (another user's ID6.5 5 Series with an ID7 head unit; second byte 1 left, 2 right, 3 both).
- 0.11.9: a value check for another user's ID6.5 5 Series with an ID7 head unit (no Weather 0xd028, turn signals not in
  StatusFunctionsIndicators): the probe's explore also subscribes the front camera's other weather service
  (BlockageAndWeatherFrontCameraMain 0xd103, any interface named weather / blockage) and writes the turn signal members'
  changes in order to probe.txt (time, member, bytes), to match the stalk's bits to Indicators' direction byte.
- 0.11.8: the parking radar for Cluster Redline 1.4.45: while the app asks (`{pdc: true}`, every second; 5 s without
  it ends it) one more redline-someip reads ParkDistanceInformation (0x3532 group 2: 0x8003 front, 0x8004 rear) and
  FASuS's side protection (0xb50e group 1: 0x8022 left, 0x8023 right) and sends `pdc: {front, rear, left, right, at}` (cm).
- 0.11.7: the explore also looks for the turn signal (another user's G60: de.bmw.body.Light offered, its indicator
  fields silent): the light module by name and any member named indicator / blink / turn signal / direction indicator /
  hazard, subscribed first (a large interface only its matching members); 32 interfaces and 160 subscriptions at most.
- 0.11.6: the probe also reads FASuS's side protection (`statusDistanceSideProtectionLeft` / `Right`, 0xb50e
  0x8022 / 0x8023, event group 1) for Cluster Redline 1.4.42's warning recording (the cut-in warnings). The apps'
  FASuS descriptions do not have these fields, so their numbers come from `KNOWN` in probe.js (the car's catalog as the
  explore found it); a description that has them wins.
- 0.11.3: `explore.js`, to find the side distances (PDCFunctions not offered on the user's car, its PDC showing side
  alarms): while the probe runs, the parking interfaces of the car's catalog (`/etc/oap/someip/someip-interfaces.json`)
  and of the apps' descriptions, by name or member, are subscribed read only on their instances (at most 16 interfaces,
  96 subscriptions, a third redline-someip); probe.txt lists them and every value that came, the different ones counted.
- 0.11.2: the event group read from the descriptions' `"groups"` (`{"event": {"id": 32772, "groups": [2]}}` on the user's
  car); 0.11.1 took the id's low part and asked for the park distance in the wrong group.
- 0.15.4: a message's emoji and picture, as the phone app 1.2 sends them, checked and passed on (app 1.6.71); a message may be 512 KB.
- 0.15.5: carries the phone app 1.3 (KakaoTalk's own emoji).
- 0.15.6: carries the phone app 1.4 and hands the calendar's next days from it to the app (nothing of it kept or logged here).
- 0.15.25: the phone app 1.20 (app 1.6.116): its Decorate tab has the phone's battery among the readouts. The helper is otherwise 0.15.24.
- 0.15.33: the phone app 1.27 (app 1.7.10): KakaoTalk, texts and calls each with its own switch in the list. The helper is otherwise 0.15.32.
- 0.15.47: the phone app 1.41 (app 1.7.29): the whole layout of the bar and the circle alert as one. The helper is otherwise 0.15.46.
- 0.15.50: the lyrics' site asked over the phone's own internet (app 1.7.38, `lyrics-way.js`); the phone app 1.44.
- 0.15.49: the public speed camera list's CSV, uploaded the same way (app 1.7.32, `cams.js`), kept as `pub-cams.bin`; the QR page for an iPhone; the phone app 1.43.
- 0.15.48: the phone app 1.42 (app 1.7.31): the registered car found again at another address. The helper is otherwise 0.15.47.
- 0.15.46: the phone app 1.40 (app 1.7.27): the gear as a readout, nixie digits on Readouts only. The helper is otherwise 0.15.45.
- 0.15.45: the phone app 1.39 (app 1.7.26): the features' settings kept per screen. The helper is otherwise 0.15.44.
- 0.15.44: up to eight screens saved on the phone instead of six; the phone app 1.38 (app 1.7.25).
- 0.15.43: the phone app 1.37 (app 1.7.24): a saved screen copied from the list. The helper is otherwise 0.15.42.
- 0.15.42: the phone's battery is told again to an app that connects later, and comes also with the phone's low-battery news off (phone app 1.36, app 1.7.23).
- 0.15.41: the phone app 1.35 (app 1.7.22): a saved screen held down is deleted. The helper is otherwise 0.15.40.
- 0.15.40: the phone app 1.34 (app 1.7.20): its words only. The helper is otherwise 0.15.39.
- 0.15.39: the phone app 1.33 (app 1.7.19): the sizes in sight. The helper is otherwise 0.15.38.
- 0.15.38: the phone app 1.32 (app 1.7.16): `now` also says whether the car is a diesel (`diesel`), for its DPF items.
- 0.15.37: the phone app 1.31 (app 1.7.15): the Pedal gauge's size. The helper is otherwise 0.15.36.
- 0.15.36: the phone app 1.30 (app 1.7.13): no HUD layout can be chosen. The helper is otherwise 0.15.35.
- 0.15.35: the phone app 1.29 (app 1.7.12): more under 배치: the display turned with a button, several parts moved together, width and height alone, the alerts' border each for itself. The helper is otherwise 0.15.34.
- 0.15.34: the phone app 1.28 (app 1.7.11): the features by kind, the engine warm-up in the danger alerts' one place. The helper is otherwise 0.15.33.
- 0.15.32: a shared HUD screen from a phone without the app (app 1.7.8, `screen-in.js`): `/screen` opens only while the car's screen asks (`screen: true`); the phone reads the picture's QR by itself (`jsqr.js`, jsQR 1.4.0, Apache-2.0, `LICENSE-jsQR.txt`) and sends the code alone, kept as `screen-in.txt` in the app's data folder. The phone app 1.26.
- 0.15.31: the phone app 1.25 (app 1.7.7): size, coordinates and arrows also with the phone on its side. The helper is otherwise 0.15.30.
- 0.15.30: the same file from the paired phone app 1.24 (app 1.7.6): `/msg/cams`, sealed with its key; the car's screen need not be open.
- 0.15.29: a speed camera file of the driver's own from a phone (app 1.7.5, `cams.js`): `/cams` takes `speedcam.bin` or the zip with it while the app's screen asks (`cams: true`), checks it and keeps only a small list, `my-cams.bin`, in the app's data folder. Nothing gives it out again.
- 0.15.28: the phone app 1.23 (app 1.7.3): the features' settings the same in every saved screen. The helper is otherwise 0.15.27.
- 0.15.27: the phone app 1.22 (app 1.7.2): danger alerts and guidance as groups, how long each alert shows. The helper is otherwise 0.15.26.
- 0.15.26: the phone app 1.21 (app 1.7.0): its Decorate tab has every HUD feature's settings. The helper is otherwise 0.15.25.
- 0.15.24: CarPlay's album covers read (app 1.6.115): the user's probe.txt showed them in /tmp/mediaramdisk_hu/covers.
- 0.15.23: the album cover check (app 1.6.114, cover-log.js): while the probe log is on, probe.txt tells how each source's last songs name their cover and what stands at that file (size, kind); outside the known cover folders only a file's first bytes are looked at. The covers shown are as before.
- 0.15.22: the phone app 1.19 (app 1.6.112): its Decorate tab shares a screen as a picture with a QR code or as the code, and takes one in. The helper is otherwise 0.15.21.
- 0.15.21: the phone app 1.18 (app 1.6.109): its Decorate tab goes design, shown items, arrangement. The helper is otherwise 0.15.20.
- 0.15.20: the phone app 1.17 (app 1.6.108): one chosen in its Decorate tab's list stays under the finger. The helper is otherwise 0.15.19.
- 0.15.19: the phone app 1.16 (app 1.6.107): what lies in a larger part is dragged by itself on its Decorate tab, and the car's own speed, limit sign and cruise control are where the HUD grid shows them. The helper is otherwise 0.15.18.
- 0.15.18: the phone app 1.15 (app 1.6.105): the M mark and the nixie digits on its Decorate tab, and AR navigation's smaller box. The helper is otherwise 0.15.17.
- 0.15.17: the QR log page on the phone lists only the logs there are (app 1.6.104): most are no longer recorded.
- 0.15.16: the phone app 1.14 (app 1.6.103): on its Decorate tab every part is moved by itself, the stock ACC area too, and Suggested arrangement places every feature that is on. The helper itself is as before.
- 0.15.15: the phone app 1.13; `POST /msg/screens` (`screens.js`, app 1.6.98): the up to six HUD screens kept on the phone, handed to the app while the phone is connected (it asks every 10 s at most; a request open now or ended within 4 s), and the HUD screen the car shows now to the phone. Kept in memory only, forgotten a minute after the phone is gone.
- 0.15.14: the phone app 1.12; `GET /msg/find` (this is the car, its Phone link screen is open or not) and `POST /msg/pair` (`pair.js`): the key for the six digits on that screen, by a password-authenticated exchange (SPEKE), so neither the digits nor the key can be read or tried out by others in the Wi-Fi. Digits for one phone, five wrong tries, only while the screen is open (app 1.6.91).
- 0.15.13: the phone app 1.11; a ringing call says what the phone can do with it, and `answer`, `decline` or `text` goes back over `/msg/wait`. The caller's number never leaves the phone (app 1.6.88).
- 0.15.12: the phone app 1.10; the page's firewall rule is tried again every 5 s for two minutes when the first try fails (app 1.6.85).
- 0.15.11: `POST /msg/link`: the phone app 1.9's battery and weather handed to the app; answered with the car's place rounded to 0.05 degrees, sealed, only while the app has the phone's weather on. Nothing of it kept or logged (app 1.6.83).
- 0.15.10: carries the phone app 1.8, which says whether the car answers now (app 1.6.81).
- 0.15.9: carries the phone app 1.7, which has tabs and updates itself (app 1.6.78).
- 0.15.8: carries the phone app 1.6 and hands on the ready replies written there (app 1.6.77). Not kept or logged.
- 0.15.7: carries the phone app 1.5; how long the roller was held, and a reply chosen in the app handed to the phone that asks for it (`POST /msg/wait`, app 1.6.74). Nothing of it kept or logged.
- 0.15.3: `hud-message.apk` 1.1 (a phone call that did not show, app 1.6.70).
- 0.15.2: `phone-check.log` also holds the catalog's descriptions of the message, call and call list services with their data types, and listens to the call list (sizes only).
- 0.15.1: `phone-check.log` (app 1.6.66, `phone-check.js`): what the head unit itself gives of a phone's messages, notifications and calls, without contents, only while the app asks.
- 0.15.0: a phone's messages for the HUD (app 1.6.65, `messages.js`): `/msg` on the phone page (pairing, `hud-message.apk` built from `native/hud-message`, encrypted messages), the steering wheel's right roller, and its hold from the car's own list (`/run/mgu-renderd/wheelgate`), only while the app asks.
- 0.10.0: the front camera's traffic light (0xd536 TrafficLightRecognitionFrontCameraLegacy, event 0x8001: nine UInt8s,
  ID 63 none; Color 0 red, 2 green, 3 yellow on a Korean G20) sent as `light: {rx, at, data: {id, x, y, z, status, arrow,
  dir, color, q}}` for Cluster Redline's HUD traffic light and green light alert. Read only.
