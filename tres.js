'use strict';
// Renderizador 3D do Nitro Nights (Three.js r128).
// O jogo continua 2D por dentro (x, y no chão); aqui x vira X e y vira Z, com Y pra cima.
window.Make3D=function(canvas,C){
const T=THREE;
const R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(matchMedia('(pointer:coarse)').matches?1.25:1.5,window.devicePixelRatio||1));
const scene=new T.Scene(),FOG=new T.Color(C.ground);
scene.background=FOG;scene.fog=new T.Fog(FOG,420,2300);
const cam=new T.PerspectiveCamera(62,1,2,6000);
scene.add(new T.HemisphereLight(0x5c7a96,0x05080b,0.8));
const moon=new T.DirectionalLight(0x9fb8d0,0.5);moon.position.set(-0.4,1,0.3);scene.add(moon);
const head=new T.SpotLight(0xd6ecff,2.4,760,0.5,0.65,1.1);scene.add(head,head.target);
const LIGHT=new T.Color('rgb('+C.light+')');

// ---------- texturas desenhadas na hora ----------
const aniso=R.capabilities.getMaxAnisotropy();
function ctex(w,h,fn,rep){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;return t}
function noisy(g,w,h,base,n,a){g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){g.fillStyle='rgba('+(Math.random()<0.5?'255,255,255':'0,0,0')+','+(a*Math.random()).toFixed(3)+')';g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}}
const texGround=ctex(256,256,(g,w,h)=>noisy(g,w,h,C.ground,3200,0.08),1);
const texSide=ctex(128,128,(g,w,h)=>{noisy(g,w,h,C.side,900,0.1);g.strokeStyle='#00000055';g.lineWidth=3;g.strokeRect(0,0,w,h)},1);
const texRun=ctex(128,128,(g,w,h)=>noisy(g,w,h,C.run,1300,0.12),1);
const texGlow=ctex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(0.5,'rgba(255,255,255,.35)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
const texWin=[0.16,0.24,0.32].map(p=>ctex(128,128,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);for(let y=10;y<h;y+=16)for(let x=6;x<w;x+=14)if(Math.random()<p){g.fillStyle='rgba('+C.light+','+(0.45+Math.random()*0.55).toFixed(2)+')';g.fillRect(x,y,7,8)}},1));
function roadTex(W){return ctex(256,256,(g,w,h)=>{noisy(g,w,h,C.road,5200,0.11);const px=v=>v/W*w;
  g.fillStyle='rgba(180,198,214,.62)';g.fillRect(px(8)-px(1.5),0,px(3),h);g.fillRect(w-px(8)-px(1.5),0,px(3),h);
  g.fillStyle='rgba(180,198,214,.3)';g.fillRect(w/2-px(2),0,px(4),h*0.47)},1)}

// ---------- materiais do cenário ----------
const DS=T.DoubleSide;
const M={
  ground:new T.MeshLambertMaterial({map:texGround}),
  side:new T.MeshLambertMaterial({map:texSide,side:DS}),
  run:new T.MeshLambertMaterial({map:texRun,side:DS}),
  vcol:new T.MeshLambertMaterial({vertexColors:true,side:DS}),
  roof:new T.MeshLambertMaterial({color:C.bRoof}),
  box:new T.MeshLambertMaterial({color:'#243649'}),
  face:C.faces.map((f,k)=>new T.MeshLambertMaterial({color:f,emissive:0xffffff,emissiveMap:texWin[k%3]})),
  tree:new T.MeshLambertMaterial({color:0xffffff}),
  trunk:new T.MeshLambertMaterial({color:'#101a24'}),
  pole:new T.MeshLambertMaterial({color:'#3a4e62'}),
  lamp:new T.MeshBasicMaterial({color:'#eef6fd'}),
  pool:new T.MeshBasicMaterial({map:texGlow,color:LIGHT,transparent:true,opacity:0.2,blending:T.AdditiveBlending,depthWrite:false}),
  halo:new T.SpriteMaterial({map:texGlow,color:LIGHT,transparent:true,opacity:0.55,blending:T.AdditiveBlending,depthWrite:false}),
  tire:new T.MeshLambertMaterial({color:'#0a0e12'}),
  stand:new T.MeshLambertMaterial({color:'#16232f'}),
  gantry:new T.MeshLambertMaterial({color:'#243545'}),
  skid:new T.MeshBasicMaterial({color:'#04080c',transparent:true,opacity:0.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})};

