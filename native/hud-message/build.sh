#!/usr/bin/env bash
# Builds the phone app into native/redline-lead/hud-message.apk (the helper gives it to the phone).
#   native/hud-message/build.sh <build-tools dir> <android.jar> <keystore> <file with its password> [car app's built sources]
# (1.13) The Decorate tab (web/) draws with the car app's own code, so first build that: tools/dev-test.sh, which leaves it in
#   ${REDLINE_STAGE:-/tmp/redline-dev}/up/dist/cluster_redline/source/javascript; and once: (cd native/hud-message/web && npm ci)
# The keystore is not in this public repository: an update must be signed with the same one, or the phone refuses it.
set -euo pipefail
BT=$1 JAR=$2 KEYS=$3 PASS=$4 CAR=${5:-${REDLINE_STAGE:-/tmp/redline-dev}/up/dist/cluster_redline/source/javascript}; HERE=$(cd "$(dirname "$0")" && pwd); W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
mkdir -p "$W/assets/web"; node "$HERE/web/bundle.js" "$CAR" "$W/assets/web"
"$BT/aapt2" compile --dir "$HERE/res" -o "$W/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest "$HERE/AndroidManifest.xml" -A "$W/assets" -o "$W/base.apk" "$W/res.zip"
mkdir "$W/classes" "$W/dex"
mkdir "$W/gen"; "$BT/aapt2" link -I "$JAR" --manifest "$HERE/AndroidManifest.xml" --java "$W/gen" -o "$W/r.apk" "$W/res.zip"
javac -nowarn -source 11 -target 11 -classpath "$JAR" -d "$W/classes" "$HERE"/src/kr/hudredline/message/*.java $(find "$W/gen" -name R.java)
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$W/dex" $(find "$W/classes" -name '*.class')
(cd "$W/dex" && zip -q -X "$W/base.apk" classes.dex)
"$BT/zipalign" -f 4 "$W/base.apk" "$W/aligned.apk"
"$BT/apksigner" sign --ks "$KEYS" --ks-pass "file:$PASS" --v4-signing-enabled false --out "$HERE/../redline-lead/hud-message.apk" "$W/aligned.apk"
"$BT/apksigner" verify --print-certs "$HERE/../redline-lead/hud-message.apk" | head -2
# what an installed app reads to see whether there is a newer one (Update.java); from main, so only after a deploy
python3 - "$HERE" <<'PY'
import hashlib, json, re, sys
from pathlib import Path
here = Path(sys.argv[1]); m = (here / 'AndroidManifest.xml').read_text(encoding='utf-8')
news = {'code': int(re.search(r'versionCode="(\d+)"', m)[1]), 'name': re.search(r'versionName="([^"]+)"', m)[1], 'sha256': hashlib.sha256((here / '../redline-lead/hud-message.apk').read_bytes()).hexdigest()}
(here / 'latest.json').write_text(json.dumps(news) + '\n', encoding='utf-8')
PY
