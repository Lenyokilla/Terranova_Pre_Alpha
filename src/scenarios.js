/* TERRANOVA · scenarios.js — Kampagne, Einzelmissionen und freies Spiel: Inhalte, Start, Sieg und Niederlage
   Eine Mission ist gewonnen, wenn alle Ziele gleichzeitig erfüllt sind. */
const GO={                                                       // Bausteine für Ziele: {t Titel, p () => [Stand, Soll]}
  pop:n=>({t:nfDe(n)+' Einwohner', p:()=>[pop,n]}),
  water:n=>({t:n+' Häuser mit Wasser', p:()=>[_cnt(t=>t.type==='house'&&t.water>0),n]}),
  staffed:(k,t)=>({t, p:()=>[_cnt(c=>c.type===k&&c.staffed),1]}),
  has:(k,t,n=1)=>({t, p:()=>[_has(k),n]}),
  bread:n=>({t:n+' Häuser mit Brot', p:()=>[_cnt(t=>t.type==='house'&&t.fq&&t.fq.bread>0),n]}),
  lvl:(l,n,t)=>({t, p:()=>[_cnt(c=>c.type==='house'&&c.lvl>=l),n]}),
  winters:n=>({t:n+' Winter überstehen', p:()=>[Math.floor(tickCount/YEAR_TICKS),n]}),
  exports:n=>({t:'Waren für '+nfDe(n)+' Denare in einem Jahr ausführen', p:()=>[Math.max(TRADESTATE.year.exp,TRADESTATE.last.exp),n]}),
  money:n=>({t:nfDe(n)+' Denare in der Kasse', p:()=>[Math.max(0,money),n]}),
  raids:n=>({t:n===1?'Einen Überfall zurückschlagen':n+' Überfälle zurückschlagen', p:()=>[SCEN.raidsWon||0,n]}),
};
function nfDe(n){ return Math.round(n).toLocaleString('de-DE'); }
// raid: {pop: ab dieser Einwohnerzahl, first/every: [Jahre mindestens, Spanne]}; false = keine Überfälle
const CAMPAIGN=[
  {id:'k1', n:'Neues Land', region:'mittelmeer', seed:1101, money:3500, pic:'house', raid:false,
    txt:'Drei Schiffe, ein Fluss und ein Stück Küstenland, das niemand haben wollte. Rom hat dir den Auftrag gegeben, daraus eine Stadt zu machen. Fang klein an: Häuser an der Straße, Wasser und ein Markt.',
    end:'Die ersten Familien sind geblieben. In Rom steht jetzt ein neuer Name auf der Karte.',
    goals:[GO.pop(60),GO.water(6),GO.staffed('market','Ein besetzter Markt')]},
  {id:'k2', n:'Brot für alle', region:'mittelmeer', seed:1202, money:3500, pic:'bakery', raid:false,
    txt:'Fischer allein ernähren keine Stadt. Das Korn wächst hier gut, solange der Sommer nicht zu trocken wird. Denk an die Feuerwache: In der Hitze genügt ein Funke.',
    end:'Der Duft aus den Backstuben zieht bis hinunter zum Wasser. Von hier lässt sich weiter ausgreifen.',
    goals:[GO.pop(250),GO.bread(10),GO.staffed('firehouse','Eine besetzte Feuerwache')]},
  {id:'k3', n:'Der erste Schnee', region:'norden', seed:1303, money:4000, pic:'horreum', raid:false,
    txt:'Weit im Norden sucht Rom Holz und Land. Die Sommer sind kurz und im Winter wächst fast nichts. Nur wer Vorräte anlegt, hält seine Leute in der Stadt.',
    end:'Drei Winter, und die Stadt steht noch. Die Leute hier reden inzwischen selbst vom Wetter wie Einheimische.',
    goals:[GO.pop(300),GO.has('horreum','Ein Kornspeicher'),GO.winters(3)]},
  {id:'k4', n:'Öl und Wein', region:'mittelmeer', seed:1404, money:4000, pic:'winery', raid:false,
    txt:'Die Hügel hier sind wie gemacht für Reben und Oliven. Ein Handelskontor bringt die Waren ins Reich. Was ausgeführt wird, legst du im Menü unter Handel fest.',
    end:'Deine Amphoren stehen in Häfen, die du nie gesehen hast. Die Kasse ist voll, und man kennt deinen Namen.',
    goals:[GO.pop(500),GO.staffed('tradepost','Ein besetztes Handelskontor'),GO.exports(1500)]},
  {id:'k5', n:'Am Rand des Reichs', region:'norden', seed:1505, money:5000, pic:'tower', raid:{pop:250,first:[1.5,0.5],every:[1.5,1]},
    txt:'Hinter dem Wald endet die Karte. Nicht jeder dort ist froh über neue Nachbarn. Türme, Mauern und eine Kaserne kosten viel, aber ohne sie steht die Stadt nicht lange.',
    end:'Die Angreifer sind fort. Auf den Mauern stehen jetzt Leute, die hier geboren wurden.',
    goals:[GO.pop(600),GO.staffed('barracks','Eine besetzte Kaserne'),GO.raids(1)]},
  {id:'k6', n:'Die große Stadt', region:'binnen', seed:1606, money:6000, pic:'colosseum', raid:{pop:600,first:[1.5,1.5],every:[2,2]},
    txt:'Rom will Eindruck machen, und du sollst zeigen, wie. Baue eine Stadt, über die man noch in hundert Jahren spricht.',
    end:'Aus neuem Land ist eine große Stadt geworden. Der Auftrag ist erfüllt. Was jetzt kommt, bestimmst du.',
    goals:[GO.pop(1500),GO.has('colosseum','Ein Kolosseum'),GO.lvl(4,5,'5 Paläste')]},
];
const SINGLES=[
  {id:'m1', n:'Trockener Sommer', region:'mittelmeer', seed:2101, money:3000, years:10, pic:'fountain', raid:false,
    txt:'Seit Wochen kein Regen. Bring Wasser in die Stadt, bevor die Ersten wieder gehen.',
    end:'Das Wasser fließt, und die Leute bleiben.', goals:[GO.pop(400),GO.has('fountain','2 Brunnenhäuser',2),GO.water(30)]},
  {id:'m2', n:'Der lange Winter', region:'norden', seed:2202, money:2000, years:8, pic:'woodcutter', raid:false,
    txt:'Das Geld ist knapp und der Boden hart. Rom schickt nichts nach.',
    end:'Du hast mit fast nichts eine Stadt durch den Winter gebracht.', goals:[GO.pop(300),GO.has('horreum','Ein Kornspeicher'),GO.money(1500)]},
  {id:'m3', n:'Handelsstadt', region:'mittelmeer', seed:2303, money:3000, years:12, pic:'tradepost', raid:false,
    txt:'Der Statthalter hat Schulden, und du sollst sie bezahlen. Womit, ist ihm egal.',
    end:'Der Statthalter ist zufrieden. Seine Gläubiger auch.', goals:[GO.money(10000),GO.exports(3000)]},
  {id:'m4', n:'Die Festung', region:'norden', seed:2404, money:6000, pic:'gate', raid:{pop:150,first:[1.5,0.5],every:[1,1]},
    txt:'Sie werden kommen, und nicht nur einmal. Halte die Stadt.',
    end:'Dreimal sind sie gekommen, dreimal sind sie gegangen.', goals:[GO.pop(300),GO.raids(3)]},
];
const scenById=id=>CAMPAIGN.find(c=>c.id===id)||SINGLES.find(c=>c.id===id)||null;

