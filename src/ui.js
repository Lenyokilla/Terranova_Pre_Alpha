/* TERRANOVA · ui.js — Bauleiste, Baumenü, aktives Werkzeug, Menüfenster, Gebäudebilder */

// ---- Linien-Symbole ----
const ICON={
  pick:'<path d="M4 8c5-5 11-5 16 0M12 5v3M12 8l-1 13h2z"/>', build:'<path d="M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>', close:'<path d="M6 6l12 12M18 6L6 18"/>', turn:'<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
};
function icon(n){ return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+ICON[n]+'</svg>'; }

// ---- Gebäudebilder: jedes Bild zeichnet derselbe Code wie auf der Karte ----
// Dafür wird kurz auf eine leere Mini-Karte, eine eigene Kamera und eine eigene Zeichenfläche umgeschaltet.
const _thumbs=new Map();
function _thumbDraw(key,lvl){
  const S=2.2, W=560, H=560, big=document.createElement('canvas'); big.width=W; big.height=H;
  const keep={ctx,grid,cam,tickCount,SILH,vr:_viewRect,tex:groundTexOn}, env=Object.assign({},ENV);
  const X=6, Y=6, set=(x,y,t,terr)=>{ const c=grid[y][x]; buildOn(c,t,BUILD[t]&&BUILD[t].service); if(terr)c.terr=terr; return c; };
  try{
    ctx=big.getContext('2d',{willReadFrequently:true}); SILH=THUMB=true; groundTexOn=false; tickCount=Math.round(SEASON_TICKS*1.5);
    grid=[]; for(let y=0;y<GRID;y++){ grid.push([]); for(let x=0;x<GRID;x++) grid[y].push(blankTile()); }
    Object.assign(ENV,{wet:0,snow:0,rainAmt:0,flash:0,fog:0,night:0,daylight:1,golden:0,day:0.42,drought:0});
    const f=BUILD[key].foot||(key==='warehouse'?[2,2]:key==='arch'?[3,1]:[1,1]), s=f[0]>=4?S*0.55:f[0]>=2?S*0.8:S;
    cam={x:0,y:0,scale:s}; const m=project(X+f[0]/2,Y+f[1]/2); cam.x=W/2-m.x; cam.y=H*0.66-m.y;
    setViewRect({left:0,top:0,width:W,height:H});
    const ground=[], objs=[];
    if(key==='road'||key==='roadblock'){ for(const d of [-1,0,1]){ set(X+d,Y,'road'); ground.push([X+d,Y]); }
      if(key==='roadblock'){ grid[Y][X].type='roadblock'; objs.push([X,Y]); } }
    else if(key==='bridge'){ for(const d of [-1,0,1]) set(X+d,Y,'road','water'); }
    else if(key==='wall'||key==='aqueduct'){ for(const d of [-1,0,1]){ set(X+d,Y,key).flowing=true; objs.push([X+d,Y]); } }
    else if(key==='arch'){ set(X+1,Y,'road').archOf=[X,Y]; ground.push([X+1,Y]);
      const a=set(X,Y,'arch'), b=set(X+2,Y,'arch'); a.anchor=b.anchor=[X,Y]; a.master=true; a.archDir='x'; }
    else if(key==='warehouse'){ [[0,0],[1,0],[0,1],[1,1]].forEach(([i,j],n)=>{ const t=set(X+i,Y+j,key); t.wh=[X,Y]; t.bay=n; t.whMaster=n===0; t.wood=t.stone=t.marble=4; objs.push([X+i,Y+j]); }); }
    else if(BUILD[key].foot){ for(let j=0;j<f[1];j++)for(let i=0;i<f[0];i++){ const t=set(X+i,Y+j,key); t.anchor=[X,Y]; t.master=!i&&!j; } objs.push([X,Y]); }
    else { const t=set(X,Y,key); t.lvl=lvl||0; t.staffed=true; t.flowing=true; if(key==='house'){ t.water=9; t.res=1; } if(key==='market') t.bread=t.fish=t.fruit=t.veg=t.cer=t.wine=4; objs.push([X,Y]); }
    for(const [x,y] of ground) drawGround(x,y);
    if(key==='bridge') for(const d of [-1,0,1]) drawBridgeAt(X+d,Y);
    if(key==='arch'){ SILH=false; drawArchBack(X,Y,0,'x'); drawArchFront(X,Y,0,'x'); }
    for(const [x,y] of objs) drawObjects(x,y);
  } finally { THUMB=false; ({ctx,grid,cam,tickCount,SILH}=keep); _viewRect=keep.vr; groundTexOn=keep.tex; Object.assign(ENV,env); _lastSig=null; }
  // auf den Inhalt zuschneiden
  const d=big.getContext('2d').getImageData(0,0,W,H).data; let x0=W,x1=-1,y0=H,y1=-1;
  for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2) if(d[(y*W+x)*4+3]>40){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  if(x1<0) return null;
  const w=x1-x0+4, h=y1-y0+4, k=Math.min(1,190/w,156/h), c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*k)); c.height=Math.max(1,Math.round(h*k));
  const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(big,x0-1,y0-1,w,h,0,0,c.width,c.height); return c;
}
function _thumbGet(key,lvl){ const id=key+'|'+(lvl||0);
  if(!_thumbs.has(id)){ let c=null; try{ c=_thumbDraw(key,lvl); }catch(e){ console.warn('Vorschaubild',key,e); } _thumbs.set(id,c); }
  return _thumbs.get(id); }
