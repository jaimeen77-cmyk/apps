# Seats Easy Access 0.9.2

[한국어](README.ko.md)

A small seat app with two features. The seats are moved by IterioDev's **Comfort**; this app only sends it commands.

- **Save exit position**: move the seat with the car's switches and press the button; opening the driver door takes the seat there.
- **Save M1**: in your driving position press it; that position becomes the app's M1. The app's M1 is kept by Comfort and
  is **not** the car's M1 button.
- **Ignition on: M1**: switching the car on takes the driver seat to the app's M1.

![Seats Easy Access](screenshots/seats-en.jpg)

## Install

Add the MGU Store source `jaimeen77-cmyk/apps` (branch `main`) and IterioDev's source, then install Seats Easy Access;
Comfort (`iteriodev-comfort`) comes from IterioDev's source. The 0.8.0 `seats-helper` is no longer used and can be removed.

## Use

1. Move the seat to an easy exit position with the seat switches.
2. Press **Save this position as exit position**: Comfort keeps it as its exit position, and its Easy Access is switched on
   if it was off (door open: out).
3. In your driving position press **Save this position as M1** (stationary only).
4. Switch **Ignition on: M1** on (off at first).

Ignition M1: once per power cycle seen off while parked; 8 s after power-on and 3 s of Comfort idle (6 s was too early
on the car); Comfort's own way back for the driver (door shut, car on: back to the place before the door opened) is
stopped with Comfort's stop when it starts within 60 s of the power-on, and M1 is called instead (also when it starts
after M1 was done; at most 3 stops per power cycle; the passenger's is left alone; with the option off it runs as
usual); nothing is sent when the seat already is at M1; one retry after 2 s
when the seat ended more than 80 counts short; cancelled when the car moves.

Light: text only, drawn only when shown and changed; a Comfort status every 2 s in the background (1 s while an M1
recall is prepared or checked), a connect try every 5 s while Comfort is missing. Only these commands are ever sent:
get, exit save (driver), Easy Access on, driver M1 save and recall, stop (only for Comfort's driver way back).

## License

MIT ([LICENSE](LICENSE)). Comfort is made by IterioDev and is not included here (installed unchanged from IterioDev's
source). Other parts: [NOTICE](NOTICE), [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
