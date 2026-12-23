/* TERRANOVA · place.js — Bauen mit Vorschau: Gebäude erst auf der Karte ansehen, verschieben, dann bestätigen.
   Straße, Brücke, Mauer und Aquädukt werden weiter gezogen, Abriss und Sperre wirken weiter sofort. */
const GH={ x:0, y:0, chk:null, reach:null, key:'', mode:null, sx:0, sy:0, ox:0, oy:0, moved:false, px:0, py:0, step:null, near:null, c:null, bk:'' };
const _GH_NO=/^(hand|raze|roadblock|road|bridge|wall|aqueduct)$/;
function ghostTool(){ return !_GH_NO.test(tool)&&!!BUILD[tool]; }

// ---- Rückgängig: letzte Bauten mit voller Erstattung (bis zum Beenden des Bauens) ----
const UNDO=[]; let _undoGrid=null;
function undoSnap(cells){ return cells.filter(c=>inBounds(c.x,c.y)).map(c=>({x:c.x,y:c.y,old:JSON.stringify(grid[c.y][c.x])})); }
function undoPush(snap,cost,label){ if(_undoGrid!==grid){ UNDO.length=0; _undoGrid=grid; }
  const tiles=snap.filter(t=>JSON.stringify(grid[t.y][t.x])!==t.old).map(t=>({...t,type:grid[t.y][t.x].type,aq:grid[t.y][t.x].aq}));
  if(!tiles.length) return; UNDO.push({tiles,cost,label}); if(UNDO.length>20) UNDO.shift(); ghostUI(); }
function undoLast(){ if(_undoGrid!==grid) UNDO.length=0; const u=UNDO.pop(); if(!u){ ghostUI(); return; }
  if(u.tiles.some(t=>grid[t.y][t.x].type!==t.type||grid[t.y][t.x].aq!==t.aq)){ flash('Lässt sich nicht mehr rückgängig machen'); ghostUI(); return; }   // inzwischen abgerissen, abgebrannt, überbaut …
  for(const t of u.tiles) grid[t.y][t.x]=JSON.parse(t.old);
  money+=u.cost; if(typeof statExp==='function') statExp(-u.cost); tickAqueducts(true); updateHUD(); flash('Rückgängig: '+u.label+', +'+nf(u.cost)+' D');
  if(ghostTool()&&u.at) ghostTo(u.at[0],u.at[1]); GH.step=null; GH.key=''; ghostUI(); _lastSig=null; }

// ---- Lage und Prüfung ----
function ghostCells(){ if(tool==='arch'){ const p=inBounds(GH.x,GH.y)?archPlan(GH.x,GH.y):{why:1}, d=p.why?'x':p.dir; return archTiles(GH.x-(d==='x'?1:0),GH.y-(d==='y'?1:0),d).map(([x,y])=>({x,y})); }
  const [w,h]=footOf(tool), out=[]; for(let j=0;j<h;j++)for(let i=0;i<w;i++) out.push({x:GH.x+i,y:GH.y+j}); return out; }
