/* TERRA · aqueduct.js */
// ---- Wasserleitung: Reservoir → Aquädukt → Brunnenhaus ----
// Das Reservoir muss an Wasser grenzen. Aquäduktbögen (wie Straßen per Ziehen gebaut) leiten das Wasser weiter;
// ein angeschlossenes Brunnenhaus versorgt alle Häuser in 5 Feldern Umkreis dauerhaft mit Wasser (ohne Läufer).
// Über Straßen: das Feld bleibt eine Straße und trägt zusätzlich aq='x'|'y' (Verlauf der Leitung, quer zur Straße).
const FOUNTAIN_RANGE=5;
function _aqAllows(t,ax){ return t.type==='aqueduct'||t.type==='reservoir'||t.type==='fountain'||((t.type==='road'||t.type==='roadblock')&&t.aq===ax); }
function aqLink(x,y,dx,dy){ const ax=dx?'x':'y'; return inBounds(x+dx,y+dy)&&_aqAllows(grid[y][x],ax)&&_aqAllows(grid[y+dy][x+dx],ax); }
function _aqLinked(){                                          // BFS vom Reservoir über die Leitung
  const seen=new Set(), q=[];
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const t=grid[y][x];
    if(t.type==='reservoir' && neighbors(x,y).some(([a,b])=>inBounds(a,b)&&grid[b][a].terr==='water')){ q.push([x,y]); seen.add(x+','+y); } }
  while(q.length){ const [x,y]=q.shift();
    for(const [nx,ny] of neighbors(x,y)){ if(!aqLink(x,y,nx-x,ny-y)) continue; const k=nx+','+ny; if(seen.has(k)) continue;
      seen.add(k); if(grid[ny][nx].type!=='fountain') q.push([nx,ny]); } }
  return seen;
}
let _aqSet=new Set();
function tickAqueducts(force){
  if(tickCount%5&&!force) return;
  _aqSet=_aqLinked();
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const t=grid[y][x];
    if(t.type==='aqueduct'||t.type==='fountain'||t.type==='reservoir'||t.aq) t.flowing=_aqSet.has(x+','+y);
    if(t.type!=='fountain'||!t.flowing) continue;
    for(let yy=Math.max(0,y-FOUNTAIN_RANGE);yy<=Math.min(GRID-1,y+FOUNTAIN_RANGE);yy++)for(let xx=Math.max(0,x-FOUNTAIN_RANGE);xx<=Math.min(GRID-1,x+FOUNTAIN_RANGE);xx++){
      const h=grid[yy][xx]; if(h.type==='house') h.water=SERVICE_LIFE; } }
}
// Richtung einer gezogenen Strecke an Stelle i: 'x' | 'y' | null (Ecke) | '' (einzelnes Feld)
function _lineDir(cells,i){ const c=cells[i], p=cells[i-1], n=cells[i+1], h=(p&&p.x!==c.x)||(n&&n.x!==c.x), v=(p&&p.y!==c.y)||(n&&n.y!==c.y); return h&&v?null:h?'x':v?'y':''; }
// Verlauf, in dem ein Aquädukt dieses Straßenfeld überspannen kann, sonst ''
function aqOverRoad(cells,i){ const {x,y}=cells[i], t=grid[y][x];
  if((t.type!=='road'&&t.type!=='roadblock')||t.aq||t.archOf||!buildableTerr(t)) return '';
  const alongX=roadNbr(x-1,y)||roadNbr(x+1,y), alongY=roadNbr(x,y-1)||roadNbr(x,y+1); let d=_lineDir(cells,i);
  if(d==='') d=aqNear(x,y)||(alongY||!alongX?'x':'y');
  if(!d) return '';
  return (d==='x'?alongY||!alongX:alongX||!alongY)?d:''; }
function aqNear(x,y){ const a=(p,q)=>inBounds(p,q)&&/^(aqueduct|reservoir|fountain)$/.test(grid[q][p].type); return a(x-1,y)||a(x+1,y)?'x':a(x,y-1)||a(x,y+1)?'y':''; }
// Verlauf eines vorhandenen Aquäduktfelds, unter dem die gezogene Straße quer hindurchführen kann, sonst ''
function roadUnderAq(cells,i){ const {x,y}=cells[i]; if(grid[y][x].type!=='aqueduct') return '';
  const X=aqLink(x,y,1,0)||aqLink(x,y,-1,0), Y=aqLink(x,y,0,1)||aqLink(x,y,0,-1); if(X&&Y) return ''; const ax=Y?'y':'x', d=_lineDir(cells,i);
  return d===null||d===ax?'':ax; }
