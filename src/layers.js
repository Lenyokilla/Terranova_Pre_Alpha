/* TERRANOVA · layers.js — Zwischenspeicher fürs Zeichnen
   Detailstufen nach Zoom:
     bis 0,75   ganze Landschaft als eine Fläche, einfaches Wasser, Gebäude als Sprites
     0,75–2     Landschaft in Blöcken von 7×7 Feldern, gebündeltes Wasser (bis 1,6), in großen Städten Gebäude als Sprites
     ab 1,9     Grashalme, Blüten und Kiesel blenden ein, Schilf und Büsche wiegen sich im Wind
   Weit herausgezoomt sind bis zu 1764 Felder gleichzeitig im Bild. Unbewegtes (Grasbüschel, Steine, Furchen,
   Schilf, Felsbrocken) wird einmal gezeichnet und danach nur noch kopiert; Gebäude werden reihum aufgefrischt. */

// Zeichnet fn() in eine eigene Fläche mit der Auflösung lv (Gerätepixel je Welt-px); (wx,wy) = Weltpunkt der linken oberen Ecke
function _bake(c,lv,wx,wy,fn){ const g=c.getContext('2d'), k=ctx, kc=cam; g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,c.width,c.height);
  g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.lineCap='butt'; g.lineJoin='miter';
  ctx=g; cam={x:-wx*lv,y:-wy*lv,scale:lv}; try{ fn(); } finally{ ctx=k; cam=kc; } }
const _level=(list,need)=>list.find(l=>l>=need*0.9)||list[list.length-1];
const _isRoadLike=(x,y)=>{ const t=grid[y][x].type; return t==='road'||t==='roadblock'||(t==='gate'&&gateRoad(x,y)); };

// ---- 0) Bildebene mit Rand: wird einmal gemalt und beim Schieben/Zoomen nur noch verschoben bzw. skaliert ----
// Neu gemalt wird erst, wenn der Rand aufgebraucht ist, sich der Inhalt (key) ändert oder der Zoom zur Ruhe kommt.
let _camS=0, _camMoving=false;                                 // je Bild von render() gesetzt
class CamLayer{
  constructor(margin){ this.m=margin; this.c=null; this.key=null; }
  use(w,h,K,key,paint){ const s=cam.scale; let r=s/(this.s||1), x=cam.x-this.cx*r, y=cam.y-this.cy*r;
    const fits=this.key===key&&this.K===K&&this.w===w&&this.h===h&&(s===this.s||(_camMoving&&r>0.75&&r<1.35))&&x<=0&&y<=0&&x+this.W*r>=w&&y+this.H*r>=h;
    if(!fits){ const m=this.m, W=w+2*m, H=h+2*m, pw=Math.ceil(W*K), ph=Math.ceil(H*K);
      if(!this.c) this.c=document.createElement('canvas'); if(this.c.width!==pw||this.c.height!==ph){ this.c.width=pw; this.c.height=ph; }
      const g=this.c.getContext('2d'), kc=ctx, km=cam, kv=_viewRect; g.setTransform(1,0,0,1,0,0); g.globalAlpha=1; g.globalCompositeOperation='source-over'; g.clearRect(0,0,pw,ph); g.setTransform(K,0,0,K,0,0);
      Object.assign(this,{key,K,w,h,W,H,s,cx:cam.x+m,cy:cam.y+m}); let ok=true;
      ctx=g; cam={x:this.cx,y:this.cy,scale:s}; _viewRect={left:0,top:0,width:W,height:H}; try{ ok=paint(g)!==false; } finally{ ctx=kc; cam=km; _viewRect=kv; }
      if(!ok) this.key=null; r=1; x=-m; y=-m; }                 // noch nicht fertig (unscharfe Blöcke) -> nächstes Bild noch einmal
    if(r===1){ x=Math.round(x*DPR)/DPR; y=Math.round(y*DPR)/DPR; }
    ctx.drawImage(this.c,x,y,this.c.width/K*r,this.c.height/K*r); }
}
// Boden, Schmuck und Straßen als eine Ebene (bis Zoom 1,6; darüber zeichnet render() direkt)
const _groundLayer=new CamLayer(80); let _glHash=0;
function groundLayerDraw(w,h){
  if(cam.scale>=1.6) return false;
  { let k=GRID; for(let y=0;y<GRID;y++) for(let x=0;x<GRID;x++){ const t=grid[y][x], n=t.type, q=t.terr; k=(Math.imul(k,31)+n.charCodeAt(0)*7+n.charCodeAt(n.length-1)*3+n.length+q.charCodeAt(0)*13+q.length)|0; } _glHash=k; }
  const key=_glHash+'|'+Math.round(ENV.wet*8)+'|'+Math.floor(tickCount/6)+'|'+(ENV.rainAmt>0.15?Math.floor(animT*8):0);   // Regen: Tropfenringe in Pfützen bleiben lebendig
  let ok=false; const soft=_softLeft;
  _groundLayer.use(w,h,DPR,key,()=>{ _softLeft=false; groundTexOn=GroundTex.draw(); if(!groundTexOn) return false;
    if(!(DecoLayer.draw()||chunksDraw())) return false;
    for(let d=0;d<GRID*2-1;d++) for(let x=Math.max(0,d-GRID+1);x<=Math.min(GRID-1,d);x++){ const y=d-x, c=grid[y][x]; if(c.terr==='water'||c.terr==='mountain'||!_isRoadLike(x,y)||(TERR[c.terr]||TERR.grass).elev>0||!onScreen(x,y)) continue; drawGround(x,y); }
    return !_softLeft; });
  if(_groundLayer.key===null) _softLeft=true; else _softLeft=soft;
  return groundTexOn; }

