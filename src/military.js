/* TERRA · military.js
   ============================================================
   MILITÄR & BEFESTIGUNG
   ------------------------------------------------------------
   In sich geschlossenes Modul (lädt VOR input.js, damit das Baumenü
   die neuen Gebäude sieht). Es ergänzt:

   • Stadtmauer (wall)  — wird wie eine Straße per Ziehen gebaut, blockiert
     Wanderer & Einheiten. Benachbarte Mauern/Tore/Türme verschmelzen optisch.
   • Wachturm (tower)   — hoher, gezinnter Eckturm (1 Wache), blockiert ebenfalls.
   • Stadttor (gate)    — gezinntes Torhaus mit Durchlass; bleibt begehbar
     (Siedler & Einheiten dürfen hindurch).
   • Kaserne (barracks) — großes 3×3-Kastell. Sobald besetzt, stellt es EINE
     Kohorte (MIL_UNIT_N Legionäre) auf, die im Hof paradiert. Der Spieler
     wählt die Kohorte mit Antippen aus und schickt sie per Antippen eines
     Ziels quer über Land (eigene Landpfad-Suche, keine Straßenbindung).

   Einheiten leben in der globalen Liste `units` (parallel zu `walkers`),
   bewegen sich feldweise mit derselben Interpolation wie die Träger
   (from/dx/dy/prog, Übernahme in commitMoves) und werden tiefensortiert
   im Objekt-Pass gezeichnet. Sie werden — wie Läufer — beim Laden neu
   aufgestellt (keine Save-Änderung nötig).

   Hooks in bestehenden Dateien (additiv, minimal):
     sim.js     → tick(): tickUnits() · commitMoves(): commitUnitMoves() · loop(): Einheiten-prog
     render.js  → drawObjects(): militärische Bauten · Pass 2: Einheiten · Auswahlring
     input.js   → CATS: Kategorie „Militär" · Mauer-Ziehen · Einheiten-Auswahl/Befehl
     system.js  → describeTile(): describeMilitary()
   ============================================================ */

// ---- Kennzahlen ----
const MIL_UNIT_N      = 8;    // Legionäre je Kohorte (Sichtbarkeit im Feld)
const MIL_TRAIN_TICKS = 28;   // Ticks, bis eine besetzte Kaserne ihre Kohorte aufgestellt hat
const MIL_WALL_H      = 14;   // Bauhöhe der Stadtmauer (Welt-px)
const MIL_TOWER_H     = 31;   // Bauhöhe des Wachturms
const MIL_GATE_H      = 27;   // Bauhöhe des Torhauses
const MIL_MARS        = '#9c3424';  // Mars-Rot (Banner / Tünche / Kohorten-Akzent)

// ---- Registrierung in den zentralen Tabellen (wie config.js es tut) ----
BUILD.wall     = { label:'Stadtmauer', glyph:'🧱',  cost:8,   up:0, military:true, fort:true };
BUILD.tower    = { label:'Wachturm',   glyph:'🗼',  cost:45,  up:1, military:true, fort:true, jobs:1 };
BUILD.gate     = { label:'Stadttor',   glyph:'🚪',  cost:60,  up:1, military:true, fort:true };
BUILD.barracks = { label:'Kaserne',    glyph:'🛡️', cost:220, up:5, military:true, jobs:6, foot:[3,3] };
LABOR.tower    = [1,2];        // 1 Wache, Priorität wie Forum/Tempel
LABOR.barracks = [6,2];        // 6 Mann Stammbesatzung
B3D.barracks   = { wcol:MIL_MARS };
B3D.tower      = { wcol:MIL_MARS };
// Befestigung & Militär im Baumenü vor 'Abriss' einsortieren
if (typeof ORDER !== 'undefined') ORDER.splice(ORDER.indexOf('raze'), 0, 'wall','tower','gate','barracks');

// Welche Zelltypen sind militärische Bauten (für Render-/Beschreibungs-Weichen)?
const MIL_BUILDING = { wall:true, tower:true, gate:true, barracks:true };

// ============================================================
//  EINHEITEN-ZUSTAND
// ============================================================
let units = [];          // aktive Kohorten (parallel zu walkers)
let selectedUnit = null; // aktuell ausgewählte Kohorte (Befehlsmodus)

// Begehbares Marschland: flaches/erhöhtes Bauland (kein Wasser/Berg/Fels/Marmor)
// und entweder frei, Straße oder ein Tor. Mauern, Türme & Gebäude blockieren.
function milWalkable(x, y) {
  if (!inBounds(x, y)) return false;
  const t = grid[y][x], td = TERR[t.terr] || TERR.grass;
  if (td.build === false) return false;                 // Wasser/Berg/Fels/Marmor
  const b = t.type;
  return b === 'empty' || b === 'road' || b === 'roadblock' || b === 'gate';  // frei · Straße · Tor (Mauer/Turm/Gebäude blocken)
}

// nächstgelegenes begehbares Ziel finden (falls auf ein Gebäude/Mauer getippt wird)
function milSnapTarget(x, y) {
  if (milWalkable(x, y)) return [x, y];
  let best = null, bd = 1e9;
  for (let r = 1; r <= 3 && !best; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (!milWalkable(nx, ny)) continue;
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < bd) { bd = d; best = [nx, ny]; }
    }
  }
  return best;
}

// BFS über begehbares Land vom Start- zum Zielfeld (keine Straßenbindung)
function findLandPath(sx, sy, tx, ty) {
  if (!milWalkable(tx, ty)) return null;
  if (sx === tx && sy === ty) return [[sx, sy]];
  const q = [[sx, sy]], prev = {}, seen = new Set([sx + ',' + sy]);
  prev[sx + ',' + sy] = null;
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) {
      const path = []; let cur = [x, y];
      while (cur) { path.unshift(cur); cur = prev[cur[0] + ',' + cur[1]]; }
      return path;
    }
    for (const [nx, ny] of neighbors(x, y)) {
      if (!milWalkable(nx, ny)) continue;
      const k = nx + ',' + ny;
      if (seen.has(k)) continue;
      seen.add(k); prev[k] = [x, y]; q.push([nx, ny]);
    }
  }
  return null;   // Ziel nicht erreichbar (z.B. von Mauern eingeschlossen)
}

// Kohorte auf ein Feld befehligen (Spieler-Antippen)
function commandUnit(u, gx, gy) {
  const snap = milSnapTarget(gx, gy);
  if (!snap) { if (typeof flash === 'function') flash('Dorthin führt kein Weg'); return false; }
  const path = findLandPath(Math.round(u.x), Math.round(u.y), snap[0], snap[1]);
  if (!path || path.length < 2) {
    if (typeof flash === 'function') flash(path ? 'Die Kohorte steht bereits dort' : 'Kein Landweg zum Ziel');
    return false;
  }
  u.path = path; u.pi = 0; u.target = [snap[0], snap[1]];
  if (typeof flash === 'function') flash('Kohorte marschiert ⚔');
  if (typeof sfxClick === 'function') sfxClick();
  return true;
}

