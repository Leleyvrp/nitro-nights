'use strict';
{
const $=id=>document.getElementById(id);
const cv=$('game'),cx=cv.getContext('2d'),mm=$('mini'),mx=mm.getContext('2d');

// Muro nas bordas: true = não dá pra sair da pista; false = área de escape aberta
const BARREIRA=true;

const STEP=14;
// largura muda por pista: W = asfalto, gap = espaço entre a zebra e o muro
let W,EDGE,WALL,SIDE,RUN,LIM;
function setWidth(w,gap){W=w;EDGE=W/2;WALL=EDGE+gap;SIDE=WALL+48;RUN=EDGE+200;LIM=BARREIRA?WALL-13:RUN}
setWidth(150,22);
const C={ground:'#0b141c',road:'#18232e',run:'#1e2b38',side:'#202f3d',sideLine:'#31445a',curbA:'#d7e2eb',curbB:'#2b3c4d',wallA:'#c6d3de',wallB:'#4f6378',wallTop:'#e9f0f6',bRoof:'#1f3042',bRim:'#3a536b',faces:['#0b141c','#17283a','#1c3044','#101c28'],tree:'#132637',treeHi:'#1e3a52',light:'198,222,244'};
// 3D de verdade (Three.js); se a biblioteca não carregar, o jogo cai pra visão 2D
const R3=(()=>{try{return window.THREE&&window.Make3D?window.Make3D($('g3'),C):null}catch(e){console.warn('3D indisponível',e);return null}})();
const wrapA=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

// ---------- cores ----------
function mix(hex,t){const n=parseInt(hex.slice(1),16),T=t>0?255:0,k=Math.abs(t),f=v=>Math.round(v+(T-v)*k);return'#'+((1<<24)|(f(n>>16)<<16)|(f(n>>8&255)<<8)|f(n&255)).toString(16).slice(1)}
const lum=hex=>{const n=parseInt(hex.slice(1),16);return((n>>16)*0.3+(n>>8&255)*0.59+(n&255)*0.11)/255};
const PAINTS=[['Gelo','#dfe9f2'],['Aço claro','#9cb5cc'],['Aço','#5f7f9e'],['Azul-noite','#2d4560'],['Grafite','#1f2b37'],['Azul-acento','#8fd0ff'],
  ['Branco','#f4f6f8'],['Prata','#b9c2cc'],['Preto','#0c0f13'],['Vermelho','#c8323c'],['Vinho','#6e1f2e'],['Laranja','#e2702a'],['Amarelo','#e8c547'],['Bronze','#9c6b3f'],
  ['Verde','#3f9e5a'],['Limão','#9ccc3d'],['Turquesa','#2fb3b0'],['Azul royal','#2f5fd0'],['Roxo','#6a45b8'],['Rosa','#d9579a']];
const LIVS=['Liso','Faixas duplas','Faixa lateral','Bicolor','Bico e flecha'];
const paint=(hex,h2,liv)=>{const auto=lum(hex)>0.5?'#13263a':'#e3ecf4';liv=liv??1;return{col:hex,lite:mix(hex,0.35),dark:mix(hex,-0.45),stripe:liv===0?mix(hex,-0.12):(h2||auto),nb:auto,liv}};
const myPaint=(own=true)=>own?[PAINTS[prof.paint][1],prof.paint2>=0?PAINTS[prof.paint2][1]:null,prof.liv]:['#26323e',null,0];

// ---------- carros ----------
// top = velocidade final, pow = aceleração, gears = trocas de marcha (só pro som e o HUD)
const MODELS={
  hatch:{nome:'Hatch GT',desc:'Leve, freia bem e perdoa erro. Bom pra começar.',price:0,lvl:1,L:40,Wd:20,top:720,pow:300,grip:1.06,steer:1.06,brake:1.06,mass:0.85,hb:1,gears:[0,150,290,430,580,720],snd:{f:3,rate:1.12,lp:3600,body:0.2}},
  coupe:{nome:'Coupé Sport',desc:'Equilibrado em tudo, sem ponto fraco.',price:0,lvl:1,L:46,Wd:22,top:800,pow:330,grip:1,steer:1,brake:1,mass:1,hb:1,gears:[0,160,310,460,620,800],snd:{f:1,rate:1,lp:3000,body:0.3}},
  muscle:{nome:'Muscle V8',desc:'Força bruta e final alto, mas a traseira sai fácil.',price:9000,lvl:3,L:50,Wd:24,top:870,pow:400,grip:0.88,steer:0.88,brake:0.9,mass:1.3,hb:1.1,gears:[0,220,440,650,870],snd:{f:0,rate:0.62,lp:1900,body:0.7}},
  jdm:{nome:'Drift JDM',desc:'Direção rápida e traseira solta. Nasceu pro drift.',price:13000,lvl:5,L:44,Wd:22,top:810,pow:360,grip:0.92,steer:1.18,brake:1,mass:0.95,hb:1.35,gears:[0,150,300,450,600,810],snd:{f:4,rate:1.05,lp:4200,body:0.25}},
  super:{nome:'Hiper Cunha',desc:'O mais rápido do jogo. Exige freio e precisão.',price:32000,lvl:8,L:48,Wd:23,top:960,pow:430,grip:1.1,steer:0.95,brake:1.15,mass:1.05,hb:0.9,gears:[0,170,330,490,650,810,960],snd:{f:5,rate:1.25,lp:5200,body:0.2}}};
Object.assign(MODELS,{
  pickup:{nome:'Picape Street',desc:'Pesada e forte embaixo. Segura pancada, mas sente nas curvas.',price:7000,lvl:2,L:52,Wd:25,top:760,pow:380,grip:0.9,steer:0.85,brake:0.9,mass:1.5,hb:1.15,gears:[0,170,330,480,620,760],snd:{f:0,rate:0.72,lp:2000,body:0.6}},
  rally:{nome:'Rali Evo',desc:'Tração e aderência de sobra. Freia tarde e sai rápido da curva.',price:11000,lvl:4,L:42,Wd:21,top:780,pow:350,grip:1.12,steer:1.12,brake:1.05,mass:0.95,hb:1.25,gears:[0,145,285,425,570,680,780],snd:{f:3,rate:1.22,lp:4600,body:0.25}},
  classic:{nome:'GT Clássico',desc:'Capô enorme dos anos 60. Final alto, mas freio de época.',price:16000,lvl:6,L:50,Wd:22,top:840,pow:370,grip:0.95,steer:0.95,brake:0.85,mass:1.15,hb:1.05,gears:[0,190,370,540,700,840],snd:{f:2,rate:0.85,lp:2600,body:0.5}},
  proto:{nome:'Protótipo LM',desc:'Carro de Le Mans de rua. O mais rápido de todos, e o mais caro.',price:48000,lvl:10,L:50,Wd:24,top:1000,pow:450,grip:1.18,steer:0.98,brake:1.2,mass:1,hb:0.85,gears:[0,170,330,490,650,820,1000],snd:{f:5,rate:1.4,lp:6000,body:0.15}}});
const MIDS=['hatch','pickup','coupe','muscle','rally','jdm','classic','super','proto'];
const TUNE=[
  {k:'pow',nome:'Potência',lo:'Menos',hi:'Mais'},
  {k:'gear',nome:'Câmbio',lo:'Curto: arranca mais',hi:'Longo: mais final'},
  {k:'grip',nome:'Aderência',lo:'Solta: drifta fácil',hi:'Grudada no chão'},
  {k:'steer',nome:'Direção',lo:'Lenta e estável',hi:'Rápida e nervosa'},
  {k:'brake',nome:'Freio',lo:'Fraco',hi:'Forte'}];
// ---------- peças (compradas por carro) ----------
const PARTS=[
  {k:'motor',nome:'Motor',desc:'Mais potência e mais final',price:[2500,5500,11000]},
  {k:'turbo',nome:'Turbo',desc:'Força em alta, com assobio e espirro',price:[3500,7500,15000]},
  {k:'peso',nome:'Alívio de peso',desc:'Acelera e vira mais fácil',price:[2000,5000]},
  {k:'freio',nome:'Freios',desc:'Freia mais forte e mais tarde',price:[1500,4000]}];
const TIRES=[{k:'rua',nome:'Rua',desc:'Equilibrado',price:0},{k:'esporte',nome:'Esportivo',desc:'Mais aderência nas curvas',price:3000},{k:'drift',nome:'Drift',desc:'Desliza mais e mais longe',price:2500}];
const partsOf=id=>{const p=prof.parts[id]||(prof.parts[id]={});p.pneus=p.pneus||['rua'];p.pneu=p.pneu||'rua';return p};
function spec(id,tune,pt){const m=MODELS[id],t=k=>clamp((tune&&tune[k])||0,-5,5)/5,q=k=>(pt&&pt[k])||0,pn=pt&&pt.pneu;
  const s={top:m.top*(1+0.06*t('pow'))*(1+0.08*t('gear')),pow:m.pow*(1+0.2*t('pow'))*(1-0.15*t('gear')),grip:m.grip*(1+0.15*t('grip'))*(1-0.04*t('pow')),steer:m.steer*(1+0.22*t('steer')),brake:m.brake*(1+0.22*t('brake')),hb:m.hb*(1-0.12*t('grip')),mass:m.mass};
  s.pow*=(1+0.07*q('motor'))*(1+0.09*q('turbo'))*(1+0.04*q('peso'));s.top*=(1+0.035*q('motor'))*(1+0.03*q('turbo'));
  s.mass*=1-0.06*q('peso');s.steer*=1+0.03*q('peso');s.brake*=1+0.14*q('freio');
  if(pn==='esporte')s.grip*=1.1;else if(pn==='drift'){s.grip*=0.88;s.hb*=1.25}
  return s}

// ---------- perfil, nível e ranking ----------
const DEF={name:'Piloto',tag:'',num:1,car:'coupe',paint:0,paint2:-1,liv:1,wins:0,pods:0,earned:0,xp:0,mode:'circuito',tune:{},best:{},runs:0,cam:R3?'3d':'tilt',vol:0.45,mus:0.4,ghost:{},cash:2000,owned:['hatch','coupe'],parts:{}};
const CAMS=R3?{'3d':'3D',chase:'Atrás (plana)',top:'De cima'}:{tilt:'Atrás (3D)',chase:'Atrás (plana)',top:'De cima'},CAMK=Object.keys(CAMS);
let prof;
try{prof={...DEF,...JSON.parse(localStorage.getItem('asfaltoneon.perfil')||'{}')}}catch(e){prof={...DEF}}
const save=()=>{try{localStorage.setItem('asfaltoneon.perfil',JSON.stringify(prof))}catch(e){}};
const need=L=>60*(L-1)*(L-1)+60*(L-1);
const levelOf=xp=>{let L=1;while(xp>=need(L+1))L++;return L};
// perfis antigos (de antes da economia) ficam com os carros que já tinham liberado por nível
try{const raw=JSON.parse(localStorage.getItem('asfaltoneon.perfil')||'{}');if(raw.xp&&!raw.owned)prof.owned=Object.keys(MODELS).filter(id=>MODELS[id].lvl<=levelOf(raw.xp))}catch(e){}
const RANKS=[[1,'Novato'],[3,'Amador'],[5,'Piloto de rua'],[8,'Profissional'],[11,'Elite'],[15,'Lenda']];
const rankOf=L=>RANKS.filter(r=>L>=r[0]).pop()[1];
// dificuldade sobe com o nível: rivais mais rápidos, grid maior, você larga mais atrás, metas de drift maiores
function diff(){const L=levelOf(prof.xp);return{L,skill:Math.min(0.995,0.85+0.011*(L-1)),n:L<3?3:L<6?5:7,slot:Math.min(L<3?1:L<6?3:6,L-1),drift:1+0.15*(L-1)}}

// ---------- pistas e modos ----------
const TRACKS={
  central:{nome:'Distrito Central',closed:true,s:1.75,w:180,gap:22,cp:[[0,0],[900,-60],[1500,100],[1800,500],[1600,900],[1100,950],[900,1300],[1200,1700],[700,2000],[100,1850],[-300,1400],[-100,1000],[-500,700],[-600,250],[-350,-50]]},
  viaduto:{nome:'Anel do Viaduto',closed:true,s:1.6,w:180,gap:22,cp:[[0,0],[1400,0],[2000,300],[2100,900],[1700,1300],[1000,1250],[600,1500],[0,1400],[-500,1000],[-500,400]]},
  // circuito de drift: largo, muro colado na pista, curvas longas encadeadas com trocas de lado (transições)
  porto:{nome:'Pátio do Porto',closed:true,s:2,w:270,gap:10,cp:[[0,0],[700,0],[1150,150],[1300,500],[1100,850],[700,950],[550,1250],[750,1600],[1200,1700],[1450,2050],[1250,2450],[700,2550],[200,2350],[-100,1950],[50,1550],[-150,1150],[-450,850],[-450,350],[-250,50]]},
  // reta de arrancada: 402 m entre a largada e a chegada (1 unidade = 0,089 m)
  reta:{nome:'Reta do Cais',closed:false,drag:true,s:1,w:200,gap:22,cp:[[0,0],[3600,0],[7200,0]]},
  avenida:{nome:'Avenida do Porto',closed:false,runout:110,s:2.1,w:180,gap:22,cp:[[0,0],[1100,-80],[1900,250],[2400,900],[3300,1150],[4100,800],[4900,950],[5400,1600],[5000,2300],[5600,3000],[6700,3150],[7400,2800]]}};
const MODES={
  circuito:{curta:'3 voltas · Distrito Central',nome:'Circuito',desc:'3 voltas contra o grid no Distrito Central.',track:'central',laps:3,ai:true,xp:1.3},
  ponta:{curta:'Só ida · Avenida do Porto',nome:'Ponta a ponta',desc:'Corrida só de ida pela Avenida do Porto, da largada até a bandeirada.',track:'avenida',laps:1,ai:true,xp:1.1},
  resist:{curta:'8 voltas · Anel do Viaduto',nome:'Resistência',desc:'8 voltas no Anel do Viaduto. Ritmo e constância.',track:'viaduto',laps:8,ai:true,xp:2.4},
  drift:{curta:'Raspar no muro dobra os pontos',nome:'Drift',desc:'Pista larga de drift no Pátio do Porto, 2 voltas. Raspar no muro de lado dobra os pontos.',track:'porto',laps:2,ai:false,xp:1},
  arrancada:{curta:'402 m · câmbio no Q e E',nome:'Arrancada',desc:'402 metros em linha reta contra um rival. Câmbio manual: E sobe e Q desce a marcha, no tempo certo.',track:'reta',laps:1,ai:true,xp:0.8,drag:true}};
const DRIFT_GOALS=[['Ouro',15000,130],['Prata',8000,80],['Bronze',3500,45]];
if(!MODES[prof.mode])prof.mode='circuito';
if(!CAMS[prof.cam])prof.cam=R3?'3d':'tilt';

// estado da pista carregada
let TK,P,N,ang,NX,NY,turn,curv,closed,startIdx,finishIdx,bx,B,T,LMP,TIRE,CURB,stand,GRID,STAND_S;
const idxAt=i=>closed?((i%N)+N)%N:clamp(i,0,N-1);
const off=(i,d)=>[P[i][0]+NX[i]*d,P[i][1]+NY[i]*d];

function loadTrack(id){
  TK=TRACKS[id];closed=TK.closed;setWidth(TK.w||150,TK.gap??22);
  const CP=TK.cp.map(([x,y])=>[x*TK.s,y*TK.s]),n=CP.length;
  const cr=(a,b,c,d,t)=>{const t2=t*t,t3=t2*t;return[0,1].map(k=>0.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3))};
  const get=i=>closed?CP[(i+n)%n]:i<0?[2*CP[0][0]-CP[1][0],2*CP[0][1]-CP[1][1]]:i>=n?[2*CP[n-1][0]-CP[n-2][0],2*CP[n-1][1]-CP[n-2][1]]:CP[i];
  const raw=[],segs=closed?n:n-1;
  for(let i=0;i<segs;i++)for(let s=0;s<24;s++)raw.push(cr(get(i-1),get(i),get(i+1),get(i+2),s/24));
  if(!closed)raw.push(CP[n-1]);
  P=[raw[0]];let acc=0;const lim=closed?raw.length:raw.length-1;
  for(let i=1;i<=lim;i++){let a=raw[i-1],b=raw[i%raw.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);while(acc+d>=STEP){const t=(STEP-acc)/d,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];P.push(q);a=q;d=Math.hypot(b[0]-a[0],b[1]-a[1]);acc=0}acc+=d}
  if(closed&&Math.hypot(P[P.length-1][0]-P[0][0],P[P.length-1][1]-P[0][1])<STEP*0.5)P.pop();
  N=P.length;
  ang=P.map((p,i)=>{const a=P[idxAt(i-1)],b=P[idxAt(i+1)];return Math.atan2(b[1]-a[1],b[0]-a[0])});
  NX=ang.map(a=>-Math.sin(a));NY=ang.map(a=>Math.cos(a));
  turn=P.map((p,i)=>wrapA(ang[idxAt(i+7)]-ang[idxAt(i-7)]));
  curv=P.map((p,i)=>Math.abs(wrapA(ang[idxAt(i+4)]-ang[idxAt(i-4)]))/(8*STEP));
  startIdx=closed?0:44;finishIdx=closed?0:TK.drag?44+Math.round(4522/STEP):N-(TK.runout||40);
  bx={x0:1e9,y0:1e9,x1:-1e9,y1:-1e9};P.forEach(([x,y])=>{bx.x0=Math.min(bx.x0,x);bx.y0=Math.min(bx.y0,y);bx.x1=Math.max(bx.x1,x);bx.y1=Math.max(bx.y1,y)});
  const inside=(x,y)=>{if(!closed)return false;let c=false;for(let i=0,j=N-1;i<N;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
  const tDist=(x,y)=>{let m=1e18;for(let i=0;i<N;i+=2){const dx=P[i][0]-x,dy=P[i][1]-y,d=dx*dx+dy*dy;if(d<m)m=d}return Math.sqrt(m)};
  // cenário gerado com semente fixa por pista
  let seed=7+id.length*131;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  B=[];T=[];LMP=[];TIRE=[];CURB=[];
  for(let t=0;t<2400&&B.length<170;t++){
    const w=80+rnd()*160,h=80+rnd()*160,x=bx.x0-900+rnd()*(bx.x1-bx.x0+1800),y=bx.y0-900+rnd()*(bx.y1-bx.y0+1800);
    if(inside(x,y))continue;if(tDist(x,y)<SIDE+40+Math.hypot(w,h)/2)continue;
    if(B.some(b=>Math.abs(b.x-x)<(b.w+w)/2+34&&Math.abs(b.y-y)<(b.h+h)/2+34))continue;
    const box=[];for(let k=0,m=Math.floor(rnd()*4);k<m;k++)box.push([(rnd()-0.5)*(w-40),(rnd()-0.5)*(h-40),10+rnd()*18,10+rnd()*14]);
    B.push({x,y,w,h,ht:30+rnd()*110,box,win:Math.floor(rnd()*1e6)});
  }
  for(let t=0;t<5000&&T.length<340;t++){
    const x=bx.x0-700+rnd()*(bx.x1-bx.x0+1400),y=bx.y0-700+rnd()*(bx.y1-bx.y0+1400),r=13+rnd()*17;
    if(!inside(x,y)&&rnd()>0.35)continue;if(tDist(x,y)<SIDE+12+r)continue;
    if(B.some(b=>Math.abs(b.x-x)<b.w/2+r+6&&Math.abs(b.y-y)<b.h/2+r+6))continue;
    if(T.some(q=>Math.hypot(q.x-x,q.y-y)<(q.r+r)*0.8))continue;
    T.push({x,y,r,ht:12+rnd()*14});
  }
  for(let i=6;i<N-6;i+=24){const s=(i/24|0)%2?1:-1,[x,y]=off(i,s*(WALL+14));LMP.push({x,y,hx:x-NX[i]*s*30,hy:y-NY[i]*s*30})}
  for(let i=0;i<N;i++)if(Math.abs(turn[i])>0.3)CURB.push(i);
  for(let i=8;i<N-8;i+=8)if(Math.abs(turn[i])>0.55&&!TIRE.some(t=>Math.abs(t.i-i)<50)){const s=turn[i]>0?-1:1,st=[];for(let k=-3;k<=3;k++){const[x,y]=off(idxAt(i+k*2),s*(WALL+13));st.push([x,y])}TIRE.push({i,st})}
  const GI=closed?Math.floor(N*0.035):startIdx+14;
  STAND_S=inside(...off(GI,240))?-1:1;if(!closed)STAND_S=turn[GI]>0?-1:1;
  stand={c:off(GI,STAND_S*(WALL+74)),a:ang[GI],l:560,d:86,crowd:[]};
  for(let k=0;k<520;k++)stand.crowd.push([(rnd()-0.5)*(stand.l-16),(rnd()-0.5)*(stand.d-20),rnd()]);
  GRID=[];for(let k=0;k<8;k++)GRID.push({idx:closed?idxAt(-6-Math.floor(k/2)*6):startIdx-6-Math.floor(k/2)*6,lane:(k%2?1:-1)*Math.min(60,W*0.22)});
  if(R3)R3.track(id,{P,N,NX,NY,ang,closed,W,EDGE,WALL,SIDE,CURB,B,T,LMP,TIRE,stand,STAND_S,startIdx,finishIdx,bx,barreira:BARREIRA});
}

// texturas de ruído
function noise(size,base,count,alpha,sd){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,size,size);let s=sd;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<count;i++){g.fillStyle='rgba('+(r()<0.5?'255,255,255':'0,0,0')+','+(alpha*r()).toFixed(3)+')';const z=1+r()*2;g.fillRect(r()*size,r()*size,z,z)}return cx.createPattern(c,'repeat')}
const pGround=noise(256,C.ground,3200,0.07,3),pRoad=noise(256,C.road,4200,0.11,5),pSide=noise(128,C.side,900,0.1,9),pRun=noise(128,C.run,1200,0.12,13);