function commitAqueduct(cells){
  let built=0;
  for(let i=0;i<cells.length;i++){ const c=cells[i], t=grid[c.y][c.x], over=aqOverRoad(cells,i);
    if(!over&&(t.type!=='empty'||!buildableTerr(t))) continue;
    if(money<BUILD.aqueduct.cost){ flash('Zu wenig Denar — nutze +500'); break; }
    money-=BUILD.aqueduct.cost; if(over) t.aq=over; else buildOn(t,'aqueduct'); built++; }
  if(built&&typeof statExp==='function') statExp(built*BUILD.aqueduct.cost);
  if(built){ updateHUD(); tickAqueducts(true); } return built;
}
// ============================================================
//  ZEICHNEN — Aquädukt: schmale, zweigeschossige Arkade aus Quadern (Vorbild: Segovia, Pont du Gard)
//  Ein Bogen je Feld, die Pfeiler stehen auf den Feldgrenzen: so bleibt die Straße darunter frei.
//  Die Bögen sind echte Löcher, man sieht Landschaft und Läufer dahinter.
// ============================================================
const AQ_W=0.085, AQ_P=0.085, AQ_APEX=21.5, AQ_H1=31, AQ_H2=34.2, AQ_STONE='#d3bd92';
const _aqQ=X=>X?((a,b,h)=>_gP(a,b,h)):((a,b,h)=>_gP(b,a,h));                       // a = entlang der Leitung, b = quer dazu
function _aqBox(X,a0,a1,b0,b1,h0,h1,col){ if(X) _gBox(a0,b0,a1,b1,h0,h1,col); else _gBox(b0,a0,b1,a1,h0,h1,col); }
function _aqHole(Q,b,L,R,z0,sp,rise){ const p=[Q(L,b,z0)]; for(let i=0;i<=16;i++){ const t=i/16*Math.PI; p.push(Q(L+(R-L)*(1-Math.cos(t))/2,b,sp+rise*Math.sin(t))); } p.push(Q(R,b,z0)); return p; }
const _trace=p=>{ p.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)); ctx.closePath(); };
// Quadermauerwerk auf der Vorderseite (einzeln getönte Steine, versetzte Fugen)
function _aqBlocks(Q,a0,a1,b,h0,h1,k,seed){ const rh=2.45;
  ctx.fillStyle=shade(AQ_STONE,k); _gQ([Q(a0,b,h0),Q(a1,b,h0),Q(a1,b,h1),Q(a0,b,h1)],shade(AQ_STONE,k));
  for(let r=0,z=h0;z<h1;z+=rh,r++){ const zt=Math.min(h1,z+rh); for(let i=-1,a=a0-(r%2)*0.045;a<a1;a+=0.09,i++){ const l=Math.max(a0,a), q=Math.min(a1,a+0.09); if(q-l<0.004) continue;
      _gQ([Q(l,b,z),Q(q,b,z),Q(q,b,zt),Q(l,b,zt)],shade(AQ_STONE,k+(rng2(seed+i*13+Math.round(a0*50),r*7+3)-0.5)*0.17));
      const A=Q(l,b,zt), B=Q(q,b,zt), C=Q(l,b,z); ctx.strokeStyle='rgba(74,54,28,.42)'; ctx.lineWidth=0.22; ctx.beginPath(); ctx.moveTo(B.x,B.y); ctx.lineTo(A.x,A.y); ctx.lineTo(C.x,C.y); ctx.stroke();
      ctx.strokeStyle='rgba(255,246,220,.3)'; ctx.lineWidth=0.16; ctx.beginPath(); ctx.moveTo(A.x,A.y+0.24); ctx.lineTo(B.x,B.y+0.24); ctx.stroke(); } } }
