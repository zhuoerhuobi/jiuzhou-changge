/* Render in the original painting's coordinate system. All moving marks are
 separate from the untouched WebP. No frame counter or camera drift. */
type Point = [number, number];

const { sin, cos, pow, min, max, sqrt, PI, exp, abs, floor } = Math;
const TAU = 2 * PI, W = 1921, H = 819;
const clamp = (x: number) => min(1, max(0, x));
const smooth = (x: number) => (x = clamp(x), x * x * (3 - 2 * x));
const fract = (x: number) => x - floor(x);
const loop = (x: number, n: number) => x - n * floor(x / n);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const random = (n: number) => fract(sin(n * 42.3289 + 72.345) * 14836.186);
const field = Float32Array.from({length: 65536}, (_, i) => random(i));
function noise(x: number, y: number) {
  const i = floor(x), j = floor(y), u = smooth(x-i), v = smooth(y-j);
  const y1 = (j & 255) << 8, y2 = ((j+1) & 255) << 8, a = i & 255, b = (i+1) & 255;
  return mix(mix(field[y1+a],field[y1+b],u),mix(field[y2+a],field[y2+b],u),v);
}
const breeze = (t: number) => 0.53 + 0.23 * sin(1.21*t-.4) + 0.16 * sin(2.4*t+.7) + 0.08 * cos(3.6*t);
function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  return canvas.getContext('2d')!;
}
const clipPath = (d: string) => new Path2D(d);
const pine = clipPath('M0 0 H1484 L1473 32 1411 56 1434 81 1507 59 1579 48 1540 92 1554 110 1652 51 1716 89 1582 128 1521 108 1474 132 1413 148 1362 165 1274 202 1244 202 1194 219 1221 240 1250 266 1301 246 1371 233 1411 207 1496 184 1391 263 1375 284 1457 280 1516 228 1574 181 1684 147 1706 178 1758 184 1754 226 1798 210 1817 266 1918 383 1921 820 H0 Z');
const hill = clipPath('M0 0 H1921 V421 L1744 402 1690 400 1690 390 1718 377 1673 358 1665 350 1589 350 1583 361 1550 377 1572 386 1572 412 1393 409 1393 359 1414 354 1368 330 1393 319 1333 293 1326 284 1310 294 1228 294 1218 286 1207 298 1154 318 1176 329 1133 352 1151 362 1149 403 1076 403 1076 386 1086 382 1041 355 993 356 954 382 970 389 970 410 873 417 866 388 837 372 790 373 754 389 770 414 621 438 H0 Z');
const coldStream = clipPath('M739 620 Q889 601 933 590 L882 584 859 582 919 575 1074 572 1031 584 1050 590 910 601 803 624 872 635 917 649 889 660 841 657 809 667 650 670 Z M928 684 L779 683 683 702 785 698 801 711 681 734 628 769 746 751 819 734 865 730 Z');
const courtyard = clipPath('M799 127 L823 122 836 103 860 87 897 79 923 59 1296 59 1317 78 1346 87 1364 109 1381 125 1422 174 1463 209 1498 233 1520 252 1521 379 1438 379 1373 391 1314 394 1309 370 1294 359 1279 371 1279 396 1020 397 1015 364 1004 356 989 368 988 397 799 396 Z M710 131 H726 V397 H710 Z M800 410 H989 V419 H800 Z M1018 410 H1278 V419 H1018 Z M1310 410 H1519 V417 H1310 Z M800 430 H988 V449 H800 Z M1020 430 H1250 V438 H1020 Z M1312 430 H1392 L1340 449 H1312 Z');
const water = clipPath('M290 374 L1128 374 1098 386 1157 391 1110 411 1084 413 1065 441 1007 456 985 475 916 496 914 524 1060 534 1058 567 1111 578 1044 598 1012 595 1000 618 978 610 931 626 905 657 875 641 856 610 819 624 816 660 748 645 718 647 681 714 604 724 420 725 Z M604 450 L605 440 646 432 646 378 690 370 698 436 726 438 720 452 Z M794 409 L800 387 816 386 817 367 843 370 839 394 854 399 846 408 Z');
const riverSky = clipPath('M250 0 H938 L937 80 1022 137 1130 198 1167 260 1154 294 1250 340 1265 365 350 376Z');
const fogSheets: HTMLCanvasElement[] = [];
function hazeTexture(seed: number) {
  if (fogSheets[seed]) return fogSheets[seed];
  const w=730, h=108, s=surface(w,h), pic=s.createImageData(w,h);
  for(let i=0; i<w*h; ++i) {
    const u=(i%w)/w, v=floor(i/w)/h, x=u*9+seed*40, y=v*4;
    const drift=noise(x*.51+20,seed)*.37-.19;
    const dist=abs(v-.52+drift);
    const env=smooth(min(u,1-u)*6) * smooth(min(v,1-v)*4) * exp(-24*dist*dist);
    const n=.42*noise(x,y)+.26*noise(x*2,y*2.5)+.18*noise(x*4,y*5.3)+.09*noise(x*8,y*10)+.05*noise(x*16,y*19);
    pic.data.set([255,244,220, floor(255 * env * smooth((n-.22)*1.84))],4*i);
  }
  s.putImageData(pic,0,0);
  return fogSheets[seed]=s.canvas;
}
function fog(g: CanvasRenderingContext2D, t: number, river=false) {
  g.save();
  g.clip(river?riverSky:hill);
  if(!river) g.clip(pine);
  for(let i=0;i<5;++i) {
    const u=fract((t*(11+3*(i%3))+(i*352)+300)/1760);
    const y=river?226+22*i:206+40*i;
    g.globalAlpha=(river?.29:.46)*smooth(6*min(u,1-u));
    g.drawImage(hazeTexture(i%3),u*1760-122,y+sin(t*.41+i*2)*5,640+108*(i%3),river?82:104);
  }
  g.restore();
}
export function stroke(g: CanvasRenderingContext2D, color: string, width: number, points: Point[]) {
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
  g.stroke();
}
export function oval(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, rot=0) {
  g.fillStyle=color;
  g.beginPath(); g.ellipse(x,y,rx,ry,rot,0,TAU);g.fill();
}
export function glow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, power: number, mode: GlobalCompositeOperation = 'screen') {
  g.save();g.translate(x,y);g.scale(rx,ry);g.globalCompositeOperation=mode;
  g.globalAlpha=clamp(power);
  const r=g.createRadialGradient(0,0,0,0,0,1);
  r.addColorStop(0,'rgb('+color+')');r.addColorStop(.38,'rgba('+color+',.49)');
  r.addColorStop(1,'rgba('+color+',0)');g.fillStyle=r;g.fillRect(-1,-1,2,2);g.restore();
}
/* Flight rig. The wrists lag the shoulders; the outer flight feathers
   turn edge-on during recovery. Reproject the two wings after banking. */
