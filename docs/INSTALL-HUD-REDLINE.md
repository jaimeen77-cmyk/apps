# Installing HUD Redline and the HUD message app

[한국어](INSTALL-HUD-REDLINE.ko.md) · [Installing the other apps](INSTALL.md) · [HUD Redline user guide](CLUSTER-REDLINE.md) · [The apps](../README.md)

A step-by-step guide for a first install. Written for HUD Redline 1.6.100 and HUD message app 1.13.
The pictures were drawn on a PC by the app's own code; the numbers, addresses and QR codes in them are examples.

## What gets installed

| App | Where | Needed | What it does |
|---|---|---|---|
| **HUD Redline** | Car | Yes | Draws rpm, gear, navigation, lanes and more on the HUD and the cluster |
| The cluster renderer, `cluster-render` | Car | Yes (installed with it) | Puts the pictures on the HUD and the cluster |
| The lead-car helper, `redline-lead` | Car | Yes (installed with it) | Reads the car's values and links the phone |
| **HUD message app** | Android phone | No | Sends KakaoTalk, texts, calls, the schedule, the weather and the phone's battery to the HUD, and lets you design HUD screens on the phone |
| Controller gate, `mgu-inputgate` | Car | No | Keeps the car's own list shut while you open messages with the steering wheel roller |

HUD Redline works without the phone app. In that case do only [step 1](#step-1-what-you-need) to [step 3](#step-3-first-setup-in-the-car).

**The phone app is in Korean only.** This guide gives its button names in Korean with the meaning next to them.

## In short

1. In the car's MGU Store, open **Settings → Add source** and add `jaimeen77-cmyk/apps`, branch `main`.
2. **Install** **HUD Redline (English)**.
3. Open the app, press **Start app**, and press a drive mode in **HUD display setting** and choose **Redline app**.
4. For the phone app, connect the phone to the car's Wi-Fi and scan the QR code on the right under **Basic settings → Android app download** (1.7.43). If no QR shows, set **Phone link** on that screen to **On** (on from the start since 1.8.15).
5. Install the app on the phone, press **설치한 앱에 연결하기** (connect the installed app), then allow **notification access**.

---

## Step 1. What you need

| What | Details |
|---|---|
| Car | iDrive 7 or iDrive 8. It installs on iDrive 8, but has not been checked enough in real iDrive 8 cars |
| MGU Store | Must already be on the head unit; see below |
| Internet in the car | The Store must say **Online** |
| Power | Parked, with the engine running or a charger connected until the install is done |
| Phone (only for the phone app) | Android 8.0 or later. **iPhones are not supported** |

**No MGU Store yet?** Install it first with the [MGU Store guide](https://github.com/robertnisipeanu/mgu-store). Only this part needs a computer (Windows, macOS or Linux) and root SSH access to the head unit. Once the Store is there, apps are installed in the car without a computer.

**Internet for the car**: in the Store, **Settings → Wi-Fi** connects it to a phone hotspot or your home Wi-Fi. An Android phone on USB with USB tethering switched on works too.

## Step 2. Install HUD Redline in the car

### Add the source (once)

1. Open **MGU Store** from the car's app list.
2. Press **Settings → Add source**.
3. Type this name exactly:

   ```text
   jaimeen77-cmyk/apps
   ```

4. When asked where to install from, choose the branch **`main`**, not Releases or Tags.
5. In **Settings**, press **Check now**.

Keep the Store's default source `robertnisipeanu/idrive-apps`: the cluster renderer comes from there. If you removed it, add it again the same way.

> If you cannot type the name on iDrive 8, switch on **Settings → Phone access** in the Store and add the source from the phone page, as the MGU Store guide describes.

### Install the app

1. On the **Store** page choose **HUD Redline (English)**.
2. Press **Install**. If the cluster renderer or the lead-car helper is missing or too old, the Store installs it first.
3. Leave the engine or charger on until it finishes. The app is built in the car, so this takes a while.
4. If it says **Restart pending**, press **Settings → Restart head unit**. On iDrive 8 an installed app only appears after a restart.

The English and Korean editions are separate apps. Install **only one of them**.

## Step 3. First setup in the car

Do this while stopped. At 5 km/h or more the settings screen does not take input.

**1)** Open **HUD Redline** from the app list. A version number at the top right means it is installed.

The first time, the **First setup helper** opens (1.6.111). Answer its four questions and press **Use this**: that does 3) to 5) below in one go. With **Not now**, follow the steps below by hand. The helper stays in the first row of Basic settings.

