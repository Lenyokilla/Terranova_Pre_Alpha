/* TERRA · arch.js — Triumphbogen (3 Felder breit, Straße führt durch die Mitte) */
// Aufbau: Pfeiler – Straße – Pfeiler. Das mittlere Feld BLEIBT eine echte Straße (type 'road' + archOf),
// dadurch laufen Träger, Karren und Dienstläufer ohne Sonderfall hindurch.
//   archDir 'x': Bogen quer über x, Straße läuft in y-Richtung · 'y': umgekehrt.
// Gezeichnet wird in zwei Tiefen: erst Pflaster + Innenwand der Durchfahrt, dann die Läufer, dann Schauseite, Attika, Quadriga.

function archTiles(ax, ay, dir) { return [0, 1, 2].map(i => dir === 'y' ? [ax, ay + i] : [ax + i, ay]); }
function archOwner(t) {                                                    // [ax,ay] des Bogens, zu dem ein Feld gehört
  const o = t.type === 'arch' ? t.anchor : (t.type === 'road' || t.type === 'roadblock') ? t.archOf : null;
  if (!o || !inBounds(o[0], o[1])) return null;
  const m = grid[o[1]][o[0]]; return m.type === 'arch' && m.archDir ? o : null;
}
function razeArch(o) {
  const dir = grid[o[1]][o[0]].archDir;
  archTiles(o[0], o[1], dir).forEach(([x, y], i) => { const t = grid[y][x]; if (i === 1) t.archOf = undefined; else { razeTile(t); t.archDir = undefined; } });
}
// Tippen auf eine gerade Straße setzt den Bogen darüber; auf freiem Land wird das Straßenstück mitgebaut
// Prüfung für Vorschau und Bau: {why} oder {dir, onRoad, cost, ax, ay}
function archPlan(gx, gy) {
  const def = BUILD.arch, mid = grid[gy][gx], onRoad = mid.type === 'road';
  if (mid.aq) { return { why: 'Hier führt ein Aquädukt über die Straße' }; }
  if (archOwner(mid)) { return { why: 'Hier steht schon ein Triumphbogen' }; }
  if (!onRoad && mid.type !== 'empty') { return { why: 'Tippe auf eine Straße – der Bogen spannt sich darüber' }; }
  const flat = t => buildableTerr(t) && t.terr !== 'water' && !((TERR[t.terr] || {}).elev > 0) && !((TERR[t.terr] || {}).hill);
  if (!flat(mid)) { return { why: 'Der Triumphbogen braucht flaches Land' }; }
  const R = (x, y) => inBounds(x, y) && /^(road|roadblock|gate)$/.test(grid[y][x].type);
  const free = (x, y) => inBounds(x, y) && grid[y][x].type === 'empty' && flat(grid[y][x]);
  const alongX = R(gx - 1, gy) || R(gx + 1, gy), alongY = R(gx, gy - 1) || R(gx, gy + 1);     // Verlauf der Straße
  const fits = { x: free(gx - 1, gy) && free(gx + 1, gy), y: free(gx, gy - 1) && free(gx, gy + 1) };
  let dir = alongY && !alongX ? 'x' : alongX && !alongY ? 'y' : fits.x ? 'x' : 'y';
  if (!fits[dir]) { return { why: alongX && alongY ? 'Nicht auf Kurve oder Kreuzung – nimm ein gerades Straßenstück' : 'Links und rechts der Straße muss je ein Feld frei sein' }; }
  const cost = def.cost + (onRoad ? 0 : BUILD.road.cost);
  return { dir, onRoad, cost, ax: dir === 'x' ? gx - 1 : gx, ay: dir === 'y' ? gy - 1 : gy };
}
function placeArch(gx, gy) {
  const p = archPlan(gx, gy); if (p.why) { flash(p.why); return; }
  const { dir, onRoad, cost } = p; if (money < cost) { flash('Zu wenig Denar — nutze +500'); return; }
  money -= cost;
  const ax = dir === 'x' ? gx - 1 : gx, ay = dir === 'y' ? gy - 1 : gy;
  archTiles(ax, ay, dir).forEach(([x, y], i) => { const t = grid[y][x];
    if (i === 1) { if (!onRoad) buildOn(t, 'road'); t.archOf = [ax, ay]; }
    else { buildOn(t, 'arch'); t.anchor = [ax, ay]; t.master = i === 0; t.archDir = i === 0 ? dir : undefined; } });
  updateHUD();
  if (typeof statExp === 'function') statExp(cost);
  if (typeof floatText === 'function') floatText(gx, gy, '-' + cost + ' D', '#e8916a');
  if (typeof sfxBuild === 'function') sfxBuild();
}

// ============================================================
//  ZEICHNEN — Maße in Welt-px: x = 0..96 entlang des Bogens, h = Höhe
//  Alles wird für Richtung 'x' gezeichnet; 'y' ist das Spiegelbild (nur Licht und Schrift werden angepasst).
// ============================================================
const ARC = { a0: 3.2, a1: 92.8, t0: 0.2, t1: 0.8, ox0: 35.2, ox1: 60.8, spring: 24, r: 12.8,   // Körper + Hauptdurchfahrt
  sx: 19, sr: 5.2, ss: 13, ent: 38, att: 46, crown: 61, top: 63.5, cols: [6.4, 31.4, 64.6, 89.6] };
