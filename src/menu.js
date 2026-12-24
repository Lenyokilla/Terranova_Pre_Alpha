/* TERRANOVA · menu.js — Hauptmenü über der eigenen Stadt: Fortsetzen, Kampagne, Einzelmissionen, freies Spiel, Spielstände, Missionsende */
let menuOpen=false, _menuSpeed=1, _mScreen='home';
const menuEl=document.createElement('div'); menuEl.id='menu'; menuEl.hidden=true; appEl.appendChild(menuEl);
const FREE={ region:'mittelmeer', size:42, money:3000, raids:true, name:'' };
const _back=(t,to='home')=>'<div class="mHead"><button data-go="'+to+'" aria-label="Zurück"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2>'+t+'</h2></div>';
const _th=k=>'<span class="th" data-th-key="'+k+'"></span>';
function goalListHTML(G){ return '<ul class="goals">'+G.map(g=>'<li class="'+(g.ok?'ok':'')+'"><span>'+(g.ok?'✓ ':'')+g.t+'</span>'+(g.n>1?'<em>'+nfDe(Math.min(Math.floor(g.v),g.n))+' / '+nfDe(g.n)+'</em>':'')+'</li>').join('')+'</ul>'; }

// ---- Öffnen und Schließen ----
let _camKeep=null;                                               // Kameraposition des Spielers, solange das Menü offen ist
function menuFocus(end){                                         // Stadt (oder Landschaft) mittig in den freien Bereich zwischen den roten Feldern
  let sx=0,sy=0,n=0; for(let y=0;y<GRID;y++) for(let x=0;x<GRID;x++){ const t=grid[y][x].type; if(t!=='empty'&&t!=='road'){ sx+=x; sy+=y; n++; } }
  const v=menuEl.querySelector('.mView'); if(!v) return; const a=v.getBoundingClientRect(), r=cv.getBoundingClientRect();
  cam.scale=n?0.95:0.7; const w=worldOf(n?sx/n+0.5:GRID/2,n?sy/n+0.5:GRID/2);
  cam.x=a.left+a.width/2-r.left-w.wx*cam.scale; cam.y=a.top+a.height*0.55-r.top-w.wy*cam.scale; }
function openMenu(screen,arg){
  if(!menuOpen){ closeWins(); setTool('hand'); closePanel(); saveGame(true); _menuSpeed=speed||_menuSpeed; _camKeep={...cam}; menuOpen=true; appEl.classList.add('menu-on'); speed=0; scheduleTick(); }
  menuEl.hidden=false; showScreen(screen||'home',arg);
}
function enterGame(msg){                                         // zurück ins Spiel
  if(_camKeep) Object.assign(cam,_camKeep); _camKeep=null; appEl.classList.remove('menu-on');
  gameOn=true; menuOpen=false; menuEl.hidden=true; menuEl.textContent=''; _lastSig=null;
  speed=_menuSpeed||1; lastTick=performance.now(); scheduleTick(); updateSpeedUI(); setTool('hand'); updateHUD(); updateChips();
  if(msg) flash(msg);
}
function showEnd(kind){ openMenu('end',kind); }

