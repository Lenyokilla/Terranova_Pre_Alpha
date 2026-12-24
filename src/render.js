/* TERRA · render.js */
// ---- Rendering ----
// ---- Antike Pflasterstraße (Caesar-III-Stil) ----
// Vorgerenderte Kachel-Sprites je Nachbar-Maske (wo grenzt Straße an?) und Steinmuster-Variante:
// unregelmäßige Basaltplatten mit Licht-/Schattenkante, Fahrspuren in Laufrichtung, Bordsteine NUR an
// Außenkanten (Straßen verschmelzen nahtlos), Gras in den Randfugen, Schnee im Winter.
const ROAD_M=0.2;            // freier Streifen links und rechts der Straße (Feldbreiten): Straße = 60 % des Feldes
const RoadSprites=(function(){
  let RS=3; const PAD=4, W=TW+PAD*2, H=TH+PAD*2, cache=new Map();
  function rnd(seed){ let v=(seed*7919+1013)%2147483647; if(v<=0)v+=2147483646; return ()=>{ v=(v*16807)%2147483647; return v/2147483647; }; }
  // Diamant-Ecken im Sprite (Welt-px): oben, rechts, unten, links
  const T={x:W/2,y:PAD}, R={x:W/2+TW/2,y:PAD+TH/2}, B={x:W/2,y:PAD+TH}, L={x:W/2-TW/2,y:PAD+TH/2};
  const P=(u,v)=>{ const a=lerp(T,R,u), b=lerp(L,B,u); return lerp(a,b,v); };   // u: entlang +x, v: entlang +y
  // Maske: 1=NO(y-1) 2=SO(x+1) 4=SW(y+1) 8=NW(x-1); 16/32/64/128 = Ecke N/O/S/W ausgefüllt (breite Straßen, Plätze)
  function build(mask,variant,snow){
    const c=document.createElement('canvas'); c.width=W*RS; c.height=H*RS; const g=c.getContext('2d'); g.scale(RS,RS); g.lineJoin='round';
    const r=rnd(variant*101+(mask&15)*7+3), M=ROAD_M, D=[0,M,1-M,1];
    const fill=[[mask&16,mask&1,mask&32],[mask&8,1,mask&2],[mask&128,mask&4,mask&64]], on=(a,b)=>a>=0&&b>=0&&a<3&&b<3&&!!fill[b][a];   // fill[v][u]
    const poly=(pts)=>{ g.beginPath(); g.moveTo(pts[0].x,pts[0].y); for(let i=1;i<pts.length;i++) g.lineTo(pts[i].x,pts[i].y); g.closePath(); };
    const line=(p,q)=>{ g.beginPath(); g.moveTo(p.x,p.y); g.lineTo(q.x,q.y); g.stroke(); };
    // freie Außenkanten [Anfang, Ende, nach innen (du,dv)]
    const edges=[]; for(let b=0;b<3;b++)for(let a=0;a<3;a++){ if(!on(a,b)) continue; const u0=D[a],u1=D[a+1],v0=D[b],v1=D[b+1];
      if(b>0&&!on(a,b-1)) edges.push([[u0,v0],[u1,v0],[0,1]]); if(b<2&&!on(a,b+1)) edges.push([[u0,v1],[u1,v1],[0,-1]]);
      if(a>0&&!on(a-1,b)) edges.push([[u0,v0],[u0,v1],[1,0]]); if(a<2&&!on(a+1,b)) edges.push([[u1,v0],[u1,v1],[-1,0]]); }
    // ausgetretener, sandiger Rand
    for(const [w,al] of [[6.5,.16],[4.2,.24],[2.4,.34]]){ g.strokeStyle='rgba(150,124,82,'+al+')'; g.lineWidth=w; for(const [A,C] of edges) line(P(...A),P(...C)); }
    // Fugen-/Kiesbett
    g.fillStyle=g.strokeStyle='#7d7262'; g.lineWidth=0.3; for(let b=0;b<3;b++)for(let a=0;a<3;a++) if(on(a,b)){ poly([P(D[a],D[b]),P(D[a+1],D[b]),P(D[a+1],D[b+1]),P(D[a],D[b+1])]); g.fill(); g.stroke(); }
    // Platten: 5×5-Raster, dessen Linien auf den Straßenrändern liegen; innen verzerrt, jeder Stein eingerückt -> sichtbare Fugen
    const n=5, w3=(1-2*M)/3, N=[0,M,M+w3,M+2*w3,1-M,1], reg=[0,1,1,1,2], node=[];
    for(let j=0;j<=n;j++){ node[j]=[]; for(let i=0;i<=n;i++){ let u=N[i], v=N[j]; if(i===2||i===3) u+=(r()-0.5)*0.075; if(j===2||j===3) v+=(r()-0.5)*0.075; node[j][i]=[u,v]; } }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const q=[node[j][i],node[j][i+1],node[j+1][i+1],node[j+1][i]].map(([u,v])=>P(u,v)), t=0.80+r()*0.32, warm=r()<0.3, wear=r(), wx=r(), wy=r();
      if(!on(reg[i],reg[j])) continue;
      const cx=(q[0].x+q[1].x+q[2].x+q[3].x)/4, cy=(q[0].y+q[1].y+q[2].y+q[3].y)/4;
      const ins=q.map(p=>({x:cx+(p.x-cx)*0.86, y:cy+(p.y-cy)*0.82}));
      const base=[(warm?150:138)*t,(warm?138:134)*t,(warm?118:122)*t];
      g.fillStyle='rgb('+(base[0]|0)+','+(base[1]|0)+','+(base[2]|0)+')'; poly(ins); g.fill();
      g.strokeStyle='rgba(255,250,235,.28)'; g.lineWidth=0.55;                        // Lichtkante oben links
      g.beginPath(); g.moveTo(ins[3].x,ins[3].y); g.lineTo(ins[0].x,ins[0].y); g.lineTo(ins[1].x,ins[1].y); g.stroke();
      g.strokeStyle='rgba(30,24,16,.38)';                                              // Schattenkante unten rechts
      g.beginPath(); g.moveTo(ins[1].x,ins[1].y); g.lineTo(ins[2].x,ins[2].y); g.lineTo(ins[3].x,ins[3].y); g.stroke();
      if(wear<0.35){ g.fillStyle='rgba(40,32,22,.18)'; g.beginPath(); g.ellipse(cx+(wx-0.5)*2.4,cy+(wy-0.5)*1.2,1.3,0.65,0,0,7); g.fill(); }   // Fleck/Abnutzung
    }
    // Fahrspuren in Laufrichtung (Wagenrillen)
    g.strokeStyle='rgba(40,32,22,.17)'; g.lineWidth=0.9; const ax=mask&10, ay=mask&5;
    if(ax||!ay) for(const v of [0.41,0.59]) line(P(mask&8?0:M,v),P(mask&2?1:1-M,v));
    if(ay) for(const u of [0.41,0.59]) line(P(u,mask&1?0:M),P(u,mask&4?1:1-M));
    // Bordsteine und Gras an den freien Kanten
    const K=0.045; for(const [A,C,[du,dv]] of edges){ const p=P(...A), q=P(...C), pi=P(A[0]+du*K,A[1]+dv*K), qi=P(C[0]+du*K,C[1]+dv*K), len=Math.abs(C[0]-A[0])+Math.abs(C[1]-A[1]), nS=Math.max(1,Math.round(len*7));
      if(du<0||dv<0){ g.strokeStyle='rgba(58,46,28,.55)'; g.lineWidth=1.1; line({x:p.x,y:p.y+0.45},{x:q.x,y:q.y+0.45}); }       // vordere Kanten: kleine Stufe
      g.fillStyle='#bdb29a'; poly([p,q,qi,pi]); g.fill();
      g.strokeStyle='rgba(60,50,36,.45)'; g.lineWidth=0.45; for(let k=1;k<nS;k++) line(lerp(p,q,k/nS),lerp(pi,qi,k/nS));      // Stoßfugen
      g.strokeStyle='rgba(255,250,235,.38)'; line(pi,qi); g.strokeStyle='rgba(40,30,18,.32)'; g.lineWidth=0.6; line(p,q);
      for(let k=0;k<Math.round(len*7);k++){ const o=lerp(p,q,r()); o.y+=(du>0||dv>0?-0.2:0.9);                                  // Grasbüschel am Rand
        g.strokeStyle=r()<0.5?'rgba(84,116,48,.85)':'rgba(110,140,62,.85)'; g.lineWidth=0.5;
        for(let t=0;t<3;t++) line({x:o.x+(t-1)*0.6,y:o.y},{x:o.x+(t-1)*1.0+(r()-0.5),y:o.y-1.3-r()*1.1}); } }
    if(snow>0){ g.globalCompositeOperation='source-atop'; g.fillStyle='rgba(236,240,244,'+(0.55*snow/4).toFixed(2)+')'; poly([T,R,B,L]); g.fill();
      g.fillStyle='rgba(250,252,255,'+(0.5*snow/4).toFixed(2)+')'; for(let k=0;k<30;k++){ const p=P(r(),r()); g.beginPath(); g.ellipse(p.x,p.y,1.5+r()*2,0.8+r(),0,0,7); g.fill(); } }
    return c;
  }
  function get(mask,variant,snow){ const rs=spriteRS(), k=mask+'|'+variant+'|'+snow+'@'+rs; let c=cache.get(k);
    if(c){ cache.delete(k); cache.set(k,c); return c; }
    while(cache.size>=(rs>6?40:rs>3?80:240)) cache.delete(cache.keys().next().value);          // am längsten nicht benutzte zuerst
    RS=rs; c=build(mask,variant,snow); cache.set(k,c); return c; }
  return {get, W, H, PAD};
})();
function roadNbr(x,y){ if(!inBounds(x,y))return false; const t=grid[y][x].type; return t==='road'||t==='roadblock'||t==='gate'; }
// Gebäude, zu dem ein Pfad führen soll (bei großen Bauten nur jedes zweite Feld)
function doorAt(x,y){ if(!inBounds(x,y)) return false; const t=grid[y][x].type, d=BUILD[t]; if(t==='empty'||t==='ruin'||t==='arch'||t==='wall'||t==='tower'||t==='aqueduct'||t==='garden'||!d||d.util) return false; return !(d.foot||t==='warehouse')||(x+y)%2===0; }
function drawRoad(x,y,g){
  const s=cam.scale;
  const n=roadNbr(x,y-1), e=roadNbr(x+1,y), so=roadNbr(x,y+1), w=roadNbr(x-1,y);
  const mask=(n?1:0)|(e?2:0)|(so?4:0)|(w?8:0)|(n&&w&&roadNbr(x-1,y-1)?16:0)|(n&&e&&roadNbr(x+1,y-1)?32:0)|(so&&e&&roadNbr(x+1,y+1)?64:0)|(so&&w&&roadNbr(x-1,y+1)?128:0);
  const win=(typeof winterAmount==='function')?winterAmount(tickCount):0;
  // Trampelpfade zu angrenzenden Gebäuden (überbrücken den Grasstreifen)
  if(!SILH&&s>0.35){ const P=(u,v)=>({x:g.tt.x+((u-v)*TW/2)*s,y:g.tt.y+((u+v)*TH/2)*s}), a=0.39, b=0.61, m=ROAD_M+0.02; let any=false; ctx.beginPath();
    const stub=(p,q,c,d)=>{ any=true; [p,q,c,d].forEach((o,i)=>i?ctx.lineTo(o.x,o.y):ctx.moveTo(o.x,o.y)); ctx.closePath(); };
    if(!n&&doorAt(x,y-1)) stub(P(a-0.03,-0.1),P(b+0.03,-0.1),P(b,m),P(a,m)); if(!e&&doorAt(x+1,y)) stub(P(1.1,a-0.03),P(1.1,b+0.03),P(1-m,b),P(1-m,a));
    if(!so&&doorAt(x,y+1)) stub(P(a-0.03,1.1),P(b+0.03,1.1),P(b,1-m),P(a,1-m)); if(!w&&doorAt(x-1,y)) stub(P(-0.1,a-0.03),P(-0.1,b+0.03),P(m,b),P(m,a));
    if(any){ ctx.fillStyle=ctx.strokeStyle=win>0?seasonMix('#b9a274','#e2e7ee',0.6*win):'#b9a274'; ctx.lineJoin='round'; ctx.lineWidth=1.6*s; ctx.globalAlpha=0.85; ctx.stroke(); ctx.fill(); ctx.globalAlpha=1; ctx.lineJoin='miter'; } }
  const sp=RoadSprites.get(mask,((x*7+y*13)%4+4)%4,Math.round(win*4));
  ctx.drawImage(sp, g.tt.x-(RoadSprites.W/2)*s, g.tt.y-RoadSprites.PAD*s, RoadSprites.W*s, RoadSprites.H*s);
  if(ENV.wet>0.06) drawPuddle(x,y);
}
// ---- Brücke: Steindeck über Wasser ---------------------------------------
// Eine Brücke ist eine Straße (type='road') auf einer Wasserkachel. Sie wird
// im Boden-Pass gezeichnet (Läufer kommen tiefensortiert im Objekt-Pass darüber).
// Das Deck füllt die ganze Raute -> benachbarte Brückenfelder schließen lückenlos
// an. Geländer kommen auf die Seitenkanten quer zur Reiserichtung (aus den
// Nachbar-Straßen abgeleitet), sonst auf die vorderen Kanten.
function bridgeNbr(x,y){ return inBounds(x,y) && (grid[y][x].type==='road'||grid[y][x].type==='roadblock'); }
function drawParapet(p1,p2,s){
  const ph=5*s;
  const a={x:p1.x,y:p1.y-ph}, b={x:p2.x,y:p2.y-ph};
  ctx.fillStyle='#b6a884'; poly([p1,p2,b,a]);                                   // Brüstungs-Wand
  ctx.fillStyle='#e6dcc1'; poly([a,b,{x:b.x,y:b.y-1.5*s},{x:a.x,y:a.y-1.5*s}]); // helle Oberkante
  ctx.fillStyle='#9c8d68';                                                       // Pfosten
  for(const t of [0,0.5,1]){const px=lerp(p1,p2,t).x, py=lerp(p1,p2,t).y;
    ctx.fillRect(px-1.1*s,py-ph-1*s,2.2*s,ph+2.2*s);}
}
function drawBridge(x,y,wg){
  const s=cam.scale, lift=6*s;
  { const bx=bridgeNbr(x-1,y)||bridgeNbr(x+1,y), by=bridgeNbr(x,y-1)||bridgeNbr(x,y+1), m=ROAD_M-0.05, {tt,rt,bt,lt}=wg;    // Deck etwas breiter als die Straße
    if(bx&&!by) wg={...wg,tt:lerp(tt,lt,m),lt:lerp(lt,tt,m),rt:lerp(rt,bt,m),bt:lerp(bt,rt,m)};
    else if(by&&!bx) wg={...wg,tt:lerp(tt,rt,m),rt:lerp(rt,tt,m),lt:lerp(lt,bt,m),bt:lerp(bt,lt,m)}; }
  const T={x:wg.tt.x,y:wg.tt.y-lift},R={x:wg.rt.x,y:wg.rt.y-lift},
        B={x:wg.bt.x,y:wg.bt.y-lift},L={x:wg.lt.x,y:wg.lt.y-lift};
  // weicher Schatten auf dem Wasser unter dem Deck
  ctx.fillStyle='rgba(10,28,42,.20)';
  ctx.beginPath();ctx.ellipse(wg.cx,wg.cy+3*s,TW*0.30*s,TH*0.30*s,0,0,7);ctx.fill();
  // Deck-Dicke (vordere Flanken)
  ctx.fillStyle='#6f5c3e'; poly([wg.lt,wg.bt,B,L]);   // SW-Flanke
  ctx.fillStyle='#5d4c32'; poly([wg.bt,wg.rt,R,B]);   // SE-Flanke
  // Deck-Oberfläche (Steinplatten)
  ctx.fillStyle='#c7bb9d'; poly([T,R,B,L]);
  ctx.strokeStyle='rgba(92,78,52,.45)';ctx.lineWidth=Math.max(1,0.9*s);         // Plattenfugen
  for(let k=1;k<3;k++){const u=k/3;
    ctx.beginPath();ctx.moveTo(lerp(T,R,u).x,lerp(T,R,u).y);ctx.lineTo(lerp(L,B,u).x,lerp(L,B,u).y);ctx.stroke();
    ctx.beginPath();ctx.moveTo(lerp(T,L,u).x,lerp(T,L,u).y);ctx.lineTo(lerp(R,B,u).x,lerp(R,B,u).y);ctx.stroke();}
  // Geländer abhängig von der Reiserichtung
  const ax=bridgeNbr(x-1,y)||bridgeNbr(x+1,y), ay=bridgeNbr(x,y-1)||bridgeNbr(x,y+1);
  let rails;
  if(ax&&!ay) rails=[[T,R],[L,B]];        // Reise entlang x -> Geländer NE & SW
  else if(ay&&!ax) rails=[[L,T],[R,B]];   // Reise entlang y -> Geländer NW & SE
  else rails=[[L,B],[B,R]];               // mehrdeutig/Einzelfeld -> vordere Kanten
  for(const [p,q] of rails) drawParapet(p,q,s);
}
// Brücke (nur das Deck) auf bereits gezeichnetem Wasser — für den Objekt-Pass.
// Geometrie wie eine flache Raute (elev 0); drawBridge hebt das Deck darüber an.
function drawBridgeAt(gx,gy){
  const t=project(gx,gy),r=project(gx+1,gy),b=project(gx+1,gy+1),l=project(gx,gy+1);
  drawBridge(gx,gy,{tt:t,rt:r,bt:b,lt:l, cx:(t.x+b.x)/2, cy:(t.y+b.y)/2});
}
// Boden-Pass: Terrain, Straßen, flache Deko (keine Gebäude)
// Jahreszeitliche Bodenfärbung: Gras/Wiese/Feld/Wald-Boden driften über das Jahr,
// im Winter legt sich Schnee über ALLE Böden (Stärke aus winterAmount).
const SEASON_GRASS_TGT=['#8fb84a','#7aa63c','#b0862f','#93a84e'];  // Frühling, Sommer, Herbst (kräftiger Ocker), Winter (vor Schnee)
const SEASON_GRASS_STR=[0.28,0.22,0.46,0.30];                       // Herbst mischt stärker -> deutlich golden
function seasonGroundCol(base, terr){
  if(typeof seasonLerpCol!=='function') return base;
  if(terr==='water'||terr==='mountain') return base;
  let col=base;
  if(terr==='grass'||terr==='meadow'||terr==='field'||terr==='forest'||terr==='hill'){
    // Mischstärke über die Saisongrenze hinweg mitführen (gleiche Überblendung wie die Farbe)
    const ph=seasonPhase(tickCount), i=Math.floor(ph)%4, j=(i+1)%4;
    let f=ph-Math.floor(ph); f=f<0.7?0:(f-0.7)/0.3;
    const str=SEASON_GRASS_STR[i]+(SEASON_GRASS_STR[j]-SEASON_GRASS_STR[i])*f;
    col=seasonMix(base, seasonLerpCol(SEASON_GRASS_TGT,tickCount), str);
  }
  const win=winterAmount(tickCount);
  if(win>0) col=seasonMix(col, '#e8edf2', 0.70*win);                // Schneedecke
  return col;
}
// ============================================================
//  BODEN-TEXTUR (Caesar-III-Look)
//  Statt jede Kachel einfarbig zu füllen, wird der flache Boden der ganzen Karte als EIN
//  Farbfeld vorberechnet: Geländearten gehen weich und unregelmäßig ineinander über
//  (verrauschte Grenzen), großflächige Hell/Dunkel- und Trocken/Grün-Flecken brechen die
//  Fläche auf, Ufer bekommen einen Sandsaum. Darüber liegt ein feines Korn-Muster
//  (Grashalme, Krümel), das mit der Karte mitwandert. Kein sichtbares Raster mehr.
//  Neu berechnet nur, wenn sich Gelände oder Jahreszeit-Farben ändern.
// ============================================================
const GroundTex=(function(){
  let R=0.5;                                   // Auflösung des Farbfelds (Pixel je Welt-px); wird weich hochskaliert
  let cvTex=null, sig='', lastBuild=0, grain=null, grainPat=null;
  const SAND='#b8a77a', MTN_FOOT='#8f8676';
  const WSHAL=[86,148,164], WDEEP=[58,116,146], WFOAM=[222,232,226];   // Flach-/Tiefwasser, Schaum
  function hx(c){const n=parseInt(c.slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255];}
  function h2(x,y){let h=(x*374761393+y*668265263)|0; h=(h^(h>>>13))*1274126177|0; return ((h^(h>>>16))>>>0)/4294967296;}
  function vn(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const a=h2(ix,iy),b=h2(ix+1,iy),c=h2(ix,iy+1),d=h2(ix+1,iy+1);
    return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy;}
  function fbm(x,y){return vn(x,y)*0.55+vn(x*2.1+7.3,y*2.1+1.7)*0.30+vn(x*4.3+3.1,y*4.3+9.2)*0.15;}
  function terrCol(terr){
    if(terr==='water') return seasonGroundCol(SAND,'sand');          // Sandsaum unter dem Wasserrand
    if(terr==='mountain') return MTN_FOOT;
    const td=TERR[terr]||TERR.grass; let c=td.top[0];
    c=seasonGroundCol(c,terr);
    if(terr==='forest') c=seasonMix(c,'#3f5a2a',0.22);                // Waldboden etwas dunkler
    return c;
  }
  function terrHash(){let h=GRID; for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){const t=grid[y][x].terr; h=(h*31+t.charCodeAt(0)+t.length*7+t.charCodeAt(1)*3)|0;} return h;}
  function makeGrain(){
    const N=256, c=document.createElement('canvas'); c.width=c.height=N; const g=c.getContext('2d');
    let sd=7; const r=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
    const wrap=(f)=>{for(const ox of [-N,0,N])for(const oy of [-N,0,N])f(ox,oy);};
    for(let i=0;i<40;i++){const x=r()*N,y=r()*N,rad=6+r()*14,dk=r()<0.5;      // weiche Flecken
      wrap((ox,oy)=>{g.fillStyle=dk?'rgba(40,46,20,.05)':'rgba(255,246,210,.05)';g.beginPath();g.ellipse(x+ox,y+oy,rad,rad*0.6,0,0,7);g.fill();});}
    for(let i=0;i<900;i++){const x=r()*N,y=r()*N,k=r();                        // Halme, Krümel, Glanzpunkte
      wrap((ox,oy)=>{ if(k<0.45){ g.strokeStyle='rgba(44,62,22,.30)'; g.lineWidth=0.8; g.beginPath(); g.moveTo(x+ox,y+oy); g.lineTo(x+ox+(r()-0.5)*1.6,y+oy-1.8-r()*1.6); g.stroke(); }
        else if(k<0.75){ g.fillStyle='rgba(50,40,24,.26)'; g.fillRect(x+ox,y+oy,1,1); }
        else { g.fillStyle='rgba(255,250,225,.22)'; g.fillRect(x+ox,y+oy,1,1); } });}
    return c;
  }
  // Statischer Teil (teuer, nur bei neuer Karte): je Pixel Kachel-Index, Mischgewichte, Flecken, Helligkeit.
  // Kompakt als Uint8 gespeichert (~7 Byte/Pixel). Der Farb-Teil (Jahreszeit) läuft danach nur noch über diese Tabellen.
  let ST=null;
  function buildStatic(){
    R=GRID>56?0.4:0.5;                             // riesige Karte: etwas gröber, sonst ruckelt der Farbwechsel der Jahreszeiten
    const W=Math.ceil(GRID*TW*R), H=Math.ceil(GRID*TH*R), n=W*H;
    const I=new Uint8Array(n), J=new Uint8Array(n), FX=new Uint8Array(n), FY=new Uint8Array(n), WD=new Uint8Array(n), WL=new Uint8Array(n), BR=new Uint8Array(n);
    const WA=new Uint8Array(n), SH=new Uint8Array(n).fill(128), HT=new Float32Array(n);
    const isW=(x,y)=>{x=x<0?0:x>G1?G1:x; y=y<0?0:y>G1?G1:y; return grid[y][x].terr==='water'?1:0;};
    const isH=(x,y)=>{x=x<0?0:x>G1?G1:x; y=y<0?0:y>G1?G1:y; return grid[y][x].terr==='hill'?1:0;};
    const smooth=f=>f*f*(3-2*f);
    const wx0=-GRID*TW/2, hw=TW/2, hh=TH/2, G1=GRID-1;
    const sharp=f=>{f=(f-0.5)*1.7+0.5; f=f<0?0:f>1?1:f; return f*f*(3-2*f);};
    for(let py=0;py<H;py++){ const wy=(py+0.5)/R;
      for(let px=0;px<W;px++){ const wx=(px+0.5)/R+wx0, p=py*W+px;
        const gx=(wx/hw+wy/hh)/2, gy=(wy/hh-wx/hw)/2;
        if(gx<0||gy<0||gx>GRID||gy>GRID){ I[p]=255; continue; }
        const u=gx-0.5+(fbm(gx*1.1,gy*1.1)-0.5)*0.9, v=gy-0.5+(fbm(gx*1.1+31,gy*1.1+17)-0.5)*0.9;   // verrauschte Grenzen
        const i0=Math.floor(u), j0=Math.floor(v);
        I[p]=Math.min(G1,Math.max(-1,i0))+1; J[p]=Math.min(G1,Math.max(-1,j0))+1;               // +1: -1 passt in Uint8
        FX[p]=Math.round(sharp(u-i0)*255); FY[p]=Math.round(sharp(v-j0)*255);
        const m=fbm(gx*0.32+50,gy*0.32+80);
        WD[p]=Math.round(Math.max(0,(m-0.56)*0.8)*255); WL[p]=Math.round(Math.max(0,(0.44-m)*0.55)*255);
        BR[p]=Math.max(0,Math.min(255,Math.round(128+((fbm(gx*0.55+9,gy*0.55+3)-0.5)*0.09+(vn(gx*3.1,gy*3.1)-0.5)*0.05)*1000)));
        // Wasser: weiche, leicht verrauschte Küstenlinie (geringere Auslenkung als Gelände -> Uferkacheln bleiben Land)
        { const uw=gx-0.5+(fbm(gx*1.6+5,gy*1.6+2)-0.5)*0.5, vw=gy-0.5+(fbm(gx*1.6+12,gy*1.6+40)-0.5)*0.5;
          const a0=Math.floor(uw), b0=Math.floor(vw), fu=smooth(uw-a0), fv=smooth(vw-b0);
          const w=(isW(a0,b0)*(1-fu)+isW(a0+1,b0)*fu)*(1-fv)+(isW(a0,b0+1)*(1-fu)+isW(a0+1,b0+1)*fu)*fv;
          WA[p]=Math.round(w*255); }
        // Relief: Hügel als sanfte Kuppen + leichtes Gelände-Wellen überall
        { const hu=gx-0.5+(fbm(gx*1.1,gy*1.1)-0.5)*0.7, hv=gy-0.5+(fbm(gx*1.1+31,gy*1.1+17)-0.5)*0.7;
          const a0=Math.floor(hu), b0=Math.floor(hv), fu=smooth(hu-a0), fv=smooth(hv-b0);
          const h=(isH(a0,b0)*(1-fu)+isH(a0+1,b0)*fu)*(1-fv)+(isH(a0,b0+1)*(1-fu)+isH(a0+1,b0+1)*fu)*fv;
          HT[p]=h*(0.85+fbm(gx*0.9+3,gy*0.9+8)*0.5)+(fbm(gx*0.7+70,gy*0.7+20)-0.5)*0.35; }
      } }
    // Schattierung aus dem Höhengefälle: Licht von oben links (Hänge nach links oben hell, nach rechts unten dunkel)
    const K=1.8/R;
    for(let py=1;py<H-1;py++)for(let px=1;px<W-1;px++){ const p=py*W+px; if(I[p]===255)continue;
      const dx=(HT[p+1]-HT[p-1])*0.5, dy=(HT[p+W]-HT[p-W])*0.5;
      SH[p]=Math.max(0,Math.min(255,Math.round(128+(dx*0.55+dy*1.0)*K*128))); }
    ST={W,H,I,J,FX,FY,WD,WL,BR,WA,SH};
  }
  function build(){
    const {W,H,I,J,FX,FY,WD,WL,BR,WA,SH}=ST;
    if(!cvTex){cvTex=document.createElement('canvas');}
    if(cvTex.width!==W||cvTex.height!==H){cvTex.width=W;cvTex.height=H;}
    const g=cvTex.getContext('2d'), img=g.createImageData(W,H), d=img.data;
    const cols={}, tc=new Array(GRID*GRID);
    for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){const t=grid[y][x].terr; if(!cols[t])cols[t]=hx(terrCol(t)); tc[y*GRID+x]=cols[t];}
    const dry=hx(seasonGroundCol('#a99a5a','field')), lush=hx(seasonGroundCol('#6f9440','grass'));
    const G1=GRID-1, n=W*H;
    for(let p=0,o=0;p<n;p++,o+=4){
      if(I[p]===255){ d[o+3]=0; continue; }
      const ri=I[p]-1, rj=J[p]-1;
      const i0=ri<0?0:ri, j0=rj<0?0:rj, i1=ri+1>G1?G1:ri+1, j1=rj+1>G1?G1:rj+1;
      const a=tc[j0*GRID+i0], b=tc[j0*GRID+i1], c=tc[j1*GRID+i0], e=tc[j1*GRID+i1];
      const fx=FX[p]/255, fy=FY[p]/255, wd=WD[p]/255, wl=WL[p]/255, br=1+(BR[p]-128)/1000;
      const sh=1+(SH[p]-128)/128*0.55, w=WA[p]/255;
      // Ufer: nasser Sand kurz vor der Linie, dann Schaumkante, Flachwasser, Tiefwasser
      const wet=w<0.34?0:w<0.5?(w-0.34)/0.16:1, edge=w<0.46?0:w>0.56?0:1-Math.abs(w-0.51)/0.05;
      const water=w<0.47?0:w>0.53?1:(w-0.47)/0.06, deep=w<0.55?0:w>0.9?1:(w-0.55)/0.35;
      for(let k=0;k<3;k++){ const top=a[k]+(b[k]-a[k])*fx, bot=c[k]+(e[k]-c[k])*fx; let v=top+(bot-top)*fy;
        v+=(dry[k]-v)*wd+(lush[k]-v)*wl; v*=br*sh;
        v*=1-0.22*wet;                                                        // nasser, dunklerer Sand
        const wc=WSHAL[k]+(WDEEP[k]-WSHAL[k])*deep; v+= (wc-v)*water;          // Wasser
        v+=(WFOAM[k]-v)*edge*0.55;                                            // helle Schaumkante
        d[o+k]=v; }
      d[o+3]=255;
    }
    g.putImageData(img,0,0);
  }
  function update(){
    const cs=['grass','meadow','field','forest','rock','marble','ironrock','water','hill'].map(t=>t==='water'?seasonGroundCol(SAND,'sand'):seasonGroundCol((TERR[t]||TERR.grass).top[0],t)).join(',');
    const th=terrHash(), s=th+'|'+cs, now=performance.now();
    const terrChanged = !sig || sig.split('|')[0]!==String(th);
    if(terrChanged||!ST) buildStatic();
    if(s!==sig && (terrChanged || now-lastBuild>1500)){ build(); sig=s; lastBuild=now; }
  }
  function draw(){
    try{ update(); }catch(e){ return false; }
    if(!cvTex) return false;
    const s=cam.scale, x=cam.x-GRID*TW/2*s, y=cam.y;
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(cvTex, x, y, GRID*TW*s, GRID*TH*s);
    // feines Korn, nur auf dem eben gezeichneten Boden, wandert mit der Karte
    const ga=Math.max(0,Math.min(1,(s-0.28)/0.5));
    if(ga>0 && typeof DOMMatrix!=='undefined'){
      if(!grain){ grain=makeGrain(); grainPat=ctx.createPattern(grain,'repeat'); }
      if(grainPat && grainPat.setTransform){
        const k=s*0.5; grainPat.setTransform(new DOMMatrix([k,0,0,k,cam.x,cam.y]));
        ctx.save(); ctx.globalCompositeOperation='source-atop'; ctx.globalAlpha=ga;
        ctx.fillStyle=grainPat; ctx.fillRect(x,y,GRID*TW*s,GRID*TH*s); ctx.restore();
      }
    }
    return true;
  }
  return {draw};
})();
let groundTexOn=false;   // in diesem Frame liegt die Boden-Textur bereits unter den flachen Kacheln

