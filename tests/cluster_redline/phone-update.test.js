'use strict';
// 1.6.78 (the user: "can the phone app not update by itself?"): an installed phone app reads native/hud-message/latest.json on main
// and takes native/redline-lead/hud-message.apk only when it is that very file. Both come from build.sh and belong together.
const assert = require('assert'), fs = require('fs'), path = require('path'), repo = path.join(__dirname, '../..'), read = (p) => fs.readFileSync(path.join(repo, p));
const news = JSON.parse(read('native/hud-message/latest.json')), manifest = String(read('native/hud-message/AndroidManifest.xml'));
assert.strictEqual(news.sha256, require('crypto').createHash('sha256').update(read('native/redline-lead/hud-message.apk')).digest('hex'), 'the file it names');
assert.strictEqual(String(news.code), /versionCode="(\d+)"/.exec(manifest)[1]); assert.strictEqual(news.name, /versionName="([^"]+)"/.exec(manifest)[1]);
assert(String(read('native/redline-lead/messages.js')).includes('HUD 메시지 앱 받기 (' + news.name + ')'), 'the car\'s page names it too');
const u = String(read('native/hud-message/src/kr/hudredline/message/Update.java')), from = /FROM = "([^"]+)"/.exec(u)[1];
assert.strictEqual(from, 'https://raw.githubusercontent.com/jaimeen77-cmyk/apps/main/native/'); ['hud-message/latest.json', 'redline-lead/hud-message.apk'].forEach((f) => { assert(u.includes('"' + f + '"')); assert(fs.existsSync(path.join(repo, 'native', f))); });
console.log('PASS: the phone app\'s update: the version, the file and its fingerprint belong together');
