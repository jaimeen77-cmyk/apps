'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// (1.6.43, the user) The shift alert follows one choice, shiftGoal: 'eco' (change up early, for the fuel), 'accel' (rev it
// out, for the acceleration) or 'off'; the rpm numbers are no longer chosen. Only in the S and M gears.
// [green starts, yellow, red, change up (full, flashing red)] by vehicle type:
//  eco    green from where the eco-driving advice begins (the user: green from the best economy), full at its end: petrol
//         2,000-2,500 rpm (AA, Tesco, DGT), diesel 1,500-2,000 rpm (Webfleet, Which?, AA)
//  accel  past the engine's peak power, with room to react before its limit: petrol (B48 / B58) about 5,000-6,500 of 7,000,
//         diesel (B47 / B57) 4,000-4,400, M (S58) 6,250 of 7,200
const POINTS={
 petrol:{eco:[2000,2250,2400,2500],accel:[3900,5100,5700,6000]},
 hybrid:{eco:[2000,2250,2400,2500],accel:[3900,5100,5700,6000]},
 diesel:{eco:[1500,1750,1900,2000],accel:[2900,3750,4200,4400]},
 m:{eco:[2000,2250,2400,2500],accel:[4200,5500,6200,6500]},
};
const GOALS=['eco','accel','off'];
// (1.7.72, the user) the change point by hand, 100 rpm at a time: one for each goal (AT_KEYS), kept with its vehicle type
// ('petrol:6400'; '' or another type's: the table's). Green, yellow and red move by as much. For Acceleration the red zone
// starts there too (policy.js).
const AT_KEYS={eco:'shiftAtEco',accel:'shiftAtAccel'},STEP=100,TOP={petrol:7000,hybrid:8000,diesel:6000,m:9000};
const typeOf=cfg=>POINTS[cfg.engineProfile]?cfg.engineProfile:'petrol';
/** The change points that can be chosen: { def, min, max }. */
function range(cfg,goal){const e=typeOf(cfg),def=POINTS[e][goal][3];return goal==='eco'?{def,min:def-500,max:def+1500}:{def,min:def-1500,max:TOP[e]-STEP};}
/** The change point set by hand for this vehicle type, or 0. */
function ownAt(cfg,goal){
 const m=AT_KEYS[goal]&&/^([a-z]+):(\d{4})$/.exec(String(cfg[AT_KEYS[goal]]||''));if(!m||m[1]!==typeOf(cfg))return 0;
 const r=range(cfg,goal),n=Math.round(m[2]/STEP)*STEP;return n<r.min||n>r.max||n===r.def?0:n;
}
/** The setting's word for a change point ('' for the table's own). */
function atWord(cfg,goal,n){const r=range(cfg,goal),v=Math.max(r.min,Math.min(r.max,Math.round(n/STEP)*STEP));return v===r.def?'':typeOf(cfg)+':'+v;}
/** The gear as shown ('S3', 'M4'): only these have the shift alert. */
const shiftGear=g=>/^[SM]([1-9]|10)$/.test(String(g));
// cfg.shiftCap (warm-hud.js): while the oil is cold the points come no later than this rpm, all four in proportion
function shiftSpec(cfg,gear){
 const goal=GOALS.includes(cfg.shiftGoal)?cfg.shiftGoal:'accel',g=goal==='eco'?'eco':'accel',q=POINTS[typeOf(cfg)][g],own=goal==='off'?0:ownAt(cfg,g),p=own?q.map(n=>n+own-q[3]):q,k=cfg.shiftCap>0&&cfg.shiftCap<p[3]?cfg.shiftCap/p[3]:1,at=i=>Math.round(p[i]*k);
 return {goal,start:at(0),yellow:at(1),red:at(2),shift:at(3),active:goal!=='off'&&shiftGear(gear)};
}
function alertState(state){
 // state.shift: at the change point (or the layout editor's preview): full and flashing; until then it fills, unblinking
 const s=shiftSpec(state.config,state.gear),r=state.rpm,on=!!state.shift||s.active;
 const f=clamp((r-s.start)/(s.shift-s.start),0,1),lit=state.shift?12:on&&r>s.start?Math.max(1,Math.floor(f*12)):0,stage=state.shift||on&&r>=s.red?'red':on&&r>=s.yellow?'yellow':'green';
 return {lit,stage,visible:lit>0,dark:!!state.shift&&!state.flash,color:stage==='red'?'#ff2a2a':stage==='yellow'?'#ffd522':'#19ee67'};
}
const alertStage=state=>alertState(state).stage;
module.exports={alertStage,alertState,shiftSpec,shiftGear,range,ownAt,atWord,AT_KEYS,STEP,POINTS,GOALS};
