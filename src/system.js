/* TERRA · system.js — Speichern/Laden · Pause/Zeitraffer · Gebäude-Info-Panel */

/* ============================================================
   1) SPEICHERN & LADEN  (localStorage)
   ============================================================ */
let SAVE_KEY='terra_save_v1';

function hasSave(){ try{return !!localStorage.getItem(SAVE_KEY);}catch(e){return false;} }

function saveGame(silent){
  try{
    const data={ v:1, grid:GRID, money, pop, tickCount, won, lost,
      cam:{x:cam.x,y:cam.y,scale:cam.scale}, env:{regime:ENV.regime||null, day:ENV.day, dayN:ENV.dayN||0}, goals:(typeof GOALSTATE!=='undefined'?GOALSTATE.done:[]), gods:(typeof GODSTATE!=='undefined'?GODSTATE:null), trade:(typeof TRADESTATE!=='undefined'?TRADESTATE:null), raid:(typeof RAIDSTATE!=='undefined'?{next:RAIDSTATE.next}:null), policy:(typeof POLICY!=='undefined'?POLICY:null), tiles:grid };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    if(!silent)flash('Spiel gespeichert ✓');
    return true;
  }catch(e){ if(!silent)flash('Speichern fehlgeschlagen'); return false; }
}

function loadGame(silent){
  try{
    const raw=localStorage.getItem(SAVE_KEY);
    if(!raw){ if(!silent)flash('Kein Spielstand vorhanden'); return false; }
    const d=JSON.parse(raw);
    if(!d.tiles||d.grid!==GRID||d.tiles.length!==GRID){
      if(!silent)flash('Spielstand passt nicht zur Kartengröße'); return false; }
    grid=d.tiles;
    money=d.money|0; pop=d.pop|0; tickCount=d.tickCount|0;
    won=!!d.won; lost=!!d.lost;
    walkers=[];                                   // Läufer entstehen neu
    if(typeof units!=='undefined')units=[]; if(typeof selectedUnit!=='undefined')selectedUnit=null;   // Kohorten neu aufstellen
    if(d.cam){ cam.x=d.cam.x; cam.y=d.cam.y; cam.scale=d.cam.scale; }
    if(typeof GOALSTATE!=='undefined'){ GOALSTATE.done=Array.isArray(d.goals)?d.goals.slice():[]; if(!Array.isArray(d.goals)&&typeof syncGoalsSilently==='function') syncGoalsSilently(); if(typeof updateRankTitle==='function') updateRankTitle(); }
    if(typeof GODSTATE!=='undefined'){ if(d.gods&&d.gods.fav){ Object.assign(GODSTATE.fav,d.gods.fav); GODSTATE.fest=d.gods.fest||null; GODSTATE.marsShield=d.gods.marsShield||0; } else { for(const k in GODSTATE.fav) GODSTATE.fav[k]=(typeof godTarget==='function')?godTarget(k):50; GODSTATE.fest=null; } GODSTATE.grace=240; }
    if(typeof TRADESTATE!=='undefined'){ TRADESTATE.mode=(d.trade&&d.trade.mode)||{}; TRADESTATE.year=(d.trade&&d.trade.year)||{exp:0,imp:0}; }
    if(typeof RAIDSTATE!=='undefined'){ RAIDSTATE.bands=[]; RAIDSTATE.fx=[]; RAIDSTATE.warned=false; RAIDSTATE.next=(d.raid&&d.raid.next)||0; }
    if(typeof POLICY!=='undefined'){ POLICY.tax=(d.policy&&d.policy.tax!=null)?d.policy.tax:1; POLICY.wage=(d.policy&&d.policy.wage!=null)?d.policy.wage:1; }
    if(d.env){ ENV.regime=d.env.regime||null; if(typeof d.env.day==='number') ENV.day=d.env.day; ENV.dayN=typeof d.env.dayN==='number'?d.env.dayN:4; }
    if(typeof initAllWildlife==='function') try{ initAllWildlife(); }catch(e){}
    closePanel();
    updateHUD();
    if(!silent)flash('Spiel geladen ✓');
    return true;
  }catch(e){ if(!silent)flash('Laden fehlgeschlagen'); return false; }
}

// ---- Spielstand exportieren / importieren (Datei) – z.B. um ihn in eine andere App/ein anderes Gerät zu übertragen ----
function exportGame(){
  saveGame(true);
  let raw; try{ raw=localStorage.getItem(SAVE_KEY); }catch(e){}
  if(!raw){ flash('Kein Spielstand zum Exportieren'); return; }
  const yr=Math.floor(tickCount/YEAR_TICKS)+1, name='terranova-jahr'+yr+'-'+new Date().toISOString().slice(0,10)+'.json';
  const blob=new Blob([raw],{type:'application/json'});
  try{
    const file=new File([blob],name,{type:'application/json'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      navigator.share({files:[file],title:'TERRANOVA Spielstand'}).then(()=>flash('Spielstand exportiert ✓')).catch(()=>{});
      return; }
  }catch(e){}
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500);
  flash('Spielstand als Datei gespeichert ✓');
}
function importGame(){
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json,.txt,application/json,text/plain';
  inp.onchange=()=>{ const f=inp.files&&inp.files[0]; if(!f) return;
    const rd=new FileReader();
    rd.onload=()=>{ try{
        const d=JSON.parse(rd.result);
        if(!d||!d.tiles||d.grid!==GRID){ flash('Diese Datei ist kein passender Spielstand'); return; }
        if(!confirm('Spielstand aus der Datei laden? Der aktuelle Stand wird ersetzt.')) return;
        localStorage.setItem(SAVE_KEY, JSON.stringify(d));
        loadGame(false); if(typeof centerCam==='function'&&!d.cam) centerCam();
      }catch(e){ flash('Datei konnte nicht gelesen werden'); } };
    rd.readAsText(f); };
  inp.click();
}
function newGame(){
  if(!confirm('Neue Karte starten? Der aktuelle Aufbau geht verloren.'))return;
  money=START_MONEY; pop=0; won=false; lost=false; tickCount=0; walkers=[]; tool='hand';
  if(typeof GODSTATE!=='undefined'){ for(const k in GODSTATE.fav) GODSTATE.fav[k]=50; GODSTATE.fest=null; GODSTATE.marsShield=0; GODSTATE.grace=240; }
  if(typeof TRADESTATE!=='undefined'){ TRADESTATE.mode={}; TRADESTATE.year={exp:0,imp:0}; }
  if(typeof RAIDSTATE!=='undefined'){ RAIDSTATE.bands=[]; RAIDSTATE.fx=[]; RAIDSTATE.next=0; RAIDSTATE.warned=false; }
  if(typeof GOALSTATE!=='undefined'){ GOALSTATE.done=[]; if(typeof updateRankTitle==='function') updateRankTitle(); }
  if(typeof units!=='undefined')units=[]; if(typeof selectedUnit!=='undefined')selectedUnit=null;
  if(typeof statReset==='function') statReset();   // Statistik-Historie für neue Karte leeren
  closePanel();
  generateTerrain(); centerCam(); initClouds(); initAllWildlife();
  setTool('hand'); updateChips();
  setSpeed(1);
  updateHUD(); saveGame(true);
  flash('Neue Karte ✦');
}

