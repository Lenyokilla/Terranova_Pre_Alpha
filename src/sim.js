/* TERRA · sim.js */
// ---- Simulation ----
function neighbors(x,y){return [[x,y-1],[x+1,y],[x,y+1],[x-1,y]];}
// Brand-/Einsturzgefahr nur für echte Gebäude – Haine, Weinberge, Weiden, Gärten und Gruben können weder brennen noch einstürzen
function riskable(tp){return tp==='house'||tp==='market'||tp==='forum'||tp==='pottery'||tp==='workshop'||tp==='mill'||tp==='farm'||tp==='bakery'||tp==='oilpress'||tp==='winery'||tp==='weavery'||tp==='smithy'||tp==='livestock';}
function roadish(x,y){ const b=grid[y][x].type; return b==='road'||b==='roadblock'||b==='gate'; }   // Träger/Siedler queren Sperren und Tore
function adjRoad(x,y){return neighbors(x,y).find(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].type==='road');}
// Mehrfeld-Gebäude: eine Footprint-Kachel ist "Sklave", wenn sie zu einem Anker
// gehört, aber selbst nicht der Master ist (keine eigene Logik/Job/Unterhalt).
function isSlave(c){ return !!(c.anchor && !c.master); }
// angrenzende Straße für ein Mehrfeld-Gebäude: irgendeine Straße neben IRGENDEINER
// Footprint-Kachel (außerhalb des Footprints selbst).
function footAdjRoad(ax,ay,foot){ const [w,h]=foot;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){ const cx=ax+i, cy=ay+j;
    const r=neighbors(cx,cy).find(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].type==='road'&&!(nx>=ax&&nx<ax+w&&ny>=ay&&ny<ay+h));
    if(r)return r; }
  return null; }
// kürzester Straßenweg vom Quellgebäude zum nächsten Zielgebäude (BFS)
function findPath(sx,sy,destType){
  const starts=neighbors(sx,sy).filter(([x,y])=>inBounds(x,y)&&roadish(x,y));
  if(!starts.length)return null;
  const q=[],prev={},seen=new Set();
  for(const [x,y] of starts){const k=x+','+y;seen.add(k);prev[k]=null;q.push([x,y]);}
  let road=null,dest=null;
  while(q.length){const [x,y]=q.shift();
    const d=neighbors(x,y).find(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].type===destType);
    if(d){road=[x,y];dest=d;break;}
    for(const [nx,ny] of neighbors(x,y)){if(inBounds(nx,ny)&&roadish(nx,ny)){const k=nx+','+ny;
      if(!seen.has(k)){seen.add(k);prev[k]=[x,y];q.push([nx,ny]);}}}
  }
  if(!road)return null;
  const path=[];let cur=road;while(cur){path.unshift(cur);cur=prev[cur[0]+','+cur[1]];}
  return {path,dest};
}
function spawnCarrier(fp,cargo,color){const [sx,sy]=fp.path[0];
  walkers.push({x:sx,y:sy,path:fp.path,pi:0,dest:fp.dest,cargo,color,prog:0,dx:0,dy:0,from:null});}

// ---- Rohstoff-Abbau & Lagerhaus ----
function adjTerr(x,y,terr){ return neighbors(x,y).some(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].terr===terr); }
// angrenzendes Waldfeld mit Holzvorrat (zum Abholzen); null wenn alle erschöpft
function adjWood(x,y){ for(const [nx,ny] of neighbors(x,y)){ if(!inBounds(nx,ny))continue;
  const t=grid[ny][nx]; if(t.terr==='forest'&&(t.wood||0)>0) return t; } return null; }
// Master-Kachel (Bucht 0) eines Lagerhauses, egal welche der 4 Kacheln getroffen wurde
function whMaster(x,y){ const t=grid[y][x]; const a=t.wh; return (a&&inBounds(a[0],a[1]))?grid[a[1]][a[0]]:t; }
function whTiles(ax,ay){ return [[ax,ay],[ax+1,ay],[ax,ay+1],[ax+1,ay+1]]; }

// ---- Fischerei: Boot fährt über Wasser zum Schwarm und zurück ----
function adjWater(x,y){return neighbors(x,y).filter(([nx,ny])=>inBounds(nx,ny)&&grid[ny][nx].terr==='water');}
// BFS über Wasserkacheln vom Ufer der Hütte zum nächsten Fischschwarm.
// Liefert eine Rundreise (Hin- + Rückweg) inkl. kurzem Verweilen am Schwarm.
function findWaterPath(hx,hy){
  const starts=adjWater(hx,hy); if(!starts.length)return null;
  const q=[],prev={},seen=new Set();
  for(const [x,y] of starts){const k=x+','+y;seen.add(k);prev[k]=null;q.push([x,y]);}
  let goal=null;
  while(q.length){const [x,y]=q.shift();
    if(grid[y][x].school){goal=[x,y];break;}
    for(const [nx,ny] of neighbors(x,y)) if(inBounds(nx,ny)&&grid[ny][nx].terr==='water'){const k=nx+','+ny;
      if(!seen.has(k)){seen.add(k);prev[k]=[x,y];q.push([nx,ny]);}}
  }
  if(!goal)return null;
  const out=[];let cur=goal;while(cur){out.unshift(cur);cur=prev[cur[0]+','+cur[1]];}
  const back=out.slice(0,-1).reverse();
  return {path: out.concat([goal,goal], back)};   // am Schwarm kurz verweilen (fischen)
}
function boatArrive(w){ const [hx,hy]=w.home||[]; if(!inBounds(hx,hy))return; const t=grid[hy][hx];
  if(t.type==='fisher') t.fish=Math.min(8,(t.fish||0)+1); }      // Fang im Lager der Hütte
