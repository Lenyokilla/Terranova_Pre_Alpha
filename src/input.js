/* TERRA · input.js */
// ---- Darf hier gebaut werden? Eine Prüfung für Vorschau UND Bau: {ok, why (Grund), warn (erlaubt, aber ungünstig), cost} ----
const NEAR_TERR={ fisher:['water','Muss ans Wasser grenzen'], reservoir:['water','Muss an Fluss oder See grenzen'], woodcutter:['forest','Muss an einen Wald grenzen'],
  quarry:['rock','Muss an Geröll grenzen'], marblequarry:['marble','Muss an Marmor grenzen'], ironmine:['ironrock','Muss an Eisenerz grenzen'] };
function footOf(type){ const d=BUILD[type]||{}; return d.foot||(type==='warehouse'?[2,2]:[1,1]); }
function needsRoad(type){ const d=BUILD[type]||{}; return type==='house'||type==='warehouse'||type==='tradepost'||!!d.every; }
function checkPlace(type,gx,gy){
  const def=BUILD[type], no=why=>({ok:false,why}); if(!inBounds(gx,gy)) return no('Außerhalb der Karte');
  if(type==='arch'){ const p=archPlan(gx,gy); return p.why?no(p.why):money<p.cost?no('Zu wenig Denar'):{ok:true,cost:p.cost}; }
  const [w,h]=footOf(type), multi=w*h>1;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){ const x=gx+i, y=gy+j; if(!inBounds(x,y)) return no('Außerhalb der Karte'); const t=grid[y][x];
    if(!buildableTerr(t)) return no(t.terr==='water'?'Hier ist Wasser':t.terr==='mountain'?'Hier ist ein Berg':'Hier liegt ein Rohstoff-Vorkommen');
    if(def.foot&&TERR[t.terr]&&(TERR[t.terr].elev>0||TERR[t.terr].hill)) return no('Braucht '+w+'×'+h+' flache Felder');
    const onWall=(type==='tower'&&t.type==='wall')||(type==='gate'&&(t.type==='wall'||t.type==='tower'));   // Turm/Tor ersetzt das Mauerstück
    const onRoad=type==='gate'&&(t.type==='road'||t.type==='roadblock')&&!t.archOf&&!t.aq;                 // Tor über der Straße
    if(t.type!=='empty'&&!onWall&&!onRoad) return no(type==='gate'?'Nur auf Straße, Mauer oder freiem Feld':multi?'Nicht alle '+w+'×'+h+' Felder sind frei':'Feld ist belegt'); }
  const nt=NEAR_TERR[type]; if(nt&&!neighbors(gx,gy).some(([a,b])=>inBounds(a,b)&&grid[b][a].terr===nt[0])) return no(nt[1]);
  if(money<def.cost) return no('Zu wenig Denar');
  let warn='';
  if(needsRoad(type)&&!footAdjRoad(gx,gy,[w,h])) warn='Keine Straße daneben';
  else if(type==='fountain'&&![[0,-1],[1,0],[0,1],[-1,0]].some(([a,b])=>{ const t=inBounds(gx+a,gy+b)&&grid[gy+b][gx+a]; return t&&_aqAllows(t,a?'x':'y'); })) warn='Noch kein Aquädukt daneben';
  return {ok:true,warn,cost:def.cost};
}

