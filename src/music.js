/* TERRA · music.js — Hintergrundmusik im antiken Stil, vollständig berechnet (keine Asset-Dateien)
   Lyra (gezupfte Saite, Karplus-Strong), Aulos/Flöte mit Atemgeräusch, Rahmentrommel und Bordun in D-dorisch.
   Kein fester Loop: Teile wechseln sich mit Ruhepausen ab, Begleitung und Verzierung variieren.
   Tag: Lyra und Flöte · Nacht: nur Lyra, langsam und tief · Überfall: Trommeln und Bordun. */
const MUS_STEP=0.33;                                    // Achtel im 6/8-Takt
const _DOR=[0,2,3,5,7,9,10];
const _deg=d=>{ const o=Math.floor(d/7); return 146.83*Math.pow(2,(_DOR[d-o*7]+12*o)/12); };   // Stufe 0 = d
// Melodien: [Stufe oder null (Pause), Länge in Achteln]; je 8 Takte = 48 Achtel
const _MEL=[
  [[7,3],[8,1],[9,2],[11,4],[10,1],[9,1],[8,3],[9,1],[8,1],[6,1],[7,6],[4,2],[6,1],[7,3],[8,3],[9,2],[8,1],[7,2],[6,1],[7,5],[null,1]],
  [[11,4],[12,1],[11,1],[9,3],[8,2],[9,1],[10,3],[9,2],[8,1],[7,5],[null,1],[9,2],[10,1],[11,3],[13,2],[12,1],[11,3],[9,1],[8,1],[6,1],[7,5],[null,4]],
  [[4,2],[7,1],[7,3],[8,2],[9,1],[8,3],[7,1],[8,1],[7,1],[6,2],[4,1],[5,3],[6,3],[4,5],[null,1],[7,2],[9,1],[8,2],[6,1],[7,6]],
];
const _ROOT=[[0,0,-1,0,2,-1,0,0],[0,2,-1,0,2,2,-1,0],[0,-1,0,-3,-3,-1,0,0]];    // Grundton je Takt
// Ablauf am Tag: Melodie, Flöte?, Trommel?; m<0 = nur Lyra, 'rest' = Ruhe (nur Umgebung)
const _FORM=[{m:-1},{m:0,fl:1},{m:2},{rest:1},{m:1,fl:1,dr:1},{m:0,dr:1},{m:-1},{rest:1},{m:2,fl:1},{m:1,fl:1,dr:1},{rest:1}];
let _musBus=null,_musRev=null,_lyre=new Map(),_musFor=null,_musSec=0,_musBar=0,_musMode='day';

