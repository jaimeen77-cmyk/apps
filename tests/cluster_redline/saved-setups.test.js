'use strict';
// 1.5.4 (the user: find bugs like a choice that does not show): a favourite, a driver's setup and a NAV Position / size
// slot must keep every HUD part's place and size. The navigation parts' width / height (hudNav / hudText / hudLanes
// ScaleX / ScaleY, since 1.4.15) were left out of all three, so loading one kept the width / height set now.
// Usage: node saved-setups.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const UI=require(root+'/settings-ui'),{DEFAULTS}=require(root+'/policy'),D=require(root+'/display-config'),spec=require(root+'/kit/app-spec.json');
const fav=new Set(UI.favKeys(spec.settings)),drv=new Set(UI.driverKeys(spec.settings));
// every place / size / hidden key of a HUD or cluster part is kept by a favourite and a driver (the retired next-turn box aside)
const PLACE=/^(hud|cluster)[A-Z][A-Za-z]*(Offset[XY]|Scale[XY]?|WidthScale|HeightScale|Hidden)$/,RETIRED=/^hudThen/;
const missing=Object.keys(DEFAULTS).filter(k=>PLACE.test(k)&&!RETIRED.test(k)&&!fav.has(k));
assert.deepStrictEqual(missing,[],'kept by a favourite: '+missing.join(' '));
assert(Object.keys(DEFAULTS).filter(k=>PLACE.test(k)&&!RETIRED.test(k)).every(k=>drv.has(k)),'kept by a driver\'s setup');
// a NAV slot keeps the navigation parts' width / height
{const values={};spec.settings.forEach(x=>{values[x.key]=x.default;});D.normalize({},values);
 const page=new UI.SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'x');page.selectTab(3);page.placeDisplay=null;
 assert.strictEqual(page.layoutTab(),3);Object.assign(values,{hudNavScaleX:130,hudNavScaleY:85,hudTextScaleX:120,hudLanesScaleY:140,hudNavOffsetX:40});
 page.saveSlot(1);Object.assign(values,{hudNavScaleX:100,hudNavScaleY:100,hudTextScaleX:100,hudLanesScaleY:100,hudNavOffsetX:0});page.loadSlot(1);
 assert.deepStrictEqual([values.hudNavScaleX,values.hudNavScaleY,values.hudTextScaleX,values.hudLanesScaleY,values.hudNavOffsetX],[130,85,120,140,40],'loaded from the NAV slot');}
console.log('PASS: favourites, drivers and NAV slots keep every HUD part\'s place and size (the navigation parts\' width / height too)');