// ---------- estado da corrida ----------
const AINAMES=['Vega','Rook','Nyx','Kaio','Duda','Ravi','Iris','Lobo','Tita','Sol'];
let mode,cars=[],state='menu',raceT=0,countT=0,doneT=0,skids=[],parts=[],paused=false,muted=false,shake=0,lastLbl='',D,drift,result=null;
const keys=new Set();

function makeCar(o){const m=MODELS[o.model];return{...o,...paint(o.color,o.color2,o.liv),spec:spec(o.model,o.tune,o.parts),L:m.L,r:m.L*0.37,x:0,y:0,a:0,vx:0,vy:0,spd:0,idx:0,dist:0,laps:closed?-1:0,lapStart:0,lapTimes:[],fin:null,nitro:0.3,drift:0,brk:false,boost:false,steer:0,thr:0,hitCd:0}}
let MID='circuito',NETRACE=null;
function setup(o){
  MID=o&&o.mode||prof.mode;NETRACE=o&&o.net||null;mode=MODES[MID];loadTrack(mode.track);D=diff();$('mapCap').textContent=TK.nome;lastLapShown=-1;
  if(!MODELS[prof.car]||!prof.owned.includes(prof.car))prof.car='coupe';
  const me=makeCar({nm:(prof.tag?'['+prof.tag+'] ':'')+prof.name,num:prof.num,model:prof.car,color:PAINTS[prof.paint][1],color2:prof.paint2>=0?PAINTS[prof.paint2][1]:null,liv:prof.liv,tune:prof.tune[prof.car],parts:partsOf(prof.car),ai:false,skill:1});
  cars=[me];
  if(NETRACE){NETRACE.forEach(n=>cars.push(makeCar({nm:n.nm,num:n.num,model:MODELS[n.car]?n.car:'coupe',color:n.col,color2:n.c2,liv:n.liv,ai:false,net:true,peer:n.peer,skill:1,tune:{},parts:{}})))}
  else if(mode.ai){
    const pool=MIDS.filter(id=>MODELS[id].lvl<=D.L+2),names=[...AINAMES].sort(()=>Math.random()-0.5),used=new Set([+prof.num]);
    for(let k=0;k<(mode.drag?1:D.n);k++){let num;do num=2+Math.floor(Math.random()*97);while(used.has(num));used.add(num);
      const tune={};TUNE.forEach(t=>tune[t.k]=Math.round((Math.random()-0.5)*4));const up=Math.min(3,Math.floor((D.L-1)/3)),parts={pneu:'rua'};PARTS.forEach(p=>parts[p.k]=Math.min(p.price.length,Math.max(0,up+Math.round(Math.random()*2-1))));
      cars.push(makeCar({nm:names[k],num,model:pool[Math.floor(Math.random()*pool.length)],color:PAINTS[Math.floor(Math.random()*5)][1],liv:Math.floor(Math.random()*5),tune,parts,ai:true,skill:clamp(D.skill+(Math.random()-0.5)*0.03,0.8,1),lane:(Math.random()-0.5)*60}))}
  }
  // posição no grid: quanto maior o nível, mais atrás você larga
  const slot=NETRACE?NETRACE.mySlot:mode.ai&&!mode.drag?Math.min(D.slot,cars.length-1):0,order=NETRACE?[...cars.slice(1)].sort((a,b)=>a.peer<b.peer?-1:1):[...cars.slice(1)];order.splice(slot,0,me);
  if(mode.drag){const a=cars.find(c=>c.ai);if(a)Object.assign(a,makeCar({...a,model:me.model}))}
  if(mode.drag)cars.forEach(c=>{c.gear=1;c.rpm=0.12;c.shiftT=0;c.dragT=0;c.dragK=1;c.perfect=0;c.t100=null;c.shiftAt=clamp(0.93-(1-c.skill)*0.6+(Math.random()-0.5)*0.04,0.75,0.96)});
  order.forEach((c,k)=>{const g=GRID[k],[x,y]=off(g.idx,g.lane);c.x=x;c.y=y;c.a=ang[g.idx];c.idx=g.idx;c.lane=mode.drag?g.lane:c.lane??g.lane*0.5});
  skids=[];parts=[];raceT=0;shake=0;lastLbl='';result=null;
  drift={total:0,chain:0,mult:1,t:0,idle:0,msg:'',msgT:0};
  if(R3){R3.cars(cars,MODELS,ghostRace());const g=prof.ghost[MID];R3.ghost(MID!=='drift'&&!NETRACE&&g&&g.f&&MODELS[g.m]?g:null,MODELS,paint)}
}
function startRace(){if(NETRACE)return;goFull();audioOn();if(A&&A.ac.state==='suspended')A.ac.resume();setup();gRec={start:null,f:[]};state='count';countT=3.2;paused=false;show(null);applyCam();snapCam();setVoices()}
function snapCam(){const p=cars[0];cam.x=p.x;cam.y=p.y;camR=p.a}
function toMenu(){setup();cars.forEach(c=>c.ai=true);state='menu';paused=false;show('lobby');renderLobby();applyCam();setVoices()}

// ---------- física ----------
function near(c){let bi=c.idx,bd=1e18;for(let k=-30;k<=30;k++){let j=c.idx+k;if(closed)j=(j+N)%N;else if(j<0||j>=N)continue;const dx=P[j][0]-c.x,dy=P[j][1]-c.y,d=dx*dx+dy*dy;if(d<bd){bd=d;bi=j}}c.idx=bi;c.dist=Math.sqrt(bd)}
const yawF=v=>Math.min(1,v/140)/(1+v/560);
function vCorner(k,S){if(k<2e-4)return 1e4;let lo=60,hi=S.top*1.3;for(let it=0;it<14;it++){const m=(lo+hi)/2;if(m*k<=0.82*2.9*S.steer*yawF(m))lo=m;else hi=m}return lo}

function dragShift(c,d){
  const n=MODELS[c.model].gears.length-1,g=c.gear+d;if(!mode.drag||state==='count'||g<1||g>n||c.fin!=null)return;
  const r=c.rpm;c.gear=g;c.shiftT=0.2;
  if(d>0){const ok=r>=0.86&&r<0.98;if(ok){c.dragT=0.8;c.dragK=1.25;c.perfect++}
    if(!c.ai){toast(ok?'Troca perfeita!':r>=0.98?'Trocou tarde':r<0.7?'Cedo demais':'Trocou cedo',ok);if(A&&c.parts&&c.parts.turbo)burst(0.25,'bandpass',4200,900,0.03,1.2)}}
}
function launch(c){
  const r=c.ai?(Math.random()<c.skill?0.65:0.95):c.rpm;let k=1,t=0,q='Boa largada';
  if(r>0.92){k=0.5;t=0.9;q='Patinou!'}else if(r<0.4){k=0.6;t=0.7;q='Largada fraca'}else if(r>=0.55&&r<=0.82){k=1.2;t=0.8;q='Largada perfeita!'}
  c.dragK=k;c.dragT=t;if(!c.ai)toast(q,k>1);
}
let toastT=0;
function toast(t,good){const el=$('toast');el.textContent=t;el.className=good?'good':'';el.hidden=false;toastT=1.4}
function parkInput(c){
  const v=Math.max(0,c.spd),pk=c.park,dist=(pk.idx-c.idx)*STEP,j=idxAt(Math.min(pk.idx,c.idx+Math.floor(5+v/70))),[tx,ty]=off(j,pk.lane);
  const da=wrapA(Math.atan2(ty-c.y,tx-c.x)-c.a),want=Math.sqrt(2*520*Math.max(0,dist-20));
  if(dist<30&&v<40)c.parked=true;
  return{u:!c.parked&&v<want-15&&v<260,d:v>want+10,st:clamp(da*2.4,-1,1),h:false,n:false};
}
function aiInput(c){
  if(c.park)return parkInput(c);
  const S=c.spec,v=Math.max(0,c.spd),look=Math.floor(6+v/60),j=idxAt(c.idx+look),[tx,ty]=off(j,c.lane||0);
  const da=wrapA(Math.atan2(ty-c.y,tx-c.x)-c.a),dec=720*S.brake;
  let target=S.top*c.skill;
  for(let k=2;k<=72;k+=4){const i=idxAt(c.idx+k),vm=vCorner(curv[i],S)*c.skill,al=Math.sqrt(vm*vm+2*dec*k*STEP);if(al<target)target=al}
  const atEnd=!closed&&c.idx>=finishIdx;
  return{u:!atEnd&&v<target-10,d:atEnd||v>target+30,st:clamp(da*2.6,-1,1),h:false,n:c.nitro>0.6&&target>=S.top*c.skill*0.97&&v>S.top*0.55};
}

function phys(c,inp,dt){
  const S=c.spec,fx=Math.cos(c.a),fy=Math.sin(c.a);
  let fwd=c.vx*fx+c.vy*fy,lat=-c.vx*fy+c.vy*fx;
  const offr=!BARREIRA&&c.dist>EDGE,nitro=inp.n&&c.nitro>0.02;
  // colado no muro sem encostar: vácuo do muro dá velocidade (some por um tempo se bater)
  c.wallT=(c.wallT||0)-dt;c.wb=BARREIRA&&!c.park&&c.dist>LIM-30&&c.dist<LIM-1&&c.wallT<=0&&fwd>200;
  const top=S.top*(nitro?1.18:1)*(offr?0.55:1)*(c.wb?1.07:1)*c.skill;
  // tração com curva de torque: forte embaixo, some perto da final
  if(mode.drag&&c.gear){
    // arrancada: cada marcha tem um limite de giro; a força cai no fim do giro e some no corte
    const m=MODELS[c.model],Gs=m.gears,n=Gs.length-1,vmax=Gs[c.gear]*S.top/m.top,r=Math.max(0,fwd)/vmax;c.rpm=Math.max(0.12,r);
    if(c.ai&&state!=='count'&&c.shiftT<=0&&c.gear<n&&r>c.shiftAt)dragShift(c,1);
    c.shiftT-=dt;c.dragT-=dt;
    if(inp.u&&c.shiftT<=0&&r<1){const tq=r<0.85?0.3+0.7*Math.pow(r/0.85,1.3):1-(r-0.85)*2.5;fwd+=S.pow*0.42*Math.pow(Gs[n]/Gs[c.gear],0.3)*tq*(c.dragT>0?c.dragK:1)*(nitro?1.4:1)*dt}
    fwd-=S.pow*0.5*Math.pow(Math.max(0,fwd)/S.top,2)*dt;
    if(inp.d){if(fwd>15)fwd-=900*S.brake*dt;else fwd-=230*dt}
    if(c.t100==null&&fwd*0.32>=100)c.t100=raceT;
  }else{
  if(inp.u){if(fwd<-10)fwd+=900*dt;else{const r=Math.max(0,fwd)/top;fwd+=S.pow*(nitro?1.55:1)*(c.wb?1.25:1)*Math.max(0,1-r*r)*dt}}
  if(inp.d){if(fwd>15)fwd-=900*S.brake*dt;else fwd-=230*dt}
  }
  if(c.park){if(fwd<0)fwd=0;if(c.parked){fwd=0;lat=0}}
  if(!inp.u&&!inp.d)fwd*=1-0.45*dt;
  fwd*=1-(offr?1.2:0.08)*dt;
  if(fwd>top)fwd+=(top-fwd)*Math.min(1,2*dt);
  if(fwd<-220)fwd=-220;
  if(nitro)c.nitro=Math.max(0,c.nitro-0.3*dt);
  // volante com rampa (não vira tudo na hora) e menos esterço em alta
  const back=inp.st===0||(c.steer!==0&&Math.sign(inp.st)!==Math.sign(c.steer)),rate=back?8:4.2;
  c.steer+=clamp(inp.st-c.steer,-rate*dt,rate*dt);
  const v=Math.abs(fwd);
  // ângulo de deslize: >0 = o carro anda pra um lado e o bico aponta pro outro
  const dm=!c.ai&&MID==='drift',beta=Math.atan2(lat,Math.max(60,v));
  if(!c.slide&&Math.abs(beta)>(dm?0.12:0.24)&&v>120)c.slide=true;
  else if(c.slide&&(Math.abs(beta)<0.05||v<90))c.slide=false;
  let yaw;
  if(c.slide){
    // de lado: o volante mantém força pra contraesterçar, o acelerador joga a traseira pra fora
    yaw=c.steer*2.3*S.steer*(fwd<0?-1:1)-Math.sign(beta)*(inp.u?(dm?0.55:0.35):0)*Math.min(1,v/300);
    if(Math.abs(beta)>1.05)yaw+=Math.sign(beta)*(Math.abs(beta)-1.05)*5; // não deixa rodar
  }else{yaw=c.steer*2.9*S.steer*yawF(v)*(fwd<0?-1:1);yaw*=1+Math.min(0.5,Math.abs(lat)/600)}
  if(inp.h)yaw*=1.15;
  // inércia: o carro não gira na hora, a traseira sai aos poucos (mais lento quando está de lado)
  c.yr=(c.yr||0)+(yaw-(c.yr||0))*Math.min(1,(c.slide||inp.h?4:14)*dt);
  if(c.slide||inp.h)c.yr=clamp(c.yr,-1.8,1.8); // de lado o carro gira no máximo ~100°/s
  c.a+=c.yr*dt;
  let gk=(dm?9:15)*S.grip*(offr?0.6:1);
  if(inp.h)gk=2.6/S.hb;
  else if(c.slide)gk=(dm?(inp.u?1.2:3):(inp.u?3.2:6))*S.grip;
  else if(inp.u&&v>180)gk*=1-(dm?0.5:0.2)*clamp(S.pow/430,0,1.2);
  const lat0=lat;lat*=Math.max(0,1-gk*dt);
  // no deslize parte da velocidade lateral vira velocidade pra frente (o carro não morre no drift)
  if(c.slide&&fwd>0)fwd+=Math.abs(lat0-lat)*(dm?0.5:0.3);
  if(inp.h)fwd*=1-0.45*dt;
  c.thr=inp.u?1:0;c.hitCd-=dt;if(c.fin==null)c.vmax=Math.max(c.vmax||0,Math.abs(fwd));
  c.drift=Math.abs(lat);c.spd=fwd;c.brk=inp.d&&fwd>15;c.boost=nitro;
  if(c.drift>150&&fwd>250)c.nitro=Math.min(1,c.nitro+0.26*dt);
  c.nitro=Math.min(1,c.nitro+0.02*dt);
  c.vx=fx*fwd-fy*lat;c.vy=fy*fwd+fx*lat;
  const ox=c.x,oy=c.y;
  c.x+=c.vx*dt;c.y+=c.vy*dt;
  const prev=c.idx;near(c);
  // muro lateral
  if(c.dist>LIM){const p=P[c.idx],nx=(c.x-p[0])/c.dist,ny=(c.y-p[1])/c.dist;c.x=p[0]+nx*LIM;c.y=p[1]+ny*LIM;c.dist=LIM;
    const vn=c.vx*nx+c.vy*ny;if(vn>0){c.vx-=nx*vn*1.35;c.vy-=ny*vn*1.35;const k=0.94-Math.min(0.22,vn/1800);c.vx*=k;c.vy*=k;if(vn>40)c.wallT=0.8;wallHit(c,vn,nx,ny)}}
  // muro no começo e no fim da avenida
  if(!closed&&(c.idx<2||c.idx>N-3)){const i=c.idx<2?0:N-1,s=i?1:-1,dx=Math.cos(ang[i]),dy=Math.sin(ang[i]),al=(c.x-P[i][0])*dx+(c.y-P[i][1])*dy;
    if(al*s>-12){c.x-=dx*(al+12*s);c.y-=dy*(al+12*s);const vn=(c.vx*dx+c.vy*dy)*s;if(vn>0){c.vx-=dx*s*vn*1.35;c.vy-=dy*s*vn*1.35;wallHit(c,vn,dx*s,dy*s)}}}
  // voltas / chegada
  if(closed){
    if(prev>N*0.8&&c.idx<N*0.2){c.laps++;
      if(c.laps>=1){c.lapTimes.push(raceT-c.lapStart)}
      c.lapStart=raceT;
      if(c.laps>=mode.laps&&c.fin==null){c.fin=raceT;if(!c.ai)sfx.finish()}
      else if(!c.ai&&c.laps>=1&&c.fin==null)sfx.lap();
    }else if(prev<N*0.2&&c.idx>N*0.8)c.laps--;
  }else if(c.idx>=finishIdx&&c.fin==null){c.fin=raceT;c.trap=Math.round(Math.abs(fwd)*0.32);
    const k=cars.filter(o=>o.park).length,room=N-4-finishIdx,lanes=mode.drag?[c.lane]:[-W*0.28,0,W*0.28];
    c.park={lane:mode.drag?c.lane:lanes[k%3],idx:finishIdx+Math.round(room*0.8)-Math.floor(k/(mode.drag?1:3))*6*(mode.drag?0:1)};if(!c.ai)sfx.finish()}
  // marcas de pneu, fumaça e nitro
  if(c.drift>160&&Math.abs(fwd)>150){for(const s of[-1,1]){const rx=-fx*c.L*0.3-fy*11*s,ry=-fy*c.L*0.3+fx*11*s;skids.push({x1:ox+rx,y1:oy+ry,x2:c.x+rx,y2:c.y+ry,l:6})}
    if(Math.random()<0.5)parts.push({x:c.x-fx*18,y:c.y-fy*18,vx:(Math.random()-0.5)*40,vy:(Math.random()-0.5)*40,l:0.9,m:0.9,r:10,smoke:1,c:'#9fb2c4'})}
  if(nitro)for(let i=0;i<2;i++)parts.push({x:c.x-fx*c.L*0.52,y:c.y-fy*c.L*0.52,vx:-fx*220+(Math.random()-0.5)*70,vy:-fy*220+(Math.random()-0.5)*70,l:0.3,m:0.3,r:4,c:Math.random()<0.5?'#bfe4ff':'#ffffff'});
}
function wallHit(c,vn,nx,ny){
  if(BARREIRA&&vn>90)for(let k=0;k<Math.min(10,vn/40);k++)parts.push({x:c.x+nx*12,y:c.y+ny*12,vx:-nx*vn*0.3+(Math.random()-0.5)*260+c.vx*0.5,vy:-ny*vn*0.3+(Math.random()-0.5)*260+c.vy*0.5,l:0.3,m:0.3,r:1.8,c:'#f1f7fc'});
  if(vn<=90||c.hitCd>0)return;c.hitCd=0.18;const pl=cars[0];
  if(c===pl){shake=Math.max(shake,Math.min(16,vn/26));sfx.hit(vn);if(mode.ai===false&&state==='race'&&drift.chain>0&&vn>200){drift.chain=0;drift.t=0;drift.mult=1;drift.msg='Bateu! Combo perdido';drift.msgT=1.6}}
  else{const d=Math.hypot(c.x-pl.x,c.y-pl.y);if(d<500)sfx.hit(vn*(1-d/500)*0.6)}
}
const ghostRace=()=>!!NETRACE||(!!prof.recMode&&state!=='menu');
function collide(){
  if(ghostRace())return;
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];if(a.park||b.park)continue;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),R=a.r+b.r;
    if(d>0&&d<R){const ma=a.spec.mass,mb=b.spec.mass,o=R-d,ux=dx/d,uy=dy/d;a.x-=ux*o*mb/(ma+mb);a.y-=uy*o*mb/(ma+mb);b.x+=ux*o*ma/(ma+mb);b.y+=uy*o*ma/(ma+mb);
      const rv=(b.vx-a.vx)*ux+(b.vy-a.vy)*uy;if(rv<0){const imp=rv*1.2/(ma+mb);a.vx+=ux*imp*mb;a.vy+=uy*imp*mb;b.vx-=ux*imp*ma;b.vy-=uy*imp*ma;
        if(i===0&&state!=='menu'&&rv<-60&&a.hitCd<=0){a.hitCd=0.2;shake=Math.max(shake,Math.min(10,-rv/30));sfx.bump(-rv)}}}}
}
const prog=c=>c.fin!=null?1e9-c.fin:closed?c.laps*N+c.idx:c.idx;
const fmt=t=>{if(t==null)return'—';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(2)};
const gearOf=c=>{if(mode&&mode.drag&&c.gear)return c.gear;const G=MODELS[c.model].gears,s=Math.max(0,c.spd);let g=1;while(g<G.length-1&&s>G[g])g++;return g};

