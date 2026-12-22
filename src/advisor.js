/* TERRA · advisor.js */
// ---- Berater, Steuersatz & Löhne ----
// Steuersatz: höhere Steuern = mehr Einnahmen, aber weniger Zuzug (sehr hoch: Bürger ziehen weg).
// Löhne: werden laufend an alle Beschäftigten gezahlt; gute Löhne locken Zuwanderer, schlechte schrecken ab.
const TAX_LEVELS=[ {n:'niedrig', m:0.6, imm:1.4, leave:0}, {n:'normal', m:1, imm:1, leave:0}, {n:'hoch', m:1.4, imm:0.7, leave:0}, {n:'sehr hoch', m:1.8, imm:0.4, leave:0.004} ];
const WAGE_LEVELS=[ {n:'karg', w:1.5, imm:0.75}, {n:'üblich', w:3, imm:1}, {n:'großzügig', w:4.5, imm:1.3} ];
const POLICY={ tax:1, wage:1 };
function taxMult(){ return TAX_LEVELS[POLICY.tax].m; }
function immigMult(){ return TAX_LEVELS[POLICY.tax].imm*WAGE_LEVELS[POLICY.wage].imm; }
function tickPolicy(){
  if(tickCount%30===0 && typeof workersTotal!=='undefined'){ const employed=Math.max(0,(workersTotal||0)-(workersFree||0));
    const cost=Math.round(employed*WAGE_LEVELS[POLICY.wage].w*30/YEAR_TICKS);
    if(cost>0){ money-=cost; if(typeof statExp==='function') statExp(cost); } }
  const lv=TAX_LEVELS[POLICY.tax].leave;
  if(lv>0) for(const r of grid) for(const h of r) if(h.type==='house'&&h.res>0&&Math.random()<lv) h.res--;
}
// ---- Berichte: was läuft schief, was ist zu tun? (wichtigstes zuerst) ----
function advisorReports(){
  const R=[], add=(prio,icon,title,tip,at)=>R.push({prio,icon,title,tip,at});
  let houses=0,noWater=0,noFood=0,fire=0,coll=0,plag=0,sick=0,ruins=0,burning=0,unstaffed=0,first={};
  const mark=(k,x,y)=>{ if(!first[k]) first[k]=[x,y]; };
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const t=grid[y][x];
    if(t.type==='house'){ houses++; if(t.water<=0){noWater++;mark('w',x,y);} if(foodVar(t)<1&&t.lvl>=1){noFood++;mark('f',x,y);} if(t.plagueRisk){plag++;mark('p',x,y);} if(t.sick>0){sick++;mark('s',x,y);} }
    if(t.fireRisk){fire++;mark('fr',x,y);} if(t.collapseRisk){coll++;mark('c',x,y);} if(t.type==='ruin'){ruins++;mark('r',x,y);} if(t.burning>0){burning++;mark('b',x,y);}
    if(BUILD[t.type]&&BUILD[t.type].jobs&&!t.staffed&&!(t.anchor&&!t.master)){unstaffed++;mark('u',x,y);} }
  if(burning) add(0,'🔥',burning+' Gebäude brennen!','Feuerwachen in der Nähe schicken Löschtrupps – schnell eine bauen, wenn keine da ist.',first.b);
  if(typeof RAIDSTATE!=='undefined'&&RAIDSTATE.bands.length) add(0,'⚔️','Barbaren in der Stadt!','Kohorten rücken selbst aus. Wachtürme schießen in 4 Feldern Umkreis.',[RAIDSTATE.bands[0].x,RAIDSTATE.bands[0].y]);
  if(sick) add(1,'🤒',sick+' Häuser mit Seuche','Arzt + Therme in Reichweite bauen; ein Barbier halbiert die Ansteckung.',first.s);
  if(money<300) add(1,'💰','Die Kasse ist fast leer','Mehr Foren für Steuern, Handel (Ausfuhr) oder den Steuersatz anheben.',null);
  if(noWater) add(2,'💧',noWater+' Häuser ohne Wasser','Brunnen bauen – ohne Wasser ziehen die Bewohner weg.',first.w);
  if(fire) add(2,'🔥',fire+' Gebäude mit Brandgefahr','Eine Feuerwache in der Nähe schickt Feuerwehrleute auf Runde.',first.fr);
  if(coll) add(2,'🏚',coll+' Gebäude mit Einsturzgefahr','Ein Baumeister-Kontor in der Nähe hält die Gebäude instand.',first.c);
  if(plag) add(3,'⚕️',plag+' Häuser mit Seuchengefahr','Therme und Arzt in Reichweite schützen vor Ausbrüchen.',first.p);
  if(unstaffed) add(3,'👷',unstaffed+' Gebäude ohne Arbeiter','Es fehlen Einwohner: mehr Wohnhäuser bauen oder Wohngegend aufwerten.',first.u);
  const unemp=(typeof workersFree!=='undefined'&&pop>0)?workersFree/pop:0;
  if(unemp>0.2&&pop>40) add(3,'🧺','Viele Arbeitslose ('+Math.round(unemp*100)+' %)','Neue Betriebe schaffen Arbeit – Arbeitslose zahlen kaum Steuern.',null);
  if(noFood) add(3,'🍞',noFood+' Häuser ohne Nahrung','Märkte in Reichweite brauchen Nachschub aus Bäckereien, Höfen und Fischern.',first.f);
  if(typeof GODSTATE!=='undefined'){ for(const k in GODSTATE.fav) if(GODSTATE.fav[k]<25&&pop>=120){ add(4,'🙏',DEITIES[k].n+' ist erzürnt','Einen Tempel für '+DEITIES[k].n+' bauen oder ein Fest ausrichten (🙏).',null); break; } }
  if(typeof RAIDSTATE!=='undefined'&&pop>=RAID_POP*0.8&&!_cntType('tower')) add(4,'🛡','Keine Wachtürme','Ab 600 Einwohnern drohen Barbarenüberfälle – Türme, Mauern und eine Kaserne bauen.',null);
  if(ruins) add(5,'🏚',ruins+' Ruinen','Mit dem Abriss-Werkzeug räumen – Ruinen machen die Gegend unattraktiv.',first.r);
  if(houses&&!_cntType('forum')) add(5,'🏛','Kein Forum','Ohne Forum zieht niemand Steuern ein.',null);
  if(!R.length) add(9,'✅','Alles in Ordnung','Die Stadt läuft rund. Zeit für einen Prachtbau?',null);
  return R.sort((a,b)=>a.prio-b.prio);
}
function _cntType(tp){ let n=0; for(const r of grid) for(const t of r) if(t.type===tp) n++; return n; }
function _jumpTo(x,y){ const r=cv.parentElement.getBoundingClientRect(), p=project(x+0.5,y+0.5); cam.x+=r.width/2-p.x; cam.y+=r.height/2-p.y; if(typeof openPanel==='function') openPanel(x,y); toggleAdvisor(false); }
// ---- Fenster ----
let _advOpen=false;
function renderAdvisor(){
  if(!_advOpen) return;
  let box=document.getElementById('advBox');
  if(!box){ box=document.createElement('div'); box.id='advBox';
    box.style.cssText='position:absolute;left:10px;right:10px;top:calc(70px + env(safe-area-inset-top));z-index:30;background:linear-gradient(180deg,var(--panel-2),var(--panel));border:2px solid var(--panel-line);border-radius:14px;padding:14px 14px 10px;box-shadow:0 10px 30px rgba(0,0,0,.5);max-height:74vh;overflow:auto;';
    box.addEventListener('click',e=>{ const d=e.target.dataset||{};
      if(d.close) toggleAdvisor(false);
      else if(d.tax!=null){ POLICY.tax=+d.tax; renderAdvisor(); }
      else if(d.wage!=null){ POLICY.wage=+d.wage; renderAdvisor(); }
      else if(d.at){ const [x,y]=d.at.split(',').map(Number); _jumpTo(x,y); } });
    (document.getElementById('app')||document.body).appendChild(box); }
  const seg=(key,list,cur)=>'<div style="display:flex;gap:4px">'+list.map((L,i)=>'<button data-'+key+'="'+i+'" style="flex:1;background:'+(i===cur?'var(--gold)':'#2a2016')+';color:'+(i===cur?'#241b11':'var(--paper)')+';border:1px solid var(--panel-line);border-radius:8px;font-size:12px;padding:5px 2px">'+L.n+'</button>').join('')+'</div>';
  const employed=Math.max(0,(typeof workersTotal!=='undefined'?workersTotal:0)-(typeof workersFree!=='undefined'?workersFree:0));
  let h='<div style="display:flex;align-items:center;justify-content:space-between"><div style="font-family:Cinzel,serif;color:var(--gold);font-size:17px;letter-spacing:1px">📜 Berater</div><button data-close="1" style="background:none;border:0;color:var(--paper);font-size:20px">✕</button></div>';
  h+='<div style="margin:10px 0 4px;font-size:13px"><b>Steuersatz</b> <span style="opacity:.7">– Einnahmen ×'+taxMult()+', Zuzug ×'+TAX_LEVELS[POLICY.tax].imm+'</span></div>'+seg('tax',TAX_LEVELS,POLICY.tax);
  h+='<div style="margin:10px 0 4px;font-size:13px"><b>Löhne</b> <span style="opacity:.7">– '+employed+' Beschäftigte kosten ca. '+Math.round(employed*WAGE_LEVELS[POLICY.wage].w)+' ⊚/Jahr, Zuzug ×'+WAGE_LEVELS[POLICY.wage].imm+'</span></div>'+seg('wage',WAGE_LEVELS,POLICY.wage);
  h+='<div style="margin:14px 0 6px;font-family:Cinzel,serif;color:var(--gold);font-size:14px">Lagebericht</div>';
  for(const r of advisorReports()){
    h+='<div style="display:flex;gap:9px;align-items:flex-start;background:#1c150d;border:1px solid var(--panel-line);border-radius:10px;padding:8px 10px;margin-bottom:7px">'+
       '<div style="font-size:20px;line-height:1">'+r.icon+'</div><div style="flex:1"><b>'+r.title+'</b><div style="font-size:12.5px;opacity:.8;margin-top:2px">'+r.tip+'</div></div>'+
       (r.at?'<button data-at="'+r.at[0]+','+r.at[1]+'" style="background:#2a2016;border:1px solid var(--panel-line);border-radius:8px;color:var(--paper);font-size:12px;padding:5px 8px">Zeigen</button>':'')+'</div>'; }
  box.innerHTML=h; box.style.display='block';
}
function toggleAdvisor(on){ _advOpen=(on===undefined)?!_advOpen:on; if(_advOpen) renderAdvisor(); else { const b=document.getElementById('advBox'); if(b) b.style.display='none'; } }
function _installAdvisorButton(){
  const host=document.getElementById('sys'); if(!host||document.getElementById('bAdv')) return;
  const b=document.createElement('button'); b.id='bAdv'; b.title='Berater'; b.textContent='📜';
  b.addEventListener('click',()=>toggleAdvisor());
  host.insertBefore(b,host.firstChild?host.firstChild.nextSibling:null);
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',_installAdvisorButton); else setTimeout(_installAdvisorButton,10);
