/* TERRANOVA · gardens.js — Ziergärten und Skulpturen
   Beides wird einmal hochaufgelöst in ein Sprite gezeichnet und danach nur noch kopiert:
   so darf jedes Blatt und jede Gewandfalte gezeichnet werden, ohne dass das Bild ruckelt.
   Zeichenkoordinaten im Sprite: Welt-px bei Zoom 1, Ursprung am übergebenen Ankerpunkt. */

let _dsprPx = 0;
const _DSPR = new Map(), _DLEV = [1, 1.5, 2.2, 3.2, 4.6, 6.6, 9.5];
function detailSprite(key, x, y, s, box, fn) {
  const need = Math.abs(ctx.getTransform().a || 1) * s, lv = _DLEV.find(l => l >= need * 0.95) || _DLEV[_DLEV.length - 1], id = key + '@' + lv;
  let c = _DSPR.get(id);
  if (c) { _DSPR.delete(id); _DSPR.set(id, c); }                                   // zuletzt benutzt -> ans Ende
  else {
    c = document.createElement('canvas'); c.width = Math.ceil((box[2] - box[0]) * lv); c.height = Math.ceil((box[3] - box[1]) * lv);
    const g = c.getContext('2d'), keep = ctx, kc = cam; g.scale(lv, lv); g.translate(-box[0], -box[1]); g.lineJoin = g.lineCap = 'round';
    ctx = g; cam = { x: 0, y: 0, scale: 1 }; try { fn(); } finally { ctx = keep; cam = kc; }
    _DSPR.set(id, c); _dsprPx += c.width * c.height;
    while (_dsprPx > 22e6 && _DSPR.size > 1) { const k = _DSPR.keys().next().value, o = _DSPR.get(k); _dsprPx -= o.width * o.height; o.width = o.height = 0; _DSPR.delete(k); }   // Speichergrenze (~90 MB)
  }
  ctx.drawImage(c, x + box[0] * s, y + box[1] * s, c.width / lv * s, c.height / lv * s);
}

// ---- kleine Werkzeuge (im Sprite) ----
const _gP = (u, v, h) => ({ x: (u - v) * TW / 2, y: (u + v) * TH / 2 - (h || 0) });
const _gQ = (pts, col) => { ctx.fillStyle = col; poly(pts); };
const _gE = (x, y, rx, ry, col, rot) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, 7); ctx.fill(); };
function _gBox(u0, v0, u1, v1, h0, h1, col) { const P = _gP;
  _gQ([P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)], shade(col, -0.08));
  _gQ([P(u1, v1, h0), P(u1, v0, h0), P(u1, v0, h1), P(u1, v1, h1)], shade(col, -0.27));
  _gQ([P(u0, v0, h1), P(u1, v0, h1), P(u1, v1, h1), P(u0, v1, h1)], shade(col, 0.08)); }
// weiche Form durch Punkte [x,y] (y nach oben)
function _soft(p, close) { const n = p.length, m = (a, b) => [(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2]; ctx.beginPath();
  if (close === false) { ctx.moveTo(p[0][0], -p[0][1]); for (let i = 1; i < n - 1; i++) { const q = m(p[i], p[i + 1]); ctx.quadraticCurveTo(p[i][0], -p[i][1], q[0], q[1]); } ctx.lineTo(p[n - 1][0], -p[n - 1][1]); return; }
  let q = m(p[n - 1], p[0]); ctx.moveTo(q[0], q[1]); for (let i = 0; i < n; i++) { q = m(p[i], p[(i + 1) % n]); ctx.quadraticCurveTo(p[i][0], -p[i][1], q[0], q[1]); } ctx.closePath(); }
// Laub: viele kleine Tupfer, Licht von links oben
function _leaves(x, y, rx, ry, n, seed, cols, r) {
  const L = []; for (let i = 0; i < n; i++) { const a = rng2(seed + i * 7, i * 13 + 3) * 6.283, d = Math.sqrt(rng2(seed + i * 11, i * 5 + 1)); L.push([Math.cos(a) * d, Math.sin(a) * d, i]); }
  L.sort((a, b) => (b[0] + b[1] * 1.6) - (a[0] + a[1] * 1.6));                    // dunkle Seite zuerst, helle zuletzt
  L.forEach(([a, b, i], k) => _gE(x + a * rx, y + b * ry, r * (0.8 + rng2(i, seed) * 0.5), r * 0.72, cols[Math.min(cols.length - 1, Math.floor((k / n) * cols.length + rng2(i * 3, seed) * 0.8))], i)); }
const GREEN = ['#2c4a22', '#38602a', '#477634', '#5b8e3e', '#79a94e'], CYPR = ['#1d3420', '#274528', '#335833', '#44703f'], OLIV = ['#46563a', '#5c6f4a', '#77895c', '#97a678'];
function _snowOn(x, y, rx, ry, w) { if (w > 0) _gE(x, y, rx, ry, 'rgba(242,246,252,' + (0.85 * w).toFixed(2) + ')'); }

// ============================================================
//  GARTEN (hortus): Buchsbaumhecken, Kieswege, Beete – Nachbarfelder wachsen zusammen
// ============================================================
// Mittelstücke: 0 Brunnen · 1 Zypressen mit Marmorvase · 2 Weinlaube · 3 Rosengarten mit Herme · 4 Ölbaum mit Rundbank
function _gardenPav(x, y) {                                                        // (x,y) = SÜDOST-Feld eines 2×2-Blocks mit Rundtempel
  if (!(isGarden(x, y) && isGarden(x - 1, y) && isGarden(x, y - 1) && isGarden(x - 1, y - 1))) return false;
  const ext = [[x - 1, y - 2], [x, y - 2], [x - 2, y - 1], [x - 2, y], [x - 1, y + 1], [x, y + 1], [x + 1, y - 1], [x + 1, y]];
  return !ext.some(([a, b]) => isGarden(a, b)) || (x % 4 === 1 && y % 4 === 1) || (x % 4 === 3 && y % 4 === 3); }

function drawGarden(gx, gy, baseLift) {
  const s = cam.scale, N = project(gx, gy), lift = (baseLift || 0) * s, ox = N.x, oy = N.y - lift;
  const nb = [isGarden(gx, gy - 1), isGarden(gx + 1, gy), isGarden(gx, gy + 1), isGarden(gx - 1, gy)];    // NO, SO, SW, NW
  const road = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => roadNbr(gx + a, gy + b)), alone = !nb.some(Boolean);
  const gate = nb.map((n, i) => !n && (road[i] || (alone && !road.some(Boolean) && (i === 1 || i === 2))));   // Eingang zur Straße
  const pav = [_gardenPav(gx, gy), _gardenPav(gx + 1, gy), _gardenPav(gx + 1, gy + 1), _gardenPav(gx, gy + 1)];   // Rundtempel an Ecke N, O, S, W
  const anyPav = pav.some(Boolean), kind = anyPav ? 3 : Math.floor(hash01(gx * 3 + 11, gy * 5 + 7) * 5), look = Math.floor(hash01(gx + 5, gy + 9) * 3);
  const si = seasonIndex(tickCount), win = Math.round(winterAmount(tickCount) * 3) / 3;
  const bits = a => a.reduce((n, b, i) => n | (b ? 1 << i : 0), 0), key = 'g' + [bits(nb), bits(gate), bits(pav), kind, look, si, win.toFixed(1)].join('_');
  detailSprite(key, ox, oy, s, [-36, -46, 36, 36], () => _gardenArt(nb, gate, pav, kind, look, si, win));
  if (!SILH) _gardenLife(gx, gy, ox, oy, s, kind, win, anyPav);
  let top = oy + (16 - [16, 26, 17, 18, 25][kind]) * 1 * s;
  if (pav[0]) { detailSprite('pav' + win.toFixed(1), ox, oy, s, [-22, -48, 24, 16], () => _tempiettoArt(win)); top = oy - 46 * s; }
  return { cx: ox, topY: top };
}

