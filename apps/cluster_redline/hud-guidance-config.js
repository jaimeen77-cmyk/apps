'use strict';
const INTERFACE='de.bmw.infotainment.navigation.guiding.GuidanceRenderedContent';
const INSTANCE='Main_Instance',METHODS=['getViewConfig','getViewContent'],CHANGED='viewContentChanged';
const validId=v=>typeof v==='number'&&isFinite(v)&&Math.floor(v)===v&&v>0&&v<0x8000;
function filterRendered(manifest,catalog,optional,missing) {
    const proxy=manifest.proxies&&manifest.proxies[INTERFACE];
    if(!proxy||!optional||!optional[INTERFACE])return manifest;
    const definition=catalog.interfaces&&catalog.interfaces[INTERFACE],instances=catalog.instanceIDs&&catalog.instanceIDs[INTERFACE];
    const instance=instances&&instances[INSTANCE],field=definition&&definition.fields&&definition.fields.registeredViews;
    if(!field||!field.getter||!validId(field.getter.id)||typeof instance!=='number'||!isFinite(instance)||Math.floor(instance)!==instance||instance<0||instance>65535||
        METHODS.some(n=>!definition.methods||!definition.methods[n]||!validId(definition.methods[n].methodId))) {
        delete manifest.proxies[INTERFACE];if(missing)missing[INTERFACE]=optional[INTERFACE];return manifest;
    }
    proxy.attributes={registeredViews:'r'};proxy.methods=METHODS.slice();
    // (1.6.62) the car's own note that what it draws has changed, where its catalog has it (nav-cam-log.js, read only)
    const changed=definition.events&&definition.events[CHANGED],id=changed&&changed.eventId;
    if(Number.isInteger(id)&&id>=0x8000&&id<=0xffff)proxy.broadcasts=[CHANGED];else delete proxy.broadcasts;
    return manifest;
}
module.exports={INTERFACE,INSTANCE,METHODS,CHANGED,filterRendered};
