'use strict';
// 1.5.102, helper 0.14.11 (the user: the HUD empty with 1.5.99's code after cluster-render 0.9.x): cluster-render's loss
// guard quarantine said in the status line, and the renderer's own state at the end of probe.txt.
const assert=require('assert'),path=require('path'),fs=require('fs');
const root=process.argv[2]?path.join(process.argv[2],'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');

// the client keeps the quarantine's reason until a hello
{const src=fs.readFileSync(root+'/cluster_render_client.js','utf8');
 assert(/ev\.ev === 'quarantine'/.test(src)&&/this\.quarantine = '';/.test(src));
 const M=require(root+'/cluster_render_client'),C=M.ClusterRenderClient||M.Client||Object.values(M).find(v=>typeof v==='function'&&v.prototype&&v.prototype._event);
 const c=Object.create(C.prototype);require('events').EventEmitter.call(c);c._pump=()=>{};let heard=null;c.on('quarantine',r=>{heard=r;});
 c._event({ev:'quarantine',reason:'restarted the KOMBI twice'});assert.strictEqual(c.quarantine,'restarted the KOMBI twice');assert.strictEqual(heard,c.quarantine);
 c._event({ev:'hello',backend:'x',targets:''});assert.strictEqual(c.quarantine,'');}

// the controller and the status line
{const c=fs.readFileSync(root+'/controller.js','utf8');assert(/d\.reason = 'renderer_quarantined'/.test(c));
 const o=fs.readFileSync(root+'/outputs.js','utf8');assert(/get quarantine\(\)/.test(o));
 const m=fs.readFileSync(fs.existsSync(root+'/main.js')?root+'/main.js':path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8');
 assert.strictEqual(require(root+'/strings').KO['Renderer quarantined this app until the next ignition'],'렌더러가 이 앱을 격리함 (다음 시동까지)');assert(/renderer_quarantined: 'Renderer quarantined this app until the next ignition'/.test(m));}

// the helper: version, status file and local settings, read only
{const {rendererState}=require(path.join(__dirname,'../../native/redline-lead/redline-lead'));
 const files={'/var/opt/cluster-render/current/component.json':'{"id":"cluster-render","version":"0.9.4"}','/run/cluster-render/status.txt':'loss guard: cluster_redline quarantined until the next ignition cycle: x\n','/var/opt/cluster-render/cluster-render.local.conf':'hud_slot = auto\n'};
 const io={readFileSync:(f)=>{if(files[f]===undefined){const e=new Error('ENOENT');e.code='ENOENT';throw e;}return files[f];}};
 const t=rendererState(io);
 assert(/version: 0\.9\.4/.test(t)&&/quarantined until the next ignition cycle/.test(t)&&/hud_slot = auto/.test(t),t);
 const none=rendererState({readFileSync:()=>{throw new Error('ENOENT');}});assert(/not installed/.test(none)&&/status \(.*\): none/.test(none),none);}
// (1.5.103) the HUD tab's "HUD now" line
{const {SettingsPage}=require(root+'/settings-ui');const P=SettingsPage.prototype,st=(hud)=>({liveState:{outputs:{hud,cluster:{reason:'stock'}}}});
 assert(/: .*quarantined|격리/.test(P.hudStatus.call(st({reason:'renderer_quarantined',quarantine:'two losses'}))));
 assert(/two losses$/.test(P.hudStatus.call(st({reason:'renderer_quarantined',quarantine:'two losses'}))));
 assert(/cluster-render\)$/.test(P.hudStatus.call(st({reason:'renderer_unavailable'}))));
 assert(/\(not_sport\)$/.test(P.hudStatus.call(st({reason:'not_sport'}))));
 assert(P.hudStatus.call({liveState:null}).length>5);
 const src=fs.readFileSync(root+'/settings-ui.js','utf8');assert(/if\(this\.tab===1\)\{cv\.text\(fit\(this\.hudStatus\(\),21\),84,462/.test(src));}
console.log('renderer-quarantine ok');
