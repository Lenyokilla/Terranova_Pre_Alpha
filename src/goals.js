/* TERRA · goals.js */
// ---- Aufgaben & Ränge ----
// Eine Kette von Zielen führt durch das Spiel. Jedes erfüllte Ziel bringt Denare; nach einer bestimmten
// Zahl erfüllter Ziele steigt man im Rang (Titel oben und im 🎯-Fenster). Immer sind die nächsten 3 Ziele aktiv.
const RANKS=[
  {n:'Siedlungsvorsteher', need:0},  {n:'Ädil', need:2},      {n:'Quästor', need:5},
  {n:'Prätor', need:8},             {n:'Konsul', need:11},   {n:'Prokonsul', need:14},  {n:'Imperator', need:17},
];
function _cnt(pred){ let n=0; for(const r of grid) for(const t of r) if(!(t.anchor&&!t.master) && pred(t)) n++; return n; }
const _has=(tp)=>_cnt(t=>t.type===tp);
const MISSIONS=[
  {id:'pop30',   t:'Erste Siedler',     d:'Erreiche 30 Einwohner',                     r:200,  p:()=>[pop,30]},
  {id:'water',   t:'Frisches Wasser',   d:'5 Häuser mit Wasserversorgung',             r:150,  p:()=>[_cnt(t=>t.type==='house'&&t.water>0),5]},
  {id:'market',  t:'Der erste Markt',   d:'Ein besetzter Markt',                       r:200,  p:()=>[_cnt(t=>t.type==='market'&&t.staffed),1]},
  {id:'bread',   t:'Täglich Brot',      d:'Baue Kornfeld, Mühle und Bäckerei',         r:250,  p:()=>[(_has('grainfield')?1:0)+(_has('mill')?1:0)+(_has('bakery')?1:0),3]},
  {id:'temple',  t:'Gunst der Götter',  d:'Errichte einen Tempel',                     r:300,  p:()=>[_cnt(t=>t.type.indexOf('temple_')===0),1]},
  {id:'fire',    t:'Feuerschutz',       d:'Eine besetzte Feuerwache',                  r:250,  p:()=>[_cnt(t=>t.type==='firehouse'&&t.staffed),1]},
  {id:'pop300',  t:'Kleinstadt',        d:'Erreiche 300 Einwohner',                    r:400,  p:()=>[pop,300]},
  {id:'stone',   t:'Steinhäuser',       d:'8 Häuser ab Stufe 3',                       r:500,  p:()=>[_cnt(t=>t.type==='house'&&t.lvl>=2),8]},
  {id:'variety', t:'Reiche Tafel',      d:'Ein Haus mit 3 Nahrungssorten',             r:600,  p:()=>[Math.max(0,..._allHouses().map(h=>foodVar(h))),3]},
  {id:'fun',     t:'Brot und Spiele',   d:'Ein Theater oder Amphitheater',             r:600,  p:()=>[_has('theater')+_has('amphitheater'),1]},
  {id:'health',  t:'Gesunde Bürger',    d:'Therme und Arzt',                           r:600,  p:()=>[(_has('bathhouse')?1:0)+(_has('doctor')?1:0),2]},
  {id:'pop1000', t:'Stadt',             d:'Erreiche 1.000 Einwohner',                  r:900,  p:()=>[pop,1000]},
  {id:'edu',     t:'Bildung',           d:'Schule und Bibliothek',                     r:700,  p:()=>[(_has('school')?1:0)+(_has('library')?1:0),2]},
  {id:'storage', t:'Vorräte',           d:'Ein Kornspeicher',                          r:500,  p:()=>[_has('horreum'),1]},
  {id:'monument',t:'Prachtbau',         d:'Ein Triumphbogen oder eine Ehrensäule',     r:1000, p:()=>[_has('arch')+_has('column'),1]},
  {id:'villa',   t:'Wohlstand',         d:'3 Häuser auf höchster Stufe',               r:1200, p:()=>[_cnt(t=>t.type==='house'&&t.lvl>=4),3]},
  {id:'pop2500', t:'Großstadt',         d:'Erreiche 2.500 Einwohner',                  r:1500, p:()=>[pop,2500]},
  {id:'colos',   t:'Das Kolosseum',     d:'Errichte ein Kolosseum',                    r:2000, p:()=>[_has('colosseum'),1]},
  {id:'rich',    t:'Volle Staatskasse', d:'Besitze 20.000 Denare',                     r:0,    p:()=>[money,20000]},
  {id:'pop5000', t:'Metropole',         d:'Erreiche 5.000 Einwohner',                  r:3000, p:()=>[pop,5000]},
];
function _allHouses(){ const a=[]; for(const r of grid) for(const t of r) if(t.type==='house') a.push(t); return a.length?a:[{fq:{}}]; }
const GOALSTATE={done:[]};
function rankIdx(){ let i=0; for(let k=0;k<RANKS.length;k++) if(GOALSTATE.done.length>=RANKS[k].need) i=k; return i; }
function rankName(){ return RANKS[rankIdx()].n; }
function activeGoals(){ if(scenActive()) return scenGoals().filter(g=>!g.ok).slice(0,3); return MISSIONS.filter(g=>!GOALSTATE.done.includes(g.id)).slice(0,3); }
function checkGoals(){
  if(scenActive()){ checkScenario(); if(_goalsOpen) renderGoals(); return; }
  let changed=false;
  for(const g of activeGoals()){
    let v=0,need=1; try{ [v,need]=g.p(); }catch(e){ continue; }
    if(v>=need){ const before=rankIdx(); GOALSTATE.done.push(g.id); money+=g.r; changed=true;
      if(typeof flash==='function') flash('🎯 Ziel erreicht: '+g.t+(g.r?' · +'+g.r+' Denare':''));
      if(typeof sfxFanfare==='function') sfxFanfare();
      const after=rankIdx();
      if(after>before){ setTimeout(()=>{ if(typeof flash==='function') flash('🏛 Beförderung! Du bist jetzt '+RANKS[after].n); },1600); }
    } }
  if(changed){ updateRankTitle(); if(_goalsOpen) renderGoals(); }
}
// Spielstand ohne Aufgaben (älter): bereits Erfülltes still abhaken – ohne Belohnung, aber mit passendem Rang
function syncGoalsSilently(){ for(const g of MISSIONS){ try{ const [v,n]=g.p(); if(v>=n && !GOALSTATE.done.includes(g.id)) GOALSTATE.done.push(g.id); }catch(e){} } updateRankTitle(); }
function updateRankTitle(){ const b=document.getElementById('bGoals'); if(b) b.title='Aufgaben · Rang: '+rankName(); }
// ---- Fenster ----
let _goalsOpen=false;
function renderGoals(){
  let box=document.getElementById('goalsBox');
  if(!box){ box=document.createElement('div'); box.id='goalsBox';
    box.className='win';
    box.addEventListener('click',e=>{ if(e.target.dataset&&e.target.dataset.close) toggleGoals(false); });
    (document.getElementById('app')||document.body).appendChild(box); }
  if(scenActive()){ const y=scenYearsLeft();
    box.innerHTML='<div class="winHead"><div class="winT">'+scenDef().n+'</div><button data-close="1" class="winX" aria-label="Schließen">✕</button></div>'+
      '<div style="margin:0 2px 12px">Alle Ziele müssen gleichzeitig erfüllt sein.'+(y!=null?' Es '+(y<=1?'bleibt weniger als ein Jahr.':'bleiben noch '+Math.ceil(y)+' Jahre.'):'')+'</div>'+goalListHTML(scenGoals());
    box.style.display='block'; return; }
  const ri=rankIdx(), next=RANKS[ri+1], done=GOALSTATE.done.length;
  const bar=(v,n)=>'<div style="height:6px;background:var(--field);border-radius:4px;overflow:hidden;margin-top:5px"><div style="height:100%;width:'+Math.min(100,v/n*100).toFixed(0)+'%;background:var(--gold)"></div></div>';
  let h='<div class="winHead"><div class="winT">Aufgaben</div><button data-close="1" class="winX" aria-label="Schließen">✕</button></div>';
  h+='<div style="margin:8px 0 12px;font-size:14.5px;opacity:.9">Rang: <b style="color:var(--gold)">'+RANKS[ri].n+'</b>'+(next?' · nächster Rang <b>'+next.n+'</b> bei '+next.need+' Zielen ('+done+'/'+next.need+')':' · höchster Rang erreicht!')+'</div>';
  for(const g of activeGoals()){ let v=0,n=1; try{ [v,n]=g.p(); }catch(e){}
    h+='<div style="background:var(--field);border:0;border-radius:10px;padding:9px 11px;margin-bottom:8px">'+
       '<div style="display:flex;justify-content:space-between;gap:8px"><b>'+g.t+'</b><span style="color:var(--gold);white-space:nowrap">'+(g.r?'+'+g.r+' ⊚':'Ehre')+'</span></div>'+
       '<div style="font-size:14px;opacity:.8;margin-top:2px">'+g.d+' · '+Math.min(Math.floor(v),n).toLocaleString('de-DE')+' / '+n.toLocaleString('de-DE')+'</div>'+bar(v,n)+'</div>'; }
  if(!activeGoals().length) h+='<div style="opacity:.8">Alle Aufgaben erfüllt – Rom ist stolz auf dich!</div>';
  const fin=MISSIONS.filter(g=>GOALSTATE.done.includes(g.id));
  if(fin.length) h+='<div style="font-size:14px;opacity:.6;margin-top:8px">Erfüllt: '+fin.map(g=>'✓ '+g.t).join(' · ')+'</div>';
  box.innerHTML=h; box.style.display='block';
}
function toggleGoals(on){ _goalsOpen=(on===undefined)?!_goalsOpen:on; if(_goalsOpen) renderGoals(); else { const b=document.getElementById('goalsBox'); if(b) b.style.display='none'; } }
function _installGoalsButton(){
  const host=document.getElementById('sys'); if(!host||document.getElementById('bGoals')) return;
  const b=document.createElement('button'); b.id='bGoals'; b.title='Aufgaben & Rang'; b.textContent='🎯';
  b.addEventListener('click',()=>toggleGoals());
  host.insertBefore(b,host.firstChild?host.firstChild.nextSibling:null);
  updateRankTitle();
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',_installGoalsButton); else _installGoalsButton();