// Arkadenstück von a0 bis a1; p0/p1 = Pfeilerbreiten; end = Stirnseite sichtbar
function _aqSpan(X,a0,a1,p0,p1,end,flow,seed,win){
  const Q=_aqQ(X), b0=0.5-AQ_W, b1=0.5+AQ_W, k=X?-0.05:-0.27, L=a0+p0, R=a1-p1, full=a1-a0>0.7, rise=full?10:Math.min(6,(R-L)*22), sp=AQ_APEX-rise;
  const n=full?4:Math.max(1,Math.round((a1-a0)*4)), cw=(a1-a0)/n, holes=[[L,R,0,sp,rise]]; for(let i=0;i<n;i++) holes.push([a0+cw*(i+0.23),a0+cw*(i+0.77),25,27.6,2.1]);
  // Schatten am Boden: Pfeiler und das leichte Band der Leitung
  _gQ([Q(a0,b1,0),Q(a1,b1,0),Q(a1,b1+0.13,0),Q(a0,b1+0.13,0)],'rgba(24,18,6,.10)'); for(const [q0,q1] of [[a0,L],[R,a1]]) _gQ([Q(q0,b0,0),Q(Math.min(1,q1+0.05),b0,0),Q(Math.min(1,q1+0.05),b1+0.13,0),Q(q0,b1+0.13,0)],'rgba(24,18,6,.24)');
  // Laibungen: nur die Tiefe des Bogens, dahinter bleibt es offen
  for(const [l,r,z,s,h] of holes){ const F=_aqHole(Q,b1,l,r,z,s,h), B=_aqHole(Q,b0,l,r,z,s,h); ctx.save(); ctx.beginPath(); _trace(F); ctx.clip();
    ctx.beginPath(); _trace(F); _trace(B); if(!z) _trace([Q(l,b0,0),Q(r,b0,0),Q(r,b1,0),Q(l,b1,0)]); ctx.clip('evenodd');   // Boden im Durchgang bleibt frei
    const y=F[0].y, g=ctx.createLinearGradient(0,y-(s+h-z),0,y); g.addColorStop(0,'#5e4a2e'); g.addColorStop(0.5,X?'#8a7048':'#a3875a'); g.addColorStop(1,X?'#a08458':'#b89a68'); ctx.fillStyle=g; ctx.fillRect(-60,-60,120,120);
    ctx.strokeStyle='rgba(50,34,14,.4)'; ctx.lineWidth=0.22; for(let q=z+2.45;q<s;q+=2.45){ const A=Q(l,b0,q), C=Q(l,b1,q); ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(C.x,C.y); ctx.stroke(); }
    ctx.restore(); }
  // Vorderwand mit ausgesparten Bögen
  ctx.save(); ctx.beginPath(); _trace([Q(a0,b1,0),Q(a1,b1,0),Q(a1,b1,AQ_H1),Q(a0,b1,AQ_H1)]); for(const h of holes) _trace(_aqHole(Q,b1,...h)); ctx.clip('evenodd');
  _aqBlocks(Q,a0,a1+(end?0:0.004),b1,0,AQ_H1,k,seed);
  for(let i=0;i<7;i++){ const a=a0+(a1-a0)*rng2(i*3,seed+1), p=Q(a,b1,30.5); ctx.fillStyle='rgba(66,58,36,.16)'; ctx.fillRect(p.x-0.5,p.y,0.9,3+rng2(seed,i)*7); }      // Kalk- und Wasserspuren
  for(let i=0;i<70;i++){ const a=rng2(i*7,seed)<0.5?a0+p0*rng2(i,4):a1-p1*rng2(i,9), p=Q(a,b1,Math.pow(rng2(seed,i*3),2)*6); _gE(p.x,p.y,0.5,0.4,['rgba(86,104,48,.5)','rgba(112,126,64,.42)','rgba(60,76,36,.45)'][i%3]); }   // Moos am Fuß
  ctx.restore();
  // Keilsteine mit betontem Schlussstein
  const vous=(l,r,s,h,m,t)=>{ const pt=(u,o)=>{ const a=u*Math.PI, c=(l+r)/2, w=(r-l)/2+o*0.022; return Q(c-Math.cos(a)*w,b1,s+Math.sin(a)*(h+o)); };
    for(let i=0;i<m;i++){ const u0=i/m, u1=(i+1)/m, key=i===(m-1)/2, o=t*(key?1.4:1); _gQ([pt(u0,0),pt(u1,0),pt(u1,o),pt(u0,o)],shade(AQ_STONE,k+(key?0.16:i%2?0.1:0.01))); ctx.strokeStyle='rgba(70,48,22,.55)'; ctx.lineWidth=0.2; ctx.beginPath(); const A=pt(u0,0), B=pt(u0,o); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke(); }
    ctx.beginPath(); for(let i=0;i<=16;i++){ const p=pt(i/16,t); i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y); } ctx.stroke(); };
  vous(L,R,sp,rise,full?15:9,1.7); for(let i=1;i<holes.length;i++) vous(holes[i][0],holes[i][1],27.6,2.1,5,0.65);
  if(end){ const e=(h0,h1,c)=>_gQ([Q(a1,b1,h0),Q(a1,b0,h0),Q(a1,b0,h1),Q(a1,b1,h1)],c), kk=X?-0.3:-0.08; e(0,AQ_H1,shade(AQ_STONE,kk)); ctx.strokeStyle='rgba(60,42,18,.4)'; ctx.lineWidth=0.22; for(let z=2.45;z<AQ_H1;z+=2.45){ const A=Q(a1,b1,z), B=Q(a1,b0,z); ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke(); } }
  // Sockel und Kämpfer der Pfeiler, Gesimse
  for(const [q0,q1,e0,e1] of [[a0,L,0,0.014],[R,a1,0.014,0]]) if(q1-q0>0.02){ _aqBox(X,q0-e0,q1+e1,b0-0.02,b1+0.02,0,1.9,shade2(AQ_STONE,-0.08)); if(full){ _aqBox(X,q0-e0*0.6,q1+e1*0.6,b1-0.01,b1+0.012,sp-1.1,sp-0.1,shade2(AQ_STONE,0.1)); } }
  _aqBox(X,a0,a1,b1-0.02,b1+0.014,23.4,24.5,shade2(AQ_STONE,0.1));
  _aqChannel(X,a0,a1,flow,win,end);
  if(seed%4===0) for(let i=0;i<44;i++){ const t=rng2(i*5,seed), p=Q(a0+0.015+rng2(seed,i)*0.085,b1,34-t*22); _gE(p.x+Math.sin(t*9)*0.7,p.y,0.7,0.52,GREEN[Math.floor(rng2(i,2)*4.9)],i); }   // Efeu
}
// Wasserrinne (specus) mit Brüstungen
function _aqChannel(X,a0,a1,flow,win,end){ const Q=_aqQ(X), b0=0.5-AQ_W, b1=0.5+AQ_W, e=end?0:0.004, c=shade2(AQ_STONE,0.12);
  _aqBox(X,a0,a1+e,b0-0.012,b1+0.018,AQ_H1-0.5,AQ_H1+0.5,c); _aqBox(X,a0,a1+e,b0,b0+0.035,AQ_H1+0.5,AQ_H2,c);
  _gQ([Q(a0,b0+0.035,32.9),Q(a1+e,b0+0.035,32.9),Q(a1+e,b1-0.03,32.9),Q(a0,b1-0.03,32.9)],flow?(win>0.5?'#a9cbd8':'#4b97bb'):'#8d7c5c'); if(flow) _gQ([Q(a0,b0+0.045,32.9),Q(a1+e,b0+0.045,32.9),Q(a1+e,b0+0.07,32.9),Q(a0,b0+0.07,32.9)],'rgba(208,238,248,.6)');
  _aqBox(X,a0,a1+e,b1-0.03,b1,AQ_H1+0.5,AQ_H2,c); const n=Math.round((a1-a0)*8); ctx.strokeStyle='rgba(80,58,28,.45)'; ctx.lineWidth=0.2; for(let i=1;i<n;i++){ const a=a0+(a1-a0)*i/n, A=Q(a,b1,AQ_H1+0.5), B=Q(a,b1,AQ_H2), C=Q(a,b1-0.03,AQ_H2); ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.lineTo(C.x,C.y); ctx.stroke(); }
  if(win>0) for(const b of [b0,b1-0.03]) _gQ([Q(a0,b,AQ_H2+0.2),Q(a1+e,b,AQ_H2+0.2),Q(a1+e,b+0.033,AQ_H2+0.2),Q(a0,b+0.033,AQ_H2+0.2)],'rgba(242,246,252,'+(0.85*win).toFixed(2)+')'); }
