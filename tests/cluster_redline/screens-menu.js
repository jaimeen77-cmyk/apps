'use strict';
// For the tests of the settings screens (not a test itself). (1.7.9) the HUD and Cluster tabs: first which screen, then its menu,
// whose buttons each open one step (settings-deco.js).
const assert=require('assert'),same=(a,b,w)=>assert.strictEqual(a,b,w);
/** A screen's menu: 'mode-common' (the HUD), 'mode-sport' ..., 'page-trip' ... */
exports.open=(page,d,what)=>{page.selectTab(d==='hud'?1:2);const i=page.keys().indexOf(what);assert(i>=0,d+' '+what+' in '+page.keys());page.activate(i);same(page.open,'deco');};
/** One step of it: 'design', 'aux', 'lyrics' or 'place'. what: opened first. */
exports.step=(page,step,d,what)=>{if(what)exports.open(page,d,what);same(page.open,'deco');page.decoStep(step);same(page.open,{design:'rlDesign',aux:'auxMode',lyrics:'lyrics',place:'layout'}[step]);};
/** The settings of the screen whose menu is open, as it shows. */
exports.shown=page=>page.decoCfg(page.decoValues(page.deco));
/** How main.js puts a BC page's screen into the settings. */
exports.apply=page=>(values,d)=>{const r=Object.assign({},values);delete r[d+'Design'];page.setValues(Object.assign(values[d+'Design']?page.designSwitch(values[d+'Design'],d):{},r));};