// ---- Laufendes Spiel ----
const SCEN_DEFAULT={ mode:'free', id:null, region:'binnen', name:'Meine Stadt', raids:true, raidsWon:0, debt:0, done:false };
let SCEN={...SCEN_DEFAULT};
let gameOn=false;                                                // false: hinter dem Hauptmenü liegt nur eine Kulisse, nichts wird gesichert
function scenDef(){ return SCEN.mode==='free'?null:scenById(SCEN.id); }
function scenActive(){ return !!scenDef()&&!SCEN.done; }         // Mission läuft (nach Sieg oder Niederlage geht es als freies Spiel weiter)
function scenGoals(){ return scenActive()?scenDef().goals.map(g=>{ let v=0,n=1; try{ [v,n]=g.p(); }catch(e){} return {t:g.t,p:g.p,v,n,ok:v>=n}; }):[]; }
function scenYearsLeft(){ const d=scenActive()&&scenDef(); return d&&d.years?Math.max(0,d.years-tickCount/YEAR_TICKS):null; }
function scenRaidWon(){ SCEN.raidsWon=(SCEN.raidsWon||0)+1; }
function raidRule(){ const d=scenDef(); if(d&&!SCEN.done) return d.raid||null; return SCEN.raids===false?null:{pop:RAID_POP,first:[1.5,1.5],every:[2,2]}; }