export function bird(g: CanvasRenderingContext2D, x: number, y: number, unit: number, phase: number, glide: number, angle: number, yaw: number, bank: number) {
  g.save();g.translate(x,y);g.scale(unit,unit);g.rotate(angle);
  const st=sin(phase), depth=cos(phase);
  const lift=.18+mix(1.01*st,.045,glide);
  const sec=.07+mix(1.11*sin(phase-.59),.09,glide);
  const body='#453729',paper='#f9ecd1';
  function wing(sign: number) {
    const a=lift+bank*sign, b=sec+bank*sign;
    const folding=(1-glide)*max(0,depth);
    const radial = (span: number, along: number): Point =>{
      const s=min(1,span/13);
      const reach=min(span,13)*cos(a)+max(span-13,0)*cos(b);
      const drop=min(span,13)*sin(a)+max(span-13,0)*sin(b);
      return [along*sqrt(1-yaw*yaw)-sign*reach*yaw, -drop+sign*.14*reach+along*.07*s];
    };
    const arm=(s: number, x: number) => radial(s,x-.95*folding*s/10);
    // Sweep the primaries backward from a flexing carpal joint.
    const tip=(s: number, x: number) => radial(s,x-3.1*folding-(s-13)*(.11+folding*.27));
    const dark=sign===1?'#392e27':'#594e40', bone=sign===1?'#f8e9ca':'#d9c6a7';
    const arc=new Path2D();
    arc.moveTo(2.9,-.5);arc.quadraticCurveTo(...arm(7,2.5),...arm(12,5));
    arc.bezierCurveTo(...tip(16,6.6),...tip(21,5.7),...tip(25,3));
    arc.quadraticCurveTo(...tip(24,-4.2),...tip(14,-6.2));
    arc.quadraticCurveTo(...arm(7,-8.7),-5.8,1.6);
    arc.closePath();g.fillStyle=dark;g.fill(arc);g.lineWidth=.5;g.strokeStyle=body;g.stroke(arc);
    for (let i=0;i<9;i++) {
      const f=i*.125, r=15.3-3.5*f;
      const len=27.7+.7*sin(f*6)-10*f*f;
      const base=5.7-10.2*f, x=5.1-14.2*f;
      g.beginPath();g.moveTo(...arm(r,base+1.2));
      g.bezierCurveTo(...tip(r+4,base+1.6),...tip(len-3,x+1.5),...tip(len,x));
      g.quadraticCurveTo(...tip(len-1.2,x-1.9),...arm(r,base-2.2));
      g.fillStyle=dark;g.fill();
    }
    // Coverts. Break up the dark line along the trailing edge.
    g.beginPath();g.moveTo(3.8,.4);
    g.quadraticCurveTo(...arm(5.6,2.1),...arm(11.9,5.45));
    g.quadraticCurveTo(...tip(14.5,6.7),...tip(19.5,5.1));
    for(let i=0;i<5;++i) {
      const u=i*.25;
      g.quadraticCurveTo(...tip(18-u*4,5-u*9.7),...tip(18.6-u*5,3-u*9));
    }
    g.bezierCurveTo(...arm(11,-4.5),...arm(5,-6.5),-4,.72);
    g.closePath();g.fillStyle=bone;g.fill();g.strokeStyle='rgba(72,49,32,.64)';g.lineWidth=.45;g.stroke();
  }
  wing(-1);
  stroke(g,body,.62,[[-5,.3],[-16,2.2],[-17,2]]);
  stroke(g,body,.52,[[-6,.6],[-15,3],[-16,3.4]]);
  g.beginPath();g.moveTo(-5,-1.6);g.lineTo(-11,-.3);g.lineTo(-10,1.5);g.lineTo(-4,1);g.fillStyle=body;g.fill();
  oval(g,0,.55,7,2.24,body);oval(g,.4,.45,6.54,1.9,paper);
  g.beginPath();g.moveTo(4,.9);g.bezierCurveTo(9.3,1.5,9,-2.3,15,-1.45);g.strokeStyle=body;g.lineWidth=1.48;g.stroke();
  oval(g,15,-1.45,1.84,1.21,body);oval(g,14.9,-2.12,1,.45,'#a14025');
  stroke(g,'#54412d',.72,[[16,-1.45],[20,-1.07]]);
  wing(1);g.restore();
}
function flock(g: CanvasRenderingContext2D, t: number, river=false) {
  g.save();g.clip(river?riverSky:pine);
  const v=loop(t+(river?2.3:5.3),river?26:22);
  const lead=river?1190-v*54:553+v*95;
  const formation=[[0,0,1,.32],[78,-29,.84,2.61],[137,26,.97,.92],[166,-56,.71,5.2],[202,48,.84,4.1],[242,-68,.58,3.7],[275,65,.63,1.2]];
  if(v<19)for(let i=formation.length-1;i>=0;--i){
    const [dx,dy,k,phase]=formation[i];
    const q=river?.67:1;
    const x=lead+(river?1:-1)*dx*q+5*cos(v*1.35+phase);
    const yaw=.42+.13*sin(v*.71+phase*.07);
    const glide=smooth(1.64*cos(v*1.44+i*.88)-.08);
    const cycle=v*(11.42+i*.23)+phase;
    const h=river?200-26*sin(.48*v):186+33*cos(.37*v)-22*sin(.9*v);
    const y=h+dy*q+7*sin(v*.97+i)+1.22*cos(cycle)*(1-glide);
    const size=(river?.65:1.03)*k*(.91+.22*sin(v*.43-1));
    g.globalAlpha=(river?.59:.81)*smooth((x-560)/202)*smooth((1846-x)/120);
    if (river){g.save();g.translate(x,0);g.scale(-1,1);}
    bird(g,river?0:x,y,size,cycle,glide,-.042+.065*sin(v*.67+phase),yaw,.20*sin(v*.8+phase)+.085);
    if(river)g.restore();
  }
  g.restore();
}

