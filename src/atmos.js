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
const _lights=[];
function resetLights(){ _lights.length=0; }
const _NOLAMP=/^(road|roadblock|bridge|garden|statue|arch|column|wall|well)$|field|grove|vineyard|pasture|orchard|vegfarm|livestock|quarry|mine|claypit/;
function collectLights(x,y){
  if(ENV.night<0.08) return;
  const t=grid[y][x], tp=t.type, B=BUILD[tp], s=cam.scale;
  if(!B||_NOLAMP.test(tp)) return;
  const f=(B&&B.foot)||[1,1], e=((TERR[t.terr]||TERR.grass).elev||0)*STEP*s;
  const hsh=((x*2654435761)^(y*40503))>>>0, late=ENV.day>0.9||ENV.day<0.2;
  // Tempel: zwei Feuerschalen vorn an den Stufen
  if(tp.indexOf('temple_')===0){
    for(const u of [0.22,0.78]){ const p=project(x+f[0]*u, y+f[1]+0.12); _lights.push({x:p.x, y:p.y-e, k:'brazier', ph:(hsh>>(u*10|0))%17}); }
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
function drawNightLights(){
  if(ENV.night<0.08||!_lights.length) return;
  const a=_smooth(0.08,0.6,ENV.night), spr=_glow(), s=cam.scale;
  ctx.save();
  // Leuchtschein (additiv)
  ctx.globalCompositeOperation='lighter';
  for(const L of _lights){
    if(L.k==='lamp'){ const fl=0.93+0.07*Math.sin(animT*3+L.ph);           // ruhige Öllampe: kleiner, sanfter Schein
      const R=5.5*s*fl; ctx.globalAlpha=a*0.45; ctx.drawImage(spr,L.x-R,L.y-R,R*2,R*2); }
    else { const fl=0.85+0.15*Math.sin(animT*9+L.ph)*Math.sin(animT*5.7+L.ph*2);   // Feuerschale: großer, heller Schein + Lichtfleck am Boden
      let R=30*s*fl; ctx.globalAlpha=a*0.8; ctx.drawImage(spr,L.x-R,L.y-8*s-R,R*2,R*2);
      R=22*s*fl; ctx.globalAlpha=a*0.35; ctx.save(); ctx.translate(L.x,L.y); ctx.scale(1,0.5); ctx.drawImage(spr,-R,-R,R*2,R*2); ctx.restore(); }
  }
  ctx.globalCompositeOperation='source-over';
  for(const L of _lights){
    ctx.globalAlpha=a;
    if(L.k==='lamp'){ ctx.fillStyle='rgba(255,206,130,0.9)'; ctx.beginPath(); ctx.arc(L.x,L.y,0.75*s,0,7); ctx.fill(); continue; }
    // Feuerschale: Dreibein, Bronzeschale, lodernde Flammen
    const x=L.x, y=L.y; ctx.globalAlpha=1;
    ctx.strokeStyle='#3a2a1c'; ctx.lineWidth=Math.max(1,0.8*s);
    ctx.beginPath(); ctx.moveTo(x-2.6*s,y); ctx.lineTo(x-1.2*s,y-6*s); ctx.moveTo(x+2.6*s,y); ctx.lineTo(x+1.2*s,y-6*s); ctx.moveTo(x,y+0.8*s); ctx.lineTo(x,y-6*s); ctx.stroke();
    ctx.fillStyle='#5a4428'; ctx.beginPath(); ctx.ellipse(x,y-6.5*s,3.4*s,1.3*s,0,0,Math.PI); ctx.fill();
    ctx.globalAlpha=a;
    for(let k=0;k<4;k++){ const ph=animT*(7+k)+L.ph+k*1.7, hgt=(5+2.5*Math.sin(ph)+k%2)*s, ox=(k-1.5)*1.1*s+Math.sin(ph*1.3)*0.5*s+ENV.wind*0.8*s;
      ctx.fillStyle=k<2?'rgba(255,140,40,0.9)':'rgba(255,214,120,0.95)';
      ctx.beginPath(); ctx.moveTo(x+ox-1.3*s,y-7*s); ctx.quadraticCurveTo(x+ox-0.8*s,y-7*s-hgt*0.6,x+ox+ENV.wind*1.2*s,y-7*s-hgt); ctx.quadraticCurveTo(x+ox+0.9*s,y-7*s-hgt*0.5,x+ox+1.3*s,y-7*s); ctx.fill(); }
    ctx.fillStyle='rgba(255,246,200,0.95)'; ctx.beginPath(); ctx.ellipse(x,y-7.4*s,1.6*s,0.9*s,0,0,7); ctx.fill();
  }
  ctx.restore(); ctx.globalAlpha=1;
}