function _gardenArt(nb, gate, pav, kind, look, si, win) {
  const P = _gP, sd = kind * 31 + look * 7 + 5, fl = [1, 1, 0.55, 0][si] * (1 - win);        // fl = Blütenmenge der Jahreszeit
  // Rasen in Mähstreifen
  const lawn = si === 2 ? '#8a9a48' : si === 3 ? '#7f9058' : si === 1 ? '#7aa145' : '#74a548';
  _gQ([P(0, 0), P(1.003, 0), P(1.003, 1.003), P(0, 1.003)], lawn);
  for (let i = 0; i < 8; i += 2) _gQ([P(i / 8, 0), P((i + 1) / 8, 0), P((i + 1) / 8, 1), P(i / 8, 1)], 'rgba(255,255,210,.07)');
  for (let i = 0; i < 90; i++) { const p = P(rng2(i * 3, sd), rng2(sd * 3, i * 7)); ctx.fillStyle = i % 2 ? 'rgba(40,70,20,.28)' : 'rgba(200,220,130,.3)'; ctx.fillRect(p.x, p.y - 0.7, 0.3, 0.9); }
  if (win > 0) _gQ([P(0, 0), P(1, 0), P(1, 1), P(0, 1)], 'rgba(238,243,250,' + (0.6 * win).toFixed(2) + ')');
  // Wege: Kies mit Kantensteinen
  const w = 0.075, open = nb.map((n, i) => n || gate[i]), arms = [[0.5 - w, 0, 0.5 + w, 0.5], [0.5, 0.5 - w, 1, 0.5 + w], [0.5 - w, 0.5, 0.5 + w, 1], [0, 0.5 - w, 0.5, 0.5 + w]];
  const path = (g, col) => { ctx.fillStyle = col; ctx.beginPath(); arms.forEach((a, i) => { if (!open[i]) return; const [u0, v0, u1, v1] = i % 2 ? [a[0], a[1] - g, a[2], a[3] + g] : [a[0] - g, a[1], a[2] + g, a[3]];
      [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); });
    const c = P(0.5, 0.5), r = (0.2 + g) * TW * 0.7071; ctx.moveTo(c.x + r, c.y); ctx.ellipse(c.x, c.y, r, r / 2, 0, 0, 7); ctx.fill(); };
  path(0.022, '#a3977c'); path(0.012, '#cfc4a6'); path(0, win > 0.5 ? '#e6e4dc' : '#dccfa9');
  ctx.save(); ctx.beginPath(); arms.forEach((a, i) => { if (open[i]) { [P(a[0], a[1]), P(a[2], a[1]), P(a[2], a[3]), P(a[0], a[3])].forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); } }); { const c = P(0.5, 0.5); ctx.moveTo(c.x + 9, c.y); ctx.ellipse(c.x, c.y, 9, 4.5, 0, 0, 7); } ctx.clip();
  for (let i = 0; i < 260; i++) { const p = P(rng2(i * 5, 9), rng2(7, i * 3)); _gE(p.x, p.y, 0.32, 0.2, ['#b9a981', '#f0e6c8', '#a08f6a'][i % 3]); } ctx.restore();

  const items = [], add = (u, v, fn) => items.push([u + v, fn]);
  // vier Beete in den Feldvierteln
  const pal = [['#d8344a', '#f4efe4', '#e8b93a'], ['#8d63c8', '#c9a3ea', '#f2ecdf'], ['#ef8a34', '#f6cf4a', '#d43c5c']][look];
  [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7]].forEach(([u, v], q) => {        // N, O, S, W
    if (pav[q]) { const du = q === 1 || q === 2 ? -0.1 : 0.1, dv = q >= 2 ? -0.1 : 0.1; add(u + du, v + dv, () => _bush(P(u + du, v + dv), 2.6, sd + q, fl, pal[0], win)); return; }
    add(u, v, () => _bed(u, v, kind, q, pal, fl, sd + q * 17, win, si)); });
  // Hecken an freien Kanten (hinten vor allem anderen, vorne danach), mit Eingang und Pfosten
  const hed = (e) => { const d = 0.035, t = 0.1, a = nb[(e + 3) % 4], b = nb[(e + 1) % 4], seg = gate[e] ? [[0, 0.385], [0.615, 1]] : [[0, 1]];
    for (const [p, q] of seg) { const lo = p || d, hi = q === 1 ? 1 - d : q, L = p === 0 && (e === 0 || e === 2 ? nb[3] : nb[0]) ? 0 : lo, R = q === 1 && (e === 0 || e === 2 ? nb[1] : nb[2]) ? 1 : hi;
      if (e === 0) _hedge(L, d, R, d + t, sd + e, win, fl); else if (e === 2) _hedge(L, 1 - d - t, R, 1 - d, sd + e, win, fl); else if (e === 3) _hedge(d, L, d + t, R, sd + e, win, fl); else _hedge(1 - d - t, L, 1 - d, R, sd + e, win, fl); }
    if (gate[e]) for (const k of [0.375, 0.625]) { const [u, v] = e === 0 ? [k, 0.08] : e === 2 ? [k, 0.92] : e === 3 ? [0.08, k] : [0.92, k];   // Torpfosten mit Kugel
      _gBox(u - 0.026, v - 0.026, u + 0.026, v + 0.026, 0, 5.2, '#e4dac2'); _gBox(u - 0.036, v - 0.036, u + 0.036, v + 0.036, 5.2, 5.8, '#efe7d4'); const p = P(u, v, 6.6); _ball(p.x, p.y, 0.95, '#e9e0cc'); } };
  // Kugelbuchs auf den freien Ecken (die hintere vor allem anderen)
  const corner = front => { [[0, 3, 0.085, 0.085], [0, 1, 0.915, 0.085], [2, 3, 0.085, 0.915], [1, 2, 0.915, 0.915]].forEach(([i, j, u, v], k) => { if (nb[i] || nb[j] || (k > 0) !== !!front) return;
    const p = P(u, v, 6); _gE(p.x, p.y, 2.5, 2.4, GREEN[0]); _leaves(p.x, p.y, 2.15, 2.05, 60, sd + i, GREEN, 0.5); _snowOn(p.x - 0.3, p.y - 1.4, 1.7, 0.9, win); }); };
  if (!nb[0]) hed(0); if (!nb[3]) hed(3); corner(0);
  if (!pav.some(Boolean)) add(0.5, 0.5, () => _centre(kind, look, pal, fl, win, sd, si)); else add(0.5, 0.5, () => _urn(P(0.5, 0.5), 0.8, pal, fl, win));
  items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
  if (!nb[1]) hed(1); if (!nb[2]) hed(2);
  corner(1);
}
function _ball(x, y, r, col) { const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r); g.addColorStop(0, shade(col, 0.12)); g.addColorStop(1, shade(col, -0.32)); _gE(x, y, r, r, g); }
// geschnittene Buchsbaumhecke als Quader mit Blattstruktur
function _hedge(u0, v0, u1, v1, seed, win, fl) {
  const P = _gP, H = 4.6, c = '#40692f';
  _gQ([P(u0, v0), P(u1 + 0.05, v0), P(Math.min(1, u1 + 0.05), Math.min(1, v1 + 0.05)), P(u0, Math.min(1, v1 + 0.03))], 'rgba(20,30,8,.22)');
  _gBox(u0, v0, u1, v1, 0, H, c);
  const dab = (a, b, h, cols, i) => { const p = P(a, b, h); _gE(p.x, p.y, 0.5 + rng2(i, seed) * 0.35, 0.42, cols[Math.floor(rng2(seed + i, i * 3) * cols.length)], i); };
  const len = Math.max(u1 - u0, v1 - v0), n = Math.round(150 * len);
  for (let i = 0; i < n; i++) { const a = rng2(i * 7, seed), b = rng2(seed * 5, i * 11);
    dab(u0 + (u1 - u0) * a, v1, H * b, ['#33561f', '#467232', '#58883c'], i); if (i % 2 || v1 - v0 > 0.2) dab(u1, v0 + (v1 - v0) * a, H * b, ['#25411b', '#30521f', '#3c6229'], i + 1);
    dab(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, H, ['#5b8d3d', '#75a84c', '#8bbb5c', '#4c7a35'], i + 2); }
  if (win > 0) _gQ([P(u0, v0, H + 0.3), P(u1, v0, H + 0.3), P(u1, v1, H + 0.3), P(u0, v1, H + 0.3)], 'rgba(242,246,252,' + (0.8 * win).toFixed(2) + ')');
}
function _bush(p, r, seed, fl, col, win) {
  _gE(p.x + 0.8, p.y + 0.2, r * 1.15, r * 0.5, 'rgba(20,30,8,.26)'); _gE(p.x, p.y - r * 0.8, r, r * 0.92, GREEN[0]); _leaves(p.x, p.y - r * 0.85, r * 0.95, r * 0.85, Math.round(26 * r), seed, GREEN, 0.5);
  for (let i = 0; i < Math.round(9 * fl); i++) { const a = rng2(seed + i, 3) * 6.28, d = Math.sqrt(rng2(i, seed)) * 0.82, x = p.x + Math.cos(a) * r * d, y = p.y - r * 0.9 + Math.sin(a) * r * 0.75 * d; _gE(x, y, 0.62, 0.56, shade(col, -0.18)); _gE(x - 0.12, y - 0.14, 0.4, 0.34, shade(col, 0.16)); }
  _snowOn(p.x - 0.2, p.y - r * 1.45, r * 0.72, r * 0.34, win); }