// ---------- pista ----------
let D=null,world=null,gLights=[];const cache={};
function ribbon(d0,d1,y,mat,vlen){
  const pos=[],uv=[],idx=[],n=D.closed?D.N:D.N-1;let L=0;
  for(let i=0;i<=n;i++){const j=i%D.N,p=D.P[j];if(i){const q=D.P[(i-1)%D.N];L+=Math.hypot(p[0]-q[0],p[1]-q[1])}
    pos.push(p[0]+D.NX[j]*d0,y,p[1]+D.NY[j]*d0,p[0]+D.NX[j]*d1,y,p[1]+D.NY[j]*d1);uv.push(0,L/vlen,1,L/vlen);
    if(i){const a=(i-1)*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  return new T.Mesh(g,mat)}
function vgeo(pos,col){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g}
const off=(i,d)=>[D.P[i][0]+D.NX[i]*d,D.P[i][1]+D.NY[i]*d];
function pushQuad(pos,col,a,b,c,d,clr){for(const v of[a,b,c,a,c,d]){pos.push(v[0],v[1],v[2]);col.push(clr.r,clr.g,clr.b)}}
function buildTrack(){
  const G=new T.Group(),n=D.closed?D.N:D.N-1;
  const span=Math.max(D.bx.x1-D.bx.x0,D.bx.y1-D.bx.y0)+5000,gt=texGround.clone();gt.needsUpdate=true;gt.repeat.set(span/256,span/256);
  const gp=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshLambertMaterial({map:gt}));
  gp.rotation.x=-Math.PI/2;gp.position.set((D.bx.x0+D.bx.x1)/2,0,(D.bx.y0+D.bx.y1)/2);G.add(gp);
  G.add(ribbon(-D.SIDE,D.SIDE,0.3,M.side,96));
  G.add(ribbon(-D.WALL,D.WALL,0.6,M.run,128));
  G.add(ribbon(-D.EDGE,D.EDGE,0.9,new T.MeshLambertMaterial({map:roadTex(D.W),side:DS}),172));
  // zebras
  {const pos=[],col=[],ca=new T.Color(C.curbA),cb=new T.Color(C.curbB);
   for(const i of D.CURB){if(!D.closed&&i>=D.N-1)continue;const j=(i+1)%D.N,c=Math.floor(i/2)%2?ca:cb;
     for(const s of[1,-1]){const a=off(i,s*(D.EDGE-2)),b=off(j,s*(D.EDGE-2)),e=off(j,s*(D.EDGE+11)),f=off(i,s*(D.EDGE+11));
       pushQuad(pos,col,[a[0],1.2,a[1]],[b[0],1.2,b[1]],[e[0],2.4,e[1]],[f[0],2.4,f[1]],c)}}
   if(pos.length)G.add(new T.Mesh(vgeo(pos,col),M.vcol))}
  // muro: faixas claras e escuras, tampa clara
  if(D.barreira){const pos=[],col=[],A=new T.Color(C.wallA),B=new T.Color(C.wallB),Tp=new T.Color(C.wallTop),Dk=new T.Color('#1b2734'),H=17;
    for(const s of[1,-1])for(let i=0;i<n;i++){const k=(i+1)%D.N,c=Math.floor(i*14/22)%2?A:B;
      const i0=off(i,s*(D.WALL-4.5)),k0=off(k,s*(D.WALL-4.5)),i1=off(i,s*(D.WALL+4.5)),k1=off(k,s*(D.WALL+4.5));
      pushQuad(pos,col,[i0[0],0,i0[1]],[k0[0],0,k0[1]],[k0[0],H,k0[1]],[i0[0],H,i0[1]],c);
      pushQuad(pos,col,[i1[0],0,i1[1]],[k1[0],0,k1[1]],[k1[0],H,k1[1]],[i1[0],H,i1[1]],Dk);
      pushQuad(pos,col,[i0[0],H,i0[1]],[k0[0],H,k0[1]],[k1[0],H,k1[1]],[i1[0],H,i1[1]],Tp)}
    if(!D.closed)for(const i of[0,D.N-1]){const w=new T.Mesh(new T.BoxGeometry(9,H,2*D.WALL+9),new T.MeshLambertMaterial({color:C.wallA}));w.position.set(D.P[i][0],H/2,D.P[i][1]);w.rotation.y=-D.ang[i];G.add(w)}
    G.add(new T.Mesh(vgeo(pos,col),M.vcol))}
  // linha de chegada xadrez (e de largada na avenida)
  const sq=15,rows=Math.ceil(2*D.EDGE/sq),chk=ctex(32,rows*16,(g)=>{for(let r=0;r<rows;r++)for(let c=0;c<2;c++){g.fillStyle=(r+c)%2?'#e9f0f6':'#0c151e';g.fillRect(c*16,r*16,16,16)}});
  const line=(i,mat)=>{const m=new T.Mesh(new T.PlaneGeometry(30,rows*sq),mat);m.rotation.x=-Math.PI/2;const gg=new T.Group();gg.add(m);gg.position.set(D.P[i][0],1.3,D.P[i][1]);gg.rotation.y=-D.ang[i];G.add(gg)};
  line(D.finishIdx,new T.MeshLambertMaterial({map:chk}));if(!D.closed)line(D.startIdx,new T.MeshLambertMaterial({color:'#9fb2c4'}));
  // pórtico de largada com 3 luzes
  {const gg=new T.Group(),z=D.WALL+10;gg.position.set(D.P[D.startIdx][0],0,D.P[D.startIdx][1]);gg.rotation.y=-D.ang[D.startIdx];
   for(const s of[1,-1]){const p=new T.Mesh(new T.BoxGeometry(7,84,7),M.gantry);p.position.set(0,42,s*z);gg.add(p)}
   const beam=new T.Mesh(new T.BoxGeometry(9,12,2*z+7),M.gantry);beam.position.set(0,84,0);gg.add(beam);
   gLights=[-1,0,1].map(k=>{const m=new T.MeshBasicMaterial({color:'#0b141c'}),b=new T.Mesh(new T.SphereGeometry(4.5,12,8),m);b.position.set(-6,74,k*16);gg.add(b);return m});
   G.add(gg)}
  // prédios com janelas acesas
  for(const b of D.B){const H=b.ht*2.4+30,g=new T.BoxGeometry(b.w,H,b.h),uv=g.attributes.uv;
    for(let f=0;f<6;f++){if(f===2||f===3)continue;const w=f<2?b.h:b.w;for(let v=0;v<4;v++){const k=f*4+v;uv.setXY(k,uv.getX(k)*w/56+(b.win%7)/7,uv.getY(k)*H/48)}}
    const m=new T.Mesh(g,[M.face[0],M.face[1],M.roof,M.roof,M.face[2],M.face[3]]);m.position.set(b.x,H/2,b.y);G.add(m);
    for(const[x,y,w,h]of b.box){const bb=new T.Mesh(new T.BoxGeometry(w,9,h),M.box);bb.position.set(b.x+x,H+4.5,b.y+y);G.add(bb)}}
  // árvores
  if(D.T.length){const crown=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),M.tree,D.T.length),trunk=new T.InstancedMesh(new T.CylinderGeometry(1.6,2.2,1,6),M.trunk,D.T.length),o=new T.Object3D(),c1=new T.Color(C.tree),c2=new T.Color(C.treeHi);
    D.T.forEach((t,i)=>{const h=t.ht*1.4;o.position.set(t.x,h+t.r*0.7,t.y);o.scale.set(t.r,t.r*1.2,t.r);o.rotation.y=i;o.updateMatrix();crown.setMatrixAt(i,o.matrix);crown.setColorAt(i,i%3?c1:c2);
      o.position.set(t.x,h/2+2,t.y);o.scale.set(1,h+4,1);o.rotation.y=0;o.updateMatrix();trunk.setMatrixAt(i,o.matrix)});G.add(crown,trunk)}
  // postes: haste, braço, luminária, brilho e a mancha de luz no chão
  const poleG=new T.CylinderGeometry(1.6,2.2,74,6),headG=new T.BoxGeometry(14,3,8),poolG=new T.PlaneGeometry(400,400);poolG.rotateX(-Math.PI/2);
  for(const l of D.LMP){const p=new T.Mesh(poleG,M.pole);p.position.set(l.x,37,l.y);G.add(p);
    const dx=l.hx-l.x,dz=l.hy-l.y,len=Math.hypot(dx,dz),arm=new T.Mesh(new T.BoxGeometry(len,2,2),M.pole);arm.position.set((l.x+l.hx)/2,73,(l.y+l.hy)/2);arm.rotation.y=-Math.atan2(dz,dx);G.add(arm);
    const hd=new T.Mesh(headG,M.lamp);hd.position.set(l.hx,71,l.hy);hd.rotation.y=arm.rotation.y;G.add(hd);
    const s=new T.Sprite(M.halo);s.scale.set(46,46,1);s.position.set(l.hx,70,l.hy);G.add(s);
    const pl=new T.Mesh(poolG,M.pool);pl.position.set(l.hx,1.6,l.hy);pl.renderOrder=1;G.add(pl)}
  // pilhas de pneu nas curvas
  {const pts=D.TIRE.flatMap(t=>t.st);if(pts.length){const im=new T.InstancedMesh(new T.CylinderGeometry(9,9,9,12),M.tire,pts.length*2),o=new T.Object3D();
    pts.forEach(([x,y],i)=>{for(let k=0;k<2;k++){o.position.set(x,4.5+k*9,y);o.updateMatrix();im.setMatrixAt(i*2+k,o.matrix)}});G.add(im)}}
  // arquibancada com público
  {const s=D.stand,gg=new T.Group();gg.position.set(s.c[0],0,s.c[1]);gg.rotation.y=-s.a;const sd=D.STAND_S;
   for(let k=0;k<5;k++){const b=new T.Mesh(new T.BoxGeometry(s.l,10+k*10,s.d/5),M.stand);b.position.set(0,(10+k*10)/2,sd*(-s.d/2+s.d/10+k*s.d/5));gg.add(b)}
   const roof=new T.Mesh(new T.BoxGeometry(s.l+10,3,s.d+10),M.gantry);roof.position.set(0,74,0);gg.add(roof);
   const pos=[],col=[],cs=['#8aa0b4','#4f667c','#c6d3de'].map(h=>new T.Color(h));
   for(const[x,y,v]of s.crowd){const k=Math.min(4,Math.max(0,Math.floor((sd*y/s.d+0.5)*5)));pos.push(x,12+k*10,y);const c=cs[Math.min(2,Math.floor(v*3))];col.push(c.r,c.g,c.b)}
   const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pos,3));pg.setAttribute('color',new T.Float32BufferAttribute(col,3));
   gg.add(new T.Points(pg,new T.PointsMaterial({size:4,vertexColors:true})));G.add(gg)}
  G.userData.gLights=gLights;
  return G}

