'use strict';
// redline-lead 0.10.2: weather-files.txt, a read-only search for where the head unit keeps its weather.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const W=require('../../native/redline-lead/weather-files');
const d=fs.mkdtempSync(path.join(os.tmpdir(),'wf-'));
fs.mkdirSync(path.join(d,'a/WeatherCache/x'),{recursive:true});fs.writeFileSync(path.join(d,'a/WeatherCache/today.json'),'{"temp":12,"rain":true}');
fs.writeFileSync(path.join(d,'a/WeatherCache/x/b.bin'),Buffer.from([0,1,2,65,66]));fs.writeFileSync(path.join(d,'a/other.txt'),'x');fs.writeFileSync(path.join(d,'a/meteo.db'),'abc');
fs.symlinkSync('/etc',path.join(d,'a/loop'));
const before=fs.readFileSync(path.join(d,'a/WeatherCache/today.json'),'utf8');
const r=W.scan([d]),paths=r.hits.map(h=>h.path.replace(d,''));
assert.deepStrictEqual(paths.sort(),['/a/WeatherCache','/a/WeatherCache/today.json','/a/WeatherCache/x','/a/WeatherCache/x/b.bin','/a/meteo.db'].sort(),'names matched, and a matching folder\'s contents');
assert(!paths.some(p=>/loop|other/.test(p)),'a link not followed, other files left out');
assert.strictEqual(r.hits.find(h=>/today/.test(h.path)).preview,'{"temp":12,"rain":true}','a small file\'s start');
assert.strictEqual(fs.readFileSync(path.join(d,'a/WeatherCache/today.json'),'utf8'),before,'nothing changed');
assert(/1\.|found/.test(W.text(r)));assert(/Nothing named so/.test(W.text(W.scan([path.join(d,'a/WeatherCache/x/none')]))));
const src=fs.readFileSync(path.join(__dirname,'../../native/redline-lead/share.js'),'utf8');assert(/weather-files\.txt/.test(src),'served on the QR page');
const comp=JSON.parse(fs.readFileSync(path.join(__dirname,'../../native/redline-lead/component.json'),'utf8'));assert(comp.files.some(f=>f.path==='weather-files.js'),'installed');
console.log('PASS: weather-files: names with weather / wetter / meteo found read only, a matching folder listed, links not followed, small files\' start shown, served on the QR page and installed');