// Bild in ein Element legen (Kopie, h = höchste Anzeigehöhe); klappt das Zeichnen nicht, bleibt das alte Symbol
function putThumb(el,key,h,lvl){ const src=_thumbGet(key,lvl), id=key+'|'+(lvl||0); if(el.dataset.th===id) return; el.dataset.th=id;
  if(!src){ el.textContent=(BUILD[key]||{}).glyph||''; return; }
  const c=document.createElement('canvas'); c.className='thumb'; c.width=src.width; c.height=src.height; c.getContext('2d').drawImage(src,0,0);
  if(el.clientHeight) h=Math.min(h,el.clientHeight);
  const w=el.clientWidth||h*1.3, k=Math.min(h/src.height,w/src.width); c.style.width=Math.round(src.width*k)+'px'; c.style.height=Math.round(src.height*k)+'px';
  el.textContent=''; el.appendChild(c); }
// Bilder nacheinander nachladen, damit nichts ruckelt
const _tq=[]; let _tqOn=false;
function queueThumb(el,key,h){ _tq.push([el,key,h]); if(!_tqOn){ _tqOn=true; setTimeout(_tqRun,0); } }
function _tqRun(){ const t=performance.now(); while(_tq.length&&performance.now()-t<10){ const [el,k,h]=_tq.shift(); if(el.isConnected||_thumbs.has(k+'|0')===false) putThumb(el,k,h); }
  if(_tq.length) setTimeout(_tqRun,16); else _tqOn=false; }

// ---- Kurze Erklärung zum gewählten Bauwerk ----
const TOOL_TIP={
  road:'Über die Karte ziehen', bridge:'Über Wasser ziehen', wall:'Über die Karte ziehen', tower:'Direkt auf eine Mauer oder ein freies Feld setzen', gate:'Auf eine Straße oder Mauer setzen', aqueduct:'Vom Reservoir zum Brunnenhaus ziehen, auch quer über Straßen',
  roadblock:'Auf eine Straße tippen – Läufer kehren dort um', raze:'Gebäude antippen oder darüberwischen', house:'Braucht Wasser und eine Straße',
  well:'Versorgt Häuser in der Nähe mit Wasser', reservoir:'Muss an Fluss oder See grenzen', fountain:'An ein Aquädukt anschließen, versorgt 5 Felder weit',
  market:'Verteilt Nahrung und Güter an Häuser', forum:'Zieht die Steuern ein', firehouse:'Schützt die Umgebung vor Bränden', engineer:'Schützt Gebäude vor dem Einsturz',
  tradepost:'Ausfuhr und Einfuhr stellst du unter Menü › Handel ein', warehouse:'Lagert Holz, Stein und Marmor', horreum:'Häuser im Umkreis verbrauchen weniger Nahrung',
  grainfield:'Korn für die Mühle', farm:'Korn für die Mühle', mill:'Mahlt Korn zu Mehl', bakery:'Backt Brot aus Mehl', fisher:'Muss ans Wasser grenzen',
  orchard:'Liefert Obst an den Markt, ruht im Winter', vegfarm:'Liefert Gemüse an den Markt', livestock:'Liefert Fleisch an den Markt',
  claypit:'Lehm für die Töpferei', pottery:'Macht Keramik aus Lehm', workshop:'Macht Möbel aus Holz', olivegrove:'Oliven für die Ölpresse', oilpress:'Presst Öl aus Oliven',
  vineyard:'Trauben für die Kelterei', winery:'Keltert Wein aus Trauben', pasture:'Wolle für die Weberei', weavery:'Webt Stoff aus Wolle',
  woodcutter:'Muss an einen Wald grenzen', quarry:'Muss an Geröll grenzen', marblequarry:'Muss an Marmor grenzen', ironmine:'Muss an Eisenerz grenzen', smithy:'Schmiedet Waffen aus Eisen',
  arch:'Gerade Straße antippen, links und rechts je 1 Feld frei',
};
function toolTip(k){ const d=BUILD[k]; if(TOOL_TIP[k]) return TOOL_TIP[k];
  if(d.service==='religion') return 'Hebt die Gunst der Gottheit, Eingang dreht sich zur Straße';
  if(d.foot) return 'Braucht '+d.foot[0]+'×'+d.foot[1]+' freie, flache Felder';
  if(d.deco) return 'Macht die Umgebung schöner, braucht keine Straße';
  return 'Auf die Karte tippen'; }