export function banner(g: CanvasRenderingContext2D, t: number, x: number, y: number, k: number, phase: number, muted=false) {
  const wind=breeze(t);
  g.save();g.translate(x,y);g.scale(k,k);
  g.globalAlpha=muted?.55:.76;
  stroke(g,'#4b3825',1.86,[[0,3],[0,-67]]);
  stroke(g,'#c69a63',.54,[[.5,3],[.5,-64]]);
  oval(g,0,-68,1.7,2.15,'#5b3d20');oval(g,.3,-68.7,1,1.4,'#efd697');
  // A double border and swallowtail follow the varying tension of the cloth.
  const q=phase-6.8*t-.32*sin(2.4*t), tension=.77+.23*wind;
  function at(u: number, v: number): Point {
    const f=8.22*u+q, slack=1-tension;
    return [u*55*tension+v*u*(1.8*sin(f+.4)+.8),
      -63.5+v*(16-2.8*u+1.6*sin(f)*u)+u*(3.9+14*slack-6*wind)+
      (2.6+2*u)*sin(f+v*.38)*min(u*4,1)+1.32*u*cos(2*f-v*.7)];
  }
  for(let i=0;i<30;i++) {
    const u=i/30,d=(i+1.48)/30;
    const hue=cos(8.22*u+q-.9)*.66+sin(16.44*u+q*2)*.21;
    const color='rgb('+floor(161+hue*44)+','+floor(51+hue*19)+','+floor(31+hue*10)+')';
    for(let side=0;side<2;side++) {
      const middle=(z: number) =>.5+(side?1:-1)*clamp((z-.62)/.38)*.497;
      const p=[at(u,side),at(d,side),at(d,middle(d)),at(u,middle(u))];
      g.fillStyle=color;g.beginPath();g.moveTo(...p[0]);for(let j=1;j<4;j++)g.lineTo(...p[j]);g.fill();
    }
  }
  for(const e of [0,.09,.91,1]) {
    const ps=Array.from({length:37},(_,i)=>at(i*(1-2*min(e,1-e)*.38)/36,e));
    stroke(g,(e===1||e===0)?'#813825':'#f1b751',.66,ps);
  }
  stroke(g,'#ebbd63',1,[at(.04,.08),at(.04,.92)]);
  const mid=at(.22,.49);
  oval(g,mid[0],mid[1],2.9,3.5,'#e4ae59',.34*sin(q));
  oval(g,mid[0],mid[1],1.5,2.1,'#9f4229',.34*sin(q));g.restore();
}
const flakes=Array.from({length:500},(_,i)=>{
  const d=pow(random(i+53),3.6);
  return {x:random(i+1833),y:random(i+2437),wind:12+37*d+random(246+i)*14,
    depth:d,r:.65+1.84*d,phase:random(i+3298)*TAU,speed:15+26*random(i+277)+d*49};
});
let softFlake: HTMLCanvasElement;
export function snow(g: CanvasRenderingContext2D, t: number, indoors: boolean) {
  g.save();
  if(indoors)g.clip(courtyard);
  if(!softFlake) {
    const s=surface(26,26);
    glow(s,13,13,13,13,'255,250,229',1);softFlake=s.canvas;
  }
  const w=indoors?940:2130, h=indoors?490:920, startX=indoors?660:-73;
  const gust=12*cos(t*1.25)+4*sin(t*.92);
  for(let i=0;i<(indoors?285:374);i++) {
    const f=flakes[i],p=f.phase,d=f.depth;
    const y=loop(f.y*h+t*f.speed+6*sin(2*t+p),h)-42;
    const x=startX+loop(f.x*w+t*f.wind+gust*(1+d)+9*cos(t*1.4+p+y*.004),w);
    const alpha=(indoors?.64:.75)*(.76+.23*sin(p+t*2.27))*(.59+.57*d);
    g.globalAlpha=alpha*(indoors?1:smooth((x-565)/350));
    if(g.globalAlpha<.02)continue;
    const r=f.r*(indoors?.81:1.06);
    if(d>.76)g.drawImage(softFlake,x-r*1.82,y-r*1.82,r*3.64,r*3.64);
    else oval(g,x,y,r*.87,r*1.15,'#fffdf0',-.43+.33*sin(p+t*3));
  }
  g.restore();
}