/* ============================================================
   2) PAUSE & ZEITRAFFER
   ============================================================ */
function setSpeed(n){
  speed=n;
  if(speed>0)lastTick=performance.now();   // sauberer Neustart des Tick-Zyklus
  scheduleTick();
  updateSpeedUI();
  flash(n===0?'Pause ⏸':'Tempo '+n+'×');
}
function updateSpeedUI(){
  document.querySelectorAll('#speed button').forEach(b=>
    b.classList.toggle('on', +b.dataset.sp===speed));
}

/* ============================================================
   3) GEBÄUDE-INFO-PANEL
   ============================================================ */
const _info     = ()=>document.getElementById('info');
const _infoHead = ()=>document.getElementById('infoTitle');
const _infoGlyph= ()=>document.getElementById('infoGlyph');
const _infoBody = ()=>document.getElementById('infoBody');
const _infoWarn = ()=>document.getElementById('infoWarn');

function openPanel(x,y){ selectedTile={x,y}; renderPanel();
  _info().classList.remove('hide');
  document.getElementById('stage').classList.add('info-open'); }
function closePanel(){ selectedTile=null; const p=_info(); if(p)p.classList.add('hide');
  const st=document.getElementById('stage'); if(st)st.classList.remove('info-open'); }

// Live-Refresh aus updateHUD (jeden Tick): Werte aktualisieren oder schließen, wenn abgerissen
function refreshPanel(){
  if(!selectedTile)return;
  const {x,y}=selectedTile;
  if(!inBounds(x,y)||!hasObject(x,y)){ closePanel(); return; }
  renderPanel();
}

