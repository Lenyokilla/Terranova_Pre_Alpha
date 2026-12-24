/* TERRA · saves.js */
// ---- Speicherplätze, Autosave & Leistungsmodus ----
const SLOTS=[ {key:'terra_save_v1', n:'Laufendes Spiel', cur:true}, ...[1,2,3,4,5,6].map(i=>({key:'terra_save_s'+i, n:'Platz '+i})), {key:'terra_save_auto', n:'Sicherung (alle 3 Minuten)', auto:true} ];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function _slotInfo(key){ try{ const raw=localStorage.getItem(key); if(!raw) return null; const d=JSON.parse(raw), s=d.scen||{};
    return { year:Math.floor((d.tickCount||0)/YEAR_TICKS)+1, pop:d.pop||0, money:d.money||0, at:d.savedAt||null, name:s.name||'Meine Stadt', size:d.grid, region:(REGIONS[s.region]||REGIONS.binnen).n, mode:s.mode||'free' }; }catch(e){ return null; } }
function slotLine(I){ return I.region+(I.size&&I.size!==42?' ('+MAP_SIZES.find(m=>m[0]===I.size)[1].toLowerCase()+')':'')+' · Jahr '+I.year+' · '+nfDe(I.pop)+' Einwohner'; }
function slotWhen(I){ return I.at?new Date(I.at).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):''; }
function slotHTML(S,I){ return '<b>'+(I?esc(I.name):S.n)+'</b><small>'+(I?slotLine(I):'leer')+'</small>'+(I?'<small>'+S.n+(slotWhen(I)?' · '+slotWhen(I):'')+'</small>':''); }
function saveToSlot(key,silent){ const keep=SAVE_KEY; SAVE_KEY=key; const ok=saveGame(true); SAVE_KEY=keep;
  if(!silent) flash(ok?'Gespeichert ✓':'Speichern fehlgeschlagen (Speicher voll?)'); return ok; }
function loadFromSlot(key){ const keep=SAVE_KEY; SAVE_KEY=key; const ok=loadGame(false); SAVE_KEY=keep; toggleSlots(null); if(ok){ statReset(); enterGame(); saveGame(true); } return ok; }
let _slotMode=null;
function toggleSlots(mode){
  let box=document.getElementById('slotBox');
  if(!mode){ if(box) box.style.display='none'; _slotMode=null; return; }
  _slotMode=mode;
  if(!box){ box=document.createElement('div'); box.id='slotBox'; box.className='win';
    box.addEventListener('click',e=>{ const d=e.target.closest('[data-slot],[data-close]'); if(!d) return;
      if(d.dataset.close){ toggleSlots(null); return; }
      const key=d.dataset.slot, I=_slotInfo(key);
      if(_slotMode==='save'){ if(I&&!confirm('„'+I.name+'“ überschreiben?')) return; if(saveToSlot(key)) toggleSlots(null); }
      else if(I&&confirm('„'+I.name+'“ laden? Ungespeicherter Fortschritt geht verloren.')) loadFromSlot(key); });
    appEl.appendChild(box); }
  let h='<div class="winHead"><div class="winT">'+(mode==='save'?'Speichern':'Laden')+'</div><button data-close="1" class="winX" aria-label="Schließen">✕</button></div>';
  for(const S of SLOTS){ if(S.cur||(mode==='save'&&S.auto)) continue; const I=_slotInfo(S.key);
    h+='<button class="slot" data-slot="'+S.key+'"'+(mode==='load'&&!I?' disabled':'')+'>'+slotHTML(S,I)+'</button>'; }
  box.innerHTML=h; box.style.display='block';
}
// Autosave alle 3 Minuten (nur wenn die Zeit läuft)
let _autoT=0;
setInterval(()=>{ if(speed>0&&gameOn){ _autoT+=30; if(_autoT>=180){ _autoT=0; saveToSlot('terra_save_auto',true); } } },30000);
function _installSlotButtons(){
  const sv=document.getElementById('bSave'), ld=document.getElementById('bLoad');
  if(sv) sv.onclick=()=>toggleSlots('save');
  if(ld) ld.onclick=()=>toggleSlots('load');
  const host=document.getElementById('sys');
  if(host&&!document.getElementById('bQual')){ const b=document.createElement('button'); b.id='bQual'; b.title='Leistung: Auto / Hoch / Sparsam';
    const lab=()=>({auto:'⚡',high:'💎',eco:'🔋'})[QUALITY.mode]; b.textContent=lab();
    b.addEventListener('click',()=>{ QUALITY.mode={auto:'high',high:'eco',eco:'auto'}[QUALITY.mode]; QUALITY.eco=QUALITY.mode==='eco'; b.textContent=lab();
      try{ localStorage.setItem('terra_quality',QUALITY.mode); }catch(e){}
      if(typeof flash==='function') flash({auto:'⚡ Leistung: automatisch',high:'💎 Leistung: höchste Qualität',eco:'🔋 Leistung: sparsam (30 Bilder/s, weniger Effekte)'}[QUALITY.mode]); });
    host.appendChild(b); }
}
// ---- Leistungsmodus ----
// auto: misst die Zeichenzeit; ist das Gerät überlastet, wird auf sparsam geschaltet (30 fps, ohne Bodendetails,
// gröbere Lichtkarte ohne Silhouetten-Masken, ohne Nebel) – und zurück, wenn wieder Luft ist.
const QUALITY={ mode:'auto', eco:false, avg:10, n:0, lastDraw:0 };
try{ const q=localStorage.getItem('terra_quality'); if(q==='high'||q==='eco'||q==='auto'){ QUALITY.mode=q; QUALITY.eco=q==='eco'; } }catch(e){}
function qualityMeasure(ms){
  QUALITY.avg=QUALITY.avg*0.95+ms*0.05; QUALITY.n++;
  if(QUALITY.mode!=='auto'||QUALITY.n<60) return;
  if(!QUALITY.eco && QUALITY.avg>24){ QUALITY.eco=true; QUALITY.n=0; if(typeof flash==='function') flash('🔋 Sparmodus: weniger Effekte für flüssiges Spiel'); }
  else if(QUALITY.eco && QUALITY.avg<9 && QUALITY.n>400){ QUALITY.eco=false; QUALITY.n=0; }
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>setTimeout(_installSlotButtons,50)); else setTimeout(_installSlotButtons,50);

