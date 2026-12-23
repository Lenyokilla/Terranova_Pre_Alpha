/* TERRA · atmos.js */
// ---- Tageszeit, Jahreszeiten-Licht, Nebel und Nachtbeleuchtung ----
// Ein Tag dauert DAY_SEC Spielsekunden (läuft mit dem Spieltempo, steht bei Pause).
// ENV.day: 0 = Mitternacht · 0.25 = Sonnenaufgang · 0.5 = Mittag · 0.75 = Sonnenuntergang
const DAY_SEC=210;
try{ const v=localStorage.getItem('terra_daynight'); if(v==='0') ENV.dayOn=false; }catch(e){}
function _smooth(a,b,x){ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); }
function updateDay(dt){
  if(ENV.dayOn){ const nd=ENV.day+dt/DAY_SEC; if(nd>=1) ENV.dayN=(ENV.dayN||0)+1; ENV.day=nd%1; }
  ENV.moon=(((ENV.dayN||0)+ENV.day)%12)/12;                     // Mondphase (0 Neumond … 0.5 Vollmond), Zyklus 12 Tage
  ENV.moonLight=0.5-0.5*Math.cos(ENV.moon*Math.PI*2);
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
// ---- Tagesplan: wann ist was los? (0..1 mit weichem Übergang; ohne Tag/Nacht immer 1) ----
//   work     Höfe, Werkstätten, Märkte, Leute vor Tempeln/Foren   06:00–19:30
//   arena    Gladiatoren & Tierhatzen (Amphitheater, Kolosseum)   09:30–17:00
//   theater  Theatervorstellungen                                 13:00–20:30
const SCHEDULE={ work:[0.25,0.81], arena:[0.395,0.71], theater:[0.54,0.855] };
function activity(kind){
  if(!ENV.dayOn) return 1;
  const r=SCHEDULE[kind]||SCHEDULE.work, d=ENV.day, fd=0.025;
  return _smooth(r[0]-fd,r[0]+fd,d)*(1-_smooth(r[1]-fd,r[1]+fd,d));
}
// eine einzelne Figur ist da, wenn die Aktivität über ihrer persönlichen Schwelle liegt (so leert sich der Platz allmählich)
function present(kind,seed){ if(kind==='always') return true; const a=activity(kind); if(a>=0.999) return true; const h=Math.sin(seed*12.9898+4.1)*43758.5453; return a>(h-Math.floor(h))*0.9+0.05; }
// Uhrzeit für die Anzeige (z.B. „06:40“)
function dayClock(){ const m=Math.floor(ENV.day*24*60); return String(Math.floor(m/60)).padStart(2,'0')+':'+String(Math.floor(m%60/10)*10).padStart(2,'0'); }

// ---- Sternenhimmel & Mond (hinter der Karte, nachts sichtbar wo kein Land ist) ----
let _stars=null;
function drawSky(w,h){
  const a=_smooth(0.3,0.85,ENV.night); if(a<0.02) return;
  if(!_stars){ _stars=[]; let r=7; const R=()=>{ r=(r*16807)%2147483647; return r/2147483647; };
    for(let i=0;i<220;i++) _stars.push({x:R(),y:R(),m:R(),p:R()*6.28}); }
  ctx.save();
  const g=ctx.createLinearGradient(0,0,0,h); g.addColorStop(0,'rgba(10,16,38,'+(0.95*a).toFixed(3)+')'); g.addColorStop(1,'rgba(20,18,30,'+(0.7*a).toFixed(3)+')');
  ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
  for(const st of _stars){ const tw=0.6+0.4*Math.sin(animT*2+st.p+performance.now()/900);
    ctx.globalAlpha=a*(0.35+0.65*st.m)*tw; ctx.fillStyle=st.m>0.85?'#ffe8c8':'#e8eeff';
    const r=st.m>0.9?1.3:st.m>0.6?0.9:0.6; ctx.fillRect(st.x*w-r/2,st.y*h-r/2,r,r); }
  // Mond mit Phase und Hof: zieht über die Nacht von rechts nach links über den Himmel (passend zu den Mondschatten)
  const M=moonState(), mx=w*(0.88-0.76*M.t), my=175-95*M.up, R=16, ph=ENV.moon||0;
  ctx.globalAlpha=a*(0.25+0.5*(ENV.moonLight||0));
  const hal=ctx.createRadialGradient(mx,my,R*0.8,mx,my,R*4); hal.addColorStop(0,'rgba(220,230,255,.5)'); hal.addColorStop(1,'rgba(220,230,255,0)');
  ctx.fillStyle=hal; ctx.beginPath(); ctx.arc(mx,my,R*4,0,7); ctx.fill();
  ctx.globalAlpha=a; ctx.fillStyle='#2a3044'; ctx.beginPath(); ctx.arc(mx,my,R,0,7); ctx.fill();          // dunkle Scheibe
  ctx.fillStyle='#eef0f6'; ctx.beginPath();                                                                 // beleuchteter Teil
  const k=Math.cos(ph*Math.PI*2), right=ph<0.5;
  ctx.arc(mx,my,R,-Math.PI/2,Math.PI/2,!right); ctx.ellipse(mx,my,Math.abs(k)*R,R,0,Math.PI/2,-Math.PI/2,(k>0)===right); ctx.fill();
  ctx.fillStyle='rgba(160,165,185,.45)'; for(const [dx,dy,r] of [[-5,-4,3],[4,3,2.4],[-2,7,1.8]]){ ctx.beginPath(); ctx.arc(mx+dx,my+dy,r,0,7); ctx.fill(); }
  ctx.restore();
}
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
  if(ENV.fog<0.04 || QUALITY.eco) return;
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

// ---- Mondschatten: wandern über die Nacht ----
// Der Mond zieht jede Nacht von rechts nach links über den Himmel; die Schatten schwenken entgegen von links
// über vorne nach rechts – lang bei Mondauf- und -untergang, kurz um Mitternacht. Stärke folgt der Mondphase,
// Regenwolken schwächen ihn ab. Gezeichnet wird EINE Maske auf den Boden (keine doppelt dunklen
// Überlappungen), bevor Bäume, Gebäude und Figuren darübergemalt werden.
ENV.dayN=4;                                                    // neues Spiel beginnt mit fast vollem Mond
function moonState(){
  const t=Math.max(0,Math.min(1,((ENV.day+0.25)%1)/0.5)), up=Math.sin(t*Math.PI);      // t: 0 Abend … 1 Morgen
  const on=ENV.dayOn&&(ENV.day>0.7||ENV.day<0.3);
  const k=on?_smooth(0.45,0.95,ENV.night)*_smooth(0.02,0.3,up)*(0.4+0.6*(ENV.moonLight||0))*(1-0.7*ENV.rainAmt):0;
  const az=Math.PI*(0.92-0.84*t), alt=(20+40*up)*Math.PI/180;                            // Bildschirmrichtung · Höhe über dem Horizont
  const len=Math.min(2.3,1/Math.tan(alt))*0.84;                                         // Schattenlänge je px Objekthöhe
  return {t,up,k,vx:Math.cos(az)*len,vy:Math.sin(az)*len*0.5};
}
let _MS=null;
function _hullPath(g,pts){                                       // konvexe Hülle als Teilpfad (alle gleich orientiert -> Vereinigung)
  pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const half=P=>{ const h=[]; for(const p of P){ while(h.length>1){ const a=h[h.length-2],b=h[h.length-1]; if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])<=0) h.pop(); else break; } h.push(p); } h.pop(); return h; };
  const H=half(pts).concat(half(pts.slice().reverse()));
  H.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath();
}
function drawMoonShadows(w,h){
  const M=moonState(); if(M.k<0.03) return;
  const s=cam.scale, K=QUALITY.eco||s<0.45?0.5:0.75, W=Math.ceil(w*K), H=Math.ceil(h*K), m=150*s+60;
  if(!_MS) _MS=document.createElement('canvas');
  if(_MS.width!==W||_MS.height!==H){ _MS.width=W; _MS.height=H; }
  const g=_MS.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,W,H); g.setTransform(K,0,0,K,0,0);
  g.fillStyle=g.strokeStyle='#0a1026'; g.lineCap='round'; g.beginPath();
  const box=(b)=>{ const e=b.e||0, top=e+b.H*s, pts=[];
    for(const [gx,gy] of [[b.x0,b.y0],[b.x1,b.y0],[b.x1,b.y1],[b.x0,b.y1]]){ const p=project(gx,gy);
      pts.push([p.x+M.vx*e,p.y+M.vy*e],[p.x+M.vx*top,p.y+M.vy*top]); }
    _hullPath(g,pts); };
  const trees=[];
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){
    const c=grid[y][x], tp=c.type, p=project(x+0.5,y+0.5);
    if(p.x<-m||p.x>w+m||p.y<-m||p.y>h+m) continue;
    if(tp==='empty'){ if((TERR[c.terr]||TERR.grass).trees) trees.push([x,y,p]); continue; }
    if(c.aq||tp==='aqueduct'){ aqBoxes(x,y,0).forEach(box); if(tp==='aqueduct') continue; }
    if(isSlave(c)||!BUILD[tp]) continue;
    if(tp==='arch'&&c.archDir){ archBoxes(x,y,c.archDir).forEach(box); continue; }
    const HH=_occH(tp,c), f=BUILD[tp].foot||[1,1]; if(HH<=0||tp==='ruin') continue;
    for(const [u0,v0,u1,v1,hh] of (tp==='wall'||tp==='tower'||tp==='gate'?fortShape(x,y):_occShape(tp,HH)))
      box({x0:x+u0*f[0],y0:y+v0*f[1],x1:x+u1*f[0],y1:y+v1*f[1],H:hh});
  }
  g.fill();
  // Bäume: Stamm + Krone in drei Scheiben (gleiche Standorte und Größen wie treeDeco)
  const CR={fir:[[12,8],[24,5.5],[36,2.5]],leaf:[[17,7.5],[24,9.5],[31,7]],pine:[[29,9],[34,11],[38,7]]};
  for(const [x,y,p] of trees){ const type=grid[y][x].forest||'fir', cr=CR[type]||CR.fir, n=1+((x*7+y*3)%2);
    for(let i=0;i<n;i++){
      const bx=p.x+(rng2(x*9+i,y)-0.5)*TW*0.42*s, by=p.y+(rng2(x,y*9+i)-0.5)*TH*0.42*s, sc=(0.85+rng2(x+i,y+i)*0.4)*s;
      const X=q=>bx+M.vx*q*sc, Y=q=>by+M.vy*q*sc;
      g.lineWidth=2.2*sc; g.beginPath(); g.moveTo(bx,by); g.lineTo(X(cr[1][0]),Y(cr[1][0])); g.stroke();
      g.beginPath(); for(const [q,r] of cr){ g.moveTo(X(q)+r*sc,Y(q)); g.ellipse(X(q),Y(q),r*sc,r*0.6*sc,0,0,7); } g.fill(); } }
  // Läufer: schmaler Streifen
  if(s>0.5){ g.lineWidth=3.6*s; g.beginPath();
    for(const o of walkers){ const p=project(o.x+(o.dx||0)*o.prog+0.5,o.y+(o.dy||0)*o.prog+0.5);
      if(p.x<-40||p.x>w+40||p.y<-40||p.y>h+40) continue; g.moveTo(p.x,p.y); g.lineTo(p.x+M.vx*13*s,p.y+M.vy*13*s); } g.stroke(); }
  ctx.save(); ctx.globalAlpha=0.5*M.k; ctx.drawImage(_MS,0,0,W,H,0,0,w,h); ctx.restore();
}