const waves=Array.from({length:1450},(_,i)=>({
  x:random(i+13),y:random(i+1985),phase:TAU*random(i+481),len:1+random(i+2063)*9,
  frequency:1.4+random(i+5321)*3.5, warm:(i%12)>1
}));
function ripples(g: CanvasRenderingContext2D, t: number, summer: boolean) {
  g.save();g.clip(summer?water:coldStream,'evenodd');
  g.lineCap='round';
  if(summer){
    glow(g,813,515,112,236,'255,195,80',.17+.062*sin(t*.54));
    glow(g,814,444,61,110,'255,205,118',.15+.052*sin(t*.93));
  }
  for(let i=0;i<(summer?1370:512);i++) {
    const q=waves[i], z=q.y, d=.3+z*.95;
    const r=t*q.frequency+q.phase;
    const x=(summer?428+q.x*703:625+q.x*431)+cos(r*.54)*7*d;
    const y=(summer?372+z*312:566+z*193)+sin(r*.62)*1.28*d;
    const spec=summer?exp(-pow((x-810-13*cos(z*21+t*.86))/(26+75*z),2)):exp(-pow((x-939+108*z)/73,2));
    const power=.5+.5*sin(r+1.53*sin(13*z+2*q.phase+t*.86));
    const len=(.65+power)*q.len*d;
    g.globalAlpha=(.045+power*power*.21+spec*power*power*.65)*(summer?.85:.95);
    g.strokeStyle=q.warm?(summer?'#fff7c1':'#ffedcb'):(summer?'#7b6348':'#405f60');
    g.lineWidth=(.37+.68*power+.35*spec)*d;
    g.beginPath();g.moveTo(x-len,y);g.quadraticCurveTo(x,y+sin(r)*.85,x+len,y+.22*cos(q.phase));g.stroke();
  }
  g.restore();
}
function winter(g: CanvasRenderingContext2D, t: number) {
  fog(g,t);
  glow(g,819,111,230,129,'255,166,68',.12+.05*cos(t*.83));
  flock(g,t);
  banner(g,t,894,416,.63,4.3,true);
  banner(g,t,1090,405,.84,2.1);
  banner(g,t,1420,405,.96,.7);
  banner(g,t,1519,405,.61,3.2,true);
  ripples(g,t,false);
  snow(g,t,false);
}