// ---- 1) Landschaftsschmuck der flachen Felder als eine große Fläche (bis Zoom 0,75) ----
const DecoLayer={c:null,lv:0,sig:0,
  get X(){ return -(GRID*TW/2)-24; }, Y:-40, get W(){ return GRID*TW+48; }, get H(){ return GRID*TH+80; },
  get max(){ return 0.75*Math.min(1,42/GRID); },                 // größere Karten wechseln früher auf Blöcke, die Fläche bleibt gleich groß
  hash(){ let h=7; for(let y=0;y<GRID;y++){ const r=grid[y]; for(let x=0;x<GRID;x++){ const t=r[x], n=t.terr; h=(Math.imul(h,31)+n.charCodeAt(0)*7+n.charCodeAt(1)*3+n.length+(t.type==='empty'?977:0))|0; } } return h; },
  draw(){ const need=cam.scale*DPR; if(!groundTexOn||cam.scale>this.max) return false;
    const lv=Math.min(_level([0.5,0.9,1.5],need),Math.round(63/GRID*100)/100), sig=this.hash();
    if(!this.c||lv!==this.lv||sig!==this.sig){
      if(!this.c) this.c=document.createElement('canvas'); const w=Math.ceil(this.W*lv), h=Math.ceil(this.H*lv); if(this.c.width!==w||this.c.height!==h){ this.c.width=w; this.c.height=h; }
      _bake(this.c,lv,this.X,this.Y,()=>{ const flat=(x,y)=>{ const c=grid[y][x], td=TERR[c.terr]||TERR.grass; return c.type==='empty'&&c.terr!=='water'&&c.terr!=='mountain'&&!(td.elev>0); };
        for(let d=0;d<GRID*2-1;d++) for(let x=Math.max(0,d-GRID+1);x<=Math.min(GRID-1,d);x++) if(flat(x,d-x)) drawGround(x,d-x);
        for(let y=0;y<GRID;y++) for(let x=0;x<GRID;x++) if(flat(x,y)) shoreReeds(x,y); });
      this.lv=lv; this.sig=sig; }
    const s=cam.scale; ctx.drawImage(this.c,cam.x+this.X*s,cam.y+this.Y*s,this.c.width/this.lv*s,this.c.height/this.lv*s); return true; } };

