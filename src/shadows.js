/* TERRANOVA · shadows.js — echte Schlagschatten von Sonne und Mond
   Jeder Baukörper wird als Liste konvexer Körper beschrieben (Quader, Giebeldach, Säule, Kuppel …). Die Liste
   entsteht, indem das Gebäude einmal „blind“ gezeichnet wird: der Architektur-Baukasten (_mk/_arch) schreibt
   dabei seine Teile in SHREC mit. Gebäude ohne Baukasten haben unten eine eigene Beschreibung (_SHX).
   Schatten eines Punktes in Höhe h: Fußpunkt + h·(vx,vy); Schatten eines Körpers: konvexe Hülle seiner Punkte.
   Punkte liegen als [wx,wy,h] in Welt-px (Zoom 1). */
let SHREC=null, THUMB=false;                                   // THUMB: Menübild (behält den alten weichen Bodenschatten)

// ---- Lichtstand ----
// Tags wandert der Schatten von links vorn nach rechts, mittags kurz, im Winter länger; nachts folgt er dem Mond.
function castLight(){
  const cloud=1-0.7*ENV.rainAmt;
  if(ENV.dayOn&&ENV.night>0.45){ const M=moonState(); return {k:0.5*M.k,vx:M.vx,vy:M.vy,col:'#0a1026'}; }
  const t=ENV.dayOn?Math.max(0,Math.min(1,(ENV.day-0.25)/0.5)):0.62, up=Math.sin(t*Math.PI);
  const sp=seasonPhase(tickCount), i=Math.floor(sp)%4, f=sp-Math.floor(sp), A=[52,64,50,36], top=A[i]*(1-f)+A[(i+1)%4]*f;
  const az=Math.PI*(0.74-0.70*t), len=Math.min(2.3,1/Math.tan((9+(top-9)*up)*Math.PI/180))*0.84;
  const k=ENV.dayOn?_smooth(0.05,0.24,up)*_smooth(0.45,0.95,ENV.daylight):1;
  return {k:0.36*k*cloud,vx:Math.cos(az)*len,vy:Math.sin(az)*len*0.5,col:'#141228'};
}