// Einheit unter einem (Gitter-)Feld finden — für die Auswahl per Antippen
function unitAt(gx, gy) {
  for (const u of units) if (Math.round(u.x) === gx && Math.round(u.y) === gy) return u;
  // etwas Toleranz: auch direkte Nachbarfelder akzeptieren (Finger-Treffer)
  for (const u of units) if (Math.abs(Math.round(u.x) - gx) + Math.abs(Math.round(u.y) - gy) <= 1) return u;
  return null;
}

// stabile Formations-Versätze (kleine Gitterabstände um den Truppenmittelpunkt)
function milFormation(n) {
  const out = [], cols = Math.min(4, n), rows = Math.ceil(n / cols);
  let i = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols && i < n; c++, i++) {
    const ox = (c - (cols - 1) / 2) * 0.20;
    const oy = (r - (rows - 1) / 2) * 0.20;
    out.push({ ox, oy });
  }
  return out;
}

// freies begehbares Feld neben dem Kaserne-Footprint (Aufstellungsplatz)
function barracksMuster(ax, ay, foot) {
  const [w, h] = foot;
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
    const inside = (i >= 0 && i < w && j >= 0 && j < h);
    if (inside) continue;
    const x = ax + i, y = ay + j;
    if (milWalkable(x, y)) return [x, y];
  }
  return null;
}

// ---- Tick: Kasernen stellen Kohorten auf, Einheiten marschieren ----
function tickUnits() {
  if (typeof units === 'undefined') return;

  // 1) Kasernen aufstellen / pflegen
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const c = grid[y][x];
    if (c.type !== 'barracks' || !c.master) continue;        // nur Anker-Kachel
    const has = units.some(u => u.home && u.home[0] === x && u.home[1] === y);
    if (has) { c.milTrain = 0; continue; }
    if (!c.staffed) { c.milTrain = 0; continue; }            // unbesetzt -> keine Aufstellung
    c.milTrain = (c.milTrain || 0) + 1;
    if (c.milTrain >= MIL_TRAIN_TICKS) {
      c.milTrain = 0;
      const def = BUILD.barracks, foot = def.foot;
      const m = barracksMuster(x, y, foot);
      if (m) {
        units.push({
          x: m[0], y: m[1], home: [x, y], n: MIL_UNIT_N,
          path: null, pi: 0, target: null,
          from: null, dx: 0, dy: 0, tx: null, ty: null, prog: 0,
          form: milFormation(MIL_UNIT_N), ph: Math.random() * 6.283
        });
        if (typeof flash === 'function') flash('🛡️ Eine neue Kohorte ist aufgestellt');
      }
    }
  }

  // 2) verwaiste Einheiten (Kaserne abgerissen) auflösen
  for (let i = units.length - 1; i >= 0; i--) {
    const h = units[i].home;
    if (!h || !inBounds(h[0], h[1]) || grid[h[1]][h[0]].type !== 'barracks') {
      if (selectedUnit === units[i]) selectedUnit = null;
      units.splice(i, 1);
    }
  }

  // 3) Marsch: ein Feld je Tick entlang des Landpfads (Interpolation via prog)
  for (const u of units) {
    if (!u.path) { u.dx = 0; u.dy = 0; u.from = null; continue; }
    if (u.pi >= u.path.length - 1) { u.path = null; u.target = null; u.dx = 0; u.dy = 0; u.from = null; continue; }
    const [nx, ny] = u.path[u.pi + 1];
    u.dx = nx - u.x; u.dy = ny - u.y; u.from = [u.x, u.y];
    u.prog = 0; u.tx = nx; u.ty = ny; u.pi++;
  }
}

// Positionen nach der Bewegung übernehmen (von commitMoves aufgerufen)
function commitUnitMoves() {
  if (typeof units === 'undefined') return;
  for (const u of units) {
    if (u.tx != null) { u.x = u.tx; u.y = u.ty; u.tx = u.ty = null; u.dx = 0; u.dy = 0; }
  }
}

// Render/Loop dürfen die Liste lesen
function getUnits() { return (typeof units !== 'undefined') ? units : []; }

// ============================================================
//  ZEICHNEN — Befestigung (Vorbild: Aurelianische Mauer)
//  Schmales Mauerband mit Wehrgang, das sich mit Mauer, Turm und Tor nebenan
//  verbindet; schlanke Vierecktürme sitzen direkt in der Mauer; Tore stehen
//  zwischen zwei Flankentürmen und haben eine echte Durchfahrt.
//  u/v = Lage im Feld (0..1), Höhen in Welt-px.
// ============================================================
const FORT_W  = 0.12;          // halbe Mauerdicke (Feldbreiten)
const FORT_TW = 0.20;          // halbe Turmbreite
const FORT_STONE = '#cdbf9f', FORT_BRICK = '#a8643f';
const GATE_A0 = 0.31, GATE_A1 = 0.69, GATE_B = 0.16, GATE_SPRING = 13, GATE_RISE = 6.5;   // Durchfahrt und halbe Tiefe des Torbaus

function _fortType(x, y) { const t = inBounds(x, y) ? grid[y][x].type : ''; return t === 'wall' || t === 'tower' || t === 'gate' ? t : ''; }
// Verlauf der Mauer am Tor: 'x' oder 'y' (die Durchfahrt liegt quer dazu)
function gateAxis(x, y) {
  const w = (a, b) => _fortType(a, b) ? 1 : 0, r = (a, b) => roadNbr(a, b) ? 1 : 0;
  const ax = 2 * (w(x - 1, y) + w(x + 1, y)) + r(x, y - 1) + r(x, y + 1), ay = 2 * (w(x, y - 1) + w(x, y + 1)) + r(x - 1, y) + r(x + 1, y);
  return ay > ax ? 'y' : 'x';
}
// führt eine Straße durch das Tor? (dann liegt Pflaster darunter)
function gateRoad(x, y) { return gateAxis(x, y) === 'x' ? roadNbr(x, y - 1) || roadNbr(x, y + 1) : roadNbr(x - 1, y) || roadNbr(x + 1, y); }
function _fortLink(x, y, dx, dy) { const t = _fortType(x + dx, y + dy);
  return t === 'gate' ? gateAxis(x + dx, y + dy) === (dx ? 'x' : 'y') : !!t; }
