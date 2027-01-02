# HUD Redline 1.7.97 user guide (formerly HUD RED LINE PRO and Cluster Redline)

> ### [HUD setup and decorating guide](HUD-SETUP.md)
> How to set up the HUD and make it your own, step by step with pictures. This document explains what each feature does.

[한국어](CLUSTER-REDLINE.ko.md) · [Installation](INSTALL.md) · [The apps](../README.md) · [Changelog](../CHANGELOG.md) · [What's new](WHATS-NEW.md)

**Tested in real cars: G20, G30, G11, G29 Z4 and others.**

HUD Redline draws the engine speed (RPM), shift alerts, the gear and extra readouts on the BMW instrument cluster and the HUD.
For each drive mode you choose the Redline screen, the stock one or BC mode. On the HUD it adds navigation, vehicle alerts, the lead-car headway, lane lines (with the lanes beside ours), a traffic light, the weather, a parking radar, turn signals, the door-open warning and a 0-100 screen, and each warning can play one of the car's own chimes.

## 0. Intro: at a glance

### Every feature on one screen

![The HUD with every feature on](../screenshots/cluster_redline/manual/intro-all-en.jpg)

An example with every HUD feature on and the parts moved apart so none overlap (drawn by the app's own drawing code, example values). The car's HUD shows a smaller area than this, so on the car you turn on only the features you want, or make them smaller in [position / size](#4-5-hud-position--size-cluster-position--size). The parking radar, the 0-100 screen and the driver greeting take the screen for themselves and are not in this picture.

| No. | Feature | No. | Feature |
|---|---|---|---|
| 1 | Redline screen (RPM, shift alert, gear) | 7 | Lead-car headway |
| 2 | Auxiliary values (boost, oil, outside, torque) | 8 | Traffic light |
| 3 | Navigation (direction, distance, road name) | 9 | Vehicle alerts (speed camera) |
| 4 | Lane lines (car ahead, side lanes) | 10 | Weather |
| 5 | Blind spot warning | 11 | Music |
| 6 | Turn signals | 12 | Door-open warning |

### All features

| Group | Feature | What it does | More |
|---|---|---|---|
| HUD screen | Redline screen | RPM, shift alert (top alert bar / circle beside the gear), gear | [5](#5-hud-display-setting) |
| | Drive-mode display | Redline / stock / favorite / BC mode for Sport, Comfort and Eco, each with its own design, features and places if you like | [5-1](#5-1-drive-mode-display) |
| | 22 designs and auxiliary values | Pick a layout, then 2 gauges or 4 text values (boost, torque, power, G-force, temperatures, battery, average consumption, clock …) | [5-2](#5-2-design-and-auxiliary-information) |
| | Pedal gauge · fuel economy gauge | Pedal position, live and average consumption, recuperation | [5-2](#5-2-design-and-auxiliary-information) |
| | Music | Cover, title and artist (a layout or a one-line display) | [5-2](#5-2-design-and-auxiliary-information) |
| | 0-100 screen | Speed, acceleration (g), 0→100 km/h time | [5-4](#5-4-0-100-screen) |
| | BC mode | Turning the stock BC pages with the BC button changes to the screen saved for each page | [5-3](#5-3-bc-mode-screens) |
| | HUD designed on the phone | A screen made in the phone's HUD Message app, taken over in the car for a BC page | [5-3-1](#5-3-1-bringing-a-screen-designed-on-the-phone-into-bc-mode) |
| Navigation | Navigation display | Direction arrow (3D / basic / glow), distance steps, road name, lane guidance | [7](#7-nav-display-setting) |
| | AR navigation | Arrowheads flowing towards the turn | [12](#hud-19) |
| | Vehicle alerts | Speeding, school zones, speed cameras | [7-3](#7-3-speed-cameras-and-vehicle-alerts) |
| HUD lamps | Lane lines · side lanes | The lanes and cars the front camera sees, cars in the lanes beside | [Lane lines](#lane-lines) · [Side lanes](#side-lanes) |
| | Cut-ins · pedestrians | Warnings for a car cutting in and pedestrians | [Danger alerts](#danger-alerts-taking-turns) |
| | Headway · lead car leaving | Time and distance to the car ahead; the car ahead leaving while you stand | [Headway](#lead-car-headway) |
| | Traffic light | Colour, left-turn arrow, a reminder when it turns green | [Traffic light](#traffic-light) |
| | Weather | Weather and outside temperature; rain judged by the wipers | [Weather](#weather) |
| | Engine warm-up | A badge until the oil is warm, the red zone lower meanwhile | [Engine warm-up](#engine-warm-up) |
| | Tyre pressure alert | An alert under the pressure set | [Tyre pressure alert](#tyre-pressure-alert) |
| | Ice warning · cold tyres | An alert when it is cold outside or the tyres are cold | [Ice warning](#ice-warning-and-cold-tyres) |
| | Rest alert · battery low | A break after long driving; the battery charge at the start | [Rest alert](#rest-alert) · [Battery low](#battery-low) |
| | Parking radar | 8 zones front and rear, 6 on each side | [Parking radar](#parking-radar) |
| | Turn signals · blind spot | Indicators and hazards, the mirror warning | [Turn signals](#turn-signals-on-hud-and-the-blind-spot-warning) |
| | Door-open warning | Doors, bonnet, boot | [Door](#door-open-warning) |
| Phone link | Phone messages | KakaoTalk and text messages of an Android phone on the HUD, read and answered with the steering-wheel roller | [4-7-1](#4-7-1-phone-link-android) |
| | Phone calls | Who is calling; declining a call and sending a message | [4-7-1](#4-7-1-phone-link-android) |
| | Rain, snow and phone battery | Rain or snow within 12 hours and the phone's battery at 15 %, told on the HUD | [4-7-1](#4-7-1-phone-link-android) |
| | Alert sounds | A car chime for each warning, with its number chosen | [Alert sounds](#alert-sounds) |
| | Hide Map · give way to ACC | Whether to cover the HUD map (Map on cluster …); hide overlapping parts while the stock ACC shows | [5-5](#5-5-hud--hide-map) · [5-6](#5-6-hud--give-way-to-acc) |
| Cluster | Cluster Redline | 20 designs, each drive mode by itself, BC mode | [6](#6-cluster-display-setting) |
| | Animation | The animated car, your own pictures and GIFs (upload from a phone) | [6-3](#6-3-animation-the-animated-car--adding-your-own-pictures) |
| | Give way to Map on cluster | Turns the cluster RPM screen off during guidance to show the stock or phone map, for each drive mode | [6-5](#6-5-cluster--give-way-to-map-on-cluster) |
| Settings | Settings per driver and greetings | Settings kept per driver, a greeting at engine on and off, a trip summary with the goodbye | [4-1](#4-1-settings-per-driver-and-greetings) |
| | Position / size | Move, size and hide each HUD and cluster part; preview every screen | [4-5](#4-5-hud-position--size-cluster-position--size) |
| | Vehicle type and units | RPM scale and shift alerts for petrol, diesel, eDrive or M | [4-4](#4-4-vehicle-type-and-units) |
| | Favorites | Save the HUD look and settings in 5 slots and load them at once | [8](#8-favorites) |
| | QR log collection | Logs and car values to a phone | [4-6](#4-6-qr-log-collection) |
| | Lead-car helper | Reads (only reads) car values the app's own rights cannot, and passes them on | [10](#10-the-lead-car-helper-and-the-cars-values) |

### HUD layouts

![The 22 HUD layouts](../screenshots/cluster_redline/manual/intro-layouts-en.jpg)

Pick one in HUD display setting → the screen to change (such as **All modes common**) → **Its design**, then its auxiliary values. Larger pictures and notes are in [12. All designs](#hud-19).

### Changing the screen with the BC button

![Layouts changed by the BC button](../screenshots/cluster_redline/manual/intro-bc-en.jpg)

Save a HUD layout for each stock BC page, and while driving the **BC button** on the left stalk alone changes the screen.

1. HUD display setting: press the drive mode you drive in and choose **BC mode** under **On the HUD**.
2. On the first screen of HUD display setting, under **BC pages**, press each page (on iDrive 8 first change **Basic settings → Car settings → Car and units → iDrive version**) and set **Its design**, **Extra values** and **Features on / off · place · size**. Leave pages you do not want changed at **No change**.
3. While driving, each BC press turns the stock BC page, and the HUD changes to the layout saved for that page. The pages and layouts in the picture are examples.

The car does not say which BC page shows, so the app follows the number of presses. If they get out of step, put them back with **This page now**. More in [5-3](#5-3-bc-mode-screens).

---

This guide goes through **every item** of the settings screen in menu order. The pictures are drawn by the 1.4.46 package's own drawing code with example data; colours and positions on the car can differ a little.

| Cluster (gauges) | Cluster (red shift alert) |
|---|---|
| ![Cluster](../screenshots/cluster_redline/manual/face-cluster-gauges-boost-torque-en.jpg) | ![Shift alert](../screenshots/cluster_redline/manual/face-cluster-bar-red-on-en.jpg) |

| HUD (circle beside the gear) | HUD (top alert bar) |
|---|---|
| ![HUD circle](../screenshots/cluster_redline/manual/face-hud-circle-en.jpg) | ![HUD bar](../screenshots/cluster_redline/manual/face-hud-bar-en.jpg) |

## Contents

0. [Intro: at a glance](#0-intro-at-a-glance): all features, HUD layouts, changing the screen with the BC button
1. [Install](#1-install)
2. [First setup (5 minutes)](#2-first-setup-5-minutes)
3. [Using the settings screen](#3-using-the-settings-screen)
4. [Basic settings](#4-basic-settings): [Car settings](#4-0-car-settings-and-the-marks-1774) (app, settings per driver, vehicle type and units, alert sounds), HUD lamps ([lane lines](#lane-lines) · [side lanes](#side-lanes) · [headway](#lead-car-headway) · [traffic light](#traffic-light) · [weather](#weather) · [on the hour](#on-the-hour) · [parking radar](#parking-radar) · [turn signals](#turn-signals-on-hud-and-the-blind-spot-warning)), [alerts](#4-3-alerts) ([danger alerts](#danger-alerts-taking-turns) · [engine warm-up](#engine-warm-up) · [door](#door-open-warning)), [evening mode](#4-7-evening-mode), [phone link](#4-7-1-phone-link-android), vehicle preset, position / size, QR log collection
5. [HUD display setting](#5-hud-display-setting): the common screen and the drive modes, design, BC mode, 0-100, give way to ACC
6. [Cluster display setting](#6-cluster-display-setting): the drive modes, design and animation, BC mode, giving way to Map on cluster guidance
7. [Nav display setting](#7-nav-display-setting): navigation display, colours, turn zoom map, traffic light
8. [Favorites](#8-favorites)
9. [What shows on the HUD, at a glance](#9-what-shows-on-the-hud-at-a-glance)
10. [The lead-car helper and the car's values](#10-the-lead-car-helper-and-the-cars-values)
11. [Update, stop, remove](#11-update-stop-remove)
12. [All designs](#12-all-designs)
13. [Troubleshooting](#13-troubleshooting)

---

## 1. Install

1. MGU Store → **Settings → Add source**: add the repository **`jaimeen77-cmyk/apps`**, branch **`main`**, and press **Check now**.
2. **Install** **HUD Redline (English)** (the Korean edition is 허드레드라인 (한국어)).
3. Installed with it:
   - the cluster renderer **`cluster-render` 0.4.2 or later**, from MGU Store's default source (`robertnisipeanu/idrive-apps`), which must be added; from 0.4.2 an app may have 64 layers (8 before, so with many HUD features on some pictures could fail to show);
   - the **Cluster Redline lead-car helper (`redline-lead`) 0.15.85**, from this source; the matching version comes with each install or update of the app. It **only reads**, as root, what the car keeps from apps (the front camera's and radar's car ahead and lanes, the position, the cruise control display, the traffic light, the weather, the park distance). See [section 10](#10-the-lead-car-helper-and-the-cars-values).
4. Open the app: **v1.7.97** at the top right means it is done.

It installs on iDrive 7 and iDrive 8. For every step with pictures, the phone app included, see [Installing HUD Redline and the HUD message app](INSTALL-HUD-REDLINE.md); for the other apps, [Installation](INSTALL.md).

**Supported cars**

| Car | Support |
|---|---|
| iDrive 7 (G20, G30, ...) | everything |
| **G29 Z4** (the smaller HUD, 480 × 240) | tested in a real car; app 1.6.76 or later, `cluster-render` 0.8.21 or later |
| iDrive 8 | everything |
| **ID6.5** (e.g. an ID6.5 5 Series with an ID7 head unit) | supported, with the lane lines, the side lanes and the parking radar. The turn signals and the hazards come through the lead-car helper 0.12.0 or later ([turn signals](#turn-signals-on-hud-and-the-blind-spot-warning)). **Weather** does not show: this car does not give the front camera's weather. |

> The Korean and English editions are separate apps. With both installed, set the one you do not use to **Stop app (no auto start)**, so the two do not fight over the cluster.

## 2. First setup (5 minutes)

### First setup helper (1.6.111)

It opens by itself once, the first time the app is opened after a new install. Four questions set up the HUD's screen and its alerts in one go. It takes the place of steps 1, 3 and 6 below, so only 2, 4 and 5 are left. On a car already using the app it never opens by itself; it is always the **first row of Basic settings**.

![The helper's questions](../screenshots/cluster_redline/manual/setup-helper-look-en.jpg)

| Question | Choices | What it sets |
|---|---|---|
| Which engine is it? | Petrol / Diesel / eDrive / M | the vehicle type (red zone and shift RPM) |
| What should the HUD show? | Revs and gear / Clock / Stock display | the design of the HUD's **All modes common** screen (Standard / Calm clock). With Stock display the car's own HUD shows alone (1.7.14). |
| When should it show? | All the time / Only in Sport | which drive modes show it on the HUD. With Stock display neither this nor the next is asked, and the features' settings stay. |
| How many alerts? | Only the needed ones / Driving help too / Many | the table below |

| Alerts | Switched on |
|---|---|
| Only the needed ones | vehicle alerts such as cameras, traffic light, door open, tyre pressure |
| Driving help too | also lead-car headway, blind spot warning, ice warning |
| Many | also weather, turn signals, lane lines, rest alert |

![The HUD to come, and Use this](../screenshots/cluster_redline/manual/setup-helper-view-en.jpg)

- The last screen shows the HUD to come as a picture, with **Use this** and **Cancel**. Nothing changes before Use this. The places come from the suggested arrangement, apart from each other.
- Alerts not in the chosen step are switched off. One already on keeps its own setting (such as Detailed headway). What is not in the table (music, parking radar, battery low and others), sounds, favorites, the cluster, settings per driver and Phone link stay.
- **Modes set apart** (1.7.9): with "All the time", a drive mode set to a favorite or BC mode, or with a screen of its own, stays, and the last screen names them. With "Only in Sport" or "Stock display" the other modes change to the stock display, one set to a favorite or BC mode too, and those are named as well. The screens made and those of the BC pages are kept, and **Put it back** undoes it all.
- **Going back**: the settings before are kept. Press **Put it back** right away, or open the helper later and press **Back to before the helper**. Only what the helper changed goes back; other settings changed since stay. Only the last time it was applied can be undone, and with Settings per driver only as the driver who applied it.

### By hand

1. **Basic settings → Car settings → Car and units**: choose the vehicle type (Petrol / Diesel / eDrive / M). The default shift RPM follows it.
2. **The CLUSTER display setting is a hidden menu** (1.5.59, as in the Korean edition). While stopped, press the **Basic settings tab three times within 2 s** to open the **Hidden settings** tab, and set **Cluster settings menu** to **On**: the CLUSTER display setting tab and the cluster button appear. A fresh install leaves the cluster **stock** in every drive mode; to show the app there, press that drive mode in **CLUSTER display setting** and choose **Redline app**.
3. For the HUD, do the same for each drive mode in **HUD display setting** (the HUD is stock in every mode at first).
4. In the car's **cluster settings → central display area**, choose **Map view** or **Off**. Another display there (driving assistance and others) can cover the Redline screen.
5. **Basic settings → Car settings → App and driver → App operation → Start app (auto start)**. It starts with every engine start from then on.
6. Switch on the HUD features you want (lane lines, traffic light, weather, parking radar, turn signals …) one by one in **Basic settings → HUD lamps**. The alert sounds are in **Basic settings → Car settings**. Most new features start switched off.
7. **The settings screen does not take input while driving** (on by default, 1.5.59 in English): at 5 km/h or more, touches, the controller and buttons are ignored and a note shows at the bottom. Stopped, it works at once. When the car's speed is unknown, nothing is blocked.
8. **Hidden settings tab** (1.5.59 in English): while stopped, press the **Basic settings tab three times within 2 s** (it stays until the app restarts).

   | Item | Default | What it does |
   |---|---|---|
   | Drive lock | On | No settings input at 5 km/h or more. |
   | Animation layout | Off | On: Animation is offered in the HUD and cluster design lists. |
   | Cluster settings menu | Off | On: the CLUSTER display setting tab and the cluster button appear. |
   | RPM gauge frames | 20 | Frames a second while the rpm moves (15 / 20 / 25 / 30, 1.6.2); higher is smoother but uses more CPU. Unchanged screens (7) and nothing shown (5) stay as they are. |
   | RPM gauge steps | 30 | The gauges and the rpm number drawn again each time the rpm moves this much (10 / 30 / 45 / 60 rpm, 1.6.3); smaller is smoother but uses more CPU. 30 by default since 1.7.40 (was 60). |

   **All settings: default** sets these three back to their defaults too.

## 3. Using the settings screen

| Tab | What it does |
|---|---|
| **Basic settings** | first setup helper, Android app download, **Car settings** (all that is the same on every screen), HUD lamps (lane lines, weather, parking radar, turn signals), alerts (danger alerts, door open), HUD position and size |
| **HUD display setting** | all modes common, Sport / Comfort / Eco / Other modes and the BC pages, each decorated by itself (design, extra values, features, places, sizes, From phone; the 0-100 screen and giving way to ACC are in each screen's **Feature settings**), HUD now |
| **CLUSTER display setting** | the drive modes and the BC pages, each decorated by itself (design, extra values, places, sizes), giving way to Map on cluster guidance, Cluster now |
| **NAV display setting** | navigation display (received turns, position check), navigation colour, turn zoom map, traffic light, the vehicle alerts' check line |
| **Favorites** | save the HUD's look and settings in 5 slots and load it |

- **Controls**: touch the screen, or turn the iDrive controller to a row and press. Change tabs with the tabs at the top or the button row at the bottom.
- The text on the right of a row is its value now. Pressing a row changes the value or opens its screen; **Back** returns.
- The amber text at the bottom of a screen is its **check line**: whether values come from the car, and why something does not show. Send a photo of it when asking for help.
- The Off · On button chosen now is red. A dimmed button cannot be pressed now (e.g. Side lanes with the lane lines off).

---

## 4. Basic settings

![Basic settings](../screenshots/cluster_redline/manual/t0-basic-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| First setup helper (1.6.111) | opens a screen | Four questions set up the HUD's screen and alerts in one go; going back to before it. [2](#first-setup-helper-16111) |
| Android app download (1.7.43) | opens a screen | a QR code that gets the HUD message app onto the phone, and beside it the linking with the car (Phone link's QR code and six digits). [4-7-1](#4-7-1-phone-link-android) |
| Car settings (1.7.74) | opens a screen | all the settings that are the same in every drive mode and BC page. [4-0](#4-0-car-settings-and-the-marks-1774) |
| HUD lamps | opens a screen | lane lines, lead-car headway, weather, parking radar, HUD turn signals; the row lists those on. [4-2](#4-2-hud-lamps) |
| Alerts | opens a screen | danger alerts (cut-in, pedestrian / cyclist, tyre pressure, ice warning, rest, battery, engine warm-up), door-open warning, overlap and border. [4-3](#4-3-alerts) |
| HUD position / size | opens a screen | the HUD layout's and the HUD features' places and sizes, preview. [4-5](#4-5-hud-position--size-cluster-position--size) |
| Cluster position / size | opens a screen | the cluster layout's places and sizes. [4-5](#4-5-hud-position--size-cluster-position--size) |

### 4-0. Car settings and the marks (1.7.74)

![Car settings](../screenshots/cluster_redline/manual/t0-car-en.jpg)

What the car has only one of is in one place: **Basic settings → Car settings**. A change here goes for every drive mode and BC page alike. The values are as they were before the update; only their place is new.

| Group | What is in it |
|---|---|
| Car and units | vehicle type, power and torque unit, shift alert ([4-4](#4-4-vehicle-type-and-units)), lead-car distance correction and unit ([headway](#lead-car-headway)), iDrive version (the order of the BC pages), clock time |
| App and driver | app operation, settings per driver ([4-1](#4-1-settings-per-driver-and-greetings)), evening mode ([4-7](#4-7-evening-mode)) |
| Sounds, phone, music | alert sounds ([alert sounds](#alert-sounds)), the phone link's weather, battery and QR ([4-7-1](#4-7-1-phone-link-android)), centre-box USB music, lyrics timing |
| HUD and cluster | Hide Map ([5-5](#5-5-hud--hide-map)), stock ACC area ([5-6](#5-6-hud--give-way-to-acc)), the BC page at the app start, 0-100 runs ([5-4](#5-4-0-100-screen)); a song without lyrics on the cluster (with the cluster's menu on) |
| Cameras and turn zoom map | the speed camera list; the turn zoom map's navigation app, calibration and movement |

The screens of headway, music, the phone link, the turn zoom map and 0-100 have a button (**in Car settings ›**) that goes straight there; the HUD lamps list has one to the sounds and one to evening mode, the Alerts list one to the sounds. **App operation** starts or stops the display now, and sets whether it starts with the next engine start. The settings screen works either way.

The mark beside a setting's name says how far it reaches.

| Mark | Meaning |
|---|---|
| **One for the car** (blue) | The same in every drive mode and BC page. |
| **Common + own** (green) | The common one is used, and a drive mode or BC page set apart can keep its own. |
| **Each its own** (orange) | Each drive mode and BC page has its own. |
| **Common** (filled dark green) | The common screen as it is. |

What the last three mean also stands at the top right of the HUD display setting's first screen (1.7.88), whose cards have the same colours.

### 4-1. Settings per driver and greetings

![Settings per driver](../screenshots/cluster_redline/manual/t0-driver-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Settings per driver | On / Off (default) | Checks the car's current user (driver profile) every 5 s and keeps the settings per driver. A new driver starts from the current settings. |
| Greeting at the engine start | On (default) / Off | `Hello, <name>` for 5 s at the top of the HUD and in the cluster's middle at the engine start. |
| Briefing under the greeting | On (default) / Off | 1.6.43. Under the greeting's words: the outside temperature, the lowest tyre pressure and the battery, with a line for a low value or possible ice. Values the car does not send are left out. |
| Today's schedule under the greeting | On (default) / Off | 1.6.73. The next two events left today in the phone's calendar, under the briefing, and how many more. Needs Phone link on and the calendar allowed in the HUD message app 1.4. Off deletes the schedule kept in the car. |
| Goodbye when the engine is switched off | Trip summary / Goodbye only (default) / Off | **Trip summary** (1.6.9): under the words, the drive's time, distance, average and top speed (counted by the app since the engine started; off for over 10 min starts a new drive). `Goodbye` for 5 s when the car is switched off: with IterioDev's **Comfort** installed, when the car's power state (carOn) goes off (about 5 s after the engine; not at an auto start-stop stop); without it, when the engine is switched off in P, or put in P within 2 s of switching off (1.5.111). |
| Greeting sounds | opens a screen | see below |

**Trip summary** (1.6.9): with the goodbye set to **Trip summary**, four cells come under the words (left the HUD, right the cluster, example values).

![Trip summary](../screenshots/cluster_redline/manual/hud-trip-summary-en.jpg)

- A drive in which the car sent no speed shows `-` for the distance, the average and the top speed (1.6.59).
- Driving time is the time with the engine on; the average speed is distance ÷ driving time (stops included). The distance adds up the speed, so it can differ a little from the trip meter.
- The taller picture is made only for the goodbye and dropped as soon as it ends; on the way only four numbers are counted.

- The greetings need **settings per driver on**.
- While a greeting or the briefing shows, the app's other HUD and cluster displays are hidden (1.6.43). Above 10 km/h the briefing ends and they come back.
- **With Comfort installed** (1.8.1): greeted once each time the car is switched on (carOn), at the first engine start. An auto start-stop restart is not greeted, whatever the length of the stop and the doors.
- **Without Comfort**: an engine restart within **10 minutes** counts as auto start-stop: no greeting (unless a door was opened meanwhile), so moving off after a long red light does not greet again.
- Kept per driver: designs, positions and sizes, readouts, navigation colours, turn signals, vehicle alerts, HUD feature settings and more, the **5 favourites** and the position / size save slots. The **vehicle preset** and auto start are shared.
- The name is read from the car's BMW driver profile: of its two name fields, the one with the whole name (1.6.60), or the two together when each holds a part (1.6.121). A profile with only a family name shows just that.
- The row on Basic settings shows the current driver, e.g. `On · John (2 / 3)`.


**Holiday and seasonal greetings** (1.6.30)

![Holiday and seasonal greetings](../screenshots/cluster_redline/manual/hud-holidays-en.jpg)

- With the greeting on, nothing to set: it follows the date. On Korea's public holidays the hello has its own words and small pictures at both ends (the goodbye only the pictures).
- New Year's Day (sunrise, lucky pouch), Seollal's three days (lucky pouch), Independence Movement Day, Liberation Day and National Foundation Day (the national flag), Children's Day (balloons), Buddha's Birthday (lanterns), Memorial Day (the flag at half-mast and a white chrysanthemum, "Today is Memorial Day"), Chuseok's three days (full moon), Hangul Day (ㄱ · ㅎ), Christmas Eve and Day (snowflakes, a tree).
- Other December days: snowflakes; 25 March to 15 April: cherry petals.
- Seollal, Buddha's Birthday and Chuseok come from a table of the lunar dates for 2026-2045. Korea's date in Korean, the unit's own in English.

**Start-up sweep** (1.6.30)

![Start-up sweep](../screenshots/cluster_redline/manual/start-sweep-en.jpg)

- At an engine start our RPM screens (the HUD and the cluster, whichever shows) run the rpm up to the top in 0.5 s and back down to the engine's rpm by 1.5 s, once a start.
- With the greeting on, it runs when the RPM screen is first seen after the greeting. Not seen within 30 s of the start: none.
- Only the drawn number moves, not the rpm the app uses (shift alerts and so on). A restart within 10 minutes of stopping (auto start-stop): none.
- A design without an rpm gauge, or the stock screen: nothing happens.

**Greeting sounds**

![Greeting sounds](../screenshots/cluster_redline/manual/t0-greetsounds-en.jpg)

- **Welcome greeting sound**, **Goodbye sound**: On / Off (default). The sound is one of the car's own chimes (its gong player), chosen with **− / +** and tried with **Listen** (standing still). It plays once with the greeting.
- **Sound test**: the car's list of chimes and the request format, what was sent and the result; pick a number and **Play** it. **List again** reads the list again. Not while driving.

![Sound test](../screenshots/cluster_redline/manual/t0-gong-en.jpg)

### 4-2. HUD lamps

![HUD lamps](../screenshots/cluster_redline/manual/t0-hudlamps-en.jpg)

| Row | Default | In a line |
|---|---|---|
| [Lane lines](#lane-lines) | Off | our lane's lines and the car ahead in perspective, in three looks: Basic, Basic+, 8-bit; [side lanes](#side-lanes) here too, the lane line warning in **More settings** (cut-in and pedestrian warnings: **Danger alerts**, 1.6.119) |
| [Lead-car headway](#lead-car-headway) | Off | a badge with the time gap, distance and closing speed to the car ahead, and the moving-off alert |
| [Traffic light](#traffic-light) | On | the colour the front camera sees, the left-turn arrow, the green light alert, the public list |
| [Weather](#weather) | Off | the weather the front camera recognises and the outside temperature |
| [On the hour](#on-the-hour) | clock colour on, sound off | on the hour a clock that is shown changes colour, with a sound if you like |
| [Parking radar](#parking-radar) | Off | the parking sensors in the HUD's middle from R |
| [Turn signals on HUD](#turn-signals-on-hud-and-the-blind-spot-warning) | Off | indicator and hazard arrows, blind spot warning |

[Evening mode](#4-7-evening-mode) and [Alert sounds](#alert-sounds) are in **Car settings** since 1.7.74; the two buttons at the bottom go there.

Each feature's place and size is set in **HUD arrangement** ([4-5](#4-5-hud-position--size-cluster-position--size)); while placing them they show on the HUD as a preview, even with no guidance or warning.

#### Lane lines

![Lane lines](../screenshots/cluster_redline/manual/t0-lanelines-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Lane lines | **Off** (at first) / **Basic** / **Basic+** / **8-bit** (from 1.6.63 four picture cards) | The lines either side of our lane and the car ahead in perspective, above the headway badge. Basic is the picture as before. |
| Side lanes | on / off with each press | Only with the lane lines on (dimmed while off). |

**More settings** has the rest.

![Lane lines, More settings](../screenshots/cluster_redline/manual/t0-lanemore-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Drive modes shown in (1.5.22) | Sport / Comfort / Eco / Adaptive (any of them; all at first) | The lane lines show only in the modes chosen; from 1.5.29 the headway badge (with its moving-off alert) too, even with the lane lines off; a press adds or takes one away. Sport Plus, Sport Individual, the PHEV sports and Boost count as **Sport**, Comfort Plus / Individual as **Comfort**, Eco Pro Plus / Individual as **Eco**. Any other mode (off-road, electric, ...) and a mode not known yet count as **Comfort**. |
| Lane colour | Default (dark road) / Lime green | Lime green is lighter nearer the car. With side lanes, all three lanes alike. Not in 8-bit. |
| Car colour | Grey / White | The cars in the picture. Not in 8-bit. |
| Turn arrows (1.6.90) | On (default) / Off | The amber arrows beside our car in Basic+ and 8-bit. Off, only the arrows go; our car's rear lamp still flashes. Apart from the HUD turn signal. |
| Closing speed (1.6.102) | On (default) / Off | The speed difference to the car ahead (`-12 km/h`) at the top of the picture, in every look. Off, the distance and the warning colours stay. The headway badge has its own (**Simple** shows none). |
| Lane line warning | Off / 1 cm / 5 cm (default) / 10 cm | That close to a line, its half turns amber. Over the line it is red whatever this says. |

**Basic+ and 8-bit** (1.6.63) add four things:

- **Bends**: the road bends as far as the steering wheel is turned: the bend being driven now, not the one ahead. At any speed, in a car park and at junctions too (1.6.67). With the turn signal on only from 20 degrees of wheel, so a lane change hardly bends it. In the first 20 s or so of driving, while the wheel's straight-ahead angle is learned, a gentle bend may not show. On a right bend the numbers move to the top left.
- **A frame round the car ahead**: cyan, amber when close, red when dangerous.
- **The road up to it** takes that amber or red while closing in on it: chevrons in Basic+, stripes in 8-bit (1.7.61).
- **Turn arrows**: three amber arrows on the side of the turn signal, flashing with the lamp. **More settings** can turn them off (1.6.90).

**8-bit** draws the same in large dots: the car ahead violet (a truck green), others blue-grey; people, cyclists and motorbikes each have their own figure (1.6.64). The car ahead is not drawn nearer than 13 m; its number goes on counting.

What the picture shows:

| Dark road | Lime green · near the right line | Cut-in warning |
|---|---|---|
| ![Lane lines](../screenshots/cluster_redline/manual/hud-lane-en.jpg) | ![Lime green](../screenshots/cluster_redline/manual/hud-lane-green-near-en.jpg) | ![Cut-in](../screenshots/cluster_redline/manual/hud-lane-cutin-en.jpg) |

- The **lines** as the camera reports them: dashed, solid, double, road edge; white or yellow. The floor's grid reaches as far ahead as the road.
- **Lane warning**: near a line for 0.7 s its half turns amber (from 30 km/h), over it red; with the turn signal towards it, cyan (a lane change, no warning).
- **The car ahead**: the kind the camera reports (car, truck, motorbike, bicycle, pedestrian) at its distance, the headway colour on the road under it; its distance and closing speed at the top right (**More settings** can turn the speed off, 1.6.102).
- **Our car** is an M3 from behind. With the turn signal on, its rear lamp on that side flashes amber in the car's own rhythm (both with the hazards).
- **Cut-in**, **Pedestrian / cyclist**: since 1.8.7 always in the danger alerts' place, not on this picture. Only when they cannot show there (the parking radar on it) are they on this picture, in the warning colour with an arrow and the distance. Tuned on recorded scenes to cut wrong warnings.
- No lines seen for 1.2 s hides the picture. The bottom lines of More settings show the helper's connection, what was received, the lines seen, each line's distance, type and margin, and the lane width.
- **It needs the lead-car helper.**

#### Side lanes

**Basic settings → HUD lamps → Lane lines → Basic / Basic+ / 8-bit → Side lanes** (1.4.46, off by default)

| Side lanes on | Lime green · blind spot warning on the left |
|---|---|
| ![Side lanes](../screenshots/cluster_redline/manual/hud-lane-sides-en.jpg) | ![Blind spot warning](../screenshots/cluster_redline/manual/hud-lane-sides-red-en.jpg) |

- The lanes either side of ours on the lane picture; it gets wider (112 → 200 at 100 %) round the same middle.
- The **cars, trucks and motorbikes** the front camera sees in those lanes, at their distance, in their own colours. Only **the car ahead in our lane** has its distance.
- **The opposite carriageway** (1.6.63): a side recognised as the opposite carriageway is not drawn: when its line has been yellow for 1 s, or an oncoming car is seen in that lane. Oncoming cars are told apart by our speed and how their distance changes; no car is drawn before its direction is known (about 0.25 s). The lane comes back at once when a car drives our way in it or we change lanes, or after a minute of driving without another sign.
- **The car beside us**: a car the mirror lamps (blind spot) report, drawn beside ours at 90 % of its size: **amber shadow** with a car there, **red shadow** with the warning (the turn signal towards it, or the mirror flashing). With no position from the car it is always right beside us.
- With side lanes on, the blind spot is read even with the HUD blind spot signs off.
- **Sound**: when the car beside us turns **red**, the **Blind spot warning (red)** [alert sound](#alert-sounds) plays (with that row on); not with amber. Its number is changed with `<` `>` in Alert sounds.

#### Lead-car headway

![Headway settings](../screenshots/cluster_redline/manual/t0-headway-en.jpg)

**Basic settings → HUD lamps → Lead-car headway** (from 1.6.63 its own row, apart from Lane lines). It shows in the drive modes chosen in Lane lines, **More settings**.

| Row | Choices | What it does |
|---|---|---|
| Lead-car headway | Off (default) / Simple (the distance only, from 1.8.10) / Detailed (time gap + distance + closing or opening speed) | The gap to the car ahead in a small badge. Its colours follow the time gap in both. |
| Distance correction (Car settings) | − / +, 0 to -3 m in 0.5 m steps, **-2.0 m** by default | Taken off the distance shown: the car measures from a sensor behind the windscreen, so uncorrected it shows about 2 m right behind a car. The time gap and colours use the corrected distance; never below 0 m. |
| Radar distance unit (gap; Car settings) | Auto / 1 m / 1/2 m / 1/4 m / 1/8 m, **Auto** by default | How the radar's coarse distance (gap) is read (1.6.38). Auto: 1/8 m on a car that has ever sent gapX (the fine distance), else 1/4 m (ID 6.5 cars and others). That the car sent gapX is kept, so it holds from the next start too. Check the distance in brackets after gap on the "From the car" line against the real one; set what is left with the distance correction. 1 m is the reading up to 1.6.37. |
| Moving-off alert | each press: Off / Quicker (1 m, 0.2 s) / **Quick** (1.5 m, 0.3 s, default) / Relaxed (3 m, 0.5 s) | Standing behind a car that moves off: a green **Go** for 3 s. |
| Choose the car (1.8.9) | **Shaded** (default) / Earlier / Single colour / Lane Basic / Lane Basic+ / Lane 8-bit | The picture of the car ahead. Only the picture changes: the gap, the colour steps, the moving-off alert, the place and the size are the same. The first three turn amber, red and green themselves; the last three, from the lane lines, keep their colour, and the light under them, the figures and the bar turn. **Usual colour** (Blue / White) is chosen on the same screen. A drive mode or BC page with its own screen has its own choice, in that screen's Lead-car headway. Also in the phone app 1.69, under the headway's settings. |

![Headway badge](../screenshots/cluster_redline/manual/hud-headway-en.jpg)

- **The bar** (Detailed; not with the Earlier car; in Simple a line as wide as the car changes only its colour) is as long as the gap: full from 2.4 s, and below 12 km/h by the distance, full from 40 m.
- **Colours** only while closing in: fast (5 km/h or more) under 1.0 s red, under 1.5 s amber; slowly under 1.0 s amber; the same speed cyan. Below 12 km/h only the distance, large.
- **Moving-off alert**: standing (under 1 km/h) for 1 s or more with a car within 20 m, it comes when the car ahead has moved off that far from its nearest (or a car within 12 m is gone). Once per stop; not in P or when you move first. With lane lines on, the car ahead turns green with an arrow.
- **Where the car ahead comes from**: the lead-car helper (the front camera's objects and the radar) first; else the radar (ACC) service the car gives apps, the camera's object list, the driving assistance display. The bottom lines show each one and the raw values before correction; `This car does not give the car ahead to apps` when nothing comes.
- Its place: HUD arrangement → **Lead-car headway**. From 1.5.96 the lane picture has its own place and size (**Lane lines**); select both to move them together.
- From 1.5.96 its text is bold.

#### Traffic light

![Traffic light](../screenshots/cluster_redline/manual/t0-light-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Traffic light | Off / On (default) | The colour the front camera sees (red, yellow, green) as a Korean traffic light on the HUD (lead-car helper 0.10.0+). |
| Green light alert | Off / On (default) | Standing at red for 2 s or more, it turns green and you have not moved off a second later: **Go**, until you move off (5 km/h) or 6 s pass. |

| Red | Green + Go | Left-turn arrow | A listed light ahead |
|---|---|---|---|
| ![Red](../screenshots/cluster_redline/manual/hud-light-red-en.jpg) | ![Go](../screenshots/cluster_redline/manual/hud-light-go-en.jpg) | ![Left arrow](../screenshots/cluster_redline/manual/hud-light-arrow-en.jpg) | ![Listed](../screenshots/cluster_redline/manual/hud-light-list-en.jpg) |

- A new colour is taken once it has held 0.3 s, and the last one is kept 1.5 s (a junction's other lights come in between).
- **Left-turn arrow**: on cars whose camera reports it, a four-lamp light (red, yellow, ←, green) with the arrow lamp lit green; three lamps otherwise.
- **Public traffic light list**: before the camera sees a light, lights within 300 m ahead from the national public list (22,344 junctions) and the car's position show **grey with their distance**; gone once passed or off to the side. Nothing where the list has none (parts of Seoul and Jeju, for example).
- The bottom **Camera:** line shows the colour received; **Camera values (arrow / direction)** the arrow and direction values sent and those seen since the app started.
- Its default place is under the headway.

#### Weather

![Weather](../screenshots/cluster_redline/manual/t0-weather-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Weather | Off (default) / Always / When it changes | The weather the front camera recognises (clear, rain, snow, fog, glare; the strength of rain and snow) and the outside temperature in a small box on the HUD. With Weather on in Phone link it comes from the phone while that is connected (1.6.83, 4-7-1). |
| Weather · Position / size | opens a screen | its place and size in HUD arrangement |

| Clear | Rain (strength 3) |
|---|---|
| ![Clear](../screenshots/cluster_redline/manual/hud-weather-clear-en.jpg) | ![Rain](../screenshots/cluster_redline/manual/hud-weather-en.jpg) |

- **When it changes**: a few seconds only when it turns to rain, snow, fog or glare (e.g. `Rain starts`); nothing on a clear day.
- A new weather is taken once it has held 3 s (a moment's glare at a tunnel's end is not); no value for 15 s clears it.
- **Rain from the wipers** (1.5.42, lead-car helper 0.13.15): some cars' cameras say clear in the rain (the user's), so **3 wipes within a minute** (at least 5 s apart) show rain. The washer's wipes in a row do not count. 2 minutes without a wipe ends it. Snow, fog or glare from the camera still come first. The Weather screen's **Wipers** line shows the wipes in the last minute.
- The car does not give the weather to apps: it needs the **lead-car helper 0.11.2+**. The temperature is the car's outside temperature.
- The bottom **Camera:** line shows the weather now or why none comes (helper not connected, helper 0.11.2 needed, nothing received yet, weather unknown).
- Its default place is right of the traffic light.

#### On the hour

![On the hour](../screenshots/cluster_redline/manual/t0-hour-en.jpg)

Since 1.7.58. Basic settings → HUD lamps → **On the hour**.

| Item | Choices | What it does |
|---|---|---|
| Sound on the hour | **Off** (default) / On, `<` `>`, Listen | One of the car's chimes plays once on the hour, also without a clock shown. The number is the same setting as the **On the hour** row in [Alert sounds](#alert-sounds). |
| Clock colour on the hour | Off / **On** (default) | A clock on the HUD or the cluster (a clock layout or the Clock readout) is green for the hour's first minute. |

- Without a clock shown nothing is added to the screen.
- The VFD layout, green itself, shows it in yellow; the Classic dial's hands turn dark green.
- The hour is that of **Car settings → Car and units → Clock time** (Korean time or the head unit's).
- If the app starts just after the hour, only the colour shows, without the sound.

#### Parking radar

![Parking radar](../screenshots/cluster_redline/manual/t0-pdc-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Parking radar | Off (default) / On | The car from above with its parking sensors round it, in the HUD's middle. Needs the **lead-car helper 0.11.8**. |
| Parking radar · Position / size | opens a screen | its place and size in HUD arrangement (240 × 264 in the HUD's middle by default) |

![Parking radar picture](../screenshots/cluster_redline/manual/hud-pdc-en.jpg)

- **Sectors**: front and rear 4 a side along the bumper, sector 1 (the corner) round the car's corner by the lights, 4 in the middle; the sides 6 by the doors.
- **Colours**: each sector has 3 bands, the one for its distance lit: **the front** green ≤150 cm, amber ≤100, red ≤60; **the rear** 150 / 80 / 60 cm; **the sides** 150 / 80 / 50 cm (1.5.23-1.5.24: as the car's own alarm). Nothing in range (253) and not measured (254) stay dark.
- Under the car the **nearest distance (cm)** in its colour; at the top left the **gear (R / D / N)**.
- **When it shows**: **as soon as the car is in R**, starting a parking; kept while going back and forth (R → D → R). Without R (coming forward only, or close behind a car in a jam) it does not show.
- **When it ends**: **P**; above **10 km/h for 3 s**; out of R, **nothing within 150 cm for 5 s**; the engine, the app or this setting off. In R, 5 s with nothing near only hides it until something comes near again.
- **The parts under it hidden**: while it shows, every HUD part over its place (Redline layout elements, navigation, turn signals, blind spot signs, door warning, vehicle alerts, headway, lane picture, traffic light, weather, 0-100) is not drawn; they come back as soon as it goes. **Alerts → [Overlap and border](#overlap-and-border)** can set it to not hidden.
- The bottom **Sensors:** line shows the front, rear, left and right values as received (cm, `-` for none).
- **Sound**: the parking radar makes no sound of its own; the beeping is the car's own park distance control. So Alert sounds has no parking radar row.
- Left and right and the sides' order (sector 1 at the front) checked on the car (2026-12-02, the user's car).

#### Turn signals on HUD and the blind spot warning

![Turn signals on HUD](../screenshots/cluster_redline/manual/t0-turn-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Turn signals on HUD | Off (default) / On | The indicators and hazards as HUD arrows flashing in the car's rhythm (about 0.64 s); not in a drive mode on **Stock display** (1.7.14). |
| Style | Default arrow / `<<< >>>` / `< >` | `<<< >>>` lights from the inside out. |
| Colour | Green / Blue / Orange | |
| Blind spot warning | On / Off (default) | When a mirror lamp lights, a car from above under that side's arrow; red with the turn signal on towards it. Read by diagnostics while the engine runs (an eDrive car on electricity too, 1.6.92). |
| Blind spot: Earlier look (1.8.4) | **Off** (default) / On | On: the picture from before it was drawn anew in 1.7.61 (flat cars in one colour). Place, size and colours are the same. A drive mode or BC page with its own screen has its own choice. Also in the phone app 1.66, under the blind spot's settings. |

| Default arrow | `<<< >>>` | `< >` |
|---|---|---|
| ![Arrow](../screenshots/cluster_redline/manual/hud-turn-arrow-en.jpg) | ![<<< >>>](../screenshots/cluster_redline/manual/hud-turn-chevron3-en.jpg) | ![< >](../screenshots/cluster_redline/manual/hud-turn-chevron-en.jpg) |

- **Turn signal input** line (bottom right): what the car's light module (`de.bmw.body.Light`) sent, the direction and where it is drawn (Redline HUD / overlay). Cars without it show `not installed (reinstall from the Store)`, `subscription error`, `no value from the car yet` or the raw value. Send a photo of it when the arrows do not show on another body.
- **Cars whose indicator fields send nothing** (1.4.48, e.g. an ID6.5 5 Series with an ID7 head unit): the direction comes from the **stalk**. A tap flashes three times as the car does; a latched stalk until it comes back. The line then says `from the stalk` with its value. From 1.4.50 the lead-car helper (0.12.0) reads the light module's flashing value (`Indicators`) and hands it over, so **the hazards** show too, and the line says `from the helper` (the stalk without the helper or before it connects).
- Places: HUD arrangement → both / left / right turn signals, both / left / right blind spot signs.

#### Alert sounds

![Alert sounds](../screenshots/cluster_redline/manual/t0-sounds-en.jpg)

In **Basic → Car settings → Sounds, phone, music** (since 1.7.74); a button in HUD lamps and in Alerts goes there.

Each warning has **On / Off (default) / `<` `>` / Listen**. The sound is one of the car's own chimes, its number shown after `Sound:`.

- Some sounds are not heard in some cars, so **`<` `>` change the number.** Each press keeps the number at once and plays it (standing still); the last one shown is the warning's sound.
- They step through the car's sound list when it gives one, else 0-255.

| Warning | When it sounds |
|---|---|
| Door open while driving (repeats) | every 5 s driving at 3 km/h or more with a door open |
| Blind spot warning (red) | when the blind spot picture turns red (a car there and the turn signal towards it, or the mirror flashing); with side lanes on, even with the HUD blind spot signs off |
| Green light Go | with the green light alert |
| Lead car moving off | with the moving-off alert |
| Cut-in | with the cut-in warning |
| Pedestrian / cyclist | with the pedestrian / cyclist warning |
| Over the lane line (red) | when the lane line turns red |
| Headway red | closing in under 0.5 s (1 km/h or more; stricter than the red) |
| Tyre pressure low | as the [pressure alert](#tyre-pressure-alert) shows |
| Ice warning | as the [ice warning or cold tyres](#ice-warning-and-cold-tyres) alert shows |
| Rest alert | as [Take a break](#rest-alert) shows (and each time again, every 30 min) |
| Battery low | as [Battery low](#battery-low) shows (once at the start) |
| On the hour | once on the hour (the same setting as the sound in [On the hour](#on-the-hour)) |

- Each sounds once as its warning starts; at most one every 1.5 s; one held back plays while its warning lasts.
- A sound comes only with its warning on. **Listen** works standing still.
- **Side lanes**: no row of their own; they use **Blind spot warning (red)**, which with side lanes on plays even with the HUD blind spot signs off.
- **Parking radar**: no app sound (the car's own park distance beeps).

### 4-3. Alerts

Since 1.6.8 Basic settings has an **Alerts** menu: what you need to know at the start and on the way, as badges on the HUD.
All of them use values the car already sends (outside temperature, tyres, oil temperature, battery, engine), and the badges are drawn
again only when a value changes, so they cost next to nothing.

![Alerts](../screenshots/cluster_redline/manual/t0-alerts-en.jpg)

| Row | Default | In a line |
|---|---|---|
| [Danger alerts](#danger-alerts-taking-turns) | only cut-in and pedestrian / cyclist on | cut-in, pedestrian / cyclist, tyre pressure, ice warning (cold tyres), rest alert, battery low; one place |
| [Engine warm-up](#engine-warm-up) | Off | a badge until the oil is warm, the red zone lower meanwhile |
| [Door-open warning](#door-open-warning) | On | the car with what is open |
| [Overlap and border](#overlap-and-border) | only the door-open warning not hidden, border shown | for each alert, on one screen: whether the HUD parts under it are hidden, and whether its badge has the border and background (1.7.93) |

The badges (example values):

![Alert badges](../screenshots/cluster_redline/manual/hud-alerts-en.jpg)

Top row from the left: engine warm-up, tyre pressure low, ice warning, cold tyres · bottom row: ice warning and cold tyres together
(two lines in one badge), the rest alert, battery low.

#### Danger alerts (taking turns)

![Danger alerts](../screenshots/cluster_redline/manual/t0-danger-en.jpg)

Basic → Alerts → **Danger alerts** has seven. Tap a row to open its screen; the row's right side shows its setting now.
**Danger alerts · Position / size** sets the place they all share (default: the HUD's lower middle, 270 × 96).

![Danger alerts taking turns](../screenshots/cluster_redline/manual/hud-danger-turns-en.gif)

- On a **vehicle alert** (1.8.7): that one keeps the place all the time it shows; a danger alert that comes meanwhile shows over it **for 2 s**, then the vehicle alert again. Among the danger alerts, and among the vehicle alerts (speeding, school zone, camera), the one that comes covers the others for 2 s, then they show in turn. One whose time is over while covered does not come back. An alert set to **Not hidden** under Overlap and border does not cover.
- **Cut-in**, **Pedestrian / cyclist** (1.6.119, both on by default): always a badge here (the road user, how far, from which side), also with the lane lines on (1.8.7). It covers a vehicle alert or a message in this place meanwhile. Off: no badge and no sound. It shows for up to 2 s. While one shows it comes alone, before the other danger alerts. The sound is off by default and set on the same screen. Needs the lead-car helper.
- They all use **one place** on the HUD. One alone is a large badge; **two at once are two lines of one badge**; **from three on they
  come two at a time, in turn every 2 s**, dots in the badge saying which (1.7.11, above).
- A cut-in, pedestrian or cyclist does not wait for a turn to end: it shows **at once, alone**. Then the turn cut short goes on, with the time
  it lost (1.7.11).
- The **engine warm-up** is one of them, in the same place (1.7.11; it had its own before). A place set for it earlier is not used.
- The HUD parts under the badge are hidden while it shows (1.7.11), the turn arrow too. **[Overlap and border](#overlap-and-border)**
  can set it to not hidden. The turn signals and the blind spot warning are never hidden.
- Where a **vehicle alert** (speed camera, zone, speeding) shows in the same place, the danger alert moves beside it: both are seen (1.7.11).
- Hidden while it would touch the stock ACC area ([give way to ACC](#5-6-hud--give-way-to-acc)).
- Sounds: [Alert sounds](#alert-sounds) has **Tyre pressure low, Ice warning, Rest alert, Battery low** (off by default, once as each
  shows). Since 1.6.10 the sounds turned on show as on in Alert sounds and are counted on the HUD lamps row.

#### Tyre pressure alert

![Tyre pressure alert](../screenshots/cluster_redline/manual/t0-tpms-en.jpg)

Since 1.6.7. Turn it on in Basic → Alerts → Danger alerts → **Tyre pressure alert** (in HUD lamps before 1.6.8).

| Item | Choices | What it does |
|---|---|---|
| HUD pressure alert | Off (default) / On | When any tyre is under the limit, a **Pressure low** badge on the HUD (the car from above with the low tyres red, the lowest tyre and its pressure, the limit). |
| Unit | **psi** (default) / bar / kPa | The limit's and the badge's unit. Changing it takes the nearest step in the new unit. |
| Alert under | psi: 28 to 38 (default **34**) · bar: 1.9 to 2.6 · kPa: 190 to 260 | The alert shows **under** this. |
| Show | Always while low / **10 s at each start** (default since 1.7.2) | |
| Tyre pressure alert · Position / size | Opens the screen | The place and size the danger alerts share |

- The pressures are the TPMS values the Tyres & trip layout uses. The car sends 0.1 bar steps (about 1.5 psi): with 34 psi the alert shows from 2.3 bar (33 psi).
- A change must hold 5 s before the alert shows or goes (no flicker at the limit).
- Apart from the car's own warning. Just after driving (warm tyres) the pressure reads 0.2 to 0.3 bar higher.
- Since 1.6.8 it uses the danger alerts' place (set with **Danger alerts · Position / size**).

#### Ice warning and cold tyres

![Ice warning](../screenshots/cluster_redline/manual/t0-ice-en.jpg)

Since 1.6.8. Turn it on in Basic → Alerts → Danger alerts → **Ice warning**.

| Item | Choices | What it does |
|---|---|---|
| Ice warning (outside) | Off (default) / 1 to 5 °C or under (3 °C when first on) | When the car's outside temperature is **at or under** this, a blue **Ice warning** badge (a snowflake, the outside temperature). It goes once 1 °C over. |
| Cold tyres | Off (default) / under 10, 15, 20, 25 °C (15 °C when first on) | When the mean of the four tyre temperatures is **under** this, an amber **Cold tyres** badge. It goes once warm, and not again that drive. |
| Show | Always / **10 s at each start** (default since 1.7.2) | |
| Danger alerts · Position / size | Opens the screen | The place and size the danger alerts share |

- Both at once show in one badge of two lines.
- The tyre temperature is the air in the tyres as the TPMS reads it, not the road's: the ice warning uses the outside temperature.
- A change must hold 5 s.

#### Rest alert

Since 1.6.8. Turn it on in Basic → Alerts → Danger alerts → **Rest alert**.

![Rest alert](../screenshots/cluster_redline/manual/t0-rest-en.jpg)

| Item | Choices | What it does |
|---|---|---|
| Rest alert | Off (default) / 1.5, 2, 3 h driving (2 h when first on) | After driving this long since the engine started, a teal **Take a break** badge (a cup, the time driven) for 10 s. |
| Again | **Every 30 min** (default) / Only once | Driving on without a stop: again every 30 min. |
| Rest alert · Position / size | Opens the screen | The place and size the danger alerts share |

- With the engine off for **more than 15 min** it counts as a break and starts again from zero; an auto start-stop or a short stop carries on.
- The screen's bottom shows the time driven now.

#### Battery low

Since 1.6.8. Turn it on in Basic → Alerts → Danger alerts → **Battery low**.

![Battery low](../screenshots/cluster_redline/manual/t0-battery-en.jpg)

| Item | Choices | What it does |
|---|---|---|
| Battery low | Off (default) / under 50, 60, 70, 80 % (60 % when first on) | The car's battery charge read once within 1 min of the engine starting; under the limit a red **Battery low** badge (the charge, the limit) for 10 s. |
| Battery low · Position / size | Opens the screen | The place and size the danger alerts share |

- Checked once at the start (not again as it charges on the way). The engine off for more than 5 minutes (1 before 1.8.11) checks again at the next start. With Comfort installed only the car switched off and on again (carOn) does, not an auto start-stop restart (1.8.11; the tyre pressure, ice, cold tyres and warm-up alerts too).
- The charge is the readouts' Battery charge; the screen's bottom shows it now.

#### DPF regeneration (diesel)

Since 1.7.16. **Only on a diesel car**: Basic → Alerts → Danger alerts → **DPF regeneration**. The car's engine unit is asked once whether it is a diesel, which is remembered; the vehicle type Diesel shows it too.

![DPF regeneration](../screenshots/cluster_redline/manual/t0-dpf-en.jpg)

| Item | Choices | What it does |
|---|---|---|
| HUD alert | Off (default) / On | While the particulate filter is being regenerated an orange **DPF regenerating · Keep the engine on**; when it is done a green **DPF regenerated · You can switch it off** for 10 s. With the soot. |
| Shown for | While it regenerates (default) / 10 s at the start | |
| Danger alerts · Position / size | Opens the screen | The place and size the danger alerts share |

- The **Now** line has whether it regenerates, the soot, the ash, the pressure across the filter and the distance since the last regeneration. Read only with the engine running.
- **DPF soot** and **Since DPF regeneration** are also among the readouts (diesel cars only).
- One that is broken off: the alert goes after 3 min, without the green one. Fault codes are not read.
- The values are only read from the engine unit, by what a public diesel app documents. Not checked on a diesel car with this app yet; some may stay empty on some engines.
- The phone app remembers that the car is a diesel once it has been connected, and offers the same items.

#### Engine warm-up

![Engine warm-up](../screenshots/cluster_redline/manual/t0-warm-en.jpg)

Since 1.6.6. Turn it on in Basic → Alerts → Danger alerts → **Engine warm-up** (in Alerts before 1.7.2).

| Item | Choices | What it does |
|---|---|---|
| HUD warm-up badge | Off (default) / On | While the engine oil is under the warm temperature, a **Warming up** badge on the HUD (the oil temperature, a bar to the warm temperature, the rpm advised). |
| Warm at (oil) | 70 / **80** (default) / 90 °C | The badge goes once the oil reaches it. The default is Warm-Up's. |
| Red zone while cold | As always / 3000 / **3500** (default) / 4000 rpm | While warming up the rev bar's red zone and the shift lights start at this rpm (HUD and cluster). |
| Show | Until warm / **10 s at each start** (default) | 1.7.2. With 10 s the badge goes, the lower red zone stays until the oil is warm. |
| Engine warm-up · Position / size | Opens the screen | The place and size the danger alerts share |

- Once warm it stays warm for the drive, even if the oil cools a little. The engine off for more than 5 minutes starts a new drive (with Comfort installed: only the car switched off and on again, 1.8.11).
- The oil temperature is the one the readouts use. The badge is drawn again only when it changes by a whole degree, so it costs next to nothing.
- The line at the bottom shows the oil temperature now and whether it is warming up. Without an oil temperature there is no badge and no change to the red zone.
- Its place is that of the danger alerts (1.7.11).

#### Door-open warning

Basic → Alerts → **Door-open warning** (in HUD lamps before 1.6.8).

![Door-open warning](../screenshots/cluster_redline/manual/t0-door-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Door-open warning | On (default) / Off | While a door, the bonnet or the boot is open, the car from above in the HUD's middle with what is open in red; also standing still; gone once all are shut. |

![Door open](../screenshots/cluster_redline/manual/hud-door-en.jpg)

#### Overlap and border

![Overlap and border](../screenshots/cluster_redline/manual/t0-overlap-en.jpg)

Since 1.7.93 these settings of the four alerts are on this one screen. Before, each alert had its buttons on its own screen (**What is under it**, **Badge border and background**, and **Alerts first** in Position / size). What you had set stays.

- From **Basic settings → Alerts → Overlap and border** the common ones change.
- From **HUD display setting → a screen → Feature settings → Overlap and border of the alerts** only that screen's change.

| Item | Choices | What it does |
|---|---|---|
| HUD parts under it while it shows | Hides them / Not hidden | For the danger alerts (all seven, eight on a diesel, together), the vehicle alerts, the door-open warning and the parking radar each. Only the door-open warning starts as **Not hidden**. The turn signals and the blind spot warning are hidden under the parking radar only. |
| Badge border and background (danger alerts, vehicle alerts) | **Shown** (default) / None | With **None** the badges are drawn without their square border and dark background: the icon and the words only. For the weather: Weather → Style, box or text only. |

![With and without the box](../screenshots/cluster_redline/manual/hud-badgebox-en.jpg)

- The headway badge and the music line have no box and stay as they are.
- Black is see-through on the HUD, so what changes is mostly the coloured border. A change draws the badges once again; no other cost.

### 4-4. Vehicle type and units

In **Basic settings → Car settings → Car and units** (**Vehicle preset** before 1.7.74).

![Car and units](../screenshots/cluster_redline/manual/t0-vehicle-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Vehicle type | Petrol / Diesel / eDrive (PHEV) / M | Sets the RPM scale and the default shift RPM; an eDrive car is **recognised by itself** from its high-voltage battery (1.6.113), which does not change this setting. In an eDrive car the HUD shows before the engine has run, and on electricity the RPM bar fills **blue** with the motor's power (light blue while charging; since 1.7.45 from the battery's voltage and current, full at 80 kW, charging at 40 kW) with **EV** in place of the rpm. Needle layouts keep the needle at 0. |
| Power unit | PS / kW | |
| Torque unit | Nm / kgf·m | |
| Shift alert | Fuel economy / Acceleration (default) / Off | 1.6.43. **Only in the S and M gears.** The rpm follows the vehicle type (below); since 1.7.73 its screen also has **Flashes at**, 100 rpm a press. |

It fills green, yellow, red as the change point comes near, and all of it flashes red there (rpm).

| Shift alert | Vehicle | Green from | Yellow | Red | All flashing |
|---|---|---|---|---|---|
| Fuel economy | petrol, eDrive, M | 2000 | 2250 | 2400 | **2500** |
| Fuel economy | diesel | 1500 | 1750 | 1900 | **2000** |
| Acceleration | petrol, eDrive | 3900 | 5100 | 5700 | **6000** |
| Acceleration | diesel | 2900 | 3750 | 4200 | **4400** |
| Acceleration | M | 4200 | 5500 | 6200 | **6500** |

- **Flashes at** (1.7.73): − / + by 100 rpm; green, yellow and red move by as much. Fuel economy and Acceleration each keep their own, and another vehicle type has its own points. Changed under Acceleration, the red zone starts there too; the rpm scale stays. The table shows the defaults.

![Shift alert](../screenshots/cluster_redline/manual/t0-shift-en.jpg)

- Fuel economy is green from where the usual eco-driving range begins (petrol 2000-2500 rpm, diesel 1500-2000) and flashes at its end, Acceleration the range of the engines' peak power. They are not measured for each car.
- None in D, or when the car does not say S or M. While the engine is cold, never later than the advised rpm.

### 4-5. HUD position / size, Cluster position / size

![HUD position / size](../screenshots/cluster_redline/manual/t0-hudplace-en.jpg)

Every place and size of the HUD and the cluster is set here.

| Row | What it does |
|---|---|
| HUD arrangement | The HUD layout's parts and the HUD features moved and sized in one screen (from 1.6.84; HUD layout and HUD features before). |
| · Layout | the current HUD design's parts (RPM gauge, gear, readouts 1 to 4, RPM number …) |
| · Features | The HUD features by kind (1.7.11). **Navigation**: direction, text, lane guidance, distance to go, traffic light · **Danger alerts**: danger alerts (with the engine warm-up), vehicle alerts, door-open warning · **Drive assist**: both / left / right turn signals, both / left / right blind spot signs, lead-car headway, lane lines, stock ACC area, parking radar · **Others**: 0-100 screen, weather, music, KakaoTalk, texts and calls. The red words are the kinds' names, the boxes are buttons; one switched on has a green line under it, one switched off is dim. Only those switched on can be moved. In the layout's row the whole layout sets place and size only; its parts are switched like the features (1.7.80), the **M mark** too (1.7.11). |
| Cluster layout | the current cluster design's parts (RPM gauge, gear, RPM alert, readouts, RPM number, M above / below …) |

![HUD arrangement](../screenshots/cluster_redline/manual/t0-features-en.jpg)

**Controls** (layouts and features alike)

- Choose parts with the buttons at the top; press again to unselect; several selected move together. **Whole** scales every part alike.
- **Up / Down / Left / Right** move a step.
- **Size − / +**: 5 % steps, **50-200 %**. Choose **Whole size / Width / Height** to stretch one way (70-145 %, at most 30 % apart). On the smaller HUD (G29 Z4) the HUD's parts go up to **400 %** (1.6.79).
- **Suggested arrangement** (Basic -> HUD position / size, 1.6.79): places the features that are on (headway, traffic light, weather, turn signals, blind spot signs, lane lines, destination, music) and the vehicle alerts without overlaps, as large as fits (up to 130 %, 200 % on the smaller HUD; down to 60 % with many on). Parts that show only at times (door, message, park radar) are not moved. The car's own speed and cruise control stay clear. With the RPM screen they go below it, where they can cover the car's own speed: check on the HUD. If another part that is on still overlaps, it is named under the button. Until this menu is closed the same button undoes it.
- When a size or a move is not taken, a **red line** at the bottom says why (it would leave the HUD, or push a neighbour aside).
- **Turn feature on / off** (Hide selected before 1.6.84) takes the chosen parts off the display and back. On HUD arrangement it switches the HUD feature's own setting: one that is off has a grey button; select it and press this to switch it on, and it can be moved from then on. It comes back as it was set before (lead-car headway in detail, for example). One side of the turn signals or one part of the navigation goes off alone. A layout's parts (gear, RPM gauge, readouts, clock, speed and so on) are switched off and on one by one too (1.7.80, every layout, the cluster's as well); only **Whole layout** and AR navigation's arrow are not: choose **No layout** under Design for that. **First place** puts back places and sizes only, not a part switched off. How many readouts there are is chosen under Design. Only the parts of the layout in use are listed: with AR navigation, Whole layout, AR navigation, AR place name and the readouts chosen, and the AR parts' places are kept for each BC page and drive mode's own screen. Each button has the name of what that layout draws (1.6.84): **Clock** on the Classic dial, **Compass**, **Pedal gauge**, **Fuel economy gauge**, **Music**; the D / S / M by the gear is **Gearbox mode**, Sport / Comfort spelt out is **Drive mode**. Signals needed only by hidden parts are not read. With nothing or only the whole layout selected the button is dimmed. A BC page's or a drive mode's own step has it too, for that screen alone.
- **Show features on** (HUD arrangement, 1.6.84): at first only what is selected shows on the HUD. **Show features on** shows all features switched on together, with only the selected one as it is; the others are **Faint** or an **Outline** with their name (at first), chosen with a button each. Pressed again: one at a time.
- **Readout 1 to 4** (1.6.84): one for each readout chosen. A layout that draws them in one row (Standard, for example) has **All readouts** to move them together, and each one can be moved and sized alone.
- **Which screen this changes** (1.7.9): HUD arrangement changes the **All modes common** screen. For one drive mode or one BC page, press it in **HUD display setting** and open **Features on / off · place · size**; the buttons are the same. Modes set up by themselves and the BC pages stay when the common screen changes (1.7.26).
- **First place** (HUD arrangement, 1.6.84): what is selected back to its first place and size (pressed twice); **Whole layout** takes all its elements along. There is no Save / load here: keep an arrangement in a favourite.
- **Save / Load** (cluster layout): save 1-3, load 1-3, reset to defaults (pressed twice), kept per design.
- Redline layouts have their own parts. Text readouts have a button each, as many as chosen (1 to 4). **M mark** (back in 1.6.89): the button at the bottom left of the layout picker (Design) shows or hides it, for the HUD and the cluster apart; off at first. It stays on when another layout is chosen, and while on it is listed on Position / size (**Upper / Lower M mark** on the cluster's Jam layouts) to be moved and sized. A BC page's and a drive mode's own screen have the same button, kept for each page or mode. Not on the cluster's Music layout. The line that was beside it is gone since 1.6.84.
- **Nixie digits** (1.6.105, the HUD only): the button beside the M mark's. The large white figures (gear, rpm, clock) glow like an old tube clock, thick and bright by day, thin and soft after sunset. Red warning figures, readouts and a layout's own coloured figures stay. On **Readouts only** the values themselves glow (1.7.27); their names and a hot red or cold blue value stay. The gear and rpm of 80s digital and Ramp and the gear of Dial glow too (1.7.59). Classic dial, Compass, AR navigation and Music have none to change. Kept for each BC page and drive mode. The phone app 1.15 has it too, with the M mark, on its Decorate tab.
- **Earlier look** (1.7.90): a button on the same screen, for the HUD and the cluster. On, the designs drawn anew since 1.7.57 show in their earlier drawings, letter sizes and places, in the list as well. Designs not drawn anew (M shift lights, Calm clock, Readouts only, Music, AR navigation and others) stay. Off at first; kept for the HUD and the cluster, and for each BC page and drive mode with a screen of its own. The phone app 1.61 has it on its Design tab.
- HUD parts stay inside what the windscreen shows; check that area with **HUD grid** in [QR log collection](#4-6-qr-log-collection).

![HUD layout position / size](../screenshots/cluster_redline/manual/t1-hud-layout-en.jpg)

![Cluster position / size](../screenshots/cluster_redline/manual/t0-clusterplace-en.jpg)

![Cluster layout position / size](../screenshots/cluster_redline/manual/t2-cluster-layout-en.jpg)

### 4-6. QR log collection

The last row of **Basic settings** (since 1.7.88; from 1.7.74 to 1.7.85 in Car settings → App and driver).

![QR log collection](../screenshots/cluster_redline/manual/t0-qrlogs-en.jpg)

**Report a problem** (1.6.43): choose what is wrong, press **Make the file** and scan the QR to get one zip: app and helper versions, which values the car sends, the changed settings, the app's events (and a warning recording from before 1.6.104, if one is left in the car). No position, destination, driver name, contact or music, and nothing is sent by itself. Needs the lead-car helper 0.14.27.

Downloads the app's records to a phone, when asking for help or tuning a feature.

| Row | What it does |
|---|---|
| QR Off / QR On | On: the lead-car helper opens a read-only page and a QR shows. Join the **car's hotspot (Wi-Fi)** with the phone and scan it. The address ends in **port 18889** (without 18889 it is another app's page: "Invalid link"). |
| HUD grid | The whole HUD picture ruled every 50 px with its x and y; a photo of the windscreen shows where it is cut off. Back or leaving the screen ends it. |
| Warning recording, Save a miss | Taken off in 1.6.104; nothing more is recorded, also where it was on. **Delete logs** deletes a road-alerts.log and message.log left over. |
| Navigation log | Taken off in 1.7.70; nothing more is recorded, also where it was on. A nav-capture.log left over may hold the places of cameras and of the car near them: delete it with **Delete logs**. |
| Phone message check | Taken off in 1.6.95: what it was for is known. It stops also where it was on; **Delete logs** deletes a phone-check.log left over. |
| Lane value check | Taken off in 1.8.8: the lane CarPlay recommends does not reach the car. Where it was on, the record stops with the update; **Delete logs** takes a nav-capture.log left over. |
| Delete logs | press again within 5 s to delete; the records no longer on the screen (road-alerts.log, message.log, phone-check.log, nav-capture.log, ar.log, power.log, economy.log) and the numbered parts (.1, .2 ...) go too |
| Probe log (CPU / memory) | While it is on, **probe.txt** has the app's CPU and memory and its own log. The ACC signal check and the car's values that 1.7.62 to 1.7.69 kept with it were taken out in 1.7.70 (helper 0.15.67). |
| Probe log (album cover check) | Since 1.6.114 (helper 0.15.23): while it is on, each song's cover file (its place, size and kind) goes into **probe.txt** under *album cover check*. A value check for CarPlay showing the note instead of the cover. The Music layout or the music line must be on; titles and artists are not kept. |
| Value checks | Taken off in 1.5.47: the Fuel economy gauge and the HUD rain badge read what they need on their own. |
| Power-off log | Only in 1.5.110 (a check of the car's power-off). Taken off in 1.5.111; **Delete logs** deletes a power.log left over. |

On the page:

- **message.log**, **road-alerts.log**: records from before 1.6.104; downloadable while left over, deleted with **Delete logs**. When a message does not show on the HUD, turn on **문제 찾기 기록** in the phone app and look at its recent list. No names, numbers or texts.
- **Electric power check** (1.6.93, only with the eDrive vehicle type or a car recognised as one): on, and driving on electricity, the screen shows the electric power and charging values as the car sends them, the largest of each, and how often the mirror lamps answered on electricity. Since 1.7.18 also the values around the moment the power was none, with the speed (**Value gone**), and the last values (power/charging). Since 1.7.45 also the battery's kW, V and A and the motor's part of it. They are gone when the car is switched off, so take a photo before.
- **nav-capture.log**: the Lane value check's old record (1.7.83 to 1.8.7). One of the Navigation log from before 1.7.70, if left over, may hold places; downloadable while left over, deleted with **Delete logs**.
- **phone-check.log**: a record from before 1.6.95; downloadable while left over, deleted with **Delete logs**.
- **economy.log**: one line a second while the Fuel economy check is on (time, speed, the values received). At most 2 MB; Delete logs deletes it too.
- **power.log**, **ar.log**: 1.5.110's power-off log and the AR navigation log; downloadable while left over, deleted with **Delete logs**.
- **services.txt**: the car's list of vehicle services (helper 0.9.0+, read only), to find why a feature does not work on another car.
- **probe.txt**: values that come only as root, such as the weather and the park distance, and whether the car offers them (helper 0.11.1+). From helper 0.12.1 its top says **what the helper reads**: whether the car offers the front camera's objects, the lanes, the radar and the traffic light camera, how many came and how long ago, and the position, ACC, parking radar and turn signal requests, so one file tells whether lane lines, side lanes and the headway work on another car.
- **Choose** (1.7.92): tick the files and press **선택한 파일 받기** to get one zip. The problem report is on the same page, which the QR of **Report a problem** opens too; **모두 선택** ticks everything.

The bottom **Weather recognition** and **Park distance** lines show what the helper receives now.

### 4-7. Evening mode

Since 1.6.29. Basic → Car settings → App and driver → **Evening mode** (in HUD lamps before 1.7.74).

![Evening mode](../screenshots/cluster_redline/manual/t0-evening-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Evening mode | **Off** (default) / B · Blue hour / RB · Purple dusk / GB · Cyan neon / Sunset to warm white | After sunset, colour is added to the bright parts of the HUD and the cluster: blue (B), red and blue (RB) or green and blue (GB). Sunset to warm white (1.6.31) changes the colours instead: see below. |

| When | From | Added |
|---|---|---|
| Day | until 40 min before sunset | nothing (as now) |
| Sunset | 40 min before to 30 min after sunset | half the night's |
| Night | 30 min after sunset to sunrise | B: blue +60 %; RB: red +50 %, blue +60 %; GB: green +50 %, blue +60 % |

- Each pixel gets colour **in proportion to its own brightness**, so black (see-through on the HUD) stays black and the colours keep their differences (the RPM steps...). Nothing is made darker: the car's light sensor dims the whole HUD at night.
- **Red is left as it is**: the red zone, red warnings and the shift light's red.
- **Sunset to warm white** (1.6.31): the colours change, the brightness stays. From 40 min before sunset the coloured parts turn **orange** (no red, so warnings stay apart) and white a little cream; at night (30 min after sunset) they turn a **pale warm white** over 10 minutes. In the first 10 minutes, from the day's colours to orange, the colours look a little faded for a moment.
- Changed: the HUD's and the cluster's layout (design), the navigation arrows, the HUD music line, the greetings. The cluster Music layout's album cover and the alert badges stay as they are.
- The sun's times come from the date and the car's position, only when the helper already sends it (nothing is read for this); else Seoul's, a few minutes apart across Korea.
- Worked out once a minute; each change goes over 10 minutes. A new level sends each picture once whole; otherwise only the changed parts get the colour as they are sent, so it costs next to nothing.
- The preview at the bottom shows **a small sample** of the HUD and the cluster (speed, gear, rpm bar, arrow, needle) at day, sunset and night (not the real screens, to keep the settings screen light); with Off, as RB.

### 4-7-1. Phone link (Android)

(1.6.65, helper 0.15.0) An Android phone's **KakaoTalk, text messages, calls, weather and battery** on the HUD. On from the start since 1.8.15 (off before); a car where it was switched off stays off. Called Messages · calls before 1.6.83. Five buttons switch each on or off; only the weather is off at first.

![A message on the HUD](../screenshots/whats-new/1.6.88/message-en.jpg)

The pictures are drawn by the app's own code, with example names and texts.

**Once**

1. Connect the phone to the car's Wi-Fi (hotspot).
2. **Basic -> Android app download** (1.7.43): scan the QR on the right. **Phone link Off / On** at the top right of that screen (1.8.15) switches the link. **Basic -> Car settings -> Sounds, phone, music -> Phone link** shows the same QR. To get only the app first, over the phone's own internet, scan the QR on the left.

   ![Android app download](../screenshots/cluster_redline/manual/t0-phoneapp-en.jpg)

3. On the page that opens, download and install the app, then press the link that connects it. On a Samsung phone that refuses the install, turn **Auto Blocker** off meanwhile.
   - **Without the QR** (1.6.91, HUD message app 1.12): in the app's connection tab press **차 찾기** (Find the car), type the **six digits** on the car's Phone link screen and press **등록하기** (Register). The phone must be in the car's Wi-Fi and that screen open. No app yet: open the address under the QR in the phone's browser. The digits change once used; after five wrong tries open the screen again.
4. In the app allow notification access. If the phone says "Restricted setting": app info -> the menu at the top right -> **Allow restricted settings**, then turn it on again.
5. Send the app's test message and look at the HUD.

**In use** (the right roller on the steering wheel): a message shows only its sender for 8 s, at the top left of the message's place. Press: the text opens large, and closes by itself after 5 to 15 s. Turn: the text moves up and down. Press again: the next message, or closed. Not opened, a message is dropped.

![Replying with the roller](../screenshots/whats-new/1.6.88/reply-en.jpg)

![Declining a call and sending a message](../screenshots/whats-new/1.6.88/decline-en.jpg)

The texts for replies and declined calls are changed in the phone app's **알림** (Notifications) tab. The phone app is in Korean only: 답장 is Reply, 전화 거절 메시지 is Message when declining a call, 문구 더하기 is Add a text, 위로 is Up, 지우기 is Delete, 시험 메시지 보내기 is Send a test message, 시험 전화 보내기 is Send a test call.

![The replies and the texts for declined calls in the phone app, in Korean](../screenshots/whats-new/1.6.88/phone-texts-ko.jpg)

- **Hold** the roller (about 0.6 s) on an open message to **reply** (1.6.74, HUD message app 1.5): turn to choose one of `I'll call you`, `I'm driving`, `There in 10 minutes`, `No reply` (1.6.77, HUD message app 1.6: write your own, up to 8, in the phone app in its **알림** (Notifications) tab; they show from the next message on); press, and it goes after 3 s; press again within them to take it back. Left alone for 10 s, nothing is sent. KakaoTalk or the text message app sends it, through the notification's own reply action. It works only while **Hold to reply** shows at the top right: not when the notification has no such action, nor for automatic texts, one-time codes and service numbers. In a group it goes to all, so the group's name shows too. **Reply sent** means that the phone handed it to the messenger. A warning on the HUD stops the 3 s. The phone app can switch replies off.
- **Weather** (1.6.83, HUD message app 1.9): with Weather on in Phone link, the weather box shows the weather now from the phone (clear, cloudy, rain, snow, fog) in the camera's place while the phone is connected. The temperature stays the car's own. Rain the wipers see still shows where the phone says dry. Without the phone, or with nothing new for an hour, the car decides as before. If the box was off it goes to Always; switch it off again under Basic -> HUD lamps -> Weather.
- **Rain and snow ahead** (1.6.83): rain or snow within 12 hours shows in the caller's place for 6 s ("Rain ahead from 3 PM"), once each a drive and once more within 40 minutes of it. The greeting comes before the phone connects, so it shows after that.
- **The place and the weather service**: the car tells the phone its place rounded to about 5 km, and the phone asks [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0) over its own internet. The phone's location permission is not used. Open-Meteo keeps its request logs for 90 days. With Weather off no place is sent.
- **Phone battery** (1.6.83): told once at 15 % while not charging; again after it was charged or above 20 %.

  ![Rain news, snow news, phone battery](../screenshots/whats-new/1.6.88/news-en.jpg)

- **Decline a call and send a message** (1.6.88, HUD message app 1.11): while a call rings and the HUD shows **Hold down: Decline, send a message**, hold the roller for the list of texts. Turn to choose and press: the call is declined and the text goes after 3 s. Press again within them to cancel the text only. The last item declines without a text. The phone must allow the app phone, call log and SMS access. Texts go only to calls from mobile numbers; service numbers, landlines and withheld numbers are only declined. The phone plan may charge for them. A VoiceTalk call is declined only when KakaoTalk's notification has a decline button, and answered in KakaoTalk only when that person's notification can be replied to. Without the controller gate (`mgu-inputgate` 1.3.0) the call is declined as soon as you hold, and the text is chosen after that. The phone app's **시험 전화 보내기** (Send a test call) lets you practise without a real call.
- **The phone app's tabs** (1.6.78, HUD message app 1.7): 알림 (메시지 before 1.9: what shows on the HUD, the replies, a test), 일정 (the calendar), 연결 (the car, notification access, updates, the notes for finding a fault).
- **꾸미기 (Decorate) tab and From phone** (1.6.98, HUD message app 1.13): up to eight named HUD screens made on the phone: the design and its readouts, places, sizes and colours (parts are dragged in the picture), what is shown. The car's present screen can be saved too. In the car press **From phone** in HUD position / size, Favorites, BC mode or a drive mode. Wherever it goes, the whole screen is kept, the features' settings too (the drive modes since 1.7.4). **Undo** brings back what was there. The list shows only while the phone app and the car are connected; otherwise there is a QR for a shared screen. A screen made for the other HUD size (small, large) comes without its places and sizes. The stock ACC display's place is set only in the car. Into BC mode, step by step: [5-3-1](#5-3-1-bringing-a-screen-designed-on-the-phone-into-bc-mode).
- **Sharing a screen** (1.6.112, HUD message app 1.19): open a saved screen and press **이 화면 공유하기** (Share this screen) for a picture with a QR code, or the code alone. The receiver presses **공유받은 화면 넣기** (Add a shared screen) in the Decorate list, chooses the picture or pastes the code, sees it first and saves it as a new screen. No screen name and nothing personal is in it. **HUD position / size → Back to before** in the car, pressed twice, brings back the screen before it was taken over.
- **A shared screen without the phone app** (1.7.8, iPhones too): save the shared picture on the phone and connect the phone to the car's Wi-Fi (hotspot). **From phone** in the car shows a QR; the phone's camera opens its page. Choose the picture or paste the code there, look at the screen in the car and press **Change to this screen** (or put it into that favorite, BC page or drive mode). **Undo** brings back what was there. The picture is read on the phone, and only the code goes to the car. The page closes after 30 minutes or with **Done**.
- **The phone app updates itself** from app 1.7 on: allow it once in the 연결 tab, and a new version installs by itself while the phone is not with the car (Android 12 or later). Where the phone wants to ask, open the app and press install. Samsung's **Auto Blocker** stops it while on. New versions come from this repository on GitHub; nothing of the phone is sent.
- KakaoTalk, texts and calls are also in Basic -> HUD position / size -> **HUD arrangement** (1.6.78).
- A message covers only its own place; the layout beside it stays (1.6.84; the whole HUD before).
- **Emoji** show between the letters (1.6.71, HUD message app 1.2), as the phone draws them. KakaoTalk's own emoji, told by names such as "(슬픔)", become the closest ordinary ones (app 1.3). A **picture** in the phone's notification shows at the right of the text; when KakaoTalk only writes that a photo or a sticker was sent, there is none to show.
- **Today's schedule** (1.6.73, HUD message app 1.4): each time the phone gets into the car's Wi-Fi it sends the titles and times of today and the seven days after it. The greeting comes before the phone is connected, so the car keeps the last list and shows that. If the phone then has another one, the change shows once in the caller's place. The setting is in Basic → Car settings → App and driver → Settings per driver.
- **While the phone rings** a line at the top left of the message's place (1.6.84; at the bottom before) says who calls (the number when not saved; KakaoTalk's VoiceTalk and FaceTalk too), and goes when it is answered or over. It comes before a message, which waits. Calls and VoiceTalk can be switched off apart in the phone app. The car's own call card on the HUD comes first.
- **Position / size in HUD arrangement** moves and resizes KakaoTalk, texts and calls as one, whichever is selected (1.6.84); each is switched on and off by itself, also for one drive mode or BC page (1.7.10): the preview is the opened message, the largest; the sender's line, the caller and the phone's other news show at its top left corner. The letters stay as large whatever its size: a larger one shows more of the message. At 100 % it is a sixth of the HUD, at its upper right at first; only its own place is covered, the layout beside it stays. A place set before 1.6.84: press First place twice and set it again.
- **Message text size** (1.6.84, on the car's Phone link screen): the message's letters, 60 to 150 %; smaller shows more rows at once. A sample shows on the HUD for 8 s when it is changed.
- Vehicle alerts, cut-in and pedestrian warnings, a red blind spot, closing in fast on the car ahead, the parking radar and a door open while moving come first; the message comes back after them.
- **Test message** on the car's screen checks the roller without a phone: the **Roller** count goes up when the car sends it.
- If the car's own list opens too, appsKOR's **controller gate (mgu-inputgate) 1.3.0 or later** is needed.
- What the phone hides in its notifications is not on the HUD either. From Android 15 the phone hides one-time codes. Emoji pictures are left out.
- Messages and the schedule go encrypted to the paired car only; messages are not kept anywhere (the schedule is, as above). The key is in the QR code: do not send a photo of it to anyone.
- With the car on the phone's own hotspot it works too, but scan the QR again when the hotspot's address changes.

### 4-8. The HUD's Music looks and lyrics

(1.6.45) The HUD's **Music** layout has six looks, chosen from pictures: pick **Music** in **HUD display setting → design** and they open; later the **Choose the music look** button under the list opens them. The lyrics have no switch of their own: they come with a look that shows them.

- **No lyrics**: the whole cover (its blurred self at both sides, a little darker for the night) / the cover and the title (as before, the default).
- **Lyrics**: a small cover and two lines / one line and the title / three lines (before, now, next) / the lyrics only, very big. Three dots light up in the last three seconds before the words.
- **The cluster** (1.6.46): its Music layout has its own three looks: the whole cover (as before, the default), a small cover and three lines, the lyrics only. The readouts stay; a song without lyrics shows the whole cover.
- **Cover colour** (1.6.50, HUD): the button in the bottom row; each press takes the next: **Off** (red line, white lyrics, as before) / **Song line** / **Line + lyrics** (default). The song's line and the lyrics line now take the main colour of the album cover, made light enough to read. A black-and-white cover, or none, stays red and white; the whole cover alone has nothing to colour. The cluster's lyrics stay white.
- **A song without lyrics** (1.6.47): with a lyrics look chosen, the **Without lyrics** button (cluster: **Song without lyrics**) chooses what shows instead. HUD: the cover and the title (default), the whole cover, the title only. Cluster: the whole cover (default), a small cover and the title, the title only. It also shows for the seconds the lyrics take to come, and for the first five seconds of every song even when its lyrics are here (1.6.48).
- **BC mode and drive modes** (1.6.47): each BC page and each drive mode can have its own look: **Choose the music look** in that screen's menu.
- **Timing and fetching**: 0.5 s earlier or later, for **this song only** (up to 10 s, kept with the song) and for **all songs** (up to 5 s, for the phone's and the car's delay).
- **It needs the internet**: with an Android phone, the **HUD message app (1.44 or later)** linked with the car fetches them over the phone's own internet (1.7.38), no hotspot needed; the screen says **over the phone app**. From app 1.45 it looks for the car as soon as Android Auto connects and starts within a minute of linking. Without the app, or with an iPhone, connect the car to the phone's hotspot in the Store's Wi-Fi settings. Android Auto or CarPlay alone is not enough. Lyrics fetched once stay in the car (up to 500 songs) and need no internet again; songs heard offline are fetched when it is back.
- "The car is online, this app is not": install the app again in the Store.
- They come from the public site lrclib.net. Only the title and the artist are sent. Some songs are not there, and words of a version more than 3 s longer or shorter are not used; the Music layout is then as before.

---

## 5. HUD display setting

![HUD display setting](../screenshots/cluster_redline/manual/t1-hud-en.jpg)

From 1.7.9 you **choose the screen first**, then set its design, extra values, features and places in one menu. What you had set stays as it was; nothing needs setting again.

| On the first screen | |
|---|---|
| All modes common / Sport / Comfort / Eco / Other modes | opens that screen's menu. How it is set now stands under its name. [5-1](#5-1-drive-mode-display) |
| BC pages | each page by itself. iDrive 7 / iDrive 8 is chosen in **Car settings → Car and units**. [5-3](#5-3-bc-mode-screens) · a screen designed on the phone [5-3-1](#5-3-1-bringing-a-screen-designed-on-the-phone-into-bc-mode) |

### 5-1. Drive-mode display

![The menu of one drive mode](../screenshots/cluster_redline/manual/t1-hud-modes-en.jpg)

**The order**: set **All modes common** first, then only the modes that differ. A mode set up by itself follows the common screen no more (1.7.26).

| Group | Drive modes in it |
|---|---|
| Sport | Sport, Sport+, Sport Individual, PHEV Sport, Boost |
| Comfort | Comfort, Comfort+, Comfort Individual, PHEV Hybrid, a mode not known yet |
| Eco | Eco Pro, Eco Pro+, Eco Pro Individual, PHEV Hybrid Eco |
| Other modes | Adaptive, PHEV Electric, Battery control, off-road and the rest. **As Comfort** by default |

**On the HUD**: each mode gets **Redline app / Stock display / Favorite / BC mode**. With Redline app these buttons show:

| Button | |
|---|---|
| Its design | the look of the HUD. [5-2](#5-2-design-and-auxiliary-information) |
| Extra values | boost, torque, temperatures and so on. [5-2](#5-2-design-and-auxiliary-information) |
| Features on / off · place · size | switches features such as headway, traffic light and weather, and moves and sizes every part, as in HUD arrangement |
| From phone (phone app · QR) | puts in a screen made on the phone or shared with you. **Back to before** (pressed twice) shows afterwards |
| Suggested arrangement (All modes common) | places the features in use apart from each other; pressed again, as before |
| Follow the common screen (drive modes) | deletes this mode's own screen; it then follows the common screen again. Pressed twice. With nothing set apart it is dim and reads **Following the common screen** |

- **A mode set up by itself is wholly apart** (1.7.26). Change anything in Sport and its design, extra values, features, places and sizes are all kept for Sport. Changing the common screen or another mode leaves it as it is from then on. The first screen says **Own screen**, or for one taken from the phone the name it has there (1.7.88), with **edited** once it is changed in the car; one that came by QR has no name and says **Received screen**; what differs from the common screen has an orange dot on its button.
- The **orange dot** on a button: it differs from all modes common now. Since 1.7.88 this is said under the buttons, and the BC pages have the dots too. What has no dot is kept apart as well and does not follow the common screen.
- **A mode never set up by itself** follows the common screen. **Follow the common screen**, pressed twice, takes a mode back to that.
- **Modes set up before**: up to 1.7.25 only what was changed in a mode was its own and the rest followed the common screen. The first time the app is opened in 1.7.26, such a mode is kept **just as it shows then**, and follows the common screen no more.
- **Done / Back**: changes are kept at once and **Done** goes back to the first screen. **Back** takes back what was changed since this menu opened (pressed twice); with nothing changed it just leaves.
- **Favorite** (1.6.80, the HUD and the cluster each): every press is the next slot with something in it. In that mode the display shows as the favorite has it: the HUD with its layout, readouts, places and sizes, features and navigation look, the cluster with its screen. Your settings are not overwritten; another mode goes back to what it is set to. What fits the car and the phone stays as set (headway correction and unit, tyre limit, ACC area), and so does Phone link as a whole. **Calls, KakaoTalk and texts** are each favorite's own since 1.6.110 ([8](#8-favorites)). To change it, change the settings and register that slot again. Loading a favorite leaves the modes' favorite numbers as they are.
- **Stock display** (since 1.7.14): only the car's own HUD shows in that mode. Everything of the app on the HUD is hidden: guidance, alerts, turn signals, lane lines (also with that mode chosen for them), headway, weather, messages and calls, the driver greeting. Alert sounds and the cluster stay. For guidance and alerts alone over the car's own HUD, set the mode to **Redline app** with the HUD layout **No layout**.
- Stock display, a favorite or BC mode does not delete the screen made for a mode; it shows again with Redline app.
- Sounds, Phone link as a whole, the speed camera list's settings and the stock ACC area are common to every mode.
- BC mode keeps one set of BC page screens for every drive mode.
- Examples: **only in Sport** = Sport Redline app, the rest Stock display. **Stock only in Sport** = Sport Stock display, the rest Redline app.

### 5-2. Design and auxiliary information

![HUD design](../screenshots/cluster_redline/manual/t1-hud-design-en.jpg)

Press the screen to change in HUD display setting, then **Its design** or **Extra values**. The choice goes into that screen only; in **All modes common** it shows in every mode that follows it.

- The first two, **Jam top alert bar / Jam circle alert**, are this app's own designs; the rest are the Redline app layouts (17 on the HUD, 19 designs in all). Pictures: [12. All designs](#hud-19). Each tile says **Gauge support** or **Text only** at its top right.
- **Pedal gauge** (1.5.44, HUD only): a BMW-style economy gauge showing how far the accelerator is pressed (0-100 %, orange over 75 %). When the car recuperates with the foot off, the right segment and the battery light cyan and `CHARGE` shows. The car sends no km/L, so the pedal stands in for it. Read by the lead-car helper (root). The gear on the left can be hidden in Position / size.
- **Fuel economy gauge** (1.5.46, HUD only): like the car's own economy gauge. The bar shows the live km/L (0-60, ticks at 15 / 30 / 45), worked out from the injected fuel and the speed; the trip average is a cyan marker across the bar with AVG and its number next to it (a white line and Ø before 1.7.60) (the cluster's own average). The big number is the live km/L; 99.9 with the bar full while the fuel is cut (foot off) or the engine is off (auto start-stop too), -- standing with the engine running. The right segment lights while the car recuperates. The live km/L needs the lead-car helper (root); the average comes without it. The chosen readouts show under the scale (on the Pedal gauge too, from 1.5.46). From 1.5.98 the live km/L changes at most twice a second.
- **Music** (1.5.53, HUD; the cluster too from 1.6.17): the song playing (USB, Bluetooth, Android Auto, CarPlay): its cover picture at the left, the title (a long one on two or three lines, smaller, 1.5.54), the artist and the source. Where the source gives the song's length (USB and others), the time played, a line and the length are under it (1.5.55). A paused song's title is grey; with nothing playing it says *No music*. It needs the lead-car helper 0.13.23, which reads the car's media player as root and makes the cover small (Android Auto's PNG, USB's JPEG since 1.5.55). Without a cover, or one it cannot read, a note shows. A small version over any layout (cover, title, artist; a long title on two lines, 1.5.58): Basic → HUD arrangement → **Music** (off / on, its place under HUD position / size → HUD features). If the music from the USB inside the centre box does not show, turn on **Centre-box USB** on the same screen (1.6.12, helper 0.14.14): the helper reads 3 more USB places (instances 3, 33 and 34), keeps only the one where a song comes and remembers it. About 20 MB while it looks, about 7 MB after; off gives it back at once.
  - **Music on the cluster** (1.6.17): chosen for the cluster, the album cover fills the display, with no gear: the picture at the display's full height in the middle, both sides the same picture blurred and darkened. It is drawn again only when the picture changes; with no music the cluster's own screen shows. From helper 0.14.17 the picture comes at 192 x 192, sharper (the HUD's Music too). The title and artist stay at the top of the blurred side at the left (1.6.18), the cover not covered. Paused for more than 2 s, the whole display dims with a large pause sign in the middle (1.6.19). From 1.6.20 the title is right-aligned against the cover, and the cluster's Auxiliary information (torque, power, boost, oil ...; Text or Gauges, both shown as text) shows on the blurred sides: one at the left, two left and right, three or four two at the left; those at the left right-aligned, those at the right left-aligned, both against the cover, from the bottom. A number repaints only the numbers over the kept picture, 4 times a second at most; Auxiliary information off shows none.
- **Readouts only** (1.4.54): the chosen auxiliary items big, without the RPM picture: up to three in a row, four two by two; cold blue, hot red. The RPM only as a thin bar from 1,500 rpm before the shift point. For example: oil, coolant and gearbox oil temperatures alone.
- **One press selects** (1.5.19): a press on a layout selects it. The 1.5.2 try-out (a press showed it on the HUD / cluster, a second selected it) was taken out to make the app close less.
- A design chosen goes back to that screen's menu (1.7.9), the extra values and features as they were. To change the values press **Extra values**: **Gauges** (up to 2) / **Text** (up to 4) / **No auxiliary information**. They are placed in the order you press them, and saved only with **OK**.

| Auxiliary information | What it is |
|---|---|
| Boost | Boost pressure (bar) |
| Torque / Power* | Engine torque; power estimated from torque and rpm |
| G-force | Lateral and longitudinal acceleration |
| Coolant / gearbox oil temperature | °C (1.3.106). The gearbox oil is read, read only, from the gearbox unit (EGS, ZF 8HP), else from the car's signal; `--` when the car has neither |
| 12 V battery charge / battery voltage | The 12 V battery (not the high-voltage battery) |
| High-voltage battery charge | The drive battery of a plug-in hybrid or electric car, % (1.6.113). Empty in other cars |
| DPF soot / distance since DPF regeneration | On diesel cars only (1.7.16), g and km. [DPF regeneration](#dpf-regeneration-diesel) |
| Phone battery charge | The Android phone's battery, % (1.6.116). Phone link must be on and the HUD message app installed. As a gauge on the Cluster Redline layout: a phone whose screen fills from below, with a flash of lightning while it charges, red from 15 %, yellow to 30 %; other layouts draw their own bar. The phone tells it about every 3 minutes and as soon as it changes (phone app 1.36; also with **배터리 지금 보내기**, Send the battery now, in its 알림 tab); `--` when it has not for 30 minutes. Not for the iPhone |
| Gear position | The gear mode and number, such as `D4`, `S1`, `M1` (1.7.27); P, R and N too. Text without a bar; not offered for the gauges of Hexagon and Classic dial |
| Average consumption / average speed / trip time | Trip (journey 1) values |
| Clock | Horizontal gauges only. UTC+9 (Korea) / head-unit time |

A value not received yet, or too old, shows as `--`. Missing values are never estimated.

### 5-3. BC mode screens

![HUD BC mode](../screenshots/cluster_redline/manual/t1-hud-bc-en.jpg)

With **BC mode** chosen for a drive mode, the Redline screen follows the stock BC pages as you step them with the **BC button** on the left stalk.

- Choose **iDrive 7 / iDrive 8** in **Basic settings → Car settings → Car and units → iDrive version**, then press the page to decorate under **BC pages** on the first screen of HUD display setting.
- **On the HUD**: **Follow the common screen** (1.7.88: the common screen shows, also as it changes later) / **Its own screen** (the one made here) / **No change** (what showed before the press stays). **This page now** puts the count right when it is out of step.
- **Its design**, **Extra values**, **Features on / off · place · size**: all kept for that BC page only. The other pages and the drive modes stay.
- **Feature settings** (1.7.72, on a drive mode's and the common screen too): pick a feature from the list and its colours, styles and alert limits open. What you change is kept for this screen only. The alert sounds, the headway distance correction and the phone link on / off are one for the car. Since 1.7.91 **Turn zoom map, On the hour, Give way to ACC and the 0-100 screen** are here too, set for each screen. The turn zoom map and On the hour follow the common screen until changed here. Since 1.7.93 the danger alerts and the other alerts (vehicle alerts, door-open warning) have a row each, and overlap and border are on [one screen](#overlap-and-border).

  ![Feature settings](../screenshots/cluster_redline/manual/t1-hud-detail-en.jpg)

- A BC page that follows the common screen says **Same as common** in green on the first screen. Change anything on it and that page alone is its own: it follows the common screen no more. **Follow the common screen** takes it back, and what was made stays under **Its own screen**. **Take the common features**, which copied them once until 1.7.80, is gone. The stock ACC area is always common; since 1.7.88 it is moved in Car settings only.
- A BC screen made with 1.7.3 or before and not changed since goes on showing the common features. Any change here keeps the features as they are then for that page too.
- **From phone** (1.6.99, HUD): keeps a screen made on the phone for that page, its feature settings (on and off, place, size, colour) included. Step by step with pictures: **[5-3-1. Bringing a screen designed on the phone into BC mode](#5-3-1-bringing-a-screen-designed-on-the-phone-into-bc-mode)**
- The car does not say which BC page shows, so the app follows the stock order by **counting the presses**. Presses are counted whenever the app runs, BC mode or not.
- **The car shows page 1: match** (1.7.30): the easiest way to put the count right. Step the cluster to its first page with the BC button (iDrive 7: no display, iDrive 8: the reduced view) and press this: the HUD goes to page 1 at once and the count goes on from there.
- **BC page at the app start** (Car settings → HUD and cluster): whether the count begins at page 1 or at the page reached last when the app starts again. It changes nothing now.
- **BC button check**: whether the stalk value changes when you press BC, and the count.

![BC button check](../screenshots/cluster_redline/manual/t1-bccheck-en.jpg)

### 5-3-1. Bringing a screen designed on the phone into BC mode

Make a HUD screen in the phone's **HUD Message** app, save it, then press **From phone** in the car to put it on the BC page you want. The screen shows on that BC page only.

This is for HUD Redline 1.6.99 and HUD Message app 1.13 or later. The pictures are drawn on a PC by the apps' own code, with example names and numbers. Not yet tried in a car. The phone app is in Korean only, so its button names are given in Korean with their meaning.

#### In short

1. Phone: make a screen in the **꾸미기** (Decorate) tab and press **저장** (Save).
2. Car: **HUD display setting**, press the page you want under **BC pages**, then **From phone**.
3. Car: pick the saved screen and press **Done**.

#### What you need for From phone

| Needed | Where to check |
|---|---|
| HUD Redline 1.6.99 or later | the top right of the car app |
| Lead-car helper 0.15.15 or later | updated in the Store together with HUD Redline |
| HUD Message app 1.13 or later (Android) | the phone app's **연결** (Connection) tab |
| The phone connected to the car | connect the phone to the car's Wi-Fi with **Phone link** on in the car (on from the start since 1.8.15) |
| BC mode | **HUD display setting**: press the drive mode you use and choose **BC mode** |

Installing the phone app and connecting it for the first time is in the [installation guide](INSTALL-HUD-REDLINE.md#step-4-install-the-hud-message-app-android-phone). Making and saving screens works without the car. The connection is needed only when you press **From phone**.

#### Make a screen on the phone

Open the **꾸미기** (Decorate) tab of the HUD Message app. It keeps up to eight screens.

![The saved screens, the design and the readouts, in Korean](../screenshots/guide/phone-bc/1-phone-design.jpg)

1. Press **새 화면 만들기** (Make a new screen). To start from what the car shows now, press **지금 차 화면 가져와 저장하기** (Take the car's present screen and save it) while connected to the car.
2. Type a name in the box at the top. The car's list shows this name.
3. **디자인** (Design): pick the HUD's look, then scroll down for the auxiliary information (boost, torque, oil temperature and so on).
4. **표시 항목** (Shown items): at the top, under **레이아웃** (Layout), the parts of the design in use with the M mark and the nixie digits, names only side by side: pressed, a red light comes on and the part is on the HUD; pressed again, it is off (HUD message app 1.59). Under it, switch the features on the HUD on and off, such as headway, weather and turn signals. The kinds and their order are those of the car's **Features on / off · place · size** screen (1.7.11, app 1.28); the alerts from the cut-in to the battery are in the one 위험 알림 (Danger alerts). A name pressed opens its settings under it (1.7.0, HUD message app 1.21). Limits not chosen there (tyre pressure, temperatures) stay as set in the car. Since app 1.23 what is changed and saved here goes into every saved screen and into new ones; the design, places and sizes stay each screen's own.
5. **배치** (Arrangement): tap a part in the picture and drag it with your finger. **전체 레이아웃** (Whole layout) in the list moves and sizes the layout as one (on the bar and the circle alert since app 1.41). Its size and colour are below the picture. On its side the phone shows the picture large; with the phone's auto-rotate off, **가로모드 전환** under the tabs turns it, and **세로모드 전환** under the picture or the back key brings it back. **여러 개 선택** or a long press chooses several parts, moved together with their distances kept. The size is the whole, or the width or the height alone where a part can be stretched. KakaoTalk, texts and calls share one place and one button (app 1.29). With the design **음악** (Music), **표시 항목** (Shown items) has the lyrics on or off and their look. **선택 안 함** (No layout), the first under **디자인** (Design), shows only the features that are on, no layout (app 1.30; in the car app 1.7.13 the last of the layouts).
6. Press **저장** (Save) at the bottom.

![The shown items and the arrangement, in Korean](../screenshots/guide/phone-bc/2-phone-place.jpg)

- The hatched areas are where the car shows its own speed, traffic sign and cruise control (ACC). They are best left empty.
- The arrow at the top right undoes the last change.
- For another screen like one you have, press **기존 화면 복사해서 만들기** (Copy a saved screen) in the list and choose it. With a screen open, press **복사해서 새 화면 만들기** (Copy into a new screen).

#### Take it over in the car

**1)** In **HUD display setting**, pick your car's **iDrive 7** or **iDrive 8** beside **BC pages** and press the page the screen is for. The picture uses the Trip data page.

![The BC pages in HUD display setting](../screenshots/guide/phone-bc/3-car-menu-en.jpg)

**2)** Press **From phone (phone app · QR)**.

![The menu of the BC page](../screenshots/guide/phone-bc/4-car-bc-list-en.jpg)

**3)** The screens saved on the phone appear. Press the one you want.

![Picking a screen](../screenshots/guide/phone-bc/5-car-choose-en.jpg)

**4)** When **Taken over** shows in green, press **Done**. If it was the wrong one, press another screen or **Undo**. Undo works only until you leave this screen.

![After taking it over](../screenshots/guide/phone-bc/6-car-taken-en.jpg)

If you change your mind later, press that page's **Back to before** twice. For another page, do the same there. One screen can go on several pages.

#### A BC screen's features and the common ones

A screen taken over holds its design, extra values, places and sizes and also its **features** (headway, traffic light, weather, turn signals, lane lines, navigation, warnings, calls / messages and so on), all kept for that BC page only. So each BC page can have other features, and changing **All modes common** does not change it.

![The difference on the HUD](../screenshots/guide/phone-bc/9-hud-en.jpg)

In this example the phone's screen has the traffic light and the weather off, the turn signals on, and the headway moved to the left.

**To have a page just like the common screen**, press **Follow the common screen** on it (1.7.88). Its design, extra values and features are the common ones, also as they change later. Change anything there and it is kept for that page from then on. A screen made before is not deleted: **Its own screen** brings it back.

![Follow the common screen](../screenshots/guide/phone-bc/8-car-common-en.jpg)

#### Change it in the car afterwards

Press that page and use **Its design**, **Extra values** and **Features on / off · place · size**. The changes are kept for that page only.

![Changing it in the car](../screenshots/guide/phone-bc/10-car-edit-en.jpg)

Changes made in the car do not reach the phone's screen. Changes made on the phone do not reach the car by themselves either: press **From phone** again. The phone's screen then replaces what you changed in the car.

#### What is not taken over

- **The place of the stock ACC display**: shared by all screens, and set in the car.
- **Values that fit the car**: the limits for the battery and ice warnings, the time of the rest alert, the speed camera and road alert settings and so on stay as set in the car.
- **The cluster**: only the HUD screen is taken over.
- **Places and sizes made for the other HUD size**: a screen for the small HUD (G29 Z4) taken over on a large HUD, or the other way round, comes without its places and sizes. The list says so in orange.

#### From phone in other places

| Where | What it takes |
|---|---|
| BC pages | the layout and the features (that page only) |
| HUD position / size, All modes common | the layout and the features (changes the common screen) |
| Drive modes | the layout and the features (that mode only, 1.7.4) |

#### When From phone does not work

**A QR shows instead of the saved screens.** The phone app and the car are not connected. Connect the phone to the car's Wi-Fi and open the HUD Message app; the list then takes the QR's place. Its 꾸미기 (Decorate) tab shows the connection. Without the phone app, that QR takes a shared screen (1.7.8).

![When not connected](../screenshots/guide/phone-bc/12-car-qr-en.jpg)

**It says "No screen is saved on the phone yet".** Make a screen in the phone's 꾸미기 (Decorate) tab and press **저장** (Save) as well.

**I took it over but the HUD is the same.** Check that the present drive mode is set to **BC mode**, and that the present BC page is the one you put the screen on. The car does not say which page shows, so the app follows the number of BC presses. If it is out of step, press the page the cluster shows, then **This page now**.

**I moved a feature on the common screen and the BC page did not change.** A BC page keeps its features by itself. Change it on that page, or press **Follow the common screen**.

**Does the screen go away when the connection is lost?** No. It is kept in the car and shows without the phone. It also stays in the car when you delete it on the phone.

**I no longer want this screen.** On that page press **Back to before** twice, pick another design, or press **No change**. No change means the HUD stays as it is when you step to that page.

### 5-4. 0-100 screen

![0-100 screen](../screenshots/cluster_redline/manual/t1-launch-en.jpg)

Switched in **HUD display setting → a screen → Feature settings → 0-100 screen** (off by default). In All modes common it is for every screen that follows it; a drive mode or BC page of its own is set there by itself (1.7.91; at the bottom of the first screen before). It shows the speed (large), the acceleration in g with its bar, and the 0-100 km/h time.

![0-100](../screenshots/cluster_redline/manual/hud-launch-en.jpg)

- Timed from moving off after standing (under 1 km/h for 0.5 s or more) to 100 km/h. The time runs while driving and stays at the end; **NEW BEST** for a best run.
- Slowing 10 km/h or more below the top speed, or over 30 s, drops the run.
- The best run and the last 10 (date, time, run, against the best) are in **Car settings → HUD and cluster → 0-100 runs**. **Clear the runs** is there too and needs a second press.
- Its place: HUD arrangement → 0-100 screen.

### 5-5. HUD · hide Map

![Hide Map](../screenshots/cluster_redline/manual/t1-hidemap-en.jpg)

Whether the Redline HUD covers the stock map's HUD map (Map on cluster and others):

- **In Sport only** (default): while the Redline HUD shows in Sport.
- **Whenever the Redline HUD shows**.
- **Do not hide**.

The cruise control (ACC) showing does not change it.

Since 1.7.39, while a danger alert, a vehicle alert, an open door, the parking radar, the greeting or the goodbye shows, other apps' HUD pictures are hidden whatever this is set to. The car's own displays are not.

### 5-6. HUD · give way to ACC

![HUD · give way to ACC](../screenshots/cluster_redline/manual/t1-acc-en.jpg)

| Row | Choices | What it does |
|---|---|---|
| Give way to ACC | Off / On (default) | Set in **HUD display setting → a screen → Feature settings → Give way to ACC** (1.7.91; at the bottom of the first screen before). In All modes common it is for every screen that follows it; a drive mode or BC page of its own is set there by itself. While the car's cruise control (ACC) shows, every Redline HUD picture that touches the **stock ACC area** is hidden (since 1.7.71 the HUD layouts, the rev display, the guidance, the turn map and the turn signals too). Parts beside the area keep showing. **Alerts stay**: the speed / camera alert, danger alerts, parking radar, door-open warning and blind spot signs. Messages and calls whose place touches it come after the ACC has gone. |
| Stock ACC area | place / size | **Basic settings → Car settings → HUD and cluster → Stock ACC area**. Move and size that box to where your car draws its ACC; 228, 198 · 112 × 130 by default (since 1.7.79, less at the top; the bottom of an area placed by hand stays). A dashed box (ACC) shows on the HUD while placing it. All screens share one place; since 1.7.88 it is changed here only. |

- They come back 2 s after the ACC goes.
- The lead-car helper reads the ACC from the car's FASuS signal. Cars send different bytes, so **ACC now** on the screen HUD · give way to ACC (also with the part selected in Features on / off · place · size) shows them as read; it counts as on when the **first or third byte** is not 0 (e.g. off `00 40 00`, on `13 40 80`). Since 1.7.62 it says **No ACC signal** when nothing has come.
- If pictures disappear with the ACC off, send a photo of that line.

---

### 5-7. HUD now

The orange line below the list says what the HUD does now and why (1.5.104). Look here first when the HUD shows nothing.

| Shown | Meaning |
|---|---|
| Redline shown | the app draws on the HUD |
| Waiting for HUD area | waiting for the HUD's place |
| Waiting for cluster renderer (cluster-render) | not connected to the renderer (`cluster-render`); check it in the Store |
| Renderer quarantined this app until the next ignition · reason | cluster-render 0.9.0's loss guard keeps the app off; it ends once the car has been off for more than 2 minutes. probe.txt ends with `## cluster-render` for the details |
| not shown (`renderer_refused`) | the car did not take the HUD's picture (its picture memory full with many features on, for example): the features show, the layout and the guidance do not. The app makes the picture smaller and asks again every 30 seconds (1.7.77). If it stays, switch off features you do not use |
| not shown (reason code) | not drawn on purpose: the drive-mode setting, giving way to guidance, and so on |

## 6. Cluster display setting

![CLUSTER display setting](../screenshots/cluster_redline/manual/t2-cluster-en.jpg)

Much like the HUD tab; the cluster and the HUD each have their own output, design, readouts and places.

- Default: **Sport = Redline app**, the others stock.
- To show on the cluster, the car's **central display area** must be **Map view or Off**.

### 6-1. Drive-mode display

![Cluster drive-mode display](../screenshots/cluster_redline/manual/t2-cluster-modes-en.jpg)

The cluster has no **All modes common** screen (1.7.9). Press Sport, Comfort, Eco or Other modes and set each one; changes are kept for that mode only.

- **On the cluster**: **Redline app / Stock / BC mode** (1.7.89). With **Stock** Redline steps aside and the car's own cluster shows; Map on cluster's map is switched on or off apart. A favorite chosen before stays until another one is pressed.
- **Its design**, **Extra values**, **Place · size**: that mode's cluster screen.
- **The same in other modes**: copies this mode's design, extra values, places and sizes to the modes you choose. Giving way to Map on cluster is not copied.
- **Give way to Map on cluster**: [6-5](#6-5-cluster--give-way-to-map-on-cluster)

The cluster screens you had set show in each mode as before.

### 6-2. Design

![Cluster design](../screenshots/cluster_redline/manual/t2-cluster-design-en.jpg)

The cluster has **22 designs** (pictures: [12. All designs](#cluster-20)): Jam top alert bar, Jam circle alert and 20 Redline app layouts (Standard, 80s digital dash, Arc (F80 M3/M4), Ramp (G80 M3/M4), Dial (E60 M5), M shift lights, Data logger, Analog needle, G-force + RPM rings, Mode ribbon, Hexagon, Sport dial, Classic dial, Tyres & trip, Calm clock, Compass, Readouts only, **Route & standstill**, **Lane lines**, **Animation**). 1.5.26 took out VFD glow, Vector arcade and Luxury arc (HUD and cluster), and Retro VU meters, Navigation focus and G-G trail (cluster); one in use goes back to the app's own design (Jam). Animation is always last.

**Lane lines** (1.7.66, cluster only): the HUD's lane picture filling the centre of the cluster, with the lanes beside yours, the cars around, the car ahead and its distance, and your speed and gear at the top left. **Choose the lane look** under the layouts: **Basic**, **Basic+** or **8-bit**; **Side lanes** are switched at the bottom of that screen (since 1.7.88, common + own): with **Applies to: all modes common** every mode and BC page that follows changes too; pressed once, **Applies to: this screen only** keeps them for that drive mode or BC page. It need not be the look of the HUD. The road is always straight here. The HUD's lane lines can stay off. It needs the lead-car helper; until the camera's lanes come, the car's own display stays. As with the other designs, **Place · size** moves, sizes and switches off the whole, the lane picture, the speed and the gear apart, and the **Extra values** (1.7.97), two as gauges or up to four as text, show under the speed and under the distance, each a part of its own too.

![Lane lines on the cluster](../screenshots/cluster_redline/manual/cluster-lanes-en.png)

**Route & standstill** (1.6.44, cluster only) changes by itself with what you do:

- **Driving with guidance**: the turn's arrow, the distance with a bar that runs out, the road, and the car ahead. The arrow is the HUD guidance's own picture, in the style and colours chosen for it (junctions, highway exits and roundabouts too). Under 100 m the distance turns green; nothing grows or moves.
- **Driving without guidance**: the last three upshifts with the highest engine speed before each, and the highest of this drive.
- **Standing**: the traffic light the camera sees (the gear without one), how long you stand, the gap to the car ahead.
- **Moving off**: the light turns green or the car ahead pulls away while you stand: **GO** with a green edge round the display. Not for a car ahead creeping on at a red light, nor in P. The car ahead part follows the headway's moving-off alert setting and needs the lead car helper.
- **Position / size**: picture, big text, car ahead and bottom line move, size and hide on their own, in the same place on every page. **Show: route / shifts / standing / moving off** puts that page with sample values on the cluster, parked too.
- It stays on during guidance whatever **Give way to Map on cluster** is set to, and has no auxiliary values.

**Calm clock** (1.3.71, cluster and HUD): the time big and thin with its date, up to four readouts in quiet figures under it (the auxiliary items chosen), the speed small at the top. The drive mode is the colour of the line under the date (Comfort blue, Sport red, Eco green, 1.6.84); on Music it is the time line, on Readouts only the line under each number, on Compass the box. The rpm stays out of sight until 1,500 rpm before the shift point, then a thin bar fills above the clock. **Cool / warm** colours on the Auxiliary information screen. The clock and the speed are Position / size parts of their own. **On the HUD the speed and the rpm bar (RPM alert) are off at first** (1.7.80): select one in Features on / off · place · size and press **Turn feature on / off**. The rpm bar, switched on, shows in S and M only.

**G-G trail** (1.3.72, HUD; the cluster's taken out in 1.5.26): the sideways and forward G of the last 2.5 s as a fading tail over rings at 0.6 / 1.2 G, this drive's highest left, right and braking G, and the G now; an rpm ring around it, gear and speed on the left.

**Compass** (1.4.20, cluster and HUD): a heading tape across the top (north in red, the compass points every 45°, a number every 15°), the heading under an orange pointer in a box (e.g. `245° SW`) and the four readouts under it. The heading is the GPS track from the positions the lead-car helper (`redline-lead`) sends: known once the car has moved about 12 m (`--` before), the last one dimmed while the car stands. No rpm or shift alert. Position / size moves and sizes the tape, the heading and the readouts on their own.

| Four text values | Two gauges |
|---|---|
| ![Four values](../screenshots/cluster_redline/manual/face-cluster-values-four-en.jpg) | ![Gauges](../screenshots/cluster_redline/manual/face-cluster-circle-en.jpg) |

### 6-3. Animation (the animated car / adding your own pictures)

Choosing **Animation** in the design list opens the My GIFs screen.

**No GIF: the animated car** (the M3), going through driving → accelerating → braking → left bend steps 1–3 → drift → right bend → right drift → standing still → reverse (drawn by the actual package; the yellow caption at the top right is only for this guide).

![Animated car](../screenshots/cluster_redline/manual/car-animation-en.gif)

The HUD's Animation design goes through the same M3 scenes (on the HUD black is see-through).

![Animated car on the HUD](../screenshots/cluster_redline/manual/car-animation-hud-en.gif)

**With your GIF**, filmed on the car (the phone's name hidden; the car's language is Korean):

![On the car: your GIF](../screenshots/cluster_redline/manual/car-mygif-real.gif)

| Your GIF (PC preview) |
|---|
| ![Your GIF](../screenshots/cluster_redline/manual/face-cluster-animation-gif-en.jpg) |

- **The animated car** (the owner's M3) shows when no GIF is added: brake lights, four cornering steps left and right (from 1.3.94 the nose turns into the bend about the tail lamps: 10° from 0.10 G, 20° from 0.25 G, 30° from 0.35 G, and a drift from 0.50 G), flames when accelerating, reversing lamps and standing still, from the car's G and gear.
- **Your pictures (your GIFs)** come from the [GIF player](../apps/gif_home/README.md): the GIFs you uploaded to it from your phone, a different one for driving, standing still, reverse, turning left and turning right. The GIF takes the picture's place; the gear, rpm, auxiliary information and G-meter stay.

#### Adding your pictures

**Before**: there are two ways to bring GIFs.

- **Upload from your phone** (1.4.53, lead-car helper 0.13.0): see [Uploading GIFs from a phone](#uploading-gifs-from-a-phone) below. No GIF player needed.
- **From the GIF player**: install the GIF player (0.4.3 or later), upload the GIFs from your phone, and run it once. ([How to upload](../apps/gif_home/README.md#4-uploading-gifs-from-your-phone))

**1. Open the Animation screen**: Cluster display setting → the drive mode or BC page to change → **Its design** → **Animation**.

![1. My GIFs screen](../screenshots/cluster_redline/manual/mypic-1-list-en.jpg)

The top line shows how many GIFs there are, e.g. `Phone: GIF 2 · GIF player: GIF 5`. The list has the GIFs uploaded from a phone (`Phone · name`) first, then the GIF player's. With the GIF player off, the phone's GIFs still work. If a newly uploaded GIF is missing, press **Refresh**.

**2. Choose a GIF per scene**: use **− / +** on each row. The GIF's name, size and file size show in the middle.

![2. Choosing GIFs](../screenshots/cluster_redline/manual/mypic-2-chosen-en.jpg)

| Scene | When it shows |
|---|---|
| **Driving \*** (required) | Moving forward. A scene without its own GIF shows this one |
| Standing still | Under 1 km/h (P when the speed is unknown) |
| Reverse | R gear |
| Turning left / right | Lateral G above 0.12 G (ends below 0.08 G). With only one chosen, the other turn uses it mirrored |

**3. Apply**: press **Apply GIFs**. When the right side shows the scene's small picture and `In use: 320 × 180 · 30 frames`, it is on the cluster. A scene without its own GIF shows the picture of the one it uses (the driving GIF and so on).

![3. Fetched](../screenshots/cluster_redline/manual/mypic-3-fetched-en.jpg)

**4. Auxiliary information**: press **Next: Auxiliary information** and choose what shows under the picture (gauges / text / none). Position / size moves or hides the gear, rpm, auxiliary information and the rest one by one.

The HUD's Animation design shows the same GIFs (black is see-through).

![HUD Animation](../screenshots/cluster_redline/manual/face-hud-animation-gif-en.jpg)

**Good to know**

- Recommended size **320 × 180**. Larger GIFs (up to 640 × 360, 6 MB) are scaled down, keeping their shape, when fetched; more than 30 frames are thinned to 30 (the duration is kept).
- **Smaller GIFs run faster**: 160 × 90 at about 10–20 frames a second, 320 × 180 at about 2–6 (depending on the car).
- Scene changes fade over 0.4 s.
- The GIF is always drawn on its own fast layer (from 1.3.66; the old Fast GIF layer switch is gone).
- Once applied, the cluster keeps its GIFs even with the GIF player off or the phone's GIF deleted. After choosing others, press **Apply GIFs** again.
- To go back to the animated car, set all five rows to none and press **Apply GIFs**.

#### Uploading GIFs from a phone

From 1.4.53, straight from the phone, without the GIF player. It needs the **lead-car helper 0.13.0** (it comes with the app's update).

1. On the My GIFs screen press **Upload from phone (QR)**.
2. Connect the phone to the car's Wi-Fi (hotspot) and scan the QR. The address ends in `…:18889/gif`.
3. On the phone page press **+ GIF 올리기** (upload) and choose GIFs (several at once).
4. Back on the car's My GIFs screen (**Back**), the uploaded GIFs are in the list. Choose the scenes and press **Apply GIFs**.

| The car | The phone page (Korean) |
|---|---|
| ![Upload from phone QR](../screenshots/cluster_redline/manual/mypic-qr-en.jpg) | ![Phone page](../screenshots/cluster_redline/manual/mypic-phone-ko.jpg) |

- The phone page only **uploads, shows the GIFs in the car (playing previews, tap for large) and deletes**. The scenes are chosen in the car; the phone only shows e.g. `주행에 사용 중` (used for driving).
- At most **6 MB** and **640 × 360** each, GIFs only, 30 files (60 MB) in all. Shrink a bigger GIF on the phone first; a file that does not fit says why on the phone.
- The page stays open **30 minutes**; **Close the page** closes it at once.
- The **로그 / 내 GIF** (Logs / My GIFs) tabs at the top go to the [QR log collection](#4-6-qr-log-collection) page and back. The logs can be fetched only while QR log collection is on.
- The uploaded GIFs are kept in the app's data folder (`phone-gifs/`); delete them on the phone page.

### 6-4. BC mode screens

![Cluster BC mode](../screenshots/cluster_redline/manual/t2-cluster-bc-en.jpg)

As on the HUD, plus **Stock** on the cluster (Redline steps aside) and **Give way to Map on cluster** for each page. The iDrive 7 defaults:

| Stock BC page | Cluster default | HUD default |
|---|---|---|
| No display | Stock · map on | No change |
| Efficiency · consumption | Analog needle / average speed, outside temperature | Same |
| Trip data | Tyres & trip / outside temperature, battery voltage, average speed, average consumption | Jam top alert bar / the same text |
| Torque · power | G-force + RPM rings / boost, oil temperature | Same |
| G-meter | Jam top alert bar / power, torque | Same |
| Current media | Animation / clock | Animation / clock |

### 6-5. Cluster · give way to Map on cluster

- Press a drive mode in CLUSTER display setting: the button **Give way to Map on cluster: On / Off** is there (for each mode since 1.7.9). It is **On to begin with** (1.8.2; Off before); modes set by hand before stay as they are. Each press changes it for that mode only. The old **all modes** / **except Sport** settings are carried over to the modes. Up to 1.7.51 it was called "Give way while Waze guides"; it works the same.
- **BC mode (1.7.89)**: with the drive mode's **Map on cluster: Off** no BC page shows the map; **On**: as each page has it. Press a BC page for its own **Give way to Map on cluster: On / Off**.
- **Stock (1.7.89)**: **Map on cluster: On / Off** beside it. On to begin with, also for a drive mode newly set to Stock (1.8.2; Off in 1.7.89 to 1.8.1). The map can be hidden only while Redline shows something on the HUD.
- While guidance (Map on cluster included) shows on the HUD, the cluster's RPM screen goes and the stock or phone map shows; it comes back about 8 s after the guidance ends.
- If the phone map app's guidance does not reach the HUD, the app cannot tell and does not yield.

**The cluster cannot give way to ACC**: with ACC on, the car turns the cluster's middle to its Assist view. A yellow line on the tab says so. To keep seeing Redline, set the car's cluster middle to the map and switch off the Assist view showing by itself.

### 6-6. Cluster now

An amber line under the tab says what the cluster does now and why; look here first when yielding seems not to work.

| Shown | Meaning |
|---|---|
| Redline shown | the app holds the cluster's place |
| Giving way to navigation (app) | the app steps aside as set |
| The car's stock display took the place (car) | the car turned the middle to its own screen, whatever the setting |
| Another app holds the display (e.g. Map on cluster) | another app showing a map took the place |
| Stock display in this drive mode (setting) | that mode is set to Stock |

---

## 7. Nav display setting

![NAV display setting](../screenshots/cluster_redline/manual/t3-nav-en.jpg)

| Row | |
|---|---|
| Navigation display | when the app's turn guidance shows on the HUD; received turns; position check. [7-1](#7-1-navigation-display) |
| Navigation colour | arrow and text colours, arrow style. [7-2](#7-2-navigation-colour) |
| Turn zoom map | the phone navigation's map enlarged on the HUD before a turn (1.7.46). [7-4](#7-4-turn-zoom-map) |
| Vehicle alerts check line | the amber line under the tab: signals received |

The places and sizes of the navigation (direction, text, lane guidance) and the vehicle alerts are set in HUD arrangement ([4-5](#4-5-hud-position--size-cluster-position--size)); navigation scales width and height together.

### 7-1. Navigation display

![Navigation display](../screenshots/cluster_redline/manual/t3-nav-mode-en.jpg)

- **On the HUD** (1.7.2): direction, navigation text, lanes, distance to destination and traffic light, each switched on or off by a press. Red: shown. The traffic light's settings are in this tab too.
- **All drive modes** (default) / **Except Sport** / **Stock display**: when the turn direction, distance, road name and lanes sent by T map, Kakao Navi, the stock navigation and others are drawn on the HUD. Stock display switches the app's guidance off.
- **The car's own navigation** (1.6.39): under BMW's own guidance the next turn is also read from the car's route event list and drawn on the HUD (when BMW's own turn value is empty). With no turn to read, the car's own arrow shows. The **Guidance now** line at the bottom of this screen shows the guide (car navigation, CarPlay, Android Auto), who draws the HUD, BMW's own turn value and the event list's.
- Exit and junction numbers and road numbers sent as icons are written into the direction text.
- **Lanes with the car's own navigation** (1.6.113): beside the turn when the car sends them. Whether the Korean navigation does is not checked in a car yet.
- **Distance to destination** (1.6.15, Nav display setting tab → **Turn after next · destination**, off by default): a chequered flag and the distance left to the destination (e.g. 12.4 km) on the HUD. It is the phone's value (the lane row's distance to the destination, else the next event's plus the distance to it); there is no arrival time, which the phone does not send. By default left of the lane guidance; moved and sized in **HUD position / size → Navigation** like the other navigation parts.
- **Rerouting notice** (1.6.15, the same menu, on by default): when the distance to the destination grows by more than 300 m at once (a missed exit, a new route) or the car's own navigation recalculates, **Rerouting** shows in the arrow's place for 3 s, then the new arrow (the road name hidden meanwhile).
- **Turn after next** (1.6.117, the same menu, on by default): with the car's own navigation, when another turn follows the next one within 250 m, a small arrow with **Then 140 m** (the distance between the two) shows under the distance; within 30 m it says **Right after**. It follows the Direction arrow's place and size. With a much larger arrow it can lie over the lane guidance: move the lanes in **Position / size**. Phone navigation does not send the second turn's distance, so it does not show there.
- **Tunnel value check** (1.6.15): with the QR log collection's **Probe log** on, the navigation events the HUD does not draw (tunnels, toll gates, borders...) are written with their kind, distance and distance to the destination into probe.txt's *errors / warnings* (`nav event tunnel 300 m ...`), to see whether the phone's navigation sends tunnels before a tunnel sign is made.

**Received turns** was taken out in 1.5.22.

**Position check**

![Position check](../screenshots/cluster_redline/manual/t3-nav-position-en.jpg)

- Off (default) / On: whether the app gets the car's GPS position: the position (4 decimals), whether in Korea, the heading, and for each source the count, rate per second and `not offered`; `>` marks the one used.
- Read only while on; positions are not kept. It goes back to off when the app restarts.

### 7-2. Navigation colour

![Navigation colour](../screenshots/cluster_redline/manual/t3-nav-color-en.jpg)

- **Red near the turn** (1.6.51, the button under Arrow style, on by default): from 100 m before the turn the whole arrow goes little by little from its own colour over yellow and orange to red at 30 m. The distance steps on the left light in turn in the chosen colour, yellow, orange and red (from 600 m). On the HUD and the cluster; the colour changes each time the navigation sends a distance.
- **Arrow colour** (turn arrows, recommended lanes) and **Text colour** (distance, road name), each from orange, green, blue, white and **Neon**; blue arrows and white text by default.
- **Preferred lane** (1.7.17): when several lanes fit the route and the navigation names the better one, that lane has a tile in the arrow colour behind it, in every arrow style and direction. With the car's own navigation the other lanes that fit are now lit too. CarPlay and the car's own navigation only; Android Auto sends no lanes. With CarPlay the car has only ever named the rightmost lane that fits, whatever the phone prefers: then there is no tile and all lanes that fit are lit alike (1.7.82).
- **Arrow style**: **3D** (default, a thick arrow lying on the road) / **Drawn arrows** (a bevelled arrow without the road; at a fork the road not taken is grey) / **Glow** (a glowing white arrow on the road). Every turn, fork, roundabout and motorway exit / entry is drawn in the same manner, the destination as a red pin (1.7.55). It applies to the lane guidance too. The lane guidance has the same arrow shapes in all three styles; a lane with several directions is one stem that branches, the way to take in the arrow colour and the rest grey (1.7.54).
- **Neon** has the same shapes as the other colours, in neon lime (1.7.55), and lights the lanes to take.

![Arrow style: Drawn arrows · 3D · Glow](../screenshots/cluster_redline/manual/face-hud-nav-styles-en.jpg)

### 7-3. Speed cameras and vehicle alerts

![Speed cameras](../screenshots/cluster_redline/manual/t3-cams-en.jpg)

**Vehicle alerts** show speeding, school (and elderly) zones and speed cameras (section cameras included) in one HUD badge. Always on; moved or hidden in Position / size.

| Speed camera | School zone |
|---|---|
| ![Speed camera](../screenshots/cluster_redline/manual/hud-alert-camera-en.jpg) | ![School zone](../screenshots/cluster_redline/manual/hud-alert-school-en.jpg) |

- **Look** (1.8.5): **Basic** (default) / **Simplified**. Simplified shows only the limit sign, the alert's name and one large figure (in Asta Sans): no pictures, no row of lights, no "Slow down" or "Over limit", no way left in a section. Colours, border, place and size are the same; a drive mode or BC page with its own screen has its own choice. Also in the phone app 1.67.
- The badge has the limit sign, a title (e.g. `Speed camera · Slow down`) and the distance left (1.7.63: no longer your speed now); red over the limit. In a section camera: the section's average speed and the distance left.
- **Speed cameras** from: **Navigation + public camera list** (default: besides the navigation's cameras, cameras ahead from the public speed camera list and the car's position) / **Navigation + camera list, quiet** / **Navigation only**.
- **Cameras facing the other way are left out** (1.6.55). The way a camera faces is worked out for 78 % of the list (1.6.58; a camera that checks both ways is never left out) from its place words and the map (Overture Maps, © OpenStreetMap contributors). Certain: left out. Likely: left out while you keep the limit, shown when you are over it. Not known: shown, or with **quiet** only when you are over the limit. A camera for your way can now and then be left out by mistake.
- **Section cameras**: past the start camera the badge shows your average speed and the distance left, red when the average is over the limit. It ends at the end camera, after the section's length, or when you leave the road (1.6.56). 437 of 543 section starts have a length; the others show the camera only. 12 expressway starts were placed by their km post, so their distance can be some 100 m off.
- The list has 30,990 cameras (2026-11; 1.7.5; 510 whose coordinates were off the road are moved onto the road the list names, by the map): speed cameras, **signal and speed cameras** and sections, no parking cameras. The badge shows a **camera picture**, with a **traffic light** where the signal is checked too, all in relief (1.7.56).
- **FineVu's camera data** (1.7.33, renewed in 1.7.101; **source: FineVu, 파인뷰**, file received 2027-01-01, used with its consent, free of charge and not commercial) comes with the app: 11,670 cameras the public list has none for within 100 m are added, and 2,748 cameras get the way they face. Nothing to upload. A `speedcam.bin` file of your own takes its place; one older than the app's data is deleted by itself (1.8.0).
- **The public list's CSV** (1.7.32), [전국무인교통단속카메라표준데이터](https://www.data.go.kr/data/15028200/standard.do), goes up with the same button: new cameras come, those gone go, changed limits follow; the places and ways put right in the app stay. It is kept apart from a `speedcam.bin` file and both are in use. One older than the app's list, a region's, XML, JSON and XLS are not used. An iPhone uploads with the QR code, without an app.
- **Upload a camera file (QR)** (1.7.5) fills the list up with a speed camera file you downloaded yourself: `speedcam.bin`, or the zip with it, as it is. Have it on the phone, join the car's Wi-Fi (hotspot), scan the QR on the car's screen and choose the file. With a phone registered in the HUD message app (1.24, from 1.7.6) no QR is needed: its **연결** (Connection) tab → **단속 카메라 파일 올리기** sends the file while the phone is in the car's Wi-Fi and Phone link is on. Cameras with none of the app's list within 100 m are added, and a camera whose way the app did not know takes it from the file within 25 m; the screen shows how many. The app's own places, limits and sections do not change. Sent once it stays in use; a new file takes its place, **Delete** (press twice) goes back to the app's list alone, and **Navigation only** does not use it. It is kept on that car only and is in no log, problem report or settings export. Its section cameras have no length, so they show without an average speed. Needs the lead-car helper 0.15.29.
- While the car's navigation guides, a camera of less than 70 km/h shows from **500 m**, those of 70 km/h and more from **1 km** (1.6.69). The car itself warns from about 300 m in town. The red compares your speed now with the limit, so it shows from 500 m too.
- Cameras from the list show from **500 m** (1.6.69; 300 m below 80 km/h before); at 80 km/h and more those of 70 km/h and more from **1 km** (1.6.52). The car gives its position only to the helper, so the **lead-car helper must be installed**; its features (headway, lanes, warnings) can all be off.
- Speeding and school zone signs come from the car's speed and the front camera's sign recognition. Speeding works for limits from 10 to 130 km/h (1.6.52; 10, 30, 40 and 50 before): it shows when the car's recognised limit and the number the camera read are the same, both within the last 30 seconds, and you drive more than 3 km/h over it for a second.
- The check line under the tab shows the signals received.
- **Overlap** (1.6.4; **Alerts first** until 1.7.91): hidden (default) / not hidden in **Basic settings → Alerts → [Overlap and border](#overlap-and-border)**. While an alert shows, the HUD features under its badge (Redline layout parts, navigation, headway, lane picture, traffic light, weather, door warning and so on) are hidden, and shown again when it goes. The turn signals and the blind spot warning are never hidden.

---

### 7-4. Turn zoom map

![The turn zoom map, an example (the map is drawn)](../screenshots/cluster_redline/manual/hud-zoom-map-en.jpg)

Before a turn, the map the phone's navigation sends to the cluster, cut out and enlarged on the HUD (1.7.46, off at first). The map has been seen on a car's HUD over Android Auto and CarPlay.

**It needs** Maps on cluster (app version 0.11.4 or newer; its background tool, waze-on-cluster, 0.21 or newer) from the Store with its **Show on** set to **Cluster**, and a phone navigation guiding over Android Auto or CarPlay. While the car's own navigation guides there is no such map. The **Now** line says how it stands and why nothing shows.

![Turn zoom map settings](../screenshots/cluster_redline/manual/t3-zoom-map-en.jpg)

- **Shows from**: 300 m (default), 500 m or 1000 m (1.7.95) before a turn. It stays when the next turn is already that near.
- **Box size**: Small / Normal (default) / Large (1.7.47), 20 % less and 20 % more than Normal, which is 1.7.46's Small. Only these three; its place is moved under **Position**. The map is at the bottom, the arrow and the alerts over it. Move the arrow, the distance and the lanes in Position / size if they lie on it.
- **Larger up to 100 m**: grows step by step, by 20 % at 100 m.
- **The cluster's map**: as the cluster is set, with the turn zoom map on too (1.7.76). Stock shows the map, a layout shows it in the modes with [Give way to Map on cluster](#6-5-cluster--give-way-to-map-on-cluster) on. While the map is there too, the HUD's moves at up to 8 pictures a second. The Hidden setting of 1.7.50 to 1.7.75 is gone.
- **Map movement** (Car settings → Cameras and turn zoom map): Smooth (30, default) / Light (15, 1.7.49). Light makes at most 15 pictures of the map a second while the box shows: less work for the car, and the map moves a little less smoothly. The map on the cluster and other apps' videos are held to 15 meanwhile too. What the phone sends over Wi-Fi stays the same. The same for every screen.
- These settings are **shared by every mode**: drive modes and BC screens set up by themselves follow them too. Only the **place** is kept for each. Switched on or off in one screen, that screen has its own. What is taken over from the phone app for one mode or BC screen stays in that one.
- With no map there is no box, only the arrow as always. Naver Map has the same box as the others (1.7.48); over Android Auto it sends an arrow instead of a map, so its first zoom is the widest.

**Calibration** (Car settings → Cameras and turn zoom map): each navigation app puts the car somewhere else in its map, so it is set once. The HUD keeps showing the map while this screen is open, so it can be done parked.

![Calibration](../screenshots/cluster_redline/manual/t3-zoom-map-cal-en.jpg)

There is one calibration for the car. Whatever box size the drive mode, favourite or BC page now has (a mode on the stock display too), the HUD shows the Small / Normal / Large chosen here, and no screen's own size changes (1.7.94). An orange line says which way the map has reached its end; make it larger with **+** to move it further.

1. Choose the connection (Android Auto / CarPlay), the navigation app and the box size.
2. Bring the car onto the red cross with **Zoom** and the arrow buttons. The height of the cross can be changed too.
3. **As at 100 m** shows it at its largest.

The values are kept for each connection, app and box size (1.7.48) and used by every drive mode. Atlan, KakaoNavi and TMAP over Android Auto start with values found in a car: the smaller the box, the larger the map. These three use the new first values instead of what was set up to 1.7.47.

What you set yourself stays with an update. **Default values** puts the chosen connection, app and size to the defaults below (1.7.95; **First values** before).

| Android Auto (1.7.95, zoom / up-down) | Small | Normal | Large |
|---|---|---|---|
| Atlan | 130 % / 0 | 120 % / 0 | 110 % / 0 |
| KakaoNavi | 150 % / 0 | 120 % / 0 | 95 % / 0 |
| TMAP | 130 % / 0 | 120 % / 0 | 100 % / +20 |

| CarPlay (1.7.50, zoom / up-down) | Small | Normal | Large |
|---|---|---|---|
| Atlan | 150 % / +40 | 130 % / +40 | 100 % / +40 |
| KakaoNavi | 80 % / 0 | 70 % / 0 | 60 % / 0 |
| TMAP | 100 % / 0 | 80 % / 0 | 60 % / 0 |
| Naver Map | 130 % / 0 | 100 % / 0 | 80 % / 0 |

## 8. Favorites

![Favorites](../screenshots/cluster_redline/manual/t4-fav-en.jpg)

Save the HUD as it shows now (design, readouts, features, positions and sizes, guidance look) with the vehicle settings, alerts and calls / texts on or off in five slots, and switch in one go. Since 1.6.122 loading one leaves the **HUD display setting** window (drive-mode display, BC mode, 0-100 screen, Map, ACC) and the **cluster** as they are. The HUD's design is loaded.

**One press on Load loads the favourite and shows it on the HUD while the Favorites screen is open** (1.5.9): it goes into the common screen, the HUD features switched on with samples at their places. Leaving keeps it loaded. (1.5.2's pictures took too much memory and are gone.)

| Button | What it does |
|---|---|
| **Register** | Saves the HUD as it shows now in that slot: the drive mode's own screen or the BC page if one shows, the common screen on the stock display. Over a saved slot, press it again within 4 s to overwrite. |
| **Load** | Puts the look into the common screen; it says so if the drive mode now shows another one. If it is already in use, `Already in use` shows; pressed in quick succession, it asks you to wait a moment. |
| **Check settings** | Shows what the slot holds; it can be loaded from there too. |
| **All settings: default** (at the bottom, 1.4.55) | Pressed twice within 4 s, it sets the current settings back to their defaults. **The saved favourites are never erased** (all five; per driver with Settings per driver) and still load afterwards; the position / size slots and the 0-100 records are kept too. |
| **Export settings** (bottom, 1.6.43) | Scan the QR to get all settings and the favourites as a file. Driver names, the position, records and GIF files are not in it. |
| **Import settings** (bottom, 1.6.43) | Scan the QR, send that file, then choose **Overwrite** (only what is in the file) or **Delete all, then import** (the favourites too, press twice). **Undo** goes back to the settings before. **Keep this car's own values** (on by default) leaves the vehicle type, distance correction and radar unit alone. Needs the lead-car helper 0.14.27. |

- A drive mode set to a favourite shows its look; for the stock display choose **Stock display**. Slots registered before 1.6.122 still work, but one registered on the stock display stays stock in that mode until registered again. To keep all settings, use **Export settings**.
- **Calls, KakaoTalk and texts** (1.6.110): whether each of the three Phone link buttons is on is saved too. To switch them off in Sport only, no favorite is needed: HUD display setting → Sport → Features on / off · place · size (one by one since 1.7.10). A slot registered before 1.6.110 has no such value and shows them as set now (**Check settings** says `As set now`); register it again to save them. Phone link itself switched off is off in every mode; the weather and the phone's battery are the same in every mode.
- With Settings per driver on, each driver has their own five favourites.
- In BC mode the screen of the current BC page is shown again right after a load.

---

## 9. What shows on the HUD, at a glance

| Feature | Where | Default | When it shows |
|---|---|---|---|
| Redline HUD screen | HUD display setting → the drive mode | stock | in modes set to Redline app |
| Navigation (direction, text, lanes) | NAV display setting | all modes | while the navigation sends turns |
| Vehicle alerts | Basic settings → Alerts | always | at speeding, zones, speed cameras |
| Lead-car headway | HUD lamps → Lead-car headway | off | with a car ahead |
| Moving-off alert | Lead-car headway | quick | 3 s when the car ahead moves off |
| Lane picture | HUD lamps → Lane lines | off | while lines are seen |
| Side lanes | Lane lines → Side lanes | off | with the lane picture |
| Cut-in, pedestrian / cyclist | Alerts → Danger alerts | on | with a warning (a badge in the danger alerts' place) |
| Traffic light | Nav display setting → Traffic light | on | the camera sees a light, or a listed light within 300 m |
| Green light alert | Traffic light screen | on | green and you have not moved off |
| Weather | HUD lamps → Weather | off | always / a few seconds when it changes |
| Engine warm-up | Alerts → Danger alerts → Engine warm-up | off | until the oil reaches the warm temperature |
| Tyre pressure | Alerts → Danger alerts → Tyre pressure alert | off | while any tyre is under the limit (34 psi) |
| Ice / cold tyres | Alerts → Danger alerts → Ice warning | off | outside 3 °C or under / tyre mean under 15 °C |
| Rest | Alerts → Danger alerts → Rest alert | off | 2 h driving, then every 30 min, 10 s |
| Low battery | Alerts → Danger alerts → Battery low | off | the charge under 60 % just after the start, 10 s |
| DPF regeneration (diesel) | Alerts → Danger alerts → DPF regeneration | off | while the filter is regenerated, 10 s when done |
| Parking radar | HUD lamps → Parking radar | off | from R until the parking ends |
| Turn signals | HUD lamps → Turn signals on HUD | off | while the indicators or hazards flash |
| Blind spot | Turn signals screen | off | a mirror lamp lit (engine running; eDrive on electricity too) |
| Door open | Alerts → Door-open warning | on | a door, the bonnet or the boot open |
| 0-100 screen | HUD display setting → a screen → Feature settings | off | always while on |
| Driver greeting | Settings per driver | on | 5 s at engine start and switch-off |

When they overlap:

- While the **parking radar** shows, every HUD part over its place is hidden.
- With **HUD · give way to ACC** on and the ACC showing, everything that touches the stock ACC area is hidden, except the speed / camera alert, danger alerts, parking radar, door-open warning and blind spot signs.
- During a **greeting**, the greeting has the HUD and the cluster.

### Choosing the looks (1.5.25)

Except the distance steps (on by default), each starts with today's look; change only the ones you want. Favourites and driver profiles keep them.

| Feature | Where | Looks |
|---|---|---|
| Navigation arrow | Navigation display → colours → Arrow style | 3D / Drawn arrows / **Glow** (a white arrow glowing in the arrow colour, ten distance steps on the left; since 1.6.14 forks, triple forks, side branches and highway exits / entries glow only on the road to take, the road not taken a dark road, and the iPhone lane guidance's lit lanes white with the glow) |
| Navigation distance steps | Navigation display → colours → Distance steps | **On** (the default: ten steps on the left of every arrow style, lit from the bottom within 600 m) / Off |
| Parking radar | Parking radar screen → Nearest glow | Off / On (the nearest sector glows in its colour) |
| Weather | Weather screen → Style · Temperature size | Box / **Text only** (white words; the temperature blue at 5 °C and under, red at 30 °C and over, white between; centred) · Same size / Larger |
| Traffic light | Traffic light screen → Style | Black frame / **White frame** |
| Blind spot | HUD turn signals screen → Blind spot colour | Blue / **White** (our car and the lane). The other car small while amber, as large as ours once red |
| Lead-car headway | Headway screen → Usual colour | Blue / **White** (amber and red as before) |
| Lane picture | Lane lines → More settings → Car colour | Grey / **White** (flat white cars, no grid, a ring round the car beside us) |

---

## 10. The lead-car helper and the car's values

The **lead-car helper (`redline-lead`)** is a small tool installed with the app. It **only reads**, as root, what the car keeps from apps (nothing is sent to the car or changed), only while the app asks, and hands it to the app. Five seconds without a request stops it.

| Value | Used by | Helper |
|---|---|---|
| Front camera objects (cars, pedestrians …) and lanes | lane lines, cut-in / pedestrian, side lanes | 0.3.0+ |
| The radar's car ahead | lead-car headway, moving-off alert | 0.1.0+ |
| The car's position (GPS) | public speed camera list, public traffic light list, Compass layout, position check | 0.6.0+ |
| Cruise control (ACC) display | HUD · give way to ACC, Cluster now | 0.11.4+ |
| Front camera traffic light | traffic light, left-turn arrow, green light alert | 0.10.0+ |
| Weather recognition | weather | 0.11.2+ |
| Park distance (front / rear 8, sides 6) | parking radar | 0.11.8 |
| Service list, raw values | QR log collection (services.txt, probe.txt) | 0.9.0+ / 0.11.1+ |
| GIFs from a phone (written into `phone-gifs/` only) | My GIFs · Upload from phone | 0.13.0+ |
| Light module blinking (`Indicators`) | turn signals and hazards (cars whose indicator fields send nothing, e.g. ID6.5) | 0.12.0+ |

- Positions are never written anywhere.
- **Only what is needed**: the app subscribes only the car's signals for the features on and the parts shown; switching a feature off stops its signals and its helper requests.
- **Light on the head unit**: since 1.4.44 the worker loop takes about 0.3-0.4 ms a frame (on the development PC); pictures send only what changed.

---

## 11. Update, stop, remove

- **Update**: MGU Store, Check now on the source → **Installed → HUD Redline → Update**; the matching lead-car helper comes with it. Check the version at the top right. Settings, favourites and positions stay; most new features come switched off.
- **Stop for a while**: Basic settings → Car settings → App and driver → App operation → **Stop app (no auto start)**.
- **Stock in some modes**: HUD / CLUSTER display setting → that mode → **Stock display** (the cluster: **Stock**).
- **Remove**: MGU Store → Installed → HUD Redline → remove.

## 12. All designs

Every design you can choose in 1.3.92, drawn by the actual package with example data (4,600 rpm, 3rd gear, four text values: boost, torque, oil temperature, outside). They change with the auxiliary information and position / size.

### Cluster (20)

Sport dial is cluster only (too detailed for the HUD). Classic dial and Tyres & trip can be chosen on the HUD too since 1.5.39 (neither shows the RPM). Animation is the M3 picture shown without your own GIFs.

|  |  |  |
|---|---|---|
| ![Jam top alert bar](../screenshots/cluster_redline/designs/cluster-own-bar-en.jpg)<br>1. **Jam top alert bar** | ![Jam circle alert](../screenshots/cluster_redline/designs/cluster-own-circle-en.jpg)<br>2. **Jam circle alert** | ![Standard](../screenshots/cluster_redline/designs/cluster-rl-standard-en.jpg)<br>3. **Standard** |
| ![80s digital dash](../screenshots/cluster_redline/designs/cluster-rl-digital-en.jpg)<br>4. **80s digital dash** | ![Arc (F80 M3/M4)](../screenshots/cluster_redline/designs/cluster-rl-arc-en.jpg)<br>5. **Arc (F80 M3/M4)** | ![Ramp (G80 M3/M4)](../screenshots/cluster_redline/designs/cluster-rl-ramp-en.jpg)<br>6. **Ramp (G80 M3/M4)** |
| ![Dial (E60 M5)](../screenshots/cluster_redline/designs/cluster-rl-dial-en.jpg)<br>7. **Dial (E60 M5)** | ![M shift lights](../screenshots/cluster_redline/designs/cluster-rl-shift-en.jpg)<br>8. **M shift lights** | ![Data logger](../screenshots/cluster_redline/designs/cluster-rl-logger-en.jpg)<br>9. **Data logger** |
| ![Analog needle](../screenshots/cluster_redline/designs/cluster-rl-needle-en.jpg)<br>10. **Analog needle** | ![G-force + RPM rings](../screenshots/cluster_redline/designs/cluster-rl-rings-en.jpg)<br>11. **G-force + RPM rings** | ![Mode ribbon](../screenshots/cluster_redline/designs/cluster-rl-ribbon-en.jpg)<br>12. **Mode ribbon** |
| ![Hexagon](../screenshots/cluster_redline/designs/cluster-rl-hexagon-en.jpg)<br>13. **Hexagon** | ![Sport dial](../screenshots/cluster_redline/designs/cluster-rl-sportdial-en.jpg)<br>14. **Sport dial** | ![Classic dial](../screenshots/cluster_redline/designs/cluster-rl-classic-en.jpg)<br>15. **Classic dial** |
| ![Tyres & trip](../screenshots/cluster_redline/designs/cluster-rl-tyres-en.jpg)<br>16. **Tyres & trip** | ![Calm clock](../screenshots/cluster_redline/designs/cluster-rl-calm-en.jpg)<br>17. **Calm clock** | ![Compass](../screenshots/cluster_redline/designs/cluster-rl-compass-en.jpg)<br>18. **Compass** |
| ![Readouts only](../screenshots/cluster_redline/designs/cluster-rl-aux-en.jpg)<br>19. **Readouts only** | ![Animation](../screenshots/cluster_redline/designs/cluster-rl-car-en.jpg)<br>20. **Animation** |  |

### HUD (19)

Sport HUD is HUD only. On the HUD black is see-through.

|  |  |  |
|---|---|---|
| ![Jam top alert bar](../screenshots/cluster_redline/designs/hud-own-bar-en.jpg)<br>1. **Jam top alert bar** | ![Jam circle alert](../screenshots/cluster_redline/designs/hud-own-circle-en.jpg)<br>2. **Jam circle alert** | ![Standard](../screenshots/cluster_redline/designs/hud-rl-standard-en.jpg)<br>3. **Standard** |
| ![80s digital dash](../screenshots/cluster_redline/designs/hud-rl-digital-en.jpg)<br>4. **80s digital dash** | ![Arc (F80 M3/M4)](../screenshots/cluster_redline/designs/hud-rl-arc-en.jpg)<br>5. **Arc (F80 M3/M4)** | ![Ramp (G80 M3/M4)](../screenshots/cluster_redline/designs/hud-rl-ramp-en.jpg)<br>6. **Ramp (G80 M3/M4)** |
| ![Dial (E60 M5)](../screenshots/cluster_redline/designs/hud-rl-dial-en.jpg)<br>7. **Dial (E60 M5)** | ![M shift lights](../screenshots/cluster_redline/designs/hud-rl-shift-en.jpg)<br>8. **M shift lights** | ![Data logger](../screenshots/cluster_redline/designs/hud-rl-logger-en.jpg)<br>9. **Data logger** |
| ![Analog needle](../screenshots/cluster_redline/designs/hud-rl-needle-en.jpg)<br>10. **Analog needle** | ![G-force + RPM rings](../screenshots/cluster_redline/designs/hud-rl-rings-en.jpg)<br>11. **G-force + RPM rings** | ![Mode ribbon](../screenshots/cluster_redline/designs/hud-rl-ribbon-en.jpg)<br>12. **Mode ribbon** |
| ![Hexagon](../screenshots/cluster_redline/designs/hud-rl-hexagon-en.jpg)<br>13. **Hexagon** | ![Sport HUD](../screenshots/cluster_redline/designs/hud-rl-sporthud-en.jpg)<br>14. **Sport HUD** | ![Calm clock](../screenshots/cluster_redline/designs/hud-rl-calm-en.jpg)<br>15. **Calm clock** |
| ![G-G trail](../screenshots/cluster_redline/designs/hud-rl-gg-en.jpg)<br>16. **G-G trail** | ![Compass](../screenshots/cluster_redline/designs/hud-rl-compass-en.jpg)<br>17. **Compass** | ![Readouts only](../screenshots/cluster_redline/designs/hud-rl-aux-en.jpg)<br>18. **Readouts only** |
| ![Pedal gauge](../screenshots/cluster_redline/designs/hud-rl-eco-en.jpg)<br>19. **Pedal gauge** | ![Fuel economy gauge](../screenshots/cluster_redline/designs/hud-rl-fuel-en.jpg)<br>20. **Fuel economy gauge** | ![Music](../screenshots/cluster_redline/designs/hud-rl-music-en.jpg)<br>21. **Music** |
| ![Animation](../screenshots/cluster_redline/designs/hud-rl-car-en.jpg)<br>19. **Animation** | ![AR navigation](../screenshots/cluster_redline/designs/hud-rl-arnav-en.jpg)<br>20. **AR navigation** (1.5.60, HUD only): auxiliary information as text or none (1.5.112: 1 and 2 at the top left, 3 and 4 at the top right); five arrowheads flow towards a guided turn inside 100 m, straight ahead otherwise, in the navigation colour, deeper as the turn comes closer, only the speed and gear above it (the stock navigation shows as usual), following the steering wheel with no guidance; shown together with the normal navigation |  |

## 13. Troubleshooting

| Symptom | What to check |
|---|---|
| The app is not in the Store | the source `jaimeen77-cmyk/apps`, branch `main`, Check now, the internet |
| No RPM screen on the cluster | App on; the current mode is Redline app in CLUSTER display setting; central display area Map view / Off; `cluster-render` 0.4.2+; the **Cluster now** line |
| Nothing on a smaller HUD (G29 Z4 …, `target_unavailable`) | app 1.6.76+, `cluster-render` 0.8.21+. The renderer finds the smaller HUD (480 × 240) by itself and the app draws everything at 0.48 of the size, inside what the windscreen shows |
| The cluster's Redline goes with ACC on | the car turns the middle to its Assist view (6-5); change it in the car's settings |
| Updated but nothing changed | the version at the top right; the other language edition not running |
| Something is not where expected | Position / size → Save / Load → reset to defaults, then set it again; check the visible area with the HUD grid |
| A size or move is not taken | the red line at the bottom of Position / size says why (outside the HUD, a neighbour) |
| Outside temperature or a readout shows `--` | the reason on the amber check line (signal not installed, no value …); reinstall from the Store if not installed |
| My GIF does not show or stutters | the GIF player's state on the Animation screen, a Driving GIF chosen, **Fetch** pressed; a smaller GIF (160 × 90) |
| No yielding during Map on cluster guidance | the yield setting and the Cluster now line; no guidance on the HUD means nothing to yield to |
| No headway | the Lead-car headway screen's bottom lines: helper connection, camera / radar counts; `not installed` means reinstall from the Store |
| Not 0 m right behind a car | the distance correction (-2.0 m by default), − / + |
| No lane lines | the bottom lines of Lane lines → More settings: helper, received, lines seen; hidden on roads with faint or no lines |
| Side-lane cars on the wrong side | QR log collection → **Report a problem**, and send the file with what happened |
| No traffic light | the Camera line on the Traffic light screen; the public list only where it has lights |
| No weather | "When it changes" (nothing on a clear day)? the Camera line on the Weather screen; with "nothing received yet" send services.txt and probe.txt (some cameras do not send the weather) |
| No parking radar | switched on? in R? the Sensors line on its screen; helper 0.11.8 |
| No HUD turn signals | switched on? the Turn signal input line; on another body send it with services.txt |
| HUD pictures stay with the ACC on | HUD display setting → a screen → Feature settings → Give way to ACC → ACC now. "ACC not read": giving way is off in the drive mode (BC page) now; "No ACC signal": switch the Probe log on and send probe.txt |
| HUD pictures go with the ACC off | send a photo of HUD display setting → a screen → Feature settings → Give way to ACC → ACC now (the bytes read) |
| No alert sound | that row On, that warning's feature on; Listen only standing still |
| The QR page does not open | the phone on the car's hotspot, QR On, 18889 in the address |
| Install fails | [install failure diagnosis (Korean)](REDLINE-INSTALL-FAILED.ko.md), [log collection (Korean)](COLLECT-CLUSTER-REDLINE.ko.md) |

When asking for help, send the app version, a photo of the settings screen and of the check line.
Earlier versions' changes are in the [Changelog](../CHANGELOG.md).

## Hidden settings: how to open them

Some settings are **hidden on purpose** because of **memory issues**: the CLUSTER display setting and the Animation
layout use more of the head unit's memory, so they are off and out of the menus unless you turn them on yourself.

1. Stop the car (the tab does not work while driving).
2. Press the **BASIC SETTINGS** tab **three times within 2 seconds**.
3. The **HIDDEN SETTINGS** tab appears at the right (until the app restarts).

| Item | Default | What it does |
|---|---|---|
| No operation while driving | On | The settings screen takes no input at 5 km/h or more. |
| Animation layout | Off | On: Animation is offered in the HUD and cluster design lists. |
| Cluster settings menu | Off | On: the CLUSTER display setting tab and the CLUSTER button appear. |
| RPM gauge frames | 20 | Frames a second while the rpm moves: 15 / 20 / 25 / 30 (1.6.2). |
| RPM gauge steps | 30 | Drawn again each 10 / 30 / 45 / 60 rpm (1.6.3; 30 since 1.7.40, was 60). |

**All settings: default** (Favorites) sets these three back to their defaults too.

---

Made by **잼님 (jaimeen77)** · [github.com/jaimeen77-cmyk/apps](https://github.com/jaimeen77-cmyk/apps) · MGU Store source `jaimeen77-cmyk/apps` (`main`)

**License**: from 1.3.10 **permission required** ([LICENSE](../apps/cluster_redline/LICENSE)). Using it in your own car is free; copying, redistributing, modifying, putting it into other apps or commercial use needs permission first. Up to 1.3.9: MIT. Components by others keep their own licenses ([NOTICE](../NOTICE.cluster-redline.md)). The Redline app layouts are this app's redrawing of the Redline app's designs (appsKOR, MIT).
