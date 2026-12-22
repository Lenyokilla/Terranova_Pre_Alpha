/* TERRA · atmos.js */
// ---- Tageszeit, Jahreszeiten-Licht, Nebel und Nachtbeleuchtung ----
// Ein Tag dauert DAY_SEC Spielsekunden (läuft mit dem Spieltempo, steht bei Pause).
// ENV.day: 0 = Mitternacht · 0.25 = Sonnenaufgang · 0.5 = Mittag · 0.75 = Sonnenuntergang
const DAY_SEC=210;
try{ const v=localStorage.getItem('terra_daynight'); if(v==='0') ENV.dayOn=false; }catch(e){}
function _smooth(a,b,x){ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); }
function updateDay(dt){
  if(ENV.dayOn) ENV.day=(ENV.day+dt/DAY_SEC)%1;
  const ph=ENV.dayOn?ENV.day:0.42;
  const sunH=Math.sin((ph-0.25)*Math.PI*2);                     // -1 Mitternacht … 1 Mittag
  ENV.sunH=sunH;
  ENV.daylight=_smooth(-0.22,0.18,sunH);                          // 0 Nacht … 1 Tag
  ENV.night=1-ENV.daylight;
  ENV.golden=Math.exp(-Math.pow((sunH-0.06)/0.17,2));             // Morgen-/Abendrot rund um den Horizont
  ENV.dusk=ph>0.5;                                                // Abend (sonst Morgen)
  // Nebel: morgens am stärksten, je nach Jahreszeit (Herbst > Frühling > Winter > Sommer), Regen verstärkt
  const sp=seasonPhase(tickCount), base=[0.45,0.12,0.8,0.45], i=Math.floor(sp)%4, j=(i+1)%4, f=sp-Math.floor(sp);
  const sb=base[i]*(1-f)+base[j]*f;
  const morning=Math.exp(-Math.pow((ph-0.28)/0.07,2));
  ENV.fog=Math.min(1, sb*(0.12+Math.max(morning, ENV.night*0.45)) + ENV.rainAmt*0.18);
}
function toggleDayNight(){
  ENV.dayOn=!ENV.dayOn; if(!ENV.dayOn) ENV.day=0.42;
  try{ localStorage.setItem('terra_daynight',ENV.dayOn?'1':'0'); }catch(e){}
  if(typeof flash==='function') flash(ENV.dayOn?'Tag & Nacht: an 🌗':'Tag & Nacht: aus (immer Tag) ☀️');
  return ENV.dayOn;
}
function _installDayButton(){
  if(document.getElementById('bDay'))return;
  const host=document.getElementById('sys'); if(!host) return;
  const b=document.createElement('button');
  b.id='bDay'; b.title='Tag & Nacht an/aus'; b.textContent=ENV.dayOn?'🌗':'☀️';
  b.addEventListener('click',()=>{ const on=toggleDayNight(); b.textContent=on?'🌗':'☀️'; });
  host.appendChild(b);
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',_installDayButton); else _installDayButton();
// Uhrzeit für die Anzeige (z.B. „06:40“)
function dayClock(){ const m=Math.floor(ENV.day*24*60); return String(Math.floor(m/60)).padStart(2,'0')+':'+String(Math.floor(m%60/10)*10).padStart(2,'0'); }

// ---- Nebel ----
let _fogSpr=null;
function _fogSprite(){
  if(_fogSpr) return _fogSpr;
  const c=document.createElement('canvas'); c.width=200; c.height=80; const g=c.getContext('2d');
  for(let k=0;k<5;k++){ const x=40+k*30+(k%2)*8, y=40+(k%3-1)*6, r=34+(k%2)*10;
    const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,'rgba(236,240,244,0.55)'); gr.addColorStop(1,'rgba(236,240,244,0)');
    g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
  return _fogSpr=c;
}
function drawFog(w,h){
  if(ENV.fog<0.04) return;
  const s=cam.scale, spr=_fogSprite(), a=Math.min(0.85,ENV.fog);
  const drift=(animT*(1.5+ENV.wind*4))%60;
  const tint=ENV.daylight>0.5?1:0.6+0.4*ENV.daylight;
  ctx.save();
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){
    const t=grid[y][x]; if(t.terr!=='water' && t.terr!=='forest') continue;
    const hsh=((x*73856093)^(y*19349663))>>>0; if(hsh%(t.terr==='water'?3:7)) continue;
    if(!onScreen(x,y)) continue;
    const p=project(x+0.5,y+0.5), dx=((drift+(hsh%60))%60-30)*s;
    const ww=spr.width*0.9*s, hh=spr.height*0.9*s;
    ctx.globalAlpha=a*(0.55+0.45*Math.sin(animT*0.3+hsh%17))*tint;
    ctx.drawImage(spr,p.x-ww/2+dx,p.y-hh*0.7,ww,hh);
  }
  ctx.globalAlpha=1;
  ctx.fillStyle='rgba(222,228,234,'+(a*0.16).toFixed(3)+')';        // allgemeiner Dunst
  ctx.fillRect(0,0,w,h);
  ctx.restore();
}

