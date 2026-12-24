// Entwurf römische Musik; benötigt _ac,_musGain,_noiseBuf. Halbtöne relativ zu e' (329,63 Hz)
const hz=n=>329.63*Math.pow(2,n/12), rnd=(a,b)=>a+Math.random()*(b-a);
let bus,rev,far;
function setup(){ bus=_ac.createGain(); bus.connect(_musGain); const sr=_ac.sampleRate,n=Math.floor(sr*3.2),ir=_ac.createBuffer(2,n,sr);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);let lp=0;for(let i=0;i<n;i++){const k=i/n;lp+=(0.5-0.42*k)*((Math.random()*2-1)-lp);d[i]=i<sr*0.018?0:lp*Math.pow(1-k,3.6);}}
  rev=_ac.createConvolver();rev.buffer=ir;const w=_ac.createGain();w.gain.value=0.6;rev.connect(w);w.connect(_musGain); }
function out(n,send,pan){ let q=n; if(pan&&_ac.createStereoPanner){q=_ac.createStereoPanner();q.pan.value=pan;n.connect(q);} q.connect(bus);const s=_ac.createGain();s.gain.value=send;q.connect(s);s.connect(rev); }
const G=v=>{const g=_ac.createGain();g.gain.value=v;return g}, F=(t,f,q,g)=>{const b=_ac.createBiquadFilter();b.type=t;b.frequency.value=f;if(q!=null)b.Q.value=q;if(g!=null)b.gain.value=g;return b};
const chain=(...n)=>{for(let i=0;i<n.length-1;i++)n[i].connect(n[i+1]);return n[n.length-1]};
let _reed; function reed(){ if(_reed&&_reed.ac===_ac)return _reed.w; const N=22,re=new Float32Array(N),im=new Float32Array(N); for(let k=1;k<N;k++) im[k]=(k%2?1:0.62)/Math.pow(k,1.05)*(k===1?0.75:1); _reed={ac:_ac,w:_ac.createPeriodicWave(re,im)}; return _reed.w; }
// Tibia: ganze Phrase in einem Atem, Töne gleiten ineinander, Vorschläge, spätes Vibrato
function tibia(ph,t,vol,o={}){ const osc=_ac.createOscillator(),env=G(0),tr=o.tr||0; osc.setPeriodicWave(reed()); let x=t, prev=null, total=ph.reduce((a,p)=>a+p[1],0);
  const vib=_ac.createOscillator(),vg=G(0); vib.frequency.value=5.1; vib.connect(vg); vg.connect(osc.detune);
  osc.frequency.setValueAtTime(hz(ph[0][0]+tr)*0.955,t); env.gain.setValueAtTime(0,t); env.gain.linearRampToValueAtTime(vol,t+0.11);
  ph.forEach(([n,d],i)=>{ const f=hz(n+tr); if(prev!==null){ env.gain.setTargetAtTime(vol*0.62,x-0.035,0.014); env.gain.setTargetAtTime(vol,x+0.02,0.03);
      if(d>0.85){ osc.frequency.setTargetAtTime(hz(n+tr+(n===7?1:2)),x,0.008); osc.frequency.setTargetAtTime(f,x+0.075,0.012); } else osc.frequency.setTargetAtTime(f,x,0.013); }
    else osc.frequency.setTargetAtTime(f,t+0.03,0.05);
    vg.gain.setTargetAtTime(0,x,0.02); if(d>0.8) vg.gain.setTargetAtTime(17,x+0.45,0.25); x+=d; prev=n; });
  env.gain.setTargetAtTime(0,x-0.12,0.07); osc.frequency.setTargetAtTime(hz(prev+tr)*0.985,x-0.1,0.08);
  const nz=_ac.createBufferSource(); nz.buffer=_noiseBuf; nz.loop=true; const ng=G(0.05), bp=F('bandpass',1800,1);
  chain(nz,bp,ng,env); const end=chain(osc,F('highpass',220,0.5),F('peaking',780,1.3,6),F('peaking',1650,2,4),F('lowpass',o.lp||3400,0.6),env); out(end,o.send??0.7,o.pan||0);
  for(const q of[osc,vib,nz]){q.start(t);q.stop(x+0.4);} return x; }
