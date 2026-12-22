/* TERRA · models.js — Architektur-Baukasten + eigenständige Gebäudeformen
   Jeder Bautyp hat eine EIGENE Silhouette (Halle, Tonnengewölbe, Kuppel, Turm, offener Hof …)
   statt eines gemeinsamen Würfels mit Pyramidendach. Koordinaten: u,v in Kacheln (0..1),
   u läuft nach rechts-unten, v nach links-unten; Höhen in px bei Zoom 1.
   Sichtwände: v=max (SW, hell) und u=max (SE, dunkel). Immer von hinten nach vorn zeichnen. */

function _arch(gx, gy, baseLift) {
  const m = _mk(gx, gy, baseLift), { s, P, box } = m, RX = TW * Math.SQRT1_2;    // Kreis r (Kacheln) -> Ellipse RX*r × RX*r/2
  const win = (typeof winterAmount === 'function') ? winterAmount(tickCount) : 0;
  const snow = (pts, k) => { if (win > 0) { ctx.fillStyle = 'rgba(240,244,250,' + ((k || 0.8) * win).toFixed(2) + ')'; poly(pts); } };
  const line = (a, b, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.7, w * s); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
  const patch = (f, u0, u1, v0, v1, col) => wallPatch(f[0], f[1], f[3], f[2], u0, u1, v0, v1, col);
  const arch = (f, u0, u1, v0, v1, dark, brick) => wallArch(f[0], f[1], f[3], f[2], u0, u1, v0, v1, dark || '#2a2018', brick || '#a45a3c', s);
  // Gemauerter Baukörper mit Fugen, Traufschatten und Schmutzfuß
  const hall = (u0, v0, u1, v1, h0, h1, col, o) => { o = o || {};
    const b = box(u0, v0, u1, v1, h0, h1, col, { noTop: o.noTop }), H = h1 - h0, n = o.rows == null ? Math.max(1, Math.round(H / 5)) : o.rows;
    if (n > 0) { wallBrickLines(b.sw[0], b.sw[1], b.sw[3], b.sw[2], n, o.joint || 'rgba(100,66,40,.26)', s); wallBrickLines(b.se[0], b.se[1], b.se[3], b.se[2], n, o.joint || 'rgba(74,46,28,.32)', s); }
    for (const f of [b.sw, b.se]) { patch(f, 0, 1, Math.max(0, 1 - 2.6 / H), 1, 'rgba(26,16,8,.22)'); if (!h0) patch(f, 0, 1, 0, Math.min(0.3, 2 / H), 'rgba(40,28,14,.2)'); }
    line(b.sw[1], b.sw[2], 'rgba(255,246,226,.25)', 0.8);
    return b; };
  // geneigte Dachfläche: Traufe A–B, First D–C; kind: 'tile' | 'thatch' | 'plank'
  const slope = (A, B, C, D, col, kind) => { ctx.fillStyle = col; poly([A, B, C, D]);
    if (kind === 'thatch' || kind === 'plank') { const n = kind === 'plank' ? 9 : 16;
      for (let i = 1; i < n; i++) { const a = lerp(A, B, i / n), b = lerp(D, C, i / n); line(a, lerp(a, b, kind === 'plank' ? 1 : 0.7 + 0.28 * ((i * 7) % 5) / 5), i % 2 ? 'rgba(64,44,16,.3)' : 'rgba(255,236,180,.22)', 0.6); }
      if (kind === 'thatch') for (const t of [0.34, 0.68]) line(lerp(A, D, t), lerp(B, C, t), 'rgba(64,44,16,.2)', 0.8);
      line(A, B, 'rgba(50,32,12,.5)', 1.4);
    } else tiledQuad(A, B, C, D);
    snow([A, B, C, D]); };
  // Satteldach, First entlang 'u' oder 'v'; over = Traufüberstand, end = Ortgangüberstand (0 = Brandwand)
  const gable = (u0, v0, u1, v1, h, rise, axis, col, o) => { o = o || {}; const ov = o.over == null ? 0.05 : o.over, e = o.end == null ? 0.03 : o.end, d = 1.2, w = o.wall || '#d8c8a2', k = o.kind;
    if (axis === 'u') { const vm = (v0 + v1) / 2, R0 = P(u0 - e, vm, h + rise), R1 = P(u1 + e, vm, h + rise);
      slope(P(u0 - e, v0 - ov, h - d), P(u1 + e, v0 - ov, h - d), R1, R0, shade(col, 0.16), k);
      const G = [P(u1, v1, h), P(u1, v0, h), P(u1, vm, h + rise - 0.6)]; ctx.fillStyle = shade(w, -0.28); poly(G);
      if (o.vent !== false) { const c = P(u1, vm, h + rise * 0.36); ctx.fillStyle = '#2a2018'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 1.1 * s, 1.5 * s, 0, 0, 7); ctx.fill(); }
      slope(P(u0 - e, v1 + ov, h - d), P(u1 + e, v1 + ov, h - d), R1, R0, shade(col, 0.0), k);
      line(P(u1 + e, v1 + ov, h - d), R1, shade(col, 0.28), 1.3); line(P(u1 + e, v0 - ov, h - d), R1, shade(col, -0.2), 1.1); line(R0, R1, shade(col, 0.3), 1.5); return R0.y;
    }
    const um = (u0 + u1) / 2, R0 = P(um, v0 - e, h + rise), R1 = P(um, v1 + e, h + rise);
    slope(P(u0 - ov, v1 + e, h - d), P(u0 - ov, v0 - e, h - d), R0, R1, shade(col, 0.2), k);
    const G = [P(u0, v1, h), P(u1, v1, h), P(um, v1, h + rise - 0.6)]; ctx.fillStyle = shade(w, -0.08); poly(G);
    if (o.vent !== false) { const c = P(um, v1, h + rise * 0.36); ctx.fillStyle = '#2a2018'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 1.1 * s, 1.5 * s, 0, 0, 7); ctx.fill(); }
    slope(P(u1 + ov, v1 + e, h - d), P(u1 + ov, v0 - e, h - d), R0, R1, shade(col, -0.18), k);
    line(P(u1 + ov, v1 + e, h - d), R1, shade(col, 0.2), 1.3); line(P(u0 - ov, v1 + e, h - d), R1, shade(col, 0.28), 1.1); line(R0, R1, shade(col, 0.24), 1.5); return R0.y; };
  // Pultdach: Gefälle zur SW- ('sw') oder SE-Seite ('se'); wall = Farbe der seitlichen Wange (null = offen)
  const shed = (u0, v0, u1, v1, lo, hi, dir, col, o) => { o = o || {}; const e = 0.03, ov = 0.05;
    if (dir === 'sw') { if (o.wall) { ctx.fillStyle = shade(o.wall, -0.28); poly([P(u1, v1, lo), P(u1, v0, lo), P(u1, v0, hi)]); }
      slope(P(u0 - e, v1 + ov, lo - 0.6), P(u1 + e, v1 + ov, lo - 0.6), P(u1 + e, v0, hi), P(u0 - e, v0, hi), shade(col, 0.06), o.kind);
      line(P(u1 + e, v1 + ov, lo - 0.6), P(u1 + e, v0, hi), shade(col, -0.25), 1.2);
    } else { if (o.wall) { ctx.fillStyle = shade(o.wall, -0.1); poly([P(u0, v1, lo), P(u1, v1, lo), P(u0, v1, hi)]); }
      slope(P(u1 + ov, v1 + e, lo - 0.6), P(u1 + ov, v0 - e, lo - 0.6), P(u0, v0 - e, hi), P(u0, v1 + e, hi), shade(col, -0.08), o.kind);
      line(P(u1 + ov, v1 + e, lo - 0.6), P(u0, v1 + e, hi), shade(col, 0.25), 1.2); }
    return P(u0, v0, hi).y; };
  // Flachdach mit Brüstung (begehbare Terrasse)
  const flat = (u0, v0, u1, v1, h, par, col, floor) => { const t = 0.055, b = box(u0, v0, u1, v1, h, h + par, col);
    const q = (d, z) => [P(u0 + d, v0 + d, z), P(u1 - d, v0 + d, z), P(u1 - d, v1 - d, z), P(u0 + d, v1 - d, z)], I = q(t, h + par), F = q(t, h);
    ctx.save(); ctx.beginPath(); I.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.clip();
    ctx.fillStyle = shade(col, -0.12); poly([I[0], I[1], F[1], F[0]]); ctx.fillStyle = shade(col, -0.3); poly([I[0], I[3], F[3], F[0]]);
    ctx.fillStyle = floor || '#c9a47a'; poly(F);
    for (let i = 1; i < 6; i++) { line(lerp(F[0], F[1], i / 6), lerp(F[3], F[2], i / 6), 'rgba(90,56,30,.2)', 0.5); line(lerp(F[0], F[3], i / 6), lerp(F[1], F[2], i / 6), 'rgba(90,56,30,.2)', 0.5); }
    snow(F); ctx.restore(); line(b.sw[3], b.sw[2], 'rgba(255,250,235,.4)', 0.8); return P(u0, v0, h + par).y; };
  // Rundbau (r1 = Radius oben, für Türme mit Anzug)
  const drum = (u, v, r, h0, h1, col, r1) => { const a = P(u, v, h0), b = P(u, v, h1), x0 = r * RX * s, x1 = (r1 == null ? r : r1) * RX * s;
    const g = ctx.createLinearGradient(a.x - x0, 0, a.x + x0, 0); g.addColorStop(0, shade(col, -0.06)); g.addColorStop(0.3, shade(col, 0.06)); g.addColorStop(0.7, shade(col, -0.18)); g.addColorStop(1, shade(col, -0.38));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(b.x - x1, b.y); ctx.lineTo(a.x - x0, a.y); ctx.ellipse(a.x, a.y, x0, x0 / 2, 0, Math.PI, 0, true); ctx.lineTo(b.x + x1, b.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(col, 0.1); ctx.beginPath(); ctx.ellipse(b.x, b.y, x1, x1 / 2, 0, 0, 7); ctx.fill(); };
  const drumRows = (u, v, r, h0, h1, n, col, r1) => { for (let i = 1; i <= n; i++) { const t = i / (n + 1), c = P(u, v, h0 + (h1 - h0) * t), x = (r + ((r1 == null ? r : r1) - r) * t) * RX * s; ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.7, 0.6 * s); ctx.beginPath(); ctx.ellipse(c.x, c.y, x, x / 2, 0, 0, Math.PI); ctx.stroke(); } };
  const ringPt = (u, v, r, a, h) => P(u + Math.cos(a) * r, v + Math.sin(a) * r, h);
  const cone = (u, v, r, h, rise, col, kind) => { const c = P(u, v, h), x = r * RX * s, A = { x: c.x, y: c.y - rise * s };
    const g = ctx.createLinearGradient(c.x - x, 0, c.x + x, 0); g.addColorStop(0, shade(col, 0.02)); g.addColorStop(0.35, shade(col, 0.14)); g.addColorStop(1, shade(col, -0.34));
    const path = () => { ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(c.x - x, c.y); ctx.ellipse(c.x, c.y, x, x / 2, 0, Math.PI, 0, true); ctx.closePath(); };
    ctx.fillStyle = g; path(); ctx.fill();
    for (let i = 1; i < 18; i++) { const a = Math.PI * i / 18, p = { x: c.x + Math.cos(a) * x, y: c.y + Math.sin(a) * x / 2 }; line(p, lerp(p, A, 0.93), i % 2 ? 'rgba(50,26,10,.3)' : 'rgba(255,232,200,.18)', 0.6); }
    for (const t of (kind === 'thatch' ? [0.4, 0.72] : [0.25, 0.5, 0.75])) { ctx.strokeStyle = 'rgba(50,26,10,.22)'; ctx.lineWidth = Math.max(0.7, 0.6 * s); ctx.beginPath(); ctx.ellipse(c.x, c.y - rise * s * t, x * (1 - t), x * (1 - t) / 2, 0, 0, Math.PI); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(40,20,8,.45)'; ctx.lineWidth = Math.max(1, 1.2 * s); ctx.beginPath(); ctx.ellipse(c.x, c.y, x, x / 2, 0, 0, Math.PI); ctx.stroke();
    if (win > 0) { ctx.fillStyle = 'rgba(240,244,250,' + (0.8 * win).toFixed(2) + ')'; path(); ctx.fill(); }
    return A; };
  const dome = (u, v, r, h, hgt, col, o) => { o = o || {}; const c = P(u, v, h), x = r * RX * s, H = hgt * s;
    const path = () => { ctx.beginPath(); ctx.ellipse(c.x, c.y, x, H, 0, Math.PI, 0); ctx.ellipse(c.x, c.y, x, x / 2, 0, 0, Math.PI); ctx.closePath(); };
    const g = ctx.createRadialGradient(c.x - x * 0.4, c.y - H * 0.65, 0, c.x - x * 0.2, c.y - H * 0.3, x * 1.45); g.addColorStop(0, shade(col, 0.3)); g.addColorStop(0.45, shade(col, 0.02)); g.addColorStop(1, shade(col, -0.42));
    ctx.fillStyle = g; path(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,24,16,.2)'; ctx.lineWidth = Math.max(0.7, 0.6 * s);
    if (o.ribs) for (let i = -3; i <= 3; i++) { const t = i / 3.6, bx = c.x + Math.sin(t * Math.PI / 2) * x, by = c.y + Math.cos(t * Math.PI / 2) * x / 2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + (bx - c.x) * 0.06, c.y - H * 0.75, c.x, c.y - H); ctx.stroke(); }
    if (o.rings) for (const t of [0.3, 0.6]) { const y = c.y - H * t, w = x * Math.sqrt(1 - t * t); ctx.beginPath(); ctx.ellipse(c.x, y, w, w / 2, 0, 0, Math.PI); ctx.stroke(); }
    if (win > 0) { ctx.save(); path(); ctx.clip(); ctx.fillStyle = 'rgba(240,244,250,' + (0.8 * win).toFixed(2) + ')'; ctx.fillRect(c.x - x, c.y - H, 2 * x, H * 0.75); ctx.restore(); }
    return { x: c.x, y: c.y - H }; };
  // Tonnengewölbe entlang 'u'/'v' mit Halbrund-Stirnwand
  const vault = (u0, v0, u1, v1, h, rise, axis, col, wall) => { const N = 14, au = axis === 'u', mid = au ? (v0 + v1) / 2 : (u0 + u1) / 2, rad = au ? (v1 - v0) / 2 : (u1 - u0) / 2;
    const Q = (e, i) => { const a = Math.PI * i / N, d = mid - Math.cos(a) * rad, z = h + Math.sin(a) * rise; return au ? P(e ? u1 : u0, d, z) : P(d, e ? v1 : v0, z); };
    for (let i = 0; i < N; i++) { const a = (i + 0.5) / N, q = [Q(0, i), Q(1, i), Q(1, i + 1), Q(0, i + 1)]; ctx.fillStyle = shade(col, (au ? 0.2 - 0.26 * a : 0.24 - 0.56 * a) - 0.02 * (i % 2)); poly(q); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.7; ctx.stroke(); if (a < 0.85) snow(q, 0.75); }
    for (const t of [0.33, 0.66]) { ctx.strokeStyle = 'rgba(40,30,20,.18)'; ctx.lineWidth = Math.max(0.7, 0.7 * s); ctx.beginPath(); for (let i = 0; i <= N; i++) { const p = lerp(Q(0, i), Q(1, i), t); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); }
    const F = []; for (let i = 0; i <= N; i++) F.push(Q(1, i)); ctx.fillStyle = shade(wall, au ? -0.28 : -0.09); poly(F);
    ctx.strokeStyle = shade(col, 0.22); ctx.lineWidth = Math.max(1, 1.4 * s); ctx.beginPath(); F.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    const c = au ? P(u1, mid, h + 1) : P(mid, v1, h + 1), W = []; for (let i = 0; i <= N; i++) { const p = F[i]; W.push({ x: c.x + (p.x - c.x) * 0.6, y: c.y + (p.y - c.y) * 0.6 }); } ctx.fillStyle = '#3a4a50'; poly(W);
    for (const i of [5, 9]) line(W[i], lerp(W[0], W[N], i / N), shade(wall, 0.05), 0.9);
    return Q(0, N / 2).y; };
  const col = (u, v, h0, h1, c, w) => { const p = P(u, v, h0), H = (h1 - h0) * s, x = (w || 2.4) * s; c = c || '#efe7d4';
    ctx.fillStyle = c; ctx.fillRect(p.x - x / 2, p.y - H, x, H); ctx.fillStyle = 'rgba(80,66,44,.32)'; ctx.fillRect(p.x + x * 0.12, p.y - H, x * 0.38, H);
    ctx.fillStyle = shade(c, 0.06); ctx.fillRect(p.x - x * 0.75, p.y - H, x * 1.5, 1.3 * s); ctx.fillRect(p.x - x * 0.7, p.y - 1.1 * s, x * 1.4, 1.1 * s); };
  const post = (u, v, h0, h1, w) => line(P(u, v, h0), P(u, v, h1), '#6a4828', w || 1.5);
  const cypress = (u, v, k) => { const p = P(u, v, 0), w = Math.sin(animT * 1.2 + gx + u * 9) * 0.5 * s * (0.5 + ENV.wind); k *= s;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(p.x + 2 * k, p.y + 0.5 * k, 3.6 * k, 1.5 * k, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#5a4028'; ctx.fillRect(p.x - 0.6 * k, p.y - 3 * k, 1.2 * k, 3 * k);
    for (const [c, dx, rw] of [['#35552e', 0, 1], ['#4c7039', -0.7, 0.55]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(p.x + w, p.y - 21 * k); ctx.quadraticCurveTo(p.x + (dx + 4.4 * rw) * k, p.y - 6 * k, p.x + dx * k, p.y - 2 * k); ctx.quadraticCurveTo(p.x + (dx - 4.4 * rw) * k, p.y - 6 * k, p.x + w, p.y - 21 * k); ctx.fill(); } };
  const awning = (A, B, C, D, c1, c2, n) => { ctx.fillStyle = c1; poly([A, B, C, D]); ctx.fillStyle = c2; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n, b = (i + 1) / n; poly([lerp(A, B, a), lerp(A, B, b), lerp(D, C, b), lerp(D, C, a)]); }
    ctx.fillStyle = shade(c1, -0.3); const f = 1.6 * s; poly([A, B, { x: B.x, y: B.y + f }, { x: A.x, y: A.y + f }]); };
  const floor = (u0, v0, u1, v1, c) => { ctx.fillStyle = c; poly([P(u0, v0, 0), P(u1, v0, 0), P(u1, v1, 0), P(u0, v1, 0)]); };
  const man = (u, v, seed, c, act, toga, k) => { const p = P(u, v, 0); drawWorker(p.x, p.y, s * (k || 1), gx * 5 + gy * 3 + seed, c, act, toga); };
  const at = (fn, u, v, ...a) => { const p = P(u, v, 0); fn(p.x, p.y, ...a); };
  const done = (y) => ({ cx: P(0.5, 0.5, 0).x, topY: y });
  return { ...m, win, snow, line, patch, arch, hall, slope, gable, shed, flat, drum, drumRows, ringPt, cone, dome, vault, col, post, cypress, awning, floor, man, at, done };
}
const PLASTER = '#e9dfc8', MARBLE = '#efe7d4', TERRACOTTA = '#b8623c';

