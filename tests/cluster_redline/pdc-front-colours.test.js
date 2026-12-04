'use strict';
// 1.5.23 (the user's car: the front sensors' alarm already red where the parking radar showed orange): the front sectors
// change colour earlier, <= 60 cm red, <= 100 orange, <= 150 green. 1.5.24 (the user): the rear red from 60 cm (orange 80,
// green 150), the sides red from 50 cm (orange 80, green 150).
// Usage: node pdc-front-colours.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const P=require(root+'/pdc-draw');
[[30,'near'],[60,'near'],[61,'mid'],[100,'mid'],[101,'far'],[150,'far'],[151,null],[253,null]].forEach(([cm,b])=>assert.strictEqual(P.bandOf(cm,'front'),b,'front '+cm));
[[60,'near'],[61,'mid'],[80,'mid'],[81,'far'],[150,'far'],[151,null]].forEach(([cm,b])=>assert.strictEqual(P.bandOf(cm,'rear'),b,'rear '+cm));
[[50,'near'],[51,'mid'],[80,'mid'],[81,'far'],[150,'far'],[151,null]].forEach(([cm,b])=>assert.strictEqual(P.bandOf(cm,'side'),b,'side '+cm));
const none=n=>Array(n).fill(253),v=(front,rear,m)=>({front,rear,left:none(6),right:none(6),m,gear:'R'});
// 66 cm in front: orange (red from 60 cm)
assert.strictEqual(P.key(v([66,253,253,253,253,253,253,253],none(8),66)).split('|')[0],'m-------','66 cm in front: orange');
assert.strictEqual(P.key(v([59,253,253,253,253,253,253,253],none(8),59)).split('|')[0],'n-------','59 cm in front: red');
assert.strictEqual(P.key(v(none(8),[59,253,253,253,253,253,253,253],59)).split('|')[1],'n-------','59 cm behind: red (1.5.24)');
assert.strictEqual(P.key(v(none(8),[70,253,253,253,253,253,253,253],70)).split('|')[1],'m-------','70 cm behind: orange');
{const k=P.key({front:none(8),rear:none(8),left:[49,55,253,253,253,253],right:none(6),m:49,gear:'R'}).split('|');assert.strictEqual(k[2],'nm----','the side: 49 red, 55 orange');}
assert.strictEqual(P.key(v([90,253,253,253,253,253,253,253],none(8),90)).split('|')[0],'m-------','90 cm in front: orange (was green)');
// the picture draws (front and rear)
assert(P.drawSized(v([59,90,140,253,253,253,253,253],[35,70,120,253,253,253,253,253],35),300,330));
console.log('PASS: parking sectors red from 60 cm in front and behind, 50 cm at the sides; orange from 100 cm in front, 80 elsewhere');
