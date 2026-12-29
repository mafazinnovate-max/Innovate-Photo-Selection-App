// Fireworks and title timing for the 2027 intro.
export function startIntro(root, onDone) {
let raf = 0, ended = false, timer = 0;
const $=s=>root.querySelector(s),c=$('#c'),x=c.getContext('2d'),f=$('#flash'),b=$('#b'),h1=$('h1'),h2=$('h2'),sub=$('p'),shade=$('#t');
const bl=$('#bl'),bx=bl.getContext('2d');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd=(a,z)=>a+Math.random()*(z-a),clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>1-Math.pow(1-v,3);
let W,H,P=[],s=0,last=0,cue=0,next=0;
function size(){const d=Math.min(devicePixelRatio||1,Math.min(innerWidth,innerHeight)<600?1.5:2);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0)}
let L=[],C=[],going=false;
function burst(cx,cy,R,n,hue,life,crackle,hue2=hue,willow=false,quiet=false){
  L.push({x:cx,y:cy,r:R*1.3,hue,a:.3});if(!quiet)for(let i=0;i<5;i++)C.push({x:cx+rnd(-R,R)*.7,y:cy+rnd(-R,R)*.45,r:R*rnd(.25,.5),hue,age:0});
  n=Math.round(n*Math.max(.45,Math.min(1,W*H/921600))); // fewer sparks on small screens
  for(let i=0;i<n;i++){
    const u=rnd(-1,1),a=rnd(0,6.283),shell=i<n*.7?rnd(.92,1.04):Math.sqrt(Math.random())*.8;
    const v=R*1.5*shell*Math.sqrt(1-u*u*.55);
    P.push({x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v,k:1.5,g:H*(willow?.13:.075),age:0,life:life*rnd(.7,1.15),hue:hue+rnd(-8,8),hue2:hue2+rnd(-8,8),w:rnd(.8,2.2),glow:i%5===0,crackle:crackle&&Math.random()<.22});
  }
}
const shots=[
  [2,()=>{const R=Math.max(W,H)*.55;burst(W/2,H*.38,R,1000,42,3.8,true,18,true);burst(W/2,H*.38,R*.62,500,350,3,false,285,false,true);burst(W/2,H*.38,R*.3,220,190,2.2,false,215,false,true)}],
  [2.7,()=>burst(W*.18,H*.3,H*.36,340,135,2.6,true,185)],
  [3.0,()=>burst(W*.83,H*.26,H*.4,380,215,2.8,false,285)],
  [2.3,()=>burst(W*.34,H*.2,H*.3,320,330,2.8,false,300)],
  [2.5,()=>burst(W*.65,H*.18,H*.28,300,42,2.8,true,28)],
  [3.3,()=>burst(W*.06,H*.14,H*.3,260,225,2.8)],
  [3.5,()=>burst(W*.95,H*.5,H*.28,240,195,2.6)],
  [3.7,()=>burst(W*.72,H*.62,H*.3,260,325,2.3,false,45)],
  [4.1,()=>burst(W*.26,H*.66,H*.3,260,0,2.4,true,42)]
];
function step(dt){
  s+=dt;
  if(s>.5&&s<2){
    const k=(s-.5)/1.5,y=H-(H*.62)*ease(k);
    for(let i=0;i<7;i++)P.push({x:W/2+rnd(-2,2),y:y+rnd(0,14),vx:rnd(-22,22),vy:rnd(20,130),k:2,g:H*.1,age:0,life:rnd(.2,.8),hue:42,w:rnd(.8,2.4)});
  }
  if(s>2.5&&Math.random()<dt*2.5)P.push({x:rnd(0,W),y:H,vx:rnd(-12,12),vy:-H*rnd(.7,1.1),k:.7,g:H*.1,age:0,life:rnd(.9,1.5),hue:rnd(20,45),w:2.4});
  while(cue<shots.length&&s>=shots[cue][0])shots[cue++][1]();
  if(s>5.2&&s>next){next=s+rnd(.35,.8);const side=Math.random()<.5;burst(W*(side?rnd(.05,.25):rnd(.75,.95)),H*rnd(.18,.45),H*rnd(.18,.32),200,rnd(0,360),2.3,Math.random()<.4,rnd(0,360))}
  x.globalCompositeOperation='source-over';x.fillStyle=`rgba(0,0,0,${1-Math.pow(.012,dt)})`;x.fillRect(0,0,W,H);
  x.globalCompositeOperation='lighter';x.lineCap='round';
  
  L=L.filter(l=>{const g=x.createRadialGradient(l.x,l.y,0,l.x,l.y,l.r);g.addColorStop(0,`hsla(${l.hue},90%,55%,${l.a*.35})`);g.addColorStop(1,'transparent');x.fillStyle=g;x.fillRect(0,0,W,H);l.a-=dt*.45;return l.a>0});
  const add=[];
  P=P.filter(p=>{
    p.age+=dt;if(p.age>p.life)return false;
    const ox=p.x,oy=p.y,drag=Math.exp(-p.k*dt);
    p.vx*=drag;p.vy=p.vy*drag+p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
    const q=p.age/p.life,a=(1-q*q)*(q>.65?rnd(.2,1):1);
    const h=q>.45&&p.hue2!==undefined?p.hue2:p.hue;
    if(p.glow&&q<.7&&Math.random()<dt*9)add.push({x:p.x,y:p.y,vx:rnd(-9,9),vy:rnd(-5,18),k:2.5,g:H*.06,age:0,life:rnd(.4,1.1),hue:36,w:.7});
    x.strokeStyle=`hsla(${h},100%,${q<.1?93:66-q*18}%,${a})`;x.lineWidth=p.w*.8*(1-q*.6);
    x.beginPath();x.moveTo(ox,oy);x.lineTo(p.x,p.y);x.stroke();
    if(p.crackle&&q>.6&&Math.random()<dt*5)add.push({x:p.x,y:p.y,vx:rnd(-50,50),vy:rnd(-50,50),k:3,g:H*.05,age:0,life:rnd(.1,.35),hue:50,w:rnd(1.5,3)});
    return true;
  }).concat(add);
  f.style.opacity=s>2?.8*Math.pow(1-clamp((s-2)/.8),2):0;
  if(bl.width!==(W>>3)){bl.width=W>>3;bl.height=H>>3}bx.clearRect(0,0,bl.width,bl.height);bx.drawImage(c,0,0,bl.width,bl.height);
  title();
}
function title(){
  const a=ease(clamp((s-3.4)/1.6));
  shade.style.opacity=a;h1.style.transform=`scale(${1.3-.3*a+Math.max(0,s-5)*.004})`;h1.style.filter=`blur(${(1-a)*14}px) drop-shadow(0 0 18px #ffae2b55)`;
  
  h2.style.opacity=ease(clamp((s-4.6)/1));sub.style.opacity=ease(clamp((s-5.4)/1));
  if(s>7.2)root.style.opacity=1-clamp((s-7.2)/.8);
}
function frame(now){if(s>8&&!ended){ended=true;onDone()}const dt=Math.min(.1,(now-(last||now))/1000);last=now;step(dt);(raf=requestAnimationFrame(frame))}
function reset(){P=[];L=[];s=0;cue=0;next=0;C=[];x.clearRect(0,0,W,H)}
const onResize=()=>{size();if(still){s=7;title()}};addEventListener('resize',onResize);
size();
if(still){s=7;title();timer=setTimeout(onDone,3000)}else{shade.style.opacity=0;raf=requestAnimationFrame(frame)}
return () => { cancelAnimationFrame(raf); clearTimeout(timer); removeEventListener('resize', onResize); };
}