const _aqBody=t=>t&&(t.type==='aqueduct'||t.type==='reservoir'||!!t.aq);
function _aqInfo(x,y){ const t=grid[y][x], l=[aqLink(x,y,0,-1),aqLink(x,y,1,0),aqLink(x,y,0,1),aqLink(x,y,-1,0)];      // N, O, S, W
  const c=i=>{ const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][i]; return l[i]&&_aqBody(grid[y+dy][x+dx])&&_fortElev(x+dx,y+dy)>=_fortElev(x,y); };
  const X=l[1]||l[3], Y=l[0]||l[2], straight=t.aq?t.aq:(X&&Y)?'':Y?'y':'x'; return {l,straight,ce:c(1),cs:c(2)}; }
function drawAqueduct(gx,gy,baseLift){
  const s=cam.scale, N=project(gx,gy), oy=N.y-(baseLift||0)*s, I=_aqInfo(gx,gy), t=grid[gy][gx], flow=!!t.flowing, win=Math.round(winterAmount(tickCount)*2)/2, v=Math.floor(hash01(gx+3,gy+8)*8);
  detailSprite('aq'+[I.straight,I.l.map(Number).join(''),+I.ce,+I.cs,+flow,win,v].join('_'),N.x,oy,s,[-36,-40,36,36],()=>{
    if(I.straight){ const X=I.straight==='x'; _aqSpan(X,0,1,AQ_P,AQ_P,!(X?I.ce:I.cs),flow,v,win); return; }
    const h=0.5-AQ_W, H=0.5+AQ_W, [n,e,so,w]=I.l;                                   // Ecke, Abzweig oder Kreuzung: Mittelpfeiler mit halben Bögen
    if(n) _aqSpan(false,0,h,AQ_P,0,false,flow,v+1,win); if(w) _aqSpan(true,0,h,AQ_P,0,false,flow,v+2,win);
    _aqPier(h,H,I.l,flow,win,v);
    if(e) _aqSpan(true,H,1,0,AQ_P,!I.ce,flow,v+3,win); if(so) _aqSpan(false,H,1,0,AQ_P,!I.cs,flow,v+5,win); });
  if(flow&&!SILH&&win<0.5&&s>0.5) _aqGlints(gx,gy,N.x,oy,s,I);
  const c=_gP(0.5,0.5,AQ_H2); return {cx:N.x+c.x*s, topY:oy+c.y*s};
}
function _aqPier(h,H,l,flow,win,v){ const P=_gP;
  _gQ([P(h,h,0),P(H+0.1,h,0),P(H+0.1,H+0.06,0),P(h,H+0.06,0)],'rgba(24,18,6,.24)'); _aqBlocks(_aqQ(true),h,H,H,0,AQ_H1,-0.05,v); _aqBlocks(_aqQ(false),h,H,H,0,AQ_H1,-0.27,v+4);
  _gBox(h-0.02,h-0.02,H+0.02,H+0.02,0,1.9,shade2(AQ_STONE,-0.08)); for(const z of [23.4,AQ_H1-0.5]) _gBox(h-0.012,h-0.012,H+0.014,H+0.014,z,z+1,shade2(AQ_STONE,0.1));
  _aqBlocks(_aqQ(true),h,H,H,24.4,AQ_H1-0.5,-0.05,v); _aqBlocks(_aqQ(false),h,H,H,24.4,AQ_H1-0.5,-0.27,v+4);
  const c=shade2(AQ_STONE,0.12), z=AQ_H1+0.5, w=0.034; _gQ([P(h,h,32.9),P(H,h,32.9),P(H,H,32.9),P(h,H,32.9)],flow?(win>0.5?'#a9cbd8':'#4b97bb'):'#8d7c5c');
  if(!l[0]) _gBox(h,h,H,h+w,z,AQ_H2,c); if(!l[3]) _gBox(h,h,h+w,H,z,AQ_H2,c); if(!l[1]) _gBox(H-w,h,H,H,z,AQ_H2,c); if(!l[2]) _gBox(h,H-w,H,H,z,AQ_H2,c); }
