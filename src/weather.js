/* TERRA · weather.js */
// ---- Wetter (Wolken, Schatten, Regen) ----
// Quellwolken aus vielen weichen Ballen: sonnenbeschienene Kuppen oben links, grauer, flacher
// Wolkenboden unten rechts, transparente Ränder. Jede Wolke hat ihre eigene Form und wird einmal
// als Sprite vorgerendert (hell + Regenvariante + Schatten) und dann nur noch skaliert gezeichnet.
function makeCloud(spread){
  const c = {
    gx: spread ? Math.random()*(GRID+8)-4 : -5-Math.random()*4,
    gy: Math.random()*(GRID+4)-2,
    r: 2.0+Math.random()*1.8,            // Radius in Gitterfeldern
    speed: 0.22+Math.random()*0.30,      // Felder pro Sekunde (Wind)
    drift: 0.12+Math.random()*0.12,
    raining: Math.random()<0.30,
    storm: Math.random()<0.35,           // Gewitterzelle (Blitze, wenn sie regnet)
    alt: Math.random()*60,               // zusätzliche Flughöhe (Welt-px), jede Wolke etwas anders
    age: spread ? 9 : 0,                 // Sekunden seit Entstehung (sanftes Einblenden)
    seed: Math.random()*1000,
    toggle: 5+Math.random()*9,
    rain: 0                              // 0..1 Überblendung zur Regenwolke
  };
  c.rain = c.raining ? 1 : 0;
  c.lobes = cloudLobes();
  c.spr = null;
  return c;
}
// Ballen in normierten Einheiten (Wolkenradius = 1): breiter Sockel, höhere Kuppen in der Mitte
function cloudLobes(){
  const L=[], n=9+(Math.random()*6|0);
  for(let i=0;i<n;i++){
    const t=(i+0.5)/n*2-1;                                  // -1..1 quer über die Wolke
    const x=t*0.95+(Math.random()-0.5)*0.18;
    const hump=1-t*t;                                       // Mitte höher
    const r=0.30+hump*0.30+Math.random()*0.14;
    const y=-hump*0.30-Math.random()*0.16+0.10;
    L.push({x,y,r});
  }
  for(let i=0;i<4;i++){                                     // zusätzliche Kuppen oben
    const x=(Math.random()-0.5)*1.0; L.push({x, y:-0.36-Math.random()*0.2, r:0.24+Math.random()*0.16});
  }
  for(let i=0;i<12;i++){                                    // kleine Blumenkohl-Ballen entlang der Oberkante
    const t=(i+0.5)/12*2-1, hump=1-t*t;
    L.push({x:t*0.92+(Math.random()-0.5)*0.08, y:-hump*0.62-0.02+Math.random()*0.08, r:0.12+Math.random()*0.09, small:true});
  }
  L.sort((a,b)=>a.y-b.y);
  return L;
}
// Flughöhe: Unterkante auch der größten Wolke bleibt klar über Dächern und Bergen.
// Schatten, Regenfuß und Blitzeinschlag bleiben am Boden bei (gx,gy), nur der Wolkenkörper schwebt oben.
const CLOUD_H=215, CLOUD_OUT=14;                             // Welt-px; Felder hinter dem Kartenrand bis zum Recyceln
function cloudLift(c){return CLOUD_H+(c.alt||0);}
// Körper: weich ein- und hinter dem Kartenrand ausblenden (er hängt optisch noch über der Karte)
function cloudVis(c){const o=Math.max(c.gx,c.gy)-GRID; return Math.max(0,Math.min(1,(c.age==null?9:c.age)/4,(CLOUD_OUT-o)/6));}
// Schatten/Regen: nur, solange der Bodenpunkt über der Karte liegt
function cloudGround(c){const o=Math.max(c.gx-GRID,c.gy-GRID,-c.gx,-c.gy); return Math.max(0,Math.min(1,(5-o)/4));}
const CLOUD_RES=96;                                         // Sprite-Pixel je Wolkenradius
function buildCloudSprites(c){
  const R=CLOUD_RES, W=Math.ceil(R*2.7), H=Math.ceil(R*1.9), ox=W/2, oy=H*0.58;
  const mk=()=>{const cv=document.createElement('canvas'); cv.width=W; cv.height=H; return cv;};
  function body(dark){
    const cv=mk(), g=cv.getContext('2d');
    const base = dark ? [150,156,168] : [246,248,251], shadeC = dark ? [96,102,116] : [176,186,204];
    // 1) Grundmasse: weiche Ballen, Rand läuft transparent aus
    for(const l of c.lobes){
      const x=ox+l.x*R, y=oy+l.y*R, r=l.r*R;
      const gr=g.createRadialGradient(x-r*0.25,y-r*0.3,r*0.1,x,y,r);
      gr.addColorStop(0,'rgba('+base.join(',')+',1)');
      gr.addColorStop(0.80,'rgba('+base.join(',')+',0.97)');
      gr.addColorStop(1,'rgba('+base.join(',')+',0)');
      g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill();
    }
    // 2) Schattenseite: von unten rechts grau einfärben (nur auf der Wolke)
    g.globalCompositeOperation='source-atop';
    const lg=g.createLinearGradient(ox-R*0.6,oy-R*0.7,ox+R*0.5,oy+R*0.45);
    lg.addColorStop(0,'rgba('+shadeC.join(',')+',0)');
    lg.addColorStop(0.55,'rgba('+shadeC.join(',')+',0.25)');
    lg.addColorStop(1,'rgba('+shadeC.join(',')+',0.75)');
    g.fillStyle=lg; g.fillRect(0,0,W,H);
    // 3) flacher, dunklerer Wolkenboden
    const bg=g.createLinearGradient(0,oy,0,oy+R*0.55);
    bg.addColorStop(0,'rgba('+shadeC.join(',')+',0)'); bg.addColorStop(1,'rgba('+shadeC.map(v=>v*0.85|0).join(',')+',0.6)');
    g.fillStyle=bg; g.fillRect(0,oy,W,H-oy);
    // 3b) feine Schattenfuge unten rechts an jedem Ballen -> Ballen heben sich voneinander ab
    for(const l of c.lobes){ const x=ox+l.x*R, y=oy+l.y*R, r=l.r*R;
      const sg=g.createRadialGradient(x-r*0.35,y-r*0.4,r*0.55,x,y,r*1.02);
      sg.addColorStop(0,'rgba('+shadeC.join(',')+',0)'); sg.addColorStop(0.75,'rgba('+shadeC.join(',')+',0)'); sg.addColorStop(1,'rgba('+shadeC.map(v=>v*0.9|0).join(',')+','+(dark?0.45:0.32)+')');
      g.fillStyle=sg; g.beginPath(); g.arc(x,y,r*1.02,0,7); g.fill(); }
    // 4) Sonnenkuppen: helle Lichter oben links auf den oberen Ballen
    for(const l of c.lobes){ if(l.y>-0.05) continue;
      const x=ox+l.x*R-l.r*R*0.2, y=oy+l.y*R-l.r*R*0.25, r=l.r*R*(l.small?0.8:0.65);
      const hg=g.createRadialGradient(x,y,0,x,y,r);
      hg.addColorStop(0,dark?'rgba(205,210,220,0.42)':'rgba(255,255,255,0.75)'); hg.addColorStop(0.55,dark?'rgba(205,210,220,0.14)':'rgba(255,255,255,0.28)'); hg.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=hg; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
    g.globalCompositeOperation='source-over';
    return cv;
  }
  function shadow(){
    const cv=mk(), g=cv.getContext('2d');
    for(const l of c.lobes){ const x=ox+l.x*R, y=oy+l.y*R*0.6, r=l.r*R*1.05;
      const gr=g.createRadialGradient(x,y,r*0.2,x,y,r);
      gr.addColorStop(0,'rgba(78,92,120,0.30)'); gr.addColorStop(1,'rgba(78,92,120,0)');
      g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
    return cv;
  }
  c.spr={light:body(false), dark:body(true), shadow:shadow(), W, H, ox, oy};
}
function initClouds(){clouds.length=0; const n=Math.max(3,Math.min(9,Math.round(4*GRID*GRID/1764)));   // Wolken passend zur Kartengröße
  for(let i=0;i<n;i++) clouds.push(makeCloud(true));}
function updateClouds(dt){
  // Wind: langsam schwankend, mit Böen
  ENV.wind=Math.max(0.12,Math.min(1.4, 0.55+0.35*Math.sin(animT*0.045)+0.2*Math.sin(animT*0.13+1.7)+0.08*Math.sin(animT*0.9)));
  ENV.snow=(typeof winterAmount==='function')?winterAmount(tickCount):0;
  let rs=0;
  for(const c of clouds){
    const wk=0.45+ENV.wind*0.75;
    c.gx+=c.speed*dt*wk; c.gy+=c.drift*dt*wk;
    c.age=(c.age==null?9:c.age)+dt;
    c.toggle-=dt; if(c.toggle<=0){ const pr=ENV.regime==='drought'?0.04:ENV.regime==='wet'?0.7:0.4; c.raining=Math.random()<pr; c.storm=Math.random()<0.35; c.toggle=5+Math.random()*9;}
    if(c.gx>-2&&c.gx<GRID+2&&c.gy>-2&&c.gy<GRID+2) rs+=c.rain;
    const tgt=c.raining?1:0; c.rain+=(tgt-c.rain)*Math.min(1,dt*0.6);   // weich zu/von Regenwolke überblenden
    if(c.gx>GRID+CLOUD_OUT || c.gy>GRID+CLOUD_OUT){const n=makeCloud(false); Object.assign(c,n);}  // recyceln (neue Form)
  }
  ENV.rainAmt=Math.min(1,rs/(0.4*Math.max(4,clouds.length)));
  // Nässe: steigt bei Regen, trocknet danach langsam (im Sommer schneller)
  if(ENV.rainAmt>0.08 && ENV.snow<0.5) ENV.wet=Math.min(1,ENV.wet+dt*0.07*ENV.rainAmt);
  else ENV.wet=Math.max(0,ENV.wet-dt*(seasonIndex(tickCount)===1?0.02:0.011));
  // Niederschlags-Statistik der Jahreszeit (für Dürre/Ernte)
  ENV.rainLog+=ENV.rainAmt*dt; ENV.rainLogN+=dt;
  // Gewitter: Blitz aus einer regnenden Gewitterzelle
  ENV.nextBolt-=dt;
  if(ENV.nextBolt<=0){ ENV.nextBolt=3+Math.random()*9;
    const cand=clouds.filter(c=>c.storm&&c.rain>0.85&&ENV.snow<0.5&&c.gx>0&&c.gx<GRID&&c.gy>0&&c.gy<GRID);
    if(cand.length){ const c=cand[Math.random()*cand.length|0];
      ENV.bolt={c, ox:(Math.random()-0.5)*1.4, oy:(Math.random()-0.5)*0.8, seed:Math.random()*1000, t:0};
      ENV.flash=1;
      const p=project(c.gx,c.gy), W=(cv&&cv.clientWidth)||800, H=(cv&&cv.clientHeight)||600;
      const dist=Math.hypot(p.x-W/2,p.y-H/2);
      if(typeof sfxThunder==='function') sfxThunder(0.25+Math.min(2.2,dist/400), Math.max(0.25,1-dist/1400));
      if(typeof lightningStrike==='function') lightningStrike(Math.floor(c.gx+ENV.bolt.ox*c.r*0.5), Math.floor(c.gy+ENV.bolt.oy*c.r*0.5));
    } }
}
// Blitz und Aufhellung klingen in Echtzeit ab (auch bei Pause sichtbar zu Ende)
function updateFlash(rdt){ if(ENV.flash>0) ENV.flash=Math.max(0,ENV.flash-rdt*2.6); if(ENV.bolt){ ENV.bolt.t+=rdt; if(ENV.bolt.t>0.45) ENV.bolt=null; } }
// Sichtbarkeit der Wolken: voll beim Rauszoomen; beim Reinzoomen taucht die Kamera zügig unter ihnen durch
// (kurzer Übergang – lange halb durchsichtige Wolken sehen wie Nebel aus)
function cloudFade(){return Math.max(0,Math.min(1,(0.95-cam.scale)/(0.95-0.82)));}
function drawWeather(){
  const fade=cloudFade(), sc=cam.scale, light=ENV.daylight;
  for(const c of clouds) if(!c.spr||!c.lobes) { if(!c.lobes) c.lobes=cloudLobes(); if(c.rain==null) c.rain=c.raining?1:0; buildCloudSprites(c); }
  // 1) Wolkenschatten: dunkeln das Gelände echt ab (multiplizieren statt grau überlagern), nachts kaum sichtbar
  const shl=Math.max(light,moonState().k*0.6);                 // nachts leichte Wolkenschatten im Mondlicht
  if(shl>0.08){
    ctx.save(); ctx.globalCompositeOperation='multiply';
    for(const c of clouds){ const p=project(c.gx,c.gy), sp=c.spr;
      const R=c.r*TW*0.5*sc, k=R/CLOUD_RES;
      ctx.save(); ctx.translate(p.x+14*sc, p.y+9*sc); ctx.scale(1,TH/TW*1.35);
      ctx.globalAlpha=Math.min(1,(0.95+0.5*c.rain)*shl)*cloudGround(c);
      ctx.drawImage(sp.shadow,-sp.ox*k,-sp.oy*k,sp.W*k,sp.H*k);
      ctx.restore(); }
    ctx.restore();
  }
  // 2) Niederschlag unter den Wolken: Regen (mit Spritzern am Boden) oder Schnee
  const snowy=ENV.snow>0.5;
  for(const c of clouds){ const wet=c.rain*cloudGround(c); if(wet<0.05)continue;
    const p=project(c.gx,c.gy); const w=c.r*TW*0.42*sc, lift=cloudLift(c), top=p.y-(lift-10)*sc, span=(lift+12)*sc, dens=span/(92*sc);   // Regen fällt die ganze Höhe herab
    if(snowy){                                                     // Schneeflocken: langsam, taumelnd
      const count=Math.round(Math.max(14,w/2.2)*dens);
      ctx.fillStyle='rgba(250,252,255,'+(0.85*wet).toFixed(3)+')';
      for(let i=0;i<count;i++){
        const fx=p.x-w+((i*0.618+c.seed)%1)*2*w + Math.sin(animT*1.3+i*1.9)*5*sc + ENV.wind*((animT*14+i*7)%span)*0.25;
        const fy=top+((animT*(26+(i%5)*4)*sc + i*37 + c.seed*40) % span);
        const r=(0.8+((i*7)%3)*0.45)*sc;
        ctx.beginPath(); ctx.arc(fx,fy,r,0,7); ctx.fill(); }
      continue;
    }
    const count=Math.round(Math.max(10,w/3)*dens), slant=(1.2+ENV.wind*3.2)*sc;
    ctx.lineWidth=Math.max(1,0.8*sc); ctx.lineCap='round';
    for(let i=0;i<count;i++){
      const fx=p.x - w + (i+0.5)/count*2*w + Math.sin(c.seed+i*1.7)*4*sc;
      const y0=top + ((animT*300 + i*53 + c.seed*60) % span), len=(7+((i*7)%5))*sc;
      const a=(0.24+0.28*(1-fade))*wet*(0.6+0.4*Math.sin(i*2.3+c.seed));
      ctx.strokeStyle='rgba(176,204,230,'+a.toFixed(3)+')';
      ctx.beginPath();ctx.moveTo(fx,y0);ctx.lineTo(fx-slant,y0+len);ctx.stroke();
    }
    // Spritzer/Ringe am Boden unter der Wolke (Wasser: Ringe, Land: kurze Tropfen-Kränze)
    const nS=Math.round(10*wet*Math.min(1.6,sc+0.3));
    ctx.lineWidth=Math.max(0.8,0.7*sc);
    for(let i=0;i<nS;i++){
      const cyc=animT*2.2+i*0.379, n=Math.floor(cyc), t=cyc-n;
      const h1=Math.sin(n*12.9898+i*78.233+c.seed)*43758.5453, h2=Math.sin(n*39.346+i*11.135+c.seed)*24634.6345;
      const u=(h1-Math.floor(h1))*2-1, v=(h2-Math.floor(h2))*2-1;
      if(u*u+v*v>1) continue;
      const sx=p.x+u*w*0.95, sy=p.y+v*w*0.48+6*sc, rr=(1+t*4.5)*sc;
      ctx.strokeStyle='rgba(214,230,244,'+(0.5*(1-t)*wet).toFixed(3)+')';
      ctx.beginPath(); ctx.ellipse(sx,sy,rr,rr*0.45,0,0,7); ctx.stroke();
    }
    ctx.lineCap='butt';
  }
  // 3) Wolkenkörper (Deckkraft folgt dem Zoom), Regenwolken dunkler, Schneewolken heller
  if(fade>0.02){
    for(const c of clouds){ const p=project(c.gx,c.gy), sp=c.spr;
      const R=c.r*TW*0.5*sc, k=R/CLOUD_RES, cy=p.y-cloudLift(c)*sc;
      const x=p.x-sp.ox*k, y=cy-sp.oy*k, w=sp.W*k, h=sp.H*k;
      const a=0.96*fade*cloudVis(c), dk=c.rain*(snowy?0.45:1);
      if(dk<0.98){ ctx.globalAlpha=a*(1-dk); ctx.drawImage(sp.light,x,y,w,h); }
      if(dk>0.02){ ctx.globalAlpha=a*dk; ctx.drawImage(sp.dark,x,y,w,h); }
    }
    ctx.globalAlpha=1;
  }
  // 4) Blitz: gezackter Strahl von der Wolke zum Boden, mit Verästelung und Glühen
  const b=ENV.bolt;
  if(b && b.c){ const c=b.c, p=project(c.gx+b.ox*c.r*0.5, c.gy+b.oy*c.r*0.5);
    const x0=p.x+(Math.sin(b.seed)*10)*sc, y0=p.y-(cloudLift(c)-12)*sc, x1=p.x, y1=p.y+4*sc;
    const flick=(b.t<0.08||(b.t>0.14&&b.t<0.22))?1:0.35;
    let rs=b.seed; const rnd=()=>{rs=(rs*16807+11)%2147483647; return (rs%10000)/10000;};
    const pts=[[x0,y0]], N=14;
    for(let i=1;i<N;i++){ const t=i/N; pts.push([x0+(x1-x0)*t+(rnd()-0.5)*16*sc, y0+(y1-y0)*t]); }
    pts.push([x1,y1]);
    ctx.save(); ctx.lineJoin='round'; ctx.lineCap='round';
    ctx.shadowColor='rgba(190,210,255,0.95)'; ctx.shadowBlur=14*sc;
    for(const [lw,col] of [[4.2,'rgba(170,190,255,'+(0.45*flick)+')'],[1.6,'rgba(255,255,255,'+flick+')']]){
      ctx.lineWidth=lw*Math.max(0.6,sc); ctx.strokeStyle=col;
      ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]); for(const q of pts) ctx.lineTo(q[0],q[1]); ctx.stroke();
      const k=3+(b.seed%3|0), q=pts[k];                           // Seitenast
      ctx.beginPath(); ctx.moveTo(q[0],q[1]); let bx=q[0],by=q[1];
      for(let j=0;j<3;j++){ bx+=(6+rnd()*6)*sc*(b.seed%2?1:-1); by+=(8+rnd()*5)*sc; ctx.lineTo(bx,by); }
      ctx.stroke(); }
    // Einschlag-Glühen
    const g=ctx.createRadialGradient(x1,y1,0,x1,y1,22*sc); g.addColorStop(0,'rgba(220,230,255,'+(0.55*flick)+')'); g.addColorStop(1,'rgba(220,230,255,0)');
    ctx.shadowBlur=0; ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x1,y1,22*sc,0,7); ctx.fill();
    ctx.restore();
  }
}
// Pfütze auf Straßen/Plätzen bei Nässe: spiegelt den Himmel, Regentropfen-Ringe darin
function drawPuddle(x,y){
  if(ENV.wet<0.06) return;
  const h=((x*73856093)^(y*19349663))>>>0; if(h%3) return;
  const s=cam.scale, p=project(x+0.5,y+0.5), a=Math.min(1,ENV.wet*1.4);
  const ox=((h>>3)%9-4)*0.7*s, oy=((h>>7)%5-2)*0.5*s, rw=(4+(h>>11)%4)*s*(0.5+0.5*a), rh=rw*0.42;
  const sky = ENV.daylight>0.4 ? '170,188,206' : '70,82,110';
  const g=ctx.createLinearGradient(p.x+ox-rw,p.y+oy-rh,p.x+ox+rw,p.y+oy+rh);
  g.addColorStop(0,'rgba('+sky+','+(0.75*a).toFixed(3)+')'); g.addColorStop(1,'rgba(90,104,120,'+(0.65*a).toFixed(3)+')');
  ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(p.x+ox,p.y+oy,rw,rh,0,0,7); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,'+(0.35*a*ENV.daylight).toFixed(3)+')';   // Glanzlicht
  ctx.beginPath(); ctx.ellipse(p.x+ox-rw*0.35,p.y+oy-rh*0.3,rw*0.35,rh*0.22,0,0,7); ctx.fill();
  if(ENV.rainAmt>0.15 && ENV.snow<0.5){ const t=(animT*1.7+(h%97)/97)%1;
    ctx.strokeStyle='rgba(230,240,250,'+(0.6*(1-t)*ENV.rainAmt).toFixed(3)+')'; ctx.lineWidth=Math.max(0.7,0.6*s);
    ctx.beginPath(); ctx.ellipse(p.x+ox+((h>>5)%5-2)*s,p.y+oy,(0.6+t*3)*s,(0.6+t*3)*0.42*s,0,0,7); ctx.stroke(); }
}
