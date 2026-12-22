/* TERRA · trade.js */
// ---- Handel ----
// Ein besetztes Handelskontor verbindet die Stadt mit dem Reich. Je Ware kann man Ausfuhr oder Einfuhr wählen:
//  Ausfuhr: alle 10 Ticks werden Überschüsse aus Betrieben/Lagern verkauft (Denare).
//  Einfuhr: Märkte, denen die Ware fehlt, werden aufgefüllt (kostet Denare, etwas teurer als der Verkaufspreis).
// Jedes weitere Kontor erhöht die Menge je Runde.
const TRADE_GOODS={
  cer:{n:'Keramik',g:'🏺',p:25}, oil:{n:'Öl',g:'🫒',p:35}, wine:{n:'Wein',g:'🍷',p:45}, cloth:{n:'Stoff',g:'🧵',p:40}, furn:{n:'Möbel',g:'🪑',p:50},
  weapon:{n:'Waffen',g:'🗡',p:60,noImp:true}, iron:{n:'Eisen',g:'⛓',p:30,noImp:true}, wood:{n:'Holz',g:'🪵',p:12,noImp:true}, marble:{n:'Marmor',g:'🪨',p:40,noImp:true},
  fish:{n:'Fisch',g:'🐟',p:15}, fruit:{n:'Obst',g:'🍎',p:15}, veg:{n:'Gemüse',g:'🥬',p:12}, meat:{n:'Fleisch',g:'🍖',p:22},
};
const TRADESTATE={ mode:{}, year:{exp:0,imp:0}, last:{exp:0,imp:0} };
function tradeposts(){ let n=0; for(const r of grid) for(const t of r) if(t.type==='tradepost'&&t.staffed) n++; return n; }
function tickTrade(){
  if(tickCount%YEAR_TICKS===0){ TRADESTATE.last={...TRADESTATE.year}; TRADESTATE.year={exp:0,imp:0}; }
  if(tickCount%10) return;
  const n=tradeposts(); if(!n) return;
  const cap=2+n*2;                                             // Einheiten je Ware und Runde
  for(const k in TRADESTATE.mode){ const m=TRADESTATE.mode[k], G=TRADE_GOODS[k]; if(!G||!m) continue;
    if(m==='exp'){ let left=cap;
      for(const r of grid) for(const t of r){ if(left<=0) break; if(t.type==='market'||t.type==='house') continue;
        const keep = t.type==='warehouse' ? 2 : 0;             // Lager behalten eine kleine Reserve für Baustellen
        while(left>0 && (t[k]||0)>keep){ t[k]--; left--; money+=G.p; TRADESTATE.year.exp+=G.p; if(typeof statInc==='function') statInc(G.p); } }
    } else if(m==='imp' && !G.noImp){ let left=cap; const price=Math.round(G.p*1.3);
      for(const r of grid) for(const t of r){ if(left<=0||money<price) break; if(t.type!=='market'||!t.staffed) continue;
        while(left>0 && (t[k]||0)<4 && money>=price){ t[k]=(t[k]||0)+1; left--; money-=price; TRADESTATE.year.imp+=price; if(typeof statExp==='function') statExp(price); } } }
  }
}
// ---- Handelskontor zeichnen: Säulenhalle mit Waage, Kisten, Amphoren, Händler und wartendem Ochsenkarren ----
function drawTradepost(gx,gy,baseLift){
  const { s, P, box } = _mk(gx, gy, baseLift), W='#d8c8a2';
  _groundShadow(gx, gy, baseLift, 0.44);
  const c=isoCorners(gx,gy,baseLift,0), ctr={x:c.bx,y:c.by}; statuePlaza(c,ctr,s);
  box(0.12,0.12,0.6,0.88,0,20,W);                                                    // Kontorhaus
  const rA=P(0.36,0.06,28), rB=P(0.36,0.94,28);                                     // Satteldach, First entlang v
  ctx.fillStyle='#8f4526'; poly([P(0.08,0.06,19),P(0.08,0.94,19),rB,rA]);
  ctx.fillStyle=shade(W,-0.12); poly([P(0.12,0.88,20),P(0.6,0.88,20),P(0.36,0.88,28)]);
  ctx.fillStyle='#b8643c'; poly([P(0.64,0.06,19),P(0.64,0.94,19),rB,rA]);
  ctx.strokeStyle='rgba(70,28,12,.35)'; ctx.lineWidth=Math.max(0.8,0.6*s);
  for(let i=1;i<10;i++){ const a=lerp(P(0.64,0.06,19),P(0.64,0.94,19),i/10), b=lerp(rA,rB,i/10); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); }
  for(let i=0;i<3;i++){ const d=P(0.6,0.25+i*0.25,0); ctx.fillStyle='#2e2418'; ctx.fillRect(d.x-1.6*s,d.y-11*s,3.2*s,11*s); }   // Bogentüren
  for(const v of [0.18,0.42,0.66,0.88]){ const q=P(0.68,v,0); ctx.fillStyle='#efe7d4'; ctx.fillRect(q.x-0.9*s,q.y-16*s,1.8*s,16*s); }   // Vorhalle-Säulen
  ctx.fillStyle='#e8dcc0'; poly([P(0.62,0.1,16),P(0.78,0.1,16),P(0.78,0.94,16),P(0.62,0.94,16)]);
  // Waage
  const w=P(0.84,0.55,0); ctx.strokeStyle='#6b4a2a'; ctx.lineWidth=Math.max(1,0.8*s); ctx.beginPath(); ctx.moveTo(w.x,w.y); ctx.lineTo(w.x,w.y-9*s); ctx.moveTo(w.x-4*s,w.y-8*s+Math.sin(animT*1.5)*0.6*s); ctx.lineTo(w.x+4*s,w.y-8*s-Math.sin(animT*1.5)*0.6*s); ctx.stroke();
  ctx.fillStyle='#c9a227'; for(const sx of [-4,4]){ ctx.beginPath(); ctx.ellipse(w.x+sx*s,w.y-6*s+(sx<0?1:-1)*Math.sin(animT*1.5)*0.6*s,1.6*s,0.6*s,0,0,7); ctx.fill(); }
  if(typeof propCrate==='function'){ const q=P(0.82,0.25,0); propCrate(q.x,q.y,s); propCrate(q.x+3*s,q.y+1.5*s,s); }
  if(typeof potShape==='function'){ for(let i=0;i<3;i++){ const q=P(0.86+i*0.03,0.78+i*0.04,0); potShape(q.x,q.y,'#b0683e','amph',s,0.7); } }
  if(grid[gy][gx].staffed && typeof drawWorker==='function'){ const q=P(0.9,0.45,0); drawWorker(q.x,q.y,s,gx+gy,'#4a78b0','stand',true); }
  return { cx:c.cx, topY:P(0.36,0.5,25).y };
}
// ---- Fenster ----
let _tradeOpen=false;
function renderTrade(){
  if(!_tradeOpen) return;
  let box=document.getElementById('tradeBox');
  if(!box){ box=document.createElement('div'); box.id='tradeBox';
    box.style.cssText='position:absolute;left:10px;right:10px;top:calc(70px + env(safe-area-inset-top));z-index:30;background:linear-gradient(180deg,var(--panel-2),var(--panel));border:2px solid var(--panel-line);border-radius:14px;padding:14px 14px 10px;box-shadow:0 10px 30px rgba(0,0,0,.5);max-height:74vh;overflow:auto;';
    box.addEventListener('click',e=>{ const d=e.target.dataset||{}; if(d.close) toggleTrade(false); else if(d.k){ TRADESTATE.mode[d.k]=(TRADESTATE.mode[d.k]===d.m)?'':d.m; renderTrade(); } });
    (document.getElementById('app')||document.body).appendChild(box); }
  const n=tradeposts();
  let h='<div style="display:flex;align-items:center;justify-content:space-between"><div style="font-family:Cinzel,serif;color:var(--gold);font-size:17px;letter-spacing:1px">⚖️ Handel</div><button data-close="1" style="background:none;border:0;color:var(--paper);font-size:20px">✕</button></div>';
  h+='<div style="font-size:12.5px;opacity:.85;margin:6px 0 10px">'+(n?n+' Handelskontor'+(n>1?'e':'')+' aktiv · je Runde bis zu '+(2+n*2)+' Einheiten pro Ware':'<b style="color:#d08a3a">Kein besetztes Handelskontor</b> – bau eins (Güter-Menü), dann läuft der Handel.')+
     '<br>Dieses Jahr: Ausfuhr <b style="color:#7fb05a">+'+TRADESTATE.year.exp+'</b> · Einfuhr <b style="color:#d08a3a">−'+TRADESTATE.year.imp+'</b> ⊚</div>';
  const btn=(k,m,label,on,dis)=>'<button data-k="'+k+'" data-m="'+m+'" '+(dis?'disabled':'')+' style="min-width:64px;background:'+(on?'var(--gold)':'#2a2016')+';color:'+(on?'#241b11':'var(--paper)')+';border:1px solid var(--panel-line);border-radius:8px;font-size:11.5px;padding:4px 6px;opacity:'+(dis?0.35:1)+'">'+label+'</button>';
  for(const k in TRADE_GOODS){ const G=TRADE_GOODS[k], m=TRADESTATE.mode[k]||'';
    h+='<div style="display:flex;align-items:center;gap:6px;background:#1c150d;border:1px solid var(--panel-line);border-radius:10px;padding:6px 9px;margin-bottom:6px">'+
       '<div style="flex:1">'+G.g+' '+G.n+'<div style="font-size:11px;opacity:.65">Verkauf '+G.p+' · Kauf '+(G.noImp?'–':Math.round(G.p*1.3))+'</div></div>'+
       btn(k,'exp','Ausfuhr',m==='exp')+btn(k,'imp','Einfuhr',m==='imp',G.noImp)+'</div>'; }
  box.innerHTML=h; box.style.display='block';
}
function toggleTrade(on){ _tradeOpen=(on===undefined)?!_tradeOpen:on; if(_tradeOpen) renderTrade(); else { const b=document.getElementById('tradeBox'); if(b) b.style.display='none'; } }
function _installTradeButton(){
  const host=document.getElementById('sys'); if(!host||document.getElementById('bTrade')) return;
  const b=document.createElement('button'); b.id='bTrade'; b.title='Handel'; b.textContent='⚖️';
  b.addEventListener('click',()=>toggleTrade());
  const after=document.getElementById('bGods')||document.getElementById('bGoals'); host.insertBefore(b,after?after.nextSibling:host.firstChild);
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',_installTradeButton); else setTimeout(_installTradeButton,5);