function _fortElev(x, y) { return inBounds(x, y) ? ((TERR[grid[y][x].terr] || TERR.grass).elev || 0) : 0; }
// Anschlüsse eines Feldes; ein Mauerende läuft bis an Wasser, Berg oder Kartenrand weiter
function fortLinks(x, y) {
  const l = { n: _fortLink(x, y, 0, -1), e: _fortLink(x, y, 1, 0), s: _fortLink(x, y, 0, 1), w: _fortLink(x, y, -1, 0) };
  const shut = (a, b) => !inBounds(a, b) || (TERR[grid[b][a].terr] || TERR.grass).build === false;
  if (grid[y][x].type !== 'wall') return l;
  const k = l.n + l.e + l.s + l.w;
  if (!k) { l.e = l.w = true; }
  else if (k === 1) { if (l.n && shut(x, y + 1)) l.s = true; else if (l.s && shut(x, y - 1)) l.n = true; else if (l.e && shut(x - 1, y)) l.w = true; else if (l.w && shut(x + 1, y)) l.e = true; }
  return l;
}
// Umriss-Quader für die Lichtkarte [u0,v0,u1,v1,Höhe]
function fortShape(x, y) {
  const t = grid[y][x].type, a = 0.5 - FORT_W, b = 0.5 + FORT_W, H = MIL_WALL_H + 2;
  if (t === 'gate') { const X = gateAxis(x, y) === 'x', q = (a0, a1, d, h) => X ? [a0, 0.5 - d, a1, 0.5 + d, h] : [0.5 - d, a0, 0.5 + d, a1, h];
    return [q(0, 0.27, 0.23, MIL_GATE_H + 3), q(0.73, 1, 0.23, MIL_GATE_H + 3)]; }
  const l = fortLinks(x, y), out = [];
  if (l.w || l.e) out.push([l.w ? 0 : a, a, l.e ? 1 : b, b, H]);
  if (l.n || l.s) out.push([a, l.n ? 0 : a, b, l.s ? 1 : b, H]);
  if (t === 'tower') out.push([0.5 - FORT_TW, 0.5 - FORT_TW, 0.5 + FORT_TW, 0.5 + FORT_TW, MIL_TOWER_H + 2]);
  return out;
}

