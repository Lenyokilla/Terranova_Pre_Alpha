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
      gr.addColorStop(0,'rgba(26,32,44,0.20)'); gr.addColorStop(1,'rgba(26,32,44,0)');
      g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
    return cv;
  }
  c.spr={light:body(false), dark:body(true), shadow:shadow(), W, H, ox, oy};
}
function initClouds(){clouds.length=0; const n=3+(Math.random()*2|0);
  for(let i=0;i<n;i++) clouds.push(makeCloud(true));}
function updateClouds(dt){
  for(const c of clouds){
    c.gx+=c.speed*dt; c.gy+=c.drift*dt;
    c.toggle-=dt; if(c.toggle<=0){c.raining=Math.random()<0.4; c.toggle=5+Math.random()*9;}
    const tgt=c.raining?1:0; c.rain+=(tgt-c.rain)*Math.min(1,dt*0.6);   // weich zu/von Regenwolke überblenden
    if(c.gx>GRID+6 || c.gy>GRID+6){const n=makeCloud(false); Object.assign(c,n);}  // recyceln (neue Form)
  }
}
// Sichtbarkeit der Wolken: voll beim Rauszoomen, erst spät beim Reinzoomen ausblenden
function cloudFade(){return Math.max(0,Math.min(1,(1.5-cam.scale)/(1.5-1.05)));}
function drawWeather(){
  const fade=cloudFade();
  for(const c of clouds) if(!c.spr||!c.lobes) { if(!c.lobes) c.lobes=cloudLobes(); if(c.rain==null) c.rain=c.raining?1:0; buildCloudSprites(c); }
  // 1) Wolkenschatten auf dem Boden — immer sichtbar (unabhängig vom Zoom), plattgedrückt (iso)
  for(const c of clouds){ const p=project(c.gx,c.gy), sp=c.spr;
    const R=c.r*TW*0.5*cam.scale, k=R/CLOUD_RES;
    ctx.save();
    ctx.translate(p.x+14*cam.scale, p.y+9*cam.scale); ctx.scale(1,TH/TW*1.35);
    ctx.globalAlpha=0.9+0.4*c.rain;
    ctx.drawImage(sp.shadow,-sp.ox*k,-sp.oy*k,sp.W*k,sp.H*k);
    ctx.restore();
  }
  // 2) Regen unter regnenden Wolken: schräge Streifen mit Verlauf, dichter bei Regenwolken
  for(const c of clouds){ if(c.rain<0.05)continue;
    const p=project(c.gx,c.gy); const w=c.r*TW*0.42*cam.scale;
    const top=p.y-70*cam.scale, span=72*cam.scale+20*cam.scale;
    const count=Math.max(8,Math.round(w/3.5));
    ctx.lineWidth=Math.max(1,0.8*cam.scale); ctx.lineCap='round';
    for(let i=0;i<count;i++){
      const fx=p.x - w + (i+0.5)/count*2*w + Math.sin(c.seed+i*1.7)*4*cam.scale;
      const y0=top + ((animT*300 + i*53 + c.seed*60) % span), len=(7+((i*7)%5))*cam.scale;
      const a=(0.22+0.28*(1-fade))*c.rain*(0.6+0.4*Math.sin(i*2.3+c.seed));
      ctx.strokeStyle='rgba(170,200,228,'+a.toFixed(3)+')';
      ctx.beginPath();ctx.moveTo(fx,y0);ctx.lineTo(fx-2.6*cam.scale,y0+len);ctx.stroke();
    }
    ctx.lineCap='butt';
  }
  // 3) Wolkenkörper (Deckkraft folgt dem Zoom), Regenwolken dunkler
  if(fade>0.02){
    for(const c of clouds){ const p=project(c.gx,c.gy), sp=c.spr;
      const R=c.r*TW*0.5*cam.scale, k=R/CLOUD_RES, cy=p.y-80*cam.scale;
      const x=p.x-sp.ox*k, y=cy-sp.oy*k, w=sp.W*k, h=sp.H*k;
      const a=0.92*fade;
      if(c.rain<0.98){ ctx.globalAlpha=a*(1-c.rain); ctx.drawImage(sp.light,x,y,w,h); }
      if(c.rain>0.02){ ctx.globalAlpha=a*c.rain; ctx.drawImage(sp.dark,x,y,w,h); }
    }
    ctx.globalAlpha=1;
  }
}