function deliverCargo(w){const [dx,dy]=w.dest;if(!inBounds(dx,dy))return;const t=grid[dy][dx];
  if(w.cargo==='clay'&&t.type==='pottery')t.clay=Math.min(8,(t.clay||0)+1);
  else if(w.cargo==='cer'&&t.type==='market')t.cer=Math.min(8,(t.cer||0)+1);
  else if(w.cargo==='wood'&&t.type==='workshop')t.wood=Math.min(8,(t.wood||0)+1);
  else if(w.cargo==='furn'&&t.type==='market')t.furn=Math.min(8,(t.furn||0)+1);
  else if(w.cargo==='grain'&&t.type==='mill')t.grain=Math.min(8,(t.grain||0)+1);
  else if(w.cargo==='flour'&&t.type==='bakery')t.flour=Math.min(8,(t.flour||0)+1);
  else if(w.cargo==='bread'&&t.type==='market')t.bread=Math.min(8,(t.bread||0)+1);
  else if(w.cargo==='fish'&&t.type==='market')t.fish=Math.min(8,(t.fish||0)+1);
  else if((w.cargo==='fruit'||w.cargo==='veg'||w.cargo==='meat')&&t.type==='market')t[w.cargo]=Math.min(8,(t[w.cargo]||0)+1);
  else if(w.cargo==='olive'&&t.type==='oilpress')t.olive=Math.min(8,(t.olive||0)+1);
  else if(w.cargo==='oil'&&t.type==='market')t.oil=Math.min(8,(t.oil||0)+1);
  else if(w.cargo==='grape'&&t.type==='winery')t.grape=Math.min(8,(t.grape||0)+1);
  else if(w.cargo==='wine'&&t.type==='market')t.wine=Math.min(8,(t.wine||0)+1);
  else if(w.cargo==='wool'&&t.type==='weavery')t.wool=Math.min(8,(t.wool||0)+1);
  else if(w.cargo==='cloth'&&t.type==='market')t.cloth=Math.min(8,(t.cloth||0)+1);
  else if(w.cargo==='iron'&&t.type==='smithy')t.iron=Math.min(8,(t.iron||0)+1);
  else if(w.cargo==='weapon'&&t.type==='market')t.weapon=Math.min(8,(t.weapon||0)+1);
  else if((w.cargo==='wood'||w.cargo==='stone'||w.cargo==='marble')&&t.type==='warehouse'){
    const m=whMaster(dx,dy); m[w.cargo]=Math.min(WH_CAP,(m[w.cargo]||0)+1); }}

// ---- Einwanderung vom Kartenrand ----
function landWalk(x,y){ if(!inBounds(x,y))return false; const t=grid[y][x], b=t.type;
  if(b==='road'||b==='roadblock') return true;                           // Straße/Sperre/Brücke (auch auf Wasser)
  if((TERR[t.terr]||TERR.grass).build===false) return false;             // Wasser/Berg/Fels blockieren
  return b==='empty'||b==='gate';                                        // freies Land oder Stadttor — Gebäude blockieren
}
function houseCap(h){return HOUSE[h.lvl].pop;}
// Vielfalt = Anzahl Sorten mit noch laufendem Vorrat (Timer > 0)
function foodVar(h){ let n=0; if(h.fq) for(const k in h.fq){ if(h.fq[k]>0)n++; } return n; }
function goodsVar(h){ let n=0; if(h.gq) for(const k in h.gq){ if(h.gq[k]>0)n++; } return n; }
function needsResident(t){return t.type==='house'&&t.res<houseCap(t);}  // auch Stufe 0 (Hütte) -> Anschub für Arbeitskräfte
// BFS von begehbaren Randfeldern zum nächsten Haus mit freiem Platz
function findImmigrantPath(){
  const q=[],prev={},seen=new Set();
  const seed=(x,y)=>{ if(landWalk(x,y)){const k=x+','+y; if(!seen.has(k)){seen.add(k);prev[k]=null;q.push([x,y]);}} };
  for(let x=0;x<GRID;x++){ seed(x,0); seed(x,GRID-1); }
  for(let y=0;y<GRID;y++){ seed(0,y); seed(GRID-1,y); }
  while(q.length){const [x,y]=q.shift();
    const h=neighbors(x,y).find(([nx,ny])=>inBounds(nx,ny)&&needsResident(grid[ny][nx]));
    if(h){ const path=[]; let cur=[x,y]; while(cur){path.unshift(cur); cur=prev[cur[0]+','+cur[1]];} return {path,dest:h}; }
    for(const [nx,ny] of neighbors(x,y)) if(landWalk(nx,ny)){const k=nx+','+ny;
      if(!seen.has(k)){seen.add(k);prev[k]=[x,y];q.push([nx,ny]);}}
  }
  return null;
}
function spawnSettler(){ const fp=findImmigrantPath(); if(!fp)return false;
  const [sx,sy]=fp.path[0];
  walkers.push({x:sx,y:sy,path:fp.path,pi:0,dest:fp.dest,kind:'settler',color:'#caa15a',prog:0,dx:0,dy:0,from:null});
  return true; }
// Gesamte freie Wohnkapazität über alle Häuser (auch schon anreisende Siedler abgezogen),
// damit der Zuzug an der tatsächlichen Nachfrage skaliert und die Stadt nicht "überbucht" wird.
function freeHousing(){
  let free=0;
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const h=grid[y][x];
    if(h.type==='house'){ const c=houseCap(h)-h.res; if(c>0) free+=c; } }
  // bereits unterwegs befindliche Siedler zählen als "kommt schon" -> nicht doppelt anlocken
  for(const w of walkers) if(w.kind==='settler') free--;
  return Math.max(0,free);
}
// Zuwanderungs-Schub: bis zu IMMIG_BATCH_MAX Siedler pro Versuch, skaliert an der freien Kapazität.
// Viel leerer Wohnraum -> mehrere Neuankömmlinge gleichzeitig; volle Stadt -> Strom versiegt von selbst.
function spawnSettlerBatch(){
  const free=freeHousing(); if(free<=0)return;
  let n=Math.min(IMMIG_BATCH_MAX, Math.max(1, Math.ceil(free/IMMIG_PER_SETTLER)));
  n=Math.max(1, Math.round(n*SEASON_IMMIG[seasonIndex(tickCount)]*(typeof immigMult==='function'?immigMult():1)));   // Zuzug: Jahreszeit, Steuern, Löhne
  for(let i=0;i<n;i++){ if(!spawnSettler())break; }
}
function settlerArrive(w){ const [hx,hy]=w.dest; if(!inBounds(hx,hy))return; const h=grid[hy][hx];
  if(h.type==='house'&&h.res<houseCap(h)) h.res++; }