function halt(n,t,d,vol,pan){ const g=G(0),lp=F('lowpass',1050,0.5); g.gain.linearRampToValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+1.1); g.gain.setValueAtTime(vol,t+d-1.3); g.gain.linearRampToValueAtTime(0,t+d);
  for(const c of[-3,4]){const o=_ac.createOscillator();o.setPeriodicWave(reed());o.frequency.value=hz(n);o.detune.value=c;o.connect(lp);o.start(t);o.stop(t+d+0.1);} const l=_ac.createOscillator(),lg=G(vol*0.12);l.frequency.value=0.37;l.connect(lg);lg.connect(g.gain);l.start(t);l.stop(t+d); chain(lp,F('peaking',500,1,4),g);out(g,0.5,pan||0); }
// Kithara: Plektrum nahe am Steg, Saite rasch gedämpft, hölzerner Korpus
const kb=new Map(); function kbuf(f,ring){ const key=_ac.sampleRate+'|'+Math.round(f*10)+'|'+ring+'|'+(kb.id||0); if(kb.has(key))return kb.get(key); const sr=_ac.sampleRate,len=Math.floor(sr*(ring+0.5)),per=sr/f-0.5,N=Math.floor(per),fr=per-N,ap=(1-fr)/(1+fr),b=_ac.createBuffer(1,len,sr),o=b.getChannelData(0);
  let dl=new Float32Array(N),m=0;for(let i=0;i<N;i++){dl[i]=Math.random()*2-1;m+=dl[i];}m/=N;const pk=Math.max(1,Math.floor(N*0.11));dl=dl.map((v,i)=>(v-m)-0.9*(dl[(i+N-pk)%N]-m)); const damp=Math.pow(0.001,1/(f*ring));let i0=0,p=0,ax=0,ay=0,mx=0;
  for(let i=0;i<len;i++){const x=dl[i0],av=damp*(0.62*x+0.38*p);p=x;const y=ap*av+ax-ap*ay;ax=av;ay=y;dl[i0]=y;if(++i0===N)i0=0;o[i]=x;mx=Math.max(mx,Math.abs(x));} for(let i=0;i<len;i++)o[i]*=0.9/mx*Math.min(1,(len-i)/(sr*0.1)); kb.set(key,b);return b; }
function kith(n,t,vol,ring=0.9,send=0.45){ const s=_ac.createBufferSource(),g=G(vol);s.buffer=kbuf(hz(n),ring);chain(s,F('peaking',420,1.6,6),F('peaking',1150,2,4),F('lowpass',4200,0.5),g);out(g,send,-0.25);s.start(t); }
// Cornu: Blech, wird mit dem Druck heller, Naturtöne
function cornu(ph,t,vol,o={}){ let x=t; for(const [n,d] of ph){ if(n!==null){ const f=hz(n-12+(o.tr||0)),g=G(0),lp=F('lowpass',f*2,0.9); g.gain.setValueAtTime(0,x);g.gain.linearRampToValueAtTime(vol*1.1,x+0.07);g.gain.linearRampToValueAtTime(vol*0.8,x+0.2);g.gain.linearRampToValueAtTime(vol*(d>1?1.05:0.75),x+d*0.8);g.gain.linearRampToValueAtTime(0,x+d+0.06);
    lp.frequency.setValueAtTime(f*1.5,x);lp.frequency.linearRampToValueAtTime(f*8,x+0.09);lp.frequency.linearRampToValueAtTime(f*5,x+0.25);lp.frequency.linearRampToValueAtTime(f*(d>1?8.5:4.5),x+d*0.85);lp.frequency.linearRampToValueAtTime(f*2,x+d+0.05);
    for(const c of[-5,0,6]){const q=_ac.createOscillator();q.type='sawtooth';q.detune.value=c;q.frequency.setValueAtTime(f*0.965,x);q.frequency.linearRampToValueAtTime(f,x+0.06);q.connect(lp);q.start(x);q.stop(x+d+0.1);} chain(lp,F('peaking',650,1.2,5),g);out(g,o.send??0.8,o.pan||0);} x+=d; } return x; }