// pontuação de drift
function driftTick(dt){
  // raspando: colado no muro (até 16 de distância) e ainda de lado = pontos em dobro
  const p=cars[0],ok=p.drift>120&&p.spd>200&&p.dist<=LIM+1;drift.wall=ok&&p.dist>LIM-16;
  if(drift.wall&&Math.random()<0.6){const pp=P[p.idx],nx=(p.x-pp[0])/(p.dist||1),ny=(p.y-pp[1])/(p.dist||1);parts.push({x:p.x+nx*12,y:p.y+ny*12,vx:(Math.random()-0.5)*160+p.vx*0.4,vy:(Math.random()-0.5)*160+p.vy*0.4,l:0.25,m:0.25,r:1.6,c:'#f1f7fc'})}
  if(ok){drift.chain+=p.drift*p.spd*0.0035*drift.mult*dt*(drift.wall?2:1);drift.t+=dt;drift.mult=Math.min(5,1+Math.floor(drift.t/1.2)*0.5);drift.idle=0}
  else if(drift.chain>0){drift.idle+=dt;if(drift.idle>1.3)bankDrift()}
  drift.msgT-=dt;
}
function bankDrift(){if(drift.chain>0){drift.total+=Math.round(drift.chain);if(drift.chain>1500){drift.msg='+'+Math.round(drift.chain).toLocaleString('pt-BR');drift.msgT=1.2;sfx.lap()}}drift.chain=0;drift.t=0;drift.mult=1;drift.idle=0}

// ---------- áudio: motores com samples CC0 + efeitos sintetizados ----------
let A=null;const BUF={},NORM={};
function audioOn(){
  if(A)return;
  try{
    const ac=new AudioContext(),master=ac.createGain(),comp=ac.createDynamicsCompressor();
    master.gain.value=0;master.connect(ac.destination);
    // dois canais separados: motor+efeitos e música, cada um com seu volume
    const sfxBus=ac.createGain(),musBus=ac.createGain();sfxBus.gain.value=0;musBus.gain.value=0;comp.connect(sfxBus).connect(master);musBus.connect(master);
    const nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
    const osc=(type,f)=>{const o=ac.createOscillator();o.type=type;o.frequency.value=f;o.start();return o};
    const gainN=v=>{const g=ac.createGain();g.gain.value=v;return g};
    const filt=(type,f,q)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;return b};
    const noiseS=()=>{const s=ac.createBufferSource();s.buffer=nb;s.loop=true;s.start(0,Math.random()*2);return s};
    const sq=osc('triangle',1000),lfo=osc('sine',23),sqG=gainN(0);lfo.connect(gainN(70)).connect(sq.frequency);sq.connect(sqG);noiseS().connect(filt('bandpass',2200,3)).connect(gainN(0.5)).connect(sqG);sqG.connect(comp);
    const nzG=gainN(0);noiseS().connect(filt('highpass',2600,0.7)).connect(nzG).connect(comp);
    A={ac,master,comp,sfxBus,musBus,nb,sq,sqG,nzG,pv:null,av:null,avCar:null,boost:false};
    music();
    // trilha gravada (Darkness Road, CC0): normal e a versão acelerada da última volta
    const TR=['musica/trilha.ogg','musica/trilha_final.ogg'];A.trk=[];
    Promise.all(TR.map(u=>fetch(u).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>ac.decodeAudioData(b)))).then(bufs=>{
      bufs.forEach((buf,i)=>{let s=0;const d=buf.getChannelData(0);for(let k=0;k<d.length;k+=8)s+=d[k]*d[k];const g=ac.createGain();g.gain.value=0;
        const src=ac.createBufferSource();src.buffer=buf;src.loop=true;src.connect(g).connect(musBus);src.start();A.trk.push({g,norm:clamp(0.05/Math.sqrt(s/(d.length/8)),0.05,1)})});
      A.procG.gain.setTargetAtTime(0,ac.currentTime,0.6);setTimeout(()=>clearInterval(A.procT),4000)}).catch(()=>{});
    for(let i=0;i<6;i++)fetch('sons/motor_'+i+'.wav').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>ac.decodeAudioData(b)).then(buf=>{
      const d=buf.getChannelData(0);let s=0;for(let k=0;k<d.length;k+=4)s+=d[k]*d[k];NORM[i]=clamp(0.22/Math.sqrt(s/(d.length/4)),0.5,6);BUF[i]=buf;setVoices()}).catch(()=>{});
  }catch(e){A=null}
}
// ---------- trilha: darksynth gerado na hora (Lá menor, 104 BPM) ----------
function music(){
  const ac=A.ac,out=ac.createDynamicsCompressor(),mtof=m=>440*Math.pow(2,(m-69)/12);out.threshold.value=-18;out.ratio.value=4;A.procG=ac.createGain();out.connect(A.procG).connect(A.musBus);
  const dl=ac.createDelay(1),fb=ac.createGain(),dlf=ac.createBiquadFilter();const BPM=104,S16=60/BPM/4;
  dl.delayTime.value=S16*3;fb.gain.value=0.32;dlf.type='lowpass';dlf.frequency.value=2200;dl.connect(dlf).connect(fb).connect(dl);dlf.connect(out);
  // pad: 3 notas x 2 serras desafinadas, com "sidechain" no bumbo
  const padF=ac.createBiquadFilter(),padG=ac.createGain(),duck=ac.createGain();padF.type='lowpass';padF.frequency.value=900;padF.Q.value=0.7;padG.gain.value=0.035;padF.connect(padG).connect(duck).connect(out);
  const pad=[0,1,2].map(()=>[-7,7].map(d=>{const o=ac.createOscillator();o.type='sawtooth';o.detune.value=d;o.connect(padF);o.start();return o}));
  const bassF=ac.createBiquadFilter();bassF.type='lowpass';bassF.frequency.value=520;bassF.Q.value=4;bassF.connect(duck);
  const ROOT=[45,41,48,43],CH=[[57,60,64],[57,60,65],[55,60,64],[55,59,62]],ARP=[0,1,2,1,2,0,1,2];
  let step=0,next=ac.currentTime+0.1;
  const env=(node,t,a,peak,dec)=>{node.gain.setValueAtTime(0.0001,t);node.gain.linearRampToValueAtTime(peak,t+a);node.gain.exponentialRampToValueAtTime(0.0001,t+a+dec)};
  const hit=(t,s)=>{
    const bar=Math.floor(s/16)%4,cyc=Math.floor(s/64)%8,i=s%16,full=cyc>0&&cyc!==4,brk=cyc===4;
    if(i===0)pad.forEach((v,k)=>v.forEach(o=>o.frequency.setTargetAtTime(mtof(CH[bar][k]),t,0.06)));
    // bumbo
    if(i%4===0&&!brk){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+0.12);env(g,t,0.003,0.55,0.32);o.connect(g).connect(out);o.start(t);o.stop(t+0.4);
      duck.gain.setValueAtTime(0.25,t);duck.gain.linearRampToValueAtTime(1,t+S16*3)}
    // caixa
    if((i===4||i===12)&&full){const n=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();n.buffer=A.nb;f.type='bandpass';f.frequency.value=1900;f.Q.value=0.8;env(g,t,0.002,0.22,0.18);n.connect(f).connect(g).connect(out);n.start(t,Math.random());n.stop(t+0.25);
      const o=ac.createOscillator(),og=ac.createGain();o.type='triangle';o.frequency.value=190;env(og,t,0.002,0.12,0.09);o.connect(og).connect(out);o.start(t);o.stop(t+0.15)}
    // chimbal
    if(i%2===1&&!brk||(brk&&i%4===2)){const n=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();n.buffer=A.nb;f.type='highpass';f.frequency.value=7000;env(g,t,0.001,i%4===3?0.06:0.035,0.05);n.connect(f).connect(g).connect(out);n.start(t,Math.random());n.stop(t+0.08)}
    // baixo em semicolcheias (some no tempo do bumbo, dá o "pump")
    if(i%4!==0&&!brk){const o=ac.createOscillator(),g=ac.createGain();o.type='sawtooth';o.frequency.value=mtof(ROOT[bar]+(i%4===2?12:0));env(g,t,0.004,0.16,S16*0.9);o.connect(g).connect(bassF);o.start(t);o.stop(t+S16)}
    // arpejo com eco
    if(full&&cyc%2===1||cyc===3||cyc>=6){const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=mtof(CH[bar][ARP[i%8]]+12+(i>=8&&cyc>=6?12:0));env(g,t,0.003,0.028,S16*1.6);const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=2600;o.connect(f).connect(g);g.connect(out);g.connect(dl);o.start(t);o.stop(t+S16*2)}
  };
  A.procT=setInterval(()=>{if(!A)return;while(next<ac.currentTime+0.25){hit(next,step);step++;next+=S16}},60);
}
function voice(c){
  const ac=A.ac,def=MODELS[c.model].snd,lp=ac.createBiquadFilter(),g=ac.createGain(),b=BUF[def.f];
  lp.type='lowpass';lp.frequency.value=def.lp;g.gain.value=0;lp.connect(g).connect(A.comp);
  let s1,s2=null;
  if(b){s1=ac.createBufferSource();s1.buffer=b;s1.loop=true;s2=ac.createBufferSource();s2.buffer=b;s2.loop=true;const g2=ac.createGain();g2.gain.value=def.body;s1.connect(lp);s2.connect(g2).connect(lp);s1.start(0,Math.random()*b.duration);s2.start(0,Math.random()*b.duration)}
  else{s1=ac.createOscillator();s1.type='sawtooth';s1.connect(lp);s1.start()}
  let w=null;const tl=(c.parts&&c.parts.turbo)||0;
  if(tl){const o=ac.createOscillator(),wg=ac.createGain(),bp=ac.createBiquadFilter();o.type='sine';bp.type='bandpass';bp.frequency.value=3000;bp.Q.value=2;wg.gain.value=0;o.connect(bp).connect(wg).connect(A.comp);o.start();w={o,wg,tl}}
  return{s1,s2,lp,g,w,def,buf:!!b,norm:b?NORM[def.f]:0.4,gear:1,shift:0,model:c.model};
}
function kill(v){if(!v)return;try{v.g.gain.setTargetAtTime(0,A.ac.currentTime,0.04);if(v.w)v.w.wg.gain.setTargetAtTime(0,A.ac.currentTime,0.04);setTimeout(()=>{try{v.s1.stop();v.s2&&v.s2.stop();v.w&&v.w.o.stop()}catch(e){}},400)}catch(e){}}
function setVoices(){if(!A||!cars.length)return;kill(A.pv);A.pv=voice(cars[0]);kill(A.av);A.av=null;A.avCar=null}
function drive(v,c,vol,dt){
  const t=A.ac.currentTime,G=MODELS[c.model].gears,s=Math.max(0,c.spd),g=gearOf(c);
  if(g>v.gear){v.shift=0.1;if(v.w&&c.thr)burst(0.28,'bandpass',4200,900,0.035*v.w.tl,1.2)}v.gear=g;v.shift=Math.max(0,v.shift-dt);
  const rpm=mode.drag&&c.gear?clamp(c.rpm,0,1.1):clamp((s-G[g-1])/(G[g]-G[g-1]),0,1.15),r=v.def.rate*(0.55+rpm*0.9+g*0.035+(c.boost?0.08:0));
  if(v.buf){v.s1.playbackRate.setTargetAtTime(r,t,0.04);v.s2.playbackRate.setTargetAtTime(r*0.5,t,0.04)}else v.s1.frequency.setTargetAtTime(45+r*90,t,0.04);
  v.lp.frequency.setTargetAtTime(v.def.lp*(0.35+c.thr*0.65),t,0.06);
  const lim=mode.drag&&c.rpm>=0.99&&c.thr&&Math.random()<0.5?0.4:1;
  v.g.gain.setTargetAtTime(vol*v.norm*(0.55+c.thr*0.45)*(v.shift>0?0.35:1)*lim,t,v.shift>0||lim<1?0.015:0.06);
  if(v.w){v.w.o.frequency.setTargetAtTime(1600+rpm*2600+g*150,t,0.05);v.w.wg.gain.setTargetAtTime(vol*0.03*v.w.tl*c.thr*Math.min(1,s/200),t,0.08)}
}
function burst(dur,type,f0,f1,vol,q){
  if(!A)return;const ac=A.ac,t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=A.nb;f.type=type;f.Q.value=q||1;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  s.connect(f).connect(g).connect(A.comp);s.start(t,Math.random());s.stop(t+dur+0.05);
}
function tone(f,dur,vol,type,f1,delay){
  if(!A)return;const ac=A.ac,t=ac.currentTime+(delay||0),o=ac.createOscillator(),g=ac.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(vol,t+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g).connect(A.comp);o.start(t);o.stop(t+dur+0.05);
}
const sfx={
  hit:v=>{const k=Math.min(1,v/520);burst(0.22+k*0.25,'lowpass',1800,180,0.08+k*0.3);tone(95,0.28,0.12+k*0.35,'sine',38);if(k>0.5)burst(0.12,'highpass',3000,5000,0.06)},
  bump:v=>{const k=Math.min(1,v/400);burst(0.15,'lowpass',1200,250,0.05+k*0.18);tone(120,0.15,0.08+k*0.2,'sine',60)},
  whoosh:()=>burst(0.55,'bandpass',350,3400,0.16,1.5),
  beep:hi=>tone(hi?880:440,hi?0.55:0.2,0.09,'square'),
  lap:()=>{tone(660,0.14,0.08,'triangle');tone(990,0.24,0.08,'triangle',0,0.11)},
  finish:()=>[523,659,784,1047].forEach((f,i)=>tone(f,0.4,0.09,'triangle',0,i*0.12)),
  up:()=>[392,523,659,784,1047].forEach((f,i)=>tone(f,0.35,0.08,'triangle',0,i*0.09))
};
function audio(dt){
  if(!A)return;const t=A.ac.currentTime,T=(p,v,k)=>p.setTargetAtTime(v,t,k),pl=cars[0],inMenu=state==='menu';
  T(A.master.gain,muted?0:1,0.08);T(A.sfxBus.gain,paused||inMenu?0:prof.vol*0.55,0.08);T(A.musBus.gain,prof.mus*0.45*(paused?0.5:1),0.3);
  if(A.trk&&A.trk.length===2){let fin=false;
    if(pl&&mode&&(state==='race'||state==='done')){fin=mode.drag||(closed?mode.laps>1&&pl.laps+1>=mode.laps:(pl.idx-startIdx)/(finishIdx-startIdx)>0.65)}
    A.trk.forEach((x,i)=>T(x.g.gain,(i===(fin?1:0)?1:0)*x.norm,0.7))}
  if(!A.pv||!pl)return;
  drive(A.pv,pl,0.36,dt);
  let nc=null,nd=1e9;for(const c of cars)if(c!==pl){const d=Math.hypot(c.x-pl.x,c.y-pl.y);if(d<nd){nd=d;nc=c}}
  if(nc&&nc!==A.avCar){kill(A.av);A.av=voice(nc);A.avCar=nc}
  if(A.av)drive(A.av,nc,Math.max(0,1-nd/650)*0.28,dt);
  const s=Math.max(0,pl.spd),sk=Math.min(1,Math.max(0,(pl.drift-140)/260))*(s>100?1:0)+(pl.brk&&s>450?0.35:0);
  T(A.sqG.gain,Math.min(1,sk)*0.05,0.05);T(A.sq.frequency,850+sk*350,0.1);
  if(pl.boost&&!A.boost)sfx.whoosh();A.boost=pl.boost;
  T(A.nzG.gain,pl.boost?0.045:0,0.06);
}