// ---- Körper mitschreiben ----
const _SHR=TW*Math.SQRT1_2;                                    // Kreis r (Felder) -> Ellipse in Welt-px
function _shAdd(gx,gy,list){ SHREC.push(list.map(([u,v,h])=>{ const w=worldOf(gx+u,gy+v); return [w.wx,w.wy,h]; })); }
function _shBox(gx,gy,u0,v0,u1,v1,h0,h1){ if(h1<2) return; const L=[]; for(const h of [h0,h1]) L.push([u0,v0,h],[u1,v0,h],[u1,v1,h],[u0,v1,h]); _shAdd(gx,gy,L); }
function _shRing(L,x,y,r,h,n){ n=n||10; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2; L.push([x+Math.cos(a)*r,y+Math.sin(a)*r/2,h]); } return L; }
function _shRound(gx,gy,u,v,rings){ const w=worldOf(gx+u,gy+v), L=[]; for(const [r,h] of rings) if(r>0) _shRing(L,w.wx,w.wy,r*_SHR,h); else L.push([w.wx,w.wy,h]); SHREC.push(L); }
function _shStick(x,y,w,h0,h1){ const L=[]; for(const h of [h0,h1]) L.push([x-w/2,y,h],[x+w/2,y,h],[x,y-w*0.4,h],[x,y+w*0.4,h]); SHREC.push(L); }
function _shPole(gx,gy,u,v,w,h0,h1){ const p=worldOf(gx+u,gy+v); _shStick(p.wx,p.wy,w,h0,h1); }
function _shCrown(x,y,k,trunk,rings){ if(trunk) _shStick(x,y,trunk*k,0,rings[1][1]*k); const L=[]; for(const [r,h] of rings) r?_shRing(L,x,y,r*k,h*k,8):L.push([x,y,h*k]); SHREC.push(L); }
// Baukasten-Teile (aus _arch aufgerufen, nur beim Mitschreiben)
const _shPart={
  gable:(gx,gy,u0,v0,u1,v1,h,rise,axis)=>_shAdd(gx,gy,[[u0,v0,h],[u1,v0,h],[u1,v1,h],[u0,v1,h]].concat(axis==='u'?[[u0,(v0+v1)/2,h+rise],[u1,(v0+v1)/2,h+rise]]:[[(u0+u1)/2,v0,h+rise],[(u0+u1)/2,v1,h+rise]])),
  shed:(gx,gy,u0,v0,u1,v1,lo,hi,dir)=>_shAdd(gx,gy,[[u0,v0,lo],[u1,v0,lo],[u1,v1,lo],[u0,v1,lo]].concat(dir==='sw'?[[u0,v0,hi],[u1,v0,hi]]:[[u0,v0,hi],[u0,v1,hi]])),
  drum:(gx,gy,u,v,r,h0,h1,col,r1)=>_shRound(gx,gy,u,v,[[r,h0],[r1==null?r:r1,h1]]),
  cone:(gx,gy,u,v,r,h,rise)=>_shRound(gx,gy,u,v,[[r,h],[0,h+rise]]),
  dome:(gx,gy,u,v,r,h,hgt)=>_shRound(gx,gy,u,v,[[r,h],[r*0.87,h+hgt*0.5],[r*0.5,h+hgt*0.87],[0,h+hgt]]),
  vault:(gx,gy,u0,v0,u1,v1,h,rise,axis)=>{ const L=[], au=axis==='u', m=au?(v0+v1)/2:(u0+u1)/2, r=au?(v1-v0)/2:(u1-u0)/2;
    for(let i=0;i<=6;i++){ const a=Math.PI*i/6, d=m-Math.cos(a)*r, z=h+Math.sin(a)*rise; for(const e of au?[u0,u1]:[v0,v1]) L.push(au?[e,d,z]:[d,e,z]); } _shAdd(gx,gy,L); },
  col:(gx,gy,u,v,h0,h1,c,w)=>_shPole(gx,gy,u,v,(w||2.4)*1.1,h0,h1),
  post:(gx,gy,u,v,h0,h1,w)=>_shPole(gx,gy,u,v,w||1.5,h0,h1),
  cypress:(gx,gy,u,v,k)=>{ const p=worldOf(gx+u,gy+v); _shCrown(p.wx,p.wy,k,1.2,[[2.6,2],[3.6,8],[0,21]]); }
};
// Zeichenfunktionen des Baukastens so umhüllen, dass sie beim Mitschreiben zusätzlich ihren Körper melden
function _shWrap(gx,gy,A){ if(SHREC) for(const n in _shPart){ const fn=A[n], rec=_shPart[n]; A[n]=(...a)=>{ rec(gx,gy,...a); return fn(...a); }; } return A; }

