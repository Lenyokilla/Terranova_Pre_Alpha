/* TERRA · saves.js */
// ---- Speicherplätze, Autosave & Leistungsmodus ----
const SLOTS=[ {key:'terra_save_v1', n:'Aktuelles Spiel (wird laufend gesichert)', cur:true}, {key:'terra_save_s1', n:'Spielstand 1'}, {key:'terra_save_s2', n:'Spielstand 2'}, {key:'terra_save_s3', n:'Spielstand 3'}, {key:'terra_save_auto', n:'Sicherung (alle 3 Minuten)', auto:true} ];
function _slotInfo(key){ try{ const raw=localStorage.getItem(key); if(!raw) return null; const d=JSON.parse(raw);
    return { year:Math.floor((d.tickCount||0)/YEAR_TICKS)+1, pop:d.pop||0, money:d.money||0, at:d.savedAt||null }; }catch(e){ return null; } }
function saveToSlot(key,silent){ const keep=SAVE_KEY; SAVE_KEY=key; const ok=saveGame(true); SAVE_KEY=keep;
  try{ const d=JSON.parse(localStorage.getItem(key)); d.savedAt=Date.now(); localStorage.setItem(key,JSON.stringify(d)); }catch(e){}
  if(!silent && typeof flash==='function') flash(ok?'Gespeichert in „'+SLOTS.find(s=>s.key===key).n+'“ ✓':'Speichern fehlgeschlagen (Speicher voll?)'); return ok; }
function loadFromSlot(key){ const keep=SAVE_KEY; SAVE_KEY=key; const ok=loadGame(false); SAVE_KEY=keep; if(ok) saveGame(true); toggleSlots(false); return ok; }
let _slotMode=null;
function toggleSlots(mode){
  let box=document.getElementById('slotBox');
  if(!mode){ if(box) box.style.display='none'; _slotMode=null; return; }
  _slotMode=mode;
  if(!box){ box=document.createElement('div'); box.id='slotBox';
    box.style.cssText='position:absolute;left:10px;right:10px;top:calc(70px + env(safe-area-inset-top));z-index:31;background:linear-gradient(180deg,var(--panel-2),var(--panel));border:2px solid var(--panel-line);border-radius:14px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.5);';
    box.addEventListener('click',e=>{ const d=e.target.closest?e.target.closest('[data-slot],[data-close]'):e.target; if(!d) return;
      if(d.dataset.close){ toggleSlots(null); return; }
      const key=d.dataset.slot;
      if(_slotMode==='save'){ if(_slotInfo(key)&&!confirm('„'+SLOTS.find(s=>s.key===key).n+'“ überschreiben?')) return; saveToSlot(key); toggleSlots(null); }
      else { if(!_slotInfo(key)) return; if(!confirm('Diesen Spielstand laden? Ungespeicherter Fortschritt geht verloren.')) return; loadFromSlot(key); } });
    (document.getElementById('app')||document.body).appendChild(box); }
  let h='<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-family:Cinzel,serif;color:var(--gold);font-size:17px">'+(mode==='save'?'💾 Speichern':'📂 Laden')+'</div><button data-close="1" style="background:none;border:0;color:var(--paper);font-size:20px">✕</button></div><div style="height:8px"></div>';
  for(const S of SLOTS){ if(mode==='save'&&(S.auto||S.cur)) continue; if(mode==='load'&&S.cur) continue; const I=_slotInfo(S.key);
    const when=I&&I.at?new Date(I.at).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
    h+='<div data-slot="'+S.key+'" style="background:#1c150d;border:1px solid var(--panel-line);border-radius:10px;padding:10px 12px;margin-bottom:8px;opacity:'+(mode==='load'&&!I?0.45:1)+'">'+
       '<b>'+S.n+'</b><div style="font-size:12.5px;opacity:.8;margin-top:2px">'+(I?'Jahr '+I.year+' · '+I.pop.toLocaleString('de-DE')+' Einwohner · '+I.money.toLocaleString('de-DE')+' ⊚'+(when?' · '+when:''):'leer')+'</div></div>'; }
  box.innerHTML=h; box.style.display='block';
}
// Autosave alle 3 Minuten (nur wenn die Zeit läuft)
let _autoT=0;
setInterval(()=>{ if(typeof speed!=='undefined'&&speed>0){ _autoT+=30; if(_autoT>=180){ _autoT=0; saveToSlot('terra_save_auto',true); } } },30000);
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