function _flower(x, y, col, h) { ctx.strokeStyle = '#4c7a35'; ctx.lineWidth = 0.28; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  for (let k = 0; k < 5; k++) { const a = k * 1.257; _gE(x + Math.cos(a) * 0.46, y - h + Math.sin(a) * 0.36, 0.38, 0.32, shade(col, k < 2 ? -0.14 : 0.06)); } _gE(x, y - h, 0.24, 0.2, '#f6d75a'); }
// ein Beet (u,v = Mitte): Steinrand, Erde, Bepflanzung je nach Gartenart
function _bed(u, v, kind, q, pal, fl, seed, win, si) {
  const P = _gP, r = 0.12, corner = q === 0;
  if (kind === 1 && (q === 1 || q === 3)) { const p = P(u, v); _cypress(p, 24 + (seed % 3), seed, win); return; }
  if (kind === 4 && (q === 0)) { _bush(P(u, v), 3.4, seed, fl, pal[2], win); return; }
  _gBox(u - r, v - r, u + r, v + r, 0, 1, '#cbbd9c'); _gQ([P(u - r + 0.02, v - r + 0.02, 1), P(u + r - 0.02, v - r + 0.02, 1), P(u + r - 0.02, v + r - 0.02, 1), P(u - r + 0.02, v + r - 0.02, 1)], win > 0.5 ? '#d9dcdc' : '#5f4329');
  if (kind === 3) { for (const [a, b] of [[-0.05, -0.05], [0.055, -0.05], [-0.05, 0.055], [0.055, 0.055]]) { const p = P(u + a, v + b, 1); _bush(p, 1.75, seed + a * 100, fl * 1.1, pal[(q + (a > 0 ? 1 : 0)) % 2], win); } return; }
  const N = 5, lav = kind === 1 || (kind === 2 && q % 2);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = u - r + 0.035 + (2 * r - 0.07) * (i / (N - 1)), b = v - r + 0.035 + (2 * r - 0.07) * (j / (N - 1)), p = P(a, b, 1), h = lav ? 2.6 : 1.5 + rng2(i * 3 + seed, j) * 0.6;
    _gE(p.x, p.y - 0.4, 0.85, 0.6, ['#3f6a2c', '#4f7f36', '#5f9140'][(i * 2 + j) % 3]);
    if (fl <= 0 || rng2(i + seed, j * 5) > fl + 0.05) continue;
    if (lav) { ctx.strokeStyle = '#6d8a52'; ctx.lineWidth = 0.25; for (const d of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + d, p.y - h); ctx.stroke(); for (let k = 0; k < 3; k++) _gE(p.x + d * (0.7 + k * 0.15), p.y - h * (0.65 + k * 0.17), 0.3, 0.32, k === 2 ? '#b99be6' : '#8461bd'); } }
    else { const ring = Math.max(Math.abs(i - 2), Math.abs(j - 2)); _flower(p.x, p.y, pal[ring % 3], h); } }
  _snowOn(P(u, v, 1.6).x, P(u, v, 1.6).y, 5.6, 2.7, win * 0.7);
}
function _cypress(p, H, seed, win) {
  _gE(p.x + 2.6, p.y + 0.9, 4.6, 1.5, 'rgba(18,26,8,.28)'); ctx.strokeStyle = '#5e4128'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 3); ctx.stroke();
  const w = t => 3.1 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8);        // Flammenform
  ctx.fillStyle = CYPR[0]; ctx.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20; ctx.lineTo(p.x - w(t), p.y - 1.8 - t * H); } for (let i = 20; i >= 0; i--) { const t = i / 20; ctx.lineTo(p.x + w(t), p.y - 1.8 - t * H); } ctx.fill();
  for (let i = 0; i < 230; i++) { const t = rng2(i * 7, seed), a = rng2(seed, i * 3) * 2 - 1, x = p.x + a * w(t) * 0.95, y = p.y - 1.8 - t * H; ctx.strokeStyle = CYPR[Math.max(0, Math.min(3, Math.floor(2 - a * 1.9 + rng2(i, 5) * 0.9)))]; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(x, y + 0.7); ctx.lineTo(x - a * 0.35, y - 0.9); ctx.stroke(); }
  if (win > 0) for (let i = 0; i < 9; i++) { const t = 0.15 + i * 0.09; _snowOn(p.x - w(t) * 0.35, p.y - 1.8 - t * H, w(t) * 0.5, 0.5, win); } }
// Marmorvase mit Blumen
function _urn(p, k, pal, fl, win) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(k, k); _gE(1.6, 0.5, 5, 2.1, 'rgba(20,20,8,.25)');
  _drumG(0, 0, 3.4, 1.6, '#e6dcc6'); _drumG(0, -1.6, 2.5, 3.2, '#efe7d6'); _drumG(0, -4.8, 3.1, 0.8, '#f4eede');
  ctx.fillStyle = _marbleG(-3.6, 3.6); ctx.beginPath(); ctx.moveTo(-1.1, -5.6); ctx.lineTo(1.1, -5.6); ctx.quadraticCurveTo(0.9, -6.8, 2.7, -7.6); ctx.quadraticCurveTo(3.8, -9, 3, -11); ctx.lineTo(3.7, -11.8); ctx.lineTo(-3.7, -11.8); ctx.lineTo(-3, -11); ctx.quadraticCurveTo(-3.8, -9, -2.7, -7.6); ctx.quadraticCurveTo(-0.9, -6.8, -1.1, -5.6); ctx.fill();
  ctx.strokeStyle = 'rgba(110,92,62,.5)'; ctx.lineWidth = 0.25; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 0.5, -7.2); ctx.quadraticCurveTo(i * 1.05, -8, i * 0.95, -9.2); ctx.stroke(); }
  ctx.lineWidth = 0.55; ctx.strokeStyle = '#d8cdb4'; ctx.beginPath(); ctx.arc(-3.5, -9.7, 1.1, 1, 4.6); ctx.stroke(); ctx.strokeStyle = '#b5a98c'; ctx.beginPath(); ctx.arc(3.5, -9.7, 1.1, -1.5, 2.1); ctx.stroke();
  _gE(0, -11.8, 3.7, 1.1, '#cfc3a8'); _leaves(0, -13, 3.6, 1.9, 70, 9, GREEN, 0.55);
  if (fl > 0) for (let i = 0; i < 10; i++) { const a = i * 2.4, d = Math.sqrt(i / 10); const x = Math.cos(a) * 3.2 * d, y = -13.2 + Math.sin(a) * 1.7 * d; _gE(x, y, 0.75, 0.68, shade(pal[i % 3], -0.12)); _gE(x - 0.15, y - 0.15, 0.42, 0.38, shade(pal[i % 3], 0.2)); }
  _snowOn(0, -14.2, 2.8, 0.9, win); ctx.restore(); }
const _marbleG = (x0, x1, m, d) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); m = m || '#f3ecdc'; g.addColorStop(0, shade(m, -0.05)); g.addColorStop(0.28, shade(m, 0.05)); g.addColorStop(0.62, shade(m, -0.12)); g.addColorStop(1, d || shade(m, -0.36)); return g; };
// liegende Trommel: Unterkante Mitte (x,y)
function _drumG(x, y, r, h, m) { ctx.fillStyle = _marbleG(x - r, x + r, m); ctx.beginPath(); ctx.ellipse(x, y, r, r / 2, 0, 0, Math.PI); ctx.lineTo(x - r, y - h); ctx.ellipse(x, y - h, r, r / 2, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); _gE(x, y - h, r, r / 2, shade(m, 0.03)); }