function _archBegin(gx, gy, lift, flip) {
  const s = cam.scale, n = project(gx, gy);
  ctx.save(); ctx.translate(n.x, n.y - (lift || 0) * s); ctx.scale(flip ? -s : s, s); ctx.lineJoin = 'round';
}
const _aP = (x, t, h) => ({ x: x - t * 32, y: x * 0.5 + t * 16 - h });
function _aFront(t, fn) { ctx.save(); ctx.transform(1, 0.5, 0, 1, -t * 32, t * 16); fn(); ctx.restore(); }          // x = entlang, y = -Höhe
function _aSide(x, fn) { ctx.save(); ctx.transform(1, -0.5, 0, 1, x - 32, x * 0.5 + 16); fn(); ctx.restore(); }     // x = (1-t)*32, y = -Höhe
function _aBox(x0, t0, x1, t1, h0, h1, c, L) {
  ctx.fillStyle = shade(c, L.f); poly([_aP(x0, t1, h0), _aP(x1, t1, h0), _aP(x1, t1, h1), _aP(x0, t1, h1)]);
  ctx.fillStyle = shade(c, L.s); poly([_aP(x1, t1, h0), _aP(x1, t0, h0), _aP(x1, t0, h1), _aP(x1, t1, h1)]);
  ctx.fillStyle = shade(c, L.t); poly([_aP(x0, t0, h1), _aP(x1, t0, h1), _aP(x1, t1, h1), _aP(x0, t1, h1)]);
}
function _aRect(x, h0, w, h1, c) { ctx.fillStyle = c; ctx.fillRect(x, -h1, w, h1 - h0); }
// Gemeißelte Zeile (zentriert auf mx, Grundlinie h, Versalhöhe ch)
function _aText(t, mx, h, ch, maxW, flip, col) {
  ctx.save(); ctx.translate(mx, -h); ctx.scale(flip ? -1 : 1, 1);
  ctx.font = '700 40px "Times New Roman", Times, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const k = ch / 26.4; ctx.scale(Math.min(k, maxW / ctx.measureText(t).width), k);
  ctx.fillStyle = 'rgba(255,250,235,.6)'; ctx.fillText(t, 1.4, 2.4); ctx.fillStyle = col; ctx.fillText(t, 0, 0); ctx.restore();
}
// Relieffigur: k wählt Haltung (Speer, Schild, erhobener Arm, Toga)
function _aFig(x, h, H, k, hi, lo) {
  for (const [dx, dy, c] of [[0.28, 0.22, lo], [0, 0, hi]]) { const X = x + dx, Y = -h + dy;
    ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X - H * 0.15, Y); ctx.lineTo(X - H * 0.13, Y - H * 0.72); ctx.quadraticCurveTo(X, Y - H * 0.84, X + H * 0.13, Y - H * 0.72); ctx.lineTo(X + H * 0.17, Y); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(X, Y - H * 0.89, H * 0.105, 0, 7); ctx.fill(); ctx.lineWidth = H * 0.07;
    ctx.beginPath();
    if (k % 4 === 0) { ctx.moveTo(X + H * 0.24, Y); ctx.lineTo(X + H * 0.24, Y - H * 1.05); }
    else if (k % 4 === 1) ctx.ellipse(X - H * 0.12, Y - H * 0.45, H * 0.12, H * 0.2, 0, 0, 7);
    else if (k % 4 === 2) { ctx.moveTo(X + H * 0.1, Y - H * 0.68); ctx.lineTo(X + H * 0.28, Y - H * 0.98); }
    else { ctx.moveTo(X - H * 0.1, Y - H * 0.65); ctx.lineTo(X + H * 0.14, Y - H * 0.3); }
    ctx.stroke(); }
}
// Relieftafel: vertieftes Feld mit Figuren
function _aRelief(x0, h0, x1, h1, n, seed, bg, hi, lo) {
  _aRect(x0, h0, x1 - x0, h1, bg);
  for (let i = 0; i < n; i++) _aFig(x0 + (i + 0.5) / n * (x1 - x0), h0 + 0.2, (h1 - h0) * (0.8 + 0.08 * ((i + seed) % 3 - 1)), i + seed, hi, lo);
  ctx.lineWidth = 0.35; ctx.strokeStyle = lo; ctx.strokeRect(x0, -h1, x1 - x0, h1 - h0);
}
// Rundbild (Tondo) mit Reiter oder Opferszene
function _aTondo(x, h, r, k, hi, lo, bg) {
  ctx.fillStyle = lo; ctx.beginPath(); ctx.arc(x + 0.3, -h + 0.3, r, 0, 7); ctx.fill();
  ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(x, -h, r, 0, 7); ctx.fill();
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, -h, r * 0.82, 0, 7); ctx.fill();
  if (k % 2) { _aFig(x - r * 0.32, h - r * 0.6, r * 1.15, 2, hi, lo); _aFig(x + r * 0.34, h - r * 0.6, r * 1.05, 3, hi, lo); }
  else { ctx.strokeStyle = ctx.fillStyle = hi; ctx.lineWidth = r * 0.3; ctx.lineCap = 'round';                      // Reiter
    ctx.beginPath(); ctx.moveTo(x - r * 0.3, -h + r * 0.12); ctx.lineTo(x + r * 0.28, -h + r * 0.02); ctx.lineTo(x + r * 0.45, -h - r * 0.32); ctx.stroke();
    ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.moveTo(x - r * 0.35, -h + r * 0.15); ctx.lineTo(x - r * 0.4, -h + r * 0.62); ctx.moveTo(x + r * 0.2, -h + r * 0.15); ctx.lineTo(x + r * 0.42, -h + r * 0.45); ctx.stroke();
    _aFig(x - r * 0.05, h - r * 0.05, r * 0.72, 2, hi, lo); }
}
// Schwebende Victoria im Bogenzwickel (d = Flugrichtung zum Scheitel)
function _aVictory(x, h, d, hi, lo) {
  for (const [o, c] of [[0.3, lo], [0, hi]]) { ctx.save(); ctx.translate(x + o, -h + o); ctx.scale(d, 1); ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.6, -1.2); ctx.quadraticCurveTo(-3.6, -5, -4.2, -1.6); ctx.quadraticCurveTo(-3, -1.4, -0.6, 0); ctx.fill();      // Flügel
    ctx.beginPath(); ctx.moveTo(0.9, -1.6); ctx.quadraticCurveTo(-1, 0.6, -4, 3.2); ctx.quadraticCurveTo(-1.4, 3, 0.9, 0.2); ctx.fill();             // Gewand
    ctx.beginPath(); ctx.arc(1, -2.4, 0.75, 0, 7); ctx.fill();
    ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(0.6, -1); ctx.lineTo(2.8, -2.3); ctx.stroke(); ctx.beginPath(); ctx.arc(3.4, -2.8, 0.75, 0, 7); ctx.stroke(); ctx.restore(); }
}
const _archLight = flip => flip ? { f: -0.24, s: -0.03, t: 0.07, flip } : { f: -0.03, s: -0.24, t: 0.07, flip };