// ===== Öffentliche Bauten =====
// Forum: offener Platz mit Säulenhalle über Eck und Reiterstandbild
function drawForum(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A; _groundShadow(gx, gy, baseLift, 0.46);
  A.box(0.01, 0.01, 0.99, 0.99, 0, 2, '#d9cdb0');
  for (let i = 1; i < 8; i++) { A.line(P(i / 8, 0.01, 2), P(i / 8, 0.99, 2), 'rgba(110,88,56,.22)', 0.6); A.line(P(0.01, i / 8, 2), P(0.99, i / 8, 2), 'rgba(110,88,56,.22)', 0.6); }
  const hi = 23, lo = 18;                                                            // Rückwände (rot-weiß gefasst)
  for (const [q, c] of [[(t, z) => P(0.05 + t * 0.92, 0.05, z), 0], [(t, z) => P(0.05, 0.05 + t * 0.92, z), -0.16]]) {
    ctx.fillStyle = shade(PLASTER, c); poly([q(0, 2), q(1, 2), q(1, hi), q(0, hi)]); ctx.fillStyle = shade('#a23a2c', c); poly([q(0, 2), q(1, 2), q(1, 8), q(0, 8)]);
    for (let i = 0; i < 4; i++) { const t = 0.36 + i * 0.17; ctx.fillStyle = '#33271c'; poly([q(t, 2), q(t + 0.09, 2), q(t + 0.09, 13), q(t, 13)]); } }
  ctx.fillStyle = 'rgba(40,26,14,.24)'; poly([P(0.05, 0.05, 2), P(0.97, 0.05, 2), P(0.97, 0.32, 2), P(0.32, 0.32, 2), P(0.32, 0.97, 2), P(0.05, 0.97, 2)]);
  for (let i = 5; i >= 0; i--) A.col(0.31 + i * 0.13, 0.31, 2, lo, MARBLE, 2.6);
  for (let i = 1; i <= 5; i++) A.col(0.31, 0.31 + i * 0.13, 2, lo, MARBLE, 2.6);
  const e = 0.35;
  ctx.fillStyle = shade(MARBLE, -0.05); poly([P(e, e, lo - 1), P(0.99, e, lo - 1), P(0.99, e, lo + 2), P(e, e, lo + 2)]); ctx.fillStyle = shade(MARBLE, -0.24); poly([P(e, e, lo - 1), P(e, 0.99, lo - 1), P(e, 0.99, lo + 2), P(e, e, lo + 2)]);
  ctx.fillStyle = shade(PLASTER, -0.28); poly([P(0.97, e, lo), P(0.97, 0.05, lo), P(0.97, 0.05, hi + 2)]); ctx.fillStyle = shade(PLASTER, -0.1); poly([P(0.05, 0.97, lo), P(e, 0.97, lo), P(0.05, 0.97, hi + 2)]);
  A.slope(P(e, e, lo + 2), P(0.99, e, lo + 2), P(0.99, 0.03, hi + 3), P(0.03, 0.03, hi + 3), shade(TERRACOTTA, 0.06));
  A.slope(P(e, 0.99, lo + 2), P(e, e, lo + 2), P(0.03, 0.03, hi + 3), P(0.03, 0.99, hi + 3), shade(TERRACOTTA, -0.12));
  A.line(P(0.03, 0.03, hi + 3), P(e, e, lo + 2), 'rgba(60,20,8,.5)', 1.2);
  A.box(0.56, 0.56, 0.78, 0.78, 2, 9, '#e6dcc4'); { const p = P(0.67, 0.67, 9); statueEquestrian(p, s * 0.72, '#6f9a86', '#46705e'); }
  A.man(0.48, 0.86, 1, '#a02a2a', 'stand', true); A.man(0.58, 0.93, 2, '#7a5aa0', 'stand', true); A.man(0.93, 0.5, 3, '#a02a2a', 'stand', true); A.man(0.9, 0.84, 4, '#4a78b0', 'stand', true);
  return A.done(P(0.03, 0.03, hi + 3).y);
}