// ---------- desenho dos carros ----------
function rr(g,x,y,w,h,r){g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h)}
function poly(g,pts){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()}
function bodyGrad(g,c,hw){const gr=g.createLinearGradient(0,-hw,0,hw);gr.addColorStop(0,c.dark);gr.addColorStop(0.22,c.col);gr.addColorStop(0.5,c.lite);gr.addColorStop(0.78,c.col);gr.addColorStop(1,c.dark);return gr}
function glass(g,pts,hi){const xs=pts.map(p=>p[0]),gr=g.createLinearGradient(Math.min(...xs),-8,Math.max(...xs),8);gr.addColorStop(0,'#0a1219');gr.addColorStop(0.45,hi?'#2f4459':'#17242f');gr.addColorStop(0.55,'#0e1821');gr.addColorStop(1,'#0a1219');g.fillStyle=gr;poly(g,pts);g.fill()}
function roofNum(g,c,x,r){g.fillStyle=c.nb||c.stripe;g.beginPath();g.arc(x,0,r,0,7);g.fill();g.save();g.translate(x,0);g.rotate(Math.PI/2);g.fillStyle=c.lite;g.font='700 '+(r*1.25).toFixed(1)+'px "Chakra Petch",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(c.num,0,0.3);g.restore()}
function tails(g,c,x,y,w,h){g.fillStyle=c.brk?'#ff4a4a':'#7a2029';g.fillRect(x,-y-h,w,h);g.fillRect(x,y,w,h)}
const BODY={
  hatch(g,c){ // compacto, traseira reta, teto comprido
    g.fillStyle=bodyGrad(g,c,10);rr(g,-20,-10,40,20,[3,7,7,3]);g.fill();g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1;g.stroke();
    g.fillStyle=c.stripe;g.fillRect(-20,-10,40,2);g.fillRect(-20,8,40,2);
    glass(g,[[5,-8.3],[11,-7],[11,7],[5,8.3]],1);glass(g,[[-17,-7.5],[-14,-8.3],[-14,8.3],[-17,7.5]]);
    g.fillStyle=c.lite;rr(g,-14,-8,19,16,2);g.fill();g.fillStyle='#0b141c';g.fillRect(-12,-9.6,15,1.6);g.fillRect(-12,8,15,1.6);
    roofNum(g,c,-4.5,4.6);g.fillStyle=c.dark;g.fillRect(-18,-8,2,16);
    g.fillStyle='#f6fbff';g.beginPath();g.arc(17.5,-6,2.1,0,7);g.arc(17.5,6,2.1,0,7);g.fill();
    tails(g,c,-20.2,5,1.6,4);g.fillStyle=c.dark;g.fillRect(3,-11.6,3,2);g.fillRect(3,9.6,3,2);
  },
  coupe(g,c){ // o clássico do jogo
    g.fillStyle=bodyGrad(g,c,11);g.beginPath();g.moveTo(-21,-10);g.quadraticCurveTo(-23,-10.5,-23,-8);g.lineTo(-23,8);g.quadraticCurveTo(-23,10.5,-21,10);g.lineTo(-10,11);g.lineTo(10,11);g.quadraticCurveTo(21,10.5,24,5);g.lineTo(24,-5);g.quadraticCurveTo(21,-10.5,10,-11);g.lineTo(-10,-11);g.closePath();g.fill();
    g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1;g.stroke();
    g.fillStyle=c.stripe;g.fillRect(9,-3.4,14,2.2);g.fillRect(9,1.2,14,2.2);g.fillRect(-23,-3.4,8,2.2);g.fillRect(-23,1.2,8,2.2);
    g.strokeStyle='rgba(0,0,0,.3)';g.beginPath();g.moveTo(10,-7);g.lineTo(20,-5.5);g.moveTo(10,7);g.lineTo(20,5.5);g.stroke();
    glass(g,[[2,-8.6],[9.5,-7],[9.5,7],[2,8.6]],1);glass(g,[[-14,-7],[-9,-8.4],[-9,8.4],[-14,7]]);
    g.fillStyle='#0b141c';g.fillRect(-8,-10.2,9,1.8);g.fillRect(-8,8.4,9,1.8);
    g.fillStyle=c.lite;rr(g,-9,-8,11,16,2.5);g.fill();roofNum(g,c,-3.5,5);
    g.fillStyle=c.dark;g.fillRect(3,-13,3.5,2.4);g.fillRect(3,10.6,3.5,2.4);
    g.fillStyle=c.dark;g.fillRect(-22,-11.5,3.5,23);g.fillStyle='#070b0f';g.fillRect(-23.5,-12,2,4);g.fillRect(-23.5,8,2,4);
    g.fillStyle='#f6fbff';poly(g,[[21,-8.5],[23.5,-5.5],[23.5,-3.5],[20.5,-5.5]]);g.fill();poly(g,[[21,8.5],[23.5,5.5],[23.5,3.5],[20.5,5.5]]);g.fill();
    tails(g,c,-23.2,4,1.6,5);
  },
  muscle(g,c){ // capô longo, tomada de ar, faixas duplas
    g.fillStyle=bodyGrad(g,c,12);rr(g,-25,-12,50,24,[3,4,4,3]);g.fill();g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=1;g.stroke();
    g.fillStyle=c.stripe;g.fillRect(-25,-4.5,50,3);g.fillRect(-25,1.5,50,3);
    glass(g,[[2,-10],[9,-8.5],[9,8.5],[2,10]],1);glass(g,[[-17,-8.5],[-12,-10],[-12,10],[-17,8.5]]);
    g.fillStyle=c.lite;rr(g,-12,-10,14,20,2);g.fill();g.fillStyle=c.stripe;g.fillRect(-12,-4.5,14,3);g.fillRect(-12,1.5,14,3);roofNum(g,c,-5,5);
    g.fillStyle=c.dark;rr(g,11,-3.5,9,7,1.5);g.fill();g.fillStyle='#070b0f';g.fillRect(19,-2.5,1.2,5);g.strokeStyle='#0b141c';g.beginPath();for(let k=0;k<3;k++){g.moveTo(12.5,-2+k*2);g.lineTo(18,-2+k*2)}g.stroke();
    g.fillStyle=c.dark;g.fillRect(-25,-11,2,22);
    g.fillStyle='#f6fbff';g.fillRect(22.5,-10,2.4,3);g.fillRect(22.5,-6,2.4,3);g.fillRect(22.5,3,2.4,3);g.fillRect(22.5,7,2.4,3);
    g.fillStyle=c.brk?'#ff4a4a':'#7a2029';g.fillRect(-25.3,-10,1.4,20);g.fillStyle=c.dark;g.fillRect(4,-14,3,2.5);g.fillRect(4,11.5,3,2.5);
  },
  jdm(g,c){ // para-lamas alargados, asa grande, faixa diagonal
    g.fillStyle=c.dark;for(const x of[13,-12])for(const s of[-1,1]){g.beginPath();g.ellipse(x,s*10.2,7,2.6,0,0,7);g.fill()}
    g.fillStyle=bodyGrad(g,c,11);g.beginPath();g.moveTo(-20,-10);g.lineTo(14,-10.5);g.quadraticCurveTo(21,-10,22,-4);g.lineTo(22,4);g.quadraticCurveTo(21,10,14,10.5);g.lineTo(-20,10);g.quadraticCurveTo(-22,10,-22,8);g.lineTo(-22,-8);g.quadraticCurveTo(-22,-10,-20,-10);g.closePath();g.fill();
    g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1;g.stroke();
    g.save();g.clip();g.fillStyle=c.stripe;poly(g,[[6,-12],[12,-12],[0,12],[-6,12]]);g.fill();g.restore();
    glass(g,[[2,-8.4],[9,-7],[9,7],[2,8.4]],1);glass(g,[[-13,-7],[-9,-8.2],[-9,8.2],[-13,7]]);
    g.fillStyle=c.lite;rr(g,-9,-8,11,16,2);g.fill();roofNum(g,c,-3.5,4.6);
    g.fillStyle='#070b0f';g.fillRect(-21,-13,3.5,26);g.fillStyle=c.dark;g.fillRect(-22.5,-13.5,6,2.5);g.fillRect(-22.5,11,6,2.5);
    g.fillStyle=c.dark;poly(g,[[19,-10.5],[22,-12.5],[22,-10]]);g.fill();poly(g,[[19,10.5],[22,12.5],[22,10]]);g.fill();
    g.fillStyle='#f6fbff';g.fillRect(20,-8,2,3.5);g.fillRect(20,4.5,2,3.5);
    tails(g,c,-22.2,4,1.4,4.5);g.fillStyle=c.dark;g.fillRect(3,-12.2,3,2);g.fillRect(3,10.2,3,2);
  },
  super(g,c){ // cunha: bico fino, cabine à frente, tampa do motor com aletas
    g.fillStyle=bodyGrad(g,c,11.5);g.beginPath();g.moveTo(24,-4);g.quadraticCurveTo(22,-9,10,-11);g.lineTo(-20,-11.5);g.quadraticCurveTo(-24,-11,-24,-8);g.lineTo(-24,8);g.quadraticCurveTo(-24,11,-20,11.5);g.lineTo(10,11);g.quadraticCurveTo(22,9,24,4);g.closePath();g.fill();
    g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=1;g.stroke();
    g.fillStyle='#070b0f';poly(g,[[-2,-11.4],[-10,-11.4],[-6,-8]]);g.fill();poly(g,[[-2,11.4],[-10,11.4],[-6,8]]);g.fill();
    glass(g,[[4,-7.5],[13,-5.5],[13,5.5],[4,7.5]],1);
    g.fillStyle='#0e1821';g.beginPath();g.ellipse(-1,0,7,7.5,0,0,7);g.fill();g.fillStyle='#2f4459';g.beginPath();g.ellipse(1,-2.5,3,1.5,0,0,7);g.fill();
    g.fillStyle=c.dark;rr(g,-20,-6,13,12,2);g.fill();g.strokeStyle=c.lite;g.lineWidth=1;g.beginPath();for(let k=0;k<5;k++){g.moveTo(-19+k*2.6,-5);g.lineTo(-19+k*2.6,5)}g.stroke();
    g.fillStyle=c.stripe;g.fillRect(14,-1,10,2);
    g.fillStyle='#070b0f';g.fillRect(-24.5,-9,2.5,18);
    g.strokeStyle='#f6fbff';g.lineWidth=1.6;g.beginPath();g.moveTo(19,-8.5);g.lineTo(23,-4.5);g.moveTo(19,8.5);g.lineTo(23,4.5);g.stroke();
    g.fillStyle=c.brk?'#ff4a4a':'#7a2029';g.fillRect(-24.3,-10,1.3,6);g.fillRect(-24.3,4,1.3,6);
    g.save();g.translate(-14,0);g.rotate(Math.PI/2);g.fillStyle=c.stripe;g.font='700 7px "Chakra Petch",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(c.num,0,8.5);g.restore();
  }};
Object.assign(BODY,{
  pickup(g,c){ // picape: cabine na frente, caçamba aberta atrás
    g.fillStyle=bodyGrad(g,c,12.5);rr(g,-26,-12.5,52,25,[2,5,5,2]);g.fill();g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=1;g.stroke();
    g.fillStyle='#0d151c';rr(g,-24,-10.5,22,21,1.5);g.fill();g.strokeStyle='#ffffff18';g.beginPath();for(let k=0;k<5;k++){g.moveTo(-23,-8+k*4);g.lineTo(-3,-8+k*4)}g.stroke();
    g.fillStyle=c.stripe;g.fillRect(-2,-12.5,28,2.2);g.fillRect(-2,10.3,28,2.2);
    glass(g,[[10,-10],[16,-8.5],[16,8.5],[10,10]],1);glass(g,[[-1,-9],[1,-10],[1,10],[-1,9]]);
    g.fillStyle=c.lite;rr(g,1,-10,9,20,2);g.fill();roofNum(g,c,5.5,4.6);
    g.fillStyle=c.dark;g.fillRect(18,-4,7,8);g.fillStyle='#f6fbff';g.fillRect(24,-11,2,4);g.fillRect(24,7,2,4);
    tails(g,c,-26.2,7,1.6,4);g.fillStyle=c.dark;g.fillRect(11,-14,3,2);g.fillRect(11,12,3,2);
  },
  rally(g,c){ // hatch de rali: entrada no teto, faróis auxiliares, asa
    g.fillStyle=bodyGrad(g,c,10.5);rr(g,-21,-10.5,42,21,[3,6,6,3]);g.fill();g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1;g.stroke();
    g.fillStyle=c.stripe;g.fillRect(-21,-1.5,42,3);
    glass(g,[[5,-8.6],[11,-7.2],[11,7.2],[5,8.6]],1);glass(g,[[-18,-7.5],[-15,-8.6],[-15,8.6],[-18,7.5]]);
    g.fillStyle=c.lite;rr(g,-15,-8.5,20,17,2);g.fill();g.fillStyle=c.dark;rr(g,-4,-2.5,6,5,1);g.fill();roofNum(g,c,-10,4.4);
    g.fillStyle=c.dark;rr(g,12,-3,6,6,1);g.fill();
    g.fillStyle='#f6fbff';for(const y of[-7.5,-2.5,2.5,7.5]){g.beginPath();g.arc(21.6,y,1.7,0,7);g.fill()}
    g.fillStyle='#070b0f';g.fillRect(-19.5,-12,2.5,24);
    g.fillStyle=c.dark;g.fillRect(-17,-12.5,3,2);g.fillRect(-17,10.5,3,2);g.fillRect(9,-12.5,3,2);g.fillRect(9,10.5,3,2);
    tails(g,c,-21.2,5,1.4,4);
  },
  classic(g,c){ // GT dos anos 60: capô enorme, para-lamas redondos, cromados
    g.fillStyle=bodyGrad(g,c,11);g.beginPath();g.moveTo(-23,-9);g.quadraticCurveTo(-25,-9,-25,-6);g.lineTo(-25,6);g.quadraticCurveTo(-25,9,-23,9);g.lineTo(-14,11);g.lineTo(-4,10);g.lineTo(10,10);g.lineTo(18,11);g.quadraticCurveTo(25,10,25,4);g.lineTo(25,-4);g.quadraticCurveTo(25,-10,18,-11);g.lineTo(10,-10);g.lineTo(-4,-10);g.lineTo(-14,-11);g.closePath();g.fill();
    g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1;g.stroke();
    g.fillStyle=c.stripe;g.fillRect(-1,-1.6,26,3.2);
    glass(g,[[-4,-8],[2,-6.8],[2,6.8],[-4,8]],1);glass(g,[[-17,-6.5],[-14,-7.8],[-14,7.8],[-17,6.5]]);
    g.fillStyle=c.lite;rr(g,-14,-7.8,10,15.6,3);g.fill();roofNum(g,c,-9,4.3);
    g.fillStyle='#c9d4de';g.fillRect(24.6,-8,1.4,16);g.fillRect(-26,-7,1.4,14);
    g.fillStyle='#f6fbff';g.beginPath();g.arc(21,-7.5,2.4,0,7);g.arc(21,7.5,2.4,0,7);g.fill();
    g.fillStyle=c.dark;g.fillRect(8,-3.5,9,1.2);g.fillRect(8,2.3,9,1.2);
    tails(g,c,-25.4,4,1.2,3.5);
  },
  proto(g,c){ // protótipo de Le Mans: cockpit bolha, barbatana, asa enorme
    g.fillStyle=c.dark;for(const x of[15,-14])for(const s of[-1,1]){g.beginPath();g.ellipse(x,s*9.5,8,3,0,0,7);g.fill()}
    g.fillStyle=bodyGrad(g,c,12);g.beginPath();g.moveTo(25,-3);g.quadraticCurveTo(24,-10,14,-12);g.lineTo(-20,-12);g.lineTo(-25,-10);g.lineTo(-25,10);g.lineTo(-20,12);g.lineTo(14,12);g.quadraticCurveTo(24,10,25,3);g.closePath();g.fill();
    g.strokeStyle='rgba(0,0,0,.4)';g.lineWidth=1;g.stroke();
    g.fillStyle=c.stripe;poly(g,[[25,-1.5],[8,-4],[8,4],[25,1.5]]);g.fill();
    g.fillStyle='#0e1821';g.beginPath();g.ellipse(3,0,9,5.5,0,0,7);g.fill();glass(g,[[6,-4.5],[11,-3],[11,3],[6,4.5]],1);
    g.fillStyle=c.lite;g.fillRect(-19,-0.8,13,1.6);
    g.fillStyle='#070b0f';g.fillRect(-25.5,-12.5,4,25);g.fillStyle=c.stripe;g.fillRect(-25.5,-12.5,4,2);g.fillRect(-25.5,10.5,4,2);
    g.strokeStyle='#f6fbff';g.lineWidth=1.8;g.beginPath();g.moveTo(17,-10);g.lineTo(22,-7);g.moveTo(17,10);g.lineTo(22,7);g.stroke();
    g.fillStyle=c.brk?'#ff4a4a':'#7a2029';g.fillRect(-21.5,-11,1.2,22);
    g.save();g.translate(-12,-6);g.rotate(Math.PI/2);g.fillStyle=c.nb||c.stripe;g.font='700 6px "Chakra Petch",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(c.num,0,0);g.restore();
  }});
function drawCar(g,c,label){
  const m=MODELS[c.model],hl=m.L/2,hw=m.Wd/2;
  g.save();g.translate(c.x,c.y);g.rotate(c.a);
  g.fillStyle='rgba(0,0,0,.5)';rr(g,-hl+2,-hw+2,m.L+4,m.Wd+3,7);g.fill();
  for(const wx of[hl*0.6,-hl*0.56])for(const sy of[-1,1]){g.save();g.translate(wx,sy*(hw-0.3));if(wx>0)g.rotate(c.steer*0.45);g.fillStyle='#05080b';g.fillRect(-5.5,-2.9,11,5.8);g.fillStyle='#3a4b5c';g.fillRect(-2,-0.6,4,1.2);g.restore()}
  BODY[c.model](g,c);
  g.restore();
  if(label){g.save();g.translate(c.x,c.y);g.rotate(-viewRot);
    if(c.ai){g.font='700 13px "Chakra Petch",sans-serif';g.textAlign='center';g.fillStyle='#c9d7e3bb';g.fillText(c.nm,0,-30)}
    else{g.fillStyle='#8fd0ff';g.beginPath();g.moveTo(-7,-38);g.lineTo(7,-38);g.lineTo(0,-30);g.closePath();g.fill()}
    g.restore()}
}

// ---------- desenho do mundo ----------
let vw=0,vh=0,dpr=1,cam={x:0,y:0,z:1},view={x0:0,y0:0,x1:0,y1:0},viewRot=0,camR=0,eye={x:0,y:0};
// câmera 3D: o canvas é maior que a tela e inclinado com perspectiva CSS (a parte de cima vira o horizonte)
function applyCam(){document.body.classList.toggle('tilt',state!=='menu'&&prof.cam==='tilt');$('g3').hidden=!(R3&&(prof.cam==='3d'||!$('garage').hidden));resize()}
function resize(){const t=document.body.classList.contains('tilt');dpr=Math.min(t?1.25:2,window.devicePixelRatio||1);vw=cv.clientWidth||innerWidth;vh=cv.clientHeight||innerHeight;cv.width=vw*dpr;cv.height=vh*dpr;if(R3)R3.resize()}
addEventListener('resize',resize);resize();
const vis=(x,y,m)=>x>view.x0-m&&x<view.x1+m&&y>view.y0-m&&y<view.y1+m;
function path(d){cx.beginPath();for(let i=0;i<N;i++){const x=P[i][0]+NX[i]*d,y=P[i][1]+NY[i]*d;i?cx.lineTo(x,y):cx.moveTo(x,y)}if(closed)cx.closePath()}
const par=(x,y,h)=>[(x-eye.x)*h*0.0016,(y-eye.y)*h*0.0016];
function across(i,d,w,col){const[ax,ay]=off(i,-d),[bx2,by2]=off(i,d);cx.strokeStyle=col;cx.lineWidth=w;cx.beginPath();cx.moveTo(ax,ay);cx.lineTo(bx2,by2);cx.stroke()}

function drawGround(){
  cx.fillStyle=pGround;cx.fillRect(view.x0,view.y0,view.x1-view.x0,view.y1-view.y0);
  cx.strokeStyle='#ffffff08';cx.lineWidth=26;cx.beginPath();
  for(let x=Math.floor(view.x0/520)*520;x<view.x1;x+=520){cx.moveTo(x,view.y0);cx.lineTo(x,view.y1)}
  for(let y=Math.floor(view.y0/520)*520;y<view.y1;y+=520){cx.moveTo(view.x0,y);cx.lineTo(view.x1,y)}cx.stroke();
  cx.lineJoin='round';cx.lineCap='butt';
  path(0);cx.strokeStyle=pSide;cx.lineWidth=SIDE*2;cx.stroke();
  cx.lineWidth=2;cx.strokeStyle=C.sideLine;path(SIDE);cx.stroke();path(-SIDE);cx.stroke();
  cx.fillStyle='rgba(0,0,0,.35)';for(const t of T)if(vis(t.x,t.y,60)){cx.beginPath();cx.arc(t.x+7,t.y+9,t.r,0,7);cx.fill()}
  for(const t of TIRE)if(vis(t.st[3][0],t.st[3][1],100))for(const[x,y]of t.st){cx.fillStyle='#070b0f';cx.beginPath();cx.arc(x,y,9,0,7);cx.fill();cx.strokeStyle='#2c3d4e';cx.lineWidth=2;cx.stroke();cx.fillStyle='#1a2633';cx.beginPath();cx.arc(x,y,3.5,0,7);cx.fill()}
}
function drawTrack(){
  path(0);cx.strokeStyle=pRun;cx.lineWidth=WALL*2;cx.stroke();
  if(BARREIRA){
    cx.strokeStyle='rgba(0,0,0,.45)';cx.lineWidth=12;path(WALL+5);cx.stroke();path(-WALL-5);cx.stroke();
    for(const s of[1,-1]){path(s*WALL);cx.strokeStyle=C.wallB;cx.lineWidth=9;cx.stroke();cx.setLineDash([22,22]);cx.strokeStyle=C.wallA;cx.stroke();cx.setLineDash([]);cx.strokeStyle=C.wallTop;cx.lineWidth=1.5;path(s*(WALL-4.5));cx.stroke()}
    if(!closed)for(const i of[0,N-1]){across(i,WALL+4,10,C.wallB);cx.setLineDash([22,22]);across(i,WALL+4,10,C.wallA);cx.setLineDash([])}
  }
  path(0);cx.strokeStyle=pRoad;cx.lineWidth=W;cx.stroke();
  for(const i of CURB){if(!vis(P[i][0],P[i][1],120)||(!closed&&i>=N-1))continue;const j=idxAt(i+1);cx.fillStyle=Math.floor(i/2)%2?C.curbA:C.curbB;
    for(const s of[1,-1]){poly(cx,[off(i,s*(EDGE-2)),off(j,s*(EDGE-2)),off(j,s*(EDGE+11)),off(i,s*(EDGE+11))]);cx.fill()}}
  cx.strokeStyle='#b4c6d699';cx.lineWidth=3;path(EDGE-8);cx.stroke();path(-EDGE+8);cx.stroke();
  cx.setLineDash([40,46]);cx.strokeStyle='#b4c6d644';cx.lineWidth=4;path(0);cx.stroke();cx.setLineDash([]);
  // linhas de largada e chegada
  const check=i=>{cx.save();cx.translate(P[i][0],P[i][1]);cx.rotate(ang[i]);for(let r=0;r<2;r++)for(let k=-EDGE;k<EDGE;k+=15){cx.fillStyle=((k+EDGE)/15+r)%2<1?'#e9f0f6':'#0c151e';cx.fillRect(r*15-15,k,15,15)}cx.restore()};
  check(finishIdx);if(!closed)across(startIdx,EDGE,5,'#e9f0f6cc');
  cx.strokeStyle='#e9f0f699';cx.lineWidth=3;
  for(const g of GRID.slice(0,cars.length)){const[x,y]=off(g.idx,g.lane);cx.save();cx.translate(x,y);cx.rotate(ang[g.idx]);cx.beginPath();cx.moveTo(30,-16);cx.lineTo(30,16);cx.moveTo(30,-16);cx.lineTo(18,-16);cx.moveTo(30,16);cx.lineTo(18,16);cx.stroke();cx.restore()}
  cx.lineWidth=5;cx.lineCap='round';
  for(const s of skids){if(!vis(s.x1,s.y1,20))continue;cx.strokeStyle='rgba(4,8,12,'+Math.min(0.6,s.l*0.13)+')';cx.beginPath();cx.moveTo(s.x1,s.y1);cx.lineTo(s.x2,s.y2);cx.stroke()}
  cx.lineCap='butt';
}
function drawLights(){
  cx.globalCompositeOperation='lighter';
  for(const l of LMP){if(!vis(l.hx,l.hy,200))continue;const g=cx.createRadialGradient(l.hx,l.hy,0,l.hx,l.hy,190);g.addColorStop(0,'rgba('+C.light+',.16)');g.addColorStop(1,'rgba('+C.light+',0)');cx.fillStyle=g;cx.fillRect(l.hx-190,l.hy-190,380,380)}
  for(const c of cars){if(!vis(c.x,c.y,260))continue;const fx=Math.cos(c.a),fy=Math.sin(c.a),h=c.L/2,sx=c.x+fx*h,sy=c.y+fy*h;
    const g=cx.createLinearGradient(sx,sy,sx+fx*200,sy+fy*200);g.addColorStop(0,'rgba('+C.light+',.22)');g.addColorStop(1,'rgba('+C.light+',0)');
    cx.fillStyle=g;cx.beginPath();cx.moveTo(sx-fy*9,sy+fx*9);cx.lineTo(sx+fx*200-fy*70,sy+fy*200+fx*70);cx.lineTo(sx+fx*200+fy*70,sy+fy*200-fx*70);cx.lineTo(sx+fy*9,sy-fx*9);cx.closePath();cx.fill();
    if(c.brk){const bx2=c.x-fx*h,by2=c.y-fy*h,r=cx.createRadialGradient(bx2,by2,0,bx2,by2,40);r.addColorStop(0,'rgba(255,70,70,.35)');r.addColorStop(1,'rgba(255,70,70,0)');cx.fillStyle=r;cx.fillRect(bx2-40,by2-40,80,80)}}
  cx.globalCompositeOperation='source-over';
}
function drawStand(){
  const s=stand;if(!vis(s.c[0],s.c[1],400))return;
  cx.save();cx.translate(s.c[0],s.c[1]);cx.rotate(s.a);
  cx.fillStyle='rgba(0,0,0,.4)';cx.fillRect(-s.l/2+10,-s.d/2+12,s.l,s.d);
  cx.fillStyle='#16232f';cx.fillRect(-s.l/2,-s.d/2,s.l,s.d);
  cx.strokeStyle='#22344488';cx.lineWidth=2;for(let y=-s.d/2+10;y<s.d/2;y+=11){cx.beginPath();cx.moveTo(-s.l/2,y);cx.lineTo(s.l/2,y);cx.stroke()}
  for(const[x,y,v]of s.crowd){cx.fillStyle=v<0.33?'#8aa0b4':v<0.66?'#4f667c':'#c6d3de';cx.fillRect(x,y,3,3)}
  cx.fillStyle='#2a3d50';cx.fillRect(-s.l/2,STAND_S>0?-s.d/2-6:s.d/2,s.l,6);
  cx.restore();
}
function drawBuildings(){
  for(const b of B){if(!vis(b.x,b.y,Math.max(b.w,b.h)+150))continue;
    const[ox,oy]=par(b.x,b.y,b.ht),hw=b.w/2,hh=b.h/2,F=[[b.x-hw,b.y-hh],[b.x+hw,b.y-hh],[b.x+hw,b.y+hh],[b.x-hw,b.y+hh]],R=F.map(([x,y])=>[x+ox,y+oy]);
    cx.fillStyle='rgba(0,0,0,.4)';poly(cx,F.map(([x,y])=>[x+b.ht*0.18,y+b.ht*0.24]));cx.fill();
    let s=b.win;
    for(let k=0;k<4;k++){const a=F[k],bb=F[(k+1)%4],c2=R[(k+1)%4],d=R[k];cx.fillStyle=C.faces[k];poly(cx,[a,bb,c2,d]);cx.fill();
      for(let t=0.12;t<0.9;t+=0.13)for(let v=0.3;v<0.9;v+=0.3){s=(s*9301+49297)%233280;if(s%4)continue;
        const px=a[0]+(bb[0]-a[0])*t,py=a[1]+(bb[1]-a[1])*t,qx=d[0]+(c2[0]-d[0])*t,qy=d[1]+(c2[1]-d[1])*t;
        cx.fillStyle='rgba('+C.light+',.55)';cx.fillRect(px+(qx-px)*v-1.5,py+(qy-py)*v-1.5,3,3)}}
    cx.fillStyle=C.bRoof;poly(cx,R);cx.fill();cx.strokeStyle=C.bRim;cx.lineWidth=3;cx.stroke();
    for(const[x,y,w,h]of b.box){const[ux,uy]=par(b.x+x,b.y+y,b.ht+10);cx.fillStyle='#243649';cx.fillRect(b.x+x+ux-w/2,b.y+y+uy-h/2,w,h);cx.fillStyle='#2f4559';cx.fillRect(b.x+x+ux-w/2,b.y+y+uy-h/2,w,2)}
  }
}
function drawTrees(){for(const t of T){if(!vis(t.x,t.y,80))continue;const[ox,oy]=par(t.x,t.y,t.ht);cx.fillStyle=C.tree;cx.beginPath();cx.arc(t.x+ox,t.y+oy,t.r,0,7);cx.fill();cx.fillStyle=C.treeHi;cx.beginPath();cx.arc(t.x+ox-t.r*0.25,t.y+oy-t.r*0.25,t.r*0.55,0,7);cx.fill()}}
function drawOverhead(){
  for(const l of LMP){if(!vis(l.x,l.y,80))continue;
    cx.strokeStyle='#3a4e62';cx.lineWidth=3;cx.beginPath();cx.moveTo(l.x,l.y);cx.lineTo(l.hx,l.hy);cx.stroke();
    cx.fillStyle='#1e2c3a';cx.beginPath();cx.arc(l.x,l.y,4,0,7);cx.fill();
    cx.shadowColor='#d8ecff';cx.shadowBlur=14;cx.fillStyle='#eef6fd';cx.fillRect(l.hx-4,l.hy-4,8,8);cx.shadowBlur=0}
  const gi=startIdx;if(!vis(P[gi][0],P[gi][1],300))return;
  const[ax,ay]=off(gi,-WALL-6),[bx2,by2]=off(gi,WALL+6);
  cx.lineCap='butt';cx.strokeStyle='rgba(0,0,0,.4)';cx.lineWidth=14;cx.beginPath();cx.moveTo(ax+14,ay+18);cx.lineTo(bx2+14,by2+18);cx.stroke();
  cx.strokeStyle='#243545';cx.lineWidth=14;cx.beginPath();cx.moveTo(ax,ay);cx.lineTo(bx2,by2);cx.stroke();cx.strokeStyle='#3a5068';cx.lineWidth=2;cx.stroke();
  const lit=state==='count'?(countT>2.2?1:countT>1.2?2:countT>0.2?3:0):0;
  for(let k=0;k<3;k++){const t=0.35+k*0.15,x=ax+(bx2-ax)*t,y=ay+(by2-ay)*t;cx.fillStyle=k<lit?'#ffffff':'#0b141c';if(k<lit){cx.shadowColor='#cfe8ff';cx.shadowBlur=18}cx.beginPath();cx.arc(x,y,5,0,7);cx.fill();cx.shadowBlur=0}
}
function draw(){
  const pl=cars[0],inMenu=state==='menu',use3=!!R3&&prof.cam==='3d',cm=use3?'3d':inMenu?'top':prof.cam,sm=Math.min(innerWidth,innerHeight);
  const base=cm==='tilt'?sm/330:cm==='chase'?sm/760:sm/(inMenu?700:820),tz=base*(1-Math.min(1,Math.abs(pl.spd)/900)*0.28-(pl.boost?0.08:0));
  const E=r=>1-Math.exp(-r*fdt);
  cam.z+=(tz-cam.z)*E(3);
  if(cm==='top'){
    // no lobby a câmera fica deslocada, pro carro aparecer ao lado do menu
    const shiftX=0;
    cam.x+=(pl.x+pl.vx*0.35+shiftX-cam.x)*0.12;cam.y+=(pl.y+pl.vy*0.35-cam.y)*0.12;
    viewRot=0;camR=pl.a;eye.x=cam.x;eye.y=cam.y;
  }else{
    // câmera atrás do carro: gira com ele, mistura a direção do bico com a do movimento pra não balançar no drift
    // suavização por tempo (igual em qualquer FPS); posição presa no carro pra ele não "nadar" na tela ao girar
    const sp=Math.hypot(pl.vx,pl.vy),va=Math.atan2(pl.vy,pl.vx),mix=sp>200&&pl.spd>0?0.4:0,tgt=pl.a+clamp(wrapA(va-pl.a),-0.9,0.9)*mix;
    camR+=clamp(wrapA(tgt-camR)*E(4.5),-3.5*fdt,3.5*fdt);viewRot=-camR-Math.PI/2;
    cam.x=pl.x;cam.y=pl.y;
    eye.x=cam.x-Math.cos(camR)*520;eye.y=cam.y-Math.sin(camR)*520;
  }
  const ax=vw/2,ay=use3?vh*0.62:cm==='tilt'?vh*0.8:cm==='chase'?vh*0.7:vh/2,R=Math.hypot(vw,vh)/cam.z;
  view={x0:cam.x-R,x1:cam.x+R,y0:cam.y-R,y1:cam.y+R};
  if(use3){
    const lit=state==='count'?(countT>2.2?1:countT>1.2?2:countT>0.2?3:0):0;
    R3.render({cars,camR,menu:inMenu,t:performance.now()/1000,dt:paused?0:fdt,skids,parts,shake:paused?0:shake,lit,ghost:ghostPose()});
    cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,vw,vh);
  }else{
  const shk=paused?0:shake*(cm==='tilt'?0.45:1),sx=(Math.random()-0.5)*2*shk,sy=(Math.random()-0.5)*2*shk;
  cx.setTransform(dpr,0,0,dpr,0,0);cx.fillStyle=C.ground;cx.fillRect(0,0,vw,vh);
  cx.translate(ax+sx,ay+sy);cx.rotate(viewRot);cx.scale(cam.z,cam.z);cx.translate(-cam.x,-cam.y);
  drawGround();drawTrack();drawLights();
  for(const p of parts)if(p.smoke){cx.globalAlpha=Math.max(0,p.l/p.m)*0.18;cx.fillStyle=p.c;cx.beginPath();cx.arc(p.x,p.y,p.r*(2-p.l/p.m),0,7);cx.fill()}
  cx.globalAlpha=1;
  drawGhost();
  for(let i=cars.length-1;i>=0;i--)if(vis(cars[i].x,cars[i].y,60)){cx.globalAlpha=i&&ghostRace()?0.4:1;drawCar(cx,cars[i],!inMenu);cx.globalAlpha=1}
  for(const p of parts)if(!p.smoke){cx.globalAlpha=Math.max(0,p.l/p.m);cx.fillStyle=p.c;cx.beginPath();cx.arc(p.x,p.y,p.r,0,7);cx.fill()}
  cx.globalAlpha=1;
  drawStand();drawBuildings();drawTrees();drawOverhead();
  cx.setTransform(dpr,0,0,dpr,0,0);
  }
  const vg=cx.createRadialGradient(vw/2,vh/2,Math.min(vw,vh)*0.35,vw/2,vh/2,Math.max(vw,vh)*0.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(2,6,10,.6)');cx.fillStyle=vg;cx.fillRect(0,0,vw,vh);
  if(cm==='tilt'){const f=cx.createLinearGradient(0,0,0,vh*0.3);f.addColorStop(0,C.ground);f.addColorStop(0.35,C.ground+'ee');f.addColorStop(1,C.ground+'00');cx.fillStyle=f;cx.fillRect(0,0,vw,vh*0.3)}
  if(pl.boost&&!paused&&!inMenu){const mv=use3?Math.PI/2:Math.atan2(pl.vy,pl.vx)+viewRot,R=Math.hypot(vw,vh)/2;cx.strokeStyle='rgba(220,236,250,.16)';cx.lineWidth=2;cx.beginPath();
    for(let k=0;k<18;k++){const a=use3?Math.random()*Math.PI*2:mv+Math.PI+(Math.random()-0.5)*2.4,r0=R*(0.55+Math.random()*0.3),r1=r0+40+Math.random()*90;cx.moveTo(ax+Math.cos(a)*r0,ay+Math.sin(a)*r0);cx.lineTo(ax+Math.cos(a)*r1,ay+Math.sin(a)*r1)}cx.stroke()}
  if(inMenu)return;
  const mw=mm.width,mh=mm.height,pad=22,sc=Math.min((mw-pad*2)/(bx.x1-bx.x0),(mh-pad*2)/(bx.y1-bx.y0)),ox=(mw-(bx.x1-bx.x0)*sc)/2-bx.x0*sc,oy=(mh-(bx.y1-bx.y0)*sc)/2-bx.y0*sc;
  mx.clearRect(0,0,mw,mh);mx.lineJoin='round';mx.beginPath();P.forEach(([x,y],i)=>i?mx.lineTo(x*sc+ox,y*sc+oy):mx.moveTo(x*sc+ox,y*sc+oy));if(closed)mx.closePath();
  mx.strokeStyle='#ffffff14';mx.lineWidth=18;mx.stroke();mx.strokeStyle='#5f7f9e';mx.lineWidth=6;mx.stroke();{const s0=P[startIdx];mx.fillStyle='#e6eef5';mx.fillRect(s0[0]*sc+ox-3,s0[1]*sc+oy-9,6,18)}
  if(!closed){mx.fillStyle='#e9f0f6';const f=P[finishIdx];mx.fillRect(f[0]*sc+ox-5,f[1]*sc+oy-5,10,10)}
  for(let i=cars.length-1;i>=0;i--){const c=cars[i];mx.fillStyle=i?c.col:'#8fd0ff';mx.beginPath();mx.arc(c.x*sc+ox,c.y*sc+oy,i?6:9,0,7);mx.fill();if(!i){mx.strokeStyle='#0a1219';mx.lineWidth=3;mx.stroke()}}
}

// ---------- HUD ----------
const tc=$('tach'),tx=tc.getContext('2d');
function rpmOf(c){if(mode.drag&&c.gear)return clamp(c.rpm,0,1.05);const G=MODELS[c.model].gears,g=gearOf(c),v=Math.max(0,c.spd);return clamp((v-G[g-1])/(G[g]-G[g-1]),0,1)*0.82+0.12}
function drawTach(c){
  if(TOUCH){const r=rpmOf(c),red=0.86,g=c.spd<-5?'R':String(gearOf(c));$('dKmh').textContent=Math.round(Math.abs(c.spd)*0.32);const ge=$('dGear');if(ge.textContent!==g)ge.textContent=g;ge.classList.toggle('ok',!!mode.drag&&r>=red&&r<0.98);$('dRpm').style.width=Math.round(clamp(r,0,1)*100)+'%';return}
  const W=500,cxx=250,cy=255,R=205,a0=Math.PI*0.75,sw=Math.PI*1.5,r=rpmOf(c),kmh=Math.round(Math.abs(c.spd)*0.32),red=0.86;
  tx.clearRect(0,0,W,W);
  // fundo
  const bg=tx.createRadialGradient(cxx,cy,40,cxx,cy,R+30);bg.addColorStop(0,'#13212ef2');bg.addColorStop(1,'#070d13f2');
  tx.fillStyle=bg;tx.beginPath();tx.arc(cxx,cy,R+28,0,7);tx.fill();
  tx.strokeStyle='#ffffff22';tx.lineWidth=2;tx.stroke();
  // faixa vermelha
  tx.lineWidth=16;tx.strokeStyle='#ff5d5d55';tx.beginPath();tx.arc(cxx,cy,R-8,a0+sw*red,a0+sw);tx.stroke();
  // arco de giro
  tx.strokeStyle='#ffffff12';tx.beginPath();tx.arc(cxx,cy,R-34,a0,a0+sw);tx.lineWidth=12;tx.stroke();
  const gr=tx.createLinearGradient(cxx-R,0,cxx+R,0);gr.addColorStop(0,'#4f9fd6');gr.addColorStop(0.7,'#8fd0ff');gr.addColorStop(1,'#ffffff');
  tx.strokeStyle=r>=red?'#ff7a7a':gr;tx.beginPath();tx.arc(cxx,cy,R-34,a0,a0+sw*Math.min(1,r));tx.stroke();
  // marcas
  tx.fillStyle='#c9d7e3';tx.font='700 26px "Chakra Petch",sans-serif';tx.textAlign='center';tx.textBaseline='middle';
  for(let k=0;k<=40;k++){const f=k/40,a=a0+sw*f,big=k%5===0,r1=R-(big?30:20);tx.strokeStyle=f>=red?'#ff7a7a':big?'#e6eef5':'#ffffff55';tx.lineWidth=big?4:2;
    tx.beginPath();tx.moveTo(cxx+Math.cos(a)*R,cy+Math.sin(a)*R);tx.lineTo(cxx+Math.cos(a)*r1,cy+Math.sin(a)*r1);tx.stroke();
    if(big){tx.fillStyle=f>=red?'#ff7a7a':'#c9d7e3';tx.fillText(k/5,cxx+Math.cos(a)*(R-60),cy+Math.sin(a)*(R-60))}}
  // ponteiro
  const an=a0+sw*Math.min(1.03,r);tx.save();tx.translate(cxx,cy);tx.rotate(an);tx.shadowColor='#8fd0ff';tx.shadowBlur=14;
  tx.fillStyle=r>=red?'#ff5d5d':'#e6eef5';tx.beginPath();tx.moveTo(-18,-5);tx.lineTo(R-14,-1.5);tx.lineTo(R-14,1.5);tx.lineTo(-18,5);tx.closePath();tx.fill();tx.restore();
  tx.fillStyle='#0a1219';tx.beginPath();tx.arc(cxx,cy,20,0,7);tx.fill();tx.strokeStyle='#8fd0ff';tx.lineWidth=3;tx.stroke();
  // textos
  tx.fillStyle='#8aa0b4';tx.font='500 18px "Chakra Petch",sans-serif';tx.fillText('RPM ×1000',cxx-118,cy+196);
  tx.fillStyle='#e6eef5';tx.font='700 96px "Chakra Petch",sans-serif';tx.fillText(kmh,cxx,cy+78);
  tx.fillStyle='#8aa0b4';tx.font='500 22px "Chakra Petch",sans-serif';tx.fillText('km/h',cxx,cy+128);
  const g=c.spd<-5?'R':String(gearOf(c));tx.save();tx.translate(cxx+118,cy+150);tx.fillStyle=mode.drag&&r>=red&&r<0.98?'#9ff0c4':'#8fd0ff';tx.beginPath();tx.moveTo(-34,-30);tx.lineTo(42,-30);tx.lineTo(34,30);tx.lineTo(-42,30);tx.closePath();tx.fill();
  tx.fillStyle='#08111a';tx.font='700 46px "Chakra Petch",sans-serif';tx.fillText(g,0,2);tx.restore();
  tx.fillStyle='#8aa0b4';tx.font='500 18px "Chakra Petch",sans-serif';tx.fillText('MARCHA',cxx+118,cy+196);
  // LEDs de troca
  const leds=$('leds');if(!leds.children.length)leds.innerHTML='<i></i>'.repeat(9);
  const on=clamp(Math.floor((r-0.45)/(red-0.45)*7),0,9),fl=r>=red&&(performance.now()%160<80);
  leds.className='leds'+(fl?' flash':'');[...leds.children].forEach((e,k)=>e.className=k<on||r>=red?(k<4?'g':k<7?'w':'r'):'');
}
let lastLapShown=-1;
function hud(){
  const pl=cars[0],order=[...cars].sort((a,b)=>prog(b)-prog(a)),p=order.indexOf(pl)+1,dr=MID==='drift',dg=!!mode.drag;
  $('posBox').hidden=!(mode.ai||NETRACE);$('recFlag').hidden=!(prof.recMode&&!NETRACE);$('posN').textContent=p+'º';$('posT').textContent='/'+cars.length;
  const lead=order[0],ls=Math.max(250,Math.abs(lead.spd));
  $('board').innerHTML=order.slice(0,8).map((c,i)=>{const gap=i===0?'Líder':c.fin!=null?fmt(c.fin):'+'+((prog(lead)-prog(c))*STEP/ls).toFixed(1)+'s';
    return'<li'+(c===pl?' class="me"':'')+'><span>'+(i+1)+'</span><b>'+esc(c===pl?'Você':c.nm)+'</b><span>'+(i===0&&c.fin!=null?fmt(c.fin):gap)+'</span></li>'}).join('');
  if(closed){const lap=clamp(pl.laps+1,1,mode.laps);$('lapCap').textContent='Volta';$('lapN').textContent=lap;$('lapT').textContent='/'+mode.laps;
    if(lastLapShown!==lap*100+mode.laps){lastLapShown=lap*100+mode.laps;$('pips').innerHTML=Array.from({length:mode.laps},(_,k)=>'<i class="'+(k<lap-1?'on':k===lap-1?'cur':'')+'"></i>').join('')}}
  else{const pc=Math.round(clamp((pl.idx-startIdx)/(finishIdx-startIdx),0,1)*100);$('lapCap').textContent=dg?'Arrancada · 402 m':'Percurso';
    $('lapN').textContent=dg?Math.round(pc*4.02):pc;$('lapT').textContent=dg?' m':'%';
    const n=Math.round(pc/10);if(lastLapShown!==1000+n){lastLapShown=1000+n;$('pips').innerHTML=Array.from({length:10},(_,k)=>'<i class="'+(k<n?'on':'')+'"></i>').join('')}}
  $('tNow').textContent=state==='race'||state==='done'?fmt(pl.fin??raceT):'0:00.00';
  const b=prof.best[MID];
  $('bestCap').textContent=dr?'Recorde':closed?'Melhor volta':'Recorde';
  $('tBest').textContent=dr?(b?b.toLocaleString('pt-BR')+' pts':'—'):fmt(b);
  const lt=pl.lapTimes[pl.lapTimes.length-1];$('lastRow').hidden=dr||(!closed&&!dg);
  if(dg){$('lastCap').textContent='0 a 100 km/h';$('tLast').textContent=pl.t100!=null?pl.t100.toFixed(2)+'s':'—';$('tLast').className=''}
  else if(closed){$('lastCap').textContent='Última volta';$('tLast').textContent=lt!=null?fmt(lt):'—';const bb=b&&lt!=null?lt-b:null;$('tLast').className=bb==null?'':bb<=0?'dn':'up'}
  drawTach(pl);$('wallB').hidden=!(pl.wb&&state==='race');
  $('nit').style.width=(pl.nitro*100)+'%';
  $('drift').hidden=!dr;
  if(dr){$('dTot').textContent=drift.total.toLocaleString('pt-BR');$('dCh').textContent=drift.chain>0?'+'+Math.round(drift.chain).toLocaleString('pt-BR')+'  ×'+drift.mult.toFixed(1):drift.msgT>0?drift.msg:'';$('dWall').hidden=!(drift.chain>0&&drift.wall)}
}

// ---------- resultado, XP e nível ----------
const POSXP=[100,70,50,35,25,18,12,8],POSCASH=[1500,1000,700,500,380,280,200,150];
const money=v=>'$ '+Math.round(v).toLocaleString('pt-BR');
let netRes=0;
function liveRes(){const t=$('resTbl');if(!t)return;const pl=cars[0],order=[...cars].sort((a,b)=>prog(b)-prog(a));
  t.innerHTML=order.map((c,i)=>'<tr'+(c===pl?' class="me"':'')+'><td><span class="pb">'+(i+1)+'</span></td><td>'+esc(c===pl?'Você':c.nm)+' #'+(c.num|0)+'</td><td class="c">'+(MODELS[c.model]?MODELS[c.model].nome:'')+'</td><td>'+(c.fin!=null?fmt(c.fin):c.gone?'Saiu':'Correndo…')+'</td></tr>').join('')}
function addHist(k,v){const h=(prof.hist||(prof.hist={}))[k]||(prof.hist[k]=[]);h.push({v,car:prof.car,d:Date.now()});h.sort((a,b)=>k==='drift'?b.v-a.v:a.v-b.v);h.length=Math.min(h.length,5);pushRec()}
const fmtV=(k,v)=>v==null?'—':k==='drift'?Math.round(v).toLocaleString('pt-BR')+' pts':fmt(v);
const fmtD=d=>new Date(d).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
let FRIENDS=[];
function renderRecords(){
  $('recList').innerHTML=Object.entries(MODES).map(([id,m])=>{const h=(prof.hist&&prof.hist[id])||[],b=prof.best[id];
    const fr=FRIENDS.filter(f=>f.b&&f.b[id]&&f.b[id].v!=null).map(f=>({nm:(f.tag?'['+f.tag+'] ':'')+f.nm,me:f.me,...f.b[id]})).sort((a,b)=>id==='drift'?b.v-a.v:a.v-b.v).slice(0,5);
    return'<div class="panel rec">'+trackIcon(m.track)+'<div class="rh"><b>'+m.nome+'</b><span class="lbl">'+esc(TRACKS[m.track].nome)+'</span></div><div class="big3">'+fmtV(id,b)+'</div><div class="lbl">'+(id==='drift'?'Seu melhor':TRACKS[m.track].closed?'Sua melhor volta':'Seu melhor tempo')+'</div>'+
      '<div class="lbl2">Suas melhores</div>'+(h.length?'<ol class="rl">'+h.map(x=>'<li><b>'+fmtV(id,x.v)+'</b><span>'+esc(MODELS[x.car]?MODELS[x.car].nome:'')+' · '+fmtD(x.d)+'</span></li>').join('')+'</ol>':'<p class="lbl">Nenhuma ainda.</p>')+
      '<div class="lbl2">Amigos</div>'+(fr.length?'<ol class="rl">'+fr.map(x=>'<li'+(x.me?' class="me"':'')+'><b>'+fmtV(id,x.v)+'</b><span>'+esc(x.nm)+' · '+esc(MODELS[x.car]?MODELS[x.car].nome:'')+'</span></li>').join('')+'</ol>':'<p class="lbl">'+(DB?'Ninguém marcou ainda.':'Indisponível aqui.')+'</p>')+'</div>'}).join('')}
$('toRecords').addEventListener('click',()=>{show('records');renderRecords()});
$('recBack').addEventListener('click',()=>{show('lobby');renderLobby()});
// recordes compartilhados: um documento por piloto, só ele escreve o seu
let DB=null,UID=null;
(async()=>{try{const db=await window.claude?.use?.('db'),user=await window.claude?.use?.('user');if(!db||!user)return;UID=await user.id();if(!UID)return;DB=db;
  db.collection('recordes').onSnapshot(q=>{FRIENDS=q.docs.map(d=>({...d.data(),me:d.id===UID}));if(!$('records').hidden)renderRecords()},()=>{});pushRec()}catch(e){}})();
let recT=0;
function pushRec(){if(!DB||!UID)return;clearTimeout(recT);recT=setTimeout(()=>{const b={};for(const[k,v]of Object.entries(prof.best))if(v!=null&&MODES[k]){const h=prof.hist&&prof.hist[k]&&prof.hist[k][0];b[k]={v,car:h?h.car:prof.car}}
  DB.doc('recordes/'+UID).set({nm:String(prof.name).slice(0,14),tag:String(prof.tag||'').slice(0,4),b}).catch(()=>{})},800)}
$('recMode').addEventListener('click',()=>{prof.recMode=!prof.recMode;save();renderLobby()});
// ---------- jogar com amigos: sala online em tempo real ----------
const NET={ns:null,r:null,code:'',me:'',peers:[],goSeen:null,mode:'circuito',ready:false,sendT:0,offPeers:null};
const NETMODES=['circuito','ponta','resist','arrancada'];
// Fora do Claude (GitHub Pages etc.) a sala usa PeerJS: o anfitrião guarda a sala e repassa a presença de todos.
const PEERNS={join:name=>new Promise((res,rej)=>{
  const RID='nitronights-'+name;let pres={},all={},hs=[],errs=[],me='0host',peer=null,conns=[],conn=null,ok=false,flushT=0,dead=false;
  const list=()=>[{peer:me,isMe:true,sameTab:true,kind:'viewer',guest:false,by:null,presence:{...pres},updatedAt:Date.now()},...Object.entries(all).filter(([k])=>k!==me).map(([k,v])=>({peer:k,isMe:false,sameTab:false,kind:'viewer',guest:false,by:null,presence:v,updatedAt:Date.now()}))];
  const emitP=()=>{const ps=list();hs.forEach(h=>h({peers:ps,joined:[],left:[],updated:[]}))};
  const fail=()=>{if(dead)return;dead=true;errs.forEach(f=>f({code:'upstream_error',message:'sala caiu'}));try{peer.destroy()}catch(e){}};
  const flush=()=>{flushT=0;const msg={all:{...all,[me]:pres}};conns.forEach(c=>{if(c.open)try{c.send(msg)}catch(e){}})};
  const send=()=>{if(me==='0host'){if(!flushT)flushT=setTimeout(flush,50)}else if(conn&&conn.open)try{conn.send({pres})}catch(e){}};
  const api={name,presence(p){for(const k in p){if(p[k]===null)delete pres[k];else pres[k]=p[k]}send();emitP();return Promise.resolve()},
    onPeers(h,e){hs.push(h);if(e)errs.push(e);setTimeout(emitP,0);return()=>{}},leave(){dead=true;try{peer.destroy()}catch(e){}return Promise.resolve()},
    peers:list,connected:()=>!dead,on:()=>()=>{},emit:()=>Promise.resolve(),onConnection:()=>()=>{}};
  const to=setTimeout(()=>{if(!ok){try{peer.destroy()}catch(e){}rej(new Error('timeout'))}},12000);
  const done=()=>{ok=true;clearTimeout(to);res(api)};
  peer=new Peer(RID);
  peer.on('open',()=>{done();peer.on('connection',c=>{c.on('open',()=>{conns.push(c);flush()});c.on('data',d=>{if(d&&d.pres&&typeof d.pres==='object'){all['1'+c.peer]=d.pres;emitP();send()}});
    c.on('close',()=>{conns=conns.filter(x=>x!==c);delete all['1'+c.peer];emitP();send()})})});
  peer.on('error',e=>{
    if(e.type==='unavailable-id'&&!ok){try{peer.destroy()}catch(x){}peer=new Peer();
      peer.on('open',id=>{me='1'+id;conn=peer.connect(RID,{reliable:true});conn.on('open',()=>{done();send()});
        conn.on('data',d=>{if(d&&d.all&&typeof d.all==='object'){all=d.all;delete all[me];emitP()}});conn.on('close',fail)});
      peer.on('error',x=>{if(!ok){clearTimeout(to);rej(x)}else fail()})}
    else if(!ok){clearTimeout(to);rej(e)}else fail()});
})};
(async()=>{try{NET.ns=await window.claude?.use?.('room')}catch(e){}if(!NET.ns&&!window.claude&&window.Peer)NET.ns=PEERNS;renderOnline()})();
function netInfo(){return{nm:String(prof.name).slice(0,14),tag:String(prof.tag||'').slice(0,4),num:prof.num,car:prof.car,col:PAINTS[prof.paint][1],c2:prof.paint2>=0?PAINTS[prof.paint2][1]:null,liv:prof.liv,ready:NET.ready,lv:levelOf(prof.xp)}}
const people=()=>NET.peers.filter(p=>p.kind==='viewer'&&p.presence&&typeof p.presence.nm==='string');
const hostPeer=()=>{const ps=people();return ps.length?ps.reduce((a,b)=>a.peer<b.peer?a:b):null};
const amHost=()=>{const h=hostPeer();return!!h&&h.sameTab};
async function netJoin(code){
  code=String(code||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,6);if(!NET.ns||code.length<3){$('onMsg').textContent='Digite um código de 3 a 6 letras ou números.';return}
  $('onMsg').textContent='Entrando na sala…';
  try{if(NET.r)await netLeave();NET.r=await NET.ns.join('nitro-'+code);NET.code=code;NET.ready=false;NET.goSeen=null;
    NET.offPeers=NET.r.onPeers(ch=>{NET.peers=ch.peers;const me=ch.peers.find(p=>p.sameTab);if(me)NET.me=me.peer;netPeers()},()=>{$('onMsg').textContent='A sala caiu. Entre de novo.';NET.r=null;renderOnline()});
    await NET.r.presence({...netInfo(),st:'sala',mode:NET.mode,go:null,p:null});$('onMsg').textContent='';renderOnline()}
  catch(e){NET.r=null;$('onMsg').textContent='Não deu pra entrar na sala agora. Tente de novo.';renderOnline()}}
async function netLeave(){const r=NET.r;NET.r=null;NET.peers=[];if(NET.offPeers){NET.offPeers();NET.offPeers=null}try{if(r)await r.leave()}catch(e){}}
function netSet(patch){if(NET.r)NET.r.presence(patch).catch(()=>{})}
function netPeers(){
  const h=hostPeer();
  // o anfitrião manda largar: todo mundo que estava na sala entra na mesma corrida
  if(h&&h.presence.go&&h.presence.go.id&&h.presence.go.id!==NET.goSeen&&Math.abs(Date.now()-(+h.presence.go.t||0))<15000&&state==='menu'&&!$('online').hidden){NET.goSeen=h.presence.go.id;netStart(h.presence.go)}
  if(!$('online').hidden)renderOnline();
}
function netStart(go){
  const mode=NETMODES.includes(go.mode)?go.mode:'circuito',list=people().filter(p=>!p.sameTab&&p.presence.st!=='corrida'||(!p.sameTab&&p.presence.rid===go.id));
  const all=[...list.map(p=>p.peer),NET.me].sort(),net=list.map(p=>({...p.presence,nm:(p.presence.tag?'['+String(p.presence.tag).slice(0,4)+'] ':'')+String(p.presence.nm).slice(0,14),peer:p.peer}));
  net.mySlot=all.indexOf(NET.me);
  audioOn();if(A&&A.ac.state==='suspended')A.ac.resume();
  setup({mode,net});gRec={start:null,f:[]};state='count';countT=3.2;paused=false;show(null);applyCam();snapCam();setVoices();
  netSet({st:'corrida',rid:go.id,p:null});
}
function netTick(dt){ // manda a minha posição ~15x por segundo
  if(!NET.r||!NETRACE)return;NET.sendT-=dt;if(NET.sendT>0)return;NET.sendT=0.066;const c=cars[0];
  netSet({p:[Math.round(c.x),Math.round(c.y),+c.a.toFixed(3),Math.round(c.spd),+c.steer.toFixed(2),c.idx,c.laps,c.fin==null?null:+c.fin.toFixed(2),c.thr,c.brk?1:0,c.boost?1:0,Math.round(c.vmax||0)]})}
function netCar(c,dt){
  const pe=NET.peers.find(p=>p.peer===c.peer),q=pe&&pe.presence&&Array.isArray(pe.presence.p)?pe.presence.p:null;
  if(!q){c.gone=!pe;return}
  if(c.lastQ!==q){c.lastQ=q;c.qT=0;c.tx=+q[0]||0;c.ty=+q[1]||0;c.ta=+q[2]||0;c.spd=+q[3]||0;c.steer=clamp(+q[4]||0,-1,1);c.idx=clamp(q[5]|0,0,N-1);c.laps=q[6]|0;c.fin=q[7]==null?null:+q[7];c.thr=q[8]?1:0;c.brk=!!q[9];c.boost=!!q[10];c.vmax=+q[11]||0;
    if(!c.seen){c.seen=1;c.x=c.tx;c.y=c.ty;c.a=c.ta}}
  c.qT+=dt;const px=c.tx+Math.cos(c.ta)*c.spd*Math.min(0.25,c.qT),py=c.ty+Math.sin(c.ta)*c.spd*Math.min(0.25,c.qT),k=Math.min(1,dt*10);
  c.x+=(px-c.x)*k;c.y+=(py-c.y)*k;c.a+=wrapA(c.ta-c.a)*k;c.vx=Math.cos(c.a)*c.spd;c.vy=Math.sin(c.a)*c.spd;c.dist=0;
}
function renderOnline(){
  const ok=!!NET.ns,inR=!!NET.r;$('onNo').hidden=ok;$('onJoin').hidden=!ok||inR;$('onRoom').hidden=!inR;if(!inR)return;
  $('onCode').textContent=NET.code.toUpperCase();const h=amHost(),ps=people();
  $('onPeople').innerHTML=ps.map(p=>{const q=p.presence,hp=hostPeer();return'<li'+(p.sameTab?' class="me"':'')+'><span class="dot" style="background:'+esc(/^#[0-9a-f]{6}$/i.test(q.col)?q.col:'#5f7f9e')+'"></span><b>'+(q.tag?'<span class="tag">'+esc(String(q.tag).slice(0,4))+'</span> ':'')+esc(String(q.nm).slice(0,14))+(p.sameTab?' (você)':'')+'</b><span>'+esc(MODELS[q.car]?MODELS[q.car].nome:'')+' · nível '+(q.lv|0)+'</span><em>'+(hp&&hp.peer===p.peer?'Anfitrião':q.st==='corrida'?'Correndo':q.ready?'Pronto':'Esperando')+'</em></li>'}).join('');
  const hm=hostPeer()&&hostPeer().presence.mode;$('onModes').innerHTML=NETMODES.map(id=>'<button class="tire" data-nm="'+id+'" aria-pressed="'+((h?NET.mode:hm)===id)+'"'+(h?'':' disabled')+'><b>'+MODES[id].nome+'</b><span>'+MODES[id].curta+'</span></button>').join('');
  $('onReady').textContent=NET.ready?'Cancelar pronto':'Estou pronto';$('onReady').hidden=h;
  const n=ps.length,rd=ps.filter(p=>!p.sameTab&&p.presence.ready).length;$('onGo').hidden=!h;$('onGo').disabled=n<2;
  $('onGo').textContent=n<2?'Espere um amigo entrar':'Largar ('+n+' pilotos'+(rd<n-1?', '+(n-1-rd)+(n-1-rd>1?' não prontos':' não pronto'):'')+')';
  $('onHint').textContent=h?'Você é o anfitrião: escolha o modo e largue quando todos estiverem prontos.':'O anfitrião escolhe o modo e larga a corrida.';
}
$('toOnline').addEventListener('click',()=>{show('online');renderOnline();if(NET.r){netSet({...netInfo(),st:'sala',p:null})}});
$('onBack').addEventListener('click',async()=>{await netLeave();toMenu()});
$('onCreate').addEventListener('click',()=>{const a='abcdefghjkmnpqrstuvwxyz23456789';let c='';for(let i=0;i<4;i++)c+=a[Math.floor(Math.random()*a.length)];netJoin(c)});
$('onEnter').addEventListener('click',()=>netJoin($('onInput').value));
$('onInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.stopPropagation();netJoin($('onInput').value)}});
$('onLeave').addEventListener('click',async()=>{await netLeave();renderOnline()});
$('onCopy').addEventListener('click',()=>{navigator.clipboard?.writeText(NET.code.toUpperCase()).then(()=>{$('onCopy').textContent='Copiado'},()=>{});setTimeout(()=>$('onCopy').textContent='Copiar código',1500)});
$('onModes').addEventListener('click',e=>{const b=e.target.closest('[data-nm]');if(!b||!amHost())return;NET.mode=b.dataset.nm;netSet({mode:NET.mode});renderOnline()});
$('onReady').addEventListener('click',()=>{goFull();NET.ready=!NET.ready;netSet({ready:NET.ready});renderOnline()});
$('onGo').addEventListener('click',()=>{goFull();if(!amHost()||people().length<2)return;const go={id:Math.random().toString(36).slice(2,10),mode:NET.mode,t:Date.now()};netSet({go});NET.goSeen=go.id;netStart(go)});
$('backRoom').addEventListener('click',()=>{NET.ready=false;setup();cars.forEach(c=>c.ai=true);state='menu';show('online');applyCam();setVoices();netSet({...netInfo(),st:'sala',rid:null,p:null,go:null});renderOnline()});
function finishRace(){
  const pl=cars[0],oldL=levelOf(prof.xp),key=MID;let gain,html,title,cashG=0;
  const prevBest=prof.best[key];
  if(key==='drift'){
    bankDrift();const sc=drift.total,goals=DRIFT_GOALS.map(([n,v,x])=>[n,Math.round(v*D.drift/100)*100,x]),medal=goals.find(g=>sc>=g[1]);
    gain=Math.round((medal?medal[2]:15)*(1+0.05*(oldL-1)));cashG=Math.round((medal?medal[2]*20:300)*(1+0.08*(oldL-1))/10)*10;
    if(!prof.best[key]||sc>prof.best[key])prof.best[key]=sc;
    title=medal?'Medalha de '+medal[0].toLowerCase()+'!':'Sem medalha';
    html='<div class="big2">'+sc.toLocaleString('pt-BR')+' pts</div><table>'+goals.map(([n,v])=>'<tr'+(sc>=v?' class="me"':'')+'><td>'+n+'</td><td>'+v.toLocaleString('pt-BR')+' pts</td></tr>').join('')+'</table>';
  }else{
    const order=[...cars].sort((a,b)=>prog(b)-prog(a)),p=order.indexOf(pl);
    gain=Math.round(POSXP[p]*mode.xp*(1+0.05*(oldL-1)));cashG=Math.round(POSCASH[p]*mode.xp*(1+0.08*(oldL-1))/10)*10;
    const mine=closed?(pl.lapTimes.length?Math.min(...pl.lapTimes):null):pl.fin;
    if(mine!=null&&(!prof.best[key]||mine<prof.best[key]))prof.best[key]=mine;
    title=p===0?'Vitória!':(p+1)+'º lugar';
    const f=(v,l)=>'<div><b>'+v+'</b><span>'+l+'</span></div>',vm=Math.round((pl.vmax||0)*0.32)+' km/h';
    const facts=mode.drag?[f(fmt(pl.fin),'Tempo nos 402 m'),f(pl.t100!=null?pl.t100.toFixed(2)+'s':'—','0 a 100 km/h'),f((pl.trap||0)+' km/h','Velocidade na chegada'),f(pl.perfect||0,'Trocas perfeitas')]
      :[f((p+1)+'º','Posição'),f(fmt(pl.fin),'Tempo total'),f(fmt(mine),closed?'Sua melhor volta':'Seu tempo'),f(vm,'Velocidade máxima')];
    html='<div class="facts">'+facts.join('')+'</div><table id="resTbl">'+order.map((c,i)=>'<tr'+(c===pl?' class="me"':'')+'><td><span class="pb">'+(i+1)+'</span></td><td>'+esc(c.nm)+' #'+c.num+'</td><td class="c">'+MODELS[c.model].nome+'</td><td>'+(c.fin!=null?fmt(c.fin):'—')+'</td></tr>').join('')+'</table><p>Recorde neste modo: '+fmt(prof.best[key])+'</p>';
  }
  const mineV=key==='drift'?drift.total:(closed?(pl.lapTimes.length?Math.min(...pl.lapTimes):null):pl.fin),beat=mineV!=null&&prevBest!=null&&(key==='drift'?mineV>prevBest:mineV<prevBest);
  let note='';
  if(prof.recMode&&!NETRACE){if(beat){cashG*=2;note='<span class="chip good">Recorde batido: prêmio dobrado</span>'}else{cashG=Math.round(cashG/20)*10;note='<span class="chip">Modo recorde: metade do prêmio</span>'}}
  else if(beat)note='<span class="chip good">Novo recorde</span>';
  if(mineV!=null&&!NETRACE)addHist(key,mineV);
  prof.xp+=gain;prof.cash+=cashG;prof.earned=(prof.earned||0)+cashG;prof.runs++;
  if(key!=='drift'){const p=[...cars].sort((a,b)=>prog(b)-prog(a)).indexOf(pl);if(p===0)prof.wins=(prof.wins||0)+1;if(p<3)prof.pods=(prof.pods||0)+1}
  save();
  const L=levelOf(prof.xp);
  const pct=Math.round((prof.xp-need(L))/(need(L+1)-need(L))*100);
  $('resT').textContent=title;$('resBody').innerHTML=html;
  $('xpBox').innerHTML='<div class="chips">'+note+'<span class="chip ac">+'+gain+' XP</span><span class="chip ac">+'+money(cashG)+'</span><span class="chip">Nível '+L+' · '+rankOf(L)+'</span><span class="chip">Saldo '+money(prof.cash)+'</span></div><div class="bar"><i style="width:'+pct+'%"></i></div>'+(L>oldL?'<p style="margin:10px 0 0;color:var(--ink)">Subiu pro nível '+L+'! Os rivais ficaram mais rápidos e com mais peças.</p>':'');
  if(L>oldL)setTimeout(sfx.up,500);
  $('again').hidden=!!NETRACE;$('backRoom').hidden=!NETRACE;$('toLobby').hidden=!!NETRACE;
  show('done');(NETRACE?$('backRoom'):$('again')).focus();
}

// ---------- telas ----------
const SCREENS=['lobby','garage','profile','records','online','pause','done'];
function show(id){SCREENS.forEach(s=>$(s).hidden=s!==id);$('hudBox').hidden=state==='menu'||['lobby','garage','profile','records','online'].includes(id);$('garage').classList.toggle('g3d',!!R3);$('g3').hidden=!(R3&&(prof.cam==='3d'||id==='garage'))}
function trackIcon(id){const cp=TRACKS[id].cp,xs=cp.map(p=>p[0]),ys=cp.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0||1,h=Math.max(...ys)-y0||1,sc=Math.min(200/w,60/h),ox=(220-w*sc)/2,oy=(74-h*sc)/2;
  const pts=cp.map(([x,y])=>((x-x0)*sc+ox).toFixed(1)+','+((y-y0)*sc+oy).toFixed(1)).join(' '),c=TRACKS[id].closed;
  return'<svg viewBox="0 0 220 74" aria-hidden="true"><'+(c?'polygon':'polyline')+' points="'+pts+'" fill="none" stroke="#ffffff22" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><'+(c?'polygon':'polyline')+' points="'+pts+'" fill="none" stroke="#8fd0ff" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+((cp[0][0]-x0)*sc+ox).toFixed(1)+'" cy="'+((cp[0][1]-y0)*sc+oy).toFixed(1)+'" r="5" fill="#e6eef5"/></svg>'}
function renderLobby(){
  $('recMode').setAttribute('aria-pressed',!!prof.recMode);$('recMode').querySelector('em').textContent=prof.recMode?'Ligado':'Desligado';
  const L=levelOf(prof.xp),pct=Math.round((prof.xp-need(L))/(need(L+1)-need(L))*100),d=diff();
  const C2=2*Math.PI*32;
  $('pcard').innerHTML='<div class="av"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="32" fill="none" stroke="#ffffff1e" stroke-width="5"/><circle cx="36" cy="36" r="32" fill="none" stroke="#8fd0ff" stroke-width="5" stroke-dasharray="'+(C2*pct/100).toFixed(1)+' '+C2.toFixed(1)+'" transform="rotate(-90 36 36)"/></svg><b style="background:'+PAINTS[prof.paint][1]+'">'+prof.num+'</b></div>'+
    '<div><div class="nm">'+esc(prof.name)+'</div><div class="chips"><span class="chip ac">Nível '+L+'</span><span class="chip">'+rankOf(L)+'</span><span class="chip">'+MODELS[prof.car].nome+'</span></div><div class="money">'+money(prof.cash)+'</div><div class="lbl">'+(prof.xp-need(L))+' / '+(need(L+1)-need(L))+' XP pro próximo nível · <span style="color:var(--ac)">Editar perfil ›</span></div></div>';
  $('modes').innerHTML=Object.entries(MODES).map(([id,m])=>{const b=prof.best[id];
    return'<button class="mode" data-m="'+id+'" aria-pressed="'+(prof.mode===id)+'">'+trackIcon(m.track)+'<b>'+m.nome+'</b><span class="d">'+m.curta+'</span><span class="m">'+(m.drag?'<em>1 rival</em> · mesmo carro':m.ai?'<em>'+d.n+' rivais</em> · larga em '+(Math.min(d.slot,d.n)+1)+'º':'<em>Solo</em> · ouro em '+(Math.round(DRIFT_GOALS[0][1]*d.drift/100)*100).toLocaleString('pt-BR')+' pts')+'<br>Recorde: '+(id==='drift'?(b?b.toLocaleString('pt-BR')+' pts':'—'):fmt(b))+'</span></button>'}).join('');
}
$('modes').addEventListener('click',e=>{const b=e.target.closest('.mode');if(!b)return;prof.mode=b.dataset.m;save();toMenu()});

let garCar=prof.car;const CLS={hatch:'D',pickup:'C',coupe:'C',muscle:'B',rally:'B',jdm:'B',classic:'B',super:'A',proto:'S'};
function previewCar(g,id,w,h,scale,col){g.clearRect(0,0,w,h);const own=prof.owned.includes(id),pp=myPaint(own),c={model:id,x:w/2/scale,y:h/2/scale,a:0,steer:0,num:prof.num,brk:false,...paint(...pp)};g.save();g.scale(scale,scale);drawCar(g,c,false);g.restore()}
function renderGarage(){
  const m=MODELS[garCar],col=PAINTS[prof.paint][1],own=prof.owned.includes(garCar);
  $('garCash').textContent=money(prof.cash);
  $('stageT').innerHTML='<span class="cls">'+CLS[garCar]+'</span><b>'+m.nome+'</b><span class="lbl">'+(own?(garCar===prof.car?'Em uso':'Na sua garagem'):'À venda')+'</span>';
  $('carList').innerHTML=MIDS.map(id=>{const ow=prof.owned.includes(id);return'<button class="car'+(ow?'':' lock')+'" data-c="'+id+'" aria-pressed="'+(id===garCar)+'"><span class="cls">'+CLS[id]+'</span><canvas width="200" height="100"></canvas><b>'+MODELS[id].nome+'</b><span>'+(!ow?money(MODELS[id].price):id===prof.car?'Em uso':'Na garagem')+'</span></button>'}).join('');
  $('carList').querySelectorAll('canvas').forEach((cn,i)=>previewCar(cn.getContext('2d'),MIDS[i],200,100,3.4));
  $('buy').innerHTML=own?'':'<button id="buyCar"'+(prof.cash<m.price?' disabled':'')+'>Comprar por '+money(m.price)+'</button>'+(prof.cash<m.price?' <span class="lbl">Faltam '+money(m.price-prof.cash)+'</span>':'');
  $('ownBox').hidden=!own;
  if(own)renderParts();
  previewCar($('prev').getContext('2d'),garCar,560,300,6.2,col);
  $('carDesc').textContent=m.desc;
  $('paints').innerHTML=PAINTS.map(([n,h],i)=>'<button class="sw" data-p="'+i+'" aria-pressed="'+(i===prof.paint)+'" aria-label="'+n+'" title="'+n+'" style="background:'+h+'"></button>').join('');
  $('paints2').innerHTML='<button class="sw auto" data-p2="-1" aria-pressed="'+(prof.paint2<0)+'" aria-label="Automática" title="Automática (contraste)">A</button>'+PAINTS.map(([n,h],i)=>'<button class="sw" data-p2="'+i+'" aria-pressed="'+(i===prof.paint2)+'" aria-label="'+n+'" title="'+n+'" style="background:'+h+'"></button>').join('');
  $('livs').innerHTML=LIVS.map((n,i)=>'<button class="tire" data-l="'+i+'" aria-pressed="'+(i===prof.liv)+'">'+livIcon(i)+'<b>'+n+'</b></button>').join('');
  $('p2box').hidden=prof.liv===0;garage3();
  const t=prof.tune[garCar]||{};
  $('tune').innerHTML=TUNE.map(x=>'<div class="tn"><div class="h"><span>'+x.nome+'</span><em>'+((t[x.k]||0)>0?'+':'')+(t[x.k]||0)+'</em></div><input type="range" min="-5" max="5" step="1" id="tn-'+x.k+'" data-k="'+x.k+'" value="'+(t[x.k]||0)+'" aria-label="'+x.nome+'"><div class="e"><span>'+x.lo+'</span><span>'+x.hi+'</span></div></div>').join('');
  renderStats();
}
function renderParts(){const pt=partsOf(garCar);
  $('parts').innerHTML=PARTS.map(p=>{const lv=pt[p.k]||0,max=p.price.length,nx=p.price[lv];
    return'<div class="pt"><div><b>'+p.nome+'</b> <span class="lv">'+'<i class="on"></i>'.repeat(lv)+'<i></i>'.repeat(max-lv)+'</span><div class="lbl">'+p.desc+'</div></div>'+(lv>=max?'<span class="lbl">Máximo</span>':'<button class="ghost" data-up="'+p.k+'"'+(prof.cash<nx?' disabled':'')+'>'+money(nx)+'</button>')+'</div>'}).join('')+
    '<div class="lbl2">Pneus</div><div class="tires">'+TIRES.map(t=>{const has=pt.pneus.includes(t.k);return'<button class="tire" data-t="'+t.k+'" aria-pressed="'+(pt.pneu===t.k)+'"'+(!has&&prof.cash<t.price?' disabled':'')+'><b>'+t.nome+'</b><span>'+t.desc+'</span><em>'+(has?(pt.pneu===t.k?'Montado':'Na garagem'):money(t.price))+'</em></button>'}).join('')+'</div>'}
function renderStats(){const s=spec(garCar,prof.tune[garCar],partsOf(garCar)),rows=[['Velocidade final',s.top/1000,Math.round(s.top*0.32)+' km/h'],['Aceleração',s.pow/480],['Curva',s.grip*s.steer/1.45],['Frenagem',s.brake/1.4]];
  $('stats').innerHTML=rows.map(([n,v,txt])=>{const q=clamp(v,0,1);return'<div class="st"><span>'+n+'</span><div class="seg"><i style="width:'+Math.round(q*100)+'%"></i></div><em>'+(txt||(q*10).toFixed(1))+'</em></div>'}).join('')}
$('carList').addEventListener('click',e=>{const b=e.target.closest('.car');if(!b)return;garCar=b.dataset.c;if(prof.owned.includes(garCar)){prof.car=garCar;save()}renderGarage()});
$('buy').addEventListener('click',e=>{if(e.target.id!=='buyCar')return;const pr=MODELS[garCar].price;if(prof.cash<pr)return;prof.cash-=pr;prof.owned.push(garCar);prof.car=garCar;save();sfx.up();renderGarage()});
$('parts').addEventListener('click',e=>{const pt=partsOf(garCar),u=e.target.closest('[data-up]'),t=e.target.closest('[data-t]');
  if(u){const p=PARTS.find(x=>x.k===u.dataset.up),lv=pt[p.k]||0,pr=p.price[lv];if(pr==null||prof.cash<pr)return;prof.cash-=pr;pt[p.k]=lv+1;save();sfx.lap();renderGarage()}
  else if(t){const k=t.dataset.t,tt=TIRES.find(x=>x.k===k);if(!pt.pneus.includes(k)){if(prof.cash<tt.price)return;prof.cash-=tt.price;pt.pneus.push(k);sfx.lap()}pt.pneu=k;save();renderGarage()}});
$('paints').addEventListener('click',e=>{const b=e.target.closest('.sw');if(!b)return;prof.paint=+b.dataset.p;save();renderGarage()});
$('paints2').addEventListener('click',e=>{const b=e.target.closest('.sw');if(!b)return;prof.paint2=+b.dataset.p2;save();renderGarage()});
$('livs').addEventListener('click',e=>{const b=e.target.closest('[data-l]');if(!b)return;prof.liv=+b.dataset.l;save();renderGarage()});
function livIcon(i){const a='#8fd0ff',b='#5f7f9e',body='<rect x="4" y="9" width="52" height="14" rx="4" fill="'+b+'"/><path d="M16 9 L22 2 H38 L44 9Z" fill="'+b+'"/><circle cx="16" cy="23" r="5" fill="#0a1219"/><circle cx="44" cy="23" r="5" fill="#0a1219"/>';
  const ov=['','<rect x="4" y="11" width="52" height="2.5" fill="'+a+'"/><rect x="4" y="15" width="52" height="2.5" fill="'+a+'"/>','<rect x="8" y="14" width="44" height="3" fill="'+a+'"/>','<rect x="4" y="16" width="52" height="7" rx="3" fill="'+a+'"/>','<path d="M44 9 H56 V23 H48Z M20 13 L40 13 L36 19 L16 19Z" fill="'+a+'"/>'][i];
  return'<svg viewBox="0 0 60 30" width="60" height="30" aria-hidden="true">'+body+ov+'</svg>'}
function garage3(){if(!R3)return;R3.garage(MIDS.map(id=>{const own=prof.owned.includes(id);return{model:id,mdl:MODELS[id],...paint(...myPaint(own)),num:prof.num}}),garCar)}
$('tune').addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;const t=prof.tune[garCar]||(prof.tune[garCar]={});t[k]=+e.target.value;save();e.target.parentElement.querySelector('em').textContent=(t[k]>0?'+':'')+t[k];renderStats()});
$('tuneReset').addEventListener('click',()=>{delete prof.tune[garCar];save();renderGarage()});
$('pName').addEventListener('input',e=>{prof.name=e.target.value.trim()||'Piloto';save();renderProfileStats()});
$('pTag').addEventListener('input',e=>{prof.tag=e.target.value.replace(/[^A-Za-z0-9À-ÿ]/g,'').toUpperCase().slice(0,4);e.target.value=prof.tag;save();renderProfileStats()});
$('pNum2').addEventListener('input',e=>{const v=parseInt(e.target.value,10);if(!isNaN(v)){prof.num=clamp(v,0,99);save();renderProfileStats()}});
$('pCam').addEventListener('change',e=>{prof.cam=e.target.value;save();camLbl()});
function openProfile(){$('pName').value=prof.name;$('pTag').value=prof.tag||'';$('pNum2').value=prof.num;
  $('pCam').innerHTML=CAMK.map(k=>'<option value="'+k+'"'+(prof.cam===k?' selected':'')+'>'+CAMS[k]+'</option>').join('');$('reset').dataset.armed='';$('reset').textContent='Apagar todo o progresso';
  show('profile');renderProfileStats()}
function renderProfileStats(){const L=levelOf(prof.xp),f=(v,l)=>'<div><b>'+v+'</b><span>'+l+'</span></div>';
  $('profHead').innerHTML='<div class="nm">'+(prof.tag?'<span class="tag">'+esc(prof.tag)+'</span> ':'')+esc(prof.name)+' <span style="color:var(--ac)">#'+prof.num+'</span></div><div class="chips"><span class="chip ac">Nível '+L+'</span><span class="chip">'+rankOf(L)+'</span><span class="chip">'+prof.owned.length+' de '+MIDS.length+' carros</span></div>';
  $('profStats').innerHTML=f(prof.runs||0,'Corridas')+f(prof.wins||0,'Vitórias')+f(prof.pods||0,'Pódios')+f(money(prof.cash),'Saldo')+f(money(prof.earned||0),'Ganho no total')+f((prof.xp||0).toLocaleString('pt-BR'),'XP');
  $('profRec').innerHTML=Object.entries(MODES).map(([id,m])=>{const b=prof.best[id];return'<tr><td>'+m.nome+'</td><td class="c">'+TRACKS[m.track].nome+'</td><td>'+(id==='drift'?(b?b.toLocaleString('pt-BR')+' pts':'—'):fmt(b))+'</td></tr>'}).join('')}
$('pcard').addEventListener('click',openProfile);$('pcard').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openProfile()}});
$('profBack').addEventListener('click',()=>{show('lobby');renderLobby()});
$('reset').addEventListener('click',e=>{const b=e.currentTarget;if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Tem certeza? Clique de novo pra apagar';return}
  const keep={vol:prof.vol,mus:prof.mus,cam:prof.cam};prof={...DEF,...keep,tune:{},best:{},ghost:{},parts:{},owned:['hatch','coupe']};save();openProfile()});
$('pNum').addEventListener('input',e=>{const v=parseInt(e.target.value,10);if(!isNaN(v)){prof.num=clamp(v,0,99);save();previewCar($('prev').getContext('2d'),garCar,560,300,6.2,PAINTS[prof.paint][1]);garage3()}});
$('toGarage').addEventListener('click',()=>{garCar=prof.car;$('pNum').value=prof.num;show('garage');renderGarage()});
$('garBack').addEventListener('click',toMenu);
$('play').addEventListener('click',startRace);$('again').addEventListener('click',startRace);
$('toLobby').addEventListener('click',toMenu);$('quit').addEventListener('click',()=>{if(NETRACE){paused=false;$('backRoom').click()}else toMenu()});
$('resume').addEventListener('click',()=>togglePause());
const camLbl=()=>{if($('pCam'))$('pCam').value=prof.cam};
function nextCam(){prof.cam=CAMK[(CAMK.indexOf(prof.cam)+1)%CAMK.length];save();camLbl();applyCam()}

// volumes: os sliders do lobby e da pausa ficam sincronizados
function syncVols(){document.querySelectorAll('[data-vol]').forEach(r=>{r.value=Math.round(prof[r.dataset.vol]*100)})}
document.querySelectorAll('[data-vol]').forEach(r=>r.addEventListener('input',()=>{audioOn();prof[r.dataset.vol]=r.value/100;save();syncVols()}));syncVols();
// o áudio só pode ligar depois de um clique/tecla (regra do navegador): liga a música já no lobby
const wake=()=>{audioOn();if(A&&A.ac.state==='suspended')A.ac.resume()};addEventListener('pointerdown',wake);addEventListener('keydown',wake);

// ---------- loop ----------
const NONE={u:false,d:false,st:0,h:false,n:false};
// ---------- controle (gamepad): RT acelera, LT freia, analógico esquerdo vira, A freio de mão, X/B nitro, Start pausa ----------
let pad=null,padPrev=[];
function readPad(){
  const gp=[...(navigator.getGamepads?navigator.getGamepads():[])].find(g=>g&&g.connected);if(!gp){pad=null;return}
  const b=i=>gp.buttons[i]?gp.buttons[i].value>0.3||gp.buttons[i].pressed:false,x=gp.axes[0]||0,dz=0.12;
  pad={st:Math.abs(x)<dz?0:Math.sign(x)*Math.pow((Math.abs(x)-dz)/(1-dz),1.4),u:(gp.buttons[7]?.value||0)>0.15,d:(gp.buttons[6]?.value||0)>0.15,h:b(0),n:b(1)||b(2)};
  const now=gp.buttons.map((_,i)=>b(i)),press=i=>now[i]&&!padPrev[i];
  if(press(9)){if(!$('lobby').hidden||!$('done').hidden){wake();startRace()}else togglePause()}
  if(press(0)&&(!$('lobby').hidden||!$('done').hidden)){wake();startRace()}
  if(press(3))nextCam();
  if(mode&&mode.drag&&(press(5)||press(4)))dragShift(cars[0],press(5)?1:-1);
  if(press(8)&&(state==='race'||state==='count'))startRace();
  padPrev=now;
}
// ---------- carro fantasma: grava sua melhor volta (ou o melhor percurso) e mostra transparente ----------
let gRec={start:null,f:[]};
function ghostTick(){
  const p=cars[0];if(MID==='drift'||NETRACE||(state!=='race'&&state!=='done')||p.fin!=null&&gRec.done)return;
  if(gRec.start!==p.lapStart){if(closed&&gRec.start!=null&&p.lapTimes.length&&gRec.f.length>20)saveGhost(p.lapTimes[p.lapTimes.length-1]);gRec={start:p.lapStart,f:[]}}
  if(!closed&&p.fin!=null){saveGhost(p.fin);gRec.done=true;return}
  if(p.fin!=null){gRec.done=true;return}
  if(raceT-gRec.start>=gRec.f.length*0.1)gRec.f.push([Math.round(p.x),Math.round(p.y),+p.a.toFixed(2)]);
}
function saveGhost(t){const g=prof.ghost[MID];if(!g||t<g.t){prof.ghost[MID]={t,m:prof.car,c:PAINTS[prof.paint][1],f:gRec.f};save()}}
function ghostPose(){
  const g=prof.ghost&&prof.ghost[MID],p=cars[0];if(!g||!g.f||MID==='drift'||NETRACE||state==='menu'||!MODELS[g.m])return null;
  if(closed&&p.laps<0)return null;const tt=closed?raceT-p.lapStart:raceT,i=tt/0.1,k=Math.floor(i);if(k<0||k>=g.f.length-1)return null;
  const a=g.f[k],b=g.f[k+1],u=i-k;return{x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,a:a[2]+wrapA(b[2]-a[2])*u,g};
}
function drawGhost(){const q=ghostPose();if(!q)return;cx.globalAlpha=0.32;drawCar(cx,{model:q.g.m,...paint(q.g.c),num:'',x:q.x,y:q.y,a:q.a,steer:0,brk:false},false);cx.globalAlpha=1}
let last=performance.now(),fdt=1/60;
function frame(now){touchUI();
  const dt=Math.min(0.033,(now-last)/1000);last=now;fdt=dt;readPad();
  if(!paused){
    if(state==='count'){countT-=dt;if(mode.drag){const p=cars[0],w=keys.has('KeyW')||!!pad?.u||!!TS.u;p.thr=w?1:0;p.rpm+=((w?1.02:0.12)-p.rpm)*Math.min(1,dt*(w?2.2:3));if(countT<=0.2)cars.forEach(launch)}const lb=countT>2.2?'3':countT>1.2?'2':countT>0.2?'1':'VAI!';if(lb!==lastLbl){lastLbl=lb;sfx.beep(lb==='VAI!')}$('center').textContent=lb;if(countT<=0.2)state='race'}
    else{
      if(state!=='menu')raceT+=dt;
      if(state==='race'&&countT>-0.8){countT-=dt;if(countT<=-0.8)$('center').textContent=''}
      for(const c of cars){
        if(c.net){netCar(c,dt);continue}
        let inp=NONE;
        if(c.ai||c.fin!=null||state==='done')inp=aiInput(c);
        else{const kst=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);inp={u:keys.has('KeyW')||!!pad?.u||!!TS.u,d:keys.has('KeyS')||!!pad?.d||!!TS.d,st:kst||pad?.st||TS.st||0,h:keys.has('Space')||!!pad?.h||!!TS.h,n:keys.has('ShiftLeft')||keys.has('ShiftRight')||!!pad?.n||!!TS.n}}
        if(c.ai&&c.lane!=null&&!mode.drag)c.lane=clamp(c.lane+(Math.random()-0.5)*dt*30,-45,45);
        phys(c,inp,dt);
      }
      collide();ghostTick();netTick(dt);
      if(state==='race'&&MID==='drift')driftTick(dt);
      if(state==='race'&&cars[0].fin!=null){state='done';doneT=1.4;$('center').textContent='Bandeirada!'}
      if(state==='done'&&doneT>0){doneT-=dt;if(doneT<=0){$('center').textContent='';finishRace()}}
      if(state==='done'&&NETRACE&&!$('done').hidden&&(netRes-=dt)<0){netRes=1;liveRes()}
      if(state==='menu'&&!closed&&cars[0].idx>=finishIdx-5){setup();cars.forEach(c=>c.ai=true)}
    }
    for(const s of skids)s.l-=dt*0.5;skids=skids.filter(s=>s.l>0).slice(-1600);
    for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt}parts=parts.filter(p=>p.l>0).slice(-600);
    if(cars[0].boost&&state!=='menu')shake=Math.max(shake,2);
    shake*=Math.exp(-7*dt);if(shake<0.05)shake=0;
    if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').hidden=true}
  }
  audio(dt);if(R3&&!$('garage').hidden){R3.renderGarage(now/1000,dt);cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height)}else draw();if(state!=='menu')hud();
  requestAnimationFrame(frame);
}