// ---- Fortschritt (unabhängig von Spielständen) ----
const PROGRESS={ done:{} };
try{ const p=JSON.parse(localStorage.getItem('terra_progress')||'{}'); if(p.done) PROGRESS.done=p.done; }catch(e){}
function chapterOpen(i){ return i===0||!!PROGRESS.done[CAMPAIGN[i-1].id]||!!PROGRESS.done[CAMPAIGN[i].id]; }
function _progressWin(id){ const y=Math.floor(tickCount/YEAR_TICKS)+1, old=PROGRESS.done[id]; PROGRESS.done[id]={year:old?Math.min(old.year,y):y};
  try{ localStorage.setItem('terra_progress',JSON.stringify(PROGRESS)); }catch(e){} }

// ---- Neues Spiel ----
// cfg: {mode:'campaign'|'single'|'free', id?, region, name, money, raids, seed?, size?}
function startGame(cfg){
  SCEN={...SCEN_DEFAULT, mode:cfg.mode, id:cfg.id||null, region:cfg.region, name:cfg.name, raids:cfg.raids!==false};
  applyRegion(cfg.region);
  money=cfg.money; pop=0; won=false; lost=false; tickCount=0; walkers=[]; units=[]; selectedUnit=null; workersFree=workersTotal=0;
  for(const k in GODSTATE.fav) GODSTATE.fav[k]=50; GODSTATE.fest=null; GODSTATE.marsShield=0; GODSTATE.grace=240;
  TRADESTATE.mode={}; TRADESTATE.year={exp:0,imp:0}; TRADESTATE.last={exp:0,imp:0};
  RAIDSTATE.bands=[]; RAIDSTATE.fx=[]; RAIDSTATE.next=0; RAIDSTATE.warned=false;
  POLICY.tax=1; POLICY.wage=1; ENV.regime=null; ENV.day=0.32; ENV.dayN=4;
  GOALSTATE.done=[]; updateRankTitle(); floaters.length=0;
  statReset(); closePanel();
  setMapSize(cfg.size||42); grid=[]; withSeed(cfg.seed,generateTerrain);
  cam.scale=1; centerCam(); if(_camKeep) _camKeep={...cam}; initClouds(); initAllWildlife();
  gameOn=true; saveGame(true);
}
function startScenario(id){ const d=scenById(id); startGame({mode:CAMPAIGN.includes(d)?'campaign':'single', id, region:d.region, name:d.n, money:d.money, seed:d.seed}); }

// ---- Sieg und Niederlage (aus checkGoals, alle 4 Ticks) ----
function checkScenario(){
  const d=scenDef(), G=scenGoals();
  if(G.every(g=>g.ok)){ _progressWin(d.id); saveGame(true); sfxFanfare(); showEnd('win'); return; }
  SCEN.debt=lost?SCEN.debt+4:0;
  if(SCEN.debt>=MONTH*3) showEnd('broke');
  else if(d.years&&tickCount>=d.years*YEAR_TICKS) showEnd('time');
}
function scenContinue(){ SCEN.done=true; SCEN.debt=0; syncGoalsSilently(); updateHUD(); updateChips(); saveGame(true); }