function _centre(kind, look, pal, fl, win, seed, si) {
  const P = _gP, c = P(0.5, 0.5);
  if (kind === 0) {                                                                 // Marmorbrunnen mit zwei Schalen
    _gE(c.x + 1.5, c.y + 1, 10.4, 5.2, 'rgba(20,20,8,.22)'); _drumG(c.x, c.y, 9, 2.6, '#e8dfca');
    ctx.strokeStyle = 'rgba(110,92,62,.4)'; ctx.lineWidth = 0.3; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14, x = c.x + Math.cos(a) * 9, y = c.y + Math.sin(a) * 4.5; ctx.beginPath(); ctx.moveTo(x, y - 0.4); ctx.lineTo(x, y - 2.1); ctx.stroke(); }
    _gE(c.x, c.y - 2.6, 7.7, 3.8, '#b8ab8c'); _gE(c.x, c.y - 2.3, 7.6, 3.5, win > 0.5 ? '#c9dbe4' : '#3f86a6'); _gE(c.x - 1.6, c.y - 2.8, 4.2, 1.5, 'rgba(190,228,240,.45)');
    _drumG(c.x, c.y - 1.6, 1.7, 4.6, '#efe7d6'); ctx.fillStyle = _marbleG(c.x - 4.6, c.x + 4.6); ctx.beginPath(); ctx.moveTo(c.x - 4.6, c.y - 8); ctx.quadraticCurveTo(c.x - 3, c.y - 5.2, c.x, c.y - 5.2); ctx.quadraticCurveTo(c.x + 3, c.y - 5.2, c.x + 4.6, c.y - 8); ctx.fill();
    _gE(c.x, c.y - 8, 4.6, 1.8, '#f4eede'); _gE(c.x, c.y - 7.9, 3.8, 1.35, win > 0.5 ? '#d5e4ea' : '#5a9fbc'); _drumG(c.x, c.y - 7.6, 0.8, 3.4, '#efe7d6'); _ball(c.x, c.y - 12, 1.2, '#efe7d6');
    return; }
  if (kind === 1) { _urn(c, 1, pal, fl, win); return; }
  if (kind === 2) {                                                                 // Weinlaube über dem Weg
    const H = 13.5, U = [0.31, 0.5, 0.69], V = [0.4, 0.6]; _gQ([P(0.3, 0.38), P(0.76, 0.38), P(0.76, 0.66), P(0.3, 0.66)], 'rgba(20,24,8,.22)');
    for (const v of V) for (const u of U) { const p = P(u, v); ctx.fillStyle = _marbleG(p.x - 0.9, p.x + 0.9); ctx.fillRect(p.x - 0.85, p.y - H, 1.7, H); ctx.fillStyle = '#d9cdb2'; ctx.fillRect(p.x - 1.25, p.y - 0.9, 2.5, 1); ctx.fillRect(p.x - 1.25, p.y - H - 0.2, 2.5, 0.9); }
    ctx.strokeStyle = '#6a4828'; ctx.lineWidth = 0.9; for (const v of V) { const a = P(0.26, v, H + 0.5), b = P(0.74, v, H + 0.5); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.strokeStyle = '#80582f'; ctx.lineWidth = 0.6; for (let i = 0; i < 7; i++) { const u = 0.28 + i * 0.073, a = P(u, 0.35, H + 1.2), b = P(u, 0.65, H + 1.2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    const cols = si === 2 ? ['#7a4a22', '#a5602a', '#c98a36', '#d8b04a'] : GREEN; if (si !== 3) for (let i = 0; i < 430; i++) { const a = 0.27 + rng2(i * 3, seed) * 0.47, b = 0.35 + rng2(seed, i * 7) * 0.31, p = P(a, b, H + 1.4 - (rng2(i, 8) < 0.12 ? rng2(i, 2) * 4 : 0)); _gE(p.x, p.y, 1, 0.68, cols[Math.min(cols.length - 1, Math.floor(rng2(i, seed + 2) * 2.4 + i / 430 * 2.6))], i); }
    if (si === 1 || si === 2) for (let i = 0; i < 7; i++) { const p = P(0.3 + i * 0.065, 0.655, H - 0.6); for (const [x, y] of [[-0.5, 0], [0.5, 0], [0, 0.1], [-0.25, 0.8], [0.3, 0.8], [0, 1.6]]) _gE(p.x + x, p.y + y, 0.42, 0.42, x < 0 ? '#8a5a9c' : '#5c3370'); }
    if (win > 0) _gQ([P(0.27, 0.35, H + 2), P(0.74, 0.35, H + 2), P(0.74, 0.65, H + 2), P(0.27, 0.65, H + 2)], 'rgba(242,246,252,' + (0.6 * win).toFixed(2) + ')');
    return; }
  if (kind === 3) {                                                                 // Herme: Marmorkopf auf Pfeiler
    _gE(c.x + 1.6, c.y + 0.6, 4.4, 1.9, 'rgba(20,20,8,.25)'); _gBox(0.44, 0.44, 0.56, 0.56, 0, 1.4, '#d9cdb2'); _gBox(0.46, 0.46, 0.54, 0.54, 1.4, 10.5, '#ece3cf'); ctx.save(); ctx.translate(c.x, c.y - 10.4); ctx.scale(0.105, 0.105); _bustArt('#f3ecdc', '#b3a688', true); ctx.restore(); _snowOn(c.x, c.y - 18, 1, 0.4, win); return; }
  // Ölbaum mit runder Marmorbank
  _gE(c.x + 3.4, c.y + 1.6, 9.5, 4, 'rgba(20,26,8,.24)'); _drumG(c.x, c.y, 7, 2, '#e3d8bf'); _gE(c.x, c.y - 2, 4.9, 2.4, '#6b4c2e'); for (let i = 0; i < 20; i++) { const a = i * 2.4; _gE(c.x + Math.cos(a) * 3.6, c.y - 2 + Math.sin(a) * 1.7, 0.6, 0.4, GREEN[2 + i % 3]); }
  ctx.strokeStyle = '#6b573e'; for (const [w, pts] of [[2.2, [[0, 2], [-0.6, 5], [0.5, 9]]], [1.3, [[0.2, 7], [-2.6, 11], [-3.8, 14]]], [1.3, [[0.4, 8], [2.8, 12], [4, 14]]], [1, [[0.3, 8], [0.4, 12], [0, 17]]]]) { ctx.lineWidth = w; ctx.save(); ctx.translate(c.x, c.y); _soft(pts, false); ctx.stroke(); ctx.restore(); }
  ctx.strokeStyle = 'rgba(230,214,180,.35)'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(c.x - 0.7, c.y - 2.4); ctx.quadraticCurveTo(c.x - 1.3, c.y - 5, c.x - 0.3, c.y - 8.6); ctx.stroke();
  for (const [x, y, a, b, n] of [[4.2, -15.5, 4.4, 3.4, 90], [-4, -15.5, 4.6, 3.5, 95], [0.4, -19.4, 5.4, 3.9, 130]]) { _gE(c.x + x, c.y + y, a * 0.88, b * 0.88, OLIV[0]); _leaves(c.x + x, c.y + y, a, b, n, seed + n, OLIV, 0.72); }
  _snowOn(c.x - 0.6, c.y - 22, 3.8, 1.4, win); }

// Rundtempel (Monopteros) mit acht Säulen, Ziegelkuppel und Marmorfigur; Mitte = gemeinsame Ecke von vier Feldern
function _tempiettoArt(win) {
  const R = 11.5, col = (a) => { const x = Math.cos(a) * 9.3, y = Math.sin(a) * 4.65 - 3; ctx.fillStyle = _marbleG(x - 1.1, x + 1.1); ctx.fillRect(x - 0.95, y - 17, 1.9, 17); ctx.strokeStyle = 'rgba(120,100,68,.45)'; ctx.lineWidth = 0.2; for (const d of [-0.4, 0.05, 0.5]) { ctx.beginPath(); ctx.moveTo(x + d, y - 15.6); ctx.lineTo(x + d, y - 1.2); ctx.stroke(); } ctx.fillStyle = '#e2d8c0'; ctx.fillRect(x - 1.4, y - 1, 2.8, 1.1); ctx.beginPath(); ctx.moveTo(x - 0.95, y - 15.4); ctx.lineTo(x + 0.95, y - 15.4); ctx.lineTo(x + 1.6, y - 17.4); ctx.lineTo(x - 1.6, y - 17.4); ctx.fill(); ctx.strokeStyle = 'rgba(130,108,70,.6)'; ctx.beginPath(); ctx.arc(x - 0.8, y - 16.6, 0.4, 0, 6); ctx.arc(x + 0.8, y - 16.6, 0.4, 3, 9); ctx.stroke(); };
  _gE(3, 1.6, 14, 6.6, 'rgba(18,18,8,.26)'); _drumG(0, 0.8, 13.2, 1.3, '#d6caae'); _drumG(0, -0.5, 12, 1.3, '#e3d8c0'); _drumG(0, -1.8, 10.9, 1.2, '#efe7d6');
  ctx.strokeStyle = 'rgba(150,80,56,.55)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(0, -3, 7.2, 3.6, 0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -3, 4.4, 2.2, 0, 0, 7); ctx.stroke();
  const A = [...Array(8)].map((_, i) => i * Math.PI / 4 + Math.PI / 8); A.filter(a => Math.sin(a) < 0).forEach(col);
  _drumG(0, -2.8, 2.2, 3, '#e6dcc6'); ctx.save(); ctx.translate(0, -5.6); ctx.scale(0.105, 0.105); _venusArt('#f6f0e2', '#b9ac90'); ctx.restore();
  A.filter(a => Math.sin(a) > 0).forEach(col);
  _drumG(0, -20, R, 2.6, '#ece3cf'); ctx.strokeStyle = 'rgba(168,84,58,.8)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(0, -21, R, R / 2, 0, 0.05, Math.PI - 0.05); ctx.stroke(); _drumG(0, -22.6, R + 1, 0.9, '#f3ecdc');
  const y0 = -23.5, h = 13.5, rx = R, g = ctx.createLinearGradient(-rx, 0, rx, 0); g.addColorStop(0, '#b9603c'); g.addColorStop(0.3, '#d07a50'); g.addColorStop(1, '#7c3a24');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, y0, rx, rx / 2, 0, 0, Math.PI); ctx.bezierCurveTo(-rx, y0 - h * 0.75, -rx * 0.45, y0 - h, 0, y0 - h); ctx.bezierCurveTo(rx * 0.45, y0 - h, rx, y0 - h * 0.75, rx, y0); ctx.fill();
  const dome = (a, t) => { const r = Math.cos(t * Math.PI / 2), z = Math.sin(t * Math.PI / 2); return [Math.cos(a) * rx * r, y0 + Math.sin(a) * rx / 2 * r - h * z]; };
  ctx.strokeStyle = 'rgba(80,32,16,.4)'; ctx.lineWidth = 0.35; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; ctx.beginPath(); for (let t = 0; t <= 1.001; t += 0.1) { const p = dome(a, t); ctx.lineTo(p[0], p[1]); } ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,200,160,.22)'; for (let t = 0.12; t < 0.9; t += 0.13) { ctx.beginPath(); for (let i = 0; i <= 16; i++) { const p = dome(Math.PI * i / 16, t); ctx.lineTo(p[0], p[1]); } ctx.stroke(); }
  if (win > 0) { ctx.fillStyle = 'rgba(242,246,252,' + (0.8 * win).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(-1, y0 - h * 0.62, rx * 0.74, h * 0.4, 0, 0, 7); ctx.fill(); }
  _ball(0, y0 - h - 0.6, 1.5, '#d9b04a'); ctx.fillStyle = '#e8c660'; ctx.beginPath(); ctx.moveTo(-0.8, y0 - h - 1.6); ctx.quadraticCurveTo(0, y0 - h - 5.4, 0.8, y0 - h - 1.6); ctx.fill(); }