function ghostTo(x,y){ const [w,h]=footOf(tool); x=Math.max(0,Math.min(GRID-w,x)); y=Math.max(0,Math.min(GRID-h,y)); if(x===GH.x&&y===GH.y) return false; GH.x=x; GH.y=y; ghostUI(); return true; }
function ghostAtCell(gx,gy){ const [w,h]=footOf(tool); return ghostTo(gx-((w-1)>>1),gy-((h-1)>>1)); }
// Wirkung an dieser Stelle: {r (Umkreis), hits (betroffene Gebäude), text, bad}
function ghostReach(type,x,y){
  const [w,h]=footOf(type), d=BUILD[type], hits=[], S=n=>n+(n===1?' Haus':' Häuser');
  const area=r=>{ for(let b=Math.max(0,y-r);b<=Math.min(GRID-1,y+h-1+r);b++)for(let a=Math.max(0,x-r);a<=Math.min(GRID-1,x+w-1+r);a++) if(grid[b][a].type==='house') hits.push([a,b]); };
  if(type==='fountain'){ area(FOUNTAIN_RANGE); return {r:FOUNTAIN_RANGE,hits,text:'Versorgt '+S(hits.length)+' im Umkreis'}; }
  if(type==='horreum'){ area(HORREUM_RANGE); return {r:HORREUM_RANGE,hits,text:'Vorrat für '+S(hits.length)+' im Umkreis'}; }
  if(d.deco){ area(d.range); return {r:d.range,hits,text:'Verschönert '+S(hits.length)}; }
  if(d.service){                                                          // Läufer: Häuser an Straßen in Laufweite
    const all=d.service==='fire'||d.service==='eng', seen=new Set(), found=new Set(), q=[], own=(a,b)=>a>=x&&a<x+w&&b>=y&&b<y+h, road=(a,b)=>inBounds(a,b)&&/^(road|gate)$/.test(grid[b][a].type);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++) for(const [a,b] of neighbors(x+i,y+j)) if(!own(a,b)&&road(a,b)&&!seen.has(a+','+b)){ seen.add(a+','+b); q.push([a,b,0]); }
    while(q.length){ const [a,b,n]=q.shift(); for(const [p,o] of neighbors(a,b)){ if(!inBounds(p,o)) continue; const t=grid[o][p].type, k=p+','+o;
        if(all?riskable(t):t==='house'){ if(!found.has(k)){ found.add(k); hits.push([p,o]); } } else if(n<15&&road(p,o)&&!seen.has(k)){ seen.add(k); q.push([p,o,n+1]); } } }
    return {r:0,hits,text:all?'Schützt '+hits.length+' Gebäude in Laufweite':S(hits.length)+' in Laufweite'}; }
  if(DECO_UGLY[type]!=null){ area(UGLY_RANGE); if(hits.length) return {r:UGLY_RANGE,hits,text:'Stört '+S(hits.length)+' in der Nähe',bad:true}; return {r:0,hits,text:''}; }
  if(type==='house'){ for(let b=Math.max(0,y-FOUNTAIN_RANGE);b<=Math.min(GRID-1,y+FOUNTAIN_RANGE);b++)for(let a=Math.max(0,x-FOUNTAIN_RANGE);a<=Math.min(GRID-1,x+FOUNTAIN_RANGE);a++) if(grid[b][a].type==='fountain'&&grid[b][a].flowing) return {r:0,hits:[],text:'Wasser kommt vom Brunnenhaus'}; }
  return {r:0,hits,text:''};
}
function ghostRefresh(){ GH.chk=checkPlace(tool,GH.x,GH.y); GH.reach=ghostReach(tool,GH.x,GH.y); }

// ---- Startplatz und nächster Platz ----
const _good=(x,y)=>{ const [w,h]=footOf(tool); if(x<0||y<0||x+w>GRID||y+h>GRID) return 9; const c=checkPlace(tool,x,y); if(!c.ok) return c.why==='Zu wenig Denar'?5:9; let s=c.warn?4:0;
  if(tool==='gate'&&!roadNbr(x,y)) s+=3; if(tool==='tower'&&grid[y][x].type!=='wall') s+=3; return s; };
function ghostStart(){ const r=stageEl.getBoundingClientRect(); let p=GH.near; GH.near=null; if(!p){ const c=screenToGrid(r.width/2,r.height*0.44); p=[c.gx,c.gy]; }
  const [w,h]=footOf(tool), bx=Math.max(0,Math.min(GRID-w,p[0]-((w-1)>>1))), by=Math.max(0,Math.min(GRID-h,p[1]-((h-1)>>1))); let best=null, bs=1e9;
  for(let dy=-7;dy<=7;dy++)for(let dx=-7;dx<=7;dx++){ const g=_good(bx+dx,by+dy); if(g>=9) continue; const s=g*2+Math.hypot(dx,dy)*(w*h>1?0.6:1); if(s<bs){ bs=s; best=[bx+dx,by+dy]; } }
  GH.x=-1; GH.step=null; ghostTo(...(best||[bx,by])); }