// ---- Aktionen ----
function place(gx,gy){
  if(!inBounds(gx,gy))return; const c=grid[gy][gx];
  if(tool==='raze'){
    if(c.type!=='empty'){
      const ao=archOwner(c);
      if(c.aq){ c.aq=undefined; tickAqueducts(true); }                // Aquädukt über der Straße: zuerst die Bögen, Straße bleibt
      else if(c.type==='roadblock'){ c.type='road'; }                    // Sperre entfernen — Straße bleibt
      else if(ao) razeArch(ao);                                      // Triumphbogen: beide Pfeiler weg, Straße bleibt
      else if(c.type==='warehouse'){ const a=c.wh||[gx,gy];          // Lagerhaus: alle 4 Felder abreißen
        for(const [tx,ty] of [[a[0],a[1]],[a[0]+1,a[1]],[a[0],a[1]+1],[a[0]+1,a[1]+1]])
          if(inBounds(tx,ty)&&grid[ty][tx].type==='warehouse') razeTile(grid[ty][tx]);
      } else if(c.anchor){ const [ax,ay]=c.anchor, f=(BUILD[c.type]&&BUILD[c.type].foot)||[1,1];   // Mehrfeld-Bauwerk: ganzen Footprint abreißen
        for(let j=0;j<f[1];j++)for(let i=0;i<f[0];i++){ const tx=ax+i,ty=ay+j;
          if(inBounds(tx,ty)&&grid[ty][tx].anchor&&grid[ty][tx].anchor[0]===ax&&grid[ty][tx].anchor[1]===ay) razeTile(grid[ty][tx]); }
      } else { const road=c.type==='gate'&&gateRoad(gx,gy); razeTile(c); if(road) c.type='road'; }   // Tor weg, Straße bleibt
      updateHUD();
    } return;
  }
  if(tool==='roadblock'){                                            // Straßensperre auf einer Straße toggeln
    if(c.type==='road'){ c.type='roadblock'; if(typeof sfxBuild==='function')sfxBuild(); updateHUD(); }
    else if(c.type==='roadblock'){ c.type='road'; updateHUD(); }     // erneut tippen entfernt sie
    else flash('Sperre nur auf einer Straße setzen');
    return;
  }
  const def=BUILD[tool]; if(!def||def.util)return;
  const chk=checkPlace(tool,gx,gy); if(!chk.ok){ flash(chk.why); return; }
  if(tool==='warehouse'){ placeWarehouse(gx,gy); return; }              // 2×2-Sonderfall (Buchten-Lager)
  if(tool==='arch'){ placeArch(gx,gy); return; }                        // Bogen über eine Straße (3 Felder)
  if(def.foot){ placeMulti(gx,gy,tool); return; }                      // mehrfeldrige Spielstätte (ein Bauwerk)
  money-=def.cost; buildOn(c,tool,def.service);
  if(tool.indexOf('temple_')===0) c.face=templeAutoFace(gx,gy);          // Eingang zeigt zur Straße (drehbar im Info-Fenster)
  updateHUD();
  if(typeof statExp==='function')statExp(def.cost);
  if(typeof floatText==='function')floatText(gx,gy,'-'+def.cost+' D','#e8916a');
  if(typeof sfxBuild==='function')sfxBuild();
}
// Lagerhaus belegt 2×2 Felder (Anker = obere/N-Kachel); Bucht 0 ist Master (Logik + Lagerbestand)
function placeWarehouse(gx,gy){
  const def=BUILD.warehouse;
  const cells=[[gx,gy],[gx+1,gy],[gx,gy+1],[gx+1,gy+1]];
  for(const [tx,ty] of cells){
    if(!inBounds(tx,ty)){ flash('Lagerhaus braucht 2×2 freie Felder');return; }
    const t=grid[ty][tx];
    if(!buildableTerr(t)){ flash('Untergrund ungeeignet (Wasser/Berg/Fels)');return; }
    if(t.type!=='empty'){ flash('2×2-Fläche nicht frei');return; }
  }
  if(money<def.cost){ flash('Zu wenig Denar');return; }
  money-=def.cost;
  cells.forEach(([tx,ty],i)=>{ const t=grid[ty][tx]; buildOn(t,'warehouse'); t.wh=[gx,gy]; t.bay=i; t.whMaster=(i===0); });
  updateHUD();
  if(typeof statExp==='function')statExp(def.cost);
  if(typeof floatText==='function')floatText(gx,gy,'-'+def.cost+' D','#e8916a');
  if(typeof sfxBuild==='function')sfxBuild();
}
// Mehrfeldrige Spielstätte: belegt foot=[w,h] Felder (Anker = N-Kachel = gx,gy).
// Nur die Anker-Kachel ist Master (Logik/Jobs/Unterhalt); die übrigen sind Platzhalter.
// Verlangt flachen, freien Untergrund (kein Hügel/Berg/Wasser/Fels) für die ganze Fläche.
function placeMulti(gx,gy,type){
  const def=BUILD[type], [w,h]=def.foot, cells=[];
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){ const tx=gx+i, ty=gy+j;
    if(!inBounds(tx,ty)){ flash(def.label+' braucht '+w+'×'+h+' freie, flache Felder'); return; }
    const t=grid[ty][tx];
    if(!buildableTerr(t) || (TERR[t.terr]&&(TERR[t.terr].elev>0||TERR[t.terr].hill))){ flash('Untergrund ungeeignet — '+w+'×'+h+' flache Felder nötig'); return; }
    if(t.type!=='empty'){ flash(w+'×'+h+'-Fläche nicht frei'); return; }
    cells.push([tx,ty]);
  }
  if(money<def.cost){ flash('Zu wenig Denar'); return; }
  money-=def.cost;
  cells.forEach(([tx,ty])=>{ const t=grid[ty][tx]; buildOn(t,type,def.service); t.anchor=[gx,gy]; t.master=(tx===gx&&ty===gy); });
  updateHUD();
  if(typeof statExp==='function')statExp(def.cost);
  if(typeof floatText==='function')floatText(gx,gy,'-'+def.cost+' D','#e8916a');
  if(typeof sfxBuild==='function')sfxBuild();
}
function flash(msg){hint.textContent=msg;hint.classList.remove('hide');
  clearTimeout(flash._t);flash._t=setTimeout(()=>hint.classList.add('hide'),1500);}

