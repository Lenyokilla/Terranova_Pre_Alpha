/* TERRA · music.js — spielt die Hintergrundmusik aus music/*.mp3 (eigene Stücke, erzeugt mit tools/musik)
   Tag: zwei Stücke im Wechsel · Nacht · Fest: bei Götterfesten und tagsüber ab 1.000 Einwohnern · Überfall: sofort, ohne Pause.
   Zwischen den Stücken bleibt Zeit für die Umgebungsgeräusche. */
const MUS_VOL=0.6, MUS_FILES={tag1:'tag1-1',tag2:'tag2-1',nacht:'nacht-1',fest:'fest-1',ueberfall:'ueberfall-1'};
let _musBufs=new Map(), _musCur=null, _musWaitT=0, _musLoad=null, _musRetry=0, _musLast='', _musDayN=0;

function _musMood(){
  if(typeof RAIDSTATE!=='undefined'&&(RAIDSTATE.bands.length||RAIDSTATE.warned)) return 'raid';
  if(typeof GODSTATE!=='undefined'&&GODSTATE.fest) return 'fest';
  return typeof ENV!=='undefined'&&ENV.daylight<0.35?'night':'day'; }
function _musPick(m){
  if(m==='raid') return 'ueberfall'; if(m==='fest') return 'fest'; if(m==='night') return 'nacht';
  const L=typeof pop!=='undefined'&&pop>=1000?['tag1','tag2','fest']:['tag1','tag2']; return L[_musDayN%L.length]; }
function _musBuffer(k){                                 // laden und entpacken, höchstens zwei Stücke im Speicher
  if(_musBufs.has(k)) return _musBufs.get(k);
  if(!_musLoad&&performance.now()>_musRetry){ const ac=_ac; _musLoad=k;
    fetch('./music/'+MUS_FILES[k]+'.mp3').then(r=>{ if(!r.ok) throw 0; return r.arrayBuffer(); })
      .then(a=>new Promise((ok,no)=>{ const p=ac.decodeAudioData(a,ok,no); if(p&&p.catch) p.catch(()=>{}); }))
      .then(b=>{ for(const o of [..._musBufs.keys()]) if(_musBufs.size>1&&!(_musCur&&_musCur.k===o)) _musBufs.delete(o); _musBufs.set(k,b); })
      .catch(()=>{ _musRetry=performance.now()+15000; }).then(()=>{ _musLoad=null; }); }   // kein Netz: später erneut
  return null; }
function _musEnd(fade){ const c=_musCur; if(!c) return; _musCur=null; const t=_ac?_ac.currentTime:0;
  try{ c.g.gain.setTargetAtTime(0,t,fade/3); c.s.stop(t+fade*1.7); }catch(e){} }
function _musTick(){                                    // läuft mehrmals je Sekunde (audio.js)
  const now=_ac.currentTime, m=_musMood(), c=_musCur;
  if(c){
    if((m==='raid')!==(c.m==='raid')){ if(m!=='raid'||_musBuffer('ueberfall')){ _musEnd(m==='raid'?0.8:2.5); _musWaitT=m==='raid'?now:now+6; } }
    else if(now>=c.end){ _musCur=null; _musWaitT=m==='raid'?now:now+(m==='fest'?8:18+Math.random()*22); }
    if(_musCur) return; }
  if(m!=='raid'&&now<_musWaitT-4) return;
  const k=_musPick(m), b=_musBuffer(k); if(!b||(m!=='raid'&&now<_musWaitT)) return;
  const s=_ac.createBufferSource(), g=_ac.createGain(); s.buffer=b; s.connect(g); g.connect(_musGain); s.start(now+0.05);
  _musCur={s,g,k,m,end:now+b.duration-(m==='raid'?2.9:0)}; _musLast=k; if(m==='day') _musDayN++;   // Überfall: Nachhall überlappt den nächsten Durchlauf
}
function _musReset(){ if(_musCur) _musEnd(0.3); _musWaitT=0; _musLoad=null; _musRetry=0; }