function tymp(t,v){ const g=G(1),o=_ac.createOscillator(),og=G(0);o.frequency.setValueAtTime(128,t);o.frequency.exponentialRampToValueAtTime(74,t+0.1);og.gain.setValueAtTime(v,t);og.gain.exponentialRampToValueAtTime(0.0001,t+0.7);chain(o,og,g);const n=_ac.createBufferSource(),ng=G(0);n.buffer=_noiseBuf;ng.gain.setValueAtTime(v*0.9,t);ng.gain.exponentialRampToValueAtTime(0.0001,t+0.13);chain(n,F('lowpass',520,0.7),ng,g);out(g,0.45);o.start(t);o.stop(t+0.75);n.start(t,Math.random());n.stop(t+0.2); }
function cymb(t,v){ const g=G(0),h=F('highpass',2200,0.5);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(v*0.25,t+0.12);g.gain.exponentialRampToValueAtTime(0.0001,t+1.5);[2310,3170,3890,4730,5610,6940].forEach((f,i)=>{for(const c of[1,1.004]){const o=_ac.createOscillator(),a=G(0.16/(1+i*0.25));o.frequency.value=f*c;chain(o,a,h);o.start(t);o.stop(t+1.55);}});h.connect(g);out(g,0.5,0.3); }
function sist(t,v){ v*=3; for(let i=0;i<4;i++){const u=t+i*0.021+rnd(0,.008),n=_ac.createBufferSource(),g=G(0);n.buffer=_noiseBuf;g.gain.setValueAtTime(v*(1-i*0.18),u);g.gain.exponentialRampToValueAtTime(0.0001,u+0.045);chain(n,F('bandpass',6200,2.2),g);out(g,0.25,0.35);n.start(u,Math.random());n.stop(u+0.06);} }
function hydr(n,t,d,vol){ const g=G(0);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+0.035);g.gain.setValueAtTime(vol,t+d-0.04);g.gain.linearRampToValueAtTime(0,t+d+0.03);[[1,1],[2,.7],[3,.3],[4,.42],[6,.16],[8,.13]].forEach(([k,a])=>{const o=_ac.createOscillator(),q=G(a);o.type=k<3?'triangle':'sine';o.frequency.value=hz(n)*k*(1+rnd(-.0012,.0012));chain(o,q,g);o.start(t);o.stop(t+d+0.05);});out(g,0.6,0.15); }

// Männerchor: sechs leicht verstimmte Stimmen durch Vokal-Formanten
const VOW={a:[[640,1,5],[1080,.7,8],[2500,.28,10]],o:[[430,1,5],[780,.5,8],[2450,.14,10]],m:[[270,1,2.5],[950,.09,8]]};
function choir(seq,t,vol,o={}){ if(o.v!=='m') vol*=2.7; const src=G(1),env=G(0),v=VOW[o.v||'o']; let x=t; const N=o.n||6,vs=[];
  for(let i=0;i<N;i++){const q=_ac.createOscillator(),vb=_ac.createOscillator(),vg=G(rnd(7,14)),a=G(1/N);q.type='sawtooth';q.detune.value=rnd(-13,13);vb.frequency.value=rnd(4.3,5.6);chain(vb,vg);vg.connect(q.detune);chain(q,a,src);vs.push({q,vb,l:rnd(0,.035)});}
  let first=true; for(const [n,d] of seq){ if(n===null){env.gain.setTargetAtTime(0,x-.05,.07);x+=d;first=true;continue;} const f=hz(n-12+(o.tr||0)); vs.forEach(k=>{ if(first)k.q.frequency.setValueAtTime(f*.97,Math.max(0,x-.01)); k.q.frequency.setTargetAtTime(f,x+k.l,.035); });
    if(!first&&!o.leg)env.gain.setTargetAtTime(vol*.55,x-.05,.02); env.gain.setTargetAtTime(vol,x+.01,first?(o.att||.07):.05); x+=d; first=false; }
  env.gain.setTargetAtTime(0,x-.08,.12); for(const [f,g,q] of v) chain(src,F('bandpass',f,q),G(g*q*.55),env); const lo=chain(src,F('lowpass',330,.6),G(.5),env); out(lo,o.send??.9,o.pan||0);
  vs.forEach(k=>{for(const q of[k.q,k.vb]){q.start(t);q.stop(x+.7);}}); return x; }