// Bewegtes: Wasserstrahlen, Falter, Spaziergänger
function _gardenLife(gx, gy, ox, oy, s, kind, win, anyPav) {
  const X = x => ox + x * s, Y = y => oy + (16 + y) * s, sd = gx * 7 + gy * 13;
  if (kind === 0 && win < 0.5) { ctx.lineCap = 'round'; ctx.lineWidth = Math.max(0.6, 0.45 * s); ctx.strokeStyle = 'rgba(214,238,250,.85)';
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, x = Math.cos(a), y = Math.sin(a) * 0.45; ctx.beginPath(); ctx.moveTo(X(0), Y(-12.8)); ctx.quadraticCurveTo(X(x * 2.6), Y(-15.4 + y), X(x * 3.4), Y(-8 + y * 3)); ctx.stroke();
      const t = (animT * 1.3 + i * 0.17) % 1; ctx.beginPath(); ctx.moveTo(X(x * 4.4), Y(-7.8 + y * 4)); ctx.lineTo(X(x * 5.2), Y(-3 + y * 5)); ctx.stroke(); ctx.globalAlpha = 1 - t; ctx.beginPath(); ctx.ellipse(X(x * 5.3), Y(-2.5 + y * 5), (0.5 + t * 1.8) * s, (0.25 + t * 0.9) * s, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.lineCap = 'butt'; }
  if (cam.scale > 1.1 && !QUALITY.eco && win === 0 && ENV.daylight > 0.6 && ENV.rainAmt < 0.1) for (let i = 0; i < 2; i++) { const t = animT * 0.5 + sd + i * 3, x = X(Math.sin(t * 1.3 + i) * 13), y = Y(-7 + Math.sin(t * 2.1) * 4 + Math.cos(t * 0.7) * 4), f = Math.abs(Math.sin(animT * 11 + i)) * 0.9 + 0.2;   // Falter
    ctx.fillStyle = ['#f6e27a', '#f2f0ea', '#e8904a'][(sd + i) % 3]; ctx.beginPath(); ctx.ellipse(x - 0.6 * f * s, y, 0.65 * f * s, 0.8 * s, 0.4, 0, 7); ctx.ellipse(x + 0.6 * f * s, y, 0.65 * f * s, 0.8 * s, -0.4, 0, 7); ctx.fill(); }
  if (sd % 3 === 0 && !anyPav && typeof pop !== 'undefined' && pop > 20) { const p = _gP(0.5, 0.82); drawWorker(ox + p.x * s, oy + p.y * s, s * 0.9, sd % 17, ['#8a3a5a', '#3f6f9a', '#b98a2e'][sd % 9 / 3 | 0], 'stand', true); }
}

// ============================================================
//  SKULPTUREN — ein Eintrag im Baumenü, fünf Varianten (Auswahl nach Lage, optisch gemischt)
// ============================================================
const STATUE_NAMES = ['Statue', 'Reiterstandbild', 'Schmucksäule', 'Obelisk', 'Büste'];
function statueVariant(gx, gy) { return Math.floor(hash01(gx + 101, gy + 57) * STATUE_NAMES.length); }
function statueVariantName(gx, gy) { return STATUE_NAMES[statueVariant(gx, gy)]; }

// Figurenteile: weiche Form mit Lichtverlauf und feiner Kontur (Einheit: Figur = 100 hoch, y nach oben)
function _part(pts, m, d, line) { let a = 1e9, b = -1e9; for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
  _soft(pts); ctx.fillStyle = _marbleG(a, b, m, d); ctx.fill(); if (line !== 0) { ctx.strokeStyle = 'rgba(52,40,22,.42)'; ctx.lineWidth = 0.7; ctx.stroke(); } }
function _folds(list, col, w) { ctx.strokeStyle = col || 'rgba(70,54,30,.45)'; ctx.lineWidth = w || 0.9; for (const p of list) { _soft(p, false); ctx.stroke(); } }
function _headArt(x, y, m, d, wreath, beard) { ctx.save(); ctx.translate(x, -y);
  _part([[-3, -8], [3, -8], [3.4, 0], [-3.4, 0]], m, d);                                                                 // Hals
  _part([[-4.8, 8], [-5.2, 2], [-3.4, -3.4], [0.4, -5.6], [4, -3.4], [5.2, 2], [4.8, 8], [0, 12]], m, d);                    // Kopf
  ctx.fillStyle = shade2(m, -0.13); _soft([[-5.8, 2.5], [-6.2, 9], [-2, 13.6], [3, 13.4], [6.4, 8.6], [5.6, 3], [4.4, 7.4], [0, 8.6], [-4, 7.6]]); ctx.fill();   // Haar
  for (let i = 0; i < 11; i++) { const a = 0.15 + i * 0.28; ctx.strokeStyle = i % 2 ? 'rgba(60,46,24,.5)' : 'rgba(255,252,240,.5)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(Math.cos(a) * 4.7, -8.2 - Math.sin(a) * 3.5, 1.3, a, a + 3.4); ctx.stroke(); }
  ctx.fillStyle = 'rgba(56,42,22,.6)'; ctx.fillRect(-3, -4.2, 2, 0.9); ctx.fillRect(1.3, -4.2, 2, 0.9); ctx.fillRect(-1.2, 1.5, 2.6, 0.7); ctx.fillStyle = 'rgba(56,42,22,.28)'; ctx.fillRect(-3.4, -5.6, 2.8, 0.7); ctx.fillRect(1, -5.6, 2.8, 0.7);
  ctx.fillStyle = 'rgba(56,42,22,.3)'; ctx.beginPath(); ctx.moveTo(0.4, -4.4); ctx.lineTo(1.4, -0.4); ctx.lineTo(0, -0.2); ctx.fill();
  if (beard) { ctx.fillStyle = shade2(m, -0.15); _soft([[-4.6, 1], [-3.8, -5], [0, -8], [4, -5], [4.8, 1], [2, -1.4], [0, -0.8], [-2, -1.4]]); ctx.fill(); }
  if (wreath) for (let i = 0; i < 12; i++) { const a = Math.PI * (0.02 + i / 11 * 0.96); _gE(Math.cos(a) * 5.7, -6.4 - Math.sin(a) * 3.4, 1.6, 0.75, i % 2 ? '#caa03c' : '#e6c565', -a + 0.9); }
  ctx.restore(); }
// Feldherr im Muskelpanzer, rechter Arm zur Ansprache erhoben
function _generalArt(m, d) {
  _part([[-15, 80], [-20, 58], [-19, 34], [-16, 14], [-6, 11], [8, 13], [19, 18], [21, 40], [17, 62], [13, 80]], shade2(m, -0.16), d);                       // Mantel dahinter
  _folds([[[-15, 60], [-14, 38], [-12, 16]], [[15, 58], [16, 38], [14, 18]], [[18, 50], [18.5, 36], [17, 22]]]);
  _part([[10, 0], [17, 0], [18, 10], [15, 22], [11, 20]], shade2(m, -0.1), d);                                                                            // Stütze (Baumstumpf)
  _part([[-10, 44], [-11, 32], [-8.6, 25], [-9.6, 16], [-7.4, 5], [-10.5, 0], [-2.5, 0], [-3, 6], [-2.2, 16], [-2.6, 25], [0, 44]], m, d);                  // Standbein
  _part([[0, 44], [1.6, 30], [4, 25], [3.4, 16], [6.6, 6], [5.6, 0], [13, 0], [10.4, 6], [9.4, 17], [9.4, 26], [10.6, 44]], shade2(m, -0.04), d);            // Spielbein
  _folds([[[-8.4, 26], [-5.6, 24.6], [-3, 26]], [[4.4, 26.6], [7, 25], [9.2, 26.8]]], null, 0.7); ctx.fillStyle = 'rgba(70,54,30,.35)'; for (const x of [-9.4, 4.8]) for (let k = 0; k < 4; k++) ctx.fillRect(x, -13 + k * 2.6, 6, 0.7);   // Stiefelschnürung
  for (let i = 0; i < 8; i++) { const x = -11.4 + i * 2.95; _part([[x, 48], [x + 2.9, 48], [x + 3.1, 35 - (i % 2)], [x + 1.4, 33 - (i % 2)], [x - 0.2, 35 - (i % 2)]], i % 2 ? m : shade2(m, -0.06), d); }   // Lederstreifen
  _part([[-12, 78], [-13.5, 70], [-10.6, 58], [-11.4, 47], [0, 44.6], [11.4, 47], [10.6, 58], [13.5, 70], [12, 78], [5, 82], [-5, 82]], m, d);               // Muskelpanzer
  _folds([[[-10.6, 71], [-6, 66.5], [-0.5, 69]], [[0.5, 69], [6, 66.5], [10.6, 71]], [[0, 69], [0.4, 60], [0, 50]], [[-5.6, 62], [-2.8, 60.6], [-0.4, 61.6]], [[0.8, 61.6], [3.4, 60.6], [6, 62]], [[-5.4, 56], [-2.8, 54.8], [-0.4, 55.6]], [[0.8, 55.6], [3.4, 54.8], [5.8, 56]]], 'rgba(60,46,24,.5)', 0.85);
  _gE(-4.6, -73, 1.7, 1.2, 'rgba(120,88,40,.35)'); _gE(4.6, -73, 1.7, 1.2, 'rgba(120,88,40,.35)');
  _part([[-13, 52], [-6, 48.6], [4, 48], [14, 53], [18, 50], [20, 40], [15, 42], [8, 43.6], [-4, 43.4], [-13.4, 46.4]], shade2(m, 0.02), d);                // Mantelwulst um die Hüfte
  _folds([[[-12, 49.4], [0, 45.6], [15, 48.6]], [[-9, 47.4], [2, 44.6], [15, 45.6]]]);
  _part([[11.4, 78], [16.4, 74], [18.4, 62], [17, 52], [21, 47], [18, 44.6], [13.4, 50], [12.6, 62]], shade2(m, -0.08), d);                                // linker Arm
  ctx.strokeStyle = '#a8853c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(23, 0); ctx.lineTo(17.6, -92); ctx.stroke(); ctx.fillStyle = '#d9b65a'; ctx.beginPath(); ctx.moveTo(15.8, -91); ctx.lineTo(17.4, -101); ctx.lineTo(19.4, -91); ctx.fill();   // Lanze
  _part([[17.6, 50.5], [21.6, 50], [22, 46.6], [18.4, 45.6]], m, d);
  _part([[-11, 79], [-17, 78.4], [-23.6, 85], [-28.4, 94], [-32, 97.4], [-29.6, 99], [-25, 95.6], [-19, 88.6], [-10.6, 86], [-6, 80]], m, d); _part([[-29, 95], [-32.6, 95.4], [-35, 99.6], [-32.4, 103], [-29.4, 101], [-27.4, 97]], m, d);              // erhobener Arm
  _part([[-13.6, 81], [-6, 83.4], [-7, 76], [-13, 73]], shade2(m, -0.03), d); _part([[6, 83], [13.6, 81], [13, 73], [7.6, 76]], shade2(m, -0.12), d);       // Schulterklappen
  _headArt(0, 88.5, m, d, true); }
// Venus im herabgleitenden Gewand (Rundtempel im Garten)
function _venusArt(m, d) {
  _part([[-10, 46], [-13, 26], [-14, 8], [-15, 0], [15, 0], [12, 14], [10, 32], [11, 48], [0, 52]], m, d); _folds([[[-8, 44], [-6, 24], [-9, 3]], [[-2, 46], [1, 24], [-1, 2]], [[4, 46], [6, 24], [6, 2]], [[9, 46], [4, 38], [-8, 36]]]);
  _part([[-9, 50], [-6.4, 62], [-9.4, 74], [-8, 80], [0, 82], [8, 80], [9.4, 74], [6.4, 62], [10, 50], [0, 46]], m, d); _part([[8, 79], [14, 72], [12, 60], [3, 56], [4, 59.6], [9, 63.6], [9, 71]], shade2(m, -0.06), d); _part([[-8, 79], [-14, 70], [-16, 56], [-12, 46], [-9.6, 48], [-12, 57], [-9, 70]], m, d); _headArt(0, 88, m, d, false); }
function _bustArt(m, d, herm) {
  _part([[-22, 16], [-20, 6], [-9, 0], [9, 0], [20, 6], [22, 16], [13, 27], [4, 31], [-4, 31], [-13, 27]], m, d); _folds([[[-19, 20], [-6, 12], [2, 1]], [[-14, 25], [-1, 16], [8, 2]], [[-7, 28], [4, 20], [14, 5]], [[14, 25], [13, 16], [17, 8]]], null, 1.1);
  ctx.save(); ctx.translate(0, -44); ctx.scale(2.1, 2.1); _headArt(0, 0, m, d, !herm, herm); ctx.restore(); }

function statueStanding(P, s, m, mSh) { const k = 0.25;
  detailSprite('fig' + m, P.x, P.y, s, [-10, -28, 8, 2], () => { ctx.scale(k, k); _generalArt(shade2(m, 0.02), mSh === '#cfc7b2' ? '#a99c80' : shade2(mSh, -0.2)); }); return P.y - 27 * s; }
// Reiterstandbild: schreitendes Pferd, Reiter mit grüßender Hand (Bronze)
function statueEquestrian(P, s, br, brSh) { const k = 0.27;
  detailSprite('eq' + br, P.x, P.y, s, [-13, -31, 14, 2], () => { ctx.scale(k, k); _horseArt(shade2(br, 0.06), shade2(brSh, -0.32)); }); return P.y - 30 * s; }
function _horseArt(m, d) { const f = shade2(m, -0.24);
  _part([[-22, 46], [-14, 42], [-15, 30], [-17, 22], [-13, 4], [-10, 0], [-18, 0], [-21, 20], [-24, 32]], f, d); _part([[17, 46], [27, 42], [37, 35], [37, 24], [38, 17], [32, 17], [32, 29], [22, 33]], f, d);     // ferne Beine
  _part([[-30, 54], [-38, 50], [-42, 36], [-40, 20], [-36, 12], [-35, 26], [-34, 40]], shade2(m, -0.12), d); _folds([[[-34, 50], [-39, 36], [-37.4, 18]], [[-32, 50], [-36.6, 36], [-35.6, 24]]]);                     // Schweif
  _part([[-33, 50], [-28, 58], [-16, 59], [-2, 55], [9, 59], [16, 70], [22, 82], [28, 89], [33, 86], [40, 74], [42, 67], [37, 64], [32, 69], [28, 66], [27, 54], [25, 44], [14, 38], [-4, 37], [-18, 39], [-30, 42]], m, d);   // Rumpf, Hals, Kopf
  _part([[27, 86], [28.4, 94], [31, 87]], m, d); _part([[-33, 50], [-24, 50], [-19, 42], [-22, 31], [-24, 23], [-22, 5], [-19, 0], [-28, 0], [-29, 20], [-33, 32], [-35, 42]], m, d); _part([[13, 47], [23, 46], [22, 32], [20, 22], [20.6, 5], [23.6, 0], [15, 0], [15.4, 22], [13, 34]], m, d);
  for (let i = 0; i < 9; i++) { const t = i / 8, x = 9 + t * 17, y = 60 + t * 27; _part([[x, y + 1], [x - 5, y - 1], [x - 5.6, y - 8], [x - 1, y - 5]], shade2(m, i % 2 ? -0.16 : -0.05), d, 0); }                          // Mähne
  _gE(33.6, -79, 1, 0.8, 'rgba(20,20,14,.8)'); _gE(39.6, -68.6, 0.8, 0.6, 'rgba(20,20,14,.7)'); _folds([[[29, 72], [34, 74], [39, 72.6]], [[31, 86], [33, 78], [33.4, 69]], [[36, 70], [22, 62], [8, 68]], [[24, 56], [19, 52], [16, 44]], [[-24, 56], [-27, 48], [-25, 40]], [[-12, 40], [0, 39.6], [10, 41]]], 'rgba(24,30,20,.5)', 0.9);
  _part([[-15, 60], [7, 60], [10, 46], [6, 42], [-14, 43], [-17, 48]], shade2(m, -0.1), d); _folds([[[-15.6, 46.6], [-3, 45], [8.8, 46.4]]], 'rgba(220,190,96,.8)', 1.2);                                                // Satteldecke
  _part([[-8, 88], [-17, 74], [-27, 60], [-30, 50], [-18, 53], [-7, 60]], shade2(m, -0.16), d); _folds([[[-9, 82], [-17, 68], [-26, 53]], [[-7, 76], [-13, 65], [-20, 55]]]);                                                    // Mantel
  _part([[-8, 63], [2, 64], [9, 58], [10, 46], [7, 36], [12, 31], [4, 30], [2, 44], [-6, 52]], m, d); _part([[-8, 86], [-9, 74], [-7.4, 60], [5, 59], [7.6, 74], [7, 86], [0, 90]], m, d); _folds([[[-6, 84], [1, 75], [6, 62]], [[-8, 77], [-1, 69], [3, 60]]]);
  _part([[4, 86], [12, 83], [20, 88], [28, 93], [30, 97], [26, 97], [18, 93], [11, 90], [4, 90]], m, d); _part([[3, 80], [11, 72], [14, 65], [10, 63], [6, 69], [0, 74]], shade2(m, -0.08), d); _headArt(0, 95, m, d, false, true); }

// Platz aus zweifarbigem Marmor mit Randstufe
function statuePlaza(c, ctr, s) { detailSprite('plaza', ctr.x, ctr.y, s, [-34, -17, 34, 19], () => { ctx.translate(0, -16); const P = _gP, e = 0.05;
  _gQ([P(e + 0.03, e + 0.03, -1), P(1.03, e, -1), P(1.03, 1.03, -1), P(e, 1.03, -1)], 'rgba(0,0,0,.14)'); _gBox(e, e, 1 - e, 1 - e, 0, 1.4, '#c3b698'); const q = (a, b, a1, b1, col) => _gQ([P(a, b, 1.4), P(a1, b, 1.4), P(a1, b1, 1.4), P(a, b1, 1.4)], col);
  q(0.09, 0.09, 0.91, 0.91, '#a5593f'); q(0.115, 0.115, 0.885, 0.885, '#ddd2b8'); const n = 6, w = 0.77 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = 0.115 + i * w, b = 0.115 + j * w; q(a + 0.004, b + 0.004, a + w - 0.004, b + w - 0.004, (i + j) % 2 ? shade('#d9cdb0', rng2(i, j) * 0.08 - 0.05) : shade('#b9ad90', rng2(j, i) * 0.08 - 0.04)); }
  for (let i = 0; i < 26; i++) { const p = P(0.12 + rng2(i, 4) * 0.74, 0.12 + rng2(6, i) * 0.74, 1.4); ctx.strokeStyle = 'rgba(120,96,64,.3)'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 1.6, p.y + rng2(i, i) - 0.5); ctx.stroke(); } }); }