// ---- HUD ----
const elMoney=document.getElementById('money'),elPop=document.getElementById('pop'),hint=document.getElementById('hint');
const elClock=document.getElementById('clock'),elSeason=document.getElementById('season'),banner=document.getElementById('banner');
function updateHUD(){
  elMoney.textContent=Math.round(money).toLocaleString('de-DE'); elMoney.parentElement.classList.toggle('neg',money<0);
  elPop.textContent=pop.toLocaleString('de-DE');
  const si=seasonIndex(tickCount), yr=Math.floor(tickCount/YEAR_TICKS)+1;
  if(ENV.dayOn&&typeof dayClock==='function'){ elClock.textContent=dayClock(); elSeason.textContent=SEASONS[si]+', Jahr '+yr; }
  else { elClock.textContent=SEASONS[si]; elSeason.textContent='Jahr '+yr; }
  if(lost){banner.textContent=scenActive()?'Bankrott! Noch '+Math.max(1,Math.ceil((MONTH*3-SCEN.debt)/MONTH))+' Monate bis zum Aus':'Bankrott! Tippe oben auf +500 zum Weiterspielen';banner.className='lose';}
  else banner.className='hide';
  document.getElementById('cheat').hidden=scenActive();
  if(typeof refreshPanel==='function')refreshPanel();
  if(typeof markPoor==='function')markPoor();
}
document.getElementById('cheat').onclick=()=>{money+=500;updateHUD();flash('+500 Denare (Testmodus)');};

// ---- Baumenü: Kategorien (Darstellung in ui.js) ----
// pic = Gebäude, dessen Bild die Kategorie zeigt. Tempel, Schulen, Spielstätten usw. kommen automatisch aus BUILD.
const _by=f=>Object.keys(BUILD).filter(k=>f(BUILD[k]));
const CATS=[
  {key:'ways',  label:'Wege',       pic:'bridge',      items:['road','bridge','roadblock']},
  {key:'water', label:'Wasser',     pic:'fountain',    items:['well','fountain','reservoir','aqueduct']},
  {key:'food',  label:'Nahrung',    pic:'mill',        items:['grainfield','farm','mill','bakery','fisher','orchard','vegfarm','livestock','horreum']},
  {key:'mat',   label:'Rohstoffe',  pic:'woodcutter',  items:['woodcutter','quarry','marblequarry','ironmine','warehouse']},
  {key:'goods', label:'Handwerk',   pic:'pottery',     items:['claypit','pottery','workshop','olivegrove','oilpress','vineyard','winery','pasture','weavery']},
  {key:'civic', label:'Stadt',      pic:'market',      items:['market','forum','firehouse','engineer','tradepost']},
  {key:'faith', label:'Tempel',     pic:'temple_jupiter',items:_by(b=>b.service==='religion')},
  {key:'health',label:'Gesundheit', pic:'bathhouse',   items:_by(b=>b.service==='health')},
  {key:'edu',   label:'Bildung',    pic:'library',     items:_by(b=>b.service==='education')},
  {key:'fun',   label:'Spiele',     pic:'colosseum',   items:_by(b=>b.service==='entertain')},
  {key:'deco',  label:'Schmuck',    pic:'statue',      items:_by(b=>b.deco)},
  {key:'mil',   label:'Militär',    pic:'tower',       items:['wall','tower','gate','barracks','smithy']},
];

// ---- Touch / Pointer ----
const pointers=new Map(); let panLast=null,pinchLast=null,paintSet=new Set();
let roadDrag=null;          // Startfeld beim Straßenziehen
let previewCells=[];        // Vorschau der geplanten Strecke
let tapInfo=null;           // Hand-Tipp (kein Schieben) -> Gebäude-Info

function cellAt(e){const r=cv.getBoundingClientRect();return screenToGrid(e.clientX-r.left,e.clientY-r.top);}
function setHint(msg){hint.textContent=msg;hint.classList.remove('hide');clearTimeout(flash._t);}

