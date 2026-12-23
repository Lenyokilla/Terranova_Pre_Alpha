/* TERRA · gfx.js */
// ---- Canvas & isometrische Kamera ----
const cv=document.getElementById('cv'); let ctx=cv.getContext('2d');   // ctx ist tauschbar (Licht-Silhouetten zeichnen in eine Maske)
let SILH=false;                                                       // true = gerade wird eine Licht-Silhouette gezeichnet (ohne Anzeigen-Symbole)
let cam={x:0,y:0,scale:0.42};
let DPR=Math.min(window.devicePixelRatio||1,2);

function resize(){const r=cv.parentElement.getBoundingClientRect();
  cv.width=r.width*DPR;cv.height=r.height*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);
  if(typeof setViewRect==='function')setViewRect(r);   // Rect-Cache aktualisieren (Punkt 1)
  _lastSig=null;}                                       // bei Pause Neuzeichnen erzwingen (Punkt 4)

function worldOf(gx,gy){return {wx:(gx-gy)*TW/2, wy:(gx+gy)*TH/2};}
function project(gx,gy){const w=worldOf(gx,gy);return {x:cam.x+w.wx*cam.scale, y:cam.y+w.wy*cam.scale};}
function screenToGrid(sx,sy){
  const wx=(sx-cam.x)/cam.scale, wy=(sy-cam.y)/cam.scale;
  const gx=(wx/(TW/2)+wy/(TH/2))/2, gy=(wy/(TH/2)-wx/(TW/2))/2;
  return {gx:Math.floor(gx), gy:Math.floor(gy)};
}
function inBounds(x,y){return x>=0&&y>=0&&x<GRID&&y<GRID;}
function centerCam(){const r=cv.parentElement.getBoundingClientRect();
  const w=worldOf(GRID/2,GRID/2);
  cam.x=r.width/2 - w.wx*cam.scale; cam.y=r.height*0.42 - w.wy*cam.scale;}

// ---- Zeichenhelfer ----
function poly(pts){ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);
  for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].x,pts[i].y);ctx.closePath();ctx.fill();}
function diamond(gx,gy,fill,stroke){
  const t=project(gx,gy),r=project(gx+1,gy),b=project(gx+1,gy+1),l=project(gx,gy+1);
  ctx.beginPath();ctx.moveTo(t.x,t.y);ctx.lineTo(r.x,r.y);ctx.lineTo(b.x,b.y);ctx.lineTo(l.x,l.y);ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
}
function block(gx,gy,def,baseLift){
  const bl=(baseLift||0)*cam.scale;
  const t=project(gx,gy),r=project(gx+1,gy),b=project(gx+1,gy+1),l=project(gx,gy+1);
  t.y-=bl;r.y-=bl;b.y-=bl;l.y-=bl;
  const hh=def.h*cam.scale;
  const tt={x:t.x,y:t.y-hh},rt={x:r.x,y:r.y-hh},bt={x:b.x,y:b.y-hh},lt={x:l.x,y:l.y-hh};
  ctx.fillStyle=def.left;  poly([l,b,bt,lt]);
  ctx.fillStyle=def.right; poly([b,r,rt,bt]);
  ctx.fillStyle=def.top;   poly([tt,rt,bt,lt]);
  const cx=(tt.x+bt.x)/2, cy=(tt.y+bt.y)/2;
  ctx.font=(22*cam.scale)+'px serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(def.glyph,cx,cy);
  return {cx,topY:Math.min(tt.y,rt.y,lt.y)};
}
function shade(hex,f){const n=parseInt(hex.slice(1),16);
  let R=(n>>16)&255,G=(n>>8)&255,B=n&255;
  R=Math.max(0,Math.min(255,R+R*f))|0;G=Math.max(0,Math.min(255,G+G*f))|0;B=Math.max(0,Math.min(255,B+B*f))|0;
  return 'rgb('+R+','+G+','+B+')';}