// Two rising curls with independent heat sources. Each temperature slice
// retains the air velocity at release and diffuses as it leaves the cup.
let plume: CanvasRenderingContext2D;
function steam(g: CanvasRenderingContext2D, t: number) {
  const w=175,h=183;
  if(!plume)plume=surface(w,h);
  const a=plume, pic=a.createImageData(w,h), p=pic.data;
  for(let j=0;j<h;j++) {
    const z=1-j/h, age=z*3.9, born=t-age;
    const env=smooth(z*11)*smooth((1-z)*1.74);
    const center=90-z*27+z*17*sin(t*1.2-z*4.8)+z*z*16*cos(born*1.15);
    const c1=center-8+sin(born*2.5+z)*(.8+z*9)+z*4*cos(born*5+1);
    const c2=center+9+7*cos(born*2.28-.7)+z*10*sin(t*1.86-z*15);
    const c3=center+1+z*15*cos(t*1.35-z*12);
    const w1=3.4+z*10+2*cos(born*3.1);
    const w2=4.5+z*9+2.2*sin(born*2.72);
    for(let i=max(0,floor(center-64));i<min(w,center+63);i++) {
      const x=i+(noise(i*.063,j*.044+t*2.3)-.5)*z*24;
      const turb=.33+noise(i*.072+sin(t*.8),j*.046+t*2.45);
      const opacity=env*turb*(.235*exp(-(((x-c1)/w1)**2))+.176*exp(-(((x-c2)/w2)**2))
        +.15*exp(-(((x-c3)/(3+z*9))**2))+.105*exp(-(((x-center)/(18+z*17))**2)));
      const k=(j*w+i)*4;
      p[k]=255;p[k+1]=239;p[k+2]=208;p[k+3]=min(148,opacity*255);
    }
  }
  a.putImageData(pic,0,0);
  g.save();g.globalCompositeOperation='screen';g.drawImage(a.canvas,1472,337,175,175);g.restore();
}
function palace(g: CanvasRenderingContext2D, t: number) {
  const dusk=.5-.5*cos(t*.29+.3);
  g.save();g.clip(courtyard);
  g.fillStyle='rgba(12,23,65,'+(.045+.23*dusk)+')';g.fillRect(708,50,850,412);
  glow(g,954,194,105,52,'255,146,51',.21*(1-dusk*.65));
  const lights=[[839,303,9],[866,303,8],[1004,306,11],[1109,302,11],[1181,302,8],
    [1103,352,9],[1166,352,9],[1309,310,11],[1379,371,10],[1419,371,9],[1455,371,9],
    [1293,276,9],[1134,348,15],[1372,270,10],[1247,308,10]];
  for(const [x,y,r] of lights) {
    const n=noise(t*.59,x);
    const a=.16+.70*smooth((n-.28)*2.3)+dusk*.08;
    glow(g,x,y,r*2.1,r*.9,'255,127,28',a*.52);
    glow(g,x,y,r*.72,r*.29,'255,187,83',a*.74);
  }
  g.restore();
  snow(g,t,true);
  // One flame drives the lantern, silk, cup, strings and the two reflections.
  const flicker=.53+.215*sin(2.7*t)+.081*cos(4.72*t)+.041*sin(7.6*t+.3)+.037*cos(10.5*t)+.18*sin(1.12*t);
  const lean=(sin(t*2.7)+.37*cos(t*6.02))*5.7;
  const bright=flicker*.78+.22*noise(t*3,4);
  g.save();g.globalCompositeOperation='multiply';
  glow(g,1730,259,248,302,'154,92,67',.33*(1-bright),'multiply');
  glow(g,1728,275,96,115,'158,85,20',.56*(1-bright),'multiply');
  g.restore();
  glow(g,1733+lean,256,248,251,'255,120,12',.13+.31*bright);
  glow(g,1735+lean,263,110,132,'255,177,32',.12+.27*bright);
  glow(g,1737+lean,277-11*bright,66,72,'255,215,116',.16+.52*bright);
  glow(g,1578,521,89,80,'255,183,81',.17*bright);
  glow(g,1620,598,171,36,'255,153,41',.05+.34*bright);
  glow(g,1661+lean,590,42,42,'255,197,59',.07+.36*bright);
  glow(g,1486,776,93,81,'255,143,41',.25*bright);
  glow(g,1355,474,269,86,'255,166,60',.15*bright);
  glow(g,662,656,86,170,'255,177,51',.16*bright);
  steam(g,t);
}

