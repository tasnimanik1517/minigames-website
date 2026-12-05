#!/usr/bin/env node
/* Game logos (emblem + wordmark) and the site-wide thumbnail.
 *   art/logos/<slug>-emblem.png, art/logos/<slug>-wordmark.png   (1024px sources, transparent)
 *   public/<slug>/logo.webp (256px emblem), public/<slug>/icon-96.webp
 *   public/og-default.jpg (1200x630), public/og-square.jpg (1200x1200)
 *   review/logos.png (approval sheet)
 * Usage: node tools/logos.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const load = n => { for (const c of [n, '/opt/npm-tools/node_modules/' + n]) { try { return req(c); } catch { /* next */ } } throw new Error('missing ' + n); };
const sharp = load('sharp');
const { chromium } = load('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'art', 'logos');
fs.mkdirSync(OUT, { recursive: true });
const dataUri = (buf, mime = 'image/png') => `data:${mime};base64,${buf.toString('base64')}`;

const BASE_CSS = `*{box-sizing:border-box}html,body{margin:0;background:transparent}body{font-family:Poppins,"DejaVu Sans",sans-serif}.emoji{font-family:"Noto Color Emoji";line-height:1}`;

/* ------------------------------------------------------------ emblems (1024x1024, rounded-square app icons) */
// Snake: a realistic snake forms the letter S on a mossy forest-floor tile, next to an egg.
const snakeEmblem = `<canvas id="c" width="1024" height="1024"></canvas><script>
const c=document.getElementById('c'),x=c.getContext('2d');let seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
function rr(r){x.beginPath();x.roundRect(24,24,976,976,r)}
x.save();rr(230);x.clip();
let g=x.createRadialGradient(470,430,60,512,512,720);g.addColorStop(0,'#7FD15A');g.addColorStop(.55,'#3F9C35');g.addColorStop(1,'#16461C');x.fillStyle=g;x.fillRect(0,0,1024,1024);
for(let i=0;i<3400;i++){const px=R()*1024,py=R()*1024,l=8+R()*22,a=-Math.PI/2+(R()-.5)*1.1;x.globalAlpha=.12+R()*.3;x.strokeStyle=R()<.55?'#24581C':'#B9EC7A';x.lineWidth=2+R()*2.5;x.lineCap='round';x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+Math.cos(a)*l*.5+(R()-.5)*6,py+Math.sin(a)*l*.5,px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke()}
x.globalAlpha=1;
// centre line of the S (cubic beziers), head first
const segs=[[[730,250],[620,120],[290,130],[280,330]],[[280,330],[272,520],[760,470],[756,660]],[[756,660],[748,880],[360,900],[236,780]]];
function bez(s,t){const[a,b,cc,d]=s,u=1-t;return[u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*cc[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*cc[1]+t*t*t*d[1]]}
let raw=[];segs.forEach((s,k)=>{for(let i=k?1:0;i<=120;i++)raw.push(bez(s,i/120))});
// resample evenly, add a gentle slither wave
let pts=[raw[0]];let acc=0;for(let i=1;i<raw.length;i++){const p=pts[pts.length-1],q=raw[i];const d=Math.hypot(q[0]-p[0],q[1]-p[1]);acc+=d;if(acc>=5){pts.push(q);acc=0}}
const N=pts.length;const T=pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(N-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]});
const L=N;function W(i){const u=i/L;let w=92;if(u<.06)w*=.86;w*=.92+.12*Math.sin(Math.PI*Math.min(1,u*1.1));if(u>.78)w*=Math.max(.16,1-(u-.78)/.22*.84);return w}
function outline(scale,shift){x.beginPath();for(let i=0;i<N;i++){const h=W(i)*scale/2,o=shift?W(i)*shift:0;x.lineTo(pts[i][0]-T[i][1]*(h+o),pts[i][1]+T[i][0]*(h+o))}for(let i=N-1;i>=0;i--){const h=W(i)*scale/2,o=shift?W(i)*shift:0;x.lineTo(pts[i][0]+T[i][1]*(h-o),pts[i][1]-T[i][0]*(h-o))}x.closePath()}
x.save();x.translate(14,24);x.fillStyle='rgba(8,30,6,.42)';x.filter='blur(6px)';outline(1);x.fill();x.restore();x.filter='none';
x.fillStyle='#5C0A10';outline(1.08);x.fill();
x.fillStyle='#C1272D';outline(1);x.fill();
x.fillStyle='rgba(40,4,6,.25)';outline(1,.1);x.fill();
// black bands + pale flecks
for(let i=40;i<N-10;i+=17){const p=pts[i],t=T[i],w=W(i);x.save();x.translate(p[0],p[1]);x.rotate(Math.atan2(t[1],t[0]));x.fillStyle='rgba(14,11,9,.94)';x.beginPath();x.ellipse(0,0,22,w*.5,0,0,7);x.fill();x.fillStyle='rgba(255,231,190,.5)';x.beginPath();x.ellipse(38,w*.3,7,w*.08,0,0,7);x.fill();x.beginPath();x.ellipse(38,-w*.3,7,w*.08,0,0,7);x.fill();x.restore()}
[[.78,.12],[.56,.14],[.34,.16]].forEach(b=>{x.fillStyle='rgba(255,206,120,'+b[1]+')';outline(b[0],-.08);x.fill()});
// scales: tiny arcs along the body
x.strokeStyle='rgba(46,6,8,.35)';x.lineWidth=2;for(let i=8;i<N-6;i+=3){const p=pts[i],t=T[i],w=W(i);for(let k=-2;k<=2;k++){const ox=p[0]-t[1]*k*w*.18,oy=p[1]+t[0]*k*w*.18;x.beginPath();x.arc(ox,oy,5,Math.atan2(t[1],t[0])-1.2,Math.atan2(t[1],t[0])+1.2);x.stroke()}}
x.strokeStyle='rgba(255,226,175,.35)';x.lineWidth=5;x.lineCap='round';x.beginPath();for(let i=6;i<N*.82;i++){const w=W(i)*.16;x.lineTo(pts[i][0]+T[i][1]*w,pts[i][1]-T[i][0]*w)}x.stroke();
// head at the start of the line, facing away from the body
const hp=pts[0],ht=T[0],ang=Math.atan2(-ht[1],-ht[0]);x.save();x.translate(hp[0],hp[1]);x.rotate(ang);const s=1.7;
function head(g){x.beginPath();x.moveTo(-40*s,-44*s*g);x.bezierCurveTo(10*s,-64*s*g,58*s,-50*s*g,76*s,-8*s*g);x.quadraticCurveTo(84*s,0,76*s,8*s*g);x.bezierCurveTo(58*s,50*s*g,10*s,64*s*g,-40*s,44*s*g);x.closePath()}
x.strokeStyle='#D21F45';x.lineWidth=7;x.lineCap='round';x.beginPath();x.moveTo(78*s,0);x.lineTo(112*s,0);x.moveTo(110*s,0);x.lineTo(130*s,-12*s);x.moveTo(110*s,0);x.lineTo(130*s,12*s);x.stroke();
x.fillStyle='#101012';head(1.07);x.fill();let hg=x.createRadialGradient(14*s,-18*s,0,10*s,0,80*s);hg.addColorStop(0,'#55555A');hg.addColorStop(1,'#131315');x.fillStyle=hg;head(1);x.fill();
x.strokeStyle='rgba(158,30,38,.8)';x.lineWidth=5;x.beginPath();x.moveTo(-26*s,-15*s);x.quadraticCurveTo(14*s,-25*s,42*s,-15*s);x.moveTo(-26*s,15*s);x.quadraticCurveTo(14*s,25*s,42*s,15*s);x.stroke();
x.fillStyle='rgba(0,0,0,.85)';x.beginPath();x.ellipse(66*s,-9*s,4*s,2.5*s,.3,0,7);x.fill();x.beginPath();x.ellipse(66*s,9*s,4*s,2.5*s,-.3,0,7);x.fill();
[-1,1].forEach(sd=>{const ex=30*s,ey=34*s*sd,er=13*s;x.fillStyle='#050505';x.beginPath();x.arc(ex,ey,er*1.22,0,7);x.fill();let ig=x.createRadialGradient(ex-er*.3,ey-er*.3,0,ex,ey,er);ig.addColorStop(0,'#FFF0A0');ig.addColorStop(.6,'#F2B630');ig.addColorStop(1,'#B9741A');x.fillStyle=ig;x.beginPath();x.arc(ex,ey,er,0,7);x.fill();x.fillStyle='#0B0D08';x.beginPath();x.ellipse(ex+er*.1,ey,er*.22,er*.82,0,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(ex-er*.35,ey-er*.38*sd,er*.22,0,7);x.fill()});
x.restore();
// egg in a straw nest
x.save();x.translate(838,420);x.lineCap='round';for(let i=0;i<14;i++){const a0=R()*6.28;x.strokeStyle=R()<.5?'#A57A3E':'#7A5428';x.lineWidth=7;x.beginPath();x.ellipse(0,52,88,30,0,a0,a0+1+R());x.stroke()}
x.rotate(.28);x.fillStyle='rgba(10,20,5,.3)';x.beginPath();x.ellipse(8,64,62,18,0,0,7);x.fill();
const rx=58,ry=76;let eg=x.createRadialGradient(-24,-34,0,0,0,96);eg.addColorStop(0,'#FFFFFF');eg.addColorStop(.5,'#F3E9D6');eg.addColorStop(1,'#C9B38C');x.fillStyle=eg;
x.beginPath();x.moveTo(0,-ry);x.bezierCurveTo(rx*.62,-ry,rx,-ry*.18,rx,ry*.22);x.bezierCurveTo(rx,ry*.72,rx*.56,ry,0,ry);x.bezierCurveTo(-rx*.56,ry,-rx,ry*.72,-rx,ry*.22);x.bezierCurveTo(-rx,-ry*.18,-rx*.62,-ry,0,-ry);x.fill();
x.fillStyle='rgba(120,82,40,.55)';for(let k=0;k<12;k++){x.beginPath();x.ellipse((R()-.5)*rx*1.3,(R()-.35)*ry*1.2,3+R()*4,2+R()*3,R()*3,0,7);x.fill()}
x.fillStyle='rgba(255,255,255,.75)';x.beginPath();x.ellipse(-22,-34,12,9,-.5,0,7);x.fill();x.restore();
// glossy top light + vignette
g=x.createLinearGradient(0,0,0,560);g.addColorStop(0,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,1024,560);
g=x.createRadialGradient(512,512,380,512,512,760);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,20,0,.5)');x.fillStyle=g;x.fillRect(0,0,1024,1024);
x.restore();
x.lineWidth=10;x.strokeStyle='rgba(255,255,255,.28)';rr(230);x.stroke();
document.documentElement.dataset.ready=1;</script>`;

// Tic Tac Toe: a carved wooden tile with a glossy X and O and an engraved grid.
const pieceDefs = `<linearGradient id="gx" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9A78"/><stop offset=".5" stop-color="#EA4A1F"/><stop offset="1" stop-color="#A82A0A"/></linearGradient>
<linearGradient id="go" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A3C6FF"/><stop offset=".5" stop-color="#3270FF"/><stop offset="1" stop-color="#173FB4"/></linearGradient>
<filter id="wood"><feTurbulence type="fractalNoise" baseFrequency="0.0045 0.07" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 0.32  0 0 0 0 0.16  0 0 0 0 0.04  0 0 0 0.75 -0.05"/></filter>
<filter id="ds" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="10" dy="22" stdDeviation="14" flood-color="#3A1A06" flood-opacity=".5"/></filter>
<linearGradient id="wb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E0AA6C"/><stop offset=".55" stop-color="#B0703A"/><stop offset="1" stop-color="#7E4820"/></linearGradient>
<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="tile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath>`;
const tttEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${pieceDefs}</defs>
<g clip-path="url(#tile)"><rect width="1024" height="1024" fill="url(#wb)"/><rect width="1024" height="1024" filter="url(#wood)"/>
<g stroke-linecap="round" fill="none"><g stroke="#4A2410" stroke-opacity=".55" stroke-width="22"><path d="M380 150V874M644 150V874M150 380H874M150 644H874"/></g><g stroke="#F6D2A2" stroke-opacity=".35" stroke-width="6" transform="translate(5 9)"><path d="M380 150V874M644 150V874M150 380H874M150 644H874"/></g></g>
<g filter="url(#ds)" transform="translate(372 392) rotate(-8)"><g fill="none" stroke-linecap="round"><path d="M-170 -170 170 170M170 -170 -170 170" stroke="#7E1C06" stroke-width="128"/><path d="M-170 -170 170 170M170 -170 -170 170" stroke="url(#gx)" stroke-width="100"/><path d="M-150 -168 -20 -38M150 -168 90 -108" stroke="#fff" stroke-opacity=".6" stroke-width="22"/></g></g>
<g filter="url(#ds)" transform="translate(690 668)"><g fill="none"><circle r="160" stroke="#11308C" stroke-width="122"/><circle r="160" stroke="url(#go)" stroke-width="96"/><path d="M-128 -60 A140 140 0 0 1 -40 -150" stroke="#fff" stroke-opacity=".6" stroke-width="22" stroke-linecap="round"/></g></g>
<g fill="#FFF3C4"><path d="M842 196l14 38 38 14-38 14-14 38-14-38-38-14 38-14Z"/><path d="M196 812l10 26 26 10-26 10-10 26-10-26-26-10 26-10Z" opacity=".85"/></g>
<rect width="1024" height="560" fill="url(#gloss)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Rock Paper Scissors: comic sunburst with sticker hands around a VS starburst.
const rpsEmblem = `<div class="t"><div class="burst"></div><div class="dots"></div>
<div class="h emoji a">✊</div><div class="h emoji b">✋</div><div class="h emoji c">✌️</div>
<svg class="vs" viewBox="-200 -200 400 400"><path d="M0 -190 L46 -88 L160 -120 L100 -20 L190 40 L80 66 L96 180 L0 110 L-96 180 L-80 66 L-190 40 L-100 -20 L-160 -120 L-46 -88Z" fill="#E8481C" stroke="#fff" stroke-width="16" stroke-linejoin="round"/><text x="0" y="44" text-anchor="middle" font-family="Poppins" font-weight="700" font-style="italic" font-size="132" fill="#fff" stroke="#2A1030" stroke-width="12" paint-order="stroke">VS</text></svg>
<div class="gloss"></div></div><style>
.t{position:relative;width:976px;height:976px;margin:24px;border-radius:230px;overflow:hidden;background:#FFB21E;box-shadow:inset 0 0 0 10px rgba(255,255,255,.3)}
.burst{position:absolute;inset:-300px;background:repeating-conic-gradient(from 0deg at 50% 50%,#FFD04A 0deg 10deg,#FF9B1C 10deg 20deg)}
.dots{position:absolute;inset:0;background:radial-gradient(circle,rgba(150,50,0,.25) 5px,transparent 6px) 0 0/30px 30px;-webkit-mask:radial-gradient(70% 70% at 50% 50%,transparent 50%,#000 100%)}
.h{position:absolute;font-size:330px;filter:drop-shadow(12px 0 0 #fff) drop-shadow(-12px 0 0 #fff) drop-shadow(0 12px 0 #fff) drop-shadow(0 -12px 0 #fff) drop-shadow(0 26px 0 rgba(110,40,0,.35))}
.a{left:70px;top:470px;transform:rotate(-16deg)}.b{left:330px;top:60px;transform:rotate(6deg)}.c{left:590px;top:460px;transform:rotate(16deg)}
.vs{position:absolute;left:378px;top:430px;width:230px;height:230px;transform:rotate(-8deg);filter:drop-shadow(0 14px 0 rgba(110,40,0,.35))}
.gloss{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.25),rgba(255,255,255,0) 55%)}</style>`;

// 2048: the rainbow 2048 diamond (drawn with the game's own CSS) on the velvet tray, with a pink spinel 64.
const t48css = fs.readFileSync(path.join(ROOT, 'engines/slide2048/slide2048.css'), 'utf8');
const g2048Emblem = `<style>${t48css}
.e{position:relative;width:976px;height:976px;margin:24px;border-radius:230px;overflow:hidden;
 background:radial-gradient(circle at 18% 22%,rgba(255,255,255,.09) 0 3px,transparent 4px) 0 0/70px 70px,radial-gradient(120% 100% at 30% 15%,#5A3AA0,#2B1B55 60%,#170D30);
 box-shadow:inset 0 0 0 10px rgba(255,214,120,.6),inset 0 0 0 24px #1A1036,inset 0 0 0 28px rgba(255,214,120,.25)}
.e .g{position:absolute;--ts:610px;width:610px;height:610px;left:150px;top:150px;transform:rotate(-7deg);filter:drop-shadow(0 40px 40px rgba(0,0,0,.5))}
.e .g2{position:absolute;--ts:250px;width:250px;height:250px;right:70px;bottom:70px;transform:rotate(12deg);filter:drop-shadow(0 22px 22px rgba(0,0,0,.45))}
.e .t48-face{animation:none!important}.e .t48-face b{font-family:Poppins;font-weight:700}.e .g .t48-face b{font-size:196px}
.e .t48-face.v2048::before{animation:none;background-position:30% 0}
.e .gl{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,0) 50%)}
</style><div class="e"><div class="g"><span class="t48-face v2048 d4"><b>2048</b></span></div><div class="g2"><span class="t48-face v64 d2"><b>64</b></span></div><div class="gl"></div></div>`;

// Block Puzzle: jelly blocks (the game's own CSS) stacked on the candy playmat, one row glowing as it clears.
const bpcss = fs.readFileSync(path.join(ROOT, 'engines/blocks/blocks.css'), 'utf8');
const blockEmblem = `<style>${bpcss}
.e{position:relative;width:976px;height:976px;margin:24px;border-radius:230px;overflow:hidden;
 background:radial-gradient(circle,rgba(255,255,255,.6) 0 7px,transparent 8px) 0 0/76px 76px,linear-gradient(160deg,#FFC2D6,#FFDCC6 55%,#FFC9B0);
 box-shadow:inset 0 0 0 12px rgba(255,255,255,.5)}
.e .gr{position:absolute;left:118px;top:126px;display:grid;grid-template-columns:repeat(3,224px);grid-template-rows:repeat(3,224px);gap:22px;transform:rotate(-6deg)}
.e .bp-blk{border-radius:26%;box-shadow:inset 0 14px 0 rgba(255,255,255,.55),inset 0 -14px 0 rgba(0,0,0,.14),0 14px 0 var(--j3),0 30px 40px -10px rgba(150,40,80,.45)}
.e .glow{box-shadow:inset 0 14px 0 rgba(255,255,255,.55),inset 0 -14px 0 rgba(0,0,0,.14),0 14px 0 var(--j3),0 0 0 10px #fff,0 0 60px 18px rgba(255,214,60,.95)}
.e .st{position:absolute;color:#fff;font:700 120px/1 Poppins;filter:drop-shadow(0 6px 10px rgba(200,60,100,.5))}
</style><div class="e"><div class="gr">
<span class="bp-blk k1" style="grid-area:1/1"></span><span class="bp-blk k1" style="grid-area:1/2"></span>
<span class="bp-blk k1" style="grid-area:2/1"></span><span class="bp-blk k5" style="grid-area:2/2"></span><span class="bp-blk k3" style="grid-area:2/3"></span>
<span class="bp-blk k4 glow" style="grid-area:3/1"></span><span class="bp-blk k5 glow" style="grid-area:3/2"></span><span class="bp-blk k3 glow" style="grid-area:3/3"></span>
</div><span class="st" style="left:770px;top:150px">✦</span><span class="st" style="left:690px;top:300px;font-size:70px">✦</span></div>`;

// Ball Sort: three glass tubes of marbles (the game's own CSS) under water, the middle one finished.
const bscss = fs.readFileSync(path.join(ROOT, 'engines/ballsort/ballsort.css'), 'utf8');
const tubeHtml = (balls, cls = '') => `<span class="bs-tube ${cls}"><span class="bs-glass">${balls.map(c => `<span class="bs-ball c${c}"><i></i></span>`).join('')}</span></span>`;
const ballEmblem = `<style>${bscss}
.e{position:relative;width:976px;height:976px;margin:24px;border-radius:230px;overflow:hidden;--b:150px;
 background:radial-gradient(60% 40% at 50% -6%,rgba(160,240,255,.45),transparent 70%),radial-gradient(circle,rgba(255,255,255,.4) 0 5px,transparent 6px) 0 0/110px 140px,linear-gradient(180deg,#14879F,#0A4F66 60%,#073445);
 box-shadow:inset 0 0 0 12px rgba(200,250,255,.35)}
.e .row{position:absolute;left:0;right:0;top:150px;display:flex;justify-content:center;gap:34px}
.e .bs-glass::before{height:16px;top:-12px;left:-8px;right:-8px}
.e .bs-tube{width:190px}.e .bs-tube.is-done .bs-glass{box-shadow:inset 0 0 0 5px rgba(255,236,140,.95),0 0 60px rgba(255,220,110,.6)}
.e .bs-glass{box-shadow:inset 0 0 0 5px rgba(220,250,255,.6),inset 8px 0 0 rgba(255,255,255,.18),0 26px 40px -20px rgba(0,0,0,.7)}
</style><div class="e"><div class="row">${tubeHtml([7, 1, 3])}${tubeHtml([5, 5, 5, 5], 'is-done')}${tubeHtml([3, 9, 1, 7])}</div></div>`;

// Memory Match: one card face up (a fox), one card back, fanned on the lavender table.
const mmcss = fs.readFileSync(path.join(ROOT, 'engines/memory/memory.css'), 'utf8');
const memoryEmblem = `<style>${mmcss}
.e{position:relative;width:976px;height:976px;margin:24px;border-radius:230px;overflow:hidden;--cw:400px;--back1:#9D7BFF;--back2:#E879C6;--back-ink:rgba(255,255,255,.5);
 background:radial-gradient(circle,rgba(139,92,246,.13) 0 5px,transparent 6px) 0 0/64px 64px,radial-gradient(120% 90% at 50% 0%,#fff,#EFE5FF 60%,#E2D3FF);box-shadow:inset 0 0 0 12px rgba(255,255,255,.7)}
.e .mm-card{position:absolute;top:210px;width:400px}
.e .c1{left:110px;transform:rotate(-12deg)}.e .c2{left:470px;top:250px;transform:rotate(10deg)}
.e .mm-inner{transition:none;box-shadow:0 34px 50px -24px rgba(60,30,120,.55)}
.e .mm-pic{font-size:250px}
.e .mm-face{box-shadow:inset 0 0 0 12px #fff,inset 0 0 0 18px #FFC93C}
.e .mm-back{box-shadow:inset 0 0 0 12px rgba(255,255,255,.85)}
</style><div class="e"><span class="mm-card c1"><span class="mm-inner"><span class="mm-back"></span></span></span>
<span class="mm-card c2 is-up"><span class="mm-inner"><span class="mm-back"></span><span class="mm-face" style="--tint:#FFE9DC"><span class="mm-pic">🦊</span></span></span></span></div>`;

// Fruit Merge: drawn by the game itself (emblem mode), so the fruit match the ones in play.
const fruitEmblem = `<div id="game"></div><script>window.GAME_OPTIONS={emblem:true}</script><script>${fs.readFileSync(path.join(ROOT, 'sdk/mg.js'), 'utf8')}
${fs.readFileSync(path.join(ROOT, 'engines/fruitmerge/fruitmerge.js'), 'utf8')}</script>`;

// Endless Craft: an alembic glowing in the middle of the chalk circle, with fire, water and a sparkle.
const craftCircle = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' fill='none' stroke='#FFD68C' stroke-linejoin='round'><g stroke-opacity='.42' stroke-width='1.3'><circle cx='100' cy='100' r='90'/><circle cx='100' cy='100' r='83' stroke-dasharray='2 4' stroke-width='.9'/><path d='M41.3 41.3H158.7V158.7H41.3Z'/><path d='M100 41.3 158.7 158.7H41.3Z'/><circle cx='100' cy='122.4' r='36.3'/></g><g stroke-opacity='.75' stroke-width='2'><path d='M100 3 107 15H93Z'/><path d='M190 107 197 95H183Z M184 101H196'/><path d='M100 197 107 185H93Z'/><path d='M10 93 17 105H3Z M4 99H16'/></g></svg>`);
const craftEmblem = `<style>
.al{position:absolute;left:24px;top:24px;width:976px;height:976px;border-radius:230px;overflow:hidden;
 background:radial-gradient(62% 58% at 50% 50%,#6C46D8 0%,#3D2683 56%,#231650 100%);box-shadow:inset 0 0 0 12px rgba(255,255,255,.12)}
.al .ring{position:absolute;inset:58px;background:url("data:image/svg+xml,${craftCircle}") center/contain no-repeat}
.al .glow{position:absolute;left:488px;top:520px;width:640px;height:640px;margin:-320px 0 0 -320px;border-radius:50%;background:radial-gradient(circle,rgba(255,206,110,.62),rgba(255,206,110,0) 66%)}
.al .flask{position:absolute;left:488px;top:500px;font-size:470px;transform:translate(-50%,-50%);filter:drop-shadow(0 26px 30px rgba(20,8,50,.55))}
.al .fire{position:absolute;left:128px;top:610px;font-size:210px;transform:rotate(-12deg);filter:drop-shadow(0 16px 18px rgba(20,8,50,.5))}
.al .drop{position:absolute;left:700px;top:130px;font-size:180px;transform:rotate(12deg);filter:drop-shadow(0 16px 18px rgba(20,8,50,.5))}
.al .spark{position:absolute;left:150px;top:150px;font-size:140px}
</style><div class="al"><div class="ring"></div><div class="glow"></div><span class="emoji flask">⚗️</span><span class="emoji fire">🔥</span><span class="emoji drop">💧</span><span class="emoji spark">✨</span></div>`;

// Typing Speed Test: three chunky keycaps spelling WPM over a space bar, with speed streaks and a lightning bolt.
const typingEmblem = `<style>
.ty{position:absolute;left:24px;top:24px;width:976px;height:976px;border-radius:230px;overflow:hidden;
 background:radial-gradient(circle,rgba(255,255,255,.2) 3px,transparent 4px) 0 0/44px 44px,linear-gradient(150deg,#FF78B4 0%,#FF8F7A 50%,#FFC062 100%);box-shadow:inset 0 0 0 12px rgba(255,255,255,.22)}
.ty .k{position:absolute;top:330px;width:270px;height:270px;border-radius:58px;display:grid;place-items:center;font:700 168px/1 Poppins,sans-serif;color:#3A2F55;
 background:linear-gradient(180deg,var(--c),var(--c2));box-shadow:0 26px 0 var(--d),0 48px 50px -12px rgba(120,30,60,.45),inset 0 6px 0 rgba(255,255,255,.7)}
.ty .k1{left:58px;--c:#FFF0A6;--c2:#FFD95A;--d:#D8B23C;transform:rotate(-8deg)}
.ty .k2{left:353px;top:292px;--c:#CCF5BA;--c2:#9BE384;--d:#6FB85A;transform:rotate(2deg)}
.ty .k3{left:648px;--c:#C2DEFF;--c2:#8DC0FF;--d:#5E92D6;transform:rotate(9deg)}
.ty .sp{position:absolute;left:178px;top:700px;width:620px;height:86px;border-radius:30px;background:linear-gradient(180deg,#fff,#F2E9FA);box-shadow:0 18px 0 #D9C8EA,0 36px 40px -10px rgba(120,30,60,.4)}
.ty .bolt{position:absolute;left:716px;top:92px;font-size:196px;transform:rotate(14deg);filter:drop-shadow(0 14px 16px rgba(120,30,60,.35))}
.ty .ln{position:absolute;height:24px;border-radius:12px;background:rgba(255,255,255,.78)}
</style><div class="ty"><span class="ln" style="left:96px;top:150px;width:300px"></span><span class="ln" style="left:190px;top:208px;width:200px"></span><span class="ln" style="left:70px;top:266px;width:150px"></span>
<span class="k k1">W</span><span class="k k2">P</span><span class="k k3">M</span><span class="sp"></span><span class="emoji bolt">⚡</span></div>`;

// Reaction Time Test: a big glossy green button with a lightning bolt and a finger about to press it.
const reactionEmblem = `<style>
.rx{position:absolute;left:24px;top:24px;width:976px;height:976px;border-radius:230px;overflow:hidden;background:radial-gradient(70% 70% at 50% 40%,#9B7DFF 0%,#6A4BFF 55%,#4325C9 100%);box-shadow:inset 0 0 0 12px rgba(255,255,255,.15)}
.rx .ring{position:absolute;left:470px;top:430px;border-radius:50%;border:10px solid rgba(255,255,255,.18);transform:translate(-50%,-50%)}
.rx .btn{position:absolute;left:470px;top:430px;width:520px;height:520px;border-radius:50%;transform:translate(-50%,-50%);background:radial-gradient(circle at 38% 30%,#A6FFC6 0%,#2FE07A 40%,#0E9F4C 100%);box-shadow:0 30px 0 #0B7A3A,0 60px 70px -10px rgba(20,10,80,.55),inset 0 -14px 30px rgba(0,60,20,.35)}
.rx .bolt{position:absolute;left:470px;top:430px;transform:translate(-50%,-52%);font-size:290px;filter:drop-shadow(0 10px 0 rgba(0,90,30,.45))}
.rx .hand{position:absolute;left:600px;top:560px;font-size:300px;transform:rotate(-28deg);filter:drop-shadow(0 18px 20px rgba(20,10,80,.45))}
</style><div class="rx"><span class="ring" style="width:700px;height:700px"></span><span class="ring" style="width:880px;height:880px;opacity:.55"></span><span class="btn"></span><span class="emoji bolt">⚡</span><span class="emoji hand">👆</span></div>`;

// Perfect Circle: a glowing green orbit around a small blue planet, with the moon on it.
const circleStars = (() => { let seed = 5, out = ''; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const s = 3 + r() * 7; out += `<i class="st" style="left:${(r() * 940).toFixed(0)}px;top:${(r() * 940).toFixed(0)}px;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;opacity:${(0.35 + r() * 0.65).toFixed(2)}"></i>`; } return out; })();
const circleEmblem = `<style>
.pc{position:absolute;left:24px;top:24px;width:976px;height:976px;border-radius:230px;overflow:hidden;background:radial-gradient(60% 60% at 22% 18%,rgba(122,60,255,.5),rgba(122,60,255,0) 70%),radial-gradient(60% 60% at 85% 88%,rgba(20,184,200,.4),rgba(20,184,200,0) 70%),linear-gradient(180deg,#1C1550,#0B0922);box-shadow:inset 0 0 0 12px rgba(255,255,255,.1)}
.pc .st{position:absolute;border-radius:50%;background:#fff}
.pc .orbit{position:absolute;left:488px;top:500px;width:680px;height:660px;margin:-330px 0 0 -340px;border-radius:50%;border:34px solid #52F2B6;box-shadow:0 0 50px 12px rgba(77,240,176,.6),inset 0 0 50px 12px rgba(77,240,176,.45);transform:rotate(-12deg)}
.pc .planet{position:absolute;left:488px;top:500px;width:250px;height:250px;margin:-125px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#C4F8FF,#58A6FF 45%,#3B2FA8);box-shadow:0 0 100px 34px rgba(120,170,255,.45)}
.pc .moon{position:absolute;left:668px;top:150px;width:128px;height:128px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#FFFCEB,#DCCB92);box-shadow:0 0 44px 10px rgba(255,240,200,.55)}
</style><div class="pc">${circleStars}<div class="orbit"></div><div class="planet"></div><div class="moon"></div></div>`;

