# seats-helper

The Seats app's own helper, optional from Seats 0.15.0 (Get logs only). It runs as root (systemd `seats-helper.service`) because a page for a phone needs the head
unit's firewall opened for its port, which an app cannot do. It uses nothing of HUD Redline's helper (`redline-lead`)
or of Comfort's code.

- `seats-helper.js`: the socket `/run/seats-helper/seats.sock` (0666) the Seats app talks to; with no app connected
  nothing runs but the socket.

## Versions

- 0.5.0: Get logs only again, optional (Seats 0.15.0 reads the driver door from Comfort's log itself; the seat occupancy
  of 0.4.0 was not offered with the car off). The door follower, the occupancy check and `seats-someip` are gone.
- 0.4.0: value check - seat occupancy. While the door is followed (car off) `seats-someip` (this helper's own
  read-only SOME/IP reader, 0.1.0's; `src/seats-someip.cpp`, the same as redline-lead's redline-someip) subscribes
  `de.bmw.infrastructure.occupantmodel.SeatInformation` 0x1030 v1 instance 1, field `seatOccupancyStatusForEachSeat`
  0x8001 group 1, and the status gives `occ` (offered, raw bytes, when, how many). Subscribe only. IterioDev's hmictl
  (Comfort's) is not used.
- 0.3.0: the driver door (Seats 0.13.0: the memory before the ignition). While the app asks (`{"t":"cmd","doors":true}`
  once a second, the car off; 5 s without it ends it) the helper follows `comfort.log` (new lines every 300 ms; the last
  64 KB give the state to start from; a plain file, no link followed) and adds `door` to its status: the last driver door
  line (`open`/`closed`) and its time, the last `car off` and `car on`, how many times the driver door closed with the car
  off since that car off, the last door opening and the last `car standby, nobody in the car`. Read only; nothing is sent
  to the car.
- 0.2.1: Delete logs (Seats 0.12.2). The app removes its own seats.log and sends `since` (ms) with each ask; `comfort.log`
  is given from that time on (its lines' leading ISO times). Comfort's file is never changed.
- 0.2.0: log download only (Seats 0.12.0; the user: "the Seats app's log from the Seats app"). While the app's
  **Get logs** is on (the app asks once a second with its data folder; 5 s without it closes the page), a page on port
  18890 (private addresses only, one firewall rule tagged `seats-helper-share`) gives `seats.log` (the app's) and
  `comfort.log` (IterioDev Comfort's own log), each with its older part first, read only, no link followed. 0.1.0's
  seat check (SOME/IP read only, `seat-check.js`, `seats-someip`) is gone.
- 0.1.0: the seat check for Seats 0.8.0 (not used from Seats 0.9.0).