// Geländeblock: flache Raute (elev 0) oder erhöhter Block mit Felskanten
function terrainBlock(gx,gy,elev,top,sideL,sideR,outline){
  const lift=elev*STEP*cam.scale;
  const t=project(gx,gy),r=project(gx+1,gy),b=project(gx+1,gy+1),l=project(gx,gy+1);
  const tt={x:t.x,y:t.y-lift},rt={x:r.x,y:r.y-lift},bt={x:b.x,y:b.y-lift},lt={x:l.x,y:l.y-lift};
  if(elev>0){ ctx.fillStyle=sideL; poly([l,b,bt,lt]); ctx.fillStyle=sideR; poly([b,r,rt,bt]); }
  ctx.fillStyle=top; poly([tt,rt,bt,lt]);
  if(outline){ctx.strokeStyle=outline;ctx.lineWidth=1;ctx.stroke();}
  return {tt,rt,bt,lt, cx:(tt.x+bt.x)/2, cy:(tt.y+bt.y)/2, topY:tt.y, lift};
}
function rng2(x,y){let h=(x*73856093 ^ y*19349663)>>>0; return ((h%1000)/1000);}
function treeDeco(gx,gy,g){
  const s=cam.scale, type=(grid[gy][gx]&&grid[gy][gx].forest)||'fir';
  const n=1+((gx*7+gy*3)%2);                                   // 1-2 Bäume pro Feld
  for(let i=0;i<n;i++){
    const x=g.cx+(rng2(gx*9+i,gy)-0.5)*TW*0.42*s;
    const y=g.cy+(rng2(gx,gy*9+i)-0.5)*TH*0.42*s;
    const sc=(0.85+rng2(gx+i,gy+i)*0.4)*s;                      // Größenvariation
    drawTree(type,x,y,sc,gx+gy+i*2);
  }
}
// Jahreszeitliche Laubfarbe: Sommergrün → Herbstocker → winterlich schneebestäubt
function leafCol(base){
  if(typeof seasonLerpCol!=='function') return base;
  const col=seasonMix(base, seasonLerpCol(['#4f9639','#3f7a30','#b5842f','#6e7d66'],tickCount), 0.55);
  const win=winterAmount(tickCount);
  return win>0 ? seasonMix(col,'#e2e8ee',0.45*win) : col;
}
// ---- Bäume als vorgerenderte Sprites (Caesar-III-Stil) ----
// Jeder Baum wird EINMAL in hoher Auflösung mit vielen Blattbüscheln, Licht- und Schattenseite
// gezeichnet und danach nur noch skaliert eingesetzt -> viel mehr Detail bei weniger Rechenzeit.
// 3 Varianten je Art; Laubfarbe folgt der Jahreszeit (neue Sprites werden bei Bedarf erzeugt).
// Auflösungsstufe für vorgezeichnete Sprites: bei starkem Zoom eine scharfe Version (gleiche Form, mehr Pixel)
const ZOOM_MAX=3.6;
function spriteRS(){ const d=(window.devicePixelRatio||1)*cam.scale; return d>6?10:d>3.2?6:3; }
const TreeSprites=(function(){
  let RS=3; const cache=new Map();
  function rnd(seed){ let v=(seed*7919+104729)%2147483647; if(v<=0)v+=2147483646; return ()=>{ v=(v*16807)%2147483647; return v/2147483647; }; }
  function hx(c){ if(c[0]==='#'){const n=parseInt(c.slice(1),16); return [(n>>16)&255,(n>>8)&255,n&255];}
    const m=c.match(/\d+/g); return m?[+m[0],+m[1],+m[2]]:[80,120,60]; }
  function tone(rgb,f){ const k=f>=0?(v=>v+(255-v)*f):(v=>v*(1+f)); return 'rgb('+(k(rgb[0])|0)+','+(k(rgb[1])|0)+','+(k(rgb[2])|0)+')'; }
  function mk(w,h){ const c=document.createElement('canvas'); c.width=Math.ceil(w*RS); c.height=Math.ceil(h*RS);
    const g=c.getContext('2d'); g.scale(RS,RS); return [c,g]; }
  function dot(g,x,y,r){ g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
  // Krone aus Blattbüscheln: Schatten-Masse, Mittelton, Lichtseite oben links, Glanzpunkte, Blatt-Sprenkel
  function crown(g,rgb,r,cx,cy,rx,ry,n,flat){
    const cl=[]; for(let i=0;i<n;i++){ const a=r()*Math.PI*2, d=Math.sqrt(r())*0.92;
      cl.push({x:cx+Math.cos(a)*rx*d, y:cy+Math.sin(a)*ry*d, r:(flat?3.4:3.0)+r()*(flat?2.0:2.4)}); }
    cl.sort((p,q)=>p.y-q.y);
    const fy=flat?0.55:1;
    const ell=(x,y,rr)=>{ g.beginPath(); g.ellipse(x,y,rr,rr*fy,0,0,7); g.fill(); };
    g.fillStyle=tone(rgb,-0.45); for(const c of cl) ell(c.x+0.9,c.y+1.1,c.r+0.7);          // Schattenmasse
    g.fillStyle=tone(rgb,-0.12); for(const c of cl) ell(c.x,c.y,c.r);                     // Mittelton
    g.fillStyle=tone(rgb,0.10);  for(const c of cl){ const up=(c.x-cx)/rx+(c.y-cy)/ry;   // Lichtseite (oben links)
      if(up<0.5) ell(c.x-c.r*0.28,c.y-c.r*0.30,c.r*0.66); }
    g.fillStyle=tone(rgb,0.30);  for(const c of cl){ const up=(c.x-cx)/rx+(c.y-cy)/ry;
      if(up<-0.2) ell(c.x-c.r*0.42,c.y-c.r*0.45,c.r*0.30); }
    for(let i=0;i<n*5;i++){ const c=cl[(r()*cl.length)|0], a=r()*7, d=r()*c.r*0.9;      // Blatt-Sprenkel
      g.fillStyle=r()<0.5?tone(rgb,-0.35):tone(rgb,0.22); dot(g,c.x+Math.cos(a)*d,c.y+Math.sin(a)*d*fy,0.42); }
  }
  function leafTree(rgb,v){ const r=rnd(11+v*31), W=36,H=44, ax=18, ay=42;
    const [c,g]=mk(W,H); const tw=1.8+v*0.2;
    g.fillStyle='#4e3420'; g.beginPath(); g.moveTo(ax-tw,ay); g.lineTo(ax+tw,ay); g.lineTo(ax+1.1,ay-16); g.lineTo(ax-1.1,ay-16); g.fill();
    g.fillStyle='#7a5636'; g.beginPath(); g.moveTo(ax-tw,ay); g.lineTo(ax-0.2,ay); g.lineTo(ax-0.2,ay-16); g.lineTo(ax-1.1,ay-16); g.fill();   // Rinden-Licht
    g.strokeStyle='#4e3420'; g.lineWidth=1; g.lineCap='round';
    g.beginPath(); g.moveTo(ax,ay-12); g.lineTo(ax-5,ay-19); g.moveTo(ax+0.5,ay-14); g.lineTo(ax+6,ay-21); g.stroke();
    crown(g,rgb,r,ax+0.5,ay-25+v,10.5+v*0.8,9+v*0.6,15+v*2,false);
    return {c,W,H,ax,ay};
  }
  function firTree(rgb,v){ const r=rnd(57+v*13), W=28,H=46, ax=14, ay=44;
    const [c,g]=mk(W,H);
    g.fillStyle='#4a3220'; g.fillRect(ax-1.3,ay-7,2.6,7);
    const tiers=5+(v===2?1:0);
    for(let k=0;k<tiers;k++){ const by=ay-4-k*6.2, half=13-k*2.0-(v===1?0.8:0), top=by-10.5;
      // gezackte Unterkante
      const pts=[]; const teeth=5; for(let i=0;i<=teeth*2;i++){ const t=i/(teeth*2); pts.push([ax-half+2*half*t, by+(i%2?-1.6:0.6)+(r()-0.5)*0.8]); }
      g.fillStyle=tone(rgb,-0.30); g.beginPath(); g.moveTo(ax,top); for(const [x,y] of pts) g.lineTo(x,y); g.closePath(); g.fill();
      g.fillStyle=tone(rgb,-0.02); g.beginPath(); g.moveTo(ax,top); for(const [x,y] of pts.slice(0,teeth+1)) g.lineTo(x,y); g.lineTo(ax,by-1); g.closePath(); g.fill();   // Lichtseite links
      g.strokeStyle=tone(rgb,0.18); g.lineWidth=0.5; g.globalAlpha=0.7;                // Zweig-Lichter (dezent)
      for(let i=0;i<2;i++){ const t=0.3+i*0.3; g.beginPath(); g.moveTo(ax-0.5,top+(by-top)*t); g.lineTo(ax-half*(0.35+t*0.45),top+(by-top)*(t+0.3)); g.stroke(); }
      g.globalAlpha=1;
      for(let i=0;i<8;i++){ const yy=by-1-r()*6, w=half*(1-(by-yy)/(by-top))*0.8;       // Nadel-Sprenkel, nur innerhalb der Etage
        g.fillStyle=r()<0.5?tone(rgb,-0.5):tone(rgb,0.2); dot(g,ax+(r()*2-1)*w,yy,0.45); }
    }
    return {c,W,H,ax,ay};
  }
  function pineTree(rgb,v){ const r=rnd(91+v*7), W=44,H=44, ax=22, ay=42;
    const [c,g]=mk(W,H);
    g.strokeStyle='#6e4527'; g.lineWidth=2.6; g.lineCap='round';
    const tx=ax+(v-1)*2.5;
    g.beginPath(); g.moveTo(ax,ay); g.quadraticCurveTo(ax+(v-1)*1.5,ay-14,tx,ay-24); g.stroke();
    g.strokeStyle='#9a6b40'; g.lineWidth=0.9; g.beginPath(); g.moveTo(ax-0.8,ay); g.quadraticCurveTo(ax-0.8+(v-1)*1.5,ay-14,tx-0.8,ay-24); g.stroke();
    g.strokeStyle='#6e4527'; g.lineWidth=1.4;
    g.beginPath(); g.moveTo(tx,ay-23); g.lineTo(tx-7,ay-29); g.moveTo(tx,ay-23); g.lineTo(tx+8,ay-28.5); g.stroke();
    crown(g,rgb,r,tx,ay-30,13.5,4.2,22+v*3,true);
    return {c,W,H,ax,ay};
  }
  function get(type,seed,col){
    const v=((seed%3)+3)%3, rs=spriteRS(), key=type+v+col+'@'+rs;
    let sp=cache.get(key);
    if(!sp){ if(cache.size>(rs>3?40:90)) cache.clear(); RS=rs;
      const rgb=hx(col);
      sp = type==='leaf'?leafTree(rgb,v) : type==='pine'?pineTree(rgb,v) : firTree(rgb,v);
      cache.set(key,sp); }
    return sp;
  }
  return {get};
})();
function drawTree(type,x,y,s,seed){
  seed=seed|0;
  ctx.fillStyle='rgba(28,38,18,.2)';                           // nur der Standfleck; den Schlagschatten zeichnet shadows.js
  ctx.beginPath();ctx.ellipse(x+0.6*s,y+0.4*s,3.6*s,1.6*s,0,0,7);ctx.fill();
  const base = type==='leaf'?'#3f7a30' : type==='pine'?'#43743a' : '#2f5a28';
  const sp=TreeSprites.get(type,seed,leafCol(base));
  const wd=ENV.wind, sway=Math.sin(animT*(1.1+wd)+seed*0.7)*(0.5+1.8*wd)+wd*1.6;   // Wiegen + Neigung im Wind (Sprite-Einheiten)
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s); ctx.transform(1,0,-sway/sp.H,1,0,0);
  ctx.drawImage(sp.c,-sp.ax,-sp.ay,sp.W,sp.H);
  ctx.restore();
}
function drawShrub(x,y,s,seed){                                        // niedriger Bergstrauch
  ctx.fillStyle='rgba(28,38,18,.18)'; ctx.beginPath();ctx.ellipse(x+1.4*s,y+0.8*s,3.4*s,1.5*s,0,0,7);ctx.fill();
  const sway=Math.sin(animT*1.7+seed)*0.8*s;
  ctx.fillStyle='#4a6b32';
  for(const [dx,dy,r] of [[-1.6,0,2.4],[1.6,0,2.1],[0,-1.2,2.6]]){ctx.beginPath();ctx.arc(x+dx*s+sway*0.3,y+dy*s,r*s,0,7);ctx.fill();}
  ctx.fillStyle='#5d8240'; ctx.beginPath();ctx.arc(x-0.4*s+sway*0.3,y-1.7*s,1.5*s,0,7);ctx.fill();
}
function peakDeco(g){const s=cam.scale;                                   // Schneegipfel
  ctx.fillStyle='#e9e6df';
  ctx.beginPath();ctx.moveTo(g.cx,g.cy-18*s);ctx.lineTo(g.cx-10*s,g.cy-2*s);ctx.lineTo(g.cx+10*s,g.cy-2*s);ctx.closePath();ctx.fill();
}
// Höhe an einem Gitter-Eckpunkt = Mittel der angrenzenden Bergkacheln (sonst 0).
// Geteilte Ecken -> benachbarte Bergkacheln sind an der Kante koplanar (nahtlos, keine Pyramiden);
// am Massiv-Rand laufen die Ecken gegen 0 -> die Flanken gleiten sanft ins Flachland.
function cornerH(vx,vy){
  let s=0,c=0;
  for(const [dx,dy] of [[-1,-1],[0,-1],[-1,0],[0,0]]){
    const x=vx+dx, y=vy+dy;
    if(x>=0&&y>=0&&x<GRID&&y<GRID){ const t=grid[y][x]; s+=(t.terr==='mountain'?(t.mh||0):0); }
    c++;
  }
  return s/c;
}
// Teil-Polygon eines Vierecks oberhalb einer Höhenlinie (Marching-Squares auf einem Quad).
function clipAbove(v,lvl){
  const out=[], n=v.length;
  for(let i=0;i<n;i++){ const a=v[i], b=v[(i+1)%n], ain=a.h>=lvl, bin=b.h>=lvl;
    if(ain) out.push(a);
    if(ain!==bin){ const t=(lvl-a.h)/(b.h-a.h); out.push({x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t}); }
  }
  return out;
}
// Gebirge als zusammenhängende Geländefläche (Caesar-III-Stil):
// • Rand des Massivs liegt auf Höhe 0 -> keine Felswände/Pyramiden, der Fuß läuft weich ins Gelände
// • jede Kachel 3×3-fach unterteilt, Höhen mit Rauschen (global stetig -> nahtlos über Kachelgrenzen)
// • Licht je Dreieck aus der echten Hangneigung (von links oben), Farbe nach Höhe: Grasfuß -> Fels -> Schnee
// • Schneegrenze verrauscht, im Winter tiefer; keine Konturlinien
function mtnCornerH(vx,vy){
  let s=0;
  for(const [dx,dy] of [[-1,-1],[0,-1],[-1,0],[0,0]]){ const x=vx+dx, y=vy+dy;
    if(x<0||y<0||x>=GRID||y>=GRID) return 0;
    const t=grid[y][x]; if(t.terr!=='mountain') return 0;              // Außenkante -> Fuß auf Bodenniveau
    s+=(t.mh||0); }
  return s/4;
}
function _mtnNoise(X,Y){ // stetiges Wertrauschen (global), 0..1
  const ix=Math.floor(X),iy=Math.floor(Y),fx=X-ix,fy=Y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
  const h=(x,y)=>{let v=(x*374761393+y*668265263)|0; v=(v^(v>>>13))*1274126177|0; return ((v^(v>>>16))>>>0)/4294967296;};
  const A=h(ix,iy),B=h(ix+1,iy),C=h(ix,iy+1),D=h(ix+1,iy+1);
  return A+(B-A)*sx+(C-A)*sy+(A-B-C+D)*sx*sy;
}
const _MTN_RAMP=[[0,[122,138,84]],[0.18,[128,126,98]],[0.42,[138,129,113]],[0.75,[166,158,143]],[1,[184,177,164]]];
function _mtnRamp(u){ for(let i=1;i<_MTN_RAMP.length;i++){ const [u1,c1]=_MTN_RAMP[i]; if(u<=u1){ const [u0,c0]=_MTN_RAMP[i-1], t=(u-u0)/(u1-u0);
  return [c0[0]+(c1[0]-c0[0])*t, c0[1]+(c1[1]-c0[1])*t, c0[2]+(c1[2]-c0[2])*t]; } } return _MTN_RAMP[_MTN_RAMP.length-1][1]; }