// ---- ATTRAKTIVITÄT (Desirability) ----
// Schmuckbauten (Gärten/Skulpturen) verteilen Schönheit radial auf die
// umliegenden Felder; Industrie & Lager ziehen sie ab. Das Feld wird einmal
// pro Tick komplett neu aufgebaut (Schmuck ist statisch -> kein Cache nötig)
// und liegt danach als t.desire auf jeder Kachel bereit (Steuer + Aufstieg).
function stampDesire(cx,cy,base,range){
  for(let dy=-range;dy<=range;dy++)for(let dx=-range;dx<=range;dx++){
    const dist=Math.max(Math.abs(dx),Math.abs(dy)); if(dist>range)continue;
    const x=cx+dx, y=cy+dy; if(!inBounds(x,y))continue;
    grid[y][x].desire += Math.round(base*(range+1-dist)/(range+1));   // 1.0 im Zentrum, fällt linear nach außen ab
  }
}
function computeDesire(){
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++) grid[y][x].desire=0;
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const t=grid[y][x]; if(isSlave(t))continue;
    const d=BUILD[t.type];
    if(d&&d.deco) stampDesire(x,y,d.desire,d.range);                                   // Garten/Skulptur: +Schönheit
    else if(typeof DECO_UGLY!=='undefined' && DECO_UGLY[t.type]!=null) stampDesire(x,y,DECO_UGLY[t.type],UGLY_RANGE);  // Industrie/Lager: -Schönheit
  }
}

