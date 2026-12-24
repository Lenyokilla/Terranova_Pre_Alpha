/* TERRA · raids.js */
// ---- Barbarenüberfälle ----
// Ab etwa 600 Einwohnern ziehen alle 2–4 Jahre Barbarenhorden heran (Warnung vorab, Kriegshorn).
// Sie marschieren über freies Land auf die Wohnviertel zu – Mauern, Türme und Gebäude blockieren den Weg,
// geschlossene Mauern werden belagert und irgendwann durchbrochen. Am Ziel plündern sie Denare und legen Feuer.
// Abwehr: besetzte Wachtürme schießen Pfeile (Reichweite 4), Kohorten rücken selbständig aus und kämpfen.
const RAID_POP=600;
const RAIDSTATE={ next:0, warned:false, bands:[], fx:[] };
let _raidFrac=0;
function _edgeSpawn(){
  for(let tries=0;tries<200;tries++){ const side=(Math.random()*4)|0, r=(Math.random()*GRID)|0;
    const x=side===0?0:side===1?GRID-1:r, y=side===2?0:side===3?GRID-1:r;
    if(milWalkable(x,y)) return {x,y,side}; }
  return null;
}
const _SIDE=['Westen','Osten','Norden','Süden'];
function _cityTarget(){                                          // freies Feld neben dem Wohnhaus-Schwerpunkt
  let sx=0,sy=0,n=0; for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++) if(grid[y][x].type==='house'){ sx+=x; sy+=y; n++; }
  if(!n) return null; const cx=Math.round(sx/n), cy=Math.round(sy/n);
  let best=null,bd=1e9;
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ if(!milWalkable(x,y)) continue;
    if(!neighbors(x,y).some(([a,b])=>inBounds(a,b)&&grid[b][a].type==='house')) continue;
    const d=Math.abs(x-cx)+Math.abs(y-cy); if(d<bd){ bd=d; best=[x,y]; } }
  return best;
}
function _pathToCity(b){
  const t=_cityTarget(); if(!t) return null;
  let p=findLandPath(b.x,b.y,t[0],t[1]); if(p) return {p,siege:false};
  // eingemauert: nächstes erreichbares Feld an einer Mauer/einem Tor/Turm suchen und belagern
  const q=[[b.x,b.y]], prev={}, seen=new Set([b.x+','+b.y]); prev[b.x+','+b.y]=null;
  while(q.length){ const [x,y]=q.shift();
    if(neighbors(x,y).some(([a,c])=>inBounds(a,c)&&MIL_BUILDING[grid[c][a].type]&&grid[c][a].type!=='barracks')){
      const path=[]; let cur=[x,y]; while(cur){ path.unshift(cur); cur=prev[cur[0]+','+cur[1]]; } return {p:path,siege:true}; }
    for(const [nx,ny] of neighbors(x,y)){ if(!milWalkable(nx,ny)) continue; const k=nx+','+ny; if(seen.has(k)) continue; seen.add(k); prev[k]=[x,y]; q.push([nx,ny]); } }
  return null;
}
function startRaid(forced){
  if(GODSTATE&&GODSTATE.marsShield>0&&!forced){ if(typeof flash==='function') flash('⚔️ Mars schützt die Stadt – die Barbaren drehen ab'); return; }
  const sp=_edgeSpawn(); if(!sp) return;
  const n=Math.min(24,5+Math.floor(pop/300));
  const b={x:sp.x,y:sp.y,home:[sp.x,sp.y],n,n0:n,state:'march',path:null,pi:0,dx:0,dy:0,prog:0,tx:null,ty:null,timer:0,siegeT:0,ph:Math.random()*6};
  const r=_pathToCity(b); if(!r){ return; }
  b.path=r.p; b.siege=r.siege;
  RAIDSTATE.bands.push(b);
  if(typeof flash==='function') flash('⚔️ Barbaren greifen an! Eine Horde von '+n+' Kriegern kommt aus dem '+_SIDE[sp.side]);
  if(typeof sfxHorn==='function') sfxHorn();
}
function _step(b){
  if(b.tx!=null){ b.x=b.tx; b.y=b.ty; b.tx=b.ty=null; }
  b.dx=0; b.dy=0;
  if(!b.path||b.pi>=b.path.length-1) return false;
  const [nx,ny]=b.path[b.pi+1];
  if(!milWalkable(nx,ny)){ b.path=null; return false; }          // Weg verbaut -> neu planen
  b.dx=nx-b.x; b.dy=ny-b.y; b.tx=nx; b.ty=ny; b.prog=0; b.pi++; return true;
}
function tickRaids(){
  const rule=raidRule();
  // Planung & Vorwarnung
  if(rule&&pop>=rule.pop){
    if(!RAIDSTATE.next) RAIDSTATE.next=tickCount+Math.round(YEAR_TICKS*(rule.first[0]+Math.random()*rule.first[1]));
    if(!RAIDSTATE.bands.length && !RAIDSTATE.warned && tickCount>=RAIDSTATE.next-24){ RAIDSTATE.warned=true;
      if(typeof flash==='function') flash('🔥 Späher melden: Barbaren sammeln sich an der Grenze!'); if(typeof sfxHorn==='function') sfxHorn(); }
    if(!RAIDSTATE.bands.length && tickCount>=RAIDSTATE.next){ startRaid(false); RAIDSTATE.warned=false; RAIDSTATE.next=tickCount+Math.round(YEAR_TICKS*(rule.every[0]+Math.random()*rule.every[1])); }
  }
  RAIDSTATE.fx=RAIDSTATE.fx.filter(f=>(f.t+=1)<2);
  for(let i=RAIDSTATE.bands.length-1;i>=0;i--){ const b=RAIDSTATE.bands[i];
    // --- Abwehr: Türme schießen, Kohorten kämpfen ---
    const bx=b.tx!=null?b.tx:b.x, by=b.ty!=null?b.ty:b.y;
    for(let y=Math.max(0,by-4);y<=Math.min(GRID-1,by+4);y++)for(let x=Math.max(0,bx-4);x<=Math.min(GRID-1,bx+4);x++){
      const t=grid[y][x]; if(t.type==='tower'&&t.staffed&&b.n>0&&Math.random()<0.45){ b.n--; RAIDSTATE.fx.push({k:'arrow',fx:x,fy:y,tx:bx,ty:by,t:0}); } }
    for(const u of (typeof units!=='undefined'?units:[])){
      const d=Math.hypot(u.x-bx,u.y-by);
      if(d<=1.6 && b.n>0){ const kills=1+(Math.random()<0.5?1:0); b.n=Math.max(0,b.n-kills); RAIDSTATE.fx.push({k:'clash',x:(u.x+bx)/2,y:(u.y+by)/2,t:0});
        if(Math.random()<0.28){ u.n--; } }
      else if(d<=8 && !u.path && tickCount%3===0 && typeof commandUnit==='function'){ const tg=milSnapTarget(bx,by); if(tg) commandUnit(u,tg[0],tg[1]); } }
    if(typeof units!=='undefined') for(let k=units.length-1;k>=0;k--) if(units[k].n<=0){ if(typeof flash==='function') flash('⚔️ Eine Kohorte ist gefallen'); if(selectedUnit===units[k]) selectedUnit=null; units.splice(k,1); }
    if(b.n<=0){ RAIDSTATE.bands.splice(i,1); const reward=b.n0*40; money+=reward; scenRaidWon();
      if(typeof flash==='function') flash('🏆 Die Barbaren sind geschlagen! Beute: +'+reward+' Denare'); if(typeof sfxFanfare==='function') sfxFanfare(); continue; }
    // --- Bewegung / Angriff ---
    if(b.state==='march'){
      if(!_step(b)){
        if(!b.path){ const r=_pathToCity(b); if(r){ b.path=r.p; b.pi=0; b.siege=r.siege; } else { b.state='flee'; } }
        else { b.state=b.siege?'siege':'attack'; b.timer=16; b.siegeT=0; } }
    } else if(b.state==='siege'){                                 // Mauer bearbeiten, bis sie bricht
      _step(b); b.siegeT++;
      if(b.siegeT>=Math.max(6,18-b.n)){ const w=neighbors(b.x,b.y).find(([a,c])=>inBounds(a,c)&&MIL_BUILDING[grid[c][a].type]&&grid[c][a].type!=='barracks');
        if(w){ razeTile(grid[w[1]][w[0]]); if(typeof flash==='function') flash('⚔️ Die Barbaren haben die Mauer durchbrochen!'); }
        b.state='march'; b.path=null; b.pi=0; }
    } else if(b.state==='attack'){
      _step(b); b.timer--;
      for(const [nx,ny] of neighbors(b.x,b.y).concat([[b.x+1,b.y+1],[b.x-1,b.y-1],[b.x+1,b.y-1],[b.x-1,b.y+1]])){ if(!inBounds(nx,ny)) continue; const t=grid[ny][nx];
        if(riskable(t.type) && !(t.burning>0) && Math.random()<0.12) startFire(t); }
      const loot=Math.min(money,Math.round(b.n*3)); money-=loot;
      if(b.timer<=0){ b.state='flee'; b.path=findLandPath(b.x,b.y,b.home[0],b.home[1])||null; b.pi=0;
        if(typeof flash==='function') flash('⚔️ Die Barbaren ziehen mit ihrer Beute ab'); }
    } else if(b.state==='flee'){
      if(!_step(b)){ RAIDSTATE.bands.splice(i,1); } }
  }
}
// ---- Darstellung ----
function getBands(){ return RAIDSTATE.bands; }
function barbarian(px, gy0, s, dir, seed, fight){
  const ph=animT*7+seed, step=Math.sin(ph)*1.1*s, sw=fight?Math.sin(animT*9+seed):0;
  ctx.fillStyle='rgba(20,14,8,.25)'; ctx.beginPath(); ctx.ellipse(px+0.8*s,gy0,3*s,1.2*s,0,0,7); ctx.fill();
  ctx.strokeStyle='#5a4030'; ctx.lineWidth=Math.max(1,1.1*s);                           // Beine (Hosen)
  ctx.beginPath(); ctx.moveTo(px-0.8*s,gy0-5*s); ctx.lineTo(px-0.8*s+step,gy0); ctx.moveTo(px+0.8*s,gy0-5*s); ctx.lineTo(px+0.8*s-step,gy0); ctx.stroke();
  ctx.fillStyle=['#7a5a3a','#6a6a4a','#5a4a3a'][seed%3]; ctx.beginPath(); ctx.moveTo(px-2.2*s,gy0-4.6*s); ctx.lineTo(px+2.2*s,gy0-4.6*s); ctx.lineTo(px+1.8*s,gy0-10*s); ctx.lineTo(px-1.8*s,gy0-10*s); ctx.closePath(); ctx.fill();   // Kittel
  ctx.fillStyle='#8a6a48'; ctx.beginPath(); ctx.ellipse(px,gy0-10*s,2.6*s,1.4*s,0,0,7); ctx.fill();            // Fellumhang
  ctx.fillStyle='#d0a47c'; ctx.beginPath(); ctx.arc(px,gy0-12.2*s,1.8*s,0,7); ctx.fill();                  // Kopf
  ctx.fillStyle=['#c08a3a','#8a5a2a','#d8b060'][seed%3]; ctx.beginPath(); ctx.arc(px-dir*0.3*s,gy0-12.8*s,1.9*s,Math.PI,0); ctx.fill();   // Haar
  ctx.beginPath(); ctx.moveTo(px+dir*0.4*s,gy0-11.6*s); ctx.lineTo(px+dir*1.8*s,gy0-11.4*s); ctx.lineTo(px+dir*0.8*s,gy0-9.6*s); ctx.fill();          // Bart
  ctx.fillStyle=['#3a5a8a','#8a3a2a','#3a6a3a'][(seed>>2)%3]; ctx.beginPath(); ctx.ellipse(px-dir*2.4*s,gy0-7.6*s,1.4*s,2.6*s,0,0,7); ctx.fill();   // Rundschild
  ctx.fillStyle='#c9a227'; ctx.beginPath(); ctx.arc(px-dir*2.4*s,gy0-7.6*s,0.5*s,0,7); ctx.fill();
  const ax=px+dir*2.2*s, ay=gy0-9*s, a=-1.2+sw*1.1;                                     // Axt
  ctx.strokeStyle='#5a3c22'; ctx.lineWidth=Math.max(0.8,0.7*s); ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(ax+Math.cos(a)*dir*5*s,ay+Math.sin(a)*5*s); ctx.stroke();
  ctx.fillStyle='#9a9a98'; ctx.beginPath(); ctx.arc(ax+Math.cos(a)*dir*5*s,ay+Math.sin(a)*5*s,1.1*s,0,7); ctx.fill();
}
function drawBand(b){
  const s=cam.scale*1.1, gx=b.x+(b.dx||0)*(b.prog||0), gy=b.y+(b.dy||0)*(b.prog||0), dir=(b.dx>0||b.dy<0)?1:-1;
  const form=milFormation(Math.min(b.n,12)), fight=b.state!=='march'&&b.state!=='flee';
  const order=form.map((f,i)=>({f,i,d:f.ox+f.oy})).sort((a,c)=>a.d-c.d);
  for(const o of order){ const td=TERR[grid[Math.floor(gy)]?.[Math.floor(gx)]?.terr]||TERR.grass, p=project(gx+0.5+o.f.ox*1.2,gy+0.5+o.f.oy*1.2);
    barbarian(p.x,p.y-(td.elev||0)*STEP*s,s,dir,(o.i+1)*13+(b.ph*10|0),fight); }
  const c=project(gx+0.5,gy+0.5);                                                   // Feldzeichen: Tierschädel auf Stange
  ctx.strokeStyle='#4a3020'; ctx.lineWidth=Math.max(1,1*s); ctx.beginPath(); ctx.moveTo(c.x+3*s,c.y-4*s); ctx.lineTo(c.x+3*s,c.y-20*s); ctx.stroke();
  ctx.fillStyle='#e8e0c8'; ctx.beginPath(); ctx.ellipse(c.x+3*s,c.y-21*s,1.8*s,1.3*s,0,0,7); ctx.fill();
  if(b.n>12){ ctx.font='700 '+Math.round(10*Math.max(0.8,s*0.7))+'px system-ui'; ctx.fillStyle='#fff'; ctx.strokeStyle='rgba(0,0,0,.6)'; ctx.lineWidth=3; ctx.textAlign='center';
    ctx.strokeText('×'+b.n,c.x,c.y-25*s); ctx.fillText('×'+b.n,c.x,c.y-25*s); }
}
function drawRaidFx(){
  const s=cam.scale, fr=(typeof _raidFrac!=='undefined')?_raidFrac:0.5;
  for(const f of RAIDSTATE.fx){
    if(f.k==='arrow'){ const a=project(f.fx+0.5,f.fy+0.5), b=project(f.tx+0.5,f.ty+0.5), t=Math.min(1,(f.t+fr)/1.2);
      const x=a.x+(b.x-a.x)*t, y=a.y-34*s+(b.y-10*s-(a.y-34*s))*t-Math.sin(t*Math.PI)*20*s, ang=Math.atan2((b.y-a.y),(b.x-a.x));
      ctx.strokeStyle='#3a2a1a'; ctx.lineWidth=Math.max(0.8,0.6*s); ctx.beginPath(); ctx.moveTo(x-Math.cos(ang)*4*s,y-Math.sin(ang)*4*s); ctx.lineTo(x,y); ctx.stroke(); }
    else { const p=project(f.x+0.5,f.y+0.5); ctx.fillStyle='rgba(255,230,160,'+(0.9-f.t*0.4).toFixed(2)+')';
      for(let i=0;i<6;i++){ const an=i/6*Math.PI*2+animT*8; ctx.fillRect(p.x+Math.cos(an)*3*s,p.y-8*s+Math.sin(an)*3*s,1*s,1*s); } }
  }
}
