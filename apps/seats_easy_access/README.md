# Seats Easy Access 0.8.0

[한국어](README.ko.md) · [Installation](../../docs/INSTALL.md) · [Apps](../../README.md)

The Seats app is being made again from the start: light on memory and CPU, and doing two things only.

- Driver door opened: the seat goes to the exit position.
- Ignition on: the seat goes to the saved M1.

Unlike 0.7.x it does not use IterioDev's Comfort. This repository's **Seats helper** (`seats-helper`, root) reads the
car.

**0.8.0 is the value check.** It finds how the car reports the seats, the doors and the ignition, and whether it has a
command that moves a seat. It does not move a seat yet.

## Seat check

![Seat check](screenshots/seat-check-en.jpg)

1. Put the phone on the car's Wi-Fi (hotspot).
2. Press **Seat check · Off** to turn it **On**. A QR code shows on the right.
3. Wait 5 s between steps: driver door open, close; ignition on; the seat switch forward / back a little; the M1
   button; ignition off.
4. Scan the QR code with the phone and download **seats.txt**.

The check goes on with the screen closed. It stops with **Off** or when the app stops, and is off at each app start.

seats.txt lists the seat, door and ignition interfaces of the car's whole SOME/IP catalog with their **methods
(names, ids, argument names)**, and every change of their values in order. **Read only**: the helper only subscribes;
it calls no method and sets nothing. The phone page (port 18890, private addresses only) is open only while the check
is on.

## License

MIT ([LICENSE](LICENSE)); see [NOTICE](NOTICE) and [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES). The helper is in
[native/seats-helper](../../native/seats-helper/README.md).