function drawHealth(gx, gy, baseLift, kind) { return kind === 'bathhouse' ? drawBathhouse(gx, gy, baseLift) : kind === 'doctor' ? drawDoctor(gx, gy, baseLift) : drawBarber(gx, gy, baseLift); }
// Therme: Tonnengewölbe-Halle, Kuppelbau (Caldarium) und Freibecken
function drawBathhouse(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#c98d68', R = '#9fb0ae'; _groundShadow(gx, gy, baseLift, 0.47);
  A.box(0.02, 0.02, 0.98, 0.98, 0, 1.5, '#d9cdb0');
  const b = A.hall(0.05, 0.05, 0.52, 0.95, 1.5, 17, W); A.patch(b.sw, 0, 1, 0.86, 1, shade(MARBLE, -0.05)); A.patch(b.se, 0, 1, 0.86, 1, shade(MARBLE, -0.26));
  A.arch(b.sw, 0.3, 0.7, 0, 0.72); for (let i = 0; i < 2; i++) A.arch(b.se, 0.08 + i * 0.2, 0.22 + i * 0.2, 0.2, 0.75, '#3a4a50');
  const top = A.vault(0.05, 0.05, 0.52, 0.95, 17, 11, 'v', R, W);
  A.drum(0.7, 0.32, 0.27, 1.5, 17, W); A.drumRows(0.7, 0.32, 0.27, 1.5, 17, 3, 'rgba(90,46,28,.3)');
  for (const a of [0.15, 0.75, 1.35]) { const p = A.ringPt(0.7, 0.32, 0.27, a, 7); ctx.fillStyle = '#33424a'; ctx.beginPath(); ctx.moveTo(p.x - 1.5 * s, p.y + 1 * s); ctx.lineTo(p.x - 1.5 * s, p.y - 4 * s); ctx.arc(p.x, p.y - 4 * s, 1.5 * s, Math.PI, 0); ctx.lineTo(p.x + 1.5 * s, p.y + 1 * s); ctx.fill(); }
  A.drum(0.7, 0.32, 0.29, 16, 18, MARBLE); const d = A.dome(0.7, 0.32, 0.265, 18, 15, R, { ribs: true });
  ctx.fillStyle = '#2f3a3c'; ctx.beginPath(); ctx.ellipse(d.x, d.y + 1 * s, 2.4 * s, 1 * s, 0, 0, 7); ctx.fill(); if (!SILH) steam(d.x, d.y, s * 0.8, gx * 5 + gy);
  A.box(0.58, 0.64, 0.96, 0.96, 1.5, 4, MARBLE); ctx.fillStyle = '#4f9bb8'; poly([P(0.62, 0.68, 3.4), P(0.92, 0.68, 3.4), P(0.92, 0.92, 3.4), P(0.62, 0.92, 3.4)]);
  A.line(P(0.66, 0.76 + Math.sin(animT) * 0.02, 3.4), P(0.86, 0.74, 3.4), 'rgba(230,248,255,.6)', 0.7); A.line(P(0.7, 0.86, 3.4), P(0.88, 0.85 + Math.sin(animT * 1.3) * 0.02, 3.4), 'rgba(230,248,255,.45)', 0.7);
  if (typeof activity !== 'function' || activity('work') > 0.4) for (const [u, v] of [[0.7, 0.8], [0.84, 0.84]]) { const p = P(u, v, 3.4); ctx.fillStyle = '#caa07a'; ctx.beginPath(); ctx.arc(p.x, p.y - 1.4 * s, 1.5 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#3a281a'; ctx.beginPath(); ctx.arc(p.x, p.y - 1.9 * s, 1.5 * s, Math.PI, 0); ctx.fill(); }
  A.man(0.4, 1.06, 2, '#bfe4ef', 'stand', true);
  return A.done(Math.min(top, d.y));
}
// Arzt (Valetudinarium): langer, weiß getünchter Krankentrakt mit ummauertem Kräutergarten
function drawDoctor(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#f3eee2'; _groundShadow(gx, gy, baseLift, 0.45);
  A.floor(0.03, 0.03, 0.97, 0.97, '#a7b06a');
  const b = A.hall(0.04, 0.05, 0.96, 0.5, 0, 14, W, { rows: 0 }); for (const [f, c] of [[b.sw, 0], [b.se, -0.2]]) A.patch(f, 0, 1, 0, 0.24, shade('#b2483c', c));
  for (const u of [0.08, 0.26, 0.64, 0.82]) { A.patch(b.sw, u, u + 0.09, 0.42, 0.78, '#4a4038'); A.patch(b.sw, u - 0.02, u + 0.11, 0.36, 0.42, '#d8ccb4'); }
  A.patch(b.sw, 0.41, 0.59, 0, 0.84, '#b2483c'); A.patch(b.sw, 0.43, 0.57, 0, 0.78, '#33271c'); A.patch(b.se, 0.38, 0.62, 0.42, 0.78, '#3a322a');
  const top = A.gable(0.04, 0.05, 0.96, 0.5, 14, 8, 'u', '#c4684c', { wall: W });
  for (const [u, c] of [[0.08, '#6f9a48'], [0.3, '#8a7ab8'], [0.62, '#b8a63e'], [0.8, '#4f8a4a']]) { A.box(u, 0.62, u + 0.14, 0.86, 0, 1.2, '#7a5636'); for (let i = 0; i < 6; i++) { const p = P(u + 0.03 + (i % 2) * 0.08, 0.66 + (i >> 1) * 0.08, 1.2); ctx.fillStyle = i % 2 ? c : '#5a8440'; ctx.beginPath(); ctx.arc(p.x, p.y - 1 * s, 1.5 * s, 0, 7); ctx.fill(); } }
  A.floor(0.46, 0.5, 0.56, 0.97, '#d8cba6'); A.man(0.53, 0.76, 1, '#b94a4a', 'stand', true);
  A.box(0.92, 0.5, 0.96, 0.96, 0, 4, W); A.box(0.03, 0.92, 0.42, 0.96, 0, 4, W); A.box(0.6, 0.92, 0.96, 0.96, 0, 4, W);
  const p = P(0.62, 0.97, 0); ctx.strokeStyle = '#6a4828'; ctx.lineWidth = Math.max(1, 1.2 * s); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 15 * s); ctx.stroke();   // Äskulapstab
  ctx.strokeStyle = '#4f8a4a'; ctx.lineWidth = Math.max(1, 1.1 * s); ctx.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20, x = p.x + Math.sin(t * 13) * 2 * s, y = p.y - (3 + t * 11) * s; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
  return A.done(top);
}
// Barbier (Tonstrina): kleine Ladenzeile mit Flachdach und breitem Streifensegel über der Straße
function drawBarber(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#dcb58c'; _groundShadow(gx, gy, baseLift, 0.42);
  A.floor(0.04, 0.04, 0.96, 0.96, '#cbbb96');
  const b = A.hall(0.08, 0.08, 0.92, 0.48, 0, 15, W, { rows: 0 }); A.patch(b.sw, 0.06, 0.62, 0, 0.72, '#3a2a20'); A.patch(b.sw, 0.7, 0.9, 0, 0.7, '#33241a'); A.patch(b.sw, 0.06, 0.62, 0.3, 0.36, '#8a5a34'); A.patch(b.se, 0.35, 0.65, 0.4, 0.75, '#33271c');
  for (let i = 0; i < 5; i++) { const q = P(0.18 + i * 0.09, 0.48, 5.4); ctx.fillStyle = ['#b85a3a', '#5a88a0', '#c9a24a'][i % 3]; ctx.fillRect(q.x - 0.8 * s, q.y - 2.6 * s, 1.6 * s, 2.6 * s); }
  A.man(0.32, 0.7, 5, '#c9b591', 'stand', false, 0.9); { const p = P(0.32, 0.74, 0); ctx.fillStyle = '#6e4a2a'; ctx.fillRect(p.x - 2 * s, p.y - 3 * s, 4 * s, 3 * s); } A.man(0.46, 0.74, 6, '#7d5aa6', 'hammer');
  A.flat(0.08, 0.08, 0.92, 0.48, 15, 3, W, '#b98f68');
  for (const u of [0.14, 0.5, 0.86]) A.post(u, 0.84, 0, 11, 1.2);
  const f = Math.sin(animT * 1.8 + gx) * 0.5; A.awning(P(0.1, 0.88, 10.5 + f), P(0.9, 0.88, 10.5 - f), P(0.9, 0.48, 14), P(0.1, 0.48, 14), '#7d5aa6', '#efe6da', 8);
  A.at(propCrate, 0.93, 0.62, s); A.at(potShape, 0.96, 0.75, '#a4593d', 'jar', s, 0.8);
  return A.done(P(0.08, 0.08, 18).y);
}

function drawEducation(gx, gy, baseLift, kind) { return kind === 'school' ? drawSchool(gx, gy, baseLift) : kind === 'library' ? drawLibrary(gx, gy, baseLift) : drawAcademy(gx, gy, baseLift); }
// Schule: offene Wandelhalle (Stoa) mit Pultdach, davor der Unterrichtshof
function drawSchool(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A; _groundShadow(gx, gy, baseLift, 0.44);
  A.floor(0.03, 0.03, 0.97, 0.97, '#d2bd8e');
  ctx.fillStyle = shade('#5f86b4', 0); poly([P(0.05, 0.08, 0), P(0.95, 0.08, 0), P(0.95, 0.08, 20), P(0.05, 0.08, 20)]); ctx.fillStyle = shade(PLASTER, -0.03); poly([P(0.05, 0.08, 8), P(0.95, 0.08, 8), P(0.95, 0.08, 20), P(0.05, 0.08, 20)]);
  A.floor(0.05, 0.08, 0.95, 0.42, '#a08a66'); A.box(0.08, 0.16, 0.92, 0.2, 0, 3, '#8a6238');
  for (const u of [0.3, 0.52, 0.74]) A.man(u, 0.3, u * 10 | 0, '#c8423a', 'stand', false, 0.7);
  for (const u of [0.92, 0.75, 0.58, 0.41, 0.24, 0.08]) A.col(u, 0.42, 0, 13, '#e8c9a0', 2.2);
  const top = A.shed(0.05, 0.08, 0.95, 0.42, 14, 22, 'sw', '#a8583a', { wall: PLASTER });
  for (const v of [0.6, 0.74]) A.box(0.14, v, 0.62, v + 0.045, 0, 2.6, '#9a6c40');                              // Bänke
  [['#c8423a', 0.2, 0.66], ['#e0b23a', 0.34, 0.66], ['#5a9a3a', 0.48, 0.66], ['#4a78b0', 0.26, 0.8], ['#c8423a', 0.42, 0.8]].forEach(([c, u, v], i) => A.man(u, v, i + 1, c, 'stand', false, 0.7));
  A.man(0.8, 0.68, 9, '#4a78b0', 'stand', true);
  { const p = P(0.9, 0.56, 0); ctx.fillStyle = '#6a4828'; ctx.fillRect(p.x - 4 * s, p.y - 11 * s, 0.9 * s, 11 * s); ctx.fillRect(p.x + 3.2 * s, p.y - 11 * s, 0.9 * s, 11 * s); ctx.fillStyle = '#3a3630'; ctx.fillRect(p.x - 4.4 * s, p.y - 12 * s, 9 * s, 6.5 * s); ctx.fillStyle = 'rgba(245,240,225,.8)'; for (let i = 0; i < 3; i++) ctx.fillRect(p.x - 3.2 * s, p.y - (10.6 - i * 1.7) * s, (6 - i) * s, 0.6 * s); }   // Tafel
  A.box(0.93, 0.44, 0.97, 0.97, 0, 3, PLASTER); A.box(0.03, 0.93, 0.6, 0.97, 0, 3, PLASTER);
  return A.done(top);
}
// Bibliothek: hoher Marmorblock mit zweigeschossiger Säulen-Schaufront und Attika
function drawLibrary(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#e4d6b8'; _groundShadow(gx, gy, baseLift, 0.47);
  for (let i = 0; i < 4; i++) A.box(0.05, 0.05, 0.98 - i * 0.05, 0.95, i * 1.4, (i + 1) * 1.4, '#e3d8bf');
  const b = A.hall(0.07, 0.08, 0.68, 0.92, 5.6, 37, W, { rows: 7 });
  for (const u of [0.14, 0.42, 0.7]) for (const v of [0.18, 0.58]) { A.patch(b.sw, u - 0.02, u + 0.18, v - 0.03, v + 0.28, '#f1ead8'); A.patch(b.sw, u, u + 0.16, v, v + 0.25, '#3b332b'); }
  for (const u of [0.1, 0.42, 0.74]) { A.patch(b.se, u, u + 0.16, 0, 0.36, '#2f261e'); A.patch(b.se, u + 0.02, u + 0.14, 0.52, 0.8, '#44505a'); }
  for (const [z0, z1] of [[5.6, 20], [22.5, 34]]) { for (const v of [0.12, 0.3, 0.42, 0.58, 0.7, 0.88]) A.col(0.77, v, z0, z1, '#f6f1e4', z0 < 10 ? 2.6 : 2);
    A.box(0.68, 0.06, 0.8, 0.94, z1, z1 + 2.5, '#f1ead8'); }
  for (const v of [0.21, 0.79]) { ctx.fillStyle = '#d8ccae'; poly([P(0.8, v + 0.12, 36.5), P(0.8, v - 0.12, 36.5), P(0.8, v, 41)]); }          // kleine Giebel
  { ctx.fillStyle = '#d8ccae'; const p = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; p.push(P(0.8, 0.5 + Math.cos(a) * 0.12, 36.5 + Math.sin(a) * 5)); } poly(p); }
  const top = A.flat(0.07, 0.08, 0.68, 0.92, 37, 4, W, '#a9b39a');
  marbleFigure(P(0.72, 0.92, 36.5).x, P(0.72, 0.92, 36.5).y, s * 0.75, 'god', gx); marbleFigure(P(0.72, 0.08, 36.5).x, P(0.72, 0.08, 36.5).y, s * 0.75, 'god', gy);
  A.man(0.98, 0.62, 1, '#6f9c45', 'stand', true); A.man(0.4, 1.05, 2, '#6f9c45', 'carry');
  return A.done(top);
}
// Akademie: Kuppelrotunde mit Giebelvorhalle zwischen Zypressen
function drawAcademy(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#e8dcc2'; _groundShadow(gx, gy, baseLift, 0.47);
  A.floor(0.03, 0.03, 0.97, 0.97, '#9fae66'); A.cypress(0.1, 0.12, 1); A.cypress(0.9, 0.1, 0.9);
  A.drum(0.4, 0.42, 0.37, 0, 3, '#d9cdb0'); A.drum(0.4, 0.42, 0.33, 3, 21, W); A.drumRows(0.4, 0.42, 0.33, 3, 21, 3, 'rgba(110,84,50,.28)');
  for (const a of [1.25, 1.75, 2.25]) { const p = A.ringPt(0.4, 0.42, 0.33, a, 9); ctx.fillStyle = '#4a4238'; ctx.beginPath(); ctx.moveTo(p.x - 1.6 * s, p.y + 2 * s); ctx.lineTo(p.x - 1.6 * s, p.y - 4 * s); ctx.arc(p.x, p.y - 4 * s, 1.6 * s, Math.PI, 0); ctx.lineTo(p.x + 1.6 * s, p.y + 2 * s); ctx.fill(); }
  A.drum(0.4, 0.42, 0.355, 21, 23, '#f1ead8'); A.drum(0.4, 0.42, 0.32, 23, 25, '#cfc3a4'); const d = A.dome(0.4, 0.42, 0.31, 25, 17, '#6d9c8c', { ribs: true, rings: true });
  ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.arc(d.x, d.y - 1.6 * s, 1.8 * s, 0, 7); ctx.fill();
  for (let i = 0; i < 2; i++) A.box(0.62, 0.22, 0.98 - i * 0.04, 0.64, i * 1.5, i * 1.5 + 1.5, '#e3d8bf');
  const w = A.hall(0.62, 0.27, 0.72, 0.59, 3, 17, W, { rows: 0, noTop: true }); A.patch(w.se, 0.3, 0.7, 0, 0.8, '#2f261e');
  for (const v of [0.27, 0.38, 0.48, 0.59]) A.col(0.9, v, 3, 17, '#f6f1e4', 2.4); A.box(0.62, 0.24, 0.93, 0.62, 17, 19, '#f1ead8'); A.gable(0.62, 0.24, 0.93, 0.62, 19, 7, 'u', TERRACOTTA, { wall: '#f1ead8', over: 0.02, end: 0.02 });
  A.cypress(0.12, 0.92, 0.9); A.cypress(0.62, 0.94, 0.8); A.man(0.4, 0.97, 1, '#9c6f3f', 'stand', true); A.man(0.86, 0.8, 2, '#4a78b0', 'stand', true);
  return A.done(d.y - 3 * s);
}
// Venustempel: runder Säulentempel (Tholos)
function drawTholos(gx, gy, baseLift, kind) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, g = GODS[kind]; _groundShadow(gx, gy, baseLift, 0.47);
  for (let i = 0; i < 3; i++) A.drum(0.5, 0.5, 0.48 - i * 0.035, i * 2.4, (i + 1) * 2.4, '#e6dcc4');
  const ring = []; for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * Math.PI * 2; ring.push({ a, d: Math.cos(a) + Math.sin(a) }); }
  const c = (o) => A.col(0.5 + Math.cos(o.a) * 0.36, 0.5 + Math.sin(o.a) * 0.36, 7.2, 26, '#f4eee0', 2.7);
  ring.filter(o => o.d <= 0).forEach(c); A.drum(0.5, 0.5, 0.25, 7.2, 26, '#e6d2c8');
  { const p = P(0.5 + 0.177, 0.5 + 0.177, 7.2); ctx.fillStyle = '#2f2420'; ctx.fillRect(p.x - 2.6 * s, p.y - 12 * s, 5.2 * s, 12 * s); ctx.fillStyle = g.accent; ctx.fillRect(p.x - 3.2 * s, p.y - 13 * s, 6.4 * s, 1.2 * s); }
  ring.filter(o => o.d > 0).sort((a, b) => a.d - b.d).forEach(c);
  A.drum(0.5, 0.5, 0.4, 26, 29.5, MARBLE); const t = A.cone(0.5, 0.5, 0.42, 29.5, 14, g.roof); marbleFigure(t.x, t.y + 1 * s, s * 0.95, 'god', gx + gy);
  A.man(0.98, 0.66, 1, g.accent, 'stand', true);
  return A.done(t.y - 6 * s);
}