// nach dem Bauen: weiter in derselben Reihe, sonst die Straße entlang, sonst nächster guter Platz
function ghostNext(){ const {x,y}=GH, [w,h]=footOf(tool), rd=(a,b)=>{ for(let k=0;k<(a?h:w);k++) if(roadNbr(a?(a>0?x+w:x-1):x+k,a?y+k:(b>0?y+h:y-1))) return true; return false; };
  const dirs=[]; if(GH.step) dirs.push(GH.step); if(rd(0,1)||rd(0,-1)) dirs.push([1,0],[-1,0]); if(rd(1,0)||rd(-1,0)) dirs.push([0,1],[0,-1]); if(!dirs.length) dirs.push([1,0],[0,1],[-1,0],[0,-1]);
  for(const [dx,dy] of dirs) for(let k=1;k<=4;k++){ const nx=x+dx*(k===1?w:w+k-1), ny=y+dy*(k===1?h:h+k-1); if(_good(nx,ny)<=(GH.chk&&GH.chk.warn?4:0)){ GH.step=[dx,dy]; ghostTo(nx,ny); return; } }
  let best=null, bs=1e9; for(let dy=-6;dy<=6;dy++)for(let dx=-6;dx<=6;dx++){ const g=_good(x+dx,y+dy); if(g>=9) continue; const s=g*3+Math.hypot(dx,dy); if(s<bs){ bs=s; best=[x+dx,y+dy]; } }
  GH.step=null; if(best) ghostTo(...best); }
function ghostBuild(){ if(!ghostTool()) return; ghostRefresh(); if(!GH.chk.ok){ ghostNo(); return; }
  const cells=ghostCells(), snap=undoSnap(cells), m0=money, at=[GH.x,GH.y]; place(GH.x,GH.y); if(money===m0&&!snap.some(t=>JSON.stringify(grid[t.y][t.x])!==t.old)) return;
  undoPush(snap,m0-money,BUILD[tool].label); UNDO[UNDO.length-1].at=at; if(tool==='fountain'||tool==='reservoir') tickAqueducts(true);
  ghostNext(); ghostIntoView(); ghostUI(); _lastSig=null; }
function ghostNo(){ strip.classList.remove('no'); void strip.offsetWidth; strip.classList.add('no'); if(navigator.vibrate) try{ navigator.vibrate(30); }catch(e){} }

// ---- Karte sanft nachführen, damit die Vorschau im Bild bleibt ----
let _panAnim=0;
function ghostIntoView(){ const r=stageEl.getBoundingClientRect(), [w,h]=footOf(tool), p=project(GH.x+w/2,GH.y+h/2), mx=Math.min(80,r.width*0.2);
  const dx=p.x<mx?mx-p.x:p.x>r.width-mx?r.width-mx-p.x:0, low=r.height-150-(w+h)*TH/4*cam.scale, dy=p.y<130?130-p.y:p.y>low?low-p.y:0; if(!dx&&!dy) return;
  const id=++_panAnim, t0=performance.now(); let done=0; const f=now=>{ if(id!==_panAnim||pointers.size) return; const k=Math.min(1,(now-t0)/220), e=1-(1-k)*(1-k); cam.x+=dx*(e-done); cam.y+=dy*(e-done); done=e; if(k<1) requestAnimationFrame(f); }; requestAnimationFrame(f); }

// ---- Berührung: Gebäude ziehen, daneben die Karte schieben, Tippen setzt um oder baut ----
function _ghostHit(px,py){ const [w,h]=footOf(tool), s=cam.scale, a=project(GH.x,GH.y), b=project(GH.x+w,GH.y+h), cx=project(GH.x+w/2,GH.y+h/2).x, hw=Math.max(26,(w+h)*TW/4*s*0.85); return Math.abs(px-cx)<hw&&py>Math.min(a.y-26*s,(a.y+b.y)/2-30)&&py<Math.max(b.y+4,(a.y+b.y)/2+26); }
function ghostDown(e){ _panAnim++; const r=cv.getBoundingClientRect(), px=e.clientX-r.left, py=e.clientY-r.top, [w,h]=footOf(tool), c=project(GH.x+w/2,GH.y+h/2);
  GH.mode=_ghostHit(px,py)?'drag':'pan'; GH.sx=px; GH.sy=py; GH.ox=c.x-px; GH.oy=c.y-py; GH.moved=false; panLast={x:e.clientX,y:e.clientY}; }
