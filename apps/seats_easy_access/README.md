# Seats Easy Access 0.17.0

[한국어](README.ko.md)

A small seat app. The seats are moved by IterioDev's **Comfort**; this app only sends it commands.

- **Save exit position, M1, M2**: set the seat with its switches and press the button; Comfort keeps it. M1 and M2 are
  the app's (Comfort's) memories, **not** the car's memory buttons.
- **Ignition move per driver**: each driver (BMW profile) picks "ignition on: to M1 / to M2 / none", e.g. driver A M1,
  driver B M2.
- **Ignition off: exit position · On/Off**: switching the car off moves the driver seat to the exit position (as
  Seats 0.7); opening the door moves nothing.
- **Door shut: move before ignition · On/Off** (**On** at first; Off only in 0.16.0): back in with the door shut, the
  chosen memory before the ignition; off, at the ignition.
- **Occupancy check** (0.16.0, needs the Seats helper 0.6.0): the car's seat occupancy and belt values on the screen and
  in seats.log (read only).

![Seats Easy Access](screenshots/seats-en.jpg)

## Install

Add the MGU Store source `jaimeen77-cmyk/apps` (branch `main`) and IterioDev's source, then install Seats Easy Access;
Comfort (`iteriodev-comfort`) comes from IterioDev's source. The Seats helper (`seats-helper` 0.6.0) is optional: it serves the logs to a phone (Get logs) and reads the car's occupancy values for the Occupancy check (root only); it never moves the seat.

## Use

1. In your driving position press **Save M1** (and **Save M2** for a second one).
2. At an easy exit position press **Save exit position**.
3. Each driver opens the app and picks **to M1 / to M2 / none** (a new driver starts with none; no profile or guest: nothing).
4. **Ignition off: exit position** On / Off (On at first, one setting for all drivers).
5. **Door shut: move before ignition** On / Off (On at first; see below).

Saves only while stationary. Ignition off: when the app sees the car go from on to off while
standing, the driver seat goes to the exit position at once (Comfort's exit), once per power-off; nothing while still
rolling; given up after 20 s. Auto start-stop: Comfort's carOn is the car's state (VehicleCondition test /
ready to drive / driving), not the engine speed, so an engine stopped at the lights keeps it on (seen on the user's car). 0.11.0 switches Comfort's door-open Easy Access off once; Comfort brings the seat back once the car is
on with the door shut. Ignition on: once per power cycle seen off while parked; after 8 s, 3 s of Comfort idle
and the same profile read for 2.5 s, the driver's choice is called (nothing when the driver is not known within a
minute); nothing when already there; one retry after 2 s when more than 80 counts short; cancelled when the car moves.
Comfort's own way back for the driver (door shut, car on) is stopped with Comfort's stop when it starts within 60 s of
the power-on and the driver chose a memory (at most 3 stops; the passenger's, "none" and unknown drivers left alone). From 0.11.2 the driver is read at once at power-on and the same driver as last time counts as known at once, so the stop goes before Comfort moves the seat (it moves 2 s after power-on); a different driver takes 2.5 s. From 0.12.0 only while the seat still stands where it was left at the power-off (after the exit move, or at the power-off when there was none): moved since by another key's memory (the car's own) or its switches (any axis over 80 counts), it is left there and the screen says so. The app also writes seats.log in its data folder (what Comfort reported, the counters, each command sent and why); the Get logs button opens the Seats helper's phone page (QR, port 18890, car hotspot; off after 15 minutes) with it and Comfort's comfort.log. From 0.12.2 Delete logs there (two taps within 4 s) removes seats.log and gives comfort.log only from then on (its file left as it is; seats-helper 0.2.1). From 0.12.1 the exit move is checked against the exit position once Comfort is done and sent once more (after 5 s of Comfort idle) when an axis is more than 40 counts off; the ignition move counts as there within 40 counts and its one more recall waits 5 s of Comfort idle. From 0.12.2 the target is the seat's counters kept when the exit position is saved from the app (Comfort's status gives none); one saved before shows "saved (save again)".

Occupancy check (0.16.0, seats-helper 0.6.0): while on, the helper searches the car's SOME/IP catalog
(`/etc/oap/someip/someip-interfaces.json`) for occupancy, occupant and belt values (always `SeatInformation` 0x1030
`seatOccupancyStatusForEachSeat`) and subscribes them, subscribe only (not Comfort's hmictl). The right panel shows each
one offered / not offered / no answer, its last bytes (a byte changing all the time as `..`) and how many came; each
change goes to seats.log (`occ`) beside the driver door lines and Comfort's power state. Try: sit down, get out, power
on without starting, start, 10 s each, then send seats.log. Off by itself after 10 minutes, and when Get logs is turned on.

0.17.0 (the user: "as at first: the door shut, forward; ignition off, back - and done"): the door-shut move is On by
default again (kept as doorMove; 0.16.0's saved Off is not read), and a door opening no longer brings the seat back
(0.14.0-0.16.0): it only stops a move still running; the next door shut moves it again. The Occupancy check found no
value that changed with the car off (BeltContactSeatOccupancy 0x3530 stayed the same getting out and in; the car's own
"nobody in the car" follows only the door order), so the door stays the trigger and the empty-seat limit stays; the
button is kept for value checks.

Back in with the door shut (0.13.0): with the car on, the seat module often did not answer Comfort's stop ("STOP
unconfirmed", the user's car, 2026-12-19) and the seat overshot and came back; every move with the car off was clean.
So the memory is now called before the ignition: the app cannot read the doors and Comfort's status has none, but
Comfort's log says "driver door open/closed" as it happens; from 0.15.0 the app reads it itself (read only, with the car off, new lines every 0.3 s; 0.13.0-0.14.0 had the Seats helper read it). The driver door
closed the second time since the car off (the first is getting out), and not opened with the car's "standby, nobody in
the car" (getting out): the driver's choice is called 1.5 s later. The door opened during it: stopped (Comfort's stop).
0.14.0-0.16.0 brought the seat back to the exit position when the door opened with the car still off after such a move; removed in 0.17.0. Value checks of 0.14.0: the app
can read Comfort's log itself (mode 644); the car's seat occupancy (SOME/IP `SeatInformation` 0x1030) was not offered
with the car off, so the door stays the trigger. Comfort's status and log have no occupancy either. Called before: at the power-on the driver is read again after 8 s; the same driver: left there ('시동 전 도착'); another driver (another key; the car's profile can change only about a second before the power-on): that driver's choice. Comfort's way back still stopped; from 0.13.1 one stop, another only when Comfort still runs it 3 s later.
Comfort's log not readable, the head unit started after the door shut, or only one door shut since the car off (a driver change): the
power-on move as before. Limit: only the door is seen, so taking something out of the car and shutting the door can
move the empty seat (about 14 of 183 power-ons in the past logs); the next entry then finds M1/M2, not the exit position.

Light: text only, drawn only when shown and changed; a Comfort status every 2 s (1 s during an ignition move's minute),
a connect try every 5 s while Comfort is missing; the profile read only while shown or preparing a move. Commands sent:
get, exit save and recall, Easy Access off (once), driver M1/M2 save and recall, stop (only for Comfort's driver way back).

Privacy: the choices (and the ignition-off switch) are kept in `drivers.json` in the app's data folder, the profile reference only as a SHA-256, with
the name shown on the screen.

## License

MIT ([LICENSE](LICENSE)). Comfort is made by IterioDev and is not included here (installed unchanged from IterioDev's
source). Other parts: [NOTICE](NOTICE), [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
