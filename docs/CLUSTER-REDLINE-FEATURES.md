# Cluster Redline: 100 features (1.4.46)

[한국어](CLUSTER-REDLINE-FEATURES.ko.md) · [User guide](CLUSTER-REDLINE.md) · [Installation](INSTALL.md) · [Changelog](../CHANGELOG.md)

Every Cluster Redline feature, numbered, one line each. The [User guide](CLUSTER-REDLINE.md) has the full instructions and screenshots.
The brackets at the end of an item give **where it is set** and **its default**. "The lead-car helper" is `redline-lead`, installed with the app; it only reads the car's values, as root.

## Contents

1. [The screens (1-10)](#the-screens-1-10)
2. [Drive modes and designs (11-26)](#drive-modes-and-designs-11-26)
3. [Position / size (27-35)](#position--size-27-35)
4. [HUD navigation and vehicle alerts (36-42)](#hud-navigation-and-vehicle-alerts-36-42)
5. [HUD driving aids (43-57)](#hud-driving-aids-43-57)
6. [HUD traffic light, weather, 0-100 and parking (58-67)](#hud-traffic-light-weather-0-100-and-parking-58-67)
7. [Giving way on the HUD and the cluster (68-73)](#giving-way-on-the-hud-and-the-cluster-68-73)
8. [Sounds, greetings and drivers (74-82)](#sounds-greetings-and-drivers-74-82)
9. [Logs and checks (83-95)](#logs-and-checks-83-95)
10. [Installing and running (96-100)](#installing-and-running-96-100)

## The screens (1-10)

1. **Redline cluster screen**: the engine speed (RPM), shift alert, gear and extra readouts in the middle of the BMW cluster. (CLUSTER display setting · on in Sport)
2. **Redline HUD screen**: the same on the HUD, where black is see-through. (HUD display setting · stock in every mode at first)
3. **Shift alert**: green from 50 % of the shift RPM, yellow from 80 %, flashing red at the shift RPM.
4. **Shift RPM**: one for the Sport modes and one for Comfort / Eco, which can be "Automatic (90 % of Sport)". (Basic → Vehicle preset)
5. **Vehicle preset**: Petrol / Diesel / eDrive / M. It sets the RPM scale and the default shift RPM (petrol 5500, diesel 4200 rpm). (Basic → Vehicle preset)
6. **Units**: power PS / kW, torque Nm / kgf·m. (Basic → Vehicle preset)
7. **Gear**: P, R, N, D and the gear number (e.g. D4, M3) from the car's gearbox signals.
8. **Extra readouts**: gauges (up to 2), text (up to 4) or none, placed in the order chosen. (Design → Auxiliary information)
9. **Readouts available**: boost, torque, power (estimated), G-force, outside temperature, oil temperature, coolant temperature, gearbox oil temperature, 12 V battery charge and voltage, average consumption, average speed, driving time, clock. A value not received shows `--`.
10. **App on / auto start**: starts or stops the display now and sets whether it starts with the next engine start. The settings screen works either way. (Basic → App)

## Drive modes and designs (11-26)

11. **Drive-mode display**: for Sport / Comfort / Eco / other modes, choose **Redline app · Stock display · BC mode**, separately for the cluster and the HUD. (each tab → Drive-mode display)
12. **This mode only**: a design, readouts and positions of its own for one mode; the common screen stays as it is.
13. **BC mode**: pressing the BC button on the left stalk turns the stock BC pages and the Redline screen follows them. Each page gets Set screen / No change / This page now; page lists for iDrive 7 and 8. (BC mode screens)
14. **BC button check**: shows the stalk's value and the press count when BC is pressed, to see that the pages stay in step.
15. **25 cluster designs**: Jam top alert line, Jam circle alert, and 23 Redline layouts (Standard, 80s Digital, VFD Glow, Vector Arcade, Arc, Ramp, Dial, M Shift Light, Datalogger, Analogue Needle, G-force + RPM rings, Mode Ribbon, Hexagon, Sport Dial, Classic Dial, Luxury Arc, Tyres · Trip, Calm Clock, Retro VU Meter, Navigation Focus, G-G Trace, Compass, Animation).
16. **21 HUD designs**: the cluster's without its 5 cluster-only ones, plus the HUD-only **Sport HUD**.
17. **Calm Clock**: a large clock and date with 4 readouts; the RPM shows only as a thin bar from 1,500 rpm before the shift point. Cool or warm colours.
18. **Retro VU Meter** (cluster): two cream needle meters like an audio amplifier (RPM and one readout); a PEAK lamp in the red zone.
19. **Navigation Focus** (cluster): a large turn arrow, distance, direction and lane guidance in the middle; the speed large when there is no guidance.
20. **G-G Trace**: the last 2.5 s of lateral and longitudinal G as a trail, with this drive's highest left, right and braking G.
21. **Compass layout**: a heading tape at the top and the heading (e.g. `245° SW`) with 4 readouts. The heading comes from the position the lead-car helper sends, once the car has moved about 12 m.
22. **Animation (the car picture)**: an M3 that shows launch flames, brake lights, four cornering steps each way, drifts, reversing lights and standing still, from the G and the gear.
23. **My GIFs**: GIFs uploaded from a phone to the GIF player, one each for driving, standing, reversing and turning left / right. 320 × 180 recommended. (Cluster design → Animation)
24. **BMW M mark**: added to or taken off a Redline layout. (Position / size → M mark)
25. **Bolder, larger text**: six cluster layouts bolder, every HUD layout drawn 5 % larger, the Sport HUD much larger.
26. **HUD layouts centred**: every HUD layout sits in the middle of what the windscreen shows, at the same base size.

## Position / size (27-35)

27. **Every Position / size in one place**: the HUD layout, the HUD features and the cluster layout, from Basic → HUD / Cluster position / size.
28. **Several parts at once**: select several parts to move and size them together; **Whole** scales everything alike.
29. **Size 50-200 %**, in 5 % steps.
30. **Width / Height**: a part or a HUD feature stretched 70-145 % each way, at most 30 % apart.
31. **Why it does not move**: when a size or a move is not taken (it would leave the HUD, or push a neighbour aside), a red line at the bottom says why.
32. **Hide selected**: hides the chosen parts; signals needed only by hidden parts are not read.
33. **Save / Load**: three slots per design and a reset to defaults (pressed twice).
34. **Preview**: off / the screens set / every screen. The parts show on the HUD while placing them, even with no guidance or warning, until the settings screen closes.
35. **The HUD's visible area and the grid**: HUD parts are kept inside what the windscreen shows. **HUD grid** (QR log collection screen) draws a 50 px grid to check it with a photo.

## HUD navigation and vehicle alerts (36-42)

36. **HUD navigation**: the turn direction, distance, road name and lanes sent by T map, Kakao Navi, the stock navigation and others. All modes / except Sport / stock. (NAV display setting · all)
37. **Navigation colours**: arrow and text colours chosen separately from orange, green, blue, white and neon. (blue arrow, white text)
38. **Arrow style**: 3D icons / plain arrows. Neon has its own icons and lights the lane to take.
39. **Lane guidance**: the recommended lanes as arrow boxes. Direction, text and lanes move and hide separately.
40. **Vehicle alert badge**: speeding, school zones and speed cameras in one HUD badge, with "Slow down" and the speed now. (NAV display setting · always on, can be hidden in Position / size)
41. **Speed camera list**: besides the navigation's cameras, cameras ahead found from the public speed camera list and the car's position. Navigation + public list / navigation only. (navigation + public list)
42. **Hide Waze**: the Redline HUD covers the stock map's HUD map (Waze and others). In Sport only / whenever the Redline HUD shows / do not hide. (HUD display setting · in Sport only)

## HUD driving aids (43-57)

43. **Lead-car headway**: the time gap and distance to the car ahead in a small badge; red under 1.0 s, amber 1.0-1.5 s, cyan above. Off / Simple / Detailed (with the closing speed). (Lane lines screen · off)
44. **Distance correction**: takes off the distance between the windscreen sensor and the bumper; 0 to -3 m, -2.0 m by default. (Headway settings)
45. **Moving-off alert**: a green **Go** for 3 s when the car ahead moves off while you stand. Off / Quicker / Quick / Relaxed. (quick)
46. **Lane lines**: the lines either side of our lane and the car ahead, in perspective, as the front camera sees them; the line type (dashed, solid, double, road edge) and colour (white, yellow) as they are. (Basic → HUD lamps → Lane lines · off)
47. **Lane colour**: dark road / lime green. The grid reaches as far ahead as the road.
48. **Lane line warning**: near a line its half turns amber, over it red; with the turn signal towards it, cyan (a lane change). Off / 1 / 5 / 10 cm. (5 cm)
49. **Cut-in warning**: a car coming into our lane drawn in the warning colour on the lane picture, with "Cut-in" and its distance. (Lane lines screen · on)
50. **Pedestrian / cyclist warning**: the same for pedestrians and cyclists in our path, tuned on recorded scenes to cut wrong warnings.
51. **Side lanes**: the lanes either side of ours on the lane picture, with the cars, trucks and motorbikes the front camera sees there; only the car ahead in our lane has a distance. All three lanes lime green with that colour. (Lane lines → On → Side lanes · off)
52. **The car beside us (blind spot)**: a car the mirror lamps report, drawn beside ours at 90 % of its size; its shadow amber with a car there, red with the warning.
53. **Our car's turn signal**: our car's rear lamp in the lane picture flashes amber in the car's own rhythm; both with the hazards.
54. **HUD turn signals**: the indicators and hazards as HUD arrows: default arrow · `<<< >>>` · `< >`, green · blue · orange; over the stock HUD too. (Basic → HUD lamps · off)
55. **Blind spot signs**: when a mirror lamp lights, a car seen from above under that arrow; red with the turn signal on. (HUD turn signals screen · off)
56. **Door-open warning**: a door, the bonnet or the boot open: the car from above in the HUD's middle with the open part in red. (Basic → HUD lamps · on)
57. **Turn signal check**: for cars where the HUD arrows do not show, the turn signal screen shows the car's value and the state (not installed, subscription error, nothing received).

## HUD traffic light, weather, 0-100 and parking (58-67)

58. **Traffic light**: the colour the front camera sees (red, yellow, green) as a Korean traffic light on the HUD. (Basic → HUD lamps · on)
59. **Left-turn arrow**: with the camera's left arrow, a four-lamp light (red, yellow, ←, green).
60. **Green light alert**: standing at red for 2 s or more, the light turns green and you have not moved off a second later: **Go**. (Traffic light screen · on)
61. **Public traffic light list**: lights ahead the camera has not seen yet, found from the national public list (22,344 junctions) and the car's position, as a grey light with the distance.
62. **Weather**: the weather the front camera recognises (clear, rain, snow, fog, glare; the strength of rain and snow) and the outside temperature in a small box. Off / Always / When it changes. (Basic → HUD lamps · off; needs the lead-car helper)
63. **0-100 screen**: the speed, the acceleration in g with its bar, and the 0-100 km/h time; the best and the last 10 runs kept. (HUD display setting · off)
64. **Parking radar**: the car from above with its parking sensors round it: front and rear 8 sectors along the bumper, sides 6 by the doors; green / amber / red at 150 / 80 / 40 cm; the nearest distance and the gear. (Basic → HUD lamps · off; needs the lead-car helper 0.11.8)
65. **When the radar shows**: from R, and kept while parking back and forth. It ends in P, above 10 km/h for 3 s, or 5 s with nothing within 150 cm out of R. Without R it does not show.
66. **The radar's place**: in the HUD's middle, moved and sized like the other features; while it shows, the HUD parts under it (layout, navigation, turn signals, headway and others) are hidden.
67. **HUD features' Position / size**: turn signals, blind spot, door, headway and lane picture, 0-100, traffic light, weather, parking radar, stock ACC area, navigation and vehicle alerts: 17 parts, each moved and sized.

## Giving way on the HUD and the cluster (68-73)

68. **HUD · give way to ACC**: while the cruise control (ACC) shows on the stock HUD, the HUD parts over its place are hidden. (HUD display setting · on)
69. **Stock ACC area**: that place moved and sized to where your car draws its ACC; a dashed box shows while placing it.
70. **ACC bytes shown**: cars send different ACC bytes, so the ACC screen shows them as received; the first and third bytes decide.
71. **Cluster · yield to navigation**: while Waze or other guidance shows on the HUD, the cluster gives way to the stock or phone map. Do not yield / all modes / except Sport. (CLUSTER display setting · do not yield)
72. **Cluster now**: one line saying what the cluster does now (Redline shown, giving way, the car took the place, another app holds it, stock in this mode).
73. **Waze map on a BC page**: in BC mode a page can show the Waze or stock map instead of Redline.

## Sounds, greetings and drivers (74-82)

74. **Alert sounds**: the car's own chimes, each On / Off / Listen: pedestrian / cyclist, cut-in, green light Go, lead car moving off, blind spot (red), door open while driving (every 5 s), over the lane line (red), headway (closing in under 0.5 s). (Basic → HUD lamps → Alert sounds · all off)
75. **Sound spacing**: at most one sound every 1.5 s; one held back plays while its warning lasts.
76. **Side lanes and the blind spot sound**: with the side lanes on, the blind spot sound plays even with the HUD blind spot signs off.
77. **Driver greeting**: `Hello, <name>` at engine start and `Goodbye` when switching off in P, for 5 s on the HUD and the cluster. (Settings per driver · on)
78. **Auto start-stop told apart**: no greeting when the engine restarts within 10 minutes; the goodbye only when the gear is P within 2 s of the engine stopping.
79. **Greeting sounds**: one of the car's chimes with the welcome and the goodbye. (Settings per driver · off)
80. **Sound test**: the car's list of chimes, each played to try (standing still).
81. **Settings per driver**: designs, positions, navigation colours, favourites and more kept per driver profile of the car; the vehicle preset and auto start are shared. (Basic · off)
82. **Five favourites**: save the current setup to a slot and load it in one press; check what a slot holds; overwriting needs a second press. (Favorites tab)

## Logs and checks (83-95)

83. **QR log collection**: with a phone on the car's Wi-Fi (hotspot), scanning the QR opens a page to download the logs, on port **18889**. (Basic → QR log collection)
84. **nav-probe.log**: why the HUD's guidance arrow came and went.
85. **Warning recording (road-alerts.log)**: the camera's objects and lines, the speed, the side distances, the traffic light and the ACC values behind the cut-in and pedestrian warnings; **Save a miss** keeps the last 20 s.
86. **services.txt**: the car's list of vehicle services, to find why a feature does not work on another car.
87. **probe.txt**: values that come only as root, such as the weather and the park distance, and whether the car offers them.
88. **All at once**: every file above in one tar.gz.
89. **Check lines**: the amber line under each screen says whether values come and why something does not show; send a photo of it when asking for help.
90. **Received turns**: the last 10 turns and the route list the navigation sent, to see why the next turn does not show. (NAV display mode screen)
91. **Position check**: whether the app gets the car's GPS position: latitude, longitude, heading and counts; positions are not kept. (NAV display mode screen · off)
92. **Traffic light camera values**: the arrow and direction values the camera sends, and those seen so far, on the Traffic light screen.
93. **Weather camera line**: the weather recognised now, or why none comes (helper not connected, nothing received), on the Weather screen.
94. **Sensors line**: the front, rear, left and right sensor values in cm on the Parking radar screen.
95. **Where the car ahead comes from**: the Headway screen shows whether the lead-car helper, the radar (ACC) or the camera's object list is read, with the raw values before correction.

## Installing and running (96-100)

96. **The lead-car helper (redline-lead)**: reads, as root and read only, what the car keeps from apps (front camera, radar, lanes, position, ACC, traffic light, weather, park distance) and hands it to the app. Updating the app in the Store brings the matching helper.
97. **iDrive 7 / iDrive 8**: installs on both. The Korean and English editions are separate apps; with both installed, switch one off.
98. **Only the signals needed**: only the car's signals for the features on and the parts shown are subscribed; switching a feature off stops its signals and its helper requests.
99. **Light on the head unit**: the worker loop takes about 0.3-0.4 ms a frame (1.4.44, on the development PC); pictures send only what changed.
100. **Settings kept on update**: settings, favourites and positions stay through Store updates; most new features come switched off.

---

Made by **jaimeen77-cmyk** · [github.com/jaimeen77-cmyk/apps](https://github.com/jaimeen77-cmyk/apps) · see the end of the [User guide](CLUSTER-REDLINE.md) for the licence.