// ---- eigene Beschreibungen für Bauten ohne Baukasten ----
const _B=(x,y)=>(...a)=>_shBox(x,y,...a);
const _shFort=(x,y)=>{ for(const [u0,v0,u1,v1,h] of fortShape(x,y)) _shBox(x,y,u0,v0,u1,v1,0,h); };
const _SHX={
  wall:_shFort, tower:_shFort, gate:_shFort,
  aqueduct:(x,y)=>{ for(const b of aqBoxes(x,y,0)) _shBox(0,0,b.x0,b.y0,b.x1,b.y1,b.e/cam.scale,b.e/cam.scale+b.H); },
  well:(x,y)=>{ _shBox(x,y,0.21,0.21,0.79,0.79,0,8); _shPole(x,y,0.21,0.79,2.5,8,27); _shPole(x,y,0.79,0.21,2.5,8,27); _shAdd(x,y,[[0.16,0.7,27],[0.3,0.84,27],[0.84,0.3,27],[0.7,0.16,27],[0.5,0.5,37]]); },
  market:(x,y,t)=>{ const n=Math.max(2,Math.min(6,_shKinds(t))); [[0.74,0.24],[0.26,0.24],[0.76,0.70],[0.24,0.68],[0.50,0.46],[0.50,0.90]].slice(0,n).forEach(([v,u])=>{ const p=worldOf(x+u,y+v);
      SHREC.push([[-6.4,1.4,14],[6.4,1.4,14],[5.2,-1.4,17],[-5.2,-1.4,17]].map(([a,b,h])=>[p.wx+a,p.wy+b,h])); _shStick(p.wx-5,p.wy,1.1,0,14); _shStick(p.wx+5,p.wy,1.1,0,14); SHREC.push([[-5,0,0],[5,0,0],[5,0,8],[-5,0,8]].map(([a,b,h])=>[p.wx+a,p.wy+b,h])); }); },
  warehouse:(x,y,t)=>{ for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) _shPole(x,y,u,v,2.4,0,16); _shBox(x,y,0,0,1,1,0,3);
    if(t.bay!==3){ const d=t.bay===0?0.6:0.2; _shAdd(x,y,[[0,0,21],[1,0,17],[0,1,17],[d,1,15],[1,d,15],[0,0,15]]); } },
  quarry:(x,y)=>_shBox(x,y,0,0,1,1,0,4), marblequarry:(x,y)=>_shBox(x,y,0,0,1,1,0,4),
  roadblock:(x,y)=>{ _shPole(x,y,0.19,0.81,2.6,0,12); _shPole(x,y,0.81,0.19,2.6,0,12); _shAdd(x,y,[[0.19,0.81,10],[0.81,0.19,10],[0.19,0.81,14],[0.81,0.19,14]]); },
  theater:(x,y)=>{ const [w,h]=BUILD.theater.foot, H=CULTURE.theater.h, n=12; for(let i=0;i<n;i++){ const L=[]; for(const j of [i,i+1]){ const a=Math.PI*(0.9+1.2*j/n), c=Math.cos(a), q=Math.sin(a); L.push([(0.5+0.46*c)*w,(0.5+0.44*q)*h,0],[(0.5+0.46*c)*w,(0.5+0.44*q)*h,H],[(0.5+0.19*c)*w,(0.5+0.18*q)*h,2]); } _shAdd(x,y,L); } },
  amphitheater:(x,y)=>_shOval(x,y,'amphitheater'), colosseum:(x,y)=>_shOval(x,y,'colosseum'),
  barracks:(x,y)=>{ const [w,h]=BUILD.barracks.foot, b=(a,c,d,e,z0,z)=>_shBox(x,y,a*w,c*h,d*w,e*h,z0,z), t=0.02; b(0,0,1,t,0,14); b(0,0,t,1,0,14); b(1-t,0,1,1,0,14); b(0,1-t,1,1,0,14);
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) _shPole(x,y,u*w,v*h,4.8,0,21);
    _shAdd(x,y,[[0.3*w,0.3*h,0],[0.7*w,0.3*h,0],[0.7*w,0.7*h,0],[0.3*w,0.7*h,0],[0.3*w,0.3*h,26],[0.7*w,0.3*h,26],[0.7*w,0.7*h,26],[0.3*w,0.7*h,26],[0.5*w,0.5*h,39]]); },
  reservoir:(x,y)=>{ _shBox(x,y,0.05,0.05,0.95,0.95,0,9); _shRound(x,y,0.5,0.5,[[0.215,6],[0.215,34],[0,44]]); },
  fountain:(x,y)=>{ _shRound(x,y,0.5,0.5,[[0.36,0],[0.36,6]]); _shRound(x,y,0.5,0.5,[[0.06,6],[0.16,20],[0.05,30]]); },
  statue:(x,y)=>{ const v=statueVariant(x,y), R=(...r)=>_shRound(x,y,0.5,0.5,r), b=_B(x,y);
    if(v===0){ b(0.33,0.33,0.67,0.67,0,16); R([0.05,16],[0.09,26],[0.09,34],[0.03,42]); }
    else if(v===1){ b(0.21,0.33,0.79,0.67,0,14); _shAdd(x,y,[[0.24,0.5,22],[0.76,0.5,22],[0.8,0.5,33],[0.72,0.5,38],[0.22,0.5,29]]); for(const u of [0.27,0.7]) _shPole(x,y,u,0.5,2.4,14,24); R([0.05,24],[0.06,36],[0.02,43]); }
    else if(v===2){ b(0.34,0.34,0.66,0.66,0,11); R([0.07,11],[0.06,37],[0.1,40]); R([0.05,40],[0.07,46],[0,49]); }
    else if(v===3){ b(0.3,0.3,0.7,0.7,0,5); b(0.38,0.38,0.62,0.62,0,13); _shAdd(x,y,[[0.4,0.4,13],[0.6,0.4,13],[0.6,0.6,13],[0.4,0.6,13],[0.44,0.44,50],[0.56,0.44,50],[0.56,0.56,50],[0.44,0.56,50],[0.5,0.5,56]]); }
    else { b(0.37,0.37,0.63,0.63,0,18); R([0.07,18],[0.08,24],[0.04,33]); } }
};
function _shOval(x,y,kind){ const [w,h]=BUILD[kind].foot, H=CULTURE[kind].h, L=[]; for(let i=0;i<20;i++){ const a=i/20*Math.PI*2, u=(0.5+0.47*Math.cos(a))*w, v=(0.5+0.47*Math.sin(a))*h; L.push([u,v,0],[u,v,H]); } _shAdd(x,y,L); }
function _shKinds(t){ return ['bread','fish','fruit','veg','meat','cer','oil','wine','cloth','furn'].reduce((n,k)=>n+((t[k]||0)>0?1:0),0); }

