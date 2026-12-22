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

// ---- Nachtbeleuchtung: Fenster, Fackeln, Laternen ----
const _lights=[];
function resetLights(){ _lights.length=0; }
const _TORCH={wall:1,tower:1,gate:1,barracks:1,forum:1,temple_jupiter:1,temple_juno:1,temple_minerva:1,temple_mars:1,temple_venus:1,temple_neptune:1,theater:1,amphitheater:1,colosseum:1,bathhouse:1,statue:1,well:0};
function collectLights(x,y){
  if(ENV.night<0.08) return;
  const t=grid[y][x], tp=t.type, B=BUILD[tp], s=cam.scale;
  const f=(B&&B.foot)||[1,1], e=((TERR[t.terr]||TERR.grass).elev||0)*STEP*s;
  const p=project(x+f[0]/2,y+f[1]/2); const cy=p.y-e;
  const hsh=((x*2654435761)^(y*40503))>>>0;
  // späte Nacht: weniger erleuchtete Fenster
  const late=ENV.day>0.9||ENV.day<0.2;
  if(tp==='house'){ const lv=t.lvl|0, nwin=1+Math.min(3,lv);
    for(let k=0;k<nwin;k++){ if(((hsh>>(k*3))%10)<(late?3:7)) {
      const side=(k%2?1:-1), up=(k>>1);
      _lights.push({x:p.x+side*(5+(hsh>>k)%4)*s, y:cy-(6+up*7+lv*1.5)*s, r:9*s, k:'win', ph:hsh%7}); } }
    return; }
  if(_TORCH[tp]){ const n=f[0]*f[1]>=4?3:1;
    for(let k=0;k<n;k++){ const ang=k/n*Math.PI*2+0.6, rr=(f[0]>1?f[0]*TW*0.22:6)*s;
      _lights.push({x:p.x+Math.cos(ang)*rr, y:cy-(tp==='tower'?24:tp==='wall'?14:12)*s+Math.sin(ang)*rr*0.45, r:15*s, k:'torch', ph:(hsh>>k)%13}); }
    return; }
  if(B && tp!=='road'&&tp!=='roadblock'&&tp!=='bridge'&&tp!=='garden'&&!/field|grove|vineyard|pasture|orchard|vegfarm|quarry|mine|claypit/.test(tp)){
    if(hsh%10<(late?4:8)) _lights.push({x:p.x+((hsh%5)-2)*2*s, y:cy-8*s, r:10*s, k:'win', ph:hsh%7}); }
}
function collectWalkerLight(w,gx,gy){
  if(ENV.night<0.35||!w||w.kind==='boat') return;
  const hsh=((w.id||0)*2654435761>>>0)||((Math.floor(gx*7+gy*13))>>>0);
  if(hsh%3) return;
  const p=project(gx+0.5,gy+0.5), s=cam.scale;
  _lights.push({x:p.x+3*s, y:p.y-9*s, r:8*s, k:'lamp', ph:hsh%11});
}
let _glowSpr=null;
function _glow(){ if(_glowSpr) return _glowSpr;
  const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d');
  const gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,214,140,1)'); gr.addColorStop(0.25,'rgba(255,170,80,0.55)'); gr.addColorStop(1,'rgba(255,140,50,0)');
  g.fillStyle=gr; g.fillRect(0,0,64,64); return _glowSpr=c; }
function drawNightLights(){
  if(ENV.night<0.08||!_lights.length) return;
  const a=_smooth(0.08,0.6,ENV.night), spr=_glow(), s=cam.scale;
  ctx.save(); ctx.globalCompositeOperation='lighter';
  for(const L of _lights){
    const fl=L.k==='torch'? 0.75+0.25*Math.sin(animT*11+L.ph)*Math.sin(animT*7.3+L.ph*2) : L.k==='lamp'?0.85+0.15*Math.sin(animT*9+L.ph):1;
    const R=L.r*(L.k==='torch'?1.5:1.1)*fl;
    ctx.globalAlpha=a*(L.k==='win'?0.55:0.8)*fl;
    ctx.drawImage(spr,L.x-R,L.y-R,R*2,R*2);
  }
  ctx.globalCompositeOperation='source-over';
  for(const L of _lights){                                            // heller Kern: Fenster-Rechteck / Flamme
    ctx.globalAlpha=a;
    if(L.k==='win'){ ctx.fillStyle='rgba(255,214,130,0.95)'; ctx.fillRect(L.x-0.9*s,L.y-1.4*s,1.8*s,2.6*s); }
    else { const fl=0.8+0.2*Math.sin(animT*13+L.ph); ctx.fillStyle='rgba(255,236,170,'+fl.toFixed(2)+')';
      ctx.beginPath(); ctx.ellipse(L.x,L.y,0.9*s,1.6*s*fl,0,0,7); ctx.fill(); }
  }
  ctx.restore(); ctx.globalAlpha=1;
}