// ---- Licht: Tageszeit + Jahreszeit ----
function drawLighting(w,h){
  const n=ENV.night, g=ENV.golden*(ENV.dayOn?1:0);
  // 1) Gesamthelligkeit/Farbe per Multiplizieren
  let r=255,gg=255,b=255;
  const nk=Math.min(1,n)*0.84;                                       // Nacht: kühles Mondlicht
  r+= (46-r)*nk; gg+=(62-gg)*nk; b+=(118-b)*nk;
  if(g>0.02){ const gc=ENV.dusk?[255,180,128]:[246,200,206], gk=g*0.5*(1-nk*0.6);
    r+=(gc[0]-r)*gk; gg+=(gc[1]-gg)*gk; b+=(gc[2]-b)*gk; }
  if(r<254||gg<254||b<254){ ctx.save(); ctx.globalCompositeOperation='multiply';
    ctx.fillStyle='rgb('+(r|0)+','+(gg|0)+','+(b|0)+')'; ctx.fillRect(0,0,w,h); ctx.restore(); }
  // 2) Jahreszeiten-Stimmung (weiches Licht): Frühling frisch, Sommer warm, Herbst golden, Winter kühl
  const sp=seasonPhase(tickCount), i=Math.floor(sp)%4, j=(i+1)%4, f=sp-Math.floor(sp);
  const SC=[[226,255,214,0.08],[255,228,160,0.12],[245,190,110,0.13],[176,204,246,0.18]];
  const mix=k=>SC[i][k]*(1-f)+SC[j][k]*f;
  const sa=mix(3)*ENV.daylight;
  if(sa>0.01){ const gr=ctx.createLinearGradient(0,0,w,h);
    gr.addColorStop(0,'rgba('+(mix(0)|0)+','+(mix(1)|0)+','+(mix(2)|0)+','+(sa*1.3).toFixed(3)+')');
    gr.addColorStop(1,'rgba('+(mix(0)|0)+','+(mix(1)|0)+','+(mix(2)|0)+','+(sa*0.6).toFixed(3)+')');
    ctx.save(); ctx.globalCompositeOperation='soft-light'; ctx.fillStyle=gr; ctx.fillRect(0,0,w,h); ctx.restore(); }
  // 3) Sommer-Mittagshitze: leichtes Flimmern/Aufhellen
  if(i===1 && ENV.daylight>0.9 && ENV.rainAmt<0.2){ ctx.save(); ctx.globalCompositeOperation='screen';
    ctx.fillStyle='rgba(255,244,214,'+(0.05+0.015*Math.sin(animT*3)).toFixed(3)+')'; ctx.fillRect(0,0,w,h); ctx.restore(); }
}