// ===== Tempel: jede Gottheit mit eigener Bauform (Dachfarbe/Akzent weiter aus GODS) =====
function drawTemple(gx, gy, baseLift, kind) {
  const f = { temple_venus: drawTholos, temple_jupiter: drawTempleJupiter, temple_juno: drawTempleJuno, temple_minerva: drawTempleMinerva, temple_mars: drawTempleMars, temple_neptune: drawTempleNeptune }[kind] || drawTempleJupiter;
  return f(gx, gy, baseLift, kind);
}
// Opferaltar mit Flamme
function templeAltar(A, u, v, seed) { const { s, P } = A; A.box(u - 0.045, v - 0.045, u + 0.045, v + 0.045, 0, 5, '#e0d4b8'); const p = P(u, v, 5);
  ctx.fillStyle = 'rgba(255,170,60,' + (0.65 + 0.3 * Math.sin(animT * 7 + seed)).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1.6 * s, 1.5 * s, 2.3 * s, 0, 0, 7); ctx.fill(); if (!SILH) steam(p.x, p.y - 3 * s, s * 0.5, seed); }
// Giebelfeld (Tympanon) mit Relieffiguren auf der SE-Front
function tympanon(A, u, v0, v1, h, rise, back) { const { s, P } = A, m = (v0 + v1) / 2, w = (v1 - v0) * 0.36;
  ctx.fillStyle = back; poly([P(u, m + w, h + rise * 0.12), P(u, m - w, h + rise * 0.12), P(u, m, h + rise * 0.82)]);
  ctx.fillStyle = '#f6f0e2'; for (const [d, k] of [[-0.6, 0.22], [-0.3, 0.38], [0, 0.6], [0.3, 0.38], [0.6, 0.22]]) { const p = P(u, m + w * d, h + rise * 0.13); ctx.fillRect(p.x - 0.8 * s, p.y - rise * k * s, 1.6 * s, rise * k * s); } }

