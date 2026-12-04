'use strict';
// 1.5.23 (the user's car: the front sensors' alarm already red where the parking radar showed orange): the front sectors
// change colour earlier, <= 60 cm red, <= 100 orange, <= 150 green; the rear and the sides as before (<= 40 / 80 / 150).
// Usage: node pdc-front-colours.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const P=require(root+'/pdc-draw');
[[30,'near'],[60,'near'],[61,'mid'],[100,'mid'],[101,'far'],[150,'far'],[151,null],[253,null]].forEach(([cm,b])=>assert.strictEqual(P.bandOf(cm,true),b,'front '+cm));
[[40,'near'],[41,'mid'],[80,'mid'],[81,'far'],[150,'far'],[151,null]].forEach(([cm,b])=>assert.strictEqual(P.bandOf(cm),b,'rear / side '+cm));
const none=n=>Array(n).fill(253),v=(front,rear,m)=>({front,rear,left:none(6),right:none(6),m,gear:'R'});
// 66 cm in front: orange (red from 60 cm)
assert.strictEqual(P.key(v([66,253,253,253,253,253,253,253],none(8),66)).split('|')[0],'m-------','66 cm in front: orange');
assert.strictEqual(P.key(v([59,253,253,253,253,253,253,253],none(8),59)).split('|')[0],'n-------','59 cm in front: red');
assert.strictEqual(P.key(v(none(8),[59,253,253,253,253,253,253,253],59)).split('|')[1],'m-------','59 cm behind: orange, as before');
assert.strictEqual(P.key(v([90,253,253,253,253,253,253,253],none(8),90)).split('|')[0],'m-------','90 cm in front: orange (was green)');
// the picture draws (front and rear)
assert(P.drawSized(v([59,90,140,253,253,253,253,253],[35,70,120,253,253,253,253,253],35),300,330));
console.log('PASS: the front parking sectors red from 60 cm, orange from 100 cm; the rear and sides as before');
