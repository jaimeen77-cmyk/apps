# seats-helper

The Seats app's own helper. It runs as root (systemd `seats-helper.service`) because a page for a phone needs the head
unit's firewall opened for its port, which an app cannot do. It uses nothing of HUD Redline's helper (`redline-lead`)
or of Comfort's code.

- `seats-helper.js`: the socket `/run/seats-helper/seats.sock` (0666) the Seats app talks to; with no app connected
  nothing runs but the socket.

## Versions

- 0.2.1: Delete logs (Seats 0.12.2). The app removes its own seats.log and sends `since` (ms) with each ask; `comfort.log`
  is given from that time on (its lines' leading ISO times). Comfort's file is never changed.
- 0.2.0: log download only (Seats 0.12.0; the user: "the Seats app's log from the Seats app"). While the app's
  **Get logs** is on (the app asks once a second with its data folder; 5 s without it closes the page), a page on port
  18890 (private addresses only, one firewall rule tagged `seats-helper-share`) gives `seats.log` (the app's) and
  `comfort.log` (IterioDev Comfort's own log), each with its older part first, read only, no link followed. 0.1.0's
  seat check (SOME/IP read only, `seat-check.js`, `seats-someip`) is gone.
- 0.1.0: the seat check for Seats 0.8.0 (not used from Seats 0.9.0).