// ---- Licht: Tageszeit + Jahreszeit ----
function drawLighting(w,h){
  const n=ENV.night, g=ENV.golden*(ENV.dayOn?1:0);
  // 1) Gesamthelligkeit/Farbe per Multiplizieren
  let r=255,gg=255,b=255;
  const nk=Math.min(1,n)*(0.88-0.1*(ENV.moonLight||0));            // Nacht: kühles Mondlicht (Vollmond heller)
  r+= (46-r)*nk; gg+=(62-gg)*nk; b+=(118-b)*nk;
  if(g>0.02){ const gc=ENV.dusk?[255,180,128]:[246,200,206], gk=g*0.5*(1-nk*0.6);
    r+=(gc[0]-r)*gk; gg+=(gc[1]-gg)*gk; b+=(gc[2]-b)*gk; }
  if(r<254||gg<254||b<254){
    const amb='rgb('+(r|0)+','+(gg|0)+','+(b|0)+')';
    if(ENV.night>0.08 && _lops.length) drawLightMap(w,h,amb);       // Nacht: echte Lichtkarte mit Verdeckung
    else { ctx.save(); ctx.globalCompositeOperation='multiply'; ctx.fillStyle=amb; ctx.fillRect(0,0,w,h); ctx.restore(); } }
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

// ---- Nachtbeleuchtung als eigene Lichtkarte ----
// Während die Szene von hinten nach vorn gezeichnet wird, entsteht parallel eine Liste (_lops):
//   'o' = Verdecker (Umriss eines Gebäudes/Baums), 'L' = Lichtquelle.
// Die Lichtkarte wird in GENAU dieser Reihenfolge aufgebaut: Grundfarbe = Nacht-Umgebungslicht;
// ein Licht hellt alles dahinter auf, ein später kommender Verdecker übermalt es wieder mit Umgebungslicht
// (plus Streiflicht auf Wänden, die einem Licht zugewandt sind). Am Ende wird die Karte mit der Szene
// multipliziert – das Licht bringt die echten Farben zum Vorschein, statt nur darüberzuliegen.
const _lops=[];
function resetLights(){ _lops.length=0; }
const _NOLAMP=/^(road|roadblock|bridge|garden|statue|arch|column|wall|gate|well|aqueduct|reservoir|fountain)$|field|grove|vineyard|pasture|orchard|vegfarm|livestock|quarry|mine|claypit/;
function _occShape(tp,H){
  if(tp==='column') return [[0.3,0.3,0.7,0.7,15],[0.4,0.4,0.6,0.6,H]];
  if(tp==='statue') return [[0.38,0.38,0.62,0.62,H]];
  if(tp==='arch')   return [[0.12,0.36,0.88,0.64,H]];
  if(tp.indexOf('temple_')===0) return [[0.08,0.08,0.92,0.92,H]];
  if(/theater|amphitheater|colosseum/.test(tp)) return [[0.1,0.1,0.9,0.9,H]];
  return [[0.06,0.06,0.94,0.94,H]];
}
function _occH(tp,t){
  if(tp==='house') return [24,34,46,56,64][Math.max(0,Math.min(4,t.lvl|0))];
  if(tp.indexOf('temple_')===0) return 48;
  if(tp==='column') return 92; if(tp==='statue') return 30; if(tp==='arch') return 48;
  if(/theater|amphitheater|colosseum/.test(tp)) return 44;
  if(/road|roadblock|bridge|garden|field|grove|vineyard|pasture|quarry|mine|claypit/.test(tp)) return 0;
  return 32;
}
// Feuerschalen-Positionen eines Tempels: links und rechts vom Eingang (je nach Blickrichtung an der SE- oder SW-Front)
// fire = Abstand vom Tempelrand entlang der Front (TEMPLES), damit Altar, Feldzeichen & Pfauen frei bleiben
function templeBraziers(x,y){
  const T=TEMPLES[grid[y][x].type], v=(T&&T.fire)||0.2, L=templeFace(x,y)==='sw';
  return [v,1-v].map((q,k)=>({gx:x+(L?q:0.99), gy:y+(L?0.99:q), ph:((x*31+y*17)>>k)%17}));
}
// nach dem Zeichnen eines Gebäudes: Umriss + Lampen merken (Lampenkern gleich in richtiger Tiefe zeichnen)
function collectLights(x,y){
  if(ENV.night<0.08) return;
  const t=grid[y][x], tp=t.type, B=BUILD[tp], s=cam.scale;
  if(!B) return;
  const f=B.foot||[1,1], e=((TERR[t.terr]||TERR.grass).elev||0)*STEP*s;
  const H=_occH(tp,t);
  if(tp==='aqueduct'||t.aq){ _lops.push({t:'o',kind:'bld',gx:x,gy:y,e,boxes:aqBoxes(x,y,e)}); return; }
  if(tp==='arch'&&t.archDir){ _lops.push({t:'o',kind:'bld',gx:x,gy:y,e,boxes:archBoxes(x,y,t.archDir).map(b=>({...b,e:b.e+e}))}); return; }
  if(H>0) _lops.push({t:'o',kind:'bld',gx:x,gy:y,e,boxes:(tp==='wall'||tp==='tower'||tp==='gate'?fortShape(x,y):_occShape(tp,H)).map(([u0,v0,u1,v1,hh])=>({x0:x+u0*f[0],y0:y+v0*f[1],x1:x+u1*f[0],y1:y+v1*f[1],H:hh,e}))});
  if(t.burning>0){ const p=project(x+0.5,y+0.5); _lops.push({t:'L',k:'fire',big:true,ground:p.y-e+4*s,x:p.x,y:p.y-e-(H*0.55)*s,gx:x+0.5,gy:y+1.05,ph:(x*7+y)%13}); return; }
  if(tp==='ruin'){ if(t.smolder>0){ const p=project(x+0.5,y+0.5); _lops.push({t:'L',k:'lamp',x:p.x,y:p.y-e-2*s,gx:x+0.5,gy:y+0.5,ph:x%9}); } return; }
  if(tp==='tower'){ const p=project(x+0.5,y+0.5+FORT_TW), k=_smooth(0.08,0.6,ENV.night), ly=p.y-e-MIL_TOWER_H*0.72*s;   // Licht in der Turmkammer
    const lx=p.x-TW*0.5*FORT_TW*0.44*s; _lops.push({t:'L',k:'lamp',x:lx,y:ly,gx:x+0.5,gy:y+0.72,ph:(x*7+y)%11});
    ctx.globalAlpha=k; ctx.fillStyle='rgba(255,214,140,0.95)'; ctx.beginPath(); ctx.arc(lx,ly,0.9*s,0,7); ctx.fill(); ctx.globalAlpha=1; return; }
  if(_NOLAMP.test(tp) || tp.indexOf('temple_')===0) return;
  const hsh=((x*2654435761)^(y*40503))>>>0, late=ENV.day>0.9||ENV.day<0.2;
  // Lampen sitzen in Fenstern der beiden sichtbaren Fronten (SW- und SE-Wand)
  const n = tp==='house' ? 1+Math.min(2,(t.lvl|0)>>1) : (f[0]*f[1]>=4?2:1);
  const wallH = H*0.62, a=_smooth(0.08,0.6,ENV.night), i0=0.1;
  for(let k=0;k<n;k++){ if(((hsh>>(k*3))%10)>=(late?3:7)) continue;
    const se=((hsh>>(k*2+5))&1)===1, u=0.25+((hsh>>(k*3+2))%6)/10;
    const gx = se ? x+f[0]*(1-i0)+0.02 : x+f[0]*u, gy = se ? y+f[1]*u : y+f[1]*(1-i0)+0.02;
    const q=project(gx,gy), up=(0.35+0.45*(((hsh>>(k+7))%5)/4))*wallH*s;
    const lx=q.x, ly=q.y-e-up;
    _lops.push({t:'L',k:'lamp',x:lx,y:ly,gx,gy,ph:(hsh>>k)%11});
    ctx.globalAlpha=a; ctx.fillStyle='rgba(255,214,140,0.95)'; ctx.beginPath(); ctx.arc(lx,ly,0.8*s,0,7); ctx.fill(); ctx.globalAlpha=1; }
}
// Bäume verdecken Licht mit ihrer Krone
function collectTreeOcc(x,y){
  if(ENV.night<0.08) return;
  const p=project(x+0.5,y+0.5), s=cam.scale;
  _lops.push({t:'o',kind:'tree',gx:x,gy:y,x:p.x,y:p.y,s});
}
// Feuerschale als echtes Szenenobjekt (tiefensortiert, tagsüber kalt, ab Dämmerung brennend)
function drawBrazier(b){
  const s=cam.scale, t=grid[Math.floor(b.gy)]?.[Math.floor(b.gx)];
  const e=t?((TERR[t.terr]||TERR.grass).elev||0)*STEP*s:0;
  const p=project(b.gx,b.gy), x=p.x, y=p.y-e;
  ctx.fillStyle='rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x+1*s,y+0.4*s,3.4*s,1.2*s,0,0,7); ctx.fill();
  ctx.strokeStyle='#3a2a1c'; ctx.lineWidth=Math.max(1,0.8*s);
  ctx.beginPath(); ctx.moveTo(x-2.6*s,y); ctx.lineTo(x-1.2*s,y-6*s); ctx.moveTo(x+2.6*s,y); ctx.lineTo(x+1.2*s,y-6*s); ctx.moveTo(x,y+0.8*s); ctx.lineTo(x,y-6*s); ctx.stroke();
  ctx.fillStyle='#7a5a2e'; ctx.beginPath(); ctx.ellipse(x,y-6.5*s,3.4*s,1.3*s,0,0,Math.PI); ctx.fill();
  ctx.fillStyle='#4a3620'; ctx.beginPath(); ctx.ellipse(x,y-6.6*s,3.2*s,0.8*s,0,0,7); ctx.fill();
  const a=_smooth(0.03,0.35,ENV.night);
  if(a<0.02) return;
  ctx.globalAlpha=a;
  for(let k=0;k<4;k++){ const ph=animT*(7+k)+b.ph+k*1.7, hgt=(5+2.5*Math.sin(ph)+k%2)*s, ox=(k-1.5)*1.1*s+Math.sin(ph*1.3)*0.5*s+ENV.wind*0.8*s;
    ctx.fillStyle=k<2?'rgba(255,140,40,0.95)':'rgba(255,220,130,1)';
    ctx.beginPath(); ctx.moveTo(x+ox-1.3*s,y-7*s); ctx.quadraticCurveTo(x+ox-0.8*s,y-7*s-hgt*0.6,x+ox+ENV.wind*1.2*s,y-7*s-hgt); ctx.quadraticCurveTo(x+ox+0.9*s,y-7*s-hgt*0.5,x+ox+1.3*s,y-7*s); ctx.fill(); }
  ctx.fillStyle='rgba(255,248,210,1)'; ctx.beginPath(); ctx.ellipse(x,y-7.4*s,1.6*s,0.9*s,0,0,7); ctx.fill();
  ctx.globalAlpha=1;
  if(ENV.night>0.08) _lops.push({t:'L',k:'fire',x,y:y-8*s,gx:b.gx,gy:b.gy,ph:b.ph});
}
function collectWalkerLight(){}
let _glowSpr=null;
function _glow(){ if(_glowSpr) return _glowSpr;
  const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
  const gr=g.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,'rgba(255,236,200,1)'); gr.addColorStop(0.2,'rgba(255,200,130,0.75)'); gr.addColorStop(0.55,'rgba(255,150,70,0.25)'); gr.addColorStop(1,'rgba(255,120,40,0)');
  g.fillStyle=gr; g.fillRect(0,0,128,128); return _glowSpr=c; }