function _aqGlints(gx,gy,ox,oy,s,I){ const seg=I.straight?[[I.straight==='x',0,1]]:[[false,I.l[0]?0:0.5,I.l[2]?1:0.5],[true,I.l[3]?0:0.5,I.l[1]?1:0.5]];
  ctx.fillStyle='rgba(236,250,255,.85)'; for(const [X,a0,a1] of seg) for(let i=0;i<3;i++){ const t=(animT*0.55+i/3+gx*0.37+gy*0.21)%1, a=a0+(a1-a0)*t, p=_aqQ(X)(a,0.5+Math.sin(i*4+gx)*0.025,33), q=_aqQ(X)(Math.min(a1,a+0.07),0.5+Math.sin(i*4+gx)*0.025,33); ctx.lineWidth=Math.max(0.5,0.4*s); ctx.strokeStyle='rgba(236,250,255,.8)'; ctx.beginPath(); ctx.moveTo(ox+p.x*s,oy+p.y*s); ctx.lineTo(ox+q.x*s,oy+q.y*s); ctx.stroke(); } }
// Umriss-Quader für die Lichtkarte: Pfeiler + schwebende Rinne
function aqBoxes(x,y,e){ const I=_aqInfo(x,y), s=cam.scale, a=0.5-AQ_W, b=0.5+AQ_W, B=(X,a0,a1,z,H)=>X?{x0:x+a0,x1:x+a1,y0:y+a,y1:y+b,e:e+z*s,H}:{x0:x+a,x1:x+b,y0:y+a0,y1:y+a1,e:e+z*s,H};
  const out=[], arm=(X,a0,a1)=>out.push(B(X,a0,a1,22,12)); if(I.straight){ const X=I.straight==='x'; arm(X,0,1); out.push(B(X,0,AQ_P,0,22),B(X,1-AQ_P,1,0,22)); }
  else { if(I.l[0]||I.l[2]) arm(false,I.l[0]?0:a,I.l[2]?1:b); if(I.l[1]||I.l[3]) arm(true,I.l[3]?0:a,I.l[1]?1:b); out.push(B(true,a,b,0,34)); } return out; }

