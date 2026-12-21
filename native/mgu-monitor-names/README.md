# MGU Monitor app names and usage 0.2.1

**MGU Monitor is no longer published.** This tool stays in the Store listing only so cars that have it can remove it
(remove MGU Monitor first, then this tool). Do not install it.

Required by both MGU Monitor 1.1.1 language editions. MGU Store packages this
component directly with its standard tool packer; no build step or SDK.

A root oneshot reads only installed app identity metadata and exports
`/dev/shm/mgu-monitor-names/apps.json`, mode 0644 in a root-owned 0755 folder.
The map includes UID, app id, display title and available RHMI title languages.
Other apps' data/settings and permission modes are untouched. Only the name map
is written. Files outside a real app home and oversized/nonregular metadata
are ignored. No network request, credentials or updater secret is used.

`postInstall` writes the initial map. A systemd timer refreshes once a minute,
starting after boot. A newly installed tool may require the Store's normal
restart step before its timer starts. Source/license: this repository's MIT.

## 0.2.1: removable from the Store

Marked `uninstallable`, so the Store offers its Remove (and takes it along with MGU Monitor's Remove) also once no
source lists it.

## 0.2.0: per-app CPU / RAM as root

The user: MGU Monitor could not read every app's processes with its own uid. `usage.sh`, run by
`mgu-monitor-usage.service` (root, `Nice=10`, restarted if it stops), writes a snapshot of `/proc` every 5 s to
`/dev/shm/mgu-monitor-names/procs.txt` (0644, written to a temporary file and moved): a header line
`@ <unix seconds> <page size>`, `/proc/stat`, `## ls` and `ls -ln /proc` (each process folder's owner uid), `## stat`
and every `/proc/<pid>/stat`. It uses only `sh`, `cat`, `ls`, `date`, `getconf` and `sleep` (no awk). It reads nothing
else and changes nothing. MGU Monitor 1.1.11 sums the processes by app and works out the CPU from it while the file is
under 20 s old, root-owned and not writable by others; otherwise it reads `/proc` itself as before.