// Hintere Ebene: Schatten, Pflaster, Innenwand und Tonnengewölbe der Durchfahrt
function drawArchBack(gx, gy, lift, dir) {
  const flip = dir === 'y', L = _archLight(flip), s = cam.scale, A = ARC, P = _aP, fine = s > 1.1;
  _archBegin(gx, gy, lift, flip);
  for (const x of [0, 64]) {                                               // Travertinplatten unter den Pfeilern
    ctx.fillStyle = '#cfc3a6'; poly([P(x, 0, 0), P(x + 32, 0, 0), P(x + 32, 1, 0), P(x, 1, 0)]);
    ctx.strokeStyle = 'rgba(96,78,48,.28)'; ctx.lineWidth = 0.4; ctx.beginPath();
    for (let i = 0; i <= 4; i++) { let a = P(x + i * 8, 0, 0), b = P(x + i * 8, 1, 0); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); a = P(x, i / 4, 0); b = P(x + 32, i / 4, 0); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); } ctx.stroke(); }
  // Schlagschatten fällt in Weltrichtung +x (wie bei allen Monumenten)
  ctx.fillStyle = 'rgba(28,24,38,.24)'; const k = A.top * 0.0125;                 // im Spiel übernimmt shadows.js
  if (!THUMB) ; else if (!flip) poly([P(A.a0, A.t0, 0), P(A.a1 + k * 32, A.t0, 0), P(A.a1 + k * 32, A.t1, 0), P(A.a0, A.t1, 0)]);
  else poly([P(A.a0, A.t0, 0), P(A.a1, A.t0, 0), P(A.a1, A.t1 + k, 0), P(A.a0, A.t1 + k, 0)]);
  // Innenwand der Durchfahrt (sichtbar durch den Bogen)
  const M = '#e3d8bf', x0 = A.ox0, d = A.t1 - A.t0;
  _aSide(x0, () => { const l = (1 - A.t1) * 32, w = d * 32;
    const g = ctx.createLinearGradient(0, 0, 0, -A.spring); g.addColorStop(0, shade(M, L.s - 0.06)); g.addColorStop(1, shade(M, L.s - 0.24));
    ctx.fillStyle = g; ctx.fillRect(l, -A.spring, w, A.spring);
    _aRect(l, 0, w, 3, shade(M, L.s - 0.16));
    if (fine) { _aRelief(l + 1.5, 5, l + w - 1.5, 16.5, 6, 1, shade('#cdbf9f', L.s - 0.2), shade('#f3ead6', L.s - 0.06), 'rgba(60,44,26,.6)');       // Triumphzug
      _aText('FVNDATORI·QVIETIS', l + w / 2, 18.4, 1.9, w - 3, flip, 'rgba(66,46,22,.85)'); }
    _aRect(l, A.spring - 1.8, w, A.spring, shade('#f4ecd9', L.s - 0.06)); });                                                                     // Kämpfergesims
  // Tonnengewölbe mit Kassetten: sichtbare (linke) Laibung in Streifen
  const N = 9, cx = (A.ox0 + A.ox1) / 2, V = (i, t) => { const an = Math.PI * (1 - i / N * 0.5); return P(cx + Math.cos(an) * A.r, t, A.spring + Math.sin(an) * A.r); };
  for (let i = 0; i < N; i++) { ctx.fillStyle = shade('#d8ccb0', L.s - 0.2 - i * 0.035); poly([V(i, A.t1), V(i + 1.05, A.t1), V(i + 1.05, A.t0), V(i, A.t0)]);
    if (fine && i % 2 === 0 && i < 7) for (let j = 0; j < 5; j++) { const a = A.t0 + d * (j + 0.18) / 5, b = A.t0 + d * (j + 0.82) / 5;
      ctx.fillStyle = 'rgba(70,48,28,.5)'; poly([V(i + 0.2, b), V(i + 1.6, b), V(i + 1.6, a), V(i + 0.2, a)]);
      const c = V(i + 0.9, (a + b) / 2); ctx.fillStyle = '#c79a3c'; ctx.beginPath(); ctx.arc(c.x, c.y, 0.45, 0, 7); ctx.fill(); } }                 // vergoldete Rosetten
  ctx.restore();
}