// profilierter Sockel; liefert die Höhe der Standfläche
function _plinthArt(r, H, m, text) { const b = (d, h0, h1, c) => _gBox(0.5 - r - d, 0.5 - r - d, 0.5 + r + d, 0.5 + r + d, h0, h1, c || m), P = _gP, k = r;
  b(0.07, 1.4, 2.6, shade2(m, -0.12)); b(0.045, 2.6, 3.8); b(0.02, 3.8, 4.6, shade2(m, -0.06)); b(0, 4.6, H - 2.2); b(0.02, H - 2.2, H - 1.5, shade2(m, -0.08)); b(0.045, H - 1.5, H);
  const a = 0.5 - k, z = 0.5 + k, sw = [P(a, z, 4.6), P(z, z, 4.6), P(z, z, H - 2.2), P(a, z, H - 2.2)], se = [P(z, z, 4.6), P(z, a, 4.6), P(z, a, H - 2.2), P(z, z, H - 2.2)], W = k * 2 * 32, T = H - 6.8;
  for (const [f, dk] of [[sw, 0], [se, 0.12]]) { if (text) wallInscription(f, 4, W, T, text, dk); else { const L = (u, v) => lerp(lerp(f[0], f[1], u), lerp(f[3], f[2], u), v); ctx.strokeStyle = 'rgba(110,88,54,.6)'; ctx.lineWidth = 0.35; ctx.beginPath(); [[0.12, 0.14], [0.88, 0.14], [0.88, 0.86], [0.12, 0.86]].forEach(([u, v], i) => { const p = L(u, v); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = 0.8; ctx.strokeStyle = dk ? '#4a6b35' : '#5f8a42'; ctx.beginPath(); for (let i = 0; i <= 10; i++) { const u = 0.16 + i * 0.068, p = L(u, 0.72 - Math.pow(Math.sin(i / 10 * Math.PI), 0.7) * 0.34); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); for (const u of [0.35, 0.5, 0.65]) { const p = L(u, 0.72 - Math.pow(Math.sin((u - 0.16) / 0.68 * Math.PI), 0.7) * 0.34); _gE(p.x, p.y, 0.5, 0.5, '#c23a4a'); } } } }

function drawStatue(gx, gy, baseLift) {
  const s = cam.scale, c = isoCorners(gx, gy, baseLift, 0), ctr = { x: c.bx, y: c.by }, N = project(gx, gy), v = statueVariant(gx, gy), win = Math.round(winterAmount(tickCount) * 2) / 2;
  statuePlaza(c, ctr, s);
  detailSprite('st' + v + '_' + win, N.x, N.y - (baseLift || 0) * s, s, [-34, -52, 38, 34], () => _statueArt(v, win));
  return { cx: c.cx, topY: ctr.y - [44, 48, 45, 58, 34][v] * s }; }
function _statueArt(v, win) {
  const P = _gP, m = '#f0e8d6', c = P(0.5, 0.5), fig = (h, k, fn) => { ctx.save(); ctx.translate(c.x, c.y - h); ctx.scale(k, k); fn(); ctx.restore(); };
  const len = [22, 22, 24, 30, 14][v]; ctx.strokeStyle = 'rgba(24,18,8,.2)'; ctx.lineWidth = v === 3 ? 5 : 7; ctx.beginPath(); ctx.moveTo(c.x + 3, c.y + 1); ctx.lineTo(c.x + 3 + len * 0.62, c.y + 1 + len * 0.2); ctx.stroke();   // Schlagschatten
  const pots = back => { for (const [a, b] of back ? [[0.17, 0.17]] : [[0.83, 0.17], [0.17, 0.83], [0.83, 0.83]]) { const p = P(a, b, 1.4); if (v === 3) { _drumG(p.x, p.y, 1.5, 3, '#8f6557'); _ball(p.x, p.y - 4, 1.3, '#d9b04a'); } else { ctx.save(); ctx.translate(p.x, p.y); ctx.fillStyle = _marbleG(-2, 2, '#c4744c'); ctx.beginPath(); ctx.moveTo(-1.2, 0); ctx.lineTo(1.2, 0); ctx.lineTo(2, -3); ctx.lineTo(-2, -3); ctx.fill(); _gE(0, -3, 2.1, 0.7, '#8a4a2c'); _gE(0, -4.6, 2.2, 1.9, GREEN[0]); _leaves(0, -4.7, 2.1, 1.8, 40, a * 10 + b, GREEN, 0.45); if (!win) for (let i = 0; i < 5; i++) _gE(Math.cos(i * 2.4) * 1.4, -4.8 + Math.sin(i * 2.4) * 1.1, 0.4, 0.38, i % 2 ? '#d8344a' : '#f1a0ae'); _snowOn(0, -6, 1.6, 0.6, win); ctx.restore(); } } };
  pots(true);
  if (v === 0) { _plinthArt(0.17, 16, m, ['DIVO', 'AVGVSTO']); fig(15.6, 0.27, () => _generalArt('#f4eddd', '#a99c80')); }
  else if (v === 1) { const r = [0.29, 0.17], b = (d, h0, h1, k) => _gBox(0.5 - r[0] - d, 0.5 - r[1] - d, 0.5 + r[0] + d, 0.5 + r[1] + d, h0, h1, k || m);     // Längssockel in Reitrichtung
    b(0.06, 1.4, 2.8, '#cfc2a4'); b(0.03, 2.8, 4); b(0, 4, 13); b(0.03, 13, 14.2); const f = [P(0.21, 0.67, 4), P(0.79, 0.67, 4), P(0.79, 0.67, 13), P(0.21, 0.67, 13)]; wallInscription(f, 4, 18.6, 9, ['IMP·CAES', 'M·AVREL'], 0); const g = [P(0.79, 0.67, 5.4), P(0.79, 0.33, 5.4), P(0.79, 0.33, 11.6), P(0.79, 0.67, 11.6)], q = lerp(lerp(g[0], g[1], 0.5), lerp(g[3], g[2], 0.5), 0.5); ctx.strokeStyle = '#7f9a58'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.ellipse(q.x, q.y, 1.9, 2.5, -0.3, 0, 7); ctx.stroke();
    ctx.save(); ctx.translate(c.x, c.y - 13.6); ctx.transform(1, 0.1, 0, 1, 0, 0); ctx.scale(0.3, 0.3); _horseArt('#7ab09a', '#28493c'); ctx.restore(); }
  else if (v === 2) { _plinthArt(0.13, 11, m); const H = 25, y = c.y - 11, r = 2.9;                                                                             // kannelierte Säule mit Akanthuskapitell und Goldvase
    _drumG(c.x, y, 4, 1.1, m); _drumG(c.x, y - 1.1, 3.5, 0.9, m); ctx.fillStyle = _marbleG(c.x - r, c.x + r); ctx.beginPath(); ctx.moveTo(c.x - r, y - 1.6); ctx.quadraticCurveTo(c.x - r, y - H * 0.6, c.x - r * 0.86, y - H); ctx.lineTo(c.x + r * 0.86, y - H); ctx.quadraticCurveTo(c.x + r, y - H * 0.6, c.x + r, y - 1.6); ctx.fill();
    for (let i = 1; i < 9; i++) { const x = -Math.cos(i / 9 * Math.PI) * r; ctx.strokeStyle = 'rgba(100,80,48,.5)'; ctx.lineWidth = 0.28; ctx.beginPath(); ctx.moveTo(c.x + x, y - 2.4); ctx.lineTo(c.x + x * 0.86, y - H + 0.6); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,250,.6)'; ctx.lineWidth = 0.18; ctx.beginPath(); ctx.moveTo(c.x + x + 0.25, y - 2.4); ctx.lineTo(c.x + x * 0.86 + 0.25, y - H + 0.6); ctx.stroke(); }
    for (let i = 0; i < 26; i++) { const t = i / 25, x = Math.sin(t * 9.4) * r, z = y - 4 - t * (H - 8), front = Math.cos(t * 9.4) > -0.2; if (front) { _gE(c.x + x, z, 0.85, 0.5, GREEN[1 + i % 4], t * 9); if (i % 4 === 0) _gE(c.x + x, z - 0.2, 0.45, 0.45, '#cf3d50'); } }   // Efeugirlande
    const z = y - H; for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) { const x = (i - 2) * (1.15 + row * 0.35), w = 0.95; ctx.fillStyle = shade(m, (2 - i) * 0.05 - 0.05 - row * 0.02); ctx.beginPath(); ctx.moveTo(c.x + x * 0.8 - w * 0.6, z - row * 1.6); ctx.quadraticCurveTo(c.x + x - w, z - 1.8 - row * 1.6, c.x + x * 1.12, z - 2.6 - row * 1.6); ctx.quadraticCurveTo(c.x + x + w, z - 1.8 - row * 1.6, c.x + x * 0.8 + w * 0.6, z - row * 1.6); ctx.fill(); ctx.strokeStyle = 'rgba(110,88,54,.6)'; ctx.lineWidth = 0.2; ctx.stroke(); }
    ctx.save(); ctx.translate(c.x, z - 4); ctx.fillStyle = m; ctx.beginPath(); ctx.moveTo(-4.4, 0); ctx.lineTo(0, 1.8); ctx.lineTo(4.4, 0); ctx.lineTo(4.4, -1.1); ctx.lineTo(0, -2.9); ctx.lineTo(-4.4, -1.1); ctx.fill(); _gQ([{ x: 0, y: 1.8 }, { x: 4.4, y: 0 }, { x: 4.4, y: -1.1 }, { x: 0, y: 0.7 }], '#bfb294');
    const g = ctx.createLinearGradient(-3.4, 0, 3.4, 0); g.addColorStop(0, '#c4902c'); g.addColorStop(0.3, '#f6dc86'); g.addColorStop(0.65, '#c08a2a'); g.addColorStop(1, '#74501a'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-1.7, -1); ctx.lineTo(1.7, -1); ctx.quadraticCurveTo(0.5, -2.2, 0.9, -2.8); ctx.quadraticCurveTo(3.8, -4.4, 3.2, -7); ctx.quadraticCurveTo(2.4, -8.6, 1.3, -9); ctx.lineTo(1.4, -10.4); ctx.lineTo(2.3, -11.2); ctx.lineTo(-2.3, -11.2); ctx.lineTo(-1.4, -10.4); ctx.lineTo(-1.3, -9); ctx.quadraticCurveTo(-2.4, -8.6, -3.2, -7); ctx.quadraticCurveTo(-3.8, -4.4, -0.9, -2.8); ctx.quadraticCurveTo(-0.5, -2.2, -1.7, -1); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,14,.7)'; ctx.lineWidth = 0.25; for (const h of [5.2, 7.4]) { ctx.beginPath(); ctx.ellipse(0, -h, 3.1, 0.8, 0, 0.1, 3.04); ctx.stroke(); } for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 0.35, -3); ctx.quadraticCurveTo(i * 1, -4, i * 1.1, -5); ctx.stroke(); } ctx.lineWidth = 0.6; ctx.strokeStyle = '#e0b64c'; ctx.beginPath(); ctx.moveTo(-1.6, -10.2); ctx.bezierCurveTo(-4.8, -10.6, -4.8, -7.4, -3, -6.8); ctx.stroke(); ctx.strokeStyle = '#94691f'; ctx.beginPath(); ctx.moveTo(1.6, -10.2); ctx.bezierCurveTo(4.8, -10.6, 4.8, -7.4, 3, -6.8); ctx.stroke(); _gE(0, -11.2, 2.3, 0.7, '#5c3f14'); ctx.restore(); }
  else if (v === 3) { const G = '#bf7f6b'; _gBox(0.27, 0.27, 0.73, 0.73, 1.4, 3, '#cdbfa2'); _gBox(0.32, 0.32, 0.68, 0.68, 3, 4.6, '#dccfb2'); _gBox(0.38, 0.38, 0.62, 0.62, 4.6, 12, '#a86a58'); _gBox(0.36, 0.36, 0.64, 0.64, 12, 13, '#d9ccb0');
    for (const [a, b] of [[0.41, 0.59], [0.59, 0.59], [0.59, 0.41]]) { const p = P(a, b, 13.6); _ball(p.x, p.y, 0.9, '#c79a3a'); }                              // Bronzekugeln tragen den Schaft
    const h0 = 14, h1 = 50, r0 = 0.105, r1 = 0.065, F = (e, u, h) => { const t = (h - h0) / (h1 - h0), r = r0 + (r1 - r0) * t; return e ? P(0.5 + r, 0.5 + r - 2 * r * u, h) : P(0.5 - r + 2 * r * u, 0.5 + r, h); };
    for (const e of [0, 1]) { const col = shade2(G, e ? -0.3 : 0.02); _gQ([F(e, 0, h0), F(e, 1, h0), F(e, 1, h1), F(e, 0, h1)], col); for (let i = 0; i < 90; i++) { const p = F(e, rng2(i * 3, e + 2), h0 + rng2(e + 5, i * 7) * (h1 - h0)); _gE(p.x, p.y, 0.18, 0.18, i % 3 ? 'rgba(70,30,22,.35)' : 'rgba(255,224,206,.35)'); }
      ctx.strokeStyle = e ? 'rgba(50,20,14,.75)' : 'rgba(92,42,30,.8)'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 0.3;                                     // eingemeißelte Zeichen
      for (const u of [0.18, 0.82]) { const a = F(e, u, h0 + 2), b = F(e, u, h1 - 1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      for (let i = 0, h = h0 + 3.4; h < h1 - 2; h += 2.6, i++) { const p = F(e, 0.5, h), t = (i * 5 + e * 3) % 7; ctx.beginPath(); if (t === 0) { ctx.ellipse(p.x, p.y, 0.7, 0.75, 0, 0, 7); ctx.stroke(); ctx.fillRect(p.x - 0.12, p.y - 0.12, 0.25, 0.25); } else if (t === 1) { ctx.moveTo(p.x - 0.8, p.y); ctx.quadraticCurveTo(p.x, p.y - 0.9, p.x + 0.8, p.y); ctx.quadraticCurveTo(p.x, p.y + 0.7, p.x - 0.8, p.y); ctx.stroke(); } else if (t === 2) { ctx.moveTo(p.x, p.y + 0.9); ctx.lineTo(p.x, p.y - 0.1); ctx.moveTo(p.x - 0.6, p.y); ctx.lineTo(p.x + 0.6, p.y); ctx.stroke(); ctx.beginPath(); ctx.ellipse(p.x, p.y - 0.6, 0.35, 0.5, 0, 0, 7); ctx.stroke(); } else if (t === 3) { for (const k of [-0.5, 0.2]) { ctx.moveTo(p.x - 0.8, p.y + k); ctx.lineTo(p.x - 0.4, p.y + k - 0.4); ctx.lineTo(p.x, p.y + k); ctx.lineTo(p.x + 0.4, p.y + k - 0.4); ctx.lineTo(p.x + 0.8, p.y + k); } ctx.stroke(); } else if (t === 4) { ctx.moveTo(p.x - 0.8, p.y + 0.5); ctx.lineTo(p.x - 0.1, p.y - 0.1); ctx.lineTo(p.x + 0.2, p.y - 0.8); ctx.lineTo(p.x + 0.8, p.y - 0.6); ctx.lineTo(p.x + 0.4, p.y + 0.5); ctx.closePath(); ctx.fill(); } else if (t === 5) { ctx.rect(p.x - 0.6, p.y - 0.4, 1.2, 0.9); ctx.stroke(); } else { ctx.moveTo(p.x - 0.7, p.y + 0.5); ctx.lineTo(p.x, p.y - 0.8); ctx.lineTo(p.x + 0.7, p.y + 0.5); ctx.stroke(); } } }
    const tip = P(0.5, 0.5, 56); _gQ([F(0, 0, h1), F(0, 1, h1), tip], '#f0cd6a'); _gQ([F(1, 0, h1), F(1, 1, h1), tip], '#a87a28'); ctx.strokeStyle = 'rgba(255,248,214,.9)'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(F(0, 1, h1).x, F(0, 1, h1).y); ctx.lineTo(tip.x, tip.y); ctx.stroke(); }
  else { _plinthArt(0.125, 18, '#c9a08a'); _gBox(0.4, 0.4, 0.6, 0.6, 16.5, 18, '#efe6d2'); fig(18.6, 0.19, () => { ctx.fillStyle = _marbleG(-9, 9); ctx.fillRect(-6, -6, 12, 8); ctx.translate(0, -5); _bustArt('#f6f0e1', '#a99c80'); }); }
  if (win > 0) { const h = [16, 14.2, 11, 4.6, 18][v], r = [0.2, 0.18, 0.16, 0.16, 0.1][v], q = P(0.5, 0.5, h); ctx.globalCompositeOperation = 'source-atop'; _snowOn(q.x, q.y + 1.6, r * 40, r * 13, win * 0.7); ctx.globalCompositeOperation = 'source-over'; }
  pots(false);
}