// ---- Bildschirme ----
const SCREENS={
  home(){
    const I=_slotInfo(SAVE_KEY), nK=CAMPAIGN.filter(c=>PROGRESS.done[c.id]).length, nM=SINGLES.filter(c=>PROGRESS.done[c.id]).length, next=CAMPAIGN.find(c=>!PROGRESS.done[c.id]), nS=SLOTS.filter(S=>!S.cur&&localStorage.getItem(S.key)).length;
    const tile=(go,pic,t,s)=>'<button class="mTile" data-go="'+go+'">'+_th(pic)+'<b>'+t+'</b><small>'+s+'</small></button>';
    return '<div class="mTitle"><h1>TERRANOVA</h1></div><div class="mView"></div><div class="mPanel">'+
      (I?'<button class="mMain" data-act="resume"><b>Fortsetzen</b><small>'+esc(I.name)+' · '+slotLine(I)+'</small></button>'
        :next?'<button class="mMain" data-brief="'+next.id+'"><b>Kampagne '+(nK?'fortsetzen':'beginnen')+'</b><small>Kapitel '+(CAMPAIGN.indexOf(next)+1)+': '+next.n+'</small></button>'
        :'<button class="mMain" data-go="free"><b>Neue Stadt gründen</b></button>')+
      '<div class="mGrid">'+tile('campaign','arch','Kampagne',nK+' von '+CAMPAIGN.length+' Kapiteln')+tile('singles','tower','Missionen',nM+' von '+SINGLES.length+' geschafft')+
        tile('free','house','Freies Spiel','Region selbst wählen')+tile('saves','warehouse','Spielstände',nS?nS+' gesichert':'noch keine')+'</div>'+
      '<div class="mFoot"><button data-act="sound">'+(soundIsOn()?'🔊 Ton an':'🔇 Ton aus')+'</button><span>Version '+GAME_VERSION+'</span><button data-act="music">'+(musicIsOn()?'🎵 Musik an':'🔇 Musik aus')+'</button></div></div>'; },
  campaign(){ return _back('Kampagne')+'<div class="mBody"><p class="mLead">Jedes geschaffte Kapitel öffnet das nächste.</p>'+CAMPAIGN.map((c,i)=>_scenCard(c,'Kapitel '+(i+1),chapterOpen(i))).join('')+'</div>'; },
  singles(){ return _back('Missionen')+'<div class="mBody">'+SINGLES.map(c=>_scenCard(c,'',true)).join('')+'</div>'; },
  brief(id){ const d=scenById(id), i=CAMPAIGN.indexOf(d), R=REGIONS[d.region];
    return _back(i>=0?'Kapitel '+(i+1):'Mission',i>=0?'campaign':'singles')+'<div class="mBody"><div class="mHero">'+_th(d.pic)+'<h3>'+d.n+'</h3></div><p class="mTxt">'+d.txt+'</p>'+
      '<h4>Ziele</h4>'+goalListHTML(d.goals.map(g=>({t:g.t,n:1})))+
      '<h4>'+R.n+'</h4><ul class="facts">'+R.facts.map(f=>'<li>'+f+'</li>').join('')+'</ul>'+
      '<h4>Bedingungen</h4><ul class="facts"><li>'+nfDe(d.money)+' Denare Startgeld</li><li>'+(d.years?d.years+' Jahre Zeit':'Keine Zeitgrenze')+'</li>'+(d.raid?'<li>Überfälle ab '+nfDe(d.raid.pop)+' Einwohnern</li>':'')+'</ul></div>'+
      '<div class="mBar"><button class="mMain" data-act="start" data-id="'+id+'"><b>Mission beginnen</b></button></div>'; },
  free(){ const R=REGIONS[FREE.region], seg=(k,L)=>'<div class="seg">'+L.map(([v,t,s])=>'<button data-set="'+k+'" data-v="'+v+'" class="'+(String(FREE[k])===String(v)?'on':'')+'"><b>'+t+'</b>'+(s?'<small>'+s+'</small>':'')+'</button>').join('')+'</div>';
    return _back('Freies Spiel')+'<div class="mBody"><h4>Region</h4><div class="regs">'+Object.keys(REGIONS).sort((a,b)=>(a==='binnen')-(b==='binnen')).map(k=>'<button data-set="region" data-v="'+k+'" class="'+(FREE.region===k?'on':'')+'">'+_th(REGIONS[k].pic)+'<b>'+REGIONS[k].n+'</b></button>').join('')+'</div>'+
      '<ul class="facts">'+R.facts.map(f=>'<li>'+f+'</li>').join('')+'</ul>'+
      '<h4>Kartengröße</h4>'+seg('size',MAP_SIZES.map(([n,t])=>[n,t,n+' × '+n]))+
      '<h4>Startgeld</h4>'+seg('money',[[5000,'5.000','leicht'],[3000,'3.000','normal'],[1500,'1.500','schwer']])+
      '<h4>Überfälle</h4>'+seg('raids',[[true,'Ab 600 Einwohnern'],[false,'Keine']])+
      '<h4><label for="mName">Name der Stadt</label></h4><input id="mName" maxlength="24" placeholder="Meine Stadt" autocomplete="off" enterkeyhint="done" value="'+esc(FREE.name)+'"></div>'+
      '<div class="mBar"><button class="mMain" data-act="found"><b>Stadt gründen</b></button></div>'; },
  saves(){ return _back('Spielstände')+'<div class="mBody">'+SLOTS.map(S=>{ const I=_slotInfo(S.key); if(!I&&(S.cur||S.auto)) return '';
      return '<div class="slotRow"><button class="slot" data-act="'+(S.cur?'resume':'load')+'" data-key="'+S.key+'"'+(I?'':' disabled')+'>'+slotHTML(S,I)+'</button>'+(I?'<button class="del" data-act="del" data-key="'+S.key+'" aria-label="Löschen">'+icon('close')+'</button>':'')+'</div>'; }).join('')+
      '<button class="slot" data-act="import"><b>Aus Datei laden</b><small>Einen exportierten Spielstand öffnen</small></button></div>'; },
  end(kind){ const d=scenDef(), i=CAMPAIGN.indexOf(d), next=i>=0&&CAMPAIGN[i+1], win=kind==='win', y=Math.floor(tickCount/YEAR_TICKS)+1;
    return '<div class="mView"></div><div class="mPanel mEnd"><h2>'+(win?'Geschafft!':'Mission verloren')+'</h2><p class="mTxt">'+(win?d.end:kind==='time'?'Die '+d.years+' Jahre sind um, und nicht alle Ziele sind erfüllt.':'Die Stadt war drei Monate lang zahlungsunfähig. Rom hat dich abberufen.')+'</p>'+
      (win?'<p class="mSum">'+d.n+' · Jahr '+y+' · '+nfDe(pop)+' Einwohner</p>':goalListHTML(scenGoals()))+
      (win&&next?'<button class="mMain" data-brief="'+next.id+'"><b>Kapitel '+(i+2)+': '+next.n+'</b></button>':!win?'<button class="mMain" data-act="retry"><b>Neu versuchen</b></button>':'')+
      '<div class="mRow"><button data-act="goon">Weiterbauen</button><button data-act="leave">Hauptmenü</button></div></div>'; },
  ask(A){ return '<div class="mView"></div><div class="mPanel mEnd"><h2>'+A.t+'</h2><p class="mTxt">'+A.d+'</p>'+A.b.map((b,i)=>'<button class="'+(i?'mSec':'mMain')+'" data-ask="'+i+'"><b>'+b[0]+'</b></button>').join('')+'</div>'; },
};
function _scenCard(c,pre,open){ const won=PROGRESS.done[c.id], R=REGIONS[c.region];
  return '<button class="scen'+(won?' won':'')+'" '+(open?'data-brief="'+c.id+'"':'disabled')+'>'+_th(c.pic)+'<span class="tx">'+(pre?'<small>'+pre+'</small>':'')+'<b>'+c.n+'</b><small>'+R.n+(c.years?' · '+c.years+' Jahre Zeit':'')+'</small></span>'+(won?'<em>✓ Jahr '+won.year+'</em>':'')+'</button>'; }
