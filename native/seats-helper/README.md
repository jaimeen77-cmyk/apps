# seats-helper

The Seats app's own helper. It runs as root (systemd `seats-helper.service`) because the head unit's SOME/IP policy
lets uid 0 see services an app's uid does not. It uses nothing of HUD Redline's helper (`redline-lead`) or of Comfort.

- `seats-helper.js`: the socket `/run/seats-helper/seats.sock` (0666) the Seats app talks to; with no app connected
  nothing runs but the socket.
- `seat-check.js`: the seat check (read only).
- `seats-someip`: subscribes the SOME/IP events it is given and prints them as lines (`ev`, `av`, `ok`). It only
  subscribes: it never sends a request or sets a field. It is `src/seats-someip.cpp`, the same source and binary as
  `native/redline-lead/redline-someip` (built by that folder's `build.sh`), copied so that this helper stands alone.

## Versions

- 0.1.0: the seat check. While the Seats app's **Seat check** is on (the app asks once a second; 5 s without it ends
  it), the car's whole catalog (`/etc/oap/someip/someip-interfaces.json`) and the apps' descriptions are searched for
  seat, door and ignition interfaces, listed with all their members and methods (ids and argument names), their
  fields and events subscribed and every change kept in order. A page on port 18890 (private addresses only) serves
  `seats.txt` to a phone while the check runs.