function describeTile(x,y){
  const t=grid[y][x];
  const hasRoad=!!adjRoad(x,y);
  const roadRow={k:'Straßenanschluss', v:hasRoad?'ja':'nein', cls:hasRoad?'ok':'bad'};
  if(t.type==='house'){
    const cap=houseCap(t), names=['Hütte','Wohnhaus','Anwesen','Villa','Palast'];
    const att=t.desire||0;
    const FNAME={bread:'Brot',fish:'Fisch',fruit:'Obst',meat:'Fleisch',veg:'Gemüse'};
    const GNAME={cer:'Keramik',oil:'Öl',wine:'Wein',cloth:'Stoff',furn:'Möbel'};
    const fKinds=t.fq?Object.keys(t.fq).filter(k=>t.fq[k]>0).map(k=>FNAME[k]||k):[];
    const gKinds=t.gq?Object.keys(t.gq).filter(k=>t.gq[k]>0).map(k=>GNAME[k]||k):[];
    const fv=fKinds.length, gv=gKinds.length;
    const rows=[
      {k:'Ausbaustufe', v:names[t.lvl]+' ('+(t.lvl+1)+'/5)'},
      {k:'Einwohner',   v:t.res+' / '+cap},
      {k:'Wasser',      v:t.water>0?'versorgt':'fehlt', cls:t.water>0?'ok':'bad'},
      {k:'Nahrung',     v:fv>0?(fv+' Sorten: '+fKinds.join(', ')):'fehlt', cls:fv>0?'ok':'bad'},
      {k:'Güter',       v:gv>0?(gv+' Sorten: '+gKinds.join(', ')+' (+'+(gv*GOODS_BONUS)+' Steuer)'):'keine', cls:gv>0?'ok':''},
      {k:'Gesundheit',  v:(t.bath>0&&t.doctor>0)?('versorgt (+'+HEALTH_BONUS+' Steuer)'):'unzureichend', cls:(t.bath>0&&t.doctor>0)?'ok':'bad'},
      {k:'Unterhaltung',v:t.entertain>0?('versorgt (+'+ENTERTAIN_BONUS+' Steuer)'):'keine', cls:t.entertain>0?'ok':'bad'},
      {k:'Bildung',     v:(t.schul>0&&t.biblio>0)?('versorgt (+'+(EDU_BONUS+(t.akad>0?EDU_BONUS:0))+' Steuer'+(t.akad>0?', Akademie':'')+')'):'unzureichend', cls:(t.schul>0&&t.biblio>0)?'ok':'bad'},
      {k:'Attraktivität',v:att+(att>=ATTRACT_MIN?(' (+'+ATTRACT_BONUS+' Steuer)'):''), cls:att>=ATTRACT_MIN?'ok':'bad'},
      {k:'Brandschutz', v:t.fireSafe>0?'gesichert':'ungeschützt', cls:t.fireSafe>0?'ok':'bad'},
      {k:'Statik',      v:t.engSafe>0?'geprüft':'ungeprüft', cls:t.engSafe>0?'ok':'bad'},
    ];
    const warns=[];
    if(t.water<=0) warns.push('Kein Wasser — Bewohner ziehen nach und nach weg.');
    else if(fv<1) warns.push('Ohne Nahrung bleibt das Haus eine Hütte — ein Markt in Reichweite liefert Nahrung.');
    else if(fv<2) warns.push('Nur 1 Nahrungssorte — eine zweite (Brot + Fisch …) hebt das Haus zum Anwesen (Stufe 3).');
    else if(gv<1) warns.push('Güter vom Markt (Keramik, Öl, Wein, Stoff, Möbel) heben das Haus zur Villa (Stufe 4).');
    else if(gv<2 && t.lvl>=3 && att>=DESIRE_LVL4) warns.push('Eine zweite Gütersorte hebt die Villa zum Palast (Stufe 5).');
    else if(t.lvl>=3 && gv>=2 && att<DESIRE_LVL4) warns.push('🌳 Gärten & Skulpturen in der Nähe (Attraktivität ≥ '+DESIRE_LVL4+') heben die Villa zum Palast (Stufe 5).');
    if(t.plagueRisk) warns.push('🤒 Seuchengefahr — ohne Therme und Arzt erkranken Bewohner. Ein Barbier mindert das Risiko.');
    else if(!(t.bath>0&&t.doctor>0)&&t.res>0){ const miss=[]; if(t.bath<=0)miss.push('Therme'); if(t.doctor<=0)miss.push('Arzt');
      warns.push('Gesundheit unzureichend — es fehlt: '+miss.join(' & ')+'. Eine Einrichtung an einer Straße in der Nähe schützt vor Seuchen.'); }
    if(!(t.schul>0&&t.biblio>0)&&t.res>0){ const miss=[]; if(t.schul<=0)miss.push('Schule'); if(t.biblio<=0)miss.push('Bibliothek');
      warns.push('Bildung unzureichend — es fehlt: '+miss.join(' & ')+'. Eine Akademie verdoppelt zusätzlich den Steuerbonus.'); }
    if(t.fireRisk) warns.push('🔥 Brandgefahr — eine Feuerwache in der Nähe (an einer Straße) schützt.');
    if(t.collapseRisk) warns.push('🏚 Einsturzgefahr — ein Bauingenieur in der Nähe sichert die Statik.');
    if(cap>0&&t.res>=cap) warns.push('Voll belegt — neue Häuser schaffen mehr Platz.');
    return {glyph:(H3D[t.lvl]||H3D[0]).glyph, title:'Haus', rows, warns};
  }
  if(t.type==='statue'){
    const g=DECO.statue, nm=(typeof statueVariantName==='function')?statueVariantName(x,y):g.label;
    return {glyph:g.glyph, title:nm, rows:[
      {k:'Art', v:nm},
      {k:'Funktion', v:'Hebt die Attraktivität der Wohngegend'},
      {k:'Schönheit', v:'+'+g.desire+' im Zentrum'},
      {k:'Reichweite', v:g.range+' Felder (nach außen abnehmend)'},
      {k:'Personal', v:'keines — wirkt sofort, auch ohne Straße'},
    ], warns:['Industrie & Lager in der Nähe mindern die Wirkung — Wohngegend und Produktion trennen.']};
  }
  if(typeof DECO!=='undefined' && DECO[t.type]){
    const g=DECO[t.type];
    return {glyph:g.glyph, title:g.label, rows:[
      {k:'Funktion', v:'Hebt die Attraktivität der Wohngegend'},
      {k:'Schönheit', v:'+'+g.desire+' im Zentrum'},
      {k:'Reichweite', v:g.range+' Felder (nach außen abnehmend)'},
      {k:'Personal', v:'keines — wirkt sofort, auch ohne Straße'},
    ], warns:['Industrie & Lager in der Nähe mindern die Wirkung — Wohngegend und Produktion trennen.']};
  }
  if(t.type==='ruin'){
    const of=t.ruinOf&&BUILD[t.ruinOf]?BUILD[t.ruinOf].label:'Gebäude';
    return {glyph:'🏚', title:'Ruine', rows:[
      {k:'Früher', v:of},
      {k:'Ursache', v:t.ruinKind==='fire'?'Brand':'Einsturz'},
      {k:'Zustand', v:t.smolder>0?'schwelt noch':'abgekühlt', cls:t.smolder>0?'bad':''},
      {k:'Wirkung', v:'mindert die Attraktivität der Umgebung'},
    ], warns:['Mit dem Abriss-Werkzeug räumen, um hier neu zu bauen.']};
  }
  if(t.type==='aqueduct'||t.type==='reservoir'||t.type==='fountain'){
    const fl=!!t.flowing;
    const info={aqueduct:['🧱','Aquädukt','Leitet Wasser vom Reservoir zu Brunnenhäusern'],reservoir:['🛢','Reservoir','Schöpft Wasser aus Fluss/See und speist das Aquädukt'],fountain:['⛲','Brunnenhaus','Versorgt alle Häuser in '+FOUNTAIN_RANGE+' Feldern dauerhaft mit Wasser']}[t.type];
    const w=[]; if(!fl) w.push(t.type==='reservoir'?'Das Reservoir muss an Wasser grenzen.':'Keine Verbindung zu einem Reservoir – Aquäduktbögen bis hierher ziehen.');
    return {glyph:info[0], title:info[1], rows:[{k:'Funktion', v:info[2]},{k:'Wasser', v:fl?'fließt':'trocken', cls:fl?'ok':'bad'}], warns:w};
  }
  if(t.type==='tradepost'){
    const n=(typeof tradeposts==='function')?tradeposts():0, ex=Object.keys(TRADESTATE.mode).filter(k=>TRADESTATE.mode[k]==='exp').length, im=Object.keys(TRADESTATE.mode).filter(k=>TRADESTATE.mode[k]==='imp').length;
    return {glyph:'⚖️', title:'Handelskontor', rows:[
      {k:'Funktion', v:'Handel mit dem Reich (⚖️ im Menü)'},
      {k:'Ausfuhr', v:ex+' Waren', cls:ex?'ok':''}, {k:'Einfuhr', v:im+' Waren', cls:im?'ok':''},
      {k:'Dieses Jahr', v:'+'+TRADESTATE.year.exp+' / −'+TRADESTATE.year.imp+' Denare'},
    ], warns:(ex+im)?[]:['Noch keine Ware freigegeben – unter Menü › Handel Ausfuhr/Einfuhr wählen.']};
  }
  if(t.type==='horreum'){
    let n=0; for(let yy=Math.max(0,y-HORREUM_RANGE);yy<=Math.min(GRID-1,y+HORREUM_RANGE);yy++)for(let xx=Math.max(0,x-HORREUM_RANGE);xx<=Math.min(GRID-1,x+HORREUM_RANGE);xx++) if(grid[yy][xx].type==='house') n++;
    const rg=ENV.regime==='drought'?'Dürre (Ernte 80 % statt 60 %)':ENV.regime==='wet'?'Regenzeit (reiche Ernte)':'normal';
    return {glyph:'🛖', title:'Kornspeicher (Horreum)', rows:[
      {k:'Funktion', v:'Vorratslager für die Nachbarschaft'},
      {k:'Wirkung', v:'Häuser im Umkreis verbrauchen Nahrung nur halb so schnell'},
      {k:'Reichweite', v:HORREUM_RANGE+' Felder'},
      {k:'Versorgte Häuser', v:String(n), cls:n?'ok':''},
      {k:'Bei Dürre', v:'mildert Ernteausfälle in der ganzen Stadt'},
      {k:'Wetterlage', v:rg},
    ], warns:n?[]:['Noch keine Wohnhäuser im Umkreis.']};
  }
  if(t.type==='well'){
    return {glyph:'💧', title:'Brunnen', rows:[
      {k:'Funktion', v:'Versorgt Häuser mit Wasser'},
      roadRow,
      {k:'Trägerintervall', v:'alle '+BUILD.well.every+' Ticks'},
    ], warns: hasRoad?[]:['Keine angrenzende Straße — der Wasserträger kann nicht losziehen.']};
  }
  if(t.type==='market'){
    const w=hasRoad?[]:['Keine angrenzende Straße — der Markthändler kann nicht losziehen.'];
    if(FOOD_KINDS.every(k=>(t[k]||0)<=0)) w.push('Keine Nahrung — Bäckerei, Fischer, Obsthain, Gemüsegarten oder Viehhof liefern Nachschub.');
    return {glyph:'🧺', title:'Markt', rows:[
      {k:'Funktion', v:'Verteilt Nahrung & Güter sortenweise (je Läufer eine Sorte)'},
      {k:'Brot-Lager',    v:(t.bread||0)+' / 8'},
      {k:'Fisch-Lager',   v:(t.fish ||0)+' / 8'},
      {k:'Obst-Lager',    v:(t.fruit||0)+' / 8'},
      {k:'Gemüse-Lager',  v:(t.veg  ||0)+' / 8'},
      {k:'Fleisch-Lager', v:(t.meat ||0)+' / 8'},
      {k:'Keramik-Lager', v:(t.cer||0)+' / 8'},
      {k:'Öl-Lager',      v:(t.oil||0)+' / 8'},
      {k:'Wein-Lager',    v:(t.wine||0)+' / 8'},
      {k:'Stoff-Lager',   v:(t.cloth||0)+' / 8'},
      {k:'Möbel-Lager',   v:(t.furn||0)+' / 8'},
      roadRow,
      {k:'Trägerintervall', v:'alle '+BUILD.market.every+' Ticks'},
    ], warns:w};
  }
  if(t.type==='forum'){
    return {glyph:'🏛️', title:'Forum', rows:[
      {k:'Funktion', v:'Treibt Steuern bei versorgten Häusern ein'},
      roadRow,
      {k:'Trägerintervall', v:'alle '+BUILD.forum.every+' Ticks'},
    ], warns: hasRoad?[]:['Keine angrenzende Straße — der Steuereintreiber kann nicht losziehen.']};
  }
  if(t.type==='claypit'){
    const link=!!findPath(x,y,'pottery');
    return {glyph:'🕳️', title:'Lehmgrube', rows:[
      {k:'Funktion', v:'Fördert Lehm'},
      {k:'Liefert an', v:'Töpferei (über Straße)'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns: link?[]:['Keine Straßenverbindung zu einer Töpferei — der Lehm bleibt liegen.']};
  }
  if(t.type==='pottery'){
    const link=!!findPath(x,y,'market'); const w=[];
    if((t.clay||0)<=0) w.push('Kein Lehm — eine angeschlossene Lehmgrube liefert Nachschub.');
    if(!link) w.push('Keine Straßenverbindung zum Markt — Keramik bleibt im Lager.');
    return {glyph:'🏺', title:'Töpferei', rows:[
      {k:'Lehm-Lager',   v:(t.clay||0)+' / 8'},
      {k:'Keramik-Lager',v:(t.cer ||0)+' / 8'},
      {k:'Wandelt', v:'Lehm → Keramik'},
      {k:'Liefert an', v:'Markt (über Straße)'},
    ], warns:w};
  }
  if(t.type==='workshop'){
    const link=!!findPath(x,y,'market'); const w=[];
    if((t.wood||0)<=0) w.push('Kein Holz — ein angeschlossener Holzfäller liefert Nachschub (er beliefert die Schreinerei bevorzugt vor dem Lager).');
    if(!link) w.push('Keine Straßenverbindung zum Markt — die Möbel bleiben im Lager.');
    return {glyph:'🪑', title:'Schreinerei', rows:[
      {k:'Holz-Lager',  v:(t.wood||0)+' / 8'},
      {k:'Möbel-Lager', v:(t.furn||0)+' / 8'},
      {k:'Wandelt', v:'Holz → Möbel'},
      {k:'Liefert an', v:'Markt (über Straße)'},
    ], warns:w};
  }
  if(t.type==='grainfield'){
    const link=!!findPath(x,y,'mill');
    return {glyph:'🌾', title:'Getreidefeld', rows:[
      {k:'Funktion', v:'Baut Getreide an (auch ohne Straße)'},
      {k:'Getreide-Lager', v:(t.grain||0)+' / 8'},
      {k:'Liefert an', v:'Mühle (über Straße)'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns: link?[]:['Ohne Straße zur Mühle füllt sich nur das Lager — angebaut wird trotzdem.']};
  }
  if(t.type==='farm'){
    const link=!!findPath(x,y,'mill');
    return {glyph:'🐂', title:'Bauernhof', rows:[
      {k:'Funktion', v:'Erntet Getreide das ganze Jahr (kontinuierlich)'},
      {k:'Getreide-Lager', v:(t.grain||0)+' / 8'},
      {k:'Liefert an', v:'Mühle (über Straße)'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns: link?[]:['Keine Straße zur Mühle — das Getreide bleibt im Lager.']};
  }
  if(t.type==='mill'){
    const link=!!findPath(x,y,'bakery'); const w=[];
    if((t.grain||0)<=0) w.push('Kein Getreide — ein angeschlossenes Feld oder ein Bauernhof liefert Nachschub.');
    if(!link) w.push('Keine Straßenverbindung zur Bäckerei — das Mehl bleibt im Lager.');
    return {glyph:'⚙', title:'Mühle', rows:[
      {k:'Getreide-Lager', v:(t.grain||0)+' / 8'},
      {k:'Mehl-Lager',     v:(t.flour||0)+' / 8'},
      {k:'Wandelt', v:'Getreide → Mehl'},
      {k:'Liefert an', v:'Bäckerei (über Straße)'},
    ], warns:w};
  }
  if(t.type==='bakery'){
    const link=!!findPath(x,y,'market'); const w=[];
    if((t.flour||0)<=0) w.push('Kein Mehl — eine angeschlossene Mühle liefert Nachschub.');
    if(!link) w.push('Keine Straßenverbindung zum Markt — die Nahrung bleibt im Lager.');
    return {glyph:'🍞', title:'Bäckerei', rows:[
      {k:'Mehl-Lager',    v:(t.flour||0)+' / 8'},
      {k:'Nahrung-Lager', v:(t.bread||0)+' / 8'},
      {k:'Wandelt', v:'Mehl → Nahrung'},
      {k:'Liefert an', v:'Markt (über Straße)'},
    ], warns:w};
  }
  if(t.type==='olivegrove'){
    const link=!!findPath(x,y,'oilpress');
    return {glyph:'🫒', title:'Olivenhain', rows:[
      {k:'Funktion', v:'Erntet Oliven das ganze Jahr (kontinuierlich)'},
      {k:'Oliven-Lager', v:(t.olive||0)+' / 8'},
      {k:'Liefert an', v:'Ölpresse (über Straße)'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns: link?[]:['Keine Straße zur Ölpresse — die Oliven bleiben im Lager.']};
  }
  if(t.type==='oilpress'){
    const link=!!findPath(x,y,'market'); const w=[];
    if((t.olive||0)<=0) w.push('Keine Oliven — ein angeschlossener Olivenhain liefert Nachschub.');
    if(!link) w.push('Keine Straßenverbindung zum Markt — das Öl bleibt im Lager.');
    return {glyph:'🫙', title:'Ölpresse', rows:[
      {k:'Oliven-Lager', v:(t.olive||0)+' / 8'},
      {k:'Öl-Lager',     v:(t.oil ||0)+' / 8'},
      {k:'Wandelt', v:'Oliven → Öl'},
      {k:'Liefert an', v:'Markt (über Straße)'},
    ], warns:w};
  }
  if(t.type==='vineyard'){
    const link=!!findPath(x,y,'winery');
    return {glyph:'🍇', title:'Weinberg', rows:[
      {k:'Funktion', v:'Erntet Trauben das ganze Jahr (kontinuierlich)'},
      {k:'Trauben-Lager', v:(t.grape||0)+' / 8'},
      {k:'Liefert an', v:'Kelterei (über Straße)'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns: link?[]:['Keine Straße zur Kelterei — die Trauben bleiben im Lager.']};
  }
  if(t.type==='winery'){
    const link=!!findPath(x,y,'market'); const w=[];
    if((t.grape||0)<=0) w.push('Keine Trauben — ein angeschlossener Weinberg liefert Nachschub.');
    if(!link) w.push('Keine Straßenverbindung zum Markt — der Wein bleibt im Lager.');
    return {glyph:'🍷', title:'Kelterei', rows:[
      {k:'Trauben-Lager', v:(t.grape||0)+' / 8'},
      {k:'Wein-Lager',    v:(t.wine ||0)+' / 8'},
      {k:'Wandelt', v:'Trauben → Wein'},
      {k:'Liefert an', v:'Markt (über Straße)'},
    ], warns:w};
  }
  if(t.type==='pasture'){
    const link=!!findPath(x,y,'weavery');
    return {glyph:'🐑', title:'Schafweide', rows:[
      {k:'Funktion', v:'Liefert Wolle das ganze Jahr (kontinuierlich)'},
      {k:'Woll-Lager', v:(t.wool||0)+' / 8'},
      {k:'Liefert an', v:'Weberei (über Straße)'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns: link?[]:['Keine Straße zur Weberei — die Wolle bleibt im Lager.']};
  }
  if(t.type==='weavery'){
    const link=!!findPath(x,y,'market'); const w=[];
    if((t.wool||0)<=0) w.push('Keine Wolle — eine angeschlossene Schafweide liefert Nachschub.');
    if(!link) w.push('Keine Straßenverbindung zum Markt — der Stoff bleibt im Lager.');
    return {glyph:'🧵', title:'Weberei', rows:[
      {k:'Woll-Lager',  v:(t.wool ||0)+' / 8'},
      {k:'Stoff-Lager', v:(t.cloth||0)+' / 8'},
      {k:'Wandelt', v:'Wolle → Stoff'},
      {k:'Liefert an', v:'Markt (über Straße)'},
    ], warns:w};
  }
  if(t.type==='ironmine'){
    const link=!!findPath(x,y,'smithy');
    const near=neighbors(x,y).some(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].terr==='ironrock');
    const w=[];
    if(!near) w.push('Kein angrenzendes Eisenvorkommen — die Eisenmine braucht Erzfels nebenan.');
    if(!link) w.push('Keine Straßenverbindung zur Schmiede — das Erz bleibt liegen.');
    return {glyph:'⛏️', title:'Eisenmine', rows:[
      {k:'Funktion', v:'Bricht Eisenerz (unerschöpflich)'},
      {k:'Erz-Lager', v:(t.iron||0)+' / 8'},
      {k:'Liefert an', v:'Schmiede (über Straße)'},
      {k:'Erzfels', v:near?'angrenzend':'fehlt', cls:near?'ok':'bad'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns:w};
  }
  if(t.type==='smithy'){
    const link=!!findPath(x,y,'market'); const w=[];
    if((t.iron||0)<=0) w.push('Kein Eisen — eine angeschlossene Eisenmine liefert Nachschub.');
    if(!link) w.push('Keine Straßenverbindung zum Markt — die Waffen bleiben im Lager.');
    return {glyph:'⚔️', title:'Schmiede', rows:[
      {k:'Erz-Lager',    v:(t.iron  ||0)+' / 8'},
      {k:'Waffen-Lager', v:(t.weapon||0)+' / 8'},
      {k:'Wandelt', v:'Eisen → Waffen'},
      {k:'Liefert an', v:'Markt (über Straße)'},
    ], warns:w};
  }
  if(t.type==='orchard'||t.type==='vegfarm'||t.type==='livestock'){
    const link=!!findPath(x,y,'market'), P=FOOD_FARM[t.type];
    const INFO={orchard:['🍎','Obsthain','Obst','Erntet Obst — Herbst ertragreich, im Winter Ruhe'],
                vegfarm:['🥬','Gemüsegarten','Gemüse','Baut Gemüse an — im Winter halber Ertrag'],
                livestock:['🐖','Viehhof','Fleisch','Hält Vieh — liefert ganzjährig Fleisch']}[t.type];
    return {glyph:INFO[0], title:INFO[1], rows:[
      {k:'Funktion', v:INFO[3]},
      {k:INFO[2]+'-Lager', v:(t[P.kind]||0)+' / 8'},
      {k:'Liefert an', v:'Markt (über Straße)'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns: link?[]:['Keine Straßenverbindung zum Markt — '+INFO[2]+' bleibt im Lager.']};
  }
  if(t.type==='fisher'){
    const link=!!findPath(x,y,'market');
    const school=!!findWaterPath(x,y);
    const w=[];
    if(!school) w.push('Kein Fischschwarm über Wasser erreichbar — die Hütte muss an einem See/Fluss mit Schwarm liegen.');
    if(!link) w.push('Keine Straßenverbindung zum Markt — der Fang bleibt im Lager.');
    return {glyph:'🎣', title:'Fischer', rows:[
      {k:'Funktion', v:'Boot fängt Fisch am Schwarm (endlos)'},
      {k:'Fisch-Lager', v:(t.fish||0)+' / 8'},
      {k:'Fischschwarm', v:school?'erreichbar':'keiner', cls:school?'ok':'bad'},
      {k:'Liefert an', v:'Markt (über Straße)'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns:w};
  }
  if(t.type==='firehouse'){
    return {glyph:'🧯', title:'Feuerwache', rows:[
      {k:'Funktion', v:'Schützt nahe Gebäude vor Brand'},
      {k:'Reichweite', v:'entlang der Straße (Läufer)'},
      {k:'Trägerintervall', v:'alle '+BUILD.firehouse.every+' Ticks'},
    ], warns: adjRoad(x,y)?[]:['Keine angrenzende Straße — der Brandschutz-Läufer kann nicht losziehen.']};
  }
  if(t.type==='engineer'){
    return {glyph:'🛠', title:'Bauingenieur', rows:[
      {k:'Funktion', v:'Sichert nahe Gebäude gegen Einsturz'},
      {k:'Reichweite', v:'entlang der Straße (Läufer)'},
      {k:'Trägerintervall', v:'alle '+BUILD.engineer.every+' Ticks'},
    ], warns: adjRoad(x,y)?[]:['Keine angrenzende Straße — der Ingenieur kann nicht losziehen.']};
  }
  if(t.type==='woodcutter'){
    const link=!!findPath(x,y,'warehouse');
    const near=neighbors(x,y).some(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].terr==='forest');
    const w=[];
    if(!near) w.push('Kein angrenzender Wald — der Holzfäller braucht Wald nebenan.');
    if(!link) w.push('Keine Straßenverbindung zum Lagerhaus — das Holz bleibt liegen.');
    return {glyph:'🪓', title:'Holzfäller', rows:[
      {k:'Funktion', v:'Schlägt Holz (Wald wächst nach)'},
      {k:'Holz-Lager', v:(t.wood||0)+' / 8'},
      {k:'Liefert an', v:'Lagerhaus (über Straße)'},
      {k:'Wald', v:near?'angrenzend':'fehlt', cls:near?'ok':'bad'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns:w};
  }
  if(t.type==='quarry'){
    const link=!!findPath(x,y,'warehouse');
    const near=neighbors(x,y).some(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].terr==='rock');
    const w=[];
    if(!near) w.push('Kein angrenzendes Steinvorkommen — der Steinbruch braucht Fels nebenan.');
    if(!link) w.push('Keine Straßenverbindung zum Lagerhaus — der Stein bleibt liegen.');
    return {glyph:'⛏️', title:'Steinbruch', rows:[
      {k:'Funktion', v:'Bricht Stein (unerschöpflich)'},
      {k:'Stein-Lager', v:(t.stone||0)+' / 8'},
      {k:'Liefert an', v:'Lagerhaus (über Straße)'},
      {k:'Fels', v:near?'angrenzend':'fehlt', cls:near?'ok':'bad'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns:w};
  }
  if(t.type==='marblequarry'){
    const link=!!findPath(x,y,'warehouse');
    const near=neighbors(x,y).some(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].terr==='marble');
    const w=[];
    if(!near) w.push('Kein angrenzendes Marmorvorkommen — der Marmorbruch braucht Marmorfels nebenan.');
    if(!link) w.push('Keine Straßenverbindung zum Lagerhaus — der Marmor bleibt liegen.');
    return {glyph:'🪨', title:'Marmorbruch', rows:[
      {k:'Funktion', v:'Bricht Marmor'},
      {k:'Marmor-Lager', v:(t.marble||0)+' / 8'},
      {k:'Liefert an', v:'Lagerhaus (über Straße)'},
      {k:'Marmorfels', v:near?'angrenzend':'fehlt', cls:near?'ok':'bad'},
      {k:'Verbindung', v:link?'ja':'keine', cls:link?'ok':'bad'},
    ], warns:w};
  }
  if(t.type==='warehouse'){
    const m=whMaster(x,y), a=(m.wh||[x,y]);
    const tiles=[[a[0],a[1]],[a[0]+1,a[1]],[a[0],a[1]+1],[a[0]+1,a[1]+1]];
    const road=tiles.some(([tx,ty])=>inBounds(tx,ty)&&!!adjRoad(tx,ty));
    return {glyph:'📦', title:'Lagerhaus', rows:[
      {k:'Funktion', v:'Lagert Rohstoffe (2×2 Felder)'},
      {k:'🪵 Holz',   v:(m.wood||0)+' / '+WH_CAP},
      {k:'🪨 Stein',  v:(m.stone||0)+' / '+WH_CAP},
      {k:'🤍 Marmor', v:(m.marble||0)+' / '+WH_CAP},
      {k:'Straßenanschluss', v:road?'ja':'nein', cls:road?'ok':'bad'},
    ], warns: road?[]:['Keine angrenzende Straße — es kann nichts angeliefert werden.']};
  }
  if(t.type==='arch'){
    return {glyph:'🏛', title:'Triumphbogen', rows:[
      {k:'Funktion', v:'Monument: +'+BUILD.arch.desire+' Attraktivität, '+BUILD.arch.range+' Felder weit'},
      {k:'Durchfahrt', v:t.anchor?'Straße führt hindurch':'keine (alter, kleiner Bogen)'},
      {k:'Inschrift', v:'„Senat und Volk von Rom weihten Imperator Caesar Augustus diesen durch Triumphe ausgezeichneten Bogen“'},
    ], warns:t.anchor?[]:['Alte Bauform: abreißen und auf einer geraden Straße neu bauen.']};
  }
  if(t.type==='roadblock'){
    return {glyph:'🚧', title:'Straßensperre', rows:[
      {k:'Funktion', v:'Läufer meiden diese Kachel'},
      {k:'Zweck', v:'Lenkt Träger & Versorger auf andere Wege'},
      {k:'Entfernen', v:'mit Abriss (Straße bleibt)'},
    ], warns:[]};
  }
  if(typeof HEALTH!=='undefined' && HEALTH[t.type]){
    const g=HEALTH[t.type];
    const need={bath:'Bad & Hygiene',doctor:'medizinische Versorgung',barber:'Zusatz-Hygiene'}[g.need]||'Gesundheit';
    return {glyph:g.glyph, title:g.label, rows:[
      {k:'Funktion', v:'Versorgt nahe Häuser: '+need},
      {k:'Reichweite', v:'entlang der Straße (Läufer)'},
      {k:'Gesund =', v:'Therme + Arzt (+'+HEALTH_BONUS+' Steuer, schützt vor Seuchen)'},
      roadRow,
      {k:'Trägerintervall', v:'alle '+BUILD[t.type].every+' Ticks'},
    ], warns: hasRoad?[]:['Keine angrenzende Straße — der Bedienstete kann nicht losziehen.']};
  }
  if(typeof EDUCATION!=='undefined' && EDUCATION[t.type]){
    const g=EDUCATION[t.type];
    const need={schul:'Grundbildung',biblio:'Wissen & Lektüre',akad:'Gelehrsamkeit (Prestige)'}[g.need]||'Bildung';
    return {glyph:g.glyph, title:g.label, rows:[
      {k:'Funktion', v:'Versorgt nahe Häuser: '+need},
      {k:'Reichweite', v:'entlang der Straße (Läufer)'},
      {k:'Gebildet =', v:'Schule + Bibliothek (+'+EDU_BONUS+' Steuer); Akademie verdoppelt'},
      roadRow,
      {k:'Trägerintervall', v:'alle '+BUILD[t.type].every+' Ticks'},
    ], warns: hasRoad?[]:['Keine angrenzende Straße — der Bedienstete kann nicht losziehen.']};
  }
  if(typeof CULTURE!=='undefined' && CULTURE[t.type]){
    const g=CULTURE[t.type], a=t.anchor||[x,y];
    const mst=(inBounds(a[0],a[1])?grid[a[1]][a[0]]:t), f=g.foot;
    const road=(typeof footAdjRoad==='function')?!!footAdjRoad(a[0],a[1],f):hasRoad;
    return {glyph:g.glyph, title:g.label, rows:[
      {k:'Funktion', v:'Unterhält nahe Häuser (Spektakel)'},
      {k:'Grundfläche', v:f[0]+'×'+f[1]+' Felder'},
      {k:'Reichweite', v:'entlang der Straße (Läufer)'},
      {k:'Wirkung', v:'+'+ENTERTAIN_BONUS+' Steuer & mehr Zufriedenheit'},
      {k:'Betrieb', v:mst.staffed?'in Betrieb':'unbesetzt', cls:mst.staffed?'ok':'bad'},
      {k:'Straßenanschluss', v:road?'ja':'nein', cls:road?'ok':'bad'},
      {k:'Trägerintervall', v:'alle '+g.every+' Ticks'},
    ], warns: road?[]:['Keine Straße am Footprint — die Besucher-Läufer können nicht losziehen.']};
  }
  if(t.type.indexOf('temple_')===0){
    const k=t.type.slice(7), g=DEITIES[k], f=GODSTATE.fav[k];
    return {glyph:g.g, title:g.n+'tempel', rows:[
      {k:'Funktion', v:'Priester bringen den Glauben in nahe Häuser'},
      {k:'Gunst', v:godMood(f), cls:f<40?'bad':f>=65?'ok':''},
      {k:'Eingang', v:templeFace(x,y)==='sw'?'nach links unten':'nach rechts unten'},
      roadRow,
    ], warns: hasRoad?[]:['Keine angrenzende Straße — die Priester können nicht losziehen.']};
  }
  if(typeof describeMilitary==='function'){ const md=describeMilitary(x,y); if(md) return md; }
  return {glyph:'❔', title:'Gebäude', rows:[], warns:[]};
}

// Tempel drehen: Eingang wechselt zwischen rechts unten und links unten (kostenlos)
function turnSelected(){
  if(!selectedTile) return; const {x,y}=selectedTile, t=grid[y][x];
  if(t.type.indexOf('temple_')!==0) return;
  t.face=templeFace(x,y)==='sw'?'se':'sw'; _lastSig=null;              // auch bei Pause sofort neu zeichnen
  renderPanel();
}

let infoMore=false;                       // alle Hinweise ausgeklappt?
function renderPanel(){
  if(!selectedTile)return;
  const {x,y}=selectedTile;
  const d=describeTile(x,y);
  const tt=grid[y][x];
  if(tt.sick>0){ d.warns=d.warns||[]; d.warns.unshift('🤒 Seuche im Haus! Bewohner sterben oder fliehen – ein Arzt in Reichweite heilt schneller, Therme + Arzt schützen die Nachbarn.'); }
  if(tt.burning>0){ d.warns=d.warns||[]; d.warns.unshift('🔥 Brennt! Noch etwa '+tt.burning+' Ticks bis zur Ruine – eine Feuerwache in '+FIREHOUSE_REACH+' Feldern schickt Löschtrupps.'); }
  if(BUILD[tt.type]&&BUILD[tt.type].jobs){                       // globale Arbeitskräfte
    d.rows.push({k:'Arbeitskräfte', v: tt.staffed?('besetzt ('+BUILD[tt.type].jobs+')'):'keine', cls: tt.staffed?'ok':'bad'});
    d.rows.push({k:'Arbeiter (Stadt)', v: workersFree+' frei / '+workersTotal+' gesamt'});
    if(!tt.staffed) d.warns.push('Keine freien Arbeitskräfte — mehr Einwohner/Häuser bringen Arbeiter.');
  }
  const tb=document.getElementById('infoTurn'); if(tb) tb.hidden=tt.type.indexOf('temple_')!==0;   // Dreh-Knopf nur bei Tempeln
  const again=document.getElementById('infoAgain'); again.hidden=tt.type==='ruin'||!BUILD[tt.type];
  putThumb(_infoGlyph(),tt.type,44,tt.type==='house'?tt.lvl:0);
  _infoHead().textContent=d.title;
  _infoBody().innerHTML=d.rows.map(r=>
    '<div class="irow'+((String(r.k)+r.v).length>23?' wide':'')+'"><span class="ik">'+r.k+'</span>'+
    '<span class="iv'+(r.cls?' '+r.cls:'')+'">'+r.v+'</span></div>').join('');
  // nur der wichtigste Hinweis, die übrigen auf Wunsch
  const W=infoMore?d.warns:d.warns.slice(0,1), rest=d.warns.length-W.length;
  _infoWarn().innerHTML=W.map(w=>'<div class="iwarn">'+w+'</div>').join('')+
    (rest>0?'<button id="infoMore">'+(rest===1?'Noch 1 Hinweis':'Noch '+rest+' Hinweise')+' zeigen</button>':'');
}

/* ============================================================
   4) VERKABELUNG  (von main.js nach dem DOM-Aufbau aufgerufen)
   ============================================================ */
function initSystemUI(){
  const sv=document.getElementById('bSave'), ld=document.getElementById('bLoad'), nw=document.getElementById('bNew');
  if(sv)sv.onclick=()=>(typeof toggleSlots==='function'?toggleSlots('save'):saveGame(false));
  if(ld)ld.onclick=()=>(typeof toggleSlots==='function'?toggleSlots('load'):loadGame(false));
  if(nw)nw.onclick=()=>newGame();
  const sys=document.getElementById('sys');
  if(sys&&!document.getElementById('bExport')){
    const ex=document.createElement('button'); ex.id='bExport'; ex.title='Spielstand exportieren (Datei)'; ex.textContent='📤'; ex.onclick=()=>exportGame();
    const im=document.createElement('button'); im.id='bImport'; im.title='Spielstand importieren (Datei)'; im.textContent='📥'; im.onclick=()=>importGame();
    nw&&nw.nextSibling ? (sys.insertBefore(im,nw.nextSibling), sys.insertBefore(ex,im)) : (sys.appendChild(ex), sys.appendChild(im)); }

  document.querySelectorAll('#speed button').forEach(b=>{
    b.onclick=()=>setSpeed(+b.dataset.sp);
  });
  updateSpeedUI();
  _infoWarn().addEventListener('click',e=>{ if(e.target.id==='infoMore'){ infoMore=true; renderPanel(); } });

  const cl=document.getElementById('infoClose');
  if(cl)cl.onclick=()=>closePanel();
  const tb=document.getElementById('infoTurn'); if(tb)tb.onclick=()=>turnSelected();

  // Auto-Speichern: regelmäßig + beim Verlassen/Schließen
  setInterval(()=>{ if(grid&&grid.length===GRID) saveGame(true); }, 20000);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) saveGame(true); });
  window.addEventListener('pagehide',()=>saveGame(true));
}