let anyHorreum=false;
// Kornspeicher markieren die Häuser in Reichweite (h.granary) – dort hält die Nahrung doppelt so lange
function markGranaries(){
  anyHorreum=false;
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++) grid[y][x].granary=false;
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ if(grid[y][x].type!=='horreum')continue; anyHorreum=true;
    for(let yy=Math.max(0,y-HORREUM_RANGE);yy<=Math.min(GRID-1,y+HORREUM_RANGE);yy++)for(let xx=Math.max(0,x-HORREUM_RANGE);xx<=Math.min(GRID-1,x+HORREUM_RANGE);xx++)
      if(grid[yy][xx].type==='house') grid[yy][xx].granary=true; }
}
// Wetterlage je Jahreszeit würfeln: Sommer kann Dürre bringen, Frühling/Herbst eine Regenzeit
function rollWeatherRegime(){
  const si=seasonIndex(tickCount), r=Math.random(); const old=ENV.regime;
  ENV.regime = si===1 ? (r<REGION.drought?'drought':null) : (si===0||si===2) ? (r<REGION.wet?'wet':null) : null;
  if(ENV.regime==='drought') flash('☀️ Dürre! Kaum Regen – die Ernten fallen kleiner aus'+(anyHorreum?' (Kornspeicher mildern)':''));
  else if(ENV.regime==='wet') flash('🌧 Regenzeit: viel Regen – reiche Ernte!');
  else if(old==='drought') flash('🌦 Die Dürre ist vorbei');
}
function tick(){
  tickCount++;
  if(tickCount%SEASON_TICKS===0) rollWeatherRegime();
  clearRubble();
  if(tickCount%4===0 && typeof checkGoals==='function') checkGoals();
  if(typeof tickGods==='function') tickGods();
  if(typeof tickTrade==='function') tickTrade();
  if(typeof tickPolicy==='function') tickPolicy();
  if(typeof tickAqueducts==='function') tickAqueducts();
  if(tickCount%8===0||tickCount<3) markGranaries();
  computeDesire();                          // Attraktivitätsfeld für diesen Tick aufbauen (vor Steuer & Aufstieg)
  // ---- Globale Arbeitskräfte (Einwohner = Arbeiter), ohne Straßenbindung ----
  let labor=pop;
  const RANK={well:0,firehouse:1,engineer:2,market:3,forum:4,grainfield:5,farm:5,fisher:5,orchard:5,vegfarm:5,livestock:5,claypit:6,pottery:7,mill:8,bakery:9,
    olivegrove:10,oilpress:11,vineyard:12,winery:13,pasture:14,weavery:15,ironmine:16,smithy:17};
  const jobsT=[];
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){const c=grid[y][x]; if(BUILD[c.type]&&BUILD[c.type].jobs&&!isSlave(c))jobsT.push(c);}
  jobsT.sort((a,b)=>(RANK[a.type]??9)-(RANK[b.type]??9));   // Überlebenswichtiges zuerst besetzen
  for(const c of jobsT){ const need=BUILD[c.type].jobs; if(labor>=need){c.staffed=true;labor-=need;} else c.staffed=false; }
  workersFree=labor; workersTotal=pop;
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){const c=grid[y][x];
    // Versorger (wandernde Dienst-Läufer: Brunnen=Wasser, Forum=Steuer, Markt=Verkauf, Spielstätte=Unterhaltung)
    if(c.service&&c.staffed&&!isSlave(c)){ c.spawn=(c.spawn||0)+1;
      const bdef=BUILD[c.type];
      const adj=bdef.foot?footAdjRoad(x,y,bdef.foot):adjRoad(x,y);   // Mehrfeld-Bau: Straße neben irgendeiner Footprint-Kachel
      if(adj&&c.spawn>=bdef.every){ c.spawn=0;
        const w={x:adj[0],y:adj[1],from:null,service:c.service,color:B3D[c.type].wcol,life:bdef.life||34,prog:0,dx:0,dy:0};
        if(c.service==='market'){
          // Emperor-Round-Robin: jeder Läufer bringt EINE Nahrungs- und EINE Gütersorte.
          // Über mehrere Lieferungen sammeln Häuser dadurch Vielfalt an.
          const foodStock =FOOD_KINDS.filter(k=>(c[k]||0)>0);
          const goodStock =GOODS_KINDS.filter(k=>(c[k]||0)>0);
          if(foodStock.length){ c.mkF=(c.mkF||0); const k=foodStock[c.mkF%foodStock.length]; c.mkF++; c[k]--; w.foodKind=k; w.food=true; }
          if(goodStock.length){ c.mkG=(c.mkG||0); const k=goodStock[c.mkG%goodStock.length]; c.mkG++; c[k]--; w.goodsKind=k; w.goods=true; }
        }
        if(c.service==='health'){ w.need=(typeof HEALTH!=='undefined'&&HEALTH[c.type])?HEALTH[c.type].need:null; }   // Therme/Arzt/Barbier versorgen ihren Bedarf
        if(c.service==='education'){ w.need=(typeof EDUCATION!=='undefined'&&EDUCATION[c.type])?EDUCATION[c.type].need:null; }   // Schule/Bibliothek/Akademie versorgen ihren Bedarf
        walkers.push(w);
      }
    }
    if(c.type==='claypit'&&c.staffed){ c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.claypit.every){ const fp=findPath(x,y,'pottery');
        if(fp){c.spawn=0;spawnCarrier(fp,'clay','#a9713f');} else {c.spawn=BUILD.claypit.every;} } }
    if(c.type==='pottery'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=8&&(c.clay||0)>0&&(c.cer||0)<8){c.conv=0;c.clay--;c.cer=(c.cer||0)+1;}
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.pottery.every&&(c.cer||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.spawn=0;c.cer--;spawnCarrier(fp,'cer','#3f9c8a');} else {c.spawn=BUILD.pottery.every;} } }
    if(c.type==='workshop'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=8&&(c.wood||0)>0&&(c.furn||0)<8){c.conv=0;c.wood--;c.furn=(c.furn||0)+1;}   // Holz -> Möbel
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.workshop.every&&(c.furn||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.spawn=0;c.furn--;spawnCarrier(fp,'furn','#a06a3a');} else {c.spawn=BUILD.workshop.every;} } }
    if(c.type==='grainfield'&&c.staffed){
      if((tickCount%SEASON_LEN)===HARVEST_TICK) c.grain=Math.max(1,Math.round(8*SEASON_HARVEST[seasonIndex(tickCount)]*weatherHarvest()));  // Ernte saisonal skaliert (Winter halbiert)
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.grainfield.every&&(c.grain||0)>0){ const fp=findPath(x,y,'mill');
        if(fp){c.spawn=0;c.grain--;spawnCarrier(fp,'grain','#d9b44a');} else {c.spawn=BUILD.grainfield.every;} } }
    if(c.type==='farm'&&c.staffed){
      c.conv=(c.conv||0)+SEASON_HARVEST[seasonIndex(tickCount)]*weatherHarvest();    // Hof erntet ganzjährig, aber saisonal skaliert
      if(c.conv>=10&&(c.grain||0)<8){c.conv=0;c.grain=(c.grain||0)+1;}
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.farm.every&&(c.grain||0)>0){ const fp=findPath(x,y,'mill');
        if(fp){c.spawn=0;c.grain--;spawnCarrier(fp,'grain','#d9b44a');} else {c.spawn=BUILD.farm.every;} } }
    if(c.type==='mill'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=8&&(c.grain||0)>0&&(c.flour||0)<8){c.conv=0;c.grain--;c.flour=(c.flour||0)+1;}   // Korn -> Mehl
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.mill.every&&(c.flour||0)>0){ const fp=findPath(x,y,'bakery');
        if(fp){c.spawn=0;c.flour--;spawnCarrier(fp,'flour','#e8dcc0');} else {c.spawn=BUILD.mill.every;} } }
    if(c.type==='bakery'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=8&&(c.flour||0)>0&&(c.bread||0)<8){c.conv=0;c.flour--;c.bread=(c.bread||0)+1;}   // Mehl -> Nahrung
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.bakery.every&&(c.bread||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.spawn=0;c.bread--;spawnCarrier(fp,'bread','#caa46e');} else {c.spawn=BUILD.bakery.every;} } }
    if(c.type==='fisher'&&c.staffed){
      // 1) Boot zum Fischschwarm schicken (max. ein Boot pro Hütte unterwegs)
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.fisher.every){
        const busy=walkers.some(w=>w.kind==='boat'&&w.home&&w.home[0]===x&&w.home[1]===y);
        if(busy){ c.spawn=BUILD.fisher.every; }
        else { const bp=findWaterPath(x,y);
          if(bp){ c.spawn=0; const [sx,sy]=bp.path[0];
            walkers.push({x:sx,y:sy,path:bp.path,pi:0,kind:'boat',home:[x,y],color:'#6b4b2f',prog:0,dx:0,dy:0,from:null}); }
          else { c.spawn=BUILD.fisher.every; }   // kein erreichbarer Schwarm -> bereit halten
        }
      }
      // 2) Fang über die Straße zum Markt tragen
      c.dspawn=(c.dspawn||0)+1;
      if(c.dspawn>=BUILD.fisher.every&&(c.fish||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.dspawn=0;c.fish--;spawnCarrier(fp,'fish','#9ec6d8');} else {c.dspawn=BUILD.fisher.every;} } }
    // ---- Vielfalt Stufe 2: Obsthain / Gemüsegarten / Viehhof liefern direkt zum Markt ----
    if((c.type==='orchard'||c.type==='vegfarm'||c.type==='livestock')&&c.staffed){
      const P=FOOD_FARM[c.type], si=seasonIndex(tickCount);
      c.conv=(c.conv||0)+(c.type==='orchard'?SEASON_FRUIT[si]*weatherHarvest():c.type==='vegfarm'?SEASON_HARVEST[si]*weatherHarvest():1);   // Vieh liefert ganzjährig gleichmäßig
      if(c.conv>=P.every&&(c[P.kind]||0)<8){c.conv=0;c[P.kind]=(c[P.kind]||0)+1;}
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD[c.type].every&&(c[P.kind]||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.spawn=0;c[P.kind]--;spawnCarrier(fp,P.kind,B3D[c.type].wcol);} else {c.spawn=BUILD[c.type].every;} } }
    // ---- Öl-Kette: Olivenhain erntet kontinuierlich -> Ölpresse -> Markt ----
    if(c.type==='olivegrove'&&c.staffed){
      c.conv=(c.conv||0)+SEASON_HARVEST[seasonIndex(tickCount)]*weatherHarvest()*REGION.grove;
      if(c.conv>=11&&(c.olive||0)<8){c.conv=0;c.olive=(c.olive||0)+1;}
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.olivegrove.every&&(c.olive||0)>0){ const fp=findPath(x,y,'oilpress');
        if(fp){c.spawn=0;c.olive--;spawnCarrier(fp,'olive','#6f8f3f');} else {c.spawn=BUILD.olivegrove.every;} } }
    if(c.type==='oilpress'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=8&&(c.olive||0)>0&&(c.oil||0)<8){c.conv=0;c.olive--;c.oil=(c.oil||0)+1;}   // Oliven -> Öl
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.oilpress.every&&(c.oil||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.spawn=0;c.oil--;spawnCarrier(fp,'oil','#a8842a');} else {c.spawn=BUILD.oilpress.every;} } }
    // ---- Wein-Kette: Weinberg erntet kontinuierlich -> Kelterei -> Markt ----
    if(c.type==='vineyard'&&c.staffed){
      c.conv=(c.conv||0)+SEASON_HARVEST[seasonIndex(tickCount)]*weatherHarvest()*REGION.grove;
      if(c.conv>=11&&(c.grape||0)<8){c.conv=0;c.grape=(c.grape||0)+1;}
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.vineyard.every&&(c.grape||0)>0){ const fp=findPath(x,y,'winery');
        if(fp){c.spawn=0;c.grape--;spawnCarrier(fp,'grape','#6a3f6f');} else {c.spawn=BUILD.vineyard.every;} } }
    if(c.type==='winery'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=8&&(c.grape||0)>0&&(c.wine||0)<8){c.conv=0;c.grape--;c.wine=(c.wine||0)+1;}   // Trauben -> Wein
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.winery.every&&(c.wine||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.spawn=0;c.wine--;spawnCarrier(fp,'wine','#7a2f3a');} else {c.spawn=BUILD.winery.every;} } }
    // ---- Stoff-Kette: Schafweide liefert kontinuierlich Wolle -> Weberei -> Markt ----
    if(c.type==='pasture'&&c.staffed){
      c.conv=(c.conv||0)+SEASON_HARVEST[seasonIndex(tickCount)]*weatherHarvest();
      if(c.conv>=11&&(c.wool||0)<8){c.conv=0;c.wool=(c.wool||0)+1;}
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.pasture.every&&(c.wool||0)>0){ const fp=findPath(x,y,'weavery');
        if(fp){c.spawn=0;c.wool--;spawnCarrier(fp,'wool','#d8d0c0');} else {c.spawn=BUILD.pasture.every;} } }
    if(c.type==='weavery'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=8&&(c.wool||0)>0&&(c.cloth||0)<8){c.conv=0;c.wool--;c.cloth=(c.cloth||0)+1;}   // Wolle -> Stoff
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.weavery.every&&(c.cloth||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.spawn=0;c.cloth--;spawnCarrier(fp,'cloth','#7a5aa0');} else {c.spawn=BUILD.weavery.every;} } }
    // ---- Waffen-Kette: Eisenmine bricht Erz am angrenzenden Eisenvorkommen -> Schmiede -> Markt ----
    if(c.type==='ironmine'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=HARVEST_EVERY&&(c.iron||0)<8&&adjTerr(x,y,'ironrock')){ c.conv=0; c.iron=(c.iron||0)+1; }
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.ironmine.every&&(c.iron||0)>0){ const fp=findPath(x,y,'smithy');
        if(fp){c.spawn=0;c.iron--;spawnCarrier(fp,'iron','#8a5a3f');} else {c.spawn=BUILD.ironmine.every;} } }
    if(c.type==='smithy'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=8&&(c.iron||0)>0&&(c.weapon||0)<8){c.conv=0;c.iron--;c.weapon=(c.weapon||0)+1;}   // Eisen -> Waffen
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.smithy.every&&(c.weapon||0)>0){ const fp=findPath(x,y,'market');
        if(fp){c.spawn=0;c.weapon--;spawnCarrier(fp,'weapon','#6a6a70');} else {c.spawn=BUILD.smithy.every;} } }
    // Holzfäller: schlägt Holz am angrenzenden Wald (Vorrat sinkt, wächst andernorts nach) -> Lagerhaus
    if(c.type==='woodcutter'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=HARVEST_EVERY&&(c.wood||0)<8){ const f=adjWood(x,y);
        if(f){ c.conv=0; f.wood--; c.wood=(c.wood||0)+1; } }
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.woodcutter.every&&(c.wood||0)>0){ const fp=findPath(x,y,'workshop')||findPath(x,y,'warehouse');
        if(fp){c.spawn=0;c.wood--;spawnCarrier(fp,'wood','#9c6b3a');} else {c.spawn=BUILD.woodcutter.every;} } }
    // Steinbruch: bricht Stein am angrenzenden Fels (unerschöpflich) -> Lagerhaus
    if(c.type==='quarry'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=HARVEST_EVERY&&(c.stone||0)<8&&adjTerr(x,y,'rock')){ c.conv=0; c.stone=(c.stone||0)+1; }
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.quarry.every&&(c.stone||0)>0){ const fp=findPath(x,y,'warehouse');
        if(fp){c.spawn=0;c.stone--;spawnCarrier(fp,'stone','#8d8b86');} else {c.spawn=BUILD.quarry.every;} } }
    // Marmorbruch: bricht Marmor am angrenzenden Marmorfels -> Lagerhaus
    if(c.type==='marblequarry'&&c.staffed){
      c.conv=(c.conv||0)+1;
      if(c.conv>=HARVEST_EVERY&&(c.marble||0)<8&&adjTerr(x,y,'marble')){ c.conv=0; c.marble=(c.marble||0)+1; }
      c.spawn=(c.spawn||0)+1;
      if(c.spawn>=BUILD.marblequarry.every&&(c.marble||0)>0){ const fp=findPath(x,y,'warehouse');
        if(fp){c.spawn=0;c.marble--;spawnCarrier(fp,'marble','#dcd8cf');} else {c.spawn=BUILD.marblequarry.every;} } }
  }
  // Wald wächst nach: jedes Waldfeld erholt sich langsam bis WOOD_MAX
  if(tickCount%WOOD_REGROW===0){ const wm=SEASON_WOOD[seasonIndex(tickCount)];   // Wald ruht im Winter, treibt im Frühling
    if(wm>0) for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){
      const t=grid[y][x]; if(t.terr==='forest'&&(t.wood||0)<WOOD_MAX&&Math.random()<wm) t.wood=(t.wood||0)+1; } }
  // Zuwanderung vom Rand
  if(!lost && tickCount%IMMIG_EVERY===0 && money>LOSE_MONEY) spawnSettlerBatch();
  const next=[];
  for(const w of walkers){
    if(w.path){                                              // gezielt dem Weg folgen (Waren + Siedler)
      if(w.pi>=w.path.length-1){ if(w.kind==='settler')settlerArrive(w); else if(w.kind==='boat')boatArrive(w); else deliverCargo(w); continue; }
      const [nx,ny]=w.path[w.pi+1];
      w.dx=nx-w.x;w.dy=ny-w.y;w.from=[w.x,w.y];w.prog=0;w.tx=nx;w.ty=ny;w.pi++; next.push(w);
    } else {                                                 // Dienst-Läufer: Umgebung versorgen + wandern
      for(const [nx,ny] of neighbors(w.x,w.y)){
        if(!inBounds(nx,ny))continue; const t=grid[ny][nx];
        if(w.service==='fire'){ if(riskable(t.type))t.fireSafe=SERVICE_LIFE; if(t.burning>0&&Math.random()<0.5){ extinguish(t,'🚒 Ein Feuerwehrmann hat einen Brand gelöscht'); } continue; }   // Brandschutz + Löschen
        if(w.service==='eng'){ if(riskable(t.type))t.engSafe=SERVICE_LIFE; continue; }      // Statik
        if(t.type==='house'){
          if(w.service==='water')t.water=SERVICE_LIFE;
          else if(w.service==='market'){ if(!t.fq)t.fq={}; if(!t.gq)t.gq={};
            if(w.foodKind)  t.fq[w.foodKind]=SERVICE_LIFE;    // je Sorte ein eigener Timer im Haus-Inventar
            if(w.goodsKind) t.gq[w.goodsKind]=SERVICE_LIFE; }
          else if(w.service==='tax'){ if(t.res>0&&t.taxed<=0){ const amt=t.res
              + goodsVar(t)*GOODS_BONUS
              + Math.max(0,foodVar(t)-1)*FOOD_BONUS
              + ((t.bath>0&&t.doctor>0)?HEALTH_BONUS:0)+((t.entertain>0)?ENTERTAIN_BONUS:0)
              + ((t.schul>0&&t.biblio>0)?(EDU_BONUS+(t.akad>0?EDU_BONUS:0)):0)
              + (((t.desire||0)>=ATTRACT_MIN)?ATTRACT_BONUS:0);
            const ta=Math.max(1,Math.round(amt*(typeof taxMult==='function'?taxMult():1))); money+=ta; t.taxed=SERVICE_LIFE; if(typeof statInc==='function')statInc(ta); if(typeof floatText==='function')floatText(nx,ny,'+'+ta+' D','#ffd24a'); } }
          else if(w.service==='religion')t.faith=SERVICE_LIFE;   // Priester segnet Haus (Haken für spätere Götter-Gunst)
          else if(w.service==='health'){ if(w.need)t[w.need]=SERVICE_LIFE; }   // Therme→bath, Arzt→doctor, Barbier→barber
          else if(w.service==='entertain')t.entertain=SERVICE_LIFE;   // Theater/Arena/Kolosseum unterhalten das Haus
          else if(w.service==='education'){ if(w.need)t[w.need]=SERVICE_LIFE; }   // Schule→schul, Bibliothek→biblio, Akademie→akad
        }
      }
      w.life--; if(w.life<=0)continue;
      let opts=neighbors(w.x,w.y).filter(([nx,ny])=>inBounds(nx,ny)&&(grid[ny][nx].type==='road'||grid[ny][nx].type==='gate'));
      let fwd=opts.filter(([nx,ny])=>!(w.from&&nx===w.from[0]&&ny===w.from[1]));
      let pool=fwd.length?fwd:opts;
      if(pool.length){const [nx,ny]=pool[(Math.random()*pool.length)|0];
        w.dx=nx-w.x;w.dy=ny-w.y;w.from=[w.x,w.y];w.prog=0;w.tx=nx;w.ty=ny;next.push(w);}
    }
  }
  walkers=next;
  if(typeof tickUnits==='function') tickUnits();   // Militär: Kasernen stellen auf, Kohorten marschieren
  if(typeof tickRaids==='function') tickRaids();   // Barbarenüberfälle
  // Gefahren: Brand & Einsturz (Abdeckung durch Feuerwache / Bauingenieur)
  const fh=[]; for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const t=grid[y][x]; if(t.type==='firehouse'&&t.staffed) fh.push([x,y]); if(t.smolder>0)t.smolder--; if(t.charred>0)t.charred--; }
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){ const t=grid[y][x];
    if(!riskable(t.type)){ if(t.fireRisk||t.collapseRisk||t.burning>0){ t.fireRisk=false; t.collapseRisk=false; t.burning=0; t.rF=0; t.rC=0; } continue; }   // alte Warnungen auf Feldern/Hainen löschen
    if(t.burning>0){                                                    // brennt gerade
      t.burning--;
      const near=fh.some(([fx,fy])=>Math.max(Math.abs(fx-x),Math.abs(fy-y))<=FIREHOUSE_REACH);
      if(near && t.burning<BURN_TICKS-3 && Math.random()<0.14){ extinguish(t,'🚒 Löschtrupp hat einen Brand gelöscht'); continue; }
      if(Math.random()<FIRE_SPREAD){ const nb=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]][(Math.random()*8)|0], nx=x+nb[0], ny=y+nb[1];
        if(inBounds(nx,ny)){ const n=grid[ny][nx]; if(riskable(n.type)&&!(n.burning>0)&&Math.random()<(n.fireSafe>0?0.3:1)) startFire(n); } }
      if(t.burning<=0) burnDown(t);
      continue; }
    if(t.fireSafe>0)t.fireSafe--; if(t.engSafe>0)t.engSafe--;
    if(t.fireSafe>0){ t.rF=0; t.fireRisk=false; }
    else { t.rF=(t.rF||0)+1; if(t.rF>=RISK_GRACE){ t.fireRisk=true;
      if(t.rF>=RISK_GRACE+RISK_FUSE && Math.random()<FIRE_CHANCE*REGION.fire[seasonIndex(tickCount)]){ startFire(t); fireNews('🔥 Feuer! Ein Gebäude brennt – Feuerwache in der Nähe?'); continue; } } }
    if(t.engSafe>0){ t.rC=0; t.collapseRisk=false; }
    else { t.rC=(t.rC||0)+1; if(t.rC>=RISK_GRACE){ t.collapseRisk=true;
      if(t.rC>=RISK_GRACE+RISK_FUSE && Math.random()<COLLAPSE_CHANCE){ toRuin(t,'collapse'); if(typeof flash==='function')flash('🏚 Einsturz: ein Gebäude ist eingestürzt!'); continue; } } }
  }
  // Bewohner-Dynamik
  pop=0;
  for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){const h=grid[y][x]; if(h.type!=='house')continue;
    if(h.water>0)h.water--; if(h.taxed>0)h.taxed--;
    // Sorten-Inventare verbrauchen sich einzeln; leere Sorten fallen aus der Vielfalt
    if(h.fq && !(h.granary && (tickCount&1))){ for(const k in h.fq){ if(h.fq[k]>0)h.fq[k]--; if(h.fq[k]<=0)delete h.fq[k]; } }   // Kornspeicher: halber Verbrauch
    if(h.gq){ for(const k in h.gq){ if(h.gq[k]>0)h.gq[k]--; if(h.gq[k]<=0)delete h.gq[k]; } }
    if(h.bath>0)h.bath--; if(h.doctor>0)h.doctor--; if(h.barber>0)h.barber--;   // Hygiene-Abdeckung klingt ab (wie Wasser/Nahrung)
    if(h.entertain>0)h.entertain--;                                              // Unterhaltung klingt ab
    if(h.schul>0)h.schul--; if(h.biblio>0)h.biblio--; if(h.akad>0)h.akad--;       // Bildungs-Abdeckung klingt ab
    const fv=foodVar(h), gv=goodsVar(h);
    // Aufstieg nach getrennter Nahrungs- UND Gütervielfalt (Schwellen aus TIER_FOOD / TIER_GOODS)
    let baseLvl=0;
    if(h.water>0){ baseLvl=1;
      for(let L=2; L<=3; L++){ if(fv>=TIER_FOOD[L] && gv>=TIER_GOODS[L]) baseLvl=L; else break; } }
    const target = (baseLvl===3 && fv>=TIER_FOOD[4] && gv>=TIER_GOODS[4] && (h.desire||0)>=DESIRE_LVL4) ? 4 : baseLvl;
    // Aufstieg sofort; Abstieg erst nach DOWNGRADE_GRACE Ticks Unterversorgung (kurze Lieferlücken verzeihen)
    if(target>=h.lvl){ h.lvl=target; h.dg=0; }
    else { h.dg=(h.dg||0)+1; if(h.dg>=DOWNGRADE_GRACE){ h.lvl=target; h.dg=0; } }
    const cap=houseCap(h);
    if(h.res>cap) h.res=cap;                                  // Rückstufung -> Abwanderung
    if(h.water>0){ h.decay=0; }
    else { h.decay=(h.decay||0)+1; if(h.decay>=6){h.decay=0; if(h.res>0)h.res--;} }  // ohne Wasser ziehen Leute weg
    // Gesundheit/Hygiene: Therme + Arzt = gesund. Sonst droht eine Seuche — Schonfrist wie bei Brand/Einsturz.
    const healthy = h.bath>0 && h.doctor>0;
    if(healthy || h.res<=0){ h.rP=0; h.plagueRisk=false; }
    else { h.rP=(h.rP||0)+1;
      if(h.rP>=RISK_GRACE){ h.plagueRisk=true;
        const ch = PLAGUE_CHANCE*(h.barber>0?0.5:1);          // Barbier halbiert die Seuchengefahr
        if(h.rP>=RISK_GRACE+RISK_FUSE && Math.random()<ch && !(h.sick>0)){
          h.sick=PLAGUE_TICKS; h.rP=RISK_GRACE;               // Ausbruch!
          if(typeof fireNews==='function') fireNews('🤒 Seuche bricht aus! Therme, Arzt und Barbier schützen die Nachbarschaft');
        }
      }
    }
    // laufende Seuche: Bewohner sterben oder fliehen, die Krankheit greift auf ungeschützte Nachbarn über; ein Arzt heilt schneller
    if(h.sick>0){
      h.sick -= (h.doctor>0 ? 3 : 1);
      if(h.res>0 && Math.random()<0.06) h.res--;
      if(Math.random()<PLAGUE_SPREAD){ const nx=x+((Math.random()*5)|0)-2, ny=y+((Math.random()*5)|0)-2;
        if(inBounds(nx,ny)){ const n=grid[ny][nx]; if(n.type==='house' && !(n.sick>0) && n.res>0 && !(n.bath>0&&n.doctor>0) && Math.random()<(n.barber>0?0.5:1)) n.sick=PLAGUE_TICKS; } }
      if(h.sick<=0){ h.sick=0; h.rP=0; }
    }
    pop+=h.res;
  }
  // Wirtschaft: monatlicher Unterhalt + Löhne
  if(tickCount%MONTH===0){ let up=0;
    for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++){const tt=grid[y][x], d=BUILD[tt.type];
      if(d&&d.up){ if(tt.type==='warehouse'&&!tt.whMaster) continue;   // Lagerhaus: Unterhalt nur einmal (4 Felder)
        if(isSlave(tt)) continue;                                      // Mehrfeld-Bau: Unterhalt nur auf der Master-Kachel
        up+=d.up; } }
    const employed=Math.max(0,(typeof workersTotal==='number'?workersTotal:pop)-(typeof workersFree==='number'?workersFree:0));
    const wages=employed*WAGE;                                          // Löhne für tatsächlich beschäftigte Arbeiter
    const out=up+wages;
    if(out){ money-=out; if(typeof statExp==='function')statExp(out); }
  }
  // Sieg / Niederlage
  if(pop>=GOAL_POP) won=true;
  lost = money<=LOSE_MONEY;
  if(typeof statSample==='function') statSample();   // Statistik-Stützstelle
  updateHUD();
}
// nach Bewegung Position übernehmen
function commitMoves(){for(const w of walkers){if(w.tx!=null){w.x=w.tx;w.y=w.ty;w.tx=w.ty=null;w.dx=0;w.dy=0;}}
  if(typeof commitUnitMoves==='function') commitUnitMoves();}

