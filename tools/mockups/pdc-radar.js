// The HUD parking radar mock-up shown to the user (2026-12-01; docs/PDC-RADAR-PLAN.md). Usage:
// node tools/mockups/pdc-radar.js <built cluster_redline stage>/source/javascript <out dir>
const fs=require('fs'),J=process.argv[2],OUT=process.argv[3];
const {ScaledCanvas}=require(J+'/kit/canvas'),D=require(J+'/door-alert');
const K=2,COL={near:[255,52,44],mid:[255,176,32],far:[61,220,106]},DIM=[90,100,112];
const hex=c=>'#'+c.map(n=>n.toString(16).padStart(2,'0')).join('');
const bandOf=cm=>cm==null||cm>=253?null:cm<=40?'near':cm<=80?'mid':cm<=150?'far':null;
function sectors(mid,span){const n=8,st=span/n,a0=mid-span/2;return Array.from({length:n},(_,i)=>[a0+i*st+1,a0+(i+1)*st-1]);}
function ring(cv,cx,cy,secs,dist,B){secs.forEach(([a0,a1],i)=>{const b=bandOf(dist[i]);
 ['far','mid','near'].forEach(name=>{const [r0,r1]=B[name],lit=b===name,order=['far','mid','near'];
  if(lit){cv.arc(cx,cy,r0-2,r1+2,a0-1,a1+1,COL[name].concat([70]));cv.arc(cx,cy,r0,r1,a0,a1,COL[name].concat([255]));}
  else cv.arc(cx,cy,r0,r1,a0,a1,DIM.concat([b&&order.indexOf(name)<order.indexOf(b)?110:40]));});});}
const rearOrder=v=>[v[4],v[5],v[6],v[7],v[3],v[2],v[1],v[0]],frontOrder=v=>[v[0],v[1],v[2],v[3],v[7],v[6],v[5],v[4]];
// a side: 6 bars along the car, front (1) to rear (6); 3 bands outward
function side(cv,x,top,h,dir,dist){const n=6,step=h/n,bw=11,gap=3;dist.forEach((d,i)=>{const b=bandOf(d),y=top+i*step+1.5,hh=step-3;
 ['near','mid','far'].forEach((name,k)=>{const xx=dir<0?x-(k+1)*(bw+gap):x+k*(bw+gap)+gap,lit=b===name;
  if(lit){cv.roundRect(xx-1.5,y-1.5,bw+3,hh+3,3,COL[name].concat([70]));cv.roundRect(xx,y,bw,hh,2.5,COL[name].concat([255]));}
  else cv.roundRect(xx,y,bw,hh,2.5,DIM.concat([b&&k>['near','mid','far'].indexOf(b)?110:40]));});});}
function nearest(a){const d=a.filter(x=>bandOf(x));return d.length?Math.min(...d):null;}
function all(front,rear,left,right,file,title){const W=300,H=330,cv=new ScaledCanvas(W,H,K);cv.clear([0,0,0,255]);
 const carW=84,carH=106,cx=W/2,top=88;cv.canvas.blit(D.drawSized([],carW*K,carH*K),Math.round((cx-carW/2)*K),top*K);
 const b2={near:[8,19],mid:[22,33],far:[36,47]};ring(cv,cx,top+8,sectors(0,150),frontOrder(front),b2);ring(cv,cx,top+carH-8,sectors(180,150),rearOrder(rear),b2);
 side(cv,cx-carW/2+4,top+14,carH-28,-1,left);side(cv,cx+carW/2-4,top+14,carH-28,1,right);
 const m=nearest(front.concat(rear,left,right));if(m!==null)cv.text(m+' cm',cx,H-10,28,hex(COL[bandOf(m)]),{align:'center',font:'bold',literal:true});
 cv.text(title,16,24,18,'#e6edf5',{font:'bold',literal:true});fs.writeFileSync(OUT+'/'+file,cv.canvas.png());}
const F=253,E=254;
// the user's probe-3 values: front 5a.., rear fd fd 7c 7a | 46 fd fd 7a, left 54 fe fe fe fe 64, right 42 fe fe fe fe 46
all([90,F,F,F,F,F,F,F],[F,F,124,122,70,F,F,122],[84,E,E,E,E,100],[66,E,E,E,E,70],'5-all-now.png','R');
all([F,F,F,F,F,F,F,F],[F,F,F,F,F,F,F,F],[35,40,48,55,70,90],[F,F,F,F,F,F],'6-side-near.png','');
