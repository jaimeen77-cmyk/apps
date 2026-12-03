'use strict';
// 1.4.9: the Cluster tab's live line "Cluster now" names why the cluster is not showing: this app giving way, or the
// car's own display / another app holding the place.
const assert=require('assert'),fs=require('fs'),path=require('path');
const stage=process.argv[2];if(!stage){console.log('SKIP: cluster-now needs a built stage');process.exit(0);}
const js=path.join(stage,'source/javascript');
const {Canvas}=require(path.join(js,'kit/canvas'));const {SettingsPage}=require(path.join(js,'settings-ui'));
const spec=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8'));const v={};spec.settings.forEach(s=>v[s.key]=s.default);
const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>v[k]=x},null,spec.version);page.selectTab(2);
const line=st=>{page.liveState=st;return page.clusterStatus();};
const acc={asked:true,helper:'connected',on:true};
assert(/waiting for the background app|백그라운드/.test(line(null)));
assert(/Redline shown|레드라인 표시 중/.test(line({acc,outputs:{cluster:{requested:true,targetState:'shown',targetHolder:'us'}}})));
assert(/ACC on|ACC 켜짐/.test(line({acc,outputs:{cluster:{requested:true,targetState:'shown'}}})));
assert(/stock display took|순정 화면이 자리를/.test(line({acc,outputs:{cluster:{requested:true,targetState:'parked',targetHolder:'stock'}}})));
assert(/another app|다른 앱/.test(line({acc,outputs:{cluster:{requested:true,targetState:'waiting',targetHolder:'foreign'}}})));
assert(/giving way to ACC|ACC에 양보 중/.test(line({acc,outputs:{cluster:{requested:false,reason:'acc_yield'}}})));
assert(/this drive mode|주행 모드는 순정/.test(line({acc,outputs:{cluster:{requested:false,reason:'stock'}}})));
assert(/helper not connected|도우미 연결 안 됨/.test(line({acc:{asked:true,helper:'absent',on:false},outputs:{cluster:{requested:true,targetState:'shown'}}})));
assert(/ACC not read|ACC 안 읽음/.test(line({acc:{asked:false,helper:'off',on:false},outputs:{cluster:{requested:true,targetState:'shown'}}})));
page.draw(new Canvas(1600,520),['-','-'],{acc,outputs:{cluster:{requested:true,targetState:'shown'}}});
// the worker hands the ACC reading to the settings page
assert(/acc: accLive/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8')));
console.log('PASS: Cluster now: the ACC state and why the cluster shows or not (this app / the car / another app / the drive mode)');