const nf=n=>Math.round(n).toLocaleString('de-DE');

// ---- Leiste unten ----
const appEl=document.getElementById('app'), dockEl=document.getElementById('dock'), toolsEl=document.getElementById('tools'), stageEl=document.getElementById('stage');
function uiClick(){ if(typeof audioInit==='function')audioInit(); if(typeof sfxClick==='function')sfxClick(); }
function _dockBtn(id,label,key,ic,fn){ const b=document.createElement('button'); b.className='tool'; b.id=id; if(key)b.dataset.key=key;
  b.innerHTML='<span class="th">'+(ic?icon(ic):'')+'</span><span>'+label+'</span>'; b.onclick=()=>{ uiClick(); fn(); }; toolsEl.appendChild(b);
  if(key&&!ic) queueThumb(b.firstChild,key,38); return b; }
_dockBtn('tRoad','Straße','road',null,()=>setTool(tool==='road'?'hand':'road'));
_dockBtn('tHouse','Haus','house',null,()=>setTool(tool==='house'?'hand':'house'));
_dockBtn('tBuild','Bauen',null,'build',()=>toggleBuild());
_dockBtn('tRaze','Abriss','raze','pick',()=>setTool(tool==='raze'?'hand':'raze'));
const menuBtn=_dockBtn('tMenu','Menü',null,'menu',()=>toggleMenu());
menuBtn.insertAdjacentHTML('beforeend','<span class="badge" hidden></span>');

// ---- Aktives Werkzeug: sagt, was gerade gebaut wird, und beendet es ----
const strip=document.createElement('div'); strip.id='strip'; strip.hidden=true;
strip.innerHTML='<span class="th"></span><div class="tx"><b></b><small></small></div><button id="stripEnd">Fertig</button>';
stageEl.appendChild(strip);
strip.querySelector('button').onclick=()=>{ uiClick(); setTool('hand'); };
function setTool(key){
  tool=key; toggleBuild(false);
  if(tool!=='hand'){ closePanel(); if(typeof selectedUnit!=='undefined')selectedUnit=null; hint.classList.add('hide'); }
  syncTools();
}
function syncTools(){
  document.querySelectorAll('.tool').forEach(t=>t.classList.toggle('active',!!t.dataset.key&&t.dataset.key===tool));
  const on=tool!=='hand'; strip.hidden=!on; appEl.classList.toggle('tool-on',on); if(!on) return;
  const d=BUILD[tool], th=strip.querySelector('.th');
  if(tool==='raze'){ th.innerHTML=icon('pick'); delete th.dataset.th; } else putThumb(th,tool,42);
  const b=strip.querySelector('b'); b.textContent=d.label;
  if(d.cost){ const u=document.createElement('u'); u.textContent=nf(d.cost)+' D'; b.appendChild(u); }
  strip.querySelector('small').textContent=toolTip(tool);
}

