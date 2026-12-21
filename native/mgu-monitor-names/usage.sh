#!/bin/sh
# MGU Monitor 0.2.0 (the user: read the per-app CPU / RAM as root): every 5 s a snapshot of /proc for MGU Monitor,
# /dev/shm/mgu-monitor-names/procs.txt (0644 in the root-owned 0755 folder). Read only, no awk: only cat and ls, so it
# runs on any of busybox, toybox or coreutils. The app adds the processes up by app (its uid) and works out the CPU.
#   @ <unix seconds> <page size>
#   /proc/stat
#   ## ls        then  ls -ln /proc  (each process folder: its owner uid and pid)
#   ## stat      then  /proc/<pid>/stat for every process
OUT=/dev/shm/mgu-monitor-names
FILE=$OUT/procs.txt
PAGE=$(getconf PAGESIZE 2>/dev/null || echo 4096)
case "$PAGE" in ''|*[!0-9]*) PAGE=4096;; esac
umask 022
while :; do
    mkdir -p "$OUT" 2>/dev/null; chmod 0755 "$OUT" 2>/dev/null
    TMP=$FILE.$$.tmp
    {
        echo "@ $(date +%s) $PAGE"
        cat /proc/stat
        echo "## ls"
        ls -ln /proc
        echo "## stat"
        cat /proc/[0-9]*/stat
    } > "$TMP" 2>/dev/null && mv -f "$TMP" "$FILE"
    rm -f "$TMP" 2>/dev/null
    sleep 5
done