// L-förmige Strecke vom Start- zum Zielfeld (entlang der dominanten Achse zuerst)
function linePath(a,b){
  const out=[]; const dx=b.gx-a.gx, dy=b.gy-a.gy, sx=dx>0?1:-1, sy=dy>0?1:-1;
  if(Math.abs(dx)>=Math.abs(dy)){
    for(let x=a.gx;;x+=sx){out.push({x,y:a.gy}); if(x===b.gx)break;}
    for(let y=a.gy;;y+=sy){if(y!==a.gy)out.push({x:b.gx,y}); if(y===b.gy)break;}
  }else{
    for(let y=a.gy;;y+=sy){out.push({x:a.gx,y}); if(y===b.gy)break;}
    for(let x=a.gx;;x+=sx){if(x!==a.gx)out.push({x,y:b.gy}); if(x===b.gx)break;}
  }
  return out.filter(c=>inBounds(c.x,c.y));
}
function commitRoad(cells){
  let built=0;
  for(let i=0;i<cells.length;i++){const c=cells[i], t=grid[c.y][c.x], under=roadUnderAq(cells,i);   // Straße unter einem Aquäduktbogen hindurch
    if(!under&&(t.type!=='empty'||!buildableTerr(t)))continue;
    if(money<BUILD.road.cost){flash('Zu wenig Denar');break;}
    money-=BUILD.road.cost; if(under){ const fl=t.flowing; razeTile(t); t.aq=under; t.flowing=fl; } t.type='road'; built++;}
  if(built&&typeof statExp==='function')statExp(built*BUILD.road.cost);
  if(built)updateHUD(); return built;
}
// Stadtmauer entlang der gezogenen Strecke setzen (nur freies Bauland)
function commitWall(cells){
  let built=0;
  for(const c of cells){const t=grid[c.y][c.x];
    if(t.type!=='empty'||!buildableTerr(t))continue;
    if(money<BUILD.wall.cost){flash('Zu wenig Denar');break;}
    money-=BUILD.wall.cost; buildOn(t,'wall'); built++;}
  if(built&&typeof statExp==='function')statExp(built*BUILD.wall.cost);
  if(built)updateHUD(); return built;
}

// Brücke entlang der gezogenen Strecke setzen — nur auf freiem Wasser.
// Eine Brücke ist technisch eine Straße (type='road') auf einer Wasserkachel:
// dadurch queren Läufer/Träger sie ohne jede Änderung an der Wegfindung.
function commitBridge(cells){
  let built=0;
  for(const c of cells){const t=grid[c.y][c.x];
    if(t.type!=='empty'||t.terr!=='water')continue;             // Brücke nur über Wasser
    if(money<BUILD.bridge.cost){flash('Zu wenig Denar');break;}
    money-=BUILD.bridge.cost; t.type='road'; built++;}
  if(built&&typeof statExp==='function')statExp(built*BUILD.bridge.cost);
  if(built)updateHUD(); return built;
}

cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);
  if(typeof audioInit==='function')audioInit(); if(typeof sfxClick==='function')sfxClick();
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){panLast={x:e.clientX,y:e.clientY};
    if(tool==='road'||tool==='wall'||tool==='bridge'||tool==='aqueduct'){roadDrag=cellAt(e);previewCells=linePath(roadDrag,roadDrag);}
    else if(ghostTool()) ghostDown(e);
    else if(tool==='hand'){tapInfo={x:e.clientX,y:e.clientY,moved:false};}
    else {paintSet.clear();paintAt(e);}}
  else if(pointers.size===2){roadDrag=null;previewCells=[];tapInfo=null;ghostCancel();const p=[...pointers.values()];
    pinchLast={d:dist(p[0],p[1]),mx:(p[0].x+p[1].x)/2,my:(p[0].y+p[1].y)/2};panLast=null;}});