// ---- Nachtbeleuchtung: kleine Öllampen in/an Gebäuden, Feuerschalen vor Tempeln ----
const _lights=[], _occ=[];
function resetLights(){ _lights.length=0; _occ.length=0; }
// grobe Höhe eines Gebäudes (px bei Zoom 1) für die Licht-Verdeckung
// Umriss-Quader je Bauart (Anteile des Footprints + Höhe): schlanke Bauten verdecken nur, wo sie wirklich stehen
function _occShape(tp,H){
  if(tp==='column') return [[0.3,0.3,0.7,0.7,15],[0.4,0.4,0.6,0.6,H]];
  if(tp==='statue') return [[0.38,0.38,0.62,0.62,H]];
  if(tp==='arch')   return [[0.12,0.36,0.88,0.64,H]];
  if(tp==='tower')  return [[0.2,0.2,0.8,0.8,H]];
  if(tp.indexOf('temple_')===0) return [[0.08,0.08,0.92,0.92,H]];
  if(/theater|amphitheater|colosseum/.test(tp)) return [[0.1,0.1,0.9,0.9,H]];
  return [[0.06,0.06,0.94,0.94,H]];
}
function _occH(tp,t){
  if(tp==='house') return [24,34,46,56,64][Math.max(0,Math.min(4,t.lvl|0))];
  if(tp.indexOf('temple_')===0) return 48;
  if(tp==='column') return 92; if(tp==='statue') return 30; if(tp==='tower') return 52; if(tp==='arch') return 48;
  if(/theater|amphitheater|colosseum/.test(tp)) return 44;
  if(/road|roadblock|bridge|garden|field|grove|vineyard|pasture|quarry|mine|claypit/.test(tp)) return 0;
  return 32;
}
const _NOLAMP=/^(road|roadblock|bridge|garden|statue|arch|column|wall|well)$|field|grove|vineyard|pasture|orchard|vegfarm|livestock|quarry|mine|claypit/;
function collectLights(x,y){
  if(ENV.night<0.08) return;
  const t=grid[y][x], tp=t.type, B=BUILD[tp], s=cam.scale;
  const f=(B&&B.foot)||[1,1], e=((TERR[t.terr]||TERR.grass).elev||0)*STEP*s;
  if(B){ const H=_occH(tp,t); if(H>0) for(const [u0,v0,u1,v1,hh] of _occShape(tp,H))
    _occ.push({x0:x+u0*f[0],y0:y+v0*f[1],x1:x+u1*f[0],y1:y+v1*f[1],H:hh,e,id:x+','+y}); }
  if(!B||_NOLAMP.test(tp)) return;
  const hsh=((x*2654435761)^(y*40503))>>>0, late=ENV.day>0.9||ENV.day<0.2;
  // Tempel: zwei Feuerschalen vorn an den Stufen
  if(tp.indexOf('temple_')===0){
    for(const u of [0.22,0.78]){ const p=project(x+f[0]*u, y+f[1]+0.12); _lights.push({x:p.x, y:p.y-e, k:'brazier', ph:(hsh>>(u*10|0))%17, gx:x+f[0]*u, gy:y+f[1]+0.12, own:x+','+y}); }
    return; }
  // sonst: kleine Öllampen hinter einzelnen Fenstern (Wohnhäuser je nach Stufe 1–3)
  const p=project(x+f[0]/2,y+f[1]/2), cy=p.y-e;
  const n = tp==='house' ? 1+Math.min(2,(t.lvl|0)>>1) : (f[0]*f[1]>=4?2:1);
  const hgt = tp==='house' ? 6+(t.lvl|0)*2.5 : 8;
  for(let k=0;k<n;k++){ if(((hsh>>(k*3))%10)>=(late?3:7)) continue;
    const side=(k%2?1:-1)*(k?1:((hsh>>9)&1?1:-1));
    _lights.push({x:p.x+side*(4+(hsh>>(k+4))%4)*s*(f[0]>1?1.8:1), y:cy-(hgt+(k>>1)*6)*s, k:'lamp', ph:(hsh>>k)%11}); }
}
function collectWalkerLight(){}            // Bewohner tragen kein eigenes Licht mehr
let _glowSpr=null;
function _glow(){ if(_glowSpr) return _glowSpr;
  const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d');
  const gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,200,120,1)'); gr.addColorStop(0.3,'rgba(255,160,70,0.45)'); gr.addColorStop(1,'rgba(255,130,40,0)');
  g.fillStyle=gr; g.fillRect(0,0,64,64); return _glowSpr=c; }