// Jupiter: Kapitolstempel – sehr hohes Podium, breite Freitreppe, drei Portale, goldenes Dach mit Quadriga
function drawTempleJupiter(gx, gy, baseLift, kind) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, g = GODS[kind] || GODS.temple_jupiter, M = MARBLE; _groundShadow(gx, gy, baseLift, 0.49);
  A.hall(0.03, 0.03, 0.72, 0.97, 0, 15, '#dccfae', { rows: 3 });
  for (let i = 0; i < 8; i++) A.box(0.72, 0.16, 1.0 - i * 0.035, 0.84, i * 1.875, (i + 1) * 1.875, '#ebe1c8');
  A.box(0.72, 0.03, 0.96, 0.15, 0, 15, '#dccfae');
  const c = A.hall(0.08, 0.1, 0.5, 0.9, 15, 40, '#e8dcc0', { rows: 5, noTop: true });
  for (const v of [0.08, 0.4, 0.72]) A.patch(c.se, v, v + 0.2, 0, v === 0.4 ? 0.74 : 0.6, '#3a2618');
  for (const u of [0.1, 0.26, 0.42]) A.col(u, 0.95, 15, 40, '#f6f0e2', 2.8);
  for (const v of [0.06, 0.24, 0.41, 0.59, 0.76, 0.95]) A.col(0.67, v, 15, 40, '#f6f0e2', 3);
  A.box(0.04, 0.03, 0.72, 0.98, 40, 44, M); A.gable(0.04, 0.03, 0.72, 0.98, 44, 15, 'u', g.roof, { wall: M, vent: false, over: 0.02, end: 0.02 }); tympanon(A, 0.745, 0.03, 0.98, 44, 15, '#7a4a2a');
  A.box(0.72, 0.85, 0.96, 0.97, 0, 15, '#dccfae');
  for (const v of [0.09, 0.91]) { const p = P(0.86, v, 15); marbleFigure(p.x, p.y, s * 0.9, 'god', gx); }
  // goldene Quadriga auf dem First
  A.box(0.52, 0.41, 0.73, 0.6, 56, 60.5, '#e8dcc0'); const q = P(0.62, 0.505, 60.5); for (let i = 0; i < 4; i++) { const x = q.x + (i * 1.5 - 0.6) * s, y = q.y + (2.6 - i * 0.8) * s; ctx.strokeStyle = '#8a6418'; ctx.lineWidth = Math.max(0.7, 0.7 * s);
    ctx.beginPath(); ctx.moveTo(x - 1 * s, y - 2.5 * s); ctx.lineTo(x - 1.4 * s, y); ctx.moveTo(x + 1.2 * s, y - 2.5 * s); ctx.lineTo(x + 2.4 * s, y - 0.6 * s); ctx.stroke();
    ctx.fillStyle = i % 2 ? '#c8962c' : '#edc65a'; ctx.beginPath(); ctx.ellipse(x, y - 3.4 * s, 2.3 * s, 1.3 * s, 0.2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 2.2 * s, y - 5.2 * s, 0.9 * s, 1.7 * s, 0.5, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#d8a83a'; ctx.fillRect(q.x - 6.5 * s, q.y - 4 * s, 4 * s, 4 * s); ctx.fillStyle = '#f2d27a'; ctx.fillRect(q.x - 5.4 * s, q.y - 9 * s, 1.9 * s, 5 * s); ctx.beginPath(); ctx.arc(q.x - 4.5 * s, q.y - 10.2 * s, 1.3 * s, 0, 7); ctx.fill();
  templeAltar(A, 1.05, 0.5, gx + gy); A.man(1.04, 0.7, 1, g.accent, 'stand', true);
  return A.done(q.y - 11 * s);
}
// Juno: gewölbtes Heiligtum mit runder Apsis und Bogenvorhalle in einem Pfauengarten
function drawTempleJuno(gx, gy, baseLift, kind) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, g = GODS[kind], W = '#efe3cc'; _groundShadow(gx, gy, baseLift, 0.47);
  A.floor(0.02, 0.02, 0.98, 0.98, '#8fa65a'); A.floor(0.6, 0.38, 0.98, 0.56, '#dccfae');
  A.box(0.08, 0.1, 0.76, 0.8, 0, 3, '#e3d8bf');
  A.drum(0.2, 0.45, 0.24, 3, 21, W); A.dome(0.2, 0.45, 0.24, 21, 13, g.roof, { ribs: true });
  const b = A.hall(0.24, 0.16, 0.62, 0.74, 3, 23, W, { rows: 0 }); for (const u of [0.12, 0.42, 0.72]) A.patch(b.sw, u, u + 0.16, 0.3, 0.75, '#3b5a5c');
  for (const f of [b.sw, b.se]) A.patch(f, 0, 1, 0.88, 1, shade(g.roof, f === b.sw ? 0.1 : -0.2)); A.patch(b.se, 0.34, 0.66, 0, 0.7, '#33261c');
  const top = A.vault(0.24, 0.16, 0.62, 0.74, 23, 17, 'u', g.roof, W);
  for (const v of [0.18, 0.36, 0.54, 0.72]) A.col(0.74, v, 3, 18, '#f8f3e8', 2.6);
  A.box(0.6, 0.14, 0.77, 0.76, 18, 21, '#f6efe0');
  { const p = P(0.69, 0.45, 21); marbleFigure(p.x, p.y, s * 1.05, 'god', gx); }
  // Granatapfelbüsche und Pfauen (der vordere schlägt ab und zu ein Rad)
  for (const [u, v] of [[0.12, 0.9], [0.32, 0.92], [0.9, 0.14], [0.9, 0.3]]) { const p = P(u, v, 0); ctx.fillStyle = '#47732f'; ctx.beginPath(); ctx.arc(p.x, p.y - 3 * s, 3.4 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#6a9a42'; ctx.beginPath(); ctx.arc(p.x - 1 * s, p.y - 4 * s, 2.1 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#c23a34'; for (const [x, y] of [[-1.5, 2], [1.3, 3.4], [0.2, 5]]) { ctx.beginPath(); ctx.arc(p.x + x * s, p.y - y * s, 0.7 * s, 0, 7); ctx.fill(); } }
  for (const [u, v, k] of [[0.88, 0.76, 1], [0.56, 0.93, 0]]) { const p = P(u, v, 0), open = k ? Math.max(0, Math.min(1, Math.sin(animT * 0.35 + gx) * 2 + 0.6)) : 0;
    if (open > 0.05) { for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.5 + (i / 10 - 0.5) * open), x = p.x + Math.cos(a) * 7.5 * s, y = p.y - 2.5 * s - Math.sin(a) * 7.5 * s; A.line({ x: p.x, y: p.y - 2.5 * s }, { x, y }, i % 2 ? '#2f8f6e' : '#3fa67c', 1.7); ctx.fillStyle = '#2a55a0'; ctx.beginPath(); ctx.arc(x, y, 0.9 * s, 0, 7); ctx.fill(); } }
    else A.line({ x: p.x, y: p.y - 2.5 * s }, { x: p.x - 7 * s, y: p.y - 0.5 * s }, '#2f8f6e', 1.8);
    ctx.fillStyle = '#2456a8'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 2.4 * s, 1.9 * s, 1.4 * s, -0.3, 0, 7); ctx.fill(); A.line({ x: p.x + 1 * s, y: p.y - 3 * s }, { x: p.x + 1.7 * s, y: p.y - 6 * s }, '#2456a8', 1.1); ctx.beginPath(); ctx.arc(p.x + 1.8 * s, p.y - 6.2 * s, 0.9 * s, 0, 7); ctx.fill(); }
  A.man(0.9, 0.56, 1, g.accent, 'stand', true); templeAltar(A, 0.95, 0.44, gx);
  return A.done(Math.min(top, P(0.69, 0.45, 32).y));
}
// Minerva: breit gelagerter dorischer Ringhallentempel, davor Kolossalstatue mit Speer und Ölbäume
function drawTempleMinerva(gx, gy, baseLift, kind) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, g = GODS[kind], M = '#ece0c4'; _groundShadow(gx, gy, baseLift, 0.48);
  A.floor(0.02, 0.02, 0.98, 0.98, '#b7ac74');
  for (let i = 0; i < 3; i++) A.box(0.02 + i * 0.02, 0.03 + i * 0.02, 0.98 - i * 0.02, 0.64 - i * 0.02, i * 1.8, (i + 1) * 1.8, '#ddd0b0');
  const c = A.hall(0.2, 0.18, 0.8, 0.5, 5.4, 21, '#d9c9a4', { rows: 3, noTop: true }); A.patch(c.se, 0.28, 0.72, 0, 0.8, '#33281c');
  for (let i = 0; i < 9; i++) A.col(0.1 + i * 0.1, 0.57, 5.4, 21, M, 2.9);
  for (const v of [0.57, 0.44, 0.31, 0.18, 0.1]) A.col(0.9, v, 5.4, 21, M, 2.9);
  const e = A.box(0.06, 0.06, 0.94, 0.61, 21, 25.5, M);
  for (let i = 0; i < 12; i++) A.patch(e.sw, 0.02 + i / 12, 0.055 + i / 12, 0.25, 0.9, i % 2 ? '#5c6a8c' : '#a5533c'); for (let i = 0; i < 7; i++) A.patch(e.se, 0.03 + i / 7, 0.09 + i / 7, 0.25, 0.9, i % 2 ? '#4a5674' : '#84402e');
  const top = A.gable(0.06, 0.06, 0.94, 0.61, 25.5, 9, 'u', g.roof, { wall: M, vent: false, over: 0.02, end: 0.02 }); tympanon(A, 0.965, 0.06, 0.61, 25.5, 9, '#4f5e84');
  for (const [u, v, k] of [[0.14, 0.82, 0.95], [0.86, 0.86, 0.85]]) { const p = P(u, v, 0); drawOliveTree(p.x, p.y, s * k, gx + u * 9); }
  // Minerva: Bronze auf Marmorsockel, Helm mit Busch, Speer und Schild
  A.box(0.44, 0.76, 0.6, 0.92, 0, 7, '#e6dcc4'); { const p = P(0.52, 0.84, 7), B = '#c59a48', D = '#8a672a'; ctx.fillStyle = B; poly([{ x: p.x - 3 * s, y: p.y }, { x: p.x + 3 * s, y: p.y }, { x: p.x + 1.9 * s, y: p.y - 13 * s }, { x: p.x - 1.9 * s, y: p.y - 13 * s }]);
    ctx.fillStyle = D; poly([{ x: p.x + 0.6 * s, y: p.y }, { x: p.x + 3 * s, y: p.y }, { x: p.x + 1.9 * s, y: p.y - 13 * s }, { x: p.x + 0.4 * s, y: p.y - 13 * s }]); A.line({ x: p.x - 1 * s, y: p.y - 1 * s }, { x: p.x - 0.6 * s, y: p.y - 9 * s }, D, 0.6);
    ctx.fillStyle = '#e0b866'; ctx.beginPath(); ctx.arc(p.x, p.y - 15 * s, 1.8 * s, 0, 7); ctx.fill(); ctx.fillStyle = D; ctx.beginPath(); ctx.arc(p.x, p.y - 15.6 * s, 2 * s, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#a23a2c'; ctx.lineWidth = Math.max(1, 1.3 * s); ctx.beginPath(); ctx.arc(p.x + 0.4 * s, p.y - 15.4 * s, 3 * s, Math.PI * 1.1, Math.PI * 1.95); ctx.stroke();
    A.line({ x: p.x - 1.6 * s, y: p.y - 12 * s }, { x: p.x - 4.6 * s, y: p.y - 13.5 * s }, B, 1.3); A.line({ x: p.x - 4.8 * s, y: p.y }, { x: p.x - 4.8 * s, y: p.y - 23 * s }, '#6a4828', 0.9); ctx.fillStyle = '#e8e4d4'; poly([{ x: p.x - 5.8 * s, y: p.y - 22.5 * s }, { x: p.x - 3.8 * s, y: p.y - 22.5 * s }, { x: p.x - 4.8 * s, y: p.y - 26.5 * s }]);
    ctx.fillStyle = g.roof; ctx.beginPath(); ctx.ellipse(p.x + 3.6 * s, p.y - 4.6 * s, 2.7 * s, 3.9 * s, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#e0b866'; ctx.lineWidth = Math.max(0.8, 0.8 * s); ctx.stroke(); ctx.fillStyle = '#e0b866'; ctx.beginPath(); ctx.arc(p.x + 3.6 * s, p.y - 4.6 * s, 1.1 * s, 0, 7); ctx.fill(); }
  A.man(0.34, 0.94, 1, g.accent, 'stand', true); templeAltar(A, 0.7, 0.84, gx);
  return A.done(top);
}
// Mars: wehrhaftes Heiligtum – hohe Brandmauer mit Zinnen, zwei Türme mit Feldzeichen, Waffentrophäe
function drawTempleMars(gx, gy, baseLift, kind) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, g = GODS[kind], W = '#b58a70', T = '#a87860'; _groundShadow(gx, gy, baseLift, 0.48);
  A.floor(0.02, 0.02, 0.98, 0.98, '#b79f7c');
  const merl = (u0, v0, u1, v1, h) => { const n = 3; for (let i = 0; i < n; i++) A.box(u0 + (u1 - u0) * i / n, v0, u0 + (u1 - u0) * (i + 0.55) / n, v0 + 0.05, h, h + 4, T); for (let i = 0; i < n; i++) { A.box(u0, v0 + (v1 - v0) * i / n, u0 + 0.05, v0 + (v1 - v0) * (i + 0.55) / n, h, h + 4, T); A.box(u1 - 0.05, v0 + (v1 - v0) * i / n, u1, v0 + (v1 - v0) * (i + 0.55) / n, h, h + 4, T); } for (let i = 0; i < n; i++) A.box(u0 + (u1 - u0) * i / n, v1 - 0.05, u0 + (u1 - u0) * (i + 0.55) / n, v1, h, h + 4, T); };
  const banner = (f) => { A.patch(f, 0.3, 0.7, 0.34, 0.8, shade('#a02a22', f.k)); A.patch(f, 0.42, 0.58, 0.5, 0.66, shade('#e0b04a', f.k)); };
  const tower = (v0, v1) => { const b = A.hall(0.5, v0, 0.8, v1, 0, 38, T, { rows: 8 }); b.sw.k = 0; b.se.k = -0.18; banner(b.sw); banner(b.se); merl(0.5, v0, 0.8, v1, 38);
    const p = P(0.65, (v0 + v1) / 2, 38); A.line(p, { x: p.x, y: p.y - 15 * s }, '#6a4828', 1); ctx.fillStyle = '#e0b04a'; ctx.beginPath(); ctx.arc(p.x, p.y - 16 * s, 1.5 * s, 0, 7); ctx.fill(); const w = Math.sin(animT * 2.6 + v0 * 9 + gx) * s; ctx.fillStyle = '#b0302a'; poly([{ x: p.x, y: p.y - 14.5 * s }, { x: p.x + 7 * s, y: p.y - 13.5 * s + w }, { x: p.x + 7 * s, y: p.y - 8 * s + w }, { x: p.x, y: p.y - 9 * s }]); };
  const back = A.hall(0.03, 0.04, 0.12, 0.96, 0, 37, T, { rows: 7 }); for (let i = 0; i < 6; i++) A.box(0.03, 0.04 + i * 0.16, 0.12, 0.13 + i * 0.16, 37, 41, T);
  tower(0.04, 0.32);
  const c = A.hall(0.12, 0.2, 0.62, 0.8, 0, 26, W, { rows: 5 }); const top = A.gable(0.12, 0.2, 0.62, 0.8, 26, 11, 'u', g.roof, { wall: W, vent: false, over: 0.02 }); tympanon(A, 0.655, 0.2, 0.8, 26, 11, '#5a1f18');
  A.patch(c.sw, 0.2, 0.3, 0.45, 0.8, '#2a1a14');
  // Vorhof zwischen den Türmen: Treppe, Bronzeportal, ewiges Feuer
  for (let i = 0; i < 3; i++) A.box(0.62, 0.32, 0.84 - i * 0.06, 0.7, i * 1.5, i * 1.5 + 1.5, '#cdb79a');
  { const q = (v, z) => P(0.62, v, z); ctx.fillStyle = '#4a2a1c'; poly([q(0.6, 4.5), q(0.4, 4.5), q(0.4, 20), q(0.6, 20)]); ctx.fillStyle = '#b8863a'; for (const v of [0.45, 0.55]) for (const z of [8, 12, 16]) { const p = q(v, z); ctx.beginPath(); ctx.arc(p.x, p.y, 0.9 * s, 0, 7); ctx.fill(); } }
  for (const v of [0.36, 0.66]) A.col(0.71, v, 4.5, 22, '#e2d2b8', 2.8); A.box(0.62, 0.32, 0.75, 0.7, 22, 25, '#e2d2b8');
  tower(0.68, 0.96);
  // Tropaion: Rüstung, Helm und Schilde auf einem Pfahl
  { const p = P(0.94, 0.78, 0); A.line(p, { x: p.x, y: p.y - 17 * s }, '#6a4828', 1.4); A.line({ x: p.x - 5 * s, y: p.y - 12 * s }, { x: p.x + 5 * s, y: p.y - 12 * s }, '#6a4828', 1.2); ctx.fillStyle = '#c99a44'; ctx.fillRect(p.x - 2.4 * s, p.y - 13 * s, 4.8 * s, 6 * s); ctx.fillStyle = '#d8b05a'; ctx.beginPath(); ctx.arc(p.x, p.y - 16 * s, 2 * s, 0, 7); ctx.fill(); A.line({ x: p.x - 2 * s, y: p.y - 18.6 * s }, { x: p.x + 2 * s, y: p.y - 18.6 * s }, '#b0302a', 1.5); for (const d of [-5, 5]) { ctx.fillStyle = '#a02a22'; ctx.beginPath(); ctx.ellipse(p.x + d * s, p.y - 9.6 * s, 2 * s, 3 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e0b04a'; ctx.beginPath(); ctx.arc(p.x + d * s, p.y - 9.6 * s, 0.8 * s, 0, 7); ctx.fill(); } }
  templeAltar(A, 0.93, 0.5, gx); A.man(0.94, 0.3, 1, g.accent, 'stand', true);
  return A.done(P(0.65, 0.18, 54).y);
}
// Neptun: dachloses Wasserheiligtum – Säulenkranz um ein Becken, darin der Gott mit Dreizack und Fontänen
function drawTempleNeptune(gx, gy, baseLift, kind) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, g = GODS[kind], M = '#eee8da'; _groundShadow(gx, gy, baseLift, 0.48);
  for (let i = 0; i < 3; i++) A.box(0.02 + i * 0.025, 0.02 + i * 0.025, 0.98 - i * 0.025, 0.98 - i * 0.025, i * 2, i * 2 + 2, '#ddd6c4');
  const beam = (u0, v0, u1, v1) => { A.box(u0, v0, u1, v1, 27, 31, M); A.box(u0 - 0.01, v0 - 0.01, u1 + 0.01, v1 + 0.01, 31, 33, g.roof); }, pos = [0.12, 0.31, 0.5, 0.69, 0.88];
  for (const u of pos) A.col(u, 0.12, 6, 27, M, 2.8); for (const v of pos.slice(1)) A.col(0.12, v, 6, 27, M, 2.8);
  beam(0.08, 0.08, 0.92, 0.16); beam(0.08, 0.16, 0.16, 0.92);
  // Becken
  A.box(0.22, 0.22, 0.8, 0.8, 6, 8.5, '#e6e0d0'); const w = [P(0.26, 0.26, 7.6), P(0.76, 0.26, 7.6), P(0.76, 0.76, 7.6), P(0.26, 0.76, 7.6)]; ctx.fillStyle = A.win > 0.6 ? '#a9cfe0' : '#3f8db4'; poly(w);
  ctx.save(); ctx.beginPath(); w.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.clip(); const m = P(0.51, 0.51, 7.6); ctx.lineWidth = Math.max(0.6, 0.6 * s);
  for (let i = 0; i < 3; i++) { const t = (animT * 0.28 + i / 3) % 1; ctx.strokeStyle = 'rgba(225,245,255,' + (0.6 * (1 - t)).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(m.x, m.y, (4 + t * 14) * s, (2 + t * 7) * s, 0, 0, 7); ctx.stroke(); } ctx.restore();
  A.box(0.44, 0.44, 0.58, 0.58, 7.6, 13, '#8f9a94');
  { const p = P(0.51, 0.51, 13), B = '#5fa090', D = '#3a7064'; ctx.fillStyle = B; poly([{ x: p.x - 2.8 * s, y: p.y }, { x: p.x + 2.8 * s, y: p.y }, { x: p.x + 2.4 * s, y: p.y - 14 * s }, { x: p.x - 2.4 * s, y: p.y - 14 * s }]); ctx.fillStyle = D; poly([{ x: p.x + 0.7 * s, y: p.y }, { x: p.x + 2.8 * s, y: p.y }, { x: p.x + 2.4 * s, y: p.y - 14 * s }, { x: p.x + 0.7 * s, y: p.y - 14 * s }]);
    ctx.fillStyle = B; ctx.beginPath(); ctx.arc(p.x, p.y - 16.4 * s, 2.1 * s, 0, 7); ctx.fill(); ctx.fillStyle = D; ctx.beginPath(); ctx.arc(p.x, p.y - 15.4 * s, 1.7 * s, 0, Math.PI); ctx.fill(); A.line({ x: p.x + 2 * s, y: p.y - 13 * s }, { x: p.x + 6 * s, y: p.y - 15 * s }, B, 1.5);
    const x = p.x + 6 * s, y = p.y - 27 * s, G = '#d8b45a'; A.line({ x, y: p.y - 1 * s }, { x, y }, G, 1.1); A.line({ x: x - 2.4 * s, y: y + 3 * s }, { x: x + 2.4 * s, y: y + 3 * s }, G, 1); for (const d of [-2.4, 0, 2.4]) A.line({ x: x + d * s, y: y + 3 * s }, { x: x + d * s, y: y - 1.6 * s }, G, 1); }
  if (A.win < 0.6) { ctx.lineCap = 'round'; for (const [u, v] of [[0.32, 0.51], [0.51, 0.32], [0.7, 0.51], [0.51, 0.7]]) { const a = P(u, v, 7.6), b = lerp(a, m, 0.6), k = 9 + Math.sin(animT * 2.4 + u * 8); ctx.strokeStyle = 'rgba(222,242,252,.85)'; ctx.lineWidth = Math.max(0.8, 0.9 * s); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - k * s, b.x, b.y); ctx.stroke(); } ctx.lineCap = 'butt'; }
  // vordere Säulen: frei stehend, damit das Becken sichtbar bleibt
  for (const [u, v] of [[0.88, 0.31], [0.31, 0.88]]) { A.col(u, v, 6, 27, M, 2.8); const p = P(u, v, 27); ctx.fillStyle = g.roof; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1.6 * s, 2.6 * s, 1.7 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#d8b45a'; ctx.beginPath(); ctx.arc(p.x, p.y - 4 * s, 1.3 * s, 0, 7); ctx.fill(); }
  templeAltar(A, 1.04, 0.62, gx); A.man(1.03, 0.42, 1, g.accent, 'stand', true);
  return A.done(P(0.51, 0.51, 42).y);
}

// Feuerwache: hoher Wachturm neben niedriger Gerätehalle mit zwei Toren
function drawFirehouse(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#c3a88a'; _groundShadow(gx, gy, baseLift, 0.45);
  A.floor(0.03, 0.03, 0.97, 0.97, '#bfa983');
  const t = A.hall(0.08, 0.07, 0.42, 0.41, 0, 45, '#b98d6c', { rows: 9 }); for (const v of [0.45, 0.68]) { A.patch(t.sw, 0.4, 0.6, v, v + 0.1, '#2a2018'); A.patch(t.se, 0.4, 0.6, v, v + 0.1, '#2a2018'); }
  A.box(0.03, 0.02, 0.47, 0.46, 45, 47, '#7a5634'); for (const [u, v] of [[0.06, 0.05], [0.44, 0.05], [0.06, 0.43], [0.44, 0.43]]) A.post(u, v, 47, 57, 1.3);
  if (!SILH) { const p = P(0.25, 0.25, 47); drawWorker(p.x, p.y, s * 0.85, gx + gy, '#c0533a', 'stand'); }
  for (const [a, b] of [[[0.05, 0.44], [0.45, 0.44]], [[0.45, 0.44], [0.45, 0.04]]]) A.line(P(...a, 50.5), P(...b, 50.5), '#7a5634', 1);
  const top = A.gable(0.04, 0.03, 0.46, 0.45, 57, 5, 'v', '#a8432c', { wall: '#7a5634', vent: false, over: 0.04 });
  const f = P(0.25, 0.25, 62), fl = Math.sin(animT * 3 + gx) * s; A.line(f, { x: f.x, y: f.y - 9 * s }, '#4a3020', 0.8); ctx.fillStyle = '#c0533a'; ctx.beginPath(); ctx.moveTo(f.x, f.y - 9 * s); ctx.lineTo(f.x + 7 * s, f.y - 7 * s + fl); ctx.lineTo(f.x, f.y - 5 * s); ctx.fill();
  { const c = P(0.72, 0.26, 0); ctx.fillStyle = '#7a5634'; ctx.fillRect(c.x - 6 * s, c.y - 8 * s, 12 * s, 5 * s); ctx.fillStyle = '#3a7da1'; ctx.beginPath(); ctx.ellipse(c.x, c.y - 8 * s, 6 * s, 1.8 * s, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#3f2a18'; ctx.lineWidth = Math.max(1, s); for (const d of [-4, 4]) { ctx.beginPath(); ctx.arc(c.x + d * s, c.y - 2.4 * s, 2.4 * s, 0, 7); ctx.stroke(); } }   // Spritzenwagen
  const b = A.hall(0.06, 0.48, 0.94, 0.92, 0, 14, W); for (const u of [0.1, 0.55]) A.arch(b.sw, u, u + 0.34, 0, 0.86, '#2b2018', '#a44e32'); A.patch(b.se, 0.35, 0.65, 0.35, 0.7, '#2a2018');
  A.gable(0.06, 0.48, 0.94, 0.92, 14, 7, 'u', '#b8573a', { wall: W });
  for (let i = 0; i < 4; i++) { const p = P(0.94, 0.86 - i * 0.07, 7); ctx.fillStyle = '#6a3a20'; ctx.fillRect(p.x - 1.1 * s, p.y - 1.4 * s, 2.2 * s, 2.6 * s); }
  A.at(propBarrel, 0.5, 1, s); A.man(0.76, 1.04, 2, '#c0533a', 'carry');
  return A.done(top - 9 * s);
}
// Bauingenieur: Bauhof mit Tretradkran, Werksteinen und offenem Schuppen
function drawEngineer(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A; _groundShadow(gx, gy, baseLift, 0.4);
  A.floor(0.03, 0.03, 0.97, 0.97, '#bfa678');
  const b = A.hall(0.06, 0.06, 0.58, 0.32, 0, 13, '#cabd9b', { noTop: true }); A.patch(b.sw, 0.08, 0.55, 0, 0.8, '#33271c'); A.patch(b.sw, 0.66, 0.9, 0.35, 0.75, '#4a5a68');
  A.shed(0.06, 0.06, 0.58, 0.5, 11, 19, 'sw', '#8e6a44', { kind: 'plank' }); for (const u of [0.08, 0.33, 0.58]) A.post(u, 0.49, 0, 11.5, 1.4);
  for (const [u, v] of [[0.8, 0.16], [0.88, 0.28], [0.8, 0.2]]) { const p = P(u, v, 0); miniCube(p.x, p.y, 4 * s, 4 * s, '#d8d0be', '#b4aa94', '#968c78'); }
  { const p = P(0.18, 0.76, 0), q = P(0.42, 0.76, 0); for (let i = 0; i < 2; i++) { const o = i * 4 * s; ctx.lineCap = 'round'; A.line({ x: p.x - o, y: p.y - 2 * s + o / 2 }, { x: q.x - o, y: q.y - 2 * s + o / 2 }, '#b8ac94', 4.6); A.line({ x: p.x - o, y: p.y - 3 * s + o / 2 }, { x: q.x - o, y: q.y - 3 * s + o / 2 }, '#e6ddc8', 2.4); ctx.lineCap = 'butt'; } }   // Säulentrommeln
  // Tretradkran
  const base = P(0.7, 0.62, 0), sway = Math.sin(animT * 0.5 + gx) * 1.5 * s, tip = { x: base.x + 15 * s, y: base.y - 45 * s }, wh = { x: base.x - 6 * s, y: base.y - 9 * s };
  A.line(P(0.6, 0.72, 0), tip, '#6a4828', 2.2); A.line(P(0.8, 0.52, 0), tip, '#8a6238', 2.2); A.line(P(0.36, 0.36, 0), tip, 'rgba(70,50,28,.7)', 0.8);
  for (let i = 1; i < 6; i++) A.line(lerp(P(0.6, 0.72, 0), tip, i / 7), lerp(P(0.8, 0.52, 0), tip, i / 7), '#7a5634', 1);
  ctx.strokeStyle = '#6a4828'; ctx.lineWidth = Math.max(1.2, 1.8 * s); ctx.beginPath(); ctx.arc(wh.x, wh.y, 8 * s, 0, 7); ctx.stroke(); ctx.lineWidth = Math.max(0.8, 0.8 * s); for (let i = 0; i < 6; i++) { const a = animT * 0.4 + i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(wh.x, wh.y); ctx.lineTo(wh.x + Math.cos(a) * 8 * s, wh.y + Math.sin(a) * 8 * s); ctx.stroke(); }
  const ld = { x: tip.x + sway, y: tip.y + (24 + Math.sin(animT * 0.4) * 5) * s }; A.line(tip, ld, '#4a3a28', 0.7); miniCube(ld.x, ld.y + 5 * s, 3.6 * s, 3.8 * s, '#e0d8c6', '#bcb29c', '#9c927e');
  A.man(0.4, 0.92, 1, '#5b7da8', 'hammer'); A.man(0.95, 0.72, 2, '#5b7da8', 'stand'); A.at(propCrate, 0.93, 0.5, s);
  return A.done(tip.y);
}

// ===== Betriebe =====
// Mühle: runder Steinturm mit Kegeldach und Flügelkreuz
function drawMill(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#dacdb0'; _groundShadow(gx, gy, baseLift, 0.4);
  A.floor(0.06, 0.06, 0.94, 0.94, '#bfae72');
  A.drum(0.45, 0.45, 0.36, 0, 30, W, 0.27); A.drumRows(0.45, 0.45, 0.36, 0, 30, 6, 'rgba(100,72,44,.3)', 0.27);
  { const p = A.ringPt(0.45, 0.45, 0.36, 1.35, 0); ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(p.x - 2.6 * s, p.y); ctx.lineTo(p.x - 2.6 * s, p.y - 7 * s); ctx.arc(p.x, p.y - 7 * s, 2.6 * s, Math.PI, 0); ctx.lineTo(p.x + 2.6 * s, p.y); ctx.fill(); const q = A.ringPt(0.45, 0.45, 0.3, 1.5, 19); ctx.fillRect(q.x - 1.4 * s, q.y - 2 * s, 2.8 * s, 3.6 * s); }
  const t = A.cone(0.45, 0.45, 0.32, 30, 15, '#9a5a38');
  const h = A.ringPt(0.45, 0.45, 0.31, 0.5, 26), R = 19 * s, rot = animT * (0.25 + 0.5 * ENV.wind);
  for (let k = 0; k < 4; k++) { const a = rot + k * Math.PI / 2, ax = Math.cos(a) * 0.82, ay = Math.sin(a) + Math.cos(a) * 0.3, bx = -Math.sin(a) * 0.82, by = Math.cos(a) - Math.sin(a) * 0.3, q = (r, w) => ({ x: h.x + ax * r * R + bx * w * R, y: h.y + ay * r * R + by * w * R });
    ctx.fillStyle = 'rgba(240,230,206,.92)'; poly([q(0.22, 0), q(1, 0), q(1, 0.26), q(0.22, 0.2)]); for (const r of [0.42, 0.61, 0.8]) A.line(q(r, 0), q(r, 0.24), 'rgba(90,60,30,.5)', 0.6); A.line(q(0, 0), q(1.03, 0), '#5a3d22', 1.6); }
  ctx.fillStyle = '#3a2412'; ctx.beginPath(); ctx.arc(h.x, h.y, 2.2 * s, 0, 7); ctx.fill();
  A.at(propSack, 0.3, 0.92, s, '#ece0c8'); A.at(propSack, 0.38, 0.95, s, '#e2d4b4'); A.at(propSack, 0.92, 0.42, s, '#ece0c8'); A.man(0.62, 0.95, 1, '#b8a27a', 'carry');
  return A.done(t.y);
}
// Bäckerei: Backstube mit Pultdach, davor der große gemauerte Kuppelofen
function drawBakery(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#dcc08e'; _groundShadow(gx, gy, baseLift, 0.45);
  A.floor(0.03, 0.03, 0.97, 0.97, '#c6ad80');
  const b = A.hall(0.05, 0.05, 0.52, 0.95, 0, 13, W); A.arch(b.sw, 0.14, 0.5, 0, 0.8); A.patch(b.sw, 0.62, 0.9, 0.3, 0.75, '#33271c'); A.patch(b.se, 0.05, 0.42, 0.28, 0.8, '#3a2a1c');
  const top = A.shed(0.05, 0.05, 0.52, 0.95, 13, 24, 'se', '#b0603c', { wall: W });
  { const a = P(0.52, 0.93, 10), c = P(0.52, 0.55, 10), a2 = P(0.68, 0.93, 7), c2 = P(0.68, 0.55, 7); A.awning(a2, c2, c, a, '#c98a3a', '#f0e4c8', 5); }
  A.drum(0.74, 0.3, 0.23, 0, 4, '#a89478'); const d = A.dome(0.74, 0.3, 0.22, 4, 13, '#b5714c', { rings: true });
  const m = A.ringPt(0.74, 0.3, 0.2, 0.9, 5), g = 0.6 + 0.3 * Math.abs(Math.sin(animT * 3)); ctx.fillStyle = '#2a1810'; ctx.beginPath(); ctx.arc(m.x, m.y, 4 * s, Math.PI, 0); ctx.fill(); ctx.fillStyle = 'rgba(250,150,50,' + g.toFixed(2) + ')'; ctx.beginPath(); ctx.arc(m.x, m.y, 2.8 * s, Math.PI, 0); ctx.fill();
  if (!SILH) chimneySmoke(d.x, d.y + 1.5 * s, s, gx + gy, false);
  A.box(0.66, 0.6, 0.78, 0.92, 0, 4, '#8a6238'); for (let i = 0; i < 6; i++) { const p = P(0.7 + (i % 2) * 0.05, 0.65 + i * 0.045, 4); ctx.fillStyle = i % 2 ? '#b88a52' : '#d2a868'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 0.6 * s, 1.7 * s, 1.1 * s, 0, 0, 7); ctx.fill(); }
  A.man(0.92, 0.62, 1, '#e8e0cc', 'stand'); A.at(propLogs, 0.92, 0.5, s); A.at(propSack, 0.1, 1, s, '#ece0c8'); A.at(propSack, 0.18, 1.02, s, '#e2d4b4');
  return A.done(Math.min(top, d.y));
}
// Fischer: Pfahlhütte mit steilem Reetdach, Netzgestell und Boot
function drawFisher(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#a98b60'; _groundShadow(gx, gy, baseLift, 0.4);
  for (const [u, v] of [[0.1, 0.6], [0.35, 0.72], [0.66, 0.72], [0.72, 0.4], [0.72, 0.1]]) A.post(u, v, 0, 6, 2);
  A.box(0.05, 0.05, 0.76, 0.76, 5, 7, '#9a7a50'); for (let i = 1; i < 7; i++) A.line(P(0.05 + i * 0.1, 0.05, 7), P(0.05 + i * 0.1, 0.76, 7), 'rgba(60,40,20,.35)', 0.6);
  const b = A.hall(0.1, 0.1, 0.62, 0.6, 7, 15, W, { rows: 2, joint: 'rgba(50,34,18,.4)' }); A.patch(b.sw, 0.36, 0.64, 0, 0.92, '#2e2216'); A.patch(b.se, 0.38, 0.62, 0.4, 0.8, '#2e2216');
  const top = A.gable(0.1, 0.1, 0.62, 0.6, 15, 17, 'v', '#9a8656', { wall: W, kind: 'thatch', over: 0.09, end: 0.06 });
  for (const k of [0, 1]) { const p = P(0.3 + k * 0.1, 0.76, 7), q = P(0.3 + k * 0.1, 0.92, 0); A.line(p, q, '#6a4828', 1.2); }
  // Netzgestell
  const a = P(0.92, 0.12, 0), c = P(0.92, 0.5, 0); for (const p of [a, c]) A.line(p, { x: p.x, y: p.y - 15 * s }, '#6a4828', 1.4); A.line({ x: a.x, y: a.y - 14 * s }, { x: c.x, y: c.y - 14 * s }, '#6a4828', 1);
  for (let i = 0; i <= 8; i++) { const t = i / 8, p = lerp(a, c, t), q = lerp(a, c, Math.min(1, t + 0.2)); A.line({ x: p.x, y: p.y - 14 * s }, { x: q.x, y: q.y - (3 + Math.sin(t * 3.1) * -2) * s }, 'rgba(236,234,214,.7)', 0.5); A.line({ x: q.x, y: q.y - 14 * s }, { x: p.x, y: p.y - 3 * s }, 'rgba(236,234,214,.7)', 0.5); }
  // Boot an Land
  const o = P(0.66, 0.92, 0); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(o.x + 1 * s, o.y + 1 * s, 11 * s, 3.4 * s, -0.12, 0, 7); ctx.fill();
  ctx.fillStyle = '#6e4a2a'; ctx.beginPath(); ctx.moveTo(o.x - 11 * s, o.y - 5 * s); ctx.quadraticCurveTo(o.x, o.y + 5 * s, o.x + 11 * s, o.y - 6.5 * s); ctx.quadraticCurveTo(o.x, o.y - 2 * s, o.x - 11 * s, o.y - 5 * s); ctx.fill(); ctx.fillStyle = '#a27a4c'; ctx.beginPath(); ctx.ellipse(o.x, o.y - 3.8 * s, 8.4 * s, 1.6 * s, -0.1, 0, 7); ctx.fill(); ctx.fillStyle = '#4a7a94'; ctx.fillRect(o.x - 5 * s, o.y - 1.6 * s, 9 * s, 1 * s);
  A.at(propBarrel, 0.14, 0.92, s); A.man(0.3, 1, 1, '#9ec6d8', 'carry');
  return A.done(top);
}
// Bauernhof: lange Strohscheune, Heuschober und Weidezaun
function drawFarm(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#c9a96f'; _groundShadow(gx, gy, baseLift, 0.45);
  A.floor(0.03, 0.03, 0.97, 0.97, '#b79a62');
  const b = A.hall(0.06, 0.05, 0.52, 0.93, 0, 10, W, { rows: 0 }); A.patch(b.sw, 0.28, 0.72, 0, 0.95, '#33241a'); A.line(lerp(b.sw[0], b.sw[1], 0.28), lerp(b.sw[3], b.sw[2], 0.72), '#7a5634', 1); for (const u of [0.15, 0.45, 0.75]) { A.patch(b.se, u, u + 0.1, 0.25, 0.7, '#33241a'); } for (const u of [0, 0.35, 0.65, 1]) A.line(lerp(b.se[0], b.se[1], u), lerp(b.se[3], b.se[2], u), '#7a5634', 1.1);
  const top = A.gable(0.06, 0.05, 0.52, 0.93, 10, 17, 'v', '#cda94e', { wall: W, kind: 'thatch', over: 0.08, end: 0.04 });
  for (const [u, v, k] of [[0.78, 0.2, 1], [0.8, 0.52, 0.8]]) { A.drum(u, v, 0.15 * k, 0, 6 * k, '#d6b552'); A.cone(u, v, 0.165 * k, 6 * k, 10 * k, '#d9b851', 'thatch'); }
  for (let i = 0; i <= 5; i++) A.post(0.97, 0.05 + i * 0.18, 0, 5, 1.1); for (const z of [2.2, 4.2]) A.line(P(0.97, 0.05, z), P(0.97, 0.95, z), '#8a6238', 0.9);
  const k = P(0.74, 0.86, 0); ctx.fillStyle = '#8a6438'; ctx.fillRect(k.x - 5 * s, k.y - 5 * s, 10 * s, 3 * s); ctx.fillStyle = '#dcc063'; ctx.beginPath(); ctx.ellipse(k.x, k.y - 5.4 * s, 5 * s, 2.4 * s, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#4a3018'; ctx.lineWidth = Math.max(1, s); ctx.beginPath(); ctx.arc(k.x - 1 * s, k.y - 1.6 * s, 2.2 * s, 0, 7); ctx.stroke();
  hens(isoCorners(gx, gy, baseLift, 0), s, gx * 2 + gy * 9); A.man(0.3, 1.06, 1, '#9c8048', 'hoe');
  return A.done(top);
}
// Ölpresse: offene Pressenhalle auf Pfosten mit Kollergang und Hebelpresse
function drawOilpress(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A; _groundShadow(gx, gy, baseLift, 0.43);
  A.floor(0.03, 0.03, 0.97, 0.97, '#b9a473');
  ctx.fillStyle = shade('#d3c190', -0.1); poly([P(0.07, 0.07, 0), P(0.9, 0.07, 0), P(0.9, 0.07, 17), P(0.07, 0.07, 17)]); ctx.fillStyle = shade('#d3c190', -0.3); poly([P(0.07, 0.07, 0), P(0.07, 0.66, 0), P(0.07, 0.66, 17), P(0.07, 0.07, 17)]);
  A.drum(0.4, 0.42, 0.21, 0, 4, '#a89c88'); { const p = P(0.4, 0.42, 4), a = animT * 0.7, x = Math.cos(a) * 6 * s, y = Math.sin(a) * 3 * s; A.line({ x: p.x, y: p.y }, { x: p.x, y: p.y - 10 * s }, '#6a4828', 1.6); A.line({ x: p.x, y: p.y - 5 * s }, { x: p.x + x * 1.7, y: p.y + y * 1.7 - 5 * s }, '#6a4828', 1.3); ctx.fillStyle = '#8b8072'; ctx.beginPath(); ctx.ellipse(p.x + x * 0.8, p.y + y * 0.8 - 4 * s, 3 * s, 4.4 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#b5aa98'; ctx.beginPath(); ctx.ellipse(p.x + x * 0.8 - 1 * s, p.y + y * 0.8 - 4 * s, 2.4 * s, 4 * s, 0, 0, 7); ctx.fill(); }
  { const p = P(0.76, 0.34, 0); ctx.fillStyle = '#6e8b3c'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(p.x, p.y - (2 + i * 2.2) * s, 3.6 * s, 1.5 * s, 0, 0, 7); ctx.fill(); } A.line({ x: p.x + 7 * s, y: p.y - 14 * s }, { x: p.x - 9 * s, y: p.y - 9 * s }, '#6a4828', 2.2); }
  for (const [u, v] of [[0.9, 0.08], [0.9, 0.37], [0.09, 0.66], [0.36, 0.66], [0.63, 0.66], [0.9, 0.66]]) A.post(u, v, 0, 18, 2);
  const top = A.gable(0.05, 0.05, 0.92, 0.68, 18, 8, 'u', '#a8844e', { wall: '#8a6a44', kind: 'plank', vent: false });
  for (let i = 0; i < 6; i++) A.at(potShape, 0.3 + i * 0.1, 0.84 + (i % 2) * 0.06, i % 2 ? '#b0683e' : '#a8842a', 'amph', s, 0.95);
  A.man(0.16, 0.9, 1, '#9a8a5a', 'carry'); A.at(propSack, 0.94, 0.86, s, '#6f8f3f');
  return A.done(top);
}
// Kelterei: schmaler Keltertrakt, davor Weinlaube und eingelassene Dolien
function drawWinery(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#d9b79a'; _groundShadow(gx, gy, baseLift, 0.45);
  A.floor(0.03, 0.03, 0.97, 0.97, '#c0a67c');
  const b = A.hall(0.05, 0.05, 0.45, 0.95, 0, 17, W); A.arch(b.sw, 0.25, 0.75, 0, 0.7, '#2a1c1c', '#8a3a3e'); for (const u of [0.1, 0.4, 0.7]) A.arch(b.se, u, u + 0.18, 0, 0.6, '#2a1c1c', '#7a3438');
  const top = A.gable(0.05, 0.05, 0.45, 0.95, 17, 8, 'v', '#a8543c', { wall: W });
  for (const [u, v] of [[0.62, 0.62], [0.62, 0.78], [0.78, 0.66], [0.78, 0.82], [0.62, 0.94]]) { const p = P(u, v, 0); ctx.fillStyle = '#8a4e30'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 0.6 * s, 3.8 * s, 2.6 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c07a50'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 2 * s, 3.2 * s, 1.6 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#4a1c30'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 2 * s, 2.1 * s, 1 * s, 0, 0, 7); ctx.fill(); }
  { const p = P(0.7, 0.3, 0); ctx.fillStyle = '#7a5634'; ctx.fillRect(p.x - 6 * s, p.y - 4 * s, 12 * s, 5 * s); ctx.fillStyle = '#6a2f5a'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 4 * s, 6 * s, 2.2 * s, 0, 0, 7); ctx.fill(); drawWorker(p.x, p.y - (3 + Math.abs(Math.sin(animT * 3))) * s, s * 0.9, gx + gy, '#c9b591', 'stand'); }   // Traubentreter
  for (const [u, v] of [[0.56, 0.06], [0.94, 0.06], [0.56, 0.52], [0.94, 0.52]]) A.post(u, v, 0, 16, 1.4);
  for (let i = 0; i < 5; i++) A.line(P(0.52, 0.06 + i * 0.115, 16), P(0.97, 0.06 + i * 0.115, 16), '#7a5634', 1);
  if (A.win < 0.5) for (let i = 0; i < 22; i++) { const r = hash01(i * 7 + gx, i * 3 + gy), q = hash01(i + gy, i * 5 + gx), p = P(0.52 + r * 0.45, 0.05 + q * 0.5, 16.5); ctx.fillStyle = ['#5f8a3a', '#77a048', '#4c7430'][i % 3]; ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.6 * s, 1.5 * s, 0, 0, 7); ctx.fill(); if (i % 3 === 0) { ctx.fillStyle = '#6a3276'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(p.x + (k - 1) * 0.7 * s, p.y + (2 + (k % 2)) * s, 0.8 * s, 0, 7); ctx.fill(); } } }
  A.at(propBarrel, 0.94, 0.7, s); A.man(0.3, 1.06, 1, '#8a4a5a', 'carry');
  return A.done(top);
}
// Weberei: zweistöckiges Haus mit Dachterrasse voller Tücher, davor Färbebottiche
function drawWeavery(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#e6d2ae'; _groundShadow(gx, gy, baseLift, 0.44);
  A.floor(0.03, 0.03, 0.97, 0.97, '#c4b184');
  const b = A.hall(0.05, 0.05, 0.68, 0.68, 0, 22, W, { rows: 0 }); A.patch(b.sw, 0, 1, 0.48, 0.52, '#8a6238'); A.patch(b.se, 0, 1, 0.48, 0.52, '#6a4828');
  A.patch(b.sw, 0.1, 0.4, 0, 0.42, '#33271c'); for (const u of [0.1, 0.42, 0.74]) A.patch(b.sw, u, u + 0.15, 0.6, 0.86, '#33271c'); A.patch(b.se, 0.12, 0.3, 0.08, 0.4, '#2a2018');
  [['#c8423a', 0.4], ['#4a78b0', 0.58], ['#d8a83a', 0.76]].forEach(([c, u], i) => { A.patch(b.se, u, u + 0.14, 0.12 + 0.06 * (i % 2), 0.92, shade(c, -0.12)); A.patch(b.se, u, u + 0.03, 0.12 + 0.06 * (i % 2), 0.92, shade(c, 0.1)); });
  A.patch(b.sw, 0.56, 0.72, 0.06, 0.92, '#7a5aa0');
  const top = A.flat(0.05, 0.05, 0.68, 0.68, 22, 3, W, '#c49a70');
  if (ENV.rainAmt < 0.3) { clothLine(P(0.14, 0.16, 22), P(0.6, 0.16, 22), s, ['#c8423a', '#e8e2d0', '#4a78b0', '#d8a83a'], gx); clothLine(P(0.14, 0.42, 22), P(0.6, 0.42, 22), s, ['#7a5aa0', '#5a9a6a', '#e8e2d0', '#c8423a'], gy); }
  [['#7a3f90', 0.84, 0.2], ['#c23a34', 0.84, 0.42], ['#3f70a8', 0.84, 0.64], ['#d0a030', 0.6, 0.86]].forEach(([c, u, v]) => { A.drum(u, v, 0.09, 0, 4, '#a08a6c'); const p = P(u, v, 4); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(p.x, p.y, 3.3 * s, 1.6 * s, 0, 0, 7); ctx.fill(); });
  A.man(0.97, 0.52, 1, '#7a5aa0', 'hoe'); A.man(0.36, 0.86, 2, '#c9b591', 'carry'); { const p = P(0.14, 0.84, 0); ctx.fillStyle = '#ece6da'; for (const d of [-2, 2]) { ctx.beginPath(); ctx.ellipse(p.x + d * s, p.y - 2 * s, 2.8 * s, 2.2 * s, 0, 0, 7); ctx.fill(); } }
  return A.done(top - 8 * s);
}
// Schmiede: dunkler Bruchsteinbau mit offener Esse und mächtigem Schlot
function drawSmithy(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#8d8278'; _groundShadow(gx, gy, baseLift, 0.45);
  A.floor(0.03, 0.03, 0.97, 0.97, '#8f7f66');
  const c = A.hall(0.06, 0.06, 0.3, 0.3, 0, 42, '#8a6a58', { rows: 9 }); A.box(0.03, 0.03, 0.33, 0.33, 38, 41, '#6e564a'); { const p = P(0.18, 0.18, 42); ctx.fillStyle = '#241a16'; poly([P(0.1, 0.1, 42), P(0.26, 0.1, 42), P(0.26, 0.26, 42), P(0.1, 0.26, 42)]); if (!SILH) chimneySmoke(p.x, p.y + 4 * s, s * 1.2, gx * 6 + gy, true); }
  const b = A.hall(0.06, 0.3, 0.6, 0.95, 0, 13, W, { rows: 3, joint: 'rgba(30,22,16,.4)' }); A.patch(b.sw, 0.55, 0.85, 0, 0.85, '#211a16');
  const g = 0.6 + 0.3 * Math.abs(Math.sin(animT * 4.3)); A.arch(b.se, 0.45, 0.9, 0, 0.85, '#1e1410', '#6a4a3c'); A.patch(b.se, 0.53, 0.82, 0.05, 0.4, 'rgba(250,120,40,' + g.toFixed(2) + ')'); A.patch(b.se, 0.6, 0.75, 0.05, 0.25, 'rgba(255,220,130,' + g.toFixed(2) + ')');
  A.shed(0.06, 0.3, 0.6, 0.95, 13, 21, 'se', '#75655c', { wall: W });
  { const p = P(0.76, 0.56, 0); ctx.fillStyle = '#6a4828'; ctx.fillRect(p.x - 2 * s, p.y - 3 * s, 4 * s, 3.4 * s); ctx.fillStyle = '#34343a'; ctx.fillRect(p.x - 3.4 * s, p.y - 5 * s, 7 * s, 2 * s); ctx.fillStyle = 'rgba(255,150,60,' + g.toFixed(2) + ')'; ctx.fillRect(p.x - 1.4 * s, p.y - 5.9 * s, 3.4 * s, 0.9 * s); }
  A.man(0.72, 0.72, 1, '#5a4a3a', 'hammer'); { const p = P(0.62, 0.14, 0); for (let i = 0; i < 4; i++) A.line({ x: p.x + i * 3 * s, y: p.y + i * 1.5 * s }, { x: p.x + i * 3 * s + s, y: p.y + i * 1.5 * s - 12 * s }, '#a4a6ac', 0.9); A.line({ x: p.x - 1 * s, y: p.y - 6 * s }, { x: p.x + 11 * s, y: p.y }, '#6a4828', 1.2); }
  for (const [u, v] of [[0.88, 0.42], [0.92, 0.5]]) { const p = P(u, v, 0); ctx.fillStyle = '#a23a2c'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 4 * s, 2.8 * s, 4 * s, 0.1, 0, 7); ctx.fill(); ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.arc(p.x, p.y - 4 * s, 1 * s, 0, 7); ctx.fill(); }   // Schilde
  { const p = P(0.88, 0.9, 0); ctx.fillStyle = '#2a2622'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 6 * s, 2.6 * s, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(p.x, p.y - 1.6 * s, 3.6 * s, 2 * s, 0, 0, 7); ctx.fill(); }   // Kohlehaufen
  return A.done(P(0.18, 0.18, 42).y);
}
// Holzfäller: Blockhütte mit steilem Schindeldach, Holzstapel und Sägebock
function drawWoodcutter(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = '#8a6238'; _groundShadow(gx, gy, baseLift, 0.4);
  A.floor(0.05, 0.05, 0.95, 0.95, '#a58c58');
  const b = A.hall(0.06, 0.06, 0.62, 0.56, 0, 11, W, { rows: 4, joint: 'rgba(36,22,10,.55)' }); A.patch(b.se, 0.35, 0.65, 0, 0.85, '#2a1c10'); A.patch(b.sw, 0.38, 0.6, 0.4, 0.8, '#2a1c10');
  for (const f of [b.sw, b.se]) for (let i = 0; i < 4; i++) { const p = lerp(f[1], f[2], (i + 0.5) / 4.4); ctx.fillStyle = '#c8a070'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.1 * s, 0, 7); ctx.fill(); }
  const top = A.gable(0.06, 0.06, 0.62, 0.56, 11, 13, 'u', '#6f7a4a', { wall: W, kind: 'plank', over: 0.08, end: 0.05 });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) { const p = P(0.12 + (i + r * 0.5) * 0.085, 0.86, 1.6 + r * 3); ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.arc(p.x, p.y, 2 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#d2ab78'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.4 * s, 0, 7); ctx.fill(); }
  { const p = P(0.8, 0.5, 0); for (const d of [-4, 4]) { A.line({ x: p.x + (d - 2) * s, y: p.y }, { x: p.x + (d + 2) * s, y: p.y - 7 * s }, '#6a4828', 1.2); A.line({ x: p.x + (d + 2) * s, y: p.y }, { x: p.x + (d - 2) * s, y: p.y - 7 * s }, '#6a4828', 1.2); } A.line({ x: p.x - 8 * s, y: p.y - 5 * s }, { x: p.x + 8 * s, y: p.y - 5 * s }, '#a87a4a', 2.8); }
  A.man(0.78, 0.68, 1, '#7a6a3a', 'hammer'); A.at(propLogs, 0.82, 0.22, s); A.at(propLogs, 0.62, 0.92, s);
  return A.done(top);
}

// ===== Wohnhäuser: Dachlandschaft =====
// Häuserzeilen: Der First läuft in Richtung der Nachbarhäuser, so wachsen Einzelhäuser zu Straßenzügen zusammen.
function houseAxis(gx, gy) {
  const H = (x, y) => inBounds(x, y) && grid[y][x].type === 'house', a = H(gx - 1, gy) || H(gx + 1, gy), b = H(gx, gy - 1) || H(gx, gy + 1);
  if (a !== b) return a ? 'u' : 'v';
  return hash01((gx >> 2) + 11, (gy >> 2) + 5) < 0.5 ? 'u' : 'v';
}
const HOUSE_WALLS = [['#b58a5c', '#a98256', '#bd9566'], ['#d8b888', '#cbae84', '#d9a47c', '#e2cfa6'], ['#dccaa6', '#e3b48a', '#d8a084', '#ead9b0'], ['#e6d8b8', '#e8bf96', '#d99c7e', '#efe6cc'], ['#f2ecd6', '#f0dcb8', '#ecd0bc']];
const HOUSE_ROOFS = ['#b15f3a', '#a4563a', '#bd6e44', '#9c5a3e'];
function houseWall(gx, gy, L) { const a = HOUSE_WALLS[L]; return a[(hash01(gx + 3, gy + 17) * a.length) | 0]; }
function houseHeight(gx, gy, L) { return [13, 24, 36, 46, 55][L] + Math.round((hash01(gx + 31, gy + 7) - 0.5) * [2, 6, 8, 8, 6][L]); }
// Dachform je Haus: 'gable' | 'flat' | 'altana' (Dachterrasse mit Aufbau) | 'shed' | 'court' (Atrium) | 'garden' (Dachgarten)
function houseRoof(gx, gy, L) { const r = hash01(gx + 57, gy + 91);
  if (L <= 0) return r < 0.4 ? 'round' : r < 0.8 ? 'gable' : 'flat';
  if (L === 1) return r < 0.5 ? 'gable' : r < 0.75 ? 'shed' : 'flat';
  if (L === 2) return r < 0.45 ? 'gable' : r < 0.75 ? 'altana' : r < 0.88 ? 'flat' : 'shed';
  if (L === 3) return r < 0.35 ? 'court' : r < 0.62 ? 'altana' : r < 0.8 ? 'gable' : 'garden';
  return r < 0.45 ? 'court' : r < 0.82 ? 'belvedere' : 'garden'; }
// Fußpunkt des Kamins auf der Dachfläche (null = Rundhütte ohne Kamin)
function houseChimney(gx, gy, baseLift, L, h, t) {
  const f = houseRoof(gx, gy, L), ax = houseAxis(gx, gy), { P } = _mk(gx, gy, baseLift);
  if (f === 'round') return null;
  if (f === 'gable') { const z = h + (L ? 11 : 13) * 0.5; return ax === 'u' ? P(t, 0.72, z) : P(0.72, t, z); }
  if (f === 'shed') return ax === 'u' ? P(t, 0.4, h + 6) : P(0.4, t, h + 6);
  return P(0.9, 0.08, h + 2);
}
// runde Strohhütte (Stufe 0)
function drawRoundHut(gx, gy, baseLift) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, W = houseWall(gx, gy, 0); _groundShadow(gx, gy, baseLift, 0.4);
  A.floor(0.08, 0.08, 0.92, 0.92, 'rgba(150,122,76,.55)'); A.drum(0.48, 0.48, 0.34, 0, 11, W); A.drumRows(0.48, 0.48, 0.34, 0, 11, 2, 'rgba(70,46,22,.3)');
  const p = A.ringPt(0.48, 0.48, 0.34, 1.1, 0); ctx.fillStyle = '#2a1e14'; ctx.fillRect(p.x - 2.6 * s, p.y - 9 * s, 5.2 * s, 9 * s); A.line({ x: p.x - 3 * s, y: p.y - 9 * s }, { x: p.x + 3 * s, y: p.y - 9 * s }, '#7a5634', 1.4);
  const t = A.cone(0.48, 0.48, 0.42, 10, 19, '#c0a058', 'thatch'); A.at(potShape, 0.9, 0.62, '#a4593d', 'jar', s, 0.8); A.at(propLogs, 0.4, 0.94, s * 0.8);
  return A.done(t.y);
}
// Dach auf den fertigen Wandkörper setzen; liefert die Oberkante
function drawHouseRoof(gx, gy, baseLift, L, h, W) {
  const A = _arch(gx, gy, baseLift), { s, P } = A, form = houseRoof(gx, gy, L), ax = houseAxis(gx, gy), R = HOUSE_ROOFS[(hash01(gx + 5, gy + 44) * HOUSE_ROOFS.length) | 0], sd = gx * 7 + gy * 5;
  const plants = (list, z) => list.forEach(([u, v, k], i) => { const p = P(u, v, z); ctx.fillStyle = '#a4593d'; ctx.fillRect(p.x - 1.5 * s, p.y - 2 * s, 3 * s, 2.2 * s); ctx.fillStyle = i % 2 ? '#4f7a34' : '#6a9444'; ctx.beginPath(); ctx.arc(p.x, p.y - 3.6 * s, (k || 2.2) * s, 0, 7); ctx.fill(); });
  const pergola = (u0, v0, u1, v1, z) => { for (const [u, v] of [[u0, v0], [u1, v0], [u0, v1], [u1, v1]]) A.post(u, v, z, z + 9, 1.1); for (let i = 0; i <= 5; i++) A.line(P(u0 - 0.03, v0 + (v1 - v0) * i / 5, z + 9), P(u1 + 0.03, v0 + (v1 - v0) * i / 5, z + 9), '#8a6238', 0.9);
    if (A.win < 0.5) for (let i = 0; i < 9; i++) { const p = P(u0 + (u1 - u0) * hash01(i, sd), v0 + (v1 - v0) * hash01(sd, i), z + 9.5); ctx.fillStyle = i % 2 ? '#5f8a3a' : '#7aa24c'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.4 * s, 1.4 * s, 0, 0, 7); ctx.fill(); } };
  if (form === 'gable') return A.gable(0, 0, 1, 1, h, L ? 11 : 13, ax, L ? R : '#b89a5a', { wall: W, kind: L ? 'tile' : 'thatch', over: 0.04, end: L ? 0 : 0.03 });
  if (form === 'shed') return A.shed(0, 0, 1, 1, h, h + 11, ax === 'u' ? 'sw' : 'se', R, { wall: W });
  if (form === 'court') return courtRoof(A, h, W, R, L);
  const top = A.flat(0, 0, 1, 1, h, L ? 3 : 2, W, L ? ['#c49a70', '#b98a66', '#cbb088'][sd % 3] : '#b59668');
  if (form === 'flat') { if (L) { if (sd % 2) pergola(0.14, 0.14, 0.56, 0.56, h); else clothLine(P(0.16, 0.3, h), P(0.8, 0.3, h), s, ['#e8e2d0', '#b8452f', '#5a7a9a'], sd); plants([[0.86, 0.2], [0.24, 0.84], [0.82, 0.82, 1.8]], h); } else A.at((x, y) => propSack(x, y - h * s, s, '#d8c08a'), 0.4, 0.4); return top; }
  if (form === 'garden') { ctx.fillStyle = '#7f9c50'; poly([P(0.1, 0.1, h), P(0.62, 0.1, h), P(0.62, 0.9, h), P(0.1, 0.9, h)]); A.snow([P(0.1, 0.1, h), P(0.62, 0.1, h), P(0.62, 0.9, h), P(0.1, 0.9, h)]); plants([[0.2, 0.18, 3.2], [0.42, 0.2, 2.6], [0.2, 0.46, 2.8], [0.24, 0.78, 3]], h); pergola(0.52, 0.16, 0.9, 0.56, h); plants([[0.52, 0.8, 2.4], [0.86, 0.84, 2.2]], h); return top - 7 * s; }
  // Aufbau (Altane/Belvedere) auf der Terrasse
  if (form === 'belvedere') { const b = A.hall(0.1, 0.1, 0.52, 0.52, h, h + 17, W, { rows: 0 }); for (const u of [0.12, 0.42, 0.72]) { A.arch(b.sw, u, u + 0.18, 0.28, 0.82, '#3a3028', '#c9a878'); A.arch(b.se, u, u + 0.18, 0.28, 0.82, '#2e2620', '#a88a60'); }
    const t = A.gable(0.1, 0.1, 0.52, 0.52, h + 17, 6, ax, R, { wall: W }); pergola(0.6, 0.12, 0.9, 0.5, h); plants([[0.2, 0.74, 2.6], [0.5, 0.82, 2.4], [0.8, 0.8, 2.6]], h); return t; }
  const u1 = ax === 'u' ? 0.54 : 0.92, v1 = ax === 'u' ? 0.92 : 0.54, b = A.hall(0.08, 0.08, u1, v1, h, h + 11, W, { rows: 0 }); A.patch(b.sw, 0.3, 0.55, 0, 0.8, '#33271c'); A.patch(b.se, 0.25, 0.42, 0.25, 0.75, '#2a2018'); A.patch(b.se, 0.62, 0.79, 0.25, 0.75, '#2a2018');
  const t = A.shed(0.08, 0.08, u1, v1, h + 11, h + 17, ax === 'u' ? 'se' : 'sw', R, { wall: W });
  if (ax === 'u') { clothLine(P(0.74, 0.86, h), P(0.74, 0.3, h), s, ['#e8e2d0', '#c89a3a', '#b8452f'], sd); plants([[0.86, 0.14]], h); } else { clothLine(P(0.2, 0.76, h), P(0.8, 0.76, h), s, ['#5a7a9a', '#e8e2d0', '#b8452f'], sd); plants([[0.12, 0.86]], h); }
  return t;
}
// Atrium: nach innen geneigte Dachflächen um einen begrünten Hof mit Becken
function courtRoof(A, h, W, R, L) {
  const { s, P } = A, k = 0.24, hi = h + 4.5, q = (d, z) => [P(d, d, z), P(1 - d, d, z), P(1 - d, 1 - d, z), P(d, 1 - d, z)], O = q(-0.02, hi), I = q(k, h + 1), F = q(k, h - 6);
  ctx.fillStyle = shade(R, -0.2); poly([P(0, 1, h), P(1, 1, h), O[2], O[3]]); ctx.fillStyle = shade(R, -0.36); poly([P(1, 1, h), P(1, 0, h), O[1], O[2]]);
  ctx.save(); ctx.beginPath(); I.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.clip();
  ctx.fillStyle = shade(W, -0.16); poly([I[0], I[1], F[1], F[0]]); ctx.fillStyle = shade(W, -0.34); poly([I[0], I[3], F[3], F[0]]); ctx.fillStyle = L >= 4 ? '#7f9c50' : '#c8b48c'; poly(F);
  for (let i = 1; i < 5; i++) { for (const [a, b] of [[F[0], F[1]], [F[0], F[3]]]) { const p = lerp(a, b, i / 5); ctx.fillStyle = '#efe7d4'; ctx.fillRect(p.x - 0.6 * s, p.y - 7 * s, 1.2 * s, 7 * s); } }
  const c = lerp(F[0], F[2], 0.5); ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 6.4 * s, 3.2 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#4d8fb0'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 4.8 * s, 2.3 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#55813a'; for (const [x, y, r] of [[-9, -1, 2.6], [9, -1, 2.6], [0, -5, 3]]) { ctx.beginPath(); ctx.arc(c.x + x * s, c.y + y * s, r * s, 0, 7); ctx.fill(); } ctx.restore();
  A.slope(I[1], I[0], O[0], O[1], shade(R, 0.1)); A.slope(I[0], I[3], O[3], O[0], shade(R, -0.02));
  A.slope(I[3], I[2], O[2], O[3], shade(R, -0.06)); A.slope(I[2], I[1], O[1], O[2], shade(R, -0.2));
  A.line(O[3], O[2], shade(R, 0.3), 1.4); A.line(O[2], O[1], shade(R, 0.1), 1.4);
  return O[0].y;
}