// Rahmentrommel: doum (Mitte), tek (Rand), ka (leise)
function doum(t,v){ tymp(t,v*.8); }
function tek(t,v){ v*=2; const g=G(0),n=_ac.createBufferSource(),o=_ac.createOscillator(),og=G(0);n.buffer=_noiseBuf;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+.075);chain(n,F('bandpass',2300,.9),g);o.type='triangle';o.frequency.value=395;og.gain.setValueAtTime(v*.5,t);og.gain.exponentialRampToValueAtTime(.0001,t+.09);chain(o,og);const m=G(1);g.connect(m);og.connect(m);out(m,.3,.15);n.start(t,Math.random());n.stop(t+.09);o.start(t);o.stop(t+.1); }
// Anschlag über mehrere Saiten (nur Quinten, Quarten, Oktaven)
function strum(r,t,v,up,ring=.55){ const a=[r-12,r-5,r,r+7]; (up?a.slice().reverse().slice(0,3):a).forEach((n,i)=>kith(n,t+i*.012+rnd(0,.004),v*(i?.6:1),ring,.3)); }
const fold=n=>n>4?n-12:n, scale=(m,u)=>m.map(([n,d])=>[n,d*u]);
function melK(m,t,u,v,oct=0){ let x=t; for(const [n,d] of m){ if(n!==null){kith(n+oct,x+rnd(0,.012),v,1.2,.5); if(d>=4){kith(n+oct,x+(d-2)*u,v*.45,.8,.5);kith(n+oct,x+(d-1)*u,v*.55,.8,.5);}} x+=d*u; } }
// ---- Themen (eigene), e-Tonleiter ohne übermäßige Sekunde, wie die griechische dorische Oktave ----
const A=[[7,3],[5,2],[7,2],[8,3],[7,4],[5,3],[3,2],[5,2],[7,7],[10,3],[8,2],[7,2],[5,3],[7,2],[5,2],[3,3],[1,4],[0,7]], Ar=[0,-4,-2,0,3,-2,1,0],
 B=[[12,5],[10,2],[8,3],[10,2],[8,2],[7,7],[5,3],[7,2],[8,2],[10,3],[8,4],[7,3],[5,2],[3,2],[1,3],[3,2],[1,2],[0,7]], Br=[0,-4,0,-2,3,0,1,0],
 H=[[0,1],[3,.5],[5,.5],[7,2],[8,1],[7,1],[5,2],[7,1],[8,.5],[10,.5],[12,2],[10,1],[8,1],[7,2],[12,1.5],[10,.5],[8,1],[7,1],[8,1],[7,.5],[5,.5],[3,2],[5,1],[3,1],[1,2],[0,4]], Hr=[0,-4,0,3,-4,-4,1,0];
