# Jam's iDrive apps (MGU Store)

[한국어](README.ko.md)

Apps for BMW iDrive 7 and 8 head units, installed from **MGU Store**. Every app has a Korean edition and most have an English one.

android app for redline cluster:
https://github.com/jaimeen77-cmyk/apps/raw/refs/heads/main/native/redline-lead/hud-message.apk

**Made by 잼님 (jaimeen77)**

| | |
|---|---|
| MGU Store source | repository **`jaimeen77-cmyk/apps`** · branch **`main`** |
| Download (GitHub) | [github.com/jaimeen77-cmyk/apps](https://github.com/jaimeen77-cmyk/apps) |
| Companion source | **`jaimeen77-cmyk/appsKOR`** · `main` — the GPU renderer and controller gate tools, and 15 Korean apps ([appsKOR](https://github.com/jaimeen77-cmyk/appsKOR)) |
| How to install | **[HUD Redline and the phone app, step by step](docs/INSTALL-HUD-REDLINE.md)** · [All apps](docs/INSTALL.md) |

## The apps

### HUD Redline (허드 레드라인 in Korean; formerly HUD RED LINE PRO and Cluster Redline) 1.7.41 · iDrive 7·8 · English/Korean



| HUD, every feature on | AR navigation |
|---|---|
| ![HUD, every feature on](screenshots/cluster_redline/manual/intro-all-en.jpg) | ![AR navigation](screenshots/cluster_redline/designs/hud-rl-arnav-en.jpg) |
|![HUD, layout](screenshots/cluster_redline/manual/intro-layouts-en.jpg)|![CLUSTER,animation layout](screenshots/cluster_redline/manual/car-mygif-real.gif) |

| HUD animation (the animated car) | HUD animation (your own GIF) |
|---|---|
| ![HUD animation (the animated car)](screenshots/cluster_redline/manual/car-animation-hud-en.gif) | ![HUD animation (your own GIF)](screenshots/cluster_redline/manual/face-hud-animation-gif-en.jpg) |

![Cluster Redline](screenshots/cluster_redline/manual/face-cluster-gauges-boost-torque-en.jpg)
Draws rpm, shift alerts, the gear and auxiliary information (boost, torque, oil temperature…) on the instrument cluster and the HUD. 19 designs on the cluster and 18 on the HUD (Calm clock, G-G trail and Compass among them), an Animation layout (the owner's M3 or your own GIFs), a screen per drive-mode group, following the BC button, HUD navigation with 3D or neon icons, vehicle alerts, the lead-car headway with a departure alert, lane lines, scene recording, settings per driver and favourites.
**Tested in a real car.**
Its tested on My car and others.(g20,g30,g11,g29 Z4 etc)

**What it needs**

| App | What for | Install |
|---|---|---|
| The cluster renderer, `cluster-render` 0.4.2 or later | Puts the pictures on the HUD and the cluster | Required, installed with it (Store's default source) |
| The lead-car helper, `redline-lead` 0.15.51 | Reads the car's values (car ahead, lanes, position) and links the phone | Required, installed with it (this source) |
| `mgu-deploy` 0.7.17 or later | The Store's installer | Required, installed with it (Store's default source) |
| HUD message app 1.45 (Android phone) | KakaoTalk, texts and calls, the schedule, the phone's weather and battery, declining a call with a message | Optional: with the QR code under Basic → HUD lamps → Phone link |
| The controller gate, `mgu-inputgate` 1.3.0 or later | Keeps the car's own list shut while the roller is used, and gives the app the roller to answer or decline a call | Optional: add the `jaimeen77-cmyk/appsKOR` source in the Store, install **Controller gate** and restart the head unit |

→ **[What's new (screenshots)](docs/WHATS-NEW.md)** · **[User guide](docs/CLUSTER-REDLINE.md)**

Its tested on My car and others.(g20,g30,g11,g29 Z4 etc)

### iDrive Circuit 1.0.5 · iDrive 7·8 · English/Korean

<img src="apps/idrive_circuit/screenshots/start-en.png" width="640" alt="iDrive Circuit">

A circuit puzzle for when the car is parked: rotate tiles to bring power to every device. 30 levels.
→ **[Guide](apps/idrive_circuit/README.md)**

Its tested on My car and others.(g20,g30,g11,g29 etc)

### 8게임즈 (Parked Games) 0.2.4 · iDrive 7 · Korean

<img src="apps/parked_games/screenshots/games-menu.png" width="640" alt="8게임즈">

Eight games played with the iDrive controller while parked (lane runner, paddle duel, canyon glide, rev keeper, brick breaker, block drop, sketchpad, chess). The Korean edition of Parked Games.
→ **[Guide (Korean)](apps/parked_games/README.ko.md)**

### GIF 플레이어 (GIF player) 0.4.8 · iDrive 7 · Korean

<img src="apps/gif_home/screenshots/animation-ko.png" width="640" alt="GIF player">

Plays GIFs uploaded from your phone in the home-screen widget and on its Animation screen. Cluster Redline's Animation layout uses the same uploaded GIFs.
→ **[Guide](apps/gif_home/README.md)**

Its tested on My car and others.(g20,g30,g11,g29 etc)

### 스포티파이 (Spotify, Korean edition) 2.0.0 · iDrive 7 · Korean

<img src="apps/spotify/screenshots/now-playing-ko.png" width="640" alt="Spotify Korean edition">

The Spotify Connect player and cover-art library of hexlay/idrive7-custom-apps in Korean, with a Hangul font so Korean song titles show. Needs the internet.
→ **[Guide (Korean)](apps/spotify/README.ko.md)**

### 사각지대 카메라 (Blind Spot, Korean edition) 0.4.1 · iDrive 7 · Korean

<img src="apps/szs_blindspot/screenshots/left-ko.png" width="640" alt="Blind Spot Korean edition">

SzymonStach19/szs-blindspot in Korean: driving in D with the turn signal on, that side's camera shows on the cluster in the map's place. Needs the 360° cameras and the middle of the cluster set to the map. Only an aid. Tested in a G05 (its author) and a G20.
→ **[Guide (Korean)](apps/szs_blindspot/README.ko.md)**

### Seats Easy Access 0.20.0 · iDrive 7·8 · English, Korean · needs Comfort

<img src="apps/seats_easy_access/screenshots/seats-en.jpg" width="640" alt="Seats Easy Access">

A small Seats app: save the exit position, M1 and M2, and let **each driver (BMW profile) pick ignition on → M1 or M2** (already when back in with the door shut, before the ignition); ignition off → exit position; one App On/Off switch. The seat is moved by IterioDev's Comfort (installed from IterioDev's source).
→ **[Guide](apps/seats_easy_access/README.md)**

## Guides

| App | English | 한국어 |
|---|---|---|
| Installation | [Installation](docs/INSTALL.md) | [설치 안내](docs/INSTALL.ko.md) |
| Cluster Redline | [User guide](docs/CLUSTER-REDLINE.md) | [설명서](docs/CLUSTER-REDLINE.ko.md) |
| iDrive Circuit | [Guide](apps/idrive_circuit/README.md) | [설명서](apps/idrive_circuit/README.ko.md) |
| 8게임즈 | — | [설명서](apps/parked_games/README.ko.md) |
| GIF player | [Guide](apps/gif_home/README.md) | [설명서](apps/gif_home/README.ko.md) |
| Spotify (Korean edition) | — | [설명서](apps/spotify/README.ko.md) |
| Blind Spot (Korean edition) | — | [설명서](apps/szs_blindspot/README.ko.md) |
| MSA value check (Korean, read only) | — | [설명서](apps/msa_check/README.ko.md) |
| Seats Easy Access | [Guide](apps/seats_easy_access/README.md) | [설명서](apps/seats_easy_access/README.ko.md) |

[Changelog](CHANGELOG.md)

The pictures in the guides are drawn by the apps' own drawing code from the actual packages, with example data. Colours and positions on the car can differ a little.

Its tested on My car and others.(g20,g30,g11,g29 etc)

## Licenses

- **Cluster Redline** 1.3.10 and later: **permission required** ([apps/cluster_redline/LICENSE](apps/cluster_redline/LICENSE)). Installing and using it in your own car is free; copying, redistributing, modifying or commercial use needs permission. Up to 1.3.9: MIT. Components by others keep their own licenses ([NOTICE](NOTICE.cluster-redline.md)).
- **GIF player**: GPL-3.0, as the original GIF Home (NamelsMissing/mgu-apps) ([NOTICE](NOTICE.gif-home.md)).
- **Spotify (Korean edition)**: GPL-3.0, as the original Spotify (hexlay/idrive7-custom-apps) ([NOTICE](NOTICE.spotify.md)).
- **Blind Spot (Korean edition)**: the app MIT, as the original (SzymonStach19/szs-blindspot); its video program `szs-sidecam` GPL-3.0-or-later, source in [native/szs-sidecam](native/szs-sidecam) ([NOTICE](apps/szs_blindspot/NOTICE)).
- **8게임즈**: MIT, as the original Parked Games Maksim (GitHub: MaxxxFoka)([NOTICE](apps/parked_games/NOTICE)).
- `apps/cluster_redline/fine-cams-data.js`: speed camera data, **source: FineVu (파인뷰)**, used with its consent: free of charge and not commercial only, the source named. No licence of this repository covers it.
- The other apps and the runtime kit: MIT ([LICENSE](LICENSE)).