// ---------- teclado ----------
// ---------- celular: toque, tela cheia, orientação ----------
const TOUCH=/[?&]toque\b/.test(location.search)||matchMedia('(pointer:coarse)').matches||(navigator.maxTouchPoints>0&&matchMedia('(hover:none)').matches);
document.body.classList.toggle('touch',TOUCH);
const TS={u:0,d:0,h:0,n:0,l:0,r:0,get st(){return this.r-this.l}};
function goFull(){try{const el=document.documentElement;if(document.fullscreenElement||document.webkitFullscreenElement)return;const f=el.requestFullscreen||el.webkitRequestFullscreen;if(!f)return;
  Promise.resolve(f.call(el,{navigationUI:'hide'})).then(()=>{try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(e){}}).catch(()=>{})}catch(e){}}
{
  document.querySelectorAll('#touch [data-k]').forEach(b=>{const k=b.dataset.k;
    b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(x){}b.classList.add('on');
      if(k==='gu'||k==='gd'){if(mode.drag&&(state==='race'||state==='count'))dragShift(cars[0],k==='gu'?1:-1)}else TS[k]=1});
    const up=()=>{b.classList.remove('on');if(k in TS)TS[k]=0};['pointerup','pointercancel','lostpointercapture'].forEach(t=>b.addEventListener(t,up))});
  $('touch').addEventListener('contextmenu',e=>e.preventDefault());
  // sem zoom: toque duplo, pinça e gestos do iOS não mexem na tela
  $('touch').addEventListener('touchstart',e=>{if(e.target.closest('.tb'))e.preventDefault()},{passive:false});
  let lastTap=0;document.addEventListener('touchend',e=>{const n=Date.now();if(n-lastTap<350&&document.body.classList.contains('racing')&&!e.target.closest('input,select,textarea'))e.preventDefault();lastTap=n},{passive:false});
  document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
  ['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
  document.addEventListener('dblclick',e=>e.preventDefault(),{passive:false});
  $('tPause').addEventListener('click',()=>togglePause());
}
function touchUI(){const racing=state==='race'||state==='count';document.body.classList.toggle('racing',racing);
  const on=TOUCH&&racing&&!paused;if($('touch').hidden===on){$('touch').hidden=!on;if(!on){for(const k of['u','d','h','n','l','r'])TS[k]=0}}
  $('touch').classList.toggle('drag',!!mode.drag);$('rotate').hidden=!(TOUCH&&racing&&innerHeight>innerWidth*1.05)}