// ---- Körperliste je Feld ----
let _shDummy=null;
function _shShapes(x,y){
  const t=grid[y][x], tp=t.type, kr=SHREC, out=SHREC=[]; let kc=ctx, km=cam, ks=SILH;
  try{
    if(tp==='empty'){
      if(t.terr==='mountain'){ if(t.mh===undefined) computeMountainHeights(); const H=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>[u,v,mtnCornerH(x+u,y+v)*STEP]); if(H.some(p=>p[2]>3)) _shAdd(x,y,H.concat(H.map(p=>[p[0],p[1],0]))); }
      else if((TERR[t.terr]||TERR.grass).trees){                // Standorte und Größen wie treeDeco
        const c=worldOf(x+0.5,y+0.5), ty=t.forest||'fir', n=1+((x*7+y*3)%2), CR={fir:[[8,9],[5.5,22],[0,40]],leaf:[[6,14],[10,23],[6.5,32]],pine:[[8,29],[12,33],[7,39]]};
        for(let i=0;i<n;i++) _shCrown(c.wx+(rng2(x*9+i,y)-0.5)*TW*0.42,c.wy+(rng2(x,y*9+i)-0.5)*TH*0.42,0.85+rng2(x+i,y+i)*0.4,2.2,CR[ty]||CR.fir); }
      return out;
    }
    if(t.aq) _SHX.aqueduct(x,y);
    if(!BUILD[tp]&&tp!=='roadblock'||isSlave(t)||tp==='road'||tp==='ruin') return out;
    if(tp==='arch'&&t.archDir){ for(const b of archBoxes(x,y,t.archDir)) _shBox(0,0,b.x0,b.y0,b.x1,b.y1,b.e/cam.scale,b.e/cam.scale+b.H); return out; }
    if(_SHX[tp]){ _SHX[tp](x,y,t); return out; }
    if(!_shDummy){ _shDummy=document.createElement('canvas'); _shDummy.width=_shDummy.height=1; }
    ctx=_shDummy.getContext('2d'); cam={x:0,y:0,scale:1}; SILH=true; drawObjects(x,y);
  }catch(e){ console.warn('Schatten',tp,e); }
  finally{ ctx=kc; cam=km; SILH=ks; SHREC=kr; }
  return out;
}
// konvexe Hülle; alle gleich orientiert, damit sich Teilpfade beim Füllen vereinigen statt aufzuheben
function _hullPath(g,pts){
  pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const half=P=>{ const h=[]; for(const p of P){ while(h.length>1){ const a=h[h.length-2],b=h[h.length-1]; if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])<=0) h.pop(); else break; } h.push(p); } h.pop(); return h; };
  const H=half(pts).concat(half(pts.slice().reverse())); if(H.length<3) return;
  for(let i=0;i<H.length;i++) i?g.lineTo(H[i][0],H[i][1]):g.moveTo(H[i][0],H[i][1]); g.closePath();
}
const _shT=new Map(); let _shL=null, _shDirty=true, _shFrame=0;
function _shSig(x,y,t){ const n=(a,b)=>inBounds(a,b)?grid[b][a].type+(grid[b][a].aq?1:0):'';
  return t.type==='empty'?t.terr+(t.forest||'')+(t.mh||0):[t.type,t.lvl|0,t.face||'',t.bay,t.archDir||'',t.aq?1:0,t.type==='market'?_shKinds(t):0,n(x-1,y),n(x+1,y),n(x,y-1),n(x,y+1)].join('|'); }