const scenes={
 day(){ const u=.25,T=7*u; let t=.3; const groove=(roots,t,lv)=>roots.forEach((r,b)=>{ const x=t+b*T, h=()=>rnd(0,.01);
     strum(r-12,x,.36);kith(r-12,x+2*u+h(),.22,.5);strum(r-12,x+3*u+h(),.24);kith(r-5,x+4*u+h(),.2,.5);strum(r-12,x+5*u+h(),.26);kith(r,x+6*u+h(),.2,.5); kith(r-24,x,.4,1.6);
     if(lv>0){doum(x,.42);tek(x+3*u,.2);tek(x+5*u,.24);if(b%2)tek(x+6*u,.1);} if(lv>1){tek(x+2*u,.08);tek(x+4*u,.09);doum(x+4.0*u,.16);sist(x+3*u,.05);sist(x+5*u,.05);if(b%4===3){tek(x+5.5*u,.14);tek(x+6*u,.18);tek(x+6.5*u,.16);}} });
   groove([0,0,0,0],t,0); halt(-12,t,4*T+1,.022); t+=4*T;
   groove(Ar,t,1); melK(A,t,u,.5); t+=8*T;
   groove(Ar,t,1); tibia(scale(A,u),t,.075,{lp:2900,pan:-.15}); melK(A,t+.02,u,.3); choir([[-5,4*T],[-5,2*T],[-4,T],[-5,T]],t,.05,{v:'m',att:.6,leg:1}); t+=8*T;
   groove(Br,t,2); tibia(scale(B,u),t,.08,{lp:3000,pan:-.15}); choir(scale(B,u),t,.10,{v:'o'}); t+=8*T;
   groove(Ar,t,2); choir(scale(A,u),t,.13,{v:'a',pan:.05}); choir(scale(A,u),t,.07,{v:'o',tr:-12}); tibia(scale(A,u),t+.01,.065,{lp:3000,pan:-.2}); melK(A,t,u,.3,12); t+=8*T; strum(-12,t,.4,0,1.6);doum(t,.5);kith(-24,t,.4,2); return t+3; },
 tag2(){ const u=.29,T=7*u; let t=.3; const bed=(roots,t,dr)=>roots.forEach((r,b)=>{ const x=t+b*T; kith(r-24,x,.36,1.8);kith(r-12,x+rnd(0,.01),.3,1);kith(r-5,x+3*u,.22,.8);kith(r,x+5*u+rnd(0,.01),.2,.8); if(dr){doum(x,.28);tek(x+3*u,.08);tek(x+5*u,.1);} });
   halt(-12,t,34*T,.02); bed([0,0],t,0); t+=2*T; bed(Br,t,0); melK(B,t,u,.48); t+=8*T; bed(Ar,t,1); tibia(scale(A,u),t,.075,{lp:2600,send:.9}); choir([[-5,8*T]],t,.035,{v:'m',att:1,leg:1}); t+=8*T;
   bed(Br,t,1); melK(B,t,u,.4); tibia(scale(B,u),t+.02,.05,{lp:2300,send:1}); t+=8*T; bed(Ar,t,0); melK(A,t,u,.45); choir([[-5,4*T],[-5,4*T]],t,.03,{v:'m',att:1,leg:1}); t+=8*T; strum(-12,t,.3,0,1.8); return t+3.5; },
 night(){ let t=.3; choir([[0,9],[-2,4.5],[0,7]],t,.045,{v:'m',att:1.2,leg:1}); choir([[7,9],[5,4.5],[7,7]],t+.4,.02,{v:'m',att:1.4,leg:1,tr:-12}); [[-12,.2],[-5,.9],[0,1.6],[7,2.7],[5,3.7],[3,4.2],[5,4.7],[-12,6.2],[-5,6.9],[-14,9.2],[-7,9.9],[-2,10.6],[5,11.6],[3,12.4],[1,12.9],[0,13.9],[-12,14.1],[-5,14.8],[0,16],[12,17.6]].forEach(([n,d])=>kith(n,t+d,.36,2,.9)); tibia([[7,1.6],[8,.4],[7,.4],[5,.8],[3,.4],[5,1.6]],t+4.9,.035,{lp:1900,send:1.2}); return 24; },
 fest(){ const b=.6; let t=.3; cornu([[0,b*1.5],[0,b*.5],[7,b*2],[7,b*.5],[7,b*.5],[12,b*3]],t,.085,{pan:-.2}); cornu([[-5,b*4],[0,b*4]],t,.055,{pan:.2}); for(let k=0;k<8;k++)tymp(t+7*b+k*b/8,.12+k*.045); t+=8*b;
   for(let r=0;r<2;r++){ Hr.forEach((n,k)=>{const x=t+k*4*b; doum(x,.6);doum(x+1.5*b,.28);doum(x+2*b,.48);tek(x+b,.26);tek(x+3*b,.28);tek(x+3.5*b,.18);if(r)tek(x+2.5*b,.14); cymb(x+(k%2?2*b:0),r?.09:.05); [0,1,2,3].forEach(q=>{strum(n-12,x+q*b,q%2?.24:.36);kith(n-5,x+q*b+b/2,.17,.4);}); kith(n-24,x,.42,1.2); });
     const m=scale(H,b); choir(m,t,.14,{v:r?'a':'o'}); choir(m,t,.075,{v:'o',tr:-12}); if(r){tibia(m,t,.075,{pan:-.2});cornu(scale(H,b),t,.05,{pan:.2});} else melK(H,t,b,.34,12); t+=32*b; }
   doum(t,.6);cymb(t,.12);choir([[0,2.2]],t,.12,{v:'a'});cornu([[0,2],],t,.07);strum(-12,t,.4,0,1.5); return t+4.5; },
 raid(){ const u=.2,T=5*u; let t=.3; halt(-24,t,20*T,.028); for(let k=0;k<20;k++){const x=t+k*T,full=k>=4; doum(x,.62);doum(x+3*u,.46);tek(x+2*u,.15);tek(x+4*u,.24);if(full)doum(x+1.5*u,.22);if(k%4===3){doum(x+3.5*u,.4);doum(x+4*u,.45);doum(x+4.5*u,.5);} const r=k%4===2?1:0; [0,1,2,3,4].forEach(i=>kith(r-24+(i===3?12:0),x+i*u,i%3===0?.42:.24,.35,.25));strum(r-12,x+3*u,.26,0,.3);}
   cornu([[0,3*u],[0,2*u],[7,2*T],[null,T]],t,.1); const m=scale([[0,5],[3,3],[1,2],[0,10],[7,5],[8,3],[7,2],[5,3],[3,2],[1,5]],u);
   for(const s of[4,12]){ choir(m,t+s*T,.13,{v:'a'});choir(m,t+s*T,.09,{v:'o',tr:-12}); } cornu(m,t+12*T,.07,{pan:.2}); t+=20*T; doum(t,.7);choir([[0,1.2]],t,.14,{v:'a'});strum(-24,t,.4,0,1.2); return t+3.2; } };