function ghostMove(e){ if(!GH.mode) return; const r=cv.getBoundingClientRect(), px=e.clientX-r.left, py=e.clientY-r.top;
  if(!GH.moved&&Math.hypot(px-GH.sx,py-GH.sy)<8) return;
  if(!GH.moved){ GH.moved=true; panLast={x:e.clientX,y:e.clientY}; }
  if(GH.mode==='pan'){ if(panLast){ cam.x+=e.clientX-panLast.x; cam.y+=e.clientY-panLast.y; } panLast={x:e.clientX,y:e.clientY}; return; }
  GH.px=px; GH.py=py; GH.step=null; ghostFollow(); }
function ghostFollow(){ const oy=Math.min(GH.oy,-48), [w,h]=footOf(tool), g=screenToGrid(GH.px+GH.ox,GH.py+oy), wx=(GH.px+GH.ox-cam.x)/cam.scale, wy=(GH.py+oy-cam.y)/cam.scale;   // schwebt über dem Finger
  const fx=(wx/(TW/2)+wy/(TH/2))/2, fy=(wy/(TH/2)-wx/(TW/2))/2; ghostTo(Math.floor(fx-(w-1)/2),Math.floor(fy-(h-1)/2)); }
function ghostUp(e){ const m=GH.mode, mv=GH.moved; GH.mode=null; if(!m||e.type==='pointercancel') return; if(mv){ if(m==='drag') ghostUI(); return; }
  const {gx,gy}=cellAt(e), hit=m==='drag'&&(cam.scale>=0.55||ghostCells().some(c=>c.x===gx&&c.y===gy)&&cam.scale>=0.4);
  if(hit){ uiClick(); ghostBuild(); return; }
  if(inBounds(gx,gy)){ GH.step=null; ghostAtCell(gx,gy); } }
function ghostCancel(){ GH.mode=null; }

// ---- Zeichnen ----
function _ghDia(x0,y0,x1,y1){ const a=project(x0,y0), b=project(x1,y0), c=project(x1,y1), d=project(x0,y1); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y); ctx.closePath(); }
const _ghLift=(x,y)=>inBounds(x,y)?((TERR[grid[y][x].terr]||TERR.grass).elev||0)*STEP*cam.scale:0;
function _ghostBake(cells,key,lv,box){ if(GH.bk===key) return; GH.bk=key; if(!GH.c) GH.c=document.createElement('canvas'); const W=Math.ceil((box[2]-box[0])*lv), H=Math.ceil((box[3]-box[1])*lv); if(GH.c.width!==W||GH.c.height!==H){ GH.c.width=W; GH.c.height=H; }
  const w=worldOf(cells[0].x,cells[0].y), keep=cells.filter(c=>inBounds(c.x,c.y)).map(c=>[c.x,c.y,grid[c.y][c.x]]), ks=SILH, kt=groundTexOn;
  // Gebäude kurz auf die Karte stellen, zeichnen, Karte zurücksetzen: so stimmen Anschlüsse, Ausrichtung und Variante
  _bake(GH.c,lv,w.wx+box[0],w.wy+box[1],()=>{ try{ SILH=true; keep.forEach(([x,y,t],i)=>{ const n=Object.assign({},t); if(tool==='arch'&&i===1){ n.type='road'; n.archOf=[cells[0].x,cells[0].y]; } else buildOn(n,tool,BUILD[tool].service); if(n.terr==='forest'||TERR[n.terr].clear) n.terr='grass'; n.staffed=n.flowing=true; n.water=9; n.res=1; grid[y][x]=n;
        if(tool==='warehouse'){ n.wh=[cells[0].x,cells[0].y]; n.bay=i; n.whMaster=i===0; } if(BUILD[tool].foot||tool==='arch'){ n.anchor=[cells[0].x,cells[0].y]; n.master=i===0; } });
      if(tool.indexOf('temple_')===0) grid[GH.y][GH.x].face=templeAutoFace(GH.x,GH.y);
      if(tool==='arch'){ if(keep.length===3){ const dir=cells[1].x!==cells[0].x?'x':'y'; grid[cells[0].y][cells[0].x].archDir=dir; drawArchBack(cells[0].x,cells[0].y,0,dir); drawArchFront(cells[0].x,cells[0].y,0,dir); } }
      else for(const [x,y] of keep) drawObjects(x,y); }
    finally{ SILH=ks; groundTexOn=kt; for(const [x,y,t] of keep) grid[y][x]=t; } }); }