function _musSetup(){                                   // Klangraum: kurzer Säulenhallen-Nachhall
  if(_musFor===_ac) return; _musFor=_ac; _lyre=new Map();
  _musBus=_ac.createGain(); _musBus.connect(_musGain);
  const sr=_ac.sampleRate, n=Math.floor(sr*1.9), ir=_ac.createBuffer(2,n,sr);
  for(let c=0;c<2;c++){ const d=ir.getChannelData(c); let lp=0; for(let i=0;i<n;i++){ const k=i/n, a=0.55-0.45*k; lp+=a*((Math.random()*2-1)-lp); d[i]=lp*Math.pow(1-k,3.2); } }
  _musRev=_ac.createConvolver(); _musRev.buffer=ir; const wet=_ac.createGain(); wet.gain.value=0.42; _musRev.connect(wet); wet.connect(_musGain);
}
function _musOut(node,send){ node.connect(_musBus); const s=_ac.createGain(); s.gain.value=send; node.connect(s); s.connect(_musRev); }
function _lyreBuf(f){                                   // Saite einmal berechnen, danach nur abspielen
  const key=Math.round(f*10); let b=_lyre.get(key); if(b) return b;
  const sr=_ac.sampleRate, len=Math.floor(sr*2.4), per=sr/f-0.5, N=Math.floor(per), fr=per-N, ap=(1-fr)/(1+fr);   // Allpass stimmt die Saite genau
  b=_ac.createBuffer(1,len,sr); const o=b.getChannelData(0), dl=new Float32Array(N); let lp=0, mean=0;
  for(let i=0;i<N;i++){ lp+=0.42*((Math.random()*2-1)-lp); dl[i]=lp; mean+=lp; } mean/=N;
  const pk=Math.max(1,Math.floor(N*0.23)), ex=dl.map((v,i)=>(v-mean)-0.7*(dl[(i+N-pk)%N]-mean)); dl.set(ex);          // Zupfstelle nahe dem Steg
  const damp=Math.pow(0.001,1/(f*(f<200?3.4:2.6))); let i0=0, prev=0, ax=0, ay=0, mx=0;
  for(let i=0;i<len;i++){ const x=dl[i0], av=damp*0.5*(x+prev); prev=x; const y=ap*av+ax-ap*ay; ax=av; ay=y; dl[i0]=y; if(++i0===N) i0=0; o[i]=x; mx=Math.max(mx,Math.abs(x)); }
  for(let i=0;i<len;i++) o[i]*=0.9/mx*Math.min(1,(len-i)/(sr*0.25));
  _lyre.set(key,b); return b;
}
function _lyra(f,when,vol){ const s=_ac.createBufferSource(), g=_ac.createGain(); s.buffer=_lyreBuf(f); g.gain.value=vol; s.connect(g); _musOut(g,0.5); s.start(when); }
function _flute(f,when,dur,vol){                        // weicher Ansatz, spätes Vibrato, etwas Luft
  const o=_ac.createOscillator(), o2=_ac.createOscillator(), g2=_ac.createGain(), g=_ac.createGain(), end=when+dur;
  o.type='sine'; o2.type='triangle'; g2.gain.value=0.28; for(const q of [o,o2]){ q.frequency.setValueAtTime(f*0.985,when); q.frequency.linearRampToValueAtTime(f,when+0.07); }
  const v=_ac.createOscillator(), vg=_ac.createGain(); v.frequency.value=4.8; vg.gain.setValueAtTime(0,when); vg.gain.linearRampToValueAtTime(dur>0.6?f*0.007:0,when+Math.min(0.7,dur)); v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
  const n=_ac.createBufferSource(), bp=_ac.createBiquadFilter(), ng=_ac.createGain(); n.buffer=_noiseBuf; n.loop=true; bp.type='bandpass'; bp.frequency.value=f*2; bp.Q.value=3; ng.gain.setValueAtTime(0.16,when); ng.gain.linearRampToValueAtTime(0.05,when+0.12);
  g.gain.setValueAtTime(0,when); g.gain.linearRampToValueAtTime(vol,when+0.09); g.gain.linearRampToValueAtTime(vol*0.75,Math.max(when+0.1,end-0.1)); g.gain.linearRampToValueAtTime(0,end+0.09);
  o.connect(g); o2.connect(g2); g2.connect(g); n.connect(bp); bp.connect(ng); ng.connect(g); _musOut(g,0.75);
  for(const q of [o,o2,v]){ q.start(when); q.stop(end+0.12); } n.start(when,Math.random()); n.stop(end+0.12);
}
function _drum(when,vol,hi){                            // Rahmentrommel: tiefer Schlag (dum) oder Rand (tak)
  const g=_ac.createGain(), n=_ac.createBufferSource(), f=_ac.createBiquadFilter(), ng=_ac.createGain(); n.buffer=_noiseBuf; f.type='bandpass'; f.frequency.value=hi?1900:420; f.Q.value=0.8;
  ng.gain.setValueAtTime(vol*(hi?0.55:0.4),when); ng.gain.exponentialRampToValueAtTime(0.0001,when+(hi?0.07:0.11)); n.connect(f); f.connect(ng); ng.connect(g);
  if(!hi){ const o=_ac.createOscillator(), og=_ac.createGain(); o.frequency.setValueAtTime(150,when); o.frequency.exponentialRampToValueAtTime(82,when+0.12); og.gain.setValueAtTime(vol,when); og.gain.exponentialRampToValueAtTime(0.0001,when+0.42); o.connect(og); og.connect(g); o.start(when); o.stop(when+0.45); }
  _musOut(g,0.3); n.start(when,Math.random()); n.stop(when+0.15);
}
function _drone(f,when,dur,vol){ const g=_ac.createGain(), lp=_ac.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=620;
  g.gain.setValueAtTime(0,when); g.gain.linearRampToValueAtTime(vol,when+Math.min(1.2,dur*0.4)); g.gain.linearRampToValueAtTime(0,when+dur+0.5);
  for(const [k,c] of [[1,-4],[1,4],[1.5,2]]){ const o=_ac.createOscillator(); o.type='sawtooth'; o.frequency.value=f*k; o.detune.value=c; o.connect(lp); o.start(when); o.stop(when+dur+0.55); } lp.connect(g); _musOut(g,0.4); }

