'use strict';
// Host-only: inspect and render the actual Store packages; no vehicle SDK.
const assert = require('assert'), fs = require('fs'), path = require('path');
const cp = require('child_process'), vm = require('vm'), os = require('os');
const { build } = require('../tools/store-build');
const S = require('../apps/storage/sysinfo');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-test-'));
const previews = process.env.STORAGE_PREVIEW_DIR;
async function checkRenderer(language) {
    const id = language === 'ko' ? 'storage' : 'storage_en';
    const file = build({ template:'storage', id, version:'1.1.11', language,
        dir:language === 'ko' ? 'apps/storage' : 'store/apps/storage_en',
        source:'apps/storage', out:path.join(temp,id) });
    const stage = path.join(temp,id,'installed');fs.mkdirSync(stage);
    cp.execFileSync('tar',['-xzf',file,'-C',stage]);
    const js = path.join(stage,'package/javascript');
    const spec = require(path.join(js,'kit/app-spec.json'));
    assert.strictEqual(spec.version,'1.1.11');
    // (1.1.11) per-app CPU / RAM collection is a setting, off by default; no background photo
    assert.strictEqual(spec.settings.find(s=>s.key==='appUsage').default,false);
    {const main=fs.readFileSync(path.join(js,'app.js'),'utf8');assert(main.includes("settings.get('appUsage') !== true ? null : await processUsage.sample()"),'the /proc scan only when on');assert(!/BG\.paint/.test(main),'no photo');
     assert(!/DATA=/.test(fs.readFileSync(path.join(js,'bg.js'),'utf8')),'the photo data is gone');}
    assert.strictEqual(spec.title,language==='ko'?'MGU 모니터':'MGU Monitor');
    const pkg=require(path.join(stage,'package/package.json'));
    assert.strictEqual(pkg.displayName,spec.title);
    const source = require('../apps/storage/app.json');
    assert.deepStrictEqual(spec.settings.map(s=>[s.key,s.default]),source.settings.map(s=>[s.key,s.default]));
    assert.strictEqual(/[가-힣]/.test(spec.settings[0].label),language==='ko');
    const {Canvas} = require(path.join(js,'kit/canvas'));
    const {Recorder,play} = require(path.join(js,'kit/record'));
    const {t} = require(path.join(js,'kit/i18n'));
    const {theme} = require(path.join(js,'kit/themes'));
    const labels = [], original = Canvas.prototype.text;
    const originalRecord = Recorder.prototype.text;
    Canvas.prototype.text = function(value) {labels.push(t(value));return original.apply(this,arguments);};
    Recorder.prototype.text = function(value) {labels.push(t(value));return originalRecord.apply(this,arguments);};
    let loop, widget, start, frame, activeMonitor, cells = [];
    const timers=[];let clock=Date.now();
    class Clock extends Date { static now() { return clock; } }
    const values = {};spec.settings.forEach(s=>{values[s.key]=s.default;});values.demo='ok';
    const handlers = {}, callbacks = [];
    const ctx = {spec,dataDir:'/var/opt/public/oap/oap_12212/data',
        theme:()=>theme('m_tricolour'),canvas:(w,h)=>new Recorder(w,h),
        log:{info(){},warn(e){throw Error(e);}},
        settings:{get:k=>values[k],onChange(fn){callbacks.push(fn);}},
        ui:{onClick:(name,fn)=>{handlers[name]=fn;},image:async(name,cv)=>{assert.strictEqual(name,'MAIN_GFX');frame=cv;}},
        onTab(){},loop:(name,hz,fn)=>{loop=fn;},
        widget:{loop:(hz,fn)=>{widget=fn;},onChange(){},active:()=>false,set:(spawn,cell,value,type)=>cells.push([spawn,cell,value,type])}};
    try {
        vm.runInNewContext(fs.readFileSync(path.join(js,'app.js'),'utf8'),{
            require(name){if(name==='./kit/mgu')return {run:impl=>{start=impl.start(ctx);}};
                if(name==='./usage') {const actual=require(path.join(js,'usage'));return Object.assign({},actual,{UsageMonitor:class extends actual.UsageMonitor {constructor(dir){super(dir);activeMonitor=this;}}});}
                return name[0]==='.'?require(path.join(js,name)):require(name);},
            process:{env:{},on(){}},Date:Clock,setInterval:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearInterval(){},console});
        await start;
        for(const mode of ['ok','crit']) {
            values.demo=mode;await handlers.BTN_ACTION();await loop();
            assert(labels.some(s=>s.toLowerCase()===t('File systems').toLowerCase()));
            if(mode==='crit')assert(labels.some(s=>s.includes('95%')&&s.includes(language==='ko'?'경고':'STORAGE HIGH')));
            assert(labels.includes(t('DEMO')));
            if(previews){fs.mkdirSync(previews,{recursive:true});fs.writeFileSync(path.join(previews,`disks-${mode}-${language}.png`),play(frame.words(),new Canvas(frame.w,frame.h)).png());}
            cells=[];const cv=widget({spawnId:1,big:true});
            assert(cells.some(c=>c[1]==='Title'&&c[2].includes(t('MGU Monitor'))));
            // CPU / memory graphs; a storage alert takes the small widget's text and bar
            if(mode==='crit')assert(cells.some(c=>c[1]==='Progress'&&c[2]===95));
            else{assert(cells.some(c=>c[1]==='TextRecordings'&&c[2]==='')&&cells.some(c=>c[1]==='ProgressbarVisible'&&c[2]===false),'big widget: the HMI text line and bar off (1.1.11)');
                const big=cells.slice();cells=[];widget({spawnId:2,big:false});assert(cells.some(c=>c[1]==='TextRecordings'&&/^CPU \d+% · (RAM|메모리) \d+%$/.test(c[2])),'small widget: the text line '+JSON.stringify(cells));cells=big;}
            assert(cv,'big widget drawn');
            assert(labels.includes('CPU')&&labels.includes(language==='ko'?'최근 30분':'last 30 min'));
            assert.strictEqual(widget({spawnId:1,big:true}),null,'unchanged widget is not drawn again');
            if(previews)fs.writeFileSync(path.join(previews,`widget-${mode}-${language}.png`),cv.png());
        }
        values.page='apps';callbacks.forEach(fn=>fn('page'));await loop();await loop();
        assert(labels.some(s=>s.toLowerCase()===t('Installed apps').toLowerCase()));
        assert(labels.some(s=>s.includes(language==='ko'?'앱 4개':'4 apps')));
        if(previews)fs.writeFileSync(path.join(previews,`apps-${language}.png`),play(frame.words(),new Canvas(frame.w,frame.h)).png());
        assert(timers.some(timer=>timer.ms===10000),'collection interval must be 10 seconds');
        values.demo='ok';await handlers.BTN_ACTION();
        for(let i=0;i<=180;i++) {
            clock+=10000;
            activeMonitor.sample(clock,null,false,{apps:[
                {uid:12201,name:'App platform (MainApp)',cpu:8,rss:80*1048576,processes:2,partial:false},
                {uid:12210,name:'Redline',cpu:10+i/3,rss:(32+i*2/3)*1048576,processes:1,partial:false}
            ],denied:2,skipped:0,error:''});
        }
        // the widget graphs over 30 minutes of samples
        cells=[];const full=widget({spawnId:1,big:true});assert(full,'new samples redraw the widget');
        // host /proc samples: CPU may read -- when no tick passed between two samples
        cells=[];widget({spawnId:3,big:false});assert(cells.some(c=>c[1]==='TextRecordings'&&/^CPU (\d+%|--) · (RAM|메모리) \d+%$/.test(c[2])),JSON.stringify(cells));
        await handlers.BTN_APP();await handlers.BTN_APP();labels.length=0;await loop();
        assert(labels.some(s=>s.includes(t('Redline'))));
        assert(labels.some(s=>s.includes(language==='ko'?'누수 의심':'possible leak')));
        assert(labels.some(s=>s.includes(language==='ko'?'일부 접근 제한':'Partial access')));
        assert(frame.targets.length>0,'app rows must be selectable');
        if(previews)fs.writeFileSync(path.join(previews,`usage-app-${language}.png`),play(frame.words(),new Canvas(frame.w,frame.h)).png());
        // Cycle from selected Redline back to whole-unit graphs.
        await handlers.BTN_APP();
        if(previews)fs.writeFileSync(path.join(previews,`usage-total-${language}.png`),play(frame.words(),new Canvas(frame.w,frame.h)).png());
        // Log history (4th tab): demo daily averages and the average by app; Next app picks the newest day.
        labels.length=0;await handlers.BTN_PAGE();await loop();
        assert(labels.some(s=>s.includes(language==='ko'?'1일 평균 · 최근 30일':'Daily average · last 30 days')));
        assert(labels.some(s=>s.includes(language==='ko'?'앱별 평균 사용량':'Average by app')));
        assert(labels.includes(language==='ko'?'헤드유닛 전체':'Whole head unit'));
        assert(labels.some(s=>s.includes(t('Redline'))));
        assert(frame.targets.some(x=>/^history-day-/.test(x.key)),'days must be selectable');
        if(previews)fs.writeFileSync(path.join(previews,`history-${language}.png`),play(frame.words(),new Canvas(frame.w,frame.h)).png());
        labels.length=0;await handlers.BTN_APP();
        const newest=new Date(clock).toISOString().slice(5,10).replace('-','/');
        assert(labels.some(s=>s.includes(newest)),'Next app picks the newest day');
        if(previews)fs.writeFileSync(path.join(previews,`history-day-${language}.png`),play(frame.words(),new Canvas(frame.w,frame.h)).png());
        await handlers.BTN_PAGE();
        // Widget preview: 30 minutes of demo samples (the demo series is a sine wave)
        for(let i=0;i<=180;i++){clock+=10000;activeMonitor.sample(clock,'ok',false,null);}
        const demoWidget=widget({spawnId:1,big:true});assert(demoWidget);
        if(previews)fs.writeFileSync(path.join(previews,`widget-usage-${language}.png`),demoWidget.png());
        // Exercise the packaged Widget.set and real HmiText with an SDK bridge mock.
        const box={module:{exports:{}},__dirname:path.join(js,'kit'),console,process,Buffer,setTimeout,clearTimeout,
            require(name){if(name==='oap-sdk')return {logging:{getSDKLogger:()=>({info(){},warn(e){throw Error(e);},error(){}})}};
                if(name==='./display')return {};if(name==='./sheet')return {};
                return name[0]==='.'?require(path.join(js,'kit',name)):require(name);}};
        vm.runInNewContext(fs.readFileSync(path.join(js,'kit/mgu.js'),'utf8')+'\nmodule.exports.TestWidget=Widget;',box);
        const instance=new box.module.exports.TestWidget({});let strings,write;
        instance.comp={getStringBundle:()=>({setStrings:async s=>{strings=s;}}),setValue:async(...args)=>{write=args;}};
        await instance.set(7,'Title','MGU Monitor','Text');
        if(language==='ko') {assert.strictEqual(Object.values(strings)[0],'MGU 모니터');assert.strictEqual(write[3],'StringId');}
        else {assert.strictEqual(write[2],'MGU Monitor');assert.strictEqual(write[3],'Text');}
        const bundle=require(path.join(stage,'package/rhmiDataStartWidget/variantGroups/Common/texts/en_GB.json'));
        assert(Object.prototype.hasOwnProperty.call(bundle,'SID_CN_DYNAMIC_0255'));
        assert(Object.keys(bundle).length<=1024);
    } finally {Canvas.prototype.text=original;Recorder.prototype.text=originalRecord;}
}
(async()=>{
    const df='Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/mmcblk0p10 1000 950 25 95% /var/opt\n/dev/very-long-device\n 200 10 180 5% /path with space\ninvalid NaN 0 0 0% /bad\n';
    const parsed=S.parseDf(df);assert.strictEqual(parsed.length,2);assert.strictEqual(parsed[0].avail,25*1024);assert.strictEqual(parsed[1].mount,'/path with space');
    assert.strictEqual(S.parseDf('not df'),null);
    const root={mount:'/',alsoAt:[]},apps={mount:'/var/opt',alsoAt:['/alias']};
    assert.strictEqual(S.fsOf([root,apps],'/var/opt/public/oap'),apps);
    assert.strictEqual(S.fsOf([root,apps],'/alias/file'),apps);
    assert.strictEqual(S.fsOf([root,apps],'/var/optional'),root);
    const appRoot=path.join(temp,'oap');fs.mkdirSync(appRoot);
    const a=path.join(appRoot,'oap_12212');fs.mkdirSync(a);fs.writeFileSync(path.join(a,'package.json'),' {"name":"fixture"}');
    fs.writeFileSync(path.join(a,'file'),Buffer.alloc(9000));fs.symlinkSync('/proc',path.join(a,'outside'));
    fs.symlinkSync(a,path.join(appRoot,'oap_12213'));
    const result=await S.appFolders(appRoot);assert.strictEqual(result.list.length,1);assert.strictEqual(result.list[0].name,'fixture');assert(result.list[0].bytes>=9000&&result.list[0].bytes<100000);
    assert.strictEqual((await S.folderSize(a,1)).partial,true);
    assert.strictEqual((await S.folderSize(path.join(temp,'missing'))).denied,1);
    assert((await S.appFolders(path.join(temp,'missing'))).error);
    const real=await S.fileSystems();assert(!real.error&&real.list.length);assert(S.memory().total>0&&S.uptime()>0);
    await checkRenderer('ko');await checkRenderer('en');
    console.log('PASS: Storage 1.1.11 actual packages, KO/EN disks/apps/alerts/widgets, Unicode widget transport, df/parser, read-only filesystem measurement and demo labels');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(temp,{recursive:true,force:true}));