cv.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>=2){const p=[...pointers.values()];
    const d=dist(p[0],p[1]),mx=(p[0].x+p[1].x)/2,my=(p[0].y+p[1].y)/2;
    if(pinchLast){zoomAt(mx,my,d/pinchLast.d);cam.x+=mx-pinchLast.mx;cam.y+=my-pinchLast.my;}
    pinchLast={d,mx,my};return;}
  if(ghostTool()){ ghostMove(e); return; }
  if(tool==='hand'){if(panLast){cam.x+=e.clientX-panLast.x;cam.y+=e.clientY-panLast.y;}panLast={x:e.clientX,y:e.clientY};
    if(tapInfo&&Math.hypot(e.clientX-tapInfo.x,e.clientY-tapInfo.y)>8)tapInfo.moved=true;}
  else if((tool==='road'||tool==='wall'||tool==='bridge'||tool==='aqueduct')&&roadDrag){previewCells=linePath(roadDrag,cellAt(e));
    let n,cost;
    if(tool==='bridge'){ n=previewCells.filter(c=>grid[c.y][c.x].type==='empty'&&grid[c.y][c.x].terr==='water').length; cost=BUILD.bridge.cost;
      setHint('Brücke: '+n+' Felder · '+(n*cost)+' Denar'); }
    else { n=previewCells.filter((c,i)=>(grid[c.y][c.x].type==='empty'&&buildableTerr(grid[c.y][c.x]))||(tool==='aqueduct'&&aqOverRoad(previewCells,i))||(tool==='road'&&roadUnderAq(previewCells,i))).length;
      cost=(tool==='wall'?BUILD.wall.cost:BUILD.road.cost);
      if(tool==='aqueduct') cost=BUILD.aqueduct.cost;
      setHint((tool==='wall'?'Mauer: ':tool==='aqueduct'?'Aquädukt: ':'Straße: ')+n+' Felder · '+(n*cost)+' Denar'); }}
  else if(tool==='raze'){paintAt(e);}});
function endPtr(e){pointers.delete(e.pointerId);
  if(pointers.size<2)pinchLast=null; if(pointers.size===0)panLast=null;
  if(ghostTool()){ if(pointers.size===0) ghostUp(e); return; }
  if((tool==='road'||tool==='wall'||tool==='bridge'||tool==='aqueduct')&&roadDrag&&pointers.size===0){
    const snap=undoSnap(previewCells), m0=money;
    const n=(tool==='wall')?commitWall(previewCells):(tool==='bridge')?commitBridge(previewCells):(tool==='aqueduct')?commitAqueduct(previewCells):commitRoad(previewCells);
    const what=(tool==='wall')?'Mauer':(tool==='bridge')?'Brücke':(tool==='aqueduct')?'Aquädukt':'Straße';
    flash(n?(what+' gebaut: '+n+' Felder'):(tool==='bridge'?'Keine freien Wasserfelder':tool==='aqueduct'?'Kein Platz – Straßen nur quer überspannen':'Keine freien Felder'));
    if(n){ undoPush(snap,m0-money,what+' ('+n+')'); if(typeof sfxBuild==='function')sfxBuild(); }
    roadDrag=null;previewCells=[];}
  if(tool==='hand'&&pointers.size===0&&tapInfo){
    if(!tapInfo.moved){const {gx,gy}=cellAt(e);
      if(typeof selectedUnit!=='undefined'&&selectedUnit&&typeof commandUnit==='function'){   // gewählte Kohorte -> Marschbefehl
        commandUnit(selectedUnit,gx,gy); selectedUnit=null; tapInfo=null; return; }
      const u=(typeof unitAt==='function')?unitAt(gx,gy):null;
      if(u){ selectedUnit=u; if(typeof closePanel==='function')closePanel(); flash('Kohorte gewählt — tippe ein Ziel'); tapInfo=null; return; }
      if(inBounds(gx,gy)&&hasObject(gx,gy)){ if(typeof selectedUnit!=='undefined')selectedUnit=null; if(typeof openPanel==='function')openPanel(gx,gy); }
      else { if(typeof selectedUnit!=='undefined')selectedUnit=null; if(typeof closePanel==='function')closePanel(); }}
    tapInfo=null;}}
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);
function paintAt(e){const {gx,gy}=cellAt(e);const key=gx+','+gy;
  if(paintSet.has(key))return;paintSet.add(key);place(gx,gy);}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function zoomAt(cx,cy,f){const r=cv.getBoundingClientRect();const old=cam.scale;
  cam.scale=Math.max(0.22*Math.min(1,42/GRID),Math.min(ZOOM_MAX,cam.scale*f));const k=cam.scale/old;
  const lx=cx-r.left,ly=cy-r.top;cam.x=lx-(lx-cam.x)*k;cam.y=ly-(ly-cam.y)*k;}
document.getElementById('zin').onclick=()=>{const r=cv.getBoundingClientRect();zoomAt(r.left+r.width/2,r.top+r.height/2,1.2);};
document.getElementById('zout').onclick=()=>{const r=cv.getBoundingClientRect();zoomAt(r.left+r.width/2,r.top+r.height/2,1/1.2);};