// Kannelierte korinthische Säule auf Reliefpostament, darüber verkröpftes Gebälk und gefangener Daker
function _archColumn(x, L, fine) {
  const A = ARC, t0 = 0.79, t1 = 0.985, M = '#ebe1ca', w = 3.2, c = _aP(x, 0.885, 0), dk = L.flip ? 1 : 0;
  _aBox(x - w - 0.5, t0, x + w + 0.5, t1 + 0.012, 0, 1.4, M, L);
  _aBox(x - w, t0, x + w, t1, 1.4, 8, M, L);
  if (fine) { _aFront(t1, () => _aRelief(x - w + 0.7, 2.1, x + w - 0.7, 7.2, 2, x | 0, shade('#cdbf9f', L.f), shade('#fbf4e4', L.f), 'rgba(70,52,30,.55)')); }
  _aBox(x - w - 0.4, t0, x + w + 0.4, t1 + 0.01, 8, 9, '#f4ecd9', L);
  const r = 2, y0 = c.y - 10.6, y1 = c.y - 33.6;
  ctx.fillStyle = shade(M, -0.12 - dk * 0.08); ctx.beginPath(); ctx.ellipse(c.x, c.y - 9.6, r + 0.9, 1.35, 0, 0, 7); ctx.fill();                     // Basis (Wülste)
  ctx.fillStyle = shade(M, 0.04 - dk * 0.08); ctx.beginPath(); ctx.ellipse(c.x, c.y - 10.4, r + 0.5, 1.15, 0, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(c.x - r, 0, c.x + r, 0), cs = ['#f3d9a0', '#e2bd78', '#a87f45'];                                              // Schaft aus gelbem Marmor
  (L.flip ? cs.slice().reverse() : cs).forEach((q, i) => g.addColorStop(i / 2, q));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(c.x - r, y0); ctx.lineTo(c.x - r * 0.86, y1); ctx.lineTo(c.x + r * 0.86, y1); ctx.lineTo(c.x + r, y0); ctx.ellipse(c.x, y0, r, 0.9, 0, 0, Math.PI); ctx.fill();
  if (fine) { ctx.strokeStyle = 'rgba(110,72,28,.38)'; ctx.lineWidth = 0.24; ctx.beginPath(); for (const q of [-0.7, -0.38, 0, 0.38, 0.7]) { ctx.moveTo(c.x + r * q, y0 + 0.7); ctx.lineTo(c.x + r * q * 0.86, y1); } ctx.stroke(); }
  ctx.fillStyle = shade('#f1e8d4', -0.06 - dk * 0.05); ctx.beginPath(); ctx.moveTo(c.x - 1.8, y1); ctx.quadraticCurveTo(c.x - 1.9, y1 - 2.6, c.x - 3, y1 - 4); ctx.lineTo(c.x + 3, y1 - 4); ctx.quadraticCurveTo(c.x + 1.9, y1 - 2.6, c.x + 1.8, y1); ctx.fill();
  if (fine) { ctx.strokeStyle = 'rgba(96,74,42,.6)'; ctx.lineWidth = 0.3; ctx.beginPath();                                                          // Akanthus + Voluten
    for (const q of [-1.2, 0, 1.2]) { ctx.moveTo(c.x + q - 0.5, y1 - 0.2); ctx.quadraticCurveTo(c.x + q, y1 - 2.6, c.x + q + 0.5, y1 - 0.2); }
    ctx.moveTo(c.x - 2, y1 - 3.2); ctx.arc(c.x - 2.4, y1 - 3.2, 0.4, 0, 6.3); ctx.moveTo(c.x + 2.8, y1 - 3.2); ctx.arc(c.x + 2.4, y1 - 3.2, 0.4, 0, 6.3); ctx.stroke(); }
  _aBox(x - 3, t0, x + 3, t1, A.ent - 0.4, A.att - 2.4, M, L);                                                                                    // verkröpftes Gebälk
  _aFront(t1, () => { ctx.fillStyle = 'rgba(80,60,34,.3)'; ctx.fillRect(x - 3, -A.ent - 2.4, 6, 0.35); if (fine) { ctx.fillStyle = '#a5402e'; ctx.fillRect(x - 2.5, -A.ent - 5.2, 5, 2.3); ctx.fillStyle = '#e0b95a'; ctx.beginPath(); ctx.arc(x, -A.ent - 4.05, 0.8, 0, 7); ctx.fill(); } });
  _aBox(x - 3.7, t0, x + 3.7, t1 + 0.025, A.att - 2.4, A.att, '#f5eddb', L);
  // Dakerstatue aus violett geädertem Marmor
  const b = _aP(x, 0.89, A.att), R = '#a88f98', D = '#7b6470', E = '#c7b2b8';
  _aBox(x - 1.9, 0.83, x + 1.9, 0.95, A.att, A.att + 1.4, M, L);
  ctx.fillStyle = D; ctx.beginPath(); ctx.moveTo(b.x - 2, b.y - 1.6); ctx.quadraticCurveTo(b.x - 2.5, b.y - 7, b.x - 1.7, b.y - 9.6); ctx.quadraticCurveTo(b.x, b.y - 11, b.x + 1.7, b.y - 9.6); ctx.quadraticCurveTo(b.x + 2.5, b.y - 7, b.x + 2, b.y - 1.6); ctx.fill();
  ctx.fillStyle = R; ctx.beginPath(); ctx.moveTo(b.x - 1.8, b.y - 1.9); ctx.quadraticCurveTo(b.x - 2.1, b.y - 7, b.x - 1.4, b.y - 9.5); ctx.lineTo(b.x + 0.7, b.y - 9.8); ctx.lineTo(b.x + 0.9, b.y - 1.6); ctx.fill();
  if (fine) { ctx.strokeStyle = E; ctx.lineWidth = 0.3; ctx.beginPath(); for (const q of [-1.2, -0.5, 0.3]) { ctx.moveTo(b.x + q, b.y - 2); ctx.lineTo(b.x + q * 0.8, b.y - 5.4); } ctx.stroke(); }
  ctx.strokeStyle = E; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(b.x - 1.6, b.y - 8.4); ctx.lineTo(b.x - 0.2, b.y - 6.4); ctx.lineTo(b.x + 1.5, b.y - 7.6); ctx.stroke();        // verschränkte Hände
  ctx.fillStyle = '#ece2cf'; ctx.beginPath(); ctx.arc(b.x, b.y - 11.2, 1.15, 0, 7); ctx.fill(); ctx.fillStyle = D; ctx.beginPath(); ctx.arc(b.x, b.y - 11.7, 1.15, Math.PI, 0); ctx.fill();
}
// Vergoldetes Viergespann mit Kaiser und Victoria; fährt zur Schauseite hin
function _archQuadriga(L, fine) {
  const G = '#d3a544', D = '#8d6524', H = '#f6dc92', A = ARC, h = A.top + 1.8;
  _aBox(34, 0.26, 62, 0.76, A.top, h, '#e4d8bd', L);
  const seg = (pts, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
  // Wagen (hinten)
  const c = _aP(48, 0.36, h);
  const man = (x, y, k, arm) => { ctx.fillStyle = D; ctx.beginPath(); ctx.moveTo(x - 1.5 * k, y); ctx.quadraticCurveTo(x - 1.9 * k, y - 5 * k, x - 1 * k, y - 7 * k); ctx.lineTo(x + 1.1 * k, y - 7 * k); ctx.quadraticCurveTo(x + 2 * k, y - 4 * k, x + 1.6 * k, y); ctx.fill();
    ctx.fillStyle = G; ctx.beginPath(); ctx.moveTo(x - 1.5 * k, y); ctx.quadraticCurveTo(x - 1.8 * k, y - 5 * k, x - 1 * k, y - 7 * k); ctx.lineTo(x + 0.4 * k, y - 7 * k); ctx.lineTo(x + 0.5 * k, y); ctx.fill();
    seg([[x - 0.8 * k, y - 6.3 * k], [x - 2.6 * k, y - (arm ? 8.2 : 4.6) * k]], 0.8 * k, G); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x, y - 8.1 * k, 1.05 * k, 0, 7); ctx.fill(); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(x - 0.3 * k, y - 8.4 * k, 0.5 * k, 0, 7); ctx.fill(); };
  ctx.fillStyle = D; ctx.beginPath(); ctx.moveTo(c.x + 5.6, c.y - 11.5); ctx.quadraticCurveTo(c.x + 10.5, c.y - 18, c.x + 9, c.y - 8); ctx.quadraticCurveTo(c.x + 7.5, c.y - 7, c.x + 5, c.y - 8.5); ctx.fill();          // Flügel der Victoria
  man(c.x + 4.4, c.y - 4.6, 0.95, true);
  seg([[c.x - 1.6, c.y - 13.2], [c.x + 0.4, c.y - 13.6]], 0.6, H);
  man(c.x, c.y - 4, 1.15, true);
  seg([[c.x - 3, c.y - 13.4], [c.x - 3, c.y - 5]], 0.45, H);                                                                                        // Zepter
  ctx.fillStyle = D; ctx.beginPath(); ctx.moveTo(c.x - 5, c.y - 0.2); ctx.lineTo(c.x - 5.4, c.y - 6.4); ctx.quadraticCurveTo(c.x - 1, c.y - 5, c.x + 4.6, c.y - 3.2); ctx.lineTo(c.x + 5, c.y + 1.8); ctx.quadraticCurveTo(c.x, c.y + 1.6, c.x - 5, c.y - 0.2); ctx.fill();
  ctx.fillStyle = G; ctx.beginPath(); ctx.moveTo(c.x - 4.6, c.y - 0.6); ctx.lineTo(c.x - 4.9, c.y - 5.6); ctx.quadraticCurveTo(c.x - 1, c.y - 4.2, c.x + 1.8, c.y - 3.4); ctx.lineTo(c.x + 1.8, c.y + 0.8); ctx.fill();
  ctx.strokeStyle = D; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(c.x + 5, c.y + 0.2, 1.9, 2.6, 0, 0, 7); ctx.stroke(); ctx.lineWidth = 0.35; ctx.strokeStyle = H; ctx.beginPath(); ctx.moveTo(c.x + 3.1, c.y + 0.2); ctx.lineTo(c.x + 6.9, c.y + 0.2); ctx.moveTo(c.x + 5, c.y - 2.4); ctx.lineTo(c.x + 5, c.y + 2.8); ctx.stroke();
  // vier Pferde nebeneinander
  for (let i = 0; i < 4; i++) { const p = _aP(38.6 + i * 6.2, 0.62, h), x = p.x, y = p.y, q = i % 2;
    for (const [o, col] of [[0.35, D], [0, G]]) { const X = x + o, Y = y + o * 0.4, up = q ? 1.6 : 0;
      seg([[X + 3.4, Y - 4.6], [X + 4.2, Y - 2.4], [X + 3.6, Y - 1.7]], 0.8, col); seg([[X + 2.4, Y - 4.2], [X + 2.9, Y - 1.8], [X + 2.3, Y - 0.8]], 0.8, col);          // Hinterbeine
      seg([[X - 2.6, Y - 3.4], [X - 2.7, Y + 1.1]], 0.8, col); seg([[X - 3.2, Y - 3.4], [X - 5.2, Y - 2.8 - up], [X - 4.8, Y - 0.6 - up]], 0.8, col);               // Vorderbeine, eines erhoben
      seg([[X + 2.8, Y - 6.2], [X - 2.4, Y - 4]], 3, col); seg([[X - 2.6, Y - 4.8], [X - 4.4, Y - 9.2 - q * 0.5]], 1.9, col); seg([[X - 4.4, Y - 9.4 - q * 0.5], [X - 6.4, Y - 7.9 - q * 0.3]], 1.3, col);
      seg([[X + 4, Y - 6.8], [X + 5.6, Y - 4.6]], 0.7, col); }
    seg([[x + 2.4, y - 7.1], [x - 1.8, y - 5.2]], 0.6, H); if (fine) { seg([[x - 3.2, y - 6.4], [x - 3.9, y - 9.9 - q * 0.5]], 0.5, D); seg([[x - 2.7, y - 5.6], [x - 1.7, y - 2.7]], 0.4, '#a5402e'); } }
}
// Vordere Ebene: alles, was VOR den Durchfahrenden liegt
function drawArchFront(gx, gy, lift, dir) {
  const flip = dir === 'y', L = _archLight(flip), s = cam.scale, A = ARC, P = _aP, M = '#ebe1ca', fine = s > 1.1 && !SILH;
  const hi = shade('#fbf4e4', L.f), lo = 'rgba(78,58,34,.55)', bg = shade('#cdbf9f', L.f), W = A.a1 - A.a0, c0 = (A.ox0 + A.ox1) / 2;
  _archBegin(gx, gy, lift, flip);
  { const p = P(A.cols[3], 0.1, 0); ctx.fillStyle = shade('#e2bd78', L.s - 0.1); ctx.fillRect(p.x - 1.8, p.y - 34, 3.6, 26); _aBox(A.cols[3] - 3.2, 0.02, A.cols[3] + 3.2, 0.21, 0, 9, M, L); _aBox(A.cols[3] - 3.4, 0, A.cols[3] + 3.4, 0.21, A.ent - 4, A.att, M, L); }   // rückwärtige Säule
  // Schmalseite
  _aSide(A.a1, () => { const l = (1 - A.t1) * 32, w = (A.t1 - A.t0) * 32, f = L.s, m = l + w / 2;
    const h2 = shade('#fbf4e4', f), b2 = shade('#cdbf9f', f - 0.04);
    _aRect(l, 0, w, A.ent, shade(M, f));
    if (fine) { ctx.strokeStyle = 'rgba(80,60,34,.16)'; ctx.lineWidth = 0.25; ctx.beginPath(); for (let i = 1; i < 9; i++) { ctx.moveTo(l, -i * 4.2); ctx.lineTo(l + w, -i * 4.2); for (let j = (i % 2) * 2.4 + 2.4; j < w; j += 4.8) { ctx.moveTo(l + j, -i * 4.2); ctx.lineTo(l + j, -i * 4.2 + 4.2); } } ctx.stroke(); }
    for (const q of [l, l + w - 2.6]) { _aRect(q, 9, 2.6, 34.4, shade('#e2bd78', f)); _aRect(q - 0.3, 34.4, 3.2, A.ent, h2); _aRect(q - 0.3, 7.6, 3.2, 9, h2); }                                 // Eckpilaster
    if (fine) { _aRelief(l + 4, 10, l + w - 4, 17, 4, 2, b2, h2, lo); _aRect(l + 3, 18.4, w - 6, 19.4, h2); _aTondo(m, 27, 5.2, 0, h2, lo, '#8e3b2c'); }
    _aRect(l, 0, w, 3, shade(M, f - 0.08)); });
  // Schauseite mit freiem Mittelbogen (Loch per evenodd)
  _aFront(A.t1, () => {
    const arch = (cx, r, sp) => { ctx.moveTo(cx - r, 0); ctx.lineTo(cx - r, -sp); ctx.arc(cx, -sp, r, Math.PI, 0); ctx.lineTo(cx + r, 0); ctx.closePath(); };
    ctx.save(); ctx.beginPath(); ctx.rect(A.a0, -A.ent, W, A.ent); arch(c0, A.r, A.spring); ctx.clip('evenodd');
    const g = ctx.createLinearGradient(0, 0, 0, -A.ent); g.addColorStop(0, shade(M, L.f - 0.07)); g.addColorStop(0.3, shade(M, L.f)); g.addColorStop(1, shade(M, L.f + 0.02)); ctx.fillStyle = g; ctx.fillRect(A.a0, -A.ent, W, A.ent);
    if (fine) { ctx.strokeStyle = 'rgba(80,60,34,.15)'; ctx.lineWidth = 0.25; ctx.beginPath(); for (let i = 1; i < 9; i++) { ctx.moveTo(A.a0, -i * 4.2); ctx.lineTo(A.a1, -i * 4.2); for (let j = (i % 2) * 3.6 + 3.6; j < W; j += 7.2) { ctx.moveTo(A.a0 + j, -i * 4.2); ctx.lineTo(A.a0 + j, -i * 4.2 + 4.2); } } ctx.stroke(); }
    _aRect(A.a0, 0, W, 3, shade(M, L.f - 0.12)); _aRect(A.a0, 3, W, 3.5, hi);
    ctx.restore();
    for (const m of [A.sx, 96 - A.sx]) {                                   // Seitendurchgänge
      const x0 = m - A.sr, x1 = m + A.sr;
      ctx.save(); ctx.beginPath(); arch(m, A.sr, A.ss); ctx.clip();
      ctx.fillStyle = '#5a4a36'; ctx.fillRect(x0, -20, 11, 20); ctx.fillStyle = '#b3a583'; poly([{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: -10.4 }]);                                   // Boden
      const w = ctx.createLinearGradient(x0, 0, x1, 0); w.addColorStop(0, shade(M, L.s - 0.14)); w.addColorStop(1, shade(M, L.s - 0.5));
      ctx.fillStyle = w; poly([{ x: x0, y: 0 }, { x: x1, y: -10.4 }, { x: x1, y: -24 }, { x: x0, y: -13.5 }]);
      ctx.fillStyle = 'rgba(40,28,18,.45)'; ctx.beginPath(); ctx.moveTo(x0, -13); ctx.lineTo(x1, -23.4); ctx.lineTo(x0, -23.4); ctx.fill(); ctx.restore();
      ctx.strokeStyle = hi; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(m, -A.ss, A.sr + 0.65, Math.PI, 0); ctx.stroke();
      ctx.strokeStyle = lo; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.arc(m, -A.ss, A.sr + 1.4, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(m, -A.ss, A.sr, Math.PI, 0); ctx.stroke();
      _aRect(x0 - 2.6, A.ss - 1, 2.6, A.ss, hi); _aRect(x1, A.ss - 1, 2.6, A.ss, hi);
      _aRect(m - 0.8, A.ss + A.sr - 0.4, 1.6, A.ss + A.sr + 1.9, hi);
      if (fine) { _aRelief(m - 9, 21, m + 9, 25.2, 9, m | 0, bg, hi, lo);                                                                          // Fries: Feldzug
        _aRect(m - 9, 26, 18, 36.4, '#8e3b2c'); ctx.strokeStyle = hi; ctx.lineWidth = 0.4; ctx.strokeRect(m - 9, -36.4, 18, 10.4);                     // Porphyrfeld mit Rundbildern
        _aTondo(m - 4.5, 31.2, 4, m > 48 ? 1 : 0, hi, lo, bg); _aTondo(m + 4.5, 31.2, 4, m > 48 ? 0 : 1, hi, lo, bg); }
      else { _aRect(m - 9, 26, 18, 36.4, '#a4604c'); for (const q of [-4.5, 4.5]) { ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(m + q, -31.2, 3.8, 0, 7); ctx.fill(); } }
    }
    // Archivolte des Hauptbogens: drei Faszien, Keilsteinfugen, Schlussstein
    for (const [o, w, c] of [[1.5, 3, hi], [1.1, 0.35, lo], [2.1, 0.3, lo], [3.05, 0.4, lo]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(c0, -A.spring, A.r + o, Math.PI, 0); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(50,34,20,.55)'; ctx.lineWidth = 0.5; ctx.beginPath(); arch(c0, A.r, A.spring); ctx.stroke();
    _aRect(A.ox0 - 1.8, A.spring - 1.8, 1.8, A.spring, hi); _aRect(A.ox1, A.spring - 1.8, 1.8, A.spring, hi);
    if (fine) { _aVictory(37.4, 34.6, 1, hi, lo); _aVictory(58.6, 34.6, -1, hi, lo); }
    ctx.fillStyle = shade('#fffaf0', L.f); ctx.beginPath(); ctx.moveTo(c0 - 1.4, -A.spring - A.r + 0.4); ctx.lineTo(c0 - 2.2, -A.ent); ctx.lineTo(c0 + 2.2, -A.ent); ctx.lineTo(c0 + 1.4, -A.spring - A.r + 0.4); ctx.fill();
    ctx.strokeStyle = lo; ctx.lineWidth = 0.3; ctx.stroke();
  });
  // Gebälk: Architrav, Fries, Zahnschnitt, Gesims
  _aBox(A.a0, A.t0, A.a1, A.t1 + 0.01, A.ent, A.att - 2.4, M, L);
  const band = (f, x, w) => f(() => { ctx.fillStyle = 'rgba(80,60,34,.3)'; ctx.fillRect(x, -A.ent - 1.2, w, 0.25); ctx.fillRect(x, -A.ent - 2.4, w, 0.35);
    if (fine) { ctx.strokeStyle = 'rgba(96,74,42,.55)'; ctx.lineWidth = 0.35; ctx.beginPath(); for (let i = x + 1.6; i < x + w - 1; i += 3.2) { ctx.moveTo(i - 1.3, -A.ent - 3.2); ctx.quadraticCurveTo(i, -A.ent - 5.6, i + 1.3, -A.ent - 3.2); } ctx.stroke();       // Rankenfries
      ctx.fillStyle = 'rgba(70,50,28,.5)'; for (let i = x + 0.4; i < x + w - 0.4; i += 1.3) ctx.fillRect(i, -A.att + 2.4, 0.65, 0.8); } });
  band(f => _aFront(A.t1 + 0.01, f), A.a0, W); band(f => _aSide(A.a1, f), (1 - A.t1) * 32, 19.2);
  _aBox(A.a0 - 0.8, A.t0 - 0.03, A.a1 + 0.8, A.t1 + 0.035, A.att - 2.4, A.att, '#f5eddb', L);
  // Attika
  _aBox(A.a0 + 0.8, A.t0 + 0.02, A.a1 - 0.8, A.t1 - 0.02, A.att, A.crown, M, L);
  _aSide(A.a1 - 0.8, () => { if (fine) _aRelief(10.5, A.att + 2.4, 21.5, A.crown - 2.2, 3, 0, shade('#cdbf9f', L.s - 0.04), shade('#fbf4e4', L.s), lo); });
  _aFront(A.t1 - 0.02, () => { const h0 = A.att + 1.4, h1 = A.crown - 1, x0 = 31.8, x1 = 57.2, cx = (x0 + x1) / 2;   // zwischen den Statuen sichtbar zentriert
    _aRect(x0 - 0.9, h0 - 0.7, x1 - x0 + 1.8, h1 + 0.7, hi); _aRect(x0, h0, x1 - x0, h1, shade('#e2d6ba', L.f)); ctx.strokeStyle = lo; ctx.lineWidth = 0.35; ctx.strokeRect(x0, -h1, x1 - x0, h1 - h0);
    const T = ['S·P·Q·R', 'IMP·CAESARI·AVGVSTO', 'ARCVM·TRIVMPHIS', 'INSIGNEM·DICAVIT'], rh = (h1 - h0 - 0.8) / 4;
    if (s > 1.5 && !SILH) T.forEach((t, i) => _aText(t, cx, h1 - 0.4 - rh * (i + 0.86), rh * 0.7, x1 - x0 - 1.8, flip, 'rgba(92,58,18,.95)'));
    else for (let i = 0; i < 4; i++) { const w = [8, 21, 18, 19][i]; _aRect(cx - w / 2, h1 - 0.4 - rh * (i + 0.8), w, h1 - 0.4 - rh * (i + 0.35), 'rgba(92,62,26,.55)'); }
    if (fine) for (const m of [A.sx, 96 - A.sx]) { for (const q of [-4.7, 4.7]) _aRelief(m + q - 4, A.att + 2, m + q + 4, A.crown - 1.8, 3, (m + q) | 0, bg, hi, lo); } });       // Relieftafeln
  _aBox(A.a0 - 0.2, A.t0 - 0.01, A.a1 + 0.2, A.t1 + 0.012, A.crown, A.crown + 1.1, shade2hex(M, -0.06), L);
  _aBox(A.a0 - 0.8, A.t0 - 0.03, A.a1 + 0.8, A.t1 + 0.03, A.crown + 1.1, A.top, '#f7f0df', L);
  const win = (typeof winterAmount === 'function') ? winterAmount(tickCount) : 0;
  if (win > 0) { ctx.fillStyle = 'rgba(244,247,252,' + (0.8 * win).toFixed(2) + ')'; poly([P(A.a0 - 0.8, A.t0 - 0.03, A.top), P(A.a1 + 0.8, A.t0 - 0.03, A.top), P(A.a1 + 0.8, A.t1 + 0.03, A.top), P(A.a0 - 0.8, A.t1 + 0.03, A.top)]); }
  else { ctx.fillStyle = 'rgba(120,100,66,.16)'; poly([P(A.a0 + 1.4, A.t0 + 0.04, A.top), P(A.a1 - 1.4, A.t0 + 0.04, A.top), P(A.a1 - 1.4, A.t1 - 0.04, A.top), P(A.a0 + 1.4, A.t1 - 0.04, A.top)]);   // Dachplatten hinter der Brüstung
    if (fine) { ctx.strokeStyle = 'rgba(96,78,48,.3)'; ctx.lineWidth = 0.3; ctx.beginPath(); const ln = (a, b) => { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); };
      for (let i = 0; i <= 12; i++) { const x = A.a0 + 1.4 + i * (W - 2.8) / 12; ln(P(x, A.t0 + 0.04, A.top), P(x, A.t1 - 0.04, A.top)); }
      for (let i = 0; i <= 3; i++) { const t = A.t0 + 0.04 + i * (A.t1 - A.t0 - 0.08) / 3; ln(P(A.a0 + 1.4, t, A.top), P(A.a1 - 1.4, t, A.top)); } ctx.stroke(); } }
  _archQuadriga(L, fine);
  for (const x of A.cols) _archColumn(x, L, fine);
  ctx.restore();
  const m = P(c0, 0.5, A.top + 18), n = project(gx, gy); return { cx: n.x + (flip ? -m.x : m.x) * s, topY: n.y - (lift || 0) * s + m.y * s };
}
function shade2hex(hex, f) { const n = parseInt(hex.slice(1), 16), k = v => Math.max(0, Math.min(255, Math.round(v * (1 + f)))); return '#' + ((1 << 24) | (k(n >> 16) << 16) | (k((n >> 8) & 255) << 8) | k(n & 255)).toString(16).slice(1); }
// Umrisse für die Nacht-Lichtkarte: zwei Pfeiler + schwebender Aufbau (die Durchfahrt bleibt offen)
function archBoxes(x, y, dir) {
  const s = cam.scale, B = (a0, a1, e, H) => dir === 'y' ? { x0: x + 0.2, x1: x + 0.98, y0: y + a0, y1: y + a1, e, H } : { x0: x + a0, x1: x + a1, y0: y + 0.2, y1: y + 0.98, e, H };
  return [B(0.1, 1.1, 0, 63), B(1.9, 2.9, 0, 63), B(1.1, 1.9, 36 * s, 27)];
}
