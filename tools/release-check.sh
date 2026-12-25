#!/usr/bin/env bash
# Everything a machine can check before a HUD Redline release: this checkout against the deployed version (main).
#   tools/release-check.sh [work dir] [deployed commit]     (defaults /tmp/redline-check, origin/main; about 2 minutes on 4 cores)
# Changes nothing in the repository, commits and pushes nothing. The release-check agent (.claude/agents/release-check.md)
# runs it, then looks at the pictures and compares the change with what was asked for.
set -u
REPO=$(cd "$(dirname "$0")/.." && pwd); W=${1:-/tmp/redline-check}; bad=""
export APPSKOR_FORK=${APPSKOR_FORK:-$REPO/../appsKOR_fork}
[ -d "$APPSKOR_FORK/kit" ] || { echo "no appsKOR_fork at $APPSKOR_FORK (set APPSKOR_FORK)"; exit 2; }
cd "$REPO" || exit 2; mkdir -p "$W"
git fetch -q origin main || { echo "could not fetch main: what is deployed is not known"; exit 2; }
BASE=$(git rev-parse "${2:-origin/main}^{commit}") || exit 2
echo "== compared: $(git log -1 --format='%h %s' HEAD)$([ -n "$(git status --porcelain)" ] && echo ' + changes not committed') / deployed $(git log -1 --format='%h %s' "$BASE")"
[ -z "$(git log -1 --format=%h HEAD.."$BASE")" ] || echo "NOTE: main has commits this branch lacks: merge main first, or they show here as differences"
git diff --stat "$BASE" | tail -40

echo; echo "== 1. tests, and both versions built"
rm -rf "$W/deployed-src" "$W/new/up" "$W/deployed/up"; mkdir -p "$W/deployed-src"; git archive "$BASE" | tar -x -C "$W/deployed-src"
(bash "$W/deployed-src/tools/dev-test.sh" "$W/deployed" small-hud > "$W/deployed-build.txt" 2>&1) &
JOBS=${JOBS:-$(nproc)} tools/dev-test.sh "$W/new" > "$W/tests.txt" 2>&1 || bad="$bad tests"; wait
tail -3 "$W/tests.txt"
again=$(sed -n 's/^cluster_redline tests:.* failed://p' "$W/tests.txt" | sed 's/(output.*//' | xargs -n1 basename -s .test.js 2>/dev/null)
if [ -n "$again" ]; then echo "again, one at a time:"; JOBS=1 tools/dev-test.sh "$W/new" $again | tail -1; fi
N=$W/new/up/dist/cluster_redline; O=$W/deployed/up/dist/cluster_redline
[ -d "$N" ] && [ -d "$O" ] || { echo "a version did not build: see $W/tests.txt, $W/deployed-build.txt"; exit 1; }

echo; echo "== 2 and 5. screens (deployed above, new below in $W/screens/changed; all new ones in $W/screens/new)"
node tools/release-compare.js screens "$N" "$O" "$W/screens" || bad="$bad screens"

echo; echo "== 4. version"
v() { sed -n 's/^  "version": "\(.*\)",/\1/p'; }; NEW=$(v < apps/cluster_redline/app.json); OLD=$(git show "$BASE:apps/cluster_redline/app.json" | v)
echo "app $OLD -> $NEW"
if ! git diff --quiet "$BASE" -- apps/cluster_redline native/redline-lead; then
  [ "$NEW" != "$OLD" ] && [ "$(printf '%s\n' "$OLD" "$NEW" | sort -V | tail -1)" = "$NEW" ] || { echo "WRONG: the app or the helper changed, its version did not go up"; bad="$bad version"; }
fi
for f in README.md README.ko.md apps/cluster_redline/README.md apps/cluster_redline/README.ko.md docs/CLUSTER-REDLINE.md docs/CLUSTER-REDLINE.ko.md docs/INSTALL.md docs/INSTALL.ko.md store/apps/cluster_redline_en/app.json; do
  # only where the deployed one named its own version too
  if git show "$BASE:$f" 2>/dev/null | grep -qF "$OLD" && ! grep -qF "$NEW" "$f"; then echo "WRONG: $f does not name $NEW"; bad="$bad version"; fi; done
grep -m1 '^## ' CHANGELOG.md; grep -m1 '^## ' CHANGELOG.md | grep -qF " $NEW" || { echo "WRONG: the first entry of CHANGELOG.md is not $NEW"; bad="$bad changelog"; }

echo; echo "== 6. speed (alone, after the rest, so that nothing else slows it)"
node --expose-gc tools/release-compare.js speed "$N" "$O" 4 > "$W/speed.txt" || bad="$bad speed"
grep -E '"(slower|heavier|moreMemoryKept)"|"note"' "$W/speed.txt"; tail -1 "$W/speed.txt"; echo "(all cases: $W/speed.txt)"
echo; [ -z "$bad" ] && echo "MACHINE CHECKS: nothing found" || { echo "MACHINE CHECKS, to look at:$bad"; exit 1; }