function _occPoly(g,o){
  const s=cam.scale, h=o.H*s, P=(gx,gy,up)=>{ const p=project(gx,gy); return [p.x, p.y-o.e-up]; };
  const W=P(o.x0,o.y1,0), S=P(o.x1,o.y1,0), E=P(o.x1,o.y0,0), Et=P(o.x1,o.y0,h), Nt=P(o.x0,o.y0,h), Wt=P(o.x0,o.y1,h);
  g.moveTo(W[0],W[1]); g.lineTo(S[0],S[1]); g.lineTo(E[0],E[1]); g.lineTo(Et[0],Et[1]); g.lineTo(Nt[0],Nt[1]); g.lineTo(Wt[0],Wt[1]); g.closePath();
}
let _LM=null, _SC=null;
// Bildschirm-Rechteck eines Verdeckers (großzügig, inkl. Dach/Statuen)
function _opBox(op){
  const s=cam.scale;
  if(op.kind==='tree') return {x0:op.x-22*s,y0:op.y-46*s,x1:op.x+22*s,y1:op.y+8*s};
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const b of op.boxes){ for(const [gx,gy] of [[b.x0,b.y1],[b.x1,b.y1],[b.x1,b.y0],[b.x0,b.y0]]){ const p=project(gx,gy);
      x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); y0=Math.min(y0,p.y-b.e-b.H*s); y1=Math.max(y1,p.y-b.e); } }
  return {x0:x0-6*s,y0:y0-22*s,x1:x1+6*s,y1:y1+4*s};
}
function drawLightMap(w,h,amb){
  const far=QUALITY.eco||cam.scale<0.45, K=far?0.6:1;                                  // Auflösung der Lichtkarte (CSS-Pixel × K; sparsam: gröber)
  const W=Math.ceil(w*K), H=Math.ceil(h*K);
  if(!_LM){ _LM=document.createElement('canvas'); _SC=document.createElement('canvas'); }
  if(_LM.width!==W||_LM.height!==H){ _LM.width=_SC.width=W; _LM.height=_SC.height=H; }
  const g=_LM.getContext('2d'), sg=_SC.getContext('2d'), s=cam.scale, spr=_glow(), a=_smooth(0.08,0.6,ENV.night);
  g.setTransform(K,0,0,K,0,0); g.globalCompositeOperation='source-over'; g.globalAlpha=1;
  g.fillStyle=amb; g.fillRect(0,0,w,h);
  const lights=[];
  const glowAt=(L)=>{
    const fl=L.k==='fire'? 0.88+0.12*Math.sin(animT*9+L.ph)*Math.sin(animT*5.7+L.ph*2) : 0.95+0.05*Math.sin(animT*3+L.ph);
    const R=(L.big?95:L.k==='fire'?46:9)*s*fl;
    g.globalCompositeOperation='lighter'; g.globalAlpha=a*(L.k==='fire'?1:0.7);
    g.drawImage(spr,L.x-R,L.y-R,R*2,R*2);
    if(L.big){ g.drawImage(spr,L.x-R*0.5,L.y-R*0.5,R,R); }                 // Großbrand: heller Kern
    if(L.k==='fire'){ const R2=(L.big?80:34)*s*fl; g.save(); g.translate(L.x,L.ground!=null?L.ground:L.y+8*s); g.scale(1,0.5); g.globalAlpha=a*0.6; g.drawImage(spr,-R2,-R2,R2*2,R2*2); g.restore(); }
    L.box={x0:L.x-R,y0:L.y-R,x1:L.x+R,y1:L.y+R+(L.big?40:12)*s};
  };
  const hit=(A,B)=>A.x0<B.x1&&A.x1>B.x0&&A.y0<B.y1&&A.y1>B.y0;
  // Streiflicht: Wandflächen (Umriss-Quader), die einem Feuer zugewandt sind
  const washFaces=(op,L)=>{ const out=[]; if(!op.boxes) return out;
    for(const o of op.boxes){ const hh=o.H*0.8*s, P=(gx,gy,up)=>{ const p=project(gx,gy); return {x:p.x, y:p.y-o.e-up}; };
      if(L.gy>=o.y1 && L.gx>o.x0-1.5 && L.gx<o.x1+1.5) out.push([P(o.x0,o.y1,0),P(o.x1,o.y1,0),P(o.x1,o.y1,hh),P(o.x0,o.y1,hh), (L.gy-o.y1)+Math.max(0,o.x0-L.gx,L.gx-o.x1)]);
      if(L.gx>=o.x1 && L.gy>o.y0-1.5 && L.gy<o.y1+1.5) out.push([P(o.x1,o.y1,0),P(o.x1,o.y0,0),P(o.x1,o.y0,hh),P(o.x1,o.y1,hh), (L.gx-o.x1)+Math.max(0,o.y0-L.gy,L.gy-o.y1)]); }
    return out; };
  for(const op of _lops){
    if(op.t==='L'){ glowAt(op); lights.push(op); continue; }
    const bb=_opBox(op);
    const fires=lights.filter(L=>L.k==='fire'&&hit(bb,L.box));
    if(!fires.length || far){                          // kein Feuer in der Nähe (oder Sparmodus): grober Umriss reicht
      if(!lights.some(L=>hit(bb,L.box))) continue;
      g.globalCompositeOperation='source-over'; g.globalAlpha=1; g.fillStyle=amb; g.beginPath();
      if(op.kind==='tree'){ const k=op.s; g.ellipse(op.x,op.y-20*k,12*k,12*k,0,0,7); } else for(const o of op.boxes) _occPoly(g,o);
      g.fill(); continue; }
    // Feuer in der Nähe: echte Silhouette – das Objekt wird noch einmal in eine Maske gezeichnet
    const px0=Math.max(0,Math.floor(bb.x0*K)), py0=Math.max(0,Math.floor(bb.y0*K)), px1=Math.min(W,Math.ceil(bb.x1*K)), py1=Math.min(H,Math.ceil(bb.y1*K));
    if(px1<=px0||py1<=py0) continue;
    sg.setTransform(1,0,0,1,0,0); sg.globalCompositeOperation='source-over'; sg.globalAlpha=1; sg.clearRect(px0,py0,px1-px0,py1-py0);
    sg.setTransform(K,0,0,K,0,0); sg.save(); sg.beginPath(); sg.rect(bb.x0,bb.y0,bb.x1-bb.x0,bb.y1-bb.y0); sg.clip();
    const keep=ctx; ctx=sg; SILH=true;
    try{ if(op.kind==='tree') drawTreesAt(op.gx,op.gy); else drawObjects(op.gx,op.gy); } catch(e){} finally { ctx=keep; SILH=false; }
    sg.restore();
    sg.globalCompositeOperation='source-in'; sg.globalAlpha=1; sg.fillStyle=amb; sg.fillRect(bb.x0,bb.y0,bb.x1-bb.x0,bb.y1-bb.y0);
    // Streiflicht nur innerhalb der Silhouette (source-atop)
    for(const L of fires) for(const [A,B,C,D,dist] of washFaces(op,L)){ const k=Math.max(0,1-dist/2.4); if(k<=0) continue;
      sg.save(); sg.beginPath(); sg.moveTo(A.x,A.y); sg.lineTo(B.x,B.y); sg.lineTo(C.x,C.y); sg.lineTo(D.x,D.y); sg.closePath(); sg.clip();
      const R=46*s; sg.globalCompositeOperation='source-atop'; sg.globalAlpha=Math.min(1,a*k*0.9); sg.drawImage(spr,L.x-R,L.y-R,R*2,R*2); sg.restore(); }
    g.save(); g.setTransform(1,0,0,1,0,0); g.globalCompositeOperation='source-over'; g.globalAlpha=1;
    g.drawImage(_SC,px0,py0,px1-px0,py1-py0,px0,py0,px1-px0,py1-py0); g.restore();
  }
  ctx.save(); ctx.globalCompositeOperation='multiply'; ctx.drawImage(_LM,0,0,W,H,0,0,w,h);
  ctx.restore();
}
function drawNightLights(){}                                   // (in die Lichtkarte gewandert)
