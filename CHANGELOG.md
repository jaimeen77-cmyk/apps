# Changelog

Version history is kept here. For current usage, see [Cluster Redline](docs/CLUSTER-REDLINE.ko.md).

## MSA value check removed from the Store

- The user ended the MSA work. `apps/msa_check`, its Store package and its test are gone; what the car showed is in `docs/START-STOP-INVESTIGATION.ko.md`. A copy installed on a car stays until it is removed there.

## HUD Redline 1.8.16 (the parking radar: less CPU, the same picture; phone app and helper unchanged)

- In the car 1.8.13 left the radar at 13 to 15 % of a core: while parking the sectors change colour often, and each change worked out every sector's shape again. Each shape is now worked out once while the radar shows and only coloured after that (`pdc-draw.js` `stamp`); let go when it hides (about 1 MB).
- On a PC (Node 8.16.2), a simulated 30 s parking: 331 ms of drawing instead of 800 (1.8.12: 1545), a third of the garbage collections. 900 pictures with random distances in six sizes are the same as 1.8.13's, pixel for pixel. Not measured in a car. Test: `quiet-repaints`.

## HUD Redline 1.8.15 (Phone link on from the start; helper 0.15.85, phone app unchanged)

- The user: cafe readers get stuck at linking the phone; Phone link is on from the start. `hudMsg` is `on` unless it was switched off (`display-config.js`): a car where Off was pressed stays off, one where it was never touched comes on. The phone is still registered once with the QR or the digits, and the key still shows on that screen only. The page on port 18889 (private addresses only) and the roller's reader now run on every car with the helper.
- The user: Phone link's Off / On on the Android app download screen (`drawPhoneApp`), no longer under Car settings > Phone link, which keeps the weather, the battery, the QR and the digits; while the link is off, both Phone link screens lead there. The controller starts on what is set.
- Helper 0.15.85: the page's firewall rule was made once, when the page opened. It is now looked for every 30 s and made again when it is gone, and the rule's changes wait for each other: a page closed and opened again at once could lose the new rule to the old one's removal (`share.js`). Whether a car really drops the rule is not known; `message.log` says so when it happens.
- Tested on a PC with the real phone app code over a virtual Wi-Fi, not yet in a car. Tests: `phone-auto`.

## HUD Redline 1.8.13 (less memory on a BC press, less CPU; phone app and helper unchanged)

- A car's log (1.8.12): ten BC presses in about ten seconds took the app from 215 to 233 MB and it was closed and started again; the HUD was drawn again up to 12 times a second for readouts whose shown value had not changed; the parking radar took 12-16 % of a core.
- Memory over 200 MB was collected at most once a minute when a collection had not helped. Now also at once when it rose 10 MB within 10 s, at most every 5 s (`alloc-watch.js`).
- A Redline layout is drawn again when a readout's text, colour or bar changes, not at each change of its value. Bars move in steps of 1/400 as in the app's own layout. Music and No layout draw no readouts, so theirs repaint nothing. The default design's readouts no longer repaint a Redline layout a second time (`redline-hud.js`, `render-state.js`).
- The parking radar keeps its car and sectors and draws only the distance again while no sector changes its colour (`pdc-draw.js`).
- The CPU time of the app's parts is measured only with the probe log on (`work-meter.js`); a saved drive-mode setup is read once, not at every frame. The probe log called a changed readout "mode": its names are right again (`repaint-why.js`).
- HUD AR navigation with text readouts: a number that changed was drawn only once something else did; now at once (`render-state.js`).
- On a PC (Node 8.16.2): twelve BC presses peak 23 to 30 MB lower (with the 200 MB line moved down to where a PC gets); 150 frames of slowly changing boost and oil are drawn 32 times instead of 150; a new distance on the radar takes 0.7 ms instead of 9.8. With readouts as text, every design's picture is the same as before, pixel for pixel; with gauges only the edge of a bar differs by less than a pixel. Not measured in a car. Test: `quiet-repaints`.

## HUD Redline 1.8.12 (less CPU, nothing else changed; phone app and helper unchanged)

- The user: less CPU from mistakes in the code, no feature made worse. Three things worked out again and again are not any more:
  - a repaint of a HUD layout made a whole frame about ten times to ask where its parts are; they are found by the settings they depend on (`redline-hud.js` `bounds`), and the modules a repaint asks for dozens of times are looked up once.
  - a settings page with a QR code made the code again twice a second; now once for each address.
  - the worker's status was put together twice a second with nobody reading it; now when it is read.
- On a PC (Node 8.16.2, as the car's) a repaint for a new rpm takes about 31 % less in Dial, 28 % in Ramp, 22 % in Needle, 16 % in Digital, 2 % in the app's own layout; the whole app 5 to 9 % less in Ramp. 132 pictures (every design, HUD and cluster) are the same as before, pixel for pixel. Not measured in a car. Test: `cpu-repeats`.

## HUD Redline 1.8.11 (the start's alerts by Comfort's carOn; phone app and helper unchanged)

- The user: the alerts of an engine start (tyre pressure, temperature, ice) came at auto start-stop restarts too; a car with IterioDev's Comfort goes by carOn.
- The cause: an engine off for a minute or more counted as a new drive. While carOn is known, only the car switched off and on again is one (`drive-start.js`): tyre pressure, ice warning, cold tyres, engine warm-up and low battery. Switched off for less than a minute counts then too.
- Without Comfort, with its connection lost during the stop, or on a car where carOn stays off: 5 minutes (the user; 1 before).
- An alert set to show always still goes while the engine is off and comes back with it. The rest alert keeps its 15 minutes.
- Tested on a PC, not yet in a car. Test: `drive-start`.

## HUD Redline 1.8.10 (the lead-car headway's Simple shows the distance only; phone app 1.70, helper 0.15.84)

- The user: no seconds in **Simple**. The car stands in the middle, a line exactly as wide as the car is under it and the distance under that, at any speed. The line is always whole: its colour alone (with the car's and its light's) says how close, and the red step has three lines, each longer than the one above, the last as wide as the car; **Moving off** is drawn as in Detailed, the word to the right of the car. **Detailed** is as before: time gap, distance, closing speed.
- When the colours change and when Moving off comes are the same in both: they still go by the time gap. The Choose the car cards show what the chosen one shows.
- Phone app 1.70 draws it the same; helper 0.15.84 carries it. Tested on a PC, not yet in a car. Tests: `headway`, `hud-looks`.

## HUD Redline 1.8.9 (the lead-car headway's car to choose, the lane picture's cars too; phone app 1.69, helper 0.15.83)

- The user, from mock-ups: the headway's **Earlier look** button (1.8.3) is **Choose the car** now, a screen of six picture cards in the order the user gave: Shaded (as before), Earlier, Single colour (the lane picture's white car), Lane Basic, Lane Basic+, Lane 8-bit. `hudHeadwayLook` is `new` / `old` / `flat` / `basic` / `plus` / `8bit`; what was chosen before stays.
- Only the picture changes. Single colour takes the step's colour itself, as the first two do; the last three keep theirs, and the light under them, the figures and the bar turn. Basic+ and 8-bit light their brake lamps in red.
- **Usual colour** (Blue / White) moved from the headway's screen onto that one; the headway's button says both.
- Kept for each drive mode's and BC page's own screen, in favorites and in shared screens. Phone app 1.69 has the same choice and pictures; helper 0.15.83 carries it.
- Tested on a PC, not yet in a car. Tests: `hud-looks`, `mode-details`, `apart-note`, `phone-settings`.

## HUD Redline 1.8.8 (the lane value check taken off; phone app and helper unchanged)

- The user: the Lane value check (1.7.83) did its work and is gone from QR log collection, with the app's `lane-check.js`. Where it was on, the record stops; **Delete logs** still takes a nav-capture.log left behind.
- What it found, in a log of a CarPlay drive (2027-01-02): each of the 1319 lane values read to its last byte has nothing that tells the lanes that fit the route apart. The recommended index was the rightmost of them in all 20 scenes with more than one, and `LaneGuiding.laneGuiding` stayed empty while CarPlay guided. The lane CarPlay recommends does not reach the car, so its lanes stay lit alike (1.7.82); the car's own navigation keeps the tile.
- The helper's lanes-only capture stays in it, asked by nobody. Tests: `lane-check`, `electric-check`, `worker`, `worker-navigation`.

## HUD Redline 1.8.7 (a cut-in or a pedestrian always in the danger alerts' place; phone app 1.68, helper 0.15.82)

- The user saw a cut-in away from the danger alerts' place while driving: it came on the lane picture with the lane lines on, and beside a vehicle alert that was on the place. A cut-in, pedestrian or cyclist is now always a badge in that place; the HUD's lane picture marks it only when the badge cannot show (the parking radar on its place). The cluster's lane layout marks it as before.
- The user: where they overlap, the vehicle alerts (speeding, school zone, camera) are on top and the danger alerts under them. A vehicle alert keeps its place all the time it shows; a danger alert that comes meanwhile covers it for 2 s, then the vehicle alert again, no longer beside each other. Among the danger alerts (cut-in, pedestrian, tyre pressure, ice, cold tyres, warm-up, rest, battery, DPF) the one that comes covers the others for 2 s, then they show in turn as before. A phone message on the place is covered for the 2 s too. The covered ones' time runs on: one whose time is over does not come back (until now a danger alert got the time of a cut-in back).
- The vehicle alerts take turns among themselves too: a new one first for 2 s, then the camera, the school zone and speeding every 2 s in one badge (`AlertTurns` in `vehicle-alerts.js`). Until now only the first of them showed, the camera before the school zone before speeding. Not twice the same: no school zone beside its own camera, no speeding while a camera's or school zone's badge is red for it. Of several cameras ahead only one shows, as before.
- It follows **Overlap and border**: an alert set to **Not hidden** does not cover; with the vehicle alerts so, they show beside each other as before. One back within 3 s is not new; those that come together show together. The parking radar still comes first; the door-open warning is as it was.
- `Newest` and `only` in `danger-hud.js`. The notes in the settings and the phone app say so. Tested on a PC, not yet in a car. Tests: `danger`, `road-danger`, `worker-car-alerts`, `faint-parts`.

## HUD Redline 1.8.6 (the clock no longer goes to UTC after a reset or a favorite)

- A cafe report: the clock layout showed UTC on the HUD while the car's own clock was right. In the Korean edition **Reset all settings**, loading a favorite saved without a clock time chosen, and importing a settings file wrote the default `clockZone: 'auto'`, which was read as "Head unit time" chosen by hand; the head unit's own clock runs in UTC.
- `auto` now means the edition's own time: UTC+9 in the Korean edition, the head unit's in the English one. The head unit's time chosen by hand is kept as `unit`. Cars already showing UTC are right again after the update, with nothing to set.
- The Calm clock's page has a button to Clock time in Car settings (it only said where it is), and the Clock readout's page says the way in full.
- In the Korean edition, whoever chose Head unit time on purpose before 1.8.6 chooses it once more (Car settings → Car and units → Clock time). The English edition shows the head unit's time as before.
- Tested on a PC, not yet in a car. Tests: `calm-clock-zone`, `redline-1-2-4`, `car-settings`. Phone app and helper unchanged.

## HUD Redline 1.8.5 (the speed and camera badge, simplified, to choose; phone app 1.67, helper 0.15.81)

- The user: the speed and camera badge simplified, in the Asta Sans font, to choose beside the present one, and nothing else changed. Basic settings → Alerts → Vehicle alerts has **Look: Basic / Simplified** (`hudCarAlertLook` `new` / `simple`). Basic at first, drawn as before; `alert-draw.js` is not touched.
- Simplified (`alert-simple.js`): the limit sign flat, one word and one large figure on the same left edge. Left out: the camera and traffic light pictures, the row of 14 lights, "Slow down", "Over limit" and the way left in a section (its average stays). Red over the limit, amber in a children's or elderly zone, the border on or off, the place and the size as before.
- Font: 121 letters of Asta Sans ExtraBold (SIL OFL 1.1) in `asta-glyphs.js` (22 KB, `tools/asta-glyphs/build.py`). A word with another letter is drawn in the app's own font.
- Kept for each drive mode's and BC page's own screen, in favorites and in shared screens. Phone app 1.67 has the same choice and picture; helper 0.15.81 carries it.
- Tested on a PC, not yet in a car. Tests: `hud-looks`, `mode-details`, `phone-settings`.

## HUD Redline 1.8.4 (the blind spot warning's earlier picture to choose; phone app 1.66, helper 0.15.80)

- The user: the earlier picture of the blind spot warning to choose as well, as the lead-car headway's in 1.8.3. The HUD turn signals screen has an **Earlier look** button beside the blind spot colour: on, the signs are drawn as before 1.7.61 (`paint` in `blind-spot-overlay.js`, setting `hudTurnBlindLook`). Off at first, so nothing changes until it is pressed.
- The colour, amber and red, the place and the size work with both. Kept for each drive mode's and BC page's own screen, in favorites and in shared screens.
- The two Blind spot colour buttons are narrower to make room for it.
- Phone app 1.66: the same switch under the blind spot's settings, and its picture. Helper 0.15.80 carries it.
- Tested on a PC, not yet in a car. Tests: `hud-looks`, `mode-details`, `phone-settings`.

## HUD Redline 1.8.3 (the lead-car headway's earlier picture to choose; phone app 1.65, helper 0.15.79)

- The user: the earlier picture of the lead-car headway to choose as well. Its screen has an **Earlier look** button, as the designs have since 1.7.90: on, the badge is drawn as before 1.7.64 (`paintOld` in `headway-overlay.js`, setting `hudHeadwayLook`). Off at first, so nothing changes until it is pressed.
- The usual colour, the amber and red steps, Moving off, the place and the size work with both. Kept for each drive mode's and BC page's own screen, in favorites and in shared screens.
- The two Usual colour buttons are narrower to make room for it.
- Phone app 1.65: the same switch under the headway's settings, and its picture. Helper 0.15.79 carries it.
- Tested on a PC, not yet in a car. Tests: `hud-looks`, `mode-details`, `phone-settings`.

## HUD Redline 1.8.2 (Map on cluster is on from the start, with the stock cluster and with a Redline screen; phone app and helper unchanged)

- The user, after a cafe question about no map on the cluster: a drive mode newly set to Stock started with Map on cluster Off (1.7.89), which is easily missed. It starts On now (`outSet` in `settings-deco.js`).
- A mode saved with it Off stays Off: one chosen by hand cannot be told from one that started so.
- The user: the same for a Redline screen, as Sport has from the start. Give way to Map on cluster is On until chosen (`clusterYieldGuidance` is `phone` by default, was `off`), in every mode and on every BC page. Modes, pages and the older one switch set Off stay Off. Settings never touched become On with the update: Redline leaves the cluster during guidance and comes back 8 s after. Loading a favorite wrote the earlier default as Off; it stays Off there, as it cannot be told from one chosen.
- The cards of the BC pages say "map off" where it is off, no longer "map on" on every page (Stock says either).
- Tested on a PC, not yet in a car. Tests: `mode-own`, `cluster-map`, `redline-1-2-19`.

## HUD Redline 1.8.1 (the greeting by Comfort's carOn; phone app and helper unchanged)

- The user: greeted again when the engine came back from auto start-stop with the accelerator. A car with IterioDev's Comfort goes by carOn, the others the way of now.
- While carOn is known, the greeting comes once each time the car is switched on, at its first engine start. An auto start-stop restart is not greeted, however long the stop was and also after a door was opened (1.5.111 did this for the goodbye only). Switched off and on again within 10 minutes is greeted.
- The app started again meanwhile does not greet again: a small file in its data folder (`greeted.json`), deleted when carOn goes off, not counted after another boot of the head unit or 12 hours.
- Without Comfort, with its connection lost during the stop, or on a car where its carOn stays off: by the engine, as before (off 10 minutes or more, or a door opened meanwhile).
- The start-up sweep and the trip summary keep their 10 minutes.
- Tested on a PC, not yet in a car. Test: `greeting-caron`.

## HUD Redline 1.8.0 (an older speedcam file gives way to the app's data; phone app and helper unchanged)

- The user: a `speedcam.bin` uploaded before went on being used after the app's own data was renewed (1.7.101); delete it and use the new data.
- A file uploaded before the day of the app's data, or dated before it, is deleted once and the app's data used (`older`, `drop` in `speed-cams.js`). A file uploaded from that day on stays. An upload time from before such files existed (the car's clock not set) deletes nothing. The public list's CSV keeps its own rule.
- The user: past 100 the version goes up a step, so 1.8.0 follows 1.7.102.
- The camera file screen says so. Tested on a PC, not yet in a car. Tests: `my-cams`.

## HUD Redline 1.7.102 (real bold Korean letters; phone app 1.64, helper 0.15.78)

- The user asked which letters are drawn over themselves to look bold, and, from comparison pictures, chose a heavier font instead. Every bold Korean text on the HUD and the cluster is now drawn once in Noto Sans CJK KR Black (all 11,172 syllables and the ASCII signs in `more-glyphs.pack`, 1.7 to 3.4 MB). Before, the regular face was drawn 2 to 12 times a little apart.
- Most Korean words are bolder for it: alerts, guidance, calls and messages, song titles, weather, the greeting. The speed camera badge (4 drawings before) and the dong name of AR navigation are a little thinner and no longer fill up. Figures in a Korean line have the same weight; a text of figures alone is as before.
- The speed camera badge was drawn and sent again at every metre, though the distance shown goes in steps. Now only when what it shows changes: 500 m took about 450 drawings at 80 km/h and 20 a second, now about 30.
- Measured on a PC, the drawing of the HUD layouts with the revs and two readouts changing all the time: 6 to 66 % less time. Not measured in a car.
- Phone app 1.64: its HUD pictures have the same letters (only those of the apps' own words, about 0.1 MB). Helper 0.15.78 carries it.
- The settings screens, drawn by the renderer, keep their letters.
- Tested on a PC, not yet in a car. Tests: `more-glyphs`.

## HUD Redline 1.7.101 (FineVu's speed camera data renewed; phone app and helper unchanged)

- The user uploaded a newer `speedcam.bin` (39,702 speed cameras, 39,653 before): `fine-cams-data.js` made anew by `tools/speed-cams/fill.js`, 17,080 cameras kept. 11,670 added to the public list (11,599 before), the way of 2,748 filled in (2,756 before); 42,660 cameras in all (42,589 before).
- The file has no date in it, so the day it was received (2027-01-01) is given instead (`received`; `fill.js` takes it as a second argument and stops without one).
- Source: FineVu (파인뷰), on the same terms as before. Tested on a PC, not yet in a car. Tests: `my-cams`, `speed-cams`.

## HUD Redline 1.7.99 (the car's drive mode and engine speed asked for anew when they do not come; phone app and helper unchanged)

- The same cafe report (320i 2021, 1.7.97, engine running, `mode_unknown`): no HUD design helped until the cluster was set to Redline and back to stock; then the HUD came. With the cluster on Redline the app also asks for the torque, a field of the same source as the drive mode, so that source's subscription is opened anew. A subscription that failed or never became available at the start was kept as it was until then.
- The drive mode (`FES`) and the engine speed (`CDS`) are now opened anew by themselves after 15 s without a value, then after 30, 60, 120 and every 240 s (the car off); a value coming puts it back to 15 s. A source that brings its value is left alone (`demand-signals.js` `revive`). The count is in the status (`revived`).
- This is the likeliest reading of the report, not seen in the car itself. Tested on a PC. Tests: `demand-signals`.

## HUD Redline 1.7.98 (the guidance shows when the HUD layout cannot; phone app and helper unchanged)

- A cafe report (iPhone, Naver Map; 1.7.72 to 1.7.90 by its settings screen, the number is not readable in the photo): with a layout chosen, the map, weather, lanes and camera badge show on the HUD, but neither the layout nor the turn. With **No layout** the turn came. Which of the two causes below that car has is not known. Both were found in the code and repeated on a PC.
- The layout and the guidance are one picture. Without a usable engine rpm (none from the car yet, the engine not started, or over the vehicle type's range) the whole picture was held back, the guidance with it. Now the guidance shows alone and the layout joins it once the rpm has been there for 2 s (`rpmWhy`, `rpmMissing`).
- Refused for the renderer's memory even as small as 1.7.77 makes it, the picture was asked for again at that same size every 30 s, never smaller, and stayed so after a change to No layout. Now the guidance is drawn alone; without a turn the layout is asked for again, and it comes back when there is room (`leanFor`).
- **HUD now** says when only the guidance is drawn, and why.
- The engine running and no drive mode the app knows (a cafe photo on 1.7.97, `mode_unknown`, a 2021 320i): neither the layout nor the guidance was drawn, while the weather, the lanes and the badges, which do not ask for the mode, were. After 5 s (up to 10 s where the engine speed has to be asked for first) the mode is now taken as Comfort until the car sends one (`guessMode`). With no engine speed, or the engine not started, nothing shows, as before. Why that car's mode does not reach the app is not known; the user's own car, the same model, sends it.
- **HUD now** says *drive mode not known*, with the value the car sent if it sent one the app does not know, and says in words why nothing is drawn without a drive mode or engine rpm. The value is in the problem report too (`modeRaw`).
- Tested on a PC, not yet in a car. Tests: `guidance-alone` (new).

## HUD Redline 1.7.97 (extra values on the cluster's Lane lines; phone app and helper unchanged)

- The user: the cluster's Lane lines seemed the only design without size, place and extra values. Place and size were there (the whole, the picture, the speed, the gear); the extra values were not.
- **Extra values** in its screen's menu, as for the other designs: two as gauges or up to four as text, 1 and 3 under the gear, 2 and 4 under the distance, in the corners the road leaves free. Each is a part of its own on Place · size.
- A screen that already shows the Lane lines shows the extra values kept with it (boost and torque if none were ever chosen); **No extra values** takes them away.
- Only a value that changed is drawn again; the lane picture is not.
- Tested on a PC, not yet in a car. Tests: `cluster-lanes`.

## HUD Redline 1.7.95 (the turn zoom map's defaults, and from 1000 m; phone app 1.63, helper 0.15.77)

- The user, with photos from the car (1.7.94): new defaults over Android Auto (zoom / up-down; Small, Normal, Large): Atlan 130, 120, 110 %, KakaoNavi 150, 120, 95 %, TMAP 130, 120, 100 % / +20. Up-down is 0 elsewhere. Values set in a car stay until the button is pressed. CarPlay, Naver Map and other apps as before.
- The calibration's **First values** is **Default values** (디폴트값으로).
- **Shows from** has 1000 m next to 300 and 500 m, for the common screen, a screen of its own and in the phone app.
- Checked through the whole background app with the phone's guidance events made up: from 1.3 km on, nothing at 1.3 and 1.1 km, the map from 1.0 km to the turn, growing, and away after it; 500 and 300 m too. A distance written "1,200 m" was read as 1.2 m (`metres`).
- The photos showed the size button "Small" in English in the Korean app: its Korean comes from this app now.
- Tested on a PC, not yet in a car. Tests: `zoom-map`, `worker-navigation`, `park-distance`.

## HUD Redline 1.7.94 (the turn zoom map calibrated in any mode; phone app and helper unchanged)

- The user: the calibration does not work, only the size of the drive mode now shows; it is one for the car, so Small / Normal / Large, the place and the zoom have to change there. The page changed the common box size and its values, while the HUD kept the size of the favourite, the drive mode's or the BC page's own features. Now the HUD shows the size chosen on the page (`zoomMapCalSize`, `calCfg`), in a drive mode on the stock display too. The page opens at the size shown now, and choosing one there no longer changes the common size.
- Found with it: zoomed far out nearly the whole height of the map is in the box, so Up / Down changed the number and not the map (KakaoNavi and TMAP over CarPlay, Large: 14 presses). A press now starts from where the map really stands and stops at its end (`reach`, `moved`), and the page says which way it is at its end (`ends`).
- With **Whole picture** on, zoom and the arrows did nothing: pressing one of them now turns it off.
- A copied picture that is only a part of the map: past its edge the map goes as near as it can, instead of standing still.
- Tested on a PC, not yet in a car. Tests: `zoom-map`, `mode-fav`, `car-settings`.

## HUD Redline 1.7.93 (the overlap and the border of all alerts on one screen; phone app 1.62, helper 0.15.76)

- The user: it was not written which alerts **What is under it** and **Badge border and background** in Feature settings are for (the danger alerts alone). From the mock-ups they chose one screen with all of them: **Overlap and border** has the danger alerts, the vehicle alerts, the door-open warning and the parking radar, each hidden / not hidden, and the border of the two that have one (`drawOverlap`).
- It opens from a screen's Feature settings (that screen's own) and, as the user asked, from the last row of Basic settings → Alerts (the common ones). The row says which are not hidden.
- The user: the same buttons elsewhere are gone: under the Danger alerts list, on the screens of the vehicle alerts, the door-open warning and the parking radar, and **Alerts first** in Position / size. Those screens say where it is now. No setting changed.
- Feature settings has the danger alerts in a row of their own, apart from the vehicle alerts and the door-open warning.
- Phone app 1.62: the danger alerts' **테두리와 배경** says that it is for all of them, as 겹치는 표시 did. Helper 0.15.76 carries it.
- Tested on a PC, not yet in a car. Tests: `alert-clear`, `badge-box`, `mode-details`, `ice`, `phone-settings`.

## HUD Redline 1.7.92 (one phone page for the problem report and the logs; helper 0.15.75, phone app unchanged)

- The user: the download screens merged, so that the problem report and the other files can be chosen together. Both QR codes (QR log collection and Report a problem) open the same page. Tick what is wanted and **선택한 파일 받기** gives one zip (`redline-files-…zip`; the report alone keeps `redline-report-…zip`).
- The report is ticked at first, the logs are not. The page opens while QR log collection is on or the Report a problem screen is, so the logs can be had from the latter too. Only the files listed on the page are given.
- The report chosen here is report.txt alone; an old road-alerts.log has its own row.
- Helper: `pick.js` (new). Checked on a PC; not yet in a car. Tests: `file-pick` (new), `park-distance`, `road-log`.

## HUD Redline 1.7.91 (Feature settings holds all a screen keeps by itself; phone app and helper unchanged)

- The user, from a photo of a BC page's Feature settings: the turn zoom map was not there. Compared with every setting a screen keeps for itself, four were missing: the turn zoom map, On the hour (no place in the car to set it for one screen), Give way to ACC and the 0-100 screen. They are in the list now (`DETAILS`), eight buttons in a row.
- The turn zoom map and On the hour still follow the common screen until changed there, each setting by itself (`BF.FOLLOW`).
- The user: the 0-100 screen and Give way to ACC are gone from the bottom of HUD display setting's first screen; a line there says where they are. So that the common ones have a place, All modes common has Feature settings too, "Kept in the common screen" at its top right.
- Tested on a PC, not yet in a car. Tests: `mode-details`, `acc-place`, `car-settings`, `launch`, `acc-raw`, `draft-settings`, `screen-names`, `traffic-light`.

## HUD Redline 1.7.90 (the earlier drawings of the designs to choose again; phone app 1.61, helper 0.15.74)

- The user, from a mock-up: some people like the designs' earlier drawings better. The design list has an **Earlier look: Off / On** button. On, the designs drawn anew since 1.7.57 (19 on the HUD, 16 on the cluster) are as they were before, in the list as well, with their letter sizes and places of then. The others do not change with it.
- Off at first. The HUD and the cluster each have their own, and so has each drive mode's and BC page's own screen (`hudRlOldHidden`, `clusterRlOldHidden`, kept as the M mark's switch is); a screen saved before has it off.
- The earlier code of nine layouts is back in `rl-hud-old.js`, that of the two default designs in `own-old.js` (with `band-cache.js`); the other nine still had theirs. These files are loaded only while the button is on. What came later stays: the clock's colour on the hour, the nixie gear and rpm. Mode ribbon's gear P is no longer cut off at its right edge.
- The list's buttons are narrower to make room; the note that a layout has no nixie digits is inside that button now.
- Phone app 1.61: **구버전 그림** on the Design tab and among the layout's parts under Shown items. Helper 0.15.74 carries it.
- Compared on a PC with the 1.7.56 build, picture by picture; not yet in a car. Tests: `old-look` (new), `position-menu`, `phone-decorate`.

## HUD Redline 1.7.89 (the cluster: Stock and Map on cluster chosen apart; phone app and helper unchanged)

- The user, from a mock-up: a drive mode of the cluster shows Redline app, Stock or BC mode. Stock · Map on cluster is now **Stock** with **Map on cluster: On / Off** beside it, and Favorite is gone from the cluster's row (one chosen before shows until another is pressed; the HUD keeps its own).
- BC mode has **Map on cluster: On / Off** for all its pages: off, no page shows the map; on, as each page has it. Every BC page of the cluster, with a Redline screen, Stock or No change, has its own **Give way to Map on cluster: On / Off** (`map` in `bcPages` and `clusterModeSetup`; the page in step says its own in `bcClusterMap`).
- As it was until chosen: Stock modes and pages saved before show the map; a Redline page gives way as its drive mode did. Only a drive mode newly set to Stock is without the map.
- Without the map: it is hosted on the HUD and shown nowhere (`zoom-map.js`, cluster-render's `hide`). That holds only while this app draws something on the HUD, and needs a renderer with `host_hide`. The turn zoom map still shows it on the HUD before a turn.
- Tested on a PC, not yet in a car. Tests: `cluster-map` (new), `mode-own`, `mode-fav`.

## HUD Redline 1.7.88 (what the marks' colours mean; the names of screens from the phone; a BC page follows the common screen; QR log collection under Basic settings; phone app and helper unchanged)

- The user, from a mock-up: the first screen of HUD display setting says at the top right what Common and Each its own mean (Common + own, the row at the bottom alone, is explained beside it); the common one is filled dark green, so that it is told apart from Common + own. The cards have the marks' colours: As Comfort has Comfort's, BC mode and a favourite the orange.
- A drive mode, a BC page and the common screen taken over from the phone show the name the screen has there, with a phone's sign, instead of Received screen (`cardState`; the name was kept already, `from`, and `screen-undo.json` for the common one). Changed in the car since: "edited" (`mod` beside `from`; the common one is compared with what came). Moving the stock ACC area, which is the car's, does not count. A screen by QR has no name.
- The user: a BC page of the HUD can follow the common screen, as a drive mode does (`kind: 'common'`): put again as the common screen changes; anything changed on the page makes it its own. What was made on it is kept beside (Its own screen). Take the common features is gone from the page's menu and from Features on / off. Saved and untouched pages are as they were.
- The user: what the orange dots of a screen's menu mean is said under the buttons; the BC pages have the dots too.
- The user: QR log collection is the last row of Basic settings, out of Car settings → App and driver; what the marks mean stands lower, below the seven rows.
- The user: the cluster's side lanes are common + own, out of Car settings, at the bottom of the lane look's screen (`sideLanes`). `clusterLaneSides` is the common one as before; a drive mode's or BC page's own is kept with its screen (`sides`; `clusterLaneSidesOwn` while it shows; `D.sidesOn`).
- The user: the 0-100 screen and Give way to ACC stay where they are, at the bottom of the first screen, and common + own: the row says that it changes all modes common, and that a screen of its own is switched in its Features on / off. ACC now shows there too with the part selected. The screen `accHud` goes to Car settings for the area.
- The user: the stock ACC area's place and size are the car's. They change in Car settings alone; from a screen's Features the part is Give way to ACC, on / off only (`accLocked`). Takes back 1.7.71's moving it from a mode or a BC page.
- Tested on a PC, not yet in a car. Tests: `screen-names`, `acc-place`, `cluster-sides` (new), `car-settings`, `acc-raw`, `launch`, `traffic-light`, `draft-settings`, `hud-arrange`, `bc-features`, `bc-follow`, `korean-ui`.

## HUD Redline 1.7.87 (a BC page on Stock · Map on cluster keeps the cluster's map; phone app and helper unchanged)

- The user: with a BC page of the cluster on **Stock · Map on cluster** only the stock display showed, no map; the same choice for a drive mode showed it. With the turn zoom map on, such a page was not told apart from a Redline layout (its state was said as `stock`, never `bc_yield`), so before a turn and during the calibration the map was moved from the cluster to the HUD. Now it is copied to the HUD and stays on the cluster, as in a drive mode (`outputs.js`).
- The cluster's status line says "stock display for this BC page" on such a page, no longer "in this drive mode".
- Reproduced and tested on a PC, not yet in a car. Test: `bc-follow`.

## HUD Redline 1.7.85 (the cluster's Sport dial redrawn)

- The user chose a mock-up of the Sport dial and had it put in: a steel bezel, the face and its rim lit as far as the revs go, the revs and the gear together in the hub, the drive mode on a plate across the bezel, larger readouts in the middle of the side panels (`sport-dial.js`).
- Kept: the drive mode's colour (Sport red, Comfort blue, Eco sky blue), yellow from the redline, the flash at the change point, up to four readouts as text or gauges, each part moved and sized on its own.
- The gear is no longer drawn again at every change of the revs.

## HUD Redline 1.7.84 (the designs redrawn on the HUD and the cluster; phone app 1.60, helper 0.15.73)

- The user asked for prettier screens, chose from the mock-ups and had them put in, first on the HUD, then on the cluster too: the two default designs (Jam top alert bar, Jam circle alert), Standard, 80s digital dash, Dial, Mode ribbon, Hexagon, Classic dial and Compass, and, HUD only, the parking radar and the door-open warning. Readouts only and AR navigation stay as they were.
- `rl-hud-fine.js` draws the seven layouts, `fine-face.js` is the default design's look, `grad-fill.js` fills shapes with gradients, `car-view.js` is the car from above (parking radar, door-open warning and, with it, the low tyre pressure warning).
- Meanings kept: the alert line and lamps light in S and M as the change point comes near, yellow and red as before; its first stage is blue to violet instead of green. Jam circle alert is now a ring round the gear that fills with the revs, and is red all around and flashes at the change point.
- Hexagon, as the user asked after seeing it: the hexagon larger, no outer frames, the two gauges upright against its sides, the words outside of them. It no longer needs its own enlargement of the readouts.
- Letters are larger than in the mock-ups, to be read on the HUD, in the app's own font. Each layout keeps the height and middle of the others.
- On the cluster the default design has its gear's letter small beside the figure, and Jam circle alert's ring around the gear (the round lamp beside it is gone). Hexagon, Classic dial and Compass are as tall there as before.
- `lit.js`: what is kept (gauge pixels, figures) uses its memory again, for both displays together at most about 3 MB of gauges.
- Phone app 1.60 and helper 0.15.73 carry the same drawing code.
- Tested on a PC, not yet in a car. Tests: `lit-layouts`, `redline-layouts`, `hud`, `hud-speed`, `pdc-radar`, `door-alert`, `render`, `edit-reuse`.
## HUD Redline 1.7.83 (lane value check; helper 0.15.72)

- The user: a version that collects a log, to find the lane CarPlay prefers (1.7.82: the index the car gives is only the rightmost one).
- QR log collection: **Lane value check · Off / On** (`laneCheck`, off). While on, nav-capture.log has the lanes as the phone and the car's own navigation send them, at each change, with the turn and distance shown on the HUD (`lane-check.js`), and the raw bytes of every lane guidance value of the car (`nav-capture.js` `only: 'lanes'`), `de.bmw.infotainment.LaneGuiding.laneGuiding` among them, never read before. Read only; no road name, destination or place is asked for.
- The screen shows how many lane changes were kept. Its rows are now as high as with the eDrive row.
- Helper 0.15.72. Phone app unchanged. Nothing else on the HUD changes. Tested on a PC, not yet in a car. Test: `lane-check` (new).

## HUD Redline 1.7.82 (CarPlay: no preferred lane tile on the wrong lane)

- A CarPlay driver of the cafe (Naver Map): with three lanes straight on, the tile (1.7.17) was on the rightmost one, always, while the phone preferred the left one.
- `recommendedCarPositionLaneIndex` was the rightmost highlighted lane in the photos and in every row of the CarPlay log it was built on (`redline-nav-carplay-2026-11-09.txt`; only one of its rows has more than one such lane), so it does not tell the phone's preference. An index that names the rightmost highlighted lane is no longer marked: all lanes to take are lit alike. One that names another highlighted lane still is. No other field known to carry the preference.
- The car's own navigation (index 255, one lane highlighted) is unchanged.
- Tested on a PC, not yet in a car. Test: `lane-guidance`. 1.7.84 is PR 544. Phone app and helper unchanged.

## HUD Redline 1.7.80 (every layout part on and off; the Calm clock without speed and rpm bar; phone app 1.59, helper 0.15.71)

- The user: the Calm clock showed rpm and speed and they could not be switched off; make the layouts' parts all on / off, in the app too. This takes back 1.6.84's rule that a layout's part has no switch.
- Every part of every layout, on the HUD and the cluster, has Turn feature on / off, also in a drive mode's and a BC page's own screen. A part that is off is dim and is not moved or sized. Not: Whole layout, and AR navigation's arrow. Switching on one readout of a group that was off brings back that one only.
- Calm clock on the HUD: our speed and the rpm bar are off until switched on (`hudRlCalmSpeedHidden`, `hudRlCalmGaugeHidden`, switches of their own, so the same parts of other layouts are not touched). A mode's screen, BC page or phone screen saved before has them off as well. The cluster's stays. Switched on, the speed is asked of the car by itself; it was empty with every feature off that reads it.
- The layout pictures in the settings show the speed, as the HUD does (their sample had none), and leave out the parts switched off.
- Phone app 1.59: Shown items has the layout's parts, the M mark and the nixie digits as names side by side with a red light; Arrange has Off / On for a part.
- Tested on a PC, not yet in a car. Tests: `layout-part-switch` (new), `hud-arrange`, `visibility-v4`, `adjust-notes`, `phone-share`.

## HUD Redline 1.7.79 (the stock ACC area a little smaller, fixed on the phone; phone app 1.58, helper 0.15.70)

- The user: make the box a little smaller, and on the phone leave it as the car's one setting, neither moved nor sized. The stock ACC area is 112 x 130 instead of 112 x 155: its top, empty on the photo it was measured from (the picture starts at y 228), is off; the bottom and the sides stay, and the stored places mean the same (a box sized by hand loses the same part).
- Phone app 1.58: the hatched "stock ACC" in Arrange is now the car's own area, as the car last connected had it (else the default), and it cannot be dragged, nudged, sized, reset or taken into several chosen. Its note says where in the car it is set. The switch of the ACC give way stays: that one is each screen's.
- The car ignores a stock ACC area in a screen from the phone or a QR code (phone apps 1.14 to 1.57 could put one in), and "back to my screen" leaves it as well.
- Tested on a PC, not yet in a car. Tests: `phone-decorate`, `phone-screens`, `traffic-light`.

## HUD Redline 1.7.78 (the HUD's large picture makes room for the features)

- The same car's report.txt on 1.7.77: the HUD's picture is there after a restart of the app, and now the parking radar is refused, with its reason: `the service's pixel memory is full`. The renderer's 16 MB are shared by every app; a picture counts twice its size, the HUD's 2.9 MB of it, a map's video about 3 MB.
- As soon as any of the app's pictures is refused for the memory, the HUD's own is made again only as large as what is drawn (1.7.77's `hud-box.js`), and the refused one is asked for 2 s later. That car: about 2.2 MB given back, the radar takes 0.2.
- report.txt lists who has pictures at the renderer (`## pictures at the renderer`: apps, kinds and numbers) and how much the app's own count (`pictures`). This app's all together are about 6 MB at most with that car's settings, so others hold the rest; which ones was not in the report.
- Helper and phone app as before. Tested on a PC, not yet in a car. Tests: `hud-box`, `layer-retry`.

## HUD Redline 1.7.77 (the guidance comes back when the renderer had no room for it)

- A cafe report with its report.txt (iDrive 7, 1.7.73): with many features on, everything shows on the HUD but the guidance. The HUD's picture (layout and guidance, 800x480, 1.5 MB, the largest) was refused by the renderer (`renderer_refused`); three more askings within 17 s were refused too, and the app never asked again.
- It is asked for again every 30 s after those three, as the overlays already are (1.7.28).
- Refused for memory, it is asked for only as large as what is drawn (`hud-box.js`): with that car's settings 312 KB instead of 1,500. It grows when something is drawn outside of it. Not refused: the whole picture, as before.
- report.txt says why the HUD's picture was refused (`failure`); it was always left out before.
- Helper and phone app as before. Tested on a PC, not yet in a car. Tests: `hud-box`, `recovery`.

## HUD Redline 1.7.76 (the turn zoom map leaves the cluster's map alone)

- A cafe report, brought by the user: since the turn zoom map, Map on cluster shows no map on the cluster and says another app hides it. With the turn zoom map on, its **Map on the cluster** began as Hidden, so the map was off the cluster all the time, not only before a turn, and the cluster did not give way to a phone's guidance either.
- The user: always on, and the setting gone. **Map on the cluster** is taken out of Car settings; the cluster's map is now always as the cluster is set. Stock shows it; a layout shows it while it gives way to Map on cluster. A Hidden saved before has no effect any more.
- While the map stays on the cluster, the HUD's box is a copy of it, up to 8 pictures a second (30 where a layout keeps the cluster).
- Helper and phone app as before. Tested on a PC, not yet in a car. Tests: `zoom-map`, `car-settings`.

## HUD Redline 1.7.75 (Car settings put right after a full check)

- The user asked for a proper check of 1.7.74; it found these.
- QR log collection with its QR on: "The same in every drive mode and BC page" was drawn over the QR code (the Korean one was not read by a QR reader on the PC). The mark stands beside the title there now, as on Phone link.
- HUD lamps: "Sounds, evening mode" went to the sounds only. Two buttons now, one to each.
- Old ways in the menus: Vehicle alerts' line on the camera list, and the phone pages for a camera file and for the logs (helper 0.15.69).
- Navigation colours while a drive mode or BC page is set up: the mark covered "Arrow style" in English; it stands at the bottom now, and has the mark outside of that too.
- Marks: Lyrics timing has One for the car while a screen is set up too; the calibration's box size has Common + own; the turn zoom map's line and On the hour's say what follows what.
- Left by a tab from a feature's Position / size, the next one's Back no longer comes to that feature's screen.
- Test: `car-settings` also with the QR on and in every place of the marks above.

## HUD Redline 1.7.74 (Car settings: what is one for the car in one menu; a mark on every setting)

- The user: values such as the Vehicle preset, the same whatever the drive mode, should stand together ("show me a mock-up with all of them moved", then the go-ahead). And each setting should say whether it is one for the car, the common one with each screen's own beside it, or each screen's own.
- New on Basic settings: **Car settings**, five groups. *Car and units* (the old Vehicle preset, the lead-car distance correction and unit, iDrive version, clock time), *App and driver* (App operation, Settings per driver, Evening mode, QR logs), *Sounds, phone, music* (Alert sounds, the phone link itself with its QR, weather and battery, centre-box USB, lyrics timing), *HUD and cluster* (Hide Map, the stock ACC area, the BC page at the app start, the 0-100 runs; the cluster's side lanes and a song without lyrics while its menu shows), *Cameras and turn zoom map* (the camera list; navigation app, calibration, movement, map on the cluster).
- Basic settings has six rows instead of nine. On the screens of headway, music, the phone link, the turn zoom map and 0-100 a button goes to the new row; while a drive mode's or a BC page's own screen is set up it is only said, so that the setup goes on. An alert's sound can still be set on that alert's own screen, with the mark.
- The marks: **One for the car** (blue), **Common + own** (green), **Each its own** (orange), beside a row's name and on the settings' screens; what they mean stands under Basic settings' rows.
- No value changes with the update, and no setting's key. Not moved: 0-100 on / off and Give way to ACC (each screen has its own), the Hidden settings.
- Phone app 1.57: it has none of these settings, but its way to the Phone link screen is the new one, and its feature tab says that what is set there is that screen's own, and where the rest is. Helper 0.15.68 carries it.
- Tested on a PC, not yet in a car. Test: `car-settings`; those of the moved settings go the new way.

## HUD Redline 1.7.73 (the shift alert's rpm by hand)

- A cafe question, brought by the user: in Sport the car changes up just before 6,500 rpm, but the HUD flashes from 6,000. Petrol's points were fixed; the only way was the vehicle type M (6,500), which also takes the scale to 9,000.
- Vehicle preset → **Shift alert** opens its own screen: Fuel economy / Acceleration / Off, and **Flashes at** with − / + by 100 rpm and Default. Green, yellow and red move by as much; a bar shows where each starts.
- Once changed for Acceleration, the red zone starts at the same rpm (HUD and cluster). Fuel economy keeps its own rpm and leaves the red zone. The scale does not change.
- Kept with its vehicle type (`shiftAtEco`, `shiftAtAccel`, a word such as `petrol:6400`): another type has its own points. Limits: Acceleration 1,500 rpm under the default to 100 under the scale's end; Fuel economy 500 under to 1,500 over. While the engine is cold its lower rpm still comes first.
- Nothing changes until it is set. Helper and phone app as before (no such setting on the phone, the user's choice). Tested on a PC, not yet in a car. Tests: `comfort-shift-rpm`, `profile-settings`.

## HUD Redline 1.7.72 (the features' details for each drive mode and BC page, in the car)

- The user: who does not use *All modes common* can set the features' details in the phone app only. True: a drive mode's and a BC page's menu had on / off, place and size; the colours, styles, limits and times were on the common menus alone, which a screen set apart does not follow.
- New in the menu of a HUD drive mode and BC page: **Feature settings**, a list of the features (on ones underlined, off ones dim). Each opens the same screen as in Basic settings and the Navigation tab; what is chosen is kept with that mode or page only (chosen by the user), the other screens and the common one stay.
- One for the car as before, said on the screen: the alert sounds, the headway distance correction and unit, the phone link itself, its weather and battery, the centre-box USB. The turn zoom map and On the hour are not in the list: a screen set up in the car follows their own menus.
- The buttons for a place are left out there; the place has its own step. **From phone** and **Back to before** share one place in the menu.
- Tested on a PC, not yet in a car. Helper and phone app as before. Test: `mode-details`.

## HUD Redline 1.7.71 (give way to ACC: everything that touches it; its box moves from every page)

- The user, with the ACC on in their own car (`13 00 32` read as on): the fuel economy layout stayed over the car's ACC. Only the features (headway, lanes, traffic light, weather, 0-100, music) gave way; the layouts and the guidance never did.
- The user: whatever touches the stock ACC area is hidden, and only the alerts stay. Now hidden piece by piece: the HUD layouts and the rev display, the guidance (arrow, text, lanes, distance), the turn map, the turn signals and all the features. A piece beside the area keeps showing. Messages and calls wait until the ACC has gone.
- Staying over it: the speed / camera alert, the danger alerts (they were hidden before), the parking radar, the door-open warning and the blind spot signs.
- The stock ACC area moves and sizes from a BC page and from a drive mode's own screen too; before, both only said it was set on the common screen. It is still one place for every page. Back without saving puts it back.
- Tested on a PC, not yet in a car. Helper and phone app as before. Tests: `acc-touch`, `bc-features`, `hud-arrange`.

## HUD Redline 1.7.70 (the probe log only what it kept before; no navigation log)

- The 2020 G30's probe.txt from 1.7.67, with the times its ACC went on and off: the ACC display never came again, and no value whose changes were kept told the ACC on from off. The accelerator does not either: it was pressed in most of the seconds with the ACC on and off alike, and speed gained without it came with the ACC off too.
- The user: the probe log keeps only what it did before (the CPU, the memory). Helper 0.15.67: `acc-check.js` and `acc-sweep.js` are taken out, nothing of the car is read for the probe log. The sweep's name filter had let raw GPS values through (`NMEARawData`), which could stand in probe.txt.
- The user: the navigation log's button goes. `navLog` is always off, also where it was on; Delete logs still deletes nav-capture.log.
- Kept: *No ACC signal* on the give way to ACC screen, and the bus telling a reader that comes back what its process knows (0.15.64).
- Tested on a PC, not yet in a car. Test: `probe-log`.

## HUD Redline 1.7.69 (Tyres & trip: smaller tyre figures)

- The user: the tyres' temperatures and psi on Tyres & trip may be about 30 % smaller. They are drawn at 55 instead of 79 (`TYRE` in `rl-hud-new.js`), in the middle of their wheel's height, and the readouts and their thin lines stand 45 nearer the car. The readouts, the gear and the mode are as large as before. HUD and cluster alike.
- Phone app 1.56: its picture shows the same. Lead-car helper 0.15.66 carries it.
- Tested on a PC, not yet in a car.

## HUD Redline 1.7.68 (the menu of a screen set to Lane lines opens)

- A cafe report: with Comfort set to the cluster's Lane lines, pressing Comfort under *Cluster: which screen to change?* did nothing, while the other modes opened. The menu failed while drawing its picture: `settings-deco.js` used three functions of `settings-ui.js` that were not handed to it. The BC pages set to Lane lines were the same.
- The picture is now kept as one layer, not a layer inside another. What the cluster shows is as before. Tested on a PC, not yet in a car. Test: `cluster-lanes` (the menu with every cluster layout, on the canvas and on the car's recorder).

## HUD Redline 1.7.67 (value check: every service the car offers, for the ACC)

- The G30's probe.txt from 1.7.65: 16 of 147 values came, the ACC display again never. What changed while driving (the gap, the brakes, standing still, the trajectory) changes without the ACC too. The user: nothing else to look at?
- Probe log on (helper 0.15.65, new module `acc-sweep.js`): the car's whole catalog is asked in batches for what it offers (about 2 minutes), the offered values read for 40 s, those that come often or are large left out, then the changes of the rest kept with their times. The values that change seldom come first in probe.txt's *ACC check*: a value going on and off with the ACC stands out there.
- And the speed, the accelerator, the gap and the brakes, a line a second while something changes, to see where the car held its speed by itself.
- Left out by name: a person, a phone, media, a place or a route, the network. A value holding text is not kept, whatever its name.
- *ACC check* keeps 600 changes a value (60 before): the first minutes of the gap had gone from that log.
- When the HUD gives way is as before. More load on the head unit while the probe log is on. Tested on a PC with a stand-in for the car, not yet in a car. Tests: `acc-sweep`, `acc-check`.

## Seats Easy Access 0.21.0 (moves by the doors and the ignition, or by the belt in P)

- The user: a choice between the moves as they are and the belt in P. **Moves by** (움직이는 때) on the screen: *Doors, ignition* (as before, the default) or *Belt, in P*: the driver's belt fastened goes to the chosen memory, unfastened to the exit position, and nothing moves by the doors or the ignition.
- A G30 (ID6.5) showed with 0.20.2 that the driver's buckle (`BeltContactSeatOccupancy` statusBeltBuckleSwitchDR) and the gear come with the ignition on. With the ignition off it is not known; the move goes then too if the value comes.
- Only in P and standing (ignition on); a change counts after 0.7 s; "none" and unknown drivers never move; a seat moved by hand after the exit move stays. Comfort's own way back after an exit move with the ignition on is stopped. New module `beltmove.js`.
- "Comfort did not move" was also shown when the seat had moved but ended short of the saved exit position. It says so now.
- Not tried in a car: Comfort's exit move with the ignition on, and the belt with it off. Test: `seats-beltmove`.

## HUD Redline 1.7.66 (the lane lines as a cluster layout)

- New cluster layout **Lane lines** (`rl-lanes`, `cluster-lanes.js`), in the cluster's list only: the HUD's lane picture over the whole centre, with the lanes beside ours, the cars there, the blind spot, the car ahead with its gap, cut-in and pedestrian warnings, and the speed and the gear at the top left. Each of the three can be moved and sized.
- *Choose the lane look* under the layouts: Basic, Basic+ or 8-bit, side lanes on or off (`clusterLaneLook`, `clusterLaneSides`), apart from the HUD's own look and kept for each BC page and mode as the Music look is. Lane colour, car colour, turn arrows and the lane warning are shared with the HUD.
- The road is never bent on the cluster (the user's choice); the HUD keeps its bend.
- The HUD's lane lines may be off: the camera is read for the cluster alone, and nothing more shows on the HUD. Without the helper or before the lines come, the car's own display stays.
- Places alone redraw it at most twice a second, warnings at once, the revs never. On a PC a whole redraw takes 10 to 20 ms; not measured on the head unit.
- Tested on a PC, not yet in a car. Test: `cluster-lanes`.

## HUD Redline 1.7.65 (value check: another value that tells the ACC is on)

- The G30's probe.txt from 1.7.62, the ACC on in it: the car offers the ACC display the app reads (FASuS 0xb50e, 0x8002, instance 1), but it never came in 24 minutes, not even once; 0x8001 of the same service came. No other cruise control value came either.
- Probe log on: *ACC check* looks wider (helper 0.15.64), up to 150 values: the rest of FASuS, the gap to the car ahead with its status, the driving assistants' interfaces, the stability control and the steering wheel's buttons. What came is listed with each change and its time, what did not by name. No position, route, person, phone or camera picture is read.
- Fixed: after a break of over 5 s between the app and the helper, a value the helper's reader had already received (the ACC, and whether the car offers it) stayed unknown until the car sent the next one (`bus.js`). Not what is wrong on that G30.
- When the HUD gives way is as before. Tested on a PC with a stand-in for the car, not yet in a car. Tests: `acc-check`, `someip-bus`.

## HUD Redline 1.7.64 (the lead-car headway drawn anew)

- The user, from the drawings shown: the first of three for the headway badge. The lane display Basic stays as it is, by their word.
- The badge (`headway-overlay.js`): the car ahead with light and shade in the step's colour (blue, amber, red with its brake lamps lit, green as it moves off, silver with Usual colour white), on its own light.
- The rule under the time gap is now a bar of the gap: full from 2.4 s, shorter the nearer; below 12 km/h from the distance, full from 40 m.
- As before: the place, the size, the figures, the colour steps and every setting (Simple / Detailed, Usual colour, Moving off).
- Load on a PC: 0.2 ms a picture, only when what it shows changes.
- Phone app 1.55: its HUD pictures show the same. Lead-car helper 0.15.63 carries it.
- Drawn on a PC, not yet seen in a car. Tests: `headway`, `hud-looks`.

## HUD Redline 1.7.63 (the camera alert without the speed now)

- The user: the speed now taken out of the speed camera alert, the other letters a little larger. The badge has two lines: what it is and how far (in a section its average). It still turns red over the limit. Children's and elderly zones follow; the speeding alert, whose one figure is the speed, is as before.
- A title with more behind it ('Slow down', a section's way left) stays at its earlier size, since it fills its line.
- Drawn on a PC, not yet seen in a car. Phone app 1.54: its HUD pictures show the same. Lead-car helper 0.15.62 carries it.

## Seats Easy Access 0.20.2 (0.20.1 could not be installed)

- The user: the update stops at 99%. On a car the Store builds the app from only the files its entry names; since 0.20.1 asks for `CDS2` (the seat belt value check), `store-build.js` also loaded a file of HUD Redline's, which is not there, and the build failed. That file is now loaded for HUD Redline alone. The app itself is unchanged from 0.20.1.
- New test `tests/store-shared.test.js` (also run by `tools/dev-test.sh`): every Store app is built from only the files its entry names.

## HUD Redline 1.7.62 (value check: the ACC on cars where the HUD does not give way)

- A cafe report (a G30, the user thinks ID6.5): HUD parts stay with the stock ACC on, though HUD · give way to ACC is on. The photo of that screen says ACC off without the bytes read, which means that none had come. The app read this as off; the ID6.5 G30's files of 2026-12-02 list the ACC display but never asked for its value.
- The screen says so now: *No ACC signal: nothing received yet*, or *this car does not offer it*. The problem report's `acc` has `offered` too.
- Probe log on: probe.txt has *ACC check* (helper 0.15.61, new module `acc-check.js`): whether the car offers the ACC display (FASuS 0xb50e, 0x8002) on instance 1 or another, each change of its bytes with its time and what the app takes it for, and the car's other cruise control values by name (the traffic sign display's, FASuS's modes). The run before is kept until the helper restarts. Read only; no position.
- The steering wheel, headlight and seat belt checks (1.6.13 to 1.6.40) are no longer subscribed with the probe log: probe.txt did not show them. The helper can still do it.
- When the HUD gives way is as before. Tested on a PC with a stand-in for the car, not yet in a car. Tests: `acc-check`, `acc-raw`.

## HUD Redline 1.7.61 (Basic+, 8-bit and the blind spot signs drawn anew)

- The user: the blind spot warning and the lane display drawn anew, also with the side lanes on. Drawings were shown first; chosen: the first of three blind spot signs and the drawn Basic+ and 8-bit. Basic and the lead-car headway badge are as before.
- Basic+ (`lane-plus.js`, `hud-art-lane.js`): cars with light and shade, a road lit towards the car with an edge either side, chevrons up to a near car ahead, a warned half that fades from its line to the middle, the lane beside us lit under a car the mirrors report.
- 8-bit: shaded cars, a kerb of red and white blocks, a warned half thinning out to the middle; the dots are as large as before.
- Blind spot signs: the two cars from above with light and shade, the other one on its own light, small while it is only there and larger as a warning, as before. Blind spot colour still sets ours, blue or white.
- As before: places, sizes and every setting (side lanes, turn arrows, lime green lane, white cars, closing speed).
- Load on a PC: 0.9 ms a picture for Basic+, 0.2 ms for 8-bit and the signs, as before or less.
- Phone app 1.53: its HUD pictures show the same. Lead-car helper 0.15.60 carries it.
- Drawn on a PC, not yet seen in a car. Tests: `lane-looks`, `blind-spot`.

## HUD Redline 1.7.60 (nine designs drawn anew, letters as large as M shift lights')

- The user: on Data logger, Analog needle, G-force + RPM rings, Sport HUD, Tyres & trip, G-G trail, Pedal gauge and Fuel economy gauge the letters are far too small; make them as large as M shift lights' are by default and draw them anew, Tyres & trip more like a real car; Arc (F80) too. Drawings were shown first and all nine chosen.
- The eight (`rl-hud-new.js`): bands, bars and figures lit from above, a soft light at the needle's or the bar's end; readouts on the HUD at M shift lights' size. They fill the HUD from y 98 to 238 (to 225 before), so they end where the danger alerts begin. Readouts in gauge mode have a thin bar or thermometer under the value; the small end numbers are gone.
- Tyres & trip: a car from above (`car-top.js`), each tyre in its temperature's colour, the readouts at both sides, four in gauge mode too (two before). Cluster default 130 % (150 % and the car 110 % before; the layout is wider now).
- Fuel economy gauge: the trip average is a cyan marker with its name instead of the Ø. G-G trail: rings at 0.6 and 1.2 G.
- Arc: the same look, places and sizes unchanged.
- Fixed: Tyres & trip kept a tyre's old temperature and pressure until the next gear or mode change.
- Load on a PC: 0.3 to 2.1 ms a changed frame (0.3 to 1.6 before), Arc half of before; the kept shades are let go a minute after the last use (`lit.js`).
- Phone app 1.52: its HUD pictures show the same. Lead-car helper 0.15.59 carries it.
- Drawn on a PC, not yet seen in a car. Test: `lit-layouts`.

## HUD Redline 1.7.59 (nixie digits on 80s digital, Ramp and Dial)

- The user: the gear stays as it was with Nixie digits on, on 80s digital, Ramp (G80 M3/M4) and Dial. The first two draw their figures as bars, not letters, and the Dial's gear is orange; only white letters became nixie figures. With the switch on, the gear of all three is a nixie figure now, and the rpm of 80s digital and Ramp.
- As before: a red gear (the limiter, Ramp's shift flash) keeps its own shape and colour; the places and sizes; everything with the switch off; the cluster.
- All HUD layouts checked: every one with a gear shows it so. Classic dial, Compass, AR navigation, Music and No layout have no gear or rpm figure to change. The layout picker's "No digits to change here" is now only on the first three of these.
- Phone app 1.51: its HUD pictures show the same. Lead-car helper 0.15.58 carries it.
- Drawn on a PC, not yet seen in a car. Test: `nixie`.

## Seats Easy Access 0.20.1 (value check: the seat belt)

- The user asked for the seat belt as a condition for the moves. Which of the car's values shows the driver's buckle is not known, so this version only shows them.
- Belt check on the app's screen (off at first; off again after 15 minutes): the belt values (`CDS2` statusBeltContacts2 and statusSeatOccupancy, `BeltContactSeatOccupancy`) and the gear are read while it is on, and each number that changes is listed with its time, also in seats.log. Counters are left out. No move uses them. New module `belt.js`.
- Tested on a PC, not yet in a car. Test: `seats-belt`.

## HUD Redline 1.7.58 (on the hour)

- The user: an "On the hour" (정각 알림) row under Weather in HUD lamps, with a sound and the clock's colour, the colour on and the sound off by default.
- Clock colour: a clock that is shown, on the HUD or the cluster (the Calm clock, Classic dial and Retro VU meters layouts and the Clock readout), is green for the hour's first minute (the VFD layout, green itself, yellow; the Classic dial's hands dark green). Nothing is added to a screen without a clock. A nixie clock is the plain bold one in that minute.
- Sound: one of the car's sounds plays once as the hour turns, with or without a clock shown; a warning's sound comes first. Its number is chosen on the same screen or in Alert sounds, which now has 13 rows. No sound when the app starts just after the hour or the car's clock is set.
- The hour is the Clock time setting's (Korean time in the Korean version).
- New module `hour-chime.js`. Tested on a PC, not yet in a car. Tests cover every layout with a clock.
- Phone app 1.50: the same settings, an "On the hour" (정각 알림) item under Weather in the HUD editor: the clock colour and the sound on or off; the sound's number is chosen in the car alone, where it is heard (the user). A screen keeps only what was chosen there; otherwise the car's own settings hold. Lead-car helper 0.15.57 carries it.

## HUD Redline 1.7.57 (Ramp, drawn anew)

- The user, from Figma drawings: Ramp (G80 M3/M4) lit from above, on the HUD and the cluster. The band starts slightly blue, then white, yellow and red towards the redline, with a soft light at its end; the part ahead is glass, yellow and red near the redline. The alert blocks and square figures have a light gradient; unlit blocks show the colour they will have.
- As before: places and sizes (the parts are measured by the earlier drawing, so saved moves and sizes stay right), when the blocks light, the red flash at the shift point, electricity's colour.
- Load, on a PC: drawing the moving parts 0.38 ms instead of 0.42, less picture data sent. The shades are kept while Ramp is drawn (1 to 2 MB) and let go a minute after it was last drawn; another design never makes them.
- Phone app 1.49: its HUD pictures show the new Ramp, and the turn arrows, lane arrows and alert badge of 1.7.54 to 1.7.56. Lead-car helper 0.15.56 carries it.
- Drawn on a PC, not yet seen in a car.

## HUD Redline 1.7.56 (the speed camera alert, drawn anew)

- The user, choosing from five drawings (Figma and Canva): the vehicle alerts' badge in relief. The speed limit sign, the camera and the traffic light are lit from above, and the way left is a row of 14 lights instead of a thin line. Speed cameras, sections, children's and elderly zones and speeding share it.
- The letters are bolder and larger (the user): the camera's name, the distance and the speed now.
- As before: the border and background shown or not (Vehicle alerts), what it says and when it comes, the colours for within the limit, a zone and over the limit, the place and the size.
- Fixed: in a section the Korean title said '좌 4.2 km' (left as the side) for the way left; now '4.2 km 남음'.
- Drawn on a PC, not yet seen in a car. The phone app (1.48) and the helper (0.15.55) are unchanged; the phone app's own HUD preview shows the earlier badge until its next version.

## HUD Redline 1.7.55 (the turn arrows, drawn anew)

- The user, choosing from four Figma drawings: the arrow lying on a road, in the app's three styles; Basic as the drawing without a road. 3D is a thick arrow on a road seen from the driver's seat, Glow a white arrow lit in the arrow colour on the same road, Basic a bevelled arrow alone with the roads not taken in grey.
- Every maneuver is drawn (`nav-road.js`), no picture files: turns, U-turns, lane changes, forks, side roads, keep left / right, motorway entries and exits, roundabouts with the exit's own angle and number, and the destination as a red pin. The turn after the next one uses the same arrows without the road.
- As before: the arrow and text colours, red near the turn, the distance steps, the place and size, and the settings. Neon now has the shapes of the other colours instead of its own pictures. The HUD, the cluster's guidance and the settings' preview share the drawing.
- The lane guidance is unchanged. Drawn on a PC, not yet seen in a car.
- The phone app (1.48) and the helper (0.15.55) are unchanged; the phone app's own HUD preview shows the earlier arrows until its next version.

## HUD Redline 1.7.54 (the lane guidance's arrows)

- The user, with a photo of the HUD: the lit and unlit arrows differed in thickness and height, the lanes were too narrow and the lines between them hard to see. Then, with a sheet of lane arrows: shorter and thicker, and a lane for straight on and a turn as one arrow that branches.
- 3D, Basic and Glow now draw the same lane arrows, all of one height and thickness, lit or not. A lane with several directions is one stem that branches; the way to take is lit, the rest grey. The lanes are wider (40 instead of 29 at 100 %, narrower from six lanes) and the lines brighter and thicker. A board with more or wider arrows than fit makes all its arrows smaller together.
- The turn arrow, the place and size of the lane guidance and its settings are unchanged. Drawn on a PC, not yet seen in a car.
- The phone app (1.48) and the helper (0.15.55) are unchanged.

## HUD Redline 1.7.53 (Waze is now called Map)

- The user: Waze to Map everywhere. "HUD · hide Waze" is "HUD · hide Map" (HUD · Map 가리기), and the settings' other texts and the guide follow. The setting's key (`hudHideWaze`), values and behaviour are unchanged. Older entries of the histories keep the names of their time.
- The phone app (1.48) and the helper (0.15.55) are unchanged.

## HUD Redline 1.7.52 (the cluster's giving way, renamed)

- The user: the cluster's "Give way while Waze guides" is about Map on cluster, not Waze alone. It is now "Give way to Map on cluster guidance" (Map on cluster 안내 시 양보), with its note, the mode list's short form and the turn zoom map's hint. The setting's keys, values and behaviour are unchanged.
- "HUD · hide Waze" and the other places that name Waze are as before.
- The phone app (1.48) and the helper (0.15.55) are unchanged.

## HUD Redline 1.7.51 (a phone's turn without its distance)

- The user, with photos of Guidance now (1.7.50): over CarPlay TMAP gives `RIGHT 60 m`. Naver Map gave nothing (guiding on, information off, the list empty) until its own switch CarPlay HUD was turned on, then `intersection LEFT` with the distance blank and its unit NONE. The app took a turn only with a distance, so it left the HUD to the car.
- A turn in a phone's event list whose distance is left out is now drawn: the arrow, its text and the lanes, no distance. A distance that cannot be read, or no direction, still is not. One blank reply after a distance keeps that distance for 2 s at most. The car's own navigation is as before.
- The turn zoom map does not show for a turn without a distance (when to show it is not known); its page says so.
- Guidance now says that the navigation app sends no turns, and to turn on CarPlay HUD in its settings if it has one, when CarPlay guides without turn information (Atlan too, the user's photo).
- The phone app (1.48) and the helper (0.15.55) are unchanged.

## HUD Redline 1.7.50 (the turn zoom map: Map on the cluster)

- The user: Hidden is simply off, On follows the cluster (Stock shows the map; a layout shows it as its giving way is set). `zoomMapCluster` was only for modes whose cluster is Stock, and its row was only listed then; now the row is always there and Hidden also stops the cluster's giving way to a phone's guidance, so the layout stays. The car's own navigation is still given way to, and a BC page set to step aside still does.
- The user, from the car over CarPlay: first calibration values for Atlan, KakaoNavi, TMAP and Naver Map in each box size.
- The user: KakaoMap, Atlan and Naver Map show no guidance on the HUD over CarPlay; TMAP does. Not seen in the car; from the code, two ways this app left out guidance the car may have. A phone counted as guiding only by `projectedGuidanceActive`; an app that sets only `projectedGuidanceMetadataAvailable` now counts too while the car names that phone as its guide (not a route that was active and ended). And when the car names no guide (NONE, OTHER) while its own navigation is idle and one phone alone says it guides, that phone is the guide. The car's own route, and two phones at once, are left as before.
- Guidance display → Guidance now also shows each phone's two flags (guiding, information), and the first event of the route's list when it cannot be drawn (kind, direction, distance; no street name), so a photo tells what the car got.
- "Cluster now" → Yield says so when that is why the cluster does not give way.
- The phone app (1.48) and the helper (0.15.55) are unchanged.

## HUD Redline 1.7.49 (the turn zoom map: less work)

- The user: the music cut out over wireless Android Auto while calibrating with the turn zoom map on. The cause is not known yet (nothing measured in the car); this lowers the head unit's work only, not what the phone sends over Wi-Fi.
- `zoomMapRate` (Map movement: Smooth 30, the default the user chose, or Light 15): the box's layer asks cluster-render for `others_fps` 15 while it shows, so the map is written, and its pictures made, at most 15 times a second. Every other app's video is held too, the cluster's map included. A renderer older than 0.8.0 ignores it.
- The calibration hosts the map anew only once its values have rested for half a second.
- `pictures.sock` is no longer kept open all the time: Maps on cluster copies each picture for whoever is connected. While the map is hosted it is asked every 5 s whether there is still a map (30 s with no turn near); it stays open only to draw a copy (the cluster's map kept), on the options page, or while there is no map. A map that goes away while hosted now takes its box with it.
- The phone app (1.48) and the helper (0.15.55) are unchanged.

## HUD Redline 1.7.48 (the turn zoom map: values found in the car)

- The user, from the car over Android Auto: first calibration values for Atlan, KakaoNavi and TMAP in each box size, 100 % in Large and more the smaller the box (Atlan 150 / 130 / 100 %, up-down +30 / +60 / +85; KakaoNavi 150 / 120 / 100 %, 0; TMAP 130 / 120 / 100 %, 0 / 0 / +20).
- The calibration is kept for each box size (`zoomMapCal` keys `A.atlan.small`), chosen on its page too. One kept by 1.7.46 / 1.7.47 for all sizes holds until set again, but not for apps that have found first values now.
- The user: Naver Map's box is the same as the others'. It was shown whole, a flat band in the box. Over Android Auto its first zoom is the widest (60 %, up-down +80, a guess), as it sends an arrow and no map.
- The phone app (1.48) and the helper (0.15.55) are unchanged.

## HUD Redline 1.7.47 (the turn zoom map's three sizes)

- The user: 1.7.46's Small box (168 x 162) is now **Normal**, still the default; **Small** is 20 % smaller (134 x 130) and **Large** 20 % larger (202 x 194). 1.7.46's Large (328 x 228) is gone: saved as Large, it takes the new Large. Each size shows the same part of the map, so the calibration holds for all.
- The setting's values are `mini` / `small` / `big`, `small` the normal one, so what 1.7.46 saved keeps its size.
- Phone app 1.48 has the three sizes; lead-car helper 0.15.55 carries it. Not tried in a car.

## HUD Redline 1.7.46 (the turn zoom map)

- The user: the phone navigation's cluster map cut out and enlarged on the HUD before a turn, like [idrive7-cockpit-plus](https://github.com/Hyperionism/idrive7-cockpit-plus), but in this app (none of its code used). **Turn zoom map** in the NAV tab, **off at first** (`zoom-map.js`). It needs **Maps on cluster** 0.11.4+ from the Store (its background tool waze-on-cluster 0.21+) with Show on set to Cluster, and a phone navigation guiding (Android Auto or CarPlay).
- Shows from 300 m or 500 m before a turn, stays when the next turn is already that near, grows by up to 20 % by 100 m (can be off). Two box sizes; moved in Position / size, not resized. It lies under the layout, the arrow and the alerts. With no map there is no box and the arrow is as before. The page says how it stands and why nothing shows.
- **Calibration**: zoom, left / right, up / down and the height of the cross as numbers, kept for each connection and each navigation app (Atlan, KakaoNavi, TMAP, Naver Map, other). The car goes on the cross, in the middle of the box at first, and stays there while the map grows. The first values are a guess. Naver Map is shown whole.
- The user: a drive mode or BC page set up by itself follows *All modes common* for this feature's settings (and on / off until switched there itself); its place is each screen's own. A screen taken over from the phone app for one mode or page keeps what was made there (`bc-features.js` `FOLLOW`). The other features stay wholly apart (1.7.26).
- Where the drive mode's cluster is left to the map, that map can be hidden or stay there (only then is the picture copied here, up to 8 times a second; otherwise cluster-render places the map itself).
- **Stock · Waze map** is now called **Stock · Map on cluster**.
- The NAV tab's rows are a little lower, so that six fit above the notes.
- Phone app 1.47: the turn zoom map among the features and in the Decorate tab's picture. Lead-car helper 0.15.54 carries it.
- **Not tried in a car**: what map each navigation app sends to the cluster is not known. Tests: `zoom-map`, `worker-navigation`.

## HUD Redline 1.7.45 (the electric bar from the battery's own power)

- The user: learn how [ghidorsi/bmw-330e-themes](https://github.com/ghidorsi/bmw-330e-themes) (MIT) handles electric driving and use it. The blue bar came from the cluster's eDRIVE needle alone, whose scale is not known and which went away under power for a driver of the cafe (1.7.18). It now shows the **motor's kW**: the high-voltage battery's voltage x current from its unit, read only (`hv-power.js`, written anew; the identifiers and scales are theirs and the upstream Redline app's). That project saw it answer in a 2022 330e.
- What the battery gives besides the motor (air conditioning, heater, 12 V side) is learned standing and taken off driving, at most half of the reading. Standing, the bar is empty, not the air conditioning's.
- Full is 80 kW, or more once the car held more; charging is full at 40 kW and shows from 0.7 kW. The needle still fills the bar while the battery unit does not answer.
- Asked about three times a second and only while driven with the engine off; mostly one short question, the voltage being kept 8 s. Not while Comfort moves a seat. A car without such a battery is asked rarely (a 48 V one never counts).
- The high-voltage battery's charge stays 10 minutes without an answer, not 3.
- **Electric power check** also shows the battery's kW, V and A and the motor's part.
- Not tried in a car. Helper and phone app unchanged. Tests: `edrive`, `electric-check`, `worker-navigation`.

## HUD Redline 1.7.44 (several parts sized together in the phone app)

- The user: with several parts chosen in the phone app, their size could not be changed. It was made for one at a time.
- Phone app 1.46 (`web/engine.js` `groupScale`): the size slider also with several chosen, upright and on its side. All by the same factor about their middle, as the car's arrange screen does it. Where the HUD has no room for wider gaps they stay, and what would reach past the edge is moved inwards. One drag is one undo.
- The number shown is the largest one's size; none goes under 50 % or over the HUD's largest. Width or height alone: one part at a time, as before.
- Lead-car helper 0.15.53 carries it. The car app is otherwise unchanged. Not tried on a real phone. Test: `phone-sizes`.

## HUD Redline 1.7.43 (Android app download at the top, Evening mode in HUD lamps)

- The user: a menu at the top for downloading the Android app, its own screen with the APK and the linking with the car. **Android app download** is at the top of Basic settings: on the left a QR of the APK on GitHub (over the phone's own internet), on the right the Phone link page's QR and six digits, with a button that switches Phone link on when it is off. Opening the screen changes no setting; the pairing page closes with it. Phone link in HUD lamps stays.
- **First setup helper** moved from the last row of Basic settings to the first (the user), above it.
- **Evening mode** moved from Basic settings into HUD lamps (the user). What was chosen is kept.
- The Korean name of **Export settings** (Favorites, bottom) is now 폰으로 보내기 (the user). The helper's page says so too.
- Lead-car helper 0.15.52 (that page's words only). The phone app is unchanged. Not tried in a car. Test: `phone-app-menu`.
- 기본설정 맨 위로 **처음 설정 도우미**를 옮기고, 그 아래에 **안드로이드 앱 다운로드**가 생겼습니다. 왼쪽 QR로 APK를 받고 오른쪽 QR이나 숫자로 차와 연동합니다. **저녁 모드**는 HUD 표시등 안으로, 즐겨찾기의 **설정 내보내기**는 **폰으로 보내기**로 바뀌었습니다.

## HUD Redline 1.7.42 (Japanese song titles, bolder camera letters)

- The user: a Japanese song title came out as `??` on the HUD, and signs came out broken too. The fonts in the package had no kana, no accented letters and few signs, and the Latin ones an empty box for the arrows.
- Now drawn: Japanese (kana and the 6,355 kanji of JIS X 0208), accented Latin, Greek, Cyrillic and signs such as ☆ ♪ ♥ □ ①, mixed with Korean and English in one title. An emoji, which the fonts still lack, is left out instead of a `?`. Simplified Chinese beyond the shared characters is still `?`.
- How: `more-glyphs.pack` (Noto Sans CJK Bold, 1.7 MB, `tools/more-glyphs/build.py`), read a page at a time and only for a text with such a letter (`more-glyphs.js`); other texts are drawn as before. The settings screen, drawn by the GPU renderer, does not use it.
- Japanese lyrics, left out until now for want of letters, can show too.
- The user: the enforcement camera's letters bolder. The badge's Hangul is in the true bold face, all its letters are thicker and its title is white. Its size and place are the same.
- The helper and the phone app are unchanged. Not tried in a car. Test: `more-glyphs`.
- 일본어 노래 제목과 특수 기호가 `??`나 빈 네모로 나오던 것을 고쳤습니다(일본어 가사도 나옵니다). 그림 이모지는 `?` 대신 빼고 보여 줍니다. 단속 카메라 알림의 글자를 더 진하게 했습니다.

## HUD Redline 1.7.39 (warnings and greetings hide other apps on the HUD)

- The user: a danger alert, a vehicle alert, an open door, the parking radar, the greeting and the goodbye hide other apps on the HUD too; the greeting and the goodbye also hide the cluster.
- While one of them shows, other apps' HUD pictures drawn through `cluster-render` (Waze on Map, the original Redline) are hidden, and come back after it. Our own layout and features stay as they were. A cut-in or pedestrian warning on the lane picture counts too; the engine warm-up badge alone does not.
- How: a layer of a few black pixels, `exclusive`, above the others and below all of ours (`others-off.js`); the HUD face, a content layer, is lifted above it meanwhile (`controller.js` `lift`).
- The cluster's greeting already hid the layers below it; its layer is now higher (z 900, was 120), so apps drawn above 120 go too.
- The car's own displays (speed, limit, ACC) stay, and so does an app that draws in the `alert` class or higher than ours. Not in a drive mode on the stock display, nor in the settings' preview. No setting.
- The helper and the phone app are unchanged. Not tried in a car. Test: `others-off`.
- 위험 알림, 차량 알림, 문 열림, 주차 레이더, 환영 인사, 작별 인사가 나오는 동안 HUD의 다른 앱 그림(Waze 등)을 가립니다. 환영·작별 인사는 계기판의 다른 앱 그림도 더 확실히 가립니다. 순정 표시는 그대로입니다.

## Seats Easy Access 0.20.0 (cars where Comfort never sees the ignition)

- The G30 530i (ID6.5) of 0.19.2 / 0.19.3: Comfort said off all along, while the head unit's power state read `FULL_ON_USER_ON` with the ignition on and `ENTERTAINMENT_MODE_USER_..` once switched off. On such a car the power state now stands in for Comfort's `carOn`: the exit position at the switch-off, the memory on the door shut or 8 s after the ignition on.
- Only there: a car where Comfort said on even once keeps going by Comfort alone (kept in `drivers.json`, `ignition`), and goes back to it for good if Comfort says on later.
- Safety: it starts after one drive, once Comfort's "parked" was seen going from true to false with the power state on for 30 s, so Comfort does know there when the car rolls. The display or the sound switched off (`FULL_ON_USER_OFF`), a drop under 2 s and names that tell nothing do not count as off.
- Until that drive the screen says *On · works after one drive*. Long power state names no longer run over their label.
- Not tried in a car. An auto start-stop stop leaves the power state as it was: on the user's car (2026-12-12), and on such a car (the user's three photos of 2026-12-28: `FULL_ON_USER_ON` with the ignition on and with the engine stopped by it, `ENTERTAINMENT_MODE_USER_..` switched off). Tests: `seats-ignition` (new).
- 시트 0.20.0: Comfort가 시동을 켜도 계속 '꺼짐'으로 알려 주는 차에서는 iDrive의 전원 값으로 시동을 판단합니다. 한 번 주행한 뒤부터 작동합니다. Comfort가 시동을 알려 주는 차는 전과 같습니다. 긴 전원 값이 글자와 겹치던 것도 고쳤습니다.

## MSA value check 0.1.0 (a new app: can auto start-stop be switched off from an app?)

- The user: a separate app that only reads the auto start-stop (MSA) values. Korean, iDrive 7. It has no setter and no method in its package, so it sends nothing to the car.
- It shows whether the car offers MSA (`statusMSAAvailability`), the button's state, the setting, ECO PRO's forced MSA, and the last seven changes in order, all in one photo.
- From the user's car's own interface list: the setter that may switch MSA is `FES.fesDriveStrategy` (`statusMSAActivation`). Not used here. See [the investigation](docs/START-STOP-INVESTIGATION.ko.md).
- Not tried in a car. Test: `tests/msa_check/msa-check.test.js`.

## HUD Redline 1.7.41 (the phone app links as soon as Android Auto does)

- The user: Android Auto connected, the phone app not linked, so no lyrics; it linked after some trying about. The app went by the Wi-Fi's own news, gave up after 6 tries (no Wi-Fi of the car's) or about 6 minutes, and looked through all of a Wi-Fi's addresses only while it was open. Which of these it was on that phone is not known.
- Phone app 1.45 (`Auto.java`): Android Auto's own word whether it is connected (the state androidx.car.app's CarConnection reads). Once connected the car is looked for at once, at all addresses, with the phone kept awake up to 10 minutes, and not given up; then a round every 45 s instead of 3 minutes, so the car's wish for lyrics is known soon.
- A button in the connection tab lets the user take the app out of the phone's battery saving, which may hold it back while the screen is off.
- The user's later photo (the lyrics screen opened, then it linked): that screen only shows the state and starts nothing; four songs were already waiting there.
- Lead-car helper 0.15.51 carries it. The car app is otherwise 1.7.40. Not tried in a car or on a real phone. Test: the phone app's `AutoTest`.

## HUD Redline 1.7.40 (the RPM gauge in 30 rpm steps by default)

- The user: "each 30 rpm of change, at 20 frames a second, as the default". **RPM gauge steps** (Hidden settings) is 30 by default, was 60 since 1.5.99; **RPM gauge frames** stays 20. A value chosen there before is kept.
- The 20 frames a second now start one chosen step away from the car's rpm (30 by default), was 60 whatever the step; never under 30, so the 10 rpm step does not hold an idling engine at 20 frames.
- Cost, simulated: a steady climb of 200 rpm a second repaints the gauge 6.6 times a second, was 3.3. An idle wandering by 25 rpm either way repaints it about 80 times a minute, was 2. The 60 rpm step in Hidden settings still holds it.
- The helper and the phone app are unchanged. Not tried in a car. Tests: `rpm-frame-rate`, `rpm-ease`.

## HUD Redline 1.7.38 (lyrics over the phone app, no hotspot needed)

- The user: Android Auto connected, the hotspot off, and the lyrics screen says the internet is not connected. The lyrics only used the Store's uplink, the car on the phone's hotspot.
- With the phone app linked, the lyrics' site is now asked over the phone's own internet (`lyrics-net.js` `PhoneWay`; helper 0.15.50 `lyrics-way.js`, `POST /msg/lyrics`; phone app 1.44 `Lyrics.java`). The phone is told in its own round that the car wants it, then waits at the car for requests; it asks lrclib.net's search only and sends back what the app reads. The hotspot goes first when it is there; the phone when that does not get through, for ten minutes.
- The lyrics screen says which way is used, and names the phone app when there is none.
- `bundle.js`: FineVu's camera data left out of the phone app, as the public list's is.
- Not tried in a car or on a real phone. Tests: `lyrics-phone`, the phone app's `LyricsTest`.

## HUD Redline 1.7.35 (1.7.34 taken back, a note that BC mode is set apart)

- The user: take 1.7.34 back, and say where the features are set that BC mode has to be set separately. The names of the screens that differ and the button that set them the same are gone from the **Traffic light** screen; the settings work as in 1.7.33.
- The note is on the lists (Navigation display settings, HUD lamps, Alerts) and on each feature's own screen: BC mode and the drive modes set apart are set in **HUD display setting** (`settings-ui.js` `apartNote`).
- The helper and the phone app are unchanged. Not tried in a car. Test: `apart-note`.

## HUD Redline 1.7.34 (the traffic light switched off, yet still showing)

- A report: the traffic light is off on its screen, yet it goes on showing. That screen sets the common screen only; a drive mode or BC page set up by itself keeps its own setting (since 1.7.26 wholly), and nothing said so there. Reproduced with a mode of its own; that it is this in the reporter's car is concluded from the photo (the camera's lights were still counted while off), not measured.
- The **Traffic light** screen names the screens that show now and have it otherwise, with one button that sets them the same (`settings-deco.js` `apartScreens`, `drawApart`). Only that setting changes there. A favorite is named only: it stays as registered.
- The helper and the phone app are unchanged. Not tried in a car. Test: `light-apart`.

## HUD Redline 1.7.33 (FineVu's speed camera data in the app)

- The user: FineVu (파인뷰) approved the use of its speed camera data by mail (free of charge, not commercial, the source named); put it in the app.
- `fine-cams-data.js`, from the `speedcam.bin` of 2026-12-01 by `tools/speed-cams/fill.js`: only the 17,024 of 39,651 cameras that the app's list uses (11,599 added, the way of 2,756 filled in). The file itself is not in the repository.
- `speed-cams.js` merges it as it does the driver's own file, which takes its place when there is one. A newer public CSV is applied first, as before.
- The source is named on the **Speed cameras** screen, in the data file, NOTICE, the READMEs and the guides.
- The helper and the phone app are unchanged. Not tried in a car. Test: `my-cams`.

## HUD Redline 1.7.32 (the public speed camera list's CSV uploaded, an iPhone's QR upload)

- The user: the public list's file, uploaded whenever it is updated; one button, the kind found out by itself; by the phone app, or straight from the car's QR code, an iPhone too.
- Lead-car helper 0.15.49 (`cams.js`): the CSV of 전국무인교통단속카메라표준데이터 (cp949 or UTF-8, alone or in a zip), the whole country's only, kept apart as `pub-cams.bin`. Read some rows at a time. Uploads up to 16 MB.
- `speed-cams.js` `Update`: the app's list brought up to it. A camera still there (30 m, also by the place the public list has for the 510 moved ones) keeps its place and way and takes the new limit; one gone goes, a new one comes without a way. Section starts and ends stay. Older than the app's list: not used. The driver's own file fills up the result.
- `tools/speed-cams/build.py` takes the CSV before `places.py` too and writes the moved ones' public places; the list itself is the same.
- The car's file screen shows each kind; Delete goes back to the app's list. The QR page reads the file before it sends it and has words for an iPhone. Phone app 1.43 the same.
- Not tried in a car or on a real phone. Tests: `my-cams`, the phone app's `ScreenTest`.

## HUD Redline 1.7.31 (the registered car found again at another address)

- The user: Android Auto is connected, but the phone app says *not connected*; *Find the car* does find it. The app only asked the address kept at registering, while the car answered at another one (concluded from the screenshot and the code, not measured in the car).
- When the kept address does not answer, the app looks for the car in the network the phone is in: in the background only the one that gives out the Wi-Fi, and the neighbours on the phone's own hotspot; the whole Wi-Fi only while the app is open. Every 20 s, at most 18 times in one network. The new address is kept only when that car opens and answers what is sealed with the registered key (`Moved.java`, `Pair.ours`).
- *Find the car* on a registered car links it without the digits. After registering or finding, the battery and the weather go at once. The texts say that it is HUD Redline's own screen that must be open, not Android Auto's.
- HUD message app **1.42**, lead-car helper 0.15.48; the car app's own code is unchanged. Not tried in a car or on a real phone. Test: `MovedTest`.

## HUD Redline 1.7.30 (the BC pages matched with one button, the sounds beside the alerts)

- The user: the first page found in the car and *Start: the first page* pressed, nothing happens; the BC screen should be put to it. That button only chose where the next start of the app begins counting. New beside it: **The car shows page 1: match** puts the count to the first page and shows its screen at once, and says so for four seconds, also when it was there already. The setting is named **App start: page 1 / last page**. On the HUD's and the cluster's first screen.
- The user: the warning sounds' settings are gone. They were where they have been, the last row of *HUD lamps*, not among the alerts: **Alert sounds** is in *Basic → Alerts* too now.
- The user: the alerts need the window that chooses the sound. The chooser of the *Alert sounds* screen (off / on, `<` number `>`, Listen) is in each alert's own window: cut-in, pedestrian / cyclist (these had off / on only), tyre pressure, ice and cold tyres, rest, battery low, door open. The same settings as that screen. The engine warm-up, the DPF and the vehicle alerts (speeding, school zone, camera) have no sound in the app.
- The helper and the phone app are unchanged. Not tried in a car. Tests: `bc-sync`, `alert-sounds`.

## HUD Redline 1.7.29 (the bar and the circle alert as one on the phone)

- The user: no whole layout to choose on *Jam top alert bar* and *Jam circle alert*. On the phone these two designs never had it (a Redline layout's first part is its whole, theirs is the RPM gauge). **Whole layout** is first in the list now: dragged, moved by the arrows, sized (width and height too) and put back as one, exactly the places and sizes the car's own button gives; the readouts' empty places go along. In *several* it takes all of the layout's parts in or out. The car's button was there and works; its code is unchanged.
- HUD message app **1.41**, lead-car helper 0.15.47. Not tried on a real phone. Test: `phone-whole`.

## HUD Redline 1.7.28 (the parking radar that did not show)

- A cafe report (G30 LCI, iDrive 7, 1.7.25): in R everything goes and the parking radar does not come, nor in Position / size; it did some weeks ago. Two states of the code give exactly this: the radar's picture refused once by the renderer (its pixel memory full, too many layers), as each overlay kept the refused layer and never asked again, and a leftover `hudPdcHidden`. Which one it was in that car is not known.
- A refused or lost HUD overlay is made again under its ref with its whole picture while it should show: after 2, 5 and 10 s, then every 30 s (`overlay-hold.js` `tick`, `cluster_render_client.js` `renew`). For every HUD feature drawn through it, not only the radar.
- What is under the radar is hidden, and messages wait, only while the radar can be shown (`pdc-overlay.js` `usable`). With the renderer's memory full for good the radar still does not come, but the rest stays.
- Parking radar **On** clears a leftover Hidden. The problem report's `pdc` says whether the picture was refused, why, and how often it was asked again.
- The helper and the phone app are unchanged. Not tried in a car. Test: `layer-retry`.

## HUD Redline 1.7.27 (the gear as a readout, nixie digits on Readouts only)

- The user: the gear with its number among the auxiliary items ("D4 S1 M1"). **Gear position** is one, for the HUD and the cluster, as text or in the gauges' place (it has no bar). It says what the layouts' own gear says, `--` when not known, and the gear is asked of the car while only this readout shows it. As the clock, it is not on Hexagon and Classic dial with their upright gauges.
- The user, from mock-ups: **Nixie digits** also on the **Readouts only** layout, where it had no figure to change: the values, with their decimals, degrees and per cent. The names keep their colour (the user's choice), and a cold blue or hot red value its plain bold figures.
- HUD message app **1.40**, lead-car helper 0.15.46: both on the phone too. Not tried in a car or on a real phone. Test: `gear-readout`.

## HUD Redline 1.7.26 (every screen keeps its own settings)

- The user: lane lines switched on in the third saved screen came on in the first too. That was the choice of 1.7.3 (feature settings the same in all saved screens); now what is saved stays in its own screen. A new screen still starts with the feature settings changed last. Screens already changed together stay as they are.
- In the car too: a HUD drive mode set up by itself is wholly apart. Since 1.7.9 it kept only what was changed there and followed the common screen for the rest; now all of its screen is kept, and only the modes never set up follow *All modes common*. Modes set up before are kept as they show the first time the app is opened (`settings-deco.js` `modesApart`). BC pages were apart already.
- HUD message app **1.39**, lead-car helper 0.15.45. Not tried in a car or on a real phone.

## HUD Redline 1.7.25 (eight saved screens)

- The user: eight screens on the phone instead of six, and as many in the car's *From phone* list. Up to six are shown as before, in three columns; seven and eight in four, with a smaller picture and the date and the HUD size on lines of their own.
- HUD message app **1.38**, lead-car helper 0.15.44; all three hold the limit, so an older helper or car app shows the first six. Not tried in a car or on a real phone.

## HUD Redline 1.7.24 (a saved screen copied in the phone app)

- The user: copy a screen into a new one, under *New screen* in the phone app's list. A row there asks which saved screen (its picture, name and layout; with only one it is taken at once) and opens the same screen under a free name. It is kept once saved; the first one stays as it is. The button inside a screen stays.
- HUD message app **1.37**, lead-car helper 0.15.43. The car app's own code is unchanged. Not tried on a real phone.

## HUD Redline 1.7.23 (the phone's battery did not show)

- The user: the phone's battery is chosen as a readout, but no charge comes. Found in the code: the phone app's switch *배터리가 적을 때 알림* (the news at 15 %) also stopped the charge itself. Now the charge always goes to the car, and the switch is only for the news. Whether this was the cause on the user's phone is not known.
- The phone app tells the charge as soon as it or the charging changes, not only every 3 minutes, and an alarm wakes a sleeping phone for the next round while it is with the car.
- The helper keeps the last charge and gives it to an app that connects later (the app started again); its age counts from when the phone told it.
- The phone app's 알림 tab shows the charge the car got last, with its time, and has *배터리 지금 보내기* (send now). The car's readout picker says when nothing has come from the phone.
- HUD message app **1.36**, lead-car helper 0.15.42. Not tried in a car or on a real phone. Tests: `phone-link`, `phone-readout`, `LinkTest`.

## HUD Redline 1.7.22 (what is being set stays on the HUD with nothing selected)

- The user: the whole layout made smaller in the car is large again once it is not selected any more. The size was kept; the HUD showed something else. A selected part's preview shows what is being set; with none selected the HUD went by the drive mode: its differences from the common screen, its whole screen, its favourite, or the BC page's features.
- The code of 1.6.99 and 1.7.4 meant to prevent it for the features, but the background app never read `bcEditBefore` (not one of its setting keys), so it never worked in the car. It is read now, and `mode-fav.js` `Editing` does the same for whole screens and favourites.
- The user: moved and resized it changes in the arrange screen, the real place does not. HUD arrangement in Basic settings always set the common screen; with a drive mode's own screen (or a BC page with its own features) on the HUD it sets that one up now, and a mode set to a favourite is said on both screens.
- HUD message app **1.35** (lead-car helper 0.15.41), the user: a saved screen held down in the list asks whether to delete it. Letting go presses nothing, and scrolling the list does not ask.
- Only while the settings screen is really shown; a mode on the stock display stays on it. New test `edit-shown`, on the background app's own lines.
- Not tried in a car.

## HUD Redline 1.7.21 (tyre pressures of a car set to psi or kPa)

- A cafe report with a photo: the greeting's tyre pressure read 493 psi. The car sends the tyre pressures in the unit set in the car (0.1 a step); the app always took them for bar, so 34.0 psi became 34 bar = 493 psi. The unit is now told from the values (bar, psi and kPa pressures of a road car do not overlap), as the original Redline and Car Vitals do. This covers the greeting's briefing, the tyre pressure alert (which could not come on in such a car) and the Tyres & trip layout.
- The alert's number is no longer rounded to 0.1 bar first, which could be 1 psi off in a car set to psi.
- Not tried in a car yet.

## HUD Redline 1.7.20 (no From phone in Favorites)

- The user, from a mock-up: From phone is not needed on every favourite's row. Taken out; Register, Load and Check settings are wider. A phone screen goes into a favourite by taking it over in HUD display setting and registering it.
- The turn after the next one in the Glow style: its arrow is a little smaller, the box cut off its foot.
- HUD message app **1.34** (lead-car helper 0.15.40): its Decorate tab no longer names Favorites as a place with the button.
- Not tried in a car or on a real phone.

## HUD Redline 1.7.19 (the sizes in sight in the phone app, the next turn's arrow in the chosen style)

- The user: the size is gone in the phone app. A part chosen in the list under 배치 stays under the finger, so its size, above the list, was scrolled away behind the picture. The size row (whole / width / height and the slider) is now under the picture and its buttons, always in sight; on a low screen in one line. HUD message app **1.33** (lead-car helper 0.15.39).
- The car's Position / size screens were checked: whole / width / height are there for every part but the whole layout, the AR street name and messages, as in the phone app.
- The user: the turn after the next one should follow Drawn / 3D / Glow. Drawn and 3D did; with Glow its arrow was the 3D one and now glows (car and phone app).
- Not tried in a car or on a real phone.

## HUD Redline 1.7.18 (the electric bar's empty moment kept, the music line only for a new song)

- A plug-in hybrid driver of the cafe: the electric bar filled to its end in 4th gear and was gone in 5th at 60 km/h with the pedal pressed. What the car sent then is not known, so **Electric power check** keeps it now: the values before the drive value was none (15, over 100), that pair and the speed (**Value gone**, one on the move before a parked one), and the last few (**Last values**).
- Two faults in the bar whatever the cause: a value over 100 emptied it, now it is full; once the car sends per cent, 15 is 15 % and not nothing. The scale (full at 10 or the largest seen) stays until the car's values are known, so the bar may still empty.
- The same driver: with the radio on, a song of the USB came up now and then. With **New song, 3 s** any moment the line was covered (the ACC display, an alert, a message) made the same song a new one. It is remembered now, for each source. A paused song goes from the line in both ways of showing it, once its source was seen playing; one that never says it plays is shown as before. The Music layout and the cluster are unchanged.
- Not tried in a car. Helper and phone app unchanged. Tests: `edrive`, `electric-check`, `music-layout`.

## HUD Redline 1.7.17 (the preferred lane)

- A CarPlay driver of the cafe: when two lanes turn right, CarPlay and the car's own HUD mark the better one, HUD Redline showed both alike. The user, from mock-ups: a tile in the arrow's colour behind that lane.
- The car sends it with the lanes (`recommendedCarPositionLaneIndex`), unread until now. It is marked only when more than one lane fits the route and the index names one of them; otherwise the lanes look as before. The Navigation Focus layout marks it too.
- The car's own navigation says it another way (the user's logs of 2026-12-24 and 26: no index, only the preferred lane highlighted, the others that fit just with their directions). Those others were grey; now every lane that fits is lit and the preferred one has the tile, as with CarPlay.
- Android Auto sends no lanes. Not tried in a car: whether the index is always the lane CarPlay prefers is to be checked. Helper and phone app unchanged. Tests: `lane-guidance`, `lane-render`.

## HUD Redline 1.7.16 (the diesel's particulate filter)

- A diesel driver of the cafe asked for the DPF. The user, from mock-ups: a danger alert while it is being regenerated (**DPF regeneration**, `hudDpf`, off by default; `hudDpfShow`: while it lasts, or 10 s at the start) with the soot and **Keep the engine on**, and 10 s in green when it is done. It shares the danger alerts' place and turns.
- Two readouts: **DPF soot** (g) and **Since DPF regeneration** (km). The alert's settings screen shows what the engine unit says now: regenerating, soot, ash, pressure across the filter, distance since the last one.
- Only on a diesel car (`D.isDiesel()`): the engine unit is asked once for its SGBD index (22 F150), kept in `diesel.json` whatever the answer; the vehicle type Diesel counts too. On another car nothing of it is offered or shown; a stored or shared choice is kept.
- `dpf.js` only reads (UDS 22, `kit/readonly-diag`), and only while the alert, a readout or the settings screen wants it. The identifiers and scales are those documented by the public hr_diesel app (Hubert-Rybak/bmw-apps, checked there on one G05 xDrive40d). The regeneration bit counts alone once this car has shown it both 0 and 1, before that with the exhaust heat. Done: the distance since the last regeneration starts from 0. Fault codes are not read.
- HUD message app **1.32** (lead-car helper 0.15.38): the car tells that it is a diesel, the phone remembers it like the HUD's size and offers the same alert and readouts.
- Not tried on a diesel car or a real phone. Test: `dpf`.

## HUD Redline 1.7.15 (the Pedal gauge as large as the Fuel economy gauge)

- The user: the two have the same shape but not the same size. The Pedal gauge was drawn about 26 % larger, since a layout is sized by its height and it has no average line above its bar. It now has the Fuel economy gauge's size and place, also when moved or sized, in the car and in the HUD message app **1.31** (lead-car helper 0.15.37).
- Not tried in a car or on a real phone.

## HUD Redline 1.7.14 (a drive mode on the stock display shows the car's own HUD alone)

- A cafe user, passed on: Eco is on the stock display, yet the turn signals show on the HUD. That was meant so since 1.3.4 (every feature lay over the stock HUD too). The user chose: on the stock display everything is hidden.
- In a drive mode of the HUD set to **Stock display** (or a favorite registered as such) nothing of the app shows on the HUD: guidance, vehicle and danger alerts, turn signals, blind spot, lane lines (also with that mode among their own drive modes), headway, traffic light, weather, music, parking radar, door, 0-100, messages and calls, the greeting. A message waits meanwhile and the roller is left alone. Sounds, the cluster, BC pages and the settings' preview are as before. The mode's menu says so (`stockHud`, `stockOnly` in `worker.js`).
- An install with every drive mode on the stock display (a new one before the setup) shows no features until a mode is set to another choice.
- The first setup helper's **Stock display** means the same (the user: stock display means stock): every drive mode on the stock display, no question on alerts, the features' settings untouched. It added guidance and alerts before. With **Only in Sport** the other modes show no guidance or alerts, said there.
- The drive mode is read also where only the features depend on it. For the features alone over the car's own HUD: a mode on the Redline app with **No layout** (1.7.13). Helper and phone app unchanged. Not tried in a car. Test: `stock-only`.

## HUD Redline 1.7.13 (no HUD layout, only the features)

- The user: some want no HUD layout, only the features. **No layout** (선택 안 함, `rl-none`) is the last of the HUD's layouts in the car (common screen, drive modes, BC pages) and the first design in the HUD message app **1.30** (lead-car helper 0.15.36). The car's list has five columns now. It draws nothing of its own: the car's HUD stays as it is and the features that are on show over it. No M mark, nixie digits or auxiliary information with it. The status line says so.
- Each layout keeps its places as before, so choosing one again brings them back. Not on the cluster. Not tried in a car or on a real phone.

## HUD Redline 1.7.12 (the phone's 배치: display turned, several parts, width and height)

- The user, for the phone app's 꾸미기 → 배치 (Arrangement), from mock-ups. HUD message app **1.29** (lead-car helper 0.15.35).
- With the phone's auto-rotate off, **가로모드 전환** under the tabs lays the display on its side; **세로모드 전환** in the row under the picture, or the back key, brings it back. Afterwards the phone turns the display by its own setting again. Not on tablets.
- **여러 개 선택**, or a long press on a part: taps in the picture or the list take parts in or out, dragging one or the arrows moves all with the distances kept, held where the first one meets its edge; one step to undo. A whole and its part are never both chosen, they move together anyway. Sizes stay one by one.
- The size as in the car: the whole, or the width or the height alone (70 to 145 %, at most 30 % apart).
- KakaoTalk, texts and calls have one place, so they are one button there (카톡·문자·전화); their switches stay apart under 표시 항목.
- The alert badges' border and background are chosen for the danger alerts (with the engine warm-up) and for the vehicle alerts (과속·카메라) each, under their own settings in the phone app and in the car (`hudDangerBox`, `hudCarAlertBox`; until chosen as `hudBadgeBox`, the switch for all before, said). That switch is gone from both; the weather's box goes with its own style (box / text only).
- With the layout Music, 표시 항목 (Shown items) has its lyrics on or off and the look as in the car (four with lyrics, two without), what shows for a song without lyrics, and the cover colour; the picture shows it. Before, only the car had these.
- Not tried on a real phone or in a car.

## HUD Redline 1.7.11 (the danger alerts in one place, the features by kind)

- The user: join the HUD's alerts to take less of the screen. The engine warm-up is one of the danger alerts, in their place (its own place, `hudWarmOffset*`, is not used any more). Speed cameras, zones and speeding (now **과속·카메라** in Korean) and the door-open warning keep their own.
- Two at once are two lines of one badge, from three on two at a time in turn every 2 s (the user chose it from mock-ups); the ice warning and the cold tyres count as two. A cut-in, pedestrian or cyclist cuts the turn short at once, alone; then the same turn goes on and the others' 10 s are kept (`choose`, `hold` in `danger-hud.js`).
- What is under a danger alert is hidden, as with the vehicle alerts: a new setting `hudDangerHides`, on by default, since the old one's default (off) could not be told from a choice. Over a vehicle alert it moves beside it (`beside`), sideways rather than over the speed; with no room it waits.
- Its first place is 8 px higher, clear of the speed; one moved or resized stays. Codes shared before keep the old one.
- HUD arrangement lists the features by kind: Navigation, Danger alerts, Drive assist, Others. The kinds' names are red with a bar, a feature on has a green line, one off is dim (the user could not tell names from buttons).
- The M mark in the layout's row also while it is off, switched on and off there (the user missed it: it came only once shown in HUD design).
- The Position / size preview also shows, faintly, what a feature shows only at times (the user: "Go" with the traffic light, the same for the headway and the lanes, and find the others; `faint.js`): "Go" under the light; "Moving off" and the two red bars of the headway; a cut-in, "Moving off", our turn signal and a car on the left in the lane picture; "Slow down" of the vehicle alerts; "NEW BEST" of the 0-100. Not while driving, and not in a saved or shared screen's picture. The vehicle alerts' sample has its speed line now. "Rain starts" is not added: it takes the weather's own place. Test: `faint-parts`.
- HUD message app 1.28: its list in the kinds and the order of the car's HUD arrangement (the user, from a screenshot; the guidance's parts and the traffic light by themselves, no switch for all of them), the engine warm-up among the danger alerts. Compared setting by setting with the car (the user: no detail missing): the turn after next (`navThen`) and the rerouting notice (`navReroute`) were only in the car; now in a screen when chosen there, else the car's (`LIMITS`). A page saved before keeps the common ones (`set` in `bc-features.js`). Lead-car helper 0.15.34 carries it. Not tried in a car or on a real phone. Tests: `danger`, `warm-up`, `hud-arrange`, `phone-settings`.

## HUD Redline 1.7.10 (KakaoTalk, texts and calls, each a feature)

- The user, with a picture of the Phone link screen: these three among the features and in the phone app too, working like the other features and not only in a favorite. HUD arrangement lists **KakaoTalk**, **Text** and **Call** apart (one **Calls / messages** for all three before), each switched on and off by itself.
- They were already kept with a screen's features; now one alone can differ: in a drive mode only that one, named and with its dot, in a BC page, a favorite and a screen from the phone. The three share one place and size.
- Like the other features they are also in each driver's settings (a driver kept before starts with what was set for all) and in **All settings: default**. A favorite registered before 1.6.110 still leaves them as set. A favorite's Check settings names them under HUD.
- With Phone link off, one switched on turns it on with that one alone.
- HUD message app 1.27: a row with a switch for each under Shown items; they were inside Calls / messages, closed at first. Its hint names the car's menus of 1.7.9. Lead-car helper 0.15.33 carries it. Not tried in a car or on a real phone. Tests: `phone-kinds`.

## HUD Redline 1.7.9 (the HUD and cluster settings start from the screen)

- The user, from mock-ups: design, features and places in one place, each screen by itself. **HUD display setting** and **CLUSTER display setting** first show the screens (**모든 모드 공통**, Sport, Comfort, Eco, Other modes, the BC pages) with how each is set; one pressed opens its menu with a picture and a button for each thing. The rows Drive-mode display, Design and BC mode screens are gone; the 0-100 screen, Hide Waze and Give way to ACC stay on the HUD's first screen.
- A HUD drive mode keeps **only what differs** from the common screen (`over` in `hudModeSetup`, `mode-own.js`); the rest follows it, also as it changes later. **모든 모드 공통 따르기** (pressed twice) deletes what is set apart. Screens kept whole by 1.7.4 to 1.7.8 or taken from the phone stay whole; those of 1.7.3 and before go on following the common features.
- BC pages are kept whole, page by page, with **공통 기능 가져오기** (pressed twice). A page opened and left as it was is not written.
- The cluster has no common screen: every mode by itself, **다른 모드에도 똑같이**, and **웨이즈 안내 시 양보** for each mode (`waze` in `clusterModeSetup`, in a mode of BC pages or a favorite too; the old setting is carried over).
- **Back** takes back what was changed since the menu opened (pressed twice). Another driver recognised meanwhile closes the menu, so nothing of the driver before goes into theirs. **From phone** and **받기 전으로** are in each HUD screen's menu.
- The first setup helper writes the common screen and leaves the modes set to a favorite, BC mode or a screen of their own; it names them at the end. With "Only in Sport" or "Stock display" the other modes change to the stock display, a favorite or BC mode chosen for them too; those are named as well, and the screens made are kept.
- Fixed: a Redline part's height that was never set jumped to 100 % after a change in BC mode instead of staying with its width; the suggested arrangement put features over the RPM while every drive mode showed the stock display.
- What was set before shows the same: 900 made-up setups of 1.7.8, each in 7 drive modes, gave the same HUD, cluster and giving way with both versions. Not tried in a car. Helper and phone app unchanged. Tests: `mode-own`, and the tests of the old menus moved to the new ones.

## HUD Redline 1.7.8 (a shared HUD screen without the phone app)

- The user: someone without the HUD message app, on an iPhone too, can take a shared screen. In the car **화면 받기** (From phone) shows a QR; the phone's camera opens the car's own page; there the shared picture is chosen or its code pasted. No app and no internet: the phone reads the picture by itself and sends the code alone.
- The car shows the screen first (its layout, readouts and what is on) and changes nothing until **이 화면으로 바꾸기** is pressed. In HUD position / size, Favorites, BC mode and the drive modes alike, with Undo. A screen of the other HUD size comes without its places and sizes; a code that cannot be read changes nothing.
- The page is open only while its screen asks: 30 minutes, or until 완료 or **페이지 닫기**.
- The button **앱에서 받기** is now called **화면 받기**, and it is no longer dim without a connected phone: then it shows the QR. With the phone app connected its saved screens are listed as before, with **QR로 받기** beside them.
- HUD message app 1.26: the shared picture tells both ways. Lead-car helper 0.15.32 (`screen-in.js`, jsQR 1.4.0). Tried in a PC's browser, not on an iPhone, a real phone or in a car. Tests: `screen-in`.

## HUD Redline 1.7.7 (fine moves in the phone app, also with the phone on its side)

- The user: HUD message app 1.25, Decorate tab. With the phone on its side one low row lies under the large picture: the chosen part's size, its X and Y, and four arrows. A tap in the picture chooses a part whichever tab was open.
- Upright, 배치 (Arrange) has the X, Y and arrows under the size too. A press moves by one, held it goes on; it stops at the edge of what the windscreen shows. X and Y are the numbers of the car's own arrange screen. Presses in a row are one change to undo.
- The route arrow lies where it was put, to the pixel: the car app rounded its place to 10, unlike every other part. One dragged on the phone before can shift by up to 5.
- Lead-car helper 0.15.31 carries the phone app; the car app is otherwise as 1.7.6. Not tried on a real phone. Tests: `phone-nudge`.

## HUD Redline 1.7.6 (the speed camera file from the phone app)

- The user: the upload of 1.7.5 from the phone app too. HUD message app 1.24, Connection tab, **Upload a camera file**: a phone registered in the car sends the zip or `speedcam.bin` as it is; no QR, no screen open in the car. It shows the date and count of the file the car has and why one was refused.
- Lead-car helper 0.15.30: `/msg/cams`, sealed with the paired phone's key both ways; the file is checked and kept as with the QR (`cams.js`). The QR page stays, and the car's upload screen names the app.
- Not tried in a car. Tests: `my-cams`, the phone app's `ScreenTest`.

## HUD Redline 1.7.5 (a speed camera file of your own, public cameras put back on their road)

- The user, from a mock-up: NAV display setting, Speed cameras, **Upload a camera file (QR)**. A speed camera file the driver downloaded (`speedcam.bin`, or the zip with it as it is) goes from the phone to the car and fills the app's list up there: a camera with none of the list within 100 m that can check the same way is added, and a list camera whose way was not known takes it from the file's within 25 m where they agree (as *likely*, so still shown over the limit). The list's own places, limits and sections stay.
- Sent once, it stays in use until another one is sent or it is deleted. A file that cannot be read changes nothing. The app has no such file with it.
- It is kept on that car only (the app's data folder, readable by the app): no page, log, problem report or settings export has it.
- The public list, put right from public data and the map only: 510 cameras whose coordinates were more than 30 m from any road (those of an address), and so hardly ever showed, are moved onto the road the list names (`tools/speed-cams/places.py`). 30,990 cameras; their ways worked out anew.
- Lead-car helper 0.15.29 (`cams.js`). Not tried in a car. Tests: `my-cams` (new), `speed-cams`.

## HUD Redline 1.7.4 (every drive mode and BC page keeps its features)

- The user: a drive mode takes the features along when it is set up and keeps them; with every feature off as Sport is set up Sport has none, with some on as Comfort is set up and saved Comfort has those; the BC pages the same, each its own.
- HUD, Drive-mode display, **This mode only**, and BC mode screens, **Set screen**: at **Done** the features are kept with the layout as they are then (on and off, places, sizes, colours, limits). Before, only a BC page taken over with **From phone** had its own. The settings of the menus are not written over and show in every mode and page without its own.
- The last step (position / size) has the features' buttons too. Set up again, a mode or page comes up with its own features; **Take the common features** puts in those set in the menus now.
- **From phone** for a drive mode brings the features too, as for a BC page.
- What was saved before is unchanged: a mode's screen or a BC page without its own features shows the common ones until it is saved again.
- A favorite registered in a drive mode with its own features holds those. The *HUD now* line says *Own features*, and HUD position / size says where they are changed.
- Common to every mode as before: sounds, Phone link as a whole, the speed camera list's settings, the stock ACC area. The cluster has no features of its own.
- The helper and the phone app are unchanged. Not tried in a car. Tests: `bc-features`, `hud-arrange`.

## HUD Redline 1.7.3 (the phone app's feature settings the same in every screen)

- The user: what is set stays when another screen is opened or added. HUD message app **1.23** (lead-car helper 0.15.28): when the features' settings (표시 항목) of a screen are changed and saved, they go into every other saved screen, and a new screen starts with them. The design, readouts, places and sizes stay each screen's own; a feature that comes on that way gets a free place.
- A screen received from someone or taken from the car comes as it is, until the features are next changed and saved. The car app itself is as 1.7.2.
- The user, from a mock-up: with a screen open in the phone app and the phone turned on its side, the HUD's picture fills the display, without the app's and the phone's bars; under 배치 (Arrange) the parts are dragged there. Upright again, everything is as before. Not on tablets, which have room for both.
- Not tried on a real phone. Tests: `phone-settings`.

## HUD Redline 1.7.2 (danger alerts and guidance each in one place, 10 s alerts)

- The user: cut-in and pedestrian / cyclist warnings show for up to 2 s (2.5 s before), on the lane picture and as a badge.
- **10 s only** is now the default for tyre pressure and ice / cold tyres (always before). A choice of always made in the car stays, and so does the one in a screen saved on the phone before or in a favorite. Rest and low battery show 10 s as before.
- Engine warm-up: new **Show**, until warm or 10 s only (default). With 10 s the badge goes, the lower red zone stays until the oil is warm.
- Engine warm-up moved into **Danger alerts** in the car (Basic → Alerts) and in the phone app. Its place on the HUD stays its own.
- Guidance in one place. In the car the Navigation display settings tab has the traffic light too (moved from HUD lamps), and Navigation display switches direction, text, lanes, distance to destination and traffic light one by one. In the phone app 길안내 (Guidance) holds the five with their settings.
- The user: under each feature and alert, in the car and in the phone app, one line says whether it **stays** (계속) or shows only **a moment** (잠깐), and when.
- What an alert overlaps on the HUD: **hidden** (가려짐) or **not hidden** (안 가려짐), for the parking radar, the door-open warning, the danger alerts and the vehicle alerts. As before by default: hidden for the parking radar and the vehicle alerts, not hidden for the other two. The turn signals and the blind spot signs stay with all but the parking radar. With both set to hidden, an open door comes before a danger alert.
- Vehicle alerts have a screen of their own in the car (Basic → Alerts): which ones, and hidden or not.
- HUD message app **1.22** (lead-car helper 0.15.27): in the two groups each item opens by itself. A group's switch turns off all of it, and on again brings back only what was on.
- Not tried in a car or on a real phone. Tests: `road-danger`, `road-alerts`, `warm-up`, `phone-settings`, `phone-share`, `next-turn`, `alert-clear`.

## HUD Redline 1.7.1 (a favorite just loaded shows at full strength)

- Found by the check of 1.6.122: after **Load** on the Favorites screen the whole HUD preview (layout, features, guidance) was drawn at 35 % for as long as that screen stayed open. 1.6.122 previews a loaded favorite as `Design` (the common screen), which counted as a part being placed, so everything else was drawn faint. `Design` is now a whole-screen preview, like `Screen`. What is loaded, and the HUD after leaving the screen, were right.
- Not tried in a car. Tests: `favorite-tryout`, `hud-arrange`.

## HUD Redline 1.7.0 (every feature's settings in the phone app)

- The user, from a mock-up: switch every feature on and off in the phone app and set all of it there, the lane lines too. HUD message app **1.21** (lead-car helper 0.15.26): in 꾸미기 (Decorate), 표시 항목 (Shown items) lists every HUD feature with its switch. Its name opens its settings under it, all closed at first.
  - Danger alerts: cut-in, pedestrian / cyclist, tyre pressure (limit, unit), ice, cold tyres, rest, low battery, each on its own with its limit. Lane lines: look, side lanes, turn arrows, closing speed, lane line warning, drive modes, colours. Headway, traffic light, vehicle alerts, calls / messages, weather, turn signals, blind spot, guidance, music, engine warm-up, parking radar: their looks and choices.
  - As before it is saved with the screen and used once taken over in the car (**From phone**). Limits not chosen on the phone stay as set in the car, and are never in a shared screen.
- Vehicle alerts: speeding, school zone and speed camera in any combination (one or all of them before). They no longer come back on by themselves at the next start.
- Fixed: a feature switched off on the phone comes back, on the phone and in the car, with only the alerts chosen before. In a favorite this is not kept.
- Fixed: a screen of an older phone app no longer switches the cut-in and pedestrian alerts on for a BC page; with every danger alert off in it, these two are off as well.
- Fixed: a guidance arrow in orange, green or lime was lost in a phone screen.
- Alert sounds are still chosen in the car. Not tried in a car or on a real phone yet.
- Tests: `phone-settings` (new), `phone-decorate`, `phone-screens`, `phone-share`.

## HUD Redline 1.6.122 (a favorite leaves the drive modes and the cluster alone; the HUD status line says why)

- A cafe user had Sport, Comfort and Eco set to the stock display and still read "HUD now: Redline shown". Reproduced in two cases, both as set: route guidance on (the **Navigation display** setting shows the Redline guidance over the stock HUD in every drive mode, by default), and a drive mode of **Other modes**, such as Adaptive, set to the Redline app. Which of the two it was is not known. The line said the same for both.
- The line now names the drive mode the car is in, says when **only the guidance** is Redline, and says "stock display in this drive mode (setting)" where it said "not shown (stock)".
- The user: loading a **favorite** also changed the drive-mode display and the BC pages, and it got tangled. The HUD display setting window (drive-mode display, BC mode, 0-100 screen, Waze, ACC) and the cluster are no longer part of it. The HUD's design is its look and still comes, with the features, places and sizes, guidance, alerts, calls / messages and the vehicle settings.
- What is registered is the HUD as it is seen then: in a drive mode with its own screen, a favorite or a BC page, that screen; on the stock display, the common screen.
- A favorite registered from now on always shows its look in the drive modes set to it; for the stock display choose **Stock display** there. One registered before keeps working: Load leaves out the same things, and a drive mode set to it shows what it did, so one registered with that mode on the stock display is still stock there until registered again.
- Load goes to the common screen, and says so when the drive mode now shows another one. The cluster's part is still stored for a drive mode of the cluster, but not loaded. For all settings use **Export settings**.
- Not tried in a car. Tests: `hud-status`, `favorites-roundtrip`, `fav-bc-mix`, `mode-fav`.

## HUD Redline 1.6.121 (the greeting has the given name again)

- The user: the greeting always has the family name alone; it used to have the given or the whole name.
  - Since 1.6.60 both name fields of the BMW profile are waited for, and when neither held the other, `name` was used. A profile with the family name in `name` and the given name in `firstName` was then always greeted with the family name.
  - Now the two are put together: 홍 + 길동 is 홍길동, Hong + Gildong is Gildong Hong. A field that already holds the whole name is used as before.
  - The name kept by an older version is read again before the first greeting.
- 성과 이름이 프로필의 두 칸에 나뉘어 있으면 붙여서 부릅니다. 프로필에 성만 있으면 성만 나옵니다.
- That the car's profile is split this way is concluded from the user's greetings, not seen in a log; not tried in a car yet.
- Tests: `driver-name`, `driver-profiles`.

## HUD Redline 1.6.119 (cut-in and pedestrian warnings without the lane lines)

- The user: the cut-in and pedestrian / cyclist warnings and their sounds came only with the lane lines on. Basic → Alerts → Danger alerts now has **Cut-in** and **Pedestrian / cyclist**, each with its own on / off and sound.
- With the lane lines off a warning is a badge in the danger alerts' place: the road user, the distance, from which side. With them on it is on the lane picture, as before, and not in the danger alerts. Where the lane picture does not show (a drive mode not chosen, the stock ACC over it, hidden), the badge comes.
- Off: no badge, nothing on the lane picture and no sound.
- Both on by default (the user's choice); the sounds stay off by default. *Cut-in and pedestrian warnings* in the lane lines' More settings is gone: who had it off has both off.
- A warning comes alone, before the other danger alerts, and goes after 1 s without a camera frame.
- The car's speed is now asked for by default, as the warnings need it.
- Not tried in a car. The helper is unchanged. Tests: `road-danger`, `danger`.

## HUD Redline 1.6.117 (the turn after the next one; value check: tunnels)

- With the car's own navigation the HUD shows **the turn after the next one** when it follows within 250 m: a small arrow, "Then" and the distance between the two under the next turn's distance, or "Right after" within 30 m. The user chose it from two mock-ups. Removed in 1.4.6 because the phones never sent it with a distance; the user's nav-capture.log of 1.6.115 has the car's own navigation sending up to six turns, each with its distance to the destination. Phone guidance is as before.
- It moves and sizes with the Direction part and stays within its width (the windscreen's view ends there by default), so the label is over the distance, not before the arrow as in the mock-up. A highway exit's words move up a little for it.
- Navigation display settings, **Turn after next · destination** (was Destination · rerouting): the switch, on by default.
- **Tunnels (value check):** the user's log had none though the car's own guidance named one: the app had never asked for them. While the **Navigation log** is on, nav-capture.log has *event tunnel*, asked for with `INCLUDE_TUNNELS`; no names are kept. Nothing on the HUD.
- Not tried in a car. The helper is unchanged. Tests: `next-turn` (was `next-turn-removed`), `nav-cam-log`.

## HUD Redline 1.6.116 (the phone's battery among the readouts), lead helper 0.15.25, phone app 1.20

- Additional info: **Phone battery charge**, asked for by the user and chosen from mock-ups. On the Cluster Redline layout (HUD and cluster) its gauge is a phone seen from the front whose screen fills from below: green, yellow to 30 %, red from 15 %, with a flash of lightning while it charges. The other layouts draw it as their own bar or text, red from 15 % where they colour a readout.
- The value is what the Android app already sends about every 3 minutes for the 15 % news. `--` with Phone link off, with the battery switched off in the phone app, or when the phone has said nothing for 30 minutes. The iPhone has no such app, so no value.
- The picker has sixteen items: four rows of five, and a note when Phone link is off.
- Phone app 1.20: the item is in the Decorate tab. The helper only carries the new phone app.
- Not tried in a car. Test: `phone-readout`.

## HUD Redline 1.6.115 (album covers with CarPlay), lead helper 0.15.24

- The user's probe.txt (1.6.114) had the cause: CarPlay keeps its covers in `/tmp/mediaramdisk_hu/covers/` (a baseline JPEG, 544 x 544), a folder the helper did not read. It does now; the cluster's and the HUD's music show the cover instead of the note.
- CarPlay sends a new song's title first and names its cover up to a second later. The last cover stays for up to 1.5 s in between, so the note does not flash at each song. A song without a cover shows the note after that.
- Not tried in a car. Tests: `cover-log`, `music-change-speed`.

## HUD Redline 1.6.114 (value check: the album cover with an iPhone), lead helper 0.15.23

- The user: with an iPhone the cluster's Music layout shows only the note. The note stands for a song that came without a cover. The helper reads covers only where Android Auto and the USB keep them; where CarPlay keeps them, and in what kind, was never seen in a car.
- While the **Probe log** is on, probe.txt has *album cover check*: for each source's last 8 songs how long the item was (and whether the cover's entry is cut off), the cover's file, its size and kind, and what the reader said. Titles and artists are not kept. Outside the known folders only a file's first bytes are looked at.
- The covers shown are as before; the fix follows what the log says. Bluetooth is still not read (0.14.22). Not tried in a car. Test: `cover-log`.

## Seats Easy Access 0.19.3 (value check: the car's own power state)

- The same G30 530i (ID6.5) as in 0.19.2: *Ignition now* reads Off with the ignition on too, so Comfort's `carOn` never comes on there and no move can start.
- New line on the right, **Car power value**: the head unit's `Lifecycle.powerStateDetailed` now and its last values (kept in `drivers.json`, `powers`); each change also goes to `seats.log` with Comfort's `carOn`. On the user's car it is 63 with the ignition on and 64 off. The app package was already allowed to read it.
- How the seat moves is unchanged: nothing uses the value yet. Not tried in a car. Tests: `seats-app`.
- 시트 0.19.3 (값 확인): 오른쪽에 '차 전원 값'을 넣었습니다. iDrive가 알려 주는 전원 상태와 그 전 값들이 나옵니다. 시동을 켜도 '지금 시동'이 꺼짐으로 나오는 차에서 이 값이 시동을 따라 바뀌는지 보려는 것입니다. 시트가 움직이는 방식은 그대로입니다.

## HUD Redline 1.6.113 (plug-in hybrids: the rpm bar on electricity, the high-voltage battery, the car's own lanes)

- A 530e driver of the Naver cafe, chosen by the user from mock-ups. Driving on electricity the rpm bar was empty: it now fills **blue with the electric power**, light blue while the car charges itself, and the rpm number reads **EV**. With the engine running nothing changes. Bars, arcs and rings do this; needle layouts keep the needle at 0.
- An eDrive car is **recognised by itself** (the user): its high-voltage battery unit answers with a charge. It is asked at most a few times, read only, while the car sends its engine speed, and the answer is kept. The vehicle type setting stays and is not changed. A recognised car also gets what the eDrive type gave (1.5.5, 1.6.92): the HUD before the engine has run, the blind spot and the alerts on electricity.
- Additional info: **High-voltage battery charge** (%). Empty in a car without one.
- The car's own navigation: its **lanes** beside the turn, where the car sends them (`Guidance.currentLaneGuiding`, added at install when the car's catalog has it).
- Electric power check: 15 is "no value" and no longer counts as the largest.
- Not tried in a car: the bar's scale (full at 10 or the largest value seen), whether the car's navigation in Korea fills the lanes, the recognition itself. Tests: `edrive`, `worker-navigation`, `electric-check`.

## HUD Redline 1.6.112 (a HUD screen shared with other drivers), lead helper 0.15.22, phone app 1.19

- The user, from a mock-up: "share my HUD screen by code or QR". The phone app's Decorate tab: **Share this screen** makes a picture of the HUD with a QR code (kept in the gallery and sent with any app, Android 10 and later) or copies the code alone. **Add a shared screen** reads the picture or the copied code, shows it first and saves it as a new one: no screen of one's own and nothing in the car changes.
- No server: the code is the screen, what differs from the defaults. Not in it: the screen's name, the calls / KakaoTalk / texts switches (they stay as set in the receiver's car), logs, places of other layouts, and nothing typed by the user.
- Made on the other HUD size: the look and what is on are taken, the places set by the suggested arrangement. Settings this version does not know are left out and counted; a layout it does not have is refused with a word about updating.
- The car: **Back to before** in HUD position / size, under From phone, pressed twice: the HUD's screen before one from the phone was taken over, also later and after a restart (Undo went when the screen was left). Kept per driver when Settings per driver is on.
- The user: the car's 받아오기 button is now called **앱에서 받기** (Korean edition; From phone in English).
- A setting's default is part of every code already posted: `tests/cluster_redline/fixtures/share-hr1-defaults.json` holds them.
- The phone app reads the QR with jsQR 1.4.0 (Apache-2.0, its licence is in the app). Tried in a browser at a phone's size with pictures down to 480 pixels wide; not on a phone, not through the Naver cafe, not in a car. Tests: `phone-share`.

## HUD Redline 1.6.111 (first setup helper)

- The user, after a mock-up: a helper for the first setup. A new install had the stock display in every drive mode, so the HUD showed nothing of the app until several screens were set.
- Four questions (the engine; revs and gear / clock / stock display; all the time / only in Sport; how many alerts), a picture of the HUD they give, then **Use this** or **Cancel**. The places are the suggested arrangement. Nothing is written before Use this.
- It opens by itself once on a new install, never for one in use; after that it is the last row of Basic settings.
- The settings it changes are kept first and go back exactly, right away or later; what was changed otherwise since stays. BC pages' own screens are kept, a favorite, the cluster, sounds, drivers and Phone link are not touched.
- Once applied, the HUD itself shows samples of what is on while that page is open.
- The helper `redline-lead` (0.15.21) and the phone app (1.18) are unchanged. Not tried in a car yet. Test: `first-setup`.
- 허드레드라인 1.6.111: 처음 설정 도우미. 새로 설치하면 한 번 뜨고, 질문 네 개로 HUD 화면과 알림을 맞춥니다. 적용 전에 그림으로 보여 주고, 바꾸기 전으로 되돌릴 수 있습니다. 이미 쓰던 차에서는 기본설정 맨 아래 줄에서 엽니다.

## Seats Easy Access 0.19.2 (value check: the ignition as the app sees it)

- A driver's seat never moved; their screen showed everything set, and both "last" lines *idle*: the app had not seen the car go off since it started. The screen could not tell a car whose Comfort never reports it from an app just restarted.
- New line on the right, **Ignition now**: On / Off as Comfort reports it, and how long ago the app last saw it go off, or *never seen going off*. That time is kept in `drivers.json` (`offSeenAt`), so a restart or an update does not lose it.
- How the seat moves is unchanged. Not tried in a car yet. Test: `tests/seats/seats-app`.
- 시트 0.19.2 (값 확인): 오른쪽에 '지금 시동'을 넣었습니다. Comfort가 알려 주는 켜짐/꺼짐과, 앱이 시동 꺼짐을 마지막으로 본 때(없으면 '꺼지는 것을 본 적 없음')가 나옵니다. 시트가 움직이는 방식은 그대로입니다.

## Seats Easy Access 0.19.1 (a seat nobody touched no longer taken as moved)

- The user: fix it and deploy. The seat is left alone when it was moved since the ignition off; three times it was taken as moved though only Comfort had moved it, and M1 / M2 was not called that once: the link to Comfort lost during the exit move; the exit move ended over 40 counts off and the ignition was on again before its one more; Comfort's own way back moved the seat before it was stopped.
- Now a seat within 80 counts of the saved exit position counts as where it was left, the place after the first exit move is kept too, and so is the place where Comfort's way back ended. A seat moved by hand or by the car's key memory is still left where it is.
- Found in a simulation, not seen in a car; not tried in one yet. Test: `tests/seats/seats-moved`.
- 시트 0.19.1: 시트를 만지지 않았는데 옮긴 것으로 잘못 보고 M1·M2로 가지 않던 경우를 고쳤습니다. 손으로 옮긴 시트는 지금처럼 그대로 둡니다.

## HUD Redline 1.6.110 (calls, KakaoTalk and texts of each favorite)

- The user, after a question from another driver ("in Sport only this, no other alerts"): a favorite keeps whether Phone link's calls, KakaoTalk and texts are on (`linkTel`, `linkKakao`, `linkSms`), when it is loaded and when a drive mode is set to it. Everything else of the HUD was in it already.
- They are always written down, on as well. A favorite registered before has none of them and leaves them as they are set, so nothing goes quiet with the update; registered again it keeps them. **Check settings** has a row for it: which are on, Off, or As set now.
- From phone into a favorite keeps the screen's three too, as a BC page did.
- As before, common to every mode: Phone link itself, its weather and the phone's battery. A driver's setup and All settings: default leave the three alone.
- The helper (0.15.21) and the phone app (1.18) are unchanged. Not tried in a car yet. Tests: `mode-fav`, `phone-screens`, `fav-bc-mix` (the user: BC mode and favorites mixed; each mode has its own and nothing is written over).

## HUD Redline 1.6.109 (the phone app 1.18 comes with it), lead helper 0.15.21, phone app 1.18

- The user: the phone's Decorate tabs in the order design, shown items, arrangement (it was design, arrangement, shown items), as the places are set once the design and the items are chosen.
- The car app and the helper are otherwise as before. Tried in a browser at a phone's size, not on a phone yet.

## HUD Redline 1.6.108 (the phone app 1.17 comes with it), lead helper 0.15.20, phone app 1.17

- The user, on the phone app's arrangement: pressing one of the features that are on went back up to the size, "so it takes time to find the one I want". One chosen in the list now stays under the finger; the picture stays on top as before, so it can be dragged at once. Choosing in the picture still shows its size.
- The car app and the helper are otherwise as before. Tried in a browser at a phone's size, not on a phone yet.

## HUD Redline 1.6.107 (the car's own speed, limit sign and ACC in their real place; easier choosing on the phone), lead helper 0.15.19, phone app 1.16

- The user: "the stock speed is not in the very middle, it is on the left", with a photo of the HUD grid. Measured on it (800 x 480 HUD): speed x 222-346, y 328-380 with room for three digits; limit sign x 153-208, y 325-380; the cruise control's lane, steering wheel and set speed x 225-342, y 228-325. Guessed before: speed x 344-456, ACC x 344-456, y 145-300.
- **Suggested arrangement** (car and phone) uses them. With the RPM screen it left the features on the car's own speed; now it finds places off the speed, the limit sign and the cruise control first (100 % at least), then off the first two (80 %), and lies on them only for want of room. Without the RPM screen, headway and light go right of the cruise control, weather and vehicle alerts over it.
- **Stock ACC area**: its first place is the measured one (228, 173). A place set before stays. With both at their first places the headway badge no longer gives way to the ACC, as the two are not on each other.
- Phone app, Decorate: the hatched places are these, the ACC's too.
- The user, on the phone app: "with AR navigation, the large box, what lies in it always gets the whole chosen". What a finger drags is now what lies under it, also in a larger part that is chosen. A second tap on the same place chooses the next part lying there, and round again. One chosen in the list or by such a tap is held: it is dragged from anywhere in it. AR navigation's box and its whole layout are the same box, so the picture has only the first; the list still has both.
- The small HUD's speed and limit sign are as before (the Z4's photos); its ACC area is taken as left of the middle too, not measured.
- Not tried in a car or on a phone yet. Tests: `phone-decorate`, `spread`, `small-hud-sizes`, `traffic-light`.

## HUD Redline 1.6.106 (the navigation log again: the turn after the next one, the car's own cameras)

- The user: switch the log of the car's own navigation on again, for the turn after the next one and for its cameras' place, direction, limit and what they check; the turn after the next one is to go on the HUD with the car's own navigation. A value check first: nothing on the HUD changes.
- QR log collection -> **Navigation log** (`navLog`, off by default, a switch of its own, so a navigation log left on from before 1.6.95 does not start). It writes nav-capture.log as in 1.6.61-1.6.94 (10 MB at most), and new in it:
  - `event turn`: up to six turns ahead (three before), each with its distance to the destination (`d`), so the gap between two turns is exact;
  - `camera full`: each camera of the car with every member it sends, texts and coordinates too, once and again when anything but its distance changes;
  - `here`: the car's own place and heading, from 1 km before a camera of the car on (a camera sent without coordinates can still be placed).
- So this log holds places. The screen says so while it is on. **Delete logs** deletes it with its numbered parts.
- The helper is unchanged (0.15.18); its page on the phone still calls nav-capture.log an earlier record.
- Not tried in a car yet. Tests: `nav-cam-log`, `nav-capture`.

## HUD Redline 1.6.105 (nixie digits on the HUD; the M mark on the phone; a smaller AR navigation box), lead helper 0.15.18, phone app 1.15

- The user picked nixie tube digits from a list, asked whether they read well on the HUD, and wanted a button like the M mark's. The HUD's layout picker has **Nixie digits · Off / On** beside the M mark: the large white figures (gear, rpm, clock) are drawn as a glowing wire. Off at first, stays on with another layout, and each BC page, drive mode and favorite has its own.
- By day the wire is thicker and nearly white, after sunset thin and orange, in steps with the sun (from 40 min before sunset to 40 min after, whatever Evening mode is). A warning's red figure, readouts and a layout's own coloured or seven-segment figures stay as they were. 80s digital, Ramp, Dial, Classic, Compass, Readouts only, AR navigation and Music have no such figures. The car's own speed is the car's.
- The user, on the phone app: "no M mark to add, no nixie digits, and the M mark cannot be moved". 1.15, Decorate: both switches are under Shown items; the M mark is also added on the arrangement, dragged and sized like the other parts. From phone takes both over.
- The user, with a picture from the phone app: AR navigation "takes up room for nothing at the bottom, the top, the left and the right". Its box was 300 x 200 around arrows that never reach its rim; it is now 212 x 142 (half the area), on the car and on the phone. The arrow is as large and in the same place, and so is the dong name. The width left is what a turn just before the car needs; the straight arrow uses only its middle. The arrow can go nearer the HUD's edges, and over about 140 % it is no longer squashed.
- Tests: `nixie`, `phone-decorate`, `position-menu`, `ar-nav-layout`. Not tried in a car or on a phone yet.

## HUD Redline 1.6.104 (no warning recording on the QR log screen), lead helper 0.15.17

- The user: the warning recording and the messages' log can go from the screen now, and Delete logs should delete these files too. **Warning recording** (road-alerts.log, and message.log since 1.6.95) and **Save a miss** are gone from QR log collection. The recording is always off now (`policy.js`), also where it was on; its code stays, unused.
- **Delete logs** deletes every log the helper can give, their numbered parts too: these two were in it already, a test holds the two lists together now.
- The helper's log page on the phone lists only the logs there are, no longer switches that are gone.
- Report a problem no longer records warnings; a road-alerts.log left over still goes into its file until it is deleted.
- Not tried in a car yet. Tests: `road-log`, `phone-message`, `phone-check`, `electric-check`, `ar-nav-layout`.

## HUD Redline 1.6.103 (the phone app 1.14 comes with it), lead helper 0.15.16, phone app 1.14

- The phone app's part of 1.6.100, built: on the Decorate tab every part is chosen and moved by itself (AR navigation's readouts, the stock ACC area, the left and the right turn signal and blind spot sign), and Suggested arrangement places every feature that is on.
- The car app and the helper are otherwise as before. Not tried on a phone yet.

## HUD Redline 1.6.102 (the lane picture's closing speed can be switched off)

- The user: can the speed in the lane display be switched off? Lane lines, More settings has **Closing speed (km/h)**, On (as before) or Off: the speed difference to the car ahead goes from the picture in Basic, Basic+ and 8-bit, its distance and the warning colours stay. The look cards show it too. The headway badge's own closing speed is unchanged.
- 1.6.101 was kept for the phone app 1.14 that is waiting to be signed (it became 1.6.103). Not tried in a car yet.
- Tests: `lane-looks`.

## HUD Redline 1.6.100 (AR navigation's four readouts apart; the phone's arrangement, part by part; Suggested arrangement for every feature)

- The user, on the phone app's Decorate tab: "in the arrangement readouts 1, 2 ... do not move one by one, the ACC does not move, the turn signals / blind spot signs can only be chosen both at once, and with four readouts on the AR layout 3 and 4 run into each other".
- AR navigation, car and phone: the two readouts on a side sat 170 image units apart whatever they were, so a wide one (fuel economy, boost) as the 4th ran up to 6 px into the 3rd. The inner one now makes room for the outer one, and both get smaller where the side is full. Measured with the widest figures, so nothing moves with a value. A readout 3 moved by hand can sit up to about 30 px further in with a wide 4th one.
- HUD arrangement in the car, Outline look: AR navigation's readouts have their outlines too (none were drawn).
- From phone: a screen can hold the stock ACC area's place and size, when it was set on the phone or came from a car. For the HUD itself and favorites; BC pages and drive modes keep the common one. Moving it does not move the car's own cruise display, only the area where our features give way.
- Phone app, in the sources (built as 1.14 with 1.6.103):
  - AR navigation's readouts can be chosen and dragged (they had no place in the picture). A readout chosen no longer holds on to the one beside it; a tap on the whole layout, all readouts or both sides chooses the part under the finger.
  - The stock ACC area can be moved and sized.
  - Turn signals and blind spot signs: both, left or right, each moved and switched off by itself (the size stays common). One switched off is not drawn, the one chosen is drawn strong.
  - G-G trail offers no readouts any more: it has none.
- The user, on features lying on each other: "find such problems", "fix it". The first places of headway, traffic light, weather, turn signals, blind spot signs, lane lines, destination and music overlap in nearly every combination, and Suggested arrangement moved only headway, light, weather and vehicle alerts.
  - Suggested arrangement (car, and phone app 1.14) places all of those that are on, clear of each other and of the layout, as large as fits (down to 60 % with all of them on). Where nothing overlaps after the earlier arrangement, the result is as before. With the RPM screen the car's own speed can still be covered when many are on; the text under the button says so.
  - A feature switched on for the first time on the car's arrange screen takes a free place. One moved before, or only switched off and on again, stays where it was.
  - Parts that show only at times (door, phone message, park radar, warnings) are not moved. Saved places stay until the button is pressed.
- Tests: `spread` (combinations of the eight features on both HUDs and every design: no overlap), `phone-decorate` (every part of every design moves, and alone), `ar-aux-text` (every pair of readouts), `phone-screens`, `bc-features`. Not tried in a car or on a phone yet.

## HUD Redline 1.6.99 (a BC page takes a phone screen over with its features)

- The user, on 1.6.98: "taken over from the phone in BC mode it should come as it was made, with the common settings too, and be kept and shown like that; the other BC pages have the features where they were, much like a favorite for a drive mode".
- 받아오기 (From phone) on a BC page of the HUD keeps the whole screen for that page: the layout and the features, what is on, places, sizes and colours, warnings and messages included. The common settings are not changed, so the other BC pages and the usual screen have the features as before. Pages set up before keep the common features.
- The list of BC pages marks such a page 기능 따로 (Own features); pressed twice it has the common features again, the layout stays. Its 화면 설정 (Set screen) also moves the features and switches them on and off, for that page alone. HUD arrangement says so while such a page is shown.
- The stock ACC display's place stays common. A screen made for the other HUD size brings what is on, with the common places and sizes. Drive modes take only the layout, as before.
- Settings transfer: the file left out the BC pages' setups without a word when they were long (five or more pages set up). It takes them now.
- `bc-features.js`; tests: `bc-features`. The app only (helper 0.15.15 and phone app 1.13 as they are). Not tried in a car yet.

## HUD Redline 1.6.98 (HUD screens made on the phone, taken over in the car)

- The user: "up to six on the phone, a take-over button in the car, in Favorites, in BC mode and for the sport, comfort, eco and other modes too, only while the app and the car are connected", "tell the small and the large HUD apart".
- Phone app 1.13: a new tab, 꾸미기 (Decorate). Up to six named HUD screens: the design and its readouts, the place and size of every layout part and feature (dragged in the picture), colours, what is shown, the suggested arrangement, undo. The picture is drawn by the car app's own code, so it looks as in the car. A screen can also start from what the car shows now.
- 받아오기 (take over) in the car: HUD position / size, each favorite, each BC page and every drive mode. A favorite keeps the whole screen; a BC page and a drive mode take only the layout and its readouts, the features stay common to all. Taken over by mistake: 되돌리기 (Undo). Dimmed while the phone is not connected; pressed then, it says how to connect.
- The small HUD (G29 Z4) and the large one: the phone draws in the car's own shape. A screen made for the other size is taken over without its places and sizes. The place of the stock cruise display stays the car's own.
- Helper 0.15.15: `POST /msg/screens`, sealed as the messages are. The car cannot call the phone, so the phone asks and the car answers when there is something. The screens are only in memory in the car until one is taken over.
- The phone app is larger now (2.3 MB, was 0.1 MB): it holds the HUD's pictures and letters.
- Tests: `phone-screens`, `phone-decorate`; for the phone `ScreensTest`, `ScreenTest`. Not tried yet in a car or on a real phone.

## HUD Redline 1.6.97 (the turn arrows' Off works in the car)

- A user, passed on: "I pressed Off and the turn signal still shows as before". `hudLaneArrows` (1.6.90) had no default in `display-config.js`, and the background app that draws the HUD reads only the settings that have one: Off was kept and shown in the settings, but never reached the lane picture. It has one now; an Off already chosen works after the update.
- `lane-looks.test.js` reads the settings as the background app does, and checks that every setting the app normalises has a default.

## HUD Redline 1.6.96 (All settings: default in BC mode, the list of BC pages)

- Two older faults found while 1.6.94 was checked; the user: "fix them".
- Favorites, All settings: default, pressed while a display is in BC mode: the common screen kept aside was not reset and came back as BC mode ended. It is reset too now, and so are the places each layout keeps for itself, in BC mode or not.
- BC mode screens: a page's summary was cut in the middle of a word and lost "own position". It uses the whole room up to the buttons now, a little smaller when long; if it still does not fit, the last readouts are said as +1, +2.
- Tests: `bc-mix`.

## HUD Redline 1.6.95 (two finished value checks off the QR log screen)

- The user: take the log buttons no longer needed off QR log collection; chose **Phone message check** (1.6.66) and **Navigation log (cameras)** (1.6.61). Both answered what they were for: the car gives its cameras only while its own navigation guides, and no text of a message without an app on the phone.
- Their rows and hints are gone; the probe log and the warning recording have larger buttons. The two are always off now (`display-config.js`), also where they were on, so nothing more is asked of the car for them. The code in the app and the helper stays, unused.
- **message.log** (1.6.70), kept only while the phone message check was on, is kept while the warning recording is on now (the user: keep it). Off deletes it, as before.
- Logs left over can still be downloaded and deleted. The helper's phone page still names the two logs until its next version.
- Not tried in a car yet. Tests: `electric-check`, `phone-check`, `phone-message`, `nav-cam-log`.

## HUD Redline 1.6.94 (BC mode's screens stay out of the common screen and of another driver's settings)

- Found while 1.6.89 was checked; the user: "fix this". Three ways the screens got mixed up:
- The driver changed while in BC mode: as BC mode ended, the common screen of the driver before was saved into the new driver's settings, and the driver before had the BC page saved as their common screen. Now what is kept for a driver is always their common screen; the driver leaving keeps the changes made on the page shown, and the one coming gets their own common screen, BC pages and drive-mode setup, also over a restart. The last driver's settings saved by an older version while a BC page showed are put right at the first start.
- A place or size never changed on the common screen, moved on a BC page, stayed on the common screen and went into a favourite registered meanwhile. The whole layout's place and size, and the places each layout keeps for itself, stayed too.
- A BC page set up while BC mode is off stayed on the common screen after Done. The settings before it come back now, and set up again it starts from the page as it was saved. In BC mode, setting up another page than the one shown no longer changes the one shown.
- Also: BC pressed, or BC mode starting, while a page is being set up no longer mixes the two. The settings screen left, or another tab chosen, during a setup ends it: kept once Position / size is reached, else cancelled; the app stopped during one: cancelled at the next start. Started in a drive mode without BC mode after stopping in one with it: the common screen.
- What an older version already left on a common screen or in another driver's settings cannot be told apart from the user's own and stays; set it once more.
- Not tried in a car yet. Tests: `bc-mix`.

## HUD Redline 1.6.93 (a value check for an electric power gauge)

- The same plug-in hybrid driver asked for an electric power gauge in the rpm gauge's place while the engine is off. The user picked mock-up B: zero in the middle, charging to the left, power to the right. What the car sends for it is not known, so the values come first.
- QR log collection, with the eDrive vehicle preset only: `Electric power check · Off / On` (`electricCheck`, off at first). On, the screen shows the electric drive's and the recuperation's share as the car sends them, the largest of each and how many came, and how often the mirror lamps answered on electricity (1.6.92's open question).
- Read only: Efficiencytainment2 `statusPowerRelativHybrid`, the cluster's eDRIVE needle, which the upstream eDrive app reads too; asked for only while the check is on. No gauge yet, nothing on the HUD.
- Tests: `electric-check`.

## HUD Redline 1.6.92 (the blind spot warning of a plug-in hybrid driving on electricity)

- A plug-in hybrid driver of the cafe, the vehicle preset at eDrive: the blind spot warning came only with the engine running, never in electric mode. The mirror lamps were read only at an engine speed above 0. The user: fix it, with the other warnings and the trip that stop for the same reason.
- With the eDrive preset the car now counts as driven on electricity too (`electric-drive.js`): from 3 km/h, until it has stood 3 minutes, while the car sends its engine speed (0). Used by the blind spot warning (the side lanes and its sound too), tyre pressure, ice and cold tyres, rest, low battery, the 12 V voltage readout and the goodbye's trip summary. Parked, the mirror lamps are left alone as before; petrol, diesel and M presets are unchanged.
- The engine warm-up and the gearbox oil temperature still wait for the engine.
- Not tried in a plug-in hybrid yet. Not known: whether the car answers the mirror lamp reading with its engine off.
- Tests: `electric-drive` (the rule, what is asked of the car, the real background loop on electricity, parked and with a petrol preset).

## HUD Redline 1.6.91 (the car registered without the QR), lead helper 0.15.14, phone app 1.12

- A user of the cafe had the phone app but no car in it; the user: "another way to register the car?", "put in a way without the QR too". Phone link shows six digits beside the QR; the phone app's connection tab has `차 찾기` (Find the car), then the digits. The QR stays.
- The app looks for the car in the phone's own Wi-Fi (the one that gives it out first, then the other addresses beside the phone's) and on its hotspot, never in a mobile network. Not found, it says why: no Wi-Fi, the car's screen closed, Phone link off, the car's helper too old, or no car.
- Everyone in that Wi-Fi can ask, so the digits are never sent: a password-authenticated key exchange (`pair.js` / `Digits.java`) hands over the car's key only to the phone that knows them, one guess to an exchange, five wrong ones and the screen has to be opened again. The digits hold for one phone and only while the screen is open; they are not logged.
- The phone's code was run against the helper's on the head unit's Node 8; not tried in a car yet.

## HUD Redline 1.6.90 (the lane picture's turn arrows can be off)

- A user, passed on: with the HUD turn signal drawn in the same arrows, those beside the car in Basic+ are confusing; an option to hide them. Lane lines, More settings: `Turn arrows (Basic+, 8-bit) · On / Off` (`hudLaneArrows`), on at first as before. Off, only the three arrows go: the car's rear lamp still flashes, and the bend, the frame round the car ahead and the coloured road stay. Kept in a favourite and for each driver, as the other lane settings are.

## HUD Redline 1.6.89 (the M mark again)

- The user: "bring the M mark back; a button to show it under the layouts when choosing one, and once on, in Position / size too". `M mark · Off / On` on the layout picker, HUD and cluster apart, reached with the controller after the last layout. Off until shown; a Redline layout that had its mark on before 1.6.84 shows it again.
- One switch for each display on every design (`hudRlMarkHidden` / `clusterRlMarkHidden`, `markOn` in `display-config.js`): it stays as it is when another layout is chosen.
- The user: "in the BC mode screens too". The same button and part there (and on a drive mode's own screen), kept for each page or mode; set up again, the button is as the page has it. A page with none kept shows the common screen's, never the page's before it, and the common screen comes back as it was. The default design's old `*MarkHidden` settings are not read any more: every saved setup has them at "shown".
- While on it is the last part of the layout on Position / size (the cluster's default design: upper and lower). Tyres & trip has it too now; the cluster's Music layout (the cover fills it) has neither the mark nor the button. The line that was beside the mark stays gone.
- Its first place no longer covers a readout, a gauge or a frame on Shift lights, Hexagon, Sport dial, Compass and AR navigation; a test checks every layout with every kind of readouts. On the HUD it is inside what the windscreen shows (`HUD_VIEW`), checked too.
- The cluster's Position / size: with the mark among many readouts the buttons are a little narrower, so that none is under Save / load. English, HUD position / size: Gearbox mode and G-force meter are Gear mode and G meter when the row is that full.
- Updated while a BC mode page shows: the mark set there does not stay on the common screen afterwards (what a version before kept of it says nothing of the mark). A favourite registered or loaded while such a page shows keeps its own mark, not the page's.

## HUD Redline 1.6.88 (a call declined with a message), lead helper 0.15.13, phone app 1.11

- The user: "can holding it, instead of answering, send a message?" and "the decline messages need their own setting"; picked from a mock-up. While a call rings, the steering wheel's right roller held 0.6 s opens the decline messages; turned chooses, pressed declines the call and sends the text after 3 s (pressed again: no text). The last choice declines without a text.
- The phone app has a section of its own, Decline messages, with its own switch and texts. Phone calls are declined and answered through Android's `TelecomManager`, the text goes by `SmsManager` and the HUD shows what the phone says of it. New permissions, asked for in the app: phone, call log (Android wants it for the number of the ringing call), SMS.
- Only a Korean mobile number gets a text; a service number, a landline or a hidden number is only declined. KakaoTalk calls: declined by their notification's own button when it has one; the message goes as a KakaoTalk reply when one of that person's notifications can be answered.
- With the controller gate (`mgu-inputgate` 1.3.0) the roller is kept from the car while such a call shows, and a short press answers through the phone. Without it a short press stays the car's, and the call is declined as soon as the roller was held, before the text is chosen, so that choosing cannot answer it.
- A call being talked on is never ended. The number stays in the phone's memory: not sent to the car, not in the notes.
- The user: "put the apps it needs in the app's description": the Store descriptions and the READMEs list what is installed with it and what is optional (the phone app, the controller gate) and how to get those.
- Not tried on a phone or in a car yet. Not known: whether the car itself answers when the roller is held.
- Tests: `phone-message` (the caller's box, the helper, the worker), `native/hud-message/test` (`DeclineTest`, `ScreenTest`, `PhrasesTest`).

## HUD Redline 1.6.87 (no phone weather without the car's place, or of a place left far behind)

- The user asked whether the weather could be of another place. The phone asks for it where the car is, but without internet on the way the last one stayed for up to an hour, its rain and snow news for up to 3 hours. Now it is dropped once the car is 25 km from where it came, and the car's own camera and wipers decide again.
- The user agreed: no weather rather than a wrong one. With the car's place not known for 5 minutes the phone's weather and its rain and snow news hide until it is known again. The phone's own location is not used.
- Tests: `phone-link`.

## HUD Redline 1.6.86 (only the part being placed at full strength)

- The user, in the car: on HUD arrangement the features really showing at that moment, and the layout, stayed as strong as the one selected. The Faint look only worked with Show features on. Now everything not selected is faint (35 %) as soon as something is selected, one at a time too, also on a feature's own Position / size screen (`faintPart` in `display-config.js`).
- With the Outline look only the outlines of the others show, not what is really on behind them (above 5 km/h faint, so that a warning is never gone).
- Several selected: all of them strong. The preview marker holds all of them (`hud:Weather+Headway@...`, `partsOf`); before, only one was shown as selected.
- The user, in the car: choosing a ready reply showed only the one to be sent. With the message smaller than 100 % the ones before and after it were left out. The replies now open at 100 % at least, with both, and the chosen one is larger (70 against 36).
- Not faint: BMW's own HUD items (speed, its ACC and navigation), which the app does not draw.

## HUD Redline 1.6.85 (the phone found sooner; its weather and battery really arrive), lead helper 0.15.12, phone app 1.10

- The user: "it links, but it takes long", about 3 minutes from the engine's start. The phone app asked the car again after longer and longer pauses (8 s up to 2 minutes). Now every 5 s, then every 10 s, for about 6 minutes after it came into the car's Wi-Fi; the schedule goes as soon as the car answers. On its screen it asks every 2 s until the car answers. An address that does not answer is given up after 2 s instead of 3.
- The app looks for the helper every 3 s in the first two minutes instead of every 10 s, and the helper tries the page's firewall rule again when the first try fails.
- The phone app's connection tab shows when it last came into the car's Wi-Fi and when the car first answered, to tell the car's own time to start its Wi-Fi from ours.
- Fixed: the phone's weather, rain and snow news and battery never came to the HUD in 1.6.83 and 1.6.84. `lead-helper.js` did not pass the helper's `link` line on; the tests had gone round it.
- Not tried in a car yet.
- Tests: `phone-link` (the line through the real connection, the pauses), `native/hud-message/test` (`LinkTest`).

## HUD Redline 1.6.84 (the HUD's layout and features arranged in one screen)

- A cafe comment the user passed on: "only one feature shows while it is moved, so it is hard to place it among the others; and why not put the layout and the features together". Showing them together was there (Preview screens set, on the menu before), but off and not found.
- Basic, HUD position / size: one row, **HUD arrangement**, instead of HUD layout and HUD features. The layout's parts are in one row and the features under it, all of them, those switched off grey: only those on can be moved (the user); choosing one of the other group changes over to it.
- The user: one at a time as it opens, with a button for the rest. **Show features on**: all of those; pressed again, one at a time.
- The user: "what is selected bold, the others faint or only their outline: less load and easier to check". Two buttons, **Faint** (the others at 35 %, the layers' opacity, `retained-scene.js` for the parts of the HUD picture) and **Outline** (a frame with the name each, one picture drawn again only when something moves, `arrange-boxes.js`; the first choice).
- The user: one button, **Turn feature on / off**, instead of Hide / Show selected. It switches the feature's own setting (`switched` in `arrange-boxes.js`), so one that is off (grey) can be selected, switched on and moved there. What it was set to is kept (`arrangeWas`) and comes back; one side of the turn signals or a part of the navigation keeps its own Hidden.
- The user: a HUD layout is not a thing to switch on and off, and AR navigation is a layout. Its parts are in the layout's row, only with that layout, and they have no on / off button.
- The user: the readouts are 1 to 4. The layouts that draw them as one group (Standard, Shift lights, Rings, 80s digital, and more on the cluster) have All readouts and each one (`members` / `partAt` in `redline-hud.js`): its own move and size on top of the group's. Until one is touched the group stays one tile, drawn as before.
- The user: with BC mode the screen says that the layout is placed on the BC mode screens (HUD and cluster), on the Position / size menu already. The HUD's menu also says that feature places are changed once in HUD arrangement and are the same in BC mode, and that a layout is kept for each BC page.
- The user: a BC page's Position / size step (and a drive mode's own) has the same buttons, Show features on, Faint, Outline and First place, without those that move a feature. Save / load is gone there on the HUD.
- The user: only the parts of the layout in use (AR navigation: its two parts and the readouts chosen; their places are now a BC page's or a mode's own, `layoutKey` in `display-config.js`). A layout's parts have no on / off on Position / size, HUD and cluster; one hidden before can be brought back.
- The user: no M mark any more. The mark and the line beside it are gone from the HUD and the cluster, on every layout, with their buttons (Layout, Position / size). Their settings stay in `app.json`, read by nothing, so that saved setups and favourites still load.
- The user: one to four readouts as text. The default design has a part for each too (`ownReads` / `readPlace` in `display-config.js`): with three or four, each has its own move and size on top of its side's, so a setup from before looks the same; with one, only one button.
- The user: Turn feature on / off is always there on HUD arrangement, dimmed with nothing or a layout's part selected; not on a BC page's or a drive mode's own screen, where First place also brings back a part hidden before.
- The user: the default design's All button is Whole layout, first in the row, as on the other layouts (HUD and cluster).
- The user: no gear on the layouts that have nothing to do with it: Calm clock, Music and Readouts only (HUD and cluster), nor its button. Compass and the Classic dial had none.
- The user: those layouts and Compass show the drive mode as a colour in them (Comfort blue, Sport red, Eco green; `modeCol` in `rl-hud-x.js`): the line under the clock and its date, the song's time line, a line under each number, the compass's box. Calm clock no longer writes it as a word. Music's looks without a time line do not show it. The cover colour setting (Song line) now colours only the source's name and, with Line + lyrics, the lyrics.
- The user, from a mock-up: message text, sender and caller are one part, Calls / messages (HUD arrangement, Phone link's Position / size), a sixth of the HUD at 100 % (229 x 114 px, `MSG_W`), at its upper right at first, with larger letters for that size. Its place and size are the opened message's, which is the preview; the sender's line, the caller, the rain / battery news and a schedule change start at the same top left corner, as wide (`MSG_BOXES`, `msgRect` in `display-config.js`). Only its own place is covered (`coverOf`): the layout under an opened message is no longer left out. Its size does not change the letters (the user): a larger one shows more rows and longer ones (`openBox`, `sizeOf`), and the line, the caller and the news never get narrower than at 100 %. The picture is averaged to the size it shows at (`sized`). An offset or a size stored before means another place now. `hudMsgLine*` and `hudMsgCall*` are read by nothing. On / off switches KakaoTalk, SMS and calls together.
- The user: no roller direction to choose any more (a car set to Reversed stays so, `hudMsgFlip`), and Phone link's Position / size opens HUD arrangement with Calls / messages selected.
- The user: Phone link has **Message text size** for the message text, 60 to 150 % (`hudMsgText`): 5 to 2 rows at once. A sample shows on the HUD for 8 s when it is changed.
- The user: Faint and Outline are dimmed until Show features on is pressed, Outline chosen.
- The user: the clock layout's button should say Clock, the compass's Compass, and so on: every layout looked through, each part named after what it draws there (`labelOf` in `redline-hud.js`). The D / S / M by the gear is Gearbox mode, not Drive mode.
- **First place** (twice) in place of Save / load there: what is selected goes back to its first place and size; Whole layout takes its elements along. Favourites save the whole arrangement. The HUD's three save slots are left as stored but no longer shown on this screen; the cluster keeps its own.
- With the features shown, a navigation part being placed has the layout beside it too, whatever the drive mode shows.
- Fixed: the weather's size read 0 x 0 px, and it counted on past the HUD's edge.
- Not tried in a car yet.
- Tests: `hud-arrange` (new), `position-menu`, `controls-size`, `small-hud-sizes`, `whole-layout-select`, `visibility-v4`, `phone-message`, `pdc-radar`.

## HUD Redline 1.6.83 (Phone link: weather, rain and snow news, the phone's battery), lead helper 0.15.11, phone app 1.9

- The user, from a mock-up: "for those with the phone app the weather comes from the phone, and tell rain and snow ahead; change Messages · calls to Phone link and put what is linked there: messages, KakaoTalk, battery, calls". The menu has a button for each (`linkKakao`, `linkSms`, `linkTel`, `linkWeather`, `linkBattery`).
- The weather box shows the phone's weather (Cloudy is new) in the camera's place while it is under an hour old; the wipers' rain still counts over a dry report; the temperature stays the car's.
- Rain or snow within 12 hours (0.2 mm in an hour, chance 50 % or more) shows for 6 s in the caller band's place: once each a drive, once more within 40 minutes. The phone's battery: once at 15 % while not charging.
- The user chose the car's position for it: the helper answers the phone with the place rounded to 0.05 degrees (about 5 km), sealed; the phone app asks Open-Meteo.com with it over its own internet and needs no location permission. As a place goes out, the weather is off until chosen, and that choice is not in an exported settings file.
- The phone app's first tab is now 알림 (alerts), with the weather and the battery.
- Not tried in a car or on a phone yet.
- Tests: `phone-link` (new), `native/hud-message/test` (`LinkTest`, `ScreenTest`).

## HUD Redline 1.6.82 (the smaller HUD: its whole width)

- A G29 Z4's owner, with a photo: "the HUD area set is smaller than the real one". The height was used whole, the width was not: parts stopped at the edges of the usual HUD's view (x 119-681), 66 % of what the smaller HUD shows. There they now go from x -29 to 829 (`display-config.js` `VIEW_SMALL`, set by `setSmallHud`); the navigation, drawn into the 800 px picture, from 0 to 800.
- Suggested arrangement on the smaller HUD: uses that width, from x 105, right of the car's own limit sign and the line under it. With the RPM screen: headway, light and weather one above the other right of it, clear of the car's own speed (they lay over it before).
- The HUD grid is drawn from x -50 to 850 there.
- The size and place of what was set stay the same. The usual HUD is unchanged.
- Not tried in a car yet.
- Tests: `small-hud`, `small-hud-sizes`.

## HUD Redline 1.6.81 (the phone app says whether the car is there), lead helper 0.15.10, phone app 1.8

- The user, with a screenshot: the phone app said "connected to the car" away from it. It meant only that the car had been registered with the QR. While the app is open it now asks the car every 5 s whether it answers (`Car.reach`): connected, not connected, or switched off in the car. The connection tab tells registered and connected now apart.
- An update waited wherever the phone was in a network with the car's kind of address, as many homes have (192.168.1.x). Now only while the car itself answers.
- Tests: `native/hud-message/test` (`ScreenTest`).

## HUD Redline 1.6.80 (a favourite for each drive mode)

- The user, from a mock-up: Drive-mode display has **Favorite** between the stock display and BC mode, on the HUD and the cluster; a press goes round the saved slots (empty ones skipped). In that mode the background app draws the display as the favourite has it (`mode-fav.js`): layout, readouts, places, sizes, HUD features and navigation look, and the favourite's own choice for that mode (the Redline app with its screen, or stock; BC mode there counts as its common screen). Nothing is written to the settings.
- The settings of the car and the phone stay as set: headway correction and unit, tyre limit and unit, stock ACC area, messages. While a part is being placed, what is set shows, not the favourite. A slot that is empty shows the stock display.
- A favourite no longer holds which favourite a mode uses, and loading one leaves the modes set to a favourite so.
- "HUD now" / "Cluster now" name the favourite in use.
- Not tried in a car yet.
- Tests: `mode-fav` (new).

## HUD Redline 1.6.79 (suggested arrangement; larger parts on the small HUD)

- The user: "the Z4 shrinks to 48 %, so some things get too small; can the size go to 400, only for the Z4?" On the smaller HUD (`hud:480x240`) the HUD's parts go up to 400 % (`display-config.js` `sizeMax`); 200 % on every other HUD and on the cluster, as before. A setup from a Z4 loaded in another car keeps its values and shows at 200 %.
- **Suggested arrangement** (추천 배치) in Basic, HUD position / size (`small-hud.js` `arrange`); the user: "let it work on the other cars too". Lead-car headway, traffic light, weather and vehicle alerts apart, up to 200 % on the smaller HUD and 130 % on the usual one, clear of the car's own cruise control (the middle), speed and limit sign (from y 310). With the RPM screen the first three are a row below it, as large as fits (on the smaller HUD 185 to 100 %, least with all three and the navigation), and the alerts show over that row. That row can cover the car's own speed: the menu says so. Without the RPM screen the alerts show at the weather's place, which is hidden meanwhile. The HUD preview comes on; the same button undoes it until the menu is closed; a part switched on that still overlaps is named.
- Drawn on a PC with the app's own code; not tried in a car yet.
- Tests: `small-hud-sizes` (new).

## HUD Redline 1.6.78 (tabs and updates in the phone app), lead helper 0.15.9, phone app 1.7

- The user, from a mock-up: the phone app has three tabs, messages (what shows on the HUD, the replies, a test), the calendar, and the connection (the car, notification access, updates, the notes for finding a fault). Opened, it shows the messages; what is not set up yet is said there.
- The user: "can the phone app not update by itself?" From 1.7 on it looks for a newer version on this repository's main branch (`native/hud-message/latest.json`, written by `build.sh`), every 6 hours, and installs it (`Update.java`). Allowed once to install apps, on Android 12 or later, it does so without asking while the phone is not in the car's network; else a button. Not tried on a phone yet. Samsung's Auto Blocker refuses such updates while on (its support page).
- The car's menu Phone messages is now called Messages · calls, in its old place.
- The user: "let them be moved in the HUD features". Basic, HUD position / size, HUD features also has the message, its sender line and the caller. The parts there are in three rows of nine, larger than in two, and the navigation's Text is called Navigation text there.
- Tests: `phone-message`, `position-menu`, `phone-update`, `native/hud-message/test` (`ScreenTest`).

## HUD Redline 1.6.77 (your own ready replies), lead helper 0.15.8, phone app 1.6

- The user: the ready replies are "I'll call you", "I'm driving" and "There in 10 minutes", in this order, and can be edited in the app. "Yes, okay" is gone, "No reply" stays the last. The first is chosen when the list opens (before: the second).
- The phone app has them under 4. (`Phrases.java`): written, added (at most 8, 40 letters each), deleted, moved up, or put back. They go to the car with each message that can be answered; unchanged, the car shows its own three. The car's Test message shows the last ones received.
- A long one is drawn smaller on the HUD; its emoji show, and it is sent as written.
- Tests: `phone-reply`, `native/hud-message/test` (`PhrasesTest`).

## HUD Redline 1.6.76 (the smaller HUD, G29 Z4)

- A G29 Z4's owner: nothing on the HUD, `target_unavailable`; in the preview only "ACC", small and cut off, in the bottom right corner; the original Redline app works there. cluster-render (0.8.21+) finds the smaller HUD by itself and then says `hud:480x240`, not `hud:800x480`. The app took only 800x480, so the RPM screen was refused, and the other parts, placed on 800x480, were cut off at 480x240 (the Stock ACC area lies just across that corner).
- The owner's photo of the HUD grid: of the 480x240 the windscreen shows x 36-444, y 53-186. The part of the 800x480 picture other cars show (562x280) now lies inside it: every HUD part, the greeting, messages and the HUD grid, 0.475 of the size, right of the car's own limit sign (`small-hud.js`, between the app and the renderer). Settings and favourites stay as they are. The renderer's change from one size to the other while the app runs is followed.
- With the usual HUD what is sent is the same as before.
- The report says `small HUD 480x240`.
- Tested in a G29 Z4 (the user, 2026-12-25).
- Tests: `small-hud`.

## HUD Redline 1.6.74 (a ready reply with the roller held), lead helper 0.15.7, phone app 1.5

- The user: answer KakaoTalk with the roller, "hold it and choose"; text messages too. On an open message the right roller held 0.6 s opens the ready replies (their mock-up's "2-B", the chosen one large): Yes, okay / I'm driving / There in 10 minutes / I'll call you / No reply. Turned: chooses. Pressed: it goes after 3 s, and pressed again within them it is taken back. Left alone for 10 s: nothing is sent. A short press closes the message as before, now when it is let go; turning only moves the text.
- The phone app answers through the notification's own reply action (`Reply.java`), so KakaoTalk or the text message app sends it. "Hold to reply" shows only when the notification has one, and not for automatic texts: [Web발신], (광고), one-time codes, 15xx-18xx, 080 and short numbers. If the notification meanwhile shows another chat, nothing is sent.
- The phone asks the car for a reply for 3 minutes after such a message (`POST /msg/wait`), sealed with the same key; an answer counts only for the request it was made for. The HUD says sent when the phone has handed it to the messenger, not sent, or not known.
- A warning on the HUD stops the 3 s: a reply never goes while it cannot be seen. A group's name shows with the sender's.
- Test message can be held too, and sends nothing. The phone app can switch replies off.
- Not tried in a car or on a phone yet: whether their KakaoTalk's and text app's notifications have a reply action, and whether the car does something of its own when the roller is held.
- Tests: `phone-reply`; `native/hud-message/test` (`ReplyTest`); the phone app's own connection code against the helper, once by hand.

## HUD Redline 1.6.73 (today's schedule under the greeting), lead helper 0.15.6, phone app 1.4

- The user: today's schedule under the greeting. From a mock-up ("A"): under the briefing, the next two events of the phone's calendar that are not over, and how many more. On the HUD and the cluster; the greeting then stays 8 s (5 s before), and above 10 km/h the schedule goes with the briefing. Nothing left today: the greeting as before.
- The phone app reads the calendar (Android's own permission, asked for in the app) and sends today and the seven days after it, titles and times only, when it gets into the car's network and when the calendar changes there (`Plan.java`). The greeting comes before that, so the app keeps the last list in its data folder (`phone-plan.json`, readable by the app only, never logged, not on the QR page).
- When the phone then tells another list than the greeting showed, within 10 minutes, the change shows once for 6 s in the caller band's place. Warnings, calls and messages come first.
- Setting: Basic, Settings per driver, Today's schedule under the greeting (on). It needs Phone messages on. Switching either off, or the calendar off in the phone app while in the car's Wi-Fi, deletes the kept list.
- The helper connection reads letters cut between two reads whole.
- Not tried in a car or on a phone yet: whether the phone app is told of the car's Wi-Fi during wireless Android Auto.
- Tests: `phone-plan`, with a list made by the phone app's own code; `native/hud-message/test` (`PlanTest`).

## HUD Redline 1.6.72 (KakaoTalk's own emoji), lead helper 0.15.5, phone app 1.3

- The user, after 1.6.71 in the car: ordinary emoji, photos and stickers show; KakaoTalk's own emoji come as their names, "(슬픔)", "(헤헤)". The phone app puts the closest ordinary emoji in the place of a known name (`Kakao.java`). There is no official list: the names are from the user, a forum post and guesses. An unknown one stays as words.
- Pictures: the app now also takes one with another or no type, and the one meant for a watch; with the record on it writes every place with a picture (Android's names and sizes, no content).
- Tests: `native/hud-message/test` (`kakao`, `places`).

## HUD Redline 1.6.71 (emoji and pictures in messages), lead helper 0.15.4, phone app 1.2

- The user: pictures and emoji too? From a mock-up. The car's fonts have no emoji, so the phone app draws each one with the phone's own font (44 x 44, at most 12 different ones a message) and sends it with the message (`Emoji.java`, `phone-emoji.js`). They show in the text, the sender's name, the sender line and the caller band.
- A picture in the notification (with the last message, or the large picture) is made small on the phone (at most 190 x 190) and shows at the right of the opened message (`Photo.java`). One that comes a moment after the words is put to the same message. Whether KakaoTalk gives its photos and stickers this way is not known yet; the record says "a picture".
- The helper takes messages of up to 512 KB (16 KB before) and checks each picture's size. With an older helper the phone sends the words alone.
- Nothing is kept: the pictures go with the message.
- Tests: `phone-message`, with pictures made by the phone app's own code; `native/hud-message/test` (Robolectric, with Android's own drawing).

## HUD Redline 1.6.70 (phone calls), lead helper 0.15.3, phone app 1.1

- The user, in the car: KakaoTalk shows on the HUD, a phone call does not. `message.log` shows why: this Samsung phone gives a phone call that rings as an ongoing one (`android.callType` 2) with its sound mode on ringing (1); the app went by the type and took it as answered. KakaoTalk's VoiceTalk gives type 1 and showed.
- The sound mode comes first now (`Calls.java`).
- Also found: a call's notification that came before the phone said that it rings (no call type in it, the sound mode still normal) was taken as not ringing and never looked at again; one without the call category, or of a dialer not known, was left out.
- Now it is looked at again for 4 s; when the phone's sound turns to ringing (Android 12+, no permission) the notifications shown are looked through; with none for the call it shows without a name. Each step goes to `message.log`, with the dialer's package.
- The user: the app's log must not pile up. The phone app keeps none unless its new switch is on (off at first), and `message.log` is written only while **Phone message check** is on in the car. Off, both delete what they had.
- The phone app has to be installed again, over the old one (same key; the pairing and the access stay).
- Tests: `native/hud-message/test` (Robolectric, run by hand): the log's Samsung call, early, late, without category, another dialer, no notification, outgoing, missed, switched off, VoiceTalk.

## HUD Redline 1.6.69 (speed cameras in town from 500 m)

- The user: in town from 500 m. A camera of less than 70 km/h shows from 500 m while the car's navigation guides (`vehicle-alerts.js`; from the car's own warning step in 1.6.68, about 300 m) and from the public list at any speed (`speed-cams.js`; 300 m below 80 km/h before). Those of 70 km/h and more are unchanged: 1 km, from the list at 80 km/h and more.
- The red does not depend on the car's speeding verdict, which comes from about 300 m only: it compares the speed now with the limit, and in the user's log the car gives each camera's limit from the start.
- Not tried in a car yet.
- Tests: `car-alerts`, `speed-cams`.

## HUD Redline 1.6.68 (the lane pictures in the car), lead helper 0.15.2

- The user's photo: the four picture cards of the lane lines (1.6.63) were empty in the car. The car's canvas has no `drawImage`, only the PC preview's has, so the pictures never showed there. They are drawn as rectangles kept in a layer now (`settings-ui.js` picture). The HUD itself was not affected.
- The same for the preview badges of **Badge border and background**, which failed silently in the car.
- The user: from how far does the car's own speed camera alert come? The HUD's should match it. In the first navigation log the car lists its cameras up to 7 km ahead and starts to warn (guiding step GS31, with its speeding verdict) at about 300 m before a camera of 40 km/h. While the car's navigation guides, a camera shows from that step now, not from 1 km (`vehicle-alerts.js`). Cameras of 70 km/h and more still show from 1 km, as the user chose in 1.6.52. The public list's alert already starts at 300 m in town. One camera was driven up to in the log; the step's distance on faster roads is not known yet.
- The user: do section cameras show too? They do, but with the car's navigation guiding its own event took the place of the section's average speed and the distance left. In a section those stay now (`cameraOf`). No section camera was in the log, so how this car sends one is still unseen.
- A distance the car gives in km comes with its raw value in metres; it was read 1000 times too far (only in the log and for events over 1 km away, not shown).
- The first phone-check.log: with no app on the phone the car says that a call rings (`aggregatedCallState` 1, then 0) and that a message changed (`Message.messageChangeEvent`, 28 bytes: an id, no text). The text has to be asked for (`queryMessages`), in a form not known yet. Helper 0.15.2 copies the catalog's descriptions of the message, call and call list services into the log and listens to the call list, sizes only.
- Tests: `car-alerts`; `phone-check`; `lane-looks` draws both screens on the car's kind of canvas too.

## HUD Redline 1.6.67 (the lane picture bends in turns)

- The user: in Basic+ the road does not seem to bend where the car turns (slowly, in a car park). Simulated with 1.6.66's code: it stayed straight by its own rules in a car park and at every junction (under 30 km/h, the wheel past 90 degrees), with the turn signal on, and until the wheel's "straight" was learned, which needed 20 s above 40 km/h after each start. A 500 m bend moved the road by 8 px only, hardly visible. 8-bit had the same.
- Now (`lane-bend.js`) it bends at any speed, standing too, at any wheel angle and at once after starting (with 10 degrees of play until "straight" is known, learned from 25 km/h on). With the turn signal on it bends from 20 degrees of wheel, so a turn shows and a lane change hardly does. Gentle bends show about twice as much, and it follows sooner.
- Not tried in a car yet.
- Tests: `lane-bend`.

## HUD Redline 1.6.66 (phone message check), lead helper 0.15.1

- The user does not want to install an app on the phone for messages on the HUD. A value check first: does the head unit itself give anything of the phone's texts, app notifications or calls? QR log collection -> **Phone message check** (`phoneCheck`, off by default) records **phone-check.log** (`phone-check.js`). Nothing new shows on the HUD.
- The helper subscribes, read only, to the interfaces named for messages, notifications, calls, Bluetooth and the phone projection, and lists the names of the D-Bus services, processes and sockets for them. Contents are never written: only sizes, letter counts, values of 4 bytes or less, and whether the test word came in. Contact and call lists are not read.
- The capture of nav-capture.log and this one share their code in the helper.
- Not tried in a car yet. Tests: `phone-check`.

## HUD Redline 1.6.65 (phone messages), lead helper 0.15.0

- The user, from a mock-up ("2-B"): KakaoTalk and text messages of an Android phone on the HUD, opened with a button. A new message shows only its sender on a line at the bottom; the steering wheel's right roller pressed opens it large over the whole HUD, pressed again goes on to the next or closes it. The user: turning the roller moves the text up and down. Off by default: Basic -> HUD lamps -> **Phone messages** (`phone-message.js`).
- Not opened, the line goes after 8 s and the message is dropped. An open one closes by itself (5 to 15 s by its length; 6 s more after a turn). Vehicle alerts, cut-in and pedestrian warnings, the parking radar, a door open while moving and the greeting come first: the message waits hidden.
- The user: everything behind a message is covered, to read it well (black over the whole HUD when open, over the line's height for the sender), and **Position / size** for the text and the sender's line. A red blind spot and closing in fast on the car ahead come before a message too.
- The user, from a mock-up ("B"): who calls, on a band at the bottom while the phone rings: phone calls and KakaoTalk's VoiceTalk / FaceTalk, read by the phone app from the ringing notification (no access to calls or contacts), said again every 4 s and once at the end.
- The user: should it not be logged whether KakaoTalk comes? **message.log** on the QR log page: each step of a message or a call in the phone, the helper and on the HUD, with what it waited for. No names, numbers or texts. The phone app lists its last steps too.
- The phone needs a small app of our own (`native/hud-message`, Android 8+), downloaded from the car by QR. It reads only the notifications of KakaoTalk and the text message app, and sends them over the car's Wi-Fi to the paired car, encrypted (AES-256-GCM) with a key that is only in the QR code. Messages are not logged or kept.
- The helper takes them (`messages.js`) and reads the roller (`SteeringWheelPushButton`) as root. While a message shows it holds the roller from the car's own list where appsKOR's controller gate 1.3.0 is installed; without it the car's list may open too.
- Fixed on the way (since 1.6.43): the phone pages for **settings to a phone and back** and **Report a problem** were never opened by the helper, because reading the settings put their time back to 0 (`display-config.js` normalize).
- Not tried in a car or on a phone yet: whether this car sends the roller, its direction (a setting turns it round), and the phone reaching the car with wireless Android Auto on. **Test message** on the settings screen checks the roller without a phone.
- Tests: `phone-message`.

## HUD Redline 1.6.64 (8-bit people, cyclists and motorbikes)

- The user, from a mock-up: the 8-bit look's pedestrian was one flat colour, and the cyclist and the motorbike looked almost the same. Each has its own figure now (`lane-8bit.js`), a larger one near and a smaller one far. Their colours still say what they are: amber or red a warning, violet the one ahead, blue-grey beside us.
- Nothing else changes. Not tried in a car yet.
- Tests: `lane-looks`.

## HUD Redline 1.6.63 (three looks for the lane lines, the opposite carriageway hidden)

- The user, from mock-ups: an 8-bit arcade look for the lane picture; bends, a frame round the car ahead, the road coloured up to a near car and turn arrows in the usual look too. Lane lines are now Off / **Basic** / **Basic+** / **8-bit** (`hudLaneLook`, Basic by default: the picture as before). Basic+ (`lane-lines.js`) and 8-bit (`lane-8bit.js`, dots of 2 HUD px) both have the four.
- The bend follows the steering wheel (`lane-bend.js`), read by the helper as for the AR navigation layout. The wheel's straight-ahead angle is learned in the first 20 s or so of driving; until then the road is straight. Also straight below 30 km/h, with the turn signal on and with the wheel turned past 90 degrees. It is the bend being driven, not the one ahead. The steering ratio and wheelbase are estimates.
- The user: with side lanes on, a car coming the other way looked like one driving along with us; once the left lane is recognised as the opposite one, do not show it. `lane-opposite.js` tells which way each car goes (our speed plus the change of its distance) and hides a side whose line is yellow or where an oncoming car was seen, in every look. It comes back at once with a car driving our way in it or our own lane change, or after 60 s of driving without another sign. On the recordings of 2026-12-01, oncoming cars were drawn in 4 frames instead of 73, cars driving our way in 268 instead of 282. A car the mirror lamp warns of is still drawn.
- The user: too much on the settings screen, and the headway is another feature. Lane lines: four picture cards, Side lanes, More settings (drive modes, warnings, colours, what the helper receives). Lead-car headway: its own row in HUD lamps. No setting was removed; the headway still shares the lane lines' drive modes.
- The lane lines ask for our speed themselves (before, only with the headway, the vehicle alerts and others).
- road-alerts.log: each road user has a fifth value, the camera's movement state as sent, to find out what its numbers mean.
- Not tried in a car yet. The yellow line's colour value has not been seen in the user's recordings.
- Tests: `lane-looks`, `lane-bend`, `lane-opposite`, `lanes-headway`, `lane-modes`, `lane-sides`, `road-log`.

## HUD Redline 1.6.62 (navigation log: the shape of the turn ahead), lead helper 0.14.29

- The user: the car's own navigation draws its turns differently, an L-shaped bend or a large three-way junction. If those values are collected, can HUD Redline draw them? The navigation log now writes, beside the cameras:
  - `event turn`: the route's next turns, asked for every 2 s while the log is on: the kind, the direction, the junction's shape (`detailedGeometry`), a roundabout's exit angle and exit number, and the angle between the road in and the road out;
  - `bmw turn`: the same of the car's own next turn (`conclusiveDart`);
  - `hud drawn`: which kind of picture the car draws in its own views and the scene's number, as it changes (`viewContentChanged`, subscribed where the car's catalog has it).
- The angle is worked out in the car from the roads' end points; only the angle and the roads' rough lengths (5 m steps) are written, no coordinate.
- Correction to 1.6.61: its raw `car` lines could hold a road's name or a junction's coordinates. Helper 0.14.29 writes only "changed" and the size for the members that carry the turn, the road or the route, and for any other value in which it finds Korean words or a pair of coordinates in Korea. This is a filter by name and pattern, so look a log over before making it public. Do not post a log from 1.6.61.
- The user: download nav-capture.log.1 and any after it too, and delete them all.
  - The phone's page lists every part of a log as its own download (`nav-capture.log`, `.1`, `.2` ...). Before, the page showed only one name and put `.1` into that download. **All at once** holds every part as its own file.
  - nav-capture.log keeps up to five parts of 2 MB, 10 MB in all (4 MB before), so a long drive keeps its start.
  - **Delete logs** deletes every numbered part of every log.
- Nothing on the HUD changes. Not tried in a car yet.
- Tests: `nav-cam-log`, `nav-capture`, `road-log`, `optional-hud-guidance`.

## HUD Redline 1.6.61 (navigation log for the car's speed cameras), lead helper 0.14.28

- The user: collect a log driving with the car's own navigation, then with it off. Another driver's HUD (iDrive 6) shows a speed camera beside CarPlay's turns; does this car give its cameras to apps without a route?
- QR log collection has **Navigation log (cameras)** again (1.6.35-1.6.36's capture, taken out in 1.6.37). It is off by default, only reads, and writes nav-capture.log (4 MB at most). New in it:
  - who guides: the car's own navigation, the phone, or nobody;
  - the route event list's answer and each camera, school zone and speed limit event as sent, asked even with the vehicle alerts off;
  - the event of each view the car draws itself on the HUD and the cluster;
  - the public list's camera ahead (its distance and limit), so a drive past a camera the car said nothing about shows too. With the source set to the navigation only it is noted, not shown.
  - The helper subscribes the services named for cameras and the map's ADAS data first, the phone's last.
- No destination or contact is written on purpose. (Corrected in 1.6.62: the raw `car` lines could hold a road's name or a junction's coordinates.)
- 기본설정 → QR 로그 수집 → **길안내 로그 (단속 카메라)**를 켜고, 순정 내비로 안내받으며 한 번, 안내를 끄고 한 번 단속 카메라 앞을 지나간 뒤 nav-capture.log를 받습니다.
- Not tried in a car yet.
- Tests: `nav-cam-log`, `nav-capture`.

## HUD Redline 1.6.60 (the greeting's name is always the whole one)

- The user: greeted now by the family name alone, now by the whole name.
  - The BMW profile (`UserAccount`) has two name fields, `name` and `firstName`. They were asked together: the first answer was greeted with, and a later one could replace the name kept for the next start.
  - Now both are waited for (3.5 s after the first) and the one that holds the other is used and kept; when neither holds the other, `name`.
  - If only one comes, a fuller name kept before stays. A name kept by an older version is not greeted with until it has been read again.
- 인사에 성만 나왔다가 성과 이름이 다 나왔다가 하지 않습니다. 프로필에 성만 있으면 성만 나옵니다.
- Which field holds which on the car is not known; not tried in a car yet.
- Test: `driver-name`.

## HUD Redline 1.6.59 (the trip summary gets our speed itself)

- Another driver: after a drive the goodbye's trip summary had the driving time right, and 0 for the distance, the average and the top speed.
  - The summary counted them from our speed (Vehicle2 `statusCarSpeed2`) but did not ask for it: it came only with the vehicle alerts shown, the lead-car headway, the AR layout, Route & standstill or the 0-100 screen. With none of them on, no speed came. The same cause as 1.6.42's moving-off alert.
  - Now the summary asks for it itself while the goodbye is set to Trip summary.
- A drive in which the car's speed never came shows `-` for the three, not 0.
- 다른 기능이 꺼져 있어도 주행 요약의 거리·평균 속도·최고 속도가 나옵니다. 차가 속도를 보내지 않으면 0 대신 `-`로 나옵니다.
- That driver's car and settings are not known; not tried in a car yet.
- Test: `trip-summary`.

## Store listings: English names first, descriptions say what each app does

- Korean listings now carry the app's English name (`HUD Redline (한국어)`, `Seats Easy Access (한국어)`, `GIF Player (한국어)`, …) and their descriptions start with it. Catalogues that translate Korean by machine turned 허드레드라인 into "Herdline" and 시트 into "Sheet".
- Descriptions say what the app does instead of what the last update changed (HUD Redline's read "picture reuse, partial update, duplicate settings request fixed"). Both HUD Redline listings and both iDrive Circuit listings are rewritten the same way.
- Only the Store text changed; the apps, their versions and the names on the car's screen are the same.

## Seats Easy Access 0.19.0 (English) back on the Store

- The English edition is listed again as `seats_easy_access`, built from the same source as the Korean edition (`seats_easy_access_ko`). It was taken off on 2026-12-07.
- Install one edition, not both: each moves the seats on its own.
- Why: with the plain id gone from this source, catalogues that group apps by id took a fork's old copy (0.7.10) for the original and this source's Korean edition for its translation.

## HUD Redline 1.6.58 (cameras that check both ways are not left out)

- Fixed: cameras whose place says they check both ways (`A↔B`, 양방향) were taken for one way since 1.6.55, about 100 of them, and could be left out coming from the other side. They always count as both ways now.
- So do those the list marks as both ways (도로노선방향 3) with no one way in their words. In all 582 cameras are no longer left out; the way is known for 78 % of the list.

## HUD Redline 1.6.57 (more cameras facing the other way left out)

- **The way a camera faces is known for 80 % of the list** (71 % before; `tools/speed-cams/directions.py`), and what is held certain is right more often: on places left out of the learning, with their direction words not read, 96 % (92 % before). New clues:
  - names in the place words that the map writes a little differently are found (both ends of `A→B` for about 3,500 more cameras);
  - a signal camera stands past its junction (the map's junctions and traffic lights);
  - "across from" a building puts it on the far side;
  - the list's up / down column, where the province and the kind of road make it plain.
- "Likely" now begins at 80 % (85 % before). As before, a likely one still shows when you are over the limit.

## HUD Redline 1.6.56 (more section cameras; the average ends when you leave the road)

- **Section cameras**: 543 starts (489 before), 437 with a length and so with the average speed (396 before).
  - Those whose place says start or end while the list's section column is empty were taken for plain speed cameras.
  - Lengths filled in from 한국도로공사's list of expressway sections; 12 starts missing in the public list are placed by their km post along the map's expressways (`tools/speed-cams/sections.py`).
- Fixed: leaving the expressway inside a section kept its average speed up until the section's whole length was driven. It now ends soon after, where the list has the section's end camera.

## HUD Redline 1.6.55 (cameras facing the other way are left out)

- **The way each camera faces** is worked out for 71 % of the public list, from its place words (`A→B`) and the map's names and roads (Overture Maps, © OpenStreetMap contributors; `tools/speed-cams/directions.py`). Only the way itself is in the app.
- A camera for the other direction is left out: always when that is certain; when it is likely, only while the car keeps the limit. Section starts only when certain. A camera whose way is not known shows as before.
- NAV display setting > Speed cameras > **Navigation + camera list, quiet**: a camera whose way is not known shows only over the limit.

## HUD Redline 1.6.54 (the speed camera list corrected: 30,974 cameras; a camera picture on the badge)

- **The public camera list rebuilt** from the list of 2026-11 (the user's download): 30,974 cameras (22,488 before).
  - The junction cameras that check the signal and the speed are now in outside the children's and elderly zones too (about 10,000 were left out as signal only).
  - Parking cameras with their road's limit filled in, about 1,360, are out: they had been taken for speed cameras.
  - The section lengths written in metres are read right: those sections show the average speed and what is left again.
- **The badge**: a camera picture for an enforcement camera, and a traffic light beside it, with the title "Signal/speed camera", where the signal is checked too.

## HUD Redline 1.6.53 (the fuel economy bar glides; section cameras' wrong lengths)

- Fuel economy gauge: the bar glides to each new value instead of jumping. The car sends the injected fuel once a second; the bar now moves at most 10 steps a second in between and rests once it is there. The number changes as before.
- Fixed: 37 of the public list's 490 section camera starts had a length of 655 km (written in metres), so the section alert could stay on after them until some section's end camera. Such a length now counts as unknown: the camera itself still shows, without the section's average.

## HUD Redline 1.6.52 (speeding on roads of 60 km/h and more; speed cameras from 1 km)

- Speeding from the recognised signs now works for every limit from 10 to 130 km/h (10, 30, 40 and 50 before). As before it shows only when the car's own recognised limit and the number the camera read are the same.
- Speed cameras from the public list: at 80 km/h and more, those of 70 km/h and more show from 1 km (500 m before). A nearer camera takes the place of the one followed.
- The check line says when the camera list has no helper to give it the car's position. None of the helper's own features need to be on.
- The vehicle alerts' check line shows the last values in brackets: the car's class (the limit / 5) and the camera's number.

## HUD Redline 1.6.51 (the guidance arrow turns red near the turn)

- New: from 100 m before a turn the guidance arrow goes little by little from its own colour over yellow and orange to red at 30 m (HUD and the cluster's Route & standstill; every arrow style and colour). The distance steps beside it light in several colours, red at the top. Navigation colour -> under Arrow style: **Red near the turn** On (default) / Off.
- The changing pictures are not kept in memory (only the last one).

## HUD Redline 1.6.50 (the Music layout in the cover's colour)

- New: on the HUD's Music layout the song's line and the lyrics line now take the main colour of the album cover (a blue cover: blue), light enough to read. Choose the music look -> **Cover colour**: Off / Song line / Line + lyrics (default). A black-and-white cover keeps red and white; the cluster's lyrics stay white. Worked out once for each song.
- The internet state on that screen moved to the top right.

## HUD Redline 1.6.49 (no empty boxes in the English texts)

- Fixed: the English edition drew an empty box where a text had an arrow (Lead-car headway "Auto: no gapX", the paths "Basic > HUD position / size", the Animation layout's fitted size, the AR turn check). The Latin fonts have no arrow; those texts do without it.
- Fixed: curly quotes in a song's lyrics, title or artist ("don’t") came out as "?"; they are drawn as straight ones.
- Test: `english-boxes` (every settings screen in English and Korean).

## HUD Redline 1.6.48 (the pictures of the Music looks)

- Fixed (the user's photo): the pictures to choose the Music look from were empty in the car. They are kept layers, and the car's renderer draws no pixel image inside one; their sample cover is now drawn as shapes. The cluster's Music picture in the layout list too.
- Taken out (the user): the cluster's look with the lyrics beside the whole cover. Where it was chosen, the small cover with three lines shows.
- New (the user): the first five seconds of every song show the screen chosen for songs without lyrics, also when the lyrics are already here; then the lyrics.

## HUD Redline 1.6.47 (the Music looks in BC mode)

- Fixed (the user: the lyrics work, but not in BC mode): setting up a **BC page** or a **drive mode's own screen** with the Music layout had no choice of the look, and the look was not kept with it. Now it is chosen there (Music, the look, Next, Position / size, Done), kept for each page and mode, HUD and cluster. A page saved before shows the common screen's look.
- A look chosen on the ordinary screen while a BC page with Music shows is kept for that page.
- A drive mode's own Music screen now looks for the lyrics too.
- **What shows for a song without lyrics** is chosen from pictures too: on the HUD the cover and the title (as before), the whole cover or the title only; on the cluster the whole cover (as before), a small cover and the title, or the title only.

## HUD Redline 1.6.46 (lyrics on the cluster's Music layout)

- **Four looks for the cluster's Music layout**, chosen from pictures as on the HUD: the whole cover (as before, the default), the cover with the lyrics on the blurred side at the right, a small cover and three lines, the lyrics only. The readouts stay (in one row at the bottom with the last two), chosen from the same screen.
  - The lyrics are the ones fetched for the HUD; the same timing. The picture is kept and only a new line is drawn; the song's time repaints nothing.
- **Lyrics for music videos**: a YouTube title such as "Artist - Song" or "Artist 'Song' MV" is taken apart and looked for once more by the song's name.
- Not yet seen on a car.

## HUD Redline 1.6.45 (six looks for the HUD's Music layout, with lyrics)

- **Six looks for the HUD's Music layout**, chosen from pictures (HUD display setting → design → Music): the whole cover, the cover and the title (as before, the default), and four with the song's time-synced **lyrics**: a small cover and two lines, one line and the title, three lines, the lyrics only. No switch for the lyrics: they come with the look. Three dots before the words begin; timing in steps of 0.5 s, for one song (kept with it) and for all songs.
  - They come from lrclib.net through the MGU Store's internet (the car on the phone's hotspot). Only the title and the artist are sent. Up to 500 songs are kept in the car; songs heard offline are fetched when the internet is back.
  - Shown only when the length fits the song playing within 3 s, so another version's words are not used. Without lyrics the layout is as before.
  - The Store package now asks for the internet (`mguInternet`); an app that is still not let out has to be installed again in the Store.
  - Not yet seen on a car.

## HUD Redline 1.6.44 (cluster layout: Route & standstill)

- New cluster layout **Route & standstill** (off until chosen). Driving with guidance: the arrow, the distance and its bar, the road, the car ahead. Without: the last three upshifts with the highest rpm before each. Standing: the traffic light, the time, the gap. The light turns green or the car ahead leaves: GO with a green edge.
  - The arrow is the HUD guidance's own picture, in its style (icon, drawn, glow) and colours.
  - Position / size: picture, big text, car ahead, bottom line and M mark on their own, the same place on every page; four buttons show each page with sample values while parked.
  - Not hidden by yield to navigation; no auxiliary values. The car's speed, the traffic light and the car ahead are read for it whatever the HUD shows.
  - Not yet seen on a car. On a PC it costs a third of the Standard layout's drawing time, with about 2 MB more pictures.

## HUD Redline 1.6.43 · lead helper 0.14.27 (shift alert by goal, settings to a phone and back, problem report, start briefing)

- Shift alert: Vehicle preset has one choice, **Fuel economy / Acceleration / Off**, in place of the two rpm numbers (numbers set before no longer count; Acceleration is the default). Only in the S and M gears: no alert in D, or when the car does not say S or M.
  - It fills green, yellow, red towards the change point, and all of it flashes red there (the layouts with lights, blocks or a segmented gauge; the needle layouts turn red at the change point).
  - Change points: Fuel economy petrol / eDrive / M 2,500, diesel 2,000 rpm, green from 2,000 / 1,500 (the usual eco-driving range); Acceleration petrol / eDrive 6,000, diesel 4,400, M 6,500 rpm (the engines' peak power range). Chosen from published figures, not measured in a car.
- Favorites, bottom row: **Export settings** (all settings and the favourites as a file, by QR) and **Import settings** (Overwrite, or Delete all then import; Undo; this car's own values kept). Driver names, the position, records and GIFs are not in the file.
- QR log collection: **Report a problem**: a symptom, then one zip by QR (versions, which values the car sends, changed settings, the app's events, the warning recording). No position, destination, driver name, contact or music; nothing is sent by itself.
- Start briefing: under the greeting's words, the outside temperature, the lowest tyre pressure and the battery (Settings per driver → Briefing under the greeting, on by default). While a greeting or the briefing shows, the app's other displays are hidden, until 10 km/h.
- 변속 알림을 연비 / 가속 / 끔으로 고르고 S·M 기어에서만 나옵니다. 즐겨찾기에 설정 내보내기·가져오기, QR 로그 수집에 문제 신고, 인사 밑에 브리핑이 생겼습니다.
- Not tried in a car yet.
- Tests: `comfort-shift-rpm` (rewritten), `setup-transfer`, `briefing`.

## HUD Redline 1.6.42 (the moving-off alert gets our speed without the vehicle alerts)

- The ID 6.5 driver's road-alerts.log from 1.6.41 (27 lines, 20 minutes of traffic): every line `no speed`, with `v`, `lastV` and `speedAge` null. The car ahead was read well (radar gap 6-8, 1.5-2 m, while standing in gear 1), but the app had never had our speed, so it never took the car as standing. probe-4 agrees: no Vehicle2 among the car's signals.
  - The cause: our speed (Vehicle2 `statusCarSpeed2`) was asked for only by the vehicle alerts (speeding / children signs), the AR navigation layout and the 0-100 screen. With the vehicle alerts off (or on speed cameras only), the headway badge and its moving-off alert had no speed: no standing, no time gap in seconds.
  - Now the lead-car headway asks for it itself whenever it is on.
- 차량 경고를 꺼 둔 차에서는 앱이 차 속도를 받지 않아, 앞차 출발 알림이 정차를 알아채지 못했습니다. 앞차 간격이 켜져 있으면 속도를 직접 받습니다.
- Test: `headway-speed`.

## HUD Redline 1.6.41 (why the moving-off alert does not arm, in the warning log)

- An ID 6.5 driver after 1.6.38: the gap to the car ahead now matches, but still no moving-off alert; and with QR log collection → Warning recording on for an hour's drive, no road-alerts.log at all. 1.6.38 writes a line when the alert arms, so the alert never armed there: either the app never took us as standing (our speed), or no car was read within 20 m while we stood.
- Value check: with Warning recording on and the headway badge on, road-alerts.log now gets `depart` lines of their own:
  - `recording`: once when the recording starts (an empty log then means the badge was off or the file cannot be written);
  - `stood, not armed`: once a stop, 3 s into it, when no car within 20 m armed it;
  - `no speed`: at most every 30 s, a car read within 20 m while our speed is not known.
  - Each with the speed (`v`, the last one `lastV`, its age `speedAge` ms), the gap as read and from the camera (`camGap`), where it came from, the radar as read (`raw`) and as the helper sent it (`helperRadar`), and the gear.
- 앞차 출발 알림이 켜지지 않는 이유를 경고 기록(road-alerts.log)에 남깁니다. 경고 기록을 켜고 신호 대기를 몇 번 한 뒤 QR로 road-alerts.log를 보내 주세요.
- Test: `depart-probe`.

## HUD Redline 1.6.40 · lead helper 0.14.26 (seat belt value check)

- The user: a seat belt alert on the HUD. The car's catalog (the user's services.txt) has two places: CDS2's `statusBeltContacts2` and `de.bmw.dass.BeltContactSeatOccupancy` 0x3530 (`StatusBeltContactSeatOccupying`, `StatusActivationSeatbeltReminder`). Seats Easy Access's check (2026-12-19) saw 0x3530 offered with the car off and not changing; nothing is known of them with the engine on.
- So first a value check: with QR log collection → Probe log on, helper 0.14.26 subscribes every seat belt and seat occupancy member it finds in the catalog (first, before the night and steering wheel ones; only those members of a big interface such as CDS2) and keeps each change in order in probe.txt's new *seat belt / seat occupancy changes*, busy bytes masked. Nothing is shown on the HUD yet.
- 안전벨트 알림을 만들기 전 값 확인: 프로브 로그를 켜면 도우미(0.14.26)가 벨트·착좌 값의 변화를 probe.txt의 *seat belt / seat occupancy changes*에 순서대로 남깁니다. 시동을 켜고 선 채로 운전석 벨트를 풀었다 매고, 동승석에 사람이 앉아 매고 풀고 내리는 것을 해 본 뒤 probe.txt를 보내 주세요.
- Test: `belt-check` (the belt members first, only those of CDS2, their changes in their own list).

## HUD Redline 1.6.39 (the car's own navigation drawn from the route's event list)

- The user: many drivers use the car's own navigation; can HUD Redline draw its guidance too? The user's probe-3 (2026-12-21, the car's own navigation guiding, its HUD showing a left turn): the app drew no arrow. Its only note was `nav event pointOfInterest - (to destination 0 m) provider NONE`: under the car's own guidance conclusiveDart held an empty point of interest, not the turn.
- Since 1.4.6 the route's event list (GuidanceEventList.queryContent) was read only under CarPlay and Android Auto. The App Kit's Redline (cauliflowermossgrape/idrive7-apps, MIT; read for how it is done, no code taken) reads it first for every guide, BMW's own too.
- Now it is read under the car's own navigation (provider NONE) as well: a readable conclusiveDart still comes first, then the event list's first turn, then the HUD view. With none, the car's own arrow shows as before.
- Navigation display (NAV tab) shows **Guidance now**: the guide, who draws the HUD (the app, from which value, or the car's own arrow), BMW's own turn value and the event list's state and turn.
- With the probe log on, each change of these under the car's own navigation is a `nav guide car navigation: ...` line in probe.txt's errors / warnings.
- 순정 내비로 안내할 때도 차의 길안내 이벤트 목록에서 다음 회전을 읽어 HUD Redline이 그립니다(1.4.6부터 폰 길안내 때만 읽었음). 순정 회전 값이 읽히면 그것이 먼저입니다. 길안내 표시 화면 아래 '지금 길안내' 줄에 출처와 받은 값이 나옵니다.
- Test: `worker-navigation` (the car's own guidance with an empty conclusiveDart: the event list's turn drawn, a readable conclusiveDart first, the route's end clears it).

## HUD Redline 1.6.38 (radar gap unit: the moving-off alert on cars without gapX)

- Reports from two ID 6.5 drivers: the car ahead shown 15-16 m away while it stood about 3 m ahead, and no moving-off alert at any setting.
  - Their cars send only the radar's coarse distance (gap), never gapX. The app read gap as metres. It is not: gap 6 stuck to the car ahead, gap 18 at about 3-4.5 m, gap 29 at about 7 m, so about 1/4 m. On the user's car (with gapX) gap 78 came with gapX 9.8 m, so 1/8 m there.
  - Read as metres, the car ahead looked 15-20 m away while we stood: the alert (armed within 20 m, then 1-3 m further) never had a chance.
- New on HUD → Lead-car headway: **Radar distance unit (gap)**, Auto by default; each press the next (Auto, 1 m, 1/2 m, 1/4 m, 1/8 m).
  - Auto: 1/8 m on a car that has ever sent gapX (kept in the settings, so from the next start at once), else 1/4 m. The line under the button says which.
  - On a car with gapX nothing changes: gapX is read first, as before; gap only fills in a moment it is missing.
  - The "From the car" line shows the distance read in brackets after gap (e.g. "gap 18 (4.5 m)").
  - Cars without gapX: check the distance again and set the distance correction anew (likely 0 to -1.5 m; the radar sits in the bumper there). 1 m gives back the reading of 1.6.37.
- With QR log collection → Warning recording on, road-alerts.log also gets a line at each step of the moving-off alert: armed (the nearest car while standing), fired, or let go without firing, with gap as sent and as read, the unit and the speed.
- 앞차 간격에 '레이더 거리 단위 (gap)' 추가(기본 자동): gapX를 받은 적 있는 차는 1/8 m, 없는 차(iD 6.5 등)는 1/4 m로 읽습니다. gapX가 없는 차에서 앞차 거리가 크게 나오고 출발 알림이 안 되던 문제를 고칩니다. 그런 차는 거리 보정을 다시 맞춰 주세요(대략 0 ~ -1.5 m). 경고 기록이 켜져 있으면 출발 알림의 단계도 road-alerts.log에 남깁니다.

## HUD Redline 1.6.37 (navigation capture taken out), lead helper 0.14.25

- The user's nav-capture.log with 1.6.36 (Android Auto guiding, the services found on instance 128): Android Auto sent only the turn being approached (its distance and the road or direction text), which the HUD already shows from the same guidance list, never the one after it, and no speed limit or speed camera at all.
  - So 1.6.35-1.6.36's capture is taken out again: the "Navigation · phone capture" switch on the QR log page, the helper's nav-capture.js and its row on the QR page.
  - **Delete logs** also removes nav-capture.log (and nav-capture.log.1) left by those versions.

## HUD Redline 1.6.36 (navigation capture on the right instance), lead helper 0.14.24

- The user's nav-capture.log (2026-12-21, 20 minutes with Android Auto guiding): only 6 of the 48 services were offered on instance 1, the one the capture subscribed. Android Auto, CarPlay, ProjectedModeGuiding, Guidance and Routing were not, so none of their values came.
  - The car offers some services on another instance (its Positioning comes on 128).
  - The helper now also asks each service on any instance (availability only). A service not offered where it is subscribed, and offered elsewhere, is subscribed there 3 s later.
  - Each instance found ("found 0xfb1a/128") and each move ("instance 0xfb1a 1 -> 128", then "subscribed again") is a line in nav-capture.log.

## HUD Redline 1.6.35 (navigation and phone values capture), lead helper 0.14.23

- The user's question: do Android Auto and CarPlay send the speed limit or speed cameras to the car?
  - A new switch on the QR log page: "Navigation · phone capture".
  - While it is on, the lead helper (root) subscribes to every field and event of the navigation services (guidance, its events, routing, the projected guidance), the phone projection services (CarPlay, Android Auto) and the display services (traffic signs, the cluster, the head-up display).
  - It only reads; nothing is sent to the car.
  - Each change goes into nav-capture.log (raw bytes and the text found in them), with the app's guidance source and "Save a miss" presses as marks. Download it on the QR page.
  - Nothing named for the position, destination, addresses or contacts is subscribed. The map drawing, media and speech services are left out.
  - At most 4 MB (2 MB, then .1). It stops 5 s after the switch is turned off.
- QR 로그 수집에 '길안내·폰 연결 값 모으기' 추가: 켜면 도우미가 길안내·카플레이·안드로이드 오토·표시 서비스의 모든 값을 읽기만 해서 nav-capture.log에 남깁니다(위치·목적지·주소·연락처는 받지 않음). 폰 길안내가 제한속도나 카메라를 차에 보내는지 찾기 위한 값 확인입니다. 폰에 카메라 알림이 뜰 때 '놓침 저장'을 누르면 그 시각이 표시됩니다.

## HUD Redline 1.6.34 (drawn guidance: sharp turns, roundabouts, U-turns, arrivals)

- The user's review of the drawn arrow style:
  - Sharp turns go up and then back down to the side, no longer the same as a plain turn.
  - Roundabouts: a wider ring on a narrower road, the exit number in its middle clear of the arrow, the exits not taken shorter.
  - U-turns are narrower, so the right U-turn's head stays clear of the distance.
  - Arrivals show the road with the arrow up it and the flag on the destination's side (on the left it flies to the left).
- '그린 화살표' 방식: 급회전은 뒤로 꺾어 들어가는 모양, 회전교차로는 큰 원과 가운데 번호, 유턴은 폭을 줄여 거리 글자와 떨어지게, 도착은 도로와 목적지 쪽 깃발.
- `nav-draw.js` `arrow()`, `roadDiagram()`; test `nav-icons-art.test.js`.

## HUD Redline 1.6.33 (Glow guidance: roads drawn as roads, highway entries the right way round)

- Fix: in the Glow style a highway entry pointed the wrong way (entry left joined on the right and the other way round).
- The user: the roads not taken (forks, three-way forks, side branches) are drawn as roads, from the bottom: a dark surface, light edge lines and a dashed middle, the glowing arrow over them. The highway exits and entries show the highway as a wide road with its two lanes; the exit leaves from the near lane, the entry joins it.
- Keep-on-main-road shows its main road (as the side branch); the sharp turn is a rounder hook.
- 글로우 길안내: 고속도로 진입 방향 바로잡음, 안 가는 길을 차도(가장자리 선·가운데 점선)로, 고속도로는 2차로 큰 길로, 큰길 따라에 큰길 표시, 급회전은 둥근 갈고리 모양.
- `nav-glow.js` `road()`, `SHAPES`, `shapeOf()`; test `glow-branches.test.js`.

## HUD Redline 1.6.32 (3D guidance: 3D roads at forks, 3D arrow on the highway icons)

- The user: in the 3D (icon) guidance the forks, branches, three-way forks and keep-on-main-road pictures were flat beside the highway icons. Their roads are now drawn as the highway icons draw theirs: narrower far away, a dark edge with a light line inside it (lighter on the left), a dashed middle line and darker into the distance; the road not taken darker. Their arrow glows, with a lighter left half and a darker right half.
- The highway exit and entry icons keep their roads; their arrow is drawn again over the picture's as the same 3D arrow (its path taken from each icon). The small next-step icons, the neon colour's icons, the drawn style and lane guidance are unchanged.
- 3D 길안내: 두 갈래·세 갈래·옆길·큰길 따라 그림의 도로를 고속도로 그림처럼 입체로(위로 갈수록 좁게, 가장자리 밝은 선, 가운데 점선, 먼 쪽 어둡게), 화살표는 빛나는 입체 화살표로. 고속도로 진출·진입은 원래 도로 그림 위에 같은 입체 화살표.
- `nav-draw.js` `roads3d()`, `route3d()`, `ribbon()`, `HW_ARROW`.

## HUD Redline 1.6.31 (Evening mode: Sunset to warm white)

- The user: Evening mode has a fifth choice, **Sunset to warm white** (`eveningMode` `glow`), from the HUD mock-up: it changes the colours instead of adding some. Day as now; from 40 min before sunset the coloured parts of the HUD and the cluster turn orange (no red, so warnings stay apart; white a little cream); at night (30 min after sunset) a pale warm white, over 10 minutes. The brightness stays; black, the red zone and red warnings stay. Orange is in full from the sunset step on (half way from blue to orange is grey).
- 저녁 모드에 **노을 → 따뜻한 흰색** 추가: 낮은 그대로, 해 지기 40분 전부터 주황(노을), 밤에는 따뜻한 흰색. 밝기·검은 바탕·레드존·빨간 경고는 그대로. HUD와 계기판, 음악 줄, 차량 인사에 같이 적용.
- `evening.js` `recolor()` (each colour worked out once and kept while the level stays); the settings screen's five buttons in one row with the preview at day, sunset and night.
- Test: `evening-mode.test.js` (the new choice's colours at each step, red and black kept, the settings row).

## Blind Spot 0.4.1 (Korean edition, new: 사각지대 카메라)

- The user: **New in the Store: 사각지대 카메라 (한국어), id `szs_blindspot_ko`.** SzymonStach19/szs-blindspot's Blind Spot 0.4.1 (MIT, commit `fd35123bf526`) in Korean. Driving in D with the turn signal on, that side's camera shows on the cluster in the map's place. Translated: the app's page (camera buttons, frame, the four status lines and every fault line), the car's menu name, the settings and their choices. iDrive 7 only, as the original. Its author tested it in a G05 only.
- The user: its video program **측면 카메라 영상 도우미** (`szs-sidecam` 0.2.2, GPL-3.0-or-later) is in this source unchanged (`native/szs-sidecam`, with its source) and comes with the app. The app also asks for `cluster-render` 0.9.2 (the Store's default source), `idrive7-renderd` and `mgu-inputgate` (appsKOR), as upstream does.
- 사각지대 카메라(한국어)를 Store에 추가했습니다. 깜빡이를 켜고 D단으로 달리면 그쪽 측면 카메라 영상을 계기판 지도 자리에 보여 줍니다. 앱 화면·설정·차 메뉴가 한국어입니다. 원본과 id가 달라 따로 설치되니 둘 중 하나만 두세요.
- Built like Spotify (Korean edition): an SDK-free Korean template (`store/runtime/szs_blindspot.*`, 64 KiB parts) from the upstream kit with appsKOR's Hangul atlas sent to the GPU renderer in pieces, `tools/spotify-i18n.js` as its translator (whole lines and two rules: "on (after 0.6 s)", "still the picture of …"), and the current `apps/szs_blindspot/` JavaScript added on the car. One change to the app: `pages.js` translates a status line before it measures and cuts it.
- `tools/prepare-blindspot.py` (import / template) takes a new upstream version again; `tests/blindspot-ko.test.js` (the Store entries, the package as the car builds it, every page state drawn with no English left); `tests/store.test.js` knows the new app and tool.

## HUD Redline 1.6.30 (holiday greetings, start-up sweep)

- The user: the driver greeting follows the date, with nothing to set (only while the greeting is on). On Korea's public holidays the hello has its own words and small pictures at both ends, the goodbye the pictures: New Year's Day, Seollal (three days), Independence Movement Day, Children's Day, Buddha's Birthday, Memorial Day (quiet words, the flag at half-mast), Liberation Day, Chuseok (three days), National Foundation Day, Hangul Day, Christmas Eve and Day. Other December days snowflakes, 25 March to 15 April cherry petals (`season.js`; the lunar dates from a table for 2026-2045, worked out from the new moons and the solar terms, 2033-34 as published).
- The user: the **start-up sweep**: at an engine start our RPM faces (HUD and cluster, whichever shows an rpm gauge) run the drawn rpm to the gauge's top in 0.5 s and back to the engine's by 1.5 s, once, when the face is first seen (after the greeting); not after auto start-stop (under 10 minutes off), not on a worker restart mid-drive (`sweep.js`).
- 차량 인사: 인사가 켜져 있으면 공휴일(신정, 설날 사흘, 삼일절, 어린이날, 부처님 오신 날, 현충일, 광복절, 추석 사흘, 개천절, 한글날, 크리스마스 이브·당일)에 맞는 문구와 작은 그림(태극기, 복주머니, 풍선, 연등, 보름달, 트리 등)이 나옵니다. 현충일은 조기와 흰 국화로 조용하게. 12월은 눈송이, 봄에는 벚꽃잎. 시동 연출: 시동을 걸면 RPM 화면이 끝까지 올라갔다 1.5초에 내려옵니다(시동마다 한 번, 인사 뒤).
- Test: `holidays-sweep.test.js` (the holidays' dates and kinds, the words, the pictures on the HUD and the cluster, the sweep's arming and its frames through the controller).

## HUD Redline 1.6.29 (Evening mode)

- The user: Basic settings → **Evening mode**: **Off** (default) / **B · Blue hour** / **RB · Purple dusk** / **GB · Cyan neon**. After sunset, blue (B), red and blue (RB) or green and blue (GB) is added to the bright parts of the HUD and the cluster, in proportion to each pixel's own brightness (`evening.js`): black (see-through on the HUD) stays, the colours keep their differences, nothing is made darker, and red (the red zone, red warnings) is left as it is. Day until 40 min before sunset (nothing), sunset from then to 30 min after (half), night from then to sunrise (in full: B blue +60 %; RB red +50 %, blue +60 %; GB green +50 %, blue +60 %); each change over 10 minutes.
- The sun's times from the date and the car's position when the helper already sends it (nothing read for it), else Seoul's. Worked out once a minute. The colour is added only as pixels are sent (controller.js: the changed parts; the HUD music line and the greetings: their picture); a new level sends each picture once whole. The cluster Music layout's album cover is left as it is.
- The screen shows a small drawn sample of the HUD and the cluster at day, sunset and night (kept as small layers; no whole-screen painter in the settings screen).
- 저녁 모드: 기본설정 → 저녁 모드에서 꺼짐(기본) / B · 블루 아워 / RB · 보라 노을 / GB · 청록 네온. 해 지기 40분 전부터 HUD와 계기판의 밝은 부분에 색을 더합니다(해 질 때 절반, 밤에 전부). 검은 바탕과 빨간색(레드존·경고)은 그대로이고, 해 지는 시각은 위치·날짜로 계산합니다.
- Test: `evening-mode.test.js` (the sun over Seoul, the levels, the pixels, the controller's frames, the music line, the screen).

## HUD Redline 1.6.28 · lead-car helper 0.14.22 (only USB, CarPlay and Android Auto read)

- The user (probe-2.txt: 3, 4 and 5 opened while the USB played): only Android Auto, CarPlay and USB were to be read. 1.6.27's look at the other sources 3 at a time (when nothing played) is gone, as is the look when the HMI's song changes: the helper reads the media player's instances 2, 10 and 41 only, and the centre-box USB's 3, 33 and 34 only when that setting is on.
- 음악은 USB·CarPlay·Android Auto만 읽습니다. 재생이 멈춰도 다른 소스를 찾지 않고, 콘솔박스 USB를 켰을 때만 그 USB를 더 엽니다.

## HUD Redline 1.6.27 · lead-car helper 0.14.21 (music sources read as before, the others looked at 3 at a time; the cluster's Music faster on a new song)

- The user (probe-1.txt): a source switch still took over 10 s. 0.14.19/0.14.20 kept only the source playing and, on a look, started every other one at once (12 redline-someip on a head unit already at 70 % CPU), all left running when no song was found. Now, as before 0.14.19, the known sources (USB 2, CarPlay 10, Android Auto 41, and any found with a song) always stay, so a switch is instant; the others are looked at 3 at a time for 8 s each once nothing has played for 3 s (once until something plays again): one playing ends the look, one with a song is kept from then on, the rest end.
- The user: on a new song the cluster's Music changed about a second after the HUD's music notice. The helper sent a new cover's pixels only in its once-a-second message, and until then the app drew the note square; now the pixels go out at once in the next message (helper 0.14.21), and the app keeps the last cover for at most 1.5 s while they come. The cluster's picture (the cover and its blurred sides) is now kept and drawn again only for a new cover (a new title only writes the title, about 14 times cheaper), and a new picture is drawn about twice as fast. With the probe log on, each song change on the cluster goes to the events log (when it was drawn, when the cover's pixels came, the drawing time).
- 곡을 넘기면 계기판 음악 화면이 1초쯤 늦게 바뀌던 문제: 도우미가 새 앨범 그림을 바로 보내고, 계기판은 그림이 바뀔 때만 다시 그립니다(제목만 바뀌면 제목만 다시 씀). 프로브 로그에 곡이 바뀔 때 걸린 시간을 남깁니다.
- 음악 소스를 바꿀 때 10초 넘게 걸리던 문제: 자주 쓰는 소스(USB·CarPlay·Android Auto, 곡이 확인된 소스)는 늘 읽어서 바로 바뀝니다. 그 밖의 소스는 재생이 멈췄을 때 3개씩 8초 동안 찾습니다.

## Seats Easy Access 0.19.0 (the door-shut move sooner)

- The user: with the door shut the seat started forward 1-2 s later. It waited 1.5 s after Comfort's door line and then
  for the app's next round (up to 1 s more). Now 0.3 s after the door line, and the app wakes for it at once; Comfort's
  log is read every 0.15 s (was 0.3 s) while the car is off and a memory is armed. A door opened in between still stops it.
- 운전석 문을 닫으면 시트가 1~2초 뒤에 움직이던 것: 0.3초 뒤에 바로 움직입니다.

## Seats Easy Access 0.18.0 (one App switch)

- The user: remove the Occupancy check and Get logs; the right side only switches the app on and off.
- Top buttons Get logs and Occupancy check removed, and the app's Seats helper client (`helper.js`); the helper is no
  longer used (it can be uninstalled). seats.log is still written.
- The right panel's switches (ignition off: exit position, door shut: move before ignition) became one **App** On/Off
  (`drivers.json` `appOn`, On at first). Off: the ignition-off exit move, the door-shut move and the ignition move
  are all off, and a move running is cancelled; saving still works.

## Seats Easy Access 0.17.0 (as at first: the door shut, forward; ignition off, back)

- The user's eighth logs (20:27-20:36, Occupancy check): with the car off, `BeltContactSeatOccupancy` 0x3530 is offered
  (`StatusBeltContactSeatOccupying` `.. .. f0 e0 f0 f0 a8`, `StatusActivationSeatbeltReminder` `01010100`) but did not
  change getting out and in twice; SeatInformation 0x1030, the camera occupancy and the occupant count were not offered;
  `CDS2.statusSeatOccupancy` offered without a value. The car's own "standby, nobody in the car" follows the door order
  only. One exit move at ignition off (20:28:53, 15 s after the power-on) overshot twice in Comfort's own control (16.8 s).
- The user: "as at first: the door shut, the seat forward; ignition off, back - and done". "Door shut: move before
  ignition" is On by default again (drivers.json `doorMove`; 0.16.0's saved `early: false` is not read). A door opening no
  longer brings the seat back to the exit position (0.14.0-0.16.0): it only stops a move still running. The Occupancy
  check button stays for value checks. seats-helper stays 0.6.0.
- 시트 0.17.0: 처음처럼 문 닫으면 앞으로, 시동 끄면 뒤로. 문을 열어도 뒤로 돌아가지 않습니다.

## Seats Easy Access 0.16.0 · seats-helper 0.6.0 (the door-shut move a switch, off by default; Occupancy check)

- The user's seventh logs (19:34-19:37): getting in and shutting the door moved the seat forward, opening it moved it back,
  and getting out and shutting the door moved the **empty** seat forward again. The door alone cannot tell getting in from
  getting out. One move hesitated (19:35:24-19:35:52): the door shut while the exit move still ran; Comfort corrected that
  axis four times (13.3 s), then the seat module refused the first recall (`NRC 22`) and the retry 5 s later took 1.4 s.
- Seats 0.16.0: "Door shut: move before ignition" is a switch in the right panel, **Off** by default (drivers.json
  `early`). Off: ignition off -> exit position; the door opened or shut -> nothing; ignition on -> the driver's choice.
  On: as 0.15.0. The door log is followed only with the switch on (or during the Occupancy check, logged only).
- Occupancy check (button at the top; needs seats-helper 0.6.0): while on, the helper subscribes the car's seat occupancy,
  occupant and belt values (catalog search, always SeatInformation 0x1030), read only; the right panel shows each one
  offered / not offered / no answer with its last bytes; each change goes to seats.log (`occ`, `occCheck`) beside the door
  lines and Comfort's power state. Off by itself after 10 minutes and when Get logs is turned on.
- seats-helper 0.6.0: `occ-check.js` and its own `seats-someip` reader (back from 0.4.0; subscribe only, not Comfort's
  hmictl); `{"t":"cmd","occ":true}` once a second, 5 s without it or `{"occ":false}` stops it. Still optional.
- 시트 0.16.0 · 시트 도우미 0.6.0: '문 닫히면 시동 전 이동'은 스위치가 되고 기본은 꺼짐입니다(빈 시트가 앞으로 가던 문제). '착좌 확인' 버튼으로 차의 착좌·안전벨트 값을 seats.log에 남깁니다.

## Seats Easy Access 0.15.0 · seats-helper 0.5.0 (the door read by the app; the helper optional)

- The user's sixth logs (19:25-19:28): the app opened Comfort's log itself (`comfortLog`: uid 12214, the file root 644,
  41 door lines in its last 16 KB); the car's seat occupancy (SeatInformation 0x1030) was "not offered" with the car
  off. Also seen: another driver (18:30) - the profile changed 4 s after the door opened, before it shut, and the
  early move took that driver's M2; the door opened after the early move (19:27:52) brought the seat back (8.3 s).
- Seats 0.15.0: the driver door from Comfort's log is read by the app (`doorlog.js`: read only, no link followed, only
  with the car off and a move armed, new lines every 300 ms). The value checks (`comfortLog`, `occ`) are gone.
- seats-helper 0.5.0: Get logs only again; the door follower, the occupancy check and `seats-someip` are gone. No
  longer required by the app (installed on its own from the Store; without it only Get logs is missing).
- 시트 0.15.0 · 시트 도우미 0.5.0: 앱이 Comfort 기록에서 문을 직접 읽습니다. 시트 도우미는 기록 받기에만 쓰는 선택 설치입니다.

## Seats Easy Access 0.14.0 · seats-helper 0.4.0 (back to the exit position when the door opens; value checks: seat occupancy, comfort.log read by the app)

- The user: "if the car is not started and the door opens, back again". After this app moved the seat forward before
  the power-on, the driver door opening with the car still off (or during the move: stopped first) sends the exit move
  again (offexit.js `again()`, only with ignition off: exit position On); the next door shut moves it forward again.
  An empty seat moved after someone took something out of the car comes back at the next opening.
- The user: "the car knows someone sits by the weight". Nothing the app can read has it: Comfort's status has no
  occupancy, and comfort.log's "nobody in the car" (the car's state) changes with the doors and the start button, not
  when someone sits (11-21..12-19 logs). The door stays the trigger for now.
- The user: "read the weight with hmictl". hmictl is IterioDev's (Comfort, PolyForm Strict) and is not used; the
  helper's own read-only SOME/IP reader (seats-someip, 0.1.0's, the same as redline-lead's redline-someip) is back.
  seats-helper 0.4.0 subscribes the car's `occupantmodel.SeatInformation` (0x1030) field
  `seatOccupancyStatusForEachSeat` (0x8001) while the door is followed (car off) - found in 0.1.0's seat check, "not
  offered" then - and the app writes its raw bytes and whether it is offered to seats.log (`occ`) beside the door
  lines. Nothing moves by it yet.
- Value check (the user: "without the logs the helper is not needed"): seats.log `comfortLog` at the app start and each
  power-off: whether this app (its own user) can open /var/opt/iteriodev-comfort/comfort.log (no link followed), the
  error, the file's and folder's owner and mode, the app's user and groups, how many door lines the last 16 KB hold.
  None of the log's text is kept. If it opens, a later version can drop the helper.
- 시트 0.14.0: 시동 전에 앞으로 간 뒤 시동 없이 문이 열리면 하차 위치로 되돌림. 앱이 Comfort 기록을 직접 읽을 수 있는지 값 확인.

## Seats Easy Access 0.13.1 (one stop for Comfort's way back; another driver at the power-on)

- The user's fifth logs (18:10-18:13): the early move ran as meant (exit 3.5 s; door shut the second time, M1 7.0 s with
  the car off, 6 counts from M1, no "STOP unconfirmed"); at the power-on Comfort's way back was stopped before the seat
  moved and nothing was called again. But three stops went out within 1.1 s while Comfort still said 'back'.
- Now one stop, another only when Comfort still runs the way back 3 s later (at most 3 per power cycle, as before).
- The user: "another driver with another key?" At the power-on after an early move the driver is read again after
  8 s: the same driver - left there ('시동 전 도착' on the screen, not overwritten); another driver (the profile read at
  the door can still be the last one: on the car the profile changed about a second before the power-on, 13:41) - that
  driver's own choice, from where the seat is; "none" - left there. The profile is also read at each door line, so
  seats.log shows when another key's profile comes.
- 시트 0.13.1: 시동 때 정지는 한 번만, 다른 운전자가 다른 키로 타면 시동 뒤 그 운전자 자리로.

## Seats Easy Access 0.13.0 · seats-helper 0.3.0 (the memory before the ignition, from the driver door)

- The user's fourth logs (2026-12-19, 17:38): Comfort's status has no doors (`keys` = ambient, carOn, parked, seats,
  settings; `doors` null), but Comfort's own comfort.log says "driver door open" / "driver door closed" as it happens,
  with "car off", "car on" and "car standby, nobody in the car".
- seats-helper 0.3.0: while the app asks (`{"t":"cmd","doors":true}`, only with the car off, a memory armed and the
  power-off seen), it follows comfort.log (read only, no link followed, nothing sent to the car) and tells the app the
  last driver door line, the last car off / on, how often the driver door closed since the car off, the last opening and
  the last "standby, nobody in the car".
- Seats 0.13.0: the driver door closed the second time since the car off (the first is getting out), not opened with
  "nobody in the car", within 30 s: the driver's M1 / M2 is called 1.5 s later with the car off (the same checks as at
  the power-on: the driver known, the seat where it was left, already there: nothing). The door opened during it:
  Comfort's stop, and the power-on move as before. Called before the power-on: nothing more then (Comfort's way back is
  still stopped). No door known: the power-on move as before. On the past logs (11-21..12-19) 120 of 183 power-ons had
  such a door; in about 14 it had closed more than 30 minutes earlier (an empty seat would move).
- The screen: '문 닫힘 · 시동 전 이동' and '시동 전' on the last ignition row; guide line 3 says so.
- 시트 0.13.0 · 시트 도우미 0.3.0: 시동을 끈 뒤 다시 타고 운전석 문을 닫으면(시동 끈 뒤 두 번째 닫힘) 시동 전에 M1·M2로 갑니다. 문이 다시 열리면 멈춥니다.

## Seats Easy Access 0.12.3 (value check: what Comfort says about doors)

- The user's third logs (2026-12-19, 17:17): every recall with the car on had Comfort's "STOP unconfirmed: no answer"
  (13:51, 16:24, 17:17; HUD Redline 1.6.24 installed), the seat overshot by 50-70 counts and the one more recall hunted;
  no move with the car off ever had it. The user chose: move to M1 / M2 before the ignition, once the driver is in.
- The seat must not move while the driver gets in, and the app cannot read the doors from the car (its permissions are
  the template's), so first a value check: seats.log gets Comfort's status' top-level keys (`keys`) and every field
  named like a door outside the ambient light (`doors`), cut short. Nothing else changes.
- Also seen: Comfort's status gives the exit position as `true` only (`exitRaw`), so the counters kept at the app's own
  save (0.12.2) are the only target.
- 시트 0.12.3(값 확인): 시동 켜기 전에 M1으로 옮기려면 운전석 문이 닫혔는지 알아야 해서, Comfort 상태에 문 정보가 있는지 seats.log에 남깁니다. 동작은 바뀌지 않습니다.

## HUD Redline 1.6.26 · lead-car helper 0.14.20 (a new music source found sooner)

- The user: switched to the USB music, the song on the display took too long. Since 0.14.19 only the source playing is read, and another one was looked for when the HMI's song changed elsewhere (which this car never sends: HmiMediaState cannot be subscribed) or after the kept source was quiet for 20 s. Now 3 s: a source switched stops the one before, so the new song shows about 5 s later. A pause looks once (about 10 s of extra readers); the gap between two songs is shorter than 3 s.
- 음악 소스를 바꿨을 때 곡이 늦게 바뀌던 문제: 듣던 소스가 3초 넘게 멈추면 바로 다른 소스를 찾습니다(20초에서 줄임).

## HUD Redline 1.6.25 · lead-car helper 0.14.19 (only the music source playing read)

- The user: 5 redline-someip running. The helper read every known music source (USB, CarPlay, Android Auto: one redline-someip each, since one process cannot tell a service's instances apart) all the time. Now they are all started only to look (at the start, when the HMI's song changes elsewhere, or once when the kept source is quiet for 20 s), and 10 s later only the source of the song stays (the one playing; none playing: the one kept already), the others end with their values forgotten. With no song anywhere all stay until one comes. Another source is looked for 15 s apart at most (was 60 s).
- 도우미가 음악 소스(USB·CarPlay·Android Auto)를 모두 계속 읽던 것을, 재생 중인 소스 하나만 남기고 나머지는 끕니다. 처음 시작할 때, 화면의 곡이 다른 소스로 바뀔 때, 듣던 소스가 20초 넘게 조용할 때만 잠깐 모두 열어 찾습니다.

## Seats Easy Access 0.12.2 · seats-helper 0.2.1 (the exit check: the counters kept at the save; Delete logs)

- The user's second seats.log and comfort.log (2026-12-19, 16:24-16:33, with 0.12.1): the one more recall now waits
  (sent 6 s after Comfort was done), but the exit check never ran: Comfort's status gives no counters for the exit
  position, and an exit move again ended 69 counts off on the backrest (LNV 32457 for 32388) with nothing sent after it.
- Now the app keeps the driver seat's counters when the exit position is saved from it (drivers.json `exitAt`) and
  checks the exit move against them (Comfort's own counters first, should its status ever give them). An exit position
  saved before 0.12.2 shows as "saved (save again)": saved once more, the check starts.
- seats.log: what Comfort's status gives for the exit position (`exitRaw`, cut short), and `exitAt` at a save.
- Delete logs (the user: "a button to delete the old logs", in the Get logs panel; a second tap within 4 s): seats.log
  removed; Comfort's comfort.log is not the app's to change, so the app asks the Seats helper for it from that time on.
- **seats-helper 0.2.1**: `since` (ms) with the app's ask: comfort.log given from then on (its lines' leading ISO
  times; a line without one goes with the one before). Comfort's file is left as it is. The app requires 0.2.1.
- 시트 0.12.2 · 시트 도우미 0.2.1: 기록 받기 화면에 '기록 지우기'(4초 안에 두 번 누름). seats.log는 지우고, Comfort 기록은 파일을 건드리지 않고 지운 뒤의 줄만 받습니다.
- 시트 0.12.2: 하차 위치를 앱에서 저장할 때 그 자리 숫자를 앱이 기억하고, 하차 이동이 끝나면 그 숫자와 비교해 맞춥니다(Comfort 상태에는 하차 위치 숫자가 없었음). 0.12.2 전에 저장한 하차 위치는 '저장됨(다시 저장)'으로 보이며, 한 번 다시 저장하면 확인이 시작됩니다.
- Tests: seats-recheck (the kept counters), seats-app (exitAt at the save; Delete logs), seats-helper (since).

## Seats Easy Access 0.12.1 · HUD Redline 1.6.24 (seat moves: checked, and the gateway left to Comfort)

- The user's seats.log and comfort.log (2026-12-19) showed the back-and-forth inside Comfort's own moves: while the
  diagnostic gateway was busy ("no answer", "refused by the gateway (25)", "STOP unconfirmed") each stop came late, the
  seat overshot by 20-40 counts and Comfort hunted (the backrest +39 -44 +31, then stopped 71 counts short of the exit
  position). The car's key memory case was already right (Comfort and the app both left the seat).
- Seats 0.12.1: the exit move is checked against the exit position once Comfort is done (when its status gives the
  counters): an axis more than 40 counts off -> once more after 5 s of Comfort idle, never a third. The ignition move
  takes the seat as there within 40 counts (was 80: a seat 70+ counts from M1 was taken as already there) and its one
  more recall waits 5 s of Comfort idle (was 2 s: sent right after an overshoot it made one more back-and-forth). Moved
  since the power-off stays at 80.
- HUD Redline 1.6.24: while Comfort moves a seat, and 3 s after (its status' seats.job / seats.moving, the same read-only
  socket as the goodbye), none of this app's gateway reads: battery voltage, gearbox temperature, the blind spot lamps
  (the BDC every 300 ms). The values on screen stay.
- 시트 0.12.1: 하차 이동이 끝나면 하차 위치와 비교해 40 카운트 넘게 어긋나면 Comfort가 5초 쉰 뒤 한 번 더(세 번은 없음). 시동 이동의 '그 자리'는 40 카운트 안(전 80), 한 번 더는 5초 쉰 뒤(전 2초).
- 허드레드라인 1.6.24: Comfort가 시트를 움직이는 동안과 그 뒤 3초는 배터리 전압·변속기 온도·사각지대(BDC 0.3초마다) 읽기를 쉽니다. 화면의 값은 그대로입니다.
- Tests: seats-recheck (new), greeting-caron (seatsBusy).

## HUD Redline 1.6.23 (nothing of the cluster's music screen left behind)

- Fix: after the cluster's Music layout, another layout showed parts of the music screen behind it. The music screen is a picture of its own, and the next layout sent only the parts it had redrawn, so the parts it had not changed since it was last shown kept the music's pixels. After a frame from another picture the whole frame is compared once.
- 수정: 계기판 음악 화면에서 다른 레이아웃으로 바꾸면 음악 화면이 뒤에 조금 남아 보이던 문제. 바꾼 뒤 첫 화면은 전체를 비교해 보냅니다.

## HUD Redline 1.6.22 (Done buttons)

- BC mode screens and the drive modes' own screens: the last step (Position / size) has Back, smaller, and Done beside it. Done keeps the page's (the mode's) setup, as Back did before; Back now cancels it, the settings as they were before (Back from the earlier steps too).
- The settings screens whose choices are saved at once (weather, rest, parking radar, navigation, vehicle alerts, BC mode, drive-mode display ...) end with Done instead of Back; it does what Back did. A step of a longer setup (design, auxiliary information), a screen opened from another one and the submenus keep Back.
- BC 모드·주행 모드별 화면 설정: 마지막 위치·크기 화면에 작은 '뒤로가기'와 '완료'. 완료는 저장, 뒤로가기는 저장하지 않고 취소(앞 단계의 뒤로가기도 취소)합니다. 누르는 순간 저장되는 기능 설정 화면들은 '뒤로가기' 대신 '완료'로 바뀝니다(동작은 같음).

## HUD Redline 1.6.21 (3D lanes: the U-turn lane)

- Lane guidance, 3D arrows: the icon sheet's U-turn picture is a U-turn and a left turn together, so a lane with a U-turn and a left turn showed the left turn twice over each other, and a U-turn-only lane showed a left turn too. A lane with a U-turn is now drawn as the drawn arrows draw it (one stem that splits, lit as before); the other lanes stay 3D. The drawn and Glow styles are unchanged.
- 차선안내 3D: 유턴이 있는 차로는 한 줄기에서 갈라지는 그림 화살표로 그립니다(유턴 그림에 좌회전이 겹치거나, 유턴만 있는 차로에 좌회전이 보이던 문제). 나머지 차로는 3D 그대로입니다.

## HUD Redline 1.6.20 (readouts on the cluster's album cover)

- Music on the cluster: the title and artist right-aligned against the cover, from the blurred side's left edge. The cluster's Auxiliary information (torque, power, boost, oil ...) shows as text on the blurred sides: one at the left, two left and right, three or four two at the left; the left ones right-aligned, the right ones left-aligned, both against the cover. The picture is kept and only the numbers are written again, 4 times a second at most. Auxiliary information off: none.
- 계기판 음악: 제목·가수를 앨범 그림 쪽에 붙여 오른쪽 정렬합니다. 계기판 부가정보(토크·마력·부스트·오일 등)가 흐린 칸에 글자로 나옵니다(왼쪽 칸은 오른쪽 정렬, 오른쪽 칸은 왼쪽 정렬). 그림은 그대로 두고 숫자만 다시 씁니다(1초에 4번까지). 부가정보를 끄면 나오지 않습니다.

## Seats Easy Access 0.12.0 (ignition move only when the seat was not moved)

- The user: with another key the car's own key memory moved the seat to that key's place, then the ignition move took
  it somewhere odd. The app now keeps where the driver seat stood once the car was switched off (`leftAt` in
  drivers.json: its counters at the power-off, replaced by where the exit move ended), and at the next power-on calls
  M1 / M2 only while the seat still stands there (each axis within 80 counts). Moved since (another key's memory, the
  seat switches): left where it is, shown as "seat moved meanwhile, left there". Comfort's own way back already did the
  same.
- Also seats.log in the app's data folder (`seatlog.js`): every change Comfort reports (car on, parked, its job and
  the axis it moves), the driver seat's counters, each command the app sends with the moves' status at that moment, the
  moves' status and the driver read (a short part of the profile hash, no name). The new "Get logs" button turns on the Seats
  helper's phone page (QR) with seats.log and Comfort's own comfort.log, to find why the seat went back and forth after a driver change
  (the user, 2026-12-19: the car moved the seat to the new driver's place at ignition on, then it went forward, back
  and stopped away from M2; at the switch-off it stopped away from the exit position).
- Note: Comfort's reported position changes only when Comfort itself reads or moves the seat, so a move by the car
  alone is seen once Comfort reads again (its way back reads first).
- **seats-helper 0.2.0** (root, `native/seats-helper`, log page only now): while the app asks (once a second; 5 s
  without it, or 15 minutes after the button, ends it) it opens a phone page on port 18890 (car hotspot only, its own
  nft rule) giving the app's seats.log and Comfort's comfort.log, read only. The 0.8.0 seat check and seats-someip
  are removed. The Store app requires it again (0.2.0).
- Test: seats-app (a seat moved while off: nothing sent; seats.log kinds, no names; Get logs asks the helper and
  stops), seats-helper (page, files, rule, the data folder check).

## HUD Redline 1.6.19 (the pause sign on the cluster's album cover)

- Music on the cluster: paused for more than 2 s (not the short stop between songs), the whole display dims and a large pause sign shows in the middle; playing again brings it back. Repainted only when it pauses and when it plays again.
- 계기판 음악: 2초 넘게 일시정지하면 화면 전체가 어두워지고 가운데에 큰 일시정지 표시가 나옵니다. 멈출 때와 다시 틀 때만 다시 그립니다.

## HUD Redline 1.6.18 (the title on the cluster's album cover)

- Music on the cluster: the song's title and artist at the top of the blurred side at the left, all the time, the cover not covered (a long title on two lines, smaller first; the artist cut with an ellipsis). The cluster repaints only for a new song or picture, not for its time or a pause. No setting.
- 계기판 음악: 앨범 그림 왼쪽 흐린 칸 위쪽에 제목과 가수가 계속 나옵니다(앨범 그림은 가리지 않음). 곡이 바뀔 때만 다시 그립니다.

## HUD Redline 1.6.17 (Music on the cluster: the album cover; headlight / night value check, helper 0.14.17)

- Music on the cluster: the cluster's layout list offers Music; the album cover alone fills the cluster (no gear, no text), at full height in the middle with both sides the same picture blurred and darkened. Drawn again only when the picture changes; with no music the cluster's own screen shows.
- The cover picture at 192 x 192 (was 96) from the lead-car helper 0.14.17, sharper on the cluster and the HUD; the helper sends it at that size only when the app asks, so an older app is not affected.
- 계기판 음악: 계기판 레이아웃에서 음악을 고르면 기어·글자 없이 앨범 그림이 화면을 채웁니다(가운데 그림, 양옆은 같은 그림을 흐리고 어둡게). 그림이 바뀔 때만 다시 그리고, 음악이 없으면 계기판 원래 화면이 나옵니다. 앨범 그림은 도우미 0.14.17부터 192×192로 더 선명합니다.

- Probe log: while it is on, the lead-car helper (0.14.17) also records each change of the low beam (Light.LowBeam), the exterior light switch, the light sensor's brightness (StatusBrightnessEnvironment / statusBrightnessPrefield) and the map's day / night (dayNightMode) in probe.txt under *headlight / night changes*. A value check for an automatic night colour: which one says it is dark is not known yet. Read only; nothing changes on the HUD.
- 프로브 로그: 켜 둔 동안 도우미(0.14.17)가 전조등, 라이트 스위치, 조도 센서 밝기, 지도 주간/야간 값이 바뀔 때마다 probe.txt의 *headlight / night changes* 칸에 남깁니다. 밤 색 자동 전환을 위한 값 확인용이며 HUD에는 변화가 없습니다.

## HUD Redline 1.6.16 (button order, nothing selected in Position / size)

- The user: in Destination · rerouting, the distance to destination's On button first (left), as the rerouting notice's.
- The user: Position / size opened with its first part selected (the turn signals in HUD features, the whole layout on
  the HUD tab). It now opens with nothing selected and no part previewed; the arrows and sizes change nothing until a
  part is tapped.
- The user: a Position / size screen opened from the Position / size menu has Back smaller and Done beside it: Done
  leaves the screen and the menu, back to the settings list.

## HUD Redline 1.6.15 (distance to destination, rerouting, tunnel value check)

- The user: the distance to the destination on the HUD, set in the NAV tab (Destination · rerouting) and moved like the other navigation
  parts. A navigation part of its own (Dest, off by default, left of the lane guidance): a chequered flag and the
  distance. CarPlay sends it with each lane group (the row's distanceToDestination, to the metre); otherwise the next
  event's own distance to the destination plus the distance to it. The phone's travel time is always 0, so no arrival time.
- Rerouting notice (on by default): when the distance to the destination grows by more than 300 m at once or BMW's own
  guidance goes to calculating a route, "Rerouting" in the Direction part's place for 3 s (the road name hidden).
- Tunnel value check: with the probe log on, the navigation events the HUD does not draw (a tunnel, a toll gate...) from
  conclusiveDart and the route's event list go to the app's events log (probe.txt, errors / warnings) with their kind,
  distance and distance to the destination, each once.
- Test: `nav-dest.test.js`.

## HUD Redline 1.6.14 (Glow: the road to take)

- The user: the Glow arrows did not show which road to leave by. Forks, triple forks and side branches were all drawn as
  the plain slight-turn arrow, and at a highway exit both the main road and the exit glowed. Now only the road to take
  glows (the white arrow in the colour's glow); the roads not taken are dim grey lines with no head or glow: a fork as a
  Y, a triple fork as three branches, a side branch with the main road straight on, a highway exit with the main road,
  a highway entry with the main road below the merge.
- With the Glow style the iPhone (CarPlay) lane guidance follows: the lit lanes' arrows white with the glow in the
  colour, their other directions very faint, the other lanes grey as before. The other arrow styles are unchanged.
- Test: `glow-branches.test.js`.

## HUD Redline 1.6.13, helper 0.14.15 (steering wheel warning value check)

- The user: can the HUD show the steering wheel's yellow / red light (the assistant asking to take the wheel)? The car's
  descriptions known so far hold only the wheel LED's settings, so this is a value check first. While the probe log is
  on (QR log collection → Probe log), the helper's explore subscribes only the driving assistant's interfaces in the
  car's catalog (HMIControlAD, the assisted driving view, FASuS's assistant displays, the driver model, the traffic sign
  display control, anything named hands-on / take-over / steering wheel LED; a large interface only its matching members)
  and keeps every change in order in probe.txt (*steering wheel / ACC warning changes*), busy bytes masked. Nothing
  shows on the HUD; the other explore checks stay off.

## HUD Redline 1.6.12, helper 0.14.14 (music from the centre-box USB)

- Another user: the music from the USB inside the centre box did not show (Android Auto did). Their probe.txt: the
  helper read only the media player's instances 2 (USB), 10 (CarPlay) and 41 (Android Auto), and the HMI's song never
  changed there, so the other USB instances (3, 33, 34) were never listened to.
- Basic → HUD lamps → Music → **Centre-box USB**: **Off** (default, as before, no more memory) / **On**. On, the
  helper opens 3, 33 and 34 (about 20 MB, a small redline-someip each); the first with a song stays and the other two
  end (about 7 MB), and it is remembered (`/var/opt/redline-lead/usb-instance.json`), so the next start opens only that
  one. Three drives of 5 minutes or more with no song there forget it, and all three are looked at again. Off lets them
  go at once. The app sends it (`usbMore`) only while the music is on.

## HUD Redline 1.6.11 (alert badges without the box)

- The user: Basic → Alerts → **Badge border and background**: **Shown** (default, as before) / **None**. With None the
  square border and dark background are left out of the weather, danger alerts (tyre pressure, ice warning / cold
  tyres, rest, battery), engine warm-up and vehicle alert (cameras, zones, speeding) badges, at once
  (`badge-box.js`; each badge's key carries it, so a change draws them once again; no other cost). The headway badge
  and the music line have no box and stay as they are. The screen previews the weather, ice and camera badges.

## Seats Easy Access 0.11.2 (no back and forth at power-on)

- The user: the seat went back and forth. At power-on Comfort's own way back (to where the seat sat before the exit
  move) starts at once and moves 2 s later; the app stopped it only once the driver was known (a profile read every
  2 s, then 2.5 s stable), so the seat often moved part of the way first and then went to M1 / M2. Now a power-on reads
  the driver at once, and the same profile as the last driver seen counts as known at once: the stop goes before the
  seat moves. A different driver still takes 2.5 s; a driver with "none" keeps Comfort's way back, as before.
- Fixed: the list of recent drivers (drivers.json `order`) never took the first driver (an empty list: index -1 equal
  to length - 1), so it stayed empty and the screen listed no recent drivers.
- Test: seats-app (way back stopped within 1.5 s of a power-on after a minute parked; the driver list kept).

## HUD Redline 1.6.10 (alert sounds shown right; the guide's Alerts section)

- Fix: Alert sounds showed the four new sounds of 1.6.8 (tyre pressure low, ice warning, rest alert, battery low) as Off
  even when turned on (the screen did not read them back); they played as set. The HUD lamps row's count left them out
  too.
- The guide: a section of its own for Basic → Alerts (Danger alerts, the engine warm-up, the door-open warning) with
  the menus, each screen, the HUD badges, the danger alerts taking turns (GIF) and the goodbye's trip summary.

## HUD Redline 1.6.9 (goodbye with the trip summary)

- The user: Settings per driver → the goodbye is now **Trip summary / Goodbye only / Off** (Goodbye only, as before, by
  default). Trip summary shows under the words, on the HUD and the cluster, the drive's time, distance, average and top
  speed (`trip-meter.js`: counted from the car's speed, already read, since the engine started; off for 10 min or more
  starts a new drive). No fuel economy (the user). Its taller picture is drawn only for the goodbye and dropped after.

## HUD Redline 1.6.8 (Alerts menu: danger alerts in turn; ice warning, cold tyres, rest, low battery)

- The user: an **Alerts** menu in Basic, after HUD lamps: **Danger alerts**, Engine warm-up and the Door-open warning
  (out of HUD lamps; their settings are kept). Danger alerts holds the tyre pressure, the ice warning, the rest alert and
  the low battery: one place on the HUD (one Position / size part, `hudDanger`; the tyre pressure's own place of 1.6.7
  is gone), more than one at once **taking turns every 2 s** with dots saying which (`danger-hud.js`); the warm-up badge
  gives way to them. Vehicle alerts stay in the navigation tab (they come from the navigation).
- **Ice warning** (`ice-hud.js`), off by default: the car's outside temperature at or under 1 to 5 °C (3 °C when first
  on), a blue badge; it goes once 1 °C over. **Cold tyres**, off by default: the mean TPMS tyre temperature under 10 /
  15 / 20 / 25 °C (15 °C), an amber badge until warm, then not again that drive; both at once in one badge of two lines.
- **Rest alert**, off by default: 1.5 / 2 / 3 h (2 h) since the engine started (a stop over 15 min starts it again), a
  **Take a break** badge for 10 s, again every 30 min or only once. **Battery low**, off by default: the car's battery
  charge read once within 1 min of the start, under 50 / 60 / 70 / 80 % (60 %) a badge for 10 s.
- **Alert sounds**: twelve now, two columns of six, with the tyre pressure low, the ice warning, the rest alert and the
  battery low (off by default, once as each shows).
- Only values already read (the outside temperature, the TPMS, the battery charge while on); a badge drawn again only
  when what it shows changes or the turn moves on.

## HUD Redline 1.6.7 (tyre pressure alert)

- The user: an alert under a pressure set. Basic → HUD lamps → **Tyre pressure alert** (off by default): the unit psi
  (default) / bar / kPa, the limit in its steps (34 psi by default; a unit change takes the nearest step), Always while
  low (default) / 10 s at each start. A tyre under the limit for 5 s brings a **Pressure low** badge (the car from above,
  the low tyres red, the lowest tyre and its pressure, the limit), its own HUD feature in Position / size; the warm-up
  badge gives way where they overlap. The pressures are the TPMS values the Tyres & trip layout reads (`tpms-hud.js`),
  asked for only while it is on; drawn again only when what it shows changes.
- HUD lamps has ten rows: a submenu's rows shrink to fit above Back.
- Tests: `tpms` (new).

## HUD Redline 1.6.6 (engine warm-up)

- The user: a feature that adds no load. Basic → HUD lamps → **Engine warm-up** (off by default): while the engine oil
  is under the warm temperature (70 / 80 / 90 °C, 80 as Warm-Up) a **Warming up** badge on the HUD (the oil
  temperature, a bar to the warm temperature, the rpm advised), its own HUD feature in Position / size (under the
  layout); and with an rpm chosen (3000 / 3500 / 4000, As always) the rev bar's red zone and the shift lights start
  there meanwhile (`warm-hud.js` `warmView`: shift, comfort shift and redline no higher than it, on both displays).
  Warm once, warm for the drive; the engine off a minute starts a new one. The oil temperature is the readouts' slow
  source (asked for only while it is on), the badge drawn again only on a whole degree.
- HUD lamps now has nine rows: a submenu of nine rows or more is drawn tighter, all above Back.
- Tests: `warm-up` (new).

## HUD Redline 1.6.5 (the cursor as a white outline)

- The user: on the turn signal screen both **Off** and **On** were red (the cursor on Off, On chosen), read as Off. On
  every settings screen the red fill now marks only the chosen value and the cursor is a white outline, as on the design
  pickers before (`settings-ui.js` `button()`).
- Tests: `cursor-outline` (new).

## HUD Redline 1.6.4 (vehicle alerts first)

- The user: "vehicle alerts are important: while one shows, hide what is under it", the turn signals excepted, set in the
  vehicle alerts' settings. Then (the user) "in the place where the vehicle alerts are turned on and off": in Position / size
  (HUD features), with **Vehicle alerts** selected, a button **Alerts first · On / Off** next to **Hide selected**
  (`hudCarAlertClear`, on by default; no row in the NAV tab): while an
  alert badge shows (not its preview), its place (`controller.alertAvoid`, from the next frame) is avoided like the parking
  radar's: the Redline layout's parts, the AR arrow, the default design, the navigation parts (`hud-compose.js`) and the
  launch, headway, traffic light, weather, music, lane picture and door overlays under it are not drawn. The turn signals
  (in the HUD or as an overlay) and the blind spot are drawn as before.
- Tests: `alert-clear` (new).

## HUD Redline 1.6.3 (the rpm gauge's steps in Hidden settings)

- The user: "in Hidden settings, drawn each 10 / 30 / 45 / 60 rpm". A fifth row, **RPM gauge steps** (`rpmStep`, default 60
  as since 1.5.99): the rpm drawn (the gauges and the rpm number) moves on only by this much (`Policy.shownRpm`). The
  frames' boost to the chosen rate still needs the rpm 60 or more from the drawn one. The Hidden settings panels 72 high,
  78 apart, to fit five rows.
- Tests: `rpm-frame-rate`.

## HUD Redline 1.6.2 (the rpm gauge's frames in Hidden settings)

- The user: "in Hidden settings, 15 / 20 / 25 / 30, 20 chosen now; screens that do not change as they are". A fourth row,
  **RPM gauge frames** (`rpmFrameRate`, default 20): the frames a second while the rpm moves (was fixed at 20). Unchanged
  screens (7 after 0.6 s) and nothing shown (5) stay as they were; the base 15 too. The Hidden settings panels a little lower
  (84 high, 92 apart) to fit four rows.
- Tests: `rpm-frame-rate` (new), `rpm-ease`.

## HUD Redline 1.6.1 (the Standard layout's rpm number)

- The user: "the Standard layout shows no rpm number", the mock-up's option 1 without its label, larger. The rpm
  (to 10 rpm) under the bar, left of the readouts row; its own element in Position / size (RPM number), so it can be
  moved, sized or hidden. Its tile is redrawn only when the number shown changes. Vector is unchanged.
- Tests: `standard-rpm` (new), `redline-layout-parts`.

## HUD Redline 1.6.0 (a feature release)

- The user: "1.6.0, a feature addition". The version number only, after 1.5.112 (text readouts on AR navigation)
  and 1.5.113 (their Korean words thicker); nothing else changed.

## HUD Redline 1.5.113 (AR navigation's Korean words thicker)

- The user: "the Korean a little darker". On the AR navigation layout the readouts' labels are brighter (#e2e8f0)
  and drawn three times, a little apart; the dong name above the arrow is drawn the same way. The figures are as they were.
- Tests: `ar-aux-text`, `ar-nav-layout`.

## HUD Redline 1.5.112 (text readouts on AR navigation)

- The user: "text auxiliary information on the AR navigation HUD too", the mock-up's option 2. Choosing AR navigation
  now goes on to Auxiliary information with **Text** or **None** (no gauges). In text mode up to four readouts:
  1 and 2 at the top left, 3 and 4 at the top right, either side of the dong name; each is its own element in
  Position / size (Readout 1-4). The arrow and the stock navigation are unchanged. With gauges left from another
  layout (the default) nothing is shown and no value is asked for, as before; once, an AR HUD with a text choice
  left from another layout is set to none (`_arAuxV`).
- Tests: `ar-aux-text` (new), `ar-log`, `redline-layout-parts`.

## HUD Redline 1.5.111 (the goodbye by Comfort's carOn)

- The user, after the power.log (carOn on through an auto start-stop stop, off 5.5 s after the engine at the switch-off):
  "the goodbye with carOn". With IterioDev's Comfort installed, the goodbye comes when its carOn goes from on to off
  (`comfort-power.js`: its socket read only, one `{op:'get'}`, open only while the goodbye may come; retried every 10 s
  when missing). While carOn is known the engine / P goodbye is not used; without Comfort it is, as before. Still shown
  only once the HUD or the cluster can take it (8 s at most). Not run on a car yet: the HUD may already be dark 5.5 s
  after the engine stops.
- The user: the QR log screen's power-off log row taken off (`powerCheck` always off now); **Delete logs** deletes
  ar.log and power.log (and their .1) too.
- Test: `greeting-caron`.

## Seats Easy Access 0.11.1 (ignition off: at once)

- The user's power.log (HUD Redline 1.5.110, 2026-12-12): Comfort's carOn stayed on through an auto start-stop stop
  (3.4 s in first gear) and went off 5.5 s after the engine at the real switch-off. The user: "0 s": the exit position
  is sent with the first status that shows the car off (no 2 s wait); a status Comfort pushes starts it at once, not at
  the next poll. Still only while standing.

## HUD Redline 1.5.110, helper 0.14.13 (power-off value check)

- The user: "can Comfort's carOn serve HUD Redline's engine-off?" Today the goodbye takes the engine as stopped by its
  rpm (under 100) and needs P within 2 s; a restart within 10 minutes counts as auto start-stop. Before anything is
  decided from another source, a value check: **Basic → QR log collection → Power-off log · On** (`powerCheck`, kept on
  across power cycles, off by hand).
- The helper (root, `power-log.js`) writes **power.log** in the app's folder, one JSON line per change with its time (ms):
  Lifecycle `powerStateDetailed` / `powerStateDetailedExternal` (seen on the user's car with Seats 0.8: 63 on, 64 off),
  every VehicleCondition field with a notifier (raw hex), IterioDev's Comfort `carOn` / `parked` when it is installed
  (its socket, one `{op:'get'}` sent, nothing else; none of its code here), and what the app saw change: the engine
  running / stopped / no rpm, the gear, the HUD and the cluster there, the greeting's last (`power-check.js`, sent with
  the helper's command once a second). Kept for 2 minutes after the app last asks (the app and its HUD may go first);
  a field changing more than 30 times a minute is written at most every 10 s; 2 MB at most; never through a link.
- On the QR page and the QR log screen (lines written, Comfort connected / not installed, carOn). The user: "the AR
  navigation log out, the power-off log in its place": the QR log screen's AR navigation log row and its ar.log line
  are gone (the AR turn check keeps its own screen on the NAV tab).
- To learn: does carOn stay on at an auto start-stop stop, and does it go off before the HUD goes dark (early enough for
  the goodbye)? Nothing is decided from it yet. Test: `power-log`.

## Seats Easy Access 0.11.0 (ignition off → exit position)

- The user: "ours went to the exit position on ignition off, not on door open" (as Seats 0.7). When the app sees Comfort's
  carOn go from on to off, still off 2 s later and the car standing, the driver seat is sent to the exit position
  (`{op:'exit', seat:'driver', save:false}`), once per power-off; on again within 2 s or still rolling: nothing; Comfort
  busy: waited for, given up after 20 s (`offexit.js`). Opening the door moves nothing.
- Auto start-stop (the user asked): Comfort's carOn is the car's state from VehicleCondition (test / ready to drive /
  driving), not the engine speed, so an engine stopped at the lights keeps it on; 0.7 used the same value. Not run on a
  car with this version yet.
- The switch on the screen is now **Ignition off: exit position · On/Off**, the app's own (on by default, kept in
  `drivers.json` beside the drivers: the app's settings keys cannot grow). Comfort's door-open Easy Access is switched
  off once on the first connection (`doorOff`); Save exit position no longer switches it on.
- Comfort keeps where the seat was and brings it back once the car is on with the door shut; for a driver who chose
  M1 / M2 that way back is stopped and the memory called (as 0.10.0).
- Screen: "Last ignition off" (e.g. "at the exit position · 4.2 s"). Test: off for 2 s, on again within 2 s, rolling,
  the switch off, the door-open Easy Access switched off once.

## Seats Easy Access 0.10.0 (per driver: ignition on → M1 or M2)

- The user: each driver picks where ignition on goes, "driver A: M1, driver B: M2". Drivers are told apart by the
  head unit's BMW profile (`personalization.SessionManager.currentUserAccountReference`, the name from `UserAccount`,
  as Seats 0.7 and HUD Redline read them), read only while the screen is shown or an ignition move is prepared (at
  most every 1.5 s); a driver counts once the same profile was read for 2.5 s. Each driver's choice (**to M1 / to M2 /
  none**, none for a new driver) is kept in `drivers.json` (the profile reference as a SHA-256, the name for the
  screen). No profile, guest, or no driver known within the minute: nothing moves.
- **Save M2** beside Save exit position and Save M1 (Comfort's slot 1).
- **Door open: exit position · On/Off**: Comfort's Easy Access switched from the app (one Comfort setting for both front seats).
- Comfort's way back is stopped only for a driver who chose a memory; for "none" and unknown drivers it runs.
- 0.9.2's "Ignition on: M1" on: the first driver recognised gets "to M1".
- Screen: the driver and their choice, the last three drivers' choices, the last ignition move with the driver's name.
- Test: two drivers (M1 / M2), a guest, none, a retry, the way back, Easy Access off/on, the 0.9.2 migration.

## Seats Easy Access 0.9.2 (Save M1)

- The user: the M1 the app calls is Comfort's own M1 (kept in Comfort's data), not the car's M1 button, so the app
  saves it too. **Save this position as M1** (stationary only) sends Comfort `{op:'memory', seat:'driver', slot:0,
  save:true}`; the screen says the app's M1 is not the car's M1 button, and the row reads "M1 (앱)".
- Test: M1 saved through the fake Comfort, refused while moving.

## Seats Easy Access 0.9.1 (Comfort's way back stopped: straight to M1)

- The user: Comfort's own Easy Access way back (door shut with the car on: back to the place before the door opened)
  is not wanted; ignition on goes straight to M1. With **Ignition on: M1** on, a way back for the driver that starts
  within 60 s of the power-on is stopped with Comfort's `{op:'stop'}` and M1 is called instead (8 s after power-on,
  3 s of Comfort idle), also when it starts after M1 was done (the door shut late). At most 3 stops per power cycle;
  the passenger's way back is never stopped (Comfort's stop halts every seat move, so it is sent only then); with the
  option off Comfort's way back runs as before. The app polls every 1 s during that minute.
- Test: the fake Comfort runs a way back; stopped and M1 called, also late; the passenger's and the option-off case left alone.

## Seats Easy Access 0.9.0 (Comfort as it is: save the exit position, ignition on → M1)

- The seat check of 0.8.0 found the car's own seat-moving methods (`SeatTargetAdjustment`, `SeatCommandProxyCtrl`,
  `SeatFunction`) not offered. The user: **use IterioDev's Comfort as it is** (installed unchanged from IterioDev's
  Store source) and keep the app to two things. The app holds none of Comfort's code; it sends four commands over
  Comfort's control socket: get, save the driver's exit position, Easy Access on, driver M1 recall.
- **Save exit position**: the seat moved with the car's switches is kept as Comfort's exit position, and Comfort's
  Easy Access is switched on if it was off (door open: out; door shut and car on: back). Stationary only.
- **Ignition on → M1** (off at first, the `ignitionM1` setting): once per power cycle seen off while parked; 8 s after
  power-on and 3 s of Comfort idle; waits for Comfort's own way back; nothing sent when the seat already is at M1; one
  retry after 2 s when more than 80 counts short; cancelled when the car moves.
- Light: text only, drawn only when shown and changed; a Comfort status every 2 s (1 s while an M1 recall is prepared
  or checked), a connect try every 5 s while Comfort is missing.
- Store: requires `iteriodev-comfort` 0.6.1 again and no longer `seats-helper` (kept listed so it can be removed).
- Test: `tests/seats/seats-app.test.js` (the built package against a fake Comfort socket).

## Seats Easy Access 0.8.0 · seats-helper 0.1.0 (made again: the seat check)

- **Seats Easy Access is being made again from the start** (the user: light on memory and CPU; only "door open → the
  exit position" and "ignition on → the saved M1"; no Comfort; not HUD Redline's helper but a Seats helper of its own).
  Everything of 0.7.x is gone: the seat picture (~550 KB of data), seat adjustment, the passenger seat, M1-M3, driver
  profiles, the Comfort client and its automations.
- **This version is the value check only** (how the car reports and moves its seats is not known yet). The app's one
  screen has a **Seat check** On / Off switch, the helper's state and, while the check is on, a QR code for the
  helper's page. The check is off at each app start and goes on with the screen closed.
- **seats-helper 0.1.0** (new, root, `native/seats-helper`): while the app asks (once a second; 5 s without it ends
  it) it lists the seat, door and ignition interfaces of the car's whole SOME/IP catalog and the apps' descriptions
  with **all their members and methods** (ids, argument names), subscribes their fields and events and keeps every
  change in order (a byte that changes all the time as `..`) in **seats.txt**, served on port 18890 (private
  addresses only, firewall rule removed when the check ends). Read only: nothing is sent to the car, no method is
  called. `seats-someip` is the same source and binary as redline-lead's redline-someip, copied.
- **Light**: drawn only while shown and only when what it shows changed; with the screen hidden and the check off the
  app holds no socket and runs no timer, and the helper runs nothing but its socket.
- **Back in the Store** (Korean edition), built SDK-free from the existing UI template (`app.json` unchanged but its
  version); it brings `seats-helper` along and no longer `iteriodev-comfort`.
- Tests: `tests/seats/seats-helper.test.js`, `tests/seats/seats-app.test.js` (the old `seats-screen` and `seats-build`
  tests of the 0.7 code are removed).

## HUD Redline 1.5.109

- **The lane picture redrawn at most twice a second for places** (the user; probe-5 of 2026-12-12: the lane picture
  still 4-7.5 % of a core while driving, also with no HUD repaint: the car ahead's gap by 0.5 m and the cars beside by
  the metre redrew it 4-5 times a second). The car ahead's gap and closing speed, the cars beside and a road alert's
  place wait up to 0.5 s, then the newest is drawn. Drawn at once as before: a line's kind or colour, the lane
  warnings, a car ahead or beside appearing or leaving, the car ahead's level (near / too near), the blind spot, a
  road alert, the turn signal. The layout editor's preview is not held.
- Tests: `aux-lane-repaint`, `lane-turn`.

## HUD Redline 1.5.108

- **The auxiliary values' numbers 4 times a second** (the user, after 1.5.107: limit the updates to 4 a second). A
  shown value (boost, torque, G, ...) that changed less than 250 ms ago is held and the newest value shows at the first
  frame after, so these two parts are repainted at most 4 times a second while driving (were up to 12). The first
  change after a quiet spell, and another choice of items or mode, show at once. The bars move in the same steps.
- Tests: `aux-lane-repaint`, `redline-1-2-39`.

## HUD Redline 1.5.107

- **Less repainting while driving** (the user; probe-4 of 2026-12-12: the HUD's state and paint 13 % of a core on
  average and up to 21 % while its auxiliary values repainted 12 times a second; the lane picture 4 %). What is shown
  stays the same:
  - The auxiliary values (boost, torque, G, temperatures, ...) are repainted when what they show changes: the number as
    shown, and in gauge mode the bar and its peak in steps of 1/400 (under half a pixel), the G dot by 0.01 g, the
    battery's colour. The car's values changing in their unseen decimals repainted them at every sample.
  - The lane picture is drawn again only when its lines' kind or colour, the warnings, the car ahead, the lanes beside,
    the turn signal or a road alert change. Each line is drawn at a fixed place, but its centimetres, angle and the
    lane's width were in the picture's key: every 5 cm the camera moved a line drew and sent the same picture again.
    A road alert's label is now in the key too (its text is drawn).
- Tests: `aux-lane-repaint` (new).

## HUD Redline 1.5.106

- **Check version: which overlay costs the most?** (the user; probe-3 of 2026-12-10: the frame's 'overlays' part 4.43 ms,
  the largest.) probe.txt's "the frame by part" now has the overlays one by one: traffic light, weather, music line,
  pdc and lane picture (the lane picture with the side lanes). Nothing shown changes.

## HUD Redline 1.5.105

- **Less CPU while driving** (the user; probe-2 of 2026-12-10: the app 22-30 % of a core, the frame's own work 10 %, the
  gauge repainted only 2-3 times of its 14 frames a second). What is shown stays the same:
  - Nothing sent to the displays for 0.6 s (no repaint, no overlay or layer change, the layout editor's preview closed):
    7 frames a second instead of 15. The first change brings the usual rate back, the moving rpm keeps 20 as before,
    animations keep their rate (they change every frame), and the turn signals keep their own timer.
  - The lead-car helper's lines (10 a second) were read three times: the car ahead, the lane lines and the shared helper
    each had their own connection. They now share one, so each line is read once (and the helper writes it once).
  - The signals the frame needs are worked out again only when the settings, the drive mode, the navigation's lanes or
    the greeting change, not copied and matched every frame.
  - The kit's polygon fill (lane lines, arrows, the Hexagon and other designs): the same pixels byte for byte, the
    crossings of each sub-row put in order without Array.sort and only the pixels a span touched looked at (a thin
    slanted line 6x faster on the host).
  - Each display's settings for the drive mode and its BC state are worked out once while the settings and the drive
    mode stay the same, and the frame's own modules are looked up once instead of with require() each frame.

## HUD Redline 1.5.104

- **1.5.100's speed-ups and measurement back** (the user: other users run 1.5.100 well after a restart; the empty HUD
  came with cluster-render 0.9.x, as 1.5.101 with 1.5.99's code showed). A repaint compares and copies only the regions
  repainted, the displays' state key is short, the Redline style is worked out once per design, and helper 0.14.12's
  probe.txt shows a repaint by stage and whether the drawing's hot functions run optimized (all as in 1.5.100). The
  "HUD now" line (1.5.103) and the renderer's state in probe.txt (1.5.102) stay.

## HUD Redline 1.5.103

- **"HUD now" line on the HUD tab** (the user: the cluster is not used, so the Cluster tab's "Cluster now" line says
  nothing about the HUD). Below the list, in orange as on the Cluster tab: kept off by cluster-render's loss guard (with
  its reason), waiting for the renderer, Redline shown, waiting for the HUD area, or not shown with the reason's code.
  The outside temperature's state, when there is one, takes the note's line below it.

## HUD Redline 1.5.102

- **Check version: is the app quarantined by the cluster renderer?** (the user: 1.5.101, 1.5.99's code, opens but the
  HUD shows nothing.) cluster-render 0.9.0 (2026-12-06) brought a loss guard: an app whose layers were on the display
  when the cluster (KOMBI) went away, twice within minutes, is kept off the cluster and the HUD until the next ignition
  cycle, and its connection gets a `quarantine` event instead of `hello`. The app did not know that event and waited
  for the renderer with no word why. It now says so in its status line (`HUD: Renderer quarantined this app until the
  next ignition (reason)`), and nothing else changes.
- Helper 0.14.11: probe.txt ends with cluster-render's version, its status file (`/run/cluster-render/status.txt`: the
  loss guard's strikes and quarantines, the targets and slots) and its local settings, the probe log on or off. Read only.

## HUD Redline 1.5.101

- **1.5.100 taken back** (the user: 1.5.100 does not start on the car, not even after a reboot of the head unit). This
  is 1.5.99's app and helper 0.14.8's code again, as app 1.5.101 and helper 0.14.10 so that the car updates to them.
  1.5.100's changes (region-only compare and copy, the short state key, the repaint measurement) are kept in history
  and come back one at a time once the cause is found.

## HUD Redline 1.5.100

- **A repaint compares and copies only what was repainted** (the user: the repaint's cost). The HUD and the cluster
  already repaint only the parts whose key changed (retained-scene.js); the controller then compared the whole frame
  (1.5 MB on the HUD) with the last one sent and copied all of it. It now compares and copies only the regions the
  scene repainted; a frame held back by the upload budget sends its regions with the next one. What is sent is the same.
- **The displays' state key is short** (probe of 1.5.99: the displays' state 1.7 ms a frame without a repaint). Each
  display's settings were written out in full into its frame key (HUD about 7.8 KB, cluster 5.3 KB), a new string
  compared at every frame; they are now a short token, the same for the same settings (HUD 0.8 KB, cluster 0.5 KB).
  On a PC without the JIT, a frame without a repaint takes about a fifth less.
- The Redline layouts' style worked out once per design name, not many times a repaint.
- **Measurement, helper 0.14.9** (the user: is the drawing optimized on the car?). On the car a repaint takes about
  20 ms, as on a PC with V8's compiler off (1-2 ms with it). While the probe log is on, probe.txt now shows a repaint by
  stage (draw, compare, send, copy; ms each time) and whether the drawing's hot functions (the kit's canvas, the convex
  fill, the retained scene's compositing, the comparison) run optimized in V8, with how many of the drawing modules'
  functions that ran are optimized. Nothing is measured with the probe log off.

## HUD Redline 1.5.99

- **The RPM gauges move in 60 rpm steps** (the user; probe of 1.5.98: each step of the gauge repainted the whole HUD,
  about 20 ms, up to 8.7 times a second while driving). The rpm drawn moves on by 60 rpm or more (about 2 pixels of a
  gauge; 10 since 1.5.88), and the 20 frames a second only while the rpm is 60 or more away from it (was 20). The
  idle rpm's wandering draws nothing. The shift light and the limiter still use the rpm as the car sends it.

## HUD Redline 1.5.98

- **The settings read only when one changed (B-1)** (probe-9: the frame's 'settings' part 2.8 ms a frame, 3.4 % of a
  core, in every layout and standing too). The frame read all 561 settings each frame to see whether one had changed;
  it now reads them when the kit says one changed (settings onChange), and once every 2 s in case a change came another
  way. The data asked for and the layouts' faces (data-demand, screenSettings) are worked out again only when the
  settings or the drive mode change. Nothing on the displays changes; a setting still shows from the next frame.
- **The Fuel economy gauge's live km/L at most twice a second** (the user; probe-9: 'hud eco.kml' up to 8 repaints a
  second, each a whole HUD). To or from '--' and the fuel cut still show at once.

## HUD Redline 1.5.97 (lead-car helper 0.14.8)

- **The song's time no longer repaints the other layouts** (probe-8: 'hud music.time' about once a second on every
  layout, the RPM gauges' too). The song is in the HUD's frame key only on the Music layout, the one that draws it.
- **20 frames a second while the RPM moves, was 30** (the user; probe-8: the app up to 53 % of a core with the gauge
  repainted 17 times a second). The usual rate stays 15, 5 with nothing shown.
- **The frame by part, in probe.txt (B-0)**: while the probe log is on, the frame's CPU is split into its parts
  (signals, settings, aux, navigation, layouts, screens, alerts, helper, headway, lanes, overlays, others, status;
  work-meter.js laps, 'fp:' parts). The helper 0.14.8 shows the five most in each sample ("frame by part") and all of
  them over the minute with the time per frame, kept out of the CPU parts. Nothing else changes: it is to choose
  which parts to skip while their values stay the same (B).

## HUD Redline 1.5.96 (lead-car helper 0.14.7)

- **Why the HUD and the cluster repaint, in probe.txt** (the user: the CPU while driving is what to fix; probe-7: the
  repaints, 7-17 a second while driving, took up to 19 % of a core). While the probe log is on, each repaint is
  counted by what in its frame changed (`repaint-why.js`): the Redline layout's rpm, gear, speed, readouts, fuel economy
  or music values, a layout part, the navigation's Direction / Text / Lanes, the turn arrows, the AR arrow or a setting.
  probe.txt (helper 0.14.7) adds the four most to each 10 s sample (`repainted for: hud rpm 7.2/s, ...`) and a line over
  the last minute. Nothing in what is drawn changes; the frame keys are compared only on a repaint, only with the log on.
- Tests: `repaint-why` (new), `park-distance`, `lag-revert`.

## HUD Redline 1.5.95

- **The lane lines' own place and size** (the user: making the headway badge larger made the lane lines larger too):
  HUD position / size → HUD features has **Lane lines** beside **Lead-car headway**. Each moves and sizes on its own
  (width / height too); select both to move them together. The update keeps the lane lines where they were: their
  place and size are set once from the headway badge's (`migrate.js`). A larger lane picture grows upwards, away from
  the badge. Hide selected hides the lane picture alone.
- **The headway badge's text bold** (the user): the time gap, the distance and the closing speed in the bold face,
  drawn twice a little apart as the HUD layouts' letters; the distance and the closing speed a size up, the distance
  brighter.
- Tests: `lane-own-place` (new), `headway`, `position-menu`.

## HUD Redline 1.5.94

- **15 frames a second instead of 20** (the user: the CPU; probe-7 with 1.5.93: whatever the HUD layout, the background
  frame's checks of every feature took 18-24 % of a core, 20 % standing with nothing to repaint). The frame runs 15
  times a second; 30 while a shown rpm gauge moves and 5 with nothing shown stay. About a quarter less of those checks;
  a value shows up to 0.02 s later, and the lane lines' smoothing (a third of the way a frame) takes a little longer.
- Tests: `display`, `profile-settings`, `profiles`, `protocol`, `worker`, `worker-navigation`.

## HUD Redline 1.5.93

- **The music line only when a new song starts** (the user): HUD features → Music has **Off / Always / New song, 3 s**
  (Always is the old On). With New song, 3 s the cover, title and artist show for 3 s when the title or artist changes,
  fade out over 0.5 s (the layer's opacity only, in tenths: no new picture) and hide; the next song shows them again.
  The same song resumed after a pause is not shown again. A cover that comes after the title replaces the note within
  the 3 s. The Music layout (HUD layouts) is unchanged.
- Test: `music-layout`.

## HUD Redline 1.5.92

- **No more compiling the same functions again and again** (probe-6: in an hour V8 optimized and threw away
  `LaneOverlay.tick` 72 times, `bcModeNow` 42, the helper's message reader 39, the HUD's `frame` 37, `screenSettings`
  29, `Controller.tick` 28...). Those ten now run in V8's interpreter, as the outputs' tick does since 1.5.86: no
  compile (CPU and 1-4 MB of the compiler's memory) after compile. They run a little slower each time.
- **The collection over the memory line less often** (probe-6: the app sat at 184-200 MB for the hour, so the full
  collection over 190 MB ran again and again, 13-16 % of a core at times): the line is 200 MB, a collection over it at
  most every 20 s, and 60 s (was 30) when the last one did not bring the app 10 MB lower. The car closed the app at
  211 MB and over.
- Tests: `opt-watch`, `alloc-watch`.

## MGU Monitor and Seats Easy Access taken off the Store

- **MGU Monitor is no longer published** (the user): its source (`apps/storage`), Store listings (`storage`,
  `storage_en`), runtime templates, tests and tools are removed. Only the `mgu-monitor-names` tool stays listed,
  marked "do not install", so cars that have it can still remove it from the Store (MGU Monitor first, then the tool).
- **Seats Easy Access is no longer in the Store** (the user): its listings (`seats_easy_access`,
  `seats_easy_access_ko`) are removed; its source stays in `apps/seats_easy_access`.
- Apps already installed stay on the car until removed: MGU Store → Installed → Remove.

## mgu-monitor-names 0.2.1

- **Removable from the Store** (the user): marked `uninstallable`, in the installed copy too, so the Store offers its
  Remove, and MGU Monitor's Remove takes it along, also when no source lists it any more. Nothing else changes.

## HUD Redline 1.5.91 · redline-lead 0.14.6

- **Three of 1.5.88's speed-ups taken back** (the user: the CPU is too high):
  - **The helper sends the probe's values once a second again** (0.14.6, as 0.13.29): the accelerator pedal, the
    recuperation, the injected fuel, the music and the weather. The Pedal gauge, the fuel economy gauge and the music
    follow up to a second late again.
  - **The AR arrow's flow every 0.3 s again** (1.5.88: 0.1 s).
  - **The lane lines and the car ahead held again** as 1.5.75 did: a side moves on at 5 cm (its angle 0.005), the car
    ahead at 0.5 m and 2 km/h.
  - **5 frames a second with nothing shown again** (1.5.88: 20): no rpm for 2.5 s, neither the cluster nor the HUD
    asking for the app and no preview. A display asked for again can show up to 0.2 s later.
  - Kept from 1.5.88: the fuel economy rate over 1.2 s, the rpm in 10 rpm steps.
- Tests: `lag-revert`, `lane-lines`, `ar-log`, `park-distance`, `rpm-ease`.

## HUD Redline 1.5.90

- **The AR navigation log (ar.log) can be switched on again** (the user: to see why the route distance lags). The QR
  log collection page has **AR navigation log** On / Off again, on the right (taken out in 1.5.69); the line above shows
  `ar.log · N lines` while it is on. It goes back to Off at each app start, as before. The lead-car helper (0.14.5) still
  writes ar.log as root, a line a second, and the QR page serves it: no new helper.
- **ar.log tells where the distance came from and how old it is**: each line's app part also has `src` (the guidance's
  provider), `distMs` (ms since the distance shown changed), `dartMs` and `dartBy` (the age of BMW's own guidance and
  whether it came as an event or the 1 s read), `routeMs` and `hudMs` (the age of the phone's turn list and HUD view,
  read once a second). A slow car or phone shows as an old source value; a slow app as a fresh one not yet shown.
- Tests: `ar-log`, `ar-nav-layout`, `ar-turn-check`, `korean-ui`.

## Seats Easy Access 0.7.13 (less memory while unseen; no background photo)

- **Nothing is drawn while the screen is not shown** (the user: it used a lot of memory). The app starts by itself and
  watches Comfort every second for automatic Easy Access, but every Comfort status also drew the whole 1600 x 520
  screen and sent it, unseen. Now the screen is drawn only while it is shown. The seat picture's layer is made the
  first time the screen is drawn, not when the app starts. Measured with the Store runtime in demo mode: about 47 MB
  while never opened (was 63-75 MB). Once the screen has been opened, it stays at about 68 MB until the app restarts
  (the fonts and the picture stay loaded).
- **The same screen is no longer drawn again every second**: the time of the last Comfort status was part of what
  decides a redraw, so a status with nothing new drew the screen again. Only a change in what it shows draws it now.
- **No background photo** (the user's choice): the BMW Coding photo (and its 120 KB of data) is gone; the screen is its
  plain dark colour. The profile mark of the Korean edition stays.
- Test: `seats-screen` (a hidden screen draws nothing and makes no seat layer; a new status time alone does not draw).

## MGU 모니터 1.1.11 · mgu-monitor-names 0.2.0

- **Each app's CPU and memory read as root** (the user). The app-name helper (`mgu-monitor-names` 0.2.0) gets a second
  part: `mgu-monitor-usage.service` (root, `Nice=10`) runs `usage.sh` and every 5 s writes a snapshot of `/proc` to
  `/dev/shm/mgu-monitor-names/procs.txt`: `/proc/stat`, `ls -ln /proc` (each process's owner uid) and every
  `/proc/<pid>/stat`. It uses only `sh`, `cat` and `ls` (no awk), about 25 KB a time, and reads or changes nothing else.
- MGU Monitor adds the processes up by app from that file, the same way as before (RSS from the stat's pages, the CPU
  from the ticks between two snapshots), while the file is under 20 s old, root-owned and not writable by others; no
  process is left unreadable. Otherwise it reads `/proc` itself as before. The CPU / Memory page's last line says
  `All processes, read as root` while it does.
- Tests: `storage-process` (the snapshot read and summed, a stale or writable one not taken, the collector's commands;
  the denied-file check is skipped as root), `storage-names` (0.2.0).

## HUD Redline 1.5.89

- **Ramp (G80) layout: the readout labels no longer slip out of line** (the user's car photo: 토크 / 마력 / 외기 in one
  column, 연비 one step to the left). Each readout row is its own cached layer, but the labels were right-aligned to the
  widest of the four *live* values, so when the economy grew from `9.9` to `10.1` only its row was redrawn at the new x.
  The labels now line up on a fixed width (four characters), whatever the values are.

## HUD Redline 1.5.88 · redline-lead 0.14.5

- **What 1.5.64-1.5.75 slowed down for the CPU, taken back** (the user: the real causes were the outputs' tick (1.5.86),
  V8's compiler (1.5.84) and the software frames (1.5.87), all fixed):
  - **The Pedal gauge no longer lags** (helper 0.14.5): since 0.13.29 the helper sent the values it reads as root (the
    accelerator pedal, the recuperation, the injected fuel, the music, the weather) once a second. They now go out in the
    next message, within 100 ms, as soon as one changes. The cover pictures and the QR log's status stay once a second.
    The app takes a probe in a `keep: 1` message (before, it put the last one back over it).
  - **Fuel economy gauge faster**: the live km/L is the rate over the last 1.2 s (was 2.5 s). The car sends the
    injection counter once a second, so it now follows in about a second, a little less smooth.
  - **The AR arrow's flow every 0.1 s again** (0.3 s since 1.5.67).
  - **The rpm in 10 rpm steps again**, with 30 frames a second from 20 rpm away (1.5.73: 30 and 60).
  - **The lane lines and the car ahead drawn as the camera sends them** (1.5.75 held them to 5 cm, 0.5 m and 2 km/h).
  - **20 frames a second with nothing shown** (1.5.73: 5), so a display asked for again shows at once.
  - Kept: the JS heap's 16 MB new space and the collection over 190 MB (the car closed the app at about 210 MB), and the
    changes that skip repainting an unchanged picture.
- Tests: `lag-revert` (new), `ar-log`, `rpm-ease`, `lane-lines`, `park-distance`.

## HUD Redline 1.5.87

- The settings page drawn without the GPU renderer (software frames) is no longer handed to the kit again when it is the same as the last one. The kit played every such frame into a new full-screen picture (~3 MB) before it noticed the pixels had not changed; probe 1.5.86 showed 70 MB of them in 30 s while the menu was used, with the app at 47-69 % CPU. A changed page, every 5 s, the screen opened again and GPU frames still go through. Test: `menu-same-frame`.

## HUD Redline 1.5.86

- **The outputs' tick is no longer optimized** (probe-9: `worker.js tick` was optimized 23 times and thrown away 22
  times in 8 minutes, and every CPU jump named it; each compile took 10-48 MB of V8's compiler memory and seconds
  of a core on its helper threads). The tick now runs in V8's interpreter. The functions it calls are still
  optimized on their own; the rest of the app is unchanged.
- **Fix: the probe log froze the app for 3-7 s every 10 s** (1.5.85). V8 6.2's optimization status call waited for a
  function being compiled. Asked for the tick in the middle of its compile, it held the JS thread for the whole
  compile. It is now asked not to wait ("no sync"); a V8 without that form is not asked.

## HUD Redline 1.5.85

- **Which functions V8 keeps compiling** (probe-8 with 1.5.84: its flags applied, and still a compile every 30-60
  s, V8's compiler at 20-48 MB on one of its helper threads; the compiled code grows to 3 MB and shrinks at a
  major collection, so code is optimized, dropped and optimized again): while the probe log is on, `opt-watch.js`
  asks V8 every 2 s for the optimization state of the app's functions. These are its modules' exports, their
  classes' methods, the outputs' tick and the helper messages' reader. probe.txt (helper 0.14.3) lists those
  optimized most often, and each 10 s sample names the functions optimized in it. Nothing in what V8 does changes.

## HUD Redline 1.5.84

- **V8 keeps the code it compiled** (probe-7: every CPU jump came with V8's compiler memory at 22-47 MB on one of
  its helper threads, 3-4 s of a core, and the compiled code shrank at a major collection just before): V8's
  memory reducer collected while the app was quiet, aged and threw away its optimized code, and the code was
  compiled again a few seconds later, every 30-60 s. The app now turns off the memory reducer and code flushing
  and ageing (Node 8's V8 6.2 flags). The app's own collections stay (over the high line, screen closed, low
  memory). The cost is the 2-3 MB of code the app runs anyway. probe.txt (helper 0.14.2) shows the flags set.

## HUD Redline 1.5.83

- **Is it V8's compiler?** (probe-6: 4 redline-someip, 29 MB and 28 threads, was 10, 67 MB and 70; the CPU jumps
  come about every 30 s, 30-45 % of a core on one thread beside the JS one, the app 20-40 MB bigger for a moment,
  with no major collection at the same time): each 10 s sample of probe.txt (helper 0.14.1) adds V8's memory
  outside its heap (the optimizing compiler's and the parser's working memory, the highest of the app's reports)
  and its compiled code, and when the busiest thread started after the app (V8's helper threads start with it,
  libuv's file and zlib pool at its first job). A compile in the background shows as a jump in the first.

## HUD Redline 1.5.82

- **Which threads jump, and V8's collections** (probe-4: the JS thread steady at 18-25 %, the jumps all in the other
  threads, 30-59 %, the app 20-40 MB bigger for a moment and back in the next sample): each 10 s sample of probe.txt
  (helper 0.14.0) adds the app's thread count and its busiest other thread (id, % of a core), and V8's collections
  as parts (`gc minor`, `gc major`: the JS thread's stops and how many a second, from perf_hooks), so the next probe
  says whether the collector, libuv's pool or the kit's native threads make the jumps.
- **Fewer redline-someip** (probe-5: 10 of them, 67 MB and 70 threads; the user: going from 18 to 9 made the CPU and
  the memory better and the app closed less often): helper 0.14.0's readers share processes (`bus.js`). The car
  ahead, position, ACC, parking radar, turn signal, the probe's fields and the AR log share one; only the media
  player's instances (USB, CarPlay, Android Auto) need one each, since redline-someip's lines do not say which
  instance sent them; those three start at once (the media player is no longer looked for on any instance), so the
  any-instance look shares a process with one of them. 4 instead of 10. A feature switched on restarts the shared one
  once (a second or two without values); one switched off does not.

## HUD Redline 1.5.81

- **The app's JS thread apart from its other threads** (probe-3: the car's signals' handlers 0.2 % of a core, 24 a
  second, not the cause; the CPU in 'the rest'): each 10 s sample of probe.txt (helper 0.13.43) shows the JS thread
  (our code, the kit's JavaScript) and the others (V8's collector, libuv's pool, the kit's native threads) apart, so
  the next probe says which side the jumps are on. The CPU profile's '(program)' counted the idle event loop too.

## HUD Redline 1.5.80

- **Only the music sources the car uses, from the start** (the user: 8 redline-someip with USB and with Android Auto
  alike, so why listen to all ten?): the helper (0.13.42) listens to the media player's instances known to carry a
  song, USB on 2, CarPlay on 10 and Android Auto on 41, and not to the other seven (no minute with all ten at the start). Those are
  listened to only when the HMI's song changes and no kept instance's song with it (Bluetooth, ...), and one found
  with a song is kept from then on. 10 redline-someip with the music on, steady.

## HUD Redline 1.5.79

- **The media player's readers stay let go while the same source plays** (the user's probe: 'playing no' with the music
  on, so all ten instances were listened to again every 5 minutes, 16 redline-someip for a minute): the helper
  (0.13.41) listens to them again when the HMI's own song changes and no kept instance's song changed with it (another
  source), at most once a minute; the 20 s quiet rule only once a playing state was ever seen.

## HUD Redline 1.5.78

- **The car's signals measured** (the user: the CPU still up now and then; the last probe: not the frame, which
  repainted 0.2 times a second, but 'the rest'): each car signal's handler is timed (CPU) and counted by interface;
  probe.txt (helper 0.13.40) shows them in each 10 s sample and by interface over the last minute, so what is left in
  'the rest' is the kit and the signals' native side, collections and threads.

## HUD Redline 1.5.77

- **The media player's readers stay let go** (the user: still 17 redline-someip with 1.5.76): with nothing seen
  playing, the helper (0.13.39) let the instances without a song go and started them again the next second. Now not
  for 5 minutes after. probe.txt's redline-someip line shows the helper's version and its media player readers (on
  which instances, which have a song, playing or not, how many let go).

## HUD Redline 1.5.76

- **Fewer redline-someip with the music on** (the user's probe: 17 redline-someip, all the helper's, none left
  behind; 10 of them for the media player's instances 2-41, all offered by the car, 67 MB and 70 threads): the helper
  (0.13.38) listens to the instances for a minute, then keeps only those with a song; the others end and are listened
  to again when nothing plays for 20 s (another source, or paused), at most once every 5 minutes.

## HUD Redline 1.5.75

- **The CPU by part in CPU time, with the repaints counted** (probe-12: 'frame' read 65 % of a core while the whole
  app used 20 %, the head unit busy at 97 %: clock time counted the time the app waited for a free core). The parts
  are now measured with the process's CPU time, and each repaint of the HUD (draw, difference, copy) is a part of its
  own, counted, so probe.txt (helper 0.13.37) shows the repaints a second while driving.
- **The lane picture no longer redrawn for the camera's noise** (the user: lane lines, the car ahead and Android Auto
  music on, 30 % CPU): the front camera's lines come 10-20 times a second, to the centimetre, and each new value drew
  the whole lane picture again and sent all its pixels. A line now moves on only when it has moved by more than a
  pixel at the car (5 cm, its angle 0.005); the car ahead by half a metre (a metre from 20 m, under a pixel there)
  and its closing speed by 2 km/h. A new line type or colour still shows at once.
- **Every redline-someip on the head unit in probe.txt, none left behind** (the user's System Monitor: 16, then 17):
  the helper (0.13.37) lists each one at the top of probe.txt, its parent (the helper, or another for one left
  behind), threads, memory and CPU; it keeps all it starts, ends them when it exits (before, they got their signal
  1 s after it had gone) and kills one that does not end on SIGTERM 3 s later.
- **Fewer clean-ups standing still** (the user: lane lines off, standing, only the car ahead and music shown, the CPU
  up now and then). The head unit has 1230-1490 MB free as a rule, and below 1200 MB (or 150 MB less within 10 s) the
  app let go of its scenes' pools and collected, every 15 s at most; the next frames then made their pictures again
  (probe-11/12's 6-21 MB bursts). Now below 800 MB or 250 MB less, once a minute at most. Over 190 MB, a collection that
  did not bring the app 10 MB lower waits 30 s before the next (not 3 s). probe.txt shows the collections and clean-ups
  every 30 s.

## HUD Redline 1.5.74

- **Which SOME/IP readers run, in probe.txt** (the user's System Monitor still showed 16 redline-someip with helper
  0.13.35): the helper (0.13.36) lists the redline-someip it runs (main, position, probe, discover, each media player
  instance, ...), so the next probe says whether the car offers all ten media player instances or something else
  keeps them.
- **The CPU by part in every 10 s sample** (probe-11: the minute of CPU by part was the minute the probe page itself
  was open): each sample line now ends with the app's frame, menu and helper time for those 10 s (% of one core), so
  the time with the menu closed, standing or driving, can be read apart.

## HUD Redline 1.5.73

- **The app kept under the size the car closes it at** (probe-7/8/9: every time the car closed the app, its memory had
  just gone over about 210 MB; never below). Over 190 MB the app now collects at once (every 3 s at most) and lets go
  of its scenes' pools, instead of once a minute; and the JS heap's new space is capped at 16 MB again (32 MB since
  1.5.33), so its peaks are up to 16 MB lower for a little more collecting.
- **No repaints for the idle rpm's wandering** (the user: 26 % CPU now and then standing still). The idle rpm moves by
  10-30 rpm all the time: each 10 rpm step repainted the whole HUD, and over 20 rpm the frames went to 30 a second
  (in a 20 s idle test: 210 repaints of 400 frames, 60 frames at 30 fps; now 1 and 0). The rpm drawn moves on by 30 rpm
  or more (about a pixel of a gauge), and the 30 frames a second only 60 rpm or more away from it.
- **No repaints for the rpm where no rpm is drawn** (the user: no RPM gauge on the screen). The Tyres and Compass
  layouts, and any Redline layout switched off (its RPM gauge row hidden), no longer repaint the HUD or go to 30 frames
  a second when the rpm changes; only the limiter's flash stays.
- **5 frames a second while nothing is shown** (the user: up to 28 % CPU with the engine off, only the music on). With
  the engine off, neither display showing the app and its settings screen closed, the background app does its frame's
  work 5 times a second instead of 20; a display asked for again is drawn within 0.2 s.
- **Where the CPU goes, measured on the car** (the user: find why it takes this CPU, engine on or off; on a PC one
  frame with nothing shown takes 0.1 ms, too little to explain 13-16 %). With the probe log on, probe.txt shows the
  app's CPU split by part: its background frame, the helper's messages, the settings screen, and the rest (the kit, the
  car's signals, collections, threads); and by thread.
- **Far fewer SOME/IP readers for the music** (the user's System Monitor: 16 `redline-someip`). For the music on the
  HUD the lead-car helper started a reader of its own for each of the media player's ten other instances at once,
  offered by the car or not: each one a SOME/IP client of the car's `vsomeipd`. Helper 0.13.35 starts one only for an
  instance the car says it offers.

## HUD Redline 1.5.72

- **1.5.70 back** (the user: the missing route guidance was the Atlan navigation's own problem, not the app). The app,
  the lead-car helper (0.13.33, the same as 0.13.31), their tests and the store runtime are those of 1.5.70 again: the
  AR navigation layout, the gauges' and AR layout's CPU changes, the probe log switch and the app's events log.

## HUD Redline 1.5.71

- **Back to the app as it was before the AR navigation work** (the user: the route guidance no longer showed after
  1.5.70). The app, the lead-car helper (0.13.32, the same as 0.13.23), their tests and the store runtime are those of
  1.5.59; 1.5.60-1.5.70 (the AR turn check and AR navigation layout, ar.log, the app's events log, the probe log switch,
  the CPU changes made for the AR layout and the gauges) are taken back. A HUD set to the AR layout shows the default
  design again.

## HUD Redline 1.5.70

- **The Pedal, Fuel economy and Music layouts no longer repaint the HUD at every rpm change** (the user: check the
  gauges' CPU). They draw the gear, their gauge and the readouts but no rpm; their frame key held it, so while driving
  the whole HUD was drawn, compared and copied (1.5 MB each) up to 30 times a second. Their key now keeps only whether
  the rpm is at the limiter (the shift flash), and they no longer raise the frame rate to 30 while the rpm moves.
- **The gauges read only the four car values they show** (lead-car helper 0.13.31): the accelerator pedal, the
  recuperation, the injected fuel and the trip average. The other economy values, left from the old Fuel economy check
  (the drive information ten times a second, the range, the consumption history...), are no longer subscribed.

## HUD Redline 1.5.69

- **No log collection but two, switched on the QR log page** (the user). The QR log page has **Probe log (CPU / memory)**
  and **Warning recording**, each On / Off. Lead-car helper 0.13.30:
  - the probe log's probe.txt holds only the app's memory, CPU, restarts and its own log; the app sends its memory
    reports and runs its CPU profile only while it is on;
  - the car values the helper reads as root for the app's features (weather, parking, music, the eco / fuel gauges) are
    read only for the features that are on, not all twenty-odd whenever one is on; the QR page no longer starts them;
  - Position check, AR turn check and the AR navigation log are taken out of the app (and off).
- **No 30 frames a second for the AR layout alone** (the user). The faster rate while the rpm moves is kept only while
  a shown output draws the rpm.

## HUD Redline 1.5.68

- **The AR layout no longer repaints the HUD at every rpm change** (the user: "find everything that takes the CPU").
  The layout draws no rpm, gear or readouts, but its frame key held them: while driving the whole HUD (800 × 480) was
  drawn, compared with the last frame and copied (1.5 MB each) up to 30 times a second for an unchanged picture. Its
  key now holds only what it shows (the M mark, the arrow, the text, the guidance); the arrow's streaks still move.

## HUD Redline 1.5.67

- **Less CPU reading the helper** (probe-6: 7.8 % of the app's CPU). Lead-car helper 0.13.29 sends the QR log's and
  ar.log's status, the big parts of its message, once a second instead of ten times; the messages between carry
  `keep: 1` and the app keeps the last ones.
- **The app keeps its own small log again** (the user; probe-6: the restarts left no reason, the kit's log being a
  folder). `<data>/redline-events.log` (at most 64 KB, then `.1`) gets the app's start, a blocked event loop (1.5 s or
  more), a signal and its exit, each with its memory; probe.txt reads it. An app closed from outside leaves no exit line.
- **The AR layout's own Position / size page lists the arrow and the text** (the user: "no button for the text").
  Beside the whole layout and the M mark it has AR navigation and AR text (dong name), each moved and sized there.
- **The AR arrow's streaks every 0.3 s** (the user; 0.2 s in 1.5.66).
- **A HUD feature at the HUD's edge grows inwards** (the user: "the text's size still does not change"). On the AR
  layout the guidance's text and arrow sit at the HUD's right edge, so their size buttons were refused ("it would go
  outside the HUD"); the part is now moved in as far as it would stick out.

## HUD Redline 1.5.66

- **The AR arrow's streaks move every 0.2 s** (the user; it was 0.1 s). Half the arrow redraws and HUD frames while
  driving, for less CPU (probe-5: the app at 40-110 % of a core, most of it outside the app's own code). At a stop they
  stand still (below).
- **The AR arrow stands still at a stop, now in the car too** (the user: "did not work"; probe-5). The car may send no
  speed while it stands, so the arrow went by a speed reading 2 s old at most and found none. It now uses the car's
  last speed, up to 5 minutes old.
- **The AR layout's size in Position / size → layout** (the user: "its size does not change"). The size buttons were
  refused ("already as large as the screen allows") because the layout draws no face of its own; they now scale the
  arrow and the dong name.
- **The dong name shows while it is being placed** (the user: "the dong name cannot be resized or moved"). It was
  hidden whenever guidance was on, so its moves could not be seen; while Position / size is open it shows (a sample
  without a place).

## HUD Redline 1.5.65

- **The AR arrow stands still while the car stands** (the user). Under 1 km/h its streaks keep their place, so the
  arrow is not redrawn and the HUD frame does not change ten times a second at a red light. They move again as the
  car moves; with no speed reading they move as before. The arrow's shape (turns, wheel) still follows at once.

## HUD Redline 1.5.64

- **Less memory and CPU** (the user: "it died a few times"; probe-4). The car's Node apps share one 1000 MB memory
  limit, which was full (124,406 failed allocations). The app (170-220 MB, the largest) restarted three times, each
  right after a spike to 210-220 MB.
  - The stock guidance arrow (`nav-draw.js`) is drawn on the render cache's own picture. It no longer makes a new
    canvas at each distance change: 18.6 MB in 30 s in probe-4, 5 MB per 100 changes in a test, now none.
  - Lead-car helper 0.13.28 sends the wheel angle in its own small line when it moved 1 °, at most every 80 ms. The
    app no longer parses the whole helper message up to ten times a second (`lead-helper.js` was 6.5 % of the CPU).
- **The AR arrow follows the layout's own place and size** (the user: "made the whole layout smaller, with the M mark
  too, and the arrow did not change"). Moving or resizing the AR layout in Position / size → layout now moves and
  scales the arrow and the dong name too, on top of their own settings. Before, only HUD features → AR navigation did.
- **The dong name has its own place and size** (the user): Position / size → HUD features → AR dong name (260 x 40,
  over the arrow). The arrow (AR navigation) keeps its own and now uses its whole box.
- **Choosing AR navigation asks no auxiliary values** (the user): it shows none.

## HUD Redline 1.5.63

- **AR navigation follows the wheel again** (the user's ar.log: the app's own SteeringAngle read never had a value,
  so the arrow never bent without guidance). The lead-car helper 0.13.27 reads the wheel angle as root and sends it to
  the app while the AR layout shows. The wheel is also followed with guidance on when no guided turn is near. A
  U-turn shows only at near full lock (420 °) once the car has turned 100 °, so a tight 90 ° corner stays a turn.
- **Turns end when they are done** (the user: "a diagonal for a long while after a left turn", "a turn 30 m after a
  turn showed straight"). A turn is measured from 40 m. It is done at 70 % turned, or at 40 % with the wheel back,
  or after 8 s (was 20 s), also while the guidance is stuck at 10 m. The next guided turn shows at once, including
  the same maneuver again (RIGHT 10 m, then RIGHT 60 m).
- **AR navigation without its M mark** (the user): hiding the M mark no longer hides the whole layout and its arrow,
  so its place and size can be set.
- **AR navigation log on the QR log collection page** (the user): the AR log (ar.log) on / off with its line count.
  ar.log is written only while it is on.

## HUD Redline 1.5.62

- **AR navigation: a new arrow** (the user's two sketches): five chevrons go straight up, then turn at the top. For a
  left or right turn one chevron is past the corner at 100 m, two at 80 m, three at 50 m and four at 30 m. A merge
  (keep left / right) is a 45 ° slant. A U-turn goes up, across the top and back down: six darts, the whole U at every
  distance (the colour shows how close it is).
- **Stronger colours** (the user: "they all look white"): no white mixed in. The chevrons are the navigation colour
  itself far away and while following the wheel, and more saturated as the turn comes closer.
- **The dong name without guidance** (the user: "at least the dong name"): currentLocation has no road name, so the
  dong (for example 금호동2가) is shown over the arrow. It comes from the lead-car helper 0.13.26 (root), which now
  sends the dong with the position.
- **No guidance: the arrow follows the wheel from 45 °, one dart at a time** (the user): from the wheel's 45 ° one to
  four darts bend 45 °, then from 150 ° one to four darts bend 90 °, the corner up top as in a guided turn. From 400 ° (near
  full lock) the arrow is a U-turn.
- **Place and size of the AR navigation** in Position / size → HUD features (AR navigation). The default is smaller
  (300 x 200, at the bottom middle of the HUD; 1.5.60 was 480 x 200). Every guided arrow has its top on one line:
  the corner stays up there, and only the darts below and past it change.
- **The layout shows no speed or gear** (the user): only the arrow and the dong name. The stock navigation is shown
  as before.
- Lead-car helper 0.13.26: the dong name in `Positioning.currentLocation` sent with the position (`placeOf`).

## HUD Redline 1.5.61

- **The steering wheel angle read right** (the user's ar.log, read as root): SteeringAngle's angle is 0x8000 for
  straight ahead, 0.04395 ° a step, low byte first (92 80 at rest = 6 °; +306 ° with the yaw rate +30 °/s), not the
  signed value Live Data reads: 1.5.60 read about -1433 ° and dropped it, so the AR arrow never followed the wheel.
  The app's value is taken with its bytes either way round (the one nearer the last angle), and its raw number goes
  to ar.log. The play before the arrow bends is now 10 °.
- **AR navigation: no new canvas at each step of the flow** (the user's probe-3: `ar-nav.js` made 60-110 MB of
  canvases every 30 s, CPU 50-100 %): the arrow is drawn on the render cache's own picture (`into`), nothing allocated.
- Lead-car helper 0.13.25: probe.txt shows the AR log (ar.log): its subscriptions, the values received, the lines
  written, and why not.

## HUD Redline 1.5.60

- **ar.log, written as root** (lead-car helper 0.13.24; the user: "leave the log with root rights"): while the AR turn
  check is on, the helper writes ar.log in the app's data folder, a line a second: the app's guidance, arrow, yaw rate,
  wheel angle, heading and speed (no position), and as root the car's SteeringAngle and yaw rate raw, the map-matched
  location (Positioning.currentLocation) and the projected guidance's current road when they change, with the text
  found in them (is the road name there?). On the QR log collection page; the check screen shows the wheel angle and
  how many lines are written.
- **AR navigation HUD layout** (HUD design -> Redline app layouts; the user, docs/NAV-AR-TURN-PLAN.ko.md): the speed
  and the gear on top (no rpm bar), and under them five arrowheads in the navigation's own colour (pale, with a rim)
  flowing along the path in a light perspective. The guidance itself is not in the layout: the stock navigation
  display shows as with any layout. With no guidance or the next turn farther than 100 m they flow
  straight; a left / right turn inside 100 m bends them towards it, the bend coming closer as the distance falls. At the
  junction the arrow straightens by what the car has turned (the yaw rate summed, else the GPS heading change, else in
  3 s), then shows straight for 1 s, and a next turn inside 100 m shows at once. The closer the turn, the deeper the
  colour. With no guidance at all the arrow follows the steering wheel (`de.bmw.chassis.SteeringAngle`, as Live Data reads
  it; added at install where the car has it). The normal navigation shows too. The yaw rate and the wheel angle are
  read 5 times a second only while this layout shows.
- **AR turn check** (NAV tab -> Navigation display; the user, docs/NAV-AR-TURN-PLAN.ko.md): the value check before the
  AR navigation layout. While it is on, at each left / right turn guided inside 200 m it shows (the last 6 turns) the
  maneuver, the distances it came with (from where, down to where, how many changes and how often), the yaw rate summed over the turn (CDS2 `statusYawVelocityVehicle`, °/s as Live Data reads it, read 5 times
  a second only during the check; added at install where the car's catalog has it), how much of it was done when the
  guidance moved on, and the GPS heading change over the same time. Nothing shows on the HUD. Off at each app start.

## HUD Redline 1.5.59 (the English edition renamed from HUD RED LINE PRO)

- **The English edition as the Korean one** (the user): the CLUSTER display setting tab and the cluster's position / size
  are hidden until Hidden settings -> Cluster settings menu is on; a fresh install leaves the cluster stock in every
  drive mode; the Animation layout is offered only with Hidden settings -> HUD Animation layout on (a saved one falls
  back to the own design); the Hidden settings tab (three presses on Basic settings) with the drive lock, on by
  default; All settings: default resets these as in Korean. The clock zone, the watermark and the texts stay per
  language.
- **The English edition's name is HUD Redline** (the Store, the car's app list, the docs).

## HUD RED LINE PRO 1.5.58

- **Music line (over any layout): narrower, the title on two lines when long** (the user): 340 x 88 at 100 % (was
  420 x 72). A title that fits stays on one line; a longer one goes onto two, a little smaller, broken between
  words (an ellipsis only past two lines); the artist under it.
- The Music setting's text names the helper it needs as 0.13.23 (USB covers and the song time), not 0.13.22.

## HUD RED LINE PRO 1.5.57

- **Fix: the Music layout's progress line did not show on the car in 1.5.56** (the user). The HUD measures each
  layout's box once, without a song, and draws nothing outside it; the line's new row under the cover was outside.
  The box now always holds that row, and the layout is a little smaller (scale 106 -> 100) to keep the height every
  layout has. A test draws it the way the car does (hud-compose).

## HUD RED LINE PRO 1.5.56

- **Music layout: the progress line moved down** (the user): out of the text column to its own row under the cover
  and the text, across the whole width (time played, the line, the length). The title block has the cover's full
  height again. The times at both ends are larger (the user).

## HUD RED LINE PRO 1.5.55 (lead-car helper 0.13.23: USB covers and the song's time)

- **Music layout: a line from the song's start to its end** (the user, on this layout only): the time played at the
  left, a red line with a dot where the song is now, the length at the right, under the title and artist. The car's
  `currentItemTime` is `[u32 position ms][u32 length ms]` (probe-2: USB "bad guy" 43.5 s of 3:14); the app moves the
  position on between the helper's values while the song plays. A source that gives no length shows no line. The
  title block fits above it, smaller if it must.
- **USB song covers** (probe-2: JPEG, 300 x 300): helper 0.13.23 reads baseline JPEG (`jpeg.js`: Huffman, any chroma
  sampling, restart markers, greyscale) and makes it small as it does Android Auto's PNG. Progressive JPEG is still
  refused (shown as a note).
- **No more music in probe.txt** (the user: the music works): the helper still reads the media player for the HUD, but
  the QR page's probe.txt no longer lists it (subscriptions, events, the changes in order, covers, the song, the
  redline-someip lines and the car's descriptions of the music services).

## HUD RED LINE PRO 1.5.54

- **Music layout: a long title goes on to the next line** (the user): a title too wide for one line is broken between
  words onto two lines, a little smaller; still too long, smaller again onto three (an ellipsis only past that). The
  artist and source move down under it. The music line stays one line each for the title and the artist.

## HUD RED LINE PRO 1.5.53 (lead-car helper 0.13.22: the song on the HUD, with its cover)

- **Music on the HUD** (the user chose both drafts): a new HUD-only layout, **Music**, shows the song playing with its
  cover picture, the title, the artist and the source (USB, Bluetooth, Android Auto, CarPlay), the gear at the left; a
  paused song's title is grey, nothing playing says "No music". **Basic → HUD features → Music** puts the same as one
  line (cover, title, artist) over any layout, placed under HUD position / size → HUD features; off by default.
- Helper 0.13.22 picks the song now (the source whose player state is playing, else the one changed last; Android
  Auto's own name while nothing plays left out) and reads its cover: a PNG (Android Auto's) is made a 96 x 96 square
  (png.js, Node 8 zlib) and handed to the app once for each new cover. Other formats (USB's own covers) show a note for
  now; probe.txt gives their kind and size. While the Music layout or line is on, the helper's probe runs, as for the
  weather badge.
- The play position (`currentItemTime`) is read as a value check for a progress line on the Music layout (the user: a
  line from the song's start to its end), shown in probe.txt.

- **Classic dial: thick, dark hands** (the user: the hands were hard to see on the HUD). The hour and minute hands are
  about twice as wide and dark brown on the cream face; the red seconds hand is wider too.
- **QR log page:** the weather recognition and park distance check lines (1.4.28-1.4.30) are gone (the user: no
  longer needed).
- **Music value check, third round** (the user's probe.txt from 1.5.52: Android Auto came on instance 41, USB on 2,
  with every song): the media player's item is now read in probe.txt as title, artist, album and the cover picture's
  file (Android Auto `/var/cache/projectedmodes/aapd-cover-art-<n>.png`, USB `/mnt/share/ent/covers/...`). A new
  "cover pictures" part gives each cover file's size, kind (PNG / JPEG) and pixel size, so the HUD can show the cover
  next to the song. Only files in those two folders are read.

## HUD RED LINE PRO 1.5.52 (lead-car helper 0.13.20: the music check on each source)

- **Music value check, second round** (the user's probe.txt from 1.5.51: Android and USB music played, nothing came):
  BMW's media player has an instance per source, and 1.5.51 read only instance 1 (the online entertainment). The helper
  now also reads the player's item (`currentItemMetadata`) and state (`playerState`) on the USB, Bluetooth, music
  collection, CarPlay, OAP media and Android Auto instances (2, 3, 4, 5, 7, 10, 33, 34, 40, 41), one more read-only
  subscriber each, only while QR log collection is on. probe.txt lists each as `field@instance` with the source's name
  and every change with the text in its bytes. No HUD display yet: it follows once the car's data is known.

## HUD RED LINE PRO 1.5.51 (lead-car helper 0.13.19: back on the car's Node 8)

- **QR log collection works again** (the user: the QR page gave "null" on 1.5.50): helper 0.13.18's music check used a
  regex Unicode property escape (`\p{L}`), which the car's Node 8 cannot parse, so the helper stopped at its start and
  its QR page with it. 0.13.19 names the letter ranges instead. A new test (`node8-syntax.test.js`) keeps the app's and
  the helper's JavaScript to what Node 8 runs.

## HUD RED LINE PRO 1.5.50 (Music value check)

- **Music value check** (the user: the music on the HUD): lead-car helper 0.13.18 reads, as root while QR log collection
  is on, what the car's own screens show as playing: HmiMediaState `playerMetadata` / `trackProgress`, MediaPlayer
  `currentItemMetadata` and the radio's `currentStationFmDab`. probe.txt lists each change in order with its bytes and the
  text found in them (UTF-8 or UTF-16), so the HUD's music display can be built on what comes. Nothing is shown yet.

## HUD RED LINE PRO 1.5.49 (Tyres & trip: the gear and mode larger on the HUD)

- **Tyres & trip on the HUD** (the user: the gear and the mode in the middle as large as the tyre temperatures): the gear
  and the drive mode larger (their parts at 150 % / 130 % by default on the HUD), the gear higher clear of the mode, and the
  tyre figures left-aligned on both sides. The cluster's unchanged.

## HUD RED LINE PRO 1.5.48 (Fuel economy gauge with the engine off; Tyres & trip larger on the HUD)

- **Fuel economy gauge**: with the engine off, by the key or by auto start-stop (no rpm), the bar is full and the number
  99.9, as the car's own gauge shows it (the user); standing with the engine running stays --.
- **Tyres & trip on the HUD** (the user: the letters too small, the car 130 % as its 100 %): the tyre temperatures and
  pressures larger (both the same size), the readouts 125 %, and the car drawn at 130 % for its 100 % (a car set to 130 % before shows larger
  now: set it back to 100 %). The cluster's unchanged.

## HUD RED LINE PRO 1.5.47 (Fuel economy gauge: the average number shown; value checks taken off)

- **Fuel economy gauge**: the trip average's Ø number above the bar was cut off on the HUD (the user's photo: the white
  line showed, the number not), as the layout's extent took in the bar only. Its room is now part of the extent, and the
  layout's default size is a little smaller so the whole of it fits.
- **Value checks taken off** (the user: no longer needed): the fuel economy and wiper checks (1.5.40-1.5.45) are gone
  from QR log collection; a saved one is off. The gauges and the rain badge read what they need on their own.

## HUD RED LINE PRO 1.5.46 (Fuel economy gauge HUD layout)

- **Fuel economy gauge** (HUD layout `rl-fuel`, the user's picture and photo of the car's own gauge): the bar is the live
  km/L on 0-60 (ticks at 15 / 30 / 45), from the injected fuel (CDS2 statusInjectionVolume, a 16-bit counter read as root:
  l/h = counts a second x 0.0036, as the Live Data app takes it) and the speed; the trip average (KombiIF
  statusBordcomputerAverage, 35 = 3.5 km/L as the user's cluster showed) a white line across the bar with its Ø number;
  the big number the live km/L, 99.9 while the fuel is cut, -- standing; the charging segment as in the Pedal gauge.
  `economy-gauge.js` decodes the bytes and works out the rate (the counter wraps at 65536).
- **Readouts on the Pedal and Fuel economy gauges** (the user: the readouts chosen did not show): up to four under the
  scale, left of the big number, each its own element in Position / size.

## HUD RED LINE PRO 1.5.45 (Fuel economy check: trip average and injected fuel)

- **Fuel economy check** (value check before a BMW-like economy gauge with the live km/L and the trip average Ø, the user's
  picture): the cluster's trip average (KombiIF `statusBordcomputerAverage`) added to the check, read as the app and as
  root; the injected fuel (CDS2 `statusInjectionVolume`, a counter the Live Data app turns into l/h) now read as root too.
  Both go into economy.log with the speed. Nothing is shown on the displays yet.
- **Lead-car helper 0.13.17**: the probe reads those two fields, and takes each field's numbers from the first app folder
  whose description has that field (the first KombiIF one on the user's car described only the tank status). probe.txt
  shows each folder used.

## HUD RED LINE PRO 1.5.44 (Pedal gauge HUD layout)

- **Pedal gauge** (HUD layout `rl-eco`, the user's BMW fuel economy gauge picture, design B): the user's car sends no km/L
  (1.5.43's economy.log: ResetLogic, bcDataAll and ConsumptionHistory2 all zeros; Range not offered), so the bar shows the
  accelerator pedal (AngleAcceleratorPedal, 12 bits at 0.025 %, 0-100 %, orange over 75 %), and the right segment with the
  battery lights cyan with `CHARGE` while the car recuperates (Efficiencytainment statusPowerRelativRecuperation not 0).
  Both read by the lead-car helper's probe (root, helper 0.13.14 or later), asked for while the layout is up. The gear on
  the left is its own element (hidden in Position / size). Letters in the bold font (the user). A sample in the layout
  editor before any value comes. `economy-gauge.js` decodes the bytes.

## HUD RED LINE PRO 1.5.43 (Fuel economy check: more places for the km/L; helper 0.13.16)

- **The trip computer is empty on the user's car** (economy.log, 2026-12-05): ResetLogic `bcDataAll` came once, its six
  reset entries (174 bytes) all zeros, as `currentConsumption` / `averageConsumption` / `statusCoastingIgr`. The rain
  badge from the wipers (1.5.42) worked in the rain (the user).
- **More candidates** from the car's descriptions (services.txt), in the Fuel economy check and the helper's probe (root),
  into economy.log: ConsumptionHistory2 `consumptionHistoryFull` / `counterDistance` / `counterDistanceCoasting`, Range
  `dataRangeCalculation` / `dataRangeDisplay`, VehicleInformation `Range` / `DataPowerTrain2`, KombiIF
  `statusRangeTankStatus`, Powertrain `InformationVehicleDrive` (long ones kept up to 256 / 512 bytes). probe.txt
  carries their descriptions (schemas).
- The check's screen puts more than 8 fields in two columns.

## HUD RED LINE PRO 1.5.42 (rain from the wipers on the HUD weather badge; helper 0.13.15)

- **Rain from the wipers** (the user's probe.txt in the rain, 2026-12-05: the camera's weather recognition stayed
  `ff 04 00`, clear, while `Wiper.wiper` went from `0e` at rest to `0d` for each wipe, every 8 to 12 s on auto): the
  helper's probe reads `de.bmw.body.Wiper` `wiper` and `rainSensorWiperSpeed` as root (0x5531, `KNOWN` numbers from the
  car's catalog) and counts each wipe. The HUD weather badge (`weather-hud.js`) shows **rain** after 3 wipes within a
  minute, at least 5 s apart (the washer's wipes in a row count once), for 2 minutes after the last wipe. It replaces
  clear or nothing from the camera; snow, fog and glare from the camera stay. Turning to rain this way is the same
  `Rain starts` alert in When it changes. The Weather screen shows a Wipers line (at rest / wiping, wipes in the last
  minute, rain).
- **Trip computer in the Fuel economy check** (economy.log, 2026-12-05: ResetLogic `currentConsumption` /
  `averageConsumption` / `statusCoastingIgr` came once as zeros and never again; `statusPowerRelativRecuperation` went
  `0a` with the foot off and `00` on the accelerator; the accelerator pedal angle came every second): ResetLogic
  `bcDataAll` (per reset option: average and current consumption) is read too, as the app (`trip`) and as root (helper,
  kept up to 512 bytes), into economy.log, to find the km/L for the coming fuel economy gauge.
- **The app's log as a folder** (probe.txt: `log write failed: EISDIR`, the log last written on 11-29): when the kit
  keeps `<id>.log` as a folder, the newest two files in it are read for probe.txt instead, and no write is tried.

## HUD RED LINE PRO 1.5.41 (Fuel economy check as a log: economy.log; helper 0.13.14)

- **economy.log** (the user: "just give it as a log"): while the Fuel economy check is on, one JSON line a second in the
  app's data folder: `{at, v (km/h), <field id>: {member: value}}` for each field fresh then (`current`, `average`,
  `coasting`, `recup`, `hybrid`, `pedal`, `injection`); one empty line at most while nothing comes. At most 2 MB
  (1 MB, then `economy.log.1`). Delete logs deletes it too. The check's screen shows how many lines were written.
- **Helper 0.13.14**: the QR log page lists economy.log and puts it in the tar.gz (`share.js` `FILES`).
- **The fields as root too** (the user's car on 1.5.40: the check got none of them as the app): the helper's probe
  (`probe.js` `TARGETS`) also subscribes ResetLogic `currentConsumption` / `averageConsumption` / `statusCoastingIgr`,
  Efficiencytainment `statusPowerRelativRecuperation`, Efficiencytainment2 `statusPowerRelativHybrid` and
  AcceleratorPedal `AngleAcceleratorPedal` while the check is on (the app asks for the probe then). The check's screen
  shows each field's root count and last bytes next to the app's own value, and economy.log carries them as
  `root: {<id>: hex}` while new. The helper's state is on the screen's last line.
- **Wiper check** (the user: rain on the windscreen, yet the front camera's weather recognition said clear the whole
  time, `ff 04 00`): the screen's **Wiper check (probe.txt)** asks the helper for its catalog-wide explore, which now
  also looks for the wiper module and any member named wiper / rain (helper 0.13.14 `explore.js` `WIPER`), subscribes
  them right after the turn signals and writes their changes in order into probe.txt (busy bytes masked, as the brake
  check). In the rain: wipers off, auto, slow, fast, off, each for 10 s, then probe.txt. The rain badge is to come from it.
  The QR screen's button is now **Value checks** (fuel economy and wipers).
- **The button no longer hidden** (the user's photo): with QR on and two addresses, Next address covered the Fuel
  economy check button; it is now on the Warning recording row, right of its On (test: no button covers another).

## HUD RED LINE PRO 1.5.40 (Fuel economy check: what the car sends for the coming fuel economy gauge)

- **Fuel economy check** (the user's fuel economy gauge picture: a km/L bar with the average and a battery segment lit
  when the foot is off): before the gauge is drawn, what the car sends for it. **Basic settings → QR log collection →
  Fuel economy check** (off by default, read only while on, off again at each app start as the Position check).
  For each field it shows how many came, how often they changed, how old the last is and its raw members:
  ResetLogic `currentConsumption`, `averageConsumption`, `statusCoastingIgr`; Efficiencytainment
  `statusPowerRelativRecuperation`; Efficiencytainment2 `statusPowerRelativHybrid` (PHEV); AcceleratorPedal
  `AngleAcceleratorPedal`; CDS2 `statusInjectionVolume` (`economy-check.js`). Nothing is drawn on the displays yet.
- **Install**: the fields this unit's catalog has with a valid getter or notifier are added to the manifest read only
  (`economy-config.js`, called by `tools/store-build.js` as the Position check's candidates; `economy-candidates.json`
  goes with the package). An interface the app already has keeps its entries; nothing is ever set. The fields are in
  the G30's service list (`tests/cluster_redline/fixtures/cars/id65-g30-2026-12-02/services.txt`); which ones the
  app's uid is given is what the check shows.
- Guides (KO/EN): the QR log collection table. Test: `economy-check.test.js`.

## HUD RED LINE PRO 1.5.39 (Classic dial and Tyres & trip on the HUD; Classic dial's text readouts next to the clock)

- **Classic dial and Tyres & trip can be chosen on the HUD** (the user; they were cluster only): drawn as on the cluster,
  scaled to the HUD at 86 % so they are the height of the other HUD layouts and on the same line (`HUD_BASE`;
  `redline-hud.js` `CLUSTER_ONLY`, `display-config.js` `HUD_ONLY_DESIGNS`). Neither shows the RPM.
  Sport dial stays cluster only.
- **Classic dial, text readouts** (the user, mock-up chosen): the name over its value (e.g. Power / 200 PS), both next to the
  clock's bezel: the left ones right-aligned, the right ones left-aligned, the unit just after the value (`clPanel`). The
  gauge mode (the tubes either side) is as before.
- Tests: `redline-layouts`, `redline-layout-parts` (Classic dial: up to 160 px where its readouts meet the bezel's shadow), `redline-1-2-46`.

## HUD RED LINE PRO 1.5.38 (1.5.36's memory change again, the log's write check, the Calm clock's time setting)

- Probe-19: with 1.5.36 the app's background ran normally for 10 minutes (its memory reported each second, no crash)
  while its screen did not open, and the app's system user changed on that update (12211 -> 12247). So 1.5.36 comes back
  in parts, this one without the event log:
  - **Parts kept while hidden** (`retained-scene.js` `reset`) and **the pools keep their newest 4 MB** when memory runs
    short (`trimAll`): a drive mode change, the HMI over an output or a menu preview no longer draws every part into new
    memory (PC, 6 hides and shows: 18.7 MB before, none now).
  - **Whether the log can be written** (`app-log.js` `checkWrite`): the app's log was last written on 11-29; the probe's
    last log line now says whether it can be, with the file's owner and the app's user.
- **Calm clock: Clock time** (the user): its page has the clock time button too, Korea (UTC+9) or the head unit's,
  next to its colours (the setting the clock readout already uses).

## HUD RED LINE PRO 1.5.37 (1.5.36 undone: the app did not start)

- The user: with 1.5.36 the app did not start at all on the car (it starts on a PC). Its changes are undone; this is
  1.5.35's code again (the lane picture's floor drawn once stays) until the cause is found.

## HUD RED LINE PRO 1.5.35 (Lane picture: the road drawn once, about 4× less CPU)

- The user asked why the app takes so much memory and CPU, and whether the vehicle alerts are the cause. Measured on a PC
  at 20 fps: the vehicle alerts cost 0–0.3 ms a frame; the **lane picture** cost 5 ms (grey cars) / 2.6 ms (white cars),
  more than the whole HUD, about 80 % of it filling the road, its grid and lane sublines again every frame.
- That floor never changes for a size and a look (grey / white cars, the lanes beside ours): it is now drawn once, kept,
  and copied in each frame; the lines, warnings, the green surface and the cars are drawn over it as before
  (`lane-lines.js` `FLOOR`). The same pixels (288 test frames identical); 5.0 → 1.3 ms (grey), 2.6 → 1.3 ms (white).
- Test: `lane-lines` (the picture the same after another look, size or warning was drawn).

## HUD RED LINE PRO 1.5.34 (Ramp and Hexagon: the readouts next to their numbers / gauges)

- The user (a photo of the Ramp HUD): the auxiliary items' names and their numbers about ten characters apart. With text
  readouts, the names are now right-aligned about four characters (48 px) before the widest number, the numbers staying in
  their column under 8; gauge readouts keep the name centred under 6 over their row of blocks (`rl-hud-m.js` `drawRamp`).
  The parts drawn one by one still match the whole layout (`redline-layout-parts`).
- **Hexagon, gauge mode** (the user): each box's name and value now sit next to its gauge (the hex cell stack or the
  thermometer), aligned to the gauge's side and clear of its scale numbers, instead of at the box's outer edge.

## HUD RED LINE PRO 1.5.33 (each frame's key made without sorting every setting; a little more memory for less CPU)

- probe-16 (1.5.32, Android Auto and Waze on, the RPM gauge slow again): the head unit busy, and in the app's own CPU
  `Object.keys`, sorting (`aB`, `QuickSort`), `charCodeAt` and `render-state.js key` together ~8 %: each frame, for each
  display, the frame's key (what tells whether the picture changed) sorted the ~600 settings and wrote that display's out
  again, 20-30 times a second.
- That part of the key is now written once per settings object (a new one comes only when a setting changes) and reused;
  the key is the same as before (checked against 1.5.32's for several layouts). On a PC: 0.44 -> 0.05 ms a frame for both
  displays.
- **A little more memory for less CPU** (the user: the app stays under 200 MB now): the JS heap's new space up to 32 MB
  (V8's own size; was capped at 16) for half as many collections; the full collection every minute only while the app is
  over 180 MB; the animation's frame cache 16 MB (was 12). About 10-20 MB more at most; the trim when the head unit runs
  short of memory stays.
- Tests: `render-key` (new); `alloc-watch`.

## HUD RED LINE PRO 1.5.32 (the turn signal drawn on its own beat; the RPM gauges eased)

- probe-15 (1.5.31): the CPU steadier (`screenOk` gone, the collector 6.9 %), but the user still saw the HUD turn signal
  stutter. The app works out the flash itself (on 335 ms of a 638 ms cycle) and the background app drew it on its own
  20-a-second beat, so each on and off came up to 50 ms late, unevenly, and later still when the CPU was busy.
- The flash's next on / off (and each third of the cycle for the <<< >>> style) is worked out (`TurnSignal.nextIn`) and
  shown at that moment (below).
- **The RPM gauges eased** (the user: they move in jerks): the rpm drawn went straight to each value the car sent, so the
  gauges jumped at each one. It now eases towards it (70 ms, from where it was drawn when the value came), so they move at
  every frame; the shift light, engine stopped and the display checks use the rpm as sent. The first value, an engine
  stopping or starting (under 100 rpm), a jump of more
  than 3000 rpm and no rpm are drawn at once.
- **Drawn right, a little more memory or CPU allowed** (the user):
  - the HUD turn signal is always on its own two overlay layers (never painted into the Redline HUD picture), and a timer
    of its own flips their opacity at each on / off (a few bytes, no frame redrawn), instead of the background app's beat
    after the whole frame's work; the 1.5.32 frame moved up to the edge is so no longer needed;
  - while a gauge is on its way to the car's rpm the background app draws 30 frames a second, then the usual 20.
- Tests: `turn-edge`, `rpm-ease` (new); `stop-go` (an engine stopping or starting is drawn at once), `except-sport-turn`
  (the turn signal never in the HUD picture), `worker-turn-signal` (two timers).

## HUD RED LINE PRO 1.5.31 (the drive-mode setup built once, not at every call)

- probe-14 (1.5.30): `screenOk` took 12 % of the app's CPU and the garbage collector 8.8 %: 1.5.30 copied every screen's
  layout each time the drive-mode setup was read (many times a frame), to keep its parsed text safe. The whole setup is now
  built once per display while its text and the older output rows stay the same, and shared; the settings screen's save
  changes its own copy (`modeSetupCopy`). 40000 lookups on a PC: ~2.9 s -> ~0.08 s.
- `auxConfig` reads a text once (a copy each time; 1 % of the CPU).
- The same probe's heap profile (it works on Node 8 now): only 7 MB sampled in 10 minutes, mostly the speed camera and
  traffic light lists as they load; the JS heap is not what grows.
- **Less CPU spent saving memory** (the user: saving memory seems to cost CPU):
  - the JS heap sampler is off (its answer is in: the JS heap is not what grows; on the car it sampled hundreds of times a
    second); the memory map and the CPU profile stay;
  - the JS heap's new space capped at 16 MB instead of 8 (half as many collections; probe-14: the collector 8.8 %);
  - the animation's frames of a size drawn in the last 3 s stay whatever the 12 MB cap (an enlarged picture on both
    displays went over it and would drop and scale its frames again at every frame).
- Tests: `mode-cache` (new); `alloc-watch`, `profile-watch`, `profile-node8`, `edit-reuse`.

## HUD RED LINE PRO 1.5.30 (moving / resizing items and the animation reuse their memory)

- probe-11/12/13 (1.5.28's measurements): the app grew in its C memory (37 -> 60 MB, buffers 21 -> 49 MB) and closed at
  211-223 MB right after the user resized the Animation layout's picture on the HUD and the cluster and pressed BC; it
  also closes while moving or resizing items. Its CPU was not the cause (76 %, never stopped).
- **A part's picture is taken from the pool by room** (`retained-scene.js`): a kept buffer as big or up to twice as big is
  cut to the size asked (a view on the same memory), a new one is made a third taller so the next steps of a growing
  resize fit in it, and the old picture goes back to the pool before the new one is taken (a move reuses its own).
- **The animation's frames** (`car-meter.js`): the scaled frames and the in-betweens share one cache under 12 MB, the least
  recently used size going first (before: six sizes each whatever their size, up to ~88 MB for an enlarged picture); while
  a display's picture size is changing its frames are drawn into one kept buffer and not cached (no in-between or fade
  until the size has stayed a second); the fade and the blit reuse one buffer each.
- On a PC (allocated for the whole run): animation resize 30 steps 52.8 -> 13.2 MB; own design gauge resize 50 steps
  16.7 -> 2.6 MB; Redline layout gauge / gear resize 50 steps 8.8 -> 2.6 MB; moves 0.2-0.9 MB as before. The pictures are
  the same as drawn afresh (checked pixel for pixel).
- **The drive-mode setup read once per text** (`display-config.js` `modeSetup`, 6 % of the app's CPU in probe-11).
- **A collection every minute with the settings screen open too** (the JS heap held 74 MB for 31 used).
- **The heap profile on Node 8**: `getSamplingProfile` is missing there (probe-11); `stopSampling` gives it, then sampling
  starts again.
- Tests: `edit-reuse`, `profile-node8` (new); `alloc-watch`.

## HUD RED LINE PRO 1.5.29 (the headway in the lane lines' drive modes; a larger turn lamp on the white car)

- The user: the **Drive modes shown in** row of the lane lines (Sport / Comfort / Eco / Adaptive, 1.5.22) now applies to
  the **headway badge** too, with its moving-off alert, whether the lane lines are on or not (`display-config.js`
  `inChosenModes`, `worker.js` `headwayOn`). All four modes at first, so nothing changes on updating. The row's note says
  so: "Lane lines and headway: only in the modes chosen".
- **The turn signal on the white car larger** (the user: too small to see): with Car colour white, our car's rear lamp on
  the signalled side is about twice the size (36 % of the car's width, 24 % of its height) with a three-layer amber glow
  reaching out past that side; no arrow (the user's choice). The grey car's lamp is as before (`lane-lines.js`).
- Test: `lane-modes` (more).
## HUD RED LINE PRO 1.5.28 · redline-lead 0.13.13 (where the memory and the CPU go)

- The user: where do the ~100 MB beyond the JS heap and buffers go, and what takes the CPU (40-90 % of a core in
  probe-10)? Measured, only while QR log collection is on:
- **The app's memory map** (helper): `/proc/<pid>/smaps` read once a minute, nothing done in the app; probe.txt shows it by
  kind, in memory / reserved: the node program, libraries, the C heap (`[heap]`, where freed pictures leave their holes),
  anonymous memory (with the JS heap's share), stacks, and the biggest anonymous areas.
- **What fills the JS heap** (`profile-watch.js`): V8's sampling heap profiler (Node's inspector, one sample per 64 KB
  allocated) from the first report; every 10 minutes (the first after 5) the objects still alive summed by the line that
  allocated them.
- **What takes the CPU**: V8's sampling CPU profiler for 20 s, 3 minutes after the first report and then every 30 minutes;
  the time by function and line, the garbage collector apart. A short stop of the HUD can come as it ends.
- **What the app keeps on purpose**: the outputs' scenes (surface, parts' pictures, pool) and the menu picture layers.
- If this Node has no inspector, probe.txt says so and nothing else runs. (Built in 1.5.21, held back; now on 1.5.27.)
- Tests: `alloc-watch` (more), `profile-watch` (new).

## HUD RED LINE PRO 1.5.27 (the weather the car sends, on the weather screen)

- A user saw "Clear" on the HUD on a rainy day. The badge shows what the front camera's weather recognition sends
  (`RecognitionWeather`, read by the helper as root), and only `ff 04 00` (clear) has been seen so far.
- **The weather screen shows what the car sends now**, small under the Camera line: the bytes as received (sight,
  weather, intensity), how they read and how many came, e.g. `ff 04 00 (sight unknown · clear · intensity 0) · received 42`
  (`settings-ui.js` `weatherRaw`). Without the helper's value, the app's own as received; else nothing yet.
- Test: `weather-raw` (more).

## HUD RED LINE PRO 1.5.26 (six layouts taken out)

- The user: take out of the layout list **on the HUD VFD glow, Vector arcade and Luxury arc**, and **on the cluster those
  three and Retro VU meters, Navigation focus and G-G trail** (G-G trail stays on the HUD). They are no longer offered
  (`redline-hud.js` `REMOVED`, `stylesFor`); a HUD or cluster design, favourite, driver profile or drive-mode screen that
  still holds one shows the app's own design (Jam) instead (`display-config.js`, `style()`).
- HUD 18 designs in Korean (19 with Animation in English), cluster 20; the guide's lists and pictures follow.
- Tests: `redline-layouts` (the removed ones not offered, a saved one back to own), `favorite-tryout`, `layout-tryout`,
  `redline-1-2-37` (another layout in place of the removed ones).

## HUD RED LINE PRO 1.5.25 (seven looks from the user's pictures)

The user sent reference pictures and picked each look (2026-12-04); every one is an option, today's look by default,
kept in favourites and driver profiles.
- **Glow navigation arrows** (`nav-glow.js`, Navigation display → colours → Arrow style): a white arrow glowing in the
  arrow colour, ten distance steps on the left (lit within 600 m), the distance in large figures; straight, turns, slight,
  sharp, U-turn, lane change, merge, highway exit, roundabout (its exit number) and arrival.
- **Parking radar, nearest glow**: the nearest sector glows in its colour.
- **Weather, text only**: no box, white words, the temperature blue at 5 °C and under, red at 30 °C and over, white
  between, centred; the temperature the same size or larger.
- **Traffic light, white frame** (the user's picture): a light pill with a white rim, black lamps, only the lit one coloured.
- **Blind spot colour** white or blue; the other car now small while amber and as large as ours once red (both colours).
- **Headway, usual colour** white (amber and red as before).
- **Lane picture, white cars** (the user's picture): flat white cars, no grid, a slightly lighter road, rings round the car
  beside us.
- **Distance steps on every arrow style** (Navigation display → colours → Distance steps, **on by default**): the Glow
  style's ten steps on the left of the 3D and Drawn arrows too; the arrow and distance move right and are 6 % smaller to
  make room (the part keeps its place and size). Off hides them in every style, Glow included.
- **Glow highway exit** as the user's sheet: the road on a white arrow with its head, the exit filled in the arrow colour
  branching from its foot and leaning right.
- **Glow laid out as the other styles**: the arrow in the same box, the highway label ("Highway exit") above the distance,
  the distance from the same place and height (its unit smaller, as the user's sheet).
- Cost (PC): Glow 0.8-1.8 ms a picture, drawn only when the distance or turn changes; the others the same or less; no
  larger pictures.
- Tests: `hud-looks` (new), `blind-spot` (the new sizes).
## HUD RED LINE PRO 1.5.24 (the rear and side parking sectors red earlier)

- The user: the rear red from 60 cm too (was 40), and the sides from 50 cm (was 40). Orange and green stay where they
  were there (rear and sides orange from 80 cm, green from 150); the front as in 1.5.23 (60 / 100 / 150). The nearest
  distance under the car takes the limits of the side it is on (`pdc-draw.js` `LIMITS`).
- (The measurement release moves to the next version.)
- Test: `pdc-front-colours` (rear and sides added).

## HUD RED LINE PRO 1.5.23 (the front parking sectors change colour earlier)

- The user's test in the car: the front sensors' own alarm was already red while the parking radar showed orange. The front
  sectors now change colour earlier: red from 60 cm (was 40), orange from 100 cm (was 80), green from 150 cm. The rear and
  the side sectors stay as they were (40 / 80 / 150). The nearest distance under the car takes the front's limits when it
  is a front sensor's (`pdc-draw.js` `bandOf(cm, front)`).
- Test: `pdc-front-colours` (new).

## HUD RED LINE PRO 1.5.22 · redline-lead 0.13.12 (lane lines by drive mode; Received turns taken out)

- **The lane lines only in the drive modes chosen** (the user): Basic → HUD lamps → Lane lines has a row **Drive modes
  shown in**: Sport / Comfort / Eco / Adaptive, any of them (a press adds or takes one away; all four at first, so nothing
  changes on updating). Every sporty mode (Sport Plus, Sport Individual, the PHEV sports, Boost) counts as Sport, Comfort
  Plus / Individual as Comfort, Eco Pro Plus / Individual as Eco; any other mode and a mode not known yet as Comfort
  (`hudLaneModes`, display-config `laneGroup` / `lanesInMode`). Kept in a favourite and a driver's settings. With the car's
  live lane status on that screen, it now takes the description's two lines so the new row fits.
- **Received turns (nav probe) taken out** (the user: no longer needed): the Navigation display tab's Received turns screen,
  the received-turns recording (nav-probe.log) and its switch in QR log collection, the background code that kept every
  turn the navigation sent, and its row on the helper's page (helper 0.13.12); the old nav-probe.log is deleted once. The
  warning recording (road-alerts.log) and the cut-in / pedestrian warnings stay as they are.
- (1.5.21 was the measurement release; it is held back and comes as 1.5.23.)
- Tests: `lane-modes` (new); `nav-probe` removed with it.

## HUD RED LINE PRO 1.5.20 (the settings screen lighter)

- The user: the app almost always closes while going back and forth in the settings, hardly ever when the settings are
  left alone. A PC run of the settings screen (1.5.19, open the layout list, back, change a setting, again, five times)
  grew from 64 to 106 MB rss and spent 13-16 ms on each layout-list frame.
- **The layout list's pictures are drawn from a fixed sample** (the user chose this): not from the settings now, so a
  change of a HUD setting, the auxiliary gauges, the engine's rpm or the alert style no longer draws them all again as new
  layers. A picture is drawn once per language and kept (22 for the HUD, 47 with the cluster's).
- **The settings are worked out once a frame**: each button of the layout list asked for all ~500 settings again (24 times a
  frame, ~11.5 ms on a PC, and the garbage that goes with it). A frame now works them out once.
- The same PC run now: 3 ms a layout-list frame (was 13-16 ms), rss stays near 90 MB (was rising to 106 MB).
- Tests: `layout-thumbs` (a setting change leaves the same pictures), `controls-size`, `settings-ui`.

## HUD RED LINE PRO 1.5.19 (the layout try-out taken out)

- probe-10 (1.5.18): the app closed at 213 MB rss with its CPU at 69 % of a core and its event loop never stopped for
  more than 0.7 s: memory again, not a hang. The user: take features out if need be; first the layout preview.
- **The layout try-out (1.5.2) is gone**: a press on a layout in the layout list selects it at once (then its auxiliary
  values), as before 1.5.2. The first press no longer sets the layout and the HUD / cluster layout preview, and Back, another
  tab or leaving no longer switch the layout back (each switch saved and brought back every position).
- **The layout pictures stay, drawn again less** (the user): each picture in the layout list was kept under a key holding
  every setting, so any change anywhere (the other display, the app's bookkeeping)
  drew them all again as new layers (the kit keeps up to 120). The key now holds only what a picture can show: its
  display's settings and the engine's.
- Tests: `layout-tryout` (now: one press selects), `controls-size`, `layout-thumbs` (new).

## HUD RED LINE PRO 1.5.18 · redline-lead 0.13.11 (is it the CPU?)

- The user: is the app closed for its CPU? The logs so far had no CPU at all. The app now sends the longest its event
  loop stood still since its last report (a head unit can close an app that stops answering), and the helper keeps,
  every 10 s, the app's CPU (% of one core) and the head unit's (all cores, busy %), from /proc, read only.
- probe.txt: each sample `cpu app X% head unit Y% · stopped Z s`, the highest of each, and the same before each restart.
- Test: `alloc-watch` (more).

## HUD RED LINE PRO 1.5.17 (smaller at rest; lets go when the head unit runs short of memory)

- probe-8/9 (1.5.16): the canvases made fell from 60-100 MB to 0-25 MB in 30 s, but the app still closed three times:
  at 211 and 208 MB, and at 135 and 186 MB as the head unit's free memory fell by 270-1000 MB in seconds (at start-up,
  another app growing; the app is the biggest Node app). At rest it grew from 130 to 190 MB: JS heap 69 MB reserved for
  41 used, buffers 25 MB.
- **When the head unit runs short** (less than 1200 MB available, or 150 MB less than 10 s before; looked at every 2 s,
  at most once every 15 s): the outputs' kept pictures are let go and the app collects at once.
- **A collection every minute while the app's screen is not open**, to give back what the JS heap holds unused.
- **The outputs keep 12 MB of pictures each instead of 16** (at 10 MB or less a round of six BC pages allocates again).
- **The JS heap's new space capped at 8 MB every time**: looked at every 0.2 s (at 1 s it went past 8 to 16, probe-9).
- Test: `alloc-watch` (more).

## HUD RED LINE PRO 1.5.16 (the settings screen's software frames; outputs reuse their pictures when shown again)

- probe-5/6 (1.5.15, the app did not close): the canvases the app made showed where the memory churns. Right after
  `covered by the HMI` (an HMI popup or screen over the app), `app.js:124` (the settings screen's `ui.image`) made
  ~100 MB in 30 s: with no GPU renderer showing the page, the kit draws each frame into a new full-screen picture and its
  PNG, and the status refreshed every 0.5 s. `retained-scene.js:31` made 30-60 MB: each time an output was hidden
  (BC page, HMI screen) it dropped its surface and its parts' pictures, and made them all anew when shown again.
- **No status refresh while an HMI popup or the HMI's settings screen covers the app** (drawn again as it goes), and
  every 3 s instead of 0.5 s while the page is drawn in software; menu actions still redraw at once.
- **A collection after software frames** (at most every 3 s): the kit collects after them only when `global.gc`
  exists, which it does not on the car; the app takes V8's gc for itself (the kit's own loops stay as they are).
- **A hidden output keeps its surface** (cleared) and gives its parts' pictures to the pool, so it is shown again with
  them instead of new ones.
- The new space: capped at 16 MB on the car (it was 32; the 8 MB mark went by between two looks), in probe-6
  `new 2.4/16.0`.
- Tests: `alloc-watch` (more), `render-optimization` (reset keeps the surface).

## HUD RED LINE PRO 1.5.15 · redline-lead 0.13.10 (where the memory churns; the JS heap's new space capped)

- probe-3/4 (1.5.14): the app was restarted three times, its last reports at 177, 224 and 237 MB rss; the journal says
  nothing of it (only `covered by the HMI`) and the shared cgroup was not at its limit. Its JS heap is 45-60 MB and its
  buffers 20-45 MB: the other ~100 MB is the process's own C memory. Before the last restart rss rose 42 MB in 10 s
  (buffers +14 MB).
- **Where it churns** (`alloc-watch.js`, new): every drawing makes a new Canvas (w x h x 4 bytes) that is freed again,
  and freed C memory is rarely given back. The app now counts the canvases it makes (one in 16 is looked up by its
  caller) and sends them every 30 s; probe.txt (helper 0.13.10) shows `canvases the app made`: MB, how many, and the
  biggest makers by file and line. With it, the next release reuses those canvases.
- **The JS heap's new space capped at 8 MB** (it was 32 MB reserved for 4-5 MB used on the car's Node 8): once it
  reaches 8 MB the app sets V8's `semi_space_growth_factor` to 1, so it grows no more: up to about 24 MB less rss. The
  heap line in probe.txt shows whether the car's Node took it (`new x/8.0`).
- Test: `alloc-watch` (new).

## HUD RED LINE PRO 1.5.14 (the weather keeps its place in BC mode; vehicle alerts smaller; no cluster Position / size when the cluster is hidden)

- **The weather followed BC mode** (the user: the HUD features tab's items should be kept whatever BC does). A BC page
  and a drive mode's own screen keep every position / size of their display and put them back as they come; the HUD
  features (lane lines, headway, turn signals, door, traffic light, ACC, parking radar, ...) are left out there
  (`LAMP_KEY`, 1.3.103), but the weather (1.4.4x) was never added: each BC page put back the weather's place it was
  saved with. The weather is now one of them, and a BC page or a mode's screen no longer keeps any feature's place.
- Setting up a drive mode's own screen put every kept place back as it ended, the features' too: a feature moved
  meanwhile went back. Now only the design's own places are put back.
- After updating, set the weather's place once more (its Position / size): it is then
  kept for every BC page.
- Test: `bc-feature-places` (new; every HUD feature part now and to come).
- **Vehicle alerts (the speed signs) can be made smaller** (the user: too large, and Position / size said 50 % is the
  smallest). The look of 50 % is now called 150 %, the default is 100 % (two thirds of it), and it goes down to 50 %, a third (`hudCarAlertSize` on a base a
  third of the old one). A size left at the old default (50 %) becomes the new default, 100 %; one set by hand comes along three times: the settings (once, at the start), a favourite and a
  driver's saved settings. At 50 % the sign shows but its words are hard to read; 80-100 % reads well.
- **With the cluster hidden** (Korean edition, Hidden settings -> Cluster settings menu off) Basic no longer offers
  Cluster position / size; turning the menu on brings it back. The English edition is as before.
- Test: `alert-size-cluster-row` (new).

## HUD RED LINE PRO 1.5.13 · redline-lead 0.13.9 (why the app manager restarts the app)

- **The shared pool is not it this time** (the user's probe.txt of 1.5.12): the pool held 700 MB of processes' memory (file cache 17 MB, the RAM disk 0.3 MB; `/tmp` 5.4 MB in all), and its refused allocations stayed at 364675 while the app restarted twice, last at 224 MB. The user's reading, the head unit's app manager restarting an app past about 200 MB, fits better.
- Helper 0.13.9 shows the **system journal's lines about the app** (its id, its user id, killing / memory / watchdog / restart), where the app manager says why it restarts it, and the **app's JS heap by space** with its Node version (the car's heap is 40-75 MB, a PC's 17), which the app now sends every 30 s.

## HUD RED LINE PRO 1.5.12 · redline-lead 0.13.8 (what fills the shared Node memory pool)

- **The shared pool is full of something other than processes** (the user's probe.txt of 1.5.11): `/oap.slice/nodejs.slice` at 842 MB of its 1000 MB, its refused allocations up from 316785 to 364675, while its processes were this app (154 MB) and the Store app (81 MB): about 600 MB are files the pool is charged for, such as files left in the RAM disk `/tmp`. Helper 0.13.8 shows what the pool holds (`memory.stat`: processes, file cache, RAM disk / shared) and the RAM disk's use with its twelve biggest entries, in probe.txt.

## HUD RED LINE PRO 1.5.11 · redline-lead 0.13.7 (the app's memory steadier; who uses the memory the app is closed for)

- **Why the app closes, found** (the user's probe.txt of 1.5.10): the app's memory cgroup is `/oap.slice/nodejs.slice`, shared by **every OAP Node app** on the head unit, with a 1000 MB limit: it was at 932 MB, had reached 1000 MB, and had refused **316785 allocations**. This app uses 190-230 MB of it; the other apps the rest. When the shared pool is full the app asking for memory (this one, drawing all the time) fails and closes, too fast for a log.
- **The app's own memory made steadier** (the user: first this app's): its pictures are reused instead of made anew, as freed memory is not given back to the system and a new buffer at every switch or update grew the app:
  - the HUD's and cluster's parts across design switches (each BC page with its own layout): **14.4 MB allocated a round of six BC pages → 0.1 MB** from the second round (a pool by size, up to 16 MB); on a PC the process after 12 rounds 109 → 101 MB;
  - the lane lines' overlay, redrawn at the camera's rate: **26 MB per 200 updates → 0.1 MB** (its canvas and the layer's pixels kept), and the same for the front-car gap, the warning and the parking radar overlays.
  - Test: `memory-reuse` (new).
- **Helper 0.13.7 lists who uses that pool:** each process of the cgroup with its resident size and the app it is, every 30 s, in probe.txt, so the apps taking the most can be found.

## HUD RED LINE PRO 1.5.10 · redline-lead 0.13.6 (Animation off on the cluster too; the QR screen lighter; why the app closes: its log and its memory limit)

- **The app closed as the QR screen opened** (the user). QR log collection also started the helper's catalog-wide explore: the car's whole interface list read (the helper's memory jumped to 130-190 MB as the app restarted) and about 160 subscriptions, some 50-100 a second (the brake check of 0.13.1 among them), on the same SOME/IP the app uses. Helper 0.13.6 runs it only when the app asks for it, which it does not now: QR log collection keeps its small probe (weather, park distance) and the logs.
- **Hidden settings → Animation layout** (was HUD Animation layout) **covers the cluster too** (the user; Korean edition): off by default, neither the HUD nor the cluster offers Animation, and a screen set to it (a BC page such as Media's, a drive mode's own screen, a favourite) shows the own design meanwhile. On, both offer it as before. The English edition is as before.
- **The app's own log, sent by the app** (the user's probe.txt: five restarts in 16 minutes; the helper had read an old `cluster_redline.log` of 11-29, as the app's id on the car can differ): the app reads its own `<data>/<id>.log` every 30 s and sends it to the helper (`app-log.js`): how each run started and ended (exit codes, signals, blocked moments), crashes in full, errors / warnings, the last lines. The helper also lists the folder's .log files.
- **The app's memory limit** (the same probe.txt: each restart came as the app's memory rose to 210-230 MB, the head unit's own memory plentiful): helper 0.13.5 reads, as root and read only, the app's memory cgroup (its limit, now, highest, out-of-memory kills) and the kernel's out-of-memory lines, at the top of probe.txt, to tell whether the app is killed at a limit.

## HUD RED LINE PRO 1.5.9 · redline-lead 0.13.4 (Favorites load with one press; the app closing: per-driver saves, its log)

- **The app closing in use (likely cause found):** the user's probe.txt showed four restarts in 14 minutes with no error in the app's log and the memory well within what ran before: the app was closed from outside, as the head unit does with an app that stops answering. With Settings per driver on, **every changed key rebuilt the ~500-key list and wrote the whole drivers' file**: a favourite load (about 200 keys) wrote it 204 times, 106 KB each (21 MB; 0.18 s on a PC, much longer on the head unit's storage), and each BC page move did the same for its keys. The drivers' file is now written once, a second after the changes (on stop too), and the key list is made once: a favourite load is 1 ms and one write on a PC.
- **What ends the app, in its log and probe.txt:** the app writes a blocked event loop (1.5 s or more, with its memory) and the system's signals (SIGTERM / SIGHUP / SIGINT) to its own log; helper 0.13.4 shows the log files found, every start / end / signal / blocked line, and the last 25 lines.

- **A favourite did not load** (the user: favourite 1 with the cluster's auxiliary values and the weather moved, favourite 2 loaded, then 1: no auxiliary values, the weather at favourite 2's place). Since 1.5.6 Load's first press only showed the favourite and a second press kept it; leaving after one press put the settings back. **Load now loads at once** and shows the favourite on the HUD while the Favorites screen is open (the drive mode's screen, the features switched on with samples); leaving ends the preview and keeps the favourite.
- **The cluster's auxiliary values in a favourite with BC mode** (the user: not kept). In BC mode the cluster shows its page's screen and BC mode keeps the cluster's own screen aside (`bcCommon`) until it ends: Register kept the page's values, and a load was replaced by the page, then by the kept screen as BC mode ended. Register now keeps the display's own screen (the kept one) and Load puts the favourite's there too, so it comes back as BC mode ends (the page still shows meanwhile). The same for the HUD in BC mode; the Check settings screen's Load as well.
- Guides: Favorites. Tests: `favorite-tryout` (one press; the user's case: the cluster's auxiliary values and the weather's place come back; BC mode: Register keeps and Load fills the screen BC mode keeps).

## HUD RED LINE PRO 1.5.8 · redline-lead 0.13.3 (favourite try-out fix; why the app closes: its log in probe.txt)

- **Favorites → Load showed the same thing for two favourites** (the user: favourite 2 registered anew, favourite 1 loaded, the same shown). The try-out (1.5.6) showed the favourite through the layout preview, which draws the **common** screen; a favourite also keeps each drive mode's own screen, so two favourites that differ there looked the same, and leaving without the second press put the settings back. The try-out now shows what the drive mode would show with that favourite, its own screen too (preview marker part `Screen`); the layout list's try-out still shows the common design it changes.
- **The try-out also shows the HUD features switched on with samples at their places** (the user: the weather's place did not seem to be in the favourite; it was kept, but the weather showed only when the car sends weather): the preview's 'on' mode, as Position / size's preview has it.
- **Checked: a favourite keeps every HUD feature's place** (the user): all 438 HUD / cluster / navigation settings (each part's position, size and hidden flag, each option) come back after Register, change, Load; only Hidden settings, removed features (the next-turn box, taken out in 1.3.x, left its keys) and checks / logs stay out. Test: `favorites-roundtrip` (new).
- **Why the app closes, in probe.txt** (the user's probe.txt of 1.5.7: a restart at 13:05:14 with 203 MB, while later 211 MB ran on and the head unit had 1.1-1.5 GB free: not memory). The kit writes an uncaught error to the app's own log before the app exits; the helper now puts that log's crashes in full (the error and where) and its last 30 errors / warnings at the top of probe.txt.
- Tests: `favorite-tryout` (the drive mode's own screen in the try-out, the common one in the layout list), `memory-log` (the app's log).

## HUD RED LINE PRO 1.5.7 · redline-lead 0.13.2 (memory in the QR log)

- **The app's memory in probe.txt** (the user: how much does it use, and what was it when the app closed?). The app sends its own memory (resident size, JS heap, buffers; the settings screen and the outputs are one process) with its command to the helper every second; the helper keeps a sample every 10 s for an hour with its own size, the head unit's free memory and the app's resident size as /proc sees it, the highest values, and **each restart of the app's process** (closed or crashed) with the app's last report before it. It is at the top of probe.txt (QR log collection on).
- Measured on a PC for reference: the settings screen about 23 MB of data, the outputs about 32-36 MB and steady across many BC layout switches; Node itself about 40 MB.
- Tests: `memory-log` (new).

## HUD RED LINE PRO 1.5.6 (fix: the app closing in use)

- **The app was closed in use, often while BC mode moved pages** (the user). 1.5.2's favourite pictures drew each favourite's whole HUD and cluster screens with the real HUD / cluster painters inside the settings process: that loaded them there and left it about 47 MB larger (0.3 s per picture on a PC, several times that on the head unit); with the background app at its peak (BC mode switching the cluster's layout) the app likely went over the head unit's memory. The favourites are back to their list (no pictures; each row in its own box as the other menus), and **Load shows the favourite on the HUD itself instead** (the user): the first press sets it with the layout preview (the HUD shows whatever the drive mode is set to), a second press keeps it; another favourite's Load shows that one; another button, Back, another tab or leaving the screen restore the settings before.
- The design list's small pictures no longer redraw all at every press of the layout try-out (the preview marker and the BC page were part of their cache key).
- Guides: Favorites. Tests: `favorite-tryout` (new; also that the settings screen no longer loads the HUD painter).
## HUD RED LINE PRO 1.5.5 (eDrive: the HUD shows while driving on electricity)

- **Fixed (the user: no HUD on eDrive).** A design that draws the RPM showed nothing until the engine had run once since the start (`hybrid_engine_stopped`, meant to wait for a petrol / diesel engine after a cold boot). An eDrive car (PHEV) drives off on its electric motor, so the HUD could stay away for the whole drive.
- With the **eDrive** vehicle preset, a fresh zero RPM now shows the display. The RPM bar stays empty until the engine runs. The other presets still wait for the engine after a cold boot.
- A missing RPM signal (none from the car) still hides it (`rpm_unknown`). A fully electric BMW without an engine is not covered.
- Guide: Vehicle preset. Test: `profiles`.

## HUD RED LINE PRO 1.5.4 (a favourite / driver / NAV slot keeps the navigation parts' width and height)

- **Fixed (found looking for "a choice that does not show"):** the HUD navigation parts' width and height (Direction, Text, Lane guidance: `hudNav` / `hudText` / `hudLanes` `ScaleX` / `ScaleY`, the Width / Height of Position / size since 1.4.15) were not kept by a **favourite**, a **driver's setup** or a **NAV Position / size slot**. So loading one, or switching drivers, kept the width and height set now: the arrow or the distance stayed the size it was. They are kept now.
- **How it was looked for:** a settings crawler pressed every tab, row and button, three screens deep (52 screens, about 1000 presses):
  - nothing threw;
  - buttons that changed nothing were already chosen or need the car (BC follow's "This page now");
  - every value a screen wrote reads back the same through the worker's settings (shift RPM 0 is "automatic", as meant).
- Test: `saved-setups` (new). Every place / size / hidden key of a HUD or cluster part must be kept by favourites and drivers (it lists any one added later and left out), and a NAV slot keeps the widths / heights.

## HUD RED LINE PRO 1.5.3 (the HUD drawn in about half the time, the same pixels)

- **The user: look for what can be made faster.** On the car the settings screens are drawn by the renderer from recorded commands, but the HUD is drawn in JavaScript every frame. Profiled there (host JS, HUD only as the Korean edition's default), three changes; each keeps every pixel the same:
  - **The RPM bar from a kept picture** (`band-cache.js`). The default design filled the bar with a quad every 50 rpm (up to 160 a frame), about a third of a frame. The quads under the rpm now never change, so their picture is kept: a running one advanced as the rpm rises, one every 2000 rpm to go back to, only the bar's rows, about 415 KB. Each frame copies it and draws the last one or two quads.
  - **A faster convex fill** (`fast-convex.js`, over the kit's `Canvas.convex`, as `crisp-text.js` does for text). The fully covered middle of each row is filled at once; the edges use the kit's own formula.
  - **The default design's tuned settings worked out once per settings object** (`hud-compose.js` ownTuned). It copied the whole settings (hundreds of keys) every frame, about a tenth of a frame.
- **Host JS ms per frame, median of 3 × 1500 frames, 1.5.2 → 1.5.3:**

  | HUD only | 1.5.2 | 1.5.3 | Change |
  |---|---|---|---|
  | rpm changing | 1.99 | 0.93 | −53 % |
  | navigation changing | 2.60 | 1.42 | −45 % |
  | steady | 0.18 | 0.07 | −59 % |

  - With the cluster as well, rpm changing went 5.0 → 3.7 ms (−27 %).
  - The 1.3.x features' HUD went 2.06 → 1.07 ms, the alert overlay −24 to −28 %, the rest unchanged.
- Details and what is left: `docs/REDLINE-PERFORMANCE-1.5.3.ko.md`.
- Test: `hud-speed` (new):
  - 1500 random shapes byte for byte against the kit;
  - 1400 HUD frames with the rpm going up and down at random, against drawing every quad;
  - the band cache's memory.

## HUD RED LINE PRO 1.5.2 (layouts: press to try on the HUD, press again to select; favourite pictures; new menu look)

- **Design → Redline app layouts: one press shows the layout on the HUD itself** (the cluster from the cluster tab), through the layout preview, so it shows even when the current drive mode is set to stock; **a second press on it selects it** and goes on to its auxiliary information as before (the user: no preview inside the head unit's screen, the car's own display instead). The list says so at the top right.
- Back, another tab or leaving the screen without the second press put the layout there before back, with its saved positions (designSwitch); the preview ends. The controller's select does the same. BC mode's screen setup selects at once as before.
- **Favorites: each favourite as a card with its whole HUD screen** (the windscreen part, with sample values and a sample route), and **its whole cluster screen only while the cluster settings are shown** (Korean edition: Hidden settings -> Cluster settings menu). The pictures are made once per favourite and sent to the car's renderer once (the tab repaints twice a second at about 10 ms).
- **New menu look** (the user's picture): raised graphite buttons with a light top edge, the chosen one red with a soft glow, each row in its own rounded box, the cursor's red-edged (every tab and sub-list; Hidden settings: each switch on its own panel), a plain graphite background in place of the photo (the cafe watermark stays).
- Guides: Design and auxiliary information, Favorites. Tests: `layout-tryout` (new), `controls-size` (two presses).

## HUD RED LINE PRO 1.5.1 (formerly Cluster Redline: new name and icon)

- **The app is now HUD RED LINE PRO, 허드레드라인 in Korean** (the user: it has become an app that adds features to the HUD). The car's menu and title show the new name (the Korean edition 허드레드라인, the English HUD RED LINE PRO); the MGU Store lists `허드레드라인 (한국어)` / `HUD RED LINE PRO (English)`. The app id stays `cluster_redline` (`cluster_redline_en`), so updates and saved settings carry on.
- **New icon** (the user's own design): the yellow R with the red swoosh, a chrome H far behind, a chrome PRO badge.
- How: app.json's title is part of the Store UI template's fingerprint (it cannot change without the SDK), so the Store list passes `--title` to `tools/store-build.js`, which writes it into the RHMI title text of every language; the icon is copied in at build as before.
- Guides and READMEs: the new name. Tests: `store` (the title text and the icon in both packages).

## Cluster Redline 1.5.0 · redline-lead 0.13.1 (Korean edition: Hidden settings; brake lamp value check)

Collects 1.4.54-1.4.56. **The English edition is as before** (every tab shown, Animation on the HUD, nothing locked).
- **Hidden settings** (숨김 설정; the Driving lock tab of 1.4.56): three presses on Basic settings within 2 s show it until the app restarts; three switches, each On / Off:
  - **No operation while driving** (on): from **5 km/h** (was 3) the settings screen takes no input;
  - **HUD Animation layout** (off): when on, the HUD offers Animation again (and a HUD saved on it shows it);
  - **Cluster settings menu** (off): when on, the cluster display settings tab and the car's CLUSTER button appear.
- **Three presses on the HUD tab no longer open the cluster settings** (the user): the switch above replaces them; the HUD tab and button only open the HUD tab.
- All settings: default sets the three back (on / off / off).
- **Brake lamp value check** (redline-lead 0.13.1; the user: to know whether the car is braking while ACC drives, from the rear brake lamps): with QR log collection on, probe.txt lists the changes of the light module's exterior lamps (`LampExterior` / `LampExterior2`) and the stability control's `StabilizationManagement` (`statusBrakingDriver`) in order, the bytes that change all the time shown as `..`, and each byte's values. Nothing is shown in the car yet; the bit is chosen from the user's log. Test: `brake-lamp` (new).
- The settings screen's tab bar no longer shows the app name: it came and went with the number of tabs (the user).
- Guides: first setup and the cluster and Animation sections (Korean). Tests: `settings-ui`, `profile-settings`, `drive-lock`, `korean-cluster-hidden`, `display-settings`.

## Cluster Redline 1.4.56 (Korean edition: no operation while driving)

The user, after asking about the law (Road Traffic Act art. 49(1)11-2 forbids operating a display while driving). **The English edition is as before.**
- **The settings screen takes no input while the car moves** (Korean edition, on by default): touch, the drawn tabs, the controller and every bar button are ignored from 3 km/h (the vehicle speed the background app already reads, no older than 10 s); a bar at the bottom says so, brighter when something was pressed. Standing still, everything works at once. Unknown speed (a car without the speed field, the background app off) does not lock.
- **The switch is a hidden tab, Driving lock (운전 중 조작)**: three presses on Basic settings within 2 s show it until the app restarts; On (blocked while driving) / Off (allowed), with the speed now. It cannot be switched off while driving. All settings: default turns it back on.
- Guides: first setup (Korean). Tests: `drive-lock` (new).

## Cluster Redline 1.4.55 (Favorites: All settings: default)

- **Favorites → All settings: default** (the user), a button below the five favourites. The first press asks for a second within 4 s; the second sets every setting a favourite keeps back to its default in one write. **The saved favourites are never touched** (the user): all five, each driver's own with Settings per driver (which stays on), still load afterwards; the position / size slots, the 0-100 records and the internal markers are kept too. In the Korean edition the cluster is then stock in every drive mode, as on a fresh install. Reachable with the controller too (the last item after Favorite 5).
- The favourite rows are a little lower (72 px) to make room.
- Guides: the Favorites table. Tests: `favorites-reset` (new).

## Cluster Redline 1.4.54 (Korean edition: hidden cluster settings, cluster stock on a fresh install, no Animation on the HUD; Readouts only design)

The user, after asking whether replacing the cluster's map is a legal problem (Korea's Road Traffic Act forbids showing video in the driver's view while driving, except route and traffic guidance). **The English edition is as before**: these three are the Korean edition's only.
- **The cluster display settings are a hidden menu** (Korean edition). Their tab is not in the tab bar; **three presses on the HUD tab within 2 s** open it, and it stays until the app restarts. While hidden, the car's own CLUSTER bar button (fixed in the Store template) does nothing.
- **A fresh install leaves the cluster as the car shows it** in every drive mode (Korean edition): with no settings saved yet, the cluster outputs are set to stock. An update keeps what was saved.
- **No Animation layout on the HUD** (Korean edition): the M3 picture and your GIFs move in the driver's view, so the HUD no longer offers it; a HUD set to it falls back to the own design. The cluster keeps it.
- **New design: Readouts only** (부가정보만), on the HUD and the cluster: the chosen auxiliary items big without the RPM picture (up to three in a row with their thermometer / bar in gauge mode, four two by two; hot red, cold blue), the gear small, a thin rpm bar only near the shift point. Made for a user who wants the oil, coolant and gearbox oil temperatures alone. Drawn at the common HUD size (scale 96 %).
- Guides: the hidden menu, the fresh-install default and the HUD without Animation (Korean); the design lists with Readouts only (cluster 26; HUD 22, Korean 21).
- Tests: `korean-cluster-hidden` (new: fresh install stock, update kept, no HUD Animation; English as before), `settings-ui` (the hidden tab, three presses, the bar button), `store` (the CLUSTER tab hidden in Korean, shown in English), `car-meter`, `my-picture`, `whole-layout-select`, `adjust-notes`, `controls-size`, `profile-settings`, `redline-layouts`, `redline-layout-parts`; `flipbook` and `picture-layer` check the GIF layers as the English edition has them.

## Cluster Redline 1.4.53 · redline-lead 0.13.0 (GIFs straight from a phone)

- **Cluster display setting → Animation → My GIFs → Upload from phone (QR)** (the user: upload GIFs without the GIF player). The lead-car helper's page (the QR log page's server, port 18889) gets a **My GIFs** tab: the phone uploads GIFs (several at once), sees the ones in the car with playing previews (tap for large) and which scene uses them, and deletes them. The scenes are still chosen in the car (the user: the phone only uploads, checks and deletes).
- Only GIFs (GIF87a / GIF89a), at most 6 MB and 640 × 360 each (what My GIFs can fit), 30 files and 60 MB in all; names made safe; kept in the app's data folder `phone-gifs/` owned like that folder; links not followed. Uploads only while the car's QR screen asks (30 minutes, or until Close the page).
- Both phone pages have **Logs / My GIFs** tabs (the user: the two QR screens stay, each going to its own page). The logs are served only while QR log collection is on; the app now always tells the helper whether to keep the page open (before, it stayed open until the connection went).
- My GIFs lists the phone's GIFs first (`Phone · name`), even with the GIF player not running; **Apply GIFs** (was Fetch from GIF player) copies either kind. Each scene shows a small picture of the GIF it shows now.
- Cluster Redline asks for redline-lead 0.13.0.

## Cluster Redline 1.4.52 (alert sounds: pick the sound by number)

- **Basic → HUD lamps → Alert sounds: `<` `>` on each warning change its sound** (the user: some sounds are not heard in some cars). Numbers only, no names; each press keeps the number at once and plays it once (standing still), so the last one shown is the warning's sound. They step through the car's sound list when it gives one, else 0-255. Listen plays it again.
- Before, the alert sounds were fixed (only the greeting sounds could be changed).

## Cluster Redline 1.4.51 · redline-lead 0.12.1 (probe.txt says what the helper reads)

- **QR log collection → probe.txt starts with the helper's own subscriptions** (the user: to tell from the file alone whether the lane lines and the side lanes work on another car; the ID6.5 car's probe.txt could not say). For each: whether the car offers it, how many values came and how long ago the last one: the front camera's objects (lane lines, cut-in, side lanes, headway), the lane lines, the radar's car ahead, the traffic light camera; then the position, ACC, parking radar and turn signal (Indicators) requests. Counts and ages only, no position.
- Cluster Redline asks for redline-lead 0.12.1, so the helper comes with the app.

## Cluster Redline 1.4.50 · redline-lead 0.12.0 (the hazards on cars without the indicator fields)

- **The HUD turn signals and the hazards from the light module's Indicators** on cars whose indicator fields (StatusFunctionsIndicators / 2) send the app nothing (the other user's ID6.5 5 Series with an ID7 head unit). The hazards are not on the stalk, so 1.4.48-1.4.49 could not show them.
  - **Lead-car helper 0.12.0** reads Light.Indicators (0x5532 group 1, 0x8001; root only) while the app asks, and sends its bytes. Its second byte is the direction: 1 left, 2 right, 3 hazards, 0 off (that car's probe.txt in order, 1.4.49).
  - The app asks for it only with HUD turn signals on while the indicator fields have sent nothing (on cars where they come, as the user's, the helper stops asking at the first turn signal).
  - Order: the indicator fields; else the helper's Indicators; else the stalk (1.4.48). The turn signal screen's line says `from the helper` with the bytes.
- Cluster Redline asks for redline-lead 0.12.0. Test: turn-stalk.

## Cluster Redline 1.4.49 (the stalk's left and right the right way round)

- **Fixed (the other user's ID6.5 5 Series): the HUD turn signal from the stalk showed the other side** (1.4.48). Its probe.txt from redline-lead 0.11.9, the changes in order, settled it: left came as the stalk's `04` then `08` with Indicators' direction byte `01`, right as `01` then `02` with `02`, a left tap as `04` then `00`, the hazards as Indicators `03` with the stalk unchanged. Now 4 / 8 left, 1 / 2 right (test: turn-stalk).
- On that car the front camera's other weather service (BlockageAndWeatherFrontCameraMain 0xd103) is not offered either: no weather there.
- The probe files are kept in `tests/cluster_redline/fixtures/cars/id65-g30-2026-12-02` (probe-turns.txt, services-2.txt).

## Cluster Redline 1.4.48 · redline-lead 0.11.9 (HUD turn signals from the stalk on another car; a value check for its hazards and weather)

- **HUD turn signals from the stalk** (another user's ID6.5 5 Series with an ID7 head unit, services.txt and probe.txt of 2026-12-02 in `tests/cluster_redline/fixtures/cars/id65-g30-2026-12-02`). The light module's indicator fields (StatusFunctionsIndicators / 2) never came there, but the left stalk's value (Light.IndicatorSteeringColumn, the one the BC button is read from) did, as 1, 2, 4 and 8, and it is in the apps' descriptions.
  - While the indicator fields have sent nothing, the direction comes from the stalk's turn bits: 1 / 2 left, 4 / 8 right (to be confirmed with the probe below). A tap flashes three times as the car does (about 1.9 s), a latched stalk until it comes back. Cars whose fields come (the user's) are unchanged.
  - The turn signal screen's line says `from the stalk` with the stalk's value. The hazard button is not on the stalk: not shown this way.
- **Lead-car helper 0.11.9, a value check** for that car: probe.txt also subscribes the front camera's other weather service (BlockageAndWeatherFrontCameraMain 0xd103; Weather 0xd028 is not offered there) and writes the turn signal members' changes in order (time, member, bytes), so the stalk's bits and the root-only Indicators field (its second byte looks like 1 left, 2 right, 3 both) can be matched: turn left, right, then the hazards with QR log collection on.
- Cluster Redline asks for redline-lead 0.11.9. Test: `turn-stalk`.

## Cluster Redline 1.4.47 (the cluster renderer 0.4.2 or later; the HUD grid's memory given back)

- **Asks for `cluster-render` 0.4.2 or later** (was 0.4.0), so the Store brings a newer renderer from its default source with the app. The renderer allowed 8 layers a client before 0.4.2 (a 9th refused with "too many layers"); from 0.4.2 64 a client, 96 in all (checked in the default source's renderer 0.8.20, `compositor.h` and `PROTOCOL.md`). Cluster Redline can hold up to about 20 (the HUD and the cluster, the greetings, My GIF, 13 HUD overlays with both turn signal and blind spot sides), and everyday use reached 7-9 with the lane lines on: with 0.4.0-0.4.1 a picture shown later (the HUD grid, for one) could fail to show.
- **The HUD grid and the stock ACC area's dashed box give their layer back when they close** (they were kept, hidden, until the app restarted). The grid is 800 × 480, about 1.5 MB of the pixel memory (16 MB) every app's pictures share. The other HUD overlays keep theirs while hidden: together about 1 MB, never drawn while hidden (no CPU), and no new layer each time they show again.
- The user guides, the installation pages and the Store notes say 0.4.2.

## Cluster Redline 1.4.46 (the lane picture's side lanes)

- **New: side lanes on the lane picture** (the user; Basic → HUD lamps → Lane lines → **Off / On / Side lanes**: Side lanes is chosen once the lane lines are on, dimmed while off; pressed again it goes off; off by default).
  - The picture gets the lanes either side of ours, with the same floor and grid (lime green too when the lane colour is lime green); it is wider (200 against 112 at 100 %) round the same middle.
  - The road users the front camera sees in those lanes (cars, trucks, motorbikes) at their distance, in their own colours; only the car ahead in our lane has its distance.
  - A car in the blind spot (the mirror lamps, as the blind spot signs read them) beside us at 90 % of our car's size, its shadow amber (a car there) or red (the warning, or a car there with the turn signal on that side).
  - The blind spot sound (Alert sounds → Blind spot) also with the side lanes on, even with the HUD blind spot signs off; the Alert sounds screen says so.
- **The lane picture's grid now reaches as far ahead as the road** (it stopped 9 m ahead), with or without the side lanes.
- Test: `lane-sides`.

## Cluster Redline 1.4.45 (the HUD parking radar; redline-lead 0.11.8)

- **New: parking radar on the HUD** (the user; Basic → HUD lamps → **Parking radar**, off by default). The car from above with its parking sensors round it, as in the mock-up the user chose (2026-12-02):
  - front and rear 8 sectors following the bumper, 4 a side from the corner (round the car's corner by the lights) to the middle; the sides 6 bars by the doors; each sector lit in the band of its distance: ≤150 cm green, ≤80 orange, ≤40 red; the nearest distance in cm under the car; the gear (R / D) at the top left.
  - **In the HUD's middle** by default (240 × 264); moved and sized (whole, width, height) in HUD position / size → HUD features → Parking radar, or from its own screen.
  - **While it shows, the HUD parts under it are hidden:** the Redline layout's elements and the stock design, the navigation parts, turn signals, blind spot signs, door warning, vehicle alerts, headway, lane picture, traffic light, weather and 0-100.
  - **When:** shown as soon as the car is in R; kept while going back and forth (R → D → R); ends in P, above 10 km/h for 3 s, or 5 s with nothing within 150 cm out of R (the user's numbers) (in R it then only hides, and comes back when something is near). Without R (a jam, a car close ahead) it does not show.
- **Lead-car helper 0.11.8:** while the radar is on it reads the distances all the time (ParkDistanceInformation 0x3532 group 2: front 0x8003, rear 0x8004; FASuS 0xb50e group 1: left 0x8022, right 0x8023) and sends them to the app; the car keeps them from the app itself. Cluster Redline asks for 0.11.8.
- The radar screen shows the sensors' values now (front / rear / left / right, cm; - for none).
- HUD position / size → HUD features: the 17 parts in two rows (9 a row).
- To check on the car: that the left and right halves are not swapped (one corner near a wall), and the sides' order (1 the front end).
- Test: `pdc-radar`.

## Cluster Redline 1.4.44 (CPU check after 1.4.19-1.4.43)

The user: many updates since; check them and make it faster. Measured with the real worker loop (stub painters, 3 000 frames at 20 Hz on the host) and the HUD painters, against 1.4.18.

- **Fix: the settings were copied and checked again five times every frame** (the outputs, then each display's controller and its policy). With 517 settings (467 in 1.4.18) each copy and check took 0.1-0.2 ms, so the loop had grown from 1.6 ms (1.4.18) to **2.0 ms a frame**. Now:
  - settings already normalised are used as they are, not copied again (they are only read);
  - each display's settings with its four output values (mode, target, hiding Waze, on / off) are kept while nothing changes, instead of a new 500-key copy every frame.
  - Result: **0.33 ms a frame** (features off and on alike), about a sixth of before and lower than 1.4.18. A setting changed is still normalised in full the next frame.
- **Checked, unchanged:** the HUD layouts draw as in 1.4.18 (function totals within a few %); heap growth the same.
- **Fix: BC mode screens' summary showed "Clock" in English** (Korean: 애니메이션 / Clock): its auxiliary names used the kit's words, not the app's.
- Test: `settings-cpu`.

## Cluster Redline 1.4.43 · redline-lead 0.11.7 (finding the turn signal on other cars)

- **Another user's G60 5 Series: no HUD turn signals.** Its turn signal screen says the light module (`de.bmw.body.Light`) is offered to the app, but no value came on `StatusFunctionsIndicators` / `StatusFunctionsIndicators2`, the fields the user's G20 sends. That car seems to send the turn signal elsewhere.
- **0.11.7:** while the probe runs (QR log collection on), the helper also looks for it in the car's whole catalog:
  - the light module itself, by name;
  - any member named as a turn signal (indicator, blink, turn signal, direction indicator, hazard).
- Those are subscribed first (a large interface only its matching members), read only. Every value that came goes into **probe.txt**, with the different ones counted. Up to 32 interfaces and 160 subscriptions now.
- To find it: QR log collection on, the left and the right turn signal on and off a few times, then send probe.txt and services.txt. 1.4.43 asks for the helper 0.11.7 so it comes with the app (test: redline-explore).

## Cluster Redline 1.4.42 · redline-lead 0.11.6 (the side distances recorded, for the cut-in warnings)

- **The user: the side distances, now readable, could make the cut-in and pedestrian / cyclist warnings more accurate.** They are the parking ultrasonic sensors' side protection (FASuS `statusDistanceSideProtectionLeft` / `Right`): short range (about 1–1.5 m) and probably only at low speed. So first a value check: when do they come while driving, and do they see a car cutting in before the camera does?
- **Helper 0.11.6:** the probe reads them. Their numbers come from the car's catalog as found on the user's car (0x8022 / 0x8023, event group 1), since the apps' FASuS descriptions do not have them. A description that has them still wins.
- **App 1.4.42:**
  - Each frame of the warning recording carries them: `sp: [left, right]`, 6 sectors each as sent, beside the speed `v`.
  - The QR log screen's 주차 센서 루트 line shows them as left / right (253 / 254 as `-`).
- 1.4.42 asks for the helper 0.11.6, so it comes with the app.
- To check: with the warning recording on, drive in slow traffic. If a car cuts in, press **Save a miss** (tests: park-distance).

## Cluster Redline 1.4.41 (alert sounds; Lane lines holds the headway and the cut-in warnings)

- **Alert sounds** (Basic → HUD lamps → Alert sounds). Each warning has a sound with **On / Off / Listen**, using the car's own chimes chosen by the user:

  | Warning | Sound |
  |---|---|
  | Pedestrian / cyclist | ASILAGONG (0) |
  | Cut-in | ETC_FAILURE_2 (6) |
  | Green light Go | POC (12) |
  | Lead car moving off | POC (12) |
  | Blind spot (red) | 29 |
  | Door open while driving | HAD_AVAILABLE (42) |
  | Over the lane line (red) | FBS_M (55) |
  | Headway | 2 |

  - Each sounds once as its warning starts. The door one sounds every 5 s while driving (3 km/h and more) with a door open.
  - The headway one sounds under a 0.5 s time gap while closing in (1 km/h and more), a little stricter than its red (1.0 s at 5 km/h and more).
  - The blind spot one goes with its red picture (a car there and the turn signal towards it, or the mirror flashing).
  - At most one sound every 1.5 s. One held back plays when the gap is over, while its warning lasts. A sound comes only with its warning on.
  - All are off by default. Their sounds are fixed (no − / +). The door and headway rows say when they sound.
- **Lane lines holds more** (the user: too many items in HUD lamps).
  - The lead-car headway (Off / Simple / Detailed, and Headway settings for its own screen) and the cut-in and pedestrian warnings (On / Off) are set inside Lane lines. HUD lamps no longer lists them.
  - Its last row is **Lane line warning: Off / 1 cm / 5 cm / 10 cm**: the amber when that close to a line (5 cm by default). Saved settings carry over: low → 5, normal (15 cm) → 10. The red over the line comes whatever it is.
- Tests: alert-sounds, lanes-headway, gong.

## Cluster Redline 1.4.40 (sounds with the greetings)

- **The user: the gong player plays.** The welcome and the goodbye each get one of the car's own sounds, as the user laid it out. **Basic → Settings per driver → Greeting sounds** shows:
  - **Welcome greeting sound**: On / Off;
  - its sound: − / + through the car's sounds, shown by name (e.g. SAMPLE_GONG (16)), and **Listen**;
  - **Goodbye sound**: On / Off;
  - its sound, the same way.
- Each sound plays once as the greeting or the goodbye shows, also while driving off (it is the car's own chime). At most one comes every 1.5 s. Both are off by default; the sound starts at SAMPLE_GONG.
- Listen plays the sound through the sound test (standing still). Sound test, with the car's list and requestGong's description, is now on this screen.
- The same sounds can come with other alerts (the moving-off ones) next (test: gong).

## Cluster Redline 1.4.39 (the sound test sends what the gong player takes)

- **From the user's photo (1.4.38).** requestGong takes `location`, `identifier` and `handle` (UInt8), `duration` (an enum: SINGLE / INTERMITTENT), `type` and `distance…`. `type` is the sound, an enum of about 55: ASILAGONG 0, CWA 1, ETC_SUCCESS 3, SAMPLE_GONG 16, GEN 27, SAMPLE_PDC 33, ACT 35 and so on.
- The car answered **"duration: Not a string"**: an enum is sent by its name, not its number.
- Now enums go by name, and the sound is the enum named type, gong, sound or sample. Numbers are 0; the other enums take their lowest value (duration SINGLE).
- − / + step through the sounds the car lists, shown with the name (e.g. "번호 16 · SAMPLE_GONG"). From the last they go round to the first (test: gong).

## Cluster Redline 1.4.38 (the sound test: played when parked, all of it shown)

- **From the user's photo (1.4.37):**
  - The car offers the gong player to the app.
  - The sound list comes (`{"listSampleNames":[{"sample":"SET1", …`).
  - requestGong's description starts `{"id":3,"schema":{"t":"Struct","e":[{"n":"location", …`.
- **Fixed: Play said "refused: only standing still" when parked.** Parked, the app does not read the speed, and 1.4.37 also refused when the speed was unknown. Now it refuses only while the speed says moving.
- requestGong's description and the sound list are shown whole, over several lines (1.4.37 cut them at one line).
- A text member of requestGong whose name has sample / set / name in it gets the first sample set's name from the list (e.g. SET1). Its `schema` part is read first (test: gong).

## Cluster Redline 1.4.37 (a sound test: the car's gong player)

- **The user: a sound with the welcome greeting.** Playing a sound file of our own has no safe way to the car's speakers yet (no aplay or ffmpeg on the unit; the car's audio routing is not touched). The car's service list does have its **gong player** (`de.bmw.infotainment.gp.gongplayer.IGPCommand`, 0xb028): getAllSampleSets, requestGong, stopGong.
- Whether the app is allowed it, which sounds there are and what requestGong takes are not known yet. So this version only adds a test: **Basic → Settings per driver → Sound test**. It shows:
  - the gong player's state (not in the software, an error, offered or not);
  - its methods, and requestGong's description from the app's own interface config;
  - the sound list as the car sends it (asked at start and with **List again**);
  - a number (− / +) and **Play**: one gong, only standing still (under 1 km/h, a known speed). The number goes into requestGong's id-like member; the others are left at their first or zero value;
  - what was sent and what came back.
- Declared optional: a car without it builds and runs as before. The Store templates carry the interface (`tools/store-template-signals.py`).
- Once a sound plays, it can come with the greeting (test: gong).

## Cluster Redline 1.4.36 · redline-lead 0.11.5 (the side distances looked for first)

- **From the user's probe.txt (0.11.3, a drive past pillars):**
  - The park distance is in cm. The rear went 100 → 90 → 122 → 129 → 133.
  - 253 is nothing in range, 254 is presumably while starting.
  - Sector 4 is the middle: the left and right halves' 4 read the same 122. Sector 1 is the corner.
- The catalog had 29 parking interfaces. The likely side ones came after the first 16 by name, so they were not subscribed:
  - FASuS (0xb50e, which the ACC reading already gets as root): `statusDistanceSideProtectionLeft` / `Right`, `objectDataSideDriver` / `Passenger`, `statusPDCDistanceFront2` / `Rear2`;
  - ParkingObjects (0x3014): `objectDataSideDriver` / `Passenger`.
- 0.11.5 subscribes the side members of every match first, then the rest (of a large interface only its matching members), up to 24 interfaces and 128 subscriptions.
- "uss" is no longer a match: it took the login (USSO) and the speech control.
- 1.4.36 asks for the helper 0.11.5, so it comes with the app (tests: redline-explore, store).

## Cluster Redline 1.4.35 (the lead-car helper 0.11.4 comes with the app)

- **The user: the helper did not update with the app; it had to be updated on its own.** The Store updates a component with the app only when the installed one is older than what the app asks for. The helper went to 0.11.3 and 0.11.4, but Cluster Redline still asked for 0.11.2, so the Store left it.
- Both Cluster Redline entries (Korean, English) now ask for redline-lead **0.11.4**, so installing or updating the app brings the helper along. From now on the app's requirement goes up with each helper release it needs (test: store).

## Cluster Redline 1.4.34 · redline-lead 0.11.4 (HUD · give way to ACC on another car)

- **Fixed (a user's car; HUD · give way to ACC hid the HUD parts with the ACC off).** That car sends the ACC display's bytes as `00 40 00` with the ACC off and `13 40 80` with it on. The second byte is set with the ACC off too, and the helper counted any byte not 0 as on, so the ACC looked on all the time.
- The user's own car sends `00 00 00` off and `13 00 20` on. Now only the first and the third byte count (displayXCC's first byte, the active function), which reads both cars right.
- The helper 0.11.4 decodes it so. The app reads the bytes itself too, so it is right with an older helper (tests: acc-yield, acc-raw).

## redline-lead 0.11.3 (finding the side distances)

- **The user's probe.txt (R gear, PDC beeping):** the park distance came, rear and front, 8 sectors each (e.g. rear `88 253 123 119 | 253 123 123 119`; 253 presumably nothing in range).
- The sides did not come. `PDCFunctions` (0x300e), where the apps' catalog puts `distanceNotificationFlankProtectionLeft` / `Right`, is not offered on any instance, yet the car's own PDC shows side alarms. So the side values reach the head unit some other way.
- 0.11.3 searches the car's whole interface catalog (`/etc/oap/someip/someip-interfaces.json`) and the apps' descriptions while the probe runs. It looks for parking interfaces: a name, or a member's name, with park / PDC / flank / obstacle / ultrasonic / sonar / surround / XView / side protection in it.
- It subscribes their events and fields on the instances described. Read only: nothing is sent to the car.
- **probe.txt** gets two new sections:
  - each interface found, its members' numbers, and whether it is offered;
  - every value that came, with how often each different value came.
- The app is unchanged (test: redline-explore).

## Cluster Redline 1.4.33 (the weather badge's temperature)

- **Fixed (the user): the HUD weather badge showed no outside temperature** unless a HUD or cluster face showed it as well.
  - 1.4.32 asked for the temperature after the app had already chosen what to subscribe, so it was never subscribed for the badge alone.
  - It is now asked where the subscriptions are chosen (test: weather-hud).

## Cluster Redline 1.4.32 (the HUD weather badge)

- **HUD features → Weather** (the user: the weather as a feature, only a small box): Off (default) / Always / When it changes.
- A small box on the HUD shows the car's weather recognition and the outside temperature: an icon, the weather (clear, rain, snow, fog, glare; rain and snow with their intensity) and the temperature.
- When it changes: only for 8 s when it turns to rain, snow, fog or glare ("비 시작" / "Rain starts", a coloured frame). The same look shows for that moment with Always too.
- A weather counts once it has held 3 s, so a moment's glare at a tunnel's end is not taken. Nothing shows when no value came for 15 s or the camera says unknown.
- It comes from the lead-car helper (0.11.2), as root: the car does not give it to the app. The app's own value is taken too if a car does.
- Right of the traffic light by default, with its own Position / size in HUD features. Hidden like the other HUD parts while the stock ACC shows over it.
- The Weather screen shows what the camera says now (test: weather-hud).

## Cluster Redline 1.4.31 (the park distance's event group fixed; the weather read) · redline-lead 0.11.2

- **From the user's probe.txt (R gear, PDC beeping):**
  - The car offers the park distance (0x3532) to root on instance 1.
  - It never came because the helper asked for it in the wrong event group. The car's descriptions give the group as `"event": {"id": 32772, "groups": [2]}`. The helper did not know "groups" and took the id's low part instead: 4 for the rear, 3 for the front, where both are in 2.
  - The weather got 1 that way too, which happened to be right.
  - 0.11.2 reads "groups".
- **PDCFunctions (0x300e)** (whether PDC is on, the sides) is not offered to root on any instance on that car. It is still asked for.
- **The values decoded** on the QR log screen, by the layouts in the car's descriptions:
  - front and rear: 8 gaps to a barrier, sectors 1-4 left half and 1-4 right half (255 = none, shown as -);
  - the sides: 6 each;
  - the weather recognition: the sight range, the weather (rain, snow, fog, glare, clear) and its intensity. The user's `ff 04 00` reads clear, sight unknown, intensity 0.
- The gaps' unit is read from the next drive (test: park-distance).

## Cluster Redline 1.4.30 (why the park distance does not come) · redline-lead 0.11.1

- **From the user's car (1.4.29):** the weather recognition comes as root (400 values, `ff 04 00`), so the helper's probe works. The park distance does not come, with PDC on and beeping while reversing; the app is refused it too.
- **probe.txt** on the QR page (and in "모두 받기") says why. It lists:
  - the subscriptions made and whether the car offers each service on that instance;
  - every event that came, also ones not asked for;
  - redline-someip's lines;
  - the car's own descriptions of the three interfaces.
- The helper also asks for the services **on any instance**. A park distance service offered on an instance other than 1 is then subscribed there.
- The QR log screen's 주차 센서 루트 line shows, for each service, whether the car offers it to root (test: park-distance).

## Cluster Redline 1.4.29 (the park distance, read to see what it sends) · redline-lead 0.11.0

- **The user: a parking radar on the HUD while reversing, the near side shown.** The car's service list has the park distance: `RearDistanceNotificationPDC2` and `FrontDistanceNotificationPDC2` of `de.bmw.dass.ParkDistanceInformation` (0x3532), the sides, left and right (`distanceNotificationFlankProtectionLeft` / `Right`, the user: the left and right too), and whether PDC is on (`statusFunctionActivePDC`), both of `de.bmw.dass.parking.PDCFunctions` (0x300e).
- What they carry is not known yet, so this version only reads them, two ways (as the driving assistant's data needed):
  - **The app** subscribes them (optional, park-distance.js). QR log collection has a new line, **주차 센서**: not in the software, a subscription error, nothing yet (offered or not), or the rear, front, left, right and PDC values as received. A second line shows the helper's front, left, right and PDC values.
  - **The lead-car helper 0.11.0** reads the same fields and the weather recognition as root (probe.js), while QR log collection or the warning recording is on. Their numbers come from the car's own interface descriptions. Read only. The QR log lines show what it got after **루트:** (the bytes, or not found / nothing yet / not offered).
  - Each frame of the warning recording carries both (`pd: [subscription, rear, front, left, right, PDC on, helper, rear hex, front hex, left hex, right hex, PDC on hex, weather hex]`).
- To read them: the warning recording on, reverse slowly towards a wall (and pass close by a wall or pillar on each side), then **Save a miss** and send road-alerts.log by QR. The radar is drawn from those values in a later version.
- The Store templates carry the two interfaces (`tools/store-template-signals.py`, only their manifest.json).

## Cluster Redline 1.4.28 (the car's weather recognition, read to see what it sends)

- **The user: weather from what the head unit already has.** The car's service list (QR log collection → services.txt) has no weather forecast for apps. It has the car's own weather recognition: `RecognitionWeather` of `de.bmw.environmentalmodel.environmentalconditions.Weather` (0xD028), presumably rain / snow / fog seen by the car's camera and sensors.
- What it carries is not known yet, so this version only reads it:
  - **QR log collection** has a new line, **날씨 인식**. It shows either that it is not in the car's software, a subscription error with its text, nothing yet (with whether the car offers it), or the value as received with how many different values came.
  - Each frame of the warning recording carries it (`wx: [state, received, value]`).
- It is optional: a car without it builds and runs as before. With the values from a dry and a rainy drive, a HUD alert or a weather readout can follow (test: weather-raw).
- The Store templates (store/runtime, Korean and English) carry the new interface. The only change to app.json since they were made is this interface, so `tools/store-template-signals.py` (new) adds it to their manifest.json without an SDK build, refusing when anything else changed (position, store tests: the Store build).

## Cluster Redline 1.4.27 (fewer wrong cut-in and pedestrian warnings)

- **From the user's recorded warnings (2026-12-01; 4 cut-ins, 6 pedestrians, the warning recording's frames replayed).**
- **Cut-in: no longer for our own lane change or turn.**
  - In two, the other cars all moved sideways the same way at the same time.
  - In one, the nearest lane line jumped from 2.3 to 5.1 m just before (we changed lanes).
  - In one, the lines were steep (-8°) and then gone.
  - A cut-in now needs a lane line seen in the last 2 s. It is not taken while the other cars' median sideways speed goes the same way (0.3 m/s and more), nor for 2 s after a line near us was steep (5° and more), moved 0.8 m within a second or was crossed.
- **Pedestrian / cyclist: fewer wrong warnings.**
  - The time to reach it now comes from the speed we close on it; one going along ahead of us is not in our path.
  - It must be within 2.2 m to the side (3.0 before; people on the road's edge warned).
  - One leaving our path (outward at 0.5 m/s and more, not back in it by then) is not warned.
- **On those recordings:** 12 warnings become 1, a pedestrian 21 m ahead inside our lane. Also gone: something crossing 15 m ahead at about 6 m/s, too fast for a pedestrian, whose closing speed was low.
- The synthetic real cut-in (the others steady) still warns. The 2026-11-27 / 28 recordings are not kept here and could not be replayed again (test: road-alerts).
- **The recordings are kept now** (the user: keep them, even if the car does not): `tests/cluster_redline/fixtures/road-scenes` holds each clip's frames (speed, the camera's objects and lane lines; no position) with a label (a real warning, a wrong one, saved by hand). The new road-scenes test replays every scene on each change of the rules: 18 so far, all as labelled with 1.4.27 (8 fail with 1.4.26's rules). `tools/road-scenes-add.py` adds a new log (test: road-scenes).

## Cluster Redline 1.4.26 (a larger left-turn arrow)

- **HUD traffic light: the left-turn arrow larger** (the user: it works on the car; the arrow a little larger). The arrow lamp is now larger than the other three (13.5 against 10.5), and the arrow fills more of it (head and shaft about a quarter larger and thicker).

## Cluster Redline 1.4.25 (the Compass shows its heading)

- **Fixed (the user's bug): the Compass showed `--` while driving.** 1.4.24's QR log showed the position fine (about 5 a second, all valid) and the heading computed and steady (119° → 115° → 112°, 313° → 298° in a turn).
  - The heading never reached the picture. The worker set it after drawing the frame, and the readouts rebuilt at the next frame's start dropped it. The layout editor's sample heading was lost the same way.
  - It is now handed over before the frame is drawn.
  - The test checked the heading after the frame. Since the outputs share that object it looked fine; it now records what the frame was drawn with, and fails on 1.4.24 (test: compass).

## Cluster Redline 1.4.24 (the Compass's position source in the QR log)

- **The user: the Compass shows `--` while driving.** The app side was checked: the helper connection and its commands work on the car (the ACC's bytes come by the same connection and command). What is left is the position itself, and the warning recording wrote no position by design.
- Now each frame of road-alerts.log (QR log collection → Warning recording, Save a miss) carries the Compass's source while the layout is up, **without any position**: `cmp: [helper, position service, offered, received, map valid, map bytes, raw valid, raw fix, taken, invalid, none, last step m, heading]`.
- One drive with the Compass and Save a miss tells whether the car sends no position, an invalid one, or one the compass should have taken (test: compass).

## Cluster Redline 1.4.23 (the left-turn arrow on the HUD traffic light)

- **The HUD traffic light shows the left-turn arrow** (the user's drives, 2026-12-01, recorded with 1.4.21's values). The front camera's arrow came as **1** with red + the green left arrow (standing, then moving off left) and with green + the left arrow, **0** with the plain green while waiting to turn left, and **4** only for a moment from another lane's light.
  - Arrow 1, held 0.3 s, now draws the light as the Korean four-lamp light (red, yellow, ←, green), the arrow lamp lit green; it is held 1.5 s like the colour, as the junction's other lights come in between.
  - Three lamps as before otherwise, and on cars whose camera sends 0 only (a G20 did).
  - The 4 and the direction values are not used yet; still recorded.
  - The arrow stays with a listed light's distance and with the green light alert off. The Traffic light screen says so (test: light-left).

(the turn signal's value shown, to find it on other bodies)

- **The user: the HUD turn signals show on no other body.** The turn signal screen (Basic → HUD lamps → HUD turn signals) now says what the car's light module (de.bmw.body.Light, StatusFunctionsIndicators) gives, to tell why on such a car:
  - not in the car's software;
  - a subscription error, with its text;
  - nothing received yet, with whether the car offers the service;
  - or the value as received (**값 {control:…, active:…}**, other field names as they come), with the direction read from it.
- The lines moved to the left, clear of Back.
- The warning recording (QR log collection → Warning recording, Save a miss) writes the turn signal's value with each frame (`tn: [read, received, value]`) (test: turn-raw).

## Cluster Redline 1.4.21 (the traffic light's arrow values, to find out whether turn arrows can be read)

- **The user: can left / right turn arrows be read?** The front camera's traffic light carries an arrow and a direction besides the colour; a G20 in Korea sent arrow 0 only, so 1.4.1 shows the colour alone. Now the values are shown and recorded to find out on more cars and junctions:
  - **Traffic light screen** (Basic → HUD lamps → Traffic light): a new line **카메라 값(화살표/방향)**: the pair now, and every pair seen since the app started with how often (a moment's arrow is kept).
  - **QR log collection → Warning recording**: each frame of road-alerts.log now carries the camera's light (`tl: [id, arrow, direction, colour, status]`) and the ACC's bytes (`acc`). It also records with the traffic light alone (the lane lines off). At a junction with a turn arrow lit, **Save a miss** writes the last 20 s; then download it by QR.
- Correction to 1.4.18: the ACC's bytes were on the screens but not in any QR log file; they are in road-alerts.log now (test: light-raw).

(a Compass layout; our car's turn signal in the lane picture)

- **New layout: Compass** (the user; cluster and HUD, 25 and 21 designs). A heading tape across the top as on a fighter's HUD (north in red, the compass points every 45°, a number every 15°, fading towards the ends), the heading under an orange pointer in a box (`245° 남서` / `245° SW`) and the four readouts under it. No rpm or shift alert. Position / size has the tape, the heading and each readout as elements of their own.
  - The heading is the GPS track: from the car's map-matched position that the lead-car helper (redline-lead) already sends for the speed cameras and traffic lights, asked for only while the layout is up (no helper update). Known once the car has moved about 12 m (`--` before); the last one dimmed while the car stands; dropped after 30 minutes. The layout editor's preview shows a sample heading before the car has moved.
  - Korean: the compass points as 북, 북동, 동 … (English N, NE, E …) (test: compass).

- **HUD lane picture: our car shows its turn signal** (the user). With the turn signal on, the car's rear lamp on that side flashes amber, with a glow out past the car's side so it reads at the HUD's size; both lamps with the hazards. It flashes with the car's own flasher (the HUD turn signals' timing) and is drawn again only on each flash. Needs the turn signal input (HUD lamps → turn signals: 깜빡이 신호 received) (test: lane-turn).

## Cluster Redline 1.4.19 (the greeting and the goodbye at the lights)

- **The user's report: the greeting came again moving off after a long red light, and now and then a goodbye at the lights.** A restart after the engine stopped counts as auto start-stop for **10 minutes** now (was 3): moving off after a long wait at the lights is not greeted. A door opened while the engine was off still makes the next start a greeting, and a stop of 1 to 10 minutes is noted on the Settings per driver screen ("인사 건너뜀(10분 내 재시동)").
- **The goodbye only when the gear is P within 2 s of the engine stopping** (was 5 s): switched off in P, or D → P right after. A stop at the lights with the selector moved to P later is not a goodbye (test: driver-greeting).

(the ACC's value shown, to find why it reads on with the ACC off)

- **A user's report: with HUD · give way to ACC on, HUD pictures disappeared though the ACC was off.** The ACC counts as shown when any of the three bytes read from the car (FASuS displayXCC and the active function) is not 0. That was tried on one car only (00 00 00 off, 13 00 20 on); another car may send something else with the ACC off, and the parts over the stock ACC's area (headway, lane picture, traffic light, 0-100) are then hidden. The bytes are now shown beside ACC on / off: on **HUD · give way to ACC** (a new line, **지금 ACC**) and on the Cluster tab's **계기판 지금** line, and they go into the QR log. With the values from such a car (ACC off and on), the reading can be fixed for both. Until then, HUD · give way to ACC: Off keeps the pictures. Nothing else changes (test: acc-raw).

(larger words on the vehicle alert and the lane picture)

- **Vehicle alerts (HUD): the title ("Speed camera · Slow down") and the speed now about the size of the middle line** (the user: too small). The badge is wider (230 x 76 design, 460 x 150 at 100 %; at the default 50 % 230 x 75 on the HUD), the limit sign a little larger; its default place 50 px further right so it stays inside the HUD's view. A place set before keeps its offset.
- **Traffic light list: the whole country's public list** (the user fetched it through the Open API with tools/traffic-lights/get-traffic-lights.py; the file download stopped at 50 000 rows): 78 653 rows, 49 516 vehicle lights, **22 344 junctions** (13 403 before). Most regions grow (Daejeon / Chungcheong 2 723 → 8 180, Gyeonggi / Incheon 3 770 → 6 708); Seoul (1 564) and Jeju (none) are what their authorities registered.
- **Lane picture (HUD): its words much larger, close to the edges** (the user): the cut-in label shortened to 끼기 with its distance right under it, Pedestrian / Cyclist and the distance, the lead car's distance and closing speed, Moving off (about 1.6-2x).

## Cluster Redline 1.4.16 (QR log collection on port 18889; redline-lead 0.10.1)

- **QR log collection: the page moves to port 18889** (the user: the QR's 192.168.1.151 opened a page saying "Invalid link", the other addresses nothing). Another app on the car answered on 18885, so the helper's page never opened there and services.txt could not be fetched. The lead-car helper (**0.10.1**) now listens on **18889**; the QR, the address under it and the note say :18889. Only the address on the phone's own network opens (the others are the car's internal networks).
- Cluster Redline asks for redline-lead 0.10.1 (the Store updates it with the app).

## Cluster Redline 1.4.15 (Width / Height for the HUD features)

- **HUD features: Whole size / Width / Height** (the user), as for the layouts: turn signals, blind spot signs, door-open warning, lead-car headway (and its lane picture), traffic light, 0-100 screen, stock ACC area, navigation direction / text / lanes and the vehicle alerts. Size (ticked Whole size) works as before; Width or Height stretches the feature round its middle, 70-145 %, the two at most 30 % apart. The feature is still drawn at its whole-size shape and its layer stretches it, so nothing is redrawn smaller or cut. A press that does nothing says why in red (as 1.4.13). The turn arrows share one stretch (both sides), so do the blind spot signs.
- **QR log collection: the address can't be missed** (the user's phone opened another app's page, "Invalid link", and got no services.txt). Under the QR: the address large with its port **:18885** marked, which network it is on (car hotspot or the interface), a note that a page without :18885 in the address bar is another app's ("Invalid link"), and the direct services.txt address to type in.
- (1.4.14 was not released: its changes come with this one.)

## Cluster Redline 1.4.14 (bolder and larger letters: six cluster layouts bolder, every HUD layout 5 % larger, 14 layouts with less room and larger text, Sport HUD much larger)

- **Cluster: bolder letters** (the user) on Hexagon, Classic dial, Luxury arc, Analog needle, Mode ribbon and Sport dial: each text drawn in the bold face, twice a little apart (the figures keep their own face).
- **HUD: every layout's letters bolder and 5 % larger** (the default design with its readouts, and every Redline layout).
- **Sport HUD layout: much larger letters** (the user: far too small; the look may change): the scale figures, the gear, the rpm, the drive mode and the readouts (labels and values) larger and re-spaced; RPM ×1000 above the bar's right end.
- **Room used, letters larger, on 14 layouts** (the user's list), the cluster and the HUD:
  - Calm clock: the date and the readouts larger and nearer; the rpm bar, the gear, the speed and the drive mode larger.
  - Classic dial: the gauge tubes right beside the clock, their words on the outer side.
  - Hexagon: the readout boxes nearer and taller, their letters larger; the rpm and the scale's 0-7 larger.
  - Luxury arc: the scale, the rpm, the gear, the drive mode and the readouts much larger.
  - Analog needle: the readouts nearer the dial and larger.
  - Mode ribbon: the gear, the drive mode and the readouts larger, less room round them.
  - G-force + RPM rings: the readouts larger, in the middle between the two circles.
  - M shift lights: the readouts on the gear's line, left and right of it, twice as large.
  - Retro VU meters: the row under the meters larger and nearer them.
  - Dial (E60 M5): the readouts nearer the dial and about 40 % larger.
  - G-G trail: the picture larger; G now, the rpm larger; this drive's highest G as three larger lines under the gear.
  - Sport dial: the readouts' labels and values much larger.
  - Tyres & trip: the temperatures and pressures 10 % larger; the readouts higher and larger.
  - Navigation focus: the rpm ring, its number and "rpm" larger; the gear and the speed nearer the middle and larger.
  - On the HUD the layouts' own enlargement of the readouts is smaller to match (M shift lights, Analog needle, rings, ribbon, Hexagon).
- An element's measured size is kept apart for the HUD and the cluster, so the HUD's larger letters are not cut at an element's edge (G-G trail's peaks were).

## Cluster Redline 1.4.13 (sizes up to 200 % with the reason when they stop, Width / Height on Redline elements, larger text on five layouts, no cluster ACC row)

- **Position / size: 50-200 %** (was 50-150 %), on the HUD and the cluster; a part that would leave the HUD still stops growing.
- **Width / Height on the Redline layouts' elements** (the user: the HUD had only one Size), as on the default design: Whole size (ticked by default), Width or Height, at most 30 % apart. An element's height is its own now (it followed its width); places stretch, round dials and letters keep their shape. Whole layout still sizes as one.
- **Fixed (the user's bug): a part grown in Position / size moved left or right** (HUD Animation, also in a drive mode's own screen). Checked on every layout and element of the HUD and the cluster: a part that could only grow by being pushed aside at the screen's edge now stops growing instead; one part alone grows in place (no offset written).
- **Position / size says why nothing happened** (the user): pressing Size or Move with no change shows the reason in red at the bottom for 4 s: largest 200 % / smallest 50 % (width and height at most 30 % apart), it would go outside the HUD, it is at the edge of the screen (move it inwards first), or the layout is as large as the screen allows (test: adjust-notes).
- **Cluster · yield to cruise control removed** (the user: the cluster cannot give way to ACC; with ACC on the car shows its Assist view there). The cluster never gives way to ACC now, whatever the old setting said; the Cluster tab says so in yellow. HUD · give way to ACC stays.
- **Larger text** (the user: too small to read), on the HUD and the cluster:
  - Calm clock: the gear, the speed, the drive mode, the date and the readouts.
  - Navigation focus: the rpm ring, the guidance and the speed / gear drawn closer to the middle and larger.
  - Retro VU meters: the scale, the readout and the gear / drive mode / clock row under the meters.
  - Animation: the readouts, the G figure and GEAR.
  - G-G trail: the picture larger, the gear larger and beside it, the peaks, scale, rpm and speed larger; **G now is an element of its own** (moved and sized apart in Position / size).

## Cluster Redline 1.4.12 (changes made in BC mode stay with the BC page)

- **Fixed (the user's bug, from 1.4.11): screen changes made in BC mode were gone after Sport and Comfort again.** 1.4.11 puts the common screen back when BC mode ends, and that also took what had just been changed.
  - A BC page being set up (BC mode screens → Set screen) when the drive mode leaves BC mode is finished and saved for that page first.
  - A screen changed by hand in BC mode (Change design, auxiliary values, Position / size) is kept for the BC page in step, so it comes back with that page. A page set to No change or Waze map is left as it is.
  - Sport still shows the common screen (test: bc-keep-page).

## Cluster Redline 1.4.11 (BC mode no longer overwrites the common screen; ACC and the car's Assist view; 0-100 screen under BC mode screens)

- **Found (the user's car, photos):** with ACC on, the car turns the cluster's centre to its own Assist view (the road, the car ahead, ours). Redline keeps its place (the map slot) but that place is not shown, so "Do not yield" looked as if it did not work. Nothing in the app can stop it; the car's own cluster settings can (keep the centre on the map).
  - **Cluster · yield to cruise control** says so under its options.
  - **Cluster now** says "Redline shown (not seen if the car turned to its Assist view)" while the ACC shows.
- **Fixed (the user's bug): after Comfort with BC mode, Sport no longer showed its common screen** (HUD: Jam top alert set in All modes; the cluster too). A BC page's screen was set on the display's common screen and stayed when BC mode ended. Now the common screen (design, auxiliary values, alert style, element places, each design's saved places) is kept as a display goes into BC mode and put back as it leaves; also after a restart in BC mode (test: bc-common).
  - A common screen already overwritten before 1.4.11 cannot be put back: choose it once more in Sport.
- **0-100 screen** is now under **BC mode screens** on the HUD display setting tab (the user; it was the first row).

## Cluster Redline 1.4.10 (Position / size: an element tapped is the one that sizes and moves)

- **Fixed (the user's bug): HUD Animation layout, Position / size, Drive mode tapped: Size did not grow it, it moved.** On a Redline layout Whole layout is selected when the screen opens, and an element tapped was added to it (2 selected). Size then grew the whole layout about its centre, so every element shifted and the tapped one seemed to move rather than grow (and, at the HUD's edge, stopped while the setting kept counting); Move moved the tapped element twice as far as the rest. Now Whole layout and the layout's elements are never selected together: tapping an element selects it alone, tapping Whole layout selects it alone, and elements tapped after one another still select together. Every Redline layout, on the HUD and the cluster, on the common screen and in a drive mode's own screen. The default design's parts (RPM gauge, gear, …) select together as before (test: whole-layout-select).
- **Fixed: a drive mode's own screen leaked its element places and sizes into the common screen.** Done with a mode's own screen (Drive-mode display → This mode only · edit), the common screen's values were put back, but not those it had never had (a Redline element's place or size, kept only once changed): they stayed as set for the mode, so the other modes showed them too. They go back to their defaults now.
- **Fixed: a drive mode's own Animation screen had no picture** when the common screen's design was another one: the car's frames (and your GIFs) were made only for the common screen's design. They follow the drive mode's screen now.
## Cluster Redline 1.4.9 (Cluster now: why the cluster yields)

- **Cluster display setting tab: a live line "Cluster now"** (the user: "Do not yield" on the cruise row seemed not to work). It names the ACC state and what the cluster does now: Redline shown; giving way to ACC / navigation (this app); the car's stock display took the place (car); another app holds the display (e.g. Waze on cluster); stock display in this drive mode (setting). The worker's state now carries the ACC reading (acc: asked, helper, on), so a QR log shows it too. Nothing else changes.
- The tab's note moves below it, or gives its place to the navigation-yield state while that yield is on.

## Cluster Redline 1.4.8 (the HUD gives the stock ACC its place, where the user sets it)

- **HUD · give way to ACC, last on the HUD display setting tab** (under HUD · hide Waze; on by default). While the car's cruise control (ACC) shows, the HUD parts over the stock ACC's area are hidden (headway, lane picture, traffic light, 0-100), as in 1.4.1. A part moved off the area keeps showing.
- **Fixed (the user's bug): "Cluster · yield to cruise control: Do not yield" and the HUD still gave way.** Up to 1.4.7 the HUD's own ACC option (on by default, under Lead-car headway) dropped HUD · hide Waze while the ACC showed, so Waze came through on the HUD whatever the cluster row said. Now the cluster row alone decides the cluster, and the ACC never lets Waze through on the HUD (test: acc-yield-off).
- **Taken out: "Stock HUD uncovered with ACC"** (HUD lamps → Lead-car headway, 1.4.1-1.4.5). The user's bug: HUD · hide Waze only worked with it off. It is off for good and gone from the options; the ACC no longer pauses the Waze hiding.
- **The stock ACC's area set by the user:** that screen's **Stock ACC area · Position / size**, also in HUD position / size → HUD features.
  - Its default is 1.4.1's place: x 344, y 145, 112 x 155.
  - While it is placed (or in the menu's preview), a dashed outline marked ACC shows on the HUD, to line it up with the car's own ACC picture.

- **Next turn taken out** (the user: it never worked). The phones never sent the turn after the next one (Android Auto: one turn a reply; CarPlay: extra items without a distance), so the HUD's "Then 120 m" under the arrow never showed. Removed:
  - Navigation display → Next turn on HUD;
  - "· Next turn" in the row;
  - Next turn in HUD position / size → HUD features;
  - its painting;
  - reading the route's event list for it under BMW's own guidance.

## Cluster Redline 1.4.7 (the 0-100 screen on the HUD tab, yielding to navigation on the Cluster tab)

- **0-100 screen** is now the first row of the **HUD display setting** tab (it was under Basic settings → HUD lamps). The screen itself is unchanged.
- **Cluster · yield to navigation** (Korean: now **계기판 · 네비게이션에 양보**, was 클러스터 · …, as the tab and the ACC row say 계기판) is now on the **Cluster display setting** tab, under the yield to the cruise control (it was on the Nav display setting tab); its status line moved with it. Settings, favourites and behaviour are unchanged.
- **QR log collection** is now the last row of Basic settings (after HUD / Cluster position · size); its summary names the warning recording, and the received-turns recording only while it is on.
- Guides (KO/EN): a 0-100 section (5-4), the yield section moved to 6-5, the tab tables and troubleshooting.

## Cluster Redline 1.4.6 (Drive-mode display: clearer names)

- The Drive-mode display screen's choices are named for what they do (the user's wording): **Common** → **모든 모드 공통** (All modes: the screen of the Design and Position / size rows), **Set own** / **Own · edit** → **이 모드만 따로** / **이 모드 · 수정** (This mode only / This mode · edit). The column is **레드라인 디자인** (Redline design), and the note under it says that 모든 모드 공통 deletes a mode's own screen. The buttons are wider for the longer names. Nothing else changes.
- The guides' 5-0 (KO/EN) use the new names, with the note.

## Cluster Redline 1.4.5 (the default design inside the HUD's view)

(1.4.4, the ACC option moved to the HUD tab, was taken back before release: it stays in HUD lamps → Lead-car headway.)

- **Fix: the default design's top alert line was outside the HUD** (the user: Jam top alert line). The default design (Jam top line and circle) is drawn 30 px lower: from y 105 (was 75) to 273, inside the windscreen's view (y 100-380). A Y offset already set is kept on top of it. Redline layouts were already inside (1.4.3).

## Cluster Redline 1.4.3 (the HUD's visible area from the grid photo)

- **The windscreen's view measured with the HUD grid** (the user's photo, ID7): **x 119-681, y 100-380**, the middle of the 800 x 480 HUD picture. 1.4.2's area (x 194-752, y 164-444) was 76 / 64 px off: it came from a turn signal's offsets. HUD parts stay inside it and a larger size past it is not taken, as in 1.4.2.
- **Defaults placed in it:**
  - headway, lane picture, traffic light, turn signals and 0-100 back where they were before 1.4.2 (they fit);
  - door 19 px higher;
  - navigation 25 px higher and 13 px left: the direction and lane guidance left the right edge and bottom; the road name 8 px right, off the right turn signal;
  - vehicle alerts at the left middle (50 %).
  - The navigation's stored offsets stay as they are: the place they are measured from moved.
- **Redline layouts 5 px lower** (Standard's top was at y 95): all 18 drawn between y 99 and 225.

## Cluster Redline 1.4.2 (HUD parts kept to what the windscreen shows; ACC hiding taken out for now)

- **HUD parts stay inside what the windscreen shows** (the user's measurement on the car, ID7). The HUD picture is 800 x 480, but a part was cut beyond **x 194-752, y 164-444**.
  - Every HUD feature stops at that area's edge: turn signals, blind spot, door, headway and lane picture, 0-100, traffic light, navigation and vehicle alerts. It was the whole 800 x 480.
  - A larger size past it is not taken.
- **Defaults moved inside it:**
  - the headway, lane picture, traffic light and turn signals 14 px lower (the lane picture's top was cut);
  - the 0-100 screen from y 164;
  - vehicle alerts to the top right at 55 % (they started at x 25, outside);
  - the road name 10 px right (off the right turn signal).
- **Fix: the traffic light showed a small 0-100 screen** (1.4.1). Its layer loaded the 0-100 picture instead of the light, on the road and while being moved; it draws the light now.
- **New: HUD grid** (QR log collection → **HUD grid**): the whole HUD picture ruled every 50 px with its x and y written, while that screen is open. A photo of the windscreen shows where it cuts the picture off, to set the area above exactly. Back or leaving the screen ends it.
- **Fix: HUD lamps → Lane lines showed "Check required"** whatever it was set to; it shows On / Off.
- **Taken out for now: hiding HUD parts over the stock ACC** (1.4.1). The stock ACC's exact place is to be measured first. While the ACC shows, the stock HUD is still uncovered (Waze hiding paused; Lead-car headway → Stock HUD uncovered with ACC).

## Cluster Redline 1.4.1 (the HUD traffic light; the stock ACC given its place; redline-lead 0.10.0)

- **New: traffic light on the HUD** (HUD lamps → Traffic light, **on by default**), under the lead-car headway (moved in HUD position / size → HUD features).
  - **The colour the front camera sees:** a Korean three-lamp light, red, yellow or green, from the lead-car helper (**redline-lead 0.10.0**: TrafficLightRecognitionFrontCameraLegacy, read only).
    - The colour codes come from another developer's drives on a G20 in Korea: 0 red, 2 green, 3 yellow.
    - A new colour is taken once it has held 0.3 s, and the last one is kept 1.5 s (a junction's lights come in turn).
    - The car's camera does not report arrows, so none is shown.
  - **Green light alert** (on by default): stopped at a red light for 2 s or more, the light turns green, and the car has not moved off a second later: **Go** under the light, until it moves (5 km/h) or 6 s have passed.
  - **A light ahead from the public list** (공공데이터포털 전국신호등표준데이터) when the camera sees none: a grey light with the distance, from 300 m. Vehicle lights only, the heads at one junction as one place (13 403 places).
    - The portal's download stops at 50 000 rows: Gyeonggi, Gyeongbuk, Jeonbuk, Chungnam and others are in; Busan, Daegu, Incheon, Daejeon and Ulsan are not, and Seoul only in part.
- **The stock ACC given its place on the HUD** (Lead-car headway → **Give way to the stock ACC**, on by default). While the car's cruise control shows:
  - the HUD parts over the stock ACC's place (the middle, where the lane picture and the headway are by default) are hidden;
  - a part moved elsewhere keeps showing;
  - the stock HUD is no longer covered (the Waze hiding paused).
- **Fix: the Position / size menu's previews showed nothing** (a user's report, 1.3.109-1.4.0). The settings' normalisation dropped the preview marker's new form (no part, "~on" / "~all"); with either preview chosen, moving a part showed nothing either. Now on the HUD: Preview screens set shows the parts switched on, Preview all screens all of them (10 layers on the host's check).
- **Turn signals and blind spot signs centred** on the HUD, a little wider apart: beside the headway and the traffic light instead of over the headway's figures. A part already moved keeps its offset.

## Cluster Redline 1.4.0 (CPU check of 1.3.98-1.3.109; redline-lead 0.9.1)

1.4.0 gathers 1.3.98-1.3.109 (Position / size in Basic, the HUD layouts centred, fewer false warnings, the QR logs and the car's service list) with this check.

CPU and memory check of the changes since 1.3.97 (host, 2026-11-29). Measured with the real worker loop and painters, against 1.3.97.

- **Fix: the settings were normalised again two to four times every frame.**
  - Since 1.3.98, the outputs pass `hudExclusive` (hiding Waze on the HUD) to the controller. The controller did not recognise it as unchanged, so it normalised the whole settings twice per display.
  - The worker also normalised them every frame. It now does so only when a setting changed.
  - Result: the worker loop went from 2.0-2.3 ms to 1.3-1.4 ms a frame on the host, lower than 1.3.97's 1.5 ms.
- **HUD layouts** (1.3.107's common size): 15 of the 18 layouts draw 0.5-1.2 ms faster; the rest are about the same. Ramp, drawn 5 % larger, sends 1.3 KB a frame more.
- **Checked, unchanged:**
  - cut-in / pedestrian rules: 0.013 ms a frame at 16 Hz;
  - lane picture: 1.9 ms a redraw, as before;
  - warning recording: 25 s kept, about 1.2 MB;
  - new Position / size screens: 15-20 ms a draw, as the old ones;
  - a 40 000-frame run levels off at about 10 MB heap.
- **redline-lead 0.9.1:** the service list made for the phone is dropped when QR log collection closes. 3000 interface files took 0.2 s to list; memory came back afterwards.

## Cluster Redline 1.3.109 (every Position / size in one place)

- **Position / size moved to Basic.** Two new rows: **HUD position / size** and **Cluster position / size**. The old Position / size entries are gone: the HUD, cluster and navigation tabs' rows, and the turn signal, door, headway and 0-100 screens' buttons.
- **HUD position / size** has a preview at the top and two rows under it.
  - **Preview** has three buttons:
    - **Off:** a part shows only while you move it, as before.
    - **Preview screens set:** every feature switched on is drawn on the HUD at once, even with no route guidance or warning.
    - **Preview all screens:** every feature is drawn, including the ones switched off.
  - The preview ends by itself when the settings screen closes, without Back.
  - **HUD layout:** the chosen design's parts. The default design and the Redline layouts are edited in the same screen.
  - **HUD features:** turn signals, blind spot, door-open warning, lead-car headway and lane picture, 0-100 screen, and navigation (direction, road name, lane guidance, next turn, vehicle alerts), all in one screen. A feature switched off is dimmed but can still be moved.
- **Cluster position / size** has the same preview and **Cluster layout**. A BC page's last step opens the same Position / size screen.
- **M mark** on or off is now on the layout picker (HUD and cluster), no longer in Position / size.
- **One Size row for everything**, with **Whole size** (ticked by default: the shape kept) / **Width** / **Height** beside it for the default design's parts; − / + change what is ticked (width and height differ by 30 % at most). Redline layouts and HUD features have Size only (drawn to their shape). Whole size again each time a screen opens.
- **Sizes 50-150 %** for every part, 5 % a press. A size set before outside that range only moves back towards it.
- **Nothing grows past the HUD's edge** (the cluster's for the cluster): a larger size that would take the selected part, or the selected parts together (both turn signals, a group, All), past it is not taken. A part held at the edge can still be made smaller, or moved in first.

## Cluster Redline 1.3.108 (the car's service list on the QR page; redline-lead 0.9.0)

- **Car service list for finding new features** (QR log collection → `services.txt`, also in `redline-logs.tar.gz`). The lead-car helper (now **0.9.0**) reads, read only, every SOME/IP interface description the head unit keeps for its apps (`/var/opt/public/oap/oap_<n>/someipInterfaces/*.json`) and lists, one line per interface:
  - its name, service id and version, and which apps have it;
  - its events, fields and methods by name.
- Nothing is subscribed, asked of the car or written. It only reads plain files (no symlink followed), at most 2 MB each and 4000 files, and the list is made when asked (kept 1 minute).
- The QR screen shows the new line. The app needs helper 0.9.0 for it; the rest works with an older helper.

## Cluster Redline 1.3.107 (cut-in / pedestrian warnings and the turn arrow from the user's logs; HUD layouts centred; parts stay on the HUD)

- **Every Redline layout in the middle of the HUD, ready to use untouched.**
  - Each layout is now drawn the same height as Standard (about 124 px, at most 400 px wide).
  - Every layout's middle sits on Standard's line, which was tuned on the car.
  - Before, Shift, Logger, Rings, Hexagon, Arc and others sat lower, and their bottom reached past the HUD window.
  - Moves and sizes set in Position / size are added to the new default; Reset brings it back.
- **The lead car in the lane picture at our car's scale.** Right behind us it is a little smaller than our car (85 %), and it gets smaller as it gets further away. Before, a close lead car looked bigger than ours. A cut-in car in the warning picture uses the same scale.
- **Parts stay on the HUD.**
  - Navigation (direction, road name, lane guidance, next turn), vehicle alerts and the door picture now stop at the HUD's edge however far they are moved or enlarged. Before, they could leave the HUD entirely.
  - In Position / size, no move past the edge is stored for any HUD part (these, plus the turn signals, blind spot, headway and 0-100), so the first press back moves it.

- **Cut-in and pedestrian warnings, fewer false ones.** The user's road-alerts.log (2026-11-28) had 37 warnings: 24 cut-ins and 13 pedestrians/cyclists, most of them wrong. The rules now need:
  - **Cut-in:** the car moved in at least 0.5 m from where it drove beside us, and is now within 2.4 m of our axis. A car that was in our lane in the 3 s before it was beside us does not count: that is our lead weaving, or our own lane change. Sideways speeds are measured against the lane lines, so our own drift in the lane is not read as a car coming in. A car pulling away at up to 1.5 m/s still counts.
  - **Pedestrian / cyclist:** seen for at least 0.8 s (5 frames), within 3 m to the side, and moving sideways at most 4 m/s (a cyclist 8). Faster than that is the camera's noise.
  - **Result on the recorded data:** 24 cut-ins became about 11, nearly all real. 13 pedestrians became 3: a person crossing 16 m ahead and a cyclist in our lane. The 2026-11-27 real cut-in still warns.
  - **Fix:** a time of 0 was read as "never", so an object first seen at time 0 skipped its 3 s repeat wait.
- **The HUD turn arrow no longer flickers.** In the user's nav-probe.log (Android Auto), the arrow went away 45 times and came back within 3 s 38 times, mostly within 1 s, because the turn list was read empty for a moment while guidance went on. The last arrow now stays up to 3 s through such a gap. It still goes at once when:
  - guidance ends;
  - the provider changes;
  - the turn list is lost;
  - answers stop coming (the last one over 2 s old).

## Cluster Redline 1.3.106 (coolant and gearbox oil temperature readouts; moving-off alert speed; favourites keep the options added since)

- **New readouts: coolant temperature and gearbox oil temperature** (a user's request: oil, coolant and gearbox oil on their own). Both as text and as gauges (thermometers), and in the Redline layouts (`WATER`, `TRANS`; cold / hot tones: coolant under 60 / over 115 °C, gearbox oil under 50 / over 120 °C).
  - The coolant comes in the same field as the oil temperature (`statusEngineTemperature.temperatureEngineDrive`, as Live Data reads it).
  - The gearbox oil, as appsKOR's Warm-Up reads it (`gearbox-temp.js`): the gearbox unit (EGS, 0x18) **read only** through the kit's ReadOnlyDiag, `22 6000` (ZF 8HP) else `22 DA12` (taken once it moves), only while the readout shows and the engine runs, every 5 s; else the car's `BasicDataSet.valueTemperatureTransmissionOil`, once it moves (some cars leave it at one number). The signal is added at install where the car's catalog has it (`traffic-config.js`), so the Store template is unchanged.
  - The item picker has five a row now (14 items in three rows).
  - To see only the readouts: Position / size → choose the RPM gauge, gear, RPM value and M mark → Hide selected.
- **New: how soon the moving-off alert comes.** The headway screen's bottom row has a **Moving-off alert** button (출발 알림); each press goes to the next:
  - **Off** · **Faster** (the car ahead 1 m further, held 0.2 s) · **Quick** (1.5 m, 0.3 s: the 1.3.95 values, the default) · **Relaxed** (3 m, 0.5 s: as before 1.3.95).
  - Standing, the gap the camera measures moves 0.15 m at most (the user's clips of 2026-11-27), so Faster stays clear of it.
- **Favourites (and drivers' settings) keep the options added since they were made**: drive-mode display (HUD and cluster), BC follow, lane lines (on / off, lane colour, warning sensitivity), the 3D navigation icons, the next-turn box's place and size, the calm clock's tone, the greetings, My picture's GIFs and the moving-off alert. Checks, logs and the car's own state (Position check, nav-probe and log recording, the BC page in step) stay out.
- Tests: `lead-departure` (each speed in order, the default, off, no alert from the camera at rest; the setting's range; the favourite keys).
## Cluster Redline 1.3.105 (the 0-100 screen on the HUD)

- **New: 0-100 screen** (HUD lamps → **0-100 screen**, off by default), after the user's reference picture:
  - the **speed** large, slanted and glowing, km/h under it;
  - **ACCEL** with the longitudinal acceleration in g, over a bevelled bar (cyan into lime, 0-1 g);
  - **0–100** and its **time** large in cyan: counting while running, kept when done, green with **NEW BEST** for a new best; the best time small.
  - Its own **Position / size** (moved and sized like the lead-car headway); dark parts are see-through on the HUD glass.
- **The runs as a table** on the 0-100 screen's settings (right half, like a sheet): the **BEST** on top with its date and time, then **the last 10** newest first (date, time, run, and how far behind the best); **Clear the runs** (pressed twice) clears them and the best.
- **Timing**: from the moment the car leaves 1 km/h (standing still at least 0.5 s before) until 100 km/h, both moments interpolated between the speed samples; the clock runs between samples. Slowing down by 10 km/h (or over 30 s) drops the run. The best time is kept (shown on the screen and its settings row).
- The speed and the longitudinal acceleration are read only while the screen is on. A drive mode's screen or a BC page never moves it.
- Tests: `launch` (the timer, the read signals, the overlay, its place, the settings screen).

## Cluster Redline 1.3.104 (Calm clock easier to read)

- **The Calm clock layout's letters were too thin to read** (the user), on the HUD most of all: the time, the gear, the speed and the readouts' values were in the light face.
  - **The time**: the bold face, drawn a little apart a few times so it is thicker still (the user's pick of four samples).
  - **The gear, the speed and the readouts' values**: the bold face (thicker than that, small figures run together).
  - The date, the drive mode and the readouts' names were already bold. The cluster's Calm clock gets the same.

## Seats Easy Access 0.7.12 (◀ moves the seat and the backrest forward)

- **Fix: fore/aft arrows were reversed** (the user, with a photo). The seat picture faces left, but ◀ under "Fore / aft" sent Comfort's −1, which moved the seat back. ◀ now moves the seat forward and ▶ back.
- **Backrest arrows follow the same rule**: ◀ sent −1 like fore/aft. Comfort's +1 is forward (fore/aft, seen in the car), so ◀ now sends +1 (backrest forward, more upright) and ▶ −1 (reclines). Not yet checked in the car.
- Height, cushion and headrest (▼ / ▲) are unchanged: ▲ sends +1, the same "up / forward is +1" rule.
- Driver's and passenger's seat alike. 0.7.11 (fore/aft only) was not released.
- Test: `seats-screen` presses every arrow and checks the direction each one sends.

## Cluster Redline 1.3.103 (lead car cyan at the same speed; the lamps keep their place across drive modes)

- **Lead-car headway: cyan at the same speed** (the user). The colours now come only while closing in on the car ahead:
  - closing at **5 km/h or more**: red under 1.0 s, amber under 1.5 s;
  - closing at 2-5 km/h: amber under 1.0 s;
  - the same speed, pulling away, or the closing speed not known yet: **cyan**, however close.
- **Fix: Comfort → Sport → Comfort moved the lane picture** (the user; a favourite put it back). With the HUD in BC mode in Sport, the BC page's screen was written into the settings with every HUD place it had kept, the lead-car headway / lane picture's included, and nothing put them back.
  - A BC page's screen and a drive mode's own screen now carry only the design's own places. The HUD lamps (lead-car headway and lane lines, turn signals and blind spot, door, vehicle alerts) and the navigation parts (arrow, text, then, lanes) always keep the place set for them.
  - A place already moved this way stays until set again (or a favourite is loaded).
- Tests: `headway` (colours only while closing in), `lamp-places` (a BC page and a drive mode's screen leave the lamps' places alone).

## Cluster Redline 1.3.102 (lead-car colours calmer; QR log collection fixed; cut-in warnings eased)

- **Lead-car headway: red nearly all the time in town** (the user). It was red under a 1.0 s time gap, amber under 1.5 s; with the -2 m correction (1.3.91) a car followed at 1 s in town showed red.
  - **Red** now only under **0.6 s**, or under **1.0 s while closing in** at 5 km/h or more.
  - **Amber** under 1.0 s; cyan otherwise. The Lead-car headway screen says so.
- **QR log collection did not open** (the user). Since 1.3.100 the app sends its data folder and the helper checks it exactly; a path written another way (a trailing slash, a link) was refused, and the screen did not say so.
  - The helper (**0.8.1**) tidies the path and checks its real place (still only the two logs of an app's own data folder, never a symlink).
  - A refusal from the helper is shown on the QR log collection screen as it says it.
- **Cut-in warnings: hardly ever** (the user). Eased to the values that gave the same result on the 32 recorded scenes (replayed again: still the one real cut-in, nothing else): from **15 km/h** (was 20), beside us **0.6 s** (was 1 s), coming in at **0.3 m/s** and more (was 0.5). Easing further needs recorded misses: QR log collection → Warning recording on, and Save a miss when one is missed.
- Cluster Redline requires redline-lead 0.8.1.
- Tests: `headway` (the new colour steps), `road-alerts` (15 km/h).

## Cluster Redline 1.3.101 (the nav-probe log tells why the HUD arrow went away)

- The user saw the HUD's turn arrow go away and come back while guiding. nav-probe.log only had a line when a new turn came, so those moments left nothing.
- **Now each time the arrow goes away or comes back**, while Received turns recording is on (Basic settings → QR log collection), nav-probe.log gets one line `{"source": "arrow", "event": "hidden" | "shown", "why": ...}` with:
  - **why**: `guidance_inactive` / the guidance's own reason (guidance off or calculating), `provider_unknown`, `drive_mode` (not shown in this drive mode), `hud_view_not_a_turn` (the navigation's HUD view sent something other than a turn, such as traffic or lane content), `no_turn` (no turn read in time), `parts_hidden`.
  - the provider (BMW, CarPlay, Android Auto), the guidance state, the HUD view's read state and error, the content types its views sent, the route list's state, how old the last turn was, whether the phone guides.
- Received turns shows how many times the arrow went away since the app started.
- Tests: `nav-probe` (one line each while recording, counted either way).

## Cluster Redline 1.3.100 (cut-in and pedestrian / cyclist warnings on the lane picture; QR log collection)

- **New: cut-in and pedestrian / cyclist warnings** on the HUD lane picture, **on by default**. HUD lamps → **Cut-in and pedestrian warnings** (끼어들기·보행자 경고) turns them off. They show with the lane lines (from the lead-car helper's camera objects and lane lines).
- **Cut-in**:
  - A vehicle that drove beside us in the next lane for at least 1 s, now coming into our lane at 0.5-2.5 m/s, 3-35 m ahead, with us at 20 km/h or more.
  - Bends and our own lane change are allowed for: the lane's angle is taken off the sideways place, and nothing is judged for 2 s while a line is under our car.
  - Cars crossing at junctions and cars overtaking beside us do not warn.
- **Pedestrian / cyclist**: reached within 2.5 s (from 5 km/h), and in our path then or now (within 1.3 m of the car's axis).
- **Shown**: that road user at its place on the picture, lit amber (red once it is on our line, and always red for a pedestrian or cyclist), with an arrow towards our lane; "Cut-in" / "Pedestrian" / "Cyclist" and the distance in the top corner away from it. One object warns again only after 3 s; a warning stays up to 2.5 s.
- **Where the rules come from**: the user's 32 recorded scenes (1.3.89 scene clips, 2026-11-27, city driving), worked out in another session and checked here again: on those they warn once, at the one real cut-in (35 m ahead, about 1 s before the car reached the middle of our lane), and never otherwise. The earlier idea (warn when the car ahead changes to a nearer one) missed that cut-in: the camera had already taken the car as the one ahead while it was still in the next lane. Missed cases could not be checked (only one real cut-in was recorded).
- **New: QR log collection** (Basic settings, last row; 기본설정 → QR 로그 수집), for checking the warnings on the car:
  - **QR On / Off**: the lead-car helper (**0.8.0**) opens a read-only page for the phone with **both logs**: `nav-probe.log` (Received turns) and `road-alerts.log` (warnings), each on its own, or **both together** as `redline-logs.tar.gz`. (The Received turns screen's QR button opens this screen now.)
  - **Received turns recording** (nav-probe.log) is switched here now (moved from Navigation display → Received turns, which shows its state).
  - **Warning recording** (off by default): each cut-in / pedestrian warning writes 5 s before it and 3 s after it (the camera objects, lane lines and speed; no position).
  - **Save a miss**: when a cut-in or a person was not warned, it writes the last 20 s.
  - **Delete logs**: deletes both logs; pressed twice within 5 s.
  - **Size**: the warnings log keeps at most 3 MB (1.5 MB parts, the oldest part goes: about 150 warnings or 60 misses); nav-probe.log as before (1 MB parts).
  - **Helper 0.8.0**: gives only those two files of the app's own data folder, never a symlink (the helper reads as root; 0.5.0-0.7.0 could have followed one).
- Cluster Redline requires redline-lead 0.8.0.
- Tests: `road-log` (recording, parts, Delete logs, the helper's page: two files only, no symlink, tar.gz), `road-alerts` (a cut-in after driving beside us, red on the line, none for crossing, overtaking, our lane change or under 20 km/h, a pedestrian in our path, the lane picture, on by default); the replay of the 32 scenes gives the same single warning.

## Cluster Redline 1.3.99 (speed cameras from the public list, one new alert badge)

- **Speed camera alerts without the car navigation's guidance.** The car's own navigation sends camera events only while it guides a route. Cluster Redline now also uses the public camera list with the car's position from the lead-car helper (redline-lead 0.6.0+, checked on the user's car: about once a second, in Korea).
  - **The list**: 공공데이터포털 전국무인교통단속카메라표준데이터 (44,650 cameras, data as of 2026-10). Kept: the 22,488 that check speed and have a limit, plus signal cameras inside children's and elderly zones. Section cameras with their length. Built into the app (`speed-cams-data.js`, 360 KB, read only while the alerts run) by `tools/speed-cams/fetch.py` and `build.py`.
  - **Which camera**: ahead along the way the car is going, within 25 m to the side, getting nearer. From 300 m, or from 500 m at 80 km/h and up. Let go once passed. Between positions the distance is carried on with the speed.
  - **Section cameras**: after the section's start camera, the average speed (distance over time) and what is left of the section.
  - **A limit of the list**: it has no direction a camera faces. On a road with both directions close together, a camera for the other direction can show.
  - Nothing is written anywhere; positions are not kept.
- **One badge, the new design** (the user's choice), in the vehicle alerts' place (NAV Position / size):
  - The speed limit sign on the left. On the right: what it is, how far (or the section's average), and the speed now.
  - Cyan within the limit. Amber edge in a children's or elderly zone. Red over the limit, with "Slow down" (a section: by its average).
  - One alert at a time: a speed camera, then a children's zone, then speeding against a recognised sign.
- **The car navigation's own events come first**: while it sends a camera, that one shows (it knows the direction). The list fills in otherwise.
- **New option** (Navigation display settings): **Speed cameras**: Navigation + public camera list (default) / Navigation only.
- Tests: `speed-cams` (the list, ahead / passed / behind / to the side, zone, section average, range by speed, stale position, the worker's badge with the navigation first, Navigation only), `car-alerts` (one badge).

## Cluster Redline 1.3.98 (the Redline HUD hides Waze on Map's HUD map in Sport)

- **Fix: on the HUD, Waze on Map's map and the Redline HUD showed on top of each other.**
  - Both are layers of the same HUD picture (cluster-render). The Redline HUD's layer did not hide the ones under it, so Waze showed through its see-through parts.
  - The cluster was already fine: its layer hides the ones under it.
- **New option** (HUD display settings, last row): **HUD · hide Waze** (HUD · Waze 가리기).
  - **In Sport only** is the default.
  - **Whenever the Redline HUD shows** is the second choice.
  - **Do not hide** keeps it as before.
- While it applies, the Redline HUD's layer is set to hide the layers under it, in place (no new layer). Waze on Map's HUD map waits behind it and comes back when Sport ends.
  - Redline's own alerts (turn signals, lead car, lane lines) are above it and still show.
  - The car's own HUD content (speed, limit, ACC) is not affected.
  - Waze on Map itself is not touched (it has no command for this).
- Tests: `hud-hide-waze` (Sport by default, always, never; the cluster unchanged).

## Cluster Redline 1.3.97 (the cluster gives way to the cruise control display; lane picture of a fixed lane)

- **Fix: the car's cruise control (ACC) display was hidden behind Cluster Redline on some cars** (reported: shown with the original Redline, not with Cluster Redline).
  - Cluster Redline's cluster picture takes the cluster's centre from the car's own content there. On cars that show the ACC display in that centre, it was kept away.
- **The cluster now gives way while ACC shows**, the way it does for route guidance:
  - The car's own ACC display comes up.
  - Cluster Redline comes back 2 s after ACC goes off.
  - The status reads "Cruise control on · cluster released for the car display".
- **How it knows**: the lead-car helper **0.7.0** reads FASuS `displayDriverAssistenceSystemLongitudinalGuidance` (0xB50E, instance 1) as root, only while the app runs.
  - Checked on the user's car: bytes 3-5 are `00 00 00` with ACC off and `13 00 20` with it on.
  - Without the helper nothing changes.
- **New option** (Cluster display settings, last row): **Cluster · yield to cruise control** (계기판 · 크루즈(ACC)에 양보).
  - **Yield while the ACC display shows** is the default.
  - **Do not yield** keeps it as before; the helper is then not asked.
  - The option is kept in Favorites.
- **Lane lines picture redrawn** (the user's request and reference):
  - **One lane of a fixed width**, our car fitted in it (about half of it). The lines no longer move or widen with what the camera measures.
  - **A warning colours only its side**: near the right line, the lane's right half and the right line turn amber; on the line, red. The same on the left. No more both lines coloured, no red glow under the car.
  - **A line the camera does not see is drawn where it would be** (a white dashed line); the warnings come from the line that is seen.
  - **Always the same picture**: no fading when the lines are lost.
  - The lines (10 cm) and their glow are thinner, to suit the narrower lane.
  - Line kinds and colours as before: dashed, short dashed, solid, double, road edge; white or yellow.
- Cluster Redline requires redline-lead 0.7.0.
- Tests: `lane-lines` (no fading, the lane not widened by the measured lines, a virtual line, only the warned half coloured), `korean-ui` (ACC kept as a term), `redline-lead` (ACC off / on from the car's own messages), `acc-yield` (the cluster released while ACC shows, back 2 s after; the HUD untouched).

## Cluster Redline 1.3.96 (Position check gets the car's position through the helper)

- **Fix: the Position check showed nothing.** The car's position services are not given to the app's own account. Checked on the user's car (root, 2026-11-28):
  - **Positioning** (0xFB0C) is offered on instance 128 (Main_Instance) and sends `currentLocation` (326 bytes).
  - NavigationStatus and PositioningCAN are offered on no instance.
- **The lead-car helper 0.6.0 reads it** as root, the way it reads the camera and the lanes:
  - `currentLocation` (map matched) and `rawPositionData` (GNSS).
  - The latitude and longitude come out of each one's Wgs84Coordinate3D (`coordinatesValid`, `heightValid`, longitude, latitude as doubles).
  - It reads only while the Position check is on (the app asks every second; 5 s without asking and it stops).
  - Nothing is written to a file or a log.
- **Position check screen**: the two helper sources come first (`redline-lead.Positioning.currentLocation`, `rawPositionData`), with the helper's state when it is missing or older than 0.6.0.
- Cluster Redline requires redline-lead 0.6.0.
- Tests: `redline-lead` (the coordinate found inside a longer message, none in empty or random bytes), `position` (the helper's position used, the state shown).

## Cluster Redline 1.3.95 (lane lines calmer and kept; departure alert works at lights; log collection cleaned up)

- The user found the amber lane warning too frequent. It was shown at once whenever the car's side came within 15 cm of a line.
- **Amber now only when it lasts**: near a line for **0.7 s**, and off again only 10 cm further out (no flicker at the edge).
- **None under 30 km/h** (traffic jams, side streets, car parks).
- **New: Warning sensitivity** on the Lane lines screen (경고 민감도):
  - **Low (5 cm, the new default)**
  - **Normal** (15 cm, as before but with the 0.7 s)
  - **Off** (no amber)
- Red (over the line) and blue (a lane change with the turn signal) are shown at once, as before.
- **Lane lines drawn straight ahead.** The user found the lines swinging and bending right and left: the camera's heading of each line moved them about. They are now straight, at the line's place by the car, and that place is smoothed (a third of the way a frame; a jump over 0.8 m, another line, is taken at once).
- **Lane lines no longer vanish when the camera loses the lines** (38 % of the user's town driving had none: junctions, worn paint, a close car hiding them).
  - The last lines stay as they were for 3 s, without warnings.
  - After that the road and the lines are faint (a third of their strength), while the car ahead and our car stay as ever, until the lines come back.
  - With no lines seen yet, a usual 3.3 m lane is drawn faint.
- **Lead car departure: from the user's drive (none in 26 minutes before), two causes and quicker.**
  - At a light, the camera often says nothing of the lane, so no car followed. The car right in front is now taken from the helper's objects: the nearest within 1.2 m of our axis.
  - At rest the car sends no speed, which reset the check each time. A speed that stops coming while we stand still counts as a stand.
  - Quicker: 1 s standing, a car within 20 m, 1.5 m further for 0.3 s (or lost from within 12 m).
  - The same drive replayed: 6 alerts, each a car moving off while we stood.
- **Log collection cleaned up (the user's choice).** The scene recording (1.3.89) is gone: its screen, its commands and the helper's clips and `log-objects.js`. Clips already on the car stay in `/var/opt/public/redline-clips/`; delete them with `rm -rf` if not wanted. The Position check stays.
- **The nav-probe log** (Navigation display → Received turns → Record to a file) is switched off once by this update. It can be switched on again.
- **New: Download by QR** on the Received turns screen. While it is on, the lead-car helper (**0.5.0**) opens a small read-only page with `nav-probe.log`, and the screen shows its address as a QR code.
  - The page opens whether the engine runs or not, and the QR shows only while the page answers.
  - The car's own Wi-Fi address comes first; **Next address** steps through the others, for a Wi-Fi the car joined.
  - The firewall rule lets private addresses in on any interface.
  - Only that one file can be given.
  - The page is on port **18885**. 0.4.0 used 18884, which is also the port the GIF player uses to lend its GIFs to Cluster Redline. With the GIF player running, the page could not open: that is why the QR earlier showed but the page did not load.
- **Checked: settings and animations switched at random** (13,000+ random settings taps with the Animation layout, 5 own GIFs and the engine running; real drawing). No error, no growing memory, slowest step 0.2 s.
- Cluster Redline requires redline-lead 0.5.0.
- Tests: `lane-lines` covers the 0.7 s, the release, low / normal / off, low speed and red at once.

## Cluster Redline 1.3.94 (Animation: the M3 turns into the bend)

- **Fix: in a bend the Animation car leaned out of it** (a left bend tipped it to the right) instead of turning into it. Cornering steps 1-3 are now the owner's pictures of the M3 in a left bend, **its nose turned into the bend about the tail lamps**: 10° (step 1, from 0.10 G), 20° (step 2, from 0.25 G) and 30° (step 3, from 0.35 G). Step 4 (from 0.50 G) is the drift, as before.
  - Each picture's car is cut out (OpenCV GrabCut, its tyres added) and sways a little about its tail lamps over the road filled in under it, with tyre smoke from the rear growing with the step. A right bend is them mirrored. The HUD set has the car alone on black.
  - Pictures: `tools/car-meter/m3-turn10.png`, `m3-turn20.png`, `m3-turn30.png`; the M3 from behind (straight on, braking, accelerating, reversing, standing still) is unchanged.
- **Smaller sets**: only the left bends' pictures are kept; a right bend (steps 1-4) is them mirrored when drawn (`car-meter.js` look), and the palette has 128 colours (from 160). Cluster 320 x 180: about 1.26 MB (1.3.93: 1.48 MB), HUD 240 x 135: about 0.45 MB (0.60 MB). An unknown state draws the straight-on picture. The guides' moving pictures are redrawn.
- Step 4 (the drift) still starts at 0.50 G.
- Tests: `car-meter` (steps 1-3 each their own and not the straight-on picture; a right bend the left one mirrored; an unknown state).

## Cluster Redline 1.3.93 (Position check: does the app get the car's GPS position?)

- **New: Position check** (NAV tab → Navigation display → 위치 확인, off by default). The first step towards speed camera warnings from a Korean camera list without route guidance: it shows whether the app gets the car's GPS position, and from where. Nothing is warned yet.
  - **At install**, the Store build searches this unit's SOME/IP catalog for fields and events whose data type holds a latitude and a longitude (`position-config.js`), ranks them (the current / matched position first; destinations, POIs, routes and arrays down), and adds the best four to our manifest **read only** (only interfaces the app does not use yet: an existing proxy is never changed) (fields notified or read, events subscribed). The list goes into the package as `position-candidates.json`.
  - **While the check is on**, `position.js` watches every candidate, finds the latitude / longitude pair in whatever it sends (5 values a second at most; getter-only fields read once a second by a timer that stops with the check), works out its unit (degrees, 1e-6 / 1e-7 degrees, 2^32 per turn, radians, milliarcseconds…; the one that puts it in Korea first) and uses the candidate with fresh positions. The heading comes from fixes 12 m apart.
  - The screen: the position (4 decimals), in Korea or not, the heading; each candidate with what it received (count, per second, age, unit, "not offered", errors), the one in use marked `>`.
  - A position never goes to the log: only key names and counts.
  - The check is off again at every app start, so whatever a new interface does while it is on, the next start is as without it.
  - The search, ranking and decoding follow SpeedCam (Zakh294/bmw-sugar-apps, MIT), written anew for this app with Korea's bounds; see NOTICE.
- If the car does not give apps its position, the next step is the lead-car helper reading it as root, as it does for the car ahead.
- Tests: new `position` (the catalog search and ranking, the manifest entries, the units, the fresh source, the heading, nothing logged, off by default, the install with a catalog, the screen); `worker` and `worker-navigation` allow the new module.

## Cluster Redline 1.3.92 (English: the departure badge reads "Moving off")

- **Fix (English edition): the lead car departure badge showed "Mig"** instead of "Moving off". The badge's big place uses the thin figures' atlas, which holds the digits and units only, so the letters it lacked dropped out. A word there now goes in the bold face, which has every letter; the time gap and the distance ("1.6s", "6 m") stay in thin figures. The Korean edition drew "출발" from its Hangul atlas and looks as before.
- Tests: `headway` (the departure word in bold, the figures thin; run against the built package).

## Cluster Redline 1.3.91 (lead-car headway: distance from the bumper)

- **Fix: the lead-car distance read about 2 m too far** (issue appsKOR#5: right behind a car it showed 2 m). The car measures from its sensor behind the windscreen, not from the front bumper. HUD lamps → Lead-car headway now has a **Distance correction** (0 to −3 m in 0.5 m steps, **−2 m by default**) taken off the distance shown, never under 0 m; the time gap and its colour use the corrected distance. The car's own values at the bottom of the screen stay as sent.
- Tests: `headway` (the default, the steps and limits, the corrected distance and time gap, 0 m right behind a car).

## Spotify 2.0.0 (Korean edition): Hangul on the GPU renderer

- **Fix: no text at all on the car** (tabs, buttons and lines blank; the PC preview, drawn in software, was fine). The upstream kit sends a glyph atlas to the GPU renderer whole, and the Korean atlas (1024 x 2976) did not fit the renderer's shared atlas texture beside the other apps' atlases, so every Hangul line was dropped. The template now sends it in pieces of at most 512 rows, as appsKOR's kit does (`fonts.piece`, `record.js`); the software path is unchanged.
- The version stays 2.0.0 (upstream's); the Store offers the new revision of the branch.
- Tests: `spotify-ko` (the GPU recording uses pieces of at most 512 rows and draws the same pixels).

## Spotify 2.0.0 (Korean edition, new: 스포티파이)

- **New in the Store: Spotify (한국어), id `spotify_ko`.** hexlay/idrive7-custom-apps' Spotify 2.0.0 (GPL-3.0, commit `db900984c13e`) in Korean: tabs, buttons, notices, the car's menu and settings. iDrive 7 only, needs the internet, the GPU renderer and the controller gate (as the original). Installs beside the original `spotify`; pair once again on its Connect tab.
- **Korean song titles show**: the Hangul atlas of appsKOR (Noto Sans CJK KR, the 2,350 KS X 1001 syllables) is in the package and `fonts.js` draws Hangul from it (the original drew `?`).
- **Names from Spotify are not translated.** The kit's i18n also replaced English words found inside a line; the Korean edition's `tools/spotify-i18n.js` translates a line only when it is, as a whole, in `localization/spotify.ko.json` (or one of its rules), piece by piece for lines joined with `  ·  `. `main.js` draws song, artist, playlist and device names as they are and translates a line before `fitText` cuts it.
- The phone pairing page (hexlay.github.io) is the author's web page and stays in English.
- `tools/prepare-spotify.py` (import / template) takes a new upstream version again; `tests/spotify-ko.test.js`.

## GIF Home 0.4.8 (Korean edition)

- **No Widget settings page on the car.** The playback settings (mode, single GIF, group, interval, pause, playlist) are made on the phone page only, as the original GIF Home does; the widget's picture settings (fit, speed, frames, background, tone) stay on the kit's **Settings** button. Pages: Widget preview → Animation → Phone connection (Diagnostics by its button). The car's playlist picker went with the page.
- The Animation screen's orange note now says the order follows the playback settings made on the phone; without the GPU renderer its settings button opens the Phone connection page.
- `app.json` changes only its version; the new texts are kept in `main.js`, so the Store UI template stays valid.

## Cluster Redline 1.3.90 (Animation: the M3, four cornering steps)

- **The Animation layout's car is now the owner's BMW M3** (cluster and HUD), seen from behind on the night road: driving, standing still (exhaust vapour), braking (tail lamps and the third brake lamp, the tail lifting), accelerating (flames from the four pipes, the tail squatting), reversing (white lamps) and cornering.
- **Cornering in four steps** (sideways G): leaning out of the bend from 0.10 G, the tail stepping out from 0.25 G, sliding in smoke from 0.35 G, and **a drift from 0.50 G**: the owner's drift picture, the car swaying about its front wheels and its tyre smoke flowing. Steps 1-3 have each side drawn on its own, so a left bend's badge reads the right way round; the drift picture is a left bend and a right drift is it mirrored.
- The pictures are made by `tools/car-meter/m3.py` (from `tools/hud-art/vehicles/own.png` and `tools/car-meter/m3-drift.png`; numpy, Pillow, OpenCV). `car-meter-frames.js` (320 x 180) and `car-meter-hud-frames.js` (240 x 135) keep their format: 12 states of 8 frames, one palette a set (160 colours chosen by k-means, the yellow lines, lamps and flames kept; frames slightly smoothed). They are larger than before (about 1.5 MB and 0.6 MB, from 0.6 MB and 0.16 MB).
- Tests: `car-meter` (step 4, each side's pictures, the mirrored right drift, the new states).
## Cluster Redline 1.3.89 (scene recording, downloaded by QR; lead-car helper 0.4.0)

- **New: Scene recording** (HUD lamps → 앞차 간격 → 상황 기록, off by default). It records the scenes needed to set the pedestrian / cyclist warning, the cut-in warning and the road users around, without SSH.
  - The helper keeps the last 30 s of what the front camera measures (objects, the car followed, lane lines) with our speed and gear.
  - Clips (20 s before, 10 s after) are saved by themselves for:
    - a pedestrian or cyclist on our path within 30 m
    - a car beside us coming into our lane
    - the car ahead moving off
  - The driver can keep a scene with Save now on the screen.
  - The clips are numbered in order: `001-1127-1010-보행자자전거.jsonl`, `002-...-끼어들기`, `003-...-직접저장`. The number goes on after a clear.
  - **Delete all clips** asks once, then deletes on a second press within 5 s. Otherwise at most 50 clips / 5 MB are kept, the oldest going first.
- **Download by QR.** The screen shows a QR code with the head unit's address on the car's Wi-Fi. With the phone joined to the car's Wi-Fi (as for the GIF player's phone page), scanning it opens a page with each clip and "모두 받기".
  - The page is read only.
  - It and its firewall rule are there only while recording is on.
- **redline-lead 0.4.0** (`clips.js`, `share.js`, commands from the app on its socket). Cluster Redline requires it, so the Store updates it.
- Tests: `redline-lead` checks the clips: off keeps nothing; a pedestrian, a cut-in, the button and departure in one clip; 20 s before and 10 s after; numbering in order, kept through a clear.

## Cluster Redline 1.3.88 (lead-car helper 0.3.0: every camera object)

- **redline-lead 0.3.0** sends every object the front camera measures, not only the car followed, nearest first. Each object has its id, its class (pedestrian, cyclist, motorbike, car, truck / bus / van ...), its place (metres ahead, metres to the left) and its lane. It is the base for the pedestrian / cyclist warning, the cut-in warning and the road users around. This version shows nothing new yet.
- `log-objects.js` (installed with the helper) records the objects while driving, to set those warnings on the car: `node /var/opt/redline-lead/current/log-objects.js 20`.
- Cluster Redline (Korean and English) requires redline-lead 0.3.0, so the Store updates it (no head-unit restart).
- The headway screen's helper line counts the road users ("주변 물체 N"). With the older helper it says "도우미 0.2 (업데이트 필요)".
- Tests: the helper decode (`objectsOf`) and the store requirement.

## Cluster Redline 1.3.87 (the car ahead in the lane picture; lead car departure alert)

- **Lane lines: the car ahead on the road.**
  - It is drawn in our lane at its distance, with our car lower and a little smaller at the bottom. Our car is now the user's own, a BMW M3 seen from behind (`vehicles/own.png`, cut with `cut-vehicles.py <picture> own`).
  - It is a road user seen from behind, by the front camera's class: car, truck (the camera's truck / bus / van), motorbike, bicycle, pedestrian. These are cut from the user's road picture (`tools/hud-art/cut-vehicles.py`, `hud-art-veh.js`, read only once drawn).
  - Its width follows the class, and a tall one is kept inside the picture.
  - Its headway step glows on the road under it: cyan, amber or red, green pulling away.
  - The distance and the closing speed sit small in the picture's empty top right corner.
- **New: Lead car departure alert**, part of the headway badge with no setting of its own. It works like this:
  - We stand (under 1 km/h) for 2 s with a car ahead within 15 m.
  - The car then moves 3 m further than its nearest, or is lost having been within 10 m, for half a second.
  - The alert then shows for 3 s, once per stop. It does not run in P, or once we move.
  - The headway badge shows "출발" in green. With the lane lines on, the car ahead also turns green with an arrow, and "출발" appears in the corner.
  - The headway screen says so.
- The car ahead is read when the badge or the lane lines need it. The badge can be turned off while the lane picture still shows the car ahead (without the departure alert).
- Tests: new `lead-departure` covers the stop, the moving off, a car lost close by or far away, P, moving first and the next stop, plus the badge and the lane picture by class.

## Cluster Redline 1.3.86 (neon navigation colour; the pictures one file a set)

- **New navigation colour: Neon (형광)**, beside orange, green, blue and white, for the arrow and the text.
  - With the 3D style, neon uses the user's second icon sheet as it is: neon yellow-green with its glow, grey roads, orange arrival flags and its own highway exits.
  - The lanes come from the same sheet. The lane to take is lit neon. The drawn arrows use the neon colour.
- **The pictures are now one file per set:** the cars, the blue icons and the neon icons.
  - `hud-art.js` reads a set's file only the first time a picture of that set is drawn.
  - Someone not using neon never reads the neon set; someone using only the lane lines never reads the icons.
- Tools: `cut-nav.py <sheet> neon` cuts the second sheet into `tools/hud-art/neon/`. `make.py` writes `hud-art-cars.js`, `hud-art-nav.js` and `hud-art-neon.js`, and lights the lanes per set.
- The colour buttons are narrower so five fit.
- Tests: `nav-icons-art` covers both sets, the neon flag and lanes, and that nothing is read before it is drawn. `nav-colors` covers neon.

## Cluster Redline 1.3.85 (lane lines: lime green lane)

- **New: Lane colour** on the Lane lines screen (HUD lamps → 차선 표시 → 바닥색): **Default** (the dark road) or **Lime green**, as the user's reference.
  - The lane between the lines is lit green: bright yellow-green near the car, deeper and fainter far ahead.
  - It is painted row by row on the pixels, so the gradient has no bands.
  - A warned half takes its colour in the same gradient: amber within 15 cm, red over the line, cyan for a lane change.
- Tests: `lane-lines` checks the setting, green near the car and brighter there than far ahead, and that the default stays dark.

## Cluster Redline 1.3.84 (drive-mode display: per mode output and screen)

- **New: Drive-mode display** (HUD tab and Cluster tab, 주행 모드별 표시). It replaces the two rows "Sport mode RPM display" and "All modes RPM display".
  - Each group of drive modes has its own output: Redline app, stock display or BC mode. The groups are:
    - **Sport**: Sport, Sport+, Sport Individual, PHEV Sport, Boost
    - **Comfort**: Comfort, Comfort+, Comfort Individual, PHEV Hybrid; also the mode not known yet
    - **Eco**: Eco Pro, Eco Pro+, Eco Pro Individual, PHEV Hybrid Eco
    - **Other modes**: Adaptive, PHEV Electric, Battery control, off-road and the rest. These follow Comfort by default.
  - With the Redline app, each group has its screen: **Common** (the Design and Position / size rows) or **Own**.
    - An own screen is set up with the BC page's steps (design, auxiliary values, Position / size) and kept for that group.
    - Setting one up does not change the common screen, which is put back afterwards.
  - BC mode keeps one set of page screens for all drive modes.
- **Nothing changes until it is touched.** A group not saved follows the older rows exactly: All modes and Except Sport modes, BC mode, the Sport row. Once saved, every group is written out.
- Under the hood:
  - `display-config.js` adds `groupOf`, `modeSetup`, `modeEntry` and `screenValues`. `rpmOutput`, `allOutput`, `rpmOutputPossible` and `bcModeNow` now come from them.
  - `policy.screenSettings` gives a display's settings in a drive mode, kept per normalised settings. The outputs, the data demand (a mode's own screen reads what it needs) and the worker draw with it.
  - BC mode reads the setup too.
- Tests: new `drive-modes`. It checks that every older pair means the same as before, plus saved groups, the screen overlay, what is read, the outputs, and the editor (save, common screen back). `settings-ui`, `display-settings` and `controls-size` are updated for the new row.

## Cluster Redline 1.3.83

- The arrow style **Icons** is now named **3D** (Korean and English), on its button and in the Navigation tab's summary.

## Cluster Redline 1.3.82 (arrow style: icons or drawn arrows)

- **New: Arrow style** on the navigation colour screen (NAV tab → Arrow colour / Text colour: 화살표 모양): **Icons** (the user's sheet, the default) or **Drawn arrows** (as up to 1.3.80). It applies to the turn box, the "then" arrow, the lanes and Navigation focus. The screen's preview follows it.
- The colour buttons are narrower to make room for it. The Navigation tab's summary line names the style.

## Cluster Redline 1.3.81 (guidance icons from the user's sheet)

- **The HUD's guidance icons are cut from the user's icon sheet**, with their glow:
  - turns, slight turns and U-turns
  - straight on and roundabouts (the exit number drawn over the middle)
  - lane changes and arrivals (left / right)
  - highway entries and exits (left, straight, right)
  - The icons stand where the drawn arrows were: the turn box, the small "then" arrow and Navigation focus.
  - Forks and branches keep their drawn diagrams.
  - The chosen navigation colour (orange, green, white) turns the icons' blue; their greys stay.
- **Lane guidance uses the sheet's lane arrows.**
  - The other lanes' arrows are grey. The lane to take is lit in the navigation colour, with a glow.
  - Right turns are mirrored from the left ones. A lane's other directions are dimmer.
  - Directions without a picture fall back to the drawn arrows.
- Tools: `tools/hud-art/cut-nav.py` cuts the sheet into `tools/hud-art/nav/`. `make.py` embeds them in `hud-art.js`, which can also tint and mirror.
- Tests: `nav-icons-art`. `nav-colors` now checks the arrow's hue.

## Cluster Redline 1.3.80 (the cars from the user's picture)

- **The car in the lane-lines picture and the headway badge's car icons are cut from the user's own reference picture**, with their glow, instead of drawn.
  - The source PNGs are in `tools/hud-art/`. `make.py` embeds them as zlib'd RGBA in `hud-art.js`.
  - They are painted bilinear and alpha-blended at the layer's size.
  - The badge shows the cyan, amber or red car for its colour step (the red one recoloured from the cyan, so all three are the same car).
  - `rear-car.js` (the drawn car of 1.3.79) is removed.

## Cluster Redline 1.3.79 (lane lines and headway badge redrawn after the user's reference)

- **Lane lines, redrawn.**
  - A dark road in perspective, with a faint grid near the car. The lines glow in their colour (15 cm markings, double lines as two, dashes 3 m on and 5 m off).
  - Your car, seen from behind, sits in the middle of the lane. A line it drives over goes under it.
  - A warning (amber within 15 cm, red over the line) colours both lines and tints the half of the lane on its side. Red also glows under the car.
  - With the turn signal on towards a line (a lane change), only that line turns cyan, with a faint cyan tint.
  - The picture is 112 × 84, still just above the headway badge.
- **Headway badge, redrawn.**
  - The car ahead is seen from behind, filled in the colour step and glowing. The time gap sits beside it in thin figures.
  - A thin rule runs under them, with a short stroke of the colour. Below it, the distance and the closing speed (in the colour).
  - Red (under 1.0 s) adds the gap bars under the car.

## Cluster Redline 1.3.78 (lane lines checked on the user's car)

- Two captures of the camera's lane list on the user's car (in the lane, and turned slightly right) decode as expected: lane width 3.04 m; a double line on the left, a dashed line on the right, a solid line and a curb further out.
- **The lines are measured at the car now.** The camera gives each line's place 3 to 12 m ahead, along with its heading. The distance to the car is now carried back along that heading. The turned capture shows both lines at about +4°, and its right line under the car's right side (red), as it was.
- **Amber from 15 cm** (was 30 cm). In the centred capture the car sat 30 cm off the lane's centre, which 30 cm already showed amber.
- The picture follows each line's heading: turned, the lines lean. A double line is two lines side by side all the way up, and the car outline is closer to its true width.
- Tests: `lane-lines` uses the two captures (`fixtures/lanes-center.hex`, `lanes-ncenter.hex`).

## Cluster Redline 1.3.77 (lane lines on the HUD; lead-car helper 0.2.0)

- **New: Lane lines (HUD lamps → 차선 표시, off by default).** The two lines of the car's own lane as the front camera sees them, drawn small in perspective just above the headway badge (it moves and scales with the badge's Position / size). Dashed, solid, dotted, double and road edge as the camera reports, white or yellow. A line within 30 cm (15 cm from 1.3.78) of the car turns amber; a line under the car turns red. With the turn signal on towards that side the line turns blue instead (a lane change, no warning). Lines the camera has not seen for 1.2 s are hidden.
- The lane list (`de.bmw` LaneBoundaries, SOME/IP 0xD024 eventgroup 3, event 0x8003) is refused to the app's uid on the user's car, as the lead-car sources were, so it comes from the root helper. **redline-lead 0.2.0** subscribes it too and decodes the front lane recognition (ego lane width, visibility) and the four front boundaries (lateral offset, type, colour, existence; lines the camera marks not available or less than 30 % sure are left out). The layout is the car's catalog's, as BimmerVision's published schema lists it (facts only, written anew); its length (1193 + 8) matches what the car sends. Read only. Cluster Redline (Korean and English) now requires 0.2.0, so the Store updates the helper with the app (no head-unit restart: the tool has no hooks).
- The Lane lines screen shows what arrives: helper state, events received, lines seen, visibility, and the left / right lines (distance, type, colour, margin) with the lane width, to check on the car at a marked lane.
- Tests: `lane-lines` (the decode of a 1193-byte payload, the ego lines, the levels, the overlay above the badge, the settings default).

## Cluster Redline 1.3.76 (the lead-car helper installed with it)

- The Store does not list a tool on its own: tools come with the apps that require them (as the GIF player brings `mgu-gif-net`). Cluster Redline (Korean and English) now requires `redline-lead` 0.1.0 (Cluster Redline 앞차 도우미), so updating to 1.3.76 installs it.

## Cluster Redline 1.3.75 (navigation: icon texts, more of the route)

- **Exit / IC and road numbers sent as icons now show**: a turn's description can carry them as an icon with its own text (an exit badge, a road number on its shield) instead of text; the HUD's description (and the Received turns screen, in [brackets]) left those out. As cluster-metrics reads them on a G30 (facts only).
- **The route's turn list asks for more**: the main road's and passive junctions' events too, up to 10 (was active turns and destinations, up to 6), as cluster-metrics asks for them: more of the route for the next turn (the Received turns screen's Route turn list shows how many come). A passive junction (along the highway, nothing to do) is left out of the list; an unknown kind first is still never skipped over.
- Tests: `nav-icons-passive` (new).

## Cluster Redline 1.3.74 · Cluster Redline 앞차 도우미 0.1.0 (the car ahead through a root helper)

- **Why nothing came:** on the user's car the head unit's SOME/IP policy keeps the driving assistant's services from apps: Cluster Redline's uid saw the radar's GapVehicleAhead, the Drive assist view's sources and the front camera's object list all "not offered". Run as root (IterioDev's hmictl, by hand over SSH), the same car delivered the camera's object list (0xF139 0x8001 / 0x8002) and GapVehicleAhead (0x3539), as BimmerVision gets them.
- **New Store tool `redline-lead` (Cluster Redline 앞차 도우미, iDrive 7):** our own minimal SOME/IP subscriber (`redline-someip`, C++, MIT, read only; built for the unit's toolchain and checked against its libvsomeip3 ABI) run as root by `redline-lead.js`, which decodes the camera's objects (big endian; metres) and the radar's front vehicle, and serves the car followed on `/run/redline-lead/lead.sock`. It subscribes only while Cluster Redline is connected.
- **Cluster Redline:** the headway badge reads the helper first when it is installed (`lead-helper.js`): the camera's car in our lane, a valid radar reading over it (its parked "no car" values ignored). The Lead-car headway screen has a line for it (connected, camera received, the car followed, radar received and its raw gap), or "not installed (Store: Cluster Redline lead-car helper)". "This car does not give the app the car ahead" is no longer shown while the helper answers.
- Tests: `headway` (through the helper: camera car, valid radar first, parked radar ignored, reconnect after 10 s; the helper's decoders on the car's parked radar payload), `store` (the tool listed).

lead-car headway from the front camera's object list)

- On the user's car neither the radar's service nor the Drive assist view's sources are offered to apps, but the front camera's traffic sign recognition does reach the app. The headway badge now also reads the same camera's object list (`camera-objects.js`): `de.bmw.environmentalmodel.ObjectRecognitionFrontCamera2`, its ObjectRecognition (id, measured, class, driving-tube mapping) and ObjectPosition (metres ahead and to the side) broadcasts, paired object by object; the car followed is the nearest vehicle in our lane (pedestrians and cyclists left out). Metres as sent, so no unit to calibrate. The radar first, then the camera, then the Drive assist view. Added at install where the car's catalog has it. The layout as BimmerVision's published perception schema lists it (facts only; written anew).
- The Lead-car headway screen: a line for it (Front camera objects: offered or not, instance, received, cars, the car followed and its distance); "this car does not give the app the car ahead" now only when the camera's list is not offered either.
- Tests: `headway` (our lane, nearest vehicle, a pedestrian left out, before the Drive assist view, no data).

new layouts: Retro VU meters, Navigation focus, G-G trail)

- **Retro VU meters** (레트로 VU 미터, cluster): two lit cream meters as on a hi-fi amplifier, the rpm and the first readout chosen (without one the rpm alone, centred); in the red zone the needle's tip turns red and the PEAK lamp lights. Drive mode, gear and clock under them.
- **Navigation focus** (길안내 중심, cluster): the turn big in the middle (the HUD's own arrows, larger), its distance and description (highway exit / entry named), the lanes and the turn after it; a small rpm ring on the left, gear and speed on the right; without guidance the speed takes the middle. The cluster now receives the guidance with this layout (the same as the HUD's, in the drive modes navigation shows in). New Position / size part: Navigation.
- **G-G trail** (G-G 궤적, cluster and HUD): the sideways and forward G of the last 2.5 s as a fading tail over rings at 0.4 / 0.8 / 1.2 G, this drive's highest left, right and braking G, the G now; an rpm ring of segments around it, gear and speed on the left. Reads the G only while it is chosen.
- All three in the picker before Animation, which stays last. The speed (Navigation focus, G-G trail) as for Calm clock.
- Tests: `redline-layout-parts`, `redline-layouts` (23 layouts, 18 on the HUD), `korean-ui` (VU and km/h allowed as names / units).

new layout: Calm clock)

- **Calm clock** (차분한 시계), a new layout for the cluster and the HUD, in the picker just before Animation (which stays last): the time big and thin with its date (Korean time or the head unit's, as the Clock time setting), up to four readouts in quiet figures under it (the auxiliary items chosen next), the gear, the speed and the drive mode small at the top. The rpm stays out of sight until 1,500 rpm before the shift point, then a thin bar fills above the clock (sky blue, amber, red; flashing at the shift point). Cool or warm colours (Auxiliary information screen, both displays). Its clock and speed are new Position / size parts (Clock, Speed). The speed is the vehicle speed the alerts read, sent to the layout only while it is chosen.
- Tests: `redline-layout-parts`, `redline-layouts` (20 layouts, 17 on the HUD).

headway: this car does not give it to apps)

- On the user's car 1.3.69's screen showed the radar's service and both Drive assist view sources "not offered": the head unit does not get the driving assistant's data there (the cluster draws its Drive assist view from it directly). The Lead-car headway screen now says so plainly, 10 s after subscribing with nothing of the car ahead offered or received: "this car does not give the app the car ahead; the badge cannot show here". The raw lines stay underneath; a car that does offer one of them works as before.
- Tests: `headway` (not before 10 s; one source offered: not decided).

headway: is the Drive assist view's data offered?)

- On the user's car 1.3.68's Drive assist view sources received nothing (ACC 0, objects 0) while the cluster's own view showed the car followed with the cruise control set. The Lead-car headway screen now says for each of the two whether it is offered to the app and on which instance (or not in the car's catalog), as 1.3.65 does for the radar's service: if neither is offered, the head unit does not get the driving assistant's data on this car (the cluster draws its view from it directly).
- Tests: `headway`.

lead-car headway from the Drive assist view)

- On the user's car the radar's service for apps (`de.bmw.dass.GapVehicleAhead`) is not offered (1.3.65's screen: "not offered · instance 1"), yet the cluster's own Drive assist view shows the cars ahead and beside. The headway badge now also reads what that view is built from (`assist-view.js`): the cruise control's target (`AssistedDrivingViewFunctionInput`) and the object list (`ObjectListSuAAR`); the car followed is the cruise control's target, else the nearest in our lane. The radar's service, where offered, still comes first. Added at install where the car's catalog has them. The names as appsKOR's Cluster Layouts reads them (dap.js, MIT); written anew.
- Not yet seen on a car: the position's unit. A value over 300 is read as centimetres, otherwise metres; the Lead-car headway screen shows the raw values (Drive assist view: received, cars, the car followed #id x y, the cruise control's target and its distance, which source is in use) to check it against a car followed.
- Tests: `headway` (the Drive assist view: target, our lane, none; the old tests keep to the radar's service).

the GIF switch gone; the route's turn list on screen)

- **The Fast GIF layer switch is gone**: the GIF is always on its own layer, an Off stored by 1.3.64-1.3.66 included (1.3.66 only fixed the button; this was meant to go with it). A refused layer still falls back.
- **Received turns: the route's turn list** (why the next turn shows or not, without a log file): how many turns the last list held and the most so far, how many lists came, from which phone navigation, and the distance from its first turn to the second. "Only one turn: no next turn": the navigation sends just the next turn, so the HUD's next turn cannot show.
- Tests: `nav-probe` (the turn list), `picture-layer` (always on).

the GIF always on its own layer)

- **Fix: the GIF went back to the slow way and stayed there.** The My GIFs screen's Fast GIF layer button did not read its setting, so it always said On and each tap wrote Off. The button is gone: the GIF is always on its own layer (1.3.64's fast way), an Off stored by 1.3.64-1.3.65 included. A refused layer still falls back to painting it as before.
- Navigation display's Record to a file had the same gap (the screen did not read the setting): fixed.
- Tests: `picture-layer` (always on, an old Off ignored; no switch on the screen).

## Cluster Redline 1.3.65 (lead-car headway: is the radar's service offered?)

- On the user's car the headway badge showed "no car ahead" with **received 0**: subscribed, but not even the first read came back, so the radar's service (`de.bmw.dass.GapVehicleAhead`) was not offered to the app on that instance at that moment. The Lead-car headway screen now says whether it is offered and on which instance (Radar service: offered / not offered · instance N).
- Nothing received for 20 s on an instance other than 1: subscribed again on instance 1, the one cluster-metrics subscribes (once).
- Tests: `headway` (the instance fallback).

## Cluster Redline 1.3.64 (the GIF on a layer of its own: small GIFs run faster)

- **The Animation layout's GIF goes on an image layer of its own, at the GIF's own size, and cluster-render scales it up** (`picture-layer.js`). Before, the GIF was scaled up into the layout's image and that image's changed pixels sent: about 160 KB a frame on the cluster, 2-5 frames a second whatever the GIF's size. Now what goes is the GIF's own changed pixels, so a smaller GIF runs faster. Measured in a simulation of the shared 1 MB/s (cluster and HUD both showing it): 160 x 90 with the whole picture moving 9.5 frames a second on each (2.3 before), with part of it moving 20; 320 x 180 2.3-5.8. With the HUD not showing a GIF, the cluster has it all to itself (about twice as many).
- The layout's image leaves the picture out while the layer is shown, so it is not repainted or sent for the GIF's frames (less CPU). The same drawing as before (edges fading, HUD black see-through, mirrored turns, fades). Only an image layer, as the layout's own: no assets or shaders (1.3.62's GPU flipbook stays off).
- My GIFs screen: **Fast GIF layer** On / Off (on by default; off: painted into the layout's image as in 1.3.63), and how fast each size runs.
- Refused by the renderer, not yet shown, or no GIF: painted into the layout's image as before.
- Tests: `picture-layer` (new).

## Cluster Redline 1.3.63 (1.3.62's GPU GIFs off)

- **Back to 1.3.61's way of drawing the GIFs.** On the car 1.3.62 made things slower, and the GIF player's page no longer opened on the phone. The GPU flipbook (`flipbook.js`) is off; the picture is painted into the layout's image again, exactly as in 1.3.61. The code stays, off, for a test build.

## Cluster Redline 1.3.62 (GIFs at their own speed: the GPU flipbook)

- **The Animation layout's GIFs run at their own frame rate, 20 a second and more, on the cluster and the HUD.** Before, each new GIF frame was painted into the layout's image and its changed pixels sent (about 160 KB a frame on the cluster, against at most 1 MB/s shared with the HUD: 3-5 frames a second). Now every frame goes to cluster-render once, when the GIFs are loaded: an atlas of colour numbers (r8, the frames side by side, at most about 1.8 MB a display) and a palette (256 colours a GIF). A small effect layer over the picture draws the frame (fitted, bilinear, edges fading; on the HUD black see-through, the same pixels as before) and the renderer steps through the frames itself at the GIF's delays, so nothing is sent per frame. A change of scene sends the new GIF's steps and fades over 400 ms (smoothly now, not in 8 steps).
- The layout's image leaves the picture out while the effect layer is shown, so it is no longer repainted or sent for the GIF's frames either (less CPU and memory traffic).
- Fallback: until cluster-render shows the layer (the atlas written), or when it refuses it, the picture is painted into the image as in 1.3.61. Its pixel memory full: half the room tried (the frames thinned alike), then a quarter; anything else refused: not tried again for these GIFs. A GIF with more than 255 colours keeps its 255 most used ones (the others the nearest).
- The Car layout's own animated car (no GIF chosen) is still painted as before.
- Tests: `flipbook` (new). The shader was checked against the painted picture in WebGL (GLSL ES 1.00): identical on the cluster, on the HUD, mirrored and fading.

## Cluster Redline 1.3.61 · GIF 플레이어 0.4.7 (memory, CPU)

- **Cluster Redline**: a GIF from the GIF player is scaled down to the picture's box *while it is decoded* (`gif-decode.js` `box`): a 640 x 360, 90-frame GIF took about 41 MB at once when fetched, now about 10 MB. Drawing a GIF frame (the cluster and the HUD, twenty times a second) no longer makes arrays per pixel: sampling positions, weights and the edge fade are worked out once per size, buffers are reused and the last six results kept (the same frame drawn again costs nothing). Measured on the PC: 3.3 → 1.5 ms a frame, the same picture (at most 4 of 255 apart from rounding).
- **GIF 플레이어 0.4.7**: the playlist picker's preview decoded the whole GIF (up to 32 MB) to show its first picture, kept beside the GIF playing; now only the first picture is decoded (`gif.js` `firstOnly`).
- Tests: `gif-home-thumb` (new); the Cluster Redline and GIF player tests.

## Cluster Redline 1.3.60

- **Fix: the cluster's Animation picture stood still while the HUD's moved.** The cluster and the HUD share one upload allowance (at most 1 MB/s, less when cluster-render says so). With an animation the HUD sent its small changes twenty times a second and spent the credit as fast as it came, so the cluster's bigger changes (its picture) never went. Now an output refused for want of credit keeps what builds up for itself (up to 1 s) and the two take turns when both want more than there is (`upload.js`). Simulated: with 600 KB/s the cluster went from 0 to about 3 pictures a second (the HUD about 3 instead of 10); with 1 MB/s about 5 on the cluster and 9 on the HUD.
- Tests: `upload-fair` (new).

## MGU 모니터 1.1.10

- **Big home widget fitted**: on the car the graphs' labels and numbers were cut at the sides and the HMI's own text line and progress bar lay over them. Everything is now drawn inside the layout's safe area (`startWidget.safe`: 9 % each side, 10 % top and bottom; x 40..344 of 384), below the HMI's title row, a little smaller (labels 16, values 22, graphs 34 high); the app storage line shrinks to fit. The big widget turns the HMI's second text line and progress bar off (the small widget keeps them: "CPU · 메모리" and the memory bar).
- Tests: `storage` (big widget: text line and bar off; small widget: the text line).

## Cluster Redline 1.3.59

- **Your GIFs on the HUD too**: the Animation layout shows the same GIFs on the HUD as on the cluster (one copy in `my-pictures/`, so GIFs put in from either display show on both; on the HUD black is see-through). Choosing Animation on the HUD opens the same *Animation · My GIFs* screen. No GIF: the car, as before.
- Tests: `my-picture` (HUD frame and preview).

## GIF 플레이어 0.4.6 (Korean edition)

- **Smooth change on the Animation screen**: when the next (or previous) GIF comes, it fades in over the last picture of the one before, eased, in 0.6 s (op 16 opacity with the GPU renderer: about 36 frames). Without the GPU renderer the new GIF simply replaces the old one.
- Checked in the preview's renderer stream: the old picture's opacity goes 1 to 0 as the new one's goes 0 to 1, then only the new GIF is drawn. Not yet seen on the car.

## GIF 플레이어 0.4.5 (Korean edition)

- **Animation screen black on the car (fixed)**: on the GPU renderer's own dialect (mgu-render/1) the kit's renderer client dropped pixel images ("pixel images need the upstream dialect"), and op 18 went out in the upstream field order, so the GIF never showed and frames could be refused. The Store template's `kit/runtime/renderd.js` now sends them as pixmaps (`X_PIXMAP` once per size, `X_PIXELS` per new frame, RGBA, nearest) when the renderer offers pixmaps, and rewrites op 18 to `x y w h r id` in the frames sent there; the recording kept for the software path is unchanged (`tools/prepare-upstream-apps.py`, `patch_native_pixmaps`).
- Tests: `tests/gif-home-ko.test.js` drives the packaged client as on a renderer with pixmaps (pixmap, pixels, rewritten op 18, no re-upload of the same frame, a new pixmap at a new size).
- Not changed: the main pages are the HMI's own image, so their drawn buttons do not take touch; the bottom bar (다음 항목 / 선택) works them.

## Cluster Redline 1.3.58

- **Smoother Animation layout on the cluster.** The cluster is drawn 20 times a second, but its picture changed only 10 times a second: the Car layout's eight frames a state at 10 a second, and GIFs held to at least 100 ms a frame. Now the Car layout shows, in the second half of each frame's 100 ms, that frame mixed half and half with the next one (the same frames at the same speed, the picture changing every 50 ms); GIFs play at their own delays down to 50 ms a frame (20 a second; 0 or 10 ms still means 100 ms, as browsers play them).
- GIFs already copied from the GIF player keep their old 100 ms frames: choose **Fetch from GIF player** again to copy them at their own speed. At most 30 frames a GIF, as before (longer ones are thinned, their duration kept).
- Frame cost on the PC (Node 8.16.2, the car's version): about 3.8 ms a cluster frame in the Animation layout. Not yet checked on the car.
- Tests: `my-picture` (50 ms delays, the in-between frame).

## GIF Home 0.4.4 (Korean edition)

- **The GPU renderer is installed with it**: the Store entry now requires `idrive7-renderd` 2.1.18, `mgu-inputgate` 1.1.0 and `mgu-deploy` 0.7.17 (as 8게임즈 does), offered by the appsKOR source. Without the renderer the Animation screen was drawn in the HMI's own image: a few frames a second (4) and no touch, only the bottom buttons. With it the kit draws the screen up to one frame per screen refresh and its buttons take taps.
- The Widget preview / Widget settings / Phone pages stay the HMI's drawing (bottom buttons), as before.

## Cluster Redline 1.3.57, MGU Monitor 1.1.9 and Seats Easy Access 0.7.10

- **Cluster Redline**: the settings watermark no longer shows the cafe name "BMW Coding 배움터" or the blog address. The Korean edition keeps the profile picture and 서울II잼님; the English edition shows no watermark. The background photo is unchanged.
- **MGU Monitor**: the mark on the Disks and Apps pages no longer shows "코딩나눔터" or the blog address. The Korean edition keeps "동이/카자미/잼님"; the English edition shows no mark. The background photo is unchanged.
- **Seats Easy Access**: the mark beside the seat no longer shows "BMW Coding 배움터" or the blog address. The Korean edition keeps the profile picture and 서울II잼님; the English edition shows no mark. The background photo is unchanged.
- App code only (`settings-bg.js`, `bg.js`); the Store UI templates are unchanged.

## Cluster Redline 1.3.56

- BC mode screens (Cluster tab): the button and the page summary say **Waze map** (was Waze / Waze · stock map).
- BC defaults: **current media** (iDrive 7) and **media · radio** (iDrive 8) show the **Animation** layout with the clock, on the cluster (the car, or your GIFs) and on the HUD (the car). Pages already set up keep their own screen.
- Tests: `bc-follow`, `korean-ui` (Waze map).

## Cluster Redline 1.3.55

- **One layout: Animation** (the Car layout and My design merged; 애니메이션 in Korean). The design picker lists it once. On the cluster, choosing it opens its GIF screen (*Animation · My GIFs*): with no GIF the car of the Car layout shows (braking, three steps of drift each way, flames, reverse); with GIFs from the GIF player they show instead (driving required once any is chosen; standing still, reverse, turning left / right). On the HUD it is the car, as before.
- A cluster set to My design (`rl-mypic`) reads as the Animation layout, its GIFs kept.
- Tests: `my-picture`, `redline-layouts` (19 layouts, 16 on the HUD).

## Cluster Redline 1.3.54

- **My design without any GIF is the Car layout itself**: with no GIF fetched (or none usable) the picture is the Car layout's own car, braking, drifting, flaming and reversing with the car's G and gear, not one still picture per scene.
- **Back to the Car picture**: *Fetch from GIF player* with every scene left empty removes the copies ("No GIF: the Car layout's own car is shown."). With only some scenes chosen, the driving GIF is still required.
- Tests: `my-picture` (no GIF: the Car layout's states; clearing).

## Cluster Redline 1.3.53

- Final check (performance, errors): a damaged My design copy cut short reported zlib's own error code; it now reads as unreadable like any other damaged one (the driving GIF or the Car picture stands in). No other change.
- Checked: all 75 Cluster Redline tests, the Store builds; every app file parses as Node 8 code (ES2017) with no newer APIs; cluster frame cost (PC): default design 5.8 ms, Car layout 4.6 ms, My design 3.6 ms, My design while fading 6.9 ms a frame; error cases (GIF player off, its port taken, a read error, not a GIF, a GIF gone, damaged copies, no data folder, POST to the share) handled without a crash.

## Cluster Redline 1.3.52

- **My design: five scenes** — driving (required), standing still, reverse, and now **turning left** and **turning right**. A turn is the sideways G, as the Car layout reads it (positive to the left; not yet checked on the car): 0.12 G and up starts it, under 0.08 G ends it, a new scene lasts 300 ms and a shown one 400 ms. A turn without its own GIF shows the other turn's GIF mirrored, then the driving GIF. While My design's picture shows, the G is read every 200 ms even with its small G meter hidden.
- Tests: `my-picture` (turn scenes, hysteresis, mirrored fallback and drawing, G demand).

## Cluster Redline 1.3.51

- **My design: GIFs of any size.** A GIF is fitted to the picture's box (320 x 180, its shape kept, never made bigger) when it is copied from the GIF player, so any size the GIF player accepts (up to 640 x 360, 6 MB) can be used; more than 30 frames are thinned to 30, each kept one lasting as long as those it stands for (the GIF runs as long). Kept compressed as `my-pictures/<scene>.mpic` (1.3.50's `.gif` copies are still read).
- **The driving GIF is required**: *Fetch* does nothing without it ("choose the driving GIF first"); standing still and reverse without their own GIF show the driving GIF (no longer the Car picture). The rows list Driving first.
- **A change of scene fades** over 400 ms (8 steps), the old GIF still moving; when the scene shows the same GIF (the driving GIF standing in), nothing fades.
- Tests: `my-picture` (fitting a 640 x 360, 60-frame GIF, durations kept, drive required, fallback, fade).

## Cluster Redline 1.3.50 · GIF 플레이어 0.4.3

- **New cluster layout: My design** (계기판 표시 설정 → 디자인 변경 → 나의 디자인; the cluster only). The Car layout with your own GIFs in the picture's place, one for each scene: standing still, driving, reverse (from the gear and the speed, held 300 ms; reverse at once). A scene without a GIF shows the Car layout's own picture. Frames play at their own GIF delays, at most 10 a second.
- **The GIFs come from the GIF player.** Choosing My design opens its screen: the GIF player's GIFs (uploaded ones first, then the built-in ones), one picked for each scene with − / +, each shown with its canvas size and file size, red when it does not fit. *Fetch from GIF player* copies the chosen ones into this app's data folder (`my-pictures/`), each checked first (one that does not fit is not kept); then *Next: auxiliary information*. The GIF player is needed only while choosing.
- **The sizes shown on that screen**: recommended canvas 320 × 180 (the picture's box on the cluster), at most 400 × 225, at most 20 frames, at most 1 MB a file (three GIFs at most about 11 MB in memory).
- **GIF 플레이어 0.4.3**: lends its GIFs on this head unit only (`redline-share.js`: an HTTP server on 127.0.0.1:18884, GET `/list` and `/gif?id=`; nothing outside the head unit reaches it). Apps keep their data folders to themselves, hence this instead of reading its files. Update the GIF player and open it once before choosing.
- The layout and its GIF decoder are the parked My picture work (redline-my-picture branch: `gif-decode.js`, `my-picture.js`), now cluster only and fed by the GIF player; its PC copy tool is not used. In the layout picker on the car (the GPU recorder) the GIF goes as a pixel image.
- Tests: `my-picture` (the GIF player's share, fetch and checks, recorder path), `redline-layouts`.

## Cluster Redline 1.3.49

- **New layout: Car** (Redline app layouts, cluster and HUD; on the HUD the car is drawn alone on black, which is clear on the glass: no road, no frame round it, the lamps, flames, smoke and light trails still show). A big animated picture of a car seen from slightly above and behind at night fills the middle and does what your car does, from its own G and gear: reversing lamps in reverse; standing still (under 1 km/h from the car's speed, or in P when the speed is not known) the road stops and the engine idles with a slight shake and thin exhaust vapour; brake lamps and a dipping nose at 0.18 G of braking, cornering in three steps by the sideways G, left and right: from 0.10 G a lean into the bend, from 0.25 G the tail stepping out with a little smoke, from 0.35 G a full drift with thick tyre smoke and light trails; exhaust flames at 0.12 G of acceleration, otherwise driving straight on. A new state must last 150 ms and a shown one stays at least 400 ms, so one noisy sample does not flicker it; a new state fades in over the old one in 0.3 s (the old one still moving), so a change does not jump; 10 frames a second through the cluster render service. Under it a slim rpm bar; the gear on the left, the rpm on the right; along the bottom a small G meter and up to four readouts as chosen (power, torque, G, ...; two with bars in gauge mode). The drive mode colours it, as the Sport dial: in Sport a glowing red neon frame round the picture, a red rpm bar, rpm and GEAR label and **SPORT** (SPORT+) spelt out under the rpm; Comfort a thin blue frame and **COMFORT**; Eco Pro sky blue. Each element moves, sizes and hides on its own (Position / size: Car picture, RPM gauge, Gear, Drive mode, RPM number, G-force meter, Readouts 1-4, M mark).
- While the picture shows, the two G sources are read every 200 ms instead of every second. The vehicle speed (`Vehicle2.statusCarSpeed2`, already watched for the vehicle alerts) is kept for it too, whether the alerts are on or not.
- The pictures are original low-poly 3D renders (a generic white-over-black 1980s hatchback, no logos or lettering), so the body really turns in a drift: 8 states (standing still, driving on, flames, braking, reverse, three cornering steps) x 8 frames at 320 x 180 in one 256-colour palette (`car-meter-frames.js`, 610 KB; the HUD's set 240 x 135, `car-meter-hud-frames.js`, 155 KB), scaled to the element's size once per state; the left drift is the right one mirrored. Made by `tools/car-meter/render3d.py` (Python 3, no packages; see its README).
- Not yet checked on the car: which way round the lateral G is (taken as positive to the left, ISO 8855).
- Tests: `car-meter` (new); `redline-layouts`, `redline-layout-parts` (19 layouts, 16 on the HUD).
- Merged with 1.3.48's menus: the Car layout is in the design picker after the two Jam layouts (the picker's rows fit above Back). Fix: in the layout picker on the car (the settings screen recorded for the GPU renderer) the Car preview stopped the screen (`Recorder.blit: not a layer`); the picture now goes there as a pixel image. `redline-layout-parts`: the Car layout's parts overlap a little where they meet, so it allows up to 40 differing pixels there.

## MGU Monitor 1.1.8

- **Home widget: CPU and memory graphs.** The big widget now draws the whole head unit's CPU and memory (RAM) use over the last 30 minutes (the app's 10-second samples, 0 to 100 %), the current values on the right, orange on a CPU / memory rise or a suspected leak. The app storage line stays at the bottom (red at the warning threshold). The small widget shows `CPU · RAM` with a memory bar, and the storage text and bar during a storage warning.
- The big widget is redrawn only when a sample, the disks, the theme or the language changed (before: every second).
- Widget texts are kept in `main.js`, so `app.json` is unchanged apart from the version and the SDK-free UI templates stay valid.

## GIF Home 0.4.2 (Korean edition)

- **Full view (전체보기)** on the Animation screen: a new button under the speed shows the GIF alone across the whole screen, in the middle of the screen (aspect kept, black around it; without the GPU renderer in the largest part of the HMI's image centred on the 1920 x 720 screen, as that image sits 36 px left of and 18 px above the middle), without the tabs, the right-hand panel or the bottom bar (with the GPU renderer the screen is "chrome": false). A tap anywhere, or the controller's press (the whole screen is one target), brings the menu screen back with the tabs for 5 s. Without the GPU renderer the HMI still draws its bottom bar; any of its buttons leaves full view first. Opening the screen again starts on the menu screen.
- The label is kept in `main.js` (`app.json` only changes its version), so the Store UI template stays valid. `tests/gif-home-fullview.test.js` runs the packaged app and renders both views.
- Not yet checked on the car.

## GIF Home 0.4.1 (Korean edition)

- **Animation screen (애니메이션)**: the GIF across the screen at its own speed through the GPU renderer (mgu-renderd: up to one frame per screen refresh; without it a few frames a second, with a notice). Bottom buttons **이전 / 다음 / 애니메이션 설정**; Previous goes back to the GIF played before without changing the playback mode; the settings open over the animation (the kit's sheet: mode, single GIF, group, interval, pause, picture fit, speed), or the Widget settings page where the kit does not run the screen. Opened from page 3.
- **Five pages**: 위젯 미리보기 → 위젯 설정 (the phone page's playback settings, and each GIF in or out of the selected list; the Library page is merged into it) → 애니메이션 → 애니메이션 설정 (picture fit, speed, GPU renderer / without) → 휴대폰 연결. Diagnostics left the page cycle and opens with its button. Widget and animation share one playback setting.
- The **renderer** setting is now the Animation screen's (default GPU renderer); the main pages stay on the HMI's own drawing. The template's kit `display.js` serves the screen marked `"gpu": true` (`tools/prepare-upstream-apps.py`).
- The bullet before "재생 중" was a character the Korean font lacks (drawn as "?"): now `·`. `tests/gif-home-ko.test.js` checks every non-ASCII character `main.js` draws against the font; `tests/gif-home-animation.test.js` is new.
- **Playlist picker** (Widget settings → 재생 목록 · 목록 만들기): a window with every GIF; pressing GIFs numbers them in that order (again: out, the rest close up), with a preview of the GIF the focus is on; **확인** plays just those, in that order (Sequential), so two picked means two in turn; **페이지** jumps 6 rows. It replaces the long in-page order and add / remove lists.
- **Animation screen split, no Animation settings tab**: the GIF on the left (a 3:2 GIF, e.g. 540 x 360, fills its 1080 x 720 of the 1920 x 720 screen; others are fitted whole), on the right its name, big **< 이전 / 다음 >** buttons, **애니메이션 속도** (the Animation screen's own) and, in orange, that the order follows Widget settings. The buttons are page targets: a tap, or the iDrive controller's knob through them, with the GPU renderer. The tabs and the bottom bar are hidden (the screen switched to "chrome": false and placed again, as on a layout change); a tap on the GIF shows them for 5 s, as do the bottom buttons and opening the screen. Four pages; the GPU renderer choice is on the Animation page. Which GIFs play follows Widget settings; the widget's fit and speed are on Widget settings (위젯 그림 맞춤, 위젯 속도).
- **Page 3 is the Animation screen**: paging onto it opens the screen, with the page tabs still on top (Animation selected; in the kit's header with the GPU renderer, where a tapped tab goes to that page). BACK returns to page 3, Page goes on to 4. The **애니메이션** bar button is gone (six buttons again).
- **Renamed GIF 플레이어** (car menu, widget, phone page, Store listing).
- **New look for the pages** (`look.js`, GIF Home's own drawing code in the style of the owner's other apps' settings): the five pages as tabs on top with the version, rows as cards with a value button on the right, the row the controller is on lit with a red bar, the current GIF dimmed behind. **다음 항목** moves between the rows on every page but Phone connection and Diagnostics; **선택** presses the row's button.
- Not yet checked on the car: the GPU drawing of the Animation screen, its sheet and buttons.

## Phone Terminal removed

- **폰 터미널 (한국어)** (`mgu_phone_terminal_ko`) and its bridge (`mgu-phone-bridge` 0.1.7) are no longer offered by this source: the app, the bridge, their templates, tests and catalog entries are removed. GIF 홈 (한국어) and `mgu-gif-net` stay. A copy already installed on the car stays installed; uninstall it there if it is not wanted. Phone Terminal is still offered by its original source, NamelsMissing/mgu-apps.
- The license note is now `NOTICE.gif-home.md`; the test is `tests/gif-home-ko.test.js`.

## GIF Home 0.4.0 and Phone Terminal 0.1.7 (Korean editions, new)

- **GIF 홈 (한국어)** (`gif_home_ko`) and **폰 터미널 (한국어)** (`mgu_phone_terminal_ko`) added: GIF Home and Phone Terminal from NamelsMissing/mgu-apps @ `58d26d3` (GPL-3.0; see `NOTICE.gif-home-phone-terminal.md`). Every text on the car is Korean (`apps/<id>/app.json` `translations.ko`, through the kit's translation), and the phone pages are Korean when the phone's language is Korean (English otherwise). iDrive 7 only, as the originals. GIF 홈 has its own icon (a picture supplied by the repository owner), also as the home widget's preview image.
- Their native helpers come along under their upstream ids: **`mgu-gif-net` 0.1.0** (unchanged) and **`mgu-phone-bridge` 0.1.7** (serves the Korean app id `mgu_phone_terminal_ko` first, then `mgu_phone_terminal`; Korean phone page). Install one Phone Terminal edition at a time.
- The Korean templates are prepared with `tools/prepare-upstream-apps.py` from the appsKOR kit at `87d450d2` (the same kit as MGU Monitor), SDK-free. The tool refuses a CRLF `localization/ko-additions.tsv` (a Windows checkout), whose fingerprint the car would not match.
- Tests: upstream's GIF Home and Phone Terminal tests, and `tests/gif-home-phone-terminal-ko.test.js` (both Store packages built and unpacked, Korean text and font coverage, both phone pages as a Korean and an English phone, the bridge's app id).

## Parked Games 0.2.4 (Korean edition)

- Renamed **8게임즈** (it has eight games).

## Parked Games 0.2.3 (Korean edition)

- Renamed **6게임**, with the paddle-duel icon.
- Korean text now shows on the car. The GPU renderer (`mgu-renderd`) keeps every app's glyph atlases on one shared texture (two 1024 x 4096 shelves, first come, first served). The full Korean atlas (2,557 glyphs, 2976 px tall) was refused ("glyph atlas texture full") once the games' Latin atlases had filled the shelves past 1120 px, so every Korean text was left out. `tools/prepare-games.py` now cuts it to the glyphs the Korean catalog uses: 717 glyphs, 752 px, with its own cache key.

## Parked Games 0.2.2 (Korean edition, new)

- **주차 게임** added: MaxxxFoka's Parked Games (MIT, from `jaimeen77-cmyk/idrive7games_fork` @ `5c6ac21`), eight games for a parked car, every on-screen text in Korean (`apps/parked_games/app.json` `translations.ko`, 260 texts; the texts the games drew untranslated now go through the kit's translation). iDrive 7 only, as the original; needs the GPU renderer (`idrive7-renderd`) and the controller gate (`mgu-inputgate`) from a source that offers them (e.g. appsKOR). Its Korean template is prepared with `tools/prepare-games.py`; `tools/store-build.js` copies an app's `storeSourceDirs` (the `games/` folder) and takes `storeMguHmi` when an app names one (others unchanged).

## Cluster Redline 1.3.48

Menus reorganised as the user asked:
- **Basic**: *App operation* (Start = auto start too, Stop = no auto start; the separate App auto start row is gone), *Settings per driver*, *HUD lamps* (Lead-car headway, HUD turn signals, Door-open warning, each with its Position / size), *Vehicle preset* (vehicle type, power unit, torque unit, shift alert RPM Sport and Comfort / Eco). Menus inside a tab (`SUBMENUS`), Back to their row.
- **HUD and Cluster tabs**: Sport / All modes RPM display (BC mode on both), *Design* (a design, then its auxiliary values: gauges, text or none), Position / size, *BC mode screens*. The default design's top alert bar and circle beside the gear are the first two Redline layouts (*Jam top alert bar*, *Jam circle alert*). The separate Auxiliary information row is gone (it follows the design).
- **BC mode on the HUD**: the HUD's RPM rows can be BC mode; its pages (`bcHudPages`) are its own, Set screen / No change / This page now; the HUD shows the Redline HUD in BC mode. `setNow({cluster, hud})`; `bcModeNow(cfg, mode, 'Hud')`. Data demand counts BC mode as showing the face (the cluster's too).
- **BC pages**: no *Left out* (the stock cluster still shows such a page, so it put the count out of step; a saved one counts as No change; every page is counted). New defaults (iDrive 7): no display Waze (HUD no change); efficiency Analog needle / average speed, outside temperature text; trip Tyres & trip (HUD Jam top alert bar) / outside, battery voltage, average speed, average economy text; torque G-force + RPM rings / boost, oil gauges; G-meter Jam top alert bar / power, torque gauges; media Jam top alert bar / clock. Set screen: design, then auxiliary values, then Position / size.
- **Navigation tab**: no Vehicle alerts row; always all of them (set at the start), hidden only in Position / size.
- Tests: `bc-hud` (new), `bc-follow`, and the settings tests for the new menus.

## Cluster Redline 1.3.47

- **Favorites and settings per driver in BC mode**: loading a favorite, or a driver's settings at a driver change, set the cluster's design over the stock BC page's own screen until BC was pressed again. Now the page in step gets its screen back right after (the page count, `bcIndex`, was never in a favorite or a driver's settings, so it stays in step).
- Tests: `bc-follow` (favorite loaded in BC mode), `driver-profiles` (applied hook).

## Cluster Redline 1.3.46

- **Cluster (Kombi) values taken out.** The BC button check showed `KombiIF.statusKombiSelection` (1.3.39) and the All cluster (Kombi) values screen read every cluster value (1.3.44); on the user's car none of them follows the stock BC page (2026-11-23: 28 presses, 47 of 49 values received, only timers and clocks changed), and the cluster's diagnostic description (KOMB_G11) has no current-page status either. So they are no longer added at install (`traffic-config.js`: no Kombi input, no Kombi scan) and the screen is gone. The BC button check keeps the left stalk's value, now with the BC presses counted.
- Tests: `bc-diag` (stalk only, no Kombi at install).

## Cluster Redline 1.3.45

- **BC presses are counted whenever the app runs**, BC mode chosen or not. Until now the left stalk was read only while a cluster RPM row (Sport / All modes) was in BC mode, so a BC page changed while neither was would put the count out of step once BC mode was chosen. Only the screens (each page's Redline screen, Waze) still wait for BC mode. *Start: the first page* now resets the page only when the app starts, not when a setting changes.
- Tests: `bc-follow` (counted without BC mode, in step when BC mode is chosen again).

## Cluster Redline 1.3.44

- **All cluster (Kombi) values** (Cluster tab → BC mode → BC button check → All cluster (Kombi) values): the car does not say which stock BC page shows in `KombiIF.statusKombiSelection` (only "no value" on the user's car), so the page could only be followed by counting presses, which goes out of step when BC is pressed before the app starts. To find whether another value of the cluster follows the page:
  - at install (Store build on the head unit, from the car's own catalog) every field and event of the cluster's interfaces (a name with "Kombi") with a valid getter / notifier or eventId is added read only (`traffic-config.js` `scanKombi`, at most 80 per interface);
  - the screen reads them all while it is open (getters every 2 s), each one's changes counted, the ones that changed most first, with its last values, next to the BC presses counted since it opened; a value that changed as often as BC was pressed is shown blue (a candidate for the BC page). Nothing is sent to the car.
- Tests: `bc-diag` (scan, install-time scan, presses).

## Cluster Redline 1.3.43

- **Next turn is its own HUD part** (Navigation tab → Position / size → Next turn): the `Then [arrow] 120 m` line, until now drawn inside Direction under its distance, is moved, sized and hidden on its own. Its default place is where it was drawn (under Direction's distance), placed from Direction's own place so it follows Direction. Direction keeps its full-size distance.
- **Received turns** (Navigation tab → Navigation display → Received turns): to see what a phone navigation (T map, Kakao Navi through CarPlay / Android Auto) or BMW's own guidance sends, e.g. for a highway exit.
  - The screen shows the last 10 turns, newest first. Each line has the time, the source (guidance / route list / stock HUD, CarPlay / AA / BMW), the kind, every plain raw field as it came (`branchType=7`, `direction=6` ...), the distance, the description text and what the HUD drew (highway picture, arrow ...). The same turn again only updates its distance.
  - **Record to a file** (off by default) writes `nav-probe.log` in the app's data folder: one JSON line per new turn with the whole turn as received, and the route's event list when its first turn changes. At most 1 MB, then one older file `.1`. Read only; nothing is sent to the car.
- Tests: `nav-probe`, `next-turn` updated.

## Cluster Redline 1.3.42

- **BC mode** is now a choice of the Cluster tab's RPM rows (Sport mode / All modes RPM display: Redline app / Stock display / BC mode), instead of an on / off of its own: the drive modes set to it follow the BC button; in Sport its own row decides (Redline there over an All modes BC mode). The presses are counted in every drive mode while any row has BC mode, so the pages stay in step; a page's screen is applied only while the drive mode is in BC mode (and again on coming back to it). A "no change" page shows the Redline cluster as it is. 1.3.40–1.3.41's on becomes All modes: BC mode.
- The screen is now **BC mode screens** (iDrive 7 / 8, the pages, This page now, where to start, the BC button check).

## Cluster Redline 1.3.41

- Follow the BC button → **Set screen** has a third step: after the auxiliary values and the design, the Cluster tab's **Position / size**; leaving it (Back) keeps the page's setup with every cluster position, size and shown / hidden setting, applied again when BC comes to that page (after the design's own layout). Leaving Position / size untouched keeps the positions as they are. Pages not set up this way (the defaults) still change only the design, the auxiliary values and the alert style. The list marks a page with its own positions ("own position").

## Cluster Redline 1.3.40

- **Follow the BC button** (Cluster tab → Follow the BC button, off by default): each stock BC page of the cluster gets its own Redline cluster screen — its auxiliary values and its design (Set screen: the auxiliary picker, then the design picker) — or Waze / the stock map (the Redline cluster steps aside), or no change, or is left out of the round. iDrive 7 and iDrive 8 lists.
  - The car does not say which BC page shows: the BC button check on the user's car (1.3.39) showed the cluster's selection sending only "no value" (65535:4294967295) and the left stalk sending 64 while BC is held. So the pages are followed by counting the presses, in the cluster's own order as photographed (iDrive 7: no display → efficiency · consumption → trip data → torque · power → G-meter → current media).
  - The page reached is kept for the next drive (or the first page, a setting); "This page now" puts them back in step after the stock page was changed another way.
  - A Redline page shows the Redline cluster in every drive mode; Waze steps it aside; no change leaves the drive mode rules. A change made by hand on the Cluster tab stays until BC is pressed again. Positions and sizes stay the driver's own.
  - Defaults as the user asked: no display → no change; efficiency → Waze; trip data → tyre design + outside temperature, battery voltage, average economy, average speed; torque · power → G-force; G-meter → torque and power; current media → clock.
  - Saved in favourites (on / off, list, pages, where to start); the page in step is the car's.
- The BC button check moved into that screen (its button).

## Cluster Redline 1.3.39

- **BC button check** (Cluster tab → BC button check): what the car sends when BC is pressed — the cluster's own BC selection (`KombiIF.statusKombiSelection`) and the left stalk's switches (`Light.IndicatorSteeringColumn`), read only, added at install where the catalog has them (**reinstall / update from the Store**), read once the screen is opened. It shows each value now, how often it changed and the last ten, newest first: whether each stock BC page comes back with its own value decides how following the BC button can be built. The signals are those chyiz's idrive7-cluster-metrics reads (GPL; facts only, no code taken).
- Cluster tab: six rows, a little tighter.

## Cluster Redline 1.3.38

- Lead-car headway badge drawn as the user's reference: the car ahead seen from the front (the cabin an outline, the body filled) over two gap bars, the time gap beside it in thin figures (`1.8s`) in its colour step, and under them the distance (blue-grey) and the closing speed (amber when closing in). 112 x 60 at 100 %, a little higher (y 238).

## Cluster Redline 1.3.37

- **Lead-car headway on the HUD** (HUD tab → Lead-car headway: Off / Simple / Detailed, off by default; Position / size). The car ahead as the ACC / front radar measures it (`de.bmw.dass.GapVehicleAhead`: `GapVehicleDrivingAhead`, `DataFrontVehicle`, `DataFrontVehicleExtended`), added at install where the car's catalog has it (**reinstall / update from the Store**), subscribed only while the badge is on, read only. Shows the time gap at our speed (`distance ÷ speed`, from 12 km/h), the distance, and in Detailed how fast we close in (negative) or fall back, from the gap's change. Colour steps: under 1.0 s red, 1.0–1.5 s amber, 1.5 s and over cyan. Its own overlay layer between the turn arrows under the RPM face; nothing else gives way. The screen shows the raw values the car sends (status, gap, gapX, object, qualifier), since the signal has only been seen on a G30 (the field names, values and the 0.0625 m scale are those chyiz's idrive7-cluster-metrics found, GPL; facts only, no code taken). Cars without the signal: quietly nothing.
- HUD tab: seven rows, as tight as the Basic tab's, above its notes.

## Cluster Redline 1.3.36

- **Next turn on HUD moved into Navigation display**: Navigation tab → Navigation display opens its own screen, the drive modes (All drive modes / Except Sport / Stock display) and the next turn on the HUD on / off; the row reads e.g. `All drive modes · Next turn On`. The Navigation tab is back to five rows.

## Cluster Redline 1.3.35

- **Next turn on the HUD** (Navigation tab → Next turn on HUD, on by default): when the turn after the next one follows within 250 m, the HUD's direction part shows it under the distance: "Then", its small arrow and how far behind it is (e.g. `Then ↰ 120 m`). From the route's event list the app already reads every second (GuidanceEventList, up to six events): its second event, the gap from the two events' distances to the destination, never a turn already passed; shown only while the list's first turn is the one on the HUD. Now read with BMW's own guidance too (before: phone guidance only). HUD only; the cluster is unchanged. A phone may send its second turn only close by, so with CarPlay / Android Auto it shows only then. Written for this app; the way to tell the gap is the one the App Kit's Redline uses (MIT).
- Navigation tab: the two notes moved below the rows (they overlapped the sixth row).

## Cluster Redline 1.3.34

- **Basic → Settings per driver** opens its own screen: settings per driver, the greeting at the engine start and the goodbye when the engine is switched off, each on / off (both on by default), with whose settings are in use and what the greeting did last.

## Cluster Redline 1.3.33

- **The greeting on the cluster did not show** (1.3.28-1.3.32): the cluster's centre is the stock map's slot, and a layer there is seen only while it asks for the slot (contend), as the Redline cluster face does; the greeting's layer did not ask, so it stayed under the stock map. It now asks while shown and hands the slot back when it hides.

## Cluster Redline 1.3.32

Fixes from the 1.3.31 performance and bug check:
- **The goodbye never showed** (1.3.29-1.3.31): the background loop handed the gear to the greeting in the place of the time, so the engine switched off in P was never seen as such. Now the gear arrives where it belongs; a test drives the real loop from the engine start to the engine off in P.
- Turn signals → Position / size: selecting a blind spot part (both, left, right) forced the Redline HUD face on even in a mode set to the stock HUD; it now leaves the face as the mode has it, as the turn arrow parts do.
- Settings per driver row: auto start-stop restarts at the lights wrote "greeting skipped (restart within 3 min)" over the last greeting each time; only a stop of 1 to 3 minutes is noted now.

## Cluster Redline 1.3.31

- The driver greeting and the goodbye show for **5 s** (10 s in 1.3.29-1.3.30), on the HUD and the cluster.

## Cluster Redline 1.3.30

- The driver greeting came when a door was opened, not at the engine start: the head unit wakes with the door and the key's driver then replaces the account it woke with, which was greeted as a driver change. A driver change is now greeted at once only while the engine runs; otherwise the greeting comes at the engine start, as meant.

## Cluster Redline 1.3.29

- The door-open warning no longer moves the Redline cluster face aside for the car's own warning (the HUD picture is enough, user); the HUD picture is unchanged.
- The driver greeting shows for **10 s** (was 3), on the HUD and the cluster.
- **Goodbye when the engine is switched off**: `홍길동님 안녕히 가세요` (Goodbye, name) for 10 s on the HUD and the cluster when the engine stops in P, or is put in P within 5 s of stopping. An auto start-stop stop (in D) has none. Shown at once; dropped when no display is left within 8 s (the HUD goes dark with the ignition, the cluster a little later). The gear is read for it while settings per driver are on. Not for eDrive (plug-in hybrid) cars. The settings per driver row shows it too (goodbye shown / missed).

## Cluster Redline 1.3.28

- **Hood and trunk in the door-open warning**: an open hood or tailgate shows on the HUD picture in red (the hood lifted, the rear window and tailgate red) and the cluster gives way as for a door. Their switches come in the same door status, but their names have not been seen on a car yet: they are found by name (hood / bonnet / Motorhaube, tailgate / trunk / boot / Heckklappe; not their windows, locks or lights). Basic → Door-open warning shows the names found (or "not found") and the other items the car sends, to fix them if needed. The Position / size preview shows the hood and trunk open too.
- **Driver greeting on the cluster**: the same words on a dark card in the middle of the cluster's centre display, for the same 3 s; the Redline cluster face steps aside meanwhile, as the HUD one.
- **Driver greeting conditions**: when it was not shown, the reasons were a restart within 3 minutes of the engine stopping (taken for auto start-stop) and no display ready within a minute. Now a short stop counts as a new start when a door was opened while the engine was off, the greeting waits up to 3 minutes for the HUD or the cluster, and it is shown on whichever is ready. Basic → Settings per driver shows what the greeting did last (shown / skipped: restart within 3 min / missed: display not ready, with how long ago).

## Cluster Redline 1.3.27

- Door-open picture: the tail lights are two, one a side, apart in the middle of the tailgate as on a BMW, each an L round its corner (was one band across).

## Cluster Redline 1.3.26

- Door-open picture: only the open doors are red. The hood, roof and tailgate are no longer washed red while a door is open (red means open, and they are not).

## Cluster Redline 1.3.25

- The blind spot signs are placed in the turn signals' own **Position / size** screen, as three more parts after the arrows (both blind spot signs, left, right), instead of a separate Blind spot position / size button. They still move and size apart from the arrows. While any of these parts is selected the arrows and the signs show together as a preview.
- **Door-open picture redrawn** like the car's own door display: a silver car seen from above with soft shading, dark windscreen and rear window, a large panoramic roof and the mirrors; an open door is drawn swung out from its front hinge (dark trim, red frame) and, while any door is open, the hood, roof and tailgate are washed red. The picture is wider for the open doors (90 x 112 at the default 75 %, was 72 x 112), still centred.
- HUD display settings: the HUD turn signals row adds “Blind spot on” to its value while the blind spot warning is on.

## Cluster Redline 1.3.24

- **Blind spot warning: its own Position / size** (HUD turn signals screen → Blind spot position / size): both signs together, or the left or right one alone, moved, sized (20..200 %) and hidden apart from the turn arrows. Moving or sizing the turn arrows no longer moves the signs; by default they sit under the default place of the arrows, as before. While it is open both signs show as a preview, even with the warning off. Kept with favourites and settings per driver like the other turn signal settings.

## Cluster Redline 1.3.23

- **Blind spot warning picture redrawn**: seen from above like the car's own display, our car (blue, large) in its lane, the dashed lane line, and the car in the blind spot (smaller, its nose just below our car's middle) with detection waves between them; no time figure. Only the other car and the waves take the warning colour: amber while a car is there, red with the turn signal towards it. By default it now sits **under** each turn arrow, centred on it (51 x 54 at 100 %), instead of beside it; it still moves and sizes with the turn arrows.

## Cluster Redline 1.3.22

- **Blind spot warning** (HUD tab → HUD turn signals screen → Blind spot warning on / off, off by default): when a door mirror's lane change lamp is lit, an amber car sign shows beside that side's turn arrow on the HUD (outside it), red when the turn signal is on towards it or the lamp flashes. Its own overlay layers; they move and size with the turn arrows. Read from the body controller (BDC 0x40, identifier D347) every 300 ms while it is on and the engine runs, read only through the kit's ReadOnlyDiag (only 22 D3 47 is sent; writes cannot leave the head unit); stale after 3 s; a refusal stops the reading. Facts as akakingj's myapp-id7 Redline and mlurker's HUD signals found them; code written anew (`blind-spot.js`, `blind-spot-overlay.js`, credited in NOTICE).

## Cluster Redline 1.3.21

- The driver greeting moves up into the upper half of the part of the HUD the driver sees (iDrive 7: x 120..605, y 100..378, from car photos, as appsKOR's Redline measures it): y 140..204 instead of 286..350. While it shows (3 s), the Redline HUD face steps aside (reason `greeting`) so the words do not sit on the gauges; the other overlays (turn signals, door picture, alerts) stay.

## Cluster Redline 1.3.20

- The door-open picture now sits **in the middle of the HUD** below the RPM face and the turn arrows (75 % size), and has its own **Position / size** (Basic → Door-open warning → Position / size: move, size, hide; the preview shows every door open). The Basic row opens a door-open warning screen (on / off, what it does, the input state). The place and size go with settings per driver and favourites.

## Cluster Redline 1.3.19

- **Door-open HUD warning** (Basic tab, on by default): while any of the four doors is open, also standing still, the HUD shows the car from above left of the RPM face, open doors drawn open in red (`door-alert.js`, its own overlay; re-drawn only when the open doors change). From `DoorsWindowsRoofMirrors.CentralLockingSystemAndPanelStatus` (each door's switch, open = 1 or `..._OFFEN`, as appsKOR's Ambient Config reads it), added read-only at install when the car's catalog has it (`traffic-config.js`; desktop installer patch v17 the same). The row shows how many doors are open, or that the input is not installed.
- While a door is open the **cluster display gives way** (as for route guidance), so the car's own door-open warning is not covered; it comes back 2 s after the last door closes. The HUD is not affected. The row is now "Door-open warning".
- Basic tab rows are a little shorter so the ninth row fits.

## Cluster Redline 1.3.18

- The driver greeting now comes **when the engine starts** (RPM from stopped to running), not when the app starts: the first start since the app started, or after the engine was off for 3 minutes or more, so auto start-stop restarts are not greeted. A driver change while the app runs is greeted at once. An eDrive car (may start without its engine) is greeted when the driver is recognised, as before. When the engine starts before the driver is recognised, the greeting waits up to 15 s for the name, then says a plain hello. The worker reads the engine speed for it while settings per driver are on, whatever the faces show.

## Cluster Redline 1.3.17

- **Driver greeting**: with settings per driver on, a recognised driver (when the app starts, or on a change) is greeted on the HUD for 3 s: `홍길동님 안녕하세요` (English: `Hello, name`), a plain hello without a name. A cached name shows at once; a new driver's name once read (or a plain hello when it cannot be). Its own overlay layer in the middle below the RPM face; it waits for the HUD renderer, at most a minute (`driver-greeting.js`, `greeting-overlay.js`).

## Cluster Redline 1.3.16

- Settings per driver also keeps the **Position / size save slots** (HUD, cluster and NAV tabs, three each) per driver; drivers already kept start with the shared slots.
- Performance check (`docs/REDLINE-PERFORMANCE-1.3.16.ko.md`): HUD and cluster rendering measured next to 1.2.58 on the same machine and kit, three runs of 1,500 frames per case: within run-to-run noise (±10 %), the same memory. New `tools/cluster-redline-features-benchmark.js` measures the 1.3.x additions per worker frame: turn signals in the HUD image and on their overlay, the vehicle alert overlay, sign recognition and route event decoding, driver switches.
- The vehicle alert overlay re-sent its whole image (~100 KB) at every step of the car's distance text; the distance now shows in 50 m steps (0.1 km from 1 km): approaching a camera at 60 km/h, 30 uploads instead of 135, about 36 KB/s instead of 160.

## Cluster Redline 1.3.15

- Settings per driver now keeps the **favourites** (Favorites tab, five slots) per driver too; before, all drivers shared them. On the update, every driver already kept starts with the favourites they all shared, then each keeps their own (`driver-profiles.js` `migrate()`, also used for any key added to the per-driver set later).

## Cluster Redline 1.3.14

- Settings per driver shows the driver's **name**: `On · 홍길동 (2 / 3)`. The name is read from `personalization.UserAccount` (`name`, else `firstName`; the proxy is in the package from the kit template, all instances), asked on the instance the account reference names, once per driver change (given up after 15 s), and kept in `driver-profiles.json`. Without a name the number shows as before. Not yet seen on a car.

## Cluster Redline 1.3.13

- **Settings per driver** (Basic tab, off by default): the head unit's current user account (`personalization.SessionManager.currentUserAccountReference`, read every 5 s, as Cluster Info in appscluster_fork does) picks whose settings are in use. Each driver keeps the favourite-style whole setup (without the vehicle preset and auto-start, which belong to the car) in `driver-profiles.json`: a change is kept for the driver at the time, a driver seen again gets theirs back in one write, a driver seen for the first time keeps the current settings. The row shows `On · Driver 2 / 2`, or that the driver cannot be read. Read directly from the settings host (not through the worker's demand set), only while on; the package already carries the SessionManager proxy from the kit template.
- The Basic tab no longer shows the orange renderer / display-area notices (the user guide keeps them); every Basic row is the same height.

## Cluster Redline 1.3.12

- **Navigation colours**: the NAV tab's Navigation colour screen now sets both the **arrow colour** (turn arrow and the recommended lanes) and the **text colour** (distance, road name, exit name), each orange / green / blue / white, with a live preview. The text was always white before. Defaults are unchanged (blue arrow, white text); a saved grey arrow, no longer offered, becomes white. The text colour (`navTextColor`) is kept outside app.json, like the turn signal colour, and is part of favourites.

## Hangul in the apps again (Circuit 1.0.5, Cluster Redline 1.3.11, MGU Monitor 1.1.7, Seats Easy Access 0.6.16)

- On an iDrive 8 car, once appsKOR's GPU renderer (`idrive7-renderd`) was installed, every Korean text inside the apps came out blank (the HMI's own titles, Latin letters and numbers still showed), in Cluster Redline too. The runtime connects to that renderer before the Store's `mgu-render`, and it keeps every app's glyph atlases in one shared texture, two 1024 x 4096 columns, first come first served until it restarts. The Korean atlas needs one stretch of 2976 rows; after the HUD / cluster / number atlases took more than 1120 rows of each column it no longer fitted ("glyph atlas texture full").
- The kit runtime from appsKOR (appsKOR_fork 44b159e) sends an atlas taller than 512 rows as pieces of at most 512 rows (Korean: 6), each with its own id, and records one glyph run per piece; the text is drawn pixel for pixel as before. All eight runtime templates now carry those `kit/fonts.js` and `kit/record.js`; only these two files change.
- New versions so installed cars get it as an update.

## Cluster Redline 1.3.10

- **License: permission required.** From this version Cluster Redline's own code, drawings and screens are licensed by 잼님 (jaimeen77) under `apps/cluster_redline/LICENSE` (all rights reserved): installing it from this repository / its MGU Store source and using it privately in your own vehicle is allowed; copying, redistributing, modifying, putting it into other apps or commercial use needs prior permission. Versions up to 1.3.9 were MIT and stay so.
- Components by others keep their licenses (`apps/cluster_redline/NOTICE`, `NOTICE.cluster-redline.md`): `cluster_render_client.js` MPL-2.0 (its license text moved from `LICENSE` to `NOTICE`, still shipped in the package), the runtime kit, the Redline HUD drawing and the drive mode mappings MIT, the font OFL-1.1, the `patches/` GPL-3.0-or-later.
- No functional change; the version is raised so installed copies get the new license files.

## Cluster Redline 1.3.9

- Vehicle alerts now use the inputs the 2026-11-14 drive logs (speed-probe, speed-probe2) actually showed. In the first log the route event query passed only with an empty type list and returned no events; `speedLimitAssistInfo` was always `NO_VALUE`. In the second, the camera sign recognition delivered speed limits and 13 children signs. So:
  - **Speeding** and **children signs** come from the camera sign recognition again (`traffic-signs.js`, `traffic-live.js` restored from 1.2.57): the TSR class must agree with the camera's SPEED_LIMIT (2/6/8/10 = 10/30/40/50 km/h, the pairs in the log), speeding at limit +3 km/h for 1 s, children signs for 6 s with 30 s between alerts. Replaying speed-probe2 gives speeding in the 30 zone at 04:51:21, 04:52:02, 04:52:27 and children signs at 04:51:51, 04:52:39.
  - The three inputs (`Vehicle2.statusCarSpeed2`, `TrafficSignRecognition`, `SignRecognitionFrontCamera.TrafficSignRecognitionFrontCamera`) are added read-only at install when the car's catalog has them (`traffic-config.js`; desktop installer patch v16 does the same, parity tested).
  - **Speed cameras** stay on the route events; the empty type list (the one the car accepted) is the last fallback. No speed camera event was in either log, so this is still unverified; the status line shows it.
- NAV tab status line: sign recognition / camera / speed receive counts and the speed camera replies.

## Cluster Redline 1.3.8

- **Vehicle alerts on the HUD** (NAV tab → Vehicle alerts: off / speeding / school zone / speed camera / show all). Read from the car navigation's own route events with the existing read-only `GuidanceEventList.queryContent` (`INCLUDE_SPEED_CAMERA`, `INCLUDE_SCHOOL_ZONES`, `INCLUDE_SPEED_LIMIT_ASSIST`; if the car refuses the set, each kind is asked alone and only accepted ones are kept). Speeding is the car's own `speedingInfo: TOO_FAST`; school zones show from 300 m and inside; speed cameras from 1 km, section cameras with their average speed and while inside. Shown on an overlay layer of their own above the stock or Redline HUD; the speeding and children drawings are the 1.2.54-1.2.57 ones, the camera icon is new.
- The NAV tab's Position / size has a **Vehicle alerts** part (move, size, hide; the preview shows all three). The NAV tab shows the alert input: replies, alert kinds in the last reply, whether one is shown.
- Audit of registered vs. demanded signals: cluster yield to Waze now also subscribes the phone's guidance flags (`projectedGuidanceActive`, `projectedGuidanceMetadataAvailable`) when HUD navigation is off; before, only the guidance channel's provider was read. Every other registered input is in the demand set for the features that use it (lane guidance joins while CarPlay guides, by design).

## Cluster Redline 1.3.7

- HUD turn signals never appeared because the car's turn signal fields were never subscribed. The worker subscribes only to what `data-demand.js` lists for the current settings (`demand-signals.js`), and `de.bmw.body.Light` was not in that list, so no notification ever reached the app since 1.3.0 (the Position / size preview draws without the signal, so it looked fine). The two indicator fields are now in the demand set whenever HUD turn signals are on.
- The direction is no longer cleared every frame while the light module has not reported availability (only on an error, or when a provider that was available goes away), as Cluster Info does.
- The HUD turn signal screen shows the car's input: notifications received, the last direction, and whether the arrows are drawn in the Redline HUD or as the overlay.

## Cluster Redline 1.3.6

- HUD turn signals are drawn into the Redline HUD image while it is on screen (its layer shown and the HUD slot not held by the stock HUD or another app), so they are part of the same picture; otherwise the overlay layers of 1.3.5 show them above the stock HUD. The overlay steps aside only once a Redline HUD frame carrying the arrows has been sent, so there is no gap when the Redline HUD comes up.

## Cluster Redline 1.3.5

- HUD turn signals still did not appear with 1.3.4. They were drawn into the Redline HUD image, a content layer that gives way to the stock HUD, so with the stock HUD showing the arrows were behind it. They are now two small overlay layers of their own on the HUD (as Cluster Info shows them), above the stock or Redline HUD: each side is drawn once and a flash only switches its opacity; the layers go 1.2 s after the signal ends. The Position / size preview uses the same layers and no longer brings up the Redline RPM face.

## Cluster Redline 1.3.4

- Battery voltage no longer drops to `--` for half a minute at a time. One late reply was taken as "this ECU has no such value": the reader moved on to the next way of asking, tried the other two and waited 30 s before coming back. A transport turning the request away while busy (other apps such as car_vitals use the same diagnostic link) also meant 30 s, and another app's refusal of a `0x22` read to the DME counted as this request's answer. Now a way that answered is kept until four misses in a row, a missed or busy reply is asked again after 1-2 s, only "not supported" refusals move on, and the last good value stays on screen until the next good one (cleared only when the item is deselected, the engine has been off for 3 minutes or the app stops).
- HUD turn signals show whenever a turn signal or the hazards flash, also with the stock HUD (no Redline RPM face or guidance), as Cluster Info does. The HUD layer is held about 8 s after the signal ends so a lane change does not drop and re-upload it.
- The turn signal (and every other) Position / size preview stays only while the settings screen is drawn: a tab button now ends it, and it lapses within about 3 s when the screen is left by any route, even without a "screen hidden" event.

## MGU Monitor 1.1.6: Log history tab

- A fourth tab, **Log history** (로그 이력): the daily average of the head unit's CPU and memory over the last 30 days from the saved usage logs, and each app's average CPU and average / highest RAM, for all days or the day chosen (tap a day or Next app). A day's log is read once in the background and its summary kept in `usage-summary.json`; today's is read again at most once a minute. `app.json` is unchanged but for the version, so the runtime templates stay as they are.

## iDrive 8: the head unit's oap-sdk in the package, as the original apps (Circuit 1.0.4, Cluster Redline 1.3.3, MGU Monitor 1.1.5, Seats Easy Access 0.6.15)

- On an iDrive 8 car the original idrive7-apps (English) open while these apps, English editions included, stayed on "Loading". The one way the packages are made differently: the original's Store build has `"sdk": "oap-sdk"`, so the Store puts the oap-sdk module it makes from the unit's own donor into the build and the package carries it in `node_modules/oap-sdk`; these were built without it and left the module to the installer's module mode. Every Store entry now has `"sdk": "oap-sdk"` and `tools/store-build.js` puts that module into the package. It is never in this repository; without it (not on a head unit) the package is as before.

## iDrive 8: Korean editions start (Circuit 1.0.3, Cluster Redline 1.3.2, MGU Monitor 1.1.4, Seats Easy Access 0.6.14)

- On iDrive 8 the kit writes a setting's On / Off as text. Korean values are not ASCII, so the kit's `hmi-text.js` sent them through the component's HMI string bundle; where that bundle is missing it threw and the app's whole start failed, so the Korean editions stayed on "Loading" while the English ones ran. All eight runtime templates now carry the fixed `hmi-text.js` from appsKOR (plain Text when the bundle is missing or refuses; the start goes on). Only that file changes in the templates.

## iDrive 8: fit the manifest to the head unit (Circuit 1.0.2, Cluster Redline 1.3.1, MGU Monitor 1.1.3, Seats Easy Access 0.6.13)

- `tools/store-build.js` takes out of the app's SOME/IP manifest whatever the head unit's interface catalog lacks (missing fields, methods, broadcasts, named instances; r / s / w without a getter / notifier / setter; absent `_optional` interfaces), the same as the App Kit's `build.py` `fit_to_unit` does for the kit's own apps, and writes `javascript/kit/missing-interfaces.json`. iDrive 8 firmware has a different catalog from the iDrive 7 one the templates were prepared against; apps could install there and stay on "Loading". Without a catalog (not on a head unit) nothing changes.
- New versions for all eight Store entries (Korean and English), so cars that already installed them get the fitted package as an update.

## Cluster Redline 1.3.0

- CLUSTER and HUD display tabs: All modes RPM display has a third choice, **Redline app · except Sport modes**. Every drive mode but Sport (Sport, Sport+, Sport Individual and the plug-in hybrid Sport modes) shows the Redline display; Sport follows the Sport mode RPM display row.
- HUD display tab, last row: **Turn signals on HUD** (off by default), by default just under the RPM gauge. On / off, shape (default arrow; `<<< >>>`, which fills one, two, three chevrons in turn each flasher cycle instead of going dark; `< >`) and colour (green, blue, orange). Position / size moves both arrows together (and sizes them), or the left or right arrow on its own; each can be hidden. The arrows flash with the car's flasher (about 640 ms a cycle) from the light module's indicator fields (`de.bmw.body.Light` StatusFunctionsIndicators / StatusFunctionsIndicators2, optional and read-only). Only the lit arrow is in the HUD frame, so a flash uploads just its own rectangle. They show while the Redline HUD is on (RPM display or navigation).
- The settings are kept outside app.json (like the designs) and saved in favourites. All Store runtime templates are regenerated (new Korean strings in `localization/ko-additions.tsv`).

## iDrive 7 and iDrive 8 Store packages

- Rebuild every Store runtime template (Circuit, Cluster Redline, MGU Monitor, Seats Easy Access; Korean and English) with the latest appsKOR App Kit (2bb7902) through the existing overlay. Each package now carries the iDrive 7 and iDrive 8 RHMI descriptions, and `package.json` says `mguHmi: ["ID7", "ID8"]` like the catalog, so iDrive 8 no longer refuses the install.
- `tools/prepare-storage.py` writes the iDrive 8 description too and takes the kit commit for provenance (`--kit-commit`); `tools/store-build.js` stamps both HMIs.
- `mgu-monitor-names` is for iDrive 7 and iDrive 8 (it only reads installed app metadata).
- Versions: iDrive Circuit 1.0.1, Cluster Redline 1.2.59 (1.3.0 above), MGU Monitor 1.1.2, Seats Easy Access 0.6.12, so iDrive 7 installs update to the new packages too. iDrive 8 has not been tested on a car yet.

## Store listing visibility

- Remove the catalog's ID7-only visibility filter for all eight app listings and the name-map helper. Explicit `mguHmi: null` overrides manifest defaults, so ID8 sees compatibility as unknown and the Store lists the items.
- Label ID8 unverified in each listing. Preserve existing package ID7 restrictions and UI resources; this changes discovery only and does not claim or enable ID8 installation support.

## Seats Easy Access

### 0.6.11

- The Logs tab and the Comfort log line under the page are gone, and no vehicle or seat history is kept: no journal reads, no status-event history, no file. The history file older versions kept in the app data folder (`seats-diagnostics.json`) is deleted at start. The Logs tab's HMI bar buttons stay declared in app.json (the prepared Store UI) and are kept hidden.
- Ignition M1 (8 s, one retry 2 s after a short recall) and its arrival check are unchanged; they just no longer write anything.

### 0.6.10

- Ignition M1 waits 8 s after power-on (car: 10 s arrived at once in 0.6.9) and a short recall is retried 2 s after it ended (with 2 s of idle Comfort) instead of 8 s.

### 0.6.9

- Ignition M1 waits 10 s after power-on. Car test of 0.6.8: the call 6 s after power-on ended in 0.4 s without moving (the seat module not yet taking motor commands); 15 s after power-on had arrived in 0.6.7. The one retry stays 8 s after a short recall.

### 0.6.8

- Ignition M1 waits 6 s after power-on instead of 15 s (still only after 3 s of idle Comfort). Car test of 0.6.7: Comfort's own way back started at power-on and stopped after 3 s short of its target (seat module holding the motors), the M1 call 15 s later arrived in 6.6 s. The one retry stays 8 s after a short recall.

### 0.6.7

- Ignition M1 checks arrival: when Comfort's memory job ends, the driver's reported position is compared with the stored M1. More than 80 counts away on any axis (the seat module can hold its motors right after the engine starts: Comfort sees no progress, takes it for the end stop, and only a relay click is heard) calls M1 once more after 8 s and 2 s of idle Comfort, under the same guards; never a third time.
- The M1 trace logs how long the job took, how far each axis moved and how far each is from the target.
- The Logs tab opens on the app's events and Comfort's journal merged by time (journal lines marked `C`); Log source cycles to app-only and Comfort-only.
- The new Korean log phrases live in `i18n.js` (applied before the kit's translation), so the Store's prepared UI stays valid.

### 0.6.3

- Show Comfort's log at the bottom: under the page where the screen has room (the car's full-screen layout), else under the status line. It reads `journalctl -u iteriodev-comfort` where the app may; otherwise it lists the changes Seats sees in Comfort's status (car on/off, standing, a seat move starting and ending, the way back after easy exit waiting or done). Read only.
- Start the background photo where the menu does: on the full-screen layout the page's left edge lies under the HMI's back arrow column, which cut into the photo; it now begins at the column's edge and under the tab bar.

### 0.6.2

- Fix: automatic Easy Access did not bring the driver's seat back when the car was started. Leaving the Seats screen (or the app shutting down) sent Comfort a `stop`, which halts every move, Comfort's own way back too, and Comfort does not try that again until the door opens. The app now stops only a move it asked for (adjust, memory, Easy Access button, Make room); STOP still stops anything.

### 0.6.1

- Show the BMW Coding photo behind the controls with a lighter veil, as on Cluster Redline's settings screen.
- Add the Cluster Redline brand mark in the free space at the top: profile picture, 서울II잼님 · blog address and "BMW Coding 배움터" (English: address and "BMW Coding"). The picture is a gradient-only layer for native renderers.

## MGU Monitor (formerly Storage)

### 1.1.1

- Resolve installed app names from a read-only UID/title export instead of relying on other apps' protected folders. Bundle the mgu-monitor-names 0.1.0 dependency; preserve app permissions and use actual UID mappings rather than fixed UID guesses.
- Sample CPU/RAM and per-app usage every 10 seconds, retain 181 points/30 minutes and keep the five/fifteen-minute growth windows and one-minute confirmation.
- Preserve all 10-second records in three-sample gzip blocks, keeping the existing 30-day retention and storage bounds; flush buffered rows on graceful exit or recording disable.
- Keep storage/storage_en identities and existing settings/data. Test the actual Store parser/tool package, title export, UID movement, log batching and both packaged renderers. On-car verification of this fix remains pending.

### 1.1.0

- Rename the visible app, native entry and widget to MGU Monitor / MGU 모니터; preserve storage/storage_en IDs for existing installs.

- Add a CPU / Memory tab with per-app CPU, RSS, five-minute growth and selectable 30-minute graphs. Keep whole-unit CPU/RAM percentages visible on every tab.
- Read aggregate CPU counters and group readable processes/helpers by OAP UID every 30 seconds. Handle PID reuse, permissions and disappearing processes without inventing zero values.
- Add sustained CPU/memory growth and possible-leak indicators; require continuous valid history and document thresholds and RSS limitations.
- Write real whole-unit/per-app samples to daily compressed CSV every 30 seconds. Retain 30 days with startup/hourly expiry, file/total bounds, error reporting and no demo logging.
- Release both Korean and English editions as 1.1.0; keep existing IDs, settings and the background/watermark. Host package/renderer/process/retention tests pass; vehicle verification remains pending.

### 1.0.4

- Start the background photo where the menu does: on the car's full-screen layout the page's left edge (about 13 px) lies under the HMI's back arrow column, which only reaches part way down, so the photo stuck out below it like a step. It now begins at the column's edge and under the tab bar, scaled into that area.

### 1.0.3

- The mark reads "코딩나눔터 동이/카자미/잼님".

### 1.0.2

- New app icon (database with a usage ring).
- Background: the BMW Coding photo from Cluster Redline's settings screen, darkened behind the translucent panels (on the car recorded once as a layer).
- Mark "코딩나눔터 동이/카자미" and `Http://blog.naver.com/codingbmw` (English edition: "BMW Coding" and the address), bottom right only where the page has room: under the file-system list, and under the app list's second column when it is free.

### 1.0.1

- Publish separate Korean (`storage`) and English (`storage_en`) MGU Store entries, both version 1.0.1, with offline SDK-free builds and independent RHMI identities.
- Localize disk/app/RAM screens, settings, usage warnings and home widgets; preserve setting keys and use StringBundle handles for Korean widget text.
- Keep storage measurement read-only. Force C-locale df parsing, skip symlink app roots and mark incomplete scans.
- Check both installed packages with host rendering and filesystem fixtures. Real-vehicle verification remains pending.

## Cluster Redline

### 1.2.58

- Remove the hidden recording menu, persistent recording startup and all probe/archive runtime modules. Existing recordings remain untouched; no collector resumes from the old on flag.
- Remove the experimental traffic-sign HUD setting, diagnostic line, painter, decoder and subscriptions. Ignore saved traffic settings and old favorites. Remove probe-only install inputs in both desktop and Store filters, including cleanup of retired source files in older overlays.
- Cap periodic settings refresh at 2 fps even when a GPU host ticks faster; user actions remain immediate. Bound the in-memory error history to eight messages of at most 320 characters; it previously bounded only the displayed copy. Verify subscription lifecycle, shutdown, output backpressure, retained rendering and no-log behavior. Add a reproducible host CPU/memory rendering benchmark.

### 1.2.57

- Fix traffic events being discarded while a native binding has not reported provider availability. A recent received event can establish input liveness; explicit provider loss, input errors, stale data and the existing sign validation still hide invalid alerts. This reproduces a possible cause of missing alerts, not a confirmed diagnosis of the vehicle.
- Add a live HUD-settings status line with camera/combined-recognition receive counts and the reason for waiting (missing input, inactive HUD, unsupported speed class, expired data). It uses in-memory status without enabling file recording. The supported 10/30/40/50 km/h pairs and six-second children-sign popup are unchanged.
- Verify the actual worker with incoming speed/limit/children events while availability stays false, plus disconnect/recovery/freshness and bilingual Store rendering.

### 1.2.56

- Add **Save + new recording** to the hidden data-collection menu. The current file and older rotation are saved chronologically as `speed-probe-1.log`, `speed-probe-2.log`, etc. Numbering survives app restarts and existing archives are never replaced. A completed numbered snapshot is committed before the active capture is reset; storage failures are shown in the menu.
- Continue collecting with fresh version/catalog/input/availability/query metadata and reset per-file duplicate/raw-reply suppression without reopening live readers. Saving while stopped starts the next capture; no-data saves start recording without an empty numbered file.
- **Clear current records** leaves numbered archives and the sequence counter intact and re-emits metadata while recording. Diagnostic report collection also lists numbered archives (head/tail excerpts). No new traffic-data sources were added in this change. See [recording guide](docs/PROBE-RECORDING.ko.md).

### 1.2.55

- Bring traffic icons closer to the design sample: thicker red speed-sign ring, larger wide bold white numbers, a rounded overspeed triangle, and a thick rounded amber triangle with filled shirt/shorts/dress/ponytail silhouettes instead of stick figures. White headings and grey sublabels follow the sample's hierarchy.
- Keep icons as clean antialiased vector drawing; no generated-image background/noise or decoder is shipped. Add an enlarged preview drawn by the same painter and bilingual caption/font checks. Traffic inputs, timing and supported speeds are unchanged.

### 1.2.54

- Replace the traffic-alert text markers with HUD vector icons: red-ring speed sign, overspeed warning triangle, and an amber children-crossing triangle containing two walking children. Normal speed numbers stay white for contrast. There is no icon image upload or new vehicle command.
- Add actual settings-page, option-menu and each icon-state previews. The experimental input validation, defaults, timing and supported speeds from 1.2.53 are unchanged; enforcement cameras/section control/school-zone boundaries remain unsupported.

### 1.2.53

- Add opt-in **Traffic sign alerts · experimental** under HUD settings (off, recognised speed limit, children sign, both). Only the existing selected Redline HUD is used; stock guidance/yield rules remain in force.
- Validate the vehicle log's known TSR class/number pairs against a recent KM_H camera speed sign. Invalid, withdrawn, disagreeing, unsupported, supplementary, low-quality or stale inputs hide the limit. The prototype recognises only the observed 10/30/40/50 km/h pairs; this is not a complete road-speed-limit decoder.
- Highlight speed above the recognised limit +3 km/h for one second; clear at limit +1 km/h or on speed/source expiry. Show children-sign detection for six seconds, with a 30-second repeat cooldown. No audio, school-zone boundary, map distance or camera enforcement alert is inferred.
- Add input, freshness, demand, settings and retained-pixel erasure tests; replayed the supplied second probe locally without committing the vehicle log. Vehicle/HUD operation still needs validation. See [Korean guide](docs/HUD-TRAFFIC.ko.md).

### 1.2.52

From the first drive log (35 min, up to 74 km/h, 29 speed-limit names in the catalog; nothing arrived from the car's speed limit display; the route query accepted only an empty type list):
- **Install time: the inputs that can carry a speed limit come first**, ten at most: the car's speed limit display (`TrafficSignDisplayControl.displaySpeedLimitAndNoPassingRestriction`), the navigation's speed limit at the car position, which needs no route (`adasng.CCP` events `effectiveSpeedLimit`, `speedLimitUnit`, `variableSpeedLimitSign`; `navigation.ADAS` `speedLimitProfileNavGraph2`, `trafficSignNavGraph2`), `FASuS.statusNextSpeedLimitRecognition`, camera sign recognition events, then other speed-limit names that are values. Settings (`setting…`, `…Enabled`, NCAP) are no longer picked. Events are added as broadcasts with a valid eventId. Desktop installer patch v14 does the same.
- **Runtime**: events are subscribed too; each interface's availability is recorded (on change), so a silent input shows whether its provider answers at all.
- **Route events**: each `includedTypes` name is tried alone once (catalog names first, then ~26 guesses) and the result recorded (`route-types`: accepted / rejected); afterwards all accepted names are queried together. The HUD's own replies and the collection's are deduplicated separately (the first log had a line per poll).
- Tests: `optional-speed-probe.test.py` (priority, events, settings skipped, cap), `redline-1-2-51` (type discovery, per-source dedupe).

### 1.2.51

- **Speed limit data collection: route events of every kind.** The HUD's own route-event query asks only for turns and destinations, and only for a phone's guidance, so school zones, speed cameras and speed limits never arrived. While the collection is on it now queries `GuidanceEventList.queryContent` itself every 2 s (on the worker's proxy, BMW navigation or phone alike). `includedTypes`: the `INCLUDE_*` names found in the car's catalog first, then a few guesses; a rejected set moves on to the next and a working one is kept; each query result (types, error, event kinds) and the first raw reply with a speed event are recorded. The hidden menu shows the query state and the event kinds.
- School-zone names (`school zone`, `child zone`) count as speed-limit names in the catalog scan and the install-time inputs.
- Desktop installer patch v13: the same school-zone names.
- Tests: `redline-1-2-51`, `optional-speed-probe.test.py` (school zones).

### 1.2.50

- **Hidden menu: speed limit data collection** (tap Basic settings three times within 2 s). Off by default; nothing is recorded otherwise. While on, it writes JSON lines to `speed-probe.log` in the app's data folder (at most 1 MB, then one older file `.1`), kept on across restarts until turned off:
  - once: every interface field / event / method in the car's SOME/IP catalog whose name looks like a speed limit (speed limit, traffic sign, sign recognition, no passing), and which of them this install can read;
  - the vehicle speed and each readable speed-limit field, on change, at most once a second;
  - route guidance (BMW navigation or phone): `speedLimitAssistInfo` and speed limit / speed camera / school zone events, on change.
  The screen shows the state, the catalog matches, current values, and Start / Stop, Clear and Close.
- **Install time** (Store and desktop installers alike, Cluster Redline only): read-only inputs for the collection — the vehicle speed (`Vehicle2.statusCarSpeed2`) and up to six speed-limit-named fields — each only when this car's catalog defines it with a valid getter or notifier and a known instance. Nothing is written to the car.
- `tools/collect-cluster-redline.ps1` also prints the collection log.
- Tests: `redline-1-2-50`, `optional-speed-probe.test.py` (desktop / Store parity, bounds, other apps untouched).

### 1.2.49

- **Classic dial is a clock**: an analogue clock in Korean time (UTC+9) in the same design (knurled chrome bezel, cream face, glass, embossed numerals, bronze hands on the chrome hub, a thin red seconds hand). Nothing else on the dial: no rpm scale, oil window, gear window or drive mode; the rpm alert lamp at the top stays. Only the hands repaint, once a second.
- Fix: the frame key includes the time, so the hands keep moving while nothing else changes.
- **No logs**: the app writes nothing to the system log, removes its rotating log file (and puts a folder in its place so nothing can be appended), and no longer writes `cluster-redline-status.json` every 0.5 s (the settings screen reads the status from memory).
- Tests: `redline-1-2-49` (Korean time, hands follow the time, rpm / gear / mode not shown, only the hands tile changes each second; system log silenced, log files removed and blocked, no status file); cached-draw tests run at a fixed time.

### 1.2.48

- **Tyres & trip**: 150 % by default with the car 110 % (shown as 100 % in Position / size; Reset returns here).
- **Temperatures as thermometers** in gauge mode on every Redline layout with gauges: oil and outside temperature are a glass bulb and tube with a rim, a glint and ticks, the liquid in the layout's colour. Upright on Hexagon (beside its box) and Classic dial (chrome thermometer); other items keep the layout's own gauge (Classic dial: the tube without a bulb).
- **Gauges filled faintly to the end of the scale**: unlit parts are a faint copy of the lit colour instead of grey.
- **The clock is a horizontal-gauge item only**: left out on Hexagon and Classic dial (upright gauges); in the picker it reads "Clock · Horizontal gauges only", dimmed with a note on those layouts (an earlier choice can still be removed).
- Fixes found in the samples: Ramp and M shift lights rows stay aligned when one item has no bar; Hexagon's single gauge box on the HUD keeps clear of the hexagon.
- Tests: Tyres & trip defaults, thermometers follow the value and cached tiles equal full draws on all gauge layouts, the clock rules in readouts and the picker; one-hour soak.

### 1.2.47

- **Gauge mode on eleven more layouts**, each bar drawn in the layout's own look: Standard (slanted segments like its rev bar), Vector arcade (the same in outline), 80s digital (thin LCD blocks), VFD glow (glowing blocks over ghosts), Ramp (the ramp's slanted blocks, rows spaced apart), M shift lights (green / yellow / red dots), Data logger (a 20-block strip with a scale), Mode ribbon (a slanted band in the drive mode's colour), Hexagon (one tall angled box each side with a vertical stack of hex cells, its own HUD size and place), Classic dial (a chrome-rimmed vertical thermometer each side) and Sport HUD (slanted white segments). Items without a range (clock, driving time) stay text. All are marked Gauge support in the pickers.
- Element bounds are measured with full bars in gauge mode, so moved or resized parts never clip a bar.
- Tests: bars drawn and following the values on every new layout (HUD and cluster), cached tiles equal full draws across values / gauges switches; soak with the mode switching every 10 s for an hour: no mismatches, memory as in values mode, gauge mode no slower than values mode.

### 1.2.46

- **New auxiliary items: Average speed and Driving time** (trip 1, from the cluster's board computer as the Live Data app reads them: average speed 0.1 a step in the car's unit, mph turned into km/h; driving time hours:minutes). Both modes; the driving time's gauge runs to 5 h.
- **New cluster-only layout: Tyres & trip.** The car from above, nose up, gear and drive mode in its middle, each tyre's temperature (°C, colour: blue below 20, green, yellow, red from 75) and pressure in psi beside it, and up to four auxiliary items underneath as text, or two with bars in gauge mode. The cheapest layout to draw (about 0.3 ms a frame on the PC: nothing in it follows the revs).
- Tyre data (TPMS temperature +40 offset and pressure 0.1 bar a step, invalid values dropped) and the driving time are read only while shown. They are not in the Store template's manifest, so the Store build (and the desktop installer patch, now v11) adds them at install, read-only, only when the car's catalog defines them with a getter (TPMS on instance 1); otherwise they show "--".
- The layout pickers show **Gauge support / Text only** on every layout (the two default designs, Sport dial and Tyres & trip draw bars in gauge mode). The cluster's picker fits its seventeen layouts in five rows.
- Tests: decoding (Live Data scales, invalid values), both auxiliary modes, cluster-only registration, what is read and when, worker reads of all eleven sources, desktop/Store parity for the install-time fields (five catalog variants); the end-to-end and soak runs include the new layout (no afterimage, stable memory).

### 1.2.45

- Settings screen: start the background photo where the menu does. On the car's full-screen layout the page's left edge (about 13 px) lies under the HMI's back arrow column, which only reaches part way down, so the photo stuck out below it like a step. It now begins at the column's edge and under the tab bar, scaled into that area.

### 1.2.44

- **The Load tab (1.2.43) is replaced by a Favorites tab.** Favorites 1–5, each with Register / Load / Check settings. Register keeps the whole setup (Basic, HUD and cluster designs, positions and auxiliary information, navigation; not the app's run state), only values that differ from the defaults (about 0.2 KB each); over a saved favourite the first press arms and a second within 4 s overwrites. Load sets it in one write of only the values that differ, nothing when already in use, at most once per 1.5 s. Check settings shows Basic / HUD (layout name, auxiliary information) / Cluster (layout name, auxiliary information) / Navigation, with a Load button. With the bar buttons, NAV pressed again on the navigation tab opens Favorites.
- The position slots are back to 1.2.42 (positions only).
- Tests: exact round trips of two different setups, overwrite confirm, empty / broken favourites, controller path, 200 presses in 2 s (at most 2 writes), cost (register / load about 0.3 ms, tab frame 2.2 ms, check-settings frame 1.2 ms), end-to-end loads into the running outputs with no afterimage; a 5-minute run with 1,200 presses gave 200 writes and stable memory.

### 1.2.43

- **New Load tab** (fifth settings tab; with the bar buttons, press NAV again on the navigation tab). It lists only the saved layouts, as "HUD · Luxury arc - Slot 1", "Cluster · Sport dial - Slot 1", "Navigation - Slot 3", each with a Load button.
- Slots now keep the design they were saved with (design, alert style, auxiliary information) besides the positions and sizes, so loading brings back the same picture; the design switch keeps the outgoing design's positions as choosing a design does. Slots saved before 1.2.43 (positions only) load onto the design in use and show "Design not recorded"; broken slots are not listed, and a design not offered on that display (a cluster-only layout on the HUD) is not applied.
- Loading writes only the values that differ, nothing when the layout is already in use, and at most once per 1.5 s for each of HUD / cluster / navigation (pressing faster shows "Wait a moment, then press again"), so repeated presses cannot pile up redraws. Loading from the Load tab also ends a position preview left on the HUD / cluster.
- Tests: save / load round trips, old / broken / wrong-display slots, 200 presses in 2 s (at most 2 writes), cost (a load about 0.5 ms, the Load tab frame about 0.7 ms and 1,700 drawing words with 9 slots), and an end-to-end run loading HUD and cluster layouts into the running outputs: what the renderer shows equals a fresh draw of each frame (no afterimage of the previous layout).

### 1.2.42

- Arrival sign: the dotted trail under the flag is removed; the red swallowtail flag stays.

### 1.2.41

- HUD guidance: the arrival sign is a red swallowtail flag (white outline, notched fly end) on the pole, reached by a short dotted trail; roadside position kept.

### 1.2.40

- HUD guidance: the arrival sign is a waving chequered finish flag (4 x 3 squares) on the pole, in place of the outlined flag; it keeps the roadside position (left / ahead / right).

### 1.2.39

- **Less to send to the renderer.** Each frame's changes were sent as one rectangle per band of rows, as wide as the outermost change (an arc's two ends took the whole width between them). Changed columns are now grouped into runs and the rectangles merged down to at most 12 (the renderer client sends a whole frame beyond 16). Bytes per frame while the revs move: cluster Luxury arc 80 → 33 KB, Sport dial 74 → 33 KB, 80s digital 68 → 10 KB; HUD Data logger 25 → 1.5 KB. In a 6-minute run through every design at 20 frames/s, traffic fell from about 795 to 480 KB/s and frames held back by the upload limit from 752 to 392 (of 7200).
- Settings are normalised once per frame instead of four times (the worker's result is marked and taken as it is by the outputs and both controllers).
- New end-to-end test: outputs → controllers → painters → a renderer that applies the rectangles, through every design with the default design between each; what the renderer shows must equal a fresh draw of the frame it was sent (fails on 1.2.37, which left the default design's afterimage).

### 1.2.38

- **Fix: afterimage of the default HUD design.** Since 1.2.27 the default design was drawn from a copy of the frame state made with `Object.assign`, which drops the render cache (the controller adds it as a hidden property). The design was then painted straight onto the cache's surface, which nothing ever cleared: its top alert bar and the circle beside the gear stayed on the HUD after choosing another design (and parts of it could linger as the revs fell). The copy now keeps the cache, so every part is a tracked tile that is cleared when it changes or goes away.

### 1.2.37

- **Fix: the Korean edition's settings watermark lost "서울II잼님" and "배움터".** The check for the Korean font called `kit/fonts.has()`, which the Store runtime's kit does not have; the call failed and the English watermark was drawn. The Korean atlas is now checked with `get()`.
- **Design screen:** the fill marks the design in use and a white outline the cursor (both were the same red fill, so a default design looked still selected after a Redline layout was chosen). The previews on the design and Redline layout screens are recorded once as layers on the car instead of being redrawn twice a second (the cluster design screen was about 55,000 drawing words a frame; now about 600 plus the cached layers), and a preview's images are drawn as runs of rectangles, not one per pixel.
- **Faster drawing:** each Redline element repaints only when what it shows changes (the mode, readouts, M mark, temperature and G-meter no longer repaint with every rpm change), elements paint straight into their cached tile, and tiles are composed and copied a pixel word at a time. A sweep through all layouts takes about half the time.
- Each design's saved positions keep only values changed from the defaults (trying every layout had grown the saved list to about 24 KB).

### 1.2.36

- **New layout: Sport HUD** (HUD only, not offered on the cluster): four yellow and three red pips as the rpm alert; a long slanted segment bar from 0 to the top revs, white then yellow towards the shift point and red at the redline, with the scale and RPM ×1000 under it; the gear big inside a stepped frame; the rpm big under it; the drive mode at the foot in the drive-mode colour (Sport red, Comfort blue, Eco sky blue); up to four readouts left and right.

### 1.2.35

- **New layout: Luxury arc** (made for the HUD, offered on the cluster too): a wide shallow gold arc across the top, finely ticked, lit up to the rpm with a glowing marker and an amber redline section; the rpm in big gold digits; the gear in a gold pill between fading rules; the drive mode spelt out; seven gold pips as the rpm alert (red, flashing, at the shift point); up to four readouts left and right; gold ribbons at the lower corners.

### 1.2.34

- Sport dial takes the drive mode's colour: Sport red, Comfort blue, Eco sky blue (glow, rim, trims and readout accents; the rpm alert too).

### 1.2.33

- Sport dial and Classic dial are cluster-only: the HUD picker offers the other 13 layouts, and a HUD set to one of them falls back to the default design.

### 1.2.32

- **New layout: Sport dial** (HUD and cluster): a big round tachometer in a lit metal bezel with a red glow strongest at the rim, a dark inner disc, red neon trims framing the side wings, numbers from the redline in yellow and a yellow needle; the rpm in big digits inside, the gear in a box under it, the drive mode below; up to four readouts left and right, each with a segmented bar when the readouts are gauges. RPM alert: the dial's rim lights red up to the rpm, flashing at the shift point.
- **New layout: Classic dial**: a cream dial in a knurled chrome bezel on black, lit from the top left (shaded bezel, face and needle shadows, domed hub, glass highlight); red band from the redline, a bronze needle, the gear in a window under the hub, an oil temperature dial (C 50 - H 150 °C) in a green window at the bottom (new element: Temperature gauge), up to four readouts left and right; RPM alert lamp at the top.
- Readouts on both stand without a box background.
- Both dials keep their still face in its own cached picture, so only the needle repaints with the rpm.

### 1.2.31

- **Ramp (G80 M3/M4) redrawn after the G80/G82 cluster**: a cream band climbing from 0 and bending round at 2000 rpm, solid up to the rpm with a red end mark and only its top line past it, notched every 1000 rpm, yellow / red dashes in the redline zone; square digits for the 0-8 scale, the gear and the rpm (with a line and "rpm"); readouts under 6 and 8.
- **RPM alert on the ramp**: 6 slanted blocks from the bend to the redline and 2 longer ones past it, lit yellow with the rpm and all red from the shift point. New elements in Position / size: RPM alert and RPM number.

### 1.2.30

- English edition: the settings watermark shows only "BMW Coding" and the Naver address (no Korean cafe name or profile picture).

### 1.2.29

- Settings background now shows on the car: the car's renderer takes no pixel images, so the photo is drawn once into a cached layer as thin vertical gradient columns (1.2.28 showed it only on the PC preview).
- Cafe watermark (profile picture, 서울II잼님, Http://blog.naver.com/codingbmw, BMW Coding 배움터) in the free bottom-right corner of the HUD, cluster and navigation tabs, never over a setting.

### 1.2.28

- Settings screen background: the BMW Coding Study Cafe photo (sky and car), darkened so every menu stays readable. Built into the app (no extra file).

### 1.2.27

- HUD defaults tuned on the car: the default design (top alert bar and circle beside gear) two steps lower with the gear two more down and two to the left; analog needle upper readouts one step lower; mode ribbon one step lower; hexagon upper readouts one step lower; vector arcade one step lower. Added to stored positions, so stored 0 is the new default.

### 1.2.26

- Cluster yield choices: Do not yield / Yield during Waze guidance · all modes / Yield during Waze guidance · except Sport (in Sport and Sport+ the cluster RPM display stays while guiding).

### 1.2.25

- Cluster yield setting has two choices: Do not yield / Yield while guidance (Waze) shows on the HUD. The former "Any route guidance" reads as on.

### 1.2.24

- HUD defaults: data logger three steps lower, G-force rings two steps lower, mode ribbon one step lower.

### 1.2.23

- **Cluster yield now reaches the background app**: the setting was saved and shown in Settings, but the background app reads its settings by a fixed key list that did not include it, so it always ran as Off (the check line showed HUD O yet "not now"). With guidance on the HUD the cluster is now released.

### 1.2.22

- Analog needle readouts three more steps closer to the centre (six in all). Released as a new version so the Store offers the update.

### 1.2.21

- **Cluster yield follows the HUD**: with "When guidance shows on the HUD", the cluster RPM display is released whenever route guidance shows (or would show) on the HUD, Waze included, as well as on the phone guidance flags. The Navigation tab check line shows HUD O / X.
- **HUD defaults per layout, tuned on the car**: Whole layout lower by Down presses (Standard, 80s digital, VFD glow, G80 ramp 1; E60 dial, analog needle, G-force rings 2; F80 arc, M shift lights, hexagon 3; data logger and mode ribbon unchanged); readouts larger by default (M shift lights and hexagon 200 %, analog needle 150 %, G-force rings and mode ribbon 120 %), hexagon RPM number 150 %. Enlarged readouts spread from their group centre so they do not overlap; analog needle's lower readouts six steps higher, upper readouts four steps lower, all three steps closer to the centre; G-force rings' readouts two steps higher; hexagon readouts five steps closer to the centre, boost and oil three steps higher and the lower two three steps higher; M shift lights' readouts four steps higher. These are the new 0 / 100 % (Reset returns to them).
- **Outside temperature**: subscribed whenever the installed interface config has the field, whatever its getter / notifier entries are called (1.2.20 skipped it when they were named otherwise, which showed "signal not installed"). The check line now says whether the interface config is missing, the field is missing, or what the config holds.

### 1.2.20

- **Cluster yield to navigation actually applied**: 1.2.19 passed the yield to the wrong object, so the cluster never released. The cluster output is now released by the output manager (status "Route guidance active · cluster released"), and phone guidance counts when CarPlay / Android Auto reports either guidance flag (some apps such as Waze set only the metadata flag) or the guidance channel names the phone as guiding provider; held 8 s against flicker. The Navigation tab shows a live line: released or not, and CarPlay / Android Auto available / guidance / metadata.
- **Redline layouts start lower and can move down**: placed at first in the band the default design uses with the top 15 % left free (no element, the M mark included, above it); Whole layout and element X / Y may then move anywhere on the HUD picture, so Down always moves them (the taller layouts filled the band and could not move at all).
- **Outside temperature check line** on the HUD / cluster tabs when Outside temperature is chosen: the live value, or why there is none (signal not installed for this app, interface unavailable, subscription error, subscribed but nothing from the car yet, or the raw value received). Errors loading the interface are now reported in the status file.

### 1.2.19

- **Cluster yields to navigation** (Navigation tab, new row "Cluster · yield to navigation"): Off / Phone navigation (Waze and other CarPlay / Android Auto guidance) / Any route guidance (BMW + phone). While that guidance runs the cluster RPM display steps aside for the stock map (status "Route guidance active · cluster released"); the HUD is not affected. Kept outside app.json.
- **Redline layouts stay in the area the default design uses on the HUD**: the windscreen shows the top and outer edges of the 600x180 window poorly, so layouts are fitted to its inner area (top 12 %, bottom 5 %, sides 4 % left free, as the default design does). The taller layouts are scaled slightly to fit; no size or position can leave that area.
- **All** button in Position / size for the default design: selects every part; Size then scales them as one picture (the same factor for width and height of each part, gaps between parts scaled about the group centre), so the shape no longer changes.
- **No edge dead zone**: a Redline layout or element held at the HUD / cluster edge no longer keeps counting offsets it cannot show, so it comes back on the first opposite press; an overshoot stored by an earlier version is skipped. A Size already at the largest the area allows is not stored either.
- **Outside temperature**: subscribed only (no getter read), exactly as the eDrive app does, and the last value is kept across a provider gap. Redline layouts request their readouts whatever the default design's Aux left / right hide settings are.
- New app icon.
- Performance checked: host render times per frame 0.7–2.1 ms (HUD) and 2.0–6.0 ms (cluster) for the default design and all 13 layouts with the retained scene.

### 1.2.18

- **Positions and sizes per layout**: each design (the Cluster Redline design and every Redline layout, on the HUD and on the cluster separately) keeps its own Whole layout and element positions, sizes and hidden elements. Switching design saves the current one's and brings back the new one's (its defaults the first time). Save / load slots and Reset act on the current design.
- **Every layout inside the visible area**: a layout is fitted at 100 % to the HUD's 600x180 window (or the cluster area) by its drawn extent, so the taller layouts no longer reach past the bottom; a larger Size is capped and X / Y are clamped so the layout never leaves the window, and a moved or enlarged element is kept inside it too. Before, 380 combinations of layout, size and offset left the window.
- **Whole layout has one Size control** on a Redline layout. It showed Width and Height, and Height did nothing.
- The Design page's two pictures (Top alert bar, Circle beside gear) show those designs again while a Redline layout is chosen, and the Redline layouts button is the focused one then.
- Mode ribbon's drive-mode name is measured at its longest, so it is no longer cut off.

### 1.2.17

- Minimal and Split wings are no longer offered: Standard with elements hidden in Position / size covers them. The picker holds thirteen layouts; a display set to either falls back to the Cluster Redline design.

### 1.2.16

- The M mark's default place is set per layout where it has room, so it no longer covers a light or a readout when added (bottom left on Standard, 80s digital dash, VFD glow, Vector arcade and Dial; top left on Split wings, Arc and Ramp; beside the gear on M shift lights; top centre on Analog needle; top right elsewhere). A mark already moved keeps its offset from the new place.

### 1.2.15

- **M mark on every layout**: each of the fifteen layouts, on the HUD and the cluster, has an M mark element (the Cluster Redline design's own procedural mark). It is off until added with **Add M mark** in Position / size; once added it is selected, and moves, sizes and hides like any element, and is saved, loaded and reset with the layout (Reset removes it). **Remove M mark** takes it off.
- Position / size uses six columns when a layout has ten or more parts, so every part and Save / load fit (Hexagon with the mark has eleven).

### 1.2.14

- The Five dials layout is removed; Hexagon stays. The picker holds fifteen layouts. A HUD or cluster set to Five dials falls back to the Cluster Redline design.

### 1.2.13

- **Two more layouts** for the HUD and the cluster (the picker now holds sixteen, 4 x 4):
  - **Hexagon**: an angular hexagonal tachometer filling yellow and red past the redline, the gear in a hexagonal cell, RPM, two chevrons as the shift light, and up to four readouts in angled side boxes.
  - **Five dials**: a large round tachometer with needle, red zone and a row of five shift lights, the gear and RPM inside it, and up to four readouts in smaller round dials either side.
- Both are original designs; readouts follow the auxiliary setting and every element is adjustable in Position / size.

### 1.2.12

- **Five new layouts**, for the HUD and the cluster, listed after the Redline app's nine (Design → Redline app layouts, now a 4 x 4 picker):
  - **M shift lights**: 15 lights across the top (green, yellow, red to the shift point, flashing at it), a large gear, RPM and the readouts in one row.
  - **Data logger**: a 40-segment RPM bar with a scale, the gear in a box, RPM, and up to four readout tiles.
  - **Analog needle**: a half dial with the red zone from the redline, a needle, the gear, and up to four readouts in the corners.
  - **G-force + RPM rings**: a G meter (dot and total G) beside a 270° RPM ring with the gear, RPM and the readouts between them. The G-force is read for the meter even when it is not a readout.
  - **Mode ribbon**: a curved ribbon filling with RPM in the drive mode's colour (Comfort blue, Sport orange, Eco green), the gear and the drive mode, and up to four readouts.
- Their readouts are the display's own auxiliary items, as in the other layouts. They use a taller 400x176 image (cluster 800x352 at 100 %); every element moves, sizes and hides on its own (the rings add a G-force meter element) and is saved, loaded and reset with the other parts.

### 1.2.11

- **Redline app layouts on the cluster**: Cluster display settings → Design now offers the nine Redline app layouts (Standard, Minimal, Split wings, 80s digital dash, VFD glow, Vector arcade, Arc, Ramp, Dial) beside Top alert bar and Circle beside gear. A layout replaces the cluster face: 800x260 at 100 %, centred in the cluster area, with the cluster's own auxiliary items. Position / size works as on the HUD: Whole layout, then each element moves, sizes and hides on its own and is saved, loaded and reset with the cluster's other parts. The HUD and the cluster choose their designs separately (stored outside `app.json` like the HUD design).

### 1.2.10

- The two shift alert rows in the Basic settings are named for the modes they apply to: **Shift alert RPM · Sport** and **Shift alert RPM · Comfort / Eco**, whose automatic choice reads *Automatic (90 % of Sport)*. Behaviour is unchanged.

### 1.2.9

- **Comfort / Eco shift alert RPM** (Basic settings, under Shift alert RPM): *Automatic* keeps today's comfort shift point, 90 % of the shift alert RPM (Petrol 5500 -> 5000, lights from 2500). A set RPM (2000 to 5000) becomes the shift point in every non-sport mode (Comfort, Comfort+, Eco Pro and the others): the alert turns red there, with lights from 50 % and yellow from 80 % of it. Sport modes keep the shift alert RPM. Like the HUD design, the setting is kept outside `app.json` so the Store's settings templates stay valid. The Basic tab's rows are slightly shorter so the seven rows fit.

### 1.2.8

- **Redline app layouts, element by element**: with a Redline app layout chosen as the HUD design, Position / size lists *Whole layout* (as before) and then each element of that layout: gear, drive mode, RPM alert, RPM number, RPM gauge and the readouts (one group on Standard, 80s digital dash, VFD glow and Vector arcade; each readout on its own on Arc, Ramp and Dial, Ramp's line over the first readout going with it). Each moves, sizes (one Size control: text keeps its proportions) and hides on its own, and is saved, loaded and reset with the other parts. Each element is painted at its own final size, so moved and enlarged elements stay sharp; at default positions the layout looks as before. Layouts only offer the elements they draw (Vector arcade has no RPM number; Minimal and Split wings no readouts).
- The element positions are stored with the app's other saved settings outside `app.json` (as the HUD design is), so the Store's settings templates stay valid. They are shared by the nine layouts.
- **Clock in Korean time**: the Korean version shows the clock readout in Korean time (UTC+9) unless *Head unit time* was chosen; the head unit's own clock is usually UTC. The English version keeps the head unit time by default.

### 1.2.7

- Outside temperature is read the way the eDrive app reads it: from `EnvironmentalInformation.ExteriorTemperature` notifications whenever the car sends them, no longer by polling the getter every 10 s on cars that offer both (some cars' getter answers without a usable value, so the HUD showed `--` while eDrive showed the temperature). An invalid reading (e.g. 255 while the sensor settles) keeps the last good value, as eDrive does; losing the interface still clears it. Cars with only a getter keep polling. Install-time access (`r` / `s` / `rs`) is unchanged.

### 1.2.6

- Outside temperature now shows on cars that publish `EnvironmentalInformation.ExteriorTemperature` only as a notification (no getter). The Store build used to drop a field without a getter and the worker only polled; the field is now subscribed (`s`) and the last notified value is kept while the interface is available, as the eDrive app does. Cars with a getter keep `r`/`rs` and polling. A fractional raw value (0.5 °C steps) is accepted.
- Position / size ends when the settings screen is left by any means (home button, another app, screen change), not only with Back: the layout editor closes and the moving-part preview is cleared. A preview left over from a previous start is cleared at start-up; the 2-minute expiry stays as a backstop.

### 1.2.5

- HUD design can be one of the Redline app's nine HUD layouts (Standard, Minimal, Split wings, 80s digital dash, VFD glow, Vector arcade, Arc after the F80 M3/M4, Ramp after the G80 M3/M4, Dial after the E60 M5), ported from appsKOR `apps/redline` (cauliflowermossgrape/idrive7-apps Redline, HUD output by @biscotit, MIT). Design → Redline app layouts, with live previews; Cluster Redline's own designs switch back.
- The layout replaces the RPM face and uses Cluster Redline's data: rpm, gear (mode letter), the drive-mode shift point (lights count the last 1500 rpm and flash at it), the red zone, and the selected auxiliary items as its readouts. Navigation, lanes and text stay alongside. Painted at HUD size (400x130 at the default HUD size); Position / size moves and scales it as the RPM gauge.
- Not ported: Redline's learning (rev limit, best upshift, reaction time), shift grades, downshift cue and peak hold. The Redline app itself is not needed.

### 1.2.4

- Redraw HUD lane guidance in the style of stock lane boards: fixed-size lanes with dashed dividers and solid outer edges, and arrows with filled heads built from straight lines, single-pass arcs and triangles. Arrow size no longer shrinks as the lane count grows; only a lane whose combined directions are too wide is narrowed. A U-turn sharing a lane with the same-side turn is drawn above it.
- Paint the lane row directly at its HUD size instead of resampling a 240x72 image to the selected scale, which dropped pixel rows/columns and broke thin strokes. Lane data, recommendation colours, freshness rules and positions are unchanged.
- Simplified road diagrams on the HUD for forks, branches, roundabouts (exit number), highway entries/exits, keep-on-main-road and lane changes; plain turns, U-turns and arrivals keep the large arrow. The vehicle data has no junction geometry, so shapes are generic (unused roads are faint). Direction and text tiles also paint at HUD size.
- Sharper small text: area-averaged glyph reduction and a thicker Korean face where bold is requested (the Korean atlas has one 36 px regular size). HUD auxiliary labels/units/scale numbers are larger (15.4/12.1/13.2 → 19/14/15 px) and a long label shrinks instead of colliding with its value.
- Cluster RPM bar gets depth (lit and glossy top, shaded bottom, recessed track) using whole-length overlays; the HUD bar stays flat because dark shading dims a HUD.
- Auxiliary gauges get depth (lit top, shaded bottom, gloss, shadow on the cluster); oil/outside temperature use a glass thermometer with a red liquid column and scale marks.
- New gauge-only Clock item (HH:MM) for HUD and cluster, one auxiliary slot; time from the head unit or a fixed UTC+9 choice in the gauge picker.
- Shift alert follows the drive mode: Sport (and unknown) keeps 65/85/100 % of the shift RPM; Comfort/Eco and other modes use 90 % of it (Petrol 5500 → 5000) with lights from 50 % (2500), yellow from 80 % (4000) and red at 100 % (5000).
- Position / size: Save / load with three slots per tab (HUD, CLUSTER, NAV) and a two-press reset to defaults. While a part is selected it is drawn even when hidden, unused in the drive mode or without guidance (sample arrow, text and lanes; lit RPM alert); the marker expires two minutes after the last edit and clears on Back.
- Status file records exterior-temperature diagnostics (missing interface, read failure, raw value and why it was rejected) to locate the missing outside temperature.
- New settings use keys outside the schema and Korean labels are carried in the app, so the Store runtime templates stay unchanged.

### 1.2.3

- Speed up scaled component blits used for moved/resized parts and navigation tiles: compute the source column table once per blit and copy opaque or uncovered pixels directly. Output stays bit-identical (new `blit-scaled` regression test); host measurements show about 2x faster translucent and about 7x faster opaque parts. No visual, setting or signal changes.

### 1.2.2

- Retain bounded per-output component rasters and projected tiles. Reuse static RPM tracks/ticks, M marks and unchanged auxiliary/navigation parts; clear/recompose only damaged regions when values, geometry or visibility change. Reuse the sent-frame buffer and cache projection lookups to avoid per-pixel allocation churn.
- Compare only visible per-display pixel inputs. Ignore navigation age/status metadata and values used only by the other display; direction, text and lanes have separate cache keys. Keep the existing native layer count, freshness/mode guards and stock-popup yielding.
- Keep RPM/core live sampling unchanged. Poll oil/SOC/economy at 5 seconds, outside temperature at 10 seconds and successful battery voltage at 5 seconds; consume fresh notifications immediately, align bounded slow-source freshness windows, and stop hidden streams as before.
- While the ordered image transport is blocked, skip intermediate raster work and render current live state when writable. Preserve the one latest image buffer and frame-before-show/contention order.
- Complete Korean display-tab, option and instruction labels, preserving signal IDs, app names, units and phone-supplied road text. Check the actual Korean settings renders for untranslated UI labels.

- Opt the app's custom settings page out of the unused generic HMI settings synchronizer. Two layout coordinate changes previously triggered 370 generic settings updates in the host reproduction; keep generic settings behavior unchanged for other apps.
- Persist multi-selection moves, resizes and visibility changes in one settings batch. Coalesce UI requests into the latest complete page, serialize image delivery, and write static native button labels only once.
- Reproduced the reported output loss in the supplied 1.2.1 logs with inactive navigation: the app PID stayed unchanged while HMI updates timed out, status updates paused for up to 7.949 seconds and stale RPM/mode checks hid both outputs. The fix is host-tested; real-vehicle and unattended-driving validation remain pending.

### 1.2.1

- Add per-component visibility and toggleable multi-selection to HUD/cluster/NAV position controls. Move selected elements together; resize a HUD/cluster group in both dimensions within the existing aspect limits, and retain separate width/height for one element. Give NAV direction, text and lanes independent position/size/visibility and add Stock NAV mode.
- Stop hidden-only field subscriptions and polling, re-open only the latest requested field mask and reject late hidden replies. Keep shared inputs only for visible dependents (e.g. RPM for power/voltage); NAV Stock/all-hidden stops app guidance reads, and lane-only guidance does not query turn/text/RPM inputs. Core polling is owned by the worker, without SDK intervals surviving shutdown.
- Use a Battery12V-style segmented charge icon, move HUD text auxiliary defaults down one 10px step and preserve full Hangul glyph bounds during transforms. Round the U-turn arch in both maneuver and lane arrows.
- Add optional CarPlay recommended-lane arrows below HUD turn guidance, highlighting only the supplied recommended lanes. Use independent lane position/scale/visibility and the selected navigation colour; clear absent/stale lanes independently, reject later/oversized lane groups, and stop lane polling outside active CarPlay NAV. Missing lane capability does not block installation or existing RPM/turn output.
- Poll optional auxiliary sources only when a selected, enabled RPM display uses them. Deselection rejects late getter replies and stops optional polling; retain shared subscriptions and core RPM/torque/mode reads.
- Keep the selected HUD RPM image alive when Android Auto/CarPlay maneuver data expires, is unavailable or is being refreshed. Clear unavailable arrows and downgrade native-slot contention instead of dropping and re-uploading the entire image. Navigation-only output still stops when no valid app maneuver remains.
- Change HUD contention on the existing image; acquire priority only after replacement pixels have been sent, and cancel queued acquisition on stale guidance, shutdown or disconnect. Preserve native stock-popup yielding and renderer safety checks. Host regression checks cover delayed/empty phone replies and socket backpressure; real-vehicle validation remains pending.

### 1.2.0

- Split HUD/cluster auxiliary placement into left and right groups, retaining ordered one-to-four text placement. HUD circle alerts transform together with gear; the top alert bar remains independent.
- Move the circle HUD face down two existing 10px source steps and default both cluster auxiliary groups to (0,50) in either style. Add independently positioned HUD M and cluster upper/lower M marks, each with separate line/mark visibility controls. Moving an M leaves its line anchored.
- Rename Light gray to Gray and use medium gray arrows. Default NAV text offsets to (180,10), 156×31px (65%); direction offsets (210,30), 168×78px (70%). Migrate once, then preserve later edits.
- Add optional 12V battery SOC, battery voltage and average fuel economy (km/L). Render SOC as a battery, lateral G as a filled dot in a rectangular track, and voltage/economy as text even in gauge mode. Battery voltage uses lazy bounded read-only OBD 01/PID42 or UDS22/F442 queries, only for a selected active display and within an engine-activity window; stop/deselect/provider/freshness guards retain -- for unavailable data.
- Expand capability filtering without dropping required RPM/torque/unit inputs; validate the optional voltage transport's service/version/instance/method/event and keep only the named request/response pair. Korean/English host and optional-installer checks pass; real-vehicle validation remains pending.

### 1.1.0

- Show selected component width × height in pixels alongside placement coordinates. Move default HUD navigation text/direction just beyond the RPM gauge right edge, migrate once and retain subsequent user positioning; bound long text to the right-hand column.

- Replace Advanced settings with independent HUD / CLUSTER / NAV tabs. Add ordered auxiliary metric drafts committed only by OK, six optional live metrics, two per-display alert designs, component placement and bounded aspect scaling, separate uniform direction/text navigation transforms and three arrow colours.
- Render the currently received maneuver description above HUD guidance; keep text bound to the same route/provider lifecycle and include Hangul glyphs in both language packages. Allow navigation-only HUD output with stock RPM selected and an All / Except Sport navigation choice.
- Default to a filled circle beside the gear, migrate once without resetting later choices, preserve shift thresholds/blinking and keep warnings legible when gear data is unavailable. Missing/stale auxiliary values display --; optional field filtering cannot remove core RPM/torque inputs.
- Preserve highway entry/exit branch types and show a localized entry/exit notification, supplied distance and direction diagram alongside HUD RPM. Reuse HUD navigation placement/size controls.
- Use the same blue for HUD turn, fork and highway arrows while keeping guidance labels and distances white.
- Refresh entry/exit changes at unchanged RPM/distance/direction, reject conflicting HUD branch identities, and retain existing route/provider freshness and stop behavior. Cover all six catalog entry/exit variants and bilingual composition with host tests; vehicle verification is pending.

### 1.0.10

- Add HUD appearance settings with native-vector RPM previews, top-bar or filled-circle shift alerts, and torque/power Gauges / Values only / Off modes.
- Remove the upper HUD M, use a 90%-height RPM bar and 10% larger text, move metrics upward, shrink auxiliary gauges by 10% in both dimensions and raise the lower M/frame with scale-label clearance. Align gear and warning beside the upper RPM bar.
- Preserve original alert thresholds and flash timing; hide the filled circle below the original first-green threshold. Repaint appearance changes even at constant RPM.
- Add optional, query-only GuidanceEventList route reads using the enum-name form confirmed by an Android Auto diagnostic. Guard source/lifecycle changes, stale values, unreadable first events and stop/reconnect races. Real-vehicle composition and CarPlay delivery remain unverified.

### 1.0.9

- Add optional read-only discovery of existing HUD/HIGH_GUIDING views and decode their associatedEvent when the common channel supplies an empty POI.
- Keep composed HUD stable across repeated common POI notifications; bind reads to live route/provider epochs and stop on ambiguous/stale/unavailable data.
- Strict optional interface filtering for Store/desktop, no new view/stream/config writes, and HUD-view status diagnostics. Schema/mock validation only; actual vehicle data delivery and coexistence remain unconfirmed.

### 1.0.8

- Add bounded diagnostics for the received POI category, formatted distance and resource icon handles; omit road/destination text, redact URL credentials and clear diagnostics on source/lifecycle loss.
- No extra vehicle getter or resource URL requests. This is a diagnostic release, not a confirmed HUD navigation coexistence fix;1.0.7 UI remains.

### 1.0.7

- Reduce cluster side-gauge labels/values to about90% (rounded pixel fonts), increase bar height22→26px, swap the upper M/frame and shift-light positions while preserving black unlit cells.

- Enlarge cluster torque/power bars and values; share a lavender-to-red RPM ramp from2500rpm to the preset maximum (7000rpm on G20 petrol).
- Separate next-launch auto-start preference from live worker Start/Stop controls. Stop tears down subscriptions/rendering while the settings host remains available.
- Move submenu Back controls to the bottom right. Keep two display selections: Sport and All, with all valid catalog modes recognized in All.
- Uploaded1.0.6 log confirms maneuver_unsupported while phone guidance is active. Add documented bend/lane-change/arrival decoding and last-maneuver-kind diagnostics; the received variant and real-car resolution remain unconfirmed. Ease RPM colours gently from2500 to purple at3500. Host decoder/worker, lifecycle, UI, rendering/delta and bilingual package checks cover this release; physical vehicle navigation coexistence remains unconfirmed.

### 1.0.6

- Separate Android Auto/CarPlay projected-guidance activation from native navigation state. Require a fresh matching provider, invalidate old arrows on route/source/lifecycle changes, and filter optional manager access against the vehicle catalog.

### 1.0.5

- Fix repeated state notifications starving guidance polling and old getter replies overwriting newer turns. Retain route/provider ordering and stock-HUD fallback.

### 1.0.4

- Restore the 800×240 HUD face with large side gauges and metallic M marks; share the cluster RPM palette.
- Compose supported turn arrows and supplied distances, with separate HUD navigation position/size controls. Unreadable guidance preserves stock HUD. Vehicle coexistence was not confirmed.

### 1.0.3

- Retain both output layers on fresh zero RPM after engine operation; restart updates the same image. Cold boot, invalid/stale data, OFF and mode/lifecycle release remain guarded.
- Render HUD from the cluster face with matching palette, positions, units and red shift-light pulse phase. Preserve aspect at800×353 and use actual painter geometry in the layout editor.
- Replace top/bottom line-drawn M with cached transparent tricolour/filled metallic marks.
- Add stop/start continuity, shared-face/alpha/delta and mark-render checks; retain1.0.2 named Guidance install fix. Vehicle readability and automatic stop/start still require car verification.

### 1.0.2

- Fix Guidance installation/runtime instance mismatch: declare Main_Instance instead of inherited default 1.
- Require the named catalog instance and a valid getter ID before retaining optional Guidance in Store and desktop installs; otherwise keep HUD released and allow the app to install without that proxy.
- Add named-instance/getter compatibility cases and assertions on both language artifacts. Actual vehicle generator success still needs confirmation.

### 1.0.1

- Read OEM navigation guidanceState (getter only) and release HUD during calculation/guidance, unknown/stale/provider-loss states; keep cluster independent. Omit unavailable optional getter at install time.
- Add compact torque/power HUD gauges flanking RPM with exact bounded placement, converted values/scales/peaks and independent deltas.
- Recover only verified transient image/protocol errors with three bounded backoff attempts; retain native ownership/guard policy and record recovery diagnostics.
- Provide a separately tested upstream native parked-recovery source patch. The app does not install it; reported Assist recovery still needs vehicle logs/renderer validation.

### 1.0.0

- Independent HUD/cluster Redline/Stock choices for Sport and all-mode configurations.
- Large live position/width/height controls and temporary bounded coordinate readout.
- Compact M-style HUD with right-side gear, yellow warning and red flashing shift alert.
- Move shift threshold to Basic; preset Petrol/eDrive/M 5500 rpm, retain Diesel 4200 and saved custom values.
- Fix HUD contend flag that could block newly arriving factory guidance. Require native renderer 0.4.0 and preserve its HUD yield policy. Same-slot concurrent OEM guidance/Redline composition remains unsupported.
- Host app/UI checks plus upstream 0.4.0 native slot suite (268 checks); no real-car validation.

### 0.9.2

- Return cluster output to the map target with content-class contention and map guide hold. Continue to yield to Assist/route-preview ownership; no immediate-takeover guarantee.

### 0.9.1

- Test a contending HUD request based on the upstream map-feed approach and add read-only HUD diagnostics. Later releases restrict HUD contention to valid composed navigation.

### 0.9.0

- Add an optional 800×240 HUD RPM, gear and shift-alert face, HUD target validation and aspect-preserving placement. Actual vehicle HUD coexistence remained unverified.

### 0.8.7

- Increase settings text, tab size and touch targets. Use two large tabs and four wide bottom controls while retaining native RHMI input.

### 0.8.5

- Fix installation failure on notifier-only gearbox-program fields by removing the unavailable getter request.

### 0.8.4

- Display the running app version on both GPU and software settings screens to distinguish stale installations.

### 0.8.3

- Add orange Cluster renderer installation guidance in English and Korean.
- Fix the requested refresh ceiling at 20fps and remove its settings selector.
- Ignore saved legacy frame rates and retain other settings and acquisition behavior.
- Update screen layout and both SDK-free Store language templates. Actual sustained frame rate remains car-dependent.

### 0.8.2

- Defer initial image visibility until queued pixels reach the ordered socket; cancel late visibility on hide/drop.
- Keep map acquisition requests alive while parked; test backpressure, delayed acquisition and cancellation.
- Tell map-target users to select Map view or Off; preserve front-center guidance.
- Include a read-only Windows SSH log collector. Native DCSM retry timing and Assist priority remain unchanged.

### 0.8.1

- Match the Live Data header: title and Basic/Advanced tabs in one strip.
- Use a plain black list, thin dividers, M color strip and subtle red selection.
- Keep orange setup guidance, setting behavior and native bar fallback controls.

### 0.8.0

- Add Basic/Advanced settings tabs and an orange Central display area Off instruction.
- Add a persisted output-worker switch, Sport/all-mode selection and Petrol/Diesel/eDrive/M display presets.
- Convert power/torque values, peaks and scales for PS/kW and Nm/kgf·m.
- Retire manual gearbox prefixes and RPM/torque/power scales; use received programmes and preset scales.
- Preserve legacy OFF and shift settings, shut down late subscriptions, and keep native RHMI controls.
- Document ongoing stock-map/Assisted Driving View overlay investigation; no claimed fix for scene priority.

### 0.7.0

- Merge received gear and programme signals without letting empty fields erase valid gear. Add optional MDrive programme handling, restore shift blinking, and enlarge gauges. Historical manual-prefix controls were later retired.

### 0.6.0

- Replace the opaque panel rectangle with transparent unused pixels and make widget sizing adjustable. Reuse the output layer for settings changes.

### 0.5.0

- Introduce the experimental front-center panel target and frame-rate choices for comparison with map output. Later releases retire panel selection and fix the request ceiling at 20 fps.

### 0.4.0

- Accept a 2000 rpm custom shift threshold for petrol/hybrid presets, highlight threshold RPM digits, show received gear and improve renderer discovery and diagnostics.

## Repository and initial app releases

### 1.3.1

- Cluster Redline 0.4.1: G20 330i petrol scale maximum 7000 rpm and red zone from 6000 rpm.
- Keep the shift alert independent of the red-zone start, and color filled red-zone segments red.
- Preserve saved custom settings and the diesel/hybrid presets.

### 1.3.0

- Cluster Redline 0.4.0 fixes the ignored 2000 rpm setting for petrol/hybrid profiles.
- Turn RPM digits red at the configured threshold; match M Tricolour styling and show real gear.
- Remove the cluster title and shift footer.
- Give Sport content precedence over lower map layers and report target holder/state.
- Discover renderer metadata in both deployed layouts and distinguish 0.3.1 from 0.3.10.
- Include a read-only-by-default renderer diagnostic with explicit reversible takeover setup in normal kits.

### 1.2.0

- Use the normal upstream build, --language ko, make-car-kit and push-to-car workflow.
- Make Cluster Redline 0.3.0 English by default, with Korean in the shared catalog.
- Preserve explicit autostart metadata through the standard builder and installer.
- Check cluster-render requirements before the cluster app is installed.
- Retain the normal backup/restore flow and manual startup for existing apps.
- Test the standard installer functions on a temporary OAP tree and build all 17 apps together.
- Retire the separate private-ZIP installer path.

### 1.1.0

- Place Cluster Redline 0.2.1 directly in apps/cluster_redline alongside Circuit.
- Separate English and Korean guides for both apps; make the root README an app index.
- Translate Cluster Redline renderer choices, mode and layer status labels.
- Build both Korean apps into one private kit, or select a single app.
- Preserve Circuit's manual startup and Cluster Redline's autostart metadata.
- Verify every selected artifact before sequential installation; ignore stray old bundles.
- Add combined-kit and isolated single-app release tests. No real-vehicle validation yet.

### 1.0.0

- Initial public source release.
- 30 deterministic puzzle levels.
- Touch, iDrive controller and software-renderer fallback controls.
- Undo, hints, PAR, star scores and persistent progress.
- Parked-only input guard and Korean localization overlay.
