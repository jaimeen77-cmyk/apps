# What's new in HUD Redline

[한국어](WHATS-NEW.ko.md) · [User guide](CLUSTER-REDLINE.md) · [Full changelog](../CHANGELOG.md)

## At a glance: the updates of 23-25 December (1.6.51 to 1.6.88)

| Area | What changed |
|---|---|
| HUD arrangement | The layout and the features moved and switched on or off in one screen, only the selected one strong, a suggested arrangement with one press |
| HUD display | The drive mode as a colour on Calm clock, Music, Readouts only and Compass, a favorite for each drive mode, no M mark |
| Smaller HUD | Shows on cars with the smaller HUD, such as the G29 Z4. **Tested in a real G29 Z4**. Parts placed to both ends and up to 400 % |
| Phone link (Android phone) | Weather, rain and snow news and the battery from the phone, a ringing call declined with a message, the message text size, a quicker connection |
| Messages and calls (Android phone) | KakaoTalk and text messages opened and read with the roller, emoji and pictures, who calls, a reply with the roller held (with your own texts), today's schedule under the greeting, tabs and self-update in the phone app |
| Speed cameras | The list corrected (30,974 cameras), cameras facing the other way left out, more section cameras, from 500 m in town and 1 km for limits of 70 km/h and more (from the list: when driving 80 km/h or more), speeding alert for limits up to 130 km/h |
| Lane lines | Three looks (Basic / Basic+ / 8-bit), a road that bends in turns, the opposite carriageway hidden |
| Navigation, fuel economy | The arrow turns red near the turn, the fuel economy bar glides |
| Fixed | The greeting's name changing from time to time, 0 for the trip summary's distance and speeds, the QR pages of settings transfer and Report a problem not opening |
| Logs for checking values | Navigation log (speed cameras, junction shapes), Phone message check |

Messages, calls, the schedule and the weather are off by default and need the HUD message app (1.61) on the phone. Update the lead-car helper to 0.15.75 as well.

The pictures of 1.6.76 to 1.6.88 are drawn on a PC by the code of 1.6.88 and phone app 1.11, not photographs from a car. The names and numbers are examples.

## 1.8.16: the parking radar uses less CPU

- Each sector's shape is worked out once and then only coloured. The picture is the same. Measured on a PC, not yet in a car.

## 1.8.15: Phone link is on from the start

- Phone link no longer has to be switched on: **Basic settings → Android app download** shows the QR code and the digits at once. The phone is still registered once, as before. A car where **Off** was pressed stays off.
- Phone link's **Off / On** moved to **Basic settings → Android app download**. The Phone link screen under Car settings keeps the weather, the phone's battery and the QR code.
- Should the phone's way in (a rule in the car's firewall) go away meanwhile, the helper opens it again within 30 seconds. Before, the phone app could say "not connected" until Phone link was switched off and on. Whether a car really removes it is not known; tested on a PC only.
- The lead-car helper 0.15.85 comes with it. The phone app stays 1.70.

## 1.8.13: less memory when BC is pressed again and again

- When presses of BC make the memory jump, it is cleared at once. Before, that could wait up to a minute, and the app was sometimes started again meanwhile.
- The HUD is not drawn again while what it shows stays the same, and the parking radar draws only the distance that changed. The display and the settings are as before. Measured on a PC, not yet in a car.
- In the HUD's AR navigation layout, readouts shown as text change at once. Before, an old number could stay while no route was guided.

## 1.8.12: less CPU

- Work that was done again and again for the same result is gone: when the HUD repaints, on the QR pages, and while the settings screen is closed. The display and the settings are as before. Measured on a PC, not yet in a car.

## 1.8.11: the start's alerts do not come again at auto start-stop

- **On a car with the Comfort app** the tyre pressure, ice, cold tyres, warm-up and low battery alerts come again only after the car was switched off and on (carOn). Before, an auto start-stop stop of over a minute counted as a new drive.
- **Without Comfort** the engine has to be off for over 5 minutes (1 before). Helper and phone app unchanged. Not yet checked in a car.

## 1.8.10: Simple headway shows the distance only

- Lead-car headway on **Simple** has no seconds: the car in the middle, a line as wide as the car and the distance under it. The line's colour, not its length, says how close; too close, there are three red lines, each longer than the one above. **Moving off** is drawn as in Detailed, the word to the right of the car. For the seconds choose **Detailed**, which is as before.
- When the colours change and when the moving-off alert comes stay the same. The phone app 1.70 draws it the same. Not yet checked in a car.

## 1.8.9: choose the car of the lead-car headway

- The **Earlier look** button of Lead-car headway is **Choose the car** now: Shaded, Earlier, Single colour, Lane Basic, Lane Basic+ or Lane 8-bit, chosen from pictures. Only the picture changes.
- The usual colour (Blue / White) is on the same screen. What was chosen before stays.
- Also in the phone app 1.69, under the headway's settings. Not yet checked in a car.

## 1.8.8: the lane value check is gone

- **Lane value check** is off the QR log collection screen. Its record showed that the lane a CarPlay navigation recommends does not reach the car.
- With CarPlay all lanes that fit the route stay lit alike, as before; the recommended lane is marked with the car's own navigation only.
- **Delete logs** takes a record left over. The lead-car helper and the phone app are unchanged.

## 1.8.7: a vehicle alert on top where alerts overlap, and a cut-in always in the danger alerts' place

