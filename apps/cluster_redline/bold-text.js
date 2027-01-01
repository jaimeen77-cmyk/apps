'use strict';
// Bolder text (1.4.14, the user: the letters too thin on some cluster layouts and on every HUD layout; the HUD's 5 %
// larger): each text drawn twice, a little apart, in the bold face unless another face is asked for (the figures' own
// face stays). A Korean one is drawn once, in the black face (1.7.100, crisp-text.js). On a surface: look(cv, {grow}) gives the same surface with its text so drawn; text(...) draws one.
function text(c,v,x,y,size,col,o,grow){
 const s=grow&&grow!==1?Math.round(size*grow*2)/2:size,dx=Math.max(0.5,s*0.022),opt=Object.assign({},o||{});if(!opt.font)opt.font='bold';if(!opt.pair)opt.pair=1;
 c.text(v,x-dx/2,y,s,col,opt);c.text(v,x+dx/2,y,s,col,Object.assign({},opt,{pair:2}));
}
function look(cv,o){
 const grow=o&&o.grow||1,flat=grow===HUD_GROW;   // (the HUD)
 const N=o&&o.nixie;   // (1.6.105) the large white figures as a nixie tube's (nixie.js)
 const T=(v,x,y,size,col,opt)=>N&&cv.nixie&&require('./nixie').mine(v,size,col,N.part,N.values)?cv.nixie(v,x,y,size*grow,N.night,Object.assign({font:'bold'},opt)):text(cv,v,x,y,size,col,opt,grow),TW=(v,size,opt)=>cv.textWidth(v,size*grow,opt);
 // (1.7.60) a figure with a light gradient (lit.js); a white one is a nixie tube's as above where that is on
 const LITT=(v,x,y,size,name,opt)=>N&&cv.nixie&&/^(white|gear)$/.test(name)&&require('./nixie').mine(v,size,'#f4f7fb',N.part,N.values)?T(v,x,y,size,'#f4f7fb',opt):require('./lit').text(cv,v,x,y,size*grow,flat&&!/Flat$/.test(name)?name+'Flat':name,Object.assign({font:'bold'},opt),(c,a,b,d,e,f,g)=>text(c,a,b,d,e,f,g));
 return new Proxy(cv,{get(t,p){if(p==='text')return T;if(p==='lit')return LITT;if(p==='textWidth')return TW;const v=t[p];return typeof v==='function'?v.bind(t):v;}});
}
// The layouts whose letters are drawn bolder: on the cluster these six (the user), on the HUD every one, 5 % larger
const CLUSTER_BOLD=['hexagon','classic','luxury','needle','ribbon','sportdial'],HUD_GROW=1.05;
function forLayout(cv,f){const hud=f&&f.display!=='cluster',st=f&&f.opts&&f.opts.style;
 if(hud)return look(cv,{grow:HUD_GROW,nixie:f&&typeof f.nixie==='number'&&!f.measure?{night:f.nixie,part:f.only,values:st==='aux'}:null});if(CLUSTER_BOLD.includes(st))return look(cv,{grow:1});return cv;}
module.exports={text,look,forLayout,CLUSTER_BOLD,HUD_GROW};