let _ask=null;
function showScreen(n,arg){ _mScreen=n; if(n==='ask') _ask=arg; menuEl.className=n; menuEl.innerHTML=SCREENS[n](arg);
  if(n==='home'||n==='end') menuFocus();
  menuEl.querySelectorAll('[data-th-key]').forEach(el=>queueThumb(el,el.dataset.thKey,el.closest('.mHero')?96:52)); }

// Bevor ein laufendes Spiel ersetzt wird: sichern anbieten
function guardRun(back,go){
  const I=_slotInfo(SAVE_KEY); if(!I||(I.pop===0&&I.year===1)){ go(); return; }
  const free=SLOTS.find(S=>!S.cur&&!S.auto&&!localStorage.getItem(S.key)), b=[];
  if(free) b.push(['Sichern und weiter',()=>{ try{ localStorage.setItem(free.key,localStorage.getItem(SAVE_KEY)); }catch(e){ showScreen('ask',{t:'Sichern fehlgeschlagen',d:'Der Speicher ist voll. Lösche einen alten Spielstand und versuche es noch einmal.',b:[['Zu den Spielständen',()=>showScreen('saves')]]}); return; } go(); }]);
  b.push(['Ohne Sichern weiter',go],['Abbrechen',back]);
  showScreen('ask',{t:esc(I.name)+' läuft noch',d:slotLine(I)+'. '+(free?'Soll die Stadt auf '+free.n+' gesichert werden?':'Alle Speicherplätze sind belegt. Ohne Sichern geht die Stadt verloren.'),b});
}
const ACT={
  resume(){ if(!gameOn&&!loadGame(true)){ showScreen('ask',{t:'Laden fehlgeschlagen',d:'Dieser Spielstand lässt sich nicht öffnen.',b:[['Zurück',()=>showScreen('home')]]}); return; } enterGame('Willkommen zurück'); },
  start(b){ const id=b.dataset.id; guardRun(()=>showScreen('brief',id),()=>{ startScenario(id); _menuSpeed=1; enterGame(); toggleGoals(true); }); },
  found(){ const cfg={...FREE,mode:'free',name:FREE.name.trim()||'Meine Stadt'}; guardRun(()=>showScreen('free'),()=>{ startGame(cfg); _menuSpeed=1; enterGame('Baue Häuser an eine Straße und einen Brunnen dazu'); }); },
  load(b){ const k=b.dataset.key; guardRun(()=>showScreen('saves'),()=>{ if(!loadFromSlot(k)) showScreen('ask',{t:'Laden fehlgeschlagen',d:'Dieser Spielstand lässt sich nicht öffnen.',b:[['Zurück',()=>showScreen('saves')]]}); }); },
  del(b){ const k=b.dataset.key, I=_slotInfo(k), S=SLOTS.find(s=>s.key===k); showScreen('ask',{t:esc(I.name)+' löschen?',d:S.n+', '+slotLine(I)+'. Das lässt sich nicht rückgängig machen.',b:[['Behalten',()=>showScreen('saves')],['Löschen',()=>{ localStorage.removeItem(k); if(S.cur) gameOn=false; showScreen('saves'); }]]}); },
  import(){ importGame(); },
  sound(){ document.getElementById('btnSound').click(); showScreen('home'); },
  music(){ document.getElementById('bMusic').click(); showScreen('home'); },
  retry(){ startScenario(SCEN.id); _menuSpeed=1; enterGame(); toggleGoals(true); },
  goon(){ scenContinue(); enterGame('Weiter als freies Spiel'); },
  leave(){ scenContinue(); showScreen('home'); },
};
menuEl.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||b.disabled) return; const D=b.dataset; uiClick();
  if(D.go) showScreen(D.go); else if(D.brief){ if(_mScreen==='end') scenContinue(); showScreen('brief',D.brief); } else if(D.act) ACT[D.act](b); else if(D.ask!=null) _ask.b[+D.ask][1]();
  else if(D.set){ FREE[D.set]=D.set==='money'||D.set==='size'?+D.v:D.set==='raids'?D.v==='true':D.v; const y=menuEl.querySelector('.mBody').scrollTop; showScreen('free'); menuEl.querySelector('.mBody').scrollTop=y; } });
menuEl.addEventListener('input',e=>{ if(e.target.id==='mName') FREE.name=e.target.value; });
menuEl.addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.id==='mName') e.target.blur(); });