// ---- 1b) mittlere Zoomstufen: derselbe Schmuck in Blöcken, nur was im Bild ist ----
const DECO_MAX=2, CH=7, _chunks=new Map(); let _chFrame=0;
function chunksDraw(){ const s=cam.scale; if(!groundTexOn||s<=DecoLayer.max||s>DECO_MAX) return false; _chFrame++;
  const lv=_level([1.5,2.2,3,4],s*DPR), W=CH*TW+80, H=CH*TH+90, vw=_viewRect.width, vh=_viewRect.height; let budget=2;
  for(let cy=0;cy<GRID;cy+=CH) for(let cx=0;cx<GRID;cx+=CH){ const w=worldOf(cx,cy), X=w.wx-CH*TW/2-40, Y=w.wy-45, px=cam.x+X*s, py=cam.y+Y*s; if(px>vw||py>vh||px+W*s<0||py+H*s<0) continue;
    let h=7; for(let y=Math.max(0,cy-1);y<=Math.min(GRID-1,cy+CH);y++) for(let x=Math.max(0,cx-1);x<=Math.min(GRID-1,cx+CH);x++){ const t=grid[y][x], n=t.terr; h=(Math.imul(h,31)+n.charCodeAt(0)*7+n.charCodeAt(1)*3+n.length+(t.type==='empty'?977:0))|0; }
    const k=cx*100+cy; let o=_chunks.get(k); if(!o){ o={c:document.createElement('canvas'),lv:0,sig:0}; _chunks.set(k,o); }
    if(!o.lv||o.sig!==h||(o.lv!==lv&&budget-->0)){ const a=Math.ceil(W*lv), b=Math.ceil(H*lv); if(o.c.width!==a||o.c.height!==b){ o.c.width=a; o.c.height=b; }
      _bake(o.c,lv,X,Y,()=>{ for(let pass=0;pass<2;pass++) for(let y=cy;y<cy+CH;y++) for(let x=cx;x<cx+CH;x++){ const c=grid[y][x], td=TERR[c.terr]||TERR.grass; if(c.type!=='empty'||c.terr==='water'||c.terr==='mountain'||td.elev>0) continue; if(pass) shoreReeds(x,y); else drawGround(x,y); } }); o.lv=lv; o.sig=h; }
    if(o.lv!==lv) _softLeft=true;
    o.used=_chFrame; ctx.drawImage(o.c,px,py,o.c.width/o.lv*s,o.c.height/o.lv*s); }
  if(_chFrame%90===0) for(const [k,o] of _chunks) if(_chFrame-o.used>90){ o.c.width=o.c.height=0; _chunks.delete(k); }
  return true; }

// ---- 2) Wasser aus der Ferne: wenige, gebündelte Zeichenbefehle statt rund zwölf je Feld ----
function waterFar(list){ const s=cam.scale, mid=s>0.6, nF=mid?4:2, day=ENV.daylight, B=[[],[],[]], foam=[], glint=[];
  for(const {x:gx,y:gy} of list){ const p=project(gx+0.5,gy+0.5), h=((gx*73856093)^(gy*19349663))>>>0;
    { const ph=(animT*(0.12+0.18*ENV.wind)+(h%16)/16)%1; B[Math.max(0,Math.min(2,Math.floor(Math.sin(ph*Math.PI)*3)))].push(p.x+(ph-0.5)*22*s,p.y+(((h>>2)%9)-4)*1.4*s); }
    if(h%3===0){ const v=Math.sin(animT*1.7+(h&1023)); if(v>0.93) glint.push(p.x+((h%23)-11)*1.1*s,p.y+(((h>>4)%11)-5)*0.9*s,(v-0.93)/0.07); }
    for(let k=0;k<4;k++){ const dx=[0,1,0,-1][k], dy=[-1,0,1,0][k], r=grid[gy+dy], t=r&&r[gx+dx]; if(!t||t.terr==='water') continue;
      for(let i=0;i<nF;i++){ const u=(i+0.5)/nF-0.5+((h>>(i+k))%5-2)*0.05, q=0.5-(0.08+0.05*Math.sin((animT*0.5+i*0.4+k*0.31+(h%13)/13)*6.283)), f=project(gx+0.5+(dx?dx*q:u),gy+0.5+(dy?dy*q:u)); foam.push(f.x,f.y); } } }
  ctx.lineCap='round'; ctx.lineWidth=Math.max(0.6,1*s);
  B.forEach((a,i)=>{ if(!a.length) return; ctx.strokeStyle='rgba(232,242,248,'+((0.16+0.22*ENV.wind)*(0.45+0.55*day)*(i+0.7)/2.7).toFixed(3)+')'; ctx.beginPath(); for(let j=0;j<a.length;j+=2){ ctx.moveTo(a[j]-4*s,a[j+1]); if(mid) ctx.quadraticCurveTo(a[j]-1*s,a[j+1]-1.6*s,a[j]+2*s,a[j+1]-0.3*s); else{ ctx.lineTo(a[j]-1*s,a[j+1]-1*s); ctx.lineTo(a[j]+2*s,a[j+1]-0.3*s); } } ctx.stroke(); });
  ctx.lineCap='butt'; ctx.fillStyle='rgba(246,250,252,'+(0.3*(0.5+0.5*day)*(0.6+0.4*ENV.wind)).toFixed(3)+')'; ctx.beginPath(); for(let j=0;j<foam.length;j+=2){ const x=foam[j], y=foam[j+1]; if(mid){ const r=(1.7+(j%5)*0.25)*s; ctx.moveTo(x+r,y); ctx.ellipse(x,y,r,0.7*s,0,0,7); } else ctx.rect(x-2.6*s,y-0.6*s,5.2*s,1.2*s); } ctx.fill();
  if(glint.length){ ctx.fillStyle=day>0.3?'rgba(255,252,236,.8)':'rgba(206,220,255,.45)'; ctx.beginPath(); for(let j=0;j<glint.length;j+=3){ const k=glint[j+2]; ctx.rect(glint[j]-2.4*k*s,glint[j+1]-0.4*s,4.8*k*s,0.8*s); } ctx.fill(); } }