// Silhouette (Bildschirm-Umriss) eines Gebäudequaders
function _occPath(g,o){
  const s=cam.scale, h=o.H*s, P=(gx,gy,up)=>{ const p=project(gx,gy); return [p.x, p.y-o.e-up]; };
  const W=P(o.x0,o.y1,0), S=P(o.x1,o.y1,0), E=P(o.x1,o.y0,0), Et=P(o.x1,o.y0,h), Nt=P(o.x0,o.y0,h), Wt=P(o.x0,o.y1,h);
  g.moveTo(W[0],W[1]); g.lineTo(S[0],S[1]); g.lineTo(E[0],E[1]); g.lineTo(Et[0],Et[1]); g.lineTo(Nt[0],Nt[1]); g.lineTo(Wt[0],Wt[1]); g.closePath();
}
// Verdeckung: der Schein (ein flacher Lichthof) darf nur auf Boden und Bauten HINTER dem Licht fallen.
// glow = alle Bauten, die später (weiter vorn) gezeichnet werden als das Licht, inkl. eigenem Tempel
// body = nur Bauten, die die Schale selbst verdecken (Licht steht hinter ihnen)
function _occludersOf(L,bx0,by0,bx1,by1){
  const glow=[], body=[], d=L.gx+L.gy;
  for(const o of _occ){
    const a=project(o.x0,o.y1), b=project(o.x1,o.y0), top=project(o.x0,o.y0).y-o.e-o.H*cam.scale, bot=project(o.x1,o.y1).y-o.e;
    if(b.x<bx0||a.x>bx1||bot<by0||top>by1) continue;
    if(o.x1+o.y1>d) glow.push(o);
    if(L.gx<o.x1 && L.gy<o.y1 && o.id!==L.own) body.push(o); }
  return {glow,body};
}
// Lichtschein auf der zum Licht gewandten Wand eines davorstehenden Baus (Streiflicht)
function _faceWash(L,o,a,fl){
  const s=cam.scale, h=o.H*0.72*s, P=(gx,gy,up)=>{ const p=project(gx,gy); return {x:p.x, y:p.y-o.e-up}; };
  const faces=[];
  if(L.gy>=o.y1 && L.gx>o.x0-1.5 && L.gx<o.x1+1.5) faces.push([P(o.x0,o.y1,0),P(o.x1,o.y1,0),P(o.x1,o.y1,h),P(o.x0,o.y1,h), Math.max(0,L.gy-o.y1)+Math.max(0,o.x0-L.gx,L.gx-o.x1)]);
  if(L.gx>=o.x1 && L.gy>o.y0-1.5 && L.gy<o.y1+1.5) faces.push([P(o.x1,o.y1,0),P(o.x1,o.y0,0),P(o.x1,o.y0,h),P(o.x1,o.y1,h), Math.max(0,L.gx-o.x1)+Math.max(0,o.y0-L.gy,L.gy-o.y1)]);
  for(const [A,B,C,D,dist] of faces){
    const k=Math.max(0,1-dist/2.4); if(k<=0) continue;
    ctx.save(); ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.lineTo(C.x,C.y); ctx.lineTo(D.x,D.y); ctx.closePath(); ctx.clip();
    const R=40*s*fl, gr=ctx.createRadialGradient(L.x,L.y-6*s,0,L.x,L.y-6*s,R);
    gr.addColorStop(0,'rgba(255,170,80,'+(0.55*a*k).toFixed(3)+')'); gr.addColorStop(1,'rgba(255,130,40,0)');
    ctx.globalCompositeOperation='lighter'; ctx.fillStyle=gr; ctx.fillRect(L.x-R,L.y-6*s-R,2*R,2*R); ctx.restore(); }
}
const _lc=[null,null];
function _layer(i,w,h){ let c=_lc[i]; if(!c){ c=_lc[i]=document.createElement('canvas'); }
  if(c.width<w||c.height<h){ c.width=Math.max(c.width,w); c.height=Math.max(c.height,h); }
  const g=c.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.globalCompositeOperation='source-over'; g.globalAlpha=1; g.clearRect(0,0,c.width,c.height); return [c,g]; }