function drawGhost(){
  if(!ghostTool()||GH.x<0) return;
  if(GH.mode==='drag'&&GH.moved){ const r=_viewRect, e=34, v=7; let mx=0,my=0; if(GH.px<e) mx=v; else if(GH.px>r.width-e) mx=-v; if(GH.py<e+20) my=v; else if(GH.py>r.height-e) my=-v; if(mx||my){ cam.x+=mx; cam.y+=my; ghostFollow(); } }   // am Rand schiebt die Karte mit
  ghostRefresh(); const {chk,reach}=GH, cells=ghostCells(), [w,h]=footOf(tool), s=cam.scale, ok=chk.ok, col=!ok?'214,70,48':chk.warn?'232,176,62':'140,226,96';
  ctx.save(); ctx.lineJoin='round';
  if(reach.r&&ok){ const r=reach.r, x0=Math.max(0,GH.x-r), y0=Math.max(0,GH.y-r), x1=Math.min(GRID,GH.x+w+r), y1=Math.min(GRID,GH.y+h+r), c=reach.bad?'226,120,70':'120,190,235'; _ghDia(x0,y0,x1,y1); ctx.fillStyle='rgba('+c+',.13)'; ctx.fill(); ctx.setLineDash([7,5]); ctx.lineWidth=1.8; ctx.strokeStyle='rgba('+c+',.9)'; ctx.stroke(); ctx.setLineDash([]); }
  if(ok) for(const [x,y] of reach.hits){ const l=_ghLift(x,y); ctx.save(); ctx.translate(0,-l); _ghDia(x+0.04,y+0.04,x+0.96,y+0.96); ctx.fillStyle=reach.bad?'rgba(226,96,56,.38)':'rgba(120,205,245,.38)'; ctx.fill(); ctx.lineWidth=Math.max(1.4,1.8*s); ctx.strokeStyle=reach.bad?'rgba(255,170,130,.95)':'rgba(214,244,255,.95)'; ctx.stroke(); ctx.restore(); }
  for(const c of cells){ const l=_ghLift(c.x,c.y); ctx.save(); ctx.translate(0,-l); _ghDia(c.x,c.y,c.x+1,c.y+1); ctx.fillStyle='rgba('+col+',.5)'; ctx.fill(); ctx.restore(); }
  // Gebäude selbst: halb durchsichtig, beim Ziehen leicht angehoben
  const a=cells[0], z=cells[cells.length-1], W=z.x-a.x+1, H=z.y-a.y+1, box=[-(H*TW/2)-26,tool==='column'||W+H>3?-150:-112,W*TW/2+34,(W+H)*TH/2+16], lv=_level([0.75,1.1,1.6,2.2,3.2,4.6,7.2],s*DPR), nk=cells.map(c=>neighbors(c.x,c.y).map(([p,q])=>inBounds(p,q)?grid[q][p].type[0]+(grid[q][p].type.length):'-').join('')).join('');
  _ghostBake(cells,tool+a.x+','+a.y+'|'+W+H+'|'+lv+nk+Math.round(winterAmount(tickCount)*3),lv,box);
  const o=project(a.x,a.y), up=GH.mode==='drag'&&GH.moved?5*s:0, dx=o.x+box[0]*s, dy=o.y+box[1]*s-up, dw=GH.c.width/lv*s, dh=GH.c.height/lv*s;
  ctx.globalAlpha=ok?0.7:0.45; ctx.drawImage(GH.c,dx,dy,dw,dh); ctx.globalAlpha=1;
  ctx.save(); ctx.translate(0,-_ghLift(a.x,a.y)); _ghDia(a.x-0.03,a.y-0.03,z.x+1.03,z.y+1.03); ctx.lineWidth=Math.max(3.5,3.6*s); ctx.strokeStyle='rgba(20,14,8,.45)'; ctx.stroke(); ctx.lineWidth=Math.max(2.2,2.4*s); ctx.strokeStyle='rgb('+col+')'; ctx.stroke(); ctx.restore();   // Rahmen liegt über dem Gebäude, damit die Farbe immer zu sehen ist
  // Schild am Gebäude: Name und Preis, bei Rot der Grund
  const b=project(a.x+W,a.y+H), txt=ok?BUILD[tool].label+'  '+nf(chk.cost)+' D':chk.why; ctx.font="700 14px 'Alegreya Sans',system-ui,sans-serif"; ctx.textAlign='center'; ctx.textBaseline='middle'; const tw=ctx.measureText(txt).width+18, r=_viewRect;
  const tx=Math.max(tw/2+6,Math.min(r.width-tw/2-6,project(a.x+W/2,a.y+H/2).x)), ty=Math.min(r.height-138,b.y-_ghLift(a.x,a.y)+18); ctx.fillStyle=ok?'rgba(30,23,20,.9)':'rgba(130,36,24,.94)'; ctx.beginPath(); ctx.rect(tx-tw/2,ty-12,tw,24); ctx.fill(); ctx.fillStyle='#f6ecd9'; ctx.fillText(txt,tx,ty+0.5);
  ctx.restore();
  const k=[tool,GH.x,GH.y,ok,chk.why,chk.warn,reach.text].join('|'); if(k!==GH.key){ GH.key=k; ghostStrip(); }
}
function ghostSig(){ return ghostTool()?'|g'+tool+GH.x+','+GH.y+(GH.mode==='drag'&&GH.moved?performance.now():'')+(money>=(BUILD[tool].cost||0))+UNDO.length:''; }

