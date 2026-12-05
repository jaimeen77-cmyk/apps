'use strict';
// 1.5.51 (the user: the QR page gave "null" on 1.5.50): the helper's probe.js used a regex Unicode property escape (\p{L}),
// which the car's Node 8 cannot parse, so the lead-car helper stopped at its start and its QR page with it. The app and
// the helper run on Node 8: none of their JavaScript may use what came after it.
// Usage: node node8-syntax.test.js [built stage, unused]
const assert=require('assert'),fs=require('fs'),path=require('path'),repo=path.join(__dirname,'../..');
const dirs=['apps/cluster_redline','native/redline-lead'].map((d)=>path.join(repo,d));
const RULES=[[/\\[pP]\{/,'a regex Unicode property escape (\\p{...}: Node 10)'],[/\(\?<[=!]/,'a regex lookbehind (Node 10)'],[/\(\?<[A-Za-z_$]/,'a named regex group (Node 10)'],
 [/[A-Za-z0-9_$\])]\?\.[A-Za-z_$[(]/,'optional chaining (?.: Node 14)'],[/[A-Za-z0-9_$\])]\s*\?\?\s*[A-Za-z0-9_$'"[({!-]/,'nullish coalescing (??: Node 14)'],
 [/\bcatch\s*\{/,'catch without a binding (Node 10)'],[/\.flat(Map)?\(/,'Array flat / flatMap (Node 11)'],[/Object\.fromEntries\(/,'Object.fromEntries (Node 12)'],
 [/\.matchAll\(/,'String matchAll (Node 12)'],[/\.trim(Start|End)\(/,'trimStart / trimEnd (Node 10)'],[/\bglobalThis\b/,'globalThis (Node 12)'],[/\b\d+_\d+\b/,'a numeric separator (Node 12)']];
const bad=[];
function walk(d){fs.readdirSync(d,{withFileTypes:true}).forEach((e)=>{const p=path.join(d,e.name);if(e.isDirectory()){if(!/^(node_modules|kit|test|tests)$/.test(e.name))walk(p);return;}
 if(!/\.js$/.test(e.name))return;fs.readFileSync(p,'utf8').split('\n').forEach((l,i)=>{const code=l.replace(/^\s*\/\/.*$/,'').replace(/\s\/\/ .*$/,'');RULES.forEach(([re,why])=>{if(re.test(code))bad.push(path.relative(repo,p)+':'+(i+1)+' '+why);});});});}
dirs.forEach(walk);
assert.deepStrictEqual(bad,[],'not for the car\'s Node 8:\n'+bad.join('\n'));
console.log('PASS: the app and the helper use nothing newer than the car\'s Node 8');