let lastTick=performance.now(); let lastFrame=performance.now();
let _lastSig=null;                         // Signatur des zuletzt gezeichneten Bildzustands
// Billige Signatur aller Dinge, die das Standbild bei Pause verändern können.
function _viewSig(){
  let s=cam.x+'|'+cam.y+'|'+cam.scale;
  s+='|'+(typeof selectedTile!=='undefined'&&selectedTile?selectedTile.x+','+selectedTile.y:'-');
  s+='|'+(typeof selectedUnit!=='undefined'&&selectedUnit?'u':'-');
  s+='|'+(typeof previewCells!=='undefined'?previewCells.length:0)+ghostSig();
  s+='|'+floaters.length;                 // 1->0 muss ein letztes Clear-Rendering auslösen
  return s;
}
function loop(now){
  const _t0=performance.now();
  const rawdt=Math.max(0,Math.min((now-lastFrame)/1000,0.05)); lastFrame=now;
  const k=menuOpen?1:speed>0?speed:0;       // Hauptmenü: Wasser und Wolken bewegen sich, die Zeit steht. Pause friert ein, Zeitraffer beschleunigt
  const adt=rawdt*k;
  animT+=adt; updateClouds(adt); if(typeof updateDay==='function') updateDay(menuOpen?0:adt); updateAllWildlife(adt);
  if(typeof updateFlash==='function') updateFlash(rawdt);
  if(typeof updateFloaters==='function') updateFloaters(rawdt);   // UI-Feedback in Echtzeit
  if(typeof updateAmbient==='function') updateAmbient(rawdt);     // Ambient-Sound
  if(speed>0){                             // Läufer nur bei laufender Zeit interpolieren
    const curTick=TICK/speed, frac=Math.min((now-lastTick)/curTick,1);
    for(const w of walkers)w.prog=frac;
    if(typeof units!=='undefined') for(const u of units) u.prog=frac;   // Kohorten gleiten feldweise
    if(typeof RAIDSTATE!=='undefined'){ for(const b of RAIDSTATE.bands) b.prog=frac; _raidFrac=frac; }
  }
  // Bei laufender Zeit immer zeichnen. Bei Pause nur, wenn sich das Bild ändert
  // (Kamera/Auswahl/Vorschau) oder noch Floater animieren. Spart Akku im Leerlauf.
  const sig=_viewSig();
  const dirty = speed>0 || menuOpen || floaters.length>0 || ENV.flash>0 || !!ENV.bolt || sig!==_lastSig || _softLeft;
  _lastSig=sig;
  const nowMs=performance.now();
  if(dirty && !((QUALITY.eco||menuOpen) && nowMs-QUALITY.lastDraw<31)){ QUALITY.lastDraw=nowMs; _softLeft=false; render(); const end=performance.now(); qualityMeasure(end-nowMs); perfFrame(end-_t0); }
  perfShow(performance.now());
  requestAnimationFrame(loop);
}
// Tempo-gesteuerter Tick-Scheduler (statt festem Intervall) — respektiert Pause/Zeitraffer
let _tickTimer=null;
function scheduleTick(){
  clearTimeout(_tickTimer);
  if(speed<=0)return;                      // pausiert -> kein nächster Tick
  _tickTimer=setTimeout(()=>{
    commitMoves(); lastTick=performance.now(); tick(); scheduleTick();
  }, TICK/speed);
}
// ---- Brände: Feuer brennt mehrere Ticks, springt über, wird gelöscht oder hinterlässt eine Ruine ----
let _fireNewsT=-99;
function fireNews(msg){ if(tickCount-_fireNewsT>12 && typeof flash==='function'){ flash(msg); _fireNewsT=tickCount; } }
function startFire(t){ if(!t||t.burning>0||!riskable(t.type)) return false; t.burning=BURN_TICKS; t.fireRisk=false; t.rF=0; return true; }
function extinguish(t,msg){ t.burning=0; t.fireSafe=SERVICE_LIFE; t.charred=80; fireNews(msg); }
function toRuin(t,kind){ const of=t.type, lv=t.lvl; razeTile(t); t.type='ruin'; t.ruinOf=of; t.ruinLvl=lv; t.ruinKind=kind; t.smolder=kind==='fire'?60:0; }
function burnDown(t){ toRuin(t,'fire'); fireNews('🔥 Ein Gebäude ist niedergebrannt – nur eine Ruine bleibt'); }
// Blitzeinschlag: trifft er ein ungeschütztes, brennbares Gebäude, kann es abbrennen (Feuerwache schützt)
function lightningStrike(x,y){
  let best=null;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){ const row=grid[y+dy], t=row&&row[x+dx]; if(t&&riskable(t.type)&&!best) best=t; }
  if(!best) return;
  if(best.fireSafe>0) { if(typeof flash==='function') flash('⚡ Blitzeinschlag – die Feuerwache hat gelöscht'); return; }
  if(Math.random()<0.45){ startFire(best); if(typeof flash==='function') flash('⚡🔥 Blitzeinschlag: ein Gebäude brennt!'); }
  else if(typeof flash==='function') flash('⚡ Blitzeinschlag – zum Glück kein Brand');
}
function startTicks(){ lastTick=performance.now(); scheduleTick(); }