function drawGround(x,y){
  const c=grid[y][x], td=TERR[c.terr]||TERR.grass, e=td.elev;
  if(c.terr==='mountain'){ drawMountain(x,y); return; }   // echte Bergform statt Kasten
  const roadLike = c.type==='road'||c.type==='roadblock'||(c.type==='gate'&&gateRoad(x,y));  // Sperre liegt auf der Straße, Tor steht darüber
  if(roadLike && c.terr==='water'){                        // BRÜCKE: Wasser + Brückendeck statt Pflaster
    const base=td.top[0], t0=project(x,y), b0=project(x+1,y+1);
    const g=groundTexOn ? {tt:t0,rt:project(x+1,y),bt:b0,lt:project(x,y+1),cx:(t0.x+b0.x)/2,cy:(t0.y+b0.y)/2,topY:t0.y,lift:0}
                        : terrainBlock(x,y,0,base,shade(base,-0.10),shade(base,-0.26),base);
    g.gx=x; g.gy=y; waterDeco(g);
    drawBridge(x,y,g);
    return;
  }
  let topCol = seasonGroundCol(td.top[0], c.terr);         // Jahreszeit einfärben (auch unter der schmalen Straße)
  const sL = td.side? td.side[1] : shade(topCol,-0.10);   // SW (links) heller
  const sR = td.side? td.side[0] : shade(topCol,-0.26);   // SE (rechts) dunkler
  const seam = topCol;                                    // gleiche Farbe -> Kacheln verschmelzen zur Fläche
  let g;
  if((groundTexOn||(SILH&&roadLike)) && e===0){                    // Textur liegt schon: nur Geometrie für die Deko
    const t=project(x,y),r=project(x+1,y),b=project(x+1,y+1),l=project(x,y+1);
    g={tt:t,rt:r,bt:b,lt:l, cx:(t.x+b.x)/2, cy:(t.y+b.y)/2, topY:t.y, lift:0};
  } else g=terrainBlock(x,y,e,topCol,sL,sR,seam);
  if(roadLike){ drawRoad(x,y,g); return; }                // Sperre bekommt das Sperr-Objekt im Pass 2
  if(c.type==='empty'){
    if(td.water){ g.gx=x; g.gy=y; waterDeco(g); }
    else if(td.furrow) furrowDeco(g);
    else if(td.trees){ /* Bäume kommen im tiefensortierten Objekt-Pass (drawTreesAt) */ }
    else if(td.rocks){ rockFloorDeco(x,y,g); /* Brocken kommen im Objekt-Pass (drawRocksAt) */ }
    else if(c.terr==='grass'||c.terr==='meadow'||c.terr==='hill'){   // lebendige Bodentextur
      const s=cam.scale;
      ctx.fillStyle='rgba(54,80,34,.15)';                   // dunkle Tupfer
      for(let i=0;i<3;i++){const rx=(rng2(x*5+i,y*3)-0.5)*TW*0.5*s, ry=(rng2(x*3,y*5+i)-0.5)*TH*0.5*s;
        ctx.beginPath();ctx.arc(g.cx+rx,g.cy+ry,1.2*s,0,7);ctx.fill();}
      ctx.fillStyle='rgba(156,186,102,.13)';                // helle Grasbüschel im Licht
      for(let i=0;i<2;i++){const rx=(rng2(x*11+i,y*7)-0.5)*TW*0.46*s, ry=(rng2(x*7,y*11+i)-0.5)*TH*0.46*s;
        ctx.beginPath();ctx.ellipse(g.cx+rx,g.cy+ry,2.3*s,1.2*s,0,0,7);ctx.fill();}
      scatterProp(x,y,g);                                   // Büsche / Steine / Blumen
    }
    if(td.peak) peakDeco(g);
  }
}
// Bäume einer Waldkachel — separat, damit sie tiefensortiert mit Gebäuden gezeichnet werden
function drawTreesAt(x,y){
  const t=project(x,y), b=project(x+1,y+1);
  treeDeco(x,y,{cx:(t.x+b.x)/2, cy:(t.y+b.y)/2});
}
// Felsbrocken einer Stein-/Marmorkachel — tiefensortiert mit Gebäuden gezeichnet
function drawRocksAt(x,y){
  const t=project(x,y), b=project(x+1,y+1);
  rockDeco(x,y,{cx:(t.x+b.x)/2, cy:(t.y+b.y)/2});
}
// Objekt-Pass: Gebäude + Status-Punkte (tiefen-sortiert über dem Boden)
function drawObjects(x,y){
 try{
  const c=grid[y][x], td=TERR[c.terr]||TERR.grass, e=td.elev;
  if(c.anchor && !c.master) return;        // Mehrfeld-Sklave: wird vom Master mitgezeichnet
  let m=null;
  if(c.aq&&SILH&&c.type==='road'){ drawAqueduct(x,y,e*STEP); return; }
  if(typeof MIL_BUILDING!=='undefined' && MIL_BUILDING[c.type] && typeof drawMilitaryBuilding==='function'){
    m=drawMilitaryBuilding(x,y,e*STEP,c.type);     // Mauer/Turm/Tor/Kaserne (military.js)
  } else if(c.type==='house'){
    m=drawBuilding(x,y,'house',c.lvl,e*STEP,{fireRisk:c.fireRisk,plagueRisk:c.plagueRisk,waterShortage:c.water<=0,unemployed:false});
    const yy=m.topY-6*cam.scale, sp=6*cam.scale, off='#5b4a3288';
    dotAt(m.cx-sp*3,yy,c.water>0?'#3a7d9c':off);
    dotAt(m.cx-sp*2,yy,foodVar(c)>0?'#b1542d':off);
    dotAt(m.cx-sp*1,yy,c.taxed>0?'#c9a227':off);
    dotAt(m.cx,     yy,goodsVar(c)>0?'#9c5bd0':off);
    dotAt(m.cx+sp*1,yy,(c.bath>0&&c.doctor>0)?'#3fae9a':off);   // Gesundheit (Therme + Arzt)
    dotAt(m.cx+sp*2,yy,c.entertain>0?'#d6589e':off);            // Unterhaltung (Theater/Arena/Kolosseum)
    dotAt(m.cx+sp*3,yy,(c.schul>0&&c.biblio>0)?'#5566cc':off);  // Bildung (Schule + Bibliothek)
  } else if(BUILD[c.type]&&BUILD[c.type].foot){    // großes Mehrfeld-Bauwerk (Spielstätte): einmal über den ganzen Footprint
    m=drawVenue(x,y,e*STEP,c.type);
  } else if(c.type && c.type!=='road'){    // alle übrigen Gebäude (inkl. Tempel & künftige Typen)
    m=drawBuilding(x,y,c.type,0,e*STEP);
  }
  if(m){                                   // Gefahren + Arbeitskräfte
    let wy=m.topY-13*cam.scale;
    if(c.collapseRisk){ drawCollapseMark(m.cx,wy); wy-=12*cam.scale; }
    if(c.fireRisk){ drawFireMark(m.cx,wy); wy-=12*cam.scale; }
    if(c.plagueRisk){ drawPlagueMark(m.cx,wy); wy-=12*cam.scale; }
    if(BUILD[c.type]&&BUILD[c.type].jobs) drawWorkerBadge(m.cx-11*cam.scale, m.topY-9*cam.scale, c.staffed);
  }
 }catch(err){ /* ein fehlerhaftes Gebäude darf nie die ganze Karte ausblenden */ }
}
// Arbeitskräfte: grün = besetzt/arbeitet, grau mit rotem Strich = keine Arbeiter
function drawWorkerBadge(cx,cy,ok){if(SILH)return;const s=cam.scale, col=ok?'#4f9e43':'#9a9a93';
  ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();ctx.arc(cx,cy-1*s,6*s,0,7);ctx.fill();   // heller Kreis als Hintergrund
  ctx.fillStyle=col;
  ctx.beginPath();ctx.arc(cx,cy-3*s,1.9*s,0,7);ctx.fill();                                        // Kopf
  ctx.beginPath();ctx.moveTo(cx-2.8*s,cy+3*s);ctx.quadraticCurveTo(cx,cy-1.2*s,cx+2.8*s,cy+3*s);ctx.closePath();ctx.fill(); // Körper
  if(!ok){ ctx.strokeStyle='#d23a2a';ctx.lineWidth=Math.max(1.4,1.6*s);
    ctx.beginPath();ctx.moveTo(cx-5*s,cy+4*s);ctx.lineTo(cx+5*s,cy-5*s);ctx.stroke(); }            // roter Schrägstrich
}
// Brand-Warnung: flackernde Flamme
function drawFireMark(cx,cy){const s=cam.scale, fl=Math.sin(animT*9)*1.2*s;
  for(const [dx,sc,col] of [[0,1,'#e8521f'],[0,0.6,'#f4b32e']]){
    ctx.fillStyle=col;ctx.beginPath();
    ctx.moveTo(cx+dx, cy-7*s*sc+fl);
    ctx.quadraticCurveTo(cx+dx+4*s*sc, cy-1*s, cx+dx, cy+3*s*sc);
    ctx.quadraticCurveTo(cx+dx-4*s*sc, cy-1*s, cx+dx, cy-7*s*sc+fl);
    ctx.fill();
  }
}
// Einsturz-Warnung: gelbes Warndreieck mit Ausrufezeichen
function drawCollapseMark(cx,cy){const s=cam.scale;
  ctx.fillStyle='#e7b53a';ctx.strokeStyle='#7a5512';ctx.lineWidth=Math.max(1,1*s);
  ctx.beginPath();ctx.moveTo(cx,cy-6*s);ctx.lineTo(cx+5.5*s,cy+3*s);ctx.lineTo(cx-5.5*s,cy+3*s);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#3a2a08';ctx.fillRect(cx-0.7*s,cy-3.5*s,1.4*s,4*s);ctx.fillRect(cx-0.7*s,cy+1.6*s,1.4*s,1.4*s);
}
// Seuchen-Warnung: kränklich-grüne Scheibe mit umschwirrenden Fliegen
function drawPlagueMark(cx,cy){const s=cam.scale, fl=Math.sin(animT*7)*1.4*s;
  ctx.fillStyle='rgba(108,138,68,0.92)';ctx.beginPath();ctx.arc(cx,cy-1*s,5.4*s,0,7);ctx.fill();
  ctx.strokeStyle='rgba(40,52,24,0.6)';ctx.lineWidth=Math.max(1,0.9*s);ctx.stroke();
  ctx.fillStyle='#26310f';
  for(const [ox,oy] of [[-2.4,-1.6],[2.0,-2.2],[0.6,1.8]]){
    ctx.beginPath();ctx.arc(cx+ox*s,cy+(oy-1)*s+fl*0.3,1.05*s,0,7);ctx.fill(); }
}
// Ein Objekt liegt vor, wenn der Zelltyp ein Gebäude aus BUILD ist (außer Straße,
// die als Boden gezeichnet wird). Registry-basiert -> Tempel & künftige Gebäude
// erscheinen automatisch, ohne diese Liste pflegen zu müssen.
function hasObject(x,y){const t=grid[y][x].type; return !!(t && t!=='road' && typeof BUILD!=='undefined' && BUILD[t]);}
// ---- Träger-Figuren (Wuselfaktor) ----
function amphora(x,y,s,col){
  ctx.fillStyle=col; ctx.beginPath();ctx.ellipse(x,y,2.1*s,2.9*s,0,0,7);ctx.fill();   // Bauch
  ctx.fillStyle=shade(col,0.12); ctx.fillRect(x-0.6*s,y-4.2*s,1.2*s,2.2*s);            // Hals
  ctx.fillStyle=shade(col,-0.28); ctx.beginPath();ctx.ellipse(x,y-4.3*s,1.4*s,0.6*s,0,0,7);ctx.fill(); // Mündung
}
function drawLoad(w,x,topY,s){
  if(w.kind==='settler'){                                   // Reisebündel
    ctx.fillStyle='#b5905a';ctx.beginPath();ctx.ellipse(x,topY+0.6*s,2.7*s,2.2*s,0,0,7);ctx.fill();
    ctx.strokeStyle='rgba(60,40,20,.45)';ctx.lineWidth=Math.max(1,0.6*s);ctx.stroke();
    ctx.beginPath();ctx.moveTo(x-2.4*s,topY+0.6*s);ctx.lineTo(x+2.4*s,topY+0.6*s);ctx.stroke();
    return;
  }
  if(w.cargo==='clay'){
    ctx.fillStyle='#9c6a3a';ctx.beginPath();ctx.ellipse(x,topY,3.2*s,2.1*s,0,0,7);ctx.fill();
    ctx.fillStyle='#b78049';ctx.beginPath();ctx.ellipse(x-0.9*s,topY-0.7*s,1.1*s,0.8*s,0,0,7);ctx.fill();
  } else if(w.cargo==='cer'){ amphora(x,topY+0.5*s,s,'#3f9c8a');
  } else if(w.cargo==='grain'){                                            // Getreidegarbe
    ctx.fillStyle='#d9b44a';ctx.beginPath();ctx.ellipse(x,topY,3*s,2.1*s,0,0,7);ctx.fill();
    ctx.strokeStyle='#b9962f';ctx.lineWidth=Math.max(1,0.6*s);
    for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(x+i*1.2*s,topY-0.4*s);ctx.lineTo(x+i*1.6*s,topY-3*s);ctx.stroke();}
  } else if(w.cargo==='flour'){                                           // Mehlsack
    ctx.fillStyle='#ece0c8';ctx.beginPath();ctx.ellipse(x,topY+0.4*s,2.5*s,2.9*s,0,0,7);ctx.fill();
    ctx.strokeStyle='#b9a984';ctx.lineWidth=Math.max(1,0.6*s);ctx.stroke();
    ctx.fillStyle='#d6c6a4';ctx.beginPath();ctx.moveTo(x-1.1*s,topY-2.2*s);ctx.lineTo(x+1.1*s,topY-2.2*s);ctx.lineTo(x+0.6*s,topY-3.2*s);ctx.lineTo(x-0.6*s,topY-3.2*s);ctx.closePath();ctx.fill(); // zugebundener Hals
  } else if(w.cargo==='bread'){                                            // Brote
    ctx.fillStyle='#caa46e';ctx.beginPath();ctx.ellipse(x-1*s,topY,1.8*s,1.2*s,0,0,7);ctx.fill();
    ctx.fillStyle='#b88a52';ctx.beginPath();ctx.ellipse(x+1.2*s,topY+0.3*s,1.7*s,1.1*s,0,0,7);ctx.fill();
  } else if(w.cargo==='fish'){                                            // frischer Fang im Korb
    ctx.fillStyle='#7a5e3a';ctx.beginPath();ctx.ellipse(x,topY+0.6*s,3*s,1.9*s,0,0,7);ctx.fill();   // Korb
    ctx.fillStyle='#9ec6d8';ctx.beginPath();ctx.ellipse(x-0.8*s,topY-0.6*s,2.2*s,1*s,-0.3,0,7);ctx.fill();
    ctx.fillStyle='#b9d8e6';ctx.beginPath();ctx.ellipse(x+1*s,topY-0.3*s,1.8*s,0.85*s,0.4,0,7);ctx.fill();
  } else if(w.cargo==='wood'){                                           // Holzbündel
    ctx.fillStyle='#9c6b3a';ctx.beginPath();ctx.ellipse(x,topY,1.5*s,3*s,0.5,0,7);ctx.fill();
    ctx.fillStyle='#7a5230';ctx.beginPath();ctx.ellipse(x+1.4*s,topY+0.3*s,1.4*s,2.8*s,0.5,0,7);ctx.fill();
    ctx.strokeStyle='#4a321c';ctx.lineWidth=Math.max(1,0.6*s);ctx.beginPath();ctx.moveTo(x-1.6*s,topY);ctx.lineTo(x+2.6*s,topY+0.4*s);ctx.stroke();
  } else if(w.cargo==='stone'){                                          // Steinblock
    ctx.fillStyle='#9a948a';ctx.fillRect(x-2.2*s,topY-1.6*s,4.4*s,3.6*s);
    ctx.fillStyle='#b4aea4';ctx.fillRect(x-2.2*s,topY-1.6*s,4.4*s,1.1*s);
    ctx.strokeStyle='rgba(50,46,40,.5)';ctx.lineWidth=Math.max(1,0.6*s);ctx.strokeRect(x-2.2*s,topY-1.6*s,4.4*s,3.6*s);
  } else if(w.cargo==='marble'){                                         // Marmorblock (hell, glänzend)
    ctx.fillStyle='#e3ded3';ctx.fillRect(x-2.2*s,topY-1.6*s,4.4*s,3.6*s);
    ctx.fillStyle='#f4f0e8';ctx.fillRect(x-2.2*s,topY-1.6*s,4.4*s,1.1*s);
    ctx.strokeStyle='rgba(150,160,165,.6)';ctx.lineWidth=Math.max(1,0.6*s);ctx.strokeRect(x-2.2*s,topY-1.6*s,4.4*s,3.6*s);
  } else if(w.cargo==='furn'){                                           // Möbel: kleiner Stuhl
    ctx.fillStyle='#8a5a2e';ctx.fillRect(x-2*s,topY-0.4*s,4*s,1.4*s);                 // Sitzfläche
    ctx.fillStyle='#9c6a3a';ctx.fillRect(x+0.7*s,topY-3.6*s,1.3*s,3.4*s);            // Rückenlehne
    ctx.strokeStyle='#6e4421';ctx.lineWidth=Math.max(1,0.7*s);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x-1.6*s,topY+1*s);ctx.lineTo(x-1.6*s,topY+2.8*s);
    ctx.moveTo(x+1.6*s,topY+1*s);ctx.lineTo(x+1.6*s,topY+2.8*s);ctx.stroke();ctx.lineCap='butt';   // Beine
  } else if(w.cargo==='fruit'){                                          // Obstkorb (Äpfel/Birnen)
    ctx.fillStyle='#7a5e3a';ctx.beginPath();ctx.ellipse(x,topY+0.6*s,2.9*s,1.8*s,0,0,7);ctx.fill();
    for(const [ox,oy,col] of [[-1.2,-0.6,'#d24b46'],[0.7,-1,'#e0b23a'],[1.6,-0.1,'#d24b46'],[-0.2,-0.1,'#b8c04a']]){
      ctx.fillStyle=col;ctx.beginPath();ctx.arc(x+ox*s,topY+oy*s,1.05*s,0,7);ctx.fill(); }
  } else if(w.cargo==='veg'){                                            // Gemüsekorb (Kohl + Möhren)
    ctx.fillStyle='#7a5e3a';ctx.beginPath();ctx.ellipse(x,topY+0.6*s,2.9*s,1.8*s,0,0,7);ctx.fill();
    ctx.fillStyle='#5a9a3a';ctx.beginPath();ctx.arc(x-0.8*s,topY-0.7*s,1.6*s,0,7);ctx.fill();
    ctx.fillStyle='#7cba52';ctx.beginPath();ctx.arc(x-1.2*s,topY-1.1*s,0.7*s,0,7);ctx.fill();
    ctx.strokeStyle='#e07a2a';ctx.lineWidth=Math.max(1,1*s);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x+0.8*s,topY-0.2*s);ctx.lineTo(x+2.2*s,topY-1.6*s);ctx.moveTo(x+1.4*s,topY+0.3*s);ctx.lineTo(x+2.6*s,topY-0.8*s);ctx.stroke();ctx.lineCap='butt';
  } else if(w.cargo==='meat'){                                           // Schinken / Fleischkeule
    ctx.fillStyle='#a23b34';ctx.beginPath();ctx.ellipse(x-0.4*s,topY,2.6*s,1.9*s,-0.4,0,7);ctx.fill();
    ctx.fillStyle='#c85a50';ctx.beginPath();ctx.ellipse(x-0.9*s,topY-0.5*s,1.2*s,0.8*s,-0.4,0,7);ctx.fill();
    ctx.fillStyle='#efe6d2';ctx.beginPath();ctx.ellipse(x+2.3*s,topY-1.3*s,0.9*s,0.7*s,0,0,7);ctx.fill();   // Knochen
  } else if(w.cargo==='olive'){                                          // Olivenkorb
    ctx.fillStyle='#7a5e3a';ctx.beginPath();ctx.ellipse(x,topY+0.6*s,2.9*s,1.8*s,0,0,7);ctx.fill();
    for(const [ox,oy] of [[-1.2,-0.6],[0.6,-1],[1.6,-0.2],[-0.2,-0.2]]){
      ctx.fillStyle='#5a7a3a';ctx.beginPath();ctx.arc(x+ox*s,topY+oy*s,0.9*s,0,7);ctx.fill(); }
  } else if(w.cargo==='oil'){ amphora(x,topY+0.5*s,s,'#a8842a');         // Öl-Amphore
  } else if(w.cargo==='grape'){                                          // Traubenbündel
    ctx.fillStyle='#5a7a3a';ctx.beginPath();ctx.ellipse(x,topY-2.4*s,1.6*s,0.8*s,0,0,7);ctx.fill();
    for(const [ox,oy] of [[-0.9,0],[0.9,0],[0,1.2],[-0.6,2.2],[0.6,2.2],[0,3.2]]){
      ctx.fillStyle='#6a3f6f';ctx.beginPath();ctx.arc(x+ox*s,topY+oy*s,1.1*s,0,7);ctx.fill(); }
  } else if(w.cargo==='wine'){ amphora(x,topY+0.5*s,s,'#7a2f3a');        // Wein-Amphore
  } else if(w.cargo==='wool'){                                           // Wollballen
    ctx.fillStyle='#d8d0c0';ctx.beginPath();ctx.ellipse(x,topY,3*s,2.6*s,0,0,7);ctx.fill();
    ctx.strokeStyle='rgba(150,140,120,.5)';ctx.lineWidth=Math.max(1,0.6*s);
    for(let i=-1;i<=1;i++){ctx.beginPath();ctx.arc(x+i*1.2*s,topY-0.3*s,1*s,0,7);ctx.stroke();}
  } else if(w.cargo==='cloth'){                                          // gefaltete Stoffbahnen
    ctx.fillStyle='#7a5aa0';ctx.fillRect(x-2.6*s,topY-1.6*s,5.2*s,1.4*s);
    ctx.fillStyle='#9276b8';ctx.fillRect(x-2.6*s,topY-0.1*s,5.2*s,1.4*s);
    ctx.fillStyle='#5f4480';ctx.fillRect(x-2.6*s,topY+1.4*s,5.2*s,1.2*s);
  } else if(w.cargo==='iron'){                                           // Erzbrocken
    ctx.fillStyle='#6a4028';ctx.beginPath();ctx.ellipse(x,topY,2.6*s,2*s,0,0,7);ctx.fill();
    ctx.fillStyle='#c8764a';ctx.beginPath();ctx.ellipse(x-0.8*s,topY-0.7*s,1*s,0.7*s,0,0,7);ctx.fill();
  } else if(w.cargo==='weapon'){                                         // Schwerter-Bündel
    ctx.strokeStyle='#8a8a90';ctx.lineWidth=Math.max(1.2,1.4*s);ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x-1.4*s,topY+2.6*s);ctx.lineTo(x-0.6*s,topY-3.4*s);ctx.stroke();
    ctx.beginPath();ctx.moveTo(x+1.4*s,topY+2.6*s);ctx.lineTo(x+0.6*s,topY-3.4*s);ctx.stroke();
    ctx.lineCap='butt';
    ctx.fillStyle='#5a4a2a';ctx.fillRect(x-1.6*s,topY+1.6*s,3.2*s,1.1*s);
  } else if(w.service==='water'){ amphora(x,topY+0.5*s,s,'#4f93b0');
  } else if(w.service==='market'){
    ctx.fillStyle='#b07a3c';ctx.beginPath();
    ctx.moveTo(x-3*s,topY-0.5*s);ctx.lineTo(x+3*s,topY-0.5*s);ctx.lineTo(x+2.2*s,topY+3*s);ctx.lineTo(x-2.2*s,topY+3*s);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#7c531f';ctx.lineWidth=Math.max(1,0.6*s);ctx.beginPath();ctx.arc(x,topY-0.5*s,3*s,Math.PI,0);ctx.stroke();
    if(w.goods && w.goodsKind==='furn'){                                          // Möbel (Stuhl) im Korb
      ctx.fillStyle='#5e3a1c'; ctx.fillRect(x-2.4*s,topY+0.2*s,2.6*s,0.9*s);
      ctx.fillStyle='#9c6a3a'; ctx.fillRect(x-0.2*s,topY-1.8*s,0.9*s,2*s);
    } else if(w.goods){ const GK={cer:'#3f9c8a',oil:'#a8842a',wine:'#7a2f3a',cloth:'#7a5aa0',furn:'#8a5a2e'};
      amphora(x+0.4*s,topY,s*0.78,GK[w.goodsKind]||'#3f9c8a'); }
    if(w.food){ const FK={bread:'#caa46e',fish:'#9ec6d8',fruit:'#c85a5a',meat:'#a23b34',veg:'#5a9a3a'};
      ctx.fillStyle=FK[w.foodKind]||'#caa46e'; ctx.beginPath();ctx.arc(x-1.4*s,topY+0.3*s,1.1*s,0,7);ctx.fill(); }  // Nahrung im Korb
  } else if(w.service==='tax'){
    ctx.fillStyle='#ece3c8';ctx.fillRect(x-2.4*s,topY-0.8*s,4.8*s,2.4*s);
    ctx.strokeStyle='#bcb083';ctx.lineWidth=Math.max(1,0.6*s);ctx.strokeRect(x-2.4*s,topY-0.8*s,4.8*s,2.4*s);
    ctx.fillStyle='#c9a227';ctx.beginPath();ctx.arc(x+2.6*s,topY+0.4*s,0.95*s,0,7);ctx.fill();
  }
}
// Fischschwarm: kreisende Ringe + glitzernde Fischrücken (endlose Fischgründe)
function drawFishSchool(cx,cy){const s=cam.scale;
  ctx.strokeStyle='rgba(220,235,235,0.30)';ctx.lineWidth=Math.max(1,0.8*s);
  for(let i=0;i<2;i++){ const ph=animT*0.9+i*2.1, r=(6+i*4+Math.sin(ph)*1.5)*s;
    ctx.beginPath();ctx.ellipse(cx,cy,r,r*0.55,0,0,7);ctx.stroke(); }
  for(let i=0;i<5;i++){ const a=animT*0.8+i*1.257, rr=(4.5+(i%2)*2.2)*s;
    const fx=cx+Math.cos(a)*rr, fy=cy+Math.sin(a)*rr*0.55;
    ctx.fillStyle='rgba(150,190,205,0.8)';ctx.beginPath();ctx.ellipse(fx,fy,1.7*s,0.8*s,a,0,7);ctx.fill();
    ctx.fillStyle='rgba(60,90,105,0.7)';ctx.beginPath();ctx.ellipse(fx-Math.cos(a)*1.4*s,fy-Math.sin(a)*0.8*s,0.7*s,0.5*s,a,0,7);ctx.fill(); }
}
// Bewohner/Läufer: Figur mit Blickrichtung, Gelenk-Beinen, Sandalen, schattierter Tunika (Frauen: lange Stola
// + Kopftuch), Gürtel/Umhang in Dienstfarbe, Armen mit Händen, Gesicht mit Haar. Träger halten die Last mit einer Hand.
const WALK_SKIN=['#e0b994','#caa07a','#b98a63','#9c7050'], WALK_HAIR=['#2e2016','#4a3220','#6e4a2a','#8a8278','#1e1610'];
const WALK_TUNIC=['#dccfb4','#c9b591','#b8a27a','#a8b0a0','#c4a888','#d8c8a8'];
// Schwere Lasten (Holz, Stein, Marmor, Getreide, Lehm, Eisen) fahren auf dem Ochsenkarren, der Treiber geht nebenher
const OX_CARGO={wood:1,stone:1,marble:1,grain:1,clay:1,iron:1};
function drawOxCart(w,gx,gy,s){
  if(w.dx||w.dy){ w._lx=w.dx||0; w._ly=w.dy||0; }
  const dx=w._lx||1, dy=w._ly||0;
  const td=TERR[grid[Math.floor(gy)]?.[Math.floor(gx)]?.terr]||TERR.grass, e=td.elev*STEP*s;
  const P=(fx,fy)=>{ const q=project(gx+0.5+fx,gy+0.5+fy); q.y-=e; return q; };
  const fwd=(k)=>P(dx*k,dy*k), side=(q,k)=>{ const a=P(-dy*k,dx*k), o=P(0,0); return {x:q.x+(a.x-o.x), y:q.y+(a.y-o.y)}; };
  const toward = (dx+dy)>0 || (dx-dy)>0 && (dx+dy)===0 && false;   // bewegt sich zum Betrachter (nach unten)?
  const moving=(w.dx||w.dy)?1:0, ph=animT*6+(w.ph||0);
  const cart=()=>{ const C=fwd(-0.16), bed=3.6*s;
    // Schatten
    ctx.fillStyle='rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(C.x+1*s,C.y+0.5*s,8*s,3.2*s,0,0,7); ctx.fill();
    const c1=side(fwd(-0.34),0.13), c2=side(fwd(-0.34),-0.13), c3=side(fwd(0.02),-0.13), c4=side(fwd(0.02),0.13);
    const up=(q,k)=>({x:q.x,y:q.y-k});
    // Räder (hinteres zuerst)
    const wheel=(q)=>{ ctx.fillStyle='#5a3c22'; ctx.beginPath(); ctx.ellipse(q.x,q.y-2.4*s,1.3*s,2.6*s,0,0,7); ctx.fill();
      ctx.strokeStyle='#2e1f12'; ctx.lineWidth=Math.max(0.8,0.6*s); ctx.stroke();
      const a=ph*moving; ctx.beginPath(); ctx.moveTo(q.x,q.y-2.4*s-2.2*s*Math.cos(a)); ctx.lineTo(q.x,q.y-2.4*s+2.2*s*Math.cos(a)); ctx.stroke(); };
    const wA=side(fwd(-0.16),0.17), wB=side(fwd(-0.16),-0.17);
    const back = wA.y<wB.y? [wA,wB]:[wB,wA];
    wheel(back[0]);
    // Ladefläche + Bordwände
    ctx.fillStyle='#7b5432'; ctx.beginPath(); for(const q of [c1,c2,c3,c4].map(q=>up(q,bed))) ctx.lineTo(q.x,q.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#5f3f24'; for(const [A,B] of [[c1,c2],[c2,c3],[c3,c4],[c4,c1]]){ if((A.y+B.y)/2 < C.y) continue;
      ctx.beginPath(); ctx.moveTo(up(A,bed).x,up(A,bed).y); ctx.lineTo(up(B,bed).x,up(B,bed).y); ctx.lineTo(up(B,bed-1.8*s).x,up(B,bed-1.8*s).y); ctx.lineTo(up(A,bed-1.8*s).x,up(A,bed-1.8*s).y); ctx.closePath(); ctx.fill(); }
    // Ladung
    const L=up(C,bed+1.2*s), cg=w.cargo;
    if(cg==='wood'){ for(let i=0;i<3;i++){ const q={x:L.x+(i-1)*1.6*s,y:L.y-(i%2)*1.4*s}; ctx.fillStyle='#8a5a34'; ctx.beginPath(); ctx.ellipse(q.x,q.y,4.4*s,1.2*s,Math.atan2(c3.y-c1.y,c3.x-c1.x),0,7); ctx.fill(); ctx.fillStyle='#c8a070'; const t=side(fwd(0.04),0); ctx.beginPath(); ctx.arc(q.x+(t.x-C.x)*0.5,q.y+(t.y-C.y)*0.5,0.9*s,0,7); ctx.fill(); } }
    else if(cg==='stone'||cg==='marble'||cg==='iron'){ const col=cg==='marble'?'#ece8df':cg==='iron'?'#5e5a58':'#a8a294';
      for(const [ox,oy] of [[-1.8,0],[1.6,0.4],[0,-1.8]]){ ctx.fillStyle=col; ctx.fillRect(L.x+ox*s-1.8*s,L.y+oy*s-1.6*s,3.6*s,2.8*s); ctx.fillStyle='rgba(0,0,0,.18)'; ctx.fillRect(L.x+ox*s+0.6*s,L.y+oy*s-1.6*s,1.2*s,2.8*s); } }
    else if(cg==='grain'){ for(const [ox,oy] of [[-1.8,0],[1.8,0.3],[0,-1.6]]){ ctx.fillStyle='#d8b453'; ctx.beginPath(); ctx.ellipse(L.x+ox*s,L.y+oy*s,2*s,2.2*s,0,0,7); ctx.fill(); ctx.strokeStyle='rgba(120,90,30,.5)'; ctx.lineWidth=Math.max(0.6,0.4*s); ctx.stroke(); } }
    else { for(const [ox,oy] of [[-1.6,0],[1.6,0.2],[0,-1.4]]){ ctx.fillStyle='#9c5a36'; ctx.beginPath(); ctx.ellipse(L.x+ox*s,L.y+oy*s,1.9*s,1.6*s,0,0,7); ctx.fill(); } }
    // Deichsel
    const d0=fwd(0.02), d1=fwd(0.22); ctx.strokeStyle='#5a3c22'; ctx.lineWidth=Math.max(1,0.9*s); ctx.beginPath(); ctx.moveTo(d0.x,d0.y-3*s); ctx.lineTo(d1.x,d1.y-4*s); ctx.stroke();
    wheel(back[1]); };
  const ox=()=>{ const O=fwd(0.3), H=fwd(0.5), step=Math.sin(ph)*moving;
    ctx.fillStyle='rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(O.x+1*s,O.y+0.4*s,5*s,2*s,0,0,7); ctx.fill();
    const ang=Math.atan2(H.y-O.y,H.x-O.x);
    ctx.strokeStyle='#4a3424'; ctx.lineWidth=Math.max(1,1*s);                          // Beine
    for(const [k,l] of [[-0.06,1],[0.07,-1]]) for(const sd of [0.06,-0.06]){ const q=side(fwd(0.3+k),sd); ctx.beginPath(); ctx.moveTo(q.x,q.y-4.4*s); ctx.lineTo(q.x+step*l*0.9*s,q.y); ctx.stroke(); }
    const T=fwd(0.12); ctx.strokeStyle='#5a4028'; ctx.lineWidth=Math.max(0.8,0.6*s); ctx.beginPath(); ctx.moveTo(T.x,T.y-6*s); ctx.quadraticCurveTo(T.x+Math.sin(animT*2)*1.2*s,T.y-4*s,T.x,T.y-2.6*s); ctx.stroke();   // Schwanz
    ctx.fillStyle='#8a6a4a'; ctx.beginPath(); ctx.ellipse(O.x,O.y-6*s,6*s,3.1*s,ang*0.35,0,7); ctx.fill();   // Rumpf
    ctx.fillStyle='rgba(255,240,220,.2)'; ctx.beginPath(); ctx.ellipse(O.x-0.8*s,O.y-7.6*s,3.8*s,1.2*s,ang*0.35,0,7); ctx.fill();
    ctx.fillStyle='#7a5a3c'; ctx.beginPath(); ctx.ellipse(H.x,H.y-6.2*s+step*0.3*s,2.1*s,1.7*s,0,0,7); ctx.fill();  // Kopf
    ctx.fillStyle='#d9c6a6'; ctx.beginPath(); ctx.ellipse(H.x,H.y-5.4*s+step*0.3*s,1.2*s,0.8*s,0,0,7); ctx.fill();   // Maul
    ctx.strokeStyle='#e8dcc0'; ctx.lineWidth=Math.max(0.8,0.6*s);                     // Hörner
    ctx.beginPath(); ctx.moveTo(H.x-1.4*s,H.y-7.4*s); ctx.quadraticCurveTo(H.x-3*s,H.y-8.2*s,H.x-2.6*s,H.y-9.4*s);
    ctx.moveTo(H.x+1.4*s,H.y-7.4*s); ctx.quadraticCurveTo(H.x+3*s,H.y-8.2*s,H.x+2.6*s,H.y-9.4*s); ctx.stroke();
    ctx.fillStyle='#6b4a2a'; const Y=fwd(0.42); ctx.fillRect(Y.x-2.6*s,Y.y-8.8*s,5.2*s,1*s); };                  // Joch
  const forwardDown = project(dx,dy).y > project(0,0).y;                               // Ochse vorn (zum Betrachter)?
  if(forwardDown){ cart(); ox(); } else { ox(); cart(); }
  // Treiber neben dem Ochsen
  w._driver=true; const cg=w.cargo; w.cargo=null;
  try{ drawWalker(w, gx+dx*0.32-dy*0.24, gy+dy*0.32+dx*0.24); } finally { w.cargo=cg; w._driver=false; }
}
function drawWalker(w,gx,gy){
  const s=cam.scale*1.2;
  if(w.kind==='boat'){ drawBoat(w,gx,gy,s); return; }
  if(w.cargo && OX_CARGO[w.cargo] && !w._driver){ drawOxCart(w,gx,gy,s); return; }
  const td=TERR[grid[Math.floor(gy)]?.[Math.floor(gx)]?.terr]||TERR.grass, e=td.elev;
  const p=project(gx+0.5,gy+0.5), g0=p.y-e*STEP*s;
  if(w.ph===undefined){ const R=Math.random;
    w.ph=R()*6.283; w.sk=WALK_SKIN[(R()*4)|0]; w.hr=WALK_HAIR[(R()*5)|0]; w.tc=WALK_TUNIC[(R()*6)|0];
    w.fem = w.service==='market' ? R()<0.7 : (!w.cargo && !w.service && R()<0.35);
    w.tu=R()<0.5; }
  const sdx=(w.dx||0)-(w.dy||0); if(sdx!==0) w.face=sdx>0?1:-1; const f=w.face||1;   // Blickrichtung (Bildschirm)
  const moving=(w.dx||w.dy)?1:0.25;
  const ph=animT*9+w.ph, sw=Math.sin(ph)*moving, bob=Math.abs(Math.cos(ph))*0.7*s*moving;
  ctx.fillStyle='rgba(0,0,0,.24)';ctx.beginPath();ctx.ellipse(p.x+0.8*s,g0,4.2*s,1.9*s,0,0,7);ctx.fill();   // Schatten
  const X=p.x, hipY=g0-6.3*s+bob, shY=g0-10.4*s+bob, headY=g0-12.6*s+bob;
  ctx.lineCap='round'; ctx.lineJoin='round';
  const skinD=shade(w.sk,-0.22), tun=w.tc, tunL=shade(tun,0.10), tunD=shade(tun,-0.22);
  const carry = !!(w.cargo||w.kind==='settler'||w.service==='market'||w.service==='water');
  // Beine (Oberschenkel -> Knie -> Fuß), hinteres Bein dunkler
  const leg=(phase,col)=>{ const fx=X+phase*2.6*s, kx=X+phase*1.6*s+f*0.5*s, ky=hipY+(g0-hipY)*0.5-Math.max(0,-phase)*0.6*s;
    ctx.strokeStyle=col; ctx.lineWidth=Math.max(1.1,1.35*s);
    ctx.beginPath(); ctx.moveTo(X,hipY); ctx.lineTo(kx,ky); ctx.lineTo(fx,g0-0.4*s); ctx.stroke();
    ctx.fillStyle='#4a3424'; ctx.beginPath(); ctx.ellipse(fx+f*0.5*s,g0-0.2*s,1.1*s,0.55*s,0,0,7); ctx.fill(); };   // Sandale
  if(!w.fem){ leg(-sw,skinD); leg(sw,w.sk); }
  else { ctx.fillStyle='#4a3424'; for(const ph2 of [-sw,sw]){ ctx.beginPath(); ctx.ellipse(X+ph2*1.4*s+f*0.4*s,g0-0.3*s,1.1*s,0.55*s,0,0,7); ctx.fill(); } }
  // hinterer Arm (hinter dem Körper)
  const armBack = carry ? null : -sw;
  if(armBack!==null){ ctx.strokeStyle=skinD; ctx.lineWidth=Math.max(1,1.1*s);
    ctx.beginPath(); ctx.moveTo(X-f*0.6*s,shY+0.6*s); ctx.lineTo(X-f*0.4*s+armBack*1.6*s,hipY+0.6*s); ctx.stroke(); }
  // Körper: Tunika (Mann, knielang) bzw. Stola (Frau, knöchellang), Lichtseite links
  const hemY = w.fem ? g0-0.9*s : hipY+2.6*s, hemW = w.fem ? 2.9*s : 2.6*s;
  ctx.fillStyle=tun; ctx.beginPath();
  ctx.moveTo(X-1.9*s,shY); ctx.lineTo(X+1.9*s,shY); ctx.lineTo(X+hemW+sw*0.3*s,hemY); ctx.lineTo(X-hemW+sw*0.3*s,hemY); ctx.closePath(); ctx.fill();
  ctx.fillStyle=tunD; ctx.beginPath(); ctx.moveTo(X+0.4*s,shY); ctx.lineTo(X+1.9*s,shY); ctx.lineTo(X+hemW+sw*0.3*s,hemY); ctx.lineTo(X+0.6*s,hemY); ctx.closePath(); ctx.fill();
  ctx.strokeStyle=tunL; ctx.lineWidth=Math.max(0.8,0.6*s); ctx.beginPath(); ctx.moveTo(X-1.2*s,shY+1*s); ctx.lineTo(X-1.8*s+sw*0.2*s,hemY-0.5*s); ctx.stroke();   // Faltenlicht
  ctx.strokeStyle=w.color||shade(tun,-0.4); ctx.lineWidth=Math.max(1,0.9*s);                                        // Gürtel in Dienstfarbe
  ctx.beginPath(); ctx.moveTo(X-1.9*s,hipY-0.6*s); ctx.lineTo(X+1.9*s,hipY-0.6*s); ctx.stroke();
  if(w.service && !w.fem){ ctx.fillStyle=w.color||'#8a5a3a'; ctx.beginPath();                                        // kurzer Umhang (Dienstläufer)
    ctx.moveTo(X-2.1*s,shY-0.3*s); ctx.lineTo(X+2.1*s,shY-0.3*s); ctx.lineTo(X+1.2*s-f*1*s,shY+3.6*s); ctx.lineTo(X-1.2*s-f*1*s,shY+3.6*s); ctx.closePath(); ctx.fill(); }
  // Kopf: Hals, Gesicht, Nase in Blickrichtung, Haar bzw. Kopftuch
  ctx.fillStyle=w.sk; ctx.fillRect(X-0.6*s,headY+1.2*s,1.2*s,1.4*s);
  ctx.beginPath(); ctx.arc(X,headY,1.9*s,0,7); ctx.fill();
  ctx.fillStyle=skinD; ctx.beginPath(); ctx.arc(X,headY,1.9*s,-Math.PI/2*f+(f>0?Math.PI:0),Math.PI/2*f+(f>0?Math.PI:0)); ctx.fill();   // Schattenseite (vom Licht abgewandt)
  ctx.fillStyle=w.sk; ctx.beginPath(); ctx.arc(X+f*1.9*s,headY+0.3*s,0.45*s,0,7); ctx.fill();                       // Nase
  if(w.fem){ ctx.fillStyle=w.tu?'#a85a4a':'#d8cfb8'; ctx.beginPath(); ctx.arc(X-f*0.2*s,headY-0.4*s,2.2*s,Math.PI*0.95,Math.PI*2.05); ctx.lineTo(X-f*2.2*s,headY+2.6*s); ctx.closePath(); ctx.fill(); }   // Kopftuch
  else { ctx.fillStyle=w.hr; ctx.beginPath(); ctx.arc(X-f*0.25*s,headY-0.5*s,2.0*s,Math.PI,0); ctx.lineTo(X-f*2*s,headY+0.6*s); ctx.closePath(); ctx.fill(); }
  if(s>2){ const k=Math.min(1,(s-2)/0.8); ctx.globalAlpha=k;                                   // Nahzoom: Auge, Braue, Mund, Ohr
    ctx.fillStyle='#2a1c12'; ctx.beginPath(); ctx.arc(X+f*1.05*s,headY-0.15*s,0.28*s,0,7); ctx.fill();
    ctx.strokeStyle='rgba(50,32,20,.7)'; ctx.lineWidth=Math.max(0.5,0.22*s); ctx.beginPath(); ctx.moveTo(X+f*0.6*s,headY-0.75*s); ctx.lineTo(X+f*1.5*s,headY-0.7*s); ctx.stroke();
    ctx.strokeStyle='rgba(130,60,50,.75)'; ctx.beginPath(); ctx.moveTo(X+f*0.9*s,headY+1.0*s); ctx.lineTo(X+f*1.5*s,headY+0.95*s); ctx.stroke();
    if(!w.fem){ ctx.fillStyle=skinD; ctx.beginPath(); ctx.ellipse(X-f*0.3*s,headY+0.1*s,0.4*s,0.6*s,0,0,7); ctx.fill(); }
    ctx.globalAlpha=1; }
  // vorderer Arm: schwingt beim Gehen bzw. hält die Last auf dem Kopf
  ctx.strokeStyle=w.sk; ctx.lineWidth=Math.max(1,1.15*s);
  if(carry){ ctx.beginPath(); ctx.moveTo(X+f*0.8*s,shY+0.4*s); ctx.lineTo(X+f*2.2*s,shY-1.6*s); ctx.lineTo(X+f*1.2*s,headY-2.6*s); ctx.stroke(); }
  else { ctx.beginPath(); ctx.moveTo(X+f*0.6*s,shY+0.6*s); ctx.lineTo(X+f*0.4*s+sw*1.8*s,hipY+0.8*s); ctx.stroke();
    ctx.fillStyle=w.sk; ctx.beginPath(); ctx.arc(X+f*0.4*s+sw*1.8*s,hipY+1*s,0.6*s,0,7); ctx.fill(); }
  if(w.kind==='settler'){ ctx.strokeStyle='#6e4a2a'; ctx.lineWidth=Math.max(1,0.8*s);                               // Wanderstab
    ctx.beginPath(); ctx.moveTo(X-f*2.2*s,shY-1.6*s); ctx.lineTo(X-f*2.6*s+sw*0.5*s,g0); ctx.stroke(); }
  drawLoad(w,X,headY-3.2*s,s);                                                                              // Last auf dem Kopf
  ctx.lineCap='butt'; ctx.lineJoin='miter';
}
// Fischerboot: kleiner Kahn mit Angler, leichtes Schaukeln + Kielwasser
function drawBoat(w,gx,gy,s){
  const p=project(gx+0.5,gy+0.5);
  if(w.ph===undefined)w.ph=Math.random()*6.283;
  const bob=Math.sin(animT*2.4+w.ph)*1.1*s, tilt=Math.sin(animT*2.4+w.ph)*0.06;
  const moving=(w.dx||0)!==0||(w.dy||0)!==0;
  // Kielwasser / Reflex
  ctx.fillStyle='rgba(255,255,255,.12)';ctx.beginPath();ctx.ellipse(p.x,p.y+5*s,9*s,3.4*s,0,0,7);ctx.fill();
  ctx.save();ctx.translate(p.x,p.y+bob);ctx.rotate(tilt);
  // Rumpf
  ctx.fillStyle='#5a3f26';ctx.beginPath();
  ctx.moveTo(-9*s,0);ctx.quadraticCurveTo(-10*s,3.4*s,0,4.2*s);
  ctx.quadraticCurveTo(10*s,3.4*s,9*s,0);
  ctx.quadraticCurveTo(0,2*s,-9*s,0);ctx.closePath();ctx.fill();
  ctx.fillStyle='#73502f';ctx.beginPath();
  ctx.moveTo(-9*s,0);ctx.quadraticCurveTo(0,-1.4*s,9*s,0);ctx.quadraticCurveTo(0,1.6*s,-9*s,0);ctx.closePath();ctx.fill();
  // Innenraum/Bank
  ctx.strokeStyle='#3c2917';ctx.lineWidth=Math.max(1,0.8*s);ctx.beginPath();ctx.moveTo(-3*s,-0.4*s);ctx.lineTo(3*s,-0.4*s);ctx.stroke();
  // Angler
  const ay=-7*s;
  ctx.fillStyle='#c9b591';ctx.beginPath();ctx.moveTo(-1.8*s,-0.6*s);ctx.lineTo(1.8*s,-0.6*s);ctx.lineTo(1.2*s,ay+2.4*s);ctx.lineTo(-1.2*s,ay+2.4*s);ctx.closePath();ctx.fill();
  ctx.fillStyle='#caa07a';ctx.beginPath();ctx.arc(0,ay,1.9*s,0,7);ctx.fill();                       // Kopf
  ctx.fillStyle='#6b5236';ctx.beginPath();ctx.arc(0,ay-0.8*s,1.9*s,Math.PI,0);ctx.closePath();ctx.fill(); // Hut/Haar
  // Angelrute + Schnur
  ctx.strokeStyle='#7a5a34';ctx.lineWidth=Math.max(1,0.9*s);ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(1.4*s,ay+1*s);ctx.lineTo(8*s,ay-3.5*s);ctx.stroke();
  ctx.strokeStyle='rgba(230,235,235,.55)';ctx.lineWidth=Math.max(1,0.5*s);
  ctx.beginPath();ctx.moveTo(8*s,ay-3.5*s);ctx.lineTo(8.4*s,3*s);ctx.stroke();
  ctx.restore();
  ctx.lineCap='butt';
  if(moving){ ctx.fillStyle='rgba(255,255,255,.18)';                                                  // Bugwelle
    ctx.beginPath();ctx.ellipse(p.x-7*s,p.y+bob+2*s,2.4*s,1.1*s,0,0,7);ctx.fill(); }
}
// ---- Weiches Wasser: abgerundete, leicht überlappende Flächen (Küste fließt über) ----
function _ex(p,cx,cy,k){return {x:cx+(p.x-cx)*k, y:cy+(p.y-cy)*k};}
function waterDiamond(x,y,k,col){       // exakte (gerade) Raute -> Nachbarn verschmelzen zu EINER Fläche
  const t=project(x,y),r=project(x+1,y),b=project(x+1,y+1),l=project(x,y+1);
  const cx=(t.x+b.x)/2, cy=(t.y+b.y)/2;
  const T=_ex(t,cx,cy,k),R=_ex(r,cx,cy,k),B=_ex(b,cx,cy,k),L=_ex(l,cx,cy,k);
  ctx.fillStyle=col;ctx.beginPath();
  ctx.moveTo(T.x,T.y);ctx.lineTo(R.x,R.y);ctx.lineTo(B.x,B.y);ctx.lineTo(L.x,L.y);ctx.closePath();ctx.fill();
}
function waterBlob(x,y,k,col){
  const t=project(x,y),r=project(x+1,y),b=project(x+1,y+1),l=project(x,y+1);
  const cx=(t.x+b.x)/2, cy=(t.y+b.y)/2;
  const T=_ex(t,cx,cy,k),R=_ex(r,cx,cy,k),B=_ex(b,cx,cy,k),L=_ex(l,cx,cy,k);
  const m=(a,c)=>({x:(a.x+c.x)/2,y:(a.y+c.y)/2});
  const m1=m(T,R),m2=m(R,B),m3=m(B,L),m4=m(L,T);
  ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(m1.x,m1.y);
  ctx.quadraticCurveTo(R.x,R.y,m2.x,m2.y);
  ctx.quadraticCurveTo(B.x,B.y,m3.x,m3.y);
  ctx.quadraticCurveTo(L.x,L.y,m4.x,m4.y);
  ctx.quadraticCurveTo(T.x,T.y,m1.x,m1.y);
  ctx.closePath();ctx.fill();
}
// globaler Licht-/Atmosphäre-Overlay: warmes Sonnenlicht oben-links, kühler unten-rechts + Vignette
let _softMap=null, _seasonGrad=null;
function drawAtmosphere(w,h){
  let g=ctx.createLinearGradient(0,0,w,h);
  g.addColorStop(0.00,'rgba(255,243,210,0.20)');   // warmes Licht
  g.addColorStop(0.50,'rgba(255,255,255,0.00)');
  g.addColorStop(1.00,'rgba(40,62,96,0.14)');      // kühler Schatten
  // Tageslicht und Jahreszeit zusammen in einer kleinen Karte, damit nur EINMAL übers ganze Bild gemischt wird
  if(!_softMap){ _softMap=document.createElement('canvas'); _softMap.width=48; _softMap.height=96; }
  { const m=_softMap.getContext('2d'); m.setTransform(1,0,0,1,0,0); m.fillStyle='rgb(128,128,128)'; m.fillRect(0,0,48,96); m.setTransform(48/w,0,0,96/h,0,0);
    if(_seasonGrad){ m.fillStyle=_seasonGrad; m.fillRect(0,0,w,h); _seasonGrad=null; } m.fillStyle=g; m.fillRect(0,0,w,h); }
  ctx.save(); ctx.globalCompositeOperation='soft-light'; ctx.drawImage(_softMap,0,0,w,h); ctx.restore();
  const v=ctx.createRadialGradient(w*0.5,h*0.46,Math.min(w,h)*0.32, w*0.5,h*0.52,Math.max(w,h)*0.74);
  v.addColorStop(0,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(18,22,30,0.24)');
  ctx.save(); ctx.fillStyle=v; ctx.fillRect(0,0,w,h); ctx.restore();
  // Regenwetter: Szene dunkler und gesättigter (nasser Boden), bei Regen grauer Himmel
  const wetDark=ENV.wet*0.22+ENV.rainAmt*0.16*(1-ENV.snow);
  if(wetDark>0.01){ ctx.save(); ctx.globalCompositeOperation='multiply';
    ctx.fillStyle='rgba(150,160,178,'+wetDark.toFixed(3)+')'; ctx.fillRect(0,0,w,h); ctx.restore(); }
  // Blitz-Aufhellung des ganzen Bildes
  if(ENV.flash>0){ const f=ENV.flash*ENV.flash*(ENV.bolt&&ENV.bolt.t>0.1&&ENV.bolt.t<0.15?0.4:1);
    ctx.save(); ctx.globalCompositeOperation='screen'; ctx.fillStyle='rgba(225,232,255,'+(0.55*f).toFixed(3)+')'; ctx.fillRect(0,0,w,h); ctx.restore(); }
}
function render(){
  const r=cv.parentElement.getBoundingClientRect();
  setViewRect(r);                         // ein Rect/Frame -> onScreen liest den Cache
  ctx.clearRect(0,0,r.width,r.height);
  resetLights(); updateDay(0); clearRubble();
  if(typeof drawSky==='function') drawSky(r.width,r.height);
  _camMoving=cam.scale!==_camS; _camS=cam.scale; if(_camMoving) _softLeft=true;       // nach dem Zoomen folgt ein scharfes Bild
  const layered=groundLayerDraw(r.width,r.height);   // Boden, Schmuck, Straßen: fertige Ebene (layers.js)
  if(!layered) groundTexOn=GroundTex.draw();             // durchgehende Boden-Textur (ersetzt die Einzelkachel-Füllung)
  // Pass 1 — nur FLACHES Terrain (Gras, Feld, Wald-Boden, Straße, Wasser) in einem tiefen-sortierten Durchgang.
  // Erhöhtes Terrain (Hügel, Berge) und Bäume kommen in den Objekt-Pass, damit sie korrekt
  // VOR bzw. HINTER Gebäuden liegen statt pauschal überzeichnet zu werden.
  const ground=[];
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ if(onScreen(x,y)) ground.push({d:x+y,x,y}); }
  ground.sort((a,b)=>a.d-b.d);
  const decoOn=layered||DecoLayer.draw()||chunksDraw(), wFar=decoOn&&cam.scale<1.6;   // Bodenschmuck liegt fertig in einer Fläche bzw. in Blöcken
  if(wFar) waterFar(ground.filter(g=>grid[g.y][g.x].terr==='water'));
  for(const g of ground){ const c=grid[g.y][g.x], td=TERR[c.terr]||TERR.grass;
    if(decoOn&&!(c.terr==='water'&&!wFar)){ if(c.terr==='water'){ if(c.school){ const p=project(g.x+0.5,g.y+0.5); drawFishSchool(p.x,p.y); } } else if(!layered&&_isRoadLike(g.x,g.y)&&!(td.elev>0)) drawGround(g.x,g.y); continue; }
    if(c.terr==='water'){
      if(!groundTexOn){ waterDiamond(g.x,g.y,1.04,'#3f7d9c'); waterBlob(g.x,g.y,1.14,'#3f7d9c'); }   // ohne Textur: alte Rauten
      const t=project(g.x,g.y),b=project(g.x+1,g.y+1); waterDeco({cx:(t.x+b.x)/2,cy:(t.y+b.y)/2,gx:g.x,gy:g.y});
      if(c.school) drawFishSchool((t.x+b.x)/2,(t.y+b.y)/2);
    } else if(c.terr==='mountain' || td.elev>0){ /* erhöht -> Pass 2 (tiefensortiert) */ }
    else drawGround(g.x,g.y);
  }
  // Nahzoom: feine Bodendetails (Grashalme, Blüten, Kiesel, Laub) – blenden ab Zoom 1,9 ein
  if(cam.scale>1.9 && !QUALITY.eco){ const a=Math.min(1,(cam.scale-1.9)/0.5);
    for(const g of ground){ const c=grid[g.y][g.x]; if(c.type==='empty'&&(c.terr==='grass'||c.terr==='meadow'||c.terr==='forest'||c.terr==='field')) groundDetail(g.x,g.y,c.terr,a); } }
  // Schilf an den Ufern (nur an flachem Boden gezeichnet -> an allen Ufern sichtbar)
  if(!decoOn) for(const g of ground){ const c=grid[g.y][g.x], td=TERR[c.terr]||TERR.grass;
    if(c.type==='empty'&&c.terr!=='water'&&c.terr!=='mountain'&&!(td.elev>0)) shoreReeds(g.x,g.y); }
  drawCastShadows(r.width,r.height);         // wandernde Schlagschatten von Sonne und Mond (shadows.js)
  // Bau-Vorschau über dem Boden
  for(let pi=0;pi<previewCells.length;pi++){ const c=previewCells[pi]; if(!onScreen(c.x,c.y))continue;
    const tile=grid[c.y][c.x], e=(TERR[tile.terr]||TERR.grass).elev;
    const free=(typeof tool!=='undefined'&&tool==='bridge')
      ? (tile.type==='empty'&&tile.terr==='water')      // Brücke: nur freies Wasser ist gültig
      : (tile.type==='empty'&&buildableTerr(tile))||(tool==='aqueduct'&&!!aqOverRoad(previewCells,pi))||(tool==='road'&&!!roadUnderAq(previewCells,pi));
    terrainBlock(c.x,c.y,e,free?'rgba(201,162,39,.6)':'rgba(192,83,58,.55)',
      'rgba(150,110,20,.5)','rgba(150,110,20,.5)',null);
  }
  // Pass 2 — Erhöhtes Terrain, Bäume, Gebäude, Träger & Tiere in EINEM tiefen-sortierten Durchgang
  const items=[];
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){
    if(grid[y][x].type==='arch'&&grid[y][x].archDir){                    // Triumphbogen: zwei Ebenen, dazwischen die Durchfahrenden
      const dir=grid[y][x].archDir, tl=archTiles(x,y,dir);
      if(tl.some(([a,b])=>onScreen(a,b)||onScreen(a+2,b+2))){ items.push({d:x+y+1-0.455,k:'archBack',x:tl[1][0],y:tl[1][1],ax:x,ay:y,dir}); items.push({d:x+y+2.02,k:'bld',x,y}); }
    }
    if(!onScreen(x,y))continue;
    const c=grid[y][x], td=TERR[c.terr]||TERR.grass;
    if(c.terr==='mountain')      items.push({d:x+y,k:'mtn',x,y});      // Bergform
    else if(td.elev>0)           items.push({d:x+y,k:'hill',x,y});     // erhöhter Geländeblock (Hügel)
    else if(c.terr==='water'&&(c.type==='road'||c.type==='roadblock')) items.push({d:x+y,k:'bridge',x,y}); // Brücke auf Wasser
    else if(td.trees&&c.type==='empty') items.push({d:x+y,k:'tree',x,y}); // Bäume auf flachem Waldboden
    else if(td.rocks&&c.type==='empty') items.push({d:x+y,k:'rock',x,y}); // Fels-/Marmorbrocken
    if(c.aq) items.push({d:x+y+0.01,k:'aq',x,y});                    // Aquädukt über der Straße
    if(hasObject(x,y)){                                               // Gebäude (auch auf Hügeln: nach dem Hügel)
      if(c.type==='arch'&&c.archDir){ /* oben schon eingereiht */ }
      else if(c.anchor && !c.master){ /* Mehrfeld-Sklave: der Master zeichnet das ganze Bauwerk */ }
      else if(BUILD[c.type]&&BUILD[c.type].foot){ const f=BUILD[c.type].foot;
        items.push({d:(x+f[0]-1)+(y+f[1]-1)+0.02,k:'bld',x,y}); }     // große Spielstätte: Tiefe = vordere Ecke des Footprints
      else if(c.type==='gate'){ items.push({d:x+y-0.36,k:'gateBack',x,y}); items.push({d:x+y+0.2,k:'bld',x,y}); }   // Stadttor: Läufer gehen zwischen den Ebenen hindurch
      else items.push({d:x+y,k:'bld',x,y});
      if(c.type.indexOf('temple_')===0&&!(c.anchor&&!c.master)) templeBraziers(x,y).forEach((b,i)=>items.push({d:x+y+0.03+i*0.001,k:'brazier',x,y,b}));   // direkt nach dem Tempel, hinter allem auf dem Nachbarfeld
    }
  }
  for(const w of walkers){const gx=w.x+(w.dx||0)*w.prog, gy=w.y+(w.dy||0)*w.prog;
    items.push({d:gx+gy+0.05,k:'walk',gx,gy,w});}
  if(typeof getUnits==='function'){                   // Militär-Kohorten tiefensortiert einreihen
    for(const u of getUnits()){ const ugx=u.x+(u.dx||0)*(u.prog||0), ugy=u.y+(u.dy||0)*(u.prog||0);
      items.push({d:ugx+ugy+0.06,k:'unit',u}); }
  }
  if(typeof getBands==='function') for(const b of getBands()){ const bgx=b.x+(b.dx||0)*(b.prog||0), bgy=b.y+(b.dy||0)*(b.prog||0); items.push({d:bgx+bgy+0.06,k:'band',b}); }
  if(typeof getCritters==='function'){                 // Schafe tiefensortiert -> werden von Gebäuden verdeckt
    for(const s of getCritters()) items.push({d:s.gx+s.gy+0.04,k:'sheep',s});
  }
  if(typeof getBarges==='function'){                   // Lastkähne tiefensortiert (fahren hinter Uferbauten vorbei)
    for(const b of getBarges()) if(onScreen(Math.floor(b.gx),Math.floor(b.gy))) items.push({d:b.gx+b.gy+0.03,k:'barge',b});
  }
  // Mehrfeld-Bauwerke (Spielstätten, Kaserne) liegen in der Sortierung auf ihrer vorderen Ecke.
  // Alles, was VOR ihrer SW- oder SE-Front steht (Bäume, Häuser, Läufer, Tiere), muss trotzdem
  // danach gezeichnet werden – sonst malt z.B. der Kolosseums-Vorplatz Bäume links vorne zu.
  { const bigs=[];
    for(const o of items){ if(o.k!=='bld')continue; const t=grid[o.y][o.x], f=BUILD[t.type]&&BUILD[t.type].foot;
      if(f) bigs.push({x0:o.x,y0:o.y,x1:o.x+f[0],y1:o.y+f[1],D:o.d});
      else if(t.type==='arch'&&t.archDir) bigs.push({x0:o.x,y0:o.y,x1:o.x+(t.archDir==='y'?1:3),y1:o.y+(t.archDir==='y'?3:1),D:o.d}); }
    if(bigs.length) for(const o of items){
      let tx,ty;
      if(o.k==='walk'){ tx=Math.round(o.gx); ty=Math.round(o.gy); }
      else if(o.k==='unit'){ tx=Math.round(o.u.x); ty=Math.round(o.u.y); }
      else if(o.k==='sheep'){ tx=Math.floor(o.s.gx); ty=Math.floor(o.s.gy); }
      else if(o.k==='barge'){ tx=Math.floor(o.b.gx); ty=Math.floor(o.b.gy); }
      else { tx=o.x; ty=o.y; }
      for(const b of bigs){
        if(o.k==='bld'&&o.x===b.x0&&o.y===b.y0) continue;                       // das Bauwerk selbst
        if(tx>=b.x0&&tx<b.x1&&ty>=b.y0&&ty<b.y1) continue;                     // innerhalb des Footprints
        if((ty>=b.y1||tx>=b.x1) && o.d<=b.D){ const nd=b.D+0.01+o.d*1e-3; if(nd>o.d) o.d=nd; }   // vor der Front -> danach zeichnen
      }
    } }
  items.sort((a,b)=>a.d-b.d);
  { let n=0; for(const o of items) if(o.k==='bld') n++; tilesBegin(n); }
  for(const o of items){
    if(o.k==='bld'||o.k==='tree') _shOrder.push([o.x,o.y]);
    if(o.k==='mtn')       drawMountain(o.x,o.y);
    else if(o.k==='hill') drawGround(o.x,o.y);
    else if(o.k==='bridge')drawBridgeAt(o.x,o.y);
    else if(o.k==='aq'){ drawAqueduct(o.x,o.y,((TERR[grid[o.y][o.x].terr]||TERR.grass).elev||0)*STEP); collectLights(o.x,o.y); }
    else if(o.k==='gateBack') drawGateBack(o.x,o.y,((TERR[grid[o.y][o.x].terr]||TERR.grass).elev||0)*STEP);
    else if(o.k==='archBack') drawArchBack(o.ax,o.ay,0,o.dir);
    else if(o.k==='tree'){ drawTreesAt(o.x,o.y); collectTreeOcc(o.x,o.y); }
    else if(o.k==='rock') drawRocksCached(o.x,o.y);
    else if(o.k==='bld'){ drawObjectsCached(o.x,o.y); const bt=grid[o.y][o.x]; if(bt.burning>0||bt.charred>0) drawBurning(o.x,o.y); if(GODSTATE.fest&&bt.type.indexOf('temple_')===0) drawFestival(o.x,o.y); if(bt.sick>0){ drawPlague(o.x,o.y); _sickTiles.push([o.x,o.y]); } if(bt.collapseRisk&&!(bt.burning>0)) drawDecay(o.x,o.y); collectLights(o.x,o.y); }
    else if(o.k==='sheep')drawSheepOne(o.s);
    else if(o.k==='barge')drawBargeOne(o.b);
    else if(o.k==='brazier')drawBrazier(o.b);
    else if(o.k==='band') drawBand(o.b);
    else if(o.k==='unit') drawUnit(o.u);
    else                { drawWalker(o.w,o.gx,o.gy); collectWalkerLight(o.w,o.gx,o.gy); }
  }
  drawWallLight(r.width,r.height);          // Wände und Dächer folgen dem Sonnenstand (shadows.js)
  for(const [sx,sy] of _sickTiles) drawMiasma(sx,sy); _sickTiles.length=0;
  if(typeof drawRaidFx==='function') drawRaidFx();
  drawAllWildlife();
  drawFog(r.width,r.height);
  drawWeather();
  drawLighting(r.width,r.height);
  drawNightLights();
  drawAtmosphere(r.width,r.height);
  if(typeof selectedTile!=='undefined'&&selectedTile&&onScreen(selectedTile.x,selectedTile.y))
    drawSelectionRing(selectedTile.x,selectedTile.y);
  if(typeof selectedUnit!=='undefined'&&selectedUnit&&typeof drawUnitRing==='function') drawUnitRing(selectedUnit);
  try{ drawGhost(); }catch(e){ console.warn('Bauvorschau',e); }
  try{ drawFloaters(); }catch(e){}
  /* Ziele werden jetzt im Stadtbericht-Menü (📊) gezeigt, nicht mehr dauerhaft auf der Karte. */
}
// ---- Schwebende Feedback-Texte (+Denar) ----
function floatText(gx,gy,text,color){ floaters.push({gx,gy,text,color:color||'#ffd24a',age:0,ttl:1.3}); if(floaters.length>40)floaters.shift(); }
function updateFloaters(dt){ for(let i=floaters.length-1;i>=0;i--){ floaters[i].age+=dt; if(floaters[i].age>=floaters[i].ttl)floaters.splice(i,1); } }
function drawFloaters(){ if(!floaters.length)return; const s=cam.scale;
  ctx.save(); ctx.textAlign='center'; ctx.font='700 13px system-ui,-apple-system,sans-serif'; ctx.lineJoin='round';
  for(const f of floaters){ const p=project(f.gx+0.5,f.gy+0.5); const k=f.age/f.ttl;
    const y=p.y-16*s-k*30, a=k<0.65?1:1-(k-0.65)/0.35;
    ctx.globalAlpha=Math.max(0,a); ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,.55)';
    ctx.strokeText(f.text,p.x,y); ctx.fillStyle=f.color; ctx.fillText(f.text,p.x,y); }
  ctx.restore();
}
// ---- Zieleübersicht (erreichte Ziele werden abgehakt und verschwinden) ----
const OLD_GOALS=[
  {id:'g1', t:'Erste Siedler: 8 Einwohner', f:()=>pop>=8,         p:()=>pop/8},
  {id:'g2', t:'Einen Markt errichten',       f:()=>anyType('market')},
  {id:'g3', t:'Nahrung: eine Bäckerei bauen', f:()=>anyType('bakery')},
  {id:'g4', t:'Wachsende Stadt: 30 Einwohner',f:()=>pop>=30,       p:()=>pop/30},
  {id:'g5', t:GOAL_POP+' Einwohner — Sieg!',  f:()=>pop>=GOAL_POP,  p:()=>pop/GOAL_POP},
];
const _goalAt={};
function anyType(tp){ for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++)if(grid[y][x].type===tp)return true; return false; }
function _rr(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function drawGoals(){
  const now=animT, rows=[];
  for(const g of OLD_GOALS){ const done=g.f();
    if(done && _goalAt[g.id]===undefined){ _goalAt[g.id]=now; if(typeof flash==='function')flash('✓ Ziel erreicht: '+g.t); }
    if(!done) rows.push({g,done:false});
    else if(now-_goalAt[g.id]<2.6) rows.push({g,done:true});
  }
  const show=[]; for(const r of rows){ if(r.done||show.filter(s=>!s.done).length<3) show.push(r); }
  if(!show.length) return;
  const x=10, y0=52, w=206, rh=21, pad=9, h=pad+18+show.length*rh+2;
  ctx.save();
  ctx.fillStyle='rgba(18,22,18,.55)'; _rr(x,y0,w,h,9); ctx.fill();
  ctx.textAlign='left'; ctx.fillStyle='#d9d3c4'; ctx.font='700 11px system-ui,sans-serif';
  ctx.fillText('ZIELE', x+pad, y0+pad+8);
  let yy=y0+pad+26;
  for(const r of show){ const g=r.g;
    ctx.font='600 12px system-ui,sans-serif'; ctx.fillStyle=r.done?'#82d27c':'#ece8dc';
    ctx.fillText((r.done?'✓ ':'• ')+g.t, x+pad, yy);
    if(!r.done && g.p){ const pr=Math.max(0,Math.min(1,g.p()));
      ctx.fillStyle='rgba(255,255,255,.16)'; ctx.fillRect(x+pad,yy+4,w-pad*2,3);
      ctx.fillStyle='#ffd24a'; ctx.fillRect(x+pad,yy+4,(w-pad*2)*pr,3); }
    yy+=rh;
  }
  ctx.restore();
}
// goldener, leicht pulsierender Ring um das ausgewählte Gebäude (Info-Panel)
function drawSelectionRing(x,y){
  const td=TERR[grid[y][x].terr]||TERR.grass, off=td.elev*STEP*cam.scale;
  const t=project(x,y),r=project(x+1,y),b=project(x+1,y+1),l=project(x,y+1);
  const pulse=0.6+0.4*Math.abs(Math.sin(animT*2.2));
  ctx.save(); ctx.translate(0,-off);
  ctx.strokeStyle='rgba(201,162,39,'+pulse.toFixed(3)+')';
  ctx.lineWidth=Math.max(2,2.6*cam.scale);
  ctx.shadowColor='rgba(201,162,39,.55)'; ctx.shadowBlur=9;
  ctx.beginPath();ctx.moveTo(t.x,t.y);ctx.lineTo(r.x,r.y);ctx.lineTo(b.x,b.y);ctx.lineTo(l.x,l.y);ctx.closePath();ctx.stroke();
  ctx.restore();
}

// ---- Nahzoom-Bodendetails: deterministisch je Feld, nur sichtbar wenn man nah dran ist ----
function groundDetail(x,y,terr,a){
  const s=cam.scale, win=(typeof winterAmount==='function')?winterAmount(tickCount):0, si=seasonIndex(tickCount);
  let h=((x*73856093)^(y*19349663))>>>0; const rnd=()=>{ h=(h*1103515245+12345)>>>0; return (h>>>8)/16777216; };
  const T=project(x,y), R=project(x+1,y), B=project(x+1,y+1), L=project(x,y+1);
  const P=(u,v)=>({x:T.x+(R.x-T.x)*u+(L.x-T.x)*v, y:T.y+(R.y-T.y)*u+(L.y-T.y)*v});
  ctx.save(); ctx.globalAlpha=a; ctx.lineCap='round';
  const sway=(ENV.wind*1.2+Math.sin(animT*(1.2+ENV.wind)+x*0.7+y)*0.6)*s;
  if(terr==='field'){                                             // Ähren/Stoppeln in Reihen
    ctx.strokeStyle=win>0.4?'rgba(200,190,160,.6)':si===2?'rgba(170,140,60,.7)':'rgba(150,140,50,.7)'; ctx.lineWidth=Math.max(0.6,0.35*s);
    ctx.beginPath(); for(let i=0;i<18;i++){ const p=P(0.08+rnd()*0.84,0.08+rnd()*0.84), hh=(2+rnd()*1.6)*s;
      ctx.moveTo(p.x,p.y); ctx.lineTo(p.x+sway*0.6,p.y-hh); }
    ctx.stroke(); ctx.restore(); return; }
  // Grashalme: Büschel mit hellen und dunklen Halmen
  const nT = terr==='meadow'?9:terr==='forest'?5:7;
  const dark = win>0.4?'rgba(120,130,110,.55)':si===2?'rgba(110,110,40,.6)':'rgba(56,92,30,.6)';
  const lite = win>0.4?'rgba(200,205,200,.5)':si===2?'rgba(196,170,80,.6)':'rgba(170,200,90,.6)';
  ctx.lineWidth=Math.max(0.6,0.32*s);
  const pd=new Path2D(), pl=new Path2D();                         // Halme gebündelt: zwei Striche statt rund vierzig je Feld
  for(let i=0;i<nT;i++){ const p=P(0.06+rnd()*0.88,0.06+rnd()*0.88), n=4+(rnd()*4|0);
    for(let k=0;k<n;k++){ const dx=(rnd()-0.5)*2.2*s, hh=(1.6+rnd()*2.2)*s, lean=(rnd()-0.5)*1.4*s+sway*0.5;
      const q=k%2?pl:pd; q.moveTo(p.x+dx,p.y); q.quadraticCurveTo(p.x+dx+lean*0.3,p.y-hh*0.6,p.x+dx+lean,p.y-hh); } }
  ctx.strokeStyle=dark; ctx.stroke(pd); ctx.strokeStyle=lite; ctx.stroke(pl);
  // Blüten (Frühling/Sommer, Wiese mehr)
  if(win<0.3 && si<2){ const nF=terr==='meadow'?7:terr==='grass'?3:1, COL=['#f4f1e6','#e8c94a','#c75a8a','#7b8fd6','#e07a4a'];
    for(let i=0;i<nF;i++){ const p=P(0.1+rnd()*0.8,0.1+rnd()*0.8), c=COL[(rnd()*COL.length)|0];
      ctx.strokeStyle='rgba(60,90,30,.6)'; ctx.lineWidth=Math.max(0.5,0.25*s); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x+sway*0.4,p.y-2.4*s); ctx.stroke();
      ctx.fillStyle=c; ctx.beginPath(); for(let k=0;k<5;k++){ const an=k/5*Math.PI*2, bx=p.x+sway*0.4+Math.cos(an)*0.55*s, by=p.y-2.4*s+Math.sin(an)*0.35*s; ctx.moveTo(bx+0.42*s,by); ctx.arc(bx,by,0.42*s,0,7); } ctx.fill();
      ctx.fillStyle='#f0c840'; ctx.beginPath(); ctx.arc(p.x+sway*0.4,p.y-2.4*s,0.3*s,0,7); ctx.fill(); } }
  // Herbstlaub im Wald / auf Gras
  if(si===2 && (terr==='forest'||rnd()<0.4)){ const COL=['#c0682a','#d89a32','#a8452a','#8a5a2a'];
    for(let i=0;i<(terr==='forest'?8:3);i++){ const p=P(rnd(),rnd()); ctx.fillStyle=COL[(rnd()*4)|0]; ctx.beginPath(); ctx.ellipse(p.x,p.y,0.8*s,0.45*s,rnd()*3,0,7); ctx.fill(); } }
  // Kiesel
  for(let i=0;i<2;i++){ if(rnd()<0.5) continue; const p=P(0.1+rnd()*0.8,0.1+rnd()*0.8), r=(0.5+rnd()*0.6)*s;
    ctx.fillStyle='rgba(120,112,100,.7)'; ctx.beginPath(); ctx.ellipse(p.x,p.y,r*1.3,r*0.8,0,0,7); ctx.fill();
    ctx.fillStyle='rgba(220,214,200,.6)'; ctx.beginPath(); ctx.ellipse(p.x-r*0.3,p.y-r*0.25,r*0.6,r*0.35,0,0,7); ctx.fill(); }
  ctx.restore();
}
