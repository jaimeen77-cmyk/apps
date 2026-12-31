#!/usr/bin/env bash
# Build Cluster Redline without the BMW SDK (an offline preview) and run its tests, as the sessions so far did.
#   tools/dev-test.sh [work dir] [test name ...]
# work dir: where the upstream copy is made (default /tmp/redline-dev). Needs the appsKOR_fork checkout beside this
# repo (../appsKOR_fork; in a cloud session add it with add_repo jaimeen77-cmyk/appsKOR_fork and clone it there).
# JOBS=4 before it runs that many tests at a time (default 1); one that fails then is run once more alone.
# With test names (e.g. gong weather-hud) only those run; else all of tests/cluster_redline plus tests/store.test.js.
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd); W=${1:-/tmp/redline-dev}; shift || true
FORK=${APPSKOR_FORK:-$REPO/../appsKOR_fork}; FORK=$(readlink -f "$FORK")   # (a link would be copied as a link, and the real checkout changed)
[ -d "$FORK/kit" ] || { echo "no appsKOR_fork at $FORK (set APPSKOR_FORK)"; exit 2; }
# 1. the upstream copy with this repo's overlay and the kit patched as tools/upstream-integration.py does on the car
if [ ! -f "$W/up/.ready" ]; then
  rm -rf "$W/up"; mkdir -p "$W"; cp -r "$FORK" "$W/up"; rm -rf "$W/up/.git"
  if ! python3 "$REPO/tools/install-overlay.py" "$W/up" --apps cluster_redline --force >/dev/null 2>&1; then
    # its installer anchor may not match a newer fork: then only its Korean words are merged, as it does
    echo "note: install-overlay.py did not apply; merging the Korean words only"
    python3 - "$W/up" "$REPO" <<'PY' || exit 1
import json, sys
from pathlib import Path
t, here = Path(sys.argv[1]), Path(sys.argv[2])
add = dict(l.split('\t', 1) for l in (here / 'localization/ko-additions.tsv').read_text(encoding='utf-8').splitlines() if l and not l.startswith('#') and '\t' in l)
add.update(json.loads((here / 'apps/cluster_redline/app.json').read_text(encoding='utf-8')).get('translations', {}).get('ko', {}))
ko = t / 'kit/runtime/locales/ko.json'; words = json.loads(ko.read_text(encoding='utf-8')); words.update(add)
tsv = t / 'kit/runtime/locales/ko.tsv'
if tsv.is_file():
    rows = dict(l.split('\t', 1) for l in tsv.read_text(encoding='utf-8').splitlines() if l and not l.startswith('#') and '\t' in l); rows.update(add)
    tsv.write_text(''.join(k + '\t' + v + '\n' for k, v in rows.items()), encoding='utf-8')
ko.write_text(json.dumps(words, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
PY
  fi
  python3 - "$W/up" "$REPO/tools/upstream-integration.py" <<'PY' || exit 1
import sys, importlib.util
from pathlib import Path
spec = importlib.util.spec_from_file_location('ui', sys.argv[2]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
t = Path(sys.argv[1])
for name, fn in [('kit/runtime/mgu.js', m.settings_runtime_source), ('kit/tools/build.py', m.build_source)]:
    p = t / name; o = p.read_text(encoding='utf-8'); p.write_text(fn(o), encoding='utf-8')
PY
  touch "$W/up/.ready"
fi
# 2. this checkout's app, built as a preview (no SDK, not installable)
rm -rf "$W/up/apps/cluster_redline" "$W/up/dist/cluster_redline"; cp -r "$REPO/apps/cluster_redline" "$W/up/apps/"
(cd "$W/up" && python3 kit/tools/build.py --preview-only --language ko cluster_redline 2>&1 | tail -1)
# 3. the tests (profile-settings / target-migration take the upstream root, handoff nothing, the rest the built stage)
cd "$REPO"; pass=0; fail=0; failed=""
if [ $# -gt 0 ]; then list=$(for n in "$@"; do echo tests/cluster_redline/$n.test.js; done); else list=$(ls tests/cluster_redline/*.test.js); fi
one() { case $1 in *profile-settings*|*target-migration*) arg=$W/up;; *handoff*) arg=;; *) arg=$W/up/dist/cluster_redline;; esac
  timeout 300 node "$1" $arg > "$W/last-$(basename "$1").txt" 2>&1; }
retry=$list
if [ "${JOBS:-1}" -gt 1 ]; then export W; export -f one   # only a test that said it passed counts: the rest, run or not, again alone
  ok=" $(printf '%s\n' $list | xargs -P "$JOBS" -I{} bash -c 'one {} && echo {}' | tr '\n' ' ') "; retry=""
  for t in $list; do case $ok in *" $t "*) pass=$((pass+1));; *) retry="$retry $t";; esac; done
  [ -z "$retry" ] || echo "run again alone:$retry"; fi
for t in $retry; do if one "$t"; then pass=$((pass+1)); else fail=$((fail+1)); failed="$failed $t"; fi; done
echo "cluster_redline tests: $pass passed, $fail failed$([ -n "$failed" ] && echo ":$failed")  (output: $W/last-<test>.txt)"
if [ $# -eq 0 ]; then node tests/store.test.js . >/dev/null 2>&1 && echo "store test: passed" || { echo "store test: FAILED"; fail=$((fail+1)); }
  node tests/store-shared.test.js || { echo "store shared files test: FAILED"; fail=$((fail+1)); }; fi
[ $fail -eq 0 ]