// Mauerfläche zwischen zwei Bodenpunkten: Quader mit durchlaufenden Ziegelbändern (opus mixtum)
function _fFace(P, A, B, h0, h1, se, col) {
  const s = cam.scale, k = se ? -0.27 : -0.06, base = col || FORT_STONE;
  const q = (z0, z1, c) => { ctx.fillStyle = c; poly([P(A[0], A[1], z0), P(B[0], B[1], z0), P(B[0], B[1], z1), P(A[0], A[1], z1)]); };
  q(h0, h1, shade(base, k));
  for (let z = 5; z < h1 - 2; z += 6) if (z > h0) q(z, z + 1.3, shade(FORT_BRICK, k));          // Ziegelbänder
  if (s > 0.75) {                                                                               // Stoßfugen, je Lage versetzt
    ctx.strokeStyle = se ? 'rgba(50,34,18,.34)' : 'rgba(84,62,36,.3)'; ctx.lineWidth = Math.max(0.6, 0.5 * s); ctx.beginPath();
    const ax = A[0] !== B[0] ? 0 : 1, lo = Math.min(A[ax], B[ax]), hi = Math.max(A[ax], B[ax]);
    let row = 0;
    for (let z = h0; z < h1 - 1; z += 3, row++) for (let t = Math.ceil(lo * 8) / 8 + (row % 2) * 0.0625; t < hi - 0.01; t += 0.125) {
      const c = ax ? [A[0], t] : [t, A[1]], p = P(c[0], c[1], z), o = P(c[0], c[1], Math.min(h1, z + 2)); ctx.moveTo(p.x, p.y); ctx.lineTo(o.x, o.y); }
    ctx.stroke(); }
  if (!h0) q(0, 1.6, 'rgba(62,66,34,.3)');                                                      // Moos und Schmutz am Fuß
  q(h1 - 1.2, h1, shade(base, k + 0.12));                                                       // Gesims
}
// kleiner Quader ohne Fugen (Zinnen, Gesimse)
function _fBox(P, u0, v0, u1, v1, h0, h1, col) {
  ctx.fillStyle = shade(col, -0.05); poly([P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)]);
  ctx.fillStyle = shade(col, -0.25); poly([P(u1, v1, h0), P(u1, v0, h0), P(u1, v0, h1), P(u1, v1, h1)]);
  ctx.fillStyle = shade(col, 0.16);  poly([P(u0, v0, h1), P(u1, v0, h1), P(u1, v1, h1), P(u0, v1, h1)]);
}
// Zinnenreihe an einer Mauerkante; side: +1 = Brüstung liegt innerhalb (kleinere Koordinate), -1 = umgekehrt
function _fMerlons(P, axis, a, b, c, side, h) {
  const c0 = side > 0 ? c - 0.045 : c, c1 = c0 + 0.045;
  if (axis === 'u') _fBox(P, a, c0, b, c1, h, h + 1, FORT_STONE); else _fBox(P, c0, a, c1, b, h, h + 1, FORT_STONE);
  for (let k = Math.floor(a * 6) - 1; k <= b * 6; k++) { const m0 = Math.max(a, k / 6 + 0.035), m1 = Math.min(b, k / 6 + 0.132); if (m1 - m0 < 0.03) continue;
    if (axis === 'u') _fBox(P, m0, c0, m1, c1, h + 1, h + 3.6, FORT_STONE); else _fBox(P, c0, m0, c1, m1, h + 1, h + 3.6, FORT_STONE); }
}
// Schatten auf dem Boden (innerhalb des Feldes, damit sich Nachbarfelder nicht doppelt abdunkeln)
function _fShadow(P, rects) {
  if (!THUMB) return;
  const c = v => Math.max(0, Math.min(1, v)); ctx.fillStyle = 'rgba(24,16,6,.24)'; ctx.beginPath();
  for (const [u0, v0, u1, v1] of rects) [[u0 - 0.02, v0 - 0.02], [u1 + 0.13, v0 - 0.02], [u1 + 0.13, v1 + 0.05], [u0 - 0.02, v1 + 0.05]].forEach((q, i) => { const p = P(c(q[0]), c(q[1]), 0); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
  ctx.fill();
}
// Mauerstück aus belegten Zellen eines 3×3-Rasters (o[j][i]); ends = offene Stirnseiten am Feldrand
function _fRun(P, o, ends, H, mid) {
  const g = [0, 0.5 - FORT_W, 0.5 + FORT_W, 1], at = (i, j) => i >= 0 && j >= 0 && i < 3 && j < 3 && o[j][i];
  const faces = [], back = [], front = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { if (!o[j][i]) continue;
    const add = (list, axis, c) => { const a = axis === 'u' ? g[i] : g[j], b = axis === 'u' ? g[i + 1] : g[j + 1], l = list.find(f => f.axis === axis && f.c === c && Math.abs(f.b - a) < 1e-6); if (l) l.b = b; else list.push({ axis, c, a, b }); };
    if (j < 2 ? !at(i, j + 1) : ends.s) add(faces, 'u', g[j + 1]);
    if (i < 2 ? !at(i + 1, j) : ends.e) add(faces, 'v', g[i + 1]);
    if (j < 2 && !at(i, j + 1)) add(front, 'u', g[j + 1]);
    if (i < 2 && !at(i + 1, j)) add(front, 'v', g[i + 1]);
    if (j > 0 && !at(i, j - 1)) add(back, 'u', g[j]);
    if (i > 0 && !at(i - 1, j)) add(back, 'v', g[i]); }
  faces.sort((p, q) => (p.a + p.b) / 2 + p.c - (q.a + q.b) / 2 - q.c);
  for (const f of faces) { const b = f.b === 1 ? 1.006 : f.b;                                   // minimal überlappen: keine Haarlinien an Feldgrenzen
    if (f.axis === 'u') _fFace(P, [f.a, f.c], [b, f.c], 0, H, false); else _fFace(P, [f.c, b], [f.c, f.a], 0, H, true); }
  const win = (typeof winterAmount === 'function') ? winterAmount(tickCount) : 0;
  const tops = c => { ctx.fillStyle = c; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (o[j][i]) { const e = 0.006; poly([P(g[i], g[j], H), P(g[i + 1] + e, g[j], H), P(g[i + 1] + e, g[j + 1] + e, H), P(g[i], g[j + 1] + e, H)]); } };
  tops(shade(FORT_STONE, -0.02)); if (win > 0) tops('rgba(240,244,250,' + (0.75 * win).toFixed(2) + ')');
  for (const m of back) _fMerlons(P, m.axis, m.a, m.b, m.c, -1, H);
  if (mid) mid();
  for (const m of front) _fMerlons(P, m.axis, m.a, m.b, m.c, 1, H);
}
function _fEnds(gx, gy, l) { const e = _fortElev(gx, gy);                                       // Stirnseite sichtbar, wenn nebenan nichts gleich Hohes anschließt
  return { e: l.e && !(_fortLink(gx, gy, 1, 0) && _fortElev(gx + 1, gy) >= e), s: l.s && !(_fortLink(gx, gy, 0, 1) && _fortElev(gx, gy + 1) >= e) }; }

function drawWall(gx, gy, baseLift) {
  const { s, P } = _mk(gx, gy, baseLift), l = fortLinks(gx, gy), H = MIL_WALL_H, W = (a, b) => _fortType(a, b) === 'wall';
  const dia = (dx, dy) => W(gx + dx, gy) && W(gx, gy + dy) && W(gx + dx, gy + dy);              // zwei Mauern nebeneinander: Zwischenraum füllen
  _fShadow(P, fortShape(gx, gy));
  const o = [[dia(-1, -1), l.n, dia(1, -1)], [l.w, true, l.e], [dia(-1, 1), l.s, dia(1, 1)]];
  _fRun(P, o, _fEnds(gx, gy, l), H, () => { if (rng2(gx * 17 + 5, gy * 23 + 1) < 0.16) { const p = P(0.5, 0.5, H); milSoldier(p.x, p.y, s * 0.72, rng2(gx, gy) < 0.5 ? 1 : -1, gx * 5 + gy); } });
  const c = P(0.5, 0.5, H + 4); return { cx: c.x, topY: c.y };
}

function drawTower(gx, gy, baseLift) {
  const { s, P } = _mk(gx, gy, baseLift), l = fortLinks(gx, gy), ends = _fEnds(gx, gy, l), H = MIL_TOWER_H, W = MIL_WALL_H;
  const a = 0.5 - FORT_TW, b = 0.5 + FORT_TW, no = [false, false, false];
  _fShadow(P, fortShape(gx, gy));
  if (l.n || l.w) _fRun(P, [[false, l.n, false], [l.w, false, false], no], {}, W);              // Mauer hinter dem Turm
  _fFace(P, [a, b], [b, b], 0, H, false); _fFace(P, [b, b], [b, a], 0, H, true);
  const sw = [P(a, b, 0), P(b, b, 0), P(a, b, H), P(b, b, H)], se = [P(b, b, 0), P(b, a, 0), P(b, b, H), P(b, a, H)];
  for (const f of [sw, se]) {                                                                   // Rundbogenfenster der Turmkammer, Schießscharten darunter
    for (const u of [0.14, 0.58]) wallArch(...f, u, u + 0.28, 0.66, 0.88, '#2c2118', FORT_BRICK, s);
    wallPatch(...f, 0.45, 0.55, 0.3, 0.46, 'rgba(28,20,12,.8)'); }
  if (l.e || l.s) _fRun(P, [no, [false, false, l.e], [false, l.s, false]], ends, W);            // Mauer vor dem Turm
  _fBox(P, a - 0.02, a - 0.02, b + 0.02, b + 0.02, H - 1, H + 0.6, FORT_STONE);                 // Kranzgesims
  _fCrown(P, a - 0.02, a - 0.02, b + 0.02, b + 0.02, H + 0.6, () => milSoldier(P(0.42, 0.56, 0).x, P(0.42, 0.56, H + 0.6).y, s * 0.75, 1, gx * 3 + gy * 7));
  const m = P(0.5, 0.5, H), fl = Math.sin(animT * 4 + gx) * 1.2 * s;                            // Mars-Wimpel
  ctx.strokeStyle = '#5a4630'; ctx.lineWidth = Math.max(1, 0.9 * s); ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x, m.y - 13 * s); ctx.stroke();
  ctx.fillStyle = MIL_MARS; ctx.beginPath(); ctx.moveTo(m.x, m.y - 13 * s); ctx.lineTo(m.x + 6 * s, m.y - 11.2 * s + fl); ctx.lineTo(m.x, m.y - 9.4 * s); ctx.closePath(); ctx.fill();
  return { cx: m.x, topY: m.y - 13 * s };
}
// Plattform mit Zinnen ringsum (drei je Seite, Ecken besetzt)
function _fCrown(P, u0, v0, u1, v1, h, mid) {
  const w = 0.05, U = u1 - u0, V = v1 - v0, seg = [[0, 0.24], [0.38, 0.62], [0.76, 1]], top = c => { ctx.fillStyle = c; poly([P(u0, v0, h), P(u1, v0, h), P(u1, v1, h), P(u0, v1, h)]); };
  top(shade(FORT_STONE, -0.12)); const win = (typeof winterAmount === 'function') ? winterAmount(tickCount) : 0; if (win > 0) top('rgba(240,244,250,' + (0.75 * win).toFixed(2) + ')');
  for (const [p, q] of seg) { _fBox(P, u0 + U * p, v0, u0 + U * q, v0 + w, h, h + 3.4, FORT_STONE); if (p) _fBox(P, u0, v0 + V * p, u0 + w, v0 + V * q, h, h + 3.4, FORT_STONE); }
  if (mid) mid();
  for (const [p, q] of seg) { if (p) _fBox(P, u1 - w, v0 + V * p, u1, v0 + V * q, h, h + 3.4, FORT_STONE); if (q < 1) _fBox(P, u0 + U * p, v1 - w, u0 + U * q, v1, h, h + 3.4, FORT_STONE); }
}

// ---- Stadttor: hintere Ebene (Durchfahrt) und vordere Ebene (Torbau), dazwischen laufen die Bewohner ----
function _gateGeo(gx, gy, baseLift) {
  const m = _mk(gx, gy, baseLift), X = gateAxis(gx, gy) === 'x', Q = (a, b, h) => X ? m.P(a, b, h) : m.P(b, a, h);   // a = entlang der Mauer, b = quer dazu
  const hole = b => { const pts = [Q(GATE_A0, b, 0)]; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(Q(GATE_A0 + (GATE_A1 - GATE_A0) * (1 - Math.cos(t * Math.PI)) / 2, b, GATE_SPRING + GATE_RISE * Math.sin(t * Math.PI))); } pts.push(Q(GATE_A1, b, 0)); return pts; };
  const trace = pts => { pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); };
  return { s: m.s, P: m.P, X, Q, hole, trace };
}
function drawGateBack(gx, gy, baseLift) {
  const { P, X, Q, hole, trace } = _gateGeo(gx, gy, baseLift), b0 = 0.5 - GATE_B, b1 = 0.5 + GATE_B, r = (a0, a1, d) => X ? [a0, 0.5 - d, a1, 0.5 + d] : [0.5 - d, a0, 0.5 + d, a1];
  _fShadow(P, [r(0, 0.27, 0.23), r(0.73, 1, 0.23)]);
  ctx.save(); ctx.beginPath(); trace(hole(b1)); ctx.clip();
  ctx.fillStyle = X ? '#6b543a' : '#7d6446'; ctx.beginPath(); trace(hole(b1)); trace(hole(b0)); ctx.fill('evenodd');          // Laibung; dahinter bleibt der Blick frei
  ctx.fillStyle = 'rgba(48,34,20,.42)'; poly([Q(GATE_A0, b0, 0), Q(GATE_A1, b0, 0), Q(GATE_A1, b1, 0), Q(GATE_A0, b1, 0)]);   // Schatten auf dem Pflaster
  ctx.fillStyle = '#7a4e2a'; poly([Q(GATE_A0, b0 + 0.03, 0.5), Q(GATE_A0, b1 - 0.03, 0.5), Q(GATE_A0, b1 - 0.03, GATE_SPRING), Q(GATE_A0, b0 + 0.03, GATE_SPRING)]);   // offener Torflügel
  ctx.fillStyle = '#d0a648'; for (const h of [3, 10]) for (const t of [0.3, 0.7]) { const p = Q(GATE_A0, b0 + (b1 - b0) * t, h); ctx.fillRect(p.x - 0.5 * cam.scale, p.y - 0.5 * cam.scale, cam.scale, cam.scale); }
  ctx.restore();
}
function drawGate(gx, gy, baseLift) {
  if (SILH) drawGateBack(gx, gy, baseLift);                                                     // Lichtmaske und Menübild: beide Ebenen
  const { s, P, X, Q, hole, trace } = _gateGeo(gx, gy, baseLift), b0 = 0.5 - GATE_B, b1 = 0.5 + GATE_B, H = MIL_GATE_H, h2 = H + 3;
  const uv = (a, b) => X ? [a, b] : [b, a], face = (a0, a1, b, h) => X ? _fFace(P, uv(a0, b), uv(a1, b), 0, h, false) : _fFace(P, uv(a1, b), uv(a0, b), 0, h, true);
  const box = (a0, a1, c0, c1, z0, z1) => X ? _fBox(P, a0, c0, a1, c1, z0, z1, FORT_STONE) : _fBox(P, c0, a0, c1, a1, z0, z1, FORT_STONE);
  const turret = (a0, a1) => { const c0 = 0.27, c1 = 0.73, u0 = X ? a0 : c0, v0 = X ? c0 : a0, u1 = X ? a1 : c1, v1 = X ? c1 : a1;
    _fFace(P, [u0, v1], [u1, v1], 0, h2, false); _fFace(P, [u1, v1], [u1, v0], 0, h2, true);
    const f = X ? [P(u0, v1, 0), P(u1, v1, 0), P(u0, v1, h2), P(u1, v1, h2)] : [P(u1, v1, 0), P(u1, v0, 0), P(u1, v1, h2), P(u1, v0, h2)];
    wallArch(...f, 0.3, 0.7, 0.66, 0.88, '#2c2118', FORT_BRICK, s); wallPatch(...f, 0.43, 0.57, 0.28, 0.46, 'rgba(28,20,12,.8)');
    _fBox(P, u0, v0, u1, v1, h2 - 1, h2 + 0.6, FORT_STONE); _fCrown(P, u0, v0, u1, v1, h2 + 0.6); };
  turret(0, 0.27);
  // Torbau mit ausgesparter Durchfahrt
  const out = [Q(0.27, b1, 0), Q(0.73, b1, 0), Q(0.73, b1, H), Q(0.27, b1, H)];
  ctx.save(); ctx.beginPath(); trace(out); trace(hole(b1)); ctx.clip('evenodd'); face(0.27, 0.73, b1, H); ctx.restore();
  const arc = hole(b1).slice(1, -1); ctx.strokeStyle = shade(FORT_BRICK, X ? 0 : -0.2); ctx.lineWidth = 1.7 * s; ctx.beginPath(); arc.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();   // Ziegelbogen
  { ctx.fillStyle = shade('#efe6d0', X ? 0 : -0.2); poly([Q(0.38, b1, 21.8), Q(0.62, b1, 21.8), Q(0.62, b1, 24.8), Q(0.38, b1, 24.8)]); }                      // Inschrifttafel
  { ctx.fillStyle = shade(FORT_STONE, -0.02); poly([Q(0.27, b0, H), Q(0.73, b0, H), Q(0.73, b1, H), Q(0.27, b1, H)]); }
  for (const [c0, c1] of [[b0, b0 + 0.045], [b1 - 0.045, b1]]) { box(0.27, 0.73, c0, c1, H, H + 1);
    for (const a of [0.31, 0.46, 0.61]) box(a, a + 0.09, c0, c1, H + 1, H + 3.6);
    if (c0 === b0) { const p = Q(0.5, 0.5, H); milSoldier(p.x, p.y, s * 0.72, 1, gx * 7 + gy); } }
  turret(0.73, 1);
  for (const a of [0.135, 0.865]) { const t = Q(a, 0.73, h2 * 0.62), k = Q(a + 0.035, 0.73, h2 * 0.62), n = Q(a - 0.035, 0.73, h2 * 0.62), d = 6 * s;     // rote Banner unter den Fenstern
    ctx.fillStyle = shade(MIL_MARS, X ? 0.06 : -0.12); ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(k.x, k.y); ctx.lineTo(k.x, k.y + d); ctx.lineTo(t.x, t.y + d * 0.8); ctx.lineTo(n.x, n.y + d); ctx.closePath(); ctx.fill(); }
  const c = P(0.5, 0.5, h2 + 4); return { cx: c.x, topY: c.y };
}