// ---- Leiste: Name, Hinweis, Rückgängig, Schließen, Bauen ----
strip.innerHTML='<span class="th"></span><div class="tx"><b></b><small></small></div><button id="ghUndo" aria-label="Letzten Bau rückgängig machen" hidden></button><button id="stripEnd">Fertig</button><button id="ghOk" aria-label="Hier bauen" hidden></button>';
ICON.undo='<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>'; ICON.ok='<path d="M4 12.5l5.5 5.5L20 6.5" stroke-width="3"/>';
const _ghUndo=document.getElementById('ghUndo'), _ghOk=document.getElementById('ghOk'), _ghEnd=document.getElementById('stripEnd');
_ghUndo.innerHTML=icon('undo'); _ghOk.innerHTML=icon('ok');
_ghUndo.onclick=()=>{ uiClick(); undoLast(); }; _ghEnd.onclick=()=>{ uiClick(); setTool('hand'); }; _ghOk.onclick=()=>{ uiClick(); ghostBuild(); };
function ghostStrip(){ const sm=strip.querySelector('small'), u=strip.querySelector('b u'); if(u&&ghostTool()&&GH.chk&&GH.chk.cost) u.textContent=nf(GH.chk.cost)+' D'; if(!ghostTool()||!GH.chk){ sm.className=''; return; } const {chk,reach}=GH;
  sm.className=!chk.ok?'bad':chk.warn?'warn':''; sm.textContent=!chk.ok?chk.why:chk.warn?chk.warn+(reach.hits.length?' · '+reach.text:''):reach.text||toolTip(tool); _ghOk.classList.toggle('off',!chk.ok); }
function ghostUI(){ const g=ghostTool(); if(_undoGrid!==grid) UNDO.length=0; _ghUndo.hidden=!UNDO.length||tool==='hand'; _ghOk.hidden=!g; _ghEnd.innerHTML=g?icon('close'):'Fertig'; _ghEnd.setAttribute('aria-label','Bauen beenden'); strip.classList.toggle('ghost',g); if(g&&GH.x>=0){ ghostRefresh(); } ghostStrip(); }
const _syncTools0=syncTools; syncTools=function(){ _syncTools0(); ghostUI(); };
const _setTool0=setTool; setTool=function(key){ if(key==='hand') UNDO.length=0; GH.mode=null; GH.x=-1; GH.chk=null; GH.key='';
  _setTool0(key); if(ghostTool()){ if(cam.scale<0.55&&!GH.near){ const r=cv.getBoundingClientRect(); zoomAt(r.left+r.width/2,r.top+r.height*0.44,0.8/cam.scale); } ghostStart(); ghostIntoView(); } ghostUI(); };
{ const b=document.getElementById('infoAgain'), f=b.onclick; b.onclick=()=>{ if(selectedTile) GH.near=[selectedTile.x,selectedTile.y]; f(); GH.near=null; }; }