// ---- Reservoir: Klärbecken mit rundem Wasserschloss und hölzernem Schöpfrad ----
function _resWheel(x,y){ const l=[aqLink(x,y,1,0),aqLink(x,y,0,1)]; return !l[1]?'x':!l[0]?'y':''; }                       // Rad vor der Front ohne Leitung
function drawReservoir(gx,gy,baseLift){
  const s=cam.scale, N=project(gx,gy), oy=N.y-(baseLift||0)*s, t=grid[gy][gx], flow=!!t.flowing, win=Math.round(winterAmount(tickCount)*2)/2, I=_aqInfo(gx,gy), wh=_resWheel(gx,gy);
  detailSprite('res'+[I.l.map(Number).join(''),+I.ce,+I.cs,+flow,win,wh].join('_'),N.x,oy,s,[-36,-46,38,38],()=>_resArt(I,flow,win,wh));
  if(wh) _resWheelDraw(N.x,oy,s,wh==='x',flow&&win<0.5);
  if(flow&&!SILH&&win<0.5) _resWater(N.x,oy,s,wh);
  const c=_gP(0.5,0.5,44); return {cx:N.x+c.x*s, topY:oy+c.y*s};
}
function _resArt(I,flow,win,wh){ const P=_gP, M='#dccba6', a=0.05, z=0.95, wat=!flow?'#8d8264':win>0.5?'#b9d5df':'#3f8db2', c=P(0.5,0.5);
  _gQ([P(0.03,0.05,0),P(1.02,0.05,0),P(1.02,1.02,0),P(0.05,1.02,0)],'rgba(24,18,6,.25)'); _gBox(0.02,0.02,0.98,0.98,0,1.5,'#b9a67e');
  for(const X of [true,false]){ const Q=_aqQ(X), k=X?-0.05:-0.27; _aqBlocks(Q,a,z,z,1.5,8,k,X?3:11);                                            // Beckenwand mit Blendbögen
    for(let i=0;i<6;i++){ const l=a+0.035+i*0.14, r=l+0.095, F=_aqHole(Q,z,l,r,2.4,4.8,1.7); ctx.fillStyle=X?'#7d6846':'#5d4c32'; ctx.beginPath(); _trace(F); ctx.fill(); ctx.strokeStyle=shade('#b06a46',k); ctx.lineWidth=0.55; ctx.beginPath(); F.slice(1,-1).forEach((p,j)=>j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.stroke(); } }
  _gBox(a-0.02,a-0.02,z+0.02,z+0.02,8,9.2,'#e9ddc0'); const q=(d,h,col)=>_gQ([P(a+d,a+d,h),P(z-d,a+d,h),P(z-d,z-d,h),P(a+d,z-d,h)],col);
  q(0.06,9.2,'#8f7d59'); ctx.save(); ctx.beginPath(); _trace([P(a+0.06,a+0.06,9.2),P(z-0.06,a+0.06,9.2),P(z-0.06,z-0.06,9.2),P(a+0.06,z-0.06,9.2)]); ctx.clip();
  _gQ([P(a+0.06,a+0.06,9.2),P(z,a+0.06,9.2),P(z,a+0.06,6.4),P(a+0.06,a+0.06,6.4)],'#c2ae84'); _gQ([P(a+0.06,a+0.06,9.2),P(a+0.06,z,9.2),P(a+0.06,z,6.4),P(a+0.06,a+0.06,6.4)],'#a08c64'); q(0.06,6.4,wat); q(0.13,6.4,flow&&win<0.5?'#357fa6':wat);
  if(flow) for(let i=0;i<16;i++){ const p=P(0.14+rng2(i,3)*0.72,0.14+rng2(5,i)*0.72,6.4); _gE(p.x,p.y,1.6+rng2(i,i)*1.6,0.3,'rgba(214,238,248,.42)'); }
  if(win<0.5&&flow) for(const [u,v] of [[0.2,0.62],[0.24,0.68],[0.72,0.2]]){ const p=P(u,v,6.4); _gE(p.x,p.y,1.3,0.7,'#5b8e3e'); _gE(p.x+0.3,p.y-0.4,0.5,0.45,'#f3c6d4'); } ctx.restore();   // Seerosen
  if(I.l[0]) _aqSpan(false,0,0.32,AQ_P,0.02,false,flow,1,win); if(I.l[3]) _aqSpan(true,0,0.32,AQ_P,0.02,false,flow,2,win);
  // rundes Wasserschloss
  const R=9.6, y0=c.y-5.6; _gE(c.x+1,y0+0.6,R+2.4,(R+2.4)/2,'rgba(16,40,52,.35)'); _drumG(c.x,y0,R+1.6,3,'#cbb98f'); _drumG(c.x,y0-3,R,25,'#dccba6');
  ctx.save(); ctx.beginPath(); ctx.ellipse(c.x,y0-3,R,R/2,0,0,Math.PI); ctx.lineTo(c.x-R,y0-28); ctx.ellipse(c.x,y0-28,R,R/2,0,Math.PI,0,true); ctx.closePath(); ctx.clip();
  const pt=(an,h,r)=>({x:c.x+Math.cos(an)*(r||R),y:y0-3-h+Math.sin(an)*(r||R)/2}), ring=(h,col,w)=>{ ctx.strokeStyle=col; ctx.lineWidth=w; ctx.beginPath(); ctx.ellipse(c.x,y0-3-h,R,R/2,0,0,Math.PI); ctx.stroke(); };
  for(let r=0;r<10;r++){ ring(r*2.5+1,'rgba(84,62,32,.38)',0.24); for(let i=0;i<13;i++){ const an=(i+(r%2)/2)/13*Math.PI, p=pt(an,r*2.5+1), o=pt(an,r*2.5+3.5); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(o.x,o.y); ctx.stroke(); } }
  ring(18.6,'#a4553a',1.7); ring(18.6,'#e2c98f',0.35); ring(3.4,'#a4553a',0.9);
  for(const an of [0.42,1.03,1.571,2.11,2.72]){ const w=0.2, F=[]; for(let i=0;i<=12;i++){ const t=i/12*Math.PI; F.push(pt(an+Math.cos(t)*w,11+Math.sin(t)*3.6)); } ctx.fillStyle='#4a3a26'; ctx.beginPath(); const l=pt(an+w,5), r=pt(an-w,5); ctx.moveTo(l.x,l.y); F.forEach(p=>ctx.lineTo(p.x,p.y)); ctx.lineTo(r.x,r.y); ctx.fill(); ctx.strokeStyle='#c98a62'; ctx.lineWidth=0.7; ctx.beginPath(); F.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.stroke(); }   // Nischen
  ctx.restore();
  for(const an of [0.1,0.725,1.3,1.84,2.42,3.04]){ const p=pt(an,0,R+0.5); ctx.fillStyle=_marbleG(p.x-0.95,p.x+0.95,shade2('#efe4ca',-0.02-0.16*(Math.cos(an)+1)/2)); ctx.fillRect(p.x-0.85,p.y-20.6,1.7,20.6); ctx.fillStyle='#f0e6cd'; ctx.fillRect(p.x-1.25,p.y-21.6,2.5,1.2); ctx.fillRect(p.x-1.2,p.y-0.9,2.4,1.1); }   // Halbsäulen
  _drumG(c.x,y0-24.6,R+1.2,1.1,'#efe4ca'); _drumG(c.x,y0-28,R+0.7,1,'#efe4ca'); _drumG(c.x,y0-29,R,2.6,'#dccba6');
  _gE(c.x,y0-31.6,R-1.3,(R-1.3)/2,'#8a7853'); _gE(c.x,y0-31,R-1.6,(R-1.6)/2-0.2,wat); if(flow) _gE(c.x-2,y0-31.8,4.4,1.1,'rgba(220,242,250,.5)');
  if(win>0){ ctx.strokeStyle='rgba(242,246,252,'+(0.85*win).toFixed(2)+')'; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(c.x,y0-31.8,R-0.6,R/2-0.3,0,0,7); ctx.stroke(); }
  for(const an of [1.03,2.11]){ const p=pt(an,6.6,R+0.9); _gE(p.x,p.y,1.5,1.55,'#b8892f'); _gE(p.x-0.2,p.y-0.2,1,1.05,'#e2b750'); _gE(p.x,p.y+0.6,0.5,0.4,'#4a3210'); ctx.fillStyle='#4a3210'; ctx.fillRect(p.x-0.6,p.y-0.5,0.35,0.3); ctx.fillRect(p.x+0.25,p.y-0.5,0.35,0.3); }   // bronzene Löwenköpfe
  if(I.l[1]) _aqSpan(true,0.7,1,0.02,AQ_P,!I.ce,flow,3,win); if(I.l[2]) _aqSpan(false,0.7,1,0.02,AQ_P,!I.cs,flow,5,win);
  for(const [u,v] of [[a,z],[z,z],[z,a]]) { _gBox(u-0.045,v-0.045,u+0.045,v+0.045,0,11,'#e3d5b4'); _gBox(u-0.06,v-0.06,u+0.06,v+0.06,11,12,'#f0e6cd'); const p=P(u,v,13.3); _ball(p.x,p.y,1.4,'#e9dcbc'); }
}
// Schöpfrad: a = entlang der Front, dreht sich nur bei Wasseranschluss
function _resWheelDraw(ox,oy,s,X,on){ const C=0.3, V=0.86, hc=18.4, r=12, Q=(a,b,h)=>{ const p=_aqQ(X)(a,b,h); return {x:ox+p.x*s,y:oy+p.y*s}; }, W=(an,rr,b)=>Q(C+Math.cos(an)*rr/45,b,hc+Math.sin(an)*rr), rot=on?animT*0.5:0.2, L=(A,B,c,w)=>{ ctx.strokeStyle=c; ctx.lineWidth=w*s; ctx.beginPath(); ctx.moveTo(A.x,A.y); ctx.lineTo(B.x,B.y); ctx.stroke(); };
  ctx.lineCap='round'; const ring=(b,rr,c,w)=>{ ctx.strokeStyle=c; ctx.lineWidth=w*s; ctx.beginPath(); for(let i=0;i<=28;i++){ const p=W(i/28*6.2832,rr,b); i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y); } ctx.stroke(); };
  const frame=b=>{ for(const d of [-0.13,0.13]) L(Q(C+d,b,b>V?8.8:6.4),Q(C,b,hc+0.6),'#5b3c20',1.25); };
  frame(V-0.075); ring(V-0.045,r,'#5b3c20',0.9); ring(V-0.045,r*0.55,'#5b3c20',0.5);
  for(let i=0;i<12;i++){ const an=rot+i*0.5236, A=W(an,r,V-0.045), B=W(an,r,V+0.045), c=W(an,r+0.4,V); L(W(an,1.4,V-0.045),A,'#6b4826',0.55); L(A,B,'#8a5f34',1.5); if(on&&Math.sin(an)>-0.4&&Math.cos(an)<0.3){ ctx.fillStyle='rgba(120,190,216,.9)'; ctx.beginPath(); ctx.ellipse(c.x,c.y-0.5*s,1.1*s,0.5*s,0,0,7); ctx.fill(); } }
  for(let i=0;i<12;i++){ const an=rot+i*0.5236; L(W(an,1.2,V+0.045),W(an,r,V+0.045),i%2?'#9a6c3c':'#7f5630',0.6); } ring(V+0.045,r,'#94673a',1.05); ring(V+0.045,r-1.5,'#a87c4a',0.35); ring(V+0.045,r*0.55,'#8a5f34',0.55);
  frame(V+0.085); const h=Q(C,V+0.09,hc); ctx.fillStyle='#4a3019'; ctx.beginPath(); ctx.arc(h.x,h.y,1.7*s,0,7); ctx.fill(); ctx.fillStyle='#c79a3a'; ctx.beginPath(); ctx.arc(h.x-0.2*s,h.y-0.2*s,0.9*s,0,7); ctx.fill();
  // Holzrinne vom Rad zum Wasserschloss
  const A=Q(C+0.04,V,hc+r-0.6), B=X?Q(0.44,0.68,hc+r-2.6):Q(0.44,0.68,hc+r-2.6); L(A,B,'#6b4826',2.2); L({x:A.x,y:A.y-0.6*s},{x:B.x,y:B.y-0.6*s},on?'#7fc0dc':'#a88454',1); ctx.lineCap='butt'; }
