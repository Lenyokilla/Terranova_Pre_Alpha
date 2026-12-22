/* TERRA · wildlife.js  — gekapselt, kollisionssicher */
(function () {
  'use strict';

  // Alle Tierwelt-Daten sind jetzt PRIVAT -> keine globale Kollision mehr moeglich
  let sheep = [], birds = [], herdAnchor = null;
  let ducks = [], duckAnchor = null;
  let fish = [];
  let butterflies = [];

  function isPassableForSheep(gx, gy) {
    const x = Math.floor(gx), y = Math.floor(gy);
    if (!inBounds(x, y)) return false;
    const t = grid[y][x];
    return (t.terr === 'grass' || t.terr === 'meadow') && t.type === 'empty';
  }
  function elevAt(gx, gy) {
    const x = Math.floor(gx), y = Math.floor(gy);
    const t = inBounds(x, y) ? grid[y][x] : null;
    return t ? (TERR[t.terr] || TERR.grass).elev : 0;
  }
  function randGrass() {
    for (let i = 0; i < 30; i++) {
      const x = (Math.random() * GRID) | 0, y = (Math.random() * GRID) | 0;
      const t = grid[y][x];
      if ((t.terr === 'grass' || t.terr === 'meadow') && t.type === 'empty') return { x, y };
    }
    return { x: GRID >> 1, y: GRID >> 1 };
  }
  function randWater() {
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() * GRID) | 0, y = (Math.random() * GRID) | 0;
      if (grid[y][x] && grid[y][x].terr === 'water') return { x, y };
    }
    return null;
  }
  function randMeadow() {
    for (let i = 0; i < 30; i++) {
      const x = (Math.random() * GRID) | 0, y = (Math.random() * GRID) | 0;
      if (grid[y][x] && grid[y][x].terr === 'meadow' && grid[y][x].type === 'empty') return { x, y };
    }
    return null;
  }

  function initSheep() {
    sheep.length = 0;
    const c = randGrass();
    herdAnchor = { x: c.x, y: c.y, tx: c.x, ty: c.y };
    const n = 5 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) {
      sheep.push({ gx: c.x, gy: c.y, offx: (Math.random()-0.5)*1.6, offy: (Math.random()-0.5)*1.6,
        sp: 0.30 + Math.random()*0.18, bob: Math.random()*6, moving: false });
    }
  }
  // Ein Feld gilt als "besiedelt", wenn es kein leeres Naturfeld ist (Gebäude ODER Straße).
  function settledNear(gx, gy, r) {
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = x0+dx, y = y0+dy;
      if (!inBounds(x, y)) continue;
      const tp = grid[y][x].type;
      if (tp && tp !== 'empty') return true;
    }
    return false;
  }
  // Entfernte, unbesiedelte Weide suchen -> Herde wandert sichtbar & meidet bewohnte Gegenden.
  function farPasture() {
    for (let r = 4; r >= 2; r--) {
      for (let i = 0; i < 24; i++) {
        const x = (Math.random()*GRID)|0, y = (Math.random()*GRID)|0, t = grid[y][x];
        if ((t.terr === 'grass' || t.terr === 'meadow') && t.type === 'empty' && !settledNear(x, y, r))
          return { x, y };
      }
    }
    return randGrass();
  }
  // Abstoßungsvektor von besiedelten Feldern in der Nähe (1/r²-Gewichtung).
  function repel(gx, gy, r) {
    let rx = 0, ry = 0;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (!dx && !dy) continue;
      const x = x0+dx, y = y0+dy;
      if (!inBounds(x, y)) continue;
      const tp = grid[y][x].type;
      if (tp && tp !== 'empty') { const dd = dx*dx + dy*dy; rx -= dx/dd; ry -= dy/dd; }
    }
    return { rx, ry };
  }
  function updateHerds(dt) {
    if (!herdAnchor) return;
    const a = herdAnchor;
    const rep = repel(a.x, a.y, 3);                       // von Bebauung wegdrücken
    const reached = Math.hypot(a.tx - a.x, a.ty - a.y) < 0.5;
    if (reached && !(rep.rx || rep.ry)) { const g = farPasture(); a.tx = g.x; a.ty = g.y; }
    let dx = (a.tx - a.x) + rep.rx*2.4, dy = (a.ty - a.y) + rep.ry*2.4;
    const d = Math.hypot(dx, dy) || 1;
    const stepX = (dx/d)*0.30*dt, stepY = (dy/d)*0.30*dt; // steter Grundlauf -> Zeitraffer klar sichtbar
    if (isPassableForSheep(a.x+stepX, a.y+stepY)) { a.x += stepX; a.y += stepY; }
    else { const g = farPasture(); a.tx = g.x; a.ty = g.y; }
    for (const s of sheep) {
      const px = a.x + s.offx, py = a.y + s.offy;
      const sdx = px - s.gx, sdy = py - s.gy, sd = Math.hypot(sdx, sdy);
      s.moving = sd > 0.10;
      if (s.moving) {
        const nextX = s.gx + (sdx/sd)*s.sp*dt, nextY = s.gy + (sdy/sd)*s.sp*dt;
        if (isPassableForSheep(nextX, nextY)) { s.gx = nextX; s.gy = nextY; }
        else { s.moving = false; }
      }
    }
  }
  function drawSheep(s) {
    const sc = cam.scale, e = elevAt(s.gx, s.gy);
    const p = project(s.gx+0.5, s.gy+0.5), lift = e*STEP*sc;
    let bob = s.moving ? (1-Math.cos(animT*2.2+s.bob))*0.8*sc : Math.sin(animT*0.8+s.bob)*0.15*sc;
    ctx.fillStyle='rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(p.x,p.y-lift,5*sc,2.4*sc,0,0,7); ctx.fill();
    ctx.fillStyle='#ece6da'; ctx.beginPath(); ctx.ellipse(p.x,p.y-lift-3.2*sc+bob,4.6*sc,3.1*sc,0,0,7); ctx.fill();
    ctx.fillStyle='#3c3228'; ctx.beginPath(); ctx.arc(p.x+3.4*sc,p.y-lift-4.2*sc+bob,1.7*sc,0,7); ctx.fill();
  }

  // ---- Vogelschwärme in V-Formation (mit Bodenschatten), nachts in der Ruhe ----
  function newFlock(spread) {
    const n = 5 + (Math.random() * 7 | 0), sp = 0.8 + Math.random() * 0.5;
    const ang = -0.35 + Math.random() * 0.7;                               // grob mit dem Wind (nach +gx)
    const f = { gx: spread ? Math.random() * GRID : -6 - Math.random() * 8, gy: Math.random() * GRID,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, h: 95 + Math.random() * 60, m: [] };
    for (let i = 0; i < n; i++) { const k = (i + 1) >> 1, side = i % 2 ? 1 : -1;
      f.m.push({ b: -k * 0.55, l: side * k * 0.42, ph: Math.random() * 6.3, dh: (Math.random() - 0.5) * 8 }); }
    return f;
  }
  function initBirds() { birds.length = 0; for (let i = 0; i < 3; i++) birds.push(newFlock(true)); initGulls(); }
  function updateBirds(dt) {
    for (let i = 0; i < birds.length; i++) { const f = birds[i];
      f.gx += f.vx * dt * (0.8 + ENV.wind * 0.3); f.gy += f.vy * dt;
      if (f.gx > GRID + 8 || f.gy > GRID + 8 || f.gy < -8) birds[i] = newFlock(false); }
    updateGulls(dt);
  }
  function birdShape(x, y, sc, flap, col) {
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1.2 * sc); ctx.lineCap = 'round';
    const w = 4.6 * sc, f = flap * 2.8 * sc;
    ctx.beginPath(); ctx.moveTo(x - w, y + f); ctx.quadraticCurveTo(x - w * 0.45, y - 1.6 * sc - f * 0.3, x, y);
    ctx.quadraticCurveTo(x + w * 0.45, y - 1.6 * sc - f * 0.3, x + w, y + f); ctx.stroke();
  }
  function drawBirds() {
    const sc = cam.scale, vis = 1 - Math.min(1, ENV.night * 1.6);
    if (vis > 0.05) for (const f of birds) {
      const nx = f.vx / Math.hypot(f.vx, f.vy), ny = f.vy / Math.hypot(f.vx, f.vy);
      for (const m of f.m) {
        const gx = f.gx + nx * m.b - ny * m.l, gy = f.gy + ny * m.b + nx * m.l;
        const p = project(gx + 0.5, gy + 0.5), y = p.y - (f.h + m.dh) * sc;
        if (ENV.daylight > 0.3) { ctx.fillStyle = 'rgba(20,24,30,' + (0.12 * ENV.daylight * vis).toFixed(3) + ')';   // Schatten am Boden
          ctx.beginPath(); ctx.ellipse(p.x + 14 * sc, p.y + 9 * sc, 2.6 * sc, 0.9 * sc, 0, 0, 7); ctx.fill(); }
        ctx.globalAlpha = vis; birdShape(p.x, y, sc * 0.9, Math.sin(animT * 8 + m.ph), 'rgba(34,30,28,.8)'); ctx.globalAlpha = 1;
      }
    }
    drawGulls();
  }
  // ---- Möwen: kreisen über dem Wasser, bevorzugt bei Fischern ----
  let gulls = [];
  function initGulls() {
    gulls = []; const spots = [];
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (grid[y][x].type === 'fisher') spots.push({ x, y });
    for (let i = 0; i < 2 && spots.length < 3; i++) { const w = randWater(); if (w) spots.push(w); }
    for (const sp of spots.slice(0, 4)) for (let k = 0; k < 2 + (Math.random() * 2 | 0); k++)
      gulls.push({ cx: sp.x + 0.5, cy: sp.y + 0.5, r: 0.8 + Math.random() * 1.2, a: Math.random() * 6.3, w: (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.4), h: 35 + Math.random() * 30, ph: Math.random() * 6 });
  }
  function updateGulls(dt) { for (const g of gulls) g.a += g.w * dt; if (Math.random() < 0.0005) initGulls(); }
  function drawGulls() {
    const sc = cam.scale, vis = 1 - Math.min(1, ENV.night * 1.6); if (vis < 0.05) return;
    for (const g of gulls) {
      const gx = g.cx + Math.cos(g.a) * g.r, gy = g.cy + Math.sin(g.a) * g.r * 0.8, p = project(gx, gy);
      const glide = Math.sin(animT * 0.7 + g.ph) > 0.2, flap = glide ? 0.15 : Math.sin(animT * 7 + g.ph);
      const y = p.y - (g.h + Math.sin(animT * 0.9 + g.ph) * 6) * sc;
      ctx.globalAlpha = vis;
      birdShape(p.x, y, sc * 1.05, flap, 'rgba(110,116,124,.9)');
      ctx.strokeStyle = 'rgba(250,250,248,.95)'; ctx.lineWidth = Math.max(1, 1.4 * sc);
      ctx.beginPath(); ctx.moveTo(p.x - 2.4 * sc, y + flap * 1.2 * sc); ctx.lineTo(p.x, y); ctx.lineTo(p.x + 2.4 * sc, y + flap * 1.2 * sc); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // ---- Lastkähne mit Segel: fahren Flüsse und Seen entlang (nicht unter Brücken hindurch) ----
  let barges = [];
  const bargeOk = (x, y) => inBounds(x, y) && grid[y][x].terr === 'water' && grid[y][x].type === 'empty';
  function initBarges() {
    barges = []; let n = 0;
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (grid[y][x].terr === 'water') n++;
    const want = n > 160 ? 3 : n > 50 ? 2 : n > 20 ? 1 : 0;
    for (let i = 0; i < want; i++) { const w = randWater(); if (!w || !bargeOk(w.x, w.y)) continue;
      barges.push({ gx: w.x, gy: w.y, tx: w.x, ty: w.y, dx: 1, dy: 0, sp: 0.35 + Math.random() * 0.2, ph: Math.random() * 6, sail: Math.random() < 0.5 ? '#b8442e' : '#e9e1cf', wait: 0 }); }
  }
  function updateBarges(dt) {
    for (const b of barges) {
      if (!bargeOk(b.tx, b.ty)) { const w = randWater(); if (w && bargeOk(w.x, w.y)) { b.gx = b.tx = w.x; b.gy = b.ty = w.y; } continue; }
      if (b.wait > 0) { b.wait -= dt; continue; }
      const ex = b.tx - b.gx, ey = b.ty - b.gy, d = Math.hypot(ex, ey), st = b.sp * dt * (0.7 + ENV.wind * 0.5);
      if (d > st) { b.gx += ex / d * st; b.gy += ey / d * st; continue; }
      b.gx = b.tx; b.gy = b.ty;
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, y]) => bargeOk(b.tx + x, b.ty + y));
      if (!opts.length) continue;
      const fwd = opts.filter(([x, y]) => !(x === -b.dx && y === -b.dy));
      const pick = (fwd.length ? (fwd.find(([x, y]) => x === b.dx && y === b.dy && Math.random() < 0.75) || fwd[Math.random() * fwd.length | 0]) : opts[0]);
      if (!fwd.length) b.wait = 2 + Math.random() * 3;                    // Sackgasse: kurz liegen, dann wenden
      b.dx = pick[0]; b.dy = pick[1]; b.tx += b.dx; b.ty += b.dy;
    }
  }
  function drawBarge(b) {
    const s = cam.scale * 1.15, p = project(b.gx + 0.5, b.gy + 0.5);
    const bob = Math.sin(animT * 2 + b.ph) * 0.9 * s;
    const ax = project(b.dx, b.dy), o = project(0, 0); let ux = ax.x - o.x, uy = ax.y - o.y; const L = Math.hypot(ux, uy); ux /= L; uy /= L;
    const ang = Math.atan2(uy, ux);
    ctx.fillStyle = 'rgba(255,255,255,.16)';                                    // Bugwelle / Kielwasser
    ctx.beginPath(); ctx.ellipse(p.x - ux * 6 * s, p.y - uy * 6 * s + 3 * s, 12 * s, 3 * s, ang * 0.5, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(1 * s, 2.5 * s, 12 * s, 3.2 * s, ang * 0.5, 0, 7); ctx.fill();
    ctx.rotate(ang * 0.5);                                                       // Rumpf grob in Fahrtrichtung
    ctx.fillStyle = '#5a3f26'; ctx.beginPath(); ctx.moveTo(-12 * s, -1 * s); ctx.quadraticCurveTo(-12 * s, 3.6 * s, 0, 4.4 * s);
    ctx.quadraticCurveTo(12 * s, 3.6 * s, 13.5 * s, -2 * s); ctx.quadraticCurveTo(0, 1.6 * s, -12 * s, -1 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a5532'; ctx.beginPath(); ctx.moveTo(-12 * s, -1 * s); ctx.quadraticCurveTo(0, -2.4 * s, 13.5 * s, -2 * s); ctx.quadraticCurveTo(0, 1.4 * s, -12 * s, -1 * s); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 4; i++) { const x = -7 * s + i * 3.2 * s;                // Amphoren-Ladung
      ctx.fillStyle = i % 2 ? '#b0683e' : '#c27a48'; ctx.beginPath(); ctx.ellipse(x, -2.4 * s, 1.2 * s, 1.8 * s, 0, 0, 7); ctx.fill(); }
    ctx.restore();
    // Mast und Segel (aufrecht, bläht sich im Wind)
    const mx = p.x + ux * 2 * s, my = p.y + bob - 1 * s, H = 20 * s, bl = (0.5 + ENV.wind) * 2.2 * s;
    ctx.strokeStyle = '#4a3220'; ctx.lineWidth = Math.max(1, 1 * s); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, my - H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx - 6 * s, my - H + 1.5 * s); ctx.lineTo(mx + 6 * s, my - H + 1.5 * s); ctx.stroke();   // Rah
    ctx.fillStyle = b.sail; ctx.beginPath(); ctx.moveTo(mx - 6 * s, my - H + 1.5 * s); ctx.lineTo(mx + 6 * s, my - H + 1.5 * s);
    ctx.quadraticCurveTo(mx + 6 * s + bl, my - H * 0.55, mx + 5.5 * s, my - 6 * s); ctx.lineTo(mx - 5.5 * s, my - 6 * s);
    ctx.quadraticCurveTo(mx - 6 * s + bl, my - H * 0.55, mx - 6 * s, my - H + 1.5 * s); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(mx - 0.6 * s, my - H + 1.5 * s, 1.2 * s, H - 7.5 * s);
    if (b.sail === '#e9e1cf') { ctx.fillStyle = '#b8442e'; ctx.fillRect(mx - 6 * s + bl * 0.4, my - H * 0.62, 12 * s, 1.6 * s); }
    // Schiffer am Heck
    const hx = p.x - ux * 9 * s, hy = p.y + bob - uy * 9 * s - 1 * s;
    ctx.fillStyle = '#c9b591'; ctx.fillRect(hx - 1.2 * s, hy - 5 * s, 2.4 * s, 4.4 * s);
    ctx.fillStyle = '#caa07a'; ctx.beginPath(); ctx.arc(hx, hy - 6.4 * s, 1.5 * s, 0, 7); ctx.fill();
  }

  function initDucks() {
    ducks.length = 0;
    const c = randWater(); if (!c) return;
    duckAnchor = { x: c.x, y: c.y, tx: c.x, ty: c.y };
    const n = 3 + (Math.random()*3|0);
    for (let i = 0; i < n; i++)
      ducks.push({ gx: c.x, gy: c.y, offx: -i*0.4-(Math.random()*0.2), offy: (Math.random()-0.5)*0.3,
        sp: 0.10+Math.random()*0.05, isMother: i === 0 });
  }
  function updateDucks(dt) {
    if (!duckAnchor) return;
    const a = duckAnchor; const dx = a.tx-a.x, dy = a.ty-a.y, d = Math.hypot(dx, dy);
    if (d < 0.4) { const w = randWater(); if (w) { a.tx = w.x; a.ty = w.y; } }
    else {
      const nX = a.x+(dx/d)*0.1*dt, nY = a.y+(dy/d)*0.1*dt;
      if (inBounds(Math.floor(nX),Math.floor(nY)) && grid[Math.floor(nY)][Math.floor(nX)].terr==='water') { a.x=nX; a.y=nY; }
      else { const w = randWater(); if (w) { a.tx = w.x; a.ty = w.y; } }
    }
    for (const dck of ducks) {
      const px = a.x+dck.offx, py = a.y+dck.offy;
      const sdx = px-dck.gx, sdy = py-dck.gy, sd = Math.hypot(sdx, sdy);
      if (sd > 0.08) { dck.gx += (sdx/sd)*dck.sp*dt; dck.gy += (sdy/sd)*dck.sp*dt; }
    }
  }
  function drawDucks() {
    if (!ducks.length) return;
    const sc = cam.scale;
    for (const dck of ducks) {
      const e = elevAt(dck.gx, dck.gy), p = project(dck.gx+0.5, dck.gy+0.5), lift = e*STEP*sc;
      const bob = Math.sin(animT*2+dck.gx)*0.6*sc;
      ctx.strokeStyle='rgba(255,255,255,0.25)'; ctx.lineWidth=Math.max(0.8,1*sc); ctx.beginPath();
      ctx.moveTo(p.x-4*sc,p.y-lift+bob+2*sc); ctx.lineTo(p.x-8*sc,p.y-lift+bob);
      ctx.moveTo(p.x-4*sc,p.y-lift+bob-2*sc); ctx.lineTo(p.x-8*sc,p.y-lift+bob); ctx.stroke();
      ctx.fillStyle = dck.isMother ? '#ffffff' : '#ccaa77'; ctx.beginPath();
      ctx.ellipse(p.x,p.y-lift-1*sc+bob, dck.isMother?3.2*sc:1.8*sc, dck.isMother?2.2*sc:1.3*sc,0,0,7); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x+(dck.isMother?2.5:1.5)*sc, p.y-lift-(dck.isMother?2.8:1.8)*sc+bob, dck.isMother?1.2*sc:0.8*sc,0,7); ctx.fill();
    }
  }

  function initFish() {
    fish.length = 0;
    for (let s = 0; s < 3; s++) {
      const c = randWater(); if (!c) continue;
      const numInSwarm = 4 + (Math.random()*4|0), swarmId = Math.random()*10;
      for (let i = 0; i < numInSwarm; i++)
        fish.push({ gx: c.x+(Math.random()-0.5)*0.8, gy: c.y+(Math.random()-0.5)*0.8,
          cx: c.x, cy: c.y, angle: Math.random()*Math.PI*2, sp: 0.3+Math.random()*0.2, swarmId });
    }
  }
  function updateFish(dt) {
    for (const f of fish) {
      f.angle += f.sp*0.5*dt;
      const radius = 0.4 + Math.sin(animT+f.swarmId)*0.15;
      f.gx = f.cx + Math.cos(f.angle)*radius; f.gy = f.cy + Math.sin(f.angle)*radius;
    }
  }
  function drawFish() {
    if (!fish.length) return;
    const sc = cam.scale;
    for (const f of fish) {
      const p = project(f.gx+0.5, f.gy+0.5);
      const flash = Math.sin(animT*4+f.angle) > 0.4 ? 0.7 : 0.2;
      ctx.fillStyle = `rgba(140, 210, 230, ${flash})`; ctx.beginPath();
      ctx.ellipse(p.x,p.y,2*sc,0.8*sc,f.angle+Math.PI/2,0,7); ctx.fill();
    }
  }

  function initButterflies() {
    butterflies.length = 0;
    for (let i = 0; i < 12; i++) {
      const m = randMeadow(); if (!m) continue;
      butterflies.push({ gx: m.x+0.5, gy: m.y+0.5, sx: m.x+0.5, sy: m.y+0.5,
        color: ['#ff66cc','#ffcc00','#33ccff'][Math.random()*3|0], seed: Math.random()*100 });
    }
  }
  function updateButterflies(dt) {
    for (const b of butterflies) {
      const t = animT*2 + b.seed;
      b.gx = b.sx + Math.sin(t*1.7)*0.4 + Math.cos(t*0.7)*0.2;
      b.gy = b.sy + Math.cos(t*1.3)*0.4 + Math.sin(t*2.1)*0.2;
    }
  }
  function drawButterflies() {
    if (!butterflies.length) return;
    const sc = cam.scale;
    for (const b of butterflies) {
      const e = elevAt(b.gx, b.gy), p = project(b.gx, b.gy), lift = (e*STEP+6)*sc;
      const flap = Math.abs(Math.sin(animT*18+b.seed))*1.5*sc;
      ctx.fillStyle = b.color;
      ctx.fillRect(p.x-flap, p.y-lift, flap, 1.5*sc);
      ctx.fillRect(p.x, p.y-lift, flap, 1.5*sc);
    }
  }

  function initAllWildlife() { initSheep(); initBirds(); initDucks(); initFish(); initButterflies(); initBarges(); }
  function updateAllWildlife(dt) { updateHerds(dt); updateBirds(dt); updateDucks(dt); updateFish(dt); updateButterflies(dt); updateBarges(dt); }
  function drawAllWildlife() { drawFish(); drawDucks(); drawButterflies(); drawBirds(); }
  // Schafe NICHT hier zeichnen -> sie werden im tiefensortierten Objekt-Pass (render.js)
  // zusammen mit Gebäuden gezeichnet, damit sie korrekt verdeckt werden.

  // Nur diese Funktionen nach aussen geben:
  window.initAllWildlife   = initAllWildlife;
  window.updateAllWildlife = updateAllWildlife;
  window.drawAllWildlife   = drawAllWildlife;
  window.getCritters       = () => sheep;   // Live-Liste für die Tiefensortierung
  window.drawSheepOne      = drawSheep;
  window.getBarges         = () => barges;
  window.drawBargeOne      = drawBarge;     // ein Schaf zeichnen (von render.js aufgerufen)
})();
