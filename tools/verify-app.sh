#!/usr/bin/env bash
# Check a change of HUD Redline (Cluster Redline) against the version before it: tests, every picture, what a frame costs,
# version numbers. Used by .claude/agents/verifier.md; changes nothing in the repository.
#   tools/verify-app.sh [base ref] [work dir]
# base ref: what the change is compared with (default: where this branch left origin/main). work dir: default
# /tmp/verify-app, emptied first when an earlier run made it. The change is the working tree as it is, uncommitted files too.
# Exit code 1: a test failed, something was not checked, a new error, an empty picture or far less drawn; the rest is to be read.
# Needs ../appsKOR_fork, as tools/dev-test.sh does. About 3 minutes on 4 cores. Result: <work dir>/report/
#   report.json, tests.txt, screens/*.png and hud/*.png (before | after | what changed in red), after/ (every picture)
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd); cd "$REPO" || exit 2
BASE=$(git rev-parse --verify -q "${1:-$(git merge-base HEAD origin/main)}^{commit}") || { echo "no such base: ${1:-origin/main}"; exit 2; }
W=${2:-/tmp/verify-app}; export APPSKOR_FORK=${APPSKOR_FORK:-$REPO/../appsKOR_fork}
[ -d "$APPSKOR_FORK/kit" ] || { echo "no appsKOR_fork at $APPSKOR_FORK (set APPSKOR_FORK)"; exit 2; }
if [ -e "$W" ]; then [ -f "$W/.verify-app" ] || { echo "$W exists and is not from this script"; exit 2; }; rm -rf "$W"; fi
mkdir -p "$W/base-src" "$W/report" && touch "$W/.verify-app"
APPSKOR_FORK=$(cd "$APPSKOR_FORK" && pwd -P); echo "base $(git log -1 --format='%h %s' "$BASE")"
git archive "$BASE" | tar -x -C "$W/base-src"
JOBS=${JOBS:-$(nproc)}; export JOBS
# 1. both builds (the base with one quick test), then the tests of the change
"$W/base-src/tools/dev-test.sh" "$W/base" node8-syntax > "$W/base.txt" 2>&1 || { echo "the base does not build:"; tail -5 "$W/base.txt"; }
tools/dev-test.sh "$W/new" > "$W/report/tests.txt" 2>&1; TESTS=$?; tail -3 "$W/report/tests.txt"
# the tests that failed: do they fail before the change too?
for t in $(sed -n 's/.*tests: .* failed: *\(tests[^(]*\).*/\1/p' "$W/report/tests.txt"); do n=$(basename "$t" .test.js)
  [ -f "$W/base-src/$t" ] && { JOBS=1 "$W/base-src/tools/dev-test.sh" "$W/base" "$n" > /dev/null 2>&1 && r="passes before the change" || r="fails before the change too"; } || r="a new test"
  echo "$n: $r" | tee -a "$W/report/tests.txt"; done
# 2. the pictures, both versions; 3. the cost of a frame, alone and in turns (no other work beside it)
OLD=$W/base/up/dist/cluster_redline; NEW=$W/new/up/dist/cluster_redline
for k in screens hud; do for v in base new; do s=$OLD; [ $v = new ] && s=$NEW; node tools/verify-render.js "$s" "$W/$v-out" $k > "$W/$v-$k.txt" 2>&1 & done; done; wait
for i in 1 2 3; do for v in base new; do s=$OLD; [ $v = new ] && s=$NEW; node --expose-gc tools/verify-render.js "$s" "$W/$v-out/run$i" perf > "$W/$v-perf.txt" 2>&1; done; done
node tools/verify-compare.js "$W" "$REPO" "$BASE" "$TESTS"
