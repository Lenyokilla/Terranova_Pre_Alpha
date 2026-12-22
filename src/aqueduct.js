/* TERRA · aqueduct.js */
// ---- Wasserleitung: Reservoir → Aquädukt → Brunnenhaus ----
// Das Reservoir muss an Wasser grenzen. Aquäduktbögen (wie Straßen per Ziehen gebaut) leiten das Wasser weiter;
// ein angeschlossenes Brunnenhaus versorgt alle Häuser in 5 Feldern Umkreis dauerhaft mit Wasser (ohne Läufer).
const FOUNTAIN_RANGE=5;
function _aqLinked(){                                          // BFS vom Reservoir über Aquädukt-Felder
  const seen=new Set(), q=[];
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const t=grid[y][x];
    if(t.type==='reservoir' && neighbors(x,y).some(([a,b])=>inBounds(a,b)&&grid[b][a].terr==='water')){ q.push([x,y]); seen.add(x+','+y); } }
  while(q.length){ const [x,y]=q.shift();
    for(const [nx,ny] of neighbors(x,y)){ if(!inBounds(nx,ny)) continue; const k=nx+','+ny; if(seen.has(k)) continue; const tp=grid[ny][nx].type;
      if(tp==='aqueduct'||tp==='fountain'||tp==='reservoir'){ seen.add(k); if(tp!=='fountain') q.push([nx,ny]); } } }
  return seen;
}
let _aqSet=new Set();
function tickAqueducts(){
  if(tickCount%5) return;
  _aqSet=_aqLinked();
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const t=grid[y][x];
    if(t.type==='aqueduct'||t.type==='fountain'||t.type==='reservoir') t.flowing=_aqSet.has(x+','+y);
    if(t.type!=='fountain'||!t.flowing) continue;
    for(let yy=Math.max(0,y-FOUNTAIN_RANGE);yy<=Math.min(GRID-1,y+FOUNTAIN_RANGE);yy++)for(let xx=Math.max(0,x-FOUNTAIN_RANGE);xx<=Math.min(GRID-1,x+FOUNTAIN_RANGE);xx++){
      const h=grid[yy][xx]; if(h.type==='house') h.water=SERVICE_LIFE; } }
}
function commitAqueduct(cells){
  let built=0;
  for(const c of cells){ const t=grid[c.y][c.x];
    if(t.type!=='empty'||!buildableTerr(t)) continue;
    if(money<BUILD.aqueduct.cost){ flash('Zu wenig Denar — nutze +500'); break; }
    money-=BUILD.aqueduct.cost; buildOn(t,'aqueduct'); built++; }
  if(built&&typeof statExp==='function') statExp(built*BUILD.aqueduct.cost);
  if(built){ updateHUD(); tickAqueducts(); } return built;
}
// ---- Zeichnen ----
const _isAq=(x,y)=>inBounds(x,y)&&/^(aqueduct|reservoir|fountain)$/.test(grid[y][x].type);
function drawAqueduct(gx,gy,baseLift){
  const s=cam.scale, bl=(baseLift||0)*s, H=26, st='#d9c9a4', stS=shade(st,-0.28), stL=shade(st,-0.12);
  const P=(u,v,h)=>{ const p=project(gx+u,gy+v); return {x:p.x,y:p.y-bl-h*s}; };
  const nE=_isAq(gx+1,gy), nW=_isAq(gx-1,gy), nS=_isAq(gx,gy+1), nN=_isAq(gx,gy-1);
  let alongX=(nE||nW)||!(nN||nS), alongY=(nN||nS);
  const flow=grid[gy][gx].flowing, w=0.16;
  // Pfeiler in der Feldmitte (bei Kreuzung einer, sonst zwei Bogenhälften)
  const seg=(u0,v0,u1,v1)=>{                                     // ein Arkadenstück von (u0,v0) nach (u1,v1)
    const dx=u1-u0, dy=v1-v0, ox=dy?w:0, oy=dx?w:0;
    // Bogenwand (vordere Seite)
    const front=[P(u0+ox,v0+oy,0),P(u1+ox,v1+oy,0),P(u1+ox,v1+oy,H),P(u0+ox,v0+oy,H)];
    ctx.fillStyle=dx?stL:stS; poly(front);
    // Bogenöffnung (dunkel, durchscheinend)
    const m0=lerp(front[0],front[1],0.18), m1=lerp(front[0],front[1],0.82), top=H*0.62*s, rr=Math.hypot(m1.x-m0.x,m1.y-m0.y)/2;
    ctx.fillStyle='rgba(40,30,20,.55)'; ctx.beginPath(); ctx.moveTo(m0.x,m0.y); ctx.lineTo(m0.x,m0.y-top); ctx.ellipse((m0.x+m1.x)/2,(m0.y+m1.y)/2-top,rr,rr*0.9,0,Math.PI,0); ctx.lineTo(m1.x,m1.y); ctx.closePath(); ctx.fill();
    // Kanal oben + Wasser
    ctx.fillStyle=shade(st,0.08); poly([P(u0-ox,v0-oy,H),P(u1-ox,v1-oy,H),P(u1+ox,v1+oy,H),P(u0+ox,v0+oy,H)]);
    ctx.fillStyle=flow?'rgba(90,150,190,.95)':'rgba(120,110,90,.6)'; poly([P(u0-ox*0.5,v0-oy*0.5,H+0.3),P(u1-ox*0.5,v1-oy*0.5,H+0.3),P(u1+ox*0.5,v1+oy*0.5,H+0.3),P(u0+ox*0.5,v0+oy*0.5,H+0.3)]);
    if(flow){ const t=(animT*0.8+gx*0.3+gy*0.2)%1, a=P(u0+dx*t,v0+dy*t,H+0.4); ctx.fillStyle='rgba(230,245,255,.8)'; ctx.fillRect(a.x-1*s,a.y-0.4*s,2*s,0.8*s); }
    ctx.fillStyle=shade(st,-0.05); poly([P(u0-ox,v0-oy,H),P(u1-ox,v1-oy,H),P(u1-ox,v1-oy,H+2),P(u0-ox,v0-oy,H+2)]);   // Brüstung hinten
    ctx.fillStyle=shade(st,0.04); poly([P(u0+ox,v0+oy,H),P(u1+ox,v1+oy,H),P(u1+ox,v1+oy,H+2),P(u0+ox,v0+oy,H+2)]);   // Brüstung vorn
  };
  ctx.fillStyle='rgba(0,0,0,.16)'; const sh=P(0.5,0.5,0); ctx.beginPath(); ctx.ellipse(sh.x+6*s,sh.y+3*s,TW*0.34*s,TW*0.12*s,0,0,7); ctx.fill();
  if(alongY){ seg(0.5,nN?0:0.5-w,0.5,0.5); }
  if(alongX){ seg(nW?0:0.5-w,0.5,0.5,0.5); seg(0.5,0.5,nE?1:0.5+w,0.5); }
  if(alongY){ seg(0.5,0.5,0.5,nS?1:0.5+w); }
  return {cx:P(0.5,0.5,0).x, topY:P(0.5,0.5,H+2).y};
}
function drawReservoir(gx,gy,baseLift){
  const { s, P, box } = _mk(gx, gy, baseLift), st='#cdbb94';
  _groundShadow(gx,gy,baseLift,0.44);
  box(0.08,0.08,0.92,0.92,0,10,st,{noTop:true});
  ctx.fillStyle=shade(st,0.1); poly([P(0.08,0.08,10),P(0.92,0.08,10),P(0.92,0.92,10),P(0.08,0.92,10)]);
  const flow=grid[gy][gx].flowing;
  ctx.fillStyle=flow?'#4d8fb5':'#7a7060'; poly([P(0.18,0.18,9),P(0.82,0.18,9),P(0.82,0.82,9),P(0.18,0.82,9)]);
  if(flow){ ctx.strokeStyle='rgba(230,245,255,.5)'; ctx.lineWidth=Math.max(0.6,0.5*s);
    for(let i=0;i<3;i++){ const t=(animT*0.3+i/3)%1, c=P(0.5,0.5,9.2); ctx.globalAlpha=1-t; ctx.beginPath(); ctx.ellipse(c.x,c.y,(3+t*14)*s,(1.5+t*7)*s,0,0,7); ctx.stroke(); } ctx.globalAlpha=1; }
  for(const [u,v] of [[0.08,0.92],[0.92,0.92],[0.92,0.08]]){ const p=P(u,v,10); ctx.fillStyle='#e8dcc0'; ctx.fillRect(p.x-1.4*s,p.y-3*s,2.8*s,3*s); }   // Eckpfosten
  return {cx:P(0.5,0.5,0).x, topY:P(0.5,0.5,13).y};
}
function drawFountain(gx,gy,baseLift){
  const { s, P } = _mk(gx, gy, baseLift);
  const c=isoCorners(gx,gy,baseLift,0), ctr={x:c.bx,y:c.by}; statuePlaza(c,ctr,s);
  const m=P(0.5,0.5,0), flow=grid[gy][gx].flowing;
  ctx.fillStyle='#bfae8a'; ctx.beginPath(); ctx.ellipse(m.x,m.y,13*s,6.5*s,0,0,7); ctx.fill();                 // Beckenrand
  ctx.fillStyle='#d8c9a6'; ctx.beginPath(); ctx.ellipse(m.x,m.y-3*s,13*s,6.5*s,0,0,7); ctx.fill();
  ctx.fillStyle=flow?'#5a9cc2':'#8a8068'; ctx.beginPath(); ctx.ellipse(m.x,m.y-3*s,10.5*s,5*s,0,0,7); ctx.fill();
  ctx.fillStyle='#e8dcc0'; ctx.fillRect(m.x-1.6*s,m.y-14*s,3.2*s,11*s);                                        // Säule mit Schale
  ctx.beginPath(); ctx.ellipse(m.x,m.y-14*s,5*s,2*s,0,0,7); ctx.fill();
  if(flow){ ctx.strokeStyle='rgba(200,230,250,.85)'; ctx.lineWidth=Math.max(0.8,0.7*s); ctx.lineCap='round';
    for(let i=0;i<6;i++){ const a=i/6*Math.PI*2+animT*0.5, ex=m.x+Math.cos(a)*8*s, ey=m.y-3*s+Math.sin(a)*3.8*s;
      ctx.beginPath(); ctx.moveTo(m.x+Math.cos(a)*4.5*s,m.y-14*s+Math.sin(a)*1.6*s); ctx.quadraticCurveTo(m.x+Math.cos(a)*7*s,m.y-15*s,ex,ey); ctx.stroke(); }
    const t=(animT*2)%1; ctx.fillStyle='rgba(230,245,255,'+(0.9-t*0.6).toFixed(2)+')'; ctx.beginPath(); ctx.ellipse(m.x,m.y-16*s-t*4*s,1.2*s,2*s,0,0,7); ctx.fill(); ctx.lineCap='butt'; }
  return {cx:m.x, topY:m.y-20*s};
}