const _hum=()=>Math.random()*0.016;                     // spielt nicht ganz maschinengenau
function _lyraBar(root,when,st,vol,thin){
  const P=[[0,null,4,7,null,4],[0,4,7,null,9,7],[0,null,7,4,null,7],[0,4,null,7,4,null]], T=[[0,null,null,4,null,null],[0,null,null,null,7,null],[0,null,4,null,null,7]], set=thin?T:P, p=set[(Math.random()*set.length)|0];
  p.forEach((d,i)=>{ if(d===null) return; let q=root+d; if(q<-3) q+=7; _lyra(_deg(q),when+i*st+_hum(),vol*(i===0?1:0.6+Math.random()*0.16)); }); }
function _melBar(mel,bar,when,st,play){ let pos=0; for(const [d,l] of mel){ if(pos>=bar*6&&pos<bar*6+6&&d!==null) play(d,when+(pos-bar*6)*st,l*st); pos+=l; } }
function _musMood(){
  if(typeof RAIDSTATE!=='undefined'&&(RAIDSTATE.bands.length||RAIDSTATE.warned)) return 'raid';
  return typeof ENV!=='undefined'&&ENV.daylight<0.35?'night':'day'; }
function _musBarPlay(when){                             // plant einen Takt, liefert seine Dauer
  _musSetup(); if(_musBar===0||_musMood()==='raid'||_musMode==='raid'){ const m=_musMood(); if(m!==_musMode){ _musMode=m; _musBar=0; } }
  const bar=_musBar, night=_musMode==='night', raid=_musMode==='raid', st=raid?0.25:night?0.42:MUS_STEP;
  if(raid){
    if(bar%2===0) _drone(_deg(-7),when,12*st,0.11);
    [[0,1],[3,.6],[4,.75]].forEach(([i,v])=>_drum(when+i*st,0.55*v)); [2,5].forEach(i=>_drum(when+i*st+_hum(),0.3,true)); if(bar%4===3) [1,2,5].forEach(i=>_drum(when+i*st,0.4));
    const r=[0,0,1,0][(bar>>1)%4]; [0,3,4].forEach(i=>_lyra(_deg(r-(i===4?0:7)+(i===3?4:0)),when+i*st,0.42));
  } else {
    const s=night?[{m:-1},{rest:1},{m:2},{rest:1}][_musSec%4]:_FORM[_musSec%_FORM.length];
    if(s.rest){ if(bar%4===0) _lyraBar(0,when,st*1.3,0.2,true); }
    else {
      const root=_ROOT[s.m<0?0:s.m][bar]; if(bar%2===0) _drone(_deg(root<0?root:root-7),when,12*st,night?0.02:0.032);
      _lyraBar(root,when,st,night?0.32:0.36,night||s.m<0&&bar>5);
      if(s.m>=0) _melBar(_MEL[s.m],bar,when,st,(d,t,l)=>{ const f=_deg(night?d:d+(s.fl?7:0));
        if(s.fl) _flute(f,t+_hum(),l*0.94,0.13); else { _lyra(f,t+_hum(),0.55); if(l>st*3&&Math.random()<0.5) _lyra(f*(night?1:2),t+l*0.6,0.14); } });
      if(s.dr){ _drum(when,0.34); _drum(when+3*st+_hum(),0.16,true); if(bar%2) _drum(when+4*st,0.2); if(Math.random()<0.5) _drum(when+5*st+_hum(),0.1,true); }
    }
  }
  if(++_musBar>=8){ _musBar=0; _musSec++; }
  return 6*st;
}