// Hilfsfunktion: gezinnte Krone (Merlons) entlang einer oberen Kante P0->P1
function merlons(P0, P1, count, col, hcol, depth) {
  const s = cam.scale, mh = (depth || 3.2) * s;
  for (let i = 0; i < count; i++) {
    if (i % 2 === 1) continue;                       // jede zweite Lücke = Schießscharte
    const a = lerp(P0, P1, i / count), b = lerp(P0, P1, (i + 0.9) / count);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineTo(b.x, b.y - mh); ctx.lineTo(a.x, a.y - mh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = hcol;                            // helle Oberkante
    ctx.fillRect(a.x, a.y - mh, b.x - a.x, Math.max(1, 0.8 * s));
  }
}

// ---- Kaserne / Kastell (3×3) ----
function drawBarracks(gx, gy, baseLift) {
  const def = BUILD.barracks, [w, h] = def.foot;
  const s = cam.scale, stone = '#b7af9e', sand = '#cdb98a';
  const rampH = 14, hallH = 26, roofH = 13;
  const g = footCorners(gx, gy, w, h, baseLift, 0);

  // (u,v) in [0,1]² auf die Footprint-Raute
  const P = (u, v) => { const a = lerp(g.N, g.E, u), b = lerp(g.W, g.S, u); return lerp(a, b, v); };
  const raise = (p, dh) => ({ x: p.x, y: p.y - dh * s });

  // Bodenschatten
  if (THUMB) { ctx.save();
  ctx.shadowColor = 'rgba(20,12,5,0.26)'; ctx.shadowBlur = 12 * s; ctx.shadowOffsetX = 13 * s; ctx.shadowOffsetY = 8 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([g.N, g.E, g.S, g.W]); ctx.restore(); }

  // Exerzierplatz (Sandboden)
  ctx.fillStyle = sand; poly([g.N, g.E, g.S, g.W]); shFloor(gx, gy, [g.N, g.E, g.S, g.W]);
  ctx.strokeStyle = 'rgba(120,96,56,0.25)'; ctx.lineWidth = Math.max(1, 0.7 * s);
  for (let k = 1; k < 4; k++) { const a = P(k / 4, 0), b = P(k / 4, 1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }

  // umlaufende Wallmauer (vier Seiten) als angehobenes Band
  const ring = [g.N, g.E, g.S, g.W];
  const rt = ring.map(p => raise(p, rampH));
  // SW-Außenwand (W->S) und SE-Außenwand (S->E) als Frontflächen
  const face = (A, B, At, Bt, col) => { ctx.fillStyle = col; poly([A, B, Bt, At]); };
  face(g.W, g.S, raise(g.W, rampH), raise(g.S, rampH), shade(stone, -0.06));
  face(g.S, g.E, raise(g.S, rampH), raise(g.E, rampH), shade(stone, -0.26));
  // Mauerkrone (Gesims) + Zinnen an den beiden Frontkanten
  ctx.strokeStyle = shade(stone, 0.16); ctx.lineWidth = Math.max(1.2, 1.6 * s);
  ctx.beginPath();
  rt.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
  merlons(raise(g.W, rampH), raise(g.S, rampH), 6, shade(stone, 0.04), shade(stone, 0.18), 2.6);
  merlons(raise(g.S, rampH), raise(g.E, rampH), 6, shade(stone, -0.12), shade(stone, 0.06), 2.6);

  // Ecktürmchen an den vier Footprint-Ecken
  for (const corner of ring) {
    const tb = raise(corner, 0), tt = raise(corner, rampH + 7);
    ctx.fillStyle = shade(stone, -0.10);
    ctx.fillRect(tb.x - 2.4 * s, tt.y, 4.8 * s, (rampH + 7) * s);
    ctx.fillStyle = shade(stone, 0.10);
    ctx.fillRect(tb.x - 2.4 * s, tt.y, 4.8 * s, 1.6 * s);
  }

  // Lederzelte (Contubernia) in zwei Reihen auf dem Hof
  const tent = (p) => { const w = 4 * s, hh = 4.6 * s;
    ctx.fillStyle = 'rgba(30,20,10,.2)'; ctx.beginPath(); ctx.ellipse(p.x + 1.5 * s, p.y + 0.5 * s, 5 * s, 1.8 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8b088'; ctx.beginPath(); ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x, p.y - hh); ctx.lineTo(p.x, p.y + 1.6 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a89068'; ctx.beginPath(); ctx.moveTo(p.x, p.y + 1.6 * s); ctx.lineTo(p.x, p.y - hh); ctx.lineTo(p.x + w, p.y - 0.6 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(p.x - 0.8 * s, p.y + 1 * s); ctx.lineTo(p.x, p.y - 2 * s); ctx.lineTo(p.x + 0.8 * s, p.y + 1.2 * s); ctx.closePath(); ctx.fill(); };
  for (const v of [0.12, 0.20]) for (const u of [0.12, 0.24, 0.36]) tent(P(u, v));
  for (const u of [0.80, 0.90]) for (const v of [0.20, 0.34, 0.48]) tent(P(u, v));
  // Haupthalle (Principia) in der Hofmitte — kleiner Kasten mit rotem Walmdach
  const cN = P(0.30, 0.30), cE = P(0.70, 0.30), cS = P(0.70, 0.70), cW = P(0.30, 0.70);
  const lift = h => [cN, cE, cS, cW].map(p => raise(p, h));
  const hb = [cN, cE, cS, cW], ht = lift(hallH);
  // Wände
  ctx.fillStyle = shade('#d8c39a', -0.02); poly([hb[3], hb[2], ht[2], ht[3]]);  // W->S
  ctx.fillStyle = shade('#d8c39a', -0.22); poly([hb[2], hb[1], ht[1], ht[2]]);  // S->E
  // rotes Walmdach
  const apex = { x: (ht[0].x + ht[1].x + ht[2].x + ht[3].x) / 4, y: (ht[0].y + ht[1].y + ht[2].y + ht[3].y) / 4 - roofH * s };
  ctx.fillStyle = shade(MIL_MARS, -0.30); poly([ht[0], ht[3], apex]); poly([ht[0], ht[1], apex]);
  ctx.fillStyle = shade(MIL_MARS, 0.08); poly([ht[3], ht[2], apex]);
  ctx.fillStyle = shade(MIL_MARS, -0.14); poly([ht[2], ht[1], apex]);
  if (typeof tileFace === 'function') { tileFace(ht[3], ht[2], apex, shade(MIL_MARS, 0.08)); tileFace(ht[2], ht[1], apex, shade(MIL_MARS, -0.14)); }

  // Portal + Säulchen an der Principia
  { const d0 = lerp(hb[2], hb[1], 0.38), d1 = lerp(hb[2], hb[1], 0.62);
    ctx.fillStyle = '#2a2018'; poly([d0, d1, raise(d1, hallH * 0.55), raise(d0, hallH * 0.55)]);
    for (const u of [0.15, 0.85]) { const p = lerp(hb[3], hb[2], u); ctx.fillStyle = '#efe7d4'; ctx.fillRect(p.x - 1 * s, p.y - hallH * 0.9 * s, 2 * s, hallH * 0.9 * s); } }
  // Übungspfahl (Palus) + Waffenständer
  { const pp = P(0.18, 0.62); ctx.fillStyle = '#6e4a2a'; ctx.fillRect(pp.x - 1 * s, pp.y - 9 * s, 2 * s, 9 * s);
    milSoldier(pp.x + 4 * s, pp.y + 1 * s, s, -1, gx * 11 + gy);
    const r = P(0.82, 0.70); ctx.strokeStyle = '#8a8a90'; ctx.lineWidth = Math.max(1, 0.8 * s);
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(r.x - 4 * s + i * 2 * s, r.y); ctx.lineTo(r.x - 4 * s + i * 2 * s, r.y - 9 * s); ctx.stroke(); }
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(r.x - 5 * s, r.y - 6 * s, 10 * s, 1 * s);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = shade(MIL_MARS, 0.06); ctx.beginPath(); ctx.ellipse(r.x - 3 * s + i * 3 * s, r.y - 2.6 * s, 1.3 * s, 2.2 * s, 0, 0, 7); ctx.fill(); } }
  // exerzierende Legionäre (Reihe, marschieren auf der Stelle)
  for (let i = 0; i < 4; i++) { const p = P(0.40 + i * 0.07, 0.84); milSoldier(p.x, p.y, s * 0.9, 1, gx * 13 + gy + i); }
  // zwei stehende Wachen am Hoftor (immer sichtbar — „man sieht Soldaten")
  milSoldier(P(0.5, 0.92).x, P(0.5, 0.92).y - rampH * 0.0, s * 1.0, 1, gx * 3 + gy);
  milSoldier(P(0.32, 0.86).x, P(0.32, 0.86).y, s * 1.0, -1, gx * 7 + gy);

  // Banner (Vexillum) am First
  ctx.strokeStyle = '#4a3a24'; ctx.lineWidth = Math.max(1, 1.1 * s);
  ctx.beginPath(); ctx.moveTo(apex.x, apex.y); ctx.lineTo(apex.x, apex.y - 12 * s); ctx.stroke();
  ctx.fillStyle = MIL_MARS; ctx.fillRect(apex.x, apex.y - 12 * s, 7 * s, 5 * s);
  ctx.fillStyle = '#e7c54a'; ctx.beginPath(); ctx.arc(apex.x + 3.5 * s, apex.y - 9.5 * s, 1.2 * s, 0, 7); ctx.fill();

  return { cx: g.cx, topY: apex.y - 12 * s };
}

// Dispatch für den Render-Hook in render.js
function drawMilitaryBuilding(gx, gy, baseLift, kind) {
  if (kind === 'wall')     return drawWall(gx, gy, baseLift);
  if (kind === 'tower')    return drawTower(gx, gy, baseLift);
  if (kind === 'gate')     return drawGate(gx, gy, baseLift);
  if (kind === 'barracks') return drawBarracks(gx, gy, baseLift);
  return null;
}

// ============================================================
//  ZEICHNEN — Legionäre & Kohorten
// ============================================================
// Ein Legionär (rote Tunika, Lorica-Andeutung, Scutum-Schild, Helm mit Crista, Pilum)
function milSoldier(px, groundY, s, dir, seed) {
  const ph = (rng2((seed | 0) * 13 + 3, (seed | 0) * 7 + 9)) * 6.283;
  const sw = Math.sin(animT * 6 + ph), bob = Math.abs(Math.cos(animT * 6 + ph)) * 0.7 * s;
  const hipY = groundY - 6 * s + bob, headY = groundY - 11 * s + bob;
  // Schatten
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(px, groundY, 4 * s, 1.9 * s, 0, 0, 7); ctx.fill();
  ctx.lineCap = 'round';
  // Beine
  ctx.strokeStyle = '#6a4a30'; ctx.lineWidth = Math.max(1.2, 1.5 * s);
  ctx.beginPath(); ctx.moveTo(px, hipY); ctx.lineTo(px + sw * 2 * s, groundY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px, hipY); ctx.lineTo(px - sw * 2 * s, groundY); ctx.stroke();
  // rote Tunika / Körper
  ctx.fillStyle = MIL_MARS; ctx.beginPath();
  ctx.moveTo(px - 2.2 * s, hipY + 0.4 * s); ctx.lineTo(px + 2.2 * s, hipY + 0.4 * s);
  ctx.lineTo(px + 1.5 * s, headY + 2.2 * s); ctx.lineTo(px - 1.5 * s, headY + 2.2 * s); ctx.closePath(); ctx.fill();
  // Lorica-Andeutung (heller Brustpanzer)
  ctx.strokeStyle = 'rgba(220,210,190,0.55)'; ctx.lineWidth = Math.max(1, 0.7 * s);
  ctx.beginPath(); ctx.moveTo(px - 1.6 * s, hipY - 1.6 * s); ctx.lineTo(px + 1.6 * s, hipY - 1.6 * s); ctx.stroke();
  // Pilum (Speer) auf der einen Seite
  const spx = px + dir * 3 * s;
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = Math.max(1, 0.9 * s);
  ctx.beginPath(); ctx.moveTo(spx, groundY + 1 * s); ctx.lineTo(spx, headY - 5 * s); ctx.stroke();
  ctx.fillStyle = '#cdd2d8'; ctx.beginPath();
  ctx.moveTo(spx, headY - 5 * s); ctx.lineTo(spx - 1 * s, headY - 3 * s); ctx.lineTo(spx + 1 * s, headY - 3 * s); ctx.closePath(); ctx.fill();
  // Scutum-Schild auf der anderen Seite (rotes Oval mit Buckel)
  const shx = px - dir * 2.6 * s, shy = (hipY + headY) / 2 + 1 * s;
  ctx.fillStyle = shade(MIL_MARS, 0.06); ctx.beginPath(); ctx.ellipse(shx, shy, 1.9 * s, 3.2 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e7c54a'; ctx.lineWidth = Math.max(1, 0.7 * s); ctx.stroke();
  ctx.fillStyle = '#e7c54a'; ctx.beginPath(); ctx.arc(shx, shy, 0.8 * s, 0, 7); ctx.fill();
  // Kopf + Helm mit roter Crista
  ctx.fillStyle = '#caa07a'; ctx.beginPath(); ctx.arc(px, headY, 1.9 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#9a9488'; ctx.beginPath(); ctx.arc(px, headY - 0.4 * s, 2 * s, Math.PI, 0); ctx.closePath(); ctx.fill();  // Helm
  ctx.fillStyle = MIL_MARS; ctx.fillRect(px - 0.6 * s, headY - 3.4 * s, 1.2 * s, 2.2 * s);                                  // Crista
  ctx.lineCap = 'butt';
}

// Eine Kohorte: MIL_UNIT_N Legionäre in Formation, tiefensortiert, mit Standarte
function drawUnit(u) {
  const s = cam.scale * 1.15;
  const igx = u.x + (u.dx || 0) * (u.prog || 0);
  const igy = u.y + (u.dy || 0) * (u.prog || 0);
  const dir = (u.dx > 0 || u.dy < 0) ? 1 : -1;
  const form = u.form || milFormation(u.n || MIL_UNIT_N);
  // Soldaten innerhalb der Gruppe nach Bildtiefe sortieren (hinten zuerst)
  const order = form.map((f, i) => ({ f, i, d: f.ox + f.oy })).sort((a, b) => a.d - b.d);
  for (const o of order) {
    const td = TERR[grid[Math.floor(igy)]?.[Math.floor(igx)]?.terr] || TERR.grass;
    const p = project(igx + 0.5 + o.f.ox, igy + 0.5 + o.f.oy);
    const gy0 = p.y - (td.elev || 0) * STEP * s;
    milSoldier(p.x, gy0, s, dir, (o.i + 1) * 17 + Math.floor(igx) * 3 + Math.floor(igy) * 5);
  }
  // Standarte (Signum) in der Mitte hinten
  const c = project(igx + 0.5, igy + 0.5);
  const td = TERR[grid[Math.floor(igy)]?.[Math.floor(igx)]?.terr] || TERR.grass;
  const cy0 = c.y - (td.elev || 0) * STEP * s;
  ctx.strokeStyle = '#caa14a'; ctx.lineWidth = Math.max(1, 1.1 * s);
  ctx.beginPath(); ctx.moveTo(c.x, cy0 - 5 * s); ctx.lineTo(c.x, cy0 - 18 * s); ctx.stroke();
  ctx.fillStyle = '#e7c54a'; ctx.beginPath(); ctx.arc(c.x, cy0 - 18 * s, 1.7 * s, 0, 7); ctx.fill();   // Adler/Knauf
  ctx.fillStyle = MIL_MARS; ctx.fillRect(c.x - 2.6 * s, cy0 - 16 * s, 5.2 * s, 3.2 * s);                // Wimpel
}

// pulsierender Auswahlring unter der gewählten Kohorte
function drawUnitRing(u) {
  if (!u) return;
  const igx = u.x + (u.dx || 0) * (u.prog || 0);
  const igy = u.y + (u.dy || 0) * (u.prog || 0);
  const td = TERR[grid[Math.round(igy)]?.[Math.round(igx)]?.terr] || TERR.grass;
  const off = (td.elev || 0) * STEP * cam.scale;
  const t = project(igx, igy), r = project(igx + 1, igy), b = project(igx + 1, igy + 1), l = project(igx, igy + 1);
  const pulse = 0.55 + 0.45 * Math.abs(Math.sin(animT * 2.6));
  ctx.save(); ctx.translate(0, -off);
  ctx.strokeStyle = 'rgba(231,197,74,' + pulse.toFixed(3) + ')';
  ctx.lineWidth = Math.max(2, 2.4 * cam.scale);
  ctx.shadowColor = 'rgba(156,52,36,.55)'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(r.x, r.y); ctx.lineTo(b.x, b.y); ctx.lineTo(l.x, l.y); ctx.closePath(); ctx.stroke();
  ctx.restore();
}

// ============================================================
//  INFO-PANEL (vom describeTile-Hook in system.js aufgerufen)
// ============================================================
function describeMilitary(x, y) {
  const t = grid[y][x];
  if (t.type === 'wall') {
    return { glyph:'🧱', title:'Stadtmauer', rows:[
      { k:'Funktion', v:'Befestigung — blockiert Wanderer & Feinde' },
      { k:'Bau', v:'wie eine Straße ziehen' },
      { k:'Durchlass', v:'nur über ein Stadttor' },
    ], warns:[] };
  }
  if (t.type === 'tower') {
    return { glyph:'🗼', title:'Wachturm', rows:[
      { k:'Funktion', v:'Teil der Mauer, schießt auf Barbaren' },
      { k:'Besatzung', v:'1 Wache' },
      { k:'Tipp', v:'direkt auf eine Mauer setzen' },
    ], warns:[] };
  }
  if (t.type === 'gate') {
    return { glyph:'🚪', title:'Stadttor', rows:[
      { k:'Funktion', v:'Begehbarer Durchlass in der Mauer' },
      { k:'Verkehr', v:'Siedler, Träger & Kohorten passieren' },
      { k:'Tipp', v:'auf eine Straße oder Mauer setzen' },
    ], warns:[] };
  }
  if (t.type === 'barracks') {
    const a = t.anchor || [x, y];
    const m = inBounds(a[0], a[1]) ? grid[a[1]][a[0]] : t;
    const hasUnit = (typeof units !== 'undefined') && units.some(u => u.home && u.home[0] === a[0] && u.home[1] === a[1]);
    return { glyph:'🛡️', title:'Kaserne', rows:[
      { k:'Funktion', v:'Stellt eine Kohorte ('+MIL_UNIT_N+' Legionäre) auf' },
      { k:'Grundfläche', v:'3×3 Felder' },
      { k:'Besatzung', v:m.staffed ? 'in Dienst' : 'unbesetzt', cls:m.staffed ? 'ok' : 'bad' },
      { k:'Kohorte', v:hasUnit ? 'aufgestellt' : (m.staffed ? 'wird ausgehoben…' : 'keine'), cls:hasUnit ? 'ok' : 'bad' },
      { k:'Befehl', v:'Kohorte antippen → Ziel antippen' },
    ], warns: m.staffed ? [] : ['Keine freien Arbeitskräfte — die Kaserne kann keine Soldaten ausheben.'] };
  }
  return null;
}