// River level is the projected horizon for the boat, oar and its broken wake.
function skiff(g: CanvasRenderingContext2D, t: number) {
  const age=loop(t+7.4,42), x=1080-16.1*age, y=565-1.35*age+1.4*sin(age*.51);
  const a=.77*smooth(age/5)*smooth((x-470)/140), k=.93-age*.0085;
  if(a<.005)return;
  g.save();g.translate(x,y);g.scale(k,k);g.globalAlpha=.88*a;
  const ink='#62452b',light='#c29054',sun='#ffe1a1';
  const scull=t*2.38+.21*sin(2.38*t), lean=.70*cos(scull), bob=.65*cos(1.99*t);
  // The lines of reflection disperse vertically and break into ripples.
  for(let i=0;i<37;i++) {
    const z=i/37,q=t*2.3+i*2.7;
    const l=4+32*pow(1-z,1.88);
    const xp=(i%3===0?25:0)+(2+8*z)*sin(q);
    g.globalAlpha=.51*a*(1-z)*(.74+.19*sin(q));
    stroke(g,i%4?'#865025':'#f0ba6e',1.55,[[xp-l,2+i*1.15+bob],[xp+l,2+i*1.15+bob]]);
  }
  for(let i=0;i<53;i++) {
    const z=fract(.20*t+i*.0711),r=(i%2?1:-1);
    const xp=-42+z*177, yp=z*(15*r+3)+1.8*cos(z*12+i);
    g.globalAlpha=(1-z)*a*(.25+random(i)*.6);
    stroke(g,i%3===1?'#9c754e':'#fff5c4',1.1,[[xp-2,yp],[xp+2+random(i)*16,yp+r*.66]]);
  }
  g.globalAlpha=.9*a;g.translate(0,bob-.6);g.rotate(.013*sin(2.3*t+.7));
  const path = (d: string, fill: string, edge=ink, line=.8) =>{
    const p=clipPath(d);g.fillStyle=fill;g.fill(p);g.strokeStyle=edge;g.lineWidth=line;g.stroke(p);
  };
  path('M-56 -11 Q-49 -9 -43 -8 Q-5 -5 33 -7 L50 -10 Q46 -5 42 -3 L34 0 -34 1 -46 -2Z','#80532d');
  path('M-54 -10 Q-7 -4 49 -10 L45 -7 Q12 -4 -45 -6Z','#d39a53');
  stroke(g,'#e4b56f',.8,[[-44,-3],[-12,-1],[29,-2],[44,-5]]);
  stroke(g,ink,1,[[-54,-11],[-43,-11],[-38,-9]]);
  for(let i=0;i<6;i++)stroke(g,'#593e26',.57,[[-39+i*13,-6],[-34+i*13,.2]]);
  // Woven awning. Front rib, bamboo laths and a patch of sun on the roof.
  path('M-29 -8 Q-28 -25 -19 -25 L14 -26 Q22 -25 22 -8Z','#b67c42');
  path('M-28 -8 Q-28 -24 -20 -24 Q-14 -23 -14 -8Z','#402e22');
  path('M-20 -24 Q-15 -22 -14 -18 L20 -20 Q18 -25 13 -26Z','#e7b871','#8d5c34',.5);
  for(let i=0;i<6;i++) {
    const p=-17+i*6.1;
    g.beginPath();g.moveTo(p,-25.2);g.quadraticCurveTo(p+5,-23,p+6.8,-8);g.strokeStyle='#74522d';g.lineWidth=.86;g.stroke();
  }
  for(let i=0;i<4;i++)stroke(g,'#e3ab61',.59,[[-13,-10-i*2.8],[20,-11-i*2.8]]);
  stroke(g,'#533623',1.25,[[-32,-8],[-25,-7],[24,-8]]);
  path('M-38 -7L-39 -12Q-35 -14 -32 -12L-32 -8Z',light);
  stroke(g,ink,.8,[[-41,-15],[-41,-8]]);
  // Oarsman with planted feet, a pivoting shoulder and a jointed elbow.
  const hip: Point = [32,-17], shoulder: Point = [30+lean*4,-27+abs(lean)], hand: Point = [24+lean*8,-21-2.5*sin(scull)];
  stroke(g,ink,3.1,[[28,-8],hip,[37,-8]]);
  stroke(g,'#483b32',6.2,[hip,shoulder]);
  stroke(g,'#91532e',3.9,[[33,-16],[shoulder[0]+.6,shoulder[1]]]);
  oval(g,shoulder[0]-.5,shoulder[1]-3.7,2.64,3.7,ink);
  const bx=shoulder[0]-1,by=shoulder[1]-5;
  path('M'+(bx-6)+' '+by+'l6 -3.1 6 2.6 -6 1Z','#efa953',ink,.63);
  const blade: Point = [44+(44-hand[0])*.84,-7.6+(-7.6-hand[1])*.84];
  stroke(g,ink,1.42,[hand,blade]);
  stroke(g,'#805837',2.52,[[mix(hand[0],blade[0],.76),mix(hand[1],blade[1],.76)],blade]);
  stroke(g,'#3f3327',2.58,[shoulder,[shoulder[0]-2,-20],hand]);
  stroke(g,'#ce985f',.95,[[shoulder[0]-1,shoulder[1]-1],[shoulder[0]-3,-20],hand]);
  stroke(g,sun,1.1,[[blade[0]-3,blade[1]],[blade[0]+8,blade[1]+.8]]);g.restore();
}