// ---- 3) Einzelne Felder als Sprite: Hügel und Felsen (fest), Gebäude (reihum aufgefrischt) ----
const _tiles=new Map(); let _tFrame=0,_tBudget=0,_tTime=0,_tSharp=0,_tOn=false, _softLeft=false;   // _softLeft: noch unscharfe Sprites im Bild -> auch bei Pause weiterzeichnen
const _DIRECT=/^(arch|garden|statue|aqueduct|reservoir)$/;                          // haben eigene Sprites bzw. liegen in zwei Ebenen
function tilesBegin(nBld){ _tFrame++; _tTime=0; const s=cam.scale; _tOn=s<0.7?nBld>6:s<2.6&&nBld>45;                  // kleine Städte bleiben aus der Nähe voll animiert
  _tBudget=s<0.45?1:s<0.7?2:QUALITY.eco?2:4; _tSharp=5;
  if(_tFrame%600===0) for(const [k,o] of _tiles) if(_tFrame-o.used>600){ o.c.width=o.c.height=0; _tiles.delete(k); } }
function _tile(id,x,y,box,sig,live,fn){
  const s=cam.scale, lv=_level([0.5,0.75,1.1,1.6,2.2,3.2,4.2],s*DPR*(s>1.4?0.85:1)), k=id+x+','+y; let o=_tiles.get(k); const w=worldOf(x,y);
  const must=!o||o.sig!==sig, soft=!must&&(o.lv<lv||o.lv>lv*3), want=live&&!must&&_tFrame-o.at>=o.next;   // soft: Sprite ist zu grob (oder viel zu groß) für den Zoom
  if(must||(soft&&_tSharp>0)||(want&&_tBudget>0)){ const t0=performance.now(); if(soft) _tSharp--; else if(!must) _tBudget--;
    if(!o){ o={c:document.createElement('canvas')}; _tiles.set(k,o); } const W=Math.ceil((box[2]-box[0])*lv), H=Math.ceil((box[3]-box[1])*lv); if(o.c.width!==W||o.c.height!==H){ o.c.width=W; o.c.height=H; }
    _bake(o.c,lv,w.wx+box[0],w.wy+box[1],fn); o.lv=lv; o.sig=sig; o.at=_tFrame; o.next=(id==='b'&&grid[y][x].type==='house'?36:9)+((x*7+y*13)%6); o.box=box;
    if(!must){ _tTime+=performance.now()-t0; if(_tTime>2) _tBudget=_tSharp=0; } }                     // höchstens rund 2 ms je Bild fürs Auffrischen
  if(o.lv<lv) _softLeft=true;
  o.used=_tFrame; ctx.drawImage(o.c,cam.x+(w.wx+o.box[0])*s,cam.y+(w.wy+o.box[1])*s,o.c.width/o.lv*s,o.c.height/o.lv*s); }
const _ROCKBOX=[-34,-24,34,44], _HILLBOX=[-36,-44,36,40];
function drawRocksCached(x,y){ if(cam.scale>1.4) return drawRocksAt(x,y); _tile('r',x,y,_ROCKBOX,grid[y][x].terr,false,()=>drawRocksAt(x,y)); }
function drawObjectsCached(x,y){ const c=grid[y][x], t=c.type;
  if(!_tOn||SILH||_DIRECT.test(t)) return drawObjects(x,y);
  const f=(BUILD[t]&&BUILD[t].foot)||[1,1], n=(a,b)=>inBounds(a,b)?grid[b][a].type:'', nb=t==='wall'||t==='tower'||t==='gate'?n(x-1,y)+n(x+1,y)+n(x,y-1)+n(x,y+1):'';
  _tile('b',x,y,[-(f[1]*TW/2)-26,t==='column'||f[0]>2?-150:-112,f[0]*TW/2+34,(f[0]+f[1])*TH/2+16],t+(c.lvl|0)+(c.staffed?1:0)+(c.face||'')+(c.flowing?1:0)+(c.fireRisk?1:0)+(c.collapseRisk?1:0)+(c.plagueRisk?1:0)+nb,true,()=>{ drawObjects(x,y); litSprite(x,y); }); }