function _brazierBody(g,L,a,s){
  const x=L.x, y=L.y;
  g.strokeStyle='#3a2a1c'; g.lineWidth=Math.max(1,0.8*s);
  g.beginPath(); g.moveTo(x-2.6*s,y); g.lineTo(x-1.2*s,y-6*s); g.moveTo(x+2.6*s,y); g.lineTo(x+1.2*s,y-6*s); g.moveTo(x,y+0.8*s); g.lineTo(x,y-6*s); g.stroke();
  g.fillStyle='#5a4428'; g.beginPath(); g.ellipse(x,y-6.5*s,3.4*s,1.3*s,0,0,Math.PI); g.fill();
  g.globalAlpha=a;
  for(let k=0;k<4;k++){ const ph=animT*(7+k)+L.ph+k*1.7, hgt=(5+2.5*Math.sin(ph)+k%2)*s, ox=(k-1.5)*1.1*s+Math.sin(ph*1.3)*0.5*s+ENV.wind*0.8*s;
    g.fillStyle=k<2?'rgba(255,140,40,0.9)':'rgba(255,214,120,0.95)';
    g.beginPath(); g.moveTo(x+ox-1.3*s,y-7*s); g.quadraticCurveTo(x+ox-0.8*s,y-7*s-hgt*0.6,x+ox+ENV.wind*1.2*s,y-7*s-hgt); g.quadraticCurveTo(x+ox+0.9*s,y-7*s-hgt*0.5,x+ox+1.3*s,y-7*s); g.fill(); }
  g.fillStyle='rgba(255,246,200,0.95)'; g.beginPath(); g.ellipse(x,y-7.4*s,1.6*s,0.9*s,0,0,7); g.fill();
  g.globalAlpha=1;
}
function drawNightLights(){
  if(ENV.night<0.08||!_lights.length) return;
  const a=_smooth(0.08,0.6,ENV.night), spr=_glow(), s=cam.scale, dpr=(ctx.getTransform?ctx.getTransform().a:1)||1;
  ctx.save();
  // 1) Öllampen: kleiner, sanfter Schein + Lichtpunkt
  ctx.globalCompositeOperation='lighter';
  for(const L of _lights){ if(L.k!=='lamp') continue;
    const fl=0.93+0.07*Math.sin(animT*3+L.ph), R=5.5*s*fl; ctx.globalAlpha=a*0.45; ctx.drawImage(spr,L.x-R,L.y-R,R*2,R*2); }
  ctx.globalCompositeOperation='source-over'; ctx.globalAlpha=a; ctx.fillStyle='rgba(255,206,130,0.9)';
  for(const L of _lights){ if(L.k!=='lamp') continue; ctx.beginPath(); ctx.arc(L.x,L.y,0.75*s,0,7); ctx.fill(); }
  // 2) Feuerschalen: Schein + Körper in eigener Ebene; Gebäude davor werden ausgestanzt (Verdeckung)
  for(const L of _lights){ if(L.k!=='brazier') continue;
    const fl=0.85+0.15*Math.sin(animT*9+L.ph)*Math.sin(animT*5.7+L.ph*2), R=30*s*fl;
    const bx0=L.x-R, by0=L.y-8*s-R, bx1=L.x+R, by1=L.y+R*0.6;
    const W=Math.ceil((bx1-bx0)*dpr)+2, H=Math.ceil((by1-by0)*dpr)+2;
    const occ=_occludersOf(L,bx0,by0,bx1,by1);
    const [c1,g1]=_layer(0,W,H), [c2,g2]=_layer(1,W,H);
    for(const g of [g1,g2]){ g.setTransform(dpr,0,0,dpr,-bx0*dpr,-by0*dpr); }
    g1.globalAlpha=a*0.8; g1.drawImage(spr,L.x-R,L.y-8*s-R,R*2,R*2);
    const R2=22*s*fl; g1.globalAlpha=a*0.35; g1.save(); g1.translate(L.x,L.y); g1.scale(1,0.5); g1.drawImage(spr,-R2,-R2,R2*2,R2*2); g1.restore();
    _brazierBody(g2,L,a,s);
    for(const [g,list] of [[g1,occ.glow],[g2,occ.body]]) if(list.length){ g.globalAlpha=1; g.globalCompositeOperation='destination-out'; g.fillStyle='#000'; g.beginPath(); for(const o of list) _occPath(g,o); g.fill(); g.globalCompositeOperation='source-over'; }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='lighter'; ctx.drawImage(c1,0,0,W,H,bx0,by0,W/dpr,H/dpr);
    for(const o of occ.glow) _faceWash(L,o,a,fl);
    ctx.globalCompositeOperation='source-over'; ctx.drawImage(c2,0,0,W,H,bx0,by0,W/dpr,H/dpr);
  }
  ctx.restore(); ctx.globalAlpha=1;
}