// ---------- carros ----------
const SH={hatch:{h:8,cab:[-15,6],ch:8,ct:0.8,nose:3},coupe:{h:7,cab:[-10,8],ch:6.5,ct:0.68,nose:4},muscle:{h:8.5,cab:[-15,2],ch:6.5,ct:0.74,nose:2},jdm:{h:7.5,cab:[-10,7],ch:6.5,ct:0.7,nose:3},super:{h:5.5,cab:[-4,13],ch:5.5,ct:0.58,nose:4},
  pickup:{h:9,cab:[-2,12],ch:7.5,ct:0.86,nose:2},rally:{h:8,cab:[-14,6],ch:8,ct:0.8,nose:3},classic:{h:6.5,cab:[-15,-2],ch:6,ct:0.7,nose:2.5},proto:{h:5,cab:[-2,12],ch:5.5,ct:0.5,nose:5}};
const wheelG=new T.CylinderGeometry(5.2,5.2,4.4,14);wheelG.rotateX(Math.PI/2);const rimG=new T.CylinderGeometry(3,3,4.6,8);rimG.rotateX(Math.PI/2);
const mWheel=new T.MeshLambertMaterial({color:'#05080b'}),mRim=new T.MeshLambertMaterial({color:'#4a5d70'});
function taper(g,sx,sz,yMin){const p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>yMin){p.setX(i,p.getX(i)*sx);p.setZ(i,p.getZ(i)*sz)}g.computeVertexNormals();return g}
function numTex(num,bg,fg){return ctex(64,64,(g)=>{g.fillStyle=bg;g.beginPath();g.arc(32,32,30,0,7);g.fill();g.fillStyle=fg;g.font='700 34px "Chakra Petch",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(num,32,34)})}
function labelTex(t){return ctex(256,64,(g)=>{g.font='700 34px "Chakra Petch",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='rgba(201,215,227,.85)';g.fillText(t,128,34)})}
function carModel(c,ghost){
  const m=c.mdl,sh=SH[c.model],L=m.L,Wd=m.Wd,G=new T.Group(),body=new T.Group();G.add(body);
  const op=ghost?{transparent:true,opacity:0.32,depthWrite:false}:{};
  const paintM=new T.MeshPhongMaterial({color:c.col,specular:0x7f93a8,shininess:80,...op}),dark=new T.MeshPhongMaterial({color:c.dark,shininess:30,...op}),stripe=new T.MeshPhongMaterial({color:c.stripe,shininess:60,...op});
  const glass=new T.MeshPhongMaterial({color:'#0b1620',specular:0x9fc4e6,shininess:140,emissive:'#0a141d',...op}),black=new T.MeshLambertMaterial({color:'#06090c',...op});
  const hl=new T.MeshBasicMaterial({color:'#f6fbff',...op}),tl=new T.MeshBasicMaterial({color:'#6a1a22',...op});
  const y0=3.2,h=sh.h,top=y0+h;
  // carroceria com bico caindo
  const bg=new T.BoxGeometry(L,h,Wd,2,1,1),bp=bg.attributes.position;for(let i=0;i<bp.count;i++){const x=bp.getX(i),y=bp.getY(i);if(y>0&&x>L*0.1)bp.setY(i,y-sh.nose*(x-L*0.1)/(L*0.4));if(y>0&&x<-L*0.45)bp.setY(i,y-1)}bg.computeVertexNormals();
  const bm=new T.Mesh(bg,paintM);bm.position.y=y0+h/2;body.add(bm);
  const skirt=new T.Mesh(new T.BoxGeometry(L*0.96,2.2,Wd+0.6),dark);skirt.position.y=y0+1;body.add(skirt);
  // cabine (vidro) com teto pintado e número
  const cl=sh.cab[1]-sh.cab[0],cx=(sh.cab[0]+sh.cab[1])/2,cab=new T.Mesh(taper(new T.BoxGeometry(cl,sh.ch,Wd*0.84),sh.ct,0.84,0),glass);cab.position.set(cx,top+sh.ch/2-0.4,0);body.add(cab);
  const roof=new T.Mesh(new T.BoxGeometry(cl*sh.ct*0.86,0.7,Wd*0.84*0.84*0.9),paintM);roof.position.set(cx,top+sh.ch-0.2,0);body.add(roof);
  if(!ghost){const nm=new T.Mesh(new T.PlaneGeometry(Wd*0.5,Wd*0.5),new T.MeshBasicMaterial({map:numTex(c.num,c.nb||c.stripe,c.nf||c.lite),transparent:true}));nm.rotation.set(-Math.PI/2,0,Math.PI/2);nm.position.set(cx,top+sh.ch+0.3,0);body.add(nm)}
  // faixas
  const liv=c.liv??1;
  if(liv===1){for(const z of[-3,3]){const s=new T.Mesh(new T.BoxGeometry(L*0.34,0.5,2.2),stripe);s.position.set(L*0.27,top-sh.nose*0.45+0.4,z);s.rotation.z=-Math.atan2(sh.nose,L*0.4);body.add(s);
      const r=new T.Mesh(new T.BoxGeometry(cl*sh.ct*0.86+0.2,0.3,2.2),stripe);r.position.set(cx,top+sh.ch+0.05,z);body.add(r);
      const tk=new T.Mesh(new T.BoxGeometry(L/2+sh.cab[0]-1,0.5,2.2),stripe);tk.position.set((-L/2+sh.cab[0])/2,top+0.25,z);body.add(tk)}}
  else if(liv===2){for(const z of[-1,1]){const s=new T.Mesh(new T.BoxGeometry(L*0.86,1.6,0.4),stripe);s.position.set(0,y0+h*0.62,z*(Wd/2+0.15));body.add(s);
      const s2=new T.Mesh(new T.BoxGeometry(L*0.5,0.7,0.4),stripe);s2.position.set(-L*0.1,y0+h*0.3,z*(Wd/2+0.15));body.add(s2)}}
  else if(liv===3){const lo=new T.Mesh(new T.BoxGeometry(L*1.005,h*0.5,Wd+0.3),stripe);lo.position.y=y0+h*0.25;body.add(lo);
    const hd=new T.Mesh(new T.BoxGeometry(L*0.22,0.4,Wd*0.86),stripe);hd.position.set(L*0.36,top-sh.nose*0.8+0.2,0);hd.rotation.z=-Math.atan2(sh.nose,L*0.4);body.add(hd)}
  else if(liv===4){const n=new T.Mesh(new T.BoxGeometry(L*0.2,h+0.4,Wd+0.4),stripe);n.position.set(L*0.42,y0+h/2-sh.nose*0.5,0);body.add(n);
    for(const z of[-1,1]){const d=new T.Mesh(new T.BoxGeometry(L*0.55,h*0.36,0.4),stripe);d.position.set(L*0.05,y0+h*0.55,z*(Wd/2+0.15));d.rotation.z=0.22;body.add(d)}}
  // detalhes por modelo
  if(c.model==='muscle'){const sc=new T.Mesh(new T.BoxGeometry(9,2.6,7),dark);sc.position.set(L*0.27,top-0.3,0);body.add(sc)}
  if(c.model==='jdm'){for(const x of[L*0.3,-L*0.28])for(const z of[-1,1]){const f=new T.Mesh(new T.BoxGeometry(13,5,2.5),paintM);f.position.set(x,y0+5,z*(Wd/2+1));body.add(f)}
    for(const z of[-6,6]){const p=new T.Mesh(new T.BoxGeometry(1.5,6,1.5),black);p.position.set(-L/2+3,top+3,z);body.add(p)}
    const w=new T.Mesh(new T.BoxGeometry(5,0.8,Wd+4),black);w.position.set(-L/2+3,top+6.4,0);body.add(w)}
  if(c.model==='super'){const eng=new T.Mesh(new T.BoxGeometry(13,1.2,12),dark);eng.position.set(-L*0.3,top+0.2,0);body.add(eng);
    for(const z of[-1,1]){const fin=new T.Mesh(new T.BoxGeometry(10,3.5,1),dark);fin.position.set(-L/2+6,top+1.7,z*(Wd/2-2));body.add(fin)}
    const sp=new T.Mesh(new T.BoxGeometry(3,0.7,Wd+1),black);sp.position.set(-L/2+1.5,top+3.6,0);body.add(sp)}
  if(c.model==='pickup'){const bed=new T.Mesh(new T.BoxGeometry(L*0.44,0.6,Wd*0.82),black);bed.position.set(-L*0.26,top+0.05,0);body.add(bed);
    for(const z of[-1,1]){const r=new T.Mesh(new T.BoxGeometry(L*0.46,2.4,1.2),paintM);r.position.set(-L*0.26,top+1.2,z*(Wd/2-0.6));body.add(r)}
    const tg=new T.Mesh(new T.BoxGeometry(1.2,2.4,Wd),paintM);tg.position.set(-L/2+0.6,top+1.2,0);body.add(tg);
    const gr=new T.Mesh(new T.BoxGeometry(0.8,h*0.6,Wd*0.6),black);gr.position.set(L/2+0.1,y0+h*0.5,0);body.add(gr)}
  if(c.model==='rally'){const sc=new T.Mesh(new T.BoxGeometry(5,1.4,5),dark);sc.position.set(cx+1,top+sh.ch+0.4,0);body.add(sc);
    for(const z of[-7.5,-2.5,2.5,7.5]){const l=new T.Mesh(new T.CylinderGeometry(1.6,1.6,1,12),hl);l.rotation.z=Math.PI/2;l.position.set(L/2+0.6,y0+h*0.6,z);body.add(l)}
    const w=new T.Mesh(new T.BoxGeometry(3,0.7,Wd+2),black);w.position.set(-L/2+2,top+sh.ch-0.5,0);body.add(w);
    for(const x of[L*0.3-6,-L*0.28-6])for(const z of[-1,1]){const f=new T.Mesh(new T.BoxGeometry(0.6,4,4),black);f.position.set(x,y0+1,z*(Wd/2-1.5));body.add(f)}}
  if(c.model==='classic'){const chrome=new T.MeshPhongMaterial({color:'#c9d4de',specular:0xffffff,shininess:140,...op});
    for(const x of[L/2+0.4,-L/2-0.4]){const b=new T.Mesh(new T.BoxGeometry(1.2,1.6,Wd*0.8),chrome);b.position.set(x,y0+2.2,0);body.add(b)}
    for(const z of[-1,1]){const r=new T.Mesh(new T.CylinderGeometry(2.3,2.3,0.6,16),hl);r.rotation.z=Math.PI/2;r.position.set(L/2-0.4,y0+h*0.5,z*Wd*0.34);body.add(r)}}
  if(c.model==='proto'){const fin=new T.Mesh(new T.BoxGeometry(L*0.4,6,0.6),paintM);fin.position.set(-L*0.24,top+3,0);body.add(fin);
    for(const z of[-6,6]){const p=new T.Mesh(new T.BoxGeometry(1.4,7,1.4),black);p.position.set(-L/2+3,top+3.5,z);body.add(p)}
    const w=new T.Mesh(new T.BoxGeometry(6,0.8,Wd+6),black);w.position.set(-L/2+3,top+7.4,0);body.add(w);
    for(const z of[-1,1]){const e=new T.Mesh(new T.BoxGeometry(7,6,0.6),black);e.position.set(-L/2+3,top+5,z*(Wd/2+3));body.add(e)}}
  if(c.model==='hatch'||c.model==='coupe'){const sp=new T.Mesh(new T.BoxGeometry(3,1,Wd*0.8),dark);sp.position.set(sh.cab[0]-1,top+sh.ch-1,0);body.add(sp)}
  // faróis e lanternas
  for(const z of[-1,1]){const f=new T.Mesh(new T.BoxGeometry(1.2,2,4),hl);f.position.set(L/2-0.2,y0+h*0.55-sh.nose*0.6,z*Wd*0.32);body.add(f);
    const t=new T.Mesh(new T.BoxGeometry(1,2.2,Wd*0.3),tl);t.position.set(-L/2-0.2,y0+h*0.62,z*Wd*0.3);body.add(t)}
  // rodas (as da frente esterçam)
  const wheels=[],front=[];
  for(const x of[L*0.3,-L*0.28])for(const z of[-1,1]){const piv=new T.Group();piv.position.set(x,5.2,z*(Wd/2-1.2));const w=new T.Mesh(wheelG,ghost?black:mWheel),r=new T.Mesh(rimG,ghost?black:mRim);w.add(r);piv.add(w);G.add(piv);wheels.push(w);if(x>0)front.push(piv)}
  let cone=null,label=null;
  if(!ghost){
    const cg=new T.BufferGeometry(),f=L/2,len=230,lc=LIGHT,k=0.3;
    cg.setAttribute('position',new T.Float32BufferAttribute([f,1.5,-6,f+len,1.5,-80,f+len,1.5,80,f,1.5,-6,f+len,1.5,80,f,1.5,6],3));
    cg.setAttribute('color',new T.Float32BufferAttribute([lc.r*k,lc.g*k,lc.b*k,0,0,0,0,0,0,lc.r*k,lc.g*k,lc.b*k,0,0,0,lc.r*k,lc.g*k,lc.b*k],3));
    cone=new T.Mesh(cg,new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:DS}));cone.renderOrder=2;G.add(cone);
    const shadow=new T.Mesh(new T.PlaneGeometry(L+14,Wd+12),new T.MeshBasicMaterial({map:texGlow,color:'#000',transparent:true,opacity:0.75,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=1.4;G.add(shadow);
}
  if(c.ai||c.net){label=new T.Sprite(new T.SpriteMaterial({map:labelTex(c.nm),transparent:true,depthWrite:false}));label.scale.set(44,11,1);label.position.y=30;G.add(label)}
  return{G,body,wheels,front,tl,label}}
function dispose(o){o.traverse(n=>{if(n.geometry&&n.geometry!==wheelG&&n.geometry!==rimG)n.geometry.dispose();const ms=n.material?(Array.isArray(n.material)?n.material:[n.material]):[];for(const m of ms){if(m===mWheel||m===mRim)continue;if(m.map)m.map.dispose();m.dispose()}})}

let carObjs=[],ghostObj=null,ghostKey='';
function setCars(cars,MODELS,ghostOthers){for(const o of carObjs){scene.remove(o.G);dispose(o.G)}carObjs=cars.map((c,i)=>{const o=carModel({...c,mdl:MODELS[c.model]},!!ghostOthers&&i>0);scene.add(o.G);return o})}
function setGhost(g,MODELS,paint){const key=g?g.m+g.c:'';if(key===ghostKey)return;ghostKey=key;if(ghostObj){scene.remove(ghostObj.G);dispose(ghostObj.G);ghostObj=null}
  if(g){ghostObj=carModel({model:g.m,mdl:MODELS[g.m],...paint(g.c),num:'',ai:false},true);scene.add(ghostObj.G)}}

// ---------- marcas de pneu e partículas (buffers reaproveitados) ----------
const SKMAX=1600,skPos=new Float32Array(SKMAX*18),skG=new T.BufferGeometry();skG.setAttribute('position',new T.BufferAttribute(skPos,3));
const skidMesh=new T.Mesh(skG,M.skid);skidMesh.frustumCulled=false;skidMesh.renderOrder=1;scene.add(skidMesh);
function mkPoints(n,size,blend,op){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3),3));
  const p=new T.Points(g,new T.PointsMaterial({size,map:texGlow,vertexColors:true,transparent:true,opacity:op,depthWrite:false,blending:blend}));p.frustumCulled=false;scene.add(p);return p}
const smoke=mkPoints(600,46,T.NormalBlending,0.28),spark=mkPoints(600,7,T.AdditiveBlending,1),tmpC=new T.Color();

// ---------- câmera e quadro ----------
let fov=62;
function resize(){R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/Math.max(1,innerHeight);cam.updateProjectionMatrix()}
resize();
function track(id,data){D=data;if(world)scene.remove(world);world=cache[id]||(cache[id]=buildTrack());gLights=world.userData.gLights;scene.add(world)}
function render(o){
  if(!D)return;const cars=o.cars,pl=cars[0],dt=o.dt||1/60;
  // carros
  cars.forEach((c,i)=>{const ob=carObjs[i];if(!ob)return;ob.G.position.set(c.x,0,c.y);ob.G.rotation.y=-c.a;
    const fx=Math.cos(c.a),fy=Math.sin(c.a),lat=-c.vx*fy+c.vy*fx;ob.body.rotation.x=Math.max(-0.06,Math.min(0.06,-lat/4000));
    for(const p of ob.front)p.rotation.y=-c.steer*0.45;for(const w of ob.wheels)w.rotation.z-=c.spd*dt/5.2;
    ob.tl.color.set(c.brk?'#ff4a4a':'#6a1a22');if(ob.label)ob.label.visible=!o.menu&&Math.hypot(c.x-cam.position.x,c.y-cam.position.z)>170});
  if(ghostObj){ghostObj.G.visible=!!o.ghost;if(o.ghost){ghostObj.G.position.set(o.ghost.x,0,o.ghost.y);ghostObj.G.rotation.y=-o.ghost.a}}
  // farol do jogador ilumina a pista de verdade
  const fx=Math.cos(pl.a),fy=Math.sin(pl.a);head.position.set(pl.x+fx*20,16,pl.y+fy*20);head.target.position.set(pl.x+fx*320,0,pl.y+fy*320);head.target.updateMatrixWorld();
  // semáforo do pórtico
  gLights.forEach((m,k)=>m.color.set(k<o.lit?'#ffffff':'#0b141c'));
  // marcas de pneu
  const sk=o.skids,ns=Math.min(SKMAX,sk.length),st=sk.length-ns;
  for(let k=0;k<ns;k++){const s=sk[st+k],dx=s.x2-s.x1,dy=s.y2-s.y1,l=Math.hypot(dx,dy)||1,nx=-dy/l*2.6,ny=dx/l*2.6,y=1.5;
    skPos.set([s.x1+nx,y,s.y1+ny,s.x2+nx,y,s.y2+ny,s.x2-nx,y,s.y2-ny,s.x1+nx,y,s.y1+ny,s.x2-nx,y,s.y2-ny,s.x1-nx,y,s.y1-ny],k*18)}
  skG.setDrawRange(0,ns*6);skG.attributes.position.needsUpdate=true;
  // fumaça e faíscas
  let a=0,b=0;const sp=smoke.geometry.attributes,pk=spark.geometry.attributes;
  for(const p of o.parts){tmpC.set(p.c);const k=Math.max(0,p.l/p.m);
    if(p.smoke){if(a>=600)continue;sp.position.setXYZ(a,p.x,6+(1-k)*14,p.y);sp.color.setXYZ(a,tmpC.r*k,tmpC.g*k,tmpC.b*k);a++}
    else{if(b>=600)continue;pk.position.setXYZ(b,p.x,7,p.y);pk.color.setXYZ(b,tmpC.r*k,tmpC.g*k,tmpC.b*k);b++}}
  smoke.geometry.setDrawRange(0,a);spark.geometry.setDrawRange(0,b);sp.position.needsUpdate=sp.color.needsUpdate=pk.position.needsUpdate=pk.color.needsUpdate=true;
  // câmera: no lobby gira em volta do carro; na corrida fica atrás, olhando pra frente
  const v=Math.abs(pl.spd),E=r=>1-Math.exp(-r*dt);
  if(o.menu){const t=o.t*0.12,r=200;cam.position.set(pl.x+Math.cos(t)*r,78,pl.y+Math.sin(t)*r);cam.lookAt(pl.x,10,pl.y);
    cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*0.1,innerWidth,innerHeight);fov=56}
  else{cam.clearViewOffset();const dx=Math.cos(o.camR),dz=Math.sin(o.camR),back=92+v*0.045,hh=40+v*0.012,sh=o.shake*0.7;
    cam.position.set(pl.x-dx*back+(Math.random()-0.5)*sh,hh+(Math.random()-0.5)*sh,pl.y-dz*back+(Math.random()-0.5)*sh);
    cam.lookAt(pl.x+dx*(70+v*0.08),8,pl.y+dz*(70+v*0.08));fov+=(60+Math.min(12,v*0.013)+(pl.boost?7:0)-fov)*E(3)}
  cam.fov=fov;cam.updateProjectionMatrix();
  R.render(scene,cam)}
// ---------- garagem 3D ----------
const gs=new T.Scene();gs.background=new T.Color('#05090d');gs.fog=new T.Fog('#05090d',380,900);
gs.add(new T.HemisphereLight(0x8aa6c0,0x0a1016,0.95));
const gKey=new T.SpotLight(0xe6f2ff,2.2,700,0.55,0.5,1);gKey.position.set(60,260,140);gKey.target.position.set(0,0,0);gs.add(gKey,gKey.target);
const gRim=new T.PointLight(0x8fd0ff,0.9,420);gRim.position.set(-160,90,-60);gs.add(gRim);
{const fl=new T.Mesh(new T.PlaneGeometry(1400,1000),new T.MeshPhongMaterial({color:'#4a5f73',specular:0x2a3a4a,shininess:40,map:ctex(256,256,(g,w,h)=>{noisy(g,w,h,'#10181f',3000,0.08);g.strokeStyle='#ffffff10';g.lineWidth=2;for(let i=0;i<=8;i++){g.beginPath();g.moveTo(i*32,0);g.lineTo(i*32,h);g.stroke();g.beginPath();g.moveTo(0,i*32);g.lineTo(w,i*32);g.stroke()}},true)}));
  fl.material.map.repeat.set(14,10);fl.rotation.x=-Math.PI/2;gs.add(fl);
  const wall=new T.Mesh(new T.PlaneGeometry(1400,320),new T.MeshLambertMaterial({color:'#0d151d'}));wall.position.set(0,160,-260);gs.add(wall);
  const neon=new T.MeshBasicMaterial({color:'#8fd0ff'}),soft=new T.MeshBasicMaterial({color:'#c9e9ff'});
  for(const y of[46,48.5]){const b=new T.Mesh(new T.BoxGeometry(900,y===46?1.4:0.5,1),y===46?neon:soft);b.position.set(0,y+60,-258);gs.add(b)}
  for(let k=-3;k<=3;k++){const pan=new T.Mesh(new T.BoxGeometry(70,2,14),soft);pan.position.set(k*120,250,-40);gs.add(pan)}
  // vagas pintadas no chão
  const lineM=new T.MeshBasicMaterial({color:'#2c3e50'});
  for(let k=0;k<=9;k++){const th=((k-0.5)/8-0.5)*2.5,l=new T.Mesh(new T.PlaneGeometry(2,90),lineM);l.rotation.x=-Math.PI/2;l.rotation.z=-th;l.position.set(Math.sin(th)*235,0.3,-Math.cos(th)*235+10);gs.add(l)}
  // plataforma giratória
  const tt=new T.Mesh(new T.CylinderGeometry(52,54,3,64),new T.MeshPhongMaterial({color:'#1d2a36',specular:0x1a2633,shininess:20}));tt.position.y=1.5;gs.add(tt);
  const ring=new T.Mesh(new T.TorusGeometry(53,0.8,8,96),neon);ring.rotation.x=Math.PI/2;ring.position.y=3.1;gs.add(ring);
  const glow=new T.Mesh(new T.PlaneGeometry(170,170),new T.MeshBasicMaterial({map:texGlow,color:'#8fd0ff',transparent:true,opacity:0.22,blending:T.AdditiveBlending,depthWrite:false}));glow.rotation.x=-Math.PI/2;glow.position.y=0.4;gs.add(glow);
  // ferramentas e pneus encostados na parede
  const tire=new T.MeshLambertMaterial({color:'#07090b'});for(let k=0;k<5;k++){const t=new T.Mesh(new T.CylinderGeometry(9,9,6,20),tire);t.position.set(330+(k%2)*4,3+k*6.2,-235);gs.add(t)}
  const cab=new T.Mesh(new T.BoxGeometry(70,46,18),new T.MeshPhongMaterial({color:'#1d2a37',shininess:40}));cab.position.set(-330,23,-245);gs.add(cab);
  for(let k=0;k<4;k++){const d=new T.Mesh(new T.BoxGeometry(66,0.6,0.6),soft);d.position.set(-330,8+k*11,-235.6);gs.add(d)}}
let gObjs={},gSig='',gSel=null;
function garage(list,sel){
  const sig=JSON.stringify(list.map(c=>[c.model,c.col,c.stripe,c.liv,c.num]));
  if(sig!==gSig){gSig=sig;for(const k in gObjs){gs.remove(gObjs[k].G);dispose(gObjs[k].G)}gObjs={};
    const others=list.filter(()=>true);
    list.forEach((c,i)=>{const o=carModel({...c,ai:false},false);o.G.children.forEach(ch=>{if(ch.material&&ch.material.blending===T.AdditiveBlending)ch.visible=false});
      const th=(i/(list.length-1)-0.5)*2.5;o.bay={x:Math.sin(th)*230,z:-Math.cos(th)*230+10,a:-(th+Math.PI/2)};o.p={x:o.bay.x,z:o.bay.z,a:o.bay.a};gs.add(o.G);gObjs[c.model]=o})}
  gSel=sel}
function renderGarage(t,dt){
  const E=r=>1-Math.exp(-r*dt);
  for(const k in gObjs){const o=gObjs[k],me=k===gSel,tx=me?0:o.bay.x,tz=me?0:o.bay.z,ta=me?t*0.35:o.bay.a;
    const e=Math.min(1,E(4)*Math.max(1,dt*60));o.p.x+=(tx-o.p.x)*e;o.p.z+=(tz-o.p.z)*e;o.p.a=me?ta:o.p.a+(ta-o.p.a)*E(4);
    o.G.position.set(o.p.x,me?3:0,o.p.z);o.G.rotation.y=o.p.a;for(const w of o.wheels)w.rotation.z=0}
  const r=215,ang=0.5+Math.sin(t*0.15)*0.16;cam.position.set(Math.sin(ang)*r,84,Math.cos(ang)*r);cam.lookAt(0,8,-40);
  const wide=innerWidth>860;if(wide)cam.setViewOffset(innerWidth,innerHeight,innerWidth*0.2,innerHeight*0.12,innerWidth,innerHeight);else cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*0.2,innerWidth,innerHeight);
  cam.fov=48;cam.updateProjectionMatrix();R.render(gs,cam);cam.clearViewOffset()}
return{track,cars:setCars,ghost:setGhost,render,resize,garage,renderGarage}};