![First setup helper](../screenshots/cluster_redline/manual/setup-helper-view-en.jpg)

**2)** In **Basic settings → Car settings → App and driver**, at **App operation**, press **Start app (auto start)**. From then on it starts by itself with the car.

![Basic settings](../screenshots/guide/install/1-start-en.jpg)

**3)** In **Basic settings → Car settings → Car and units → Vehicle type**, choose Petrol / Diesel / eDrive / M.

**4)** In **HUD display setting**, press each drive mode that should show it (such as **Sport**) and choose **Redline app** under **On the HUD**. All modes start as **Stock display**, so without this step the Redline screen does not appear on the HUD.

![On the HUD, in a drive mode's menu](../screenshots/guide/install/2-drive-modes-en.jpg)

**5)** In **Basic settings → HUD lamps**, switch on the features you want, such as lane lines, lead-car headway or weather. Most of them start switched off.

![HUD lamps](../screenshots/guide/install/3-hud-lamps-en.jpg)

The car app is now ready. The [user guide](CLUSTER-REDLINE.md#2-first-setup-5-minutes) explains how to change the design and positions, and how to show it on the cluster.

---

## Step 4. Install the HUD message app (Android phone)

The phone app is not on the Play Store. Get it straight from the car, or from GitHub.

### Way A. With the car's QR code (recommended)

The phone needs no internet for this: the car sends the app file itself.

1. Connect the phone to the **car's Wi-Fi (hotspot)**. If the phone says this Wi-Fi has no internet, stay connected.
2. In the car open **Basic settings → Android app download** and see that **Phone link** under **2. Link it to the car** is **On**. It is on from the start since 1.8.15.

   ![Phone link](../screenshots/guide/install/4-phone-link-en.jpg)

3. Scan the QR code with the phone's camera and open the page.

   <img src="../screenshots/guide/install/5-phone-page.jpg" width="300" alt="The page the QR code opens">

4. Press the first button, **HUD 메시지 앱 받기** (get the HUD message app). Open the downloaded file `hud-message.apk` and press **Install**.
5. If the phone says it may not install apps from this source, press **Settings** in that message, switch on **Allow from this source**, and go back. The wording differs a little between phones.

Keep this page and the car's screen open: you need them in [step 5](#step-5-connect-the-phone-to-the-car).

### Way B. From GitHub

For installing it ahead of time, away from the car. Open this link on the phone, then install as in points 4 and 5 above.

**[Download the HUD message app (hud-message.apk)](https://github.com/jaimeen77-cmyk/apps/raw/main/native/redline-lead/hud-message.apk)**

Do not install a copy from anywhere else.

### If a Samsung phone refuses to install it

**Auto Blocker** stops apps from outside the Play Store and the Galaxy Store.

1. On the phone, switch off **Settings → Security and privacy → Auto Blocker**.
2. Install the HUD message app.
3. Switch Auto Blocker on again. While it is on it also stops the app's updates, so switch it off for a moment when you update.

## Step 5. Connect the phone to the car

You do this once. The phone must be in the car's Wi-Fi, and the car must have its **Phone link** screen open.

**With the QR code**: on the page from step 4, press the second button, **설치한 앱에 연결하기** (connect the installed app). If you closed the page, scan the QR code again.

**With the digits**: for when the QR code is hard to scan, or you got the app from GitHub.

1. In the app, open the **연결** (connection) tab and press **차 찾기** (find the car). It takes about 10 seconds.
2. Type the **six digits** on the car's Phone link screen and press **등록하기** (register).

The digits change once used. After five wrong tries, close the Phone link screen and open it again for new ones.

> The QR code holds the encryption key for this car. Do not send a photo of it to anyone.

## Step 6. Allow what the app needs

| Permission | Where | Without it |
|---|---|---|
| **Notification access** (required) | **연결** (connection) tab → **알림 접근 허용하기** | KakaoTalk, texts and calls do not reach the HUD |
| Calendar | **일정** (schedule) tab → **캘린더 허용하기** | Today's schedule does not show under the greeting |
| Phone · call log · SMS | **알림** (notifications) tab → 전화 거절 메시지 → **권한 허용하기** | You cannot decline a call from the car and send a text |
| Installing updates | **연결** tab → **업데이트 설치 허용하기** | New versions do not install by themselves |

Notification access alone is enough for the basics. Allow the others only if you want what they do.

**If the phone says "Restricted setting"** (Android 13 or later): Android shows this for apps from outside the Play Store.

1. In the **연결** tab press **앱 정보 열기** (open app info).
2. At the top right press **⋮ → Allow restricted settings**.
3. Go back to the app, press **알림 접근 허용하기** again and switch on **HUD 메시지**.

If there is no ⋮, try to switch on notification access once first. It appears after the "Restricted setting" message.

## Step 7. Check that it works

1. The top right of the phone app should say **차와 연결됨** (connected to the car) in green.
2. In the **알림** tab press **시험 메시지 보내기** (send a test message).
3. When the sender's name **시험** (test) shows on the HUD, the phone is connected.
4. Press the right roller on the steering wheel within the 8 seconds the name is shown, and the text opens large.

From then on the phone connects by itself whenever it is in the car's Wi-Fi. The car's Phone link screen switches each thing shown on the HUD on or off. **Weather** starts switched off.

HUD screens designed on the phone can be taken over in the car: see the [Phone link section of the user guide](CLUSTER-REDLINE.md#4-7-1-phone-link-android), or the [picture guide (Korean)](PHONE-TO-BC.ko.md).

## Optional. The controller gate

Install it if the car's own list opens as well when you press the roller.

1. In MGU Store add the source `jaimeen77-cmyk/appsKOR`, branch `main`, and press **Check now**.
2. Install **Controller gate** (`mgu-inputgate`, listed in Korean as iDrive 컨트롤러 연결) 1.3.0 or later.
3. Press **Settings → Restart head unit**.

---

## Update

**Car**: MGU Store → **Settings → Check now** → **Installed** → **Update** on HUD Redline. The matching lead-car helper comes with it, and your settings stay. Updates do not install by themselves.

**Phone**: with **자동 업데이트** (automatic update) on in the **연결** tab and installing updates allowed, new versions install by themselves while you are away from the car (Android 12 or later). To update right away press **새 버전 확인** (check for a new version). You can also download it from the car's QR page and install it over the old one; the connection and permissions stay.

## Remove

**Car**: MGU Store → **Installed** → HUD Redline → remove. To only pause it, press **Stop app** in **Basic settings → Car settings → App and driver → App operation**. Other apps use the cluster renderer too, so remove it only when nothing needs it.

**Phone**: set Phone link to **Off** in the car, then uninstall the app like any other.

## If something does not work

### Car

| Symptom | Check |
|---|---|
| HUD Redline is not in the Store | Source name `jaimeen77-cmyk/apps`, branch `main`, **Check now**, the Store says Online |
| The install is blocked by a missing tool | The default source `robertnisipeanu/idrive-apps` is added |
| Installed, but not in the app list | Restart pending? **Settings → Restart head unit** |
| Nothing on the HUD | **Start app** pressed, and the current drive mode set to **Redline app** |
| Nothing on a small HUD (G29 Z4) | `cluster-render` 0.8.21 or later |
| Updated, but nothing changed | The version at the top right; the Korean edition not running as well |
| `UPDATE_FAILED` | [Install failure diagnosis (Korean)](REDLINE-INSTALL-FAILED.ko.md) |

### Phone

| Symptom | Check |
|---|---|
| The QR page does not open | The phone is in the car's Wi-Fi and Phone link is **On**. If it still fails, switch off mobile data for a moment and scan again |
| The app does not install | Allow from this source; Auto Blocker on Samsung phones |
| **차 찾기** does not find the car | The phone is in the car's Wi-Fi and the Phone link screen is open. Even with Android Auto playing, the Wi-Fi may have to be connected separately |
| The app says **차와 연결 안 됨** (not connected) | The phone is in the car's Wi-Fi and HUD Redline is running |
| The app says **차에서 꺼져 있음** (off in the car) | Set Phone link to **On** in the car |
| The test message shows, but KakaoTalk does not | Notification access; **KakaoTalk** on in the car's Phone link screen; KakaoTalk notifications showing on the phone |
| Only the sender shows, no text | Whether the phone or KakaoTalk hides the content of notifications |
| You have a new phone | Start again from step 4 on it |

More symptoms are in the [user guide's troubleshooting](CLUSTER-REDLINE.md#13-troubleshooting).

## Good to know

- Messages and the schedule go encrypted to the connected car only. Messages are not stored in the car or the phone app; the schedule is stored in the car for the greeting.
- With **Weather** on in the car, the car's place, rounded to about 5 km, goes to the weather service Open-Meteo.com. With it off, nothing is sent.
- Do not change settings while driving.