function _resWater(ox,oy,s,wh){ const P=(x,y)=>({x:ox+x*s,y:oy+(16+y)*s}); ctx.lineCap='round';
  for(const an of [1.03,2.11]){ if(wh==='x'&&an>1.5||wh==='y'&&an<1.5) continue; const x=Math.cos(an)*10.5, y=-15.2+Math.sin(an)*5.2, a=P(x,y+0.4), b=P(x*1.42,y+9.6), m=P(x*1.4,y+1.4); ctx.strokeStyle='rgba(206,234,246,.9)'; ctx.lineWidth=Math.max(0.7,0.9*s); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.quadraticCurveTo(m.x,m.y,b.x,b.y); ctx.stroke();
    for(let i=0;i<2;i++){ const t=(animT*0.8+i/2)%1; ctx.globalAlpha=1-t; ctx.lineWidth=Math.max(0.5,0.35*s); ctx.beginPath(); ctx.ellipse(b.x,b.y,(1+t*3.6)*s,(0.5+t*1.8)*s,0,0,7); ctx.stroke(); } ctx.globalAlpha=1; }
  ctx.lineCap='butt'; }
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
  // Zulauf: Wasserstrahl aus der Rinne des angrenzenden Aquädukts in das Becken
  if(flow&&!SILH) for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]]){ if(!aqLink(gx,gy,dx,dy)) continue; const a=P(0.5+dx*0.49,0.5+dy*0.49,32), b=P(0.5+dx*0.17,0.5+dy*0.17,4), k=P(0.5+dx*0.24,0.5+dy*0.24,31);
    ctx.lineCap='round'; for(const [w,c] of [[2.6,'rgba(120,186,214,.75)'],[1.1,'rgba(232,248,255,.9)']]){ ctx.strokeStyle=c; ctx.lineWidth=w*s; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.quadraticCurveTo(k.x,k.y,b.x,b.y); ctx.stroke(); }
    const t=(animT*1.4)%1; ctx.globalAlpha=1-t; ctx.lineWidth=Math.max(0.5,0.4*s); ctx.beginPath(); ctx.ellipse(b.x,b.y,(1+t*3)*s,(0.5+t*1.5)*s,0,0,7); ctx.stroke(); ctx.globalAlpha=1; ctx.lineCap='butt'; }
  return {cx:m.x, topY:m.y-20*s};
}