// ---- Baumenü ----
const buildEl=document.createElement('div'); buildEl.id='build'; buildEl.hidden=true;
buildEl.innerHTML='<div id="cats"></div><div id="cards"></div>'; dockEl.appendChild(buildEl);
let openCat=CATS[0].key, _buildReady=false;
function toggleBuild(on){
  if(on===undefined) on=buildEl.hidden;
  if(on===!buildEl.hidden) return;
  buildEl.hidden=!on; appEl.classList.toggle('build-open',on);
  if(on){ closePanel(); if(tool!=='hand'){ tool='hand'; syncTools(); }
    if(!_buildReady){ _buildReady=true;
      for(const c of CATS){ const b=document.createElement('button'); b.className='cat'; b.dataset.cat=c.key;
        b.innerHTML='<span class="th"></span><span>'+c.label+'</span>'; b.onclick=()=>{ uiClick(); showCat(c.key); };
        buildEl.firstChild.appendChild(b); queueThumb(b.firstChild,c.pic,34); } }
    showCat(openCat); }
}
function showCat(key){ openCat=key; const cat=CATS.find(c=>c.key===key), box=buildEl.lastChild; box.textContent=''; box.scrollTop=0;
  buildEl.querySelectorAll('.cat').forEach(b=>b.classList.toggle('on',b.dataset.cat===key));
  for(const k of cat.items){ const d=BUILD[k], b=document.createElement('button'), f=d.foot||(k==='warehouse'?[2,2]:k==='arch'?[3,1]:null);
    b.className='card'; b.dataset.k=k;
    b.innerHTML='<span class="th"></span>'+(f?'<span class="sz">'+f[0]+'×'+f[1]+'</span>':'')+'<span class="nm">'+d.label+'</span><span class="cost">'+(d.cost?nf(d.cost)+' D':'frei')+'</span>';
    b.onclick=()=>{ uiClick(); setTool(k); }; box.appendChild(b); queueThumb(b.firstChild,k,58); }
  markPoor(); }
function markPoor(){ if(buildEl.hidden) return; buildEl.querySelectorAll('.card').forEach(b=>b.classList.toggle('poor',BUILD[b.dataset.k].cost>money)); }
// Tippen auf die Karte schließt zuerst das Baumenü
stageEl.addEventListener('pointerdown',e=>{ if(!buildEl.hidden){ toggleBuild(false); e.stopPropagation(); e.preventDefault(); } },true);

// ---- Fenster: immer nur eins offen, Tippen daneben schließt ----
const scrim=document.createElement('div'); scrim.id='scrim'; scrim.hidden=true; appEl.appendChild(scrim);
const WINS={goalsBox:()=>toggleGoals(false),godsBox:()=>toggleGods(false),tradeBox:()=>toggleTrade(false),advBox:()=>toggleAdvisor(false),slotBox:()=>toggleSlots(null),sys:()=>toggleMenu(false)};
function _shown(id){ const b=document.getElementById(id); return !!b&&!b.hidden&&b.style.display!=='none'; }
function syncScrim(){ scrim.hidden=!Object.keys(WINS).some(_shown); }
function closeWins(but){ for(const id in WINS) if(id!==but&&_shown(id)) WINS[id](); }
scrim.onclick=()=>closeWins();
function _wrapWin(fn,id){ return function(a){ const r=fn(a); if(_shown(id)){ closeWins(id); toggleBuild(false); closePanel(); } syncScrim(); return r; }; }
toggleGoals=_wrapWin(toggleGoals,'goalsBox'); toggleGods=_wrapWin(toggleGods,'godsBox'); toggleTrade=_wrapWin(toggleTrade,'tradeBox');
toggleAdvisor=_wrapWin(toggleAdvisor,'advBox'); toggleSlots=_wrapWin(toggleSlots,'slotBox');

// ---- Menüfenster: sammelt die Knöpfe aller Module, beschriftet und gruppiert ----
const MENU=[
  ['Stadt',{bAdv:'Berater',bGoals:'Aufgaben',bGods:'Götter',bTrade:'Handel',btnReport:'Statistik'}],
  ['Spielstand',{bSave:'Speichern',bLoad:'Laden',bNew:'Neue Karte',bExport:'Exportieren',bImport:'Importieren'}],
  ['Einstellungen',{btnSound:()=>'Ton '+(soundIsOn()?'an':'aus'),bMusic:()=>'Musik '+(musicIsOn()?'an':'aus'),
    bDay:()=>ENV.dayOn?'Tag & Nacht':'Immer Tag',bQual:()=>({auto:'Grafik auto',high:'Grafik hoch',eco:'Sparsam'})[QUALITY.mode]}],
];
const sysEl=document.getElementById('sys');
function _menuLabels(){ for(const [,g] of MENU) for(const id in g){ const b=document.getElementById(id); if(b) b.dataset.label=typeof g[id]==='function'?g[id](b):g[id]; }
  const m=document.getElementById('bMusic'), s=document.getElementById('btnSound'), v=sysEl.querySelector('.mver');
  if(m) m.textContent=musicIsOn()?'🎵':'🔇'; if(s){ s.textContent=soundIsOn()?'🔊':'🔇'; s.classList.toggle('off',!soundIsOn()); }
  if(v) v.textContent='TERRANOVA Pre-Alpha '+GAME_VERSION+' · '+audioStatus(); }