// Branches have a fixed attachment, damped bends and independently twisting leaves.
function willow(g: CanvasRenderingContext2D, t: number, x: number, y: number, dx: number, dy: number, seed: number, k: number) {
  const sway=.59*sin(.97*t+seed)+.33*sin(1.82*t+seed*1.89)+.08*cos(3.7*t+.5*seed);
  const at = (u: number): Point => [x+dx*u+(4+sway*10*k+5*sin(.74*t))*u*u+5*k*sin(4.7*u+seed)*u,
    y+dy*u+4*u*u*cos(t+seed)+3*sway*u];
  const pts=Array.from({length:16},(_,i)=>at(i/15));
  stroke(g,'#5b4626',1.14*k,pts);
  for(let i=0;i<11;i++) {
    const u=.12+i*.086,[px,py]=at(u), q=sin(i*8.2+t*1.7+seed);
    const radius=(2.35+q*.84)*k, len=k*(19+9*random(i*53+seed));
    g.save();g.translate(px,py);
    g.rotate((i%2?.52:-.18)+.25-sway*.2+q*.19-.14*seed/5);
    g.beginPath();g.moveTo(0,0);g.bezierCurveTo(radius*1.2,len*.23,radius*1.01,len*.62,2,len);
    g.bezierCurveTo(-radius,len*.68,-1.5*radius,len*.29,0,0);
    g.fillStyle=i%2===0?'#83804a':'#626838';g.fill();
    g.strokeStyle='#503c23';g.lineWidth=.58;g.stroke();
    stroke(g,'#bfa966',.59,[[0,.2],[0,len*.53],[1.8,len*.94]]);g.restore();
  }
}
// One leaf releases from the left bough. The gust slows on descent,
// followed by two foreshortened rings, then a slow drift on the river.
function leaf(g: CanvasRenderingContext2D, t: number) {
  const age=loop(t-1.15,24);
  if(age>11.8)return;
  const flight=5.85, u=clamp(age/flight), after=max(0,age-flight);
  const sway=sin(age*3.65);
  const x=994-132*u+(16*sin(age*1.8)+28*sway)*smooth(u*6)*(1-u*.55)-after*6;
  const y=118+364*u*(1.06-.06*u)-10*sin(age*3.65)*sin(PI*u);
  g.save();g.translate(x,y);
  if(after>0) {
    for(let i=0;i<2;i++) {
      const elapsed=after-i*.31;
      if(elapsed<=0||elapsed>=2.15)continue;
      const r=2+elapsed*22;
      g.globalAlpha=.8*(1-elapsed/2.15);
      g.beginPath();g.ellipse(after*5,0,r,r*.18,0,0,TAU);
      g.lineWidth=.94;g.strokeStyle='#ffedb8';g.stroke();
      g.beginPath();g.ellipse(after*5,.85,r,r*.18,0,.2,PI*.87);
      g.lineWidth=.6;g.strokeStyle='#a07745';g.stroke();
    }
  }
  const angle=mix(.52+1.54*sway+.22*sin(8*t),.14*sin(t*3.5),smooth((age-flight+.12)/.32));
  g.globalAlpha=smooth(age*3)*smooth((11.8-age)/2)*.84;
  g.rotate(angle);
  const slant=cos(4.5*age);
  g.scale(1,after>0?.24:.22+abs(slant)*.78);
  g.beginPath();g.moveTo(-10,0);g.bezierCurveTo(-3,-2,1,-4.6,10,-1.2);
  g.quadraticCurveTo(3,3.9,-10,0);
  g.fillStyle=slant>0||after>0?'#aba14c':'#7c7d39';g.fill();
  g.strokeStyle='#775429';g.lineWidth=.63;g.stroke();
  stroke(g,'#e8c272',.62,[[-10,0],[-1,-.94],[9,-1.1]]);g.restore();
}
function river(g: CanvasRenderingContext2D, t: number) {
  fog(g,t,true);flock(g,t,true);
  glow(g,811,143,199,96,'255,179,72',.17+.07*sin(t*.45));
  ripples(g,t,true);skiff(g,t);leaf(g,t);
  willow(g,t,1062,-5,-68,103,0,.93);
  willow(g,t,1141,20,-53,153,1.2,1.14);
  willow(g,t,1256,48,-64,141,3.8,.97);
  willow(g,t,1369,110,-53,122,4.4,.91);
  willow(g,t,1754,0,-34,103,2,1.13);
  willow(g,t,1873,63,-66,143,3,1.05);
}

const paint=[winter,palace,river];
// Cover the viewport with the same crop in both modes; the illustration is
// drawn only at a fixed scale and never deformed, translated or animated.
export function paintScroll(canvas: HTMLCanvasElement, bitmap: CanvasImageSource, index: number, t: number, position: Point) {
  const g=canvas.getContext('2d',{alpha:false})!,w=canvas.width,h=canvas.height;
  const scale=max(w/W,h/H);
  g.save();g.setTransform(scale,0,0,scale,(w-W*scale)*position[0],(h-H*scale)*position[1]);
  g.drawImage(bitmap,0,0,W,H);
  paint[index](g,t);
  g.restore();
}