// ---- Auflösung nach gemessener Bildrate ----
// Die Rechenzeit in JavaScript sagt nichts darüber, ob der Grafikchip mitkommt. Bleibt die Bildrate 4 s lang unter 40, wird
// mit etwas weniger Bildpunkten gezeichnet. Bringt das nichts (z. B. Stromsparmodus: feste 30 Bilder), geht es zurück auf scharf.
const RES={ full:DPR, low:0, base:0, tries:0, wait:0 };
function resAuto(fps){
  if(QUALITY.mode!=='auto'||RES.tries>1||RES.full<=1.5) return; if(RES.wait>0){ RES.wait--; return; }
  if(DPR===RES.full){ RES.low=fps<40?RES.low+1:0; RES.sum=(RES.low>1?RES.sum:0)+fps; if(RES.low>=4){ RES.base=RES.sum/RES.low; RES.low=0; RES.tries++; DPR=1.5; resize(); RES.wait=3; RES.chk=[]; } }
  else if(RES.chk){ RES.chk.push(fps); if(RES.chk.length>=4){ const a=RES.chk.reduce((x,y)=>x+y)/RES.chk.length; RES.chk=null; if(a<RES.base*1.15){ DPR=RES.full; resize(); RES.tries=9; } } }
}

// ---- Leistungsanzeige oben links: gezeichnete Bilder pro Sekunde und Rechenzeit je Bild ----
// RAM und CPU-Auslastung gibt Safari Web-Apps nicht preis. Die Rechenzeit ersetzt sie: bei 60 Bildern/s stehen 16,7 ms je Bild zur Verfügung.
const PERF={ on:true, n:0, ms:0, t:0, el:null };
try{ PERF.on=localStorage.getItem('terra_perf')!=='0'; }catch(e){}
function perfFrame(ms){ PERF.n++; PERF.ms+=ms; }
function perfShow(now){
  const dt=now-PERF.t; if(dt<1000) return;
  const fps=Math.round(PERF.n*1000/dt), ms=PERF.n?PERF.ms/PERF.n:0, fresh=dt<1600; PERF.n=0; PERF.ms=0; PERF.t=now;
  if(fresh&&speed>0&&!document.hidden) resAuto(fps);
  if(!PERF.on||!PERF.el||!fresh) return;                         // nach App-Wechsel erst neu messen
  if(speed===0){ PERF.el.textContent='Pause'; PERF.el.className=''; return; }
  const soll=QUALITY.eco?30:60; PERF.el.textContent=fps+' fps · '+(ms<10?ms.toFixed(1).replace('.',','):Math.round(ms))+' ms';
  PERF.el.className=fps<soll*0.5?'bad':fps<soll*0.8?'mid':'';
}
{ const box=document.getElementById('title'), el=document.createElement('i'); el.id='perf'; el.textContent='– fps'; el.hidden=!PERF.on; box.appendChild(el); PERF.el=el;
  box.addEventListener('click',()=>{ PERF.on=!PERF.on; el.hidden=!PERF.on; try{ localStorage.setItem('terra_perf',PERF.on?'1':'0'); }catch(e){} }); }
