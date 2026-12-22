/* TERRA · gods.js */
// ---- Götterlaune & Feste ----
// Jeder der sechs Götter hat eine Gunst (0–100). Sie strebt einem Zielwert zu, der von der Zahl SEINER Tempel
// im Verhältnis zur Einwohnerzahl abhängt (≈ 1 Tempel je 600 Einwohner). Feste heben die Gunst sofort.
// Sehr zufriedene Götter schicken Segen, erzürnte schicken Unheil – jeweils passend zum Gott.
const DEITIES={
  jupiter:{n:'Jupiter', g:'⚡', bless:'Jupiter schenkt der Staatskasse 500 Denare',            wrath:'Jupiters Zorn: ein Blitz schlägt in die Stadt'},
  juno:   {n:'Juno',    g:'🦚', bless:'Juno segnet die Familien: die Häuser füllen sich',     wrath:'Junos Zorn: Familien verlassen die Stadt'},
  minerva:{n:'Minerva', g:'🦉', bless:'Minerva beflügelt die Werkstätten: volle Lager',       wrath:'Minervas Zorn: Feuer in einer Werkstatt'},
  mars:   {n:'Mars',    g:'⚔️', bless:'Mars stärkt die Legion: Barbaren meiden die Stadt',     wrath:'Mars\u2019 Zorn: Barbaren wittern Schwäche'},
  venus:  {n:'Venus',   g:'🌹', bless:'Venus verzaubert die Stadt: alle Bürger sind bester Laune', wrath:'Venus\u2019 Zorn: Missmut in den Wohnvierteln'},
  neptune:{n:'Neptun',  g:'🔱', bless:'Neptun füllt die Netze: reicher Fang',                 wrath:'Neptuns Zorn: Sturm auf See, der Fang ist verloren'},
};
const GODSTATE={ fav:{jupiter:50,juno:50,minerva:50,mars:50,venus:50,neptune:50}, fest:null, marsShield:0, grace:240 };
const FESTS=[ {n:'Kleines Opfer', cost:200, gain:15, dur:20}, {n:'Großes Fest', cost:600, gain:35, dur:40}, {n:'Prunkvolle Spiele', cost:1500, gain:60, dur:60} ];
function godTemples(k){ let n=0; for(const r of grid) for(const t of r) if(t.type==='temple_'+k) n++; return n; }
function godTarget(k){
  if(pop<120) return 55;                                         // kleine Siedlung: Götter sind nachsichtig
  const need=Math.max(1,pop/600), n=godTemples(k);
  return n===0 ? (pop<600?35:14) : Math.max(10,Math.min(95,30+45*n/need));
}
function godMood(v){ return v<20?'erzürnt':v<40?'unzufrieden':v<65?'gleichgültig':v<85?'zufrieden':'begeistert'; }
function tickGods(){
  if(tickCount%5) return;
  for(const k in DEITIES){ const t=godTarget(k), f=GODSTATE.fav[k]; GODSTATE.fav[k]=f+Math.sign(t-f)*Math.min(Math.abs(t-f),1.2); }
  if(GODSTATE.fest){ GODSTATE.fest.left-=5; if(GODSTATE.fest.left<=0) GODSTATE.fest=null; }
  if(GODSTATE.marsShield>0) GODSTATE.marsShield-=5;
  if(GODSTATE.grace>0){ GODSTATE.grace-=5; return; }                // Schonfrist nach Spielstart/Laden
  if(tickCount%60!==0) return;
  for(const k in DEITIES){ const f=GODSTATE.fav[k];
    if(f<20 && Math.random()<0.5){ godWrath(k); break; }
    if(f>85 && Math.random()<0.4){ godBless(k); break; } }
}
function _houses(){ const a=[]; for(const r of grid) for(const t of r) if(t.type==='house') a.push(t); return a; }
function godBless(k){
  const g=DEITIES[k]; if(typeof flash==='function') flash(g.g+' '+g.bless);
  if(typeof sfxFanfare==='function') sfxFanfare();
  if(k==='jupiter') money+=500;
  else if(k==='juno'){ for(const h of _houses()) h.res=Math.min(houseCap(h),h.res+2); }
  else if(k==='minerva'){ for(const r of grid) for(const t of r) for(const key of ['cer','oil','wine','cloth','furn','weapon']) if(t[key]!=null&&BUILD[t.type]&&BUILD[t.type].jobs) t[key]=Math.min(8,(t[key]||0)+2); }
  else if(k==='mars') GODSTATE.marsShield=240;
  else if(k==='venus'){ for(const h of _houses()) { h.entertain=SERVICE_LIFE; } }
  else if(k==='neptune'){ for(const r of grid) for(const t of r) if(t.type==='fisher') t.fish=Math.min(8,(t.fish||0)+4); }
  GODSTATE.fav[k]-=15;
}
function godWrath(k){
  const g=DEITIES[k]; if(typeof flash==='function') flash(g.g+' '+g.wrath);
  if(k==='jupiter'){ const b=[]; for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++) if(riskable(grid[y][x].type)) b.push([x,y]);
    if(b.length){ const [x,y]=b[(Math.random()*b.length)|0]; ENV.flash=1; ENV.bolt={c:{gx:x+0.5,gy:y+0.5,r:1},ox:0,oy:0,seed:Math.random()*1000,t:0}; if(typeof sfxThunder==='function') sfxThunder(0.2,0.9); startFire(grid[y][x]); } }
  else if(k==='juno'){ for(const h of _houses()) if(Math.random()<0.4) h.res=Math.max(0,h.res-2); }
  else if(k==='minerva'){ const b=[]; for(const r of grid) for(const t of r) if(/pottery|workshop|smithy|weavery|oilpress|winery/.test(t.type)) b.push(t); if(b.length) startFire(b[(Math.random()*b.length)|0]); }
  else if(k==='mars'){ if(typeof startRaid==='function') startRaid(true); }
  else if(k==='venus'){ for(const h of _houses()) { h.entertain=0; h.dg=Math.max(h.dg||0,DOWNGRADE_GRACE-6); } }
  else if(k==='neptune'){ for(const r of grid) for(const t of r) if(t.type==='fisher') t.fish=0; }
  GODSTATE.fav[k]=Math.min(100,GODSTATE.fav[k]+12);                 // der Zorn ist verraucht
}
function holdFestival(k,i){
  const F=FESTS[i]; if(money<F.cost){ if(typeof flash==='function') flash('Nicht genug Denare für '+F.n); return; }
  money-=F.cost; GODSTATE.fav[k]=Math.min(100,GODSTATE.fav[k]+F.gain); GODSTATE.fest={god:k,left:F.dur,size:i};
  for(const h of _houses()) h.entertain=SERVICE_LIFE;                // Feiertag: alle sind gut gelaunt
  if(typeof flash==='function') flash('🎉 '+F.n+' zu Ehren von '+DEITIES[k].n+'!');
  if(typeof sfxFanfare==='function') sfxFanfare();
  if(typeof updateHUD==='function') updateHUD(); renderGods();
}
// ---- Festschmuck an den Tempeln des gefeierten Gottes (Girlanden, Wimpel, tanzende Menge) ----
function drawFestival(gx,gy){
  const F=GODSTATE.fest; if(!F||grid[gy][gx].type!=='temple_'+F.god) return;
  const s=cam.scale, L=templeFace(gx,gy)==='sw';                                             // Schmuck immer auf der Eingangsseite
  const p=L?project(gx+0.5,gy+1.25):project(gx+1.25,gy+0.5), q=L?project(gx,gy+1):project(gx+1,gy+1), r=L?project(gx+1,gy+1):project(gx+1,gy);
  const COL=['#c8423a','#e0b23a','#4a78b0','#5a9a3a','#f2efe6'];
  ctx.strokeStyle='rgba(60,40,20,.6)'; ctx.lineWidth=Math.max(0.6,0.4*s);                      // Wimpelkette quer vor der Front
  ctx.beginPath(); ctx.moveTo(q.x,q.y-26*s); ctx.quadraticCurveTo((q.x+r.x)/2,(q.y+r.y)/2-18*s,r.x,r.y-26*s); ctx.stroke();
  for(let i=1;i<10;i++){ const u=i/10, x=q.x+(r.x-q.x)*u, y=q.y+(r.y-q.y)*u-26*s+Math.sin(u*Math.PI)*8*s;
    ctx.fillStyle=COL[i%COL.length]; ctx.beginPath(); ctx.moveTo(x-1.4*s,y); ctx.lineTo(x+1.4*s,y); ctx.lineTo(x+Math.sin(animT*3+i)*0.5*s,y+3.2*s); ctx.closePath(); ctx.fill(); }
  const n=4+F.size*3;                                                                        // Feiernde
  if(typeof drawWorker==='function'){ const keep=_workKind; _workKind='always';
    for(let i=0;i<n;i++){ const a=i/n*Math.PI*2+animT*0.6, x=p.x+Math.cos(a)*(6+F.size*2)*s, y=p.y+Math.sin(a)*3*s+Math.abs(Math.sin(animT*6+i))*-1.2*s;
      drawWorker(x,y,s,gx*5+i,COL[i%COL.length],'stand',i%3===0); }
    _workKind=keep; }
  for(let i=0;i<14;i++){ const tt=(animT*0.4+i/14)%1, x=p.x+Math.sin(i*2.3+animT)*14*s, y=p.y-34*s+tt*30*s;   // Blütenblätter
    ctx.fillStyle=COL[i%COL.length]; ctx.globalAlpha=1-tt; ctx.beginPath(); ctx.ellipse(x,y,0.8*s,0.5*s,tt*6,0,7); ctx.fill(); }
  ctx.globalAlpha=1;
}
// ---- Fenster ----
let _godsOpen=false;
function renderGods(){
  if(!_godsOpen) return;
  let box=document.getElementById('godsBox');
  if(!box){ box=document.createElement('div'); box.id='godsBox';
    box.style.cssText='position:absolute;left:10px;right:10px;top:calc(70px + env(safe-area-inset-top));z-index:30;background:linear-gradient(180deg,var(--panel-2),var(--panel));border:2px solid var(--panel-line);border-radius:14px;padding:14px 14px 10px;box-shadow:0 10px 30px rgba(0,0,0,.5);max-height:74vh;overflow:auto;';
    box.addEventListener('click',e=>{ const d=e.target.dataset||{}; if(d.close) toggleGods(false); else if(d.god) holdFestival(d.god,+d.f); });
    (document.getElementById('app')||document.body).appendChild(box); }
  let h='<div style="display:flex;align-items:center;justify-content:space-between"><div style="font-family:Cinzel,serif;color:var(--gold);font-size:17px;letter-spacing:1px">🏛 Götter</div><button data-close="1" style="background:none;border:0;color:var(--paper);font-size:20px">✕</button></div>';
  h+='<div style="font-size:12.5px;opacity:.8;margin:6px 0 10px">Etwa ein Tempel je 600 Einwohner hält einen Gott zufrieden. Feste heben die Gunst sofort.'+(GODSTATE.fest?' <b style="color:var(--gold)">Gerade: Fest für '+DEITIES[GODSTATE.fest.god].n+'</b>':'')+'</div>';
  for(const k in DEITIES){ const g=DEITIES[k], f=Math.round(GODSTATE.fav[k]), col=f<20?'#c0533a':f<40?'#d08a3a':f<65?'#b8a878':f<85?'#7fb05a':'#e0c040';
    h+='<div style="background:#1c150d;border:1px solid var(--panel-line);border-radius:10px;padding:9px 11px;margin-bottom:8px">'+
      '<div style="display:flex;justify-content:space-between"><b>'+g.g+' '+g.n+'</b><span style="font-size:12.5px;color:'+col+'">'+godMood(f)+' · '+godTemples(k)+' Tempel</span></div>'+
      '<div style="height:6px;background:#2a2016;border-radius:4px;overflow:hidden;margin:6px 0"><div style="height:100%;width:'+f+'%;background:'+col+'"></div></div>'+
      '<div style="display:flex;gap:6px;flex-wrap:wrap">'+FESTS.map((F,i)=>'<button data-god="'+k+'" data-f="'+i+'" style="flex:1;min-width:88px;background:#2a2016;border:1px solid var(--panel-line);border-radius:8px;color:var(--paper);font-size:11.5px;padding:5px 4px">'+F.n+'<br><span style="color:var(--gold)">'+F.cost+' ⊚</span></button>').join('')+'</div></div>'; }
  box.innerHTML=h; box.style.display='block';
}
function toggleGods(on){ _godsOpen=(on===undefined)?!_godsOpen:on; if(_godsOpen) renderGods(); else { const b=document.getElementById('godsBox'); if(b) b.style.display='none'; } }
function _installGodsButton(){
  const host=document.getElementById('sys'); if(!host||document.getElementById('bGods')) return;
  const b=document.createElement('button'); b.id='bGods'; b.title='Götter & Feste'; b.textContent='🙏';
  b.addEventListener('click',()=>toggleGods());
  const after=document.getElementById('bGoals'); host.insertBefore(b,after?after.nextSibling:host.firstChild);
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',_installGodsButton); else setTimeout(_installGodsButton,0);