- Where they overlap, a vehicle alert (speeding, school zone, camera) keeps its place all the time it shows. A danger alert that comes meanwhile shows for 2 s, then the vehicle alert again. They no longer show beside each other.
- Among the danger alerts, the one that comes covers the others for 2 s; then they show in turn as before.
- Speeding, a school zone and a speed camera at once: the one that comes shows first for 2 s, then they take turns every 2 s. Until now only one showed. The same thing is not shown twice (no speeding while the camera's badge is red for it).
- One whose time ran out while covered does not come back.
- An alert set to **Not hidden** under Basic settings → Alerts → **Overlap and border** does not cover. The parking radar and the door-open warning are as before.
- The cut-in and pedestrian / cyclist warnings are always in the danger alerts' place, also with the lane lines on. The cluster's lane layout is as before. Not yet tried in a car.

## 1.8.6: the clock no longer goes to UTC

- In the Korean edition the clock on the HUD and the cluster went to UTC after a reset of all settings, a favorite or an imported settings file. Cars already showing UTC are right again after the update.
- The choice is in **Basic settings → Car settings → Car and units → Clock time**. The English edition starts with the head unit's time, as before. Not yet tried in a car.

## 1.8.5: a simplified look for the vehicle alerts to choose

- Basic settings → Alerts → Vehicle alerts has **Look: Basic / Simplified**. Basic at first, as it is now.
- Simplified shows only the limit sign, the alert's name and one large figure on the same left edge, in Asta Sans ExtraBold. No camera or traffic light picture, no row of lights, no "Slow down" or "Over limit", and no way left in a section.
- Colours, border, place and size stay. A drive mode or BC page with its own screen has its own choice. Also in the phone app 1.67. Not yet tried in a car.

## 1.8.4: the blind spot warning's earlier look to choose

- The HUD turn signals screen has an **Earlier look: Off / On** button beside the blind spot colour. On, the signs are drawn as before they were drawn anew in 1.7.61. Off at first.
- Colour, place and size stay. A drive mode or BC page with its own screen has its own choice.
- The phone app 1.66 has the same switch under the blind spot's settings. Not yet tried in a car.

## 1.8.3: the lead-car headway's earlier look to choose

- The Lead-car headway screen has an **Earlier look: Off / On** button. On, the badge is drawn as before it was drawn anew in 1.7.64. Off at first.
- Its usual colour, place and size stay. A drive mode or BC page with its own screen has its own choice.
- The phone app 1.65 has the same switch under the headway's settings. Not yet checked in a car.

## 1.8.2: Map on cluster is on from the start

- A drive mode set to **Stock** in CLUSTER display setting now starts with Map on cluster **On**. It started Off, so the map was not seen.
- A **Redline screen** on the cluster now also starts with **Give way to Map on cluster** On, Sport included: during guidance Redline steps aside for the map and comes back about 8 s after it ends. Modes and BC pages never set become On with the update.
- To keep the Redline screen during guidance, switch **Give way to Map on cluster** Off in that mode.
- A mode already saved with it Off stays so. If the map is missing, switch **Map on cluster** On in that mode. Helper and phone app unchanged.

## 1.8.1: no greeting when auto start-stop starts the engine

- **A car with the Comfort app** is greeted once each time it is switched on (carOn), at the first engine start: not again after a long auto start-stop stop, a door opened meanwhile, or the app started again.
- Without Comfort nothing changes. Helper and phone app unchanged. Not yet checked in a car.

## 1.8.0: an older camera file is deleted by itself

- A `speedcam.bin` uploaded to the car before was still used after the update. Now a file older than the app's data is deleted and the new data used.
- A newer file you upload is used as before. Helper and phone app unchanged.

## 1.7.102: Korean letters in a real bold font

- Bold Korean text on the HUD and the cluster now uses **a heavier font**: alerts, guidance, calls and messages and song titles are bolder and cleaner.
- The speed camera alert is drawn again only when what it shows changes, which takes less CPU.
- The HUD pictures in the phone app 1.64 have the same letters. Not yet checked in a car.

## 1.7.101: newer speed camera data

- **FineVu's data (source: FineVu, 파인뷰)** is renewed from a file received on 2027-01-01. The list has 42,660 cameras in all (42,589 before).
- Just update; no file to upload. Helper and phone app unchanged.

## 1.7.99: connects to the car's values again by itself

- When the link for the car's drive mode or engine speed failed as the app started, no value came until a setting changed or the app started again. Setting the cluster to Redline and back to stock made the HUD come, most likely for this reason.
- Now it links again by itself after 15 s without a value, then less and less often.
- Tested on a PC, not yet in a car. Helper and phone app unchanged.

## 1.7.98: the guidance shows when the HUD layout cannot

- With a HUD layout chosen the turn arrow could stay away, and came only with **No layout**. This is fixed.
- The layout and the guidance are one picture: with no engine rpm from the car, or no picture memory left for the layout, the guidance went with it. Now the guidance shows alone, and the layout comes back when it can be drawn.
- With the engine running but no drive mode the app can read (**HUD now: not shown (mode_unknown)** up to 1.7.97) neither the layout nor the guidance showed. Now, after 5 to 10 seconds, the app takes it as Comfort and draws; the car's mode is used as soon as it comes.
- The **HUD now** line under HUD display settings says why only the guidance shows. With no drive mode or engine rpm from the car it says so in words, before the code (`mode_unknown`).
- Tested on a PC, not yet in a car. Helper and phone app unchanged.

## 1.7.97: extra values on the cluster's Lane lines

- The cluster design **Lane lines** has **Extra values** too: two as gauges or up to four as text, each moved, sized and switched off by itself.
- A screen already set to it shows the extra values kept with it at once; choose **No extra values** to leave them out.

## 1.7.95: the turn zoom map's defaults, and 1000 m

- New defaults for Atlan, KakaoNavi and TMAP over Android Auto, set in a car. What you set yourself stays.
- **First values** on the calibration page is now **Default values**: it puts the chosen app and size to the defaults.
- The turn zoom map can show from **1000 m** before a turn (common, in a drive mode or BC page by itself, and in the phone app 1.63).

## 1.7.94: the turn zoom map calibrated in any mode

- The Small / Normal / Large chosen on the calibration page shows on the HUD whatever the drive mode now has. Before, a size set apart for a drive mode, favourite or BC page stayed there, and the buttons could do nothing. It works in a mode on the stock display too.
- Choosing a size there changes no screen's own size.
- On a map zoomed far out (KakaoNavi and TMAP over CarPlay, Large) Up and Down needed many presses before anything moved; now the first one moves it, and the page says when the map is at its end.
- Tested on a PC, not yet in a car.

## 1.7.93: overlap and border on one screen

- Whether an alert hides the HUD parts under it, and whether its badge has a border and background, are set on one screen, **Overlap and border**. The danger alerts, vehicle alerts, door-open warning and parking radar have a row each, so you see what each is for.
- From **Basic settings → Alerts → Overlap and border** the common ones change; from **Feature settings → Overlap and border of the alerts** only that screen's.
- The buttons **What is under it**, **Badge border and background** and **Alerts first** on the alerts' own screens are gone. What you had set stays.
- **Feature settings** has the danger alerts and the other alerts in a row each.
- Phone app 1.62 says at the danger alerts' border that it is for all of them. Tested on a PC, not yet in a car.

## 1.7.92: the problem report and the logs on one phone page

- Both QR codes, **QR log collection** and **Report a problem**, open the same page on the phone.
- Tick the files you want and press **선택한 파일 받기** (Download) to get one zip. The problem report, when there is one, is ticked at first.
- Update the lead-car helper to 0.15.75 as well. The phone app is unchanged.
- Checked on a PC, not yet in a car.

## 1.7.91: four features that were missing from Feature settings

- **Feature settings**, which each screen has, now holds the **Turn zoom map, On the hour, Give way to ACC** and the **0-100 screen** too. On the hour could not be set for one screen in the car before.
- The turn zoom map and On the hour follow all modes common until changed there. What you had set stays.
- **All modes common** has a **Feature settings** button too.
- The **0-100 screen** and **Give way to ACC** at the bottom of **HUD display setting**'s first screen are gone. The common ones are in **All modes common → Feature settings**.
- The phone app and the lead-car helper are unchanged. Tested on a PC, not yet in a car.

## 1.7.90: the designs' earlier drawings to choose again

- The design list has an **Earlier look: Off / On** button at the bottom. On, the designs drawn anew since 1.7.57 (19 on the HUD, 16 on the cluster) show as they were before, in the list as well, with their letter sizes and places of then.
- Off at first. The HUD and the cluster are switched apart, and so is each drive mode and BC page with a screen of its own.
- Designs that were not drawn anew, such as M shift lights, stay the same.
- The phone app 1.61 has the same switch on its **디자인** (Design) tab. Update the lead-car helper to 0.15.74 and the phone app to 1.61 as well.
- Tested on a PC, not yet in a car.

## 1.7.89: Stock and Map on cluster chosen apart on the cluster

- **Drive modes**: Redline app, Stock or BC mode. Stock has **Map on cluster: On / Off**. The cluster's Favorite button is gone; one chosen before shows until another button is pressed.
- **BC mode**: with **Map on cluster: Off** no page shows the map; On: as each page has it.
- **BC pages**: **Give way to Map on cluster: On / Off** is below This screen, Stock and No change.
- Modes and pages that were on "Stock · Map on cluster" still show the map. A drive mode newly set to Stock starts with it off.
- The map can be hidden only while Redline shows something on the HUD.
- Tested on a PC, not yet in a car. The lead-car helper and the phone app are unchanged.

## 1.7.88: what the colours mean, and the names of screens from the phone

- The first screen of **HUD display setting** says at its top right what **Common** and **Each its own** mean. Common is filled dark green, so it is told apart from Common + own. The drive modes' and BC pages' cards have the same colours.
- A screen taken from the phone app shows **the name it has on the phone** instead of "Received screen", the common screen too. Changed in the car since, it says **edited** after the name (changes from this version on).
- A screen that came by QR holds no name and stays "Received screen". Renamed on the phone, it shows the new name once it is taken again.
- A **BC page** can **Follow the common screen** too, as a drive mode does: it changes with it, and once anything on the page is changed that page is its own. **Take the common features**, which copied them once, is gone. Pages set up before, and those never set up, are as they were.
- What the **orange dots** on the buttons mean (different from all modes common) is said under them, and the BC pages have them too.
- The **0-100 screen** and **Give way to ACC** at the bottom of the first screen now say, beside **Common + own**, that they change all modes common. A screen of its own is switched in its **Features on / off · place · size**.
- **QR log collection** is now the last row of **Basic settings** (it was under Car settings → App and driver).
- The cluster's **Side lanes** (Lane lines) move from Car settings to the bottom of the screen that chooses the lane look. They follow all modes common, or with **Applies to: this screen only** a drive mode or BC page keeps its own. What you had set is the common one.
- The **stock ACC area** is moved and sized in **Basic settings → Car settings → HUD and cluster** only: every screen shares it, so setting up one mode no longer changes it for all.
- Tested on a PC, not yet in a car.

## 1.7.87: a BC page on "Stock · Map on cluster" shows the map

- With the turn zoom map on, a cluster BC page set to **Stock · Map on cluster** lost its map before a turn and during the calibration, and only the stock display showed. The map now stays on the cluster, as it does when a drive mode is set so.
- Tested on a PC, not yet in a car. The lead-car helper and the phone app are unchanged.

## 1.7.85: the cluster's Sport dial redrawn

- **Sport dial** (cluster only): the face and its rim light up as far as the revs go, the revs and the gear are together in the middle, the drive mode is on a plate below, and the readouts are larger. At the change point the whole rim flashes.
- The colour follows the drive mode as before: Sport red, Comfort blue, Eco sky blue.
- Tested on a PC, not yet in a car. The lead-car helper and the phone app are those of 1.7.84.

## 1.7.84: the designs redrawn on the HUD and the cluster

- **A new look** on the HUD and the cluster for Jam top alert bar, Jam circle alert, Standard, 80s digital dash, Dial, Mode ribbon, Hexagon, Classic dial and Compass, and on the HUD for the parking radar and the door-open warning. Readouts only and AR navigation stay as they were.
- **Jam circle alert**: a ring round the gear fills with the revs; at the change point all of it is red and flashes.
- **Hexagon**: the hexagon is larger, the gauges stand upright against its sides, and the outer frames are gone.
- The low tyre pressure warning shows the same new car.
- Update the lead-car helper to 0.15.73 and the phone app to 1.60 as well. Tested on a PC, not yet in a car.

## 1.7.83: lane value check (to collect a log)

- A record to find out whether the lane a CarPlay navigation prefers can be shown on the HUD. Off by default; the HUD does not change.
- Switch on **Lane value check** in QR log collection, drive with a CarPlay navigation guiding, then switch the QR on there and download **nav-capture.log**.
- No road name, destination or place is recorded. Needs the lead-car helper 0.15.72. Tested on a PC, not yet in a car.

## 1.7.82: CarPlay's preferred lane tile was on the wrong lane

- With CarPlay (reported with Naver Map) and several lanes to take, the tile was always on the rightmost one, not on the one the navigation prefers.
- The number the car gives the app was that of the rightmost lane, not the phone's preferred one. There is no tile then: every lane to take is lit alike.
- The tile with the car's own navigation is unchanged. Tested on a PC, not yet in a car.

## 1.7.80: every part of a layout on and off, the Calm clock without speed and rpm

- **Every layout's parts** (gear, gauge, rpm figure, clock, speed, each readout) are switched on and off one by one: in **Features on / off · place · size** select one and press **Turn feature on / off**. A part that is off has a dim name. The same on the cluster, and for each drive mode and BC page by itself.
- **Calm clock on the HUD**: the speed and the rpm bar are off from now on. Switch them on the same way if you want them; the rpm bar shows in S and M only. The cluster's Calm clock stays as it was.
- Phone app 1.59: **표시 항목** (Shown items) lists the layout's parts as names side by side. Pressed, a red light comes on and the part is on the HUD; pressed again, it is off.
- Update the lead-car helper to 0.15.71 and the phone app to 1.59 as well. Tested on a PC, not yet in a car.

## 1.7.79: the stock ACC area a little smaller, and only shown in the phone app

- The box that gives way while the ACC shows (the stock ACC area) loses its empty top: 130 high instead of 155 by default. Its bottom and sides stay, also for an area placed by hand.
- Phone app 1.58: the box is one setting for the whole car, so the phone no longer moves or sizes it. Its Arrange tab shows the car's own box instead, and a screen taken from the phone never changes it.
- It is set in the car: Basic settings → Car settings → HUD and cluster → Stock ACC area. Update the lead-car helper to 0.15.70 and the phone app to 1.58 as well. Tested on a PC, not yet in a car.

## 1.7.78: short of memory, the HUD's large picture makes room for the other features

- When the car's picture memory is full and a feature such as the parking radar does not show, the large picture with the layout and the guidance is made only as large as needed, and the missing feature is asked for again.
- The problem report (report.txt) lists which apps have how many pictures: the map apps and others share this memory.
- Tested on a PC, not yet in a car.

## 1.7.77: the guidance comes back with many features on

- With many features on the HUD, all of them could show but the guidance (arrow, text, lanes, distance left). When the car refused the large picture, the app asked three more times and stopped.
- It now asks for a picture only as large as needed, and goes on asking every 30 seconds. No need to restart the app.
- The problem report (report.txt) says why the HUD's picture was refused.
- Tested on a PC, not yet in a car.

## 1.7.76: the cluster's map stays with the turn zoom map on

- Turning the turn zoom map on took Map on cluster's map off the cluster. It no longer hides it.
- The **Map on the cluster** setting (Hidden / On) under **Car settings → Cameras and turn zoom map** is gone. If you had chosen Hidden, the cluster is now as you set it too.
- Stock shows the map, a layout shows it in the modes with **Give way to Map on cluster guidance** on. To keep the map away, use a layout with giving way off.
- While the map is on the cluster too, the HUD's map moves at up to 8 pictures a second, a little less smoothly.
- Checked on a PC, not yet in a car.

## 1.7.75: Car settings, put right

- QR log collection: in 1.7.74 a line of text lay over the QR code, which could keep it from being read. Fixed.
- The button under HUD lamps is now two, **Alert sounds** and **Evening mode**; both ways ended at the sounds before.
- The Vehicle alerts screen and the phone's camera upload page name the menu as it is now.
- Marks that were missing or unclear are put right (lyrics timing, turn zoom map, calibration, on the hour, navigation colours; in English one lay over a title).
- Update the lead-car helper to 0.15.69 as well; the phone app stays 1.57. Checked on a PC, not yet in a car.

## 1.7.74: Car settings, and a mark on every setting

![Car settings](../screenshots/cluster_redline/manual/t0-car-en.jpg)

- New: **Basic settings → Car settings**. What the car has only one of, whichever drive mode or BC page shows, stands together in five groups.
- Moved there: Vehicle preset, the lead-car distance correction, iDrive version, clock time, App operation, Settings per driver, Evening mode, QR log collection, Alert sounds, the phone link itself with its weather and battery, centre-box USB, lyrics timing, Hide Map, the stock ACC area, the 0-100 runs, Speed cameras and the turn zoom map's calibration.
- The screens of headway, music, the phone link, the turn zoom map and 0-100 have a button (**in Car settings ›**) that goes straight there. What you had set is as it was.
- Each setting carries a mark: **One for the car**, **Common + own** or **Each its own**. What they mean stands at the bottom of Basic settings.
- Phone app 1.57: the way to Phone link follows the new menu, and its feature tab says that what is set there is that screen's own. Update the phone app and the lead-car helper to 0.15.68 as well.
- Checked on a PC, not yet in a car.

## 1.7.73: set the shift alert's rpm yourself

- **Basic settings → Vehicle preset → Shift alert** opens a new screen. **Flashes at** changes by 100 rpm with − / +, and **Default** puts it back.
- Where green, yellow and red start moves with it; a bar shows it.
- Changed under **Acceleration**, the red zone starts at the same rpm. **Fuel economy** keeps its own rpm and leaves the red zone alone. The rpm scale does not change.
- Nothing changes until you set it. Tested on a PC, not yet in a car.

## 1.7.72: feature settings for each drive mode and BC page

- The menu of a drive mode or a BC page has a new button, **Feature settings**: colours, styles, alert limits and times, set in the car. Before, this took the phone app.
- What you change is kept for that mode or page only. The common screen and the others stay.
- The alert sounds, the headway distance correction and the phone link on / off are one for the car, as before. The turn zoom map and On the hour are set in their own menus and every screen follows.
- Tested on a PC, not yet in a car.

## 1.7.71: everything that touches the stock ACC area is hidden

- **HUD · give way to ACC**: with the ACC on, every picture that touches the stock ACC area is hidden. Before, the HUD layouts (fuel economy and the others) and the guidance stayed. Parts beside the area keep showing.
- **What stays**: the speed / camera alert, the danger alerts, the parking radar, the door-open warning and the blind spot signs.
- Messages and calls whose place touches it come after the ACC has gone.
- The **stock ACC area** can be moved and sized from the BC mode and drive mode position / size screens too. All screens share one place.
- Tested on a PC, not yet in a car.

## 1.7.70: a smaller probe log, no navigation log

- QR log collection's **Probe log** keeps only the app's CPU and memory and its own log again. The car's values read with it since 1.7.62, to find the cruise control's signal, are no longer read. From 1.7.67 to 1.7.69 raw GPS values were among them.
- The **Navigation log** button is gone. It stops after the update, also where it was on; **Delete logs** deletes a file left over.
- What the HUD and the cluster show is the same. Update the lead-car helper to 0.15.67 as well. Checked on a PC, not yet in a car.

## 1.7.69: smaller tyre figures on Tyres & trip

- On **Tyres & trip** the tyres' temperatures and pressures are 30% smaller, and the values at the sides stand a little nearer the car. The same on the HUD and the cluster.
- Phone app 1.56 shows the same picture. Update the phone app and the lead-car helper to 0.15.66 as well. Checked on a PC, not yet in a car.

## 1.7.68: a screen set to Lane lines opens again

- With a drive mode or a BC page set to **Lane lines** on the cluster, pressing its button did not open its menu. It does now.
- What the cluster shows is the same. Checked on a PC, not yet in a car.

## 1.7.67: every signal the car offers, looked at for the cruise control

- For cars whose cruise control the HUD does not notice: with QR log collection's **Probe log** on, probe.txt lists every value of the car that changes only now and then, and the speed, pedal, gap and brakes once a second. Values of a phone, a place or a person are not read.
- It starts about 3 minutes after the log is turned on, and the car's screen may be a little slower meanwhile. Turn the log off afterwards.
- What shows on the HUD is the same. Update the lead-car helper to 0.15.65 as well. Checked on a PC, not yet in a car.

## 1.7.66: lane lines on the cluster

**Lane lines** is a new layout for the cluster: the road with the lanes beside yours over the whole centre, with your speed and gear. Choose Basic, Basic+ or 8-bit with **Choose the lane look** under the layouts. The road stays straight on the cluster. It needs the lead-car helper, and has not been tried in a car yet.

![Lane lines on the cluster](../screenshots/cluster_redline/manual/cluster-lanes-en.png)

## 1.7.65: a wider look for the cruise control's signal

- For cars whose cruise control the HUD does not notice: with QR log collection's **Probe log** on, probe.txt's *ACC check* also lists the values of the driving assistants, the gap to the car ahead and the steering wheel's buttons as they change.
- After a short break between the app and the helper, the ACC's state is known again at once.
- What shows on the HUD is the same. Update the lead-car helper to 0.15.64 as well. Checked on a PC, not yet in a car.

## 1.7.64: the lead-car headway drawn anew

![Lead-car headway](../screenshots/cluster_redline/manual/hud-headway-looks.png)

- **Lead-car headway**: the car ahead with light and shade: blue with room, amber when near, red with its brake lamps lit when too near, green as it moves off.
- **The bar under it** is as long as the gap: full from 2.4 s, shorter the nearer. Below 12 km/h it goes by the distance, full from 40 m.
- The place, size, figures, colour steps and settings stay. With Usual colour white the car is silver.
- Phone app 1.55 shows the same pictures. Update the phone app and the lead-car helper to 0.15.63 as well.
- Drawn on a PC, not yet seen in a car.

## 1.7.63: the camera alert

- The speed camera and zone alerts **no longer show the speed now**; the camera's name and the distance are larger. It still turns red over the limit.

## 1.7.62: a check for cars whose cruise control the HUD does not notice

- **HUD · give way to ACC** no longer says "ACC off" when no ACC signal has come from the car. It says **No ACC signal**, and whether the car offers it.
- With QR log collection's **Probe log** on, probe.txt lists the car's ACC signal and its other cruise control values as they change (*ACC check*). It is a value check for the cars where HUD pictures stay with the ACC on; what shows on the HUD is the same.
- Update the lead-car helper to 0.15.61 as well. Checked on a PC, not yet in a car.

## 1.7.61: Basic+, 8-bit lanes and the blind spot signs drawn anew

![Basic+, 8-bit, blind spot signs](../screenshots/cluster_redline/manual/hud-lane-looks.png)

- **Lane lines, Basic+**: cars with light and shade, chevrons on the road up to a near car ahead. Near or over a line, its colour fades from the line to the middle.
- **Lane lines, 8-bit**: shaded cars and a red and white kerb along the road.
- **Blind spot signs**: the cars from above with light and shade. Our car's colour (blue / white) is the one set.
- The pictures with side lanes on change too. Places, sizes and settings stay; **Basic** and the lead-car headway are as before.
- Phone app 1.53 shows the same pictures. Update the phone app and the lead-car helper to 0.15.60 as well.
- Drawn on a PC, not yet seen in a car.

## 1.7.60: nine designs drawn anew, larger letters

- **Data logger, Analog needle, G-force + RPM rings, Sport HUD, Tyres & trip, G-G trail, Pedal gauge** and **Fuel economy gauge** are drawn anew. On the HUD their readouts are now as large as M shift lights' are.
- Tyres & trip shows a real car from above. Its readouts stand at both sides, and up to four show in gauge mode too.
- **Arc (F80 M3/M4)** has the same lit look; its places and sizes stay.
- All but Arc reach a little lower on the HUD than before. If you had moved or sized them yourself, look at them once under Position / size.
- Tyres & trip showed a tyre's new temperature or pressure only at the next gear change. It shows at once now.
- Phone app 1.52 shows the same pictures. Update the phone app and the lead-car helper to 0.15.59 as well.
- Checked on a PC, not yet seen in a car.

## 1.7.59: nixie digits on three more designs

- **Nixie digits** changed nothing on **80s digital**, **Ramp (G80 M3/M4)** and **Dial**. Their gear is a nixie figure now, on 80s digital and Ramp the rpm too.
- A gear that turns red as a warning keeps its own shape and red. Saved places and sizes stay right.
- The HUD pictures in phone app 1.51 show the same. Update the phone app and the lead-car helper to 0.15.58 as well.
- Checked on a PC, not yet seen in a car.

## 1.7.58: on the hour

- **On the hour** is new under Weather in **Basic settings → HUD lamps**.
- **Clock colour** (on at first): a clock shown on the HUD or the cluster is green for the hour's first minute.
- **Sound** (off at first): one of the car's chimes plays once on the hour. Its number is chosen on this screen or in **Alert sounds**.
- Phone app 1.50 switches the clock colour and the sound under Weather when you design a HUD screen; the sound number is chosen in the car, where you can hear it. Update the phone app and the lead-car helper to 0.15.57 as well.
- Checked on a PC, not yet seen in a car.

## 1.7.57: the Ramp design

- **Ramp (G80 M3/M4)** is drawn anew, lit from above. Its band starts slightly blue at low revs and goes white, yellow, then red. The alert blocks and the figures have a light shading too.
- The places and sizes, when the alert lights and the red flash at the shift point are as before. A part you moved or resized stays right.
- The HUD pictures in phone app 1.49 show the new Ramp, turn arrows, lane arrows and vehicle alerts. Update the phone app and the lead-car helper to 0.15.56 as well.
- Checked on a PC, not yet seen in a car.

## 1.7.56: the vehicle alerts

- The badge of speed cameras, zones and speeding is drawn anew in relief. A row of 14 lights shows the way to the camera.
- The letters are bolder and larger.
- The border and background shown or not, when it comes, and the place and size are as before.

## 1.7.55: the turn arrows

- The turn arrows are all drawn anew: **3D** is a thick arrow lying on the road, **Glow** a glowing white arrow on the road, **Drawn arrows** a bevelled arrow without the road.
- Forks, motorway exits and entries and roundabouts follow the same look and show the roads not taken. The destination is a red pin.
- The arrow colour, red near the turn, the distance steps, the turn after the next one, and the place and size are as before.

## 1.7.54: the lane guidance's arrows

- The lane arrows are shorter and thicker. In **3D, Basic and Glow** alike, lit and unlit arrows have the same height and thickness.
- A lane with several directions, such as straight on and right, is one arrow that branches: the way to take is lit, the rest grey.
- The lanes are wider, and the lines between them brighter and thicker.

## 1.7.53: Waze is now called Map

- **HUD · hide Waze** in the HUD display setting is now **HUD · hide Map**, and the other texts that named Waze say Map too. What you have set and how it works stay the same.

## 1.7.52: the cluster's giving way, renamed

- **Give way while Waze guides** in the cluster display setting is now called **Give way to Map on cluster guidance**. What you have set and how it works stay the same.

## 1.7.51: iPhone turns without a distance

- A navigation app that sends only the turn and leaves its distance blank, as **Naver Map on an iPhone** did, now gets its arrow on the HUD. The distance shows when it comes.
- Guidance on the HUD over CarPlay must first be **turned on in the navigation app**: in Naver Map, **Settings → Navigation → CarPlay HUD**. When it is off, "Guidance now" in the guidance display settings says so.
- The turn zoom map does not show while no distance comes.

## 1.7.50: the turn zoom map's Map on the cluster

- **Turn zoom map → Map on the cluster** now holds in every drive mode. **Hidden** (default): no phone map on the cluster. **On**: as the cluster is set; Stock shows it, a layout shows it in the modes with **Give way while Waze guides** on.
- If you use both the turn zoom map and giving way and want the map on the cluster, switch it to **On**.
- **CarPlay**: Atlan, KakaoNavi, TMAP and Naver Map start with values found in a car too.
- **iPhone** apps whose guidance did not show on the HUD (KakaoMap, Atlan, Naver Map): the app could skip guidance the car had; fixed, not yet confirmed in a car. If it still does not show, send a photo of the two "Guidance now" lines in the guidance display settings.

## 1.7.49: less work for the turn zoom map

- **Turn zoom map → Map movement**: Smooth (30, default) or Light (15). Light is less work for the car, and the map moves a little less smoothly.
- In the calibration, pressing a button several times changes the map on the HUD once, when you stop. The numbers change at once.
- The map's pictures are no longer received twice.
- Only the car's work is less: what the phone sends over Wi-Fi stays the same.

## 1.7.48: the turn zoom map's first values

- **Atlan, KakaoNavi and TMAP** over Android Auto start with values found in a car: the smaller the box, the larger the map. They replace what was set before for these three.
- The calibration is kept **for each box size**, and the size can be changed on its page.
- **Naver Map** has the same box as the others.

## 1.7.47: three sizes for the turn zoom map

- The turn zoom map's box is **Small / Normal / Large**. 1.7.46's Small is now **Normal** (the default); Small is 20 % smaller and Large 20 % larger than it. 1.7.46's Large is gone.
- Every size shows the same part of the map, so the calibration stays as it is.
- Phone app 1.48, lead-car helper 0.15.55. Not tried in a car yet.

## 1.7.46: the turn zoom map

- **Nav display setting → Turn zoom map** (off at first): the map the phone's navigation sends to the cluster, cut out and enlarged, at the bottom right of the HUD from 300 m or 500 m before a turn.
- It needs **Maps on cluster** from the Store with its **Show on** set to Cluster, and a phone navigation guiding over Android Auto or CarPlay.
- Two sizes, and it can be moved. By 100 m it grows by up to 20 %.
- **Calibration** sets the map's zoom and place as numbers, kept for each connection and navigation app.
- The cluster's **Stock · Waze map** is now called **Stock · Map on cluster**.
- Phone app 1.47, lead-car helper 0.15.54. Not tried in a car yet.

![The turn zoom map, an example (the map is drawn)](../screenshots/cluster_redline/manual/hud-zoom-map-en.jpg)

## 1.7.45: the blue bar of plug-in hybrids from the real power

- Driving on electricity, the blue bar now shows the **motor's power in kW**, worked out from the high-voltage battery's voltage and current. Before it used the cluster's needle alone, and could go empty under power.
- What the air conditioning and heater take is measured while standing and left out: waiting at a light the bar is empty.
- Full is 80 kW, charging 40 kW. If the battery does not answer, the needle is used as before.
- Nothing to switch on. Not tried in a car yet.

## 1.7.44: several parts sized together in the phone app

- In the HUD message app, **Decorate > Place > Select several** now has the **size** too: all chosen parts grow and shrink by the same factor, the gaps with them where there is room. Also in the large picture with the phone on its side.
- The number is the largest one's size. At the HUD's edge they are pushed inwards as they grow, and one undo brings all back. The width or the height alone is still for one part at a time.
- Phone app 1.46, lead-car helper 0.15.53. The car app's screens are unchanged. Not tried on a real phone yet.

## 1.7.43: Android app download

- The **First setup helper** is now the first row of **Basic settings**.
- **Android app download** is right under it. The QR on the left gets the HUD message app (APK) over the phone's own internet; the QR on the right, or the six digits, links it to the car.
- **Evening mode** moved into **Basic settings → HUD lamps**. What you chose is kept.
- Lead-car helper 0.15.52. Not tried in a car yet.

![Android app download](../screenshots/cluster_redline/manual/t0-phoneapp-en.jpg)

## 1.7.41: the phone app links as soon as Android Auto does

- The HUD message app could stay unlinked while Android Auto was connected: it went by the Wi-Fi alone and gave up after some minutes.
- Phone app 1.45 starts looking for the car **the moment Android Auto connects** and does not give up while it is connected, at another address too, without opening the app.
- With the phone's screen off, battery saving may hold the app back: allow it once with the button in the app's connection tab.
- Lyrics and weather start sooner after linking. The app's connection tab shows whether Android Auto is connected.
- Lead-car helper 0.15.51. The car app's screens are unchanged. Not tried in a car or on a real phone yet.

## 1.7.40: the RPM gauge moves in finer steps

- The RPM gauges and the rpm number now move **each 30 rpm** by default (was 60), at **20 frames a second**, on the HUD and the cluster.
- A value you chose in Hidden settings is kept. To use less CPU, choose 60 at **RPM gauge steps** there. Not tried in a car yet.

## 1.7.39: warnings and greetings hide other apps

- While a **danger alert, a vehicle alert, an open door, the parking radar, the greeting or the goodbye** shows on the HUD, other apps' HUD pictures such as Waze are hidden. They come back after it. HUD Redline's own layout and features are as before.
- The greeting and the goodbye also hide other apps' pictures on the **cluster** more thoroughly.
- The car's own displays (speed, limit, ACC) are not hidden. The lead-car helper and the phone app are unchanged. Not tried in a car yet.
## 1.7.38: lyrics without the hotspot

- Lyrics used to need the car on the phone's hotspot; with Android Auto alone it stayed at **waiting for the internet**.
- Now the **HUD message app (1.44)** linked with the car fetches them over the phone's own internet. On a hotspot the car still fetches them itself, and uses the phone app when that does not get through.
- Only the title and the artist go to the site (lrclib.net), as before. An iPhone has no such app and still needs the hotspot.
- Needs phone app 1.44 and lead-car helper 0.15.50. Not tried in a car or on a real phone yet.

## 1.7.35: a note that BC mode is set separately

- Every screen where a feature is set now says that BC mode and the drive modes set apart are set in **HUD display setting**.
- The **Switch it off there too** button that 1.7.34 put on the Traffic light screen is gone. The lead-car helper and the phone app are unchanged. Not tried in a car yet.

## 1.7.34: the traffic light still showing after it is switched off

- Off / on in **Navigation display settings → Traffic light** sets the common screen only. A drive mode or BC page set up by itself keeps its own setting, so the light could go on showing there.
- The screens that differ are now named on the spot, and **Switch it off there too** does them all at once. A favorite is only named: it changes once it is registered again.
- The lead-car helper and the phone app are unchanged. Not tried in a car yet.

## 1.7.33: FineVu's speed camera data

- The speed camera list is filled up with **FineVu's data (source: FineVu, 파인뷰, 2026-12-01)**: 11,599 more cameras, and the way of 2,756 that had none. Just update; no file to upload.
- Used with FineVu's consent, free of charge and not commercial. The **Speed cameras** screen names the source too.
- A car with a `speedcam.bin` of its own keeps using that. The lead-car helper and the phone app are unchanged. Not tried in a car yet.

## 1.7.32: the public speed camera list's own file (CSV) too

- **Upload a camera file** also takes the CSV of the public list, [전국무인교통단속카메라표준데이터](https://www.data.go.kr/data/15028200/standard.do). One button; which kind it is, is found out by itself.
- Uploaded when a newer one is out, it brings the app's list up to date: new cameras come, those gone go, changed limits follow. The places and ways put right in the app stay. A new camera's way is not known, so it alerts both ways.
- It is kept apart from a `speedcam.bin` file; both are in use. One older than the app's own list is not used. XML, JSON, XLS and a region's list are not taken.
- Two ways to upload: the HUD message app's **연결** (Connection) tab, or without an app the **QR code** on the car's screen (iPhone and Android). The QR page has words for an iPhone.
- Phone app 1.43, lead-car helper 0.15.49. Not tried in a car or on a real phone yet.

## 1.7.31: the phone links again when the car's address changed

- The phone app only knew the address the car had when it was registered; with another one it stayed at "차와 연결 안 됨" (not connected). Now it **finds the registered car again by itself**, without the digits or the QR.
- Only a car that proves to hold the same key is taken, never another one.
- **차 찾기** (Find the car) also links a registered car at once, without the digits.
- The car app is unchanged. Phone app 1.42, lead-car helper 0.15.48. Not tried in a car or on a real phone yet.

## 1.7.30: the BC pages matched with one button

- **The car shows page 1: match** in the **BC pages** row of the HUD and Cluster display settings: step the car's BC to its first page, press it, and the Redline screen is at page 1 too.
- **Start: the first page** was only about the next start of the app, so pressing it changed nothing on the display. It is named **App start: page 1 / last page** now.
- **Alert sounds** opens from **Basic → Alerts** too; it stays at the end of **HUD lamps** as well.
- **Each alert's own window chooses its sound**: cut-in, pedestrian / cyclist, tyre pressure, ice, rest, battery low, door open. Off / on, `<` number `>`, Listen (only standing still); the same settings as the Alert sounds screen.
- The lead-car helper and the phone app are unchanged. Not tried in a car yet.

## 1.7.29: the bar and the circle alert as one on the phone too

- In the phone app's **배치** (Arrangement) tab the list begins with **전체 레이아웃** (Whole layout) on these two designs too: the whole layout moved and sized at once. The other designs had it already.
- While several parts are being chosen it takes all of the layout's parts in, or out again.
- The car app is unchanged. Phone app 1.41, lead-car helper 0.15.47. Not tried on a real phone yet.

## 1.7.28: the parking radar that did not show

- From a report that in reverse the other parts went but the **parking radar** did not come: a picture the car's HUD once did not take was never asked for again. Now it is **asked for again** while it should show, for the other HUD features too.
- While the radar cannot be shown, **the other HUD parts stay**.
- Pressing **On** for the parking radar also clears a hidden setting left from before.
- The lead-car helper and the phone app are unchanged. Not tried in a car yet.

## 1.7.27: the gear among the extra values, nixie digits on Readouts only

- **Gear position** is a new auxiliary item: the gear mode and number together, such as `D4`, `S1`, `M1`. For the HUD and the cluster, except with the gauges of Hexagon and Classic dial.
- **Nixie digits** now work on the **Readouts only** layout: the values (decimals, degrees and % too) glow like an old tube clock, their names stay. A hot or cold value keeps its red or blue figures.
- Phone app 1.40, lead-car helper 0.15.46. Not tried in a car or on a real phone yet.

## 1.7.26: every screen keeps its own settings

- Phone app: what is changed and saved under **표시 항목** (Shown items) in the HUD message app stays in that screen. Before, it went into every saved screen, so lane lines switched on in the third came on in the first too.
- A new screen starts with the feature settings changed last.
- Screens changed together before do not go back by themselves: open them, set them once and save.
- Car app: **a drive mode set up by itself is wholly apart**. Before, only what was changed in the mode was its own and the rest followed **All modes common**. Now changing the common screen leaves such a mode as it is; only modes never set up follow it.
- Modes already set up are kept just as they show the first time the app is opened. To follow the common screen again, press **Follow the common screen** twice in that mode.
- Phone app 1.39, lead-car helper 0.15.45. Not tried in a car or on a real phone yet.

## 1.7.25: eight saved screens

- The phone app keeps eight screens instead of six, and the car's **From phone** lists them all; from seven on they are a little smaller, four in a row.
- Phone app 1.38, lead-car helper 0.15.44. Both the car and the phone have to be updated. Not tried in a car or on a real phone yet.

## 1.7.24: copying a screen in the phone app

- Under *New screen* in the phone app's list of saved screens, **기존 화면 복사해서 만들기** (Copy a saved screen) opens a new screen just like the one you choose. It stays once saved; the first one is not changed.
- Phone app 1.37, lead-car helper 0.15.43. Not tried on a real phone yet.

## 1.7.23: the phone's battery did not show

- The **Phone battery charge** readout also works with the phone app's low-battery news off. That switch used to stop the charge as well.
- The phone tells the car as soon as the charge or the charging changes, and wakes for it while it is with the car. The last value shows at once when the car app starts again.
- The phone app's **알림** tab has the charge sent last and a button to send it now. The car's picker says so when nothing has come yet.
- Phone app 1.36, lead-car helper 0.15.42. Not tried in a car or on a phone yet.

## 1.7.22: places and sizes set in HUD arrangement stay on the HUD

- While placing in the car, the HUD went back to the size from before as soon as the part was no longer selected. It happened when the drive mode has things of its own or a favourite. What is being set now stays on the HUD until the setup is done.
- **Basic settings, HUD position / size, HUD arrangement** now sets up the screen the HUD shows. Before, it changed the common screen even when the drive mode had its own, so the real HUD stayed as it was.
- When the drive mode shows a favorite, it says that what is set here does not show in that mode.
- Phone app: hold a **saved screen** down to delete it; it asks first.
- After that the HUD shows the drive mode's screen. A mode with its own screen keeps it when **All modes common** is changed: choose that mode in **HUD display setting** to change it.
- Not tried in a car yet.

## 1.7.21: the tyre pressures' unit

- In a car set to psi or kPa the tyre pressure read far too high, such as `493 psi`. Fixed in the engine-start greeting, the tyre pressure alert and the Tyres & trip layout.
- In such a car the tyre pressure alert did not come on for a low tyre; now it does.
- Not tried in a car yet.

## 1.7.20: a simpler Favorites tab

- The **From phone** button on every favourite's row is gone; Register, Load and Check settings are wider.
- To keep a screen made on the phone as a favourite, take it over with **From phone** in **HUD display setting**, then press **Register** in Favorites.
- With the Glow arrows, the foot of the small arrow of the turn after the next one is no longer cut off.
- Phone app 1.34, lead-car helper 0.15.40. Not tried in a car or on a phone yet.

## 1.7.19: sizes in the phone app, the next turn's arrow

- In the phone app, under 꾸미기 → 배치, the size of the chosen part (whole, width, height) stays in sight under the picture. Chosen in the list, it was hidden behind the picture before.
- The small arrow of the turn after the next one follows the chosen arrow style (Drawn, 3D, Glow). With Glow it was the 3D one before.
- Phone app 1.33, lead-car helper 0.15.39. Not tried in a car or on a phone yet.

## 1.7.18: electric values kept, the music line fixed

- With the radio on, a song of the USB came up now and then. The same song no longer comes up again after something covered the line for a moment.
- A song paused goes from the music line. With **always** it is back when it goes on.
- Electric power check keeps the values of the moment the bar emptied (**Value gone**) and the last ones. Drive on electricity, park, and take a photo before switching off.
- A value over 100 no longer empties the electric bar. Its scale is still a guess, so it may still empty. Not tried in a car yet.

## 1.7.17: the preferred lane

- When several lanes fit the route, such as two right-turn lanes, the one the navigation prefers has a coloured tile behind it. Nothing to switch on.
- With the car's own navigation the other lanes that fit are now lit too; they were grey before.
- CarPlay and the car's own navigation only; Android Auto sends no lanes. Not tried in a car yet.

## 1.7.16: DPF regeneration on diesel cars

- While a diesel's particulate filter is being regenerated the HUD shows **DPF regenerating · Keep the engine on**, and **DPF regenerated** for 10 s when it is done. Switch it on under Basic → Alerts → Danger alerts → **DPF regeneration** (off at first).
- The same screen shows the soot, the ash, the pressure across the filter and the distance since the last regeneration; the soot and the distance can be readouts on the HUD.
- The car is asked whether it is a diesel; on another car these items do not appear. The phone app remembers it once connected.
- Phone app 1.32, lead-car helper 0.15.38. Not checked on a diesel car yet.

## 1.7.15: the Pedal gauge's size

- The Pedal gauge is as large as the Fuel economy gauge and at its place (smaller than before), in the car and in the phone app.
- Phone app 1.31, lead-car helper 0.15.37. Not tried in a car or on a phone yet.

## 1.7.14: Stock display means the car's own HUD alone

- In a drive mode set to **Stock display** nothing of the app shows on the HUD: turn signals, lane lines, guidance, alerts, messages and the greeting are all hidden. Sounds and the cluster stay.
- **Stock display** in the **First setup helper** means the same: the car's own HUD alone.
- For guidance and alerts alone over the car's own HUD, set the mode to **Redline app** with the HUD layout **No layout**.
- Not tried in a car yet.

## 1.7.13: no HUD layout

- **No layout** can be chosen among the HUD layouts, in the car and in the phone app: no gear or rpm of the app, only the features that are on (guidance, headway, alerts), over the car's own HUD.
- Phone app 1.30, lead-car helper 0.15.36. Not tried in a car or on a phone yet.

## 1.7.12: more under 배치 (Arrangement) in the phone app

- **가로모드 전환** (landscape) lays the phone's display on its side, with its auto-rotate off too; **세로모드 전환** (portrait) or the back key brings it back.
- **여러 개 선택** (choose several), or a long press on a part: choose several and move them together, the distances between them kept.
- The size can be changed as a whole, or the width or the height alone, as in the car.
- KakaoTalk, texts and calls share one place and are now one button there.
- The border and background of the alert badges are switched for the danger alerts and for the vehicle alerts each, in both apps.
- With the layout Music, the phone app has the lyrics on or off and the look to choose, under 표시 항목 (Shown items).
- Phone app 1.29, lead-car helper 0.15.35. Not tried on a phone yet.

## 1.7.11: the danger alerts in one place, the features by kind

- **The danger alerts share one place**, the engine warm-up too. Two at once are two lines of one badge; from three on they come two at a time, in turn every 2 s.
- A cut-in, pedestrian or cyclist shows **at once, alone**, also in the middle of another alert's turn, which goes on afterwards.
- While a danger alert shows, the HUD parts under it are hidden, the turn arrow too where it overlaps. Change it in **Basic → Alerts → Danger alerts → What is under it**. The turn signals and the blind spot warning always show.
- Where it would cover a vehicle alert (camera, zone, speeding) it moves beside it. The door-open warning is as before.
- **Features on / off · place · size** has its buttons by kind: Navigation, Danger alerts, Drive assist, Others. The red words are the kinds' names; a feature switched on has a green line under it. The phone app's list has the same kinds in the same order, and **Direction** there also has the turn after next and the rerouting notice.
- While you place a feature, **what it shows only at times is there too, faintly**: "Go" under the traffic light, "Moving off" and the red bars of the headway, a cut-in and the turn signals in the lane picture, "Slow down" of the vehicle alerts and "NEW BEST" of the 0-100. Nothing faint shows while driving.
- The **M mark** is always in the layout's row: switch it on and off there and move it. Before, it came only once shown in HUD design.
- The danger alerts' first place is a little higher, clear of the speed. One you moved stays. A place set for the engine warm-up alone is not used any more.
- Phone app 1.28, lead-car helper 0.15.34. Not tried in a car or on a phone yet.

## 1.7.10: KakaoTalk, texts and calls, each a feature

- The features in HUD arrangement list **KakaoTalk**, **Text** and **Call** apart. Select one and press **Turn feature on / off**. Before, **Calls / messages** switched all three.
- They are kept like the weather or the headway. Off in **HUD display setting → Sport → Features on / off · place · size**, KakaoTalk is off in Sport only, and texts and calls follow All modes common. BC pages and favorites keep them too.
- The phone app has a row with a switch for each under **꾸미기 → 표시 항목** (Decorate, Shown items).
- The three share one place and size.
- Each driver's settings keep them, and **All settings: default** sets them back like the other features.
- What you had set and the favorites registered stay as they were. Phone app 1.27, lead-car helper 0.15.33. Not tried in a car or on a phone yet.

## 1.7.9: the HUD and cluster settings start from the screen

- **HUD display setting** opens with **All modes common, Sport, Comfort, Eco, Other modes and the BC pages**. Press one: its design, extra values, features, places and From phone are in one menu.
- Set **All modes common** first, then only the modes that differ. A mode keeps **only what you change**; the rest follows the common screen. What differs is named and marked with an orange dot, and **Follow the common screen** (pressed twice) makes it the same again.
- Each **BC page** is kept whole, its features too. **Take the common features** copies those of the common screen.
- **The cluster** has no common screen: each mode is set by itself. **The same in other modes** copies one, and **Give way while Waze guides** is on or off for each mode.
- **The first setup helper**, with "All the time", leaves modes set to a favorite, BC mode or a screen of their own as they are. With "Only in Sport" or "Stock display" the other modes change to the stock display, and it names them at the end. The screens made are kept.
- **What you had set stays.** Nothing needs setting again. A mode's own screen made in 1.7.4 to 1.7.8, or taken from the phone, stays whole and does not follow the common one.
- Tried on a PC, not in a car yet.

![The first screen of HUD display setting](../screenshots/cluster_redline/manual/t1-hud-en.jpg)

![The menu of one drive mode](../screenshots/cluster_redline/manual/t1-hud-modes-en.jpg)

## 1.7.8: a shared screen without the phone app

- **From phone** in the car shows a QR. The phone's camera opens a page, and there the shared picture is chosen or its code pasted. iPhones too, with no app and no internet; the phone has to be on the car's Wi-Fi (hotspot).
- The car shows the screen first, and the HUD changes only when **Change to this screen** is pressed. It works in HUD position / size, Favorites, BC mode and the drive modes, with **Undo**.
- With the phone app connected its saved screens are listed as before. In the Korean edition the button is now called **화면 받기**.
- Phone app 1.26, lead-car helper 0.15.32. Not tried on an iPhone or in a car yet.

![The QR of From phone](../screenshots/guide/phone-bc/12-car-qr-en.jpg)

![The received screen](../screenshots/guide/phone-bc/13-car-received-en.jpg)

## 1.7.7: fine moves, also with the phone on its side

- In the phone app's Decorate tab, with the phone on its side, one row under the large picture has the chosen part's **size**, its **X and Y** and **four arrows**. Tap a part in the picture to choose it.
- A press moves by one, held it goes on, and it stops at the HUD's edge. The route arrow, which only went by 10, now goes by one too. Upright, **배치** (Arrange) has the same numbers and arrows.
- Phone app 1.25, lead-car helper 0.15.31. Not tried on a real phone yet.

## 1.7.6: the speed camera file from the phone app

- The HUD message app's **연결** (Connection) tab has **단속 카메라 파일 올리기** (Upload a camera file). A phone registered in the car sends the zip as it is, with no QR and no screen to open in the car.
- The app shows the date and the count of the file in the car. A file that cannot be read is explained, and the list in use stays.
- The phone must be in the car's Wi-Fi with Phone link on in the car. The QR way stays.
- Phone app 1.24, lead-car helper 0.15.30. Not tried in a car yet.

## 1.7.5: fill the speed camera list up with a file of your own

- NAV display setting → Speed cameras has **Upload a camera file (QR)**. Send a speed camera file you downloaded yourself (`speedcam.bin`, or the zip with it) from the phone: cameras the app's list does not have are added, and ways it did not know are filled in.
- No need to unpack it; sent once, it stays in use. The app's own list stays as it is, and **Delete** goes back to it alone.
- The file is kept **on that car only**. It is in no log, problem report or settings export.
- The app's list is put right too: 510 cameras of the public data whose coordinates were more than 30 m from any road, and so hardly ever showed, are moved onto the road the list names, by the map.
- Lead-car helper 0.15.29. Not tried in a car yet.

## 1.7.4: each drive mode and BC page keeps its own features

- **This mode only** in Drive-mode display and **Set screen** in BC mode keep the features as they are at **Done** (on and off, place, size, colour) with the layout.
- Example: every feature off, save Sport; a few on, save Comfort: Sport shows none, Comfort only those. BC pages each keep their own too.
- Set up again, the saved features come up. **Take the common features** puts in those set in the menus now.
- **From phone** in Drive-mode display brings the features too.
- Screens made before are unchanged. To give one its own features, open it and go through to **Done** once. Not tried in a car yet.

## 1.7.3: feature settings made in the phone app stay in every screen

- What is changed and saved under **표시 항목** (Shown items) in the HUD message app goes into every saved screen and into new ones. The design, readouts, places and sizes stay each screen's own.
- With a screen open and the phone turned on its side, the HUD's picture fills the display; under **배치** (Arrange) the parts are dragged there. The phone's auto-rotate has to be on.
- Phone app 1.23, lead-car helper 0.15.28.

## 1.7.2: danger alerts and guidance each in one place, alerts for 10 s

- **Engine warm-up** is now among the danger alerts, in the car and in the phone app. Its place on the HUD stays its own.
- **Guidance**: direction, text, lanes, distance to destination and traffic light are switched and set in one place. In the car it is the **Navigation display settings** tab (the traffic light moved there from HUD lamps), in the phone app 꾸미기 (Decorate) → 표시 항목 (Shown items) → **길안내** (Guidance).
- In the phone app each item of a group opens by its name. A group switched off and on again brings back only what was on.
- Tyre pressure, ice, cold tyres and engine warm-up show for **10 s only** by default. Always, chosen before, stays. When the warm-up badge goes, the lower red zone stays until the oil is warm.
- Cut-in and pedestrian / cyclist warnings show for up to 2 s (2.5 s before).
- Each feature and alert says in one line whether it stays or shows only a moment, and when (car and phone app).
- **What is under it: hidden / not hidden**, for the parking radar, door-open warning, danger alerts and vehicle alerts. The defaults are as before (hidden for the parking radar and vehicle alerts, not for the others).
- **Vehicle alerts** have a screen of their own in the car, Basic → Alerts.
- Phone app 1.22, lead-car helper 0.15.27.

## 1.7.1: a favorite just loaded shows at full strength

- In 1.6.122 the HUD preview was faint after loading a favorite, for as long as the Favorites screen stayed open. Fixed.

## 1.7.0: every HUD feature set in the phone app

In HUD message app 1.21, **꾸미기 → 표시 항목** (Decorate, Shown items) lists every HUD feature. The switch at the right turns it on or off; its name opens its settings under it. Danger alerts are chosen one by one, and the lane lines have their look, colours, warning distance and drive modes. Save, then press **From phone** in the car. Limits not chosen on the phone (tyre pressure, temperatures) stay as set in the car.

## 1.6.122: a favorite leaves the drive modes alone

Loading a favorite changes the HUD's look, the vehicle settings and the rest, and leaves the drive-mode display, BC mode and the cluster as they are. The status line in HUD display setting names the drive mode, and says when only the guidance is Redline. Not tried in a car yet.

## 1.6.121: the greeting has the given name again

A driver profile with the family and the given name in two fields was greeted with the family name alone. The two are now put together. A profile with only a family name shows just that. Not tried in a car yet.

## 1.6.119: cut-in and pedestrian / cyclist alerts without the lane lines

Basic → Alerts → **Danger alerts** has **Cut-in** and **Pedestrian / cyclist**. With the lane lines off they show as an alert badge; with them on, on the lane picture. Both are on by default; off, there is no sound either. The sounds are off by default and set on the same screens. Not tried in a car yet.

## 1.6.117: the turn after the next one

With the car's own navigation, when another turn follows the next one within 250 m, a small arrow with **Then 140 m** shows under the distance on the HUD, or **Right after** within 30 m. Switch it off under Nav display setting → **Turn after next · destination**. Phone navigation does not show it. The Navigation log also records tunnels (a value check). Not tried in a car yet.

## 1.6.116: the phone's battery among the readouts

Additional info has **Phone battery charge**: a phone whose screen fills with the charge, lightning while it charges, red from 15 %. It needs an Android phone with the HUD message app and Phone link on; the iPhone cannot. Also in the phone app 1.20's **Decorate**. Not tried in a car yet.

## 1.6.115: album covers with CarPlay

Music from an iPhone over CarPlay showed only a note. The cluster's and the HUD's music now show the album cover. Update the lead-car helper to 0.15.24 as well. Not tried in a car yet.

## 1.6.114: album cover check (CarPlay)

For finding out why an iPhone's music shows a note instead of the album cover. Nothing looks different. Switch on **Probe log** under the QR logs, play two or three songs and send probe.txt. Titles and artists are not kept.

## 1.6.113: plug-in hybrids (530e and others)

From a 530e driver of the Naver cafe. Not tried in a car yet.

- Driving on electricity the **RPM bar fills blue** with the electric power and **EV** stands in place of the rpm; light blue while the car charges itself. With the engine running it is as before. Needle layouts keep the needle at 0.
- An **eDrive car is recognised by itself**: nothing to switch on, and the vehicle type setting stays.
- Additional info has the **high-voltage battery charge (%)**.
- With the car's own navigation, the **lanes** show beside the turn when the car sends them.

## 1.6.112: share a HUD screen with other drivers

Open a saved screen in the phone app 1.19's **Decorate** and press **Share this screen** (이 화면 공유하기): it makes a picture of the HUD with a QR code to post or send.

The receiver saves that picture and presses **Add a shared screen → Choose a picture** (공유받은 화면 넣기 → 사진 고르기). It is shown first and saved as a new screen; **From phone** in the car takes it over as before.

- The code holds the look, what is on, places, sizes and colours. No screen name, nothing personal, no server.
- From a car with the other HUD size, the look and the features are taken and the places set by the suggested arrangement.
- **Back to before** in the car's **HUD position / size**, pressed twice, brings back the screen before it was taken over, also later.

Android phones only. Not tried on a phone or in a car yet.

## 1.6.111: first setup helper

A new install asks four questions: the engine, what the HUD shows, when, and how many alerts. They set up the HUD in one go. It shows the HUD to come as a picture before anything changes, and puts everything back if you do not like it.

![First setup helper](../screenshots/cluster_redline/manual/setup-helper-view-en.jpg)

It never opens by itself for those already using the app: it is in the last row of **Basic settings**. The picture is drawn on a PC. Not tried in a car yet.

## 1.6.110: calls, KakaoTalk and texts per favorite

Registering a favorite also saves whether calls, KakaoTalk and texts of **Phone link** are on. Switch the three off and register favorite 1, switch them on again and register favorite 2, then choose 1 for Sport and 2 for Comfort in **Drive-mode display**: no phone alerts in Sport.

Favorites registered before show them as set now. To switch them off in one, **Register** that slot again. Not tried in a car yet.

## 1.6.109: the phone's tabs in the order you use them

The phone app 1.18's **Decorate** goes design, shown items, arrangement: pick the look, pick what it shows, then place it.

## 1.6.108: the phone's list stays where it is

On the phone app 1.17's **Decorate → arrangement**, choosing a feature in the list no longer jumps back up to the size. The list stays where you were, and the picture above it is there to drag. Scroll up to change the size.

## 1.6.107: easier choosing on the phone, the car's own speed in its real place

On the phone app 1.16's **Decorate → arrangement**, a small feature inside a large box (AR navigation, the whole layout) is now dragged by itself. Where parts lie on each other, tap the same place once more for the next one. To move the large one whole, choose it in the list below the picture.

The hatched places of the car's own speed, limit sign and cruise control (ACC) now follow a photo of the HUD grid: left of the middle. **Suggested arrangement** (car and phone) keeps off the car's own speed and limit sign as long as there is room. The stock ACC area's first place moved there too; one you set yourself stays.

## 1.6.106: a log of the car's own navigation

Basic settings → QR log collection has **Navigation log**: a record to find out whether the car sends the turn after the next one (direction, distance) and its own speed cameras' place, direction, limit and kind. Off by default. Switch it on, drive with the car's own navigation guiding, then download nav-capture.log to a phone. Nothing on the HUD changes.

**It holds the places of speed cameras and of the car near them.** Do not post the file, and press **Delete logs** twice once you have it.

## 1.6.105: nixie digits, the M mark on the phone, a smaller AR navigation box

On the HUD's layout picker (Design), **Nixie digits** beside the M mark shows the large white figures (gear, rpm, clock) like an old tube clock: thick and bright by day, thin and soft after sunset. Red warning figures and the small readouts stay as they are. The car's own speed is drawn by the car and does not change.

The phone app 1.15 has the **M mark** and **Nixie digits** on its Decorate tab too, and the M mark is dragged and sized there.

**AR navigation** takes half the room it did, in the car app and the phone app. The arrow is as large and in the same place; only the empty rim is gone. The width left is what the left and right turns use.

Not tried in a car or on a phone yet.

## 1.6.104: no warning recording on QR log collection

**Warning recording** and **Save a miss** are gone from Basic settings → QR log collection. After the update road-alerts.log and message.log grow no more, also where the recording was on. **Delete logs**, pressed twice, deletes the files left over. The phone's page lists only the records that are in the car. The cut-in and pedestrian warnings, messages and calls on the HUD do not change. The lead-car helper 0.15.17 comes with it.

## 1.6.103: phone app 1.14, parts moved one by one

On the phone's Decorate tab, AR navigation's readouts 1 to 4, the stock ACC area, and the left and right turn signal and blind spot sign are each chosen and moved by themselves. **Suggested arrangement** places every feature that is on without overlaps. Not tried on a phone yet.

## 1.6.102: the closing speed in the lane picture can be switched off

**HUD lamps → Lane lines → More settings → Closing speed** off takes only the number such as `-12 km/h` out of the lane picture. The distance and the warning colours stay. It is on at first.

## 1.6.100: AR navigation's four readouts no longer touch

On the AR navigation layout a long 4th readout, such as fuel economy or boost, ran into the 3rd. The one beside a wide readout now makes room, and both get a little smaller where there is not enough of it.

**Suggested arrangement** now places every feature that is on without overlaps. Before, it moved only headway, traffic light, weather and vehicle alerts, and left turn signals, blind spot signs, lane lines, destination and music on each other. The more are on, the smaller they get (60 % at least); with the RPM screen a line under the button says when the car's own speed may be covered. A feature switched on for the first time on the arrange screen takes a free place. Places you set stay until you press the button. Not tried in a car yet.

## 1.6.99: a BC page exactly as made on the phone

**From phone** in BC mode screens keeps the whole screen for that BC page, the features' settings too. The other BC pages and the usual screen keep their features as they were.

The list marks such a page **Own features**; pressed twice it has the common features again. Its **Set screen** also moves the features and switches them on and off. Not tried in a car yet.

Settings transfer no longer leaves out the BC pages' setups when five or more pages are set up.

## 1.6.98: HUD screens made on the phone

HUD message app 1.13 has a new tab, **꾸미기** (Decorate): the HUD's design, places, sizes, colours and features chosen on the phone and saved under a name, up to six screens. Parts are dragged in the picture. The car's present screen can be saved too.

In the car, **From phone** shows the saved screens: in HUD position / size, Favorites, BC mode and for every drive mode. The drive modes take only the layout and its readouts (BC mode takes the features too since 1.6.99). It works only while the phone app and the car are connected. The small HUD (G29 Z4) and the large one are told apart: a screen made for the other size comes without its places and sizes. Not tried in a car yet.

![The phone app's Decorate tab](../screenshots/whats-new/1.6.98/phone-decorate-ko.jpg)

## 1.6.97: the turn arrows' Off had no effect

**Turn arrows** (1.6.90) in the lane lines' **More settings** set to Off still showed the arrows on the HUD. Fixed; if it is Off already, updating is enough. Our car's rear lamp still flashes. Not checked in a car yet.

## 1.6.96: resetting the settings in BC mode, and the list of BC pages

- **All settings: default** pressed in BC mode resets the common screen too, and the places kept for each layout.
- In BC mode screens a long summary is no longer cut in the middle of a word, and **own position** always shows.

Not tried in a car yet.

## 1.6.95: a shorter QR log collection screen

**Phone message check** and **Navigation log (cameras)** are gone from Basic settings → QR log collection. They stop after the update, also where they were on. The probe log and the warning recording stay, with larger buttons. message.log, for finding a problem with Phone link, is now kept while **Warning recording** is on. Messages, calls and speed camera alerts on the HUD do not change.

## 1.6.94: BC mode's screens no longer mix with the others

- When the driver changes in BC mode, each driver's own common screen comes back.
- Places and sizes moved on a BC page do not stay on the common screen or in a favourite.
- A BC page set up while BC mode is off leaves the common screen as it was after **Done**. Set up again, it starts from the page as saved.

What an older version already mixed up cannot be told apart from your own settings: set it once more. Not tried in a car yet.

## 1.6.93: electric power check for plug-in hybrids

With the vehicle preset at **eDrive (PHEV)**, Basic settings → QR log collection has **Electric power check**. Turn it on, drive on electricity (a firm start, then a slow-down), and before switching the car off take a photo of that screen while parked. The values decide how the coming electric power gauge is drawn.

## 1.6.92: warnings while a plug-in hybrid drives on electricity

With the vehicle preset at **eDrive (PHEV)**, the blind spot warning now shows in electric mode too. So do the tyre pressure, ice, rest and low battery warnings, and the trip summary counts electric driving. They start once the car moves and pause after it has stood for 3 minutes with the engine off. Other cars are unchanged. Not tried in a car yet.

## 1.6.91: registering the car without the QR

In the phone app's connection tab press **차 찾기** (Find the car) and type the six digits on the car's **Phone link** screen. The phone must be in the car's Wi-Fi; when the car is not found the app says why (no Wi-Fi, the screen closed, Phone link off, the car's app too old). The QR works as before. Needs the **HUD message app 1.12** and the lead-car helper 0.15.14. Not tried in a car yet.

## 1.6.90: the lane picture's turn arrows can be off

Lane lines, **More settings**, has **Turn arrows · On / Off**. Off, only the amber arrows beside our car in Basic+ and 8-bit go; the bend, the frame round the car ahead, the coloured road and our car's rear lamp stay. On at first. Not checked in a car yet.

## 1.6.89: the M mark again

The layout picker of the HUD and the cluster has a button at the bottom left, **M mark · Off / On**. Off at first; on, the M mark shows and is listed on Position / size, to be moved and sized. It stays on when another layout is chosen. The BC mode screens have the same button, for each page apart. Not tried in a car yet.

## 1.6.88: decline a call with a message

While a call rings, hold the roller on the right of the steering wheel to choose a decline message. Turn to choose, press: the call is declined and the text goes after 3 seconds. The texts have their own section, apart from the replies, in the phone app's first tab. Needs **HUD message app 1.11**, lead-car helper 0.15.13 and the phone, call log and SMS permissions on the phone. A short press answers only in cars with the controller gate. Without it the call is declined as soon as the roller is held, and the text is chosen after that.

![A call declined with a message](../screenshots/whats-new/1.6.88/decline-en.jpg)

![The replies and the decline messages in the phone app (Korean only)](../screenshots/whats-new/1.6.88/phone-texts-ko.jpg)

## 1.6.87: no weather of a place left far behind

Without internet on the phone, its last weather is dropped once the car is 25 km from where it came; the car decides itself again. With the car's place not known for 5 minutes it hides until the place is known again.

## 1.6.86: only what is selected is strong

On HUD arrangement, selecting a part to move or size leaves only that one at full strength: the other features really showing and the layout go faint. Several selected are all strong. With **Outline** the others are outlines only. BMW's own HUD items are not drawn by the app and stay as they are.

Choosing a ready reply showed only the chosen one when the message was made small. The ones before and after it now always show, and the chosen one is larger, in the middle. Not tried in a car yet.

![Only the selected one strong, Outline, Faint](../screenshots/whats-new/1.6.88/arrange-hud-en.jpg)

![A reply with the roller](../screenshots/whats-new/1.6.88/reply-en.jpg)

## 1.6.85: the phone links sooner, and its weather really shows

The phone app looks for the car more often once it is in the car's Wi-Fi. Its connection tab shows when it came into the Wi-Fi and when the car answered. Fixed: the phone's weather, rain and snow news and battery did not show on the HUD in 1.6.83 and 1.6.84. Needs **HUD message app 1.10** and lead-car helper 0.15.12. Not tried in a car yet.

## 1.6.84: the layout and the features arranged in one screen

In Basic, HUD position / size, **HUD layout** and **HUD features** are now one screen, **HUD arrangement**. It opens showing only what is selected; **Show features on** shows all features switched on together, so one can be placed among the others: the selected one as it is, the rest **Faint** or as an **Outline**. Features that are off have a grey button: select one and press **Turn feature on / off** to switch it on and move it right there; the same button switches one off. **First place**, pressed twice, puts what is selected back to its first place and size. Each readout, 1 to 4, can be moved on its own, and with BC mode the screen says where its layouts are placed. Only the parts of the layout in use are listed, and they are not switched off here. Text readouts have a button each, one to four, as many as chosen. The M mark and the line beside it are gone from the HUD and the cluster. Calm clock, Music and Readouts only no longer show the gear; with Compass, they show the drive mode as a colour (the line under the clock, the song's time line, the line under each number, the compass's box). Message text, sender and caller are one part, **Calls / messages**: placed and sized once: a sixth of the HUD, at its upper right at first, with the layout beside it still in view (set it again if it was moved before). Phone link has a Text size for messages, 60 to 150 %. Save / load is gone from this screen: keep an arrangement in a favourite. Not tried in a car yet.

![HUD position / size](../screenshots/whats-new/1.6.88/menu-place-en.jpg)

![HUD arrangement](../screenshots/whats-new/1.6.88/menu-arrange-en.jpg)

![The drive mode as a colour](../screenshots/whats-new/1.6.88/mode-colour-en.jpg)

![A message and its text size](../screenshots/whats-new/1.6.88/message-en.jpg)

## 1.6.83: Phone link, weather, rain and snow news and the battery from the phone

**Messages · calls** is now **Phone link**, with KakaoTalk, text, calls, weather and the phone's battery switched on one by one. With **Weather** on, the weather now comes from the phone while it is connected, and rain or snow within 12 hours is told ahead. The phone's battery is told once at 15 %. The weather is asked of Open-Meteo.com with the car's place rounded to about 5 km, so it is off until chosen. Needs **HUD message app 1.9** and lead-car helper 0.15.11. Not tried in a car yet.

![Phone link](../screenshots/whats-new/1.6.88/menu-phone-link-en.jpg)

![Rain and snow ahead, the phone battery](../screenshots/whats-new/1.6.88/news-en.jpg)

## 1.6.82: the smaller HUD (Z4 and others) to both sides

On the smaller HUD the parts could be placed on only 66 % of the width that shows. They now go to both ends. The suggested arrangement uses the wider space and leaves the car's own limit sign free, and the HUD grid reaches both ends. The usual HUD is unchanged. The change is not tried in a car yet.

## 1.6.81: the phone app says whether the car is there

The phone app said "connected" away from the car too. **HUD message app 1.8** asks the car every 5 s and says connected or not. With updates allowed in 1.7, the phone app gets it by itself. Lead-car helper 0.15.10 comes with the update.

## 1.6.80: a favorite for each drive mode

**Drive-mode display** of the HUD and of the cluster has a new button, **Favorite**: each press is the next one saved (1-5). With Sport on favorite 1 and Comfort on favorite 2, the display changes with the drive mode. Your settings are not overwritten. Not tried in a car yet.

![A favorite for each drive mode](../screenshots/whats-new/1.6.88/menu-mode-favourite-en.jpg)

## 1.6.79: suggested arrangement, larger on the small HUD

Basic -> HUD position / size has a new button, **Suggested arrangement**: one press makes the lead-car headway, the traffic light, the weather and the vehicle alerts larger without overlaps (up to 130 %, up to 200 % on the smaller HUD, G29 Z4). On the smaller HUD the parts can also be set up to **400 %** by hand (200 % on every other car, as before). Nothing changes unless it is pressed. Not tried in a car yet.

![Suggested arrangement, before and after](../screenshots/whats-new/1.6.88/suggested-en.jpg)

## 1.6.78: tabs and updates in the phone app

The HUD message app on the phone has three tabs: messages, calendar, connection. From 1.7 on it updates itself: scan the QR of Messages · calls in the car again, install **HUD message app 1.7** over the old one, and allow updates once in its connection tab (연결). The car's menu is now called **Messages · calls**, and Basic -> HUD position / size -> **HUD features** moves the message and the caller too. Lead-car helper 0.15.9 is needed.

![The three tabs of the phone app (1.11, Korean only)](../screenshots/whats-new/1.6.88/phone-tabs-ko.jpg)

## 1.6.77: your own ready replies

The ready replies are now "I'll call you", "I'm driving" and "There in 10 minutes", and you can write your own in the phone app. Scan the QR code of the message alerts again and install **HUD message app 1.6** over the old one. Needs lead helper 0.15.8.

## 1.6.76: the smaller HUD (G29 Z4 ...)

On cars with the smaller HUD nothing showed (`target_unavailable`). Everything is now drawn at 0.48 of the size to fit it. Other cars' displays are unchanged. Needs `cluster-render` 0.8.21 or later. **Tested in a real G29 Z4.**

![The smaller HUD](../screenshots/whats-new/1.6.88/small-hud-en.jpg)

## 1.6.74: a reply with the roller held

With a KakaoTalk or text message open on the HUD, **hold** the steering wheel's right roller to choose a ready reply. Turn to choose, press to send it after 3 s, press again to take it back. Scan the QR code of the message alerts again and install **HUD message app 1.5** over the old one. Needs lead helper 0.15.7.

## 1.6.73: today's schedule under the greeting

Under the greeting at the engine start: the next two events of the phone's calendar today, and how many more. Scan the QR code of the message alerts again, install **HUD message app 1.4** over the old one and allow the calendar in it. Needs lead helper 0.15.6.

## 1.6.72: KakaoTalk's own emoji

KakaoTalk tells its own emoji by name, such as "(슬픔)". The closest ordinary emoji now shows instead; an unknown name stays as words. Scan the QR code of the message alerts again and install **HUD message app 1.3** over the old one. Needs lead helper 0.15.5.

## 1.6.71: emoji and pictures in messages

Emoji of a KakaoTalk or text message show between the letters on the HUD. When the phone's notification holds a photo or a sticker as a picture, it shows at the right of the text (whether KakaoTalk gives one is not known yet). Scan the QR of Phone messages in the car again and install the **HUD message app 1.2** over the old one. Lead-car helper 0.15.4 is needed.

## 1.6.70: phone calls on the HUD

Fixed: on a Samsung phone a phone call did not show who calls. Scan the QR of Phone messages in the car again and install the **HUD message app 1.1** over the old one. Lead-car helper 0.15.3 is needed.

The record of messages and calls is no longer kept, in the phone app and in the car, and the old one is deleted. To look for a problem, turn on **Phone message check** in the car and **문제 찾기 기록** in the app.

## 1.6.69: speed cameras in town from 500 m

A speed camera of less than 70 km/h shows from 500 m, not 300 m, with the car's navigation guiding and from the public list alike. Over the limit it is red from 500 m on. Those of 70 km/h and more are as before.

## 1.6.68: the lane cards show their pictures

- Fixed: the Basic, Basic+ and 8-bit cards of the lane lines settings were empty in the car. So was the preview of the badge border setting.
- The phone message check's log also holds the car's own description of its message and call services, to tell whether texts can be read without a phone app. Lead-car helper 0.15.2 is needed.
- With the car's navigation guiding, a speed camera alert starts when the car's own does (about 300 m in town), not at 1 km. Cameras of 70 km/h and more still from 1 km.
- In a section camera's section the average speed and the distance left stay on, also while the car's navigation guides.

## 1.6.67: the lane picture bends in turns too

In the Basic+ and 8-bit lane looks the road now follows the steering wheel at low speed (a car park), at junctions, in turns with the turn signal on and right after setting off. Gentle bends show more clearly. A lane change with the signal on hardly bends it.

## 1.6.66: a check for messages without a phone app

- Basic -> QR log collection -> **Phone message check** records whether the car itself passes on texts, app notifications and calls, with no app on the phone. No contents are written.
- Nothing new shows on the HUD. Lead-car helper 0.15.1 is needed.

## 1.6.65: an Android phone's messages on the HUD

- A KakaoTalk or text message shows its sender at the bottom of the HUD. Press the right roller on the steering wheel to open it large, turn it to scroll, press again to close.
- While the phone or a VoiceTalk rings, the bottom of the HUD says who calls.
- Off by default. Turn it on in Basic -> HUD lamps -> **Phone messages** and scan the QR to install the phone app.
- Fixed: the QR pages for moving the settings to a phone and for reporting a problem did not open.

Lead-car helper 0.15.0 is needed: update it in the Store too.

## 1.6.64: new 8-bit people, cyclists and motorbikes

In the 8-bit lane picture pedestrians, cyclists and motorbikes looked much alike. Each now has its own figure, with a smaller one further away.

## 1.6.63: three looks for the lane lines, the opposite carriageway hidden

- The lane lines have two new looks, **Basic+** and **8-bit**: the road bends in a curve, a frame goes round the car ahead, the road up to it is coloured when it is close, and arrows show with the turn signal. After the update the look stays **Basic**, as before.
- A side lane recognised as the opposite carriageway (a yellow line, oncoming cars) is not drawn, so an oncoming car no longer looks like one driving beside you. In all three looks.
- The Lane lines screen is simpler: four picture cards. What is changed rarely is in **More settings**.
- **Lead-car headway** has its own row in HUD lamps, right under Lane lines.

## 1.6.62: the shape of the turn ahead in the navigation log

- The navigation log also has the next turn's kind, the junction's shape, the turn's angle, a roundabout's exit angle and which kind of picture the car's own HUD draws. Nothing on the HUD changes.
- A log from 1.6.61 could hold road names or a junction's coordinates. Such values are now filtered out. Do not post a 1.6.61 log in public.
- A log in several parts shows each of them on the phone's page (nav-capture.log, nav-capture.log.1, .2 ...), each its own download. The navigation log keeps up to 10 MB.
- **Delete logs** deletes the numbered parts too.

Lead-car helper 0.14.29 is needed: update it in the Store too.

## 1.6.61: navigation log (a check of the car's speed cameras)

A log to find out whether the car gives its speed cameras to apps. Switch on Basic settings → QR log collection → **Navigation log (cameras)**, drive, then download nav-capture.log to a phone. Off by default.

Lead-car helper 0.14.28 is needed: update it in the Store too.

## 1.6.60: the same name in every greeting

The greeting used the family name alone at some starts and the whole name at others. It now always uses the fuller name in the car's driver profile. If the profile holds only a family name, that is what shows.

## 1.6.59: the trip summary's distance and speeds

With the vehicle alerts hidden and the lead-car headway off, the goodbye's trip summary showed 0 for the distance, the average and the top speed. Fixed. If the car does not send its speed, they show `-`.

## 1.6.58: cameras that check both ways

Some speed cameras that check both directions could be missing when coming from one side. They are no longer left out.

## 1.6.57: fewer cameras facing the other way

More speed cameras that check the opposite lanes are left out: the way a camera faces is now known for 80 % of the list, 71 % before.

## 1.6.56: more section cameras

- Section cameras that showed as plain speed cameras, and 12 expressway sections missing in the list, are in. There are 543 starts now, 437 of them with the average speed.
- Leaving the expressway inside a section ends its average speed soon after. It used to stay until the section's whole length was driven.

## 1.6.55: cameras facing the other way are left out

Cameras that check the opposite lanes no longer show. The way each camera faces was worked out with a map, for 71 % of the list.

- **Certainly** the other way: left out.
- **Likely** the other way: left out while you keep the limit, shown when you are over it.
- Not known: shown as before. If that is too often, choose **quiet** in NAV display setting > Speed cameras: they then show only over the limit.

![Speed cameras setting](../screenshots/cluster_redline/manual/t3-cams-en.jpg)

## 1.6.54: the camera list corrected, a camera picture

The list of Korean cameras is rebuilt from the data of November 2026: 30,974 cameras, 22,488 before.

- About 10,000 junction cameras that check the **signal and the speed** are in now.
- About 1,360 parking cameras, taken for speed cameras by mistake, are out.
- Section lengths that were read wrong are right: the average speed and what is left show again.

The alert shows a camera picture, with a traffic light beside it where the signal is checked too.

![Camera alert](../screenshots/whats-new/1.6.54/camera-badge-en.jpg)

## 1.6.53: a smooth fuel economy bar, section cameras fixed

The bar of the HUD's Fuel economy gauge glides to each new value instead of jumping. The number changes as before.

![Fuel economy gauge](../screenshots/whats-new/1.6.53/fuel-bar.gif)

Fixed: 37 section cameras had a wrong section length, so the section alert could stay on after them. For these the camera itself is still announced, without the average speed.

## 1.6.52: speeding alert from 60 km/h roads up, speed cameras from 1 km

The speeding alert from recognised signs worked only for limits of 10, 30, 40 and 50 km/h. It now works from 10 to 130 km/h.

![Speeding](../screenshots/whats-new/1.6.52/speed-en.jpg)

It shows when the car's recognised limit and the number the camera read are the same and you drive more than 3 km/h over it for a second, up to 30 seconds after the sign was read.

At 80 km/h and more, speed cameras of 70 km/h and more now show from **1 km** (500 m before).

![Speed camera](../screenshots/whats-new/1.6.52/camera-en.jpg)

## 1.6.51: the guidance arrow turns red near the turn

From 100 m before a turn the arrow's colour changes little by little, red at 30 m. The distance steps on its left light in turn: yellow, orange, red.

![The guidance arrow](../screenshots/whats-new/1.6.51/near-en.jpg)

![Navigation colour](../screenshots/whats-new/1.6.51/setting-en.jpg)

NAV display setting → Navigation colour → **Red near the turn**, under Arrow style: On (default) / Off.

※ The colour changes each time the navigation sends a distance.

## 1.6.50: the Music HUD in the album cover's colour

With each song the song's line and the lyrics line now take the main colour of the album cover.

![The album cover's colour](../screenshots/whats-new/1.6.50/cover-colour-en.jpg)

HUD display setting → Design → Music, the **Cover colour** button at the bottom: Off / Song line / Line + lyrics (default).

※ A black-and-white cover stays red and white as before. The cluster's lyrics stay white.

## 1.6.49: no empty boxes in the English texts

- Some English screens (Lead-car headway, Weather, Traffic light, Parking radar and others) showed an empty box in place of an arrow. Fixed.
- Curly quotes in a song's title or lyrics (don’t) came out as a question mark. Fixed.

## 1.6.48: lyrics, the car's own navigation, a new cluster layout

What came with 1.6.48 (21-22 December).

The song's lyrics, the car's own navigation on the HUD, and a new cluster layout.

### How to update

Refresh the Store and update HUD Redline.

Lead-car helper 0.14.27 is needed: update it in the Store too.

### 1. Lyrics (HUD and cluster)

The Music layout shows the lyrics in time with the song.

![1. Lyrics (HUD and cluster)](../screenshots/whats-new/1.6.48/01-1-en.jpg)

HUD display setting → Design → Music, then **Choose the music look**.

![1. Lyrics (HUD and cluster)](../screenshots/whats-new/1.6.48/01-2-en.jpg)

Six looks on the HUD.

![1. Lyrics (HUD and cluster)](../screenshots/whats-new/1.6.48/01-3-en.jpg)

As they show on the HUD.

![1. Lyrics (HUD and cluster)](../screenshots/whats-new/1.6.48/01-4-en.jpg)

Three looks on the cluster (Cluster display setting → Design → Music).

![1. Lyrics (HUD and cluster)](../screenshots/whats-new/1.6.48/01-5-en.jpg)

As they show on the cluster.

![1. Lyrics (HUD and cluster)](../screenshots/whats-new/1.6.48/01-6-en.jpg)

**Song without lyrics** chooses what shows when a song has none.<br>
The first 5 seconds of every song show it too, then the lyrics come.

![1. Lyrics (HUD and cluster)](../screenshots/whats-new/1.6.48/01-7-en.jpg)

**Timing and fetching** moves the lyrics earlier or later in steps of 0.5 s, for this song only or for all songs.

Each BC page and each drive mode can have its own Music look.

※ Fetching lyrics needs the car online (the phone's hotspot).<br>
※ Lyrics once fetched stay in the car and show without the internet (up to 500 songs).<br>
※ Songs not on the lyrics site (lrclib.net) show none. Only the title and the artist are sent to it.<br>
※ If it says "this app is not let out yet", install the app again from the Store.

### 2. The car's own navigation

Under BMW's own guidance HUD Redline now draws the arrow and the distance too.<br>
Before, some cars showed no arrow under it.

![2. The car's own navigation](../screenshots/whats-new/1.6.48/02-1-en.jpg)

Nothing to switch on.

![2. The car's own navigation](../screenshots/whats-new/1.6.48/02-2-en.jpg)

NAV display setting → Navigation display: **Guidance now** tells whether the car's own navigation is being read.

### 3. New cluster layout: Route & standstill

![3. New cluster layout: Route & standstill](../screenshots/whats-new/1.6.48/03-1-en.jpg)

Driving: the guidance, or the last upshifts. Standing: the traffic light and the time stood.<br>
When the light changes or the car ahead leaves: **GO** with a green edge.

![3. New cluster layout: Route & standstill](../screenshots/whats-new/1.6.48/03-2-en.jpg)

Cluster display setting → Design → **Route & standstill**.

### 4. A simpler shift alert

**Before**

![4. A simpler shift alert](../screenshots/whats-new/1.6.48/04-1-en.jpg)

An rpm number each for Sport and for Comfort / Eco, and the alert came in D too.

**Now**

![4. A simpler shift alert](../screenshots/whats-new/1.6.48/04-2-en.jpg)

One row: Basic settings → Vehicle preset → Shift alert.

![4. A simpler shift alert](../screenshots/whats-new/1.6.48/04-3-en.jpg)

Choose Fuel economy, Acceleration or Off. The rpm follows the vehicle type.

- Fuel economy: petrol, eDrive and M 2,500 rpm, diesel 2,000 rpm
- Acceleration: petrol and eDrive 6,000 rpm, diesel 4,400 rpm, M 6,500 rpm

![4. A simpler shift alert](../screenshots/whats-new/1.6.48/04-0-en.jpg)

Only in the S and M gears now, not in D.

![4. A simpler shift alert](../screenshots/whats-new/1.6.48/04-4-en.jpg)

Green → yellow → red, then flashing when it is time to change up.

※ Rpm numbers chosen before are no longer used. The default is Acceleration.

### 5. Export and import settings

![5. Export and import settings](../screenshots/whats-new/1.6.48/05-1-en.jpg)

New buttons at the bottom of Favorites.

![5. Export and import settings](../screenshots/whats-new/1.6.48/05-2-en.jpg)

Scan the QR to save the settings and the favorites on the phone.

![5. Export and import settings](../screenshots/whats-new/1.6.48/05-3-en.jpg)

Send the file back after installing the app again, or to another car.

### 6. Start briefing

![6. Start briefing](../screenshots/whats-new/1.6.48/06-1-en.jpg)

At the engine start: the outside temperature, the lowest tyre pressure and the battery, under the greeting.

![6. Start briefing](../screenshots/whats-new/1.6.48/06-2-en.jpg)

Basic settings → Settings per driver → **Briefing under the greeting**.

### 7. Clearer guidance pictures

**3D**

![7. Clearer guidance pictures](../screenshots/whats-new/1.6.48/07-1-en.jpg)

The roads and the arrow at forks have depth.

**Glow**

![7. Clearer guidance pictures](../screenshots/whats-new/1.6.48/07-2-en.jpg)

The roads not taken are drawn as roads. Highway entries no longer point the wrong way.

**Drawn arrows**

![7. Clearer guidance pictures](../screenshots/whats-new/1.6.48/07-3-en.jpg)

Sharp turns, roundabouts, U-turns and arrivals are easier to tell apart.

![7. Clearer guidance pictures](../screenshots/whats-new/1.6.48/07-4-en.jpg)

NAV display setting → Navigation colour → Arrow style.

### 8. Evening mode: Sunset to warm white

![8. Evening mode: Sunset to warm white](../screenshots/whats-new/1.6.48/08-1-en.jpg)

Orange around sunset, a warm white at night. The red zone and red warnings stay red.<br>
Basic settings → Evening mode.

### 9. Lead-car headway and the moving-off alert, fixed

![9. Lead-car headway and the moving-off alert, fixed](../screenshots/whats-new/1.6.48/09-1-en.jpg)

On some cars (iD 6.5 among them) the car ahead showed farther away than it was.<br>
With the vehicle alerts off, the moving-off alert did not come.

![9. Lead-car headway and the moving-off alert, fixed](../screenshots/whats-new/1.6.48/09-2-en.jpg)

**Radar distance unit** is new on the headway screen: leave it on **Auto**.

※ On cars that showed the distance too long, set the distance correction again (about 0 to -1.5 m).

### 10. Report a problem

![10. Report a problem](../screenshots/whats-new/1.6.48/10-1-en.jpg)

A new button in Basic settings → QR log collection.

![10. Report a problem](../screenshots/whats-new/1.6.48/10-2-en.jpg)

Choose what is wrong, press **Make the file**, scan the QR and pass the one file on.

※ No position, destination, driver name or contact is in it, and nothing is sent by itself.

### 11. Seats Easy Access 0.19.0

![11. Seats Easy Access 0.19.0](../apps/seats_easy_access/screenshots/seats-en.jpg)

Door shut: the seat goes to the saved driving position. Ignition off: to the exit position.

![11. Seats Easy Access 0.19.0](../screenshots/whats-new/1.6.48/11-2-en.jpg)

The seat used to start 1-2 s after the door shut; now about 0.3 s.

※ A separate app: update it in the Store on its own. It needs Comfort (IterioDev).

### Please note

Lyrics and the car's own navigation were seen working in a real car. The rest has not been tried enough in a car yet.

The screenshots are the app's screens drawn on a PC; the song and the lyrics are made up.

Some features may not work, depending on the car and its iDrive version.
