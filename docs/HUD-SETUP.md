# HUD Redline: setting up and decorating the HUD

[한국어](HUD-SETUP.ko.md) · [Feature guide](CLUSTER-REDLINE.md) · [Installation](INSTALL-HUD-REDLINE.md) · [The apps](../README.md)

How to set up the HUD and make it your own, step by step. What each feature does is in the [feature guide](CLUSTER-REDLINE.md).

Written for HUD Redline 1.7.75, with the app already installed. Do this **while parked**: above 5 km/h the settings screen takes no input. The pictures are drawn on a PC by the app's own code, with sample values. An orange frame marks what to press or look at.

## Contents

1. [A first screen with the setup helper](#1-a-first-screen-with-the-setup-helper)
2. [Decorating the HUD](#2-decorating-the-hud)
3. [The look and colour of each feature](#3-the-look-and-colour-of-each-feature)
4. [A different screen for each drive mode](#4-a-different-screen-for-each-drive-mode)
5. [Changing screens with the BC button](#5-changing-screens-with-the-bc-button)
6. [Saving favorites](#6-saving-favorites)
7. [Decorating on a phone and sharing](#7-decorating-on-a-phone-and-sharing)
8. [Some ideas](#8-some-ideas)
9. [When something does not work](#9-when-something-does-not-work)

If you are new, 1 and 2 are enough.

## 1. A first screen with the setup helper

Four questions set up the HUD's screen and alerts in one go. It opens by itself once on a new install. In a car already using the app, open it from the first row of **Basic settings**. Nothing changes until you press **Use this** at the end.

![Where the helper is](../screenshots/guide/setup/01-helper-open-en.jpg)

**1) The engine.** The red zone and the shift alert follow it.

![Question 1: the engine](../screenshots/guide/setup/02-helper-engine-en.jpg)

**2) What the HUD shows.** **Stock display** leaves the car's own HUD alone and skips the next two questions.

![Question 2: what the HUD shows](../screenshots/guide/setup/03-helper-look-en.jpg)

**3) When it shows.** **All the time** is a good start. With **Only in Sport** the other modes show no guidance or alerts of the app either.

![Question 3: when](../screenshots/guide/setup/04-helper-when-en.jpg)

**4) How many alerts.** **Driving help too** is a good start.

| Choice | Switched on |
|---|---|
| Only the needed ones | Vehicle alerts (cameras, speeding), traffic light, doors, tyre pressure |
| Driving help too | Those, plus headway, blind spot warning, icy road |
| Many | Those, plus weather, turn signals, lane lines, rest alert |

![Question 4: alerts](../screenshots/guide/setup/05-helper-alerts-en.jpg)

**5)** Look at the picture and press **Use this**. The HUD then shows a sample for a moment: press **Keep it**, or **Put it back** to undo.

![The picture, then Use this](../screenshots/guide/setup/06-helper-apply-en.jpg)

## 2. Decorating the HUD

### Step 1. Open All modes common

In **HUD display setting**, press **All modes common**. What you make here shows in every drive mode that has no screen of its own.

![HUD display setting › All modes common](../screenshots/guide/setup/07-common-open-en.jpg)

The picture on the left is the HUD as it is. The buttons on the right each change one thing.

![The decorating menu](../screenshots/guide/setup/08-common-menu-en.jpg)

### Step 2. Choose a design

Press **Its design** and choose a layout. **No layout** shows only the features, without a gauge.

![Choosing a layout](../screenshots/guide/setup/09-design-en.jpg)

### Step 3. Choose the extra values

Boost, oil temperature, average consumption and so on: up to 2 as **gauges** or 4 as **text**. Press them in order, then **OK** to save.

![Choosing the extra values](../screenshots/guide/setup/10-values-en.jpg)

### Step 4. Switch the features on

In **Features on / off · place · size**, press a feature's name, then **Turn feature on / off**. A green line under the name means on; a dim name is off.

![Example: switching the weather on](../screenshots/guide/setup/11-features-en.jpg)

### Step 5. Suggested arrangement

Several features may overlap. Back in the menu, **Suggested arrangement** moves them apart. **Undo the arrangement** puts them back.

![Before and after](../screenshots/guide/setup/12-arrange-en.jpg)

### Step 6. Adjust the places and sizes

Open **Features on / off · place · size** again and choose what to move. The arrows move it, − and + size it. Several chosen together move together, and the width or height can be changed alone. The HUD shows it as you go. **First place**, pressed twice, puts the chosen ones back.

![Place and size](../screenshots/guide/setup/13-place-en.jpg)

### Step 7. Done

Press **Done**. **Back**, pressed twice, takes back everything changed since you opened this menu.

## 3. The look and colour of each feature

### Navigation

**NAV display setting**, first row: choose what shows on the HUD. Red means on.

![What the guidance shows](../screenshots/guide/setup/14-nav-parts-en.jpg)

The colour row: the colours of the arrow and the text, and the arrow's style.

![Guidance colours](../screenshots/guide/setup/15-nav-colour-en.jpg)

### Headway, lane lines, turn signals, weather

All in **Basic settings → HUD lamps**.

- **Headway**: Simple shows the time gap and distance, Detailed the closing speed too. The moving-off alert is here as well.

![Headway](../screenshots/guide/setup/16-headway-en.jpg)

- **Lane lines**: Basic, Basic+ or 8-bit.

![Lane lines](../screenshots/guide/setup/17-lanes-en.jpg)

- **Turn signals on HUD**: the arrow's shape and colour, and the blind spot warning.

![Turn signals](../screenshots/guide/setup/18-turn-en.jpg)

- **Weather**: always, or only when it changes; in a box or as text only.

![Weather](../screenshots/guide/setup/19-weather-en.jpg)

### Alerts and sounds

In **Basic settings → Alerts**. **Danger alerts** (cut-in, pedestrian, tyre pressure, ice and so on) share one place. **Vehicle alerts** (speeding, school zone, speed camera) have their own. Sounds are switched on and chosen in **Basic settings → Car settings → Sounds, phone, music → Alert sounds**.

![Danger alerts](../screenshots/guide/setup/20-alerts-en.jpg)

> If a drive mode has a screen of its own, looks and colours changed in Basic and NAV display settings apply **only to the modes that follow the common screen**.

## 4. A different screen for each drive mode

For example, Standard every day and the Arc layout only in Sport.

1. In **HUD display setting**, press **Sport**.
2. Decorate it as in [part 2](#2-decorating-the-hud).
3. Press **Done**. **Own screen** now shows under Sport on the first screen.

![Sport with its own screen](../screenshots/guide/setup/21-sport-en.jpg)

A mode set apart keeps its design, features and places whole, so later changes to the common screen do not reach it. It is easier to finish the common screen first. To go back to it, press **Follow the common screen** twice.

Each mode also has a choice of what is **On the HUD**.

| Choice | What shows |
|---|---|
| Redline app | The screen made in the app |
| Stock display | The car's own HUD alone, without the app's guidance and alerts |
| Favorite | [A saved screen](#6-saving-favorites) |
| BC mode | [Screens changed with the BC button](#5-changing-screens-with-the-bc-button) |

![What each mode shows](../screenshots/guide/setup/22-mode-choice-en.jpg)

## 5. Changing screens with the BC button

Each press of the BC button on the indicator stalk can bring up another HUD screen.

**1)** In the drive mode to use it in, choose **BC mode**.

![Choosing BC mode](../screenshots/guide/setup/23-bc-choose-en.jpg)

**2)** Back on the first screen, decorate each page. Page 1 starts as **No change**, which leaves what was on the HUD; choose **Follow the common screen** to have it like the common one, or **Its own screen** to decorate it. A page that follows becomes its own once anything on it is changed.

![Decorating a BC page](../screenshots/guide/setup/24-bc-page-en.jpg)

**3)** If the car's BC page and the HUD get out of step, bring the car to page 1 and press **The car shows page 1: match**.

![Matching page 1](../screenshots/guide/setup/25-bc-match-en.jpg)

## 6. Saving favorites

Up to five HUD looks with their settings. In the **Favorites** tab, press **Register** on an empty row, and **Load** to use it.

![Register and load](../screenshots/guide/setup/26-favorites-en.jpg)

Choose **Favorite** under **On the HUD** in a drive mode to show a saved screen there. Each press goes to the next saved one.

![A favorite for a drive mode](../screenshots/guide/setup/27-favorite-mode-en.jpg)

## 7. Decorating on a phone and sharing

With the **HUD Message app** on an Android phone you can drag things into place with a finger. See [Installation](INSTALL-HUD-REDLINE.md) to get it. The phone app is in Korean; the Korean names are in brackets.

1. In the decorate tab (꾸미기), press new screen (새 화면 만들기). It keeps up to eight.
2. Choose the layout and values under design (디자인) and the features under items (표시 항목).
3. Under arrange (배치), drag things into place, size them, then save (저장).

![The phone app: the list, the items, the arrangement](../screenshots/guide/setup/28-phone.jpg)

**Into the car**: open the screen to change and press **From phone (phone app · QR)**. The screens saved on the phone are listed.

![Taking a screen made on the phone](../screenshots/guide/setup/29-from-phone-en.jpg)

**Sharing**: send the picture made with share this screen (이 화면 공유하기) in the phone app. The other person needs no app, and an iPhone works too: save the picture, connect the phone to the car's Wi-Fi (hotspot), scan the code shown by **By QR** in the car and choose the picture.

## 8. Some ideas

| For | Try |
|---|---|
| Commuting | Standard with the traffic light, headway and blind spot warning. In the helper: **Revs and gear**, **Driving help too** |
| A calm view | The Calm clock. In the helper: **Clock** |
| As much as possible | Standard with weather, turn signals and lane lines too. In the helper: **Many** |
| The stock HUD with guidance only | The drive mode on **Redline app**, the design on **No layout** |
| Something special in Sport | Standard for all, the Arc with boost and torque in Sport |

![Top: as much as possible · bottom: a calm view](../screenshots/guide/setup/30-ideas-en.jpg)

## 9. When something does not work

| What happens | Check |
|---|---|
| Nothing on the HUD | **Basic settings → Car settings → App and driver → App operation** is on **Start app**, and the current drive mode is not on **Stock display** in **HUD display setting** |
| The common screen changed but one mode did not | That mode has its **own screen**. Change it there, or press **Follow the common screen** |
| A feature that is on does not show | Many show only when needed: headway with a car ahead, the traffic light with one ahead |
| Things overlap | **Suggested arrangement** |
| Back to before the helper | **Basic settings → First setup helper → Back to before the helper**. Only the last time it was applied |

More in the [feature guide's troubleshooting](CLUSTER-REDLINE.md#13-troubleshooting).

The alerts are only an aid. The road and its signs come first.
