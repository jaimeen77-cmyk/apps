'use strict';
// Bolder text (1.4.14, the user: the letters too thin on some cluster layouts and on every HUD layout; the HUD's 5 %
// larger): each text drawn twice, a little apart, in the bold face unless another face is asked for (the figures' own
// face stays). On a surface: look(cv, {grow}) gives the same surface with its text so drawn; text(...) draws one.
function text(c,v,x,y,size,col,o,grow){
 const s=grow&&grow!==1?Math.round(size*grow*2)/2:size,dx=Math.max(0.5,s*0.022),opt=Object.assign({},o||{});if(!opt.font)opt.font='bold';
 c.text(v,x-dx/2,y,s,col,opt);c.text(v,x+dx/2,y,s,col,opt);
}
function look(cv,o){
 const grow=o&&o.grow||1;
 const N=o&&o.nixie;   // (1.6.105) the large white figures as a nixie tube's (nixie.js)
 const T=(v,x,y,size,col,opt)=>N&&cv.nixie&&require('./nixie').mine(v,size,col,N.part,N.values)?cv.nixie(v,x,y,size*grow,N.night,Object.assign({font:'bold'},opt)):text(cv,v,x,y,size,col,opt,grow),TW=(v,size,opt)=>cv.textWidth(v,size*grow,opt);
 return new Proxy(cv,{get(t,p){if(p==='text')return T;if(p==='textWidth')return TW;const v=t[p];return typeof v==='function'?v.bind(t):v;}});
}
// The layouts whose letters are drawn bolder: on the cluster these six (the user), on the HUD every one, 5 % larger
const CLUSTER_BOLD=['hexagon','classic','luxury','needle','ribbon','sportdial'],HUD_GROW=1.05;
function forLayout(cv,f){const hud=f&&f.display!=='cluster',st=f&&f.opts&&f.opts.style;
 if(hud)return look(cv,{grow:HUD_GROW,nixie:f&&typeof f.nixie==='number'&&!f.measure?{night:f.nixie,part:f.only,values:st==='aux'}:null});if(CLUSTER_BOLD.includes(st))return look(cv,{grow:1});return cv;}
module.exports={text,look,forLayout,CLUSTER_BOLD,HUD_GROW};