function _menuBuild(){
  const own=[...sysEl.querySelectorAll('button')]; sysEl.classList.add('win');
  const head=document.createElement('div'); head.className='winHead'; head.innerHTML='<div class="winT">Menü</div><button class="winX" aria-label="Schließen">'+icon('close')+'</button>';
  head.lastChild.onclick=()=>toggleMenu(false); sysEl.prepend(head);
  const known=new Set();
  MENU.forEach(([name,g],i)=>{ const h=document.createElement('div'); h.className='mg'; h.textContent=name; const t=document.createElement('div'); t.className='mtiles'; sysEl.append(h,t);
    for(const id in g){ const b=document.getElementById(id); if(b){ t.appendChild(b); known.add(b);
      b.addEventListener('click',()=>{ if(i<2) toggleMenu(false); else { setTimeout(_menuLabels,0); setTimeout(_menuLabels,700); } }); } } });
  const rest=own.filter(b=>!known.has(b)); for(const b of rest){ b.dataset.label=b.title; sysEl.lastChild.appendChild(b); }   // neue Module tauchen von selbst auf
  const v=document.createElement('div'); v.className='mver'; v.textContent='TERRANOVA Pre-Alpha '+GAME_VERSION; sysEl.appendChild(v);
  _menuBuilt=true; }
let _menuBuilt=false;
function toggleMenu(on){ if(on===undefined) on=sysEl.hidden; if(on&&!_menuBuilt) _menuBuild();
  if(on){ closeWins('sys'); toggleBuild(false); closePanel(); _menuLabels(); setTimeout(_menuLabels,700); } sysEl.hidden=!on; syncScrim(); }

// ---- Anzeigen auf der Karte: nächstes Ziel und dringendste Meldung ----
const chips=document.createElement('div'); chips.id='chips';
chips.innerHTML='<button class="chip" hidden><span></span><em></em><i></i></button><button class="chip alert" hidden><span></span><em></em></button>';
stageEl.appendChild(chips); const [goalChip,alertChip]=chips.children;
goalChip.onclick=()=>{ uiClick(); toggleGoals(true); }; alertChip.onclick=()=>{ uiClick(); toggleAdvisor(true); };
function updateChips(){
  const g=activeGoals()[0]; goalChip.hidden=!g;
  if(g){ let v=0,n=1; try{ [v,n]=g.p(); }catch(e){} goalChip.children[0].textContent=g.t; goalChip.children[1].textContent=nf(Math.min(v,n))+'/'+nf(n); goalChip.children[2].style.width=Math.max(0,Math.min(100,v/n*100))+'%'; }
  const R=advisorReports().filter(r=>r.prio<=2); alertChip.hidden=!R.length; const bd=menuBtn.querySelector('.badge'); bd.hidden=!R.length; bd.textContent=R.length;
  if(R.length){ alertChip.children[0].textContent=R[0].icon+' '+R[0].title; alertChip.children[1].textContent=R.length>1?'+'+(R.length-1):''; } }
setInterval(()=>{ if(!document.hidden&&grid.length===GRID) updateChips(); },2000);

// ---- Info-Fenster: Karte rückt nach, Aktionen ----
const _openPanel0=openPanel;
openPanel=function(x,y){ if(!selectedTile||selectedTile.x!==x||selectedTile.y!==y){ infoMore=false; _razeArm(false); }
  _openPanel0(x,y);
  const p=project(x+0.5,y+0.5), lim=stageEl.clientHeight-_info().offsetHeight-50; if(p.y>lim) cam.y-=p.y-lim; };
let _rzT=0; const _rz=document.getElementById('infoRaze');
function _razeArm(on){ clearTimeout(_rzT); _rz.classList.toggle('sure',on); _rz.innerHTML=icon('pick')+(on?'Wirklich?':'Abreißen'); if(on) _rzT=setTimeout(()=>_razeArm(false),3000); }
_razeArm(false);
_rz.onclick=()=>{ if(!selectedTile) return; if(!_rz.classList.contains('sure')){ _razeArm(true); return; }
  const {x,y}=selectedTile, k=tool; _razeArm(false); tool='raze'; place(x,y); tool=k; closePanel(); _lastSig=null; };
document.getElementById('infoAgain').innerHTML=icon('plus')+'Noch eins';
document.getElementById('infoAgain').onclick=()=>{ if(selectedTile){ uiClick(); setTool(grid[selectedTile.y][selectedTile.x].type); } };
document.getElementById('infoTurn').innerHTML=icon('turn')+'Drehen';
document.getElementById('infoClose').innerHTML=icon('close');
document.getElementById('zin').innerHTML=icon('plus'); document.getElementById('zout').innerHTML=icon('minus');
document.querySelector('#speed button').innerHTML=icon('pause');