// Pfad eines Feldes zum aktuellen Licht (Körper nur neu, wenn sich das Feld geändert hat)
function _shBuild(o,x,y,t){ const L=_shL, sig=_shSig(x,y,t); if(o.sig!==sig){ o.sig=sig; o.shapes=_shShapes(x,y); }
  o.type=t.type; o.lvl=t.lvl; o.terr=t.terr; o.id=L.id; o.vx=L.vx; o.vy=L.vy; o.at=_shFrame; o.path=null; if(!o.shapes.length) return;
  const g=new Path2D(); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const S of o.shapes){ const P=S.map(([a,b,h])=>{ const X=a+L.vx*h, Y=b+L.vy*h; if(X<x0)x0=X; if(X>x1)x1=X; if(Y<y0)y0=Y; if(Y>y1)y1=Y; return [X,Y]; }); _hullPath(g,P); }
  o.path=g; o.box=[x0,y0,x1,y1]; }

// ---- Zeichnen ----
let _MS=null, _msKey='';
function drawCastShadows(w,h){
  const L=castLight(); _shFrame++; if(L.k<0.012){ _shL=null; return; }
  L.id=Math.round(L.vx*90)+','+Math.round(L.vy*90)+L.col; _shL=L;
  const s=cam.scale, m=200*s+60; let budget=45, left=false; const vis=[];
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){
    const t=grid[y][x], p=project(x+0.5,y+0.5); if(p.x<-m||p.x>w+m||p.y<-m||p.y>h+m) continue;
    if(t.type==='empty'&&t.terr!=='mountain'&&!(TERR[t.terr]||TERR.grass).trees&&!t.aq){ if(_shT.has(y*GRID+x)){ _shT.delete(y*GRID+x); _shDirty=true; } continue; }
    const k=y*GRID+x; let o=_shT.get(k); if(!o){ o={sig:null}; _shT.set(k,o); }
    const must=o.sig===null||o.type!==t.type||o.lvl!==t.lvl||o.terr!==t.terr||Math.abs(o.vx-L.vx)+Math.abs(o.vy-L.vy)>0.12;
    if(must||(o.id!==L.id||_shFrame-o.at>240)&&budget>0){ if(!must) budget--; const old=o.id, os=o.sig; _shBuild(o,x,y,t); if(o.id!==old||o.sig!==os) _shDirty=true; } else if(o.id!==L.id) left=true;
    if(o.path) vis.push(o);
  }
  if(left) _softLeft=true;
  const K=QUALITY.eco||s<0.45?0.6:0.8, W=Math.ceil(w*K), H=Math.ceil(h*K), key=[cam.x,cam.y,s,W,H].join();
  if(!_MS) _MS=document.createElement('canvas');
  if(key!==_msKey||(_shDirty&&!left)){                         // Maske nur neu, wenn sich Kamera, Licht oder Stadt geändert haben
    if(_MS.width!==W||_MS.height!==H){ _MS.width=W; _MS.height=H; }
    const g=_MS.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,W,H); g.setTransform(K*s,0,0,K*s,K*cam.x,K*cam.y); g.fillStyle=L.col;
    const X0=-cam.x/s, Y0=-cam.y/s, X1=(w-cam.x)/s, Y1=(h-cam.y)/s;
    for(const o of vis){ const b=o.box; if(b[2]>X0&&b[0]<X1&&b[3]>Y0&&b[1]<Y1) g.fill(o.path); }
    _msKey=key; if(!left) _shDirty=false; }
  ctx.save(); ctx.globalAlpha=L.k; ctx.drawImage(_MS,0,0,W,H,0,0,w,h);
  if(s>0.5){ ctx.strokeStyle=L.col; ctx.lineCap='round'; ctx.lineWidth=3.4*s; ctx.beginPath();     // Läufer: schmaler Streifen
    for(const o of walkers){ const p=project(o.x+(o.dx||0)*o.prog+0.5,o.y+(o.dy||0)*o.prog+0.5); if(p.x<-40||p.x>w+40||p.y<-40||p.y>h+40) continue; ctx.moveTo(p.x,p.y); ctx.lineTo(p.x+L.vx*13*s,p.y+L.vy*13*s); } ctx.stroke(); }
  ctx.restore();
}
// Schatten auf Höfen, Plätzen und Feldern, die erst mit dem Gebäude gezeichnet werden: eigener und der der Nachbarn.
// pts = Umriss der Fläche in Bildkoordinaten; self=false lässt den eigenen Schatten weg.
function shFloor(gx,gy,pts,self){
  const L=_shL; if(!L||SHREC||SILH||THUMB) return;
  const B=[1e9,1e9,-1e9,-1e9]; for(const p of pts){ const X=(p.x-cam.x)/cam.scale, Y=(p.y-cam.y)/cam.scale; B[0]=Math.min(B[0],X); B[1]=Math.min(B[1],Y); B[2]=Math.max(B[2],X); B[3]=Math.max(B[3],Y); }
  const all=new Path2D(); let any=false;
  for(let y=Math.max(0,gy-6);y<=Math.min(GRID-1,gy+6);y++)for(let x=Math.max(0,gx-6);x<=Math.min(GRID-1,gx+6);x++){
    if(self===false&&x===gx&&y===gy) continue; const o=_shT.get(y*GRID+x); if(!o||!o.path) continue; const b=o.box;
    if(b[2]>B[0]&&b[0]<B[2]&&b[3]>B[1]&&b[1]<B[3]){ all.addPath(o.path); any=true; } }
  if(!any) return;
  ctx.save(); ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.clip();
  ctx.translate(cam.x,cam.y); ctx.scale(cam.scale,cam.scale); ctx.globalAlpha=L.k; ctx.fillStyle=L.col; ctx.fill(all); ctx.restore();
}
// flache Felder und Gruben: Schatten der Nachbarn liegt obenauf
const _SHFLAT=/^(grainfield|vegfarm|pasture|vineyard|claypit)$/;
{ const base=drawObjects; drawObjects=function(x,y){ const r=base(x,y), t=grid[y][x].type;
    if(!SHREC&&_SHFLAT.test(t)){ const c=isoCorners(x,y,0,0); shFloor(x,y,[c.N,c.E,c.S,c.W],false); } return r; }; }