function togglePause(){if(state!=='count'&&state!=='race')return;paused=!paused;show(paused?'pause':null)}
addEventListener('keydown',e=>{
  if((e.target.tagName==='INPUT'||e.target.tagName==='SELECT')&&e.code!=='Escape')return;
  if(['Space','KeyW','KeyA','KeyS','KeyD'].includes(e.code))e.preventDefault();
  keys.add(e.code);if(e.repeat)return;
  if(e.code==='Enter'){if(!$('lobby').hidden||(!$('done').hidden&&!NETRACE)){e.preventDefault();startRace()}}
  else if(e.code==='KeyR'&&NETRACE){}
  else if(e.code==='KeyR'&&(state==='race'||state==='count'||!$('done').hidden))startRace();
  else if(e.code==='KeyP'||e.code==='Escape'){if(!$('online').hidden)return;if(!$('garage').hidden||!$('profile').hidden||!$('records').hidden)toMenu();else togglePause()}
  else if(e.code==='KeyM')muted=!muted;
  else if(e.code==='KeyC')nextCam();
  else if((e.code==='KeyE'||e.code==='KeyQ')&&mode.drag)dragShift(cars[0],e.code==='KeyE'?1:-1);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>keys.clear());

let booted=false;
const boot=d=>{if(booted)return;booted=true;let has=false;try{has=!!localStorage.getItem('asfaltoneon.perfil')}catch(e){}if(d&&d.prof&&!has)prof={...DEF,...d.prof};toMenu();cam.x=cars[0].x;cam.y=cars[0].y;cam.z=Math.min(vw,vh)/700;requestAnimationFrame(frame)};
window.claude?.hot?.snapshot?.(()=>({prof}));
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
}