function drawMountain(gx,gy){
  if(grid[gy][gx].mh===undefined) computeMountainHeights();          // alte Spielstände nachrüsten
  const s=cam.scale, k=STEP*s, N=3, MH=Math.max(1,mountainMaxH);
  const c0=mtnCornerH(gx,gy), c1=mtnCornerH(gx+1,gy), c2=mtnCornerH(gx+1,gy+1), c3=mtnCornerH(gx,gy+1);
  const win=(typeof winterAmount==='function')?winterAmount(tickCount):0;
  const snowLine=MH*(0.62-0.30*win);
  // Gitterpunkte der Unterteilung
  const V=[];
  for(let j=0;j<=N;j++){ V[j]=[]; for(let i=0;i<=N;i++){
    const u=i/N, v=j/N, X=gx+u, Y=gy+v;
    let h=(c0*(1-u)+c1*u)*(1-v)+(c3*(1-u)+c2*u)*v;
    const rough=Math.min(1,h/1.2);                                   // Rauschen erst ab etwas Höhe (Fuß bleibt glatt)
    h+=((_mtnNoise(X*2.3,Y*2.3)-0.5)*0.9+(_mtnNoise(X*5.1+7,Y*5.1+3)-0.5)*0.35)*rough;
    if(h<0)h=0;
    const p=project(X,Y); V[j][i]={x:p.x,y:p.y-h*k,h,X,Y};
  } }
  // Licht: Richtung im Gitter (von -X = links oben), leicht von oben
  const L=[-0.62,-0.22,0.75];
  const tri=(A,B,C)=>{
    const ax=(B.X-A.X)*45, ay=(B.Y-A.Y)*45, az=(B.h-A.h)*STEP, bx=(C.X-A.X)*45, by=(C.Y-A.Y)*45, bz=(C.h-A.h)*STEP;
    let nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx; if(nz<0){nx=-nx;ny=-ny;nz=-nz;}
    const nl=Math.hypot(nx,ny,nz)||1, lam=Math.max(0,(nx*L[0]+ny*L[1]+nz*L[2])/nl);
    const hm=(A.h+B.h+C.h)/3, u=Math.min(1,hm/MH);
    const sn=snowLine+(_mtnNoise(A.X*3.7+B.X,A.Y*3.7+C.Y)-0.5)*0.9;  // verrauschte Schneegrenze
    let col=hm>sn ? [232,236,236] : _mtnRamp(u);
    const j=1+(_mtnNoise(A.X*9.1+C.X*3,A.Y*9.1+B.Y*3)-0.5)*0.08;    // leichte Fels-Unregelmäßigkeit
    const snow=hm>sn, li=(snow?(0.80+0.24*lam):(0.58+0.62*lam))*j;   // Schnee weicher schattiert
    const cs='rgb('+Math.min(255,col[0]*li|0)+','+Math.min(255,col[1]*li|0)+','+Math.min(255,col[2]*li|0)+')';
    const alpha=Math.min(1,hm/0.35+0.15);                            // ganz unten durchscheinend -> weicher Übergang zur Bodentextur
    ctx.globalAlpha=alpha; ctx.fillStyle=cs; ctx.strokeStyle=cs; ctx.lineWidth=0.7;
    ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.lineTo(C.x,C.y); ctx.closePath(); ctx.fill();
    if(alpha>=1) ctx.stroke();                                       // schließt Haarfugen zwischen Dreiecken
  };
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const a=V[j][i], b=V[j][i+1], c=V[j+1][i+1], d=V[j+1][i];
    tri(a,b,c); tri(a,c,d);
  }
  ctx.globalAlpha=1;
  const tT=V[0][0], tR=V[0][N], tB=V[N][N], tL=V[N][0];
  const mx=(tT.x+tR.x+tB.x+tL.x)/4, my=(tT.y+tR.y+tB.y+tL.y)/4;
  const u=Math.min(1,((c0+c1+c2+c3)/4)/MH);
  // Bewuchs nach Höhe: unten Bäume -> Mitte nur Sträucher -> Vegetationsgrenze (u>=0.55: nackter Fels)
  if(u<0.55){
    const pick=rng2(gx*7+1,gy*5+3);
    if(u<0.30){
      const d=1-u/0.30;
      if(pick<0.30+0.55*d){ const n=1+(rng2(gx*3,gy*9)<d*0.7?1:0);
        for(let i=0;i<n;i++){ const px=mx+(rng2(gx*9+i,gy*4)-0.5)*TW*0.32*s, py=my+(rng2(gx*4,gy*9+i)-0.5)*TH*0.32*s;
          drawTree(rng2(gx+i,gy)<0.5?'fir':'pine', px,py,(0.55+0.35*d)*s, gx*2+gy+i); } }
    } else {
      const d=1-(u-0.30)/0.25;
      if(pick<0.22+0.5*d){ const n=1+(rng2(gx*5,gy*7)<d*0.6?1:0);
        for(let i=0;i<n;i++){ const px=mx+(rng2(gx*11+i,gy*6)-0.5)*TW*0.28*s, py=my+(rng2(gx*6,gy*11+i)-0.5)*TH*0.28*s;
          drawShrub(px,py,(0.7+0.4*d)*s, gx+gy*3+i); } }
    }
  }
  const T=project(gx,gy), B=project(gx+1,gy+1);
  return {cx:(tT.x+tB.x)/2, cy:(T.y+B.y)/2, topY:Math.min(tT.y,tR.y,tB.y,tL.y)};
}
function waterDeco(g){const s=cam.scale;                                  // Wellenkämme, Glitzern, Uferschaum
  const gx=g.gx, gy=g.gy, h=((gx*73856093)^(gy*19349663))>>>0;
  // Wellenkämme: kleine Bögen, die mit dem Wind wandern (stärkerer Wind = mehr, hellere Kämme)
  const nW=1+(ENV.wind>0.7?2:1), wa=(0.16+0.22*ENV.wind)*(0.45+0.55*ENV.daylight);
  ctx.strokeStyle='rgba(232,242,248,'+wa.toFixed(3)+')'; ctx.lineWidth=Math.max(0.8,1*s); ctx.lineCap='round';
  for(let i=0;i<nW;i++){ const ph=((animT*(0.12+0.18*ENV.wind)+((h>>(i*4))%16)/16)%1);
    const x=g.cx+(ph-0.5)*22*s, y=g.cy+(((h>>(i*5+2))%9)-4)*1.4*s, k=Math.sin(ph*Math.PI);
    ctx.globalAlpha=k; ctx.beginPath(); ctx.moveTo(x-4*s,y); ctx.quadraticCurveTo(x-1*s,y-1.6*s,x+2*s,y-0.3*s); ctx.stroke(); }
  ctx.globalAlpha=1;
  // Glitzern: kurze Sonnen- (nachts Mond-) Reflexe
  const day=ENV.daylight;
  for(let i=0;i<3;i++){ const hh=(h>>(i*7))&1023, v=Math.sin(animT*(1.7+i*0.4)+hh);
    if(v<0.9) continue; const k=Math.pow((v-0.9)/0.1,2);
    const x=g.cx+((hh%23)-11)*1.1*s, y=g.cy+(((hh>>4)%11)-5)*0.9*s;
    ctx.fillStyle=day>0.3?'rgba(255,252,236,'+(0.9*k*day).toFixed(3)+')':'rgba(206,220,255,'+(0.55*k*(1-day)).toFixed(3)+')';
    ctx.beginPath(); ctx.ellipse(x,y,2.6*k*s,0.55*s,0,0,7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x,y,0.5*s,1.2*k*s,0,0,7); ctx.fill(); }
  // Uferschaum: weiße, pulsierende Gischt-Tupfen an den Landkanten
  const N=[[0,-1],[1,0],[0,1],[-1,0]];
  const T=project(gx,gy),R=project(gx+1,gy),B=project(gx+1,gy+1),L=project(gx,gy+1);
  const E=[[T,R],[R,B],[B,L],[L,T]];
  for(let k=0;k<4;k++){ const row=grid[gy+N[k][1]], t=row&&row[gx+N[k][0]];
    if(!t||t.terr==='water') continue;
    const [a,b]=E[k];
    for(let i=0;i<5;i++){ const u=(i+0.5)/5+(((h>>(i+k))%5)-2)*0.03;
      const ph=(animT*0.5+i*0.23+k*0.31+(h%13)/13)%1, pull=0.16+0.1*Math.sin(ph*Math.PI*2);
      const ex=a.x+(b.x-a.x)*u, ey=a.y+(b.y-a.y)*u, x=ex+(g.cx-ex)*pull, y=ey+(g.cy-ey)*pull;
      const al=(0.2+0.3*Math.sin(ph*Math.PI))*(0.5+0.5*day)*(0.6+0.4*ENV.wind);
      ctx.fillStyle='rgba(246,250,252,'+al.toFixed(3)+')';
      ctx.beginPath(); ctx.ellipse(x,y,(1.6+1.2*Math.sin(ph*Math.PI))*s,0.7*s,0,0,7); ctx.fill(); } }
}
function furrowDeco(g){const s=cam.scale;                                 // Ackerfurchen + Pflänzchen
  ctx.strokeStyle='rgba(120,95,40,.4)';ctx.lineWidth=1;
  for(let k=-1;k<=1;k++){ctx.beginPath();
    ctx.moveTo(g.cx+k*8*s,g.cy-k*4*s-6*s);ctx.lineTo(g.cx+k*8*s+12*s,g.cy-k*4*s);ctx.stroke();}
  ctx.fillStyle='#6f9a3e';                                                // junge Saat
  for(let k=-1;k<=1;k++)for(let j=0;j<3;j++){const t=j/3+0.15;
    const px=g.cx+k*8*s + t*12*s, py=g.cy-k*4*s-6*s + t*6*s;
    ctx.beginPath();ctx.ellipse(px,py,1.1*s,0.7*s,0,0,7);ctx.fill();}
}
function scatterProp(gx,gy,g){                                            // Findlinge / Büsche / Steine / Blumen (fest pro Feld)
  const s=cam.scale;
  let nearRock=false;                                                     // Findling häufiger am Berg-/Hügelfuß
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const row=grid[gy+dy]; const t=row&&row[gx+dx];
    if(t&&(t.terr==='mountain'||t.terr==='hill')){nearRock=true;break;}}
  if(rng2(gx*17+3,gy*11+9) > (nearRock?0.80:0.93)){ drawBoulder(gx,gy,g); return; }   // einzelner großer Stein
  const h=rng2(gx*13+1,gy*7+5);
  if(h<0.72) return;                                                      // nur ~28% der restlichen Felder
  const x=g.cx+(rng2(gx*3,gy*9)-0.5)*TW*0.4*s, y=g.cy+(rng2(gx*9,gy*3)-0.5)*TH*0.4*s;
  ctx.fillStyle='rgba(28,38,18,.14)';                                     // Schatten
  ctx.beginPath();ctx.ellipse(x+1.6*s,y+1*s,4*s,1.8*s,0,0,7);ctx.fill();
  if(h<0.85){                                                            // Busch
    const sway=Math.sin(animT*1.6+(gx+gy))*1.1*s;
    ctx.fillStyle='#3f6b2f';
    for(const [dx,dy,r] of [[-2,0,3],[2,0,2.6],[0,-1.4,3.2]]){ctx.beginPath();ctx.arc(x+dx*s+sway*0.3,y+dy*s,r*s,0,7);ctx.fill();}
    ctx.fillStyle='#4d7d37';ctx.beginPath();ctx.arc(x-0.5*s+sway*0.3,y-2*s,2*s,0,7);ctx.fill();
  } else if(h<0.94){                                                     // Stein
    ctx.fillStyle='#8d8b86';ctx.beginPath();ctx.ellipse(x,y-1*s,3.3*s,2.3*s,0,0,7);ctx.fill();
    ctx.fillStyle='#a6a49e';ctx.beginPath();ctx.ellipse(x-0.6*s,y-1.8*s,1.7*s,1.1*s,0,0,7);ctx.fill();
  } else {                                                               // Blumen
    const cols=['#ecd84f','#ec7f9a','#f4f0e6','#b98ce0'];
    for(let i=0;i<4;i++){const fx=x+(rng2(gx*5+i,gy)-0.5)*9*s, fy=y+(rng2(gx,gy*5+i)-0.5)*5*s;
      ctx.fillStyle=cols[(rng2(gx+i,gy+i)*4)|0]; ctx.beginPath();ctx.arc(fx,fy,1*s,0,7);ctx.fill();}
  }
}
function drawBoulder(gx,gy,g){                                            // einzelner Findling (Felsbrocken)
  const s=cam.scale, x=g.cx+(rng2(gx*3,gy*9)-0.5)*TW*0.3*s, y=g.cy+(rng2(gx*9,gy*3)-0.5)*TH*0.3*s;
  ctx.fillStyle='rgba(28,38,18,.16)'; ctx.beginPath();ctx.ellipse(x+2*s,y+1.6*s,7*s,3*s,0,0,7);ctx.fill();
  ctx.fillStyle='#83817c'; ctx.beginPath();ctx.ellipse(x,y-1*s,5.2*s,3.4*s,0,0,7);ctx.fill();
  ctx.fillStyle='#9d9b95'; ctx.beginPath();ctx.ellipse(x-1*s,y-2.6*s,3*s,2*s,0,0,7);ctx.fill();
  ctx.fillStyle='#6f6d68'; ctx.beginPath();ctx.ellipse(x+3*s,y-0.4*s,2.4*s,1.7*s,0,0,7);ctx.fill();
}
// --- Rohstoff-Aufschlüsse: Stein (grau) & Marmor (hell, mit Ader) -----------
function oneRock(x,y,r,base,lite,dark){
  ctx.fillStyle='rgba(28,38,18,.16)'; ctx.beginPath();ctx.ellipse(x+r*0.4,y+r*0.35,r*1.4,r*0.62,0,0,7);ctx.fill();  // Schatten
  ctx.fillStyle=base; ctx.beginPath();ctx.ellipse(x,y-r*0.2,r,r*0.7,0,0,7);ctx.fill();
  ctx.fillStyle=lite; ctx.beginPath();ctx.ellipse(x-r*0.22,y-r*0.5,r*0.55,r*0.4,0,0,7);ctx.fill();              // Lichtkante
  ctx.fillStyle=dark; ctx.beginPath();ctx.ellipse(x+r*0.55,y-r*0.02,r*0.46,r*0.34,0,0,7);ctx.fill();           // Schattenfacette
}
function rockDeco(gx,gy,g){                                              // Brocken-Cluster (tiefensortiert wie Bäume)
  const s=cam.scale, marble=grid[gy][gx].terr==='marble', iron=grid[gy][gx].terr==='ironrock';
  const base=marble?'#dcd8cf':iron?'#8a5a3f':'#83817c', lite=marble?'#f1eee7':iron?'#b3785a':'#9d9b95', dark=marble?'#bcc4c6':iron?'#6a4028':'#6f6d68';
  const n=3+((gx*5+gy*3)%3);                                             // 3-5 Brocken pro Feld
  const pts=[];
  for(let i=0;i<n;i++){
    const x=g.cx+(rng2(gx*9+i,gy*4+1)-0.5)*TW*0.5*s, y=g.cy+(rng2(gx*4+1,gy*9+i)-0.5)*TH*0.5*s;
    pts.push({x,y,r:(3+rng2(gx+i,gy+i*3)*4)*s});
  }
  pts.sort((a,b)=>a.y-b.y);                                              // hinten zuerst -> sauberes Überlappen
  for(const p of pts){
    oneRock(p.x,p.y,p.r,base,lite,dark);
    if(marble){ ctx.strokeStyle='rgba(150,164,170,.55)'; ctx.lineWidth=Math.max(1,0.7*s);   // Marmor-Ader
      ctx.beginPath();ctx.moveTo(p.x-p.r*0.5,p.y-p.r*0.45);ctx.quadraticCurveTo(p.x,p.y-p.r*0.62,p.x+p.r*0.5,p.y-p.r*0.1);ctx.stroke(); }
    if(iron){ ctx.fillStyle='rgba(200,110,60,.6)'; ctx.beginPath();ctx.ellipse(p.x-p.r*0.2,p.y-p.r*0.3,p.r*0.28,p.r*0.18,0,0,7);ctx.fill(); } // Rost-Ader
  }
}
function rockFloorDeco(gx,gy,g){                                         // dezente Risse auf dem Felsboden (Pass 1)
  const s=cam.scale, marble=grid[gy][gx].terr==='marble', iron=grid[gy][gx].terr==='ironrock';
  ctx.strokeStyle=marble?'rgba(150,160,165,.30)':iron?'rgba(140,80,50,.32)':'rgba(60,56,48,.28)'; ctx.lineWidth=Math.max(1,0.8*s);
  for(let i=0;i<2;i++){ const x=g.cx+(rng2(gx*7+i,gy*3)-0.5)*TW*0.42*s, y=g.cy+(rng2(gx*3,gy*7+i)-0.5)*TH*0.42*s;
    ctx.beginPath();ctx.moveTo(x-3*s,y);ctx.lineTo(x+2*s,y+1.5*s);ctx.lineTo(x+4*s,y-1*s);ctx.stroke(); }
}
// Schilf an Land-Feldern, die an Wasser grenzen (zum jeweiligen Ufer hin)
function shoreReeds(gx,gy){
  const C={tt:project(gx,gy),rt:project(gx+1,gy),bt:project(gx+1,gy+1),lt:project(gx,gy+1)};
  const cx=(C.tt.x+C.bt.x)/2, cy=(C.tt.y+C.bt.y)/2;
  const edges=[[0,-1,C.tt,C.rt],[1,0,C.rt,C.bt],[0,1,C.bt,C.lt],[-1,0,C.lt,C.tt]];
  for(const [dx,dy,a,b] of edges){ const nx=gx+dx,ny=gy+dy;
    if(!(inBounds(nx,ny)&&grid[ny][nx].terr==='water')) continue;
    if(rng2(gx*7+dx*3+11, gy*5+dy*3+4) < 0.35) continue;   // nicht an jeder Uferkante
    const ex=(a.x+b.x)/2, ey=(a.y+b.y)/2;
    drawReedClump(ex+(cx-ex)*0.16, ey+(cy-ey)*0.16, gx*5+gy*3+dx-dy);
  }
}
function drawReedClump(px,py,seed){
  const s=cam.scale, n=3+(((seed%3)+3)%3);
  for(let i=0;i<n;i++){
    const bx=px+(rng2(seed+i,seed*2+3)-0.5)*8*s, by=py+(rng2(seed*3+1,seed+i)-0.5)*3*s;
    const hgt=(7+rng2(seed+i,seed+2)*4)*s, sway=(Math.sin(animT*(1.2+ENV.wind)+seed+i*0.9)*(0.8+1.8*ENV.wind)+ENV.wind*1.5)*s;
    ctx.strokeStyle='#6f8f3a'; ctx.lineWidth=Math.max(1,1.1*s); ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(bx,by); ctx.quadraticCurveTo(bx+sway*0.5,by-hgt*0.6, bx+sway,by-hgt); ctx.stroke();
    if(i%2===0){ ctx.strokeStyle='#7a5230'; ctx.lineWidth=Math.max(1.4,1.9*s);   // Rohrkolben
      ctx.beginPath(); ctx.moveTo(bx+sway,by-hgt); ctx.lineTo(bx+sway,by-hgt+2.6*s); ctx.stroke(); }
  }
  ctx.lineCap='butt';
}
function dotAt(x,y,col){if(SILH)return;ctx.beginPath();ctx.arc(x,y,3*cam.scale+1,0,7);ctx.fillStyle=col;ctx.fill();}