// Stack: a little rainbow tower of rounded blocks, one more block swinging in above it.
// Breakout: a wall of bright bricks, a glowing ball smashing through it, and the neon paddle below.
const breakoutEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="bk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241A4A"/><stop offset=".6" stop-color="#3A2A7A"/><stop offset="1" stop-color="#1C1550"/></linearGradient>
<linearGradient id="bgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="btile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#btile)"><rect width="1024" height="1024" fill="url(#bk)"/>
<g fill="#fff" opacity=".5"><circle cx="150" cy="180" r="4"/><circle cx="860" cy="140" r="5"/><circle cx="940" cy="430" r="4"/><circle cx="90" cy="480" r="5"/><circle cx="700" cy="90" r="4"/><circle cx="330" cy="110" r="4"/></g>
<g stroke="rgba(0,0,0,.25)" stroke-width="4">
<g fill="#E8481C"><rect x="152" y="180" width="180" height="74" rx="12"/><rect x="348" y="180" width="180" height="74" rx="12"/><rect x="544" y="180" width="180" height="74" rx="12"/><rect x="740" y="180" width="132" height="74" rx="12"/></g>
<g fill="#FF9F1C"><rect x="152" y="270" width="180" height="74" rx="12"/><rect x="348" y="270" width="180" height="74" rx="12"/><rect x="544" y="270" width="180" height="74" rx="12"/><rect x="740" y="270" width="132" height="74" rx="12"/></g>
<g fill="#FFD93D"><rect x="152" y="360" width="180" height="74" rx="12"/><rect x="348" y="360" width="180" height="74" rx="12"/><rect x="740" y="360" width="132" height="74" rx="12"/></g>
<g fill="#6BCB3D"><rect x="152" y="450" width="180" height="74" rx="12"/><rect x="348" y="450" width="180" height="74" rx="12"/><rect x="544" y="450" width="180" height="74" rx="12"/></g>
<g fill="#4EC0CA"><rect x="152" y="540" width="180" height="74" rx="12"/><rect x="348" y="540" width="180" height="74" rx="12"/><rect x="544" y="540" width="180" height="74" rx="12"/><rect x="740" y="540" width="132" height="74" rx="12"/></g>
</g>
<g fill="#fff" opacity=".35"><rect x="162" y="186" width="160" height="10" rx="5"/><rect x="358" y="186" width="160" height="10" rx="5"/><rect x="554" y="186" width="160" height="10" rx="5"/><rect x="162" y="276" width="160" height="10" rx="5"/><rect x="358" y="276" width="160" height="10" rx="5"/><rect x="554" y="276" width="160" height="10" rx="5"/></g>
<circle cx="640" cy="470" r="14" fill="#FFE066" opacity=".35"/><circle cx="628" cy="500" r="18" fill="#FFE066" opacity=".5"/><circle cx="612" cy="534" r="26" fill="#FFE066" opacity=".7"/>
<circle cx="592" cy="576" r="38" fill="#FFE066" stroke="#FF9F1C" stroke-width="6"/>
<circle cx="580" cy="562" r="10" fill="#fff"/>
<g><rect x="372" y="820" width="280" height="44" rx="22" fill="#FFC22E"/><rect x="372" y="820" width="280" height="44" rx="22" fill="none" stroke="#FF9F1C" stroke-width="4"/><rect x="388" y="828" width="248" height="12" rx="6" fill="#fff" opacity=".55"/></g>
<g fill="#FFC22E"><path d="M150 780l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 700l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#bgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

const stackEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE3F1"/><stop offset=".55" stop-color="#DCEBFF"/><stop offset="1" stop-color="#C8F0E8"/></linearGradient>
<linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="stile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#stile)"><rect width="1024" height="1024" fill="url(#sk)"/>
<circle cx="820" cy="150" r="62" fill="#FFF3A0"/><circle cx="820" cy="150" r="86" fill="#FFF3A0" opacity=".35"/>
<g fill="#fff" opacity=".92"><ellipse cx="240" cy="180" rx="86" ry="30"/><ellipse cx="180" cy="192" rx="52" ry="20"/><ellipse cx="300" cy="192" rx="56" ry="22"/></g>
<rect x="0" y="880" width="1024" height="144" fill="#B7E3A8"/><rect x="0" y="880" width="1024" height="12" fill="#8ED081"/>
<g stroke="rgba(0,0,0,.18)" stroke-width="4">
<g fill="#FF5C8A"><rect x="302" y="786" width="420" height="94" rx="14"/></g>
<g fill="#FF9F1C"><rect x="312" y="692" width="400" height="94" rx="14"/></g>
<g fill="#FFD93D"><rect x="322" y="598" width="380" height="94" rx="14"/></g>
<g fill="#6BCB3D"><rect x="332" y="504" width="360" height="94" rx="14"/></g>
<g fill="#4EC0CA"><rect x="342" y="410" width="340" height="94" rx="14"/></g>
<g fill="#7C5CFF"><rect x="352" y="316" width="320" height="94" rx="14"/></g>
<g fill="#FF6B9D"><rect x="352" y="222" width="320" height="94" rx="14"/></g>
</g>
<g fill="#fff" opacity=".35"><rect x="316" y="792" width="392" height="12" rx="6"/><rect x="326" y="698" width="372" height="12" rx="6"/><rect x="336" y="604" width="352" height="12" rx="6"/><rect x="346" y="510" width="332" height="12" rx="6"/><rect x="356" y="416" width="312" height="12" rx="6"/><rect x="366" y="322" width="292" height="12" rx="6"/><rect x="366" y="228" width="292" height="12" rx="6"/></g>
<g stroke="rgba(0,0,0,.2)" stroke-width="4" stroke-dasharray="10 12"><line x1="512" y1="222" x2="512" y2="150"/></g>
<g fill="#FFC22E" stroke="rgba(0,0,0,.18)" stroke-width="4"><rect x="372" y="106" width="300" height="64" rx="12"/></g>
<g fill="#fff" opacity=".4"><rect x="384" y="112" width="276" height="10" rx="5"/></g>
<g fill="#FFC22E"><path d="M150 780l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 820l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#sg)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

const whackEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<radialGradient id="wg" cx=".35" cy=".25" r="1.1"><stop offset="0" stop-color="#93CC5E"/><stop offset=".6" stop-color="#5E9438"/><stop offset="1" stop-color="#3E6B21"/></radialGradient>
<radialGradient id="wm" cx=".5" cy=".28" r=".95"><stop offset="0" stop-color="#B98A5C"/><stop offset=".58" stop-color="#96683C"/><stop offset="1" stop-color="#755026"/></radialGradient>
<radialGradient id="wp" cx=".5" cy=".42" r=".8"><stop offset="0" stop-color="#120B06"/><stop offset=".55" stop-color="#120B06"/><stop offset=".8" stop-color="#33200F"/><stop offset="1" stop-color="#54351B"/></radialGradient>
<linearGradient id="wgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="wtile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#wtile)"><rect width="1024" height="1024" fill="url(#wg)"/>
<g fill="#fff" opacity=".16"><circle cx="150" cy="180" r="7"/><circle cx="860" cy="140" r="9"/><circle cx="940" cy="430" r="6"/><circle cx="90" cy="480" r="8"/><circle cx="700" cy="90" r="6"/><circle cx="330" cy="110" r="6"/></g>
<ellipse cx="238" cy="742" rx="158" ry="58" fill="#8A5F38"/><ellipse cx="238" cy="730" rx="140" ry="50" fill="url(#wp)"/>
<ellipse cx="786" cy="742" rx="158" ry="58" fill="#8A5F38"/><ellipse cx="786" cy="730" rx="140" ry="50" fill="url(#wp)"/>
<ellipse cx="512" cy="772" rx="216" ry="76" fill="#8A5F38"/><ellipse cx="512" cy="758" rx="196" ry="66" fill="url(#wp)"/>
<g><circle cx="384" cy="392" r="52" fill="#755026"/><circle cx="640" cy="392" r="52" fill="#755026"/>
<ellipse cx="512" cy="590" rx="196" ry="224" fill="url(#wm)"/>
<circle cx="446" cy="528" r="21" fill="#17100B"/><circle cx="578" cy="528" r="21" fill="#17100B"/>
<circle cx="453" cy="520" r="7" fill="#fff"/><circle cx="585" cy="520" r="7" fill="#fff"/>
<ellipse cx="512" cy="592" rx="50" ry="31" fill="#E88CA0"/><ellipse cx="496" cy="580" rx="17" ry="10" fill="#F6B8C4"/>
<rect x="494" y="632" width="36" height="40" rx="7" fill="#FFFDF5"/></g>
<ellipse cx="512" cy="776" rx="220" ry="74" fill="#7C4F2A"/><ellipse cx="512" cy="762" rx="196" ry="58" fill="#96683C" opacity=".65"/>
<g fill="#FFC22E"><path d="M186 300l13 34 34 13-34 13-13 34-13-34-34-13 34-13Z"/><path d="M842 268l10 26 26 10-26 10-10 26-10-26-26-10 26-10Z"/></g>
<rect width="1024" height="560" fill="url(#wgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Flappy Bird: the little yellow bird threading the gap between two green pipes under a bright sky.
const flappyEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="fs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4EC0CA"/><stop offset=".7" stop-color="#7ED8DE"/><stop offset="1" stop-color="#C8F0E8"/></linearGradient>
<linearGradient id="fp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8ED94A"/><stop offset=".18" stop-color="#74BF2E"/><stop offset=".55" stop-color="#5DAE1E"/><stop offset="1" stop-color="#4A8A16"/></linearGradient>
<radialGradient id="fb" cx=".4" cy=".32" r=".9"><stop offset="0" stop-color="#FFE066"/><stop offset="1" stop-color="#F5B81D"/></radialGradient>
<linearGradient id="fgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="ftile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#ftile)"><rect width="1024" height="1024" fill="url(#fs)"/>
<circle cx="820" cy="150" r="62" fill="#FFF3A0"/><circle cx="820" cy="150" r="86" fill="#FFF3A0" opacity=".35"/>
<g fill="#fff" opacity=".92"><ellipse cx="240" cy="180" rx="86" ry="30"/><ellipse cx="180" cy="192" rx="52" ry="20"/><ellipse cx="300" cy="192" rx="56" ry="22"/><ellipse cx="760" cy="330" rx="70" ry="24"/><ellipse cx="710" cy="340" rx="44" ry="17"/><ellipse cx="812" cy="340" rx="46" ry="18"/></g>
<path d="M0 700 Q160 620 330 700 Q480 760 640 700 Q820 640 1024 700 L1024 1024 L0 1024 Z" fill="#8ED081"/>
<path d="M0 760 Q200 700 380 760 Q560 810 760 760 Q900 730 1024 760 L1024 1024 L0 1024 Z" fill="#6DBF6B"/>
<g stroke="#3E7A12" stroke-width="6"><rect x="596" y="24" width="190" height="330" fill="url(#fp)"/><rect x="580" y="300" width="222" height="66" rx="8" fill="url(#fp)"/><rect x="596" y="670" width="190" height="330" fill="url(#fp)"/><rect x="580" y="634" width="222" height="66" rx="8" fill="url(#fp)"/></g>
<g fill="#fff" opacity=".28"><rect x="612" y="40" width="18" height="300"/><rect x="612" y="686" width="18" height="300"/><rect x="596" y="312" width="18" height="42"/><rect x="596" y="646" width="18" height="42"/></g>
<g fill="#000" opacity=".12"><rect x="762" y="40" width="12" height="300"/><rect x="762" y="686" width="12" height="300"/></g>
<g transform="translate(430 500) rotate(-8)">
<path d="M-58 -6 L-96 -20 L-92 4 L-98 18 L-56 10 Z" fill="#F08A1D"/>
<ellipse cx="0" cy="0" rx="86" ry="72" fill="url(#fb)" stroke="#C77F0A" stroke-width="7"/>
<ellipse cx="8" cy="30" rx="52" ry="32" fill="#FFF3C4"/>
<ellipse cx="-18" cy="8" rx="52" ry="30" fill="#F08A1D" stroke="#C77F0A" stroke-width="5" transform="rotate(-24)"/>
<circle cx="34" cy="-28" r="30" fill="#fff"/><circle cx="42" cy="-28" r="15" fill="#17100B"/><circle cx="47" cy="-33" r="5" fill="#fff"/>
<path d="M62 -14 L128 2 L62 20 Z" fill="#FF6A2B"/><path d="M62 18 L110 20 L62 34 Z" fill="#E8481C"/>
</g>
<g fill="#FFC22E"><path d="M150 780l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 820l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#fgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Doodle Jump: a green doodler bouncing up a bright sky past green, blue and brown platforms.
const doodleEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="djsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5FB4F0"/><stop offset=".55" stop-color="#8ED0FA"/><stop offset="1" stop-color="#C9ECFF"/></linearGradient>
<linearGradient id="djgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="djbody" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#8FE388"/><stop offset=".6" stop-color="#3FAE5A"/><stop offset="1" stop-color="#2B8A44"/></radialGradient>
<clipPath id="djtile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#djtile)"><rect width="1024" height="1024" fill="url(#djsky)"/>
<circle cx="830" cy="150" r="62" fill="#FFD93D"/><circle cx="830" cy="150" r="86" fill="#FFD93D" opacity=".3"/>
<g fill="#fff" opacity=".92"><ellipse cx="180" cy="220" rx="90" ry="34"/><ellipse cx="240" cy="200" rx="70" ry="30"/><ellipse cx="820" cy="420" rx="100" ry="36"/><ellipse cx="880" cy="398" rx="76" ry="30"/><ellipse cx="150" cy="620" rx="80" ry="30"/><ellipse cx="200" cy="602" rx="60" ry="26"/></g>
<g stroke-linecap="round" fill="none"><path d="M120 690h4M880 240h4" stroke="#fff" stroke-width="6" stroke-dasharray="2 14" opacity=".7"/></g>
<g><rect x="120" y="800" width="300" height="34" rx="17" fill="#2B8A44"/><rect x="120" y="794" width="300" height="34" rx="17" fill="#3FAE5A"/><rect x="132" y="798" width="276" height="10" rx="5" fill="#fff" opacity=".45"/></g>
<g><rect x="620" y="640" width="260" height="34" rx="17" fill="#2F5FD0"/><rect x="620" y="634" width="260" height="34" rx="17" fill="#4F86FF"/><rect x="632" y="638" width="236" height="10" rx="5" fill="#fff" opacity=".45"/></g>
<g><rect x="180" y="470" width="240" height="34" rx="17" fill="#8A5A2E"/><rect x="180" y="464" width="240" height="34" rx="17" fill="#B07A45"/><path d="M260 470l14 22M330 470l-10 22" stroke="#5A3214" stroke-width="6" stroke-linecap="round"/></g>
<g stroke="#FF9F1C" stroke-width="10" stroke-linecap="round" fill="none"><path d="M690 634l24 -14 -24 -14 24 -14"/></g><rect x="672" y="566" width="56" height="16" rx="8" fill="#E8481C"/>
<g transform="translate(512 380)"><ellipse cx="0" cy="118" rx="86" ry="14" fill="#000" opacity=".15"/>
<circle r="98" fill="url(#djbody)"/><circle r="98" fill="none" stroke="#14522A" stroke-opacity=".5" stroke-width="6"/>
<ellipse cx="-38" cy="92" rx="26" ry="12" fill="#2B8A44"/><ellipse cx="38" cy="92" rx="26" ry="12" fill="#2B8A44"/>
<circle cx="-34" cy="-28" r="30" fill="#fff"/><circle cx="34" cy="-28" r="30" fill="#fff"/>
<circle cx="-26" cy="-28" r="15" fill="#171A2B"/><circle cx="42" cy="-28" r="15" fill="#171A2B"/>
<circle cx="-31" cy="-33" r="5" fill="#fff"/><circle cx="37" cy="-33" r="5" fill="#fff"/>
<path d="M-28 34 Q0 56 28 34" stroke="#14522A" stroke-width="8" stroke-linecap="round" fill="none"/></g>
<g fill="#FFC22E"><path d="M150 300l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 820l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#djgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Fruit Slice: a watermelon split in two, juice flying, and the blade swoosh across.
const fruitSliceEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="fsk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB21E"/><stop offset=".55" stop-color="#FF8A1F"/><stop offset="1" stop-color="#E8481C"/></linearGradient>
<linearGradient id="fsgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="fstile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#fstile)"><rect width="1024" height="1024" fill="url(#fsk)"/>
<g fill="#fff" opacity=".28"><circle cx="150" cy="180" r="10"/><circle cx="880" cy="140" r="12"/><circle cx="920" cy="420" r="8"/><circle cx="90" cy="520" r="9"/><circle cx="700" cy="90" r="8"/></g>
<g transform="translate(512 470) rotate(-18)">
<g transform="translate(-150 -40)"><path d="M0 -150 A150 150 0 0 1 0 150 L0 118 A118 118 0 0 0 0 -118 Z" fill="#2FA84F"/><path d="M0 -138 A138 138 0 0 1 0 138 L0 112 A112 112 0 0 0 0 -112 Z" fill="#FFF3D6"/><path d="M0 -112 A112 112 0 0 1 0 112 Z" fill="#FF5A6E"/>
<g fill="#2B1A12"><ellipse cx="18" cy="-58" rx="7" ry="11"/><ellipse cx="34" cy="6" rx="7" ry="11"/><ellipse cx="10" cy="62" rx="7" ry="11"/><ellipse cx="48" cy="-28" rx="6" ry="10"/></g>
<ellipse cx="-30" cy="-70" rx="26" ry="12" fill="#fff" opacity=".3" transform="rotate(-30)"/></g>
<g transform="translate(150 40) scale(-1 1)"><path d="M0 -150 A150 150 0 0 1 0 150 L0 118 A118 118 0 0 0 0 -118 Z" fill="#2FA84F"/><path d="M0 -138 A138 138 0 0 1 0 138 L0 112 A112 112 0 0 0 0 -112 Z" fill="#FFF3D6"/><path d="M0 -112 A112 112 0 0 1 0 112 Z" fill="#FF5A6E"/>
<g fill="#2B1A12"><ellipse cx="18" cy="-58" rx="7" ry="11"/><ellipse cx="34" cy="6" rx="7" ry="11"/><ellipse cx="10" cy="62" rx="7" ry="11"/></g></g>
</g>
<g transform="translate(512 470) rotate(-18)"><path d="M-330 40 Q0 -60 330 -40" stroke="#fff" stroke-width="22" stroke-linecap="round" fill="none" opacity=".95"/><path d="M-330 40 Q0 -60 330 -40" stroke="#FFE9A8" stroke-width="8" stroke-linecap="round" fill="none"/></g>
<g><circle cx="210" cy="780" r="86" fill="#FF8A1F"/><ellipse cx="182" cy="752" rx="22" ry="12" fill="#fff" opacity=".35" transform="rotate(-30)"/><path d="M210 700 L216 676" stroke="#7A4A21" stroke-width="8" stroke-linecap="round"/><ellipse cx="232" cy="684" rx="20" ry="10" fill="#3FAE5A" transform="rotate(-30)"/></g>
<g><circle cx="820" cy="760" r="72" fill="#FFD93D"/><ellipse cx="798" cy="736" rx="18" ry="10" fill="#fff" opacity=".4" transform="rotate(-30)"/><circle cx="886" cy="760" r="8" fill="#E8B800"/><circle cx="754" cy="760" r="8" fill="#E8B800"/></g>
<g fill="#FF5A6E"><circle cx="330" cy="180" r="10"/><circle cx="690" cy="230" r="12"/><circle cx="620" cy="330" r="8"/><circle cx="180" cy="420" r="9"/></g>
<g fill="#FFC22E"><path d="M150 300l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 560l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#fsgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Connect Four: a blue board with a red diagonal four in a row, yellow discs stacked below.
const connectFourEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<radialGradient id="cfb" cx=".5" cy=".3" r="1"><stop offset="0" stop-color="#5C9BFF"/><stop offset=".6" stop-color="#2F6BFF"/><stop offset="1" stop-color="#1D4ED8"/></radialGradient>
<radialGradient id="cfr" cx=".38" cy=".3" r=".95"><stop offset="0" stop-color="#FF9A78"/><stop offset=".5" stop-color="#EA4A1F"/><stop offset="1" stop-color="#B02C0B"/></radialGradient>
<radialGradient id="cfy" cx=".38" cy=".3" r=".95"><stop offset="0" stop-color="#FFE9A8"/><stop offset=".5" stop-color="#FFC22E"/><stop offset="1" stop-color="#D99A00"/></radialGradient>
<linearGradient id="cfgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="cftile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath>
<pattern id="cfholes" width="120.6" height="116.7" patternUnits="userSpaceOnUse" patternTransform="translate(90 180)"><circle cx="60.3" cy="58.3" r="46" fill="#0B2A7A"/><circle cx="60.3" cy="58.3" r="46" fill="none" stroke="#0A2566" stroke-width="4"/></pattern></defs>
<g clip-path="url(#cftile)"><rect width="1024" height="1024" fill="url(#cfb)"/>
<g fill="#fff" opacity=".2"><circle cx="150" cy="110" r="8"/><circle cx="880" cy="90" r="10"/><circle cx="940" cy="470" r="7"/><circle cx="80" cy="500" r="8"/></g>
<rect x="90" y="180" width="844" height="700" rx="56" fill="#2563EB"/>
<rect x="90" y="180" width="844" height="700" rx="56" fill="url(#cfholes)"/>
<g><circle cx="271" cy="822" r="47" fill="url(#cfy)"/><circle cx="391" cy="822" r="47" fill="url(#cfy)"/><circle cx="512" cy="822" r="47" fill="url(#cfy)"/><circle cx="633" cy="822" r="47" fill="url(#cfy)"/><circle cx="753" cy="822" r="47" fill="url(#cfy)"/><circle cx="874" cy="822" r="47" fill="url(#cfy)"/><circle cx="391" cy="705" r="47" fill="url(#cfy)"/><circle cx="512" cy="705" r="47" fill="url(#cfy)"/><circle cx="633" cy="705" r="47" fill="url(#cfy)"/><circle cx="512" cy="588" r="47" fill="url(#cfy)"/>
<ellipse cx="256" cy="806" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="376" cy="806" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="497" cy="806" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="618" cy="806" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="738" cy="806" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="859" cy="806" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="376" cy="689" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="497" cy="689" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="618" cy="689" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/><ellipse cx="497" cy="572" rx="15" ry="8" fill="#fff" opacity=".5" transform="rotate(-24)"/></g>
<g><circle cx="150" cy="822" r="47" fill="url(#cfr)"/><circle cx="271" cy="705" r="47" fill="url(#cfr)"/><circle cx="391" cy="588" r="47" fill="url(#cfr)"/><circle cx="512" cy="472" r="47" fill="url(#cfr)"/>
<ellipse cx="135" cy="806" rx="15" ry="8" fill="#fff" opacity=".55" transform="rotate(-24)"/><ellipse cx="256" cy="689" rx="15" ry="8" fill="#fff" opacity=".55" transform="rotate(-24)"/><ellipse cx="376" cy="572" rx="15" ry="8" fill="#fff" opacity=".55" transform="rotate(-24)"/><ellipse cx="497" cy="456" rx="15" ry="8" fill="#fff" opacity=".55" transform="rotate(-24)"/>
<circle cx="150" cy="822" r="54" fill="none" stroke="#fff" stroke-width="6" opacity=".9"/><circle cx="271" cy="705" r="54" fill="none" stroke="#fff" stroke-width="6" opacity=".9"/><circle cx="391" cy="588" r="54" fill="none" stroke="#fff" stroke-width="6" opacity=".9"/><circle cx="512" cy="472" r="54" fill="none" stroke="#fff" stroke-width="6" opacity=".9"/></g>
<g fill="#FFC22E"><path d="M150 300l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 560l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#cfgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Space Invaders: pixel invaders in pink, green and cyan over deep space, the green cannon firing up.
const spaceInvadersEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<radialGradient id="ivb" cx=".5" cy=".3" r="1.1"><stop offset="0" stop-color="#2A2060"/><stop offset=".6" stop-color="#1B1440"/><stop offset="1" stop-color="#0B1026"/></radialGradient>
<linearGradient id="ivgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="ivtile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#ivtile)"><rect width="1024" height="1024" fill="url(#ivb)"/>
<g fill="#fff"><circle cx="120" cy="130" r="6"/><circle cx="240" cy="90" r="4"/><circle cx="360" cy="160" r="5"/><circle cx="700" cy="100" r="6"/><circle cx="820" cy="180" r="4"/><circle cx="920" cy="330" r="5"/><circle cx="90" cy="420" r="4"/><circle cx="180" cy="560" r="5"/><circle cx="860" cy="600" r="4"/><circle cx="940" cy="760" r="6"/><circle cx="120" cy="820" r="4"/><circle cx="640" cy="90" r="4"/></g>
<g fill="#FF5A8A"><path d="M210 200h20v10H210Z M200 210h40v10H200Z M190 220h60v10H190Z M180 230h20v10H180Z M210 230h20v10H210Z M240 230h20v10H240Z M180 240h80v10H180Z M200 250h10v10H200Z M230 250h10v10H230Z M190 260h10v10H190Z M210 260h20v10H210Z M240 260h10v10H240Z M180 270h10v10H180Z M200 270h10v10H200Z M230 270h10v10H230Z M250 270h10v10H250Z"/></g>
<g fill="#4EC0CA"><path d="M780 200h40v10H780Z M750 210h100v10H750Z M740 220h120v10H740Z M740 230h30v10H740Z M790 230h20v10H790Z M830 230h30v10H830Z M740 240h120v10H740Z M770 250h20v10H770Z M810 250h20v10H810Z M760 260h20v10H760Z M790 260h20v10H790Z M820 260h20v10H820Z M740 270h20v10H740Z M840 270h20v10H840Z"/></g>
<g fill="#5CE65C"><path d="M463 380h14v14H463Z M547 380h14v14H547Z M477 394h14v14H477Z M533 394h14v14H533Z M463 408h98v14H463Z M449 422h28v14H449Z M491 422h42v14H491Z M547 422h28v14H547Z M435 436h154v14H435Z M435 450h14v14H435Z M463 450h98v14H463Z M575 450h14v14H575Z M449 464h14v14H449Z M477 464h14v14H477Z M533 464h14v14H533Z M561 464h14v14H561Z M477 478h28v14H477Z M533 478h28v14H533Z"/></g>
<g><rect x="508" y="560" width="8" height="252" fill="#FFE066"/><rect x="500" y="560" width="24" height="252" fill="#FFE066" opacity=".25"/></g>
<g fill="#7CFF6B"><rect x="462" y="860" width="100" height="34" rx="6"/><rect x="492" y="836" width="40" height="28"/><rect x="506" y="812" width="12" height="28"/></g>
<g fill="#E8FFD8"><rect x="497" y="846" width="30" height="10"/></g>
<rect x="60" y="910" width="904" height="4" fill="#1FA84F"/>
<g fill="#FFC22E"><path d="M150 640l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 700l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#ivgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Simon Says: the four glowing pads of the 1978 toy on a dark purple tile.
const simonEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<radialGradient id="smb" cx=".5" cy=".3" r="1.1"><stop offset="0" stop-color="#2E2360"/><stop offset=".6" stop-color="#241B47"/><stop offset="1" stop-color="#17112E"/></radialGradient>
<linearGradient id="smgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="smg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4ADE80"/><stop offset="1" stop-color="#16A34A"/></linearGradient>
<linearGradient id="smr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F87171"/><stop offset="1" stop-color="#DC2626"/></linearGradient>
<linearGradient id="smy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FDE047"/><stop offset="1" stop-color="#EAB308"/></linearGradient>
<linearGradient id="smu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60A5FA"/><stop offset="1" stop-color="#2563EB"/></linearGradient>
<clipPath id="smtile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#smtile)"><rect width="1024" height="1024" fill="url(#smb)"/>
<g fill="#fff" opacity=".5"><circle cx="120" cy="130" r="5"/><circle cx="900" cy="120" r="4"/><circle cx="930" cy="820" r="5"/><circle cx="110" cy="860" r="4"/></g>
<path d="M470 140 L350 140 Q140 140 140 350 L140 470 L470 470 Z" fill="url(#smg)"/>
<path d="M554 140 L674 140 Q884 140 884 350 L884 470 L554 470 Z" fill="url(#smr)"/>
<path d="M140 554 L140 674 Q140 884 350 884 L470 884 L470 554 Z" fill="url(#smy)"/>
<path d="M554 554 L884 554 L884 674 Q884 884 674 884 L554 884 Z" fill="url(#smu)"/>
<g opacity=".35" fill="#fff"><ellipse cx="300" cy="260" rx="90" ry="40" transform="rotate(-38 300 260)"/><ellipse cx="730" cy="260" rx="90" ry="40" transform="rotate(-38 730 260)"/><ellipse cx="300" cy="700" rx="90" ry="40" transform="rotate(-38 300 700)"/><ellipse cx="730" cy="700" rx="90" ry="40" transform="rotate(-38 730 700)"/></g>
<circle cx="512" cy="512" r="96" fill="#17112E" stroke="rgba(255,255,255,.25)" stroke-width="6"/>
<text x="512" y="548" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="96" fill="#fff">♪</text>
<rect width="1024" height="560" fill="url(#smgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Bubble Shooter: a glossy cluster of bubbles over a bright sky, one bubble flying in.
const bubbleEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<radialGradient id="bbbg" cx=".5" cy=".25" r="1.1"><stop offset="0" stop-color="#BFE3FF"/><stop offset=".6" stop-color="#7FB8F0"/><stop offset="1" stop-color="#4A90D9"/></radialGradient>
<radialGradient id="bbr" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#FCA5A5"/><stop offset=".55" stop-color="#EF4444"/><stop offset="1" stop-color="#991B1B"/></radialGradient>
<radialGradient id="bbb" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#93C5FD"/><stop offset=".55" stop-color="#3B82F6"/><stop offset="1" stop-color="#1E40AF"/></radialGradient>
<radialGradient id="bbg" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#86EFAC"/><stop offset=".55" stop-color="#22C55E"/><stop offset="1" stop-color="#166534"/></radialGradient>
<radialGradient id="bby" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#FDE047"/><stop offset=".55" stop-color="#EAB308"/><stop offset="1" stop-color="#854D0E"/></radialGradient>
<radialGradient id="bbp" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#D8B4FE"/><stop offset=".55" stop-color="#A855F7"/><stop offset="1" stop-color="#6B21A8"/></radialGradient>
<linearGradient id="bbgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="bbtile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#bbtile)"><rect width="1024" height="1024" fill="url(#bbbg)"/>
<g fill="#fff" opacity=".65"><ellipse cx="180" cy="180" rx="120" ry="34"/><ellipse cx="850" cy="150" rx="130" ry="36"/><ellipse cx="820" cy="880" rx="140" ry="34"/></g>
<g stroke="rgba(255,255,255,.4)" stroke-width="3"><circle cx="260" cy="300" r="80" fill="url(#bbr)"/><circle cx="420" cy="300" r="80" fill="url(#bbb)"/><circle cx="580" cy="300" r="80" fill="url(#bbg)"/><circle cx="740" cy="300" r="80" fill="url(#bby)"/><circle cx="340" cy="440" r="80" fill="url(#bbp)"/><circle cx="500" cy="440" r="80" fill="url(#bbr)"/><circle cx="660" cy="440" r="80" fill="url(#bbb)"/></g>
<g fill="rgba(255,255,255,.85)"><ellipse cx="232" cy="272" rx="22" ry="12" transform="rotate(-35 232 272)"/><ellipse cx="392" cy="272" rx="22" ry="12" transform="rotate(-35 392 272)"/><ellipse cx="552" cy="272" rx="22" ry="12" transform="rotate(-35 552 272)"/><ellipse cx="712" cy="272" rx="22" ry="12" transform="rotate(-35 712 272)"/><ellipse cx="312" cy="412" rx="22" ry="12" transform="rotate(-35 312 412)"/><ellipse cx="472" cy="412" rx="22" ry="12" transform="rotate(-35 472 412)"/><ellipse cx="632" cy="412" rx="22" ry="12" transform="rotate(-35 632 412)"/></g>
<g fill="#171A2B" opacity=".55"><circle cx="500" cy="640" r="10"/><circle cx="500" cy="690" r="10"/><circle cx="500" cy="740" r="10"/></g>
<circle cx="500" cy="590" r="62" fill="url(#bbg)" stroke="rgba(255,255,255,.4)" stroke-width="3"/>
<ellipse cx="478" cy="568" rx="17" ry="10" fill="rgba(255,255,255,.85)" transform="rotate(-35 478 568)"/>
<g><rect x="472" y="800" width="56" height="110" rx="14" fill="#3A3350" transform="rotate(8 500 855)"/><circle cx="500" cy="880" r="86" fill="#241F38"/><circle cx="500" cy="880" r="86" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="5"/><circle cx="500" cy="880" r="52" fill="#5B5470"/></g>
<rect width="1024" height="560" fill="url(#bbgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Tetris: the seven tetrominoes stacked in a well on a deep purple tile, a T piece falling in.
const tetrisEmblem = (() => {
  const C = ['#22D3EE', '#FACC15', '#C084FC', '#4ADE80', '#F87171', '#60A5FA', '#FB923C'];
  const STACK = [
    [0, 5, 1, 2, 3, -1, 6, 0, 1, 5],
    [4, 3, -1, 0, 5, 2, 1, 4, 3, 6],
    [1, 2, 4, 3, 6, 0, 5, 1, 2, 4],
    [5, 0, 3, 1, 4, 2, 6, 5, 0, 3],
    [3, 6, 2, 4, 0, 1, 5, 3, 6, 2],
    [2, 4, 5, 3, 6, 0, 1, 2, 4, 5],
  ];
  const cells = STACK.map((row, r) => row.map((ci, c) => ci < 0 ? '' :
    `<rect x="${312 + c * 40}" y="${740 + r * 40}" width="40" height="40" rx="7" fill="${C[ci]}" stroke="rgba(0,0,0,.28)" stroke-width="2"/><rect x="${316 + c * 40}" y="${744 + r * 40}" width="32" height="9" rx="4" fill="#fff" opacity=".35"/>`).join('')).join('');
  return `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<radialGradient id="ttb" cx=".5" cy=".25" r="1.1"><stop offset="0" stop-color="#3B2A7A"/><stop offset=".6" stop-color="#241B47"/><stop offset="1" stop-color="#17112E"/></radialGradient>
<linearGradient id="ttgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="tttile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#tttile)"><rect width="1024" height="1024" fill="url(#ttb)"/>
<g fill="#fff"><circle cx="120" cy="130" r="6"/><circle cx="240" cy="90" r="4"/><circle cx="880" cy="120" r="5"/><circle cx="920" cy="330" r="4"/><circle cx="90" cy="420" r="5"/><circle cx="860" cy="600" r="4"/><circle cx="130" cy="860" r="5"/></g>
<rect x="300" y="168" width="424" height="824" rx="18" fill="#0E0A24" stroke="rgba(255,255,255,.22)" stroke-width="4"/>
<g stroke="rgba(255,255,255,.06)" stroke-width="1">${Array.from({ length: 9 }, (_, i) => `<path d="M${352 + i * 40} 168 V992"/>`).join('')}${Array.from({ length: 19 }, (_, i) => `<path d="M300 ${208 + i * 40} H724"/>`).join('')}</g>
${cells}
<g><rect x="472" y="56" width="40" height="40" rx="7" fill="#C084FC" stroke="rgba(0,0,0,.28)" stroke-width="2"/><rect x="512" y="56" width="40" height="40" rx="7" fill="#C084FC" stroke="rgba(0,0,0,.28)" stroke-width="2"/><rect x="552" y="56" width="40" height="40" rx="7" fill="#C084FC" stroke="rgba(0,0,0,.28)" stroke-width="2"/><rect x="512" y="96" width="40" height="40" rx="7" fill="#C084FC" stroke="rgba(0,0,0,.28)" stroke-width="2"/>
<rect x="476" y="60" width="32" height="9" rx="4" fill="#fff" opacity=".35"/><rect x="516" y="60" width="32" height="9" rx="4" fill="#fff" opacity=".35"/><rect x="556" y="60" width="32" height="9" rx="4" fill="#fff" opacity=".35"/><rect x="516" y="100" width="32" height="9" rx="4" fill="#fff" opacity=".35"/></g>
<g fill="#FFC22E"><path d="M150 640l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 700l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#ttgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;
})();

// Dino Runner: a green dino leaping over cacti in a sunny desert, a purple bird overhead.
const dinoEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="dnsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7DD3FC"/><stop offset=".55" stop-color="#BAE6FD"/><stop offset=".78" stop-color="#FEF3C7"/><stop offset="1" stop-color="#FDE68A"/></linearGradient>
<linearGradient id="dngl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="dntile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#dntile)"><rect width="1024" height="1024" fill="url(#dnsky)"/>
<circle cx="820" cy="150" r="62" fill="#FDE047"/><circle cx="820" cy="150" r="86" fill="#FDE047" opacity=".35"/>
<g fill="#fff" opacity=".92"><ellipse cx="180" cy="180" rx="90" ry="30"/><ellipse cx="240" cy="196" rx="60" ry="22"/><ellipse cx="700" cy="300" rx="80" ry="26"/><ellipse cx="760" cy="316" rx="56" ry="20"/></g>
<path d="M0 700 Q160 620 330 700 Q480 760 640 700 Q820 640 1024 700 L1024 1024 L0 1024 Z" fill="#FCD34D"/>
<path d="M0 760 Q200 700 380 760 Q560 810 760 760 Q900 730 1024 760 L1024 1024 L0 1024 Z" fill="#F59E0B"/>
<g fill="#B45309"><rect x="120" y="830" width="60" height="8" rx="4"/><rect x="420" y="880" width="60" height="8" rx="4"/><rect x="760" y="840" width="60" height="8" rx="4"/><circle cx="250" cy="920" r="7"/><circle cx="600" cy="940" r="7"/><circle cx="880" cy="910" r="6"/></g>
<g transform="translate(512 470) rotate(-6)">
<path d="M-40 30 L-110 6 L-36 12 Z" fill="#2F9E44"/>
<rect x="-58" y="52" width="20" height="30" rx="6" fill="#1E7A34"/>
<rect x="18" y="56" width="20" height="26" rx="6" fill="#1E7A34"/>
<rect x="0" y="8" width="120" height="66" rx="24" fill="#37B24D"/>
<rect x="14" y="46" width="66" height="22" rx="11" fill="#8CE99A"/>
<rect x="76" y="-44" width="30" height="64" rx="14" fill="#37B24D"/>
<rect x="76" y="-48" width="66" height="42" rx="20" fill="#37B24D"/>
<path d="M116 -16 Q128 -8 116 -2" stroke="#1E7A34" stroke-width="4" stroke-linecap="round" fill="none"/>
<circle cx="106" cy="-32" r="10" fill="#fff"/><circle cx="110" cy="-32" r="5" fill="#171A2B"/>
<path d="M20 10 L30 -6 L40 10 Z M48 10 L58 -6 L68 10 Z M76 10 L86 -6 L96 10 Z" fill="#2F9E44"/>
</g>
<g fill="#2F9E44" stroke="#1E7A34" stroke-width="5">
<rect x="640" y="640" width="34" height="130" rx="14"/><rect x="622" y="676" width="20" height="44" rx="10"/><rect x="622" y="676" width="46" height="20" rx="10"/>
<rect x="700" y="690" width="28" height="80" rx="12"/><rect x="716" y="716" width="16" height="34" rx="8"/><rect x="716" y="716" width="36" height="16" rx="8"/>
</g>
<g fill="#2F9E44" stroke="#1E7A34" stroke-width="5">
<rect x="230" y="690" width="30" height="80" rx="12"/><rect x="214" y="716" width="16" height="34" rx="8"/><rect x="214" y="716" width="38" height="16" rx="8"/>
</g>
<g transform="translate(700 330)">
<path d="M0 14 Q16 -8 34 10 Q20 18 0 14 Z" fill="#8B5CF6"/>
<path d="M10 18 Q26 40 44 20 Q28 22 10 18 Z" fill="#8B5CF6"/>
<ellipse cx="26" cy="14" rx="26" ry="11" fill="#7C3AED"/>
<circle cx="50" cy="10" r="9" fill="#7C3AED"/>
<path d="M58 8 L68 11 L58 14 Z" fill="#F59E0B"/>
<circle cx="51" cy="8" r="2.6" fill="#fff"/><circle cx="52" cy="8" r="1.3" fill="#171A2B"/>
</g>
<g fill="#FFC22E"><path d="M150 300l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 560l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#dngl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Crossy Road: the chicken mid-hop over a road, a car passing and a river below.
const crossyEmblem = `<div class="t"><div class="grass"></div><div class="road"></div><div class="dashes"></div><div class="river"></div>
<div class="h emoji car">🚗</div><div class="h emoji chicken">🐔</div><div class="h emoji coin">🪙</div><div class="h emoji log">🪵</div>
<div class="gloss"></div></div><style>
.t{position:relative;width:976px;height:976px;margin:24px;border-radius:230px;overflow:hidden;box-shadow:inset 0 0 0 10px rgba(255,255,255,.3)}
.grass{position:absolute;left:0;right:0;top:0;height:330px;background:linear-gradient(180deg,#8ED45E,#6DB544)}
.road{position:absolute;left:0;right:0;top:330px;height:320px;background:#5A5F6B}
.dashes{position:absolute;left:0;right:0;top:478px;height:14px;background:repeating-linear-gradient(90deg,#FFD75A 0 90px,transparent 90px 180px)}
.river{position:absolute;left:0;right:0;top:650px;height:326px;background:linear-gradient(180deg,#3FA7D6,#2B8FC0)}
.h{position:absolute;line-height:1}
.chicken{left:300px;top:280px;font-size:360px;filter:drop-shadow(0 24px 0 rgba(0,0,0,.3))}
.car{left:80px;top:360px;font-size:230px;filter:drop-shadow(0 18px 0 rgba(0,0,0,.3))}
.coin{left:760px;top:120px;font-size:150px;filter:drop-shadow(0 12px 0 rgba(0,0,0,.25))}
.log{left:620px;top:720px;font-size:200px;filter:drop-shadow(0 16px 0 rgba(0,0,0,.25))}
.gloss{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 55%)}</style>`;

// Gem Match: six jewel shapes on the velvet tray, three red diamonds lined up and glowing.
const gemEmblem = `<style>
.e{position:relative;width:976px;height:976px;margin:24px;border-radius:230px;overflow:hidden;
 background:radial-gradient(120% 100% at 30% 15%,#6D4BD8,#3D2589 70%,#2A185F);
 box-shadow:inset 0 0 0 10px rgba(255,255,255,.3)}
.g{position:absolute;width:220px;height:220px}
.g::after{content:"";position:absolute;left:18%;top:12%;width:34%;height:24%;border-radius:50%;background:rgba(255,255,255,.55);transform:rotate(-18deg)}
.d{clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);background:linear-gradient(135deg,#FF7A45,#E8481C 60%,#B9350F)}
.c{clip-path:circle(50%);background:linear-gradient(135deg,#FFD75A,#FF8A1F 60%,#E06A00)}
.t{clip-path:polygon(50% 0,100% 100%,0 100%);background:linear-gradient(135deg,#FFF3B0,#FFC22E 60%,#D99E00)}
.s{clip-path:inset(6% round 18%);background:linear-gradient(135deg,#7FE3A8,#1FB86E 60%,#0E7A46)}
.h{clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);background:linear-gradient(135deg,#7FB3FF,#2F6BFF 60%,#173FB4)}
.o{clip-path:polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%);background:linear-gradient(135deg,#D3A8FF,#8B5CFF 60%,#5B21B6)}
.r1{left:120px;top:150px}.r2{left:380px;top:150px}.r3{left:640px;top:150px}
.m1{left:120px;top:410px;filter:drop-shadow(0 0 26px rgba(255,80,40,.9))}
.m2{left:380px;top:410px;filter:drop-shadow(0 0 26px rgba(255,80,40,.9))}
.m3{left:640px;top:410px;filter:drop-shadow(0 0 26px rgba(255,80,40,.9))}
.b1{left:120px;top:670px}.b2{left:380px;top:670px}.b3{left:640px;top:670px}
.gl{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.18),rgba(255,255,255,0) 50%)}
</style><div class="e"><div class="g d r1"></div><div class="g c r2"></div><div class="g t r3"></div>
<div class="g d m1"></div><div class="g d m2"></div><div class="g d m3"></div>
<div class="g s b1"></div><div class="g h b2"></div><div class="g o b3"></div><div class="gl"></div></div>`;

// Pinball: a neon table at night — glowing dome rails, three bright bumpers,
// orange flippers at the bottom and a silver ball on its way up.
const pinballEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="pbsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A1650"/><stop offset=".55" stop-color="#3D1E73"/><stop offset="1" stop-color="#160B33"/></linearGradient>
<radialGradient id="pbb1" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#FF4D8D"/><stop offset="1" stop-color="#8A1040"/></radialGradient>
<radialGradient id="pbb2" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#FFC22E"/><stop offset="1" stop-color="#B97A00"/></radialGradient>
<radialGradient id="pbb3" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#22D3EE"/><stop offset="1" stop-color="#0B5C73"/></radialGradient>
<radialGradient id="pbball" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#E8E8F0"/><stop offset="1" stop-color="#8A8AA8"/></radialGradient>
<linearGradient id="pbflip" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE066"/><stop offset=".5" stop-color="#FF9F1C"/><stop offset="1" stop-color="#E8481C"/></linearGradient>
<linearGradient id="pbgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="pbtile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#pbtile)"><rect width="1024" height="1024" fill="url(#pbsky)"/>
<g fill="#fff" opacity=".5"><circle cx="90" cy="120" r="3"/><circle cx="180" cy="80" r="2.5"/><circle cx="700" cy="90" r="3"/><circle cx="880" cy="160" r="2.5"/><circle cx="120" cy="300" r="2.5"/><circle cx="920" cy="330" r="3"/></g>
<text x="512" y="180" text-anchor="middle" font-family="Poppins" font-weight="900" font-size="72" letter-spacing="6" fill="#fff" opacity=".25">PINBALL</text>
<g fill="none" stroke="#22D3EE" stroke-width="12" stroke-linecap="round" opacity=".95" filter="drop-shadow(0 0 14px rgba(34,211,238,.9))">
<path d="M140 900 L140 420 A372 372 0 0 1 884 420 L884 900"/></g>
<g><circle cx="330" cy="330" r="86" fill="url(#pbb1)"/><circle cx="330" cy="330" r="86" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="6"/><text x="330" y="352" text-anchor="middle" font-family="Poppins" font-weight="900" font-size="42" fill="#fff">100</text></g>
<g><circle cx="694" cy="330" r="86" fill="url(#pbb2)"/><circle cx="694" cy="330" r="86" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="6"/><text x="694" y="352" text-anchor="middle" font-family="Poppins" font-weight="900" font-size="42" fill="#fff">100</text></g>
<g><circle cx="512" cy="520" r="86" fill="url(#pbb3)"/><circle cx="512" cy="520" r="86" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="6"/><text x="512" y="542" text-anchor="middle" font-family="Poppins" font-weight="900" font-size="42" fill="#fff">100</text></g>
<g fill="#FF6A3D"><path d="M196 640 L330 622 L330 760 Z"/><path d="M828 640 L694 622 L694 760 Z"/></g>
<g><g transform="rotate(28 330 830)"><rect x="330" y="812" width="210" height="38" rx="19" fill="url(#pbflip)"/></g>
<g transform="rotate(-28 694 830)"><rect x="484" y="812" width="210" height="38" rx="19" fill="url(#pbflip)"/></g>
<circle cx="330" cy="830" r="24" fill="#3A2A7A"/><circle cx="694" cy="830" r="24" fill="#3A2A7A"/></g>
<g><circle cx="560" cy="650" r="12" fill="#FFE066" opacity=".55"/><circle cx="575" cy="690" r="15" fill="#FFE066" opacity=".4"/><circle cx="592" cy="735" r="20" fill="#FFE066" opacity=".3"/>
<circle cx="612" cy="782" r="34" fill="url(#pbball)" stroke="#fff" stroke-opacity=".6" stroke-width="4"/></g>
<g fill="#FFC22E"><path d="M150 880l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 880l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#pbgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Pong: a neon table at night — amber player paddle below, blue CPU paddle above, ball mid-rally.
const pongEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="pgtab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B2A5E"/><stop offset=".55" stop-color="#131A3D"/><stop offset="1" stop-color="#0B1026"/></linearGradient>
<linearGradient id="pggl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="pgclip"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#pgclip)"><rect width="1024" height="1024" fill="url(#pgtab)"/>
<text x="512" y="170" text-anchor="middle" font-family="Poppins" font-weight="900" font-size="54" letter-spacing="6" fill="#fff" opacity=".22">PING PONG</text>
<g fill="#fff" opacity=".14" font-family="Poppins" font-weight="900" font-size="200" text-anchor="middle"><text x="512" y="400">2</text><text x="512" y="740">4</text></g>
<g stroke="#fff" stroke-opacity=".5" stroke-width="10" stroke-dasharray="26 22"><line x1="60" y1="512" x2="964" y2="512"/></g>
<g><rect x="300" y="180" width="424" height="52" rx="26" fill="#38BDF8" filter="drop-shadow(0 0 18px rgba(56,189,248,.8))"/></g>
<g><rect x="180" y="790" width="424" height="52" rx="26" fill="#FFC22E" filter="drop-shadow(0 0 18px rgba(255,194,46,.8))"/></g>
<g fill="#FFE066"><circle cx="640" cy="600" r="14" opacity=".35"/><circle cx="610" cy="640" r="18" opacity=".5"/><circle cx="580" cy="680" r="24" opacity=".7"/></g>
<circle cx="548" cy="724" r="34" fill="#fff" stroke="#FFE066" stroke-width="6" filter="drop-shadow(0 0 22px rgba(255,255,255,.9))"/>
<g fill="#FFC22E"><path d="M150 880l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 880l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#pggl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Hangman: a wooden gallows and the word taking shape — some letters found, some still hidden.
const hangmanEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="hmsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF8E7"/><stop offset="1" stop-color="#FFE9BE"/></linearGradient>
<linearGradient id="hmgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="hmclip"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#hmclip)"><rect width="1024" height="1024" fill="url(#hmsky)"/>
<g stroke="#8A5F38" stroke-width="26" stroke-linecap="round"><line x1="220" y1="560" x2="560" y2="560"/><line x1="280" y1="560" x2="280" y2="120"/><line x1="280" y1="120" x2="560" y2="120"/></g>
<line x1="560" y1="120" x2="560" y2="180" stroke="#C9A86A" stroke-width="10" stroke-linecap="round"/>
<g stroke="#2A2118" stroke-width="12" stroke-linecap="round" fill="none"><circle cx="560" cy="235" r="55" fill="#FFFDF5"/><line x1="560" y1="290" x2="560" y2="420"/><line x1="560" y1="330" x2="490" y2="380"/><line x1="560" y1="420" x2="500" y2="500"/></g>
<g fill="#2A2118"><circle cx="540" cy="225" r="7"/><circle cx="580" cy="225" r="7"/><path d="M540 258 Q560 272 580 258" stroke="#2A2118" stroke-width="7" fill="none" stroke-linecap="round"/></g>
<g font-family="Poppins" font-weight="900" font-size="110" text-anchor="middle">
<g><rect x="92" y="640" width="110" height="130" rx="14" fill="#6AAA64"/><text x="147" y="740" fill="#fff">H</text></g>
<g><rect x="222" y="640" width="110" height="130" rx="14" fill="#fff" stroke="#2A2118" stroke-width="6"/><text x="277" y="740" fill="#2A2118" opacity=".25">?</text></g>
<g><rect x="352" y="640" width="110" height="130" rx="14" fill="#6AAA64"/><text x="407" y="740" fill="#fff">N</text></g>
<g><rect x="482" y="640" width="110" height="130" rx="14" fill="#6AAA64"/><text x="537" y="740" fill="#fff">G</text></g>
<g><rect x="612" y="640" width="110" height="130" rx="14" fill="#fff" stroke="#2A2118" stroke-width="6"/><text x="667" y="740" fill="#2A2118" opacity=".25">?</text></g>
<g><rect x="742" y="640" width="110" height="130" rx="14" fill="#6AAA64"/><text x="797" y="740" fill="#fff">N</text></g></g>
<g fill="#FFC22E"><path d="M150 880l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 880l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#hmgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

// Word Guess: letter tiles in green, yellow and grey spelling out GUESS.
const wordleEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="wdsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EDF5E9"/><stop offset="1" stop-color="#CDE6C8"/></linearGradient>
<linearGradient id="wdgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="wdtile"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#wdtile)"><rect width="1024" height="1024" fill="url(#wdsky)"/>
<g font-family="Poppins" font-weight="900" font-size="120" text-anchor="middle">
<g><rect x="112" y="330" width="150" height="150" rx="14" fill="#3FA34D"/><text x="187" y="440" fill="#fff">G</text></g>
<g><rect x="282" y="330" width="150" height="150" rx="14" fill="#E5A823"/><text x="357" y="440" fill="#fff">U</text></g>
<g><rect x="452" y="330" width="150" height="150" rx="14" fill="#6B7280"/><text x="527" y="440" fill="#fff">E</text></g>
<g><rect x="622" y="330" width="150" height="150" rx="14" fill="#3FA34D"/><text x="697" y="440" fill="#fff">S</text></g>
<g><rect x="792" y="330" width="150" height="150" rx="14" fill="#E5A823"/><text x="867" y="440" fill="#fff">S</text></g></g>
<g font-family="Poppins" font-weight="900" font-size="92" text-anchor="middle" opacity=".9">
<g><rect x="202" y="520" width="120" height="120" rx="12" fill="#3FA34D"/><text x="262" y="602" fill="#fff">E</text></g>
<g><rect x="342" y="520" width="120" height="120" rx="12" fill="#fff" stroke="#D3D6DA" stroke-width="5"/><text x="402" y="602" fill="#1A1A2E">A</text></g>
<g><rect x="482" y="520" width="120" height="120" rx="12" fill="#E5A823"/><text x="542" y="602" fill="#fff">R</text></g>
<g><rect x="622" y="520" width="120" height="120" rx="12" fill="#fff" stroke="#D3D6DA" stroke-width="5"/><text x="682" y="602" fill="#1A1A2E">T</text></g>
<g><rect x="762" y="520" width="120" height="120" rx="12" fill="#6B7280"/><text x="822" y="602" fill="#fff">H</text></g></g>
<g font-family="Poppins" font-weight="900" font-size="64" text-anchor="middle" opacity=".55">
<g><rect x="292" y="690" width="88" height="88" rx="10" fill="#fff" stroke="#D3D6DA" stroke-width="4"/><text x="336" y="750" fill="#1A1A2E">S</text></g>
<g><rect x="398" y="690" width="88" height="88" rx="10" fill="#fff" stroke="#D3D6DA" stroke-width="4"/><text x="442" y="750" fill="#1A1A2E">T</text></g>
<g><rect x="504" y="690" width="88" height="88" rx="10" fill="#fff" stroke="#D3D6DA" stroke-width="4"/><text x="548" y="750" fill="#1A1A2E">A</text></g>
<g><rect x="610" y="690" width="88" height="88" rx="10" fill="#fff" stroke="#D3D6DA" stroke-width="4"/><text x="654" y="750" fill="#1A1A2E">Y</text></g></g>
<g fill="#3FA34D"><path d="M150 880l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z"/><path d="M880 880l9 24 24 9-24 9-9 24-9-24-24-9 24-9Z"/></g>
<rect width="1024" height="560" fill="url(#wdgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;


// Ludo: four coloured quarters meeting at a home star, glossy tokens and a dice mid-roll.
const ludoEmblem = `<svg width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="ldgl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="ldtr" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FF8A7E"/><stop offset="1" stop-color="#A8261B"/></radialGradient>
<radialGradient id="ldtg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#6FE39C"/><stop offset="1" stop-color="#13733A"/></radialGradient>
<radialGradient id="ldty" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFE08A"/><stop offset="1" stop-color="#B9820A"/></radialGradient>
<radialGradient id="ldtb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8CB8FF"/><stop offset="1" stop-color="#1B4FA8"/></radialGradient>
<clipPath id="ldclip"><rect x="24" y="24" width="976" height="976" rx="230"/></clipPath></defs>
<g clip-path="url(#ldclip)">
<rect x="0" y="0" width="512" height="512" fill="#E5483B"/><rect x="512" y="0" width="512" height="512" fill="#21A35A"/>
<rect x="512" y="512" width="512" height="512" fill="#F0B21A"/><rect x="0" y="512" width="512" height="512" fill="#2F7BEA"/>
<g fill="#fff"><rect x="380" y="0" width="264" height="1024"/><rect x="0" y="380" width="1024" height="264"/></g>
<g stroke="#D5DAE3" stroke-width="5"><path d="M468 0v1024M556 0v1024M0 468h1024M0 556h1024"/></g>
<polygon points="380,380 380,644 512,512" fill="#E5483B"/><polygon points="380,380 644,380 512,512" fill="#21A35A"/>
<polygon points="644,380 644,644 512,512" fill="#F0B21A"/><polygon points="380,644 644,644 512,512" fill="#2F7BEA"/>
<g stroke="#fff" stroke-width="16"><circle cx="190" cy="190" r="70" fill="url(#ldtr)"/><circle cx="834" cy="190" r="70" fill="url(#ldtg)"/><circle cx="190" cy="834" r="70" fill="url(#ldtb)"/></g>
<g transform="translate(790 790) rotate(14)"><rect x="-150" y="-150" width="300" height="300" rx="62" fill="#fff" stroke="#1E2433" stroke-opacity=".12" stroke-width="10" filter="drop-shadow(0 22px 24px rgba(0,0,0,.4))"/>
<g fill="#1E2433"><circle cx="-80" cy="-80" r="30"/><circle cx="80" cy="-80" r="30"/><circle cx="-80" cy="0" r="30"/><circle cx="80" cy="0" r="30"/><circle cx="-80" cy="80" r="30"/><circle cx="80" cy="80" r="30"/></g></g>
<rect width="1024" height="520" fill="url(#ldgl)"/></g>
<rect x="24" y="24" width="976" height="976" rx="230" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10"/></svg>`;

/* ------------------------------------------------------------ wordmarks (title lettering per game) */
function wordmark({ text, fill, outline, depth, size = 210, italic = false, tilt = 0, letters, lines }) {
  if (lines) { // stacked title: several centred lines, same treatment
    const ys = lines.map((_, i) => 210 + i * size * 0.98 - (lines.length - 1) * size * 0.3);
    const lay = (y, t) => Array.from({ length: 12 }, (_, i) => `<text class="w" x="512" y="${y + i * 1.6}" fill="${depth}" stroke="${depth}">${t}</text>`).join('');
    return `<svg width="1024" height="420" viewBox="0 0 1024 420"><defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1">${fill.map((c, i) => `<stop offset="${i / (fill.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>
<filter id="sh" x="-20%" y="-30%" width="140%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="10" flood-color="#000" flood-opacity=".28"/></filter></defs>
<style>.w{font-family:Poppins;font-weight:700;font-size:${size}px;text-anchor:middle;letter-spacing:-3px;stroke-width:30px;stroke-linejoin:round;paint-order:stroke;${italic ? 'font-style:italic;' : ''}}</style>
<g transform="rotate(${tilt} 512 210)" filter="url(#sh)">${lines.map((t, i) => lay(ys[i], t) + `<text class="w" x="512" y="${ys[i]}" fill="url(#f)" stroke="${outline}">${t}</text><text class="w" x="512" y="${ys[i]}" fill="none" stroke="#fff" stroke-opacity=".35" style="stroke-width:4px" transform="translate(-3 -4)">${t}</text>`).join('')}</g></svg>`;
  }
  const layers = Array.from({ length: 12 }, (_, i) => `<text class="w" x="512" y="${300 + i * 1.6}" fill="${depth}" stroke="${depth}">${text}</text>`).join('');
  const body = letters
    ? letters.map((l, i) => `<tspan fill="${l[1]}">${l[0]}</tspan>`).join('')
    : text;
  return `<svg width="1024" height="420" viewBox="0 0 1024 420"><defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1">${fill.map((c, i) => `<stop offset="${i / (fill.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>
<filter id="sh" x="-20%" y="-30%" width="140%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="10" flood-color="#000" flood-opacity=".28"/></filter></defs>
<style>.w{font-family:Poppins;font-weight:700;font-size:${size}px;text-anchor:middle;letter-spacing:-4px;stroke-width:34px;stroke-linejoin:round;paint-order:stroke;${italic ? 'font-style:italic;' : ''}}</style>
<g transform="rotate(${tilt} 512 240)" filter="url(#sh)">${layers}
<text class="w" x="512" y="300" fill="${letters ? '#fff' : 'url(#f)'}" stroke="${outline}">${body}</text>
<text class="w" x="512" y="300" fill="none" stroke="#fff" stroke-opacity=".35" style="stroke-width:5px" transform="translate(-3 -5)">${text}</text></g></svg>`;
}
const wordmarks = {
  'snake': wordmark({ text: 'Snake', fill: ['#FFC9B0', '#E23A2E', '#7E0E16'], outline: '#2A0508', depth: '#180305', tilt: -4 }),
  'tic-tac-toe': wordmark({ text: 'Tic Tac Toe', size: 168, fill: ['#fff', '#fff'], outline: '#3A1D08', depth: '#2A1405', letters: [['Tic ', '#FF6A3D'], ['Tac ', '#4F86FF'], ['Toe', '#FFC93A']] }),
  'tic-tac-toe-4x4-4-in-a-row': wordmark({ text: 'Tic Tac Toe 4×4', size: 108, fill: ['#fff', '#fff'], outline: '#3A1D08', depth: '#2A1405', letters: [['Tic ', '#FF6A3D'], ['Tac ', '#4F86FF'], ['Toe ', '#FFC93A'], ['4×4', '#8FF5D8']] }),
  'rock-paper-scissors': wordmark({ lines: ['Rock Paper', 'Scissors!'], size: 150, fill: ['#FFF3A0', '#FFC22E', '#FF8A1F'], outline: '#2A1030', depth: '#1A0820', italic: true, tilt: -3 }),
  '2048': wordmark({ text: '2048', size: 260, fill: ['#FFFFFF', '#FFD36E', '#FF7AD9', '#8C5CFF'], outline: '#24104A', depth: '#150833', tilt: -3 }),
  'block-puzzle': wordmark({ lines: ['Block', 'Puzzle'], size: 170, fill: ['#FFF7B0', '#FFC53D', '#FF4D7E'], outline: '#4A0E2E', depth: '#2E0619', tilt: -3 }),
  'ball-sort': wordmark({ text: 'Ball Sort', size: 196, fill: ['#E8FDFF', '#7FE6F5', '#25A9C9'], outline: '#06303D', depth: '#031C24', tilt: -3 }),
  'memory-match': wordmark({ lines: ['Memory', 'Match'], size: 168, fill: ['#FFE3F3', '#E879C6', '#8B5CF6'], outline: '#2B0F4A', depth: '#1A0830', tilt: -3 }),
  'fruit-merge': wordmark({ lines: ['Fruit', 'Merge'], size: 172, fill: ['#FFF6B0', '#FFB23F', '#F04E2E'], outline: '#4A1A08', depth: '#2E0E03', tilt: -3 }),
  'endless-craft': wordmark({ lines: ['Endless', 'Craft'], size: 172, fill: ['#FFF4C2', '#FFC94D', '#FF7AC8'], outline: '#2A0F4A', depth: '#160830', tilt: -3 }),
  'perfect-circle': wordmark({ lines: ['Perfect', 'Circle'], size: 168, fill: ['#F0FFFA', '#8FF5D8', '#19C9A0'], outline: '#06302A', depth: '#031C18', tilt: -3 }),
  'reaction-time-test': wordmark({ lines: ['Reaction', 'Time Test'], size: 150, fill: ['#FFFFFF', '#C9B8FF', '#7C5CFF'], outline: '#1E0F5C', depth: '#120838', tilt: -3 }),
  'typing-speed-test': wordmark({ lines: ['Typing', 'Speed Test'], size: 148, fill: ['#FFF3F8', '#FF9AC8', '#FF4F9A'], outline: '#3A0F2A', depth: '#22071A', tilt: -3 }),
  'whack-a-mole': wordmark({ lines: ['Whack-a-', 'Mole!'], size: 168, fill: ['#FFE9A8', '#FFB03A', '#E07B24'], outline: '#4A2408', depth: '#2E1503', tilt: -3 }),
  'flying-bird': wordmark({ lines: ['Flying', 'Bird'], size: 168, fill: ['#FFF6B0', '#FFC53D', '#FF8A1F'], outline: '#3A2A08', depth: '#241A03', tilt: -3 }),
  'stack': wordmark({ text: 'Stack', size: 250, fill: ['#FFE3F1', '#FF6B9D', '#E8487D'], outline: '#4A0E2E', depth: '#2E0619', tilt: -3 }),
  'brick-breaker': wordmark({ lines: ['Brick', 'Breaker'], size: 168, fill: ['#FFF6B0', '#FFC53D', '#FF8A1F'], outline: '#241A4A', depth: '#160F30', tilt: -3 }),
  'sky-jump': wordmark({ lines: ['Sky', 'Jump'], size: 168, fill: ['#E8FFD8', '#8FE388', '#2FA84F'], outline: '#0F3D1E', depth: '#082A12', tilt: -3 }),
  'fruit-slice': wordmark({ lines: ['Fruit', 'Slice'], size: 172, fill: ['#FFF6B0', '#FFB23F', '#F04E2E'], outline: '#4A1A08', depth: '#2E0E03', tilt: -3 }),
  'four-in-a-row': wordmark({ lines: ['Four in', 'a Row'], size: 168, fill: ['#FFE9A8', '#FFC22E', '#EA4A1F'], outline: '#1E2A6B', depth: '#0E1740', tilt: -3 }),
  'alien-attack': wordmark({ lines: ['Alien', 'Attack'], size: 150, fill: ['#E8FFD8', '#8FE388', '#2FA84F'], outline: '#0B1026', depth: '#05081A', tilt: -3 }),
  'simon-says': wordmark({ lines: ['Simon', 'Says'], size: 168, fill: ['#F0E6FF', '#B794F6', '#7C3AED'], outline: '#2B0F4A', depth: '#1A0830', tilt: -3 }),
  'bubble-pop': wordmark({ lines: ['Bubble', 'Pop'], size: 168, fill: ['#E8F7FF', '#7FD4F5', '#0EA5E9'], outline: '#0B3D5C', depth: '#072A40', tilt: -3 }),
  'falling-blocks': wordmark({ lines: ['Falling', 'Blocks'], size: 168, fill: ['#F0E6FF', '#B794F6', '#7C3AED'], outline: '#2B0F4A', depth: '#1A0830', tilt: -3 }),
  'dino-runner': wordmark({ lines: ['Dino', 'Runner'], size: 168, fill: ['#E8FFD8', '#8FE388', '#2FA84F'], outline: '#0F3D1E', depth: '#082A12', tilt: -3 }),
  'cross-the-road': wordmark({ lines: ['Cross the', 'Road'], size: 168, fill: ['#FFF6B0', '#FFC53D', '#FF8A1F'], outline: '#3A2A08', depth: '#241A03', tilt: -3 }),
  'gem-match': wordmark({ lines: ['Gem', 'Match'], size: 168, fill: ['#F0E6FF', '#B794F6', '#7C3AED'], outline: '#2B0F4A', depth: '#1A0830', tilt: -3 }),
  'pinball': wordmark({ text: 'Pinball', size: 200, fill: ['#FFE3F1', '#FF6B9D', '#E8487D'], outline: '#4A0E2E', depth: '#2E0619', tilt: -3 }),
  'word-guess': wordmark({ lines: ['Word', 'Guess'], size: 172, fill: ['#E8F5E9', '#8FCE8A', '#538D4E'], outline: '#1E3A1E', depth: '#122612', tilt: -3 }),
  'ping-pong': wordmark({ lines: ['Ping', 'Pong'], size: 190, fill: ['#FFF6B0', '#FFC53D', '#FF8A1F'], outline: '#241A03', depth: '#160F02', tilt: -3 }),
  'ludo': wordmark({ text: 'Ludo', size: 250, fill: ['#FFFFFF', '#FFE08A', '#F0B21A'], outline: '#3A1408', depth: '#240B03', letters: [['L', '#EF5A4D'], ['u', '#2BBB68'], ['d', '#FFC83A'], ['o', '#4A8DF5']], tilt: -3 }),
  'hangman': wordmark({ text: 'Hangman', size: 180, fill: ['#E8F5E9', '#8FCE8A', '#2F7D4F'], outline: '#1E3A1E', depth: '#122612', tilt: -3 }),
};
const emblems = { 'ludo': ludoEmblem, 'snake': snakeEmblem, 'tic-tac-toe': tttEmblem, 'tic-tac-toe-4x4-4-in-a-row': tttEmblem, 'rock-paper-scissors': rpsEmblem, '2048': g2048Emblem, 'block-puzzle': blockEmblem, 'ball-sort': ballEmblem, 'memory-match': memoryEmblem, 'fruit-merge': fruitEmblem, 'endless-craft': craftEmblem, 'typing-speed-test': typingEmblem, 'reaction-time-test': reactionEmblem, 'perfect-circle': circleEmblem, 'whack-a-mole': whackEmblem, 'flying-bird': flappyEmblem, 'stack': stackEmblem, 'brick-breaker': breakoutEmblem, 'sky-jump': doodleEmblem, 'fruit-slice': fruitSliceEmblem, 'four-in-a-row': connectFourEmblem, 'alien-attack': spaceInvadersEmblem, 'simon-says': simonEmblem, 'bubble-pop': bubbleEmblem, 'falling-blocks': tetrisEmblem, 'dino-runner': dinoEmblem, 'cross-the-road': crossyEmblem, 'gem-match': gemEmblem, 'pinball': pinballEmblem, 'word-guess': wordleEmblem, 'ping-pong': pongEmblem, 'hangman': hangmanEmblem };
const only = process.argv.slice(2); // node tools/logos.mjs 2048 -> just that game's logo, nothing else

/* ------------------------------------------------------------ render */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
async function render(html, w, h, transparent = true) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>${html}</body></html>`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(120);
  return page.screenshot({ type: 'png', omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
}
const logos = {};
for (const slug of Object.keys(emblems).filter(s => !only.length || only.includes(s))) {
  const em = await render(emblems[slug], 1024, 1024);
  const wm = await render(wordmarks[slug], 1024, 420);
  fs.writeFileSync(path.join(OUT, slug + '-emblem.png'), em);
  fs.writeFileSync(path.join(OUT, slug + '-wordmark.png'), wm);
  const dir = path.join(ROOT, 'public', slug); fs.mkdirSync(dir, { recursive: true });
  await sharp(em).resize(256, 256).webp({ quality: 86 }).toFile(path.join(dir, 'logo.webp'));
  await sharp(em).resize(96, 96).webp({ quality: 86 }).toFile(path.join(dir, 'icon-96.webp'));
  logos[slug] = { em, wm };
  console.log('logo:', slug);
}

if (only.length) { await browser.close(); process.exit(0); }

/* ------------------------------------------------------------ site thumbnail */
const brand = `<svg viewBox="0 0 32 32" width="100%" height="100%"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF7A45"/><stop offset="1" stop-color="#D93A10"/></linearGradient><linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#bg)"/><rect x="6.5" y="6.5" width="8.5" height="8.5" rx="2.6" fill="#fff"/><rect x="17" y="6.5" width="8.5" height="8.5" rx="2.6" fill="#fff" fill-opacity=".6"/><rect x="6.5" y="17" width="8.5" height="8.5" rx="2.6" fill="#fff" fill-opacity=".6"/><path d="M18.4 18.2v6.6a.9.9 0 0 0 1.35.78l5.5-3.3a.9.9 0 0 0 0-1.56l-5.5-3.3a.9.9 0 0 0-1.35.78Z" fill="#FFC22E"/><rect width="32" height="16" rx="9" fill="url(#gl)"/></svg>`;
const order = ['snake', 'tic-tac-toe', 'rock-paper-scissors'];
const names = { 'snake': 'Snake', 'tic-tac-toe': 'Tic Tac Toe', 'rock-paper-scissors': 'Rock Paper Scissors' };
const thumbCss = `
.s{position:relative;overflow:hidden;color:#fff;background:radial-gradient(70% 90% at 82% 30%,#3A2A7A 0%,rgba(58,42,122,0) 60%),radial-gradient(60% 80% at 15% 100%,#7A2A10 0%,rgba(122,42,16,0) 60%),#141629}
.s:before{content:"";position:absolute;inset:0;background:radial-gradient(circle,rgba(255,255,255,.07) 1.5px,transparent 2.2px) 0 0/26px 26px}
.mark{filter:drop-shadow(0 14px 22px rgba(0,0,0,.45))}
.word{font-weight:700;letter-spacing:-2px;line-height:1}.word span{color:#FFB08F;font-weight:500;letter-spacing:-1px}
.tag{color:rgba(255,255,255,.82);font-weight:500}
.pill{display:inline-block;background:#FFC22E;color:#2B1D00;font-weight:700;border-radius:999px}
.cards{position:absolute;display:flex}
.card{display:flex;flex-direction:column;align-items:center;gap:12px}
.card img{filter:drop-shadow(0 18px 24px rgba(0,0,0,.5));display:block}
.card b{font-weight:700;color:#fff;text-align:center;line-height:1.1}`;
function cards(sz, gap, label) {
  return order.map((s, i) => `<div class="card" style="transform:translateY(${i === 1 ? -sz * 0.12 : 0}px) rotate(${[-6, 0, 6][i]}deg)"><img src="${dataUri(logos[s].em)}" width="${sz}" height="${sz}"><b style="font-size:${label}px;max-width:${sz + 30}px">${names[s]}</b></div>`).join('');
}
const og = await render(`<div class="s" style="width:1200px;height:630px">
<div style="position:absolute;left:70px;top:64px;display:flex;align-items:center;gap:24px">
  <div class="mark" style="width:108px;height:108px;flex:0 0 auto">${brand}</div><div class="word" style="font-size:80px">MiniGames<span>.website</span></div></div>
<div style="position:absolute;left:72px;top:236px;width:520px">
  <div class="tag" style="font-size:34px;line-height:1.3">Free mini games you can play instantly, on any phone or computer.</div>
  <div style="margin-top:34px"><span class="pill" style="font-size:26px;padding:14px 28px">Play free \u00b7 no download</span></div>
</div>
<div class="cards" style="right:48px;top:250px;gap:20px">${cards(150, 20, 20)}</div></div><style>${thumbCss}</style>`, 1200, 630, false);
await sharp(og).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(ROOT, 'public', 'og-default.jpg'));
const sq = await render(`<div class="s" style="width:1200px;height:1200px">
<div style="position:absolute;left:0;right:0;top:120px;display:flex;flex-direction:column;align-items:center;text-align:center">
  <div class="mark" style="width:170px;height:170px">${brand}</div>
  <div class="word" style="font-size:104px;margin-top:34px">MiniGames<span>.website</span></div>
  <div class="tag" style="font-size:40px;margin-top:22px">Free mini games · play instantly</div>
</div>
<div class="cards" style="left:0;right:0;top:600px;justify-content:center;gap:40px">${cards(250, 40, 30)}</div></div><style>${thumbCss}</style>`, 1200, 1200, false);
await sharp(sq).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(ROOT, 'public', 'og-square.jpg'));

/* ------------------------------------------------------------ approval sheet */
fs.mkdirSync(path.join(ROOT, 'review'), { recursive: true });
const sheet = await render(`<div style="width:1600px;height:1500px;background:#EEF0F6;color:#171A2B;padding:44px 56px;font-family:Poppins">
<h1 style="margin:0 0 4px;font-size:34px">Game logos and site thumbnail</h1><p style="margin:0 0 26px;color:#5A6079;font-size:19px">Each game gets an emblem (app icon) and title lettering. The site thumbnail leads with the MiniGames brand and shows game logos as examples.</p>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:28px">${order.map(s => `<div style="background:#fff;border-radius:22px;padding:22px;display:grid;justify-items:center;gap:6px;box-shadow:0 10px 30px -18px rgba(0,0,0,.4)"><img src="${dataUri(logos[s].em)}" width="300" height="300"><img src="${dataUri(logos[s].wm)}" width="420"></div>`).join('')}</div>
<div style="display:grid;grid-template-columns:1.6fr 1fr;gap:28px;margin-top:30px;align-items:start">
<div><img src="${dataUri(og)}" style="width:100%;border-radius:16px;box-shadow:0 14px 34px -16px rgba(0,0,0,.5)"><p style="color:#5A6079;font-size:16px;margin:10px 0 0">Site thumbnail 1200×630 (Facebook, WhatsApp, X, Google Discover)</p></div>
<div><img src="${dataUri(sq)}" style="width:100%;border-radius:16px;box-shadow:0 14px 34px -16px rgba(0,0,0,.5)"><p style="color:#5A6079;font-size:16px;margin:10px 0 0">Square 1200×1200 (Instagram, Facebook posts)</p></div></div></div>`, 1600, 1500, false);
fs.writeFileSync(path.join(ROOT, 'review', 'logos.png'), sheet);
await browser.close();
console.log('done: public/og-default.jpg, public/og-square.jpg, review/logos.png');
