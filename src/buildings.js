/* TERRA · buildings.js */

// ==========================================
// 1. GEBÄUDE LOGIK (Klassen & Datenmodell)
// ==========================================

class Building {
    constructor(id, x, y, type = 'residential') {
        this.id = id;
        this.x = x; // Gitter-Koordinate gx
        this.y = y; // Gitter-Koordinate gy
        this.type = type;
        
        // Die interne Logik-Stufe startet bei 1. 
        // Für die Zeichenfunktion (drawInsula) wird das später auf 0-3 gemappt.
        this.level = 1; 
        
        // Dynamische Status-Effekte für die grafischen Overlays
        this.statusEffects = {
            fireRisk: false,
            plagueRisk: false,
            waterShortage: false,
            unemployed: false
        };
        
        this.stats = this.initStats();
    }

    initStats() {
        const baseStats = {
            residential: {
                name: 'Insula',
                population: 10,
                maxPopulation: 10,
                taxRate: 5
            }
            // Weitere Gebäudetypen hier...
        };
        return baseStats[this.type] || baseStats['residential'];
    }

    // Erhöht das Level (maximal auf Stufe 4, was lvl 3 in drawInsula entspricht)
    upgrade() {
        if (this.level < 4) {
            this.level += 1;
            this.stats.maxPopulation = Math.floor(this.stats.maxPopulation * 1.5);
            this.stats.taxRate = Math.floor(this.stats.taxRate * 1.3);
            console.log(`${this.stats.name} auf Stufe ${this.level} verbessert.`);
        }
    }

    update(gameTime) {
        if (this.type === 'residential' && this.stats.population > 0) {
            return {
                goldGenerated: this.stats.taxRate * this.level
            };
        }
        return null;
    }

    // Schnittstelle zum Renderer
    draw(baseLift = 0) {
        if (this.type === 'residential') {
            const drawLevel = this.level - 1;
            return drawBuilding(this.x, this.y, 'house', drawLevel, baseLift, this.statusEffects);
        }
    }
}


// ==========================================
// 2. RENDERING HELFER & MATHE
// ==========================================

// ---- Gezeichnete Iso-Gebäude (Sonne oben-links) ----

function lerp(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

// Wie isoCorners, aber für ein RECHTECKIGES Mehrfeld-Bauwerk (Footprint w×h ab Anker gx,gy).
// Liefert die vier äußeren Eckpunkte des Footprints (Boden N/E/S/W und um height angehobene *t-Punkte).
function footCorners(gx, gy, w, h, baseLift, height) {
  const bl = (baseLift || 0) * cam.scale, hh = height * cam.scale;
  const N = project(gx, gy), E = project(gx + w, gy), S = project(gx + w, gy + h), W = project(gx, gy + h);
  [N, E, S, W].forEach(p => p.y -= bl);
  const Nt = { x: N.x, y: N.y - hh }, Et = { x: E.x, y: E.y - hh }, St = { x: S.x, y: S.y - hh }, Wt = { x: W.x, y: W.y - hh };
  return { N, E, S, W, Nt, Et, St, Wt,
    cx: (Nt.x + St.x) / 2, cy: (Nt.y + St.y) / 2,
    bx: (N.x + E.x + S.x + W.x) / 4, by: (N.y + E.y + S.y + W.y) / 4 };
}

function isoCorners(gx, gy, baseLift, h) {
  const bl = (baseLift || 0) * cam.scale, hh = h * cam.scale;
  const N = project(gx, gy), E = project(gx + 1, gy), S = project(gx + 1, gy + 1), W = project(gx, gy + 1);
  [N, E, S, W].forEach(p => p.y -= bl);
  const Nt = { x: N.x, y: N.y - hh }, Et = { x: E.x, y: E.y - hh }, St = { x: S.x, y: S.y - hh }, Wt = { x: W.x, y: W.y - hh };
  return {
    N, E, S, W, Nt, Et, St, Wt,
    cx: (Nt.x + St.x) / 2, cy: (Nt.y + St.y) / 2,
    bx: (N.x + E.x + S.x + W.x) / 4, by: (N.y + E.y + S.y + W.y) / 4
  };
}

// Teilfläche auf einer Wand (Fenster/Tür/Säule), in u (entlang) / v (Höhe 0..1)
function wallPatch(Pb0, Pb1, Pt0, Pt1, u0, u1, v0, v1, col) {
  const b0 = lerp(Pb0, Pb1, u0), b1 = lerp(Pb0, Pb1, u1), t0 = lerp(Pt0, Pt1, u0), t1 = lerp(Pt0, Pt1, u1);
  const A = lerp(b0, t0, v0), B = lerp(b1, t1, v0), C = lerp(b1, t1, v1), D = lerp(b0, t0, v1);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(C.x, C.y); ctx.lineTo(D.x, D.y); ctx.closePath(); ctx.fill();
}

// gewellte Linie mit gleichmäßiger Wellenlänge (sanft, nicht zackig)
function wavyLine(a, b, amp, col) {
  const len = Math.hypot(b.x - a.x, b.y - a.y); if (len < 5) return;
  const cycles = Math.max(1, Math.round(len / (14 * cam.scale)));
  const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, seg = Math.max(10, cycles * 6);
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 0.9 * cam.scale); ctx.beginPath();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, w = Math.sin(t * Math.PI * 2 * cycles) * amp;
    const x = a.x + (b.x - a.x) * t + nx * w, y = a.y + (b.y - a.y) * t + ny * w;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
}

// Dachziegel nur angedeutet: wenige sanfte Wellenlinien parallel zur Traufe
function tileFace(P0, P1, apex, color) { tiledQuad(P0, P1, apex, apex); }
// Ziegeldeckung auf einer Dachfläche: Traufe A–B, First D–C (bei Walmdach-Dreiecken C=D=Spitze)
function tiledQuad(A, B, C, D) {
  const s = cam.scale, n = Math.max(6, Math.round(Math.hypot(B.x - A.x, B.y - A.y) / (4.2 * s)));
  ctx.lineCap = 'round';
  for (let i = 1; i < n; i++) {
    const t = i / n, p = lerp(A, B, t), q = lerp(D, C, t), q2 = lerp(p, q, 0.94);
    ctx.strokeStyle = 'rgba(55,18,8,.34)'; ctx.lineWidth = Math.max(1, 0.75 * s);           // Rinne zwischen den Hohlziegeln
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q2.x, q2.y); ctx.stroke();
    const t2 = (i - 0.4) / n, p2 = lerp(A, B, t2), r2 = lerp(p2, lerp(D, C, t2), 0.94);
    ctx.strokeStyle = 'rgba(255,232,210,.20)'; ctx.lineWidth = Math.max(1, 0.6 * s);          // Licht auf dem Ziegelrücken
    ctx.beginPath(); ctx.moveTo(p2.x, p2.y); ctx.lineTo(r2.x, r2.y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(55,18,8,.20)'; ctx.lineWidth = Math.max(1, 0.6 * s);              // Ziegelreihen quer
  for (let j = 1; j < 4; j++) { const a = lerp(A, D, j / 4), b = lerp(B, C, j / 4); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(40,14,6,.42)'; ctx.lineWidth = Math.max(1, 1.2 * s);              // Traufkante
  ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
  ctx.lineCap = 'butt';
}

function hipRoof(c, color, roofH, tiled) {
  const apex = { x: (c.Nt.x + c.Et.x + c.St.x + c.Wt.x) / 4, y: (c.Nt.y + c.Et.y + c.St.y + c.Wt.y) / 4 - roofH * cam.scale };
  if (c.W && c.S && c.E) {                                                   // Wände: Traufschatten oben, Schmutz am Fuß, Eckkante
    const wh = Math.max(1, (c.W.y - c.Wt.y) / cam.scale), ev = Math.min(0.35, 3.2 / wh), fv = Math.min(0.3, 2.2 / wh);
    wallPatch(c.W, c.S, c.Wt, c.St, 0, 1, 1 - ev, 1, 'rgba(30,18,8,.22)');
    wallPatch(c.S, c.E, c.St, c.Et, 0, 1, 1 - ev, 1, 'rgba(20,12,6,.24)');
    wallPatch(c.W, c.S, c.Wt, c.St, 0, 1, 0, fv, 'rgba(40,28,14,.20)');
    wallPatch(c.S, c.E, c.St, c.Et, 0, 1, 0, fv, 'rgba(30,20,10,.22)');
    ctx.strokeStyle = 'rgba(255,248,230,.18)'; ctx.lineWidth = Math.max(1, 0.8 * cam.scale);   // Lichtkante an der Ecke
    ctx.beginPath(); ctx.moveTo(c.W.x, c.W.y); ctx.lineTo(c.Wt.x, c.Wt.y); ctx.stroke();
  }
  const cl = shade(color, 0.10), cr = shade(color, -0.22), cb = shade(color, -0.36);
  ctx.fillStyle = cb; poly([c.Nt, c.Wt, apex]); poly([c.Nt, c.Et, apex]);   // hintere Flächen
  ctx.fillStyle = cl; poly([c.Wt, c.St, apex]);                           // SW (hell)
  ctx.fillStyle = cr; poly([c.St, c.Et, apex]);                           // SE (dunkel)
  if (tiled) { tileFace(c.Wt, c.St, apex, cl); tileFace(c.St, c.Et, apex, cr); }
  else {                                                                     // Stroh/Reet: feine Halmstruktur
    ctx.lineWidth = Math.max(1, 0.6 * cam.scale);
    for (const [P0, P1, a] of [[c.Wt, c.St, .22], [c.St, c.Et, .28]]) { ctx.strokeStyle = 'rgba(70,52,22,' + a + ')';
      for (let i = 1; i < 12; i++) { const p = lerp(P0, P1, i / 12), q = lerp(p, apex, 0.88); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); } }
    ctx.strokeStyle = 'rgba(60,44,18,.45)'; ctx.lineWidth = Math.max(1, 1.2 * cam.scale);
    ctx.beginPath(); ctx.moveTo(c.Wt.x, c.Wt.y + 0.8 * cam.scale); ctx.lineTo(c.St.x, c.St.y + 0.8 * cam.scale); ctx.lineTo(c.Et.x, c.Et.y + 0.8 * cam.scale); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30,20,12,.30)'; ctx.lineWidth = Math.max(1, 1.2 * cam.scale); // First/Grat
  ctx.beginPath(); ctx.moveTo(c.Wt.x, c.Wt.y); ctx.lineTo(apex.x, apex.y); ctx.lineTo(c.St.x, c.St.y); ctx.lineTo(c.Et.x, c.Et.y); ctx.stroke();
  const win = (typeof winterAmount==='function') ? winterAmount(tickCount) : 0;   // Schnee auf dem Dach
  if (win > 0) {
    ctx.fillStyle = 'rgba(240,244,250,' + (0.82*win).toFixed(2) + ')';
    poly([c.Wt, c.St, apex]); poly([c.St, c.Et, apex]);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.5*win).toFixed(2) + ')'; ctx.lineWidth = Math.max(1, 1.4*cam.scale);
    ctx.beginPath(); ctx.moveTo(c.Wt.x, c.Wt.y); ctx.lineTo(apex.x, apex.y); ctx.lineTo(c.Et.x, c.Et.y); ctx.stroke();  // First glänzt
  }
  return apex.y;
}

// Eine Tempelsäule (senkrechter Schaft mit Kapitell, Basis, Kanneluren)
function column(base, hpx) {
  const s = cam.scale, w = 4.6 * s, ch = hpx * s, x = base.x, topY = base.y - ch;
  ctx.fillStyle = '#efe7d2'; ctx.fillRect(x - w / 2, topY, w, ch);                     // Schaft
  ctx.fillStyle = 'rgba(110,98,74,.40)'; ctx.fillRect(x + w / 2 - 1.4 * s, topY, 1.4 * s, ch); // Schattenkante
  ctx.strokeStyle = 'rgba(150,135,100,.45)'; ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * 1.4 * s, topY + 2 * s); ctx.lineTo(x + i * 1.4 * s, base.y - 2 * s); ctx.stroke(); }
  ctx.fillStyle = '#f4eddb';
  ctx.fillRect(x - w / 2 - 1.4 * s, topY - 2.6 * s, w + 2.8 * s, 2.6 * s);                         // Kapitell
  ctx.fillRect(x - w / 2 - 1.4 * s, base.y - 1.8 * s, w + 2.8 * s, 1.8 * s);                       // Basis
}

function canopyRoof(c, color, roofH) {            // flaches überstehendes Vordach (Markt)
  const k = roofH * cam.scale, f = 1.28, cc = { x: (c.Nt.x + c.Et.x + c.St.x + c.Wt.x) / 4, y: (c.Nt.y + c.Et.y + c.St.y + c.Wt.y) / 4 };
  const R = p => ({ x: cc.x + (p.x - cc.x) * f, y: cc.y + (p.y - cc.y) * f - k });
  const N = R(c.Nt), E = R(c.Et), S = R(c.St), W = R(c.Wt);
  ctx.strokeStyle = 'rgba(70,48,26,.85)'; ctx.lineWidth = Math.max(1, 1.6 * cam.scale);
  for (const [a, b] of [[c.Wt, W], [c.St, S], [c.Et, E]]) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  ctx.fillStyle = color; poly([N, E, S, W]);
  ctx.strokeStyle = 'rgba(255,250,240,.45)'; ctx.lineWidth = 1;
  for (let t = 0.25; t < 1; t += 0.25) { const a = lerp(W, N, t), b = lerp(S, E, t); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  return N.y;
}

// Farbmischung zweier Hex-Farben
function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round((pa >> 16 & 255) + ((pb >> 16 & 255) - (pa >> 16 & 255)) * t);
  const g = Math.round((pa >> 8 & 255) + ((pb >> 8 & 255) - (pa >> 8 & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

function wallBrickLines(bl, br, tl, tr, count, color, s) {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, 0.9 * s);
  for (let i = 1; i <= count; i++) { const v = i / (count + 1);
    const a = lerp(bl, tl, v), b = lerp(br, tr, v);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  // versetzte Stoßfugen zwischen den Lagen -> Quader-/Ziegelmauerwerk statt Bretter
  if (s > 0.45) {
    ctx.globalAlpha = 0.55; ctx.lineWidth = Math.max(0.8, 0.7 * s);
    for (let i = 0; i <= count; i++) { const v0 = i / (count + 1), v1 = (i + 1) / (count + 1), off = (i % 2) * 0.083;
      for (let u = 0.083 + off; u < 0.98; u += 0.166) {
        const p = lerp(lerp(bl, br, u), lerp(tl, tr, u), v0), q = lerp(lerp(bl, br, u), lerp(tl, tr, u), v1);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); } }
    ctx.globalAlpha = 1;
  }
}

function wallArch(bl, br, tl, tr, u0, u1, v0, v1, darkCol, archCol, s) {
  const P = (u, v) => { const b = lerp(bl, br, u), t = lerp(tl, tr, u); return lerp(b, t, v); };
  const vs = v0 + (v1 - v0) * 0.55;   // Kämpferlinie: bis hier senkrechte Laibung, darüber Rundbogen
  const N = 18;
  // Punkt auf der Bogenkurve (Rundung zwischen vs und v1)
  const arcPt = tt => { const u = u0 + (u1 - u0) * tt, v = vs + (v1 - vs) * Math.sin(tt * Math.PI); return P(u, v); };

  // 1) Dunkle Öffnung: senkrechte Laibung (v0..vs) + Rundbogen (vs..v1), KEINE Ziegel an den Seiten
  ctx.fillStyle = darkCol;
  ctx.beginPath();
  let p = P(u0, v0); ctx.moveTo(p.x, p.y);
  p = P(u1, v0); ctx.lineTo(p.x, p.y);
  p = P(u1, vs); ctx.lineTo(p.x, p.y);
  for (let i = 1; i <= N; i++) { p = arcPt(1 - i / N); ctx.lineTo(p.x, p.y); }   // Bogen von rechts nach links
  p = P(u0, vs); ctx.lineTo(p.x, p.y);
  ctx.closePath(); ctx.fill();

  // 2) Gleichmäßig breites Ziegelband (Archivolte) NUR über dem Rundbogen
  const bw = Math.max(2.4, 3 * s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  ctx.strokeStyle = archCol; ctx.lineWidth = bw;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { p = arcPt(i / N); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
  ctx.stroke();
  // dünne dunkle Fuge an der Bogenunterkante
  ctx.strokeStyle = shade(archCol, -0.40); ctx.lineWidth = Math.max(1, 0.8 * s);
  ctx.stroke();
  // 3) radiale Ziegelfugen (Keilsteine) quer durch das Band
  ctx.strokeStyle = shade(archCol, -0.30); ctx.lineWidth = Math.max(1, 0.7 * s);
  for (let i = 1; i < N; i += 2) {
    const a = arcPt((i - 0.6) / N), b = arcPt((i + 0.6) / N);
    let nx = -(b.y - a.y), ny = (b.x - a.x); const ln = Math.hypot(nx, ny) || 1; nx /= ln; ny /= ln;
    const c = arcPt(i / N);
    ctx.beginPath(); ctx.moveTo(c.x - nx * bw * 0.5, c.y - ny * bw * 0.5); ctx.lineTo(c.x + nx * bw * 0.5, c.y + ny * bw * 0.5); ctx.stroke();
  }
}


// ==========================================
// 3. GEBÄUDE RENDERING (Die eigentlichen Modelle)
// ==========================================

// kleiner Erntehelfer mit schwingender Sichel
function drawHarvester(x, y, s, seed) {
  ctx.fillStyle = 'rgba(28,38,18,.18)'; ctx.beginPath(); ctx.ellipse(x + 1.5 * s, y + 1 * s, 4 * s, 1.8 * s, 0, 0, 7); ctx.fill();
  const swing = Math.sin(animT * 3 + seed) * 0.9;
  ctx.fillStyle = '#9c8048'; ctx.beginPath(); ctx.ellipse(x, y - 4 * s, 2.4 * s, 4 * s, 0, 0, 7); ctx.fill();  // Tunika
  ctx.fillStyle = '#caa06a'; ctx.beginPath(); ctx.arc(x, y - 9 * s, 1.9 * s, 0, 7); ctx.fill();                 // Kopf
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1, 1.1 * s); ctx.lineCap = 'round';                     // Sichelstiel
  const hx = x + Math.cos(swing) * 6 * s, hy = y - 5 * s + Math.sin(swing) * 4 * s;
  ctx.beginPath(); ctx.moveTo(x, y - 5 * s); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = '#c9c4ba'; ctx.beginPath(); ctx.arc(hx, hy, 3 * s, swing - 0.4, swing + 1.4); ctx.stroke();  // Klinge
  ctx.lineCap = 'butt';
}

function drawGrainfield(gx, gy, baseLift) {
  const s = cam.scale;
  const c = isoCorners(gx, gy, baseLift, 0);
  const I = p => ({ x: c.bx + (p.x - c.bx) * 0.94, y: c.by + (p.y - c.by) * 0.94 });
  // Saison-Phase 0..1 (synchron über tickCount)
  const SL = (typeof SEASON_LEN !== 'undefined') ? SEASON_LEN : 80;
  const tc = (typeof tickCount !== 'undefined') ? tickCount : 64;
  const ph = ((tc % SL) + SL) % SL / SL;
  let stage, g = 1, hp = 0;                                  // stage, Wachstum 0..1, Erntefortschritt
  if (ph < 0.10) stage = 'sow';
  else if (ph < 0.82) { stage = 'grow'; g = (ph - 0.10) / 0.72; }
  else if (ph < 0.88) stage = 'ripe';
  else { stage = 'harvest'; hp = (ph - 0.88) / 0.12; }

  // Ackererde + Furchen
  ctx.fillStyle = '#7c5a32'; poly([I(c.N), I(c.E), I(c.S), I(c.W)]);
  ctx.strokeStyle = 'rgba(60,42,20,.5)'; ctx.lineWidth = 1;
  for (let t = 0.2; t < 1; t += 0.2) { const a = lerp(I(c.W), I(c.N), t), b = lerp(I(c.S), I(c.E), t); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }

  const N = 20;
  for (let i = 0; i < N; i++) {
    const u = rng2(gx * 7 + i, gy * 3), v = rng2(gx * 3, gy * 7 + i);
    const p = lerp(lerp(I(c.W), I(c.N), u), lerp(I(c.S), I(c.E), u), v);
    const sway = (Math.sin(animT * (1.1 + ENV.wind) + i) * (0.5 + 1.4 * ENV.wind) + ENV.wind) * s;
    if (stage === 'sow') {                                  // frisch gesät: Saatkörner
      ctx.fillStyle = '#caa06a'; ctx.beginPath(); ctx.arc(p.x, p.y - 0.5 * s, 0.9 * s, 0, 7); ctx.fill();
      continue;
    }
    const cut = stage === 'harvest' && (i / N) < hp;        // bereits abgeerntet?
    if (cut) {                                              // Stoppeln
      ctx.strokeStyle = '#b9962f'; ctx.lineWidth = Math.max(1, 1 * s);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 2 * s); ctx.stroke();
      continue;
    }
    const ripe = (stage === 'ripe' || stage === 'harvest');
    const gg = ripe ? 1 : g;
    const hgt = (2 + gg * 9) * s;
    const cf = ripe ? 1 : Math.max(0, (gg - 0.5) / 0.5);    // erst ab halber Reife vergolden
    const col = mixHex('#5aa83f', '#caa53e', cf);           // kräftiges Grün -> Gold
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1.1 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + sway, p.y - hgt); ctx.stroke();
    if (gg > 0.72) {                                        // Ähre erst spät
      ctx.fillStyle = '#e6c75a';
      ctx.beginPath(); ctx.ellipse(p.x + sway, p.y - hgt, 1.5 * s, 2.6 * s, 0, 0, 7); ctx.fill();
    }
  }
  if (stage === 'harvest') {                                // Arbeiter auf dem Feld
    const a = lerp(lerp(I(c.W), I(c.N), 0.35), lerp(I(c.S), I(c.E), 0.35), 0.5);
    const b = lerp(lerp(I(c.W), I(c.N), 0.7), lerp(I(c.S), I(c.E), 0.7), 0.6);
    drawHarvester(a.x, a.y, s, gx + gy);
    drawHarvester(b.x, b.y, s, gx * 2 + gy + 3);
  }
  return { cx: c.cx, topY: c.N.y - 8 * s };
}

// Römisches Mietshaus (Insula): hoher Putzbau, Fensterreihen je Stockwerk, flaches Terrakottadach
// Wohnhaus in 5 Stufen: Hütte (Stroh) -> Wohnhaus/Mietshaus (Ziegel-Walmdach) -> Villa/Palast (Atrium-Dach)
// Details: Fensterläden, Fensterbänke, Blumenkästen, Holzbalkone, Sonnensegel über Läden,
// Schmutz am Mauerfuß, Traufschatten, Putzflecken (fest je Haus, kein Flackern).
function drawInsula(gx, gy, lvl, baseLift) {
  const r = _drawInsulaCore(gx, gy, lvl, baseLift);
  try { houseLife(gx, gy, lvl, baseLift); } catch (e) {}
  return r;
}
// Leben am Wohnhaus: Herdrauch aus dem Kamin (morgens/abends und im Winter häufiger), Wäsche zwischen den Fenstern
function houseLife(gx, gy, lvl, baseLift) {
  const s = cam.scale, L = Math.max(0, Math.min(4, lvl | 0)), h = [15, 26, 37, 46, 55][L];
  const c = isoCorners(gx, gy, baseLift, h), R = (i) => rng2(gx * 17 + i * 5, gy * 29 + i * 3);
  const win = (typeof winterAmount === 'function') ? winterAmount(tickCount) : 0, d = ENV.day;
  const cook = (d > 0.22 && d < 0.36) || (d > 0.68 && d < 0.84);
  const wall = (A, B, u, v) => { const p = lerp(A, B, u); return { x: p.x, y: p.y - v * h * s }; };
  // Wäsche: Leine quer über eine Sichtwand (nicht bei Regen/Schnee, nicht nachts)
  if (L >= 1 && L <= 3 && R(4) < 0.4 && ENV.rainAmt < 0.3 && ENV.daylight > 0.4 && win < 0.3) {
    const se = R(5) < 0.5, A = se ? c.S : c.W, B = se ? c.E : c.S, v = 0.45 + R(6) * 0.25;
    const a = wall(A, B, 0.18, v), b = wall(A, B, 0.82, v);
    const out = se ? _SEN : _SWN; a.x += out.x * 2 * s; a.y += out.y * 2 * s; b.x += out.x * 2 * s; b.y += out.y * 2 * s;
    ctx.strokeStyle = 'rgba(60,40,20,.75)'; ctx.lineWidth = Math.max(0.8, 0.5 * s);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 2.5 * s, b.x, b.y); ctx.stroke();
    const cols = ['#e9e1cf', '#b8442e', '#d8c27a', '#5f7fa0', '#f2efe6'];
    for (let i = 0; i < 4; i++) { const t = (i + 0.7) / 4.6, p = lerp(a, b, t), py = p.y + Math.sin(t * Math.PI) * 2.2 * s;
      const fl = (Math.sin(animT * (2 + ENV.wind * 3) + gx + i) * 0.5 + ENV.wind) * 1.4 * s, w2 = (1.2 + R(10 + i)) * s, hh = (2.6 + R(20 + i) * 2) * s;
      ctx.fillStyle = cols[(R(30 + i) * 5) | 0];
      ctx.beginPath(); ctx.moveTo(p.x - w2, py); ctx.lineTo(p.x + w2, py); ctx.lineTo(p.x + w2 + fl, py + hh); ctx.lineTo(p.x - w2 + fl, py + hh * 0.92); ctx.closePath(); ctx.fill(); } }
  // Herdrauch
  if (R(1) < 0.55 && (win > 0.3 || cook || R(2) < 0.3)) {
    const p = lerp(c.Nt, c.Et, 0.3 + R(3) * 0.35);
    chimneySmoke(p.x, p.y - (L >= 3 ? 1 : 4) * s, s * 0.75, gx * 3 + gy, false);
  }
}
function _drawInsulaCore(gx, gy, lvl, baseLift) {
  const s = cam.scale;
  const L = Math.max(0, Math.min(4, lvl | 0));
  const floors  = [1, 2, 3, 4, 5][L];
  const h       = [15, 26, 37, 46, 55][L];
  const wallCol = ['#b58a5c', '#cbae84', '#dccaa6', '#e6d8b8', '#f2ecd6'][L];
  const roofCol = L >= 4 ? '#9c5230' : '#b15f3a';
  const c = isoCorners(gx, gy, baseLift, h);
  const R = (i) => rng2(gx * 13 + i * 7, gy * 11 + i * 3);           // feste Zufallswerte je Haus
  const SWo = { x: -0.894, y: 0.447 }, SEo = { x: 0.894, y: 0.447 };  // Außen-Normalen der Sichtwände (Bildschirm)

  // weicher Schlagschatten
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.24)'; ctx.shadowBlur = 8 * s; ctx.shadowOffsetX = 11 * s; ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();

  // Putzwände mit Verlauf (Licht oben-links)
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wallCol, 0.06)); gSW.addColorStop(1, shade(wallCol, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wallCol, -0.20)); gSE.addColorStop(1, shade(wallCol, -0.36));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);

  // Putzflecken / abgeplatzter Putz mit Ziegel darunter (fest je Haus)
  for (let i = 0; i < 5 + L; i++) {
    const sw = R(i) < 0.5, u = 0.08 + R(i + 20) * 0.8, v = 0.12 + R(i + 40) * 0.8, w = 0.05 + R(i + 60) * 0.08, hh = 0.03 + R(i + 80) * 0.05;
    const bricks = L <= 1 && R(i + 90) < 0.4;
    const col = bricks ? (sw ? 'rgba(150,80,50,.40)' : 'rgba(110,58,36,.45)') : (R(i + 95) < 0.5 ? 'rgba(80,60,30,.10)' : 'rgba(255,250,235,.10)');
    if (sw) wallPatch(c.W, c.S, c.Wt, c.St, u, u + w, v, v + hh, col); else wallPatch(c.S, c.E, c.St, c.Et, u, u + w, v, v + hh, col);
  }

  // Römische Ziegel-Ausgleichsschichten (Bänder) quer über den Putz
  wallBrickLines(c.W, c.S, c.Wt, c.St, floors * 2, 'rgba(132, 66, 44, 0.30)', s);
  wallBrickLines(c.S, c.E, c.St, c.Et, floors * 2, 'rgba(96, 46, 30, 0.38)', s);

  // Roter Sockelanstrich auf Straßenniveau (nur größere Häuser)
  if (floors >= 2) {
    const dadoTop = 0.5 / floors;
    wallPatch(c.W, c.S, c.Wt, c.St, 0, 1, 0, dadoTop, shade('#a23a2c', 0.04));
    wallPatch(c.S, c.E, c.St, c.Et, 0, 1, 0, dadoTop, shade('#a23a2c', -0.18));
    const eW = lerp(c.W, c.Wt, dadoTop), eS = lerp(c.S, c.St, dadoTop), eE = lerp(c.E, c.Et, dadoTop);
    ctx.strokeStyle = 'rgba(60,20,12,.45)'; ctx.lineWidth = Math.max(1, 1 * s);
    ctx.beginPath(); ctx.moveTo(eW.x, eW.y); ctx.lineTo(eS.x, eS.y); ctx.lineTo(eE.x, eE.y); ctx.stroke();
  }
  // Schmutz / Spritzwasser am Mauerfuß
  wallPatch(c.W, c.S, c.Wt, c.St, 0, 1, 0, 0.05 * 4 / floors / 1.6, 'rgba(40,28,14,.22)');
  wallPatch(c.S, c.E, c.St, c.Et, 0, 1, 0, 0.05 * 4 / floors / 1.6, 'rgba(30,20,10,.26)');

  // Fenster mit Läden, Fensterbank und gelegentlich Blumenkasten
  const shutSW = L >= 3 ? '#4f6a48' : '#7a5632', shutSE = L >= 3 ? '#3c5236' : '#5c3f22';
  const flowers = ['#c8423a', '#e0b23a', '#d86aa0'];
  function windowAt(sw, u0, u1, v0, v1, k) {
    const [b0, b1, t0, t1] = sw ? [c.W, c.S, c.Wt, c.St] : [c.S, c.E, c.St, c.Et];
    const du = (u1 - u0);
    wallPatch(b0, b1, t0, t1, u0, u1, v0, v1, sw ? '#2c2620' : '#221d18');                       // Öffnung
    wallPatch(b0, b1, t0, t1, u0, u1, v1 - (v1 - v0) * 0.18, v1, sw ? '#3d342b' : '#2e2620');     // Sturz-Schatten
    wallPatch(b0, b1, t0, t1, u0 - du * 0.34, u0 - du * 0.04, v0, v1, sw ? shutSW : shutSE);      // Laden links
    wallPatch(b0, b1, t0, t1, u1 + du * 0.04, u1 + du * 0.34, v0, v1, sw ? shutSW : shutSE);      // Laden rechts
    wallPatch(b0, b1, t0, t1, u0 - du * 0.08, u1 + du * 0.08, v0 - (v1 - v0) * 0.14, v0, sw ? shade(wallCol, 0.14) : shade(wallCol, -0.12)); // Fensterbank
    if (R(k) < 0.32) {                                                                              // Blumenkasten
      wallPatch(b0, b1, t0, t1, u0, u1, v0 - (v1 - v0) * 0.30, v0 - (v1 - v0) * 0.06, '#6a4a2a');
      const pc = lerp(lerp(b0, t0, v0), lerp(b1, t1, v0), (u0 + u1) / 2);
      ctx.fillStyle = '#4f7a34'; ctx.beginPath(); ctx.ellipse(pc.x, pc.y - 0.6 * s, (du * 26) * s, 1.1 * s, sw ? -0.46 : 0.46, 0, 7); ctx.fill();
      ctx.fillStyle = flowers[(R(k + 3) * 3) | 0];
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(pc.x + i * 2.2 * s * (sw ? 1 : 1), pc.y - 1 * s + i * (sw ? -1.1 : 1.1) * s, 0.75 * s, 0, 7); ctx.fill(); }
    }
  }
  // Sonnensegel über einem Ladenbogen
  const awnCols = ['#b8452f', '#c89a3a', '#5a7a9a', '#8a5a3a'];
  function awning(sw, u0, u1, v, k) {
    const [b0, b1, t0, t1] = sw ? [c.W, c.S, c.Wt, c.St] : [c.S, c.E, c.St, c.Et], o = sw ? SWo : SEo;
    const A = lerp(lerp(b0, t0, v), lerp(b1, t1, v), u0), B = lerp(lerp(b0, t0, v), lerp(b1, t1, v), u1);
    const d = 5 * s, drop = 3 * s;
    const C = { x: B.x + o.x * d, y: B.y + o.y * d + drop }, D = { x: A.x + o.x * d, y: A.y + o.y * d + drop };
    const col = awnCols[(R(k) * awnCols.length) | 0];
    ctx.fillStyle = sw ? col : shade(col, -0.22); poly([A, B, C, D]);
    ctx.fillStyle = 'rgba(255,248,230,.45)';
    for (let i = 0; i < 4; i++) { const t0_ = (i + 0.15) / 4, t1_ = (i + 0.5) / 4; poly([lerp(A, B, t0_), lerp(A, B, t1_), lerp(D, C, t1_), lerp(D, C, t0_)]); }
    ctx.fillStyle = 'rgba(20,12,6,.18)'; poly([D, C, { x: C.x, y: C.y + 1.2 * s }, { x: D.x, y: D.y + 1.2 * s }]);
  }
  // Holzbalkon (Maenianum) an einer Sichtwand auf Geschosshöhe v
  function balcony(sw, v, u0, u1) {
    const [b0, b1, t0, t1] = sw ? [c.W, c.S, c.Wt, c.St] : [c.S, c.E, c.St, c.Et], o = sw ? SWo : SEo;
    const A = lerp(lerp(b0, t0, v), lerp(b1, t1, v), u0), B = lerp(lerp(b0, t0, v), lerp(b1, t1, v), u1);
    const d = 4.2 * s, C = { x: B.x + o.x * d, y: B.y + o.y * d }, D = { x: A.x + o.x * d, y: A.y + o.y * d };
    const rh = 3.6 * s, up = p => ({ x: p.x, y: p.y - rh });
    ctx.fillStyle = 'rgba(20,12,6,.22)'; poly([A, B, { x: B.x, y: B.y + 2.5 * s }, { x: A.x, y: A.y + 2.5 * s }]);   // Schatten unter dem Balkon
    ctx.fillStyle = sw ? '#7a5634' : '#5e4128'; poly([A, B, C, D]);                                            // Boden
    ctx.fillStyle = sw ? '#5e4128' : '#4a3320'; poly([D, C, { x: C.x, y: C.y + 1.2 * s }, { x: D.x, y: D.y + 1.2 * s }]);   // Stirnbrett
    ctx.strokeStyle = sw ? '#6e4c2c' : '#52381f'; ctx.lineWidth = Math.max(1, 0.8 * s);
    for (let i = 0; i <= 8; i++) { const p = lerp(D, C, i / 8); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - rh); ctx.stroke(); }  // Geländerstäbe
    ctx.lineWidth = Math.max(1, 1.2 * s); ctx.beginPath(); ctx.moveTo(up(D).x, up(D).y); ctx.lineTo(up(C).x, up(C).y); ctx.stroke();      // Handlauf
    ctx.lineWidth = Math.max(1, 0.8 * s); ctx.beginPath(); ctx.moveTo(up(A).x, up(A).y); ctx.lineTo(up(D).x, up(D).y); ctx.moveTo(up(B).x, up(B).y); ctx.lineTo(up(C).x, up(C).y); ctx.stroke();
    if (R(sw ? 71 : 72) < 0.55) {                                                                              // Wäsche / Tuch über dem Geländer
      const p = lerp(D, C, 0.3 + R(73) * 0.3);
      ctx.fillStyle = ['#e8e2d0', '#b8452f', '#5a7a9a'][(R(74) * 3) | 0]; ctx.fillRect(p.x - 1.8 * s, p.y - rh, 3.6 * s, 2.6 * s);
    }
  }

  // Fensterreihen je Stockwerk (+ Torbögen im Erdgeschoss)
  const archDarkSW = '#241a12', archBrickSW = '#9a4e35';
  const archDarkSE = '#1c140d', archBrickSE = '#763a25';
  const arches = [];
  for (let f = 0; f < floors; f++) {
    const b0 = f / floors, bh = 1 / floors, v0 = b0 + 0.24 * bh, v1 = b0 + 0.68 * bh;
    if (f === 0) {
      const av0 = b0 + 0.02 * bh, av1 = b0 + 0.82 * bh;
      if (floors === 1) {
        wallArch(c.W, c.S, c.Wt, c.St, 0.34, 0.66, av0, av1, archDarkSW, archBrickSW, s);
        wallArch(c.S, c.E, c.St, c.Et, 0.34, 0.66, av0, av1, archDarkSE, archBrickSE, s);
      } else {
        for (const [u0, u1] of [[0.18, 0.44], [0.56, 0.82]]) {
          wallArch(c.W, c.S, c.Wt, c.St, u0, u1, av0, av1, archDarkSW, archBrickSW, s);
          wallArch(c.S, c.E, c.St, c.Et, u0, u1, av0, av1, archDarkSE, archBrickSE, s);
          arches.push([u0, u1, av1]);
        }
      }
    } else {
      const k0 = f * 10;
      for (const [u0, u1] of [[0.18, 0.30], [0.46, 0.58], [0.74, 0.86]]) windowAt(true, u0, u1, v0, v1, k0 + u0 * 10);
      for (const [u0, u1] of [[0.18, 0.30], [0.46, 0.58], [0.74, 0.86]]) windowAt(false, u0, u1, v0, v1, k0 + 5 + u0 * 10);
      const swA = lerp(c.W, c.Wt, b0), swB = lerp(c.S, c.St, b0), seB = lerp(c.E, c.Et, b0);
      ctx.strokeStyle = 'rgba(40,28,14,.18)'; ctx.lineWidth = Math.max(1, 1 * s);
      ctx.beginPath(); ctx.moveTo(swA.x, swA.y); ctx.lineTo(swB.x, swB.y); ctx.lineTo(seB.x, seB.y); ctx.stroke();
    }
  }
  // Ladensegel über den Erdgeschoss-Bögen (Mietshäuser)
  if (L >= 1 && L <= 3) arches.forEach(([u0, u1, v], i) => { if (R(30 + i) < 0.75) { awning(true, u0 - 0.02, u1 + 0.02, v + 0.02 / floors, 40 + i); awning(false, u0 - 0.02, u1 + 0.02, v + 0.02 / floors, 50 + i); } });
  // Holzbalkone am Mietshaus (Stufe 2-3) im 2. Geschoss
  if (L === 2 || L === 3) { const v = 1 / floors; balcony(true, v, 0.10, 0.90); if (R(77) < 0.6) balcony(false, v, 0.10, 0.90); }

  // senkrechte Eckkante (Tiefe) + Traufschatten unter dem Dach
  ctx.strokeStyle = 'rgba(40,25,10,.22)'; ctx.lineWidth = 1.4 * s;
  ctx.beginPath(); ctx.moveTo(c.S.x, c.S.y); ctx.lineTo(c.St.x, c.St.y); ctx.stroke();
  const eav = 0.06 * 2 / floors;
  wallPatch(c.W, c.S, c.Wt, c.St, 0, 1, 1 - eav, 1, 'rgba(30,18,8,.22)');
  wallPatch(c.S, c.E, c.St, c.Et, 0, 1, 1 - eav, 1, 'rgba(20,12,6,.26)');

  // ---- Dächer ----
  if (L === 0) {                                                   // Hütte: Strohdach
    const apexY = hipRoof({ Nt: c.Nt, Et: c.Et, St: c.St, Wt: c.Wt }, '#b89a5a', 10, false);
    const apex = { x: c.cx, y: apexY };
    ctx.strokeStyle = 'rgba(110,84,40,.45)'; ctx.lineWidth = Math.max(1, 0.7 * s);
    for (const [P0, P1] of [[c.Wt, c.St], [c.St, c.Et]]) for (let i = 1; i < 9; i++) {   // Halmstruktur
      const p = lerp(P0, P1, i / 9); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lerp(p, apex, 0.85).x, lerp(p, apex, 0.85).y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(90,66,30,.55)'; ctx.lineWidth = Math.max(1, 1.4 * s);           // Traufkante
    ctx.beginPath(); ctx.moveTo(c.Wt.x, c.Wt.y + 1 * s); ctx.lineTo(c.St.x, c.St.y + 1 * s); ctx.lineTo(c.Et.x, c.Et.y + 1 * s); ctx.stroke();
    return { cx: c.cx, topY: apexY };
  }
  if (L <= 2) {                                                    // Wohnhaus / Mietshaus: Ziegel-Walmdach
    const ov = 1.08, ctr = { x: c.cx, y: c.cy };                   // leichter Dachüberstand
    const ex = p => ({ x: ctr.x + (p.x - ctr.x) * ov, y: ctr.y + (p.y - ctr.y) * ov + 1 * s });
    const rc = { Nt: ex(c.Nt), Et: ex(c.Et), St: ex(c.St), Wt: ex(c.Wt) };
    const apexY = hipRoof(rc, roofCol, 9 + L * 2, false);
    const apex = { x: (rc.Nt.x + rc.Et.x + rc.St.x + rc.Wt.x) / 4, y: apexY };
    for (const [P0, P1, dark] of [[rc.Wt, rc.St, false], [rc.St, rc.Et, true]]) {
      ctx.strokeStyle = dark ? 'rgba(70,26,12,.38)' : 'rgba(110,40,20,.32)'; ctx.lineWidth = Math.max(1, 0.7 * s);   // Hohlziegel-Reihen (Imbrices)
      for (let i = 1; i < 11; i++) { const p = lerp(P0, P1, i / 11), q = lerp(p, apex, 0.9); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
      ctx.strokeStyle = dark ? 'rgba(255,200,170,.10)' : 'rgba(255,225,200,.22)';                                      // Ziegel-Lichtkanten
      for (let i = 1; i < 11; i++) { const p = lerp(P0, P1, (i - 0.35) / 11), q = lerp(p, apex, 0.9); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(60,20,10,.22)'; ctx.lineWidth = Math.max(1, 0.6 * s);                                        // Ziegelreihen quer
      for (let j = 1; j < 4; j++) { const a = lerp(P0, apex, j / 4), b = lerp(P1, apex, j / 4); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(40,14,6,.40)'; ctx.lineWidth = Math.max(1, 1.2 * s);                                         // Traufkante
      ctx.beginPath(); ctx.moveTo(P0.x, P0.y); ctx.lineTo(P1.x, P1.y); ctx.stroke(); }
    ctx.strokeStyle = shade(roofCol, 0.25); ctx.lineWidth = Math.max(1, 1.5 * s);             // First-/Gratziegel
    ctx.beginPath(); ctx.moveTo(rc.Wt.x, rc.Wt.y); ctx.lineTo(apex.x, apex.y); ctx.lineTo(rc.Et.x, rc.Et.y); ctx.moveTo(rc.St.x, rc.St.y); ctx.lineTo(apex.x, apex.y); ctx.stroke();
    return { cx: c.cx, topY: apexY };
  }

  // Villa / Palast: Atrium-Dach (nach innen geneigt, offener Innenhof)
  const r = isoCorners(gx, gy, baseLift, h + 4);
  ctx.fillStyle = shade(roofCol, -0.18); poly([c.Wt, c.St, r.St, r.Wt]);
  ctx.fillStyle = shade(roofCol, -0.32); poly([c.St, c.Et, r.Et, r.St]);
  const k = 0.42, ctr = { x: r.cx, y: r.cy };
  const ins = p => ({ x: p.x + (ctr.x - p.x) * k, y: p.y + (ctr.y - p.y) * k });
  const iN = ins(r.Nt), iE = ins(r.Et), iS = ins(r.St), iW = ins(r.Wt);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(iN.x, iN.y); ctx.lineTo(iE.x, iE.y); ctx.lineTo(iS.x, iS.y); ctx.lineTo(iW.x, iW.y); ctx.closePath();
  ctx.clip();
  const drop = 11 * s;
  const fN = { x: iN.x, y: iN.y + drop }, fE = { x: iE.x, y: iE.y + drop }, fS = { x: iS.x, y: iS.y + drop }, fW = { x: iW.x, y: iW.y + drop };
  ctx.fillStyle = shade(wallCol, -0.58); poly([iN, iE, iS, iW]);
  ctx.fillStyle = shade(wallCol, -0.34); poly([iN, iE, fE, fN]);
  ctx.fillStyle = shade(wallCol, -0.48); poly([iN, iW, fW, fN]);
  ctx.fillStyle = shade('#cabfa4', -0.06); poly([fN, fE, fS, fW]);
  const c2 = { x: (fN.x + fS.x) / 2, y: (fN.y + fS.y) / 2 }, bs = 0.5;
  const bi = p => ({ x: c2.x + (p.x - c2.x) * bs, y: c2.y + (p.y - c2.y) * bs });
  ctx.fillStyle = '#8f9d86'; poly([bi(fN), bi(fE), bi(fS), bi(fW)]);
  const bs2 = 0.32, bi2 = p => ({ x: c2.x + (p.x - c2.x) * bs2, y: c2.y + (p.y - c2.y) * bs2 });
  ctx.fillStyle = '#3a708c'; poly([bi2(fN), bi2(fE), bi2(fS), bi2(fW)]);
  ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.ellipse(c2.x, c2.y - 1 * s, 2.4 * s, 1.1 * s, 0, 0, 7); ctx.fill();
  ctx.restore();
  // Dachflächen: hintere (zum Betrachter geneigt) heller, vordere dunkler
  ctx.fillStyle = shade(roofCol, 0.06);  poly([r.Wt, r.Nt, iN, iW]); poly([r.Nt, r.Et, iE, iN]);
  ctx.fillStyle = shade(roofCol, -0.10); poly([r.Et, r.St, iS, iE]);
  ctx.fillStyle = shade(roofCol, 0.0);   poly([r.St, r.Wt, iW, iS]);
  ctx.strokeStyle = 'rgba(60,24,12,.28)'; ctx.lineWidth = Math.max(1, 0.6 * s);               // Hohlziegel-Reihen (zum Hof hin)
  for (const [A, B] of [[r.Nt, r.Et], [r.Et, r.St], [r.St, r.Wt], [r.Wt, r.Nt]]) for (let i = 1; i < 8; i++) {
    const p = lerp(A, B, i / 8), q = ins(p); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lerp(p, q, 0.92).x, lerp(p, q, 0.92).y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(15,10,6,.45)'; ctx.lineWidth = Math.max(1, 1.1 * s);
  ctx.beginPath(); ctx.moveTo(iW.x, iW.y); ctx.lineTo(iN.x, iN.y); ctx.lineTo(iE.x, iE.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,20,12,.25)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(r.Nt.x, r.Nt.y); ctx.lineTo(r.Et.x, r.Et.y); ctx.lineTo(r.St.x, r.St.y); ctx.lineTo(r.Wt.x, r.Wt.y); ctx.closePath(); ctx.stroke();
  const win = (typeof winterAmount === 'function') ? winterAmount(tickCount) : 0;                 // Schnee auf dem Dachrahmen
  if (win > 0) { ctx.fillStyle = 'rgba(240,244,250,' + (0.75 * win).toFixed(2) + ')'; poly([r.Wt, r.Nt, iN, iW]); poly([r.Nt, r.Et, iE, iN]); poly([r.Et, r.St, iS, iE]); poly([r.St, r.Wt, iW, iS]); }
  return { cx: c.cx, topY: r.Nt.y };
}


// ============================================================
//  HOF-LEBEN: wiederverwendbare Details für Betriebe & öffentliche Bauten
// ============================================================
const _SWN = { x: -0.894, y: 0.447 }, _SEN = { x: 0.894, y: 0.447 };          // Außen-Normalen der Sichtwände
function frontPt(c, wall, u, out) {                                            // Bodenpunkt vor einer Sichtwand (u entlang, out = Abstand nach außen in px)
  const s = cam.scale, p = wall === 'SW' ? lerp(c.W, c.S, u) : lerp(c.S, c.E, u), n = wall === 'SW' ? _SWN : _SEN;
  return { x: p.x + n.x * out * s, y: p.y + n.y * out * s };
}
function propSack(x, y, s, col) {
  ctx.fillStyle = 'rgba(20,14,8,.22)'; ctx.beginPath(); ctx.ellipse(x + 1 * s, y + 0.4 * s, 2.6 * s, 1 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y - 2 * s, 2.2 * s, 2.6 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = shade(col, -0.25); ctx.beginPath(); ctx.ellipse(x + 0.9 * s, y - 1.8 * s, 1.2 * s, 2.2 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = shade(col, -0.15); ctx.fillRect(x - 0.7 * s, y - 5.2 * s, 1.4 * s, 1 * s);
}
function propCrate(x, y, s) { miniCube(x, y, 3.2 * s, 3.2 * s, '#a27a4c', '#7e5a34', '#684828');
  ctx.strokeStyle = 'rgba(40,26,12,.5)'; ctx.lineWidth = Math.max(1, 0.5 * s); ctx.beginPath(); ctx.moveTo(x - 3.2 * s, y - 3.2 * s); ctx.lineTo(x, y - 1.6 * s); ctx.stroke(); }
function propBarrel(x, y, s, lie) {
  ctx.fillStyle = 'rgba(20,14,8,.22)'; ctx.beginPath(); ctx.ellipse(x + 1 * s, y + 0.4 * s, 2.8 * s, 1 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a28'; ctx.fillRect(x - 2.2 * s, y - 5 * s, 4.4 * s, 5 * s);
  ctx.fillStyle = '#5e3a1e'; ctx.fillRect(x + 0.4 * s, y - 5 * s, 1.8 * s, 5 * s);
  ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.ellipse(x, y - 5 * s, 2.2 * s, 0.9 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = Math.max(1, 0.6 * s);
  for (const v of [1.2, 3.6]) { ctx.beginPath(); ctx.moveTo(x - 2.2 * s, y - v * s); ctx.lineTo(x + 2.2 * s, y - v * s); ctx.stroke(); }
}
function propLogs(x, y, s) {
  for (const [dx, dy] of [[0, 0], [2.4, 1.2], [1.2, -1.8]]) {
    ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s - 1 * s, 3.4 * s, 1.1 * s, -0.46, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8a070'; ctx.beginPath(); ctx.ellipse(x + dx * s - 3 * s, y + dy * s + 0.4 * s, 0.9 * s, 1.1 * s, 0, 0, 7); ctx.fill(); }
}
function chimneySmoke(x, y, s, seed, hot) {
  ctx.fillStyle = '#7a6a58'; ctx.fillRect(x - 1.6 * s, y - 6 * s, 3.2 * s, 6 * s);
  ctx.fillStyle = '#5e5044'; ctx.fillRect(x + 0.2 * s, y - 6 * s, 1.4 * s, 6 * s);
  ctx.fillStyle = '#3a2e24'; ctx.fillRect(x - 1.8 * s, y - 6.8 * s, 3.6 * s, 1 * s);
  for (let i = 0; i < 5; i++) {                                                  // aufsteigende, wachsende, verblassende Rauchwolken
    const t = ((animT * 0.35 + i / 5 + seed * 0.13) % 1);
    const px = x + Math.sin(t * 5 + seed) * 2 * s + t * (2 + 14 * ENV.wind) * s, py = y - 8 * s - t * (26 - 12 * ENV.wind) * s, r = (1.6 + t * 3.4) * s;
    ctx.fillStyle = 'rgba(' + (hot ? '90,84,80' : '200,196,190') + ',' + (0.45 * (1 - t)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }
  if (hot) for (let i = 0; i < 3; i++) { const t = ((animT * 0.9 + i / 3 + seed) % 1);    // Funken
    ctx.fillStyle = 'rgba(255,170,60,' + (1 - t).toFixed(2) + ')'; ctx.fillRect(x + Math.sin(t * 9 + i) * 2 * s, y - 7 * s - t * 9 * s, 0.9 * s, 0.9 * s); }
}
// Arbeiter: action = 'hammer' | 'carry' | 'hoe' | 'sweep' | 'stand' (toga = Bürger im Gewand)
function drawWorker(x, y, s, seed, col, action, toga) {
  if (typeof present === 'function' && !present(_workKind, seed)) return;       // Feierabend / noch nicht da
  const ph = animT * 4 + seed, sk = ['#d8b48c', '#caa07a', '#b98a63'][seed % 3 | 0] || '#caa07a';
  ctx.fillStyle = 'rgba(20,14,8,.24)'; ctx.beginPath(); ctx.ellipse(x + 0.8 * s, y, 3.2 * s, 1.3 * s, 0, 0, 7); ctx.fill();
  const walk = action === 'carry' ? Math.sin(ph * 1.5) : 0;
  ctx.lineCap = 'round';
  if (!toga) { ctx.strokeStyle = shade(sk, -0.2); ctx.lineWidth = Math.max(1, 1.2 * s);
    ctx.beginPath(); ctx.moveTo(x, y - 5 * s); ctx.lineTo(x - 1 * s + walk * 1.2 * s, y); ctx.moveTo(x, y - 5 * s); ctx.lineTo(x + 1 * s - walk * 1.2 * s, y); ctx.stroke(); }
  const bend = action === 'hoe' ? Math.max(0, Math.sin(ph)) * 1.5 * s : 0;
  ctx.fillStyle = toga ? '#ece6d6' : col; ctx.beginPath();
  ctx.moveTo(x - 1.8 * s + bend, y - 9.5 * s + bend); ctx.lineTo(x + 1.8 * s + bend, y - 9.5 * s + bend); ctx.lineTo(x + (toga ? 2.4 : 2.1) * s, y - (toga ? 0.4 : 4) * s); ctx.lineTo(x - (toga ? 2.4 : 2.1) * s, y - (toga ? 0.4 : 4) * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.moveTo(x + 0.4 * s + bend, y - 9.5 * s + bend); ctx.lineTo(x + 1.8 * s + bend, y - 9.5 * s + bend); ctx.lineTo(x + 2.1 * s, y - (toga ? 0.4 : 4) * s); ctx.lineTo(x + 0.6 * s, y - (toga ? 0.4 : 4) * s); ctx.closePath(); ctx.fill();
  if (toga) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 0.9 * s); ctx.beginPath(); ctx.moveTo(x - 1.6 * s, y - 9 * s); ctx.lineTo(x + 2 * s, y - 3 * s); ctx.stroke(); }   // Toga-Bahn / Clavus
  const hx = x + bend, hy = y - 11.3 * s + bend;
  ctx.fillStyle = sk; ctx.beginPath(); ctx.arc(hx, hy, 1.7 * s, 0, 7); ctx.fill();
  ctx.fillStyle = ['#2e2016', '#4a3220', '#8a8278'][(seed * 7 | 0) % 3]; ctx.beginPath(); ctx.arc(hx, hy - 0.5 * s, 1.75 * s, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = sk; ctx.lineWidth = Math.max(1, 1 * s);
  if (action === 'hammer') { const a = Math.sin(ph * 2) * 0.9;                                 // Hammerschlag
    const ex = hx + 2.6 * s, ey = hy + 2 * s - a * 2.6 * s; ctx.beginPath(); ctx.moveTo(hx + 0.8 * s, hy + 2.6 * s); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#5e3e22'; ctx.lineWidth = Math.max(1, 0.8 * s); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + 1.6 * s, ey - 2.4 * s); ctx.stroke();
    ctx.fillStyle = '#5a5a60'; ctx.fillRect(ex + 0.6 * s, ey - 3.6 * s, 2.4 * s, 1.4 * s); }
  else if (action === 'carry') { ctx.beginPath(); ctx.moveTo(hx + 0.6 * s, hy + 2.6 * s); ctx.lineTo(hx + 1.8 * s, hy - 0.6 * s); ctx.stroke();
    ctx.fillStyle = '#d8c8a0'; ctx.beginPath(); ctx.ellipse(hx + 1.4 * s, hy - 1.8 * s, 2.2 * s, 1.5 * s, 0.3, 0, 7); ctx.fill(); }
  else if (action === 'hoe') { const a = Math.sin(ph); ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1, 0.8 * s);
    ctx.beginPath(); ctx.moveTo(hx + 1 * s, hy + 3 * s); ctx.lineTo(hx + 4 * s, y - 1 * s - a * 2 * s); ctx.stroke(); }
  else if (action === 'sweep') { const a = Math.sin(ph * 1.4); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = Math.max(1, 0.7 * s);
    ctx.beginPath(); ctx.moveTo(hx + 1 * s, hy + 3 * s); ctx.lineTo(x + 3 * s + a * 1.5 * s, y); ctx.stroke(); }
  else { ctx.beginPath(); ctx.moveTo(hx + 0.8 * s, hy + 2.6 * s); ctx.lineTo(hx + 1.6 * s + Math.sin(ph * 0.5) * 0.6 * s, hy + 5.6 * s); ctx.stroke(); }
  ctx.lineCap = 'butt';
}
function clothLine(a, b, s, cols, seed) {                                          // Trockenleine mit flatternden Tüchern
  for (const p of [a, b]) { ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1, 0.9 * s); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 9 * s); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(60,40,20,.7)'; ctx.lineWidth = Math.max(1, 0.5 * s); ctx.beginPath(); ctx.moveTo(a.x, a.y - 8.5 * s); ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 7 * s, b.x, b.y - 8.5 * s); ctx.stroke();
  cols.forEach((col, i) => { const t = (i + 0.6) / (cols.length + 0.4), p = lerp(a, b, t), py = p.y - 8.2 * s + Math.sin(t * Math.PI) * 1.2 * s, fl = Math.sin(animT * 3 + seed + i) * 0.8 * s;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p.x - 1.6 * s, py); ctx.lineTo(p.x + 1.6 * s, py); ctx.lineTo(p.x + 1.6 * s + fl, py + 4.6 * s); ctx.lineTo(p.x - 1.6 * s + fl, py + 4.2 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(p.x + 0.4 * s + fl * 0.5, py, 1.2 * s, 4.4 * s); });
}
function hens(c, s, seed) {
  if (typeof activity === 'function' && activity('work') < 0.3) return;            // Hühner sind nachts im Stall                                                         // pickende Hühner vor dem Hof
  for (let i = 0; i < 3; i++) { const p = frontPt(c, i % 2 ? 'SE' : 'SW', 0.25 + i * 0.25, 5 + (i % 2) * 2), peck = Math.max(0, Math.sin(animT * 5 + seed + i * 2));
    ctx.fillStyle = 'rgba(20,14,8,.2)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 1.6 * s, 0.6 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = i === 1 ? '#a8744a' : '#f0ebe0'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1.4 * s, 1.5 * s, 1.1 * s, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + 1.3 * s, p.y - 2.2 * s + peck * 1.2 * s, 0.75 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8423a'; ctx.fillRect(p.x + 1.1 * s, p.y - 3.1 * s + peck * 1.2 * s, 0.6 * s, 0.5 * s); }
}


// Innenbau (Cella) hinter einer Säulenfront: zurückgesetzte Wände mit Tür und Fensterschlitzen
function cellaWalls(b1, e2, wallCol, k) {
  const sc = cam.scale, ctr = { x: (b1.Nt.x + b1.St.x) / 2, y: (b1.Nt.y + b1.St.y) / 2 }, ctr2 = { x: (e2.Nt.x + e2.St.x) / 2, y: (e2.Nt.y + e2.St.y) / 2 };
  const I = (p, c0) => ({ x: c0.x + (p.x - c0.x) * k, y: c0.y + (p.y - c0.y) * k });
  const W = I(b1.Wt, ctr), S = I(b1.St, ctr), E = I(b1.Et, ctr), Wt = I(e2.Wt, ctr2), St = I(e2.St, ctr2), Et = I(e2.Et, ctr2);
  ctx.fillStyle = shade(wallCol, -0.10); poly([W, S, St, Wt]);
  ctx.fillStyle = shade(wallCol, -0.32); poly([S, E, Et, St]);
  wallBrickLines(W, S, Wt, St, 4, 'rgba(110,80,50,0.20)', sc);
  wallBrickLines(S, E, St, Et, 4, 'rgba(80,56,36,0.26)', sc);
  wallPatch(S, E, St, Et, 0.36, 0.64, 0, 0.62, '#2a2018');                             // Portal
  wallPatch(S, E, St, Et, 0.32, 0.68, 0.62, 0.68, shade(wallCol, -0.45));              // Sturz
  for (const u of [0.2, 0.8]) wallPatch(W, S, Wt, St, u - 0.05, u + 0.05, 0.45, 0.8, '#3a2e24');   // Fensterschlitze
  ctx.fillStyle = 'rgba(20,12,6,.25)'; poly([Wt, St, { x: St.x, y: St.y + 3 * sc }, { x: Wt.x, y: Wt.y + 3 * sc }]);   // Schatten unter dem Gebälk
  ctx.fillStyle = 'rgba(20,12,6,.30)'; poly([St, Et, { x: Et.x, y: Et.y + 3 * sc }, { x: St.x, y: St.y + 3 * sc }]);
}
function steam(x, y, s, seed) {
  for (let i = 0; i < 6; i++) { const t = ((animT * 0.25 + i / 6 + seed * 0.1) % 1);
    ctx.fillStyle = 'rgba(245,248,250,' + (0.40 * (1 - t)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x + Math.sin(t * 4 + i) * 3 * s + (i % 3 - 1) * 4 * s, y - t * 20 * s, (2 + t * 4) * s, 0, 7); ctx.fill(); }
}

// ==== HAUPT-RENDERING FUNKTION (mit Status-Effekten für Häuser) ====
// ===== Öl-Kette: Olivenhain & Ölpresse =====

// kleiner knorriger Olivenbaum: silbrig-grüne Krone, schmaler Stamm
function drawOliveTree(x,y,s,seed){
  const sway=Math.sin(animT*1.1+seed)*0.8*s;
  ctx.strokeStyle='#8a7458'; ctx.lineWidth=Math.max(1.2,1.4*s);
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+sway*0.3,y-4*s); ctx.stroke();
  ctx.fillStyle='#8fa06a'; ctx.beginPath(); ctx.ellipse(x+sway,y-6.5*s,3.6*s,2.6*s,0,0,7); ctx.fill();
  ctx.fillStyle='#a5b47e'; ctx.beginPath(); ctx.ellipse(x+sway-1.1*s,y-7.4*s,1.8*s,1.3*s,0,0,7); ctx.fill();
  ctx.fillStyle='#3a2a1e'; for(const [ox,oy] of [[-0.8,-0.3],[0.6,0.4],[0,1.1]]){
    ctx.beginPath(); ctx.arc(x+sway+ox*s,y-6.5*s+oy*s,0.5*s,0,7); ctx.fill(); }   // Oliven
}
function drawOlivegrove(gx,gy,baseLift){
  const s=cam.scale;
  const c=isoCorners(gx,gy,baseLift,0);
  const I=p=>({x:c.bx+(p.x-c.bx)*0.94,y:c.by+(p.y-c.by)*0.94});
  ctx.fillStyle='#93a664'; poly([I(c.N),I(c.E),I(c.S),I(c.W)]);
  ctx.strokeStyle='rgba(90,100,60,.35)'; ctx.lineWidth=1;
  for(let t=0.2;t<1;t+=0.2){ const a=lerp(I(c.W),I(c.N),t), b=lerp(I(c.S),I(c.E),t); ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke(); }
  const rows=[[0.28,0.32],[0.66,0.28],[0.42,0.68],[0.78,0.66]];
  for(let i=0;i<rows.length;i++){ const [u,v]=rows[i];
    const p=lerp(lerp(I(c.W),I(c.N),u),lerp(I(c.S),I(c.E),u),v);
    drawOliveTree(p.x,p.y,s,gx*3+gy*2+i); }
  return {cx:c.cx, topY:c.N.y-9*s};
}
function drawOilpress(gx,gy,baseLift){
  const s=cam.scale, wall='#c9b98a', roof='#8a6a3a';
  const c=isoCorners(gx,gy,baseLift,13);
  ctx.save(); ctx.shadowColor='rgba(25,15,5,0.22)'; ctx.shadowBlur=8*s; ctx.shadowOffsetX=11*s; ctx.shadowOffsetY=6*s;
  ctx.fillStyle='rgba(0,0,0,0.01)'; poly([c.W,c.S,c.E,c.N]); ctx.restore();
  const gSW=ctx.createLinearGradient(c.Wt.x,c.Wt.y,c.S.x,c.S.y); gSW.addColorStop(0,shade(wall,0.06)); gSW.addColorStop(1,shade(wall,-0.12));
  ctx.fillStyle=gSW; poly([c.W,c.S,c.St,c.Wt]);
  const gSE=ctx.createLinearGradient(c.St.x,c.St.y,c.E.x,c.E.y); gSE.addColorStop(0,shade(wall,-0.22)); gSE.addColorStop(1,shade(wall,-0.38));
  ctx.fillStyle=gSE; poly([c.S,c.E,c.Et,c.St]);
  wallBrickLines(c.W,c.S,c.Wt,c.St,2,'rgba(110,90,50,0.30)',s);
  wallBrickLines(c.S,c.E,c.St,c.Et,2,'rgba(85,65,35,0.36)',s);
  const topY=hipRoof(c,roof,9,true);
  // Hebelpresse im Hof: schräger Balken mit Gewichtsstein, darunter Auffangschale
  const pp=frontPt(c,'SE',0.5,9), px=pp.x+2*s, py=pp.y-3*s;   // Hebelpresse vor dem Haus
  ctx.strokeStyle='#6e4a2a'; ctx.lineWidth=Math.max(1.6,2*s); ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(px-6*s,py-9*s); ctx.lineTo(px-6*s,py+2*s); ctx.stroke();     // Ständer
  ctx.beginPath(); ctx.moveTo(px-6*s,py-6*s); ctx.lineTo(px+7*s,py-1*s); ctx.stroke();      // Hebelbalken
  ctx.lineCap='butt';
  ctx.fillStyle='#7d7166'; ctx.beginPath(); ctx.ellipse(px+7*s,py-0.5*s,2.2*s,1.6*s,0,0,7); ctx.fill();  // Gewichtsstein
  ctx.fillStyle='#5e7a86'; ctx.beginPath(); ctx.ellipse(px-2*s,py+3*s,3*s,1.7*s,0,0,7); ctx.fill();       // Auffangschale
  ctx.fillStyle='#a8842a'; ctx.beginPath(); ctx.ellipse(px-2*s,py+2.6*s,2*s,1*s,0,0,7); ctx.fill();       // Öl darin
  { const sd = gx * 3 + gy * 5; for (let i = 0; i < 3; i++) { const p = frontPt(c,'SE',0.55 + i * 0.12, 3 + (i % 2) * 2); potShape(p.x, p.y, '#a8842a', 'amph', s, 0.75); }
    const w = frontPt(c,'SW',0.35,6); drawWorker(w.x, w.y, s, sd, '#9a8a5a', 'carry'); propSack(frontPt(c,'SW',0.15,4).x, frontPt(c,'SW',0.15,4).y, s, '#6f8f3f'); }
  return {cx:c.cx, topY};
}

// ===== Vielfalt Stufe 2: Obsthain, Gemüsegarten, Viehhof =====
// Apfelbaum: runde dunkle Krone, Früchte je Jahreszeit (Winter kahl, Herbst voll behangen)
function drawFruitTree(x,y,s,seed){
  const si=seasonIndex(tickCount), sway=Math.sin(animT*1.0+seed)*0.7*s;
  ctx.fillStyle='rgba(28,38,18,.18)'; ctx.beginPath(); ctx.ellipse(x+2*s,y+1*s,4.6*s,1.8*s,0,0,7); ctx.fill();
  ctx.strokeStyle='#6e5034'; ctx.lineWidth=Math.max(1.3,1.6*s);
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+sway*0.3,y-5*s); ctx.stroke();
  if(si===3){                                                               // Winter: kahle Äste
    ctx.lineWidth=Math.max(1,0.8*s);
    for(const [dx,dy] of [[-3,-8.5],[3,-8],[0,-10]]){ ctx.beginPath(); ctx.moveTo(x+sway*0.3,y-5*s); ctx.lineTo(x+dx*s,y+dy*s); ctx.stroke(); }
    return; }
  const leaf=si===2?'#7a8a3a':'#4f7a34';
  ctx.fillStyle=leaf; ctx.beginPath(); ctx.arc(x+sway,y-8*s,4.4*s,0,7); ctx.fill();
  ctx.fillStyle=shade(leaf,0.18); ctx.beginPath(); ctx.arc(x+sway-1.4*s,y-9.2*s,2.2*s,0,7); ctx.fill();
  if(si===0){ ctx.fillStyle='#f4dbe4'; for(const [ox,oy] of [[-2,-1],[1.8,-0.4],[0.4,1.4],[-0.6,-2.6],[2.4,1.8]]){ ctx.beginPath(); ctx.arc(x+sway+ox*s,y-8*s+oy*s,0.7*s,0,7); ctx.fill(); } }   // Blüte
  else { const n=si===2?7:4; ctx.fillStyle='#d24b46';
    const pts=[[-2.2,-0.8],[1.9,-0.2],[0.3,1.6],[-0.8,-2.6],[2.6,1.8],[-2.6,1.4],[1.2,-2.4]];
    for(let i=0;i<n;i++){ const [ox,oy]=pts[i]; ctx.beginPath(); ctx.arc(x+sway+ox*s,y-8*s+oy*s,0.85*s,0,7); ctx.fill(); } }
}
function drawOrchard(gx,gy,baseLift){
  const s=cam.scale;
  const c=isoCorners(gx,gy,baseLift,0);
  const I=p=>({x:c.bx+(p.x-c.bx)*0.94,y:c.by+(p.y-c.by)*0.94});
  ctx.fillStyle='#8fae5c'; poly([I(c.N),I(c.E),I(c.S),I(c.W)]);
  const P=(u,v)=>lerp(lerp(I(c.W),I(c.N),u),lerp(I(c.S),I(c.E),u),v);
  const trees=[[0.25,0.25],[0.75,0.25],[0.25,0.72],[0.75,0.72]];
  for(let i=0;i<trees.length;i++){ const p=P(trees[i][0],trees[i][1]); drawFruitTree(p.x,p.y,s,gx*5+gy*3+i); }
  // Leiter + Erntekorb in der Mitte
  const m=P(0.52,0.5);
  ctx.strokeStyle='#8a6a42'; ctx.lineWidth=Math.max(1,0.8*s);
  ctx.beginPath(); ctx.moveTo(m.x-1.5*s,m.y); ctx.lineTo(m.x+1*s,m.y-8*s); ctx.moveTo(m.x+1.5*s,m.y); ctx.lineTo(m.x+4*s,m.y-8*s); ctx.stroke();
  for(let k=1;k<4;k++){ ctx.beginPath(); ctx.moveTo(m.x-1.5*s+k*0.62*s,m.y-k*2*s); ctx.lineTo(m.x+1.5*s+k*0.62*s,m.y-k*2*s); ctx.stroke(); }
  const fill=Math.min(1,(grid[gy]&&grid[gy][gx]&&grid[gy][gx].fruit||0)/4);
  ctx.fillStyle='#7a5e3a'; ctx.beginPath(); ctx.ellipse(m.x-4*s,m.y+2*s,2.6*s,1.6*s,0,0,7); ctx.fill();
  if(fill>0){ ctx.fillStyle='#d24b46'; ctx.beginPath(); ctx.ellipse(m.x-4*s,m.y+1.4*s,1.9*s,(0.5+fill*0.7)*s,0,0,7); ctx.fill(); }
  return {cx:c.cx, topY:c.N.y-13*s};
}
function drawVegfarm(gx,gy,baseLift){
  const s=cam.scale, si=seasonIndex(tickCount);
  const c=isoCorners(gx,gy,baseLift,0);
  const I=p=>({x:c.bx+(p.x-c.bx)*0.94,y:c.by+(p.y-c.by)*0.94});
  ctx.fillStyle='#7d5e3c'; poly([I(c.N),I(c.E),I(c.S),I(c.W)]);
  const P=(u,v)=>lerp(lerp(I(c.W),I(c.N),u),lerp(I(c.S),I(c.E),u),v);
  // Beete: abwechselnd Kohl, Möhren, Lauch
  const rows=5, kinds=['kohl','moehre','lauch','kohl','moehre'];
  for(let r=0;r<rows;r++){ const u=0.12+r*0.19;
    const a=P(u,0.06), b=P(u,0.94);
    ctx.strokeStyle='rgba(60,40,22,.45)'; ctx.lineWidth=Math.max(1,1.6*s);
    ctx.beginPath(); ctx.moveTo(a.x,a.y+1*s); ctx.lineTo(b.x,b.y+1*s); ctx.stroke();      // Furche
    if(si===3) continue;                                                                    // Winter: Beete abgeerntet
    for(let k=0.12;k<0.95;k+=0.16){ const p=lerp(a,b,k), sw=Math.sin(animT*1.3+r+k*5)*0.3*s;
      if(kinds[r]==='kohl'){ ctx.fillStyle='#5a9a3a'; ctx.beginPath(); ctx.arc(p.x+sw,p.y-1*s,1.6*s,0,7); ctx.fill();
        ctx.fillStyle='#86c25e'; ctx.beginPath(); ctx.arc(p.x+sw-0.5*s,p.y-1.4*s,0.7*s,0,7); ctx.fill(); }
      else if(kinds[r]==='moehre'){ ctx.strokeStyle='#6fae48'; ctx.lineWidth=Math.max(1,0.7*s);
        ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x-1*s+sw,p.y-2.6*s); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x+1*s+sw,p.y-2.4*s); ctx.stroke();
        ctx.fillStyle='#e07a2a'; ctx.beginPath(); ctx.arc(p.x,p.y+0.2*s,0.6*s,0,7); ctx.fill(); }
      else { ctx.strokeStyle='#7fa65a'; ctx.lineWidth=Math.max(1,1*s);
        ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x+sw,p.y-3.4*s); ctx.stroke(); } }
  }
  const g=P(0.55,0.62); drawHarvester(g.x,g.y,s*0.85,gx+gy);
  const k=P(0.8,0.85); ctx.fillStyle='#7a5e3a'; ctx.beginPath(); ctx.ellipse(k.x,k.y,2.6*s,1.6*s,0,0,7); ctx.fill();
  if((grid[gy]&&grid[gy][gx]&&grid[gy][gx].veg||0)>0){ ctx.fillStyle='#5a9a3a'; ctx.beginPath(); ctx.arc(k.x-0.6*s,k.y-0.8*s,1.2*s,0,7); ctx.fill();
    ctx.fillStyle='#e07a2a'; ctx.beginPath(); ctx.arc(k.x+1*s,k.y-0.6*s,0.8*s,0,7); ctx.fill(); }
  return {cx:c.cx, topY:c.N.y-10*s};
}
function drawCow(x,y,s,seed){
  const bob=Math.sin(animT*1.2+seed)*0.4*s, dir=(seed%2)?1:-1;
  ctx.fillStyle='rgba(28,38,18,.18)'; ctx.beginPath(); ctx.ellipse(x,y+1*s,4.2*s,1.5*s,0,0,7); ctx.fill();
  ctx.strokeStyle='#4a3a2a'; ctx.lineWidth=Math.max(1,0.9*s);
  for(const lx of [-2.2,-0.8,1,2.2]){ ctx.beginPath(); ctx.moveTo(x+lx*s,y-0.6*s); ctx.lineTo(x+lx*s,y+1.6*s); ctx.stroke(); }
  ctx.fillStyle='#ece4d4'; ctx.beginPath(); ctx.ellipse(x,y-2*s+bob,3.8*s,2.3*s,0,0,7); ctx.fill();
  ctx.fillStyle='#6a4a32'; ctx.beginPath(); ctx.ellipse(x-1*s,y-2.4*s+bob,1.4*s,1*s,0.3,0,7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x+1.8*s,y-1.6*s+bob,0.9*s,0.7*s,0,0,7); ctx.fill();
  ctx.fillStyle='#d9cfbd'; ctx.beginPath(); ctx.ellipse(x+dir*4*s,y-3.2*s+bob,1.4*s,1.1*s,0,0,7); ctx.fill();   // Kopf
  ctx.fillStyle='#e8a0a0'; ctx.beginPath(); ctx.ellipse(x+dir*4.9*s,y-2.8*s+bob,0.6*s,0.5*s,0,0,7); ctx.fill(); // Maul
}
function drawPig(x,y,s,seed){
  const bob=Math.sin(animT*2+seed)*0.3*s, dir=(seed%2)?1:-1;
  ctx.fillStyle='rgba(28,38,18,.18)'; ctx.beginPath(); ctx.ellipse(x,y+0.8*s,3*s,1.2*s,0,0,7); ctx.fill();
  ctx.fillStyle='#e3a3a0'; ctx.beginPath(); ctx.ellipse(x,y-1.2*s+bob,2.7*s,1.7*s,0,0,7); ctx.fill();
  ctx.fillStyle='#d08c88'; ctx.beginPath(); ctx.ellipse(x+dir*2.6*s,y-1.2*s+bob,0.8*s,0.7*s,0,0,7); ctx.fill();  // Rüssel
  ctx.strokeStyle='#b8706c'; ctx.lineWidth=Math.max(1,0.7*s);
  for(const lx of [-1.4,1.2]){ ctx.beginPath(); ctx.moveTo(x+lx*s,y); ctx.lineTo(x+lx*s,y+1.1*s); ctx.stroke(); }
}
function drawLivestock(gx,gy,baseLift){
  const s=cam.scale;
  const c=isoCorners(gx,gy,baseLift,0);
  const I=p=>({x:c.bx+(p.x-c.bx)*0.94,y:c.by+(p.y-c.by)*0.94});
  ctx.fillStyle='#93a25c'; poly([I(c.N),I(c.E),I(c.S),I(c.W)]);
  const P=(u,v)=>lerp(lerp(I(c.W),I(c.N),u),lerp(I(c.S),I(c.E),u),v);
  ctx.fillStyle='rgba(110,80,45,.45)'; poly([P(0.15,0.45),P(0.6,0.45),P(0.6,0.95),P(0.15,0.95)]);   // schlammiger Suhlplatz
  // Stall im hinteren Eck (kleiner Holzbau mit Strohdach)
  const sb=[P(0.62,0.05),P(0.98,0.05),P(0.98,0.4),P(0.62,0.4)], H=9*s, R=5*s;
  const up=p=>({x:p.x,y:p.y-H});
  ctx.fillStyle='#8a6a42'; poly([sb[3],sb[2],up(sb[2]),up(sb[3])]);
  ctx.fillStyle='#6e5234'; poly([sb[2],sb[1],up(sb[1]),up(sb[2])]);
  const dm=lerp(sb[3],sb[2],0.5); ctx.fillStyle='#2e2216'; poly([lerp(dm,sb[3],0.4),lerp(dm,sb[2],0.4),up(lerp(dm,sb[2],0.4)),up(lerp(dm,sb[3],0.4))]);
  const rc={x:(sb[0].x+sb[2].x)/2,y:(sb[0].y+sb[2].y)/2-H-R};
  ctx.fillStyle='#c9aa52'; poly([up(sb[3]),up(sb[2]),rc]); ctx.fillStyle='#a88a3a'; poly([up(sb[2]),up(sb[1]),rc]);
  // Futtertrog
  const tr=P(0.45,0.3); ctx.fillStyle='#6e5234'; ctx.fillRect(tr.x-3.5*s,tr.y-1.6*s,7*s,1.8*s); ctx.fillStyle='#d9bc5e'; ctx.fillRect(tr.x-3*s,tr.y-1.9*s,6*s,0.7*s);
  // Tiere (von hinten nach vorne)
  drawCow(P(0.3,0.25).x,P(0.3,0.25).y,s,gx+gy);
  drawPig(P(0.3,0.6).x,P(0.3,0.6).y,s,gx*2+1);
  drawCow(P(0.72,0.65).x,P(0.72,0.65).y,s,gx+gy+1);
  drawPig(P(0.45,0.85).x,P(0.45,0.85).y,s,gy*2);
  // Holzzaun an den vorderen Kanten
  ctx.strokeStyle='#8a6a42'; ctx.lineWidth=Math.max(1,0.9*s);
  for(const [a,b] of [[I(c.W),I(c.S)],[I(c.S),I(c.E)]]){
    for(const dy of [2,4]){ ctx.beginPath(); ctx.moveTo(a.x,a.y-dy*s); ctx.lineTo(b.x,b.y-dy*s); ctx.stroke(); }
    for(let t=0;t<=1.001;t+=0.25){ const p=lerp(a,b,t); ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x,p.y-5*s); ctx.stroke(); } }
  return {cx:c.cx, topY:Math.min(rc.y,c.N.y)-4*s};
}

// ===== Wein-Kette: Weinberg & Kelterei =====
function drawVineyard(gx,gy,baseLift){
  const s=cam.scale;
  const c=isoCorners(gx,gy,baseLift,0);
  const I=p=>({x:c.bx+(p.x-c.bx)*0.94,y:c.by+(p.y-c.by)*0.94});
  ctx.fillStyle='#8a7248'; poly([I(c.N),I(c.E),I(c.S),I(c.W)]);
  const N=5;
  for(let i=0;i<N;i++){
    const u=0.12+i*0.19;
    const a=lerp(lerp(I(c.W),I(c.N),u),lerp(I(c.S),I(c.E),u),0.08);
    const b=lerp(lerp(I(c.W),I(c.N),u),lerp(I(c.S),I(c.E),u),0.92);
    ctx.strokeStyle='#6e5432'; ctx.lineWidth=Math.max(1,0.9*s);
    ctx.beginPath(); ctx.moveTo(a.x,a.y-6*s); ctx.lineTo(b.x,b.y-6*s); ctx.stroke();          // Spanndraht
    for(let k=0.15;k<1;k+=0.28){
      const p=lerp(a,b,k), sway=Math.sin(animT*0.8+i+k*4)*0.5*s;
      ctx.strokeStyle='#8a6a3a'; ctx.lineWidth=Math.max(1,0.8*s);
      ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x,p.y-6*s); ctx.stroke();            // Pfahl
      ctx.fillStyle='#5a7a3a'; ctx.beginPath(); ctx.ellipse(p.x+sway,p.y-5*s,2.2*s,1.3*s,0,0,7); ctx.fill();  // Laub
      ctx.fillStyle='#6a3f6f'; ctx.beginPath(); ctx.arc(p.x+sway,p.y-3.4*s,0.9*s,0,7); ctx.fill();            // Traube
    }
  }
  return {cx:c.cx, topY:c.N.y-8*s};
}
function drawWinery(gx,gy,baseLift){
  const s=cam.scale, wall='#c2a888', roof='#7a2f3a';
  const c=isoCorners(gx,gy,baseLift,14);
  ctx.save(); ctx.shadowColor='rgba(25,15,5,0.22)'; ctx.shadowBlur=8*s; ctx.shadowOffsetX=11*s; ctx.shadowOffsetY=6*s;
  ctx.fillStyle='rgba(0,0,0,0.01)'; poly([c.W,c.S,c.E,c.N]); ctx.restore();
  const gSW=ctx.createLinearGradient(c.Wt.x,c.Wt.y,c.S.x,c.S.y); gSW.addColorStop(0,shade(wall,0.06)); gSW.addColorStop(1,shade(wall,-0.12));
  ctx.fillStyle=gSW; poly([c.W,c.S,c.St,c.Wt]);
  const gSE=ctx.createLinearGradient(c.St.x,c.St.y,c.E.x,c.E.y); gSE.addColorStop(0,shade(wall,-0.22)); gSE.addColorStop(1,shade(wall,-0.38));
  ctx.fillStyle=gSE; poly([c.S,c.E,c.Et,c.St]);
  wallBrickLines(c.W,c.S,c.Wt,c.St,2,'rgba(110,60,40,0.30)',s);
  wallBrickLines(c.S,c.E,c.St,c.Et,2,'rgba(85,45,30,0.36)',s);
  const topY=hipRoof(c,roof,9,true);
  { const sd = gx * 9 + gy; const p = frontPt(c,'SE',0.35,5); propBarrel(p.x, p.y, s); const q = frontPt(c,'SE',0.5,4); propBarrel(q.x, q.y, s);
    const w = frontPt(c,'SW',0.3,6); drawWorker(w.x, w.y, s, sd, '#8a4a5a', 'carry');
    const k = frontPt(c,'SW',0.62,4); ctx.fillStyle = '#7a5634'; ctx.beginPath(); ctx.ellipse(k.x, k.y - 1 * s, 3.4 * s, 1.6 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#6a3f6f'; ctx.beginPath(); ctx.ellipse(k.x, k.y - 1.6 * s, 2.6 * s, 1.1 * s, 0, 0, 7); ctx.fill(); }   // Traubenbottich
  return {cx:c.cx, topY};
}

// ===== Stoff-Kette: Schafweide & Weberei =====
function drawGrazingSheep(x,y,s,seed){
  const bob=Math.sin(animT*1.4+seed)*0.4*s;
  ctx.fillStyle='rgba(28,38,18,.16)'; ctx.beginPath(); ctx.ellipse(x,y+1*s,3.2*s,1.3*s,0,0,7); ctx.fill();
  ctx.fillStyle='#e8e2d4'; ctx.beginPath(); ctx.ellipse(x,y-1.4*s+bob,3*s,2.1*s,0,0,7); ctx.fill();
  ctx.fillStyle='#4a3a2a'; ctx.beginPath(); ctx.ellipse(x-3.1*s,y-1.6*s+bob,1.1*s,0.9*s,0,0,7); ctx.fill();
  ctx.strokeStyle='#3a2a1a'; ctx.lineWidth=Math.max(1,0.8*s);
  for(const lx of [-1.4,1.4]){ ctx.beginPath(); ctx.moveTo(x+lx*s,y+0.4*s); ctx.lineTo(x+lx*s,y+2.4*s); ctx.stroke(); }
}
function drawPasture(gx,gy,baseLift){
  const s=cam.scale;
  const c=isoCorners(gx,gy,baseLift,0);
  const I=p=>({x:c.bx+(p.x-c.bx)*0.94,y:c.by+(p.y-c.by)*0.94});
  ctx.fillStyle='#9cb066'; poly([I(c.N),I(c.E),I(c.S),I(c.W)]);
  // niedriger Weidezaun
  ctx.strokeStyle='#8a6a42'; ctx.lineWidth=Math.max(1,0.8*s);
  const pts=[I(c.W),I(c.N),I(c.E)];
  for(let i=0;i<pts.length-1;i++){ ctx.beginPath(); ctx.moveTo(pts[i].x,pts[i].y-2.2*s); ctx.lineTo(pts[i+1].x,pts[i+1].y-2.2*s); ctx.stroke(); }
  const spots=[[0.32,0.38],[0.62,0.30],[0.48,0.62]];
  for(let i=0;i<spots.length;i++){ const [u,v]=spots[i];
    const p=lerp(lerp(I(c.W),I(c.N),u),lerp(I(c.S),I(c.E),u),v);
    drawGrazingSheep(p.x,p.y,s,gx*4+gy*3+i); }
  return {cx:c.cx, topY:c.N.y-6*s};
}
function drawWeavery(gx,gy,baseLift){
  const s=cam.scale, wall='#cabc9a', roof='#5a7a3e';
  const c=isoCorners(gx,gy,baseLift,13);
  ctx.save(); ctx.shadowColor='rgba(25,15,5,0.22)'; ctx.shadowBlur=8*s; ctx.shadowOffsetX=11*s; ctx.shadowOffsetY=6*s;
  ctx.fillStyle='rgba(0,0,0,0.01)'; poly([c.W,c.S,c.E,c.N]); ctx.restore();
  const gSW=ctx.createLinearGradient(c.Wt.x,c.Wt.y,c.S.x,c.S.y); gSW.addColorStop(0,shade(wall,0.06)); gSW.addColorStop(1,shade(wall,-0.12));
  ctx.fillStyle=gSW; poly([c.W,c.S,c.St,c.Wt]);
  const gSE=ctx.createLinearGradient(c.St.x,c.St.y,c.E.x,c.E.y); gSE.addColorStop(0,shade(wall,-0.22)); gSE.addColorStop(1,shade(wall,-0.38));
  ctx.fillStyle=gSE; poly([c.S,c.E,c.Et,c.St]);
  wallBrickLines(c.W,c.S,c.Wt,c.St,2,'rgba(90,80,50,0.30)',s);
  wallBrickLines(c.S,c.E,c.St,c.Et,2,'rgba(70,60,35,0.36)',s);
  const topY=hipRoof(c,roof,8,true);
  { const sd = gx * 4 + gy * 7; clothLine(frontPt(c,'SE',0.15,6), frontPt(c,'SE',0.85,6), s, ['#7a5aa0', '#c8423a', '#e8e2d0', '#4a78b0'], sd);
    const w = frontPt(c,'SW',0.3,5); drawWorker(w.x, w.y, s, sd, '#7a5aa0', 'stand'); const b = frontPt(c,'SW',0.55,4);
    ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.ellipse(b.x, b.y - 1.6 * s, 2.8 * s, 2 * s, 0, 0, 7); ctx.fill(); }   // Wollballen
  return {cx:c.cx, topY};
}

// ===== Waffen-Kette: Eisenmine & Schmiede =====
function drawIronmine(gx,gy,baseLift){
  const s=cam.scale, rim='#8a6a4e';
  const bTop='#8a5a3f', bLeft='#6a4028', bRight='#54321f';
  const g0=isoCorners(gx,gy,baseLift,0), gr=isoCorners(gx,gy,baseLift,4);
  ctx.save(); ctx.shadowColor='rgba(25,15,5,0.18)'; ctx.shadowBlur=6*s; ctx.shadowOffsetX=8*s; ctx.shadowOffsetY=4*s;
  ctx.fillStyle='rgba(0,0,0,0.01)'; poly([g0.W,g0.S,g0.E,g0.N]); ctx.restore();
  const gSW=ctx.createLinearGradient(g0.W.x,gr.Wt.y,g0.S.x,g0.S.y); gSW.addColorStop(0,shade(rim,-0.04)); gSW.addColorStop(1,shade(rim,-0.18));
  ctx.fillStyle=gSW; poly([g0.W,g0.S,gr.St,gr.Wt]);
  const gSE=ctx.createLinearGradient(g0.S.x,gr.St.y,g0.E.x,g0.E.y); gSE.addColorStop(0,shade(rim,-0.24)); gSE.addColorStop(1,shade(rim,-0.40));
  ctx.fillStyle=gSE; poly([g0.S,g0.E,gr.Et,gr.St]);
  ctx.fillStyle=shade(rim,0.04); poly([gr.Nt,gr.Et,gr.St,gr.Wt]);
  pitDetail(gr,'#5a3a26','#7a4a30',gx*5+gy*9,true,[bTop,bLeft,bRight]);
  for(const [dx,dy] of [[-2,0],[1,1.4],[-0.5,2.6]]){ ctx.fillStyle='rgba(210,120,64,.75)'; ctx.beginPath(); ctx.ellipse(gr.cx+dx*s,gr.cy+dy*s,1.1*s,0.6*s,0.3,0,7); ctx.fill(); }   // Rost-Adern
  // Erzlore auf Schienenbohlen am Rand
  const lx=gr.Wt.x+9*s, ly=gr.Wt.y+2*s;
  ctx.strokeStyle='#4a3020'; ctx.lineWidth=Math.max(1,0.8*s); ctx.beginPath(); ctx.moveTo(lx-6*s,ly+3*s); ctx.lineTo(lx+6*s,ly-3*s); ctx.stroke();
  miniCube(lx,ly+1*s,3.4*s,2.4*s,'#6e5236','#4e3824','#3e2c1c');
  ctx.fillStyle='#7a4a30'; ctx.beginPath(); ctx.ellipse(lx,ly-1.6*s,2.4*s,1*s,0,0,7); ctx.fill();
  return {cx:gr.cx, topY:gr.Nt.y-8*s};
}
function drawSmithy(gx,gy,baseLift){
  const s=cam.scale, wall='#8d8480', roof='#5a4a44';
  const c=isoCorners(gx,gy,baseLift,13);
  ctx.save(); ctx.shadowColor='rgba(25,15,5,0.22)'; ctx.shadowBlur=8*s; ctx.shadowOffsetX=11*s; ctx.shadowOffsetY=6*s;
  ctx.fillStyle='rgba(0,0,0,0.01)'; poly([c.W,c.S,c.E,c.N]); ctx.restore();
  const gSW=ctx.createLinearGradient(c.Wt.x,c.Wt.y,c.S.x,c.S.y); gSW.addColorStop(0,shade(wall,0.05)); gSW.addColorStop(1,shade(wall,-0.12));
  ctx.fillStyle=gSW; poly([c.W,c.S,c.St,c.Wt]);
  const gSE=ctx.createLinearGradient(c.St.x,c.St.y,c.E.x,c.E.y); gSE.addColorStop(0,shade(wall,-0.24)); gSE.addColorStop(1,shade(wall,-0.38));
  ctx.fillStyle=gSE; poly([c.S,c.E,c.Et,c.St]);
  wallBrickLines(c.W,c.S,c.Wt,c.St,2,'rgba(40,30,25,0.35)',s);
  wallBrickLines(c.S,c.E,c.St,c.Et,2,'rgba(30,20,15,0.42)',s);
  // glühende Esse in der SE-Wand (wie Ofen-Maul)
  const kb=lerp(c.S,c.E,0.58), kt=lerp(c.St,c.Et,0.58);
  const kx=(kb.x+kt.x)/2, ky=(kb.y+kt.y)/2+0.5*s;
  const flick=0.55+0.30*Math.abs(Math.sin(animT*4.3+1.1));
  ctx.fillStyle='rgba(30,20,15,0.92)'; ctx.beginPath(); ctx.arc(kx,ky,2.4*s,Math.PI,0); ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(250,120,40,'+flick.toFixed(2)+')'; ctx.beginPath(); ctx.arc(kx,ky,1.6*s,Math.PI,0); ctx.closePath(); ctx.fill();
  const topY=hipRoof(c,roof,8,true);
  { const sd = gx * 6 + gy * 2; const ch = { x: c.cx + 6 * s, y: topY + 6 * s }; chimneySmoke(ch.x, ch.y, s, sd, true);
    const a = frontPt(c,'SE',0.35,6); ctx.fillStyle = '#3a3a40'; ctx.fillRect(a.x - 2.2 * s, a.y - 3.4 * s, 4.4 * s, 1.4 * s); ctx.fillStyle = '#4a4a52'; ctx.fillRect(a.x - 1 * s, a.y - 2 * s, 2 * s, 2 * s);   // Amboss
    const glow = 0.5 + 0.5 * Math.sin(animT * 6 + sd); ctx.fillStyle = 'rgba(255,150,60,' + (0.5 + 0.4 * glow).toFixed(2) + ')'; ctx.fillRect(a.x - 1.4 * s, a.y - 4 * s, 2 * s, 0.7 * s);   // glühendes Eisen
    drawWorker(a.x - 4 * s, a.y + 1 * s, s, sd, '#5a4a3a', 'hammer');
    const r = frontPt(c,'SW',0.4,3); ctx.strokeStyle = '#8a8a90'; ctx.lineWidth = Math.max(1, 0.8 * s);
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(r.x - 3 * s + i * 2 * s, r.y); ctx.lineTo(r.x - 3 * s + i * 2 * s + 0.6 * s, r.y - 7 * s); ctx.stroke(); }   // Waffenständer
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(r.x - 4 * s, r.y - 4.6 * s, 8 * s, 0.9 * s); }
  return {cx:c.cx, topY};
}

function drawBuilding(gx, gy, kind, lvl, baseLift, statusEffects) {
  if (kind === 'house') return drawInsula(gx, gy, lvl, baseLift);
  if (kind === 'forum') return drawForum(gx, gy, baseLift);
  if (kind === 'claypit') return drawClaypit(gx, gy, baseLift);
  if (kind === 'pottery') return drawPottery(gx, gy, baseLift);
  if (kind === 'workshop') return drawWorkshop(gx, gy, baseLift);
  if (kind === 'well') return drawWell(gx, gy, baseLift);
  if (kind === 'market') return drawMarket(gx, gy, baseLift);
  if (kind === 'firehouse') return drawFirehouse(gx, gy, baseLift);
  if (kind === 'engineer') return drawEngineer(gx, gy, baseLift);
  if (kind === 'grainfield') return drawGrainfield(gx, gy, baseLift);
  if (kind === 'farm') return drawFarm(gx, gy, baseLift);
  if (kind === 'mill') return drawMill(gx, gy, baseLift);
  if (kind === 'bakery') return drawBakery(gx, gy, baseLift);
  if (kind === 'fisher') return drawFisher(gx, gy, baseLift);
  if (kind === 'olivegrove') return drawOlivegrove(gx, gy, baseLift);
  if (kind === 'orchard') return drawOrchard(gx, gy, baseLift);
  if (kind === 'vegfarm') return drawVegfarm(gx, gy, baseLift);
  if (kind === 'livestock') return drawLivestock(gx, gy, baseLift);
  if (kind === 'oilpress') return drawOilpress(gx, gy, baseLift);
  if (kind === 'vineyard') return drawVineyard(gx, gy, baseLift);
  if (kind === 'winery') return drawWinery(gx, gy, baseLift);
  if (kind === 'pasture') return drawPasture(gx, gy, baseLift);
  if (kind === 'weavery') return drawWeavery(gx, gy, baseLift);
  if (kind === 'ironmine') return drawIronmine(gx, gy, baseLift);
  if (kind === 'smithy') return drawSmithy(gx, gy, baseLift);
  if (kind === 'woodcutter') return drawWoodcutter(gx, gy, baseLift);
  if (kind === 'quarry') return drawQuarry(gx, gy, baseLift, false);
  if (kind === 'marblequarry') return drawQuarry(gx, gy, baseLift, true);
  if (kind === 'warehouse') return drawWarehouse(gx, gy, baseLift);
  if (kind === 'roadblock') return drawRoadblock(gx, gy, baseLift);
  if (kind && kind.indexOf('temple_') === 0) return drawTemple(gx, gy, baseLift, kind);
  if (kind && typeof HEALTH !== 'undefined' && HEALTH[kind]) return drawHealth(gx, gy, baseLift, kind);
  if (kind && typeof EDUCATION !== 'undefined' && EDUCATION[kind]) return drawEducation(gx, gy, baseLift, kind);
  if (kind === 'garden') return drawGarden(gx, gy, baseLift);
  if (kind === 'statue') return drawStatue(gx, gy, baseLift);
  if (kind === 'horreum') return drawHorreum(gx, gy, baseLift);
  if (kind === 'ruin') return drawRuin(gx, gy, baseLift);
  if (kind === 'tradepost') return drawTradepost(gx, gy, baseLift);
  if (kind === 'aqueduct') return drawAqueduct(gx, gy, baseLift);
  if (kind === 'reservoir') return drawReservoir(gx, gy, baseLift);
  if (kind === 'fountain') return drawFountain(gx, gy, baseLift);
  if (kind === 'arch') return drawTriumphArch(gx, gy, baseLift);
  if (kind === 'column') return drawHonorColumn(gx, gy, baseLift);
  
  statusEffects = statusEffects || { fireRisk: false, plagueRisk: false, waterShortage: false, unemployed: false };
  const s = cam.scale;
  let wallColor, roofColor, h, roofH, tiled = true, windows = false;

  // Farbpaletten & Dimensionen für die Evolution
  if (kind === 'house') {
    if (lvl === 0) { wallColor = '#b5915f'; roofColor = '#6f5535'; h = 10; roofH = 7; tiled = false; }
    else if (lvl === 1) { wallColor = '#d7c69b'; roofColor = '#b1542d'; h = 16; roofH = 11; windows = true; }
    else if (lvl === 2) { wallColor = '#c9a380'; roofColor = '#a8482a'; h = 26; roofH = 14; windows = true; }
    else { wallColor = '#b54134'; roofColor = '#bd4022'; h = 34; roofH = 16; windows = true; }
  } else {
    wallColor = '#c9b48a'; roofColor = '#cf6a3c'; h = 10; roofH = 7; // Markt-Fallback
  }

  if (statusEffects.plagueRisk) wallColor = shade(wallColor, -0.18);
  const c = isoCorners(gx, gy, baseLift, h);

  // --- TRICK 1: ATMOSPHÄRISCHER SOFT-SCHATTEN (Canvas Filter) ---
  ctx.save();
  ctx.shadowColor = 'rgba(25, 15, 5, 0.25)';
  ctx.shadowBlur = 8 * s;
  ctx.shadowOffsetX = 12 * s;
  ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; // Unsichtbarer Körper wirft echten Weichzeichner-Schatten
  poly([c.W, c.S, c.E, c.N]);
  ctx.restore();

  // --- TRICK 2: GRADIENTEN STATT FLAT COLORS (Licht von oben-links) ---
  const gradSW = ctx.createLinearGradient(c.W.x, c.Wt.y, c.S.x, c.S.y);
  gradSW.addColorStop(0, shade(wallColor, 0.05));
  gradSW.addColorStop(1, shade(wallColor, -0.12));
  ctx.fillStyle = gradSW; poly([c.W, c.S, c.St, c.Wt]);

  const gradSE = ctx.createLinearGradient(c.S.x, c.St.y, c.E.x, c.E.y);
  gradSE.addColorStop(0, shade(wallColor, -0.22));
  gradSE.addColorStop(1, shade(wallColor, -0.38));
  ctx.fillStyle = gradSE; poly([c.S, c.E, c.Et, c.St]);

  // --- TRICK 3: PROZEDURALE TEXTUR (Noise Overlay) ---
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 15; i++) {
    ctx.fillRect(c.bx + (Math.random()-0.5)*30*s, c.by - (Math.random())*h*s, 1.2*s, 1.2*s);
  }
  ctx.restore();

  // --- TRICK 4: TIEFE DURCH AMBIENT OCCLUSION (Eckenschattierung) ---
  ctx.strokeStyle = 'rgba(40, 25, 10, 0.25)';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath(); ctx.moveTo(c.S.x, c.S.y); ctx.lineTo(c.St.x, c.St.y); ctx.stroke(); // Vertikale Mittelkante

  // Fenster mit leuchtenden Fensterbänken (3D-Effekt)
  if (windows) {
    const drawTier = (vBot, vTop) => {
      wallPatch(c.W, c.S, c.Wt, c.St, 0.22, 0.42, vBot, vTop, '#1e2530');
      wallPatch(c.W, c.S, c.Wt, c.St, 0.58, 0.78, vBot, vTop, '#1e2530');
      ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(lerp(c.W,c.S,0.22).x, lerp(c.W,c.St,vBot).y); ctx.lineTo(lerp(c.W,c.S,0.42).x, lerp(c.W,c.St,vBot).y); ctx.stroke();

      wallPatch(c.S, c.E, c.St, c.Et, 0.22, 0.42, vBot, vTop, '#141a21');
      wallPatch(c.S, c.E, c.St, c.Et, 0.58, 0.78, vBot, vTop, '#141a21');
    };

    drawTier(0.15, 0.42); // Erdgeschoss
    if (lvl >= 2) drawTier(0.55, 0.78); // 1. Stock
    if (lvl === 3) drawTier(0.84, 0.96); // 2. Stock
  }

  // Dach mit dimensionalen Kanten
  let topY = hipRoof(c, roofColor, roofH, tiled);

  // --- STATUS OVERLAYS ---
  if (statusEffects.fireRisk) {
    ctx.fillStyle = 'rgba(240, 100, 30, 0.35)';
    for(let i=0; i<4; i++) { ctx.beginPath(); ctx.arc(c.cx + (Math.sin(i)*4)*s, topY - (i*4)*s, (2+i)*s, 0, 7); ctx.fill(); }
  }

  // ---- DYNAMISCHE STATUS-INDIKATOREN (VISUELLES FEEDBACK OVERLAYS) ----
  
  // A. Funken/Rauch bei akuter Brandgefahr
  if (statusEffects.fireRisk && kind === 'house') {
    ctx.fillStyle = 'rgba(230, 90, 40, 0.4)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(c.cx + (i - 1) * 4 * s, topY + (i * 2) * s, (1.5 + i) * s, 0, 7); ctx.fill();
    }
  }

  // B. Fliegen/Dunstwolke bei Seuchengefahr
  if (statusEffects.plagueRisk && kind === 'house') {
    ctx.fillStyle = 'rgba(80, 110, 60, 0.25)'; // Grünlich-brauner Dunst über dem Dach
    ctx.beginPath(); ctx.arc(c.cx, topY - 5 * s, 12 * s, 0, 7); ctx.fill();
  }

  // C. Durstige Bürger-Icons / Partikel bei Wassermangel
  if (statusEffects.waterShortage && kind === 'house') {
    ctx.fillStyle = '#4fa3e3'; // Blaue "Wassertropfen"-Partikel
    ctx.beginPath(); ctx.arc(c.cx - 8 * s, topY - 12 * s, 1.5 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(c.cx - 6 * s, topY - 15 * s, 1.2 * s, 0, 7); ctx.fill();
  }

  // D. Herumsitzende Figuren bei Arbeitslosigkeit
  if (statusEffects.unemployed && kind === 'house') {
    ctx.fillStyle = '#8a7663'; // Kleine "Toga"-Punkte am Boden (Stufen/Eingang)
    ctx.beginPath(); ctx.arc(c.S.x - 3 * s, c.S.y - 1 * s, 2 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#b0a090';
    ctx.fillRect(c.S.x - 4.5 * s, c.S.y, 3 * s, 4 * s); // Körper der sitzenden Person
  }

  return { cx: c.cx, topY };
}

// Viewport-Rect wird einmal pro Frame in render() gesetzt (setViewRect), statt
// für jede einzelne Zelle ein layout-auslösendes getBoundingClientRect() zu zahlen.
let _viewRect = null;
function setViewRect(r){ _viewRect = r; }
function onScreen(gx, gy) {
  const r = _viewRect || (_viewRect = cv.parentElement.getBoundingClientRect());
  const p = project(gx, gy);
  return p.x > -80 && p.x < r.width + 80 && p.y > -120 && p.y < r.height + 80;
}


// ===== Römische Gebäude im antiken Stil =====

function drawForum(gx, gy, baseLift) {
  const s = cam.scale, marbleLight = '#efe7d4', stone = '#e7ddc6';
  const hBase = 6, colH = 20, entH = 5, roofH = 14;
  const b0 = isoCorners(gx, gy, baseLift, 0), b1 = isoCorners(gx, gy, baseLift, hBase);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.20)'; ctx.shadowBlur = 10 * s; ctx.shadowOffsetX = 14 * s; ctx.shadowOffsetY = 7 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([b0.W, b0.S, b0.E, b0.N]); ctx.restore();
  const gBaseSW = ctx.createLinearGradient(b0.W.x, b1.Wt.y, b0.S.x, b0.S.y);
  gBaseSW.addColorStop(0, shade(stone, 0.02)); gBaseSW.addColorStop(1, shade(stone, -0.12));
  ctx.fillStyle = gBaseSW; poly([b0.W, b0.S, b1.St, b1.Wt]);
  const gBaseSE = ctx.createLinearGradient(b0.S.x, b1.St.y, b0.E.x, b0.E.y);
  gBaseSE.addColorStop(0, shade(stone, -0.22)); gBaseSE.addColorStop(1, shade(stone, -0.38));
  ctx.fillStyle = gBaseSE; poly([b0.S, b0.E, b1.Et, b1.St]);
  wallBrickLines(b0.W, b0.S, b1.Wt, b1.St, 2, 'rgba(80,60,40,0.25)', s);
  wallBrickLines(b0.S, b0.E, b1.St, b1.Et, 2, 'rgba(60,40,30,0.30)', s);
  ctx.fillStyle = shade(marbleLight, -0.05); poly([b1.Nt, b1.Et, b1.St, b1.Wt]);
  cellaWalls(b1, isoCorners(gx, gy, baseLift, hBase + colH), '#d8ccb0', 0.70);                // Innenbau hinter der Säulenfront
  const us = [0.15, 0.50, 0.85];
  for (const u of us) column(lerp(b1.Wt, b1.St, u), colH);
  for (let i = us.length - 1; i >= 0; i--) column(lerp(b1.St, b1.Et, us[i]), colH);
  column(b1.St, colH);
  const e2 = isoCorners(gx, gy, baseLift, hBase + colH), e3 = isoCorners(gx, gy, baseLift, hBase + colH + entH);
  const gEntSW = ctx.createLinearGradient(e2.Wt.x, e3.Wt.y, e2.St.x, e2.St.y);
  gEntSW.addColorStop(0, marbleLight); gEntSW.addColorStop(1, shade(marbleLight, -0.10));
  ctx.fillStyle = gEntSW; poly([e2.Wt, e2.St, e3.St, e3.Wt]);
  const gEntSE = ctx.createLinearGradient(e2.St.x, e3.St.y, e2.E.x, e2.E.y);
  gEntSE.addColorStop(0, shade(marbleLight, -0.24)); gEntSE.addColorStop(1, shade(marbleLight, -0.38));
  ctx.fillStyle = gEntSE; poly([e2.St, e2.Et, e3.Et, e3.St]);
  wallBrickLines(e2.Wt, e2.St, e3.Wt, e3.St, 1, 'rgba(140,70,50,0.4)', s);
  wallBrickLines(e2.St, e2.Et, e3.St, e3.Et, 1, 'rgba(100,50,35,0.4)', s);
  const apex = { x: (e3.Nt.x + e3.Et.x + e3.St.x + e3.Wt.x) / 4, y: (e3.Nt.y + e3.Et.y + e3.St.y + e3.Wt.y) / 4 - roofH * s };
  const roofCol = '#b15f3a';
  ctx.fillStyle = shade(roofCol, -0.35); poly([e3.Nt, e3.Wt, apex]); poly([e3.Nt, e3.Et, apex]);
  ctx.fillStyle = shade(roofCol, 0.05); poly([e3.Wt, e3.St, apex]);
  ctx.fillStyle = shade(roofCol, -0.18); poly([e3.St, e3.Et, apex]);
  tileFace(e3.Wt, e3.St, apex, shade(roofCol, 0.05));
  tileFace(e3.St, e3.Et, apex, shade(roofCol, -0.18));
  const ctr = { x: (e3.St.x + e3.Et.x + apex.x) / 3, y: (e3.St.y + e3.Et.y + apex.y) / 3 };
  const I = p => ({ x: ctr.x + (p.x - ctr.x) * 0.68, y: ctr.y + (p.y - ctr.y) * 0.68 });
  ctx.fillStyle = 'rgba(40, 28, 15, 0.45)'; poly([I(e3.St), I(e3.Et), I(apex)]);
  ctx.strokeStyle = 'rgba(40,30,16,.35)'; ctx.lineWidth = Math.max(1.5, 1.8 * s);
  ctx.beginPath(); ctx.moveTo(e3.Wt.x, e3.Wt.y); ctx.lineTo(e3.St.x, e3.St.y); ctx.lineTo(e3.Et.x, e3.Et.y); ctx.stroke();
  { const sd = gx * 3 + gy * 7;                                                     // Bürger in der Toga vor dem Forum
    const a = frontPt(b0,'SW',0.35,5), b = frontPt(b0,'SW',0.5,7), c2 = frontPt(b0,'SE',0.3,6);
    drawWorker(a.x, a.y, s, sd, '#a02a2a', 'stand', true); drawWorker(b.x, b.y, s, sd + 1, '#7a5aa0', 'stand', true); drawWorker(c2.x, c2.y, s, sd + 2, '#a02a2a', 'stand', true); }
  return { cx: b0.cx, topY: apex.y };
}

// Tempel eines Hauptgottes — Dachfarbe & Akzent kommen aus GODS[kind]
function drawTemple(gx, gy, baseLift, kind) {
  const g = (typeof GODS !== 'undefined' && GODS[kind]) ? GODS[kind] : { roof: '#b15f3a', accent: '#efe7d4', god: '?' };
  const s = cam.scale, marble = '#efe7d4', stone = '#e3d8bf', roof = g.roof, accent = g.accent;
  const hPod = 7, colH = 22, entH = 5, roofH = 15;

  // ---- Sockel-Schatten ----
  const b0 = isoCorners(gx, gy, baseLift, 0), b1 = isoCorners(gx, gy, baseLift, hPod);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 11 * s; ctx.shadowOffsetX = 15 * s; ctx.shadowOffsetY = 8 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([b0.W, b0.S, b0.E, b0.N]); ctx.restore();

  // ---- Podium (zwei Frontflächen) ----
  const gSW = ctx.createLinearGradient(b0.W.x, b1.Wt.y, b0.S.x, b0.S.y);
  gSW.addColorStop(0, shade(stone, 0.04)); gSW.addColorStop(1, shade(stone, -0.14));
  ctx.fillStyle = gSW; poly([b0.W, b0.S, b1.St, b1.Wt]);
  const gSE = ctx.createLinearGradient(b0.S.x, b1.St.y, b0.E.x, b0.E.y);
  gSE.addColorStop(0, shade(stone, -0.22)); gSE.addColorStop(1, shade(stone, -0.40));
  ctx.fillStyle = gSE; poly([b0.S, b0.E, b1.Et, b1.St]);
  wallBrickLines(b0.W, b0.S, b1.Wt, b1.St, 2, 'rgba(80,60,40,0.22)', s);
  wallBrickLines(b0.S, b0.E, b1.St, b1.Et, 2, 'rgba(60,40,30,0.28)', s);

  // ---- angedeutete Freitreppe an der vorderen (S-)Ecke ----
  ctx.strokeStyle = 'rgba(255,250,238,0.5)'; ctx.lineWidth = Math.max(1, 1 * s);
  for (let i = 1; i <= 3; i++) {
    const v = i / 4, a = lerp(b0.S, b1.St, v);
    const wl = lerp(a, lerp(b0.W, b1.Wt, v), 0.16), el = lerp(a, lerp(b0.E, b1.Et, v), 0.16);
    ctx.beginPath(); ctx.moveTo(wl.x, wl.y); ctx.lineTo(a.x, a.y); ctx.lineTo(el.x, el.y); ctx.stroke();
  }

  // ---- Plattform-Oberseite + Kolonnade ringsum (sichtbare Front) ----
  ctx.fillStyle = shade(marble, -0.04); poly([b1.Nt, b1.Et, b1.St, b1.Wt]);
  cellaWalls(b1, isoCorners(gx, gy, baseLift, hPod + colH), '#e6dcc4', 0.70);                // Innenbau hinter der Säulenfront
  const us = [0.14, 0.38, 0.62, 0.86];
  for (const u of us) column(lerp(b1.Wt, b1.St, u), colH);
  for (let i = us.length - 1; i >= 0; i--) column(lerp(b1.St, b1.Et, us[i]), colH);
  column(b1.St, colH);

  // ---- Gebälk / Architrav ----
  const e2 = isoCorners(gx, gy, baseLift, hPod + colH), e3 = isoCorners(gx, gy, baseLift, hPod + colH + entH);
  const eSW = ctx.createLinearGradient(e2.Wt.x, e3.Wt.y, e2.St.x, e2.St.y);
  eSW.addColorStop(0, marble); eSW.addColorStop(1, shade(marble, -0.10));
  ctx.fillStyle = eSW; poly([e2.Wt, e2.St, e3.St, e3.Wt]);
  const eSE = ctx.createLinearGradient(e2.St.x, e3.St.y, e2.Et.x, e2.Et.y);
  eSE.addColorStop(0, shade(marble, -0.22)); eSE.addColorStop(1, shade(marble, -0.36));
  ctx.fillStyle = eSE; poly([e2.St, e2.Et, e3.Et, e3.St]);
  wallBrickLines(e2.Wt, e2.St, e3.Wt, e3.St, 1, 'rgba(120,100,70,0.35)', s);   // Triglyphen-Andeutung
  wallBrickLines(e2.St, e2.Et, e3.St, e3.Et, 1, 'rgba(90,72,50,0.40)', s);

  // ---- Satteldach mit First: echtes dreieckiges Pediment an der Front ----
  const rH = roofH * s;
  const stroke2 = (a,b,col,w)=>{ ctx.strokeStyle=col; ctx.lineWidth=Math.max(1,(w||1)*s);
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); };
  // First über der Mitte der Front- (St–Et) und Rückkante (Nt–Wt)
  const ridgeF = { x:(e3.St.x+e3.Et.x)/2, y:(e3.St.y+e3.Et.y)/2 - rH };   // vorne = Giebelspitze
  const ridgeB = { x:(e3.Nt.x+e3.Wt.x)/2, y:(e3.Nt.y+e3.Wt.y)/2 - rH };   // hinten

  // hinteres Giebeldreieck (meist verdeckt)
  ctx.fillStyle = shade(roof, -0.42); poly([e3.Nt, e3.Wt, ridgeB]);

  // rechte Dachfläche (NE, abgewandt -> dunkler)
  const gR = ctx.createLinearGradient(ridgeF.x, ridgeF.y, e3.Et.x, e3.Et.y);
  gR.addColorStop(0, shade(roof, -0.10)); gR.addColorStop(1, shade(roof, -0.30));
  ctx.fillStyle = gR; poly([ridgeF, e3.Et, e3.Nt, ridgeB]);
  tiledQuad(e3.Et, e3.Nt, ridgeB, ridgeF);                                   // Ziegeldeckung (abgewandte Seite)

  // linke Dachfläche (SW, zugewandt -> heller) = sichtbare Längsseite
  const gL = ctx.createLinearGradient(ridgeF.x, ridgeF.y, e3.St.x, e3.St.y);
  gL.addColorStop(0, shade(roof, 0.12)); gL.addColorStop(1, shade(roof, -0.04));
  ctx.fillStyle = gL; poly([ridgeF, e3.St, e3.Wt, ridgeB]);
  tiledQuad(e3.St, e3.Wt, ridgeB, ridgeF);                                   // Ziegeldeckung (zugewandte Seite)

  stroke2(ridgeF, ridgeB, 'rgba(30,20,10,0.38)', 2);   // First betonen

  // ---- vorderes Pediment (Giebelfeld) in der GÖTTERFARBE ----
  const gP = ctx.createLinearGradient(ridgeF.x, ridgeF.y, (e3.St.x+e3.Et.x)/2, (e3.St.y+e3.Et.y)/2);
  gP.addColorStop(0, shade(roof, 0.08)); gP.addColorStop(1, shade(roof, -0.14));
  ctx.fillStyle = gP; poly([e3.St, e3.Et, ridgeF]);
  // Tympanon (vertieftes Giebelfeld als Schatten)
  const pcen = { x:(e3.St.x+e3.Et.x+ridgeF.x)/3, y:(e3.St.y+e3.Et.y+ridgeF.y)/3 };
  const inset = p => ({ x: pcen.x + (p.x-pcen.x)*0.62, y: pcen.y + (p.y-pcen.y)*0.62 });
  ctx.fillStyle = 'rgba(35,25,14,0.42)'; poly([inset(e3.St), inset(e3.Et), inset(ridgeF)]);
  // Schräggesims (Geison) entlang der Giebelschenkel
  stroke2(e3.St, ridgeF, shade(roof, 0.20), 1.2); stroke2(e3.Et, ridgeF, shade(roof, 0.20), 1.2);
  stroke2(e3.St, e3.Et, shade(roof, -0.26), 1.2);   // Horizontalgesims (Traufe)

  // ---- Akrotere: Marmorstatuen auf Giebelspitze (Gottheit) und Traufecken (Victorien) ----
  marbleFigure(ridgeF.x, ridgeF.y + 0.5 * s, s * 0.95, 'god', gx + gy);
  marbleFigure(e3.St.x, e3.St.y + 0.3 * s, s * 0.7, 'nikeL', gx);
  marbleFigure(e3.Et.x, e3.Et.y + 0.3 * s, s * 0.7, 'nikeR', gy);

  // ---- Weihinschrift auf dem Gebälk (Marmortafel) ----
  const mb = lerp(e2.St, e2.Et, 0.5), mt = lerp(e3.St, e3.Et, 0.5);
  inscriptionPlaque(e2.St, e2.Et, e3.St, e3.Et, s);

  { const p = frontPt(b0,'SE',0.3,6); drawWorker(p.x, p.y, s, gx + gy, accent, 'stand', true);                 // Priester
    const a = frontPt(b0,'SE',0.55,5); ctx.fillStyle = '#d8ccb0'; ctx.fillRect(a.x - 2 * s, a.y - 4 * s, 4 * s, 4 * s);              // Opferaltar
    ctx.fillStyle = 'rgba(255,170,60,' + (0.6 + 0.3 * Math.sin(animT * 7 + gx)).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(a.x, a.y - 4.8 * s, 1.4 * s, 1.8 * s, 0, 0, 7); ctx.fill();
    steam(a.x, a.y - 6 * s, s * 0.5, gx); }
  return { cx: b0.cx, topY: ridgeF.y };
}

// Gesundheits-/Hygiene-Einrichtung — Dachfarbe & Akzent kommen aus HEALTH[kind].
// Gemauerter Sockel, offene Säulenfront und farbiges Walmdach mit Emblem-Scheibe
// (Therme = türkis, Arzt = rot, Barbier = violett).
function drawHealth(gx, gy, baseLift, kind) {
  const g = (typeof HEALTH !== 'undefined' && HEALTH[kind]) ? HEALTH[kind] : { roof: '#7a8aa0', accent: '#e6ecf2' };
  const s = cam.scale, marble = '#efe7d4', stone = '#e3d8bf', roof = g.roof, accent = g.accent;
  const hBase = 6, colH = 16, entH = 4, roofH = 11;

  // ---- Sockel-Schatten ----
  const b0 = isoCorners(gx, gy, baseLift, 0), b1 = isoCorners(gx, gy, baseLift, hBase);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.20)'; ctx.shadowBlur = 10 * s; ctx.shadowOffsetX = 13 * s; ctx.shadowOffsetY = 7 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([b0.W, b0.S, b0.E, b0.N]); ctx.restore();

  // ---- gemauerter Sockel (zwei Frontflächen) ----
  const gSW = ctx.createLinearGradient(b0.W.x, b1.Wt.y, b0.S.x, b0.S.y);
  gSW.addColorStop(0, shade(stone, 0.03)); gSW.addColorStop(1, shade(stone, -0.13));
  ctx.fillStyle = gSW; poly([b0.W, b0.S, b1.St, b1.Wt]);
  const gSE = ctx.createLinearGradient(b0.S.x, b1.St.y, b0.E.x, b0.E.y);
  gSE.addColorStop(0, shade(stone, -0.22)); gSE.addColorStop(1, shade(stone, -0.39));
  ctx.fillStyle = gSE; poly([b0.S, b0.E, b1.Et, b1.St]);
  wallBrickLines(b0.W, b0.S, b1.Wt, b1.St, 2, 'rgba(80,60,40,0.22)', s);
  wallBrickLines(b0.S, b0.E, b1.St, b1.Et, 2, 'rgba(60,40,30,0.28)', s);

  // ---- Plattform-Oberseite + kleine Kolonnade an der Front ----
  ctx.fillStyle = shade(marble, -0.04); poly([b1.Nt, b1.Et, b1.St, b1.Wt]);
  cellaWalls(b1, isoCorners(gx, gy, baseLift, hBase + colH), '#e2d6bc', 0.70);                // Innenbau hinter der Säulenfront
  const us = [0.18, 0.5, 0.82];
  for (const u of us) column(lerp(b1.Wt, b1.St, u), colH);
  for (let i = us.length - 1; i >= 0; i--) column(lerp(b1.St, b1.Et, us[i]), colH);
  column(b1.St, colH);

  // ---- Gebälk ----
  const e2 = isoCorners(gx, gy, baseLift, hBase + colH), e3 = isoCorners(gx, gy, baseLift, hBase + colH + entH);
  const eSW = ctx.createLinearGradient(e2.Wt.x, e3.Wt.y, e2.St.x, e2.St.y);
  eSW.addColorStop(0, marble); eSW.addColorStop(1, shade(marble, -0.10));
  ctx.fillStyle = eSW; poly([e2.Wt, e2.St, e3.St, e3.Wt]);
  const eSE = ctx.createLinearGradient(e2.St.x, e3.St.y, e2.Et.x, e2.Et.y);
  eSE.addColorStop(0, shade(marble, -0.22)); eSE.addColorStop(1, shade(marble, -0.36));
  ctx.fillStyle = eSE; poly([e2.St, e2.Et, e3.Et, e3.St]);

  // ---- farbiges Walmdach (Dachfarbe der Einrichtung) ----
  const apex = { x: (e3.Nt.x + e3.Et.x + e3.St.x + e3.Wt.x) / 4, y: (e3.Nt.y + e3.Et.y + e3.St.y + e3.Wt.y) / 4 - roofH * s };
  ctx.fillStyle = shade(roof, -0.34); poly([e3.Nt, e3.Wt, apex]); poly([e3.Nt, e3.Et, apex]);
  ctx.fillStyle = shade(roof, 0.08);  poly([e3.Wt, e3.St, apex]);
  ctx.fillStyle = shade(roof, -0.16); poly([e3.St, e3.Et, apex]);
  tileFace(e3.Wt, e3.St, apex, shade(roof, 0.08));
  tileFace(e3.St, e3.Et, apex, shade(roof, -0.16));
  ctx.strokeStyle = 'rgba(30,20,10,0.32)'; ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.beginPath(); ctx.moveTo(e3.Wt.x, e3.Wt.y); ctx.lineTo(e3.St.x, e3.St.y); ctx.lineTo(e3.Et.x, e3.Et.y); ctx.stroke();

  // ---- Emblem-Scheibe in Akzentfarbe (mittig auf dem Gebälk) ----
  const mb = lerp(e2.St, e2.Et, 0.5), mt = lerp(e3.St, e3.Et, 0.5);
  const mx = (mb.x + mt.x) / 2, my = (mb.y + mt.y) / 2;
  inscriptionPlaque(e2.St, e2.Et, e3.St, e3.Et, s);

  { const sd = gx * 5 + gy * 3;
    if (kind === 'bathhouse') { steam(apex.x - 4 * s, apex.y + 4 * s, s, sd); const w = frontPt(b0,'SW',0.4,6); drawWorker(w.x, w.y, s, sd, '#bfe4ef', 'stand', true);
      const p = frontPt(b0,'SE',0.5,7); ctx.fillStyle = '#9a8a70'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1 * s, 4 * s, 1.8 * s, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#4f93b0'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1.5 * s, 3.2 * s, 1.3 * s, 0, 0, 7); ctx.fill(); }      // Becken vor der Therme
    else if (kind === 'doctor') { for (let i = 0; i < 3; i++) { const p = frontPt(b0,'SE',0.25 + i * 0.13, 4); potShape(p.x, p.y, '#a4593d', 'jar', s, 0.6);
        ctx.fillStyle = '#4f7a34'; ctx.beginPath(); ctx.arc(p.x, p.y - 4 * s, 1.8 * s, 0, 7); ctx.fill(); }                        // Kräutertöpfe
      const w = frontPt(b0,'SW',0.4,6); drawWorker(w.x, w.y, s, sd, '#b94a4a', 'stand', true); }
    else { const p = frontPt(b0,'SE',0.4,6); ctx.fillStyle = '#6e4a2a'; ctx.fillRect(p.x - 1.6 * s, p.y - 3 * s, 3.2 * s, 3 * s);   // Barbier: Hocker + Kunde
      drawWorker(p.x, p.y - 2 * s, s * 0.9, sd, '#c9b591', 'stand'); const b = frontPt(b0,'SE',0.55,6); drawWorker(b.x, b.y, s, sd + 1, '#7d5aa6', 'hammer'); } }
  return { cx: b0.cx, topY: apex.y };
}

// Bildungs-Einrichtung — Dachfarbe & Akzent kommen aus EDUCATION[kind].
// Gleiche zivile Bauform wie die Gesundheitsbauten (Marmorsockel, Säulenfront,
// farbiges Walmdach), aber statt der runden Emblem-Scheibe trägt das Gebälk ein
// aufrechtes BUCH-Emblem in Akzentfarbe — so liest es sich als Ort des Wissens.
function drawEducation(gx, gy, baseLift, kind) {
  const g = (typeof EDUCATION !== 'undefined' && EDUCATION[kind]) ? EDUCATION[kind] : { roof: '#4a78b0', accent: '#cfe0f4' };
  const s = cam.scale, marble = '#efe7d4', stone = '#e3d8bf', roof = g.roof, accent = g.accent;
  const hBase = 6, colH = 16, entH = 4, roofH = 11;

  // ---- Sockel-Schatten ----
  const b0 = isoCorners(gx, gy, baseLift, 0), b1 = isoCorners(gx, gy, baseLift, hBase);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.20)'; ctx.shadowBlur = 10 * s; ctx.shadowOffsetX = 13 * s; ctx.shadowOffsetY = 7 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([b0.W, b0.S, b0.E, b0.N]); ctx.restore();

  // ---- gemauerter Sockel (zwei Frontflächen) ----
  const gSW = ctx.createLinearGradient(b0.W.x, b1.Wt.y, b0.S.x, b0.S.y);
  gSW.addColorStop(0, shade(stone, 0.03)); gSW.addColorStop(1, shade(stone, -0.13));
  ctx.fillStyle = gSW; poly([b0.W, b0.S, b1.St, b1.Wt]);
  const gSE = ctx.createLinearGradient(b0.S.x, b1.St.y, b0.E.x, b0.E.y);
  gSE.addColorStop(0, shade(stone, -0.22)); gSE.addColorStop(1, shade(stone, -0.39));
  ctx.fillStyle = gSE; poly([b0.S, b0.E, b1.Et, b1.St]);
  wallBrickLines(b0.W, b0.S, b1.Wt, b1.St, 2, 'rgba(80,60,40,0.22)', s);
  wallBrickLines(b0.S, b0.E, b1.St, b1.Et, 2, 'rgba(60,40,30,0.28)', s);

  // ---- Plattform-Oberseite + kleine Kolonnade an der Front ----
  ctx.fillStyle = shade(marble, -0.04); poly([b1.Nt, b1.Et, b1.St, b1.Wt]);
  cellaWalls(b1, isoCorners(gx, gy, baseLift, hBase + colH), '#e2d6bc', 0.70);                // Innenbau hinter der Säulenfront
  const us = [0.18, 0.5, 0.82];
  for (const u of us) column(lerp(b1.Wt, b1.St, u), colH);
  for (let i = us.length - 1; i >= 0; i--) column(lerp(b1.St, b1.Et, us[i]), colH);
  column(b1.St, colH);

  // ---- Gebälk ----
  const e2 = isoCorners(gx, gy, baseLift, hBase + colH), e3 = isoCorners(gx, gy, baseLift, hBase + colH + entH);
  const eSW = ctx.createLinearGradient(e2.Wt.x, e3.Wt.y, e2.St.x, e2.St.y);
  eSW.addColorStop(0, marble); eSW.addColorStop(1, shade(marble, -0.10));
  ctx.fillStyle = eSW; poly([e2.Wt, e2.St, e3.St, e3.Wt]);
  const eSE = ctx.createLinearGradient(e2.St.x, e3.St.y, e2.Et.x, e2.Et.y);
  eSE.addColorStop(0, shade(marble, -0.22)); eSE.addColorStop(1, shade(marble, -0.36));
  ctx.fillStyle = eSE; poly([e2.St, e2.Et, e3.Et, e3.St]);

  // ---- farbiges Walmdach (Dachfarbe der Einrichtung) ----
  const apex = { x: (e3.Nt.x + e3.Et.x + e3.St.x + e3.Wt.x) / 4, y: (e3.Nt.y + e3.Et.y + e3.St.y + e3.Wt.y) / 4 - roofH * s };
  ctx.fillStyle = shade(roof, -0.34); poly([e3.Nt, e3.Wt, apex]); poly([e3.Nt, e3.Et, apex]);
  ctx.fillStyle = shade(roof, 0.08);  poly([e3.Wt, e3.St, apex]);
  ctx.fillStyle = shade(roof, -0.16); poly([e3.St, e3.Et, apex]);
  tileFace(e3.Wt, e3.St, apex, shade(roof, 0.08));
  tileFace(e3.St, e3.Et, apex, shade(roof, -0.16));
  ctx.strokeStyle = 'rgba(30,20,10,0.32)'; ctx.lineWidth = Math.max(1, 1.2 * s);
  ctx.beginPath(); ctx.moveTo(e3.Wt.x, e3.Wt.y); ctx.lineTo(e3.St.x, e3.St.y); ctx.lineTo(e3.Et.x, e3.Et.y); ctx.stroke();

  // ---- Buch-Emblem in Akzentfarbe (mittig auf dem Gebälk) ----
  const mb = lerp(e2.St, e2.Et, 0.5), mt = lerp(e3.St, e3.Et, 0.5);
  const mx = (mb.x + mt.x) / 2, my = (mb.y + mt.y) / 2;
  const bw = 4.0 * s, bh = 3.0 * s;
  ctx.fillStyle = accent; ctx.fillRect(mx - bw, my - bh, bw * 2, bh * 2);
  ctx.strokeStyle = shade(roof, -0.20); ctx.lineWidth = Math.max(1, 1 * s);
  ctx.strokeRect(mx - bw, my - bh, bw * 2, bh * 2);
  ctx.beginPath(); ctx.moveTo(mx, my - bh); ctx.lineTo(mx, my + bh); ctx.stroke();   // Buchrücken

  { const sd = gx * 7 + gy * 5;
    if (kind === 'school') { const t = frontPt(b0,'SW',0.45,7); drawWorker(t.x, t.y, s, sd, '#4a78b0', 'stand', true);
      for (let i = 0; i < 3; i++) { const k = frontPt(b0,'SW',0.2 + i * 0.12, 4); drawWorker(k.x, k.y, s * 0.7, sd + i + 1, ['#c8423a', '#e0b23a', '#5a9a3a'][i], 'stand'); } }   // Lehrer + Kinder
    else if (kind === 'library') { const r = frontPt(b0,'SE',0.3,4); ctx.fillStyle = '#6e4a2a'; ctx.fillRect(r.x - 4 * s, r.y - 8 * s, 8 * s, 8 * s);
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(r.x - 3.4 * s, r.y - 7.4 * s, 6.8 * s, 6.8 * s);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { ctx.fillStyle = (i + j) % 2 ? '#e8dcc0' : '#d8c8a0'; ctx.beginPath(); ctx.arc(r.x - 2.4 * s + i * 1.6 * s, r.y - 6.2 * s + j * 2.2 * s, 0.7 * s, 0, 7); ctx.fill(); }   // Schriftrollenregal
      const w = frontPt(b0,'SW',0.4,6); drawWorker(w.x, w.y, s, sd, '#6f9c45', 'stand', true); }
    else { const p = frontPt(b0,'SE',0.35,6); ctx.fillStyle = '#d8d0c0'; ctx.fillRect(p.x - 1.4 * s, p.y - 6 * s, 2.8 * s, 6 * s);   // Büste auf Sockel
      ctx.beginPath(); ctx.arc(p.x, p.y - 8 * s, 1.8 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#bdb5a5'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 6.3 * s, 2.4 * s, 1 * s, 0, 0, 7); ctx.fill();
      const a = frontPt(b0,'SW',0.35,6), b = frontPt(b0,'SW',0.55,7); drawWorker(a.x, a.y, s, sd, '#9c6f3f', 'stand', true); drawWorker(b.x, b.y, s, sd + 3, '#4a78b0', 'stand', true); } }
  return { cx: b0.cx, topY: apex.y };
}

// ===== Mehrfeldrige Spielstätte (Theater / Amphitheater / Kolosseum) =====
// Wird EINMAL auf der Anker-Kachel gezeichnet und überspannt den ganzen Footprint.
// Aufbau: elliptischer Steinwall mit Arkadenbögen, abgestufte Sitzränge (cavea),
// Sandarena in der Mitte. def aus CULTURE[kind] steuert Größe/Höhe/Ränge/Farben.

// ---- Figuren für Spielstätten ----
function gladiator(x, y, s, dir, ph, heavy) {
  const lunge = Math.max(0, Math.sin(ph)) * 2.2 * s * dir, step = Math.sin(ph * 0.5) * 1 * s;
  ctx.fillStyle = 'rgba(20,12,6,.28)'; ctx.beginPath(); ctx.ellipse(x, y, 3.4 * s, 1.3 * s, 0, 0, 7); ctx.fill();
  ctx.lineCap = 'round'; ctx.strokeStyle = '#b98a63'; ctx.lineWidth = Math.max(1, 1.3 * s);
  ctx.beginPath(); ctx.moveTo(x + lunge * 0.4, y - 5 * s); ctx.lineTo(x - 1.6 * s * dir + step, y); ctx.moveTo(x + lunge * 0.4, y - 5 * s); ctx.lineTo(x + 2 * s * dir + lunge * 0.5, y); ctx.stroke();
  const bx = x + lunge * 0.5;
  ctx.fillStyle = '#e8dcc0'; ctx.fillRect(bx - 1.8 * s, y - 6.4 * s, 3.6 * s, 2 * s);                         // Lendenschurz
  ctx.fillStyle = '#c69a6c'; ctx.beginPath(); ctx.moveTo(bx - 1.6 * s, y - 6.2 * s); ctx.lineTo(bx + 1.6 * s, y - 6.2 * s); ctx.lineTo(bx + 1.3 * s, y - 10 * s); ctx.lineTo(bx - 1.3 * s, y - 10 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = Math.max(1, 0.7 * s); ctx.beginPath(); ctx.moveTo(bx - 1.6 * s, y - 6.4 * s); ctx.lineTo(bx + 1.6 * s, y - 6.4 * s); ctx.stroke();   // Gürtel
  ctx.fillStyle = '#9a9488'; ctx.beginPath(); ctx.arc(bx, y - 11.6 * s, 1.9 * s, 0, 7); ctx.fill();         // Helm
  ctx.fillStyle = '#2a2420'; ctx.fillRect(bx + 0.2 * s * dir - 0.6 * s, y - 12 * s, 1.4 * s, 1.2 * s);       // Visier
  ctx.fillStyle = heavy ? '#c8423a' : '#e0b23a'; ctx.fillRect(bx - 0.5 * s, y - 15 * s, 1 * s, 2.4 * s);   // Helmbusch
  const sw = Math.sin(ph) * 0.9;                                                                          // Schwertarm
  ctx.strokeStyle = '#c69a6c'; ctx.lineWidth = Math.max(1, 1 * s); const hx = bx + dir * (2.4 + sw * 1.6) * s, hy = y - 8.6 * s - sw * 1.4 * s;
  ctx.beginPath(); ctx.moveTo(bx + dir * 0.8 * s, y - 9.4 * s); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.strokeStyle = '#dfe3e8'; ctx.lineWidth = Math.max(1, 0.8 * s); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + dir * 4 * s, hy - (1 + sw) * 1.4 * s); ctx.stroke();
  if (heavy) { ctx.fillStyle = '#b23a2c'; ctx.fillRect(bx - dir * 2.6 * s - 1.6 * s, y - 11 * s, 3.2 * s, 6.4 * s);   // Scutum (Langschild)
    ctx.fillStyle = '#e0b23a'; ctx.beginPath(); ctx.arc(bx - dir * 2.6 * s, y - 7.8 * s, 0.7 * s, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = '#7a5634'; ctx.beginPath(); ctx.arc(bx - dir * 2.4 * s, y - 8.6 * s, 2.4 * s, 0, 7); ctx.fill();   // Parma (Rundschild)
    ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = Math.max(1, 0.6 * s); ctx.stroke(); }
  ctx.lineCap = 'butt';
}
function lion(x, y, s, dir, ph) {
  const leg = Math.sin(ph * 2) * 1.4 * s;
  ctx.fillStyle = 'rgba(20,12,6,.25)'; ctx.beginPath(); ctx.ellipse(x, y, 5 * s, 1.5 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#a0763c'; ctx.lineWidth = Math.max(1, 1.2 * s); ctx.lineCap = 'round';
  for (const [ox, l] of [[-2.6, leg], [2.4, -leg]]) { ctx.beginPath(); ctx.moveTo(x + ox * s, y - 3 * s); ctx.lineTo(x + ox * s + l, y); ctx.stroke(); }
  ctx.fillStyle = '#c8964c'; ctx.beginPath(); ctx.ellipse(x, y - 4 * s, 4.6 * s, 2 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a20'; ctx.beginPath(); ctx.arc(x + dir * 4.2 * s, y - 5.4 * s, 2.4 * s, 0, 7); ctx.fill();      // Mähne
  ctx.fillStyle = '#c8964c'; ctx.beginPath(); ctx.arc(x + dir * 5 * s, y - 5.2 * s, 1.4 * s, 0, 7); ctx.fill();        // Kopf
  ctx.strokeStyle = '#a0763c'; ctx.beginPath(); ctx.moveTo(x - dir * 4.4 * s, y - 4.6 * s); ctx.quadraticCurveTo(x - dir * 7 * s, y - 7 * s + leg, x - dir * 7.4 * s, y - 4 * s); ctx.stroke();   // Schwanz
  ctx.lineCap = 'butt';
}
function actor(x, y, s, col, ph) {
  const g = Math.sin(ph) * 0.9;
  ctx.fillStyle = 'rgba(20,12,6,.25)'; ctx.beginPath(); ctx.ellipse(x, y, 2.8 * s, 1.1 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 1.6 * s, y - 9.5 * s); ctx.lineTo(x + 1.6 * s, y - 9.5 * s); ctx.lineTo(x + 2.6 * s, y); ctx.lineTo(x - 2.6 * s, y); ctx.closePath(); ctx.fill();   // Gewand
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.moveTo(x + 0.4 * s, y - 9.5 * s); ctx.lineTo(x + 1.6 * s, y - 9.5 * s); ctx.lineTo(x + 2.6 * s, y); ctx.lineTo(x + 0.6 * s, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4efe4'; ctx.beginPath(); ctx.ellipse(x, y - 11.4 * s, 1.7 * s, 2 * s, 0, 0, 7); ctx.fill();        // Maske
  ctx.fillStyle = '#2a2018'; ctx.fillRect(x - 1 * s, y - 12 * s, 0.6 * s, 0.6 * s); ctx.fillRect(x + 0.4 * s, y - 12 * s, 0.6 * s, 0.6 * s);
  ctx.beginPath(); ctx.arc(x, y - 10.4 * s, 0.6 * s, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1 * s); ctx.lineCap = 'round';                                     // Gestik
  ctx.beginPath(); ctx.moveTo(x + 1.2 * s, y - 8.6 * s); ctx.lineTo(x + 3.4 * s, y - 10.6 * s - g * 2 * s); ctx.moveTo(x - 1.2 * s, y - 8.6 * s); ctx.lineTo(x - 2.8 * s, y - 7 * s + g * 1.4 * s); ctx.stroke(); ctx.lineCap = 'butt';
}
let _workKind = 'work';
function venueVisitors(P, s, gx, gy) {                                                     // Besucher + Verkaufsstand am Eingang (vordere Ecke)
  const st = P(0.97, 0.9); if (typeof marketStall === 'function') marketStall(st.x, st.y, s * 1.1, ['bread', 'wine', 'fruit'][(gx + gy) % 3], gx + gy);
  const pts = [[0.86, 0.98], [0.92, 0.97], [0.80, 0.96], [0.99, 0.76]];
  const vk = (grid[gy][gx].type === 'theater') ? 'theater' : 'arena'; _workKind = vk;
  pts.forEach(([u, v], i) => { const p = P(u, v); drawWorker(p.x, p.y, s, gx * 3 + gy + i, ['#c8423a', '#4a78b0', '#e0b23a', '#5a9a3a'][i], i === 3 ? 'carry' : 'stand', i === 1); });
  _workKind = 'work';
}

function drawVenue(gx, gy, baseLift, kind) {
  const def = (typeof CULTURE !== 'undefined' && CULTURE[kind]) ? CULTURE[kind]
            : { foot:[2,2], h:30, tiers:2, roof:'#c8b48a', accent:'#efe2c4' };
  const s = cam.scale, [w, h] = def.foot, stone = def.roof, accent = def.accent;
  const trim = def.trim || shade(stone, -0.45);            // Farbe für rote Zierlinien / Sonnensegel
  const wallH = def.h, rimDrop = def.h * 0.26;          // Sitzränge liegen etwas tiefer als die Mauerkrone
  const g = footCorners(gx, gy, w, h, baseLift, 0);     // Boden-Eckpunkte des Footprints

  // (u,v) in [0,1]² auf die Boden-Raute abbilden (N=oben, E=rechts, S=unten, W=links)
  const P = (u, v) => { const a = lerp(g.N, g.E, u), b = lerp(g.W, g.S, u); return lerp(a, b, v); };
  const raise = (p, dh) => ({ x: p.x, y: p.y - dh * s });
  // Ellipse als Punktliste (Winkel 0 = rechts); ringförmig auf die Boden-Raute projiziert
  const ellipse = (ru, rv, np) => { const pts = [];
    for (let i = 0; i < np; i++) { const a = (i / np) * Math.PI * 2; pts.push(P(0.5 + ru * Math.cos(a), 0.5 + rv * Math.sin(a))); }
    return pts; };
  const NP = 40;

  // ===== Gemeinsame Cavea-Darstellung (Theater / Amphitheater / Kolosseum) =====
  // Feine Sitzränge: jede Reihe = flache, helle Sitzfläche + dunklere Stufe (Riser).
  // Dazu schmale radiale Treppengänge (scalaria) und gelegentliche Ausgänge (vomitoria).
  // pt(r,t,dh): Punkt auf Ring r bei Parameter t∈[0,1], um dh (Welt-px) angehoben.
  // closed=true → voller Ring (Arena), false → offener Bogen (Theater).
  function paintCavea(pt, NPt, rO0, rI0, seatTop, rows, nStair, exits, closed) {
    const treadHi = shade(stone, 0.17), treadLo = shade(stone, 0.10);
    const riserCol = shade(stone, -0.32), edgeCol = 'rgba(36,26,12,0.58)';
    const fillBand = (rO, rI, hO, hI, fill, t0, t1) => {
      t0 = (t0 == null ? 0 : t0); t1 = (t1 == null ? 1 : t1);
      ctx.beginPath();
      for (let i = 0; i <= NPt; i++) { const t = t0 + (t1 - t0) * i / NPt; const p = pt(rO, t, hO); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
      for (let i = NPt; i >= 0; i--) { const t = t0 + (t1 - t0) * i / NPt; const p = pt(rI, t, hI); ctx.lineTo(p.x, p.y); }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    const strokeRing = (r, dh, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); for (let i = 0; i <= NPt; i++) { const p = pt(r, i / NPt, dh); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); };

    // 1) feine Sitzränge: außen/hoch → innen/tief. Breite, helle Sitzfläche + schmale, dunkle Stufe.
    for (let r = 0; r < rows; r++) {
      const f0 = r / rows, f1 = (r + 1) / rows;
      const rO = rO0 - (rO0 - rI0) * f0, rI = rO0 - (rO0 - rI0) * f1;
      const hO = seatTop * (1 - f0), hI = seatTop * (1 - f1);
      const rMid = rO - (rO - rI) * 0.62;
      fillBand(rO, rMid, hO, hO, r % 2 ? treadHi : treadLo);   // Sitzfläche (flach, hell)
      fillBand(rMid, rI, hO, hI, riserCol);                    // Stufe (Abfall, dunkel)
      strokeRing(rMid, hO, edgeCol, Math.max(1, 0.6 * s));     // Vorderkante der Reihe
    }

    // 1b) Publikum: sitzende Zuschauer je Reihe (voll, wenn die Spielstätte besetzt ist), gelegentlicher Jubel
    { const tile = grid[gy] && grid[gy][gx], showA = (typeof activity === 'function') ? activity(tile && tile.type === 'theater' ? 'theater' : 'arena') : 1;
      const occ = (tile && tile.staffed) ? 0.04 + 0.78 * showA : 0.14 * ((typeof activity === 'function') ? activity('work') : 1), lod = s < 0.5;
      const PAL = ['#c8423a', '#e0b23a', '#4a78b0', '#e8e2d0', '#5a9a3a', '#8a5aa0', '#d8c8a8', '#b87a4a'], SK = ['#e0b994', '#caa07a', '#b98a63'];
      const nPer = Math.round(NPt * (closed ? 1.5 : 1.15));
      for (let r = 0; r < rows; r++) {
        const f0 = r / rows, rO = rO0 - (rO0 - rI0) * f0, rI = rO0 - (rO0 - rI0) * ((r + 1) / rows), hO = seatTop * (1 - f0);
        const rSeat = rO - (rO - rI) * 0.32, n = Math.max(4, Math.round(nPer * (rSeat / rO0)));
        for (let i = 0; i < n; i++) {
          const sd = gx * 131 + gy * 71 + r * 37 + i * 13;
          if (rng2(sd, sd * 3 + 7) > occ) continue;
          const t = (i + 0.2 + rng2(sd * 5, sd + 1) * 0.6) / n;
          if (exits && exits.some(ex => Math.abs(t - ex.t) < ex.w * 1.4)) continue;
          const p = pt(rSeat, t, hO);
          ctx.fillStyle = PAL[(rng2(sd + 9, sd * 7) * PAL.length) | 0];
          if (lod) { ctx.fillRect(p.x - 0.8 * s, p.y - 2 * s, 1.6 * s, 1.6 * s); continue; }
          ctx.beginPath(); ctx.ellipse(p.x, p.y - 1.3 * s, 1.15 * s, 1.35 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = SK[(rng2(sd * 11, sd) * 3) | 0]; ctx.beginPath(); ctx.arc(p.x, p.y - 3.1 * s, 0.8 * s, 0, 7); ctx.fill();
          if (occ > 0.5 && Math.sin(animT * 2.6 + sd * 0.37) > 0.93) {          // Jubel: Arme hoch
            ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1, 0.5 * s);
            ctx.beginPath(); ctx.moveTo(p.x - 0.9 * s, p.y - 2.2 * s); ctx.lineTo(p.x - 1.5 * s, p.y - 4.6 * s); ctx.moveTo(p.x + 0.9 * s, p.y - 2.2 * s); ctx.lineTo(p.x + 1.5 * s, p.y - 4.6 * s); ctx.stroke(); }
        } } }

    // 2) Ausgänge (vomitoria): recessed Treppengassen MITTEN durch die Ränge + dunkle Bogenmündung
    if (exits) for (const ex of exits) {
      const tc = ex.t, wt = ex.w;
      const fT = ex.top != null ? ex.top : 0.10, fB = ex.bot != null ? ex.bot : 0.84;
      const rA = rO0 - (rO0 - rI0) * fT, rB = rO0 - (rO0 - rI0) * fB;
      const hA = seatTop * (1 - fT), hB = seatTop * (1 - fB);
      // recessed Treppe: helle Trittstufe + dunkle Setzstufe (steingefärbt, kein schwarzes Loch)
      const ns = 9;
      for (let q = 0; q < ns; q++) {
        const f0 = q / ns, f1 = (q + 1) / ns;
        const r0 = rA + (rB - rA) * f0, r1 = rA + (rB - rA) * f1;
        const h0 = hA + (hB - hA) * f0, h1 = hA + (hB - hA) * f1, rm = r0 + (r1 - r0) * 0.5;
        fillBand(r0, rm, h0, h0, shade(stone, q % 2 ? 0.04 : -0.02), tc - wt, tc + wt);  // Trittstufe
        fillBand(rm, r1, h0, h1, shade(stone, -0.26), tc - wt, tc + wt);                 // Setzstufe (dunkel)
      }
      // helle Seitenwangen (Brüstungen) der Treppe
      ctx.strokeStyle = shade(stone, 0.18); ctx.lineWidth = Math.max(1.1, 1.2 * s);
      for (const sgn of [-1, 1]) { const a = pt(rA, tc + sgn * wt, hA), b = pt(rB, tc + sgn * wt, hB);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      // dunkle Rundbogen-Tunnelmündung am oberen Ende (Vomitorium-Eingang)
      const sp = hA + seatTop * 0.05, ht = sp + seatTop * 0.07;
      const dp = [pt(rA, tc - wt, hA), pt(rA, tc - wt, sp)];
      for (let k = 0; k <= 8; k++) { const t = tc - wt + 2 * wt * k / 8;
        dp.push(pt(rA, t, sp + (ht - sp) * Math.sin(Math.PI * k / 8))); }
      dp.push(pt(rA, tc + wt, sp)); dp.push(pt(rA, tc + wt, hA));
      ctx.fillStyle = 'rgba(16,10,5,0.85)';
      ctx.beginPath(); dp.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(stone, 0.20); ctx.lineWidth = Math.max(1, 1.0 * s); ctx.stroke();  // helle Laibung
    }

    // 3) scalaria: schmale radiale Treppengänge
    ctx.strokeStyle = 'rgba(54,40,22,0.34)'; ctx.lineWidth = Math.max(1, 0.7 * s);
    for (let k = 0; k <= nStair; k++) { if (closed && k === nStair) break;
      const t = k / nStair, o = pt(rO0, t, seatTop), ii = pt(rI0, t, 2);
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(ii.x, ii.y); ctx.stroke();
    }
  }

  // --- Bodenschatten über den ganzen Footprint ---
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 12 * s; ctx.shadowOffsetX = 14 * s; ctx.shadowOffsetY = 8 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([g.N, g.E, g.S, g.W]); ctx.restore();

  // --- helle Steinplattform als Sockel ---
  ctx.fillStyle = shade(stone, -0.04); poly([g.N, g.E, g.S, g.W]);
  ctx.strokeStyle = 'rgba(70,52,30,.16)'; ctx.lineWidth = Math.max(1, 0.6 * s);                 // Pflasterfugen
  for (let k = 1; k < w * 4; k++) { const a = P(k / (w * 4), 0), b = P(k / (w * 4), 1); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (let k = 1; k < h * 4; k++) { const a = P(0, k / (h * 4)), b = P(1, k / (h * 4)); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }

  // ===== Theater: halbkreisförmige Sitztribüne (cavea) blickt auf eine vordere Bühne =====
  // Eigenständige Variante: hinten (N) ein Sitzhalbrund, das nach innen/unten abfällt,
  // davor (S, zum Betrachter) Orchestra + erhöhte Bühne mit niedriger scaenae frons.
  if (def.stage) {
    const tiers   = def.tiers;
    const seatTop = wallH;                  // Höhe der äußersten (hintersten) Sitzreihe
    const rOut = 0.46, rIn = 0.19;          // Außenrand der Ränge → Innenrand (Orchestra)
    const aMidB = Math.PI * 1.5;            // Blickrichtung "hinten" (N) = offene Seite zum Spieler
    const halfA = Math.PI * 0.60;           // Halbspanne → ~216° Gesamtbogen, wickelt seitlich um
    const aSc = aMidB - halfA, aEc = aMidB + halfA;
    const NPa = 56;

    // Punkt auf Ring r bei Bogenparameter t∈[0,1], um dh (Welt-px) angehoben
    const arc = (r, t, dh) => { const a = aSc + (aEc - aSc) * t;
      return raise(P(0.5 + r * Math.cos(a), 0.5 + (r * 0.96) * Math.sin(a)), dh); };
    const arcStroke = (r, dh, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath(); for (let k = 0; k <= NPa; k++) { const p = arc(r, k / NPa, dh); k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); };
    // gefülltes Band zwischen Außenbogen (rO,dhO) und Innenbogen (rI,dhI)
    const band = (rO, rI, dhO, dhI, fill) => {
      ctx.beginPath();
      for (let i = 0; i <= NPa; i++) { const p = arc(rO, i / NPa, dhO); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
      for (let i = NPa; i >= 0; i--) { const p = arc(rI, i / NPa, dhI); ctx.lineTo(p.x, p.y); }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };

    // 1) gekrümmte Stütz-/Außenmauer der cavea (hoher Rücken): Vorderkante Boden → Krone zurück
    const wpt = (a, dh) => raise(P(0.5 + rOut * Math.cos(a), 0.5 + (rOut * 0.96) * Math.sin(a)), dh);
    {
      const ysB = arc(rOut, 0.5, 0).y, ysT = arc(rOut, 0.5, seatTop).y;
      const wg0 = ctx.createLinearGradient(0, ysT, 0, ysB);
      wg0.addColorStop(0, shade(stone, -0.12)); wg0.addColorStop(1, shade(stone, -0.34));
      ctx.fillStyle = wg0;
    }
    ctx.beginPath();
    for (let i = 0; i <= NPa; i++) { const p = arc(rOut, i / NPa, 0);       i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    for (let i = NPa; i >= 0; i--) { const p = arc(rOut, i / NPa, seatTop); ctx.lineTo(p.x, p.y); }
    ctx.closePath(); ctx.fill();

    // --- Arkaden-Außenfassade NUR auf den zum Betrachter zeigenden Segmenten (rechts/vorn) ---
    // front-zugewandt: beim Schritt radial nach außen wandert der Bildpunkt nach unten
    const facing = (a) => { const e = 0.012;
      const p0 = P(0.5 + rOut * Math.cos(a),       0.5 + (rOut * 0.96) * Math.sin(a));
      const p1 = P(0.5 + (rOut + e) * Math.cos(a), 0.5 + (rOut * 0.96 + e) * Math.sin(a));
      return (p1.y - p0.y) > 0; };
    {
      const levels = 2, atticH = seatTop * 0.14, arcZone = seatTop - atticH, bandH = arcZone / levels;
      const nArch = Math.max(7, Math.round((w + h) * 2));
      const da = (aEc - aSc) / nArch, aHalf = da * 0.42;
      for (let L = 0; L < levels; L++) {
        const hBot = L * bandH, hTop = (L + 1) * bandH, spring = hBot + bandH * 0.50;
        for (let k = 0; k < nArch; k++) {
          const ac = aSc + da * (k + 0.5);
          if (!facing(ac)) continue;                       // hintere/abgewandte Bögen überspringen
          const op = [];                                    // dunkle Bogenöffnung: Fuß→Kämpfer→Halbkreis→Kämpfer→Fuß
          op.push(wpt(ac - aHalf, hBot + bandH * 0.06));
          op.push(wpt(ac - aHalf, spring));
          const arcN = 6;
          for (let j = 0; j <= arcN; j++) { const tt = -1 + 2 * j / arcN;
            const hh = spring + (hTop - bandH * 0.12 - spring) * Math.sqrt(Math.max(0, 1 - tt * tt));
            op.push(wpt(ac + tt * aHalf, hh)); }
          op.push(wpt(ac + aHalf, spring));
          op.push(wpt(ac + aHalf, hBot + bandH * 0.06));
          // Tiefe: Laibung, dunkler Umgang, Lichtschein der inneren Bogenreihe (wie Kolosseum)
          const archAt = (r, shrink, dropTop) => { const pts = [], ah = aHalf * shrink;
            const R = (a, dh) => raise(P(0.5 + r * Math.cos(a), 0.5 + (r * 0.96) * Math.sin(a)), dh);
            pts.push(R(ac - ah, hBot + bandH * 0.06)); pts.push(R(ac - ah, spring));
            for (let j = 0; j <= arcN; j++) { const tt = -1 + 2 * j / arcN;
              pts.push(R(ac + tt * ah, spring + (hTop - bandH * (0.12 + dropTop) - spring) * Math.sqrt(Math.max(0, 1 - tt * tt)))); }
            pts.push(R(ac + ah, spring)); pts.push(R(ac + ah, hBot + bandH * 0.06)); return pts; };
          ctx.save(); ctx.beginPath(); op.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.clip();
          ctx.fillStyle = shade(stone, -0.12 + L * 0.03); poly(op);
          ctx.fillStyle = 'rgba(0,0,0,.18)'; poly(archAt(rOut - 0.012, 1.0, 0));
          ctx.fillStyle = `rgba(30,20,12,${(0.90 - L * 0.08).toFixed(3)})`; poly(archAt(rOut - 0.034, 0.98, 0.06));
          ctx.fillStyle = `rgba(150,130,100,${(0.30 + L * 0.06).toFixed(3)})`; poly(archAt(rOut - 0.075, 0.70, 0.14));
          ctx.fillStyle = 'rgba(20,14,8,.45)'; poly(archAt(rOut - 0.09, 0.50, 0.24));
          ctx.restore();
          ctx.strokeStyle = shade(stone, 0.16); ctx.lineWidth = Math.max(1, 0.8 * s);
          ctx.beginPath(); for (let j = 1; j < op.length - 1; j++) { const p = op[j]; j > 1 ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke();
          const ks = wpt(ac, hTop - bandH * 0.10);          // Schlussstein
          ctx.fillStyle = shade(stone, 0.12);
          ctx.beginPath(); ctx.moveTo(ks.x - 1.8 * s, ks.y); ctx.lineTo(ks.x + 1.8 * s, ks.y);
          ctx.lineTo(ks.x + 1.1 * s, ks.y + 3 * s); ctx.lineTo(ks.x - 1.1 * s, ks.y + 3 * s); ctx.closePath(); ctx.fill();
        }
        // helle Pfeiler/Pilaster zwischen den Bögen (nur sichtbare)
        ctx.strokeStyle = shade(stone, 0.12); ctx.lineWidth = Math.max(1, 0.8 * s);
        for (let k = 0; k <= nArch; k++) { const a = aSc + da * k; if (!facing(a)) continue;
          const p0 = wpt(a, hBot + bandH * 0.04), p1 = wpt(a, hTop - bandH * 0.04);
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
        // Zwischengesims als Segmentstücke über sichtbaren Bögen
        ctx.strokeStyle = shade(stone, 0.18); ctx.lineWidth = Math.max(1.1, 1.3 * s);
        for (let k = 0; k < nArch; k++) { const a0 = aSc + da * k, a1 = aSc + da * (k + 1);
          if (!facing((a0 + a1) / 2)) continue;
          const p0 = wpt(a0, hTop - bandH * 0.03), p1 = wpt(a1, hTop - bandH * 0.03);
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
      }
      // rotes Zierband im Attikabereich, nur über sichtbaren Segmenten
      if (def.trim) { ctx.strokeStyle = def.trim; ctx.lineWidth = Math.max(1, 1.0 * s);
        for (let k = 0; k < nArch; k++) { const a0 = aSc + da * k, a1 = aSc + da * (k + 1);
          if (!facing((a0 + a1) / 2)) continue;
          const p0 = wpt(a0, arcZone + atticH * 0.5), p1 = wpt(a1, arcZone + atticH * 0.5);
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); } }
    }
    arcStroke(rOut, seatTop, shade(stone, 0.16), Math.max(1.4, 1.7 * s));  // Gesims auf der Krone

    // 2+3) feine Sitzränge, Treppengänge und seitliche Ausgänge über die gemeinsame Routine
    paintCavea(arc, NPa, rOut, rIn, seatTop, Math.max(7, tiers * 4), 7,
               [{ t: 0.30, w: 0.035 }, { t: 0.64, w: 0.035 }], false);
    if (def.trim) arcStroke(rOut, seatTop, def.trim, Math.max(1.2, 1.3 * s)); // rote Brüstungszier
    // Stirnmauern (analemmata): schließen das Halbrund an beiden Enden – getreppte Oberkante folgt den Rängen
    for (const tEnd of [0, 1]) {
      const nR = Math.max(7, tiers * 4), pts = [arc(rOut, tEnd, 0)];
      for (let r = 0; r <= nR; r++) { const f = r / nR, rr = rOut - (rOut - rIn) * f, hh = Math.max(2, seatTop * (1 - f));
        pts.push(arc(rr, tEnd, hh + 2)); if (r < nR) { const f2 = (r + 1) / nR; pts.push(arc(rOut - (rOut - rIn) * f2, tEnd, hh + 2)); } }
      pts.push(arc(rIn, tEnd, 0));
      ctx.fillStyle = shade(stone, tEnd ? -0.30 : -0.10); poly(pts);
      const o0 = arc(rOut, tEnd, 0), i0 = arc(rIn, tEnd, 0), o1 = arc(rOut, tEnd, seatTop);
      ctx.strokeStyle = 'rgba(60,44,24,.28)'; ctx.lineWidth = Math.max(1, 0.7 * s);                       // Quaderlagen
      for (let k = 1; k < 6; k++) { const v = k / 6, a = lerp(o0, o1, v), hb = seatTop * v;
        const fEnd = Math.min(1, (1 - v)), b = arc(rOut - (rOut - rIn) * fEnd * 0.98, tEnd, Math.max(2, hb));
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      // Durchgang (parodos) unten in der Stirnmauer
      const pa = lerp(o0, i0, 0.55), pb = lerp(o0, i0, 0.85), ph2 = seatTop * 0.22;
      ctx.fillStyle = 'rgba(24,16,8,.85)'; ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.lineTo(pb.x, pb.y - ph2 * s);
      ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - ph2 * 1.5 * s, pa.x, pa.y - ph2 * s); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(stone, 0.18); ctx.lineWidth = Math.max(1, 0.8 * s); ctx.stroke();
      ctx.strokeStyle = shade(stone, 0.16); ctx.lineWidth = Math.max(1.2, 1.4 * s);                        // Abdeckplatten (helle Kante)
      ctx.beginPath(); pts.slice(1, -1).forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    }

    // 4) Orchestra: halbrunde Bodenfläche (Innenbogen, geschlossen über die Sehne)
    band(rIn, 0, 1.5, 1.5, shade(accent, -0.10));   // rI=0 → Sehne durch die Mitte
    arcStroke(rIn, 1.5, 'rgba(88,68,38,0.5)', Math.max(1, 0.9 * s));

    { const tile = grid[gy] && grid[gy][gx], ph = animT * 3 + gx;                                   // Schauspieler mit Masken
      if (tile && tile.staffed && (typeof activity !== 'function' || activity('theater') > 0.5)) { const o = raise(P(0.5, 0.40), 1.5);
        actor(o.x - 6 * s, o.y, s, '#7a5aa0', ph); actor(o.x + 1 * s, o.y - 1.5 * s, s, '#c8423a', ph + 2); actor(o.x + 7 * s, o.y + 0.5 * s, s, '#e0b23a', ph + 4); } }
    // 5) Bühne (pulpitum) + niedrige scaenae frons, vorne (S) mittig vor der Orchestra
    const stageH = 4, scH = wallH * 0.52;            // Podesthöhe / Höhe der Bühnenwand
    const gpt = (r, t) => { const a = aSc + (aEc - aSc) * t;
      return P(0.5 + r * Math.cos(a), 0.5 + (r * 0.96) * Math.sin(a)); };
    const eLg = gpt(rIn, 0), eRg = gpt(rIn, 1);      // Sehnen-Endpunkte der Orchestra (Boden)
    const fLg = lerp(eLg, g.S, 0.34), fRg = lerp(eRg, g.S, 0.34); // vordere Kante Richtung S-Ecke
    const bLt = raise(eLg, stageH), bRt = raise(eRg, stageH), fLt = raise(fLg, stageH), fRt = raise(fRg, stageH);
    ctx.fillStyle = shade(stone, -0.20); poly([fLg, fRg, fRt, fLt]);        // Sockel vorne
    ctx.fillStyle = shade(stone, -0.12); poly([eRg, fRg, fRt, bRt]);        // Sockel rechts
    ctx.fillStyle = shade(stone, -0.28); poly([eLg, fLg, fLt, bLt]);        // Sockel links
    ctx.fillStyle = shade(stone,  0.05); poly([bLt, bRt, fRt, fLt]);        // Bühnenboden
    // scaenae frons: Wand auf der Vorderkante, Schauseite (S) zum Betrachter
    const wL = raise(fLt, scH), wR = raise(fRt, scH);
    const wg = ctx.createLinearGradient(0, wL.y, 0, fLt.y);
    wg.addColorStop(0, shade(stone, 0.06)); wg.addColorStop(1, shade(stone, -0.18));
    ctx.fillStyle = wg; poly([fLt, fRt, wR, wL]);
    ctx.strokeStyle = shade(stone, 0.18); ctx.lineWidth = Math.max(1.2, 1.5 * s);  // Kranzgesims
    ctx.beginPath(); ctx.moveTo(wL.x, wL.y); ctx.lineTo(wR.x, wR.y); ctx.stroke();
    if (def.trim) { ctx.strokeStyle = def.trim; ctx.lineWidth = Math.max(1, 1.0 * s);
      const tL = lerp(wL, fLt, 0.18), tR = lerp(wR, fRt, 0.18);
      ctx.beginPath(); ctx.moveTo(tL.x, tL.y); ctx.lineTo(tR.x, tR.y); ctx.stroke(); }
    // Bühnenhaus-Fassade: drei Rundbogentore mit Tiefe, Halbsäulen, Gesims, Ziegeldach
    { const Wp = (u, v) => lerp(lerp(fLt, fRt, u), lerp(wL, wR, u), v);       // u entlang, v Höhe 0..1
      for (const [u0, u1, big] of [[0.12, 0.26, 0], [0.40, 0.60, 1], [0.74, 0.88, 0]]) {
        const top = big ? 0.70 : 0.58, spr = top * 0.62, op = [Wp(u0, 0), Wp(u0, spr)];
        for (let j = 0; j <= 8; j++) { const t = j / 8, u = u0 + (u1 - u0) * t; op.push(Wp(u, spr + (top - spr) * Math.sin(Math.PI * t))); }
        op.push(Wp(u1, spr)); op.push(Wp(u1, 0));
        ctx.fillStyle = shade(stone, -0.20); poly(op);                                    // Laibung
        const cu = (u0 + u1) / 2, sh = (u1 - u0) * 0.42, ip = [Wp(cu - sh, 0), Wp(cu - sh, spr * 0.95)];
        for (let j = 0; j <= 8; j++) { const t = j / 8, u = cu - sh + 2 * sh * t; ip.push(Wp(u, spr * 0.95 + (top * 0.92 - spr * 0.95) * Math.sin(Math.PI * t))); }
        ip.push(Wp(cu + sh, spr * 0.95)); ip.push(Wp(cu + sh, 0));
        ctx.fillStyle = 'rgba(26,18,10,.88)'; poly(ip);                                     // dunkle Toröffnung
        ctx.strokeStyle = shade(stone, 0.20); ctx.lineWidth = Math.max(1, 0.9 * s);
        ctx.beginPath(); op.slice(1, -1).forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();   // Archivolte
        const ks = Wp(cu, top + 0.02); ctx.fillStyle = shade(stone, 0.16); ctx.fillRect(ks.x - 1.5 * s, ks.y - 1 * s, 3 * s, 3 * s); }
      for (const u of [0.05, 0.33, 0.67, 0.95]) {                                         // Halbsäulen mit Licht/Schatten
        const b0 = Wp(u, 0), t0 = Wp(u, 0.86);
        ctx.fillStyle = shade(stone, 0.12); ctx.fillRect(b0.x - 1.6 * s, t0.y, 1.6 * s, b0.y - t0.y);
        ctx.fillStyle = shade(stone, -0.22); ctx.fillRect(b0.x, t0.y, 1.4 * s, b0.y - t0.y);
        ctx.fillStyle = shade(stone, 0.20); ctx.fillRect(b0.x - 2.2 * s, t0.y - 1 * s, 4.4 * s, 1.4 * s); }
      const c0 = Wp(0, 0.88), c1 = Wp(1, 0.88);                                            // Gesims über den Säulen
      ctx.strokeStyle = shade(stone, 0.22); ctx.lineWidth = Math.max(1.4, 1.8 * s); ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y); ctx.stroke();
    }

    venueVisitors(P, s, gx, gy);
    let topYt = Math.min(arc(rOut, 0.5, seatTop).y, wL.y, wR.y);
    return { cx: g.bx, topY: topYt };
  }

  const isStage = !!def.stage;
  const aFront = 0.05, aBack = 0.95;   // bei Theatern nur die vordere Hälfte als Sitzhalbrund

  // Hilfsfunktion: gefülltes Band zwischen zwei Ellipsenringen (außen→innen)
  function ring(rOut, rIn, dhOut, dhIn, fill, line) {
    const o = ellipse(rOut, rOut * 0.96, NP).map(p => raise(p, dhOut));
    const ii = ellipse(rIn, rIn * 0.96, NP).map(p => raise(p, dhIn));
    ctx.fillStyle = fill; ctx.beginPath();
    o.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    for (let i = ii.length - 1; i >= 0; i--) ctx.lineTo(ii[i].x, ii[i].y);
    ctx.closePath(); ctx.fill();
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = Math.max(1, 0.7 * s); ctx.stroke(); }
    return { o, ii };
  }

  // --- 1) Außenmauer ---
  const rOuter = 0.47;
  const rim = (a) => P(0.5 + rOuter * Math.cos(a), 0.5 + (rOuter * 0.96) * Math.sin(a));
  const gRing = ellipse(rOuter, rOuter * 0.96, NP);
  const tRing = gRing.map(p => raise(p, wallH));
  // Front-zugewandte Silhouette: dort zeigt die Außennormale zum Betrachter
  // (Radius minimal vergrößern → Bildpunkt wandert nach unten)
  const facing = (a) => { const e = 0.012;
    const p0 = rim(a);
    const p1 = P(0.5 + (rOuter + e) * Math.cos(a), 0.5 + (rOuter * 0.96 + e) * Math.sin(a));
    return (p1.y - p0.y) > 0; };
  let aMid = 0, yMax = -Infinity;                        // vorderster (tiefster) Randpunkt
  for (let i = 0; i < 720; i++) { const a = i / 720 * Math.PI * 2; const yy = rim(a).y; if (yy > yMax) { yMax = yy; aMid = a; } }
  // Sichtbare Vorderseite = Bogen zwischen dem linkesten und rechtesten Bildpunkt des Ovals (über die Front).
  // (Bei nicht-quadratischem Footprint ist das Oval im Bild schief – die Silhouette liegt an den x-Extremen.)
  let aL = 0, aR = 0, xMin = Infinity, xMax = -Infinity;
  for (let i = 0; i < 1440; i++) { const a = i / 1440 * Math.PI * 2, x = rim(a).x; if (x < xMin) { xMin = x; aL = a; } if (x > xMax) { xMax = x; aR = a; } }
  let aS = aL, aE = aR; while (aE <= aS) aE += Math.PI * 2;
  { let m = aMid; while (m < aS) m += Math.PI * 2; if (m > aE) { aS = aR; aE = aL; while (aE <= aS) aE += Math.PI * 2; } }

  // Wandfläche als gefüllter Zylinder-Umriss: Vorderkante am Boden (aS→aE) + Rückkante an der
  // Krone (über die Hinterseite zurück). Robust gegen Überlappung von Boden- und Kronen-Ellipse.
  const cup = [], SN = 56;
  for (let i = 0; i <= SN; i++) cup.push(rim(aS + (aE - aS) * i / SN));
  for (let i = 0; i <= SN; i++) cup.push(raise(rim(aE + (2 * Math.PI - (aE - aS)) * i / SN), wallH));
  if (def.arches) {                                      // Wahrzeichen: heller Steinverlauf (oben hell → unten dunkel)
    const ysB = Math.max(...gRing.map(p => p.y)), ysT = Math.min(...tRing.map(p => p.y));
    const wg = ctx.createLinearGradient(0, ysT, 0, ysB);
    wg.addColorStop(0, shade(stone, -0.10)); wg.addColorStop(1, shade(stone, -0.34));
    ctx.fillStyle = wg;
  } else {
    ctx.fillStyle = shade(stone, -0.26);
  }
  ctx.beginPath(); cup.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();

  // --- 2) Fassade ---
  if (def.arches) {
    // Echte Wahrzeichen-Fassade: mehrere Ebenen mit rundbogigen Arkaden, Pfeilern,
    // Schlusssteinen und Zwischengesimsen — darüber ein geschlossenes Attika-Geschoss.
    aS += Math.PI * 0.012; aE -= Math.PI * 0.012;          // Bögen leicht von der Silhouettenkante einrücken
    const atticH = wallH * 0.20, arcZone = wallH - atticH; // oberstes Geschoss bleibt Vollwand
    const levels = def.arcLevels || 3, bandH = arcZone / levels;
    const nArch = Math.max(10, Math.round((w + h) * 2.0));  // Bögen je Ebene, skaliert mit Größe
    const da = (aE - aS) / nArch, aHalf = da * 0.40;       // Rest zwischen den Bögen = Pfeiler

    for (let L = 0; L < levels; L++) {
      const hBot = L * bandH, hTop = (L + 1) * bandH, spring = hBot + bandH * 0.52;
      for (let k = 0; k < nArch; k++) {
        const ac = aS + da * (k + 0.5);
        // dunkle Bogenöffnung: Fuß → Kämpfer → Halbkreis → Kämpfer → Fuß
        const op = [];
        op.push(raise(rim(ac - aHalf), hBot + bandH * 0.06));
        op.push(raise(rim(ac - aHalf), spring));
        const arcN = 7;
        for (let j = 0; j <= arcN; j++) {
          const t = -1 + 2 * j / arcN;                     // -1..1 über die Bogenbreite
          const hh = spring + (hTop - bandH * 0.10 - spring) * Math.sqrt(Math.max(0, 1 - t * t));
          op.push(raise(rim(ac + t * aHalf), hh));
        }
        op.push(raise(rim(ac + aHalf), spring));
        op.push(raise(rim(ac + aHalf), hBot + bandH * 0.06));
        // Tiefe: Bogen als Tunnel durch die Außenmauer -> Laibung, dunkler Umgang, dahinter die nächste Bogenreihe
        const archAt = (r, shrink, dropTop) => { const pts = [], ah = aHalf * shrink, sp2 = spring;
          const R = a => P(0.5 + r * Math.cos(a), 0.5 + (r * 0.96) * Math.sin(a));
          pts.push(raise(R(ac - ah), hBot + bandH * 0.06)); pts.push(raise(R(ac - ah), sp2));
          for (let j = 0; j <= arcN; j++) { const t = -1 + 2 * j / arcN;
            pts.push(raise(R(ac + t * ah), sp2 + (hTop - bandH * (0.10 + dropTop) - sp2) * Math.sqrt(Math.max(0, 1 - t * t)))); }
          pts.push(raise(R(ac + ah), sp2)); pts.push(raise(R(ac + ah), hBot + bandH * 0.06)); return pts; };
        ctx.save(); ctx.beginPath(); op.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.clip();
        ctx.fillStyle = shade(stone, -0.12 + L * 0.03); poly(op);                                    // Laibung / Gewölbeleibung (Stein)
        ctx.fillStyle = 'rgba(0,0,0,.18)'; poly(archAt(rOuter - 0.012, 1.0, 0.0));                    // Kantenschatten
        ctx.fillStyle = `rgba(30,20,12,${(0.92 - L * 0.08).toFixed(3)})`; poly(archAt(rOuter - 0.034, 0.98, 0.06));   // dunkler Umgang
        const far = archAt(rOuter - 0.075, 0.70, 0.14);                                               // nächste Bogenreihe (Lichtschein)
        ctx.fillStyle = `rgba(150,130,100,${(0.30 + L * 0.06).toFixed(3)})`; poly(far);
        ctx.fillStyle = 'rgba(20,14,8,.45)'; poly(archAt(rOuter - 0.09, 0.50, 0.24));
        const fl0 = raise(rim(ac - aHalf), hBot + bandH * 0.06), fl1 = raise(rim(ac + aHalf), hBot + bandH * 0.06);   // Umgangsboden
        ctx.fillStyle = shade(stone, -0.22); poly([fl0, fl1, raise(P(0.5 + (rOuter - 0.034) * Math.cos(ac + aHalf), 0.5 + (rOuter - 0.034) * 0.96 * Math.sin(ac + aHalf)), hBot + bandH * 0.06), raise(P(0.5 + (rOuter - 0.034) * Math.cos(ac - aHalf), 0.5 + (rOuter - 0.034) * 0.96 * Math.sin(ac - aHalf)), hBot + bandH * 0.06)]);
        ctx.restore();
        ctx.strokeStyle = shade(stone, 0.16); ctx.lineWidth = Math.max(1, 0.8 * s);                 // helle Bogenkante (Archivolte)
        ctx.beginPath(); for (let j = 1; j < op.length - 1; j++) { const p = op[j]; j > 1 ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke();
        // Schlussstein über dem Bogenscheitel
        const ks = raise(rim(ac), hTop - bandH * 0.07);
        ctx.fillStyle = shade(stone, 0.14);
        ctx.beginPath();
        ctx.moveTo(ks.x - 2.2 * s, ks.y); ctx.lineTo(ks.x + 2.2 * s, ks.y);
        ctx.lineTo(ks.x + 1.4 * s, ks.y + 4 * s); ctx.lineTo(ks.x - 1.4 * s, ks.y + 4 * s);
        ctx.closePath(); ctx.fill();
      }
      // helle Pfeilerkanten zwischen den Bögen
      ctx.strokeStyle = shade(stone, 0.10); ctx.lineWidth = Math.max(1, 0.7 * s);
      for (let k = 0; k <= nArch; k++) {
        const a0 = raise(rim(aS + da * k), hBot + bandH * 0.04), a1 = raise(rim(aS + da * k), hTop - bandH * 0.04);
        ctx.beginPath(); ctx.moveTo(a0.x, a0.y); ctx.lineTo(a1.x, a1.y); ctx.stroke();
      }
      // Zwischengesims (helle Kante + dünner Schatten darunter)
      const cornice = (dh, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
        for (let k = 0; k <= nArch; k++) { const p = raise(rim(aS + da * k), hTop - dh); k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); };
      cornice(0, shade(stone, 0.20), Math.max(1.2, 1.4 * s));
      cornice(0.7, trim, Math.max(1, 1.0 * s));            // rote Zierlinie
      cornice(1.8, 'rgba(40,28,16,0.32)', Math.max(1, 0.7 * s));
    }

    // --- Attika: geschlossenes Obergeschoss mit Pilastern und schmalen Fenstern ---
    if (def.attic) {
      const aB = arcZone, aT = wallH;
      ctx.strokeStyle = 'rgba(40,28,16,0.42)'; ctx.lineWidth = Math.max(2, 2.4 * s);
      for (let k = 0; k < nArch; k++) {                    // Fensterschlitze
        const c = rim(aS + da * (k + 0.5));
        const lo = raise(c, aB + (aT - aB) * 0.22), hi = raise(c, aB + (aT - aB) * 0.80);
        ctx.beginPath(); ctx.moveTo(lo.x, lo.y); ctx.lineTo(hi.x, hi.y); ctx.stroke();
      }
      ctx.strokeStyle = shade(stone, 0.12); ctx.lineWidth = Math.max(1, 0.7 * s);
      for (let k = 0; k <= nArch; k++) {                   // Pilaster-Andeutung
        const p0 = raise(rim(aS + da * k), aB), p1 = raise(rim(aS + da * k), aT);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      // rote Zierbänder oben und unten an der Attika
      for (const hb of [aB + (aT - aB) * 0.10, aT - (aT - aB) * 0.10]) {
        ctx.strokeStyle = trim; ctx.lineWidth = Math.max(1, 1.0 * s); ctx.beginPath();
        for (let k = 0; k <= nArch; k++) { const p = raise(rim(aS + da * k), hb); k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke();
      }
    }
  } else {
    // einfache Variante (Theater/Amphitheater): angedeutete Bogenöffnungen als Linien
    const archRows = def.arcade2 ? 2 : 1;
    const nArch = (w + h) * 3;
    for (let r = 0; r < archRows; r++) {
      const v0 = r / archRows, v1 = (r + 0.72) / archRows;
      for (let k = 0; k < nArch; k++) {
        const a = Math.PI * (0.08 + 0.84 * (k + 0.5) / nArch);
        const cu = 0.5 + rOuter * Math.cos(a), cv = 0.5 + (rOuter * 0.96) * Math.sin(a);
        if (cv < 0.5) continue;
        const base = P(cu, cv);
        const top = raise(base, wallH * (1 - v0)), bot = raise(base, wallH * (1 - v1));
        ctx.strokeStyle = 'rgba(40,28,16,0.5)'; ctx.lineWidth = Math.max(1.2, 1.6 * s);
        ctx.beginPath(); ctx.moveTo(bot.x, bot.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      }
    }
  }
  // Gesims auf der Mauerkrone
  ctx.strokeStyle = shade(stone, 0.18); ctx.lineWidth = Math.max(1.4, 1.8 * s);
  ctx.beginPath(); tRing.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();

  // --- 3) Sitzränge (cavea): konzentrische Ellipsen, von außen/hoch nach innen/tief ---
  // Innenraum auf die Mauerkrone (tRing) clippen: so erscheint die cavea NUR durch die
  // Öffnung — vordere/seitliche Ränge, die projektiv unter die Krone fallen, verdeckt die Wand.
  ctx.save();
  ctx.beginPath(); tRing.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.clip();
  // innere Mauerfläche (Brüstung) liefert jetzt der Wand-Vollkörper; hier nur das Zierband am Fuß.
  const tiers = def.tiers, rInner = 0.20, seatTop = wallH - rimDrop;
  // feine Sitzränge + Treppengänge + Ausgänge über die gemeinsame Routine (voller Ring)
  const ringPt = (r, t, dh) => { const a = t * Math.PI * 2;
    return raise(P(0.5 + r * Math.cos(a), 0.5 + (r * 0.96) * Math.sin(a)), dh); };
  paintCavea(ringPt, NP, rOuter, rInner, seatTop, Math.max(8, tiers * 3),
             Math.max(8, Math.round((w + h) * 2)),
             [{ t: 0.30, w: 0.020 }, { t: 0.42, w: 0.020 }, { t: 0.58, w: 0.020 }, { t: 0.70, w: 0.020 }], true);
  if (def.trim) {                                          // rotes Zierband am Brüstungsfuß (oberste Stufenkante)
    const lip = ellipse(rOuter, rOuter * 0.96, NP).map(p => raise(p, seatTop));
    ctx.strokeStyle = def.trim; ctx.lineWidth = Math.max(1.2, 1.3 * s);
    ctx.beginPath(); lip.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
  }

  // --- 4) Sandarena in der Mitte (innerste, tiefste Fläche → zuletzt) ---
  const arena = ellipse(rInner, rInner * 0.96, NP).map(p => raise(p, 2));
  ctx.fillStyle = '#cdb784'; ctx.beginPath();
  arena.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(88,68,38,0.55)'; ctx.lineWidth = Math.max(1, 1.0 * s); ctx.stroke();

  // --- 4b) rote Podiumsmauer: trennt die Ränge deutlich von der Arena, mit dunklen Torbögen ---
  {
    const arenaH = 2, podH = arenaH + Math.max(5, seatTop * 0.17);
    const red = def.trim || '#b23a2c';
    const ringAt = (r, dh) => ellipse(r, r * 0.96, NP).map(p => raise(p, dh));
    const wptR = (a, dh) => raise(P(0.5 + rInner * Math.cos(a), 0.5 + (rInner * 0.96) * Math.sin(a)), dh);
    const top = ringAt(rInner, podH), bot = ringAt(rInner, arenaH);
    // Wandkörper als senkrechte Segment-Quads (nur die Lateralfläche, Arena bleibt frei)
    for (let i = 0; i < NP; i++) { const j = (i + 1) % NP;
      const a = top[i], b = top[j], c = bot[j], d = bot[i];
      const front = (d.y + c.y) > (a.y + b.y);            // unteres Segment näher → Innenfläche heller
      ctx.fillStyle = shade(red, front ? -0.04 : 0.06);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
    }
    // dunkle Torbögen (Ausgänge) in der Mauer
    const gates = [0.05, 0.18, 0.55, 0.68], gw = 0.030, springF = 0.46, topF = 0.88;
    for (const gt of gates) {
      const ac = gt * Math.PI * 2;
      const sp = arenaH + (podH - arenaH) * springF, hT = arenaH + (podH - arenaH) * topF;
      const aL = ac - gw * Math.PI * 2, aR = ac + gw * Math.PI * 2;
      const op = [wptR(aL, arenaH), wptR(aL, sp)];
      for (let k = 0; k <= 8; k++) { const a = aL + (aR - aL) * k / 8;
        op.push(wptR(a, sp + (hT - sp) * Math.sin(Math.PI * k / 8))); }
      op.push(wptR(aR, sp)); op.push(wptR(aR, arenaH));
      ctx.fillStyle = 'rgba(20,12,7,0.80)'; ctx.beginPath();
      op.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
    }
    // helles Kranzgesims oben + Schattenfuge unten
    ctx.strokeStyle = shade(red, 0.22); ctx.lineWidth = Math.max(1.3, 1.6 * s);
    ctx.beginPath(); top.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,20,12,0.5)'; ctx.lineWidth = Math.max(1, 1.0 * s);
    ctx.beginPath(); bot.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
  }
  { const tile = grid[gy] && grid[gy][gx], on = tile && tile.staffed && (typeof activity !== 'function' || activity('arena') > 0.5), c0 = raise(P(0.43, 0.43), 2), ph = animT * 5 + gx;
    if (on) { gladiator(c0.x - 4.5 * s, c0.y + 1 * s, s, 1, ph, true); gladiator(c0.x + 4.5 * s, c0.y - 0.5 * s, s, -1, ph + Math.PI, false);
      if (kind === 'colosseum') { const a = animT * 0.9 + gx, lp = raise(P(0.45 + 0.09 * Math.cos(a), 0.45 + 0.08 * Math.sin(a)), 2);
        lion(lp.x, lp.y, s, Math.sin(a) > 0 ? -1 : 1, animT * 6); } }
    else drawWorker(c0.x, c0.y + 2 * s, s, gx + gy, '#9a8a6a', 'sweep'); }                              // Sand wird geharkt
  ctx.restore();   // Innenraum-Clip aufheben (Bühne/Banner/Masten danach unbeschnitten)

  // --- 5) Theater-Variante: hohe Bühnenwand (scaenae frons) an der hinteren (N-)Kante ---
  if (isStage) {
    const bl = lerp(g.W, g.N, 0.5), br = lerp(g.N, g.E, 0.5);   // hintere Dachfirst-Linie grob
    const wallTop = def.h * 1.05;
    const A = raise(P(0.30, 0.16), 0), B = raise(P(0.70, 0.16), 0);
    const At = raise(A, wallTop), Bt = raise(B, wallTop);
    ctx.fillStyle = shade(stone, 0.04); poly([A, B, Bt, At]);
    ctx.strokeStyle = shade(stone, -0.22); ctx.lineWidth = Math.max(1, 1 * s);
    for (let k = 1; k <= 3; k++) { const u = k / 4; const c0 = raise(lerp(A, B, u), 4), c1 = raise(lerp(A, B, u), wallTop - 3);
      ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y); ctx.stroke(); }
  }

  // --- 6) Velarium: animiertes rotes Sonnensegel + Masten rund um den oberen Rand ---
  let topY = Math.min(...tRing.map(p => p.y));
  if (def.velarium) {
    const nM = Math.max(14, Math.round((w + h) * 2));
    const mast = (a) => raise(P(0.5 + rOuter * Math.cos(a), 0.5 + (rOuter * 0.96) * Math.sin(a)), wallH);

    // Öffnungsgrad 0..1 — meist geschlossen, spannt sich "ab und zu" auf und wieder zu.
    const clock = (typeof animT !== 'undefined') ? animT : 0;
    const off = ((gx * 7 + gy * 13) % 19);                 // Versatz: mehrere Kolosseen laufen nicht synchron
    const T = 24;                                          // Periode in animT-Einheiten (~Sekunden)
    const ph = ((((clock + off) % T) + T) % T) / T;
    const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
    let vel = 0;
    if (ph < 0.40) vel = 0;
    else if (ph < 0.50) vel = sm((ph - 0.40) / 0.10);
    else if (ph < 0.80) vel = 1;
    else if (ph < 0.90) vel = 1 - sm((ph - 0.80) / 0.10);
    else vel = 0;
    // mit Tag & Nacht: Segel ist während der Spiele aufgespannt, abends wird es eingeholt
    if (typeof activity === 'function' && ENV.dayOn) vel = activity('arena') * (grid[gy][gx].staffed ? 1 : 0);

    if (vel > 0.001) {                                     // Segeltuch ringförmig nach innen aufspannen (Mitte offen)
      ctx.save();
      ctx.beginPath(); tRing.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.clip();
      const rIn = rOuter - (rOuter - 0.30) * vel;
      const inner = (a) => raise(P(0.5 + rIn * Math.cos(a), 0.5 + (rIn * 0.96) * Math.sin(a)), wallH - 3 * vel);
      for (let k = 0; k < nM; k++) {
        const a0 = (k / nM) * Math.PI * 2, a1 = ((k + 1) / nM) * Math.PI * 2;
        ctx.fillStyle = (k % 2) ? 'rgba(178,58,44,0.62)' : 'rgba(150,42,34,0.62)';  // rote Bahnen, leicht alternierend
        poly([mast(a0), mast(a1), inner(a1), inner(a0)]);
      }
      ctx.strokeStyle = 'rgba(110,26,20,0.5)'; ctx.lineWidth = Math.max(1, 0.8 * s);  // innerer Saum
      ctx.beginPath();
      for (let k = 0; k <= nM; k++) { const p = inner((k / nM) * Math.PI * 2); k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
      ctx.closePath(); ctx.stroke();
      ctx.restore();
    }

    // Halteseile: von jeder Mastspitze durchhängend zum zentralen Seilring über der Arena
    { const rRing = vel > 0.001 ? (rOuter - (rOuter - 0.30) * vel) : 0.16, ringH = wallH - 1 - 3 * vel;
      const ringPt = a => raise(P(0.5 + rRing * Math.cos(a), 0.5 + (rRing * 0.96) * Math.sin(a)), ringH);
      ctx.strokeStyle = 'rgba(70,48,28,.55)'; ctx.lineWidth = Math.max(0.6, 0.5 * s);
      for (let k = 0; k < nM; k++) { const a = (k / nM) * Math.PI * 2, b = mast(a), tip = { x: b.x, y: b.y - 6 * s }, e = ringPt(a);
        const mx = (tip.x + e.x) / 2, my = (tip.y + e.y) / 2 + (2.5 + 2 * (1 - vel)) * s;        // Durchhang
        ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo(mx, my, e.x, e.y); ctx.stroke(); }
      if (vel <= 0.001) { ctx.strokeStyle = 'rgba(70,48,28,.7)'; ctx.lineWidth = Math.max(0.8, 0.8 * s); ctx.beginPath();   // Seilring
        for (let k = 0; k <= 32; k++) { const p = ringPt((k / 32) * Math.PI * 2); k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.closePath(); ctx.stroke(); } }
    // Masten rund um den ganzen Rand (die Tragmasten des Segels)
    ctx.lineWidth = Math.max(1.2, 1.3 * s);
    for (let k = 0; k < nM; k++) {
      const base = mast((k / nM) * Math.PI * 2), tip = { x: base.x, y: base.y - 6 * s };
      ctx.strokeStyle = shade(stone, -0.34);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(tip.x, tip.y, 1.1 * s, 0, Math.PI * 2); ctx.fill();
      topY = Math.min(topY, tip.y);
    }
  }

  venueVisitors(P, s, gx, gy);
  return { cx: g.bx, topY };
}

// Grube mit abgetreppten Abbauwänden, Arbeiter mit Spitzhacke, Schutt; optional Hebebock mit pendelndem Block
function pitDetail(gr, floorCol, faceCol, seed, crane, blockCol) {
  const s = cam.scale, ctr = { x: gr.cx, y: gr.cy + 1 * s };
  const I = (p, k, dy) => ({ x: ctr.x + (p.x - ctr.x) * k, y: ctr.y + (p.y - ctr.y) * k + dy * s });
  // drei Abbaustufen: jede Stufe tiefer und kleiner, hintere Wände sichtbar (NW hell, NE dunkler)
  const steps = [[0.80, 0.5], [0.62, 2.4], [0.44, 4.4]];
  for (let i = 0; i < steps.length; i++) {
    const [k, dy] = steps[i], [k2, dy2] = steps[Math.min(i + 1, 2)];
    const a = [I(gr.Nt, k, dy), I(gr.Et, k, dy), I(gr.St, k, dy), I(gr.Wt, k, dy)];
    ctx.fillStyle = shade(floorCol, -0.06 * i); poly(a);
    if (i < 2) { const b = [I(gr.Nt, k2, dy2), I(gr.Et, k2, dy2), I(gr.St, k2, dy2), I(gr.Wt, k2, dy2)];
      ctx.fillStyle = shade(faceCol, 0.04); poly([a[3], a[0], b[0], b[3]]);                  // NW-Wand (beleuchtet)
      ctx.fillStyle = shade(faceCol, -0.22); poly([a[0], a[1], b[1], b[0]]);                 // NE-Wand (Schatten)
      ctx.strokeStyle = 'rgba(30,22,14,.35)'; ctx.lineWidth = Math.max(1, 0.6 * s);          // Abbauspuren
      for (let t = 0.2; t < 1; t += 0.2) { const p = lerp(a[3], a[0], t), q = lerp(b[3], b[0], t); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); } }
  }
  ctx.fillStyle = shade(faceCol, -0.3);                                                       // Schutt/Splitt
  for (let i = 0; i < 10; i++) { const u = rng2(seed + i, seed * 3 + i), v = rng2(seed * 5 + i, seed + i * 7);
    const p = { x: ctr.x + (u - 0.5) * 22 * s, y: ctr.y + 3 * s + (v - 0.5) * 9 * s }; ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.9 * s, 0.6 * s, 0, 0, 7); ctx.fill(); }
  drawHarvester(ctr.x - 4 * s, ctr.y + 5 * s, s * 0.8, seed);                                 // Arbeiter mit Hacke
  if (crane) {                                                                                 // Hebebock + pendelnder Block am Seil
    const ax = gr.cx + 6 * s, ay = gr.Nt.y + 1 * s, sw = Math.sin(animT * 1.3 + seed) * 1.2 * s;
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1.6, 2 * s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ax - 5 * s, ay + 10 * s); ctx.lineTo(ax, ay - 7 * s); ctx.lineTo(ax + 5 * s, ay + 10 * s); ctx.stroke();
    ctx.lineWidth = Math.max(1, 1.2 * s); ctx.beginPath(); ctx.moveTo(ax, ay - 7 * s); ctx.lineTo(ax - 7 * s, ay - 4 * s); ctx.stroke();   // Ausleger
    ctx.strokeStyle = 'rgba(60,40,20,.8)'; ctx.lineWidth = Math.max(1, 0.6 * s);
    ctx.beginPath(); ctx.moveTo(ax - 7 * s, ay - 4 * s); ctx.lineTo(ax - 7 * s + sw, ay + 4 * s); ctx.stroke();
    ctx.lineCap = 'butt';
    miniCube(ax - 7 * s + sw, ay + 7 * s, 2.6 * s, 2.6 * s, blockCol[0], blockCol[1], blockCol[2]);
    ctx.fillStyle = '#6e4a2a'; ctx.beginPath(); ctx.arc(ax - 1.5 * s, ay + 8 * s, 1.8 * s, 0, 7); ctx.fill();          // Seiltrommel
  }
}
function drawClaypit(gx, gy, baseLift) {
  const s = cam.scale, rim = '#9c7b4e', brickCol = '#a4593d';
  const g0 = isoCorners(gx, gy, baseLift, 0), gr = isoCorners(gx, gy, baseLift, 4);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.18)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetX = 8 * s; ctx.shadowOffsetY = 4 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([g0.W, g0.S, g0.E, g0.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(g0.W.x, gr.Wt.y, g0.S.x, g0.S.y);
  gSW.addColorStop(0, shade(brickCol, -0.05)); gSW.addColorStop(1, shade(brickCol, -0.18));
  ctx.fillStyle = gSW; poly([g0.W, g0.S, gr.St, gr.Wt]);
  const gSE = ctx.createLinearGradient(g0.S.x, gr.St.y, g0.E.x, g0.E.y);
  gSE.addColorStop(0, shade(brickCol, -0.28)); gSE.addColorStop(1, shade(brickCol, -0.42));
  ctx.fillStyle = gSE; poly([g0.S, g0.E, gr.Et, gr.St]);
  wallBrickLines(g0.W, g0.S, gr.Wt, gr.St, 2, 'rgba(60,20,10,0.25)', s);
  wallBrickLines(g0.S, g0.E, gr.St, gr.Et, 2, 'rgba(40,10,5,0.30)', s);
  ctx.fillStyle = shade(rim, -0.05); poly([gr.Nt, gr.Et, gr.St, gr.Wt]);
  pitDetail(gr, '#7a5634', '#9c6a40', gx * 3 + gy * 11, false);
  ctx.fillStyle = 'rgba(70,110,140,.55)'; ctx.beginPath(); ctx.ellipse(gr.cx + 3 * s, gr.cy + 4.5 * s, 3.2 * s, 1.4 * s, 0, 0, 7); ctx.fill();   // Wasserlache
  for (const [dx, dy, r] of [[7, -3, 3.2], [9.5, -1, 2.4]]) {                                          // Lehmhaufen am Rand
    ctx.fillStyle = '#9c6a40'; ctx.beginPath(); ctx.ellipse(gr.cx + dx * s, gr.cy + dy * s, r * s, r * 0.6 * s, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#b8824e'; ctx.beginPath(); ctx.ellipse(gr.cx + (dx - 0.8) * s, gr.cy + (dy - 0.5) * s, r * 0.5 * s, r * 0.3 * s, 0, Math.PI, 0); ctx.fill(); }
  return { cx: gr.cx, topY: gr.Nt.y };
}

// kleines Tongefäß für Regal/Hof (kind: 'amph' | 'bowl' | 'jar'), scl skaliert zusätzlich
function potShape(x, y, col, kind, s, scl) {
  scl = scl || 1; const k = s * scl;
  if (kind === 'bowl') {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x - 2.6 * k, y); ctx.quadraticCurveTo(x, y + 2.2 * k, x + 2.6 * k, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(col, -0.22); ctx.beginPath(); ctx.ellipse(x, y, 2.6 * k, 0.7 * k, 0, 0, 7); ctx.fill();
  } else if (kind === 'jar') {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y - 2 * k, 2.3 * k, 2.4 * k, 0, 0, 7); ctx.fill();
    ctx.fillStyle = shade(col, -0.2); ctx.fillRect(x - 1.2 * k, y - 4.7 * k, 2.4 * k, 1 * k);
    ctx.fillStyle = 'rgba(255,235,205,0.20)'; ctx.beginPath(); ctx.ellipse(x - 0.8 * k, y - 2.4 * k, 0.6 * k, 1.4 * k, 0, 0, 7); ctx.fill();
  } else { // Amphore
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - 0.7 * k, y - 6 * k);
    ctx.lineTo(x + 0.7 * k, y - 6 * k);
    ctx.lineTo(x + 0.9 * k, y - 4.4 * k);
    ctx.quadraticCurveTo(x + 2.5 * k, y - 3.2 * k, x + 1.3 * k, y - 0.5 * k);
    ctx.quadraticCurveTo(x, y + 0.5 * k, x - 1.3 * k, y - 0.5 * k);
    ctx.quadraticCurveTo(x - 2.5 * k, y - 3.2 * k, x - 0.9 * k, y - 4.4 * k);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(col, -0.18); ctx.lineWidth = Math.max(1, 0.7 * k);
    ctx.beginPath(); ctx.arc(x - 1.2 * k, y - 4.5 * k, 1 * k, -0.5, 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 1.2 * k, y - 4.5 * k, 1 * k, Math.PI - 1.9, Math.PI + 0.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,235,205,0.22)'; ctx.beginPath(); ctx.ellipse(x - 0.5 * k, y - 3 * k, 0.6 * k, 1.7 * k, 0, 0, 7); ctx.fill();
  }
}

function drawPottery(gx, gy, baseLift) {
  const s = cam.scale, wall = '#caa46e', roof = '#b15f3a', terra = '#b3672f';
  const h = 10;
  // Gebäude = kompaktes Brennhaus im HINTEREN Teil der Kachel; davor bleibt der Hof frei
  const bl = (baseLift || 0) * s, hh = h * s;
  const u0 = 0.16, v0 = 0.06, u1 = 0.74, v1 = 0.52;
  const mN = project(gx + u0, gy + v0), mE = project(gx + u1, gy + v0),
        mS = project(gx + u1, gy + v1), mW = project(gx + u0, gy + v1);
  [mN, mE, mS, mW].forEach(p => p.y -= bl);
  const c = {
    N: mN, E: mE, S: mS, W: mW,
    Nt: { x: mN.x, y: mN.y - hh }, Et: { x: mE.x, y: mE.y - hh },
    St: { x: mS.x, y: mS.y - hh }, Wt: { x: mW.x, y: mW.y - hh },
    cx: (mN.x + mS.x) / 2, cy: (mN.y + mS.y) / 2 - hh,
    bx: (mN.x + mE.x + mS.x + mW.x) / 4, by: (mN.y + mE.y + mS.y + mW.y) / 4
  };
  // Schatten
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 7 * s; ctx.shadowOffsetX = 8 * s; ctx.shadowOffsetY = 5 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  // Wände (Backstein-Brennhaus)
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.05)); gSW.addColorStop(1, shade(wall, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.22)); gSE.addColorStop(1, shade(wall, -0.38));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  wallBrickLines(c.W, c.S, c.Wt, c.St, 2, 'rgba(130, 65, 45, 0.38)', s);
  wallBrickLines(c.S, c.E, c.St, c.Et, 2, 'rgba(95, 45, 30, 0.44)', s);

  // --- glühendes Brennofen-Maul in der SE-Wand (flackernd) ---
  const kb = lerp(c.S, c.E, 0.58), kt = lerp(c.St, c.Et, 0.58);
  const kx = (kb.x + kt.x) / 2, ky = (kb.y + kt.y) / 2 + 0.5 * s;
  const flick = 0.55 + 0.30 * Math.abs(Math.sin(animT * 4.3 + 1.1));
  ctx.fillStyle = 'rgba(35,20,12,0.92)'; ctx.beginPath(); ctx.arc(kx, ky, 2.4 * s, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(245,150,55,' + flick.toFixed(2) + ')'; ctx.beginPath(); ctx.arc(kx, ky, 1.6 * s, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,228,150,' + (flick * 0.9).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(kx, ky - 0.2 * s, 0.8 * s, Math.PI, 0); ctx.closePath(); ctx.fill();

  // Dach
  const topY = hipRoof(c, roof, 6, true);

  // --- Schornstein + driftender, aufsteigender Rauch ---
  const ch = lerp(c.N, c.E, 0.42);
  ctx.fillStyle = shade(roof, -0.35); ctx.fillRect(ch.x - 1.4 * s, topY - 5 * s, 2.8 * s, 5 * s);
  ctx.fillStyle = shade(roof, -0.55); ctx.fillRect(ch.x - 1.4 * s, topY - 5 * s, 2.8 * s, 1.1 * s);
  for (let i = 0; i < 4; i++) {
    const t = (animT * 0.55 + i * 0.27) % 1;          // Aufstiegsphase 0..1
    const a = (1 - t) * 0.30;
    const yy = topY - 5 * s - t * 15 * s;
    const xx = ch.x + Math.sin(animT * 1.1 + i * 1.7) * 2.0 * s + t * 3 * s;
    const r = (1.3 + t * 3.0) * s;
    ctx.fillStyle = 'rgba(120,112,104,' + a.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(xx, yy, r, 0, 7); ctx.fill();
  }

  // ====== offener Werkhof in der freien Kachel-Vorderhälfte (vor dem Brennhaus) ======
  const F = isoCorners(gx, gy, baseLift, 0);          // volle Kachel als Bezug
  const bx = F.bx;                                    // Kachelmitte (X)
  const fy = (c.S.y + F.S.y) / 2 + 1 * s;             // zwischen Gebäudefront und Kachel-Vorderecke
  // gestampfter Lehmboden als Untergrund
  ctx.fillStyle = 'rgba(120,95,68,0.30)';
  ctx.beginPath(); ctx.ellipse(bx, fy + 5 * s, 18 * s, 8 * s, 0, 0, 7); ctx.fill();

  // --- Tonklumpen + Wasserschale (links) ---
  const cxp = bx - 11 * s, cyp = fy + 6 * s;
  ctx.fillStyle = '#7a6a55'; ctx.beginPath(); ctx.ellipse(cxp, cyp, 4 * s, 2.6 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8d7d66'; ctx.beginPath(); ctx.ellipse(cxp - 0.6 * s, cyp - 1.3 * s, 2.6 * s, 1.6 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5e7a86'; ctx.beginPath(); ctx.ellipse(cxp + 5.5 * s, cyp + 1.8 * s, 2.4 * s, 1.5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#9ec6d8'; ctx.beginPath(); ctx.ellipse(cxp + 5.5 * s, cyp + 1.5 * s, 1.6 * s, 1 * s, 0, 0, 7); ctx.fill();

  // --- Trockengestell mit fertigen Gefäßen (rechts) ---
  const rx = bx + 12 * s, ry = fy + 1 * s;
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1.4, 1.7 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rx - 6.5 * s, ry + 6 * s); ctx.lineTo(rx - 6.5 * s, ry - 9 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(rx + 6.5 * s, ry + 5 * s); ctx.lineTo(rx + 6.5 * s, ry - 10 * s); ctx.stroke();
  ctx.lineCap = 'butt';
  for (const yy of [ry - 1.5 * s, ry - 9 * s]) {
    ctx.strokeStyle = '#7d5733'; ctx.lineWidth = Math.max(1.6, 2.0 * s);
    ctx.beginPath(); ctx.moveTo(rx - 7.5 * s, yy + 1 * s); ctx.lineTo(rx + 7.5 * s, yy - 1 * s); ctx.stroke();
  }
  potShape(rx - 4 * s, ry - 9.0 * s, terra, 'amph', s, 0.9);
  potShape(rx - 0.3 * s, ry - 9.4 * s, '#9c5a2c', 'bowl', s, 1.0);
  potShape(rx + 3.8 * s, ry - 9.8 * s, '#c47a3a', 'jar', s, 0.9);
  potShape(rx - 3.6 * s, ry - 1.5 * s, '#a85834', 'jar', s, 0.95);
  potShape(rx + 0.4 * s, ry - 2.0 * s, terra, 'amph', s, 0.9);
  potShape(rx + 4.2 * s, ry - 2.4 * s, '#8f5128', 'bowl', s, 1.0);

  // --- Töpfer an der drehenden Scheibe (Mittelpunkt des Hofs) ---
  const wx = bx - 3 * s, wy = fy - 1 * s;
  const lean = Math.sin(animT * 2.0) * 0.7 * s;                 // sanftes Wiegen
  // Rumpf (sitzend)
  ctx.fillStyle = '#9c6b3f';
  ctx.beginPath();
  ctx.moveTo(wx - 3.4 * s + lean, wy - 10 * s);
  ctx.lineTo(wx + 3.4 * s + lean, wy - 10 * s);
  ctx.lineTo(wx + 2.7 * s, wy - 1 * s);
  ctx.lineTo(wx - 2.7 * s, wy - 1 * s);
  ctx.closePath(); ctx.fill();
  // Kopf + Haar
  ctx.fillStyle = '#caa07a'; ctx.beginPath(); ctx.arc(wx + lean, wy - 12.2 * s, 2.3 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a3220'; ctx.beginPath(); ctx.arc(wx + lean, wy - 12.9 * s, 2.3 * s, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();

  // Drehscheibe vor dem Töpfer (rotierend)
  const dx0 = wx + 2 * s, dy0 = wy - 0.5 * s;
  ctx.fillStyle = '#6e4a2a'; ctx.fillRect(dx0 - 1.8 * s, dy0, 3.6 * s, 7 * s);       // Ständer
  ctx.fillStyle = '#7d5733'; ctx.beginPath(); ctx.ellipse(dx0, dy0, 6.6 * s, 3.3 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(225,200,160,0.45)'; ctx.lineWidth = Math.max(1, 0.9 * s); ctx.beginPath(); ctx.ellipse(dx0, dy0, 6.6 * s, 3.3 * s, 0, 0, 7); ctx.stroke();
  const rot = animT * 6.0;                                                          // schnelle Rotation
  ctx.strokeStyle = 'rgba(48,30,16,0.55)'; ctx.lineWidth = Math.max(1, 1.0 * s);
  for (let k = 0; k < 4; k++) { const a = rot + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(dx0, dy0); ctx.lineTo(dx0 + Math.cos(a) * 6.6 * s, dy0 + Math.sin(a) * 3.3 * s); ctx.stroke(); }
  ctx.fillStyle = 'rgba(40,26,14,0.8)'; ctx.beginPath(); ctx.arc(dx0, dy0, 1.2 * s, 0, 7); ctx.fill();

  // entstehender Topf auf der Scheibe (wächst/formt sich)
  const grow = Math.sin(animT * 1.3) * 0.5 + 0.5;       // 0..1
  const ph = (4.2 + grow * 3.0) * s;                    // Höhe
  const pw = (2.8 + (1 - grow) * 1.1) * s;              // Bauchweite
  ctx.fillStyle = terra;
  ctx.beginPath();
  ctx.moveTo(dx0 - 1.9 * s, dy0 - 1 * s);
  ctx.quadraticCurveTo(dx0 - pw, dy0 - ph * 0.5, dx0 - 1.2 * s, dy0 - ph);
  ctx.lineTo(dx0 + 1.2 * s, dy0 - ph);
  ctx.quadraticCurveTo(dx0 + pw, dy0 - ph * 0.5, dx0 + 1.9 * s, dy0 - 1 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(terra, -0.28); ctx.beginPath(); ctx.ellipse(dx0, dy0 - ph, 1.2 * s, 0.5 * s, 0, 0, 7); ctx.fill(); // offene Mündung
  ctx.fillStyle = 'rgba(255,235,205,0.24)'; ctx.beginPath(); ctx.ellipse(dx0 - 0.8 * s, dy0 - ph * 0.55, 0.8 * s, ph * 0.32, 0, 0, 7); ctx.fill();

  // Arme/Hände am Topf (leichtes Bewegen)
  const hb = Math.sin(animT * 3.0) * 0.7 * s;
  ctx.strokeStyle = '#caa07a'; ctx.lineWidth = Math.max(1.4, 1.8 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(wx - 2.7 * s + lean, wy - 8 * s); ctx.lineTo(dx0 - 1.2 * s, dy0 - ph + 0.5 * s + hb); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(wx + 2.7 * s + lean, wy - 8 * s); ctx.lineTo(dx0 + 1.2 * s, dy0 - ph + 0.5 * s - hb); ctx.stroke();
  ctx.lineCap = 'butt';

  // fertige Amphoren ganz vorn abgestellt
  potShape(bx - 1 * s, fy + 9 * s, terra, 'amph', s, 1.2);
  potShape(bx + 3.5 * s, fy + 9.5 * s, '#9c5a2c', 'amph', s, 1.05);

  return { cx: c.cx, topY };
}

function drawWorkshop(gx, gy, baseLift) {
  const s = cam.scale, wall = '#c8a36a', roof = '#7a4f2c', woodc = '#9c6a3a';
  const h = 10;
  // Werkhaus im HINTEREN Teil der Kachel; davor bleibt der Werkhof frei
  const bl = (baseLift || 0) * s, hh = h * s;
  const u0 = 0.16, v0 = 0.06, u1 = 0.74, v1 = 0.52;
  const mN = project(gx + u0, gy + v0), mE = project(gx + u1, gy + v0),
        mS = project(gx + u1, gy + v1), mW = project(gx + u0, gy + v1);
  [mN, mE, mS, mW].forEach(p => p.y -= bl);
  const c = {
    N: mN, E: mE, S: mS, W: mW,
    Nt: { x: mN.x, y: mN.y - hh }, Et: { x: mE.x, y: mE.y - hh },
    St: { x: mS.x, y: mS.y - hh }, Wt: { x: mW.x, y: mW.y - hh },
    cx: (mN.x + mS.x) / 2, cy: (mN.y + mS.y) / 2 - hh,
    bx: (mN.x + mE.x + mS.x + mW.x) / 4, by: (mN.y + mE.y + mS.y + mW.y) / 4
  };
  // Schatten
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 7 * s; ctx.shadowOffsetX = 8 * s; ctx.shadowOffsetY = 5 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  // Waende (Holzfachwerk)
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.05)); gSW.addColorStop(1, shade(wall, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.22)); gSE.addColorStop(1, shade(wall, -0.38));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  // Plankenfugen + Fachwerk
  wallBrickLines(c.W, c.S, c.Wt, c.St, 2, 'rgba(90, 60, 35, 0.40)', s);
  wallBrickLines(c.S, c.E, c.St, c.Et, 2, 'rgba(70, 45, 26, 0.46)', s);
  ctx.strokeStyle = 'rgba(80,52,30,0.42)'; ctx.lineWidth = Math.max(1, 0.8 * s);
  for (const f of [0.32, 0.66]) { const a = lerp(c.W, c.S, f), b = lerp(c.Wt, c.St, f);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  // kleines Werkstattfenster in der SE-Wand
  const wb = lerp(c.S, c.E, 0.56), wt = lerp(c.St, c.Et, 0.56);
  const wx0 = (wb.x + wt.x) / 2, wy0 = (wb.y + wt.y) / 2 - 3.2 * s;
  ctx.fillStyle = 'rgba(40,28,16,0.85)'; ctx.fillRect(wx0 - 1.7 * s, wy0 - 1.7 * s, 3.4 * s, 3.4 * s);
  ctx.strokeStyle = shade(woodc, -0.3); ctx.lineWidth = Math.max(1, 0.7 * s);
  ctx.strokeRect(wx0 - 1.7 * s, wy0 - 1.7 * s, 3.4 * s, 3.4 * s);
  ctx.beginPath(); ctx.moveTo(wx0, wy0 - 1.7 * s); ctx.lineTo(wx0, wy0 + 1.7 * s); ctx.moveTo(wx0 - 1.7 * s, wy0); ctx.lineTo(wx0 + 1.7 * s, wy0); ctx.stroke();
  // Dach
  const topY = hipRoof(c, roof, 6, true);

  // ====== offener Werkhof in der freien Kachel-Vorderhaelfte ======
  const F = isoCorners(gx, gy, baseLift, 0);
  const bx = F.bx;
  const fy = (c.S.y + F.S.y) / 2 + 1 * s;
  // Boden + Saegespaene
  ctx.fillStyle = 'rgba(120,95,68,0.30)';
  ctx.beginPath(); ctx.ellipse(bx, fy + 5 * s, 18 * s, 8 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(214,184,128,0.40)';
  for (let i = 0; i < 7; i++) { const a = hash01(gx * 7 + i, gy * 3 + i * 5);
    const sx = bx + (a - 0.5) * 26 * s, sy = fy + 4 * s + hash01(i, gx + gy) * 7 * s;
    ctx.beginPath(); ctx.ellipse(sx, sy, 1.2 * s, 0.5 * s, a * 6, 0, 7); ctx.fill(); }

  // --- Holzstapel (links) ---
  const lx = bx - 12 * s, ly = fy + 5 * s;
  for (let row = 0; row < 2; row++) for (let k = 0; k < 3 - row; k++) {
    const px = lx + k * 2.6 * s + row * 1.3 * s, py = ly - row * 2.0 * s;
    ctx.fillStyle = shade(woodc, 0.04); ctx.beginPath(); ctx.ellipse(px, py, 1.4 * s, 1.4 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#caa173'; ctx.beginPath(); ctx.arc(px, py, 0.9 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(110,75,40,0.6)'; ctx.lineWidth = Math.max(1, 0.4 * s); ctx.beginPath(); ctx.arc(px, py, 0.45 * s, 0, 7); ctx.stroke();
  }

  // --- fertiger Stuhl (rechts) ---
  const cx2 = bx + 12 * s, cy2 = fy + 5 * s;
  ctx.fillStyle = shade(woodc, -0.05); ctx.fillRect(cx2 - 2.4 * s, cy2 - 1.2 * s, 4.8 * s, 1.6 * s);
  ctx.fillStyle = woodc; ctx.fillRect(cx2 + 1.2 * s, cy2 - 6 * s, 1.4 * s, 5 * s);
  ctx.fillStyle = shade(woodc, -0.12);
  ctx.fillRect(cx2 - 2.2 * s, cy2 + 0.4 * s, 1.2 * s, 3.4 * s);
  ctx.fillRect(cx2 + 1.2 * s, cy2 + 0.4 * s, 1.2 * s, 3.4 * s);
  for (const ry of [cy2 - 4.4 * s, cy2 - 2.8 * s]) { ctx.fillRect(cx2 + 1.3 * s, ry, 1.2 * s, 0.8 * s); }

  // --- Werkbank mit saegendem Schreiner (Mitte) ---
  const bxw = bx - 2 * s, byw = fy + 0.5 * s;
  ctx.fillStyle = shade(woodc, -0.08); ctx.fillRect(bxw - 6 * s, byw, 12 * s, 2.2 * s);
  ctx.fillStyle = shade(woodc, -0.22); ctx.fillRect(bxw - 5.4 * s, byw + 2.2 * s, 1.4 * s, 4 * s);
  ctx.fillStyle = shade(woodc, -0.22); ctx.fillRect(bxw + 4 * s, byw + 2.2 * s, 1.4 * s, 4 * s);
  ctx.fillStyle = '#d2ac76'; ctx.fillRect(bxw - 4.5 * s, byw - 1 * s, 9 * s, 1.4 * s);
  ctx.strokeStyle = 'rgba(120,82,44,0.5)'; ctx.lineWidth = Math.max(1, 0.4 * s);
  ctx.strokeRect(bxw - 4.5 * s, byw - 1 * s, 9 * s, 1.4 * s);

  const saw = Math.sin(animT * 5.0);
  const wkx = bxw + 1.0 * s, wky = byw - 1.5 * s;
  const lean = saw * 1.0 * s;
  ctx.fillStyle = '#7a5a8c';
  ctx.beginPath();
  ctx.moveTo(wkx - 2.6 * s + lean, wky - 8 * s);
  ctx.lineTo(wkx + 2.6 * s + lean, wky - 8 * s);
  ctx.lineTo(wkx + 2.0 * s, wky - 0.5 * s);
  ctx.lineTo(wkx - 2.0 * s, wky - 0.5 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#caa07a'; ctx.beginPath(); ctx.arc(wkx + lean * 0.8, wky - 10 * s, 2.1 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#3f2a18'; ctx.beginPath(); ctx.arc(wkx + lean * 0.8, wky - 10.6 * s, 2.1 * s, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
  const handx = bxw - 1 * s + saw * 3.4 * s, handy = byw - 1.2 * s;
  ctx.strokeStyle = '#caa07a'; ctx.lineWidth = Math.max(1.4, 1.8 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(wkx + 1.6 * s + lean, wky - 6 * s); ctx.lineTo(handx, handy); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#b9c0c6'; ctx.lineWidth = Math.max(1, 1.0 * s);
  ctx.beginPath(); ctx.moveTo(handx, handy); ctx.lineTo(handx - 4.5 * s, handy + 1.2 * s); ctx.stroke();
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1.2, 1.4 * s);
  ctx.beginPath(); ctx.moveTo(handx, handy - 0.6 * s); ctx.lineTo(handx + 1.4 * s, handy + 0.6 * s); ctx.stroke();

  return { cx: c.cx, topY };
}

function drawWell(gx, gy, baseLift) {
  const s = cam.scale, marble = '#efe7d4', brick = '#b15f3a';
  const c = isoCorners(gx, gy, baseLift, 0);
  const ctr = { x: c.bx, y: c.by };
  const I = p => ({ x: ctr.x + (p.x - ctr.x) * 0.58, y: ctr.y + (p.y - ctr.y) * 0.58 });
  const Ih = p => ({ x: I(p).x, y: I(p).y - 8 * s });
  ctx.save(); ctx.translate(c.bx + 6 * s, c.by + 3 * s); ctx.scale(1, TH / TW);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(0, 0, TW * 0.34 * s, 0, 7); ctx.fill(); ctx.restore();
  const gSW = ctx.createLinearGradient(I(c.W).x, Ih(c.W).y, I(c.S).x, I(c.S).y);
  gSW.addColorStop(0, marble); gSW.addColorStop(1, shade(marble, -0.12));
  ctx.fillStyle = gSW; poly([I(c.W), I(c.S), Ih(c.S), Ih(c.W)]);
  const gSE = ctx.createLinearGradient(I(c.S).x, Ih(c.S).y, I(c.E).x, I(c.E).y);
  gSE.addColorStop(0, shade(marble, -0.22)); gSE.addColorStop(1, shade(marble, -0.35));
  ctx.fillStyle = gSE; poly([I(c.S), I(c.E), Ih(c.E), Ih(c.S)]);
  wallBrickLines(I(c.W), I(c.S), Ih(c.W), Ih(c.S), 1, 'rgba(100,90,80,0.3)', s);
  wallBrickLines(I(c.S), I(c.E), Ih(c.S), Ih(c.E), 1, 'rgba(80,70,60,0.35)', s);
  ctx.fillStyle = '#3a82a6'; poly([Ih(c.N), Ih(c.E), Ih(c.S), Ih(c.W)]);
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse((Ih(c.N).x + Ih(c.S).x) / 2, (Ih(c.N).y + Ih(c.S).y) / 2, 4.5 * s, 1.8 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,16,.30)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(Ih(c.W).x, Ih(c.W).y); ctx.lineTo(Ih(c.S).x, Ih(c.S).y); ctx.lineTo(Ih(c.E).x, Ih(c.E).y); ctx.stroke();
  const pL = Ih(c.W), pR = Ih(c.E), postH = 19 * s;
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = Math.max(2, 2.5 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.lineTo(pL.x, pL.y - postH); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(pR.x, pR.y); ctx.lineTo(pR.x, pR.y - postH); ctx.stroke();
  const mx = (pL.x + pR.x) / 2, my = (pL.y + pR.y) / 2 - postH;
  ctx.beginPath(); ctx.moveTo(pL.x, pL.y - postH); ctx.lineTo(pR.x, pR.y - postH); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = brick;
  ctx.beginPath(); ctx.moveTo(pL.x - 3 * s, my); ctx.lineTo(mx, my - 10 * s); ctx.lineTo(pR.x + 3 * s, my); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = shade(brick, -0.2); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(mx, my - 10 * s); ctx.lineTo(mx, my); ctx.stroke();
  ctx.strokeStyle = 'rgba(50,40,30,0.8)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, my + 8 * s); ctx.stroke();
  ctx.fillStyle = '#6e4a2a'; ctx.fillRect(mx - 2 * s, my + 8 * s, 4 * s, 3.5 * s);
  return { cx: c.cx, topY: my - 10 * s };
}

// Markt (Emperor-Stil): niedrige Plattform, je vorrätiger Sorte ein Stand mit Sonnensegel.
// Leerer Markt -> leere Tische. Stände werden hinten->vorne gezeichnet (keine Überdeckung).
const MARKET_KINDCOL = {bread:'#caa46e',fish:'#9ec6d8',fruit:'#d24b46',veg:'#5a9a3a',meat:'#a23b34',
                        cer:'#3f9c8a',oil:'#a8842a',wine:'#7a2f3a',cloth:'#7a5aa0',furn:'#8a5a2e'};
const MARKET_AWNING  = {bread:'#c0533a',fish:'#3f7d9c',fruit:'#d8a24a',veg:'#6f8f3f',meat:'#9c3424',
                        cer:'#2f8f86',oil:'#b8902e',wine:'#7a2f3a',cloth:'#7a5aa0',furn:'#8a5a2e'};
function marketStall(x,y,s,kind,seed){
  const col=kind?MARKET_KINDCOL[kind]:null, awn=kind?MARKET_AWNING[kind]:'#a89a80';
  ctx.fillStyle='rgba(30,20,10,.18)'; ctx.beginPath(); ctx.ellipse(x+1.2*s,y+0.8*s,5.2*s,2*s,0,0,7); ctx.fill();
  // Tisch
  ctx.fillStyle='#6e4a2a'; ctx.fillRect(x-4*s,y-2.4*s,0.9*s,2.6*s); ctx.fillRect(x+3.1*s,y-2.4*s,0.9*s,2.6*s);
  ctx.fillStyle='#9c6a3a'; ctx.fillRect(x-4.4*s,y-3.4*s,8.8*s,1.4*s);
  // Ware auf dem Tisch – nach Ladenschluss mit Tuch abgedeckt
  const open_=(typeof activity!=='function')||activity('work')>0.4;
  if(kind&&!open_){ ctx.fillStyle='#8a7a5e'; ctx.beginPath(); ctx.moveTo(x-4.4*s,y-3.4*s); ctx.quadraticCurveTo(x,y-6.4*s,x+4.4*s,y-3.4*s); ctx.lineTo(x+4.6*s,y-2.2*s); ctx.lineTo(x-4.6*s,y-2.2*s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='rgba(50,36,20,.4)'; ctx.lineWidth=Math.max(0.6,0.4*s); ctx.stroke(); }
  if(kind&&open_){
    if(kind==='cer'||kind==='oil'||kind==='wine'){ for(const ox of [-2.6,0,2.6]) potShape(x+ox*s,y-3.4*s,col,'amph',s,0.55); }
    else if(kind==='cloth'){ for(const [ox,c2] of [[-2.2,col],[0.4,shade(col,0.2)],[2.8,shade(col,-0.2)]]){ ctx.fillStyle=c2; ctx.fillRect(x+(ox-1.1)*s,y-5.2*s,2.2*s,1.9*s); } }
    else if(kind==='furn'){ ctx.fillStyle=col; ctx.fillRect(x-2.6*s,y-4.6*s,2.8*s,1.1*s); ctx.fillRect(x-0.2*s,y-6.6*s,0.9*s,3.2*s); ctx.fillRect(x+1.4*s,y-4.9*s,2.4*s,1.4*s); }
    else if(kind==='fish'){ for(const ox of [-2.2,0.4,2.8]){ ctx.fillStyle=col; ctx.beginPath(); ctx.ellipse(x+ox*s,y-3.9*s,1.3*s,0.55*s,0,0,7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x+(ox+1.1)*s,y-3.9*s); ctx.lineTo(x+(ox+1.9)*s,y-4.5*s); ctx.lineTo(x+(ox+1.9)*s,y-3.3*s); ctx.fill(); } }
    else { for(let i=0;i<5;i++){ const ox=-3+i*1.5, oy=(i%2)*-0.8;
        ctx.fillStyle=(kind==='veg'&&i%2)?'#e07a2a':col; ctx.beginPath(); ctx.arc(x+ox*s,y-4.1*s+oy*s,0.95*s,0,7); ctx.fill(); } }
  }
  // Pfosten + Sonnensegel (gestreift, leicht flatternd)
  const fl=Math.sin(animT*2.2+seed)*0.4*s;
  ctx.strokeStyle='#5e3e22'; ctx.lineWidth=Math.max(1,0.7*s);
  ctx.beginPath(); ctx.moveTo(x-4.2*s,y-2*s); ctx.lineTo(x-4.2*s,y-9.5*s); ctx.moveTo(x+4.2*s,y-2*s); ctx.lineTo(x+4.2*s,y-9.5*s); ctx.stroke();
  const A=[{x:x-5.4*s,y:y-8.6*s+fl},{x:x+5.4*s,y:y-8.6*s+fl},{x:x+4.4*s,y:y-11*s},{x:x-4.4*s,y:y-11*s}];
  ctx.fillStyle=awn; poly(A);
  ctx.fillStyle='rgba(255,248,232,.55)';
  for(let k=0;k<4;k++){ const u0=k/4+0.06,u1=k/4+0.15;
    poly([lerp(A[0],A[1],u0),lerp(A[0],A[1],u1),lerp(A[3],A[2],u1),lerp(A[3],A[2],u0)]); }
  ctx.fillStyle=shade(awn,-0.25); poly([A[0],A[1],{x:A[1].x,y:A[1].y+1*s},{x:A[0].x,y:A[0].y+1*s}]);   // Saum
}
function drawMarket(gx, gy, baseLift) {
  const s = cam.scale, stone = '#cdb78c';
  const c = isoCorners(gx, gy, baseLift, 4);
  ctx.save(); ctx.translate(c.bx + 7 * s, c.by + 3 * s); ctx.scale(1, TH / TW);
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.arc(0, 0, TW * 0.42 * s, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = shade(stone, -0.10); poly([c.W, c.S, c.St, c.Wt]);              // Plattform-Kanten
  ctx.fillStyle = shade(stone, -0.30); poly([c.S, c.E, c.Et, c.St]);
  ctx.fillStyle = shade(stone, 0.08); poly([c.Nt, c.Et, c.St, c.Wt]);             // Pflaster
  ctx.strokeStyle = 'rgba(120,95,60,.28)'; ctx.lineWidth = 1;
  for (let t = 0.25; t < 1; t += 0.25) { let a = lerp(c.Wt, c.Nt, t), b = lerp(c.St, c.Et, t); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    a = lerp(c.Wt, c.St, t); b = lerp(c.Nt, c.Et, t); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  const tile = (grid[gy] && grid[gy][gx]) || {};
  let kinds = ['bread','fish','fruit','veg','meat','cer','oil','wine','cloth','furn'].filter(k => (tile[k] || 0) > 0);
  if (!kinds.length) kinds = [null, null];
  kinds = kinds.slice(0, 6);
  const P = (u, v) => lerp(lerp(c.Wt, c.Nt, u), lerp(c.St, c.Et, u), v);
  const SLOTS = [[0.74,0.24],[0.26,0.24],[0.76,0.70],[0.24,0.68],[0.50,0.46],[0.50,0.90]];
  const pts = kinds.map((k, i) => ({ k, i, p: P(SLOTS[i][0], SLOTS[i][1]) })).sort((a, b) => a.p.y - b.p.y);
  for (const q of pts) marketStall(q.p.x, q.p.y, s * 1.2, q.k, gx * 7 + gy + q.i);
  return { cx: c.cx, topY: c.Nt.y - 12 * s };
}

function drawFirehouse(gx, gy, baseLift) {
  const s = cam.scale, wall = '#c2bbab', roof = '#b15f3a';
  const h = 22;
  const c = isoCorners(gx, gy, baseLift, h);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 8 * s; ctx.shadowOffsetX = 11 * s; ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.05)); gSW.addColorStop(1, shade(wall, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.22)); gSE.addColorStop(1, shade(wall, -0.38));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  wallBrickLines(c.W, c.S, c.Wt, c.St, 3, 'rgba(130, 65, 45, 0.4)', s);
  wallBrickLines(c.S, c.E, c.St, c.Et, 3, 'rgba(95, 45, 30, 0.45)', s);
  wallArch(c.W, c.S, c.Wt, c.St, 0.28, 0.72, 0.0, 0.65, '#2b2018', '#a44e32', s);
  wallPatch(c.S, c.E, c.St, c.Et, 0.35, 0.65, 0.45, 0.75, '#18130f');
  // lederne Löscheimer an einem Wandbrett (SE-Wand)
  for (let i = 0; i < 4; i++) { const p = lerp(lerp(c.S, c.E, 0.12 + i * 0.07), lerp(c.St, c.Et, 0.12 + i * 0.07), 0.55);
    ctx.fillStyle = '#6a3a20'; ctx.beginPath(); ctx.moveTo(p.x - 1.2 * s, p.y - 1 * s); ctx.lineTo(p.x + 1.2 * s, p.y - 1 * s); ctx.lineTo(p.x + 0.9 * s, p.y + 1.8 * s); ctx.lineTo(p.x - 0.9 * s, p.y + 1.8 * s); ctx.closePath(); ctx.fill(); }
  const topY = hipRoof(c, roof, 10, true);
  // Wachturm-Laterne auf dem First mit rotem Vigiles-Wimpel
  const lx = c.cx, ly = topY + 2 * s;
  ctx.fillStyle = '#8a8070'; ctx.fillRect(lx - 2 * s, ly - 6 * s, 4 * s, 6 * s);
  ctx.fillStyle = '#2b2018'; ctx.fillRect(lx - 1 * s, ly - 5 * s, 2 * s, 3 * s);
  ctx.fillStyle = shade(roof, -0.1); ctx.beginPath(); ctx.moveTo(lx - 3 * s, ly - 6 * s); ctx.lineTo(lx + 3 * s, ly - 6 * s); ctx.lineTo(lx, ly - 9.5 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a3020'; ctx.lineWidth = Math.max(1, 0.7 * s); ctx.beginPath(); ctx.moveTo(lx, ly - 9.5 * s); ctx.lineTo(lx, ly - 15 * s); ctx.stroke();
  const fl = Math.sin(animT * 3 + gx) * 1 * s; ctx.fillStyle = '#c0533a';
  ctx.beginPath(); ctx.moveTo(lx, ly - 15 * s); ctx.lineTo(lx + 5 * s, ly - 13.5 * s + fl); ctx.lineTo(lx, ly - 12 * s); ctx.closePath(); ctx.fill();
  // Wasserfass vor dem Tor
  const fb = lerp(c.W, c.S, 0.15); ctx.fillStyle = '#6e4a2a'; ctx.beginPath(); ctx.ellipse(fb.x + 2 * s, fb.y - 2 * s, 2.4 * s, 3 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a7da1'; ctx.beginPath(); ctx.ellipse(fb.x + 2 * s, fb.y - 4.6 * s, 2.1 * s, 0.9 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = Math.max(1, 0.6 * s); ctx.beginPath(); ctx.ellipse(fb.x + 2 * s, fb.y - 2 * s, 2.4 * s, 3 * s, 0, 0, 7); ctx.stroke();
  return { cx: c.cx, topY: ly - 15 * s };
}

function drawEngineer(gx, gy, baseLift) {
  const s = cam.scale, wall = '#cabd9b', roof = '#b15f3a';
  const h = 18;
  const c = isoCorners(gx, gy, baseLift, h);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 8 * s; ctx.shadowOffsetX = 11 * s; ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.06)); gSW.addColorStop(1, shade(wall, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.20)); gSE.addColorStop(1, shade(wall, -0.36));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  wallBrickLines(c.W, c.S, c.Wt, c.St, 2, 'rgba(120,60,40,0.38)', s);
  wallBrickLines(c.S, c.E, c.St, c.Et, 2, 'rgba(90,45,30,0.44)', s);
  wallArch(c.W, c.S, c.Wt, c.St, 0.35, 0.65, 0.0, 0.68, '#261e16', '#9c4e35', s);
  const r = isoCorners(gx, gy, baseLift, h + 4);
  ctx.fillStyle = shade(roof, -0.18); poly([c.Wt, c.St, r.St, r.Wt]);
  ctx.fillStyle = shade(roof, -0.32); poly([c.St, c.Et, r.Et, r.St]);
  const topY = hipRoof(r, roof, 6, true);
  ctx.strokeStyle = '#8a5a36'; ctx.lineWidth = Math.max(1.5, 1.8 * s); ctx.lineCap = 'round';
  const p0 = lerp(c.S, c.E, 0.3), p1 = lerp(c.S, c.E, 0.8);
  const u0 = lerp(c.St, c.Et, 0.3), u1 = lerp(c.St, c.Et, 0.8);
  ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(u0.x, u0.y - 3 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(u1.x, u1.y - 3 * s); ctx.stroke();
  ctx.lineCap = 'butt';
  { const sd = gx * 3 + gy * 3; propCrate(frontPt(c,'SE',0.6,4).x, frontPt(c,'SE',0.6,4).y, s); propCrate(frontPt(c,'SE',0.72,6).x, frontPt(c,'SE',0.72,6).y, s);
    const w = frontPt(c,'SW',0.35,6); drawWorker(w.x, w.y, s, sd, '#5b7da8', 'hammer');
    const p = frontPt(c,'SE',0.25,5); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = Math.max(1, 0.8 * s);    // Gerüststangen / Messlatte (Groma)
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 10 * s); ctx.moveTo(p.x - 3 * s, p.y - 9 * s); ctx.lineTo(p.x + 3 * s, p.y - 9 * s); ctx.stroke();
    ctx.fillStyle = '#3a2a1a'; for (const dx of [-3, 3]) { ctx.beginPath(); ctx.moveTo(p.x + dx * s, p.y - 9 * s); ctx.lineTo(p.x + dx * s, p.y - 6 * s); ctx.stroke(); } }
  return { cx: c.cx, topY };
}

function drawMill(gx, gy, baseLift) {
  const s = cam.scale, wall = '#cfc4ad', roof = '#b15f3a';
  const h = 18;
  const c = isoCorners(gx, gy, baseLift, h);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 8 * s; ctx.shadowOffsetX = 11 * s; ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.05)); gSW.addColorStop(1, shade(wall, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.24)); gSE.addColorStop(1, shade(wall, -0.38));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  wallBrickLines(c.W, c.S, c.Wt, c.St, 3, 'rgba(110,60,40,0.35)', s);
  wallBrickLines(c.S, c.E, c.St, c.Et, 3, 'rgba(85,45,30,0.40)', s);
  wallPatch(c.W, c.S, c.Wt, c.St, 0.4, 0.6, 0.45, 0.68, '#201610');
  const topY = hipRoof(c, roof, 10, true);
  const hub = lerp(lerp(c.S, c.E, 0.5), lerp(c.St, c.Et, 0.5), 0.48);
  const rot = animT * 0.5, R = 12 * s;
  for (let k = 0; k < 4; k++) {
    const a = rot + k * Math.PI / 2;
    const ex = hub.x + Math.cos(a) * R, ey = hub.y + Math.sin(a) * R * 0.7;
    const px = hub.x + Math.cos(a + 0.32) * R * 0.5, py = hub.y + Math.sin(a + 0.32) * R * 0.5 * 0.7;
    ctx.fillStyle = 'rgba(235,225,200,0.85)'; ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(ex, ey); ctx.lineTo(px, py); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = Math.max(1.5, 1.8 * s); ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(ex, ey); ctx.stroke();
  }
  ctx.fillStyle = '#3a2412'; ctx.beginPath(); ctx.arc(hub.x, hub.y, 2.2 * s, 0, 7); ctx.fill();
  { const sd = gx * 7 + gy; propSack(frontPt(c,'SW',0.15,3).x, frontPt(c,'SW',0.15,3).y, s, '#ece0c8'); propSack(frontPt(c,'SW',0.27,4).x, frontPt(c,'SW',0.27,4).y, s, '#e2d4b4');
    propSack(frontPt(c,'SW',0.2,7).x, frontPt(c,'SW',0.2,7).y, s, '#ece0c8'); const w = frontPt(c,'SE',0.3,6); drawWorker(w.x, w.y, s, sd, '#b8a27a', 'carry');
    ctx.fillStyle = 'rgba(240,236,226,.35)'; for (let i = 0; i < 4; i++) { const t = ((animT * 0.4 + i / 4) % 1), p = frontPt(c,'SW',0.5,2); ctx.beginPath(); ctx.arc(p.x + t * 4 * s, p.y - 6 * s - t * 8 * s, (1 + t * 2) * s, 0, 7); ctx.fill(); } }   // Mehlstaub
  return { cx: c.cx, topY };
}

// Bauernhof / Gehöft: gedrungene Scheune mit Strohdach + Heugarben im Hof
function drawBakery(gx, gy, baseLift) {
  const s = cam.scale, wall = '#d8c39a', roof = '#a85a36';
  const h = 16;
  const c = isoCorners(gx, gy, baseLift, h);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 8 * s; ctx.shadowOffsetX = 11 * s; ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.05)); gSW.addColorStop(1, shade(wall, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.22)); gSE.addColorStop(1, shade(wall, -0.38));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  wallBrickLines(c.W, c.S, c.Wt, c.St, 2, 'rgba(130, 65, 45, 0.34)', s);
  wallBrickLines(c.S, c.E, c.St, c.Et, 2, 'rgba(95, 45, 30, 0.42)', s);
  // glühender Backofen in der SE-Wand
  const ob = lerp(c.S, c.E, 0.62), ot = lerp(c.St, c.Et, 0.62);
  const ox = (ob.x + ot.x) / 2, oy = (ob.y + ot.y) / 2 + 1.5 * s;
  const glow = 0.55 + 0.25 * Math.abs(Math.sin(animT * 3));
  ctx.fillStyle = 'rgba(40,24,16,0.9)'; ctx.beginPath(); ctx.arc(ox, oy, 3.2 * s, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(240,140,50,' + glow.toFixed(2) + ')'; ctx.beginPath(); ctx.arc(ox, oy, 2.1 * s, Math.PI, 0); ctx.fill();
  const topY = hipRoof(c, roof, 9, true);
  // Schornstein mit aufsteigendem Rauch
  const ch = lerp(c.N, c.E, 0.42);
  ctx.fillStyle = shade(wall, -0.3); ctx.fillRect(ch.x - 1.6 * s, topY - 6 * s, 3.2 * s, 6 * s);
  ctx.fillStyle = 'rgba(120,112,104,0.3)';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(ch.x + Math.sin(animT * 1.4 + i) * 2 * s, topY - (7 + i * 4) * s, (1.6 + i * 1.1) * s, 0, 7); ctx.fill(); }
  // Brotlaib auf der Fensterbank
  ctx.fillStyle = '#caa46e'; ctx.beginPath(); ctx.ellipse(c.cx + 2 * s, topY + 6 * s, 2.2 * s, 1.3 * s, 0, 0, 7); ctx.fill();
  { const sd = gx * 5 + gy * 3; const t = frontPt(c,'SE',0.62,4);
    ctx.fillStyle = '#7a5634'; ctx.fillRect(t.x - 4 * s, t.y - 4 * s, 8 * s, 1.4 * s); ctx.fillStyle = '#5e4128'; ctx.fillRect(t.x - 3.4 * s, t.y - 2.6 * s, 0.9 * s, 2.6 * s); ctx.fillRect(t.x + 2.5 * s, t.y - 2.6 * s, 0.9 * s, 2.6 * s);   // Verkaufstisch
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#b88a52' : '#caa46e'; ctx.beginPath(); ctx.ellipse(t.x - 2.6 * s + i * 1.8 * s, t.y - 4.6 * s, 1.1 * s, 0.75 * s, 0, 0, 7); ctx.fill(); }   // Brote
    const w = frontPt(c,'SE',0.3,5); drawWorker(w.x, w.y, s, sd, '#e8e0cc', 'stand');
    propSack(frontPt(c,'SW',0.2,3).x, frontPt(c,'SW',0.2,3).y, s, '#ece0c8'); propLogs(frontPt(c,'SW',0.45,4).x, frontPt(c,'SW',0.45,4).y, s); }
  return { cx: c.cx, topY };
}

// Fischerhütte: niedrige Holzhütte mit Reet-Pultdach, Steg und trocknendem Netz
function drawFisher(gx, gy, baseLift) {
  const s = cam.scale, wall = '#b89a6a', roof = '#7d6a44';   // verwittertes Holz + Reet
  const h = 12;
  const c = isoCorners(gx, gy, baseLift, h);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 8 * s; ctx.shadowOffsetX = 11 * s; ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.06)); gSW.addColorStop(1, shade(wall, -0.14));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.22)); gSE.addColorStop(1, shade(wall, -0.40));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  // senkrechte Bohlen-Struktur
  wallBrickLines(c.W, c.S, c.Wt, c.St, 2, 'rgba(60,42,24,0.30)', s);
  wallBrickLines(c.S, c.E, c.St, c.Et, 2, 'rgba(45,30,18,0.36)', s);
  // dunkle Tür zur Wasserseite
  const db = lerp(c.W, c.S, 0.5), dt = lerp(c.Wt, c.St, 0.5);
  ctx.fillStyle = '#34281a';
  poly([lerp(db, c.W, 0.30), lerp(db, c.S, 0.30), lerp(dt, c.St, 0.30), lerp(dt, c.Wt, 0.30)]);
  // Reet-Pultdach (flach, warmes Grau-Braun)
  const topY = hipRoof(c, roof, 7, false);
  // trocknendes Fischernetz an einem Pfahl
  const px = c.cx + 11 * s, py = topY + 2 * s;
  ctx.strokeStyle = '#6a4f30'; ctx.lineWidth = Math.max(1.4, 1.7 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(px, py + 10 * s); ctx.lineTo(px, py - 8 * s); ctx.stroke();
  ctx.strokeStyle = 'rgba(225,225,210,0.55)'; ctx.lineWidth = Math.max(1, 0.7 * s);
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px, py - 6 * s + i * 3 * s); ctx.quadraticCurveTo(px - 5 * s, py - 4 * s + i * 3 * s, px - 8 * s, py + 1 * s + i * 2.4 * s); ctx.stroke(); }
  for (let i = 0; i < 3; i++) { const lx = px - 2 * s - i * 2.4 * s; ctx.beginPath(); ctx.moveTo(lx, py - 5 * s + i * 1 * s); ctx.lineTo(lx, py + 7 * s); ctx.stroke(); }
  ctx.lineCap = 'butt';
  // kleine Fischtonne vor der Hütte
  ctx.fillStyle = '#5e7a86'; ctx.beginPath(); ctx.ellipse(c.cx - 7 * s, topY + 9 * s, 3 * s, 2 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#9ec6d8'; ctx.beginPath(); ctx.ellipse(c.cx - 7 * s, topY + 8.4 * s, 2 * s, 1.2 * s, 0, 0, 7); ctx.fill();
  return { cx: c.cx, topY };
}

function drawFarm(gx, gy, baseLift) {
  const s = cam.scale, wall = '#c9a96f', roof = '#c2a24a';   // Lehmwand + Strohdach
  const h = 13;
  const c = isoCorners(gx, gy, baseLift, h);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 8 * s; ctx.shadowOffsetX = 11 * s; ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.06)); gSW.addColorStop(1, shade(wall, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.22)); gSE.addColorStop(1, shade(wall, -0.38));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  // dunkles Scheunentor
  const db = lerp(c.S, c.E, 0.5), dt = lerp(c.St, c.Et, 0.5);
  ctx.fillStyle = '#3a2a18';
  poly([lerp(db, c.S, 0.32), lerp(db, c.E, 0.32), lerp(dt, c.Et, 0.32), lerp(dt, c.St, 0.32)]);
  // Strohdach (warmes Walmdach in Gelbtönen)
  const topY = hipRoof(c, roof, 8, false);
  { const sd = gx * 2 + gy * 9; hens(c, s, sd); const w = frontPt(c,'SW',0.3,7); drawWorker(w.x, w.y, s, sd, '#9c8048', 'hoe');
    const k = frontPt(c,'SE',0.7,6); ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1, 0.9 * s);   // Handkarren
    ctx.fillStyle = '#8a6438'; ctx.beginPath(); ctx.moveTo(k.x - 4 * s, k.y - 4 * s); ctx.lineTo(k.x + 3 * s, k.y - 5.5 * s); ctx.lineTo(k.x + 3 * s, k.y - 2.5 * s); ctx.lineTo(k.x - 4 * s, k.y - 1 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9bc5e'; ctx.beginPath(); ctx.ellipse(k.x - 0.5 * s, k.y - 5.6 * s, 3.4 * s, 1.6 * s, -0.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(k.x - 1 * s, k.y - 0.6 * s, 1.6 * s, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k.x + 3 * s, k.y - 4 * s); ctx.lineTo(k.x + 6.5 * s, k.y - 5 * s); ctx.stroke(); }
  return { cx: c.cx, topY };
}

// ===== Rohstoff-Abbau & Lager =====

// kleiner isometrischer Würfel (Stein-/Marmorblock), Boden-Mitte bei (cx,by)
function miniCube(cx, by, w, hgt, top, left, right) {
  const hh = w * 0.5;
  const Bb = { x: cx, y: by + hh }, Rb = { x: cx + w, y: by }, Lb = { x: cx - w, y: by };
  const Bt = { x: cx, y: by + hh - hgt }, Rt = { x: cx + w, y: by - hgt }, Lt = { x: cx - w, y: by - hgt }, Tt = { x: cx, y: by - hh - hgt };
  ctx.fillStyle = left;  poly([Lb, Bb, Bt, Lt]);
  ctx.fillStyle = right; poly([Bb, Rb, Rt, Bt]);
  ctx.fillStyle = top;   poly([Tt, Rt, Bt, Lt]);
  ctx.strokeStyle = 'rgba(40,34,24,.25)'; ctx.lineWidth = Math.max(1, 0.6 * cam.scale);
  ctx.beginPath(); ctx.moveTo(Bb.x, Bb.y); ctx.lineTo(Bt.x, Bt.y); ctx.stroke();
}

// Holzfäller: niedrige Blockhütte mit Holzstapel & Hackklotz
function drawWoodcutter(gx, gy, baseLift) {
  const s = cam.scale, wall = '#7a5733', roof = '#5e7c3e';
  const c = isoCorners(gx, gy, baseLift, 12);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.22)'; ctx.shadowBlur = 8 * s; ctx.shadowOffsetX = 11 * s; ctx.shadowOffsetY = 6 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(c.Wt.x, c.Wt.y, c.S.x, c.S.y);
  gSW.addColorStop(0, shade(wall, 0.08)); gSW.addColorStop(1, shade(wall, -0.12));
  ctx.fillStyle = gSW; poly([c.W, c.S, c.St, c.Wt]);
  const gSE = ctx.createLinearGradient(c.St.x, c.St.y, c.E.x, c.E.y);
  gSE.addColorStop(0, shade(wall, -0.20)); gSE.addColorStop(1, shade(wall, -0.36));
  ctx.fillStyle = gSE; poly([c.S, c.E, c.Et, c.St]);
  wallBrickLines(c.W, c.S, c.Wt, c.St, 3, 'rgba(40,26,12,0.5)', s);   // Blockbohlen
  wallBrickLines(c.S, c.E, c.St, c.Et, 3, 'rgba(30,18,8,0.55)', s);
  const topY = hipRoof(c, roof, 8, false);
  { const sd = gx * 8 + gy * 3; const l = frontPt(c,'SE',0.4,5); propLogs(l.x, l.y, s); propLogs(l.x + 4 * s, l.y + 2 * s, s);
    const w = frontPt(c,'SW',0.35,6); drawWorker(w.x, w.y, s, sd, '#7a6a3a', 'hammer');
    const b = { x: w.x + 4 * s, y: w.y + 1 * s }; ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.ellipse(b.x, b.y - 1.2 * s, 2 * s, 1 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c8a070'; ctx.beginPath(); ctx.ellipse(b.x, b.y - 1.8 * s, 1.8 * s, 0.7 * s, 0, 0, 7); ctx.fill(); }   // Hackklotz
  return { cx: c.cx, topY };
}

// Steinbruch / Marmorbruch: ausgehobene Grube mit Abraumrand, zugeschnittenen Blöcken & Holzderrick
function drawQuarry(gx, gy, baseLift, marble) {
  const s = cam.scale;
  const rim = marble ? '#b9b09c' : '#8d8884';
  const bTop = marble ? '#e9e4d9' : '#9a948a', bLeft = marble ? '#cdc8bd' : '#6f6a62', bRight = marble ? '#bdb8ad' : '#5e5a52';
  const g0 = isoCorners(gx, gy, baseLift, 0), gr = isoCorners(gx, gy, baseLift, 4);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.18)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetX = 8 * s; ctx.shadowOffsetY = 4 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([g0.W, g0.S, g0.E, g0.N]); ctx.restore();
  const gSW = ctx.createLinearGradient(g0.W.x, gr.Wt.y, g0.S.x, g0.S.y);
  gSW.addColorStop(0, shade(rim, -0.04)); gSW.addColorStop(1, shade(rim, -0.18));
  ctx.fillStyle = gSW; poly([g0.W, g0.S, gr.St, gr.Wt]);
  const gSE = ctx.createLinearGradient(g0.S.x, gr.St.y, g0.E.x, g0.E.y);
  gSE.addColorStop(0, shade(rim, -0.24)); gSE.addColorStop(1, shade(rim, -0.40));
  ctx.fillStyle = gSE; poly([g0.S, g0.E, gr.Et, gr.St]);
  ctx.fillStyle = shade(rim, 0.06); poly([gr.Nt, gr.Et, gr.St, gr.Wt]);                     // Grubenrand
  pitDetail(gr, marble ? '#d8d3c8' : '#7a756d', marble ? '#e6e1d6' : '#8d8780', gx * 7 + gy * 3, true, [bTop, bLeft, bRight]);
  // fertige Blöcke am Rand gestapelt
  miniCube(gr.Wt.x + 7 * s, gr.Wt.y + 1 * s, 3.0 * s, 3.0 * s, bTop, bLeft, bRight);
  miniCube(gr.Wt.x + 11 * s, gr.Wt.y + 3 * s, 3.0 * s, 3.0 * s, bTop, bLeft, bRight);
  miniCube(gr.Wt.x + 9 * s, gr.Wt.y - 1 * s, 3.0 * s, 3.0 * s, bTop, bLeft, bRight);
  return { cx: gr.cx, topY: gr.Nt.y - 8 * s };
}

// Lagerhaus-Bucht (1 von 4 Feldern): Holzdielen-Plattform, Eckpfosten, Waren je Rohstoff
function drawWarehouse(gx, gy, baseLift) {
  const s = cam.scale;
  const tile = (grid[gy] && grid[gy][gx]) ? grid[gy][gx] : null;
  const bay = tile ? (tile.bay || 0) : 0;
  let mst = tile;
  if (tile && tile.wh) { const a = tile.wh; if (grid[a[1]] && grid[a[1]][a[0]]) mst = grid[a[1]][a[0]]; }
  const c = isoCorners(gx, gy, baseLift, 3);
  ctx.save();
  ctx.shadowColor = 'rgba(25,15,5,0.16)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetX = 7 * s; ctx.shadowOffsetY = 4 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.01)'; poly([c.W, c.S, c.E, c.N]); ctx.restore();
  // niedrige Sockelwände
  const wall = '#cdb78c';
  ctx.fillStyle = shade(wall, -0.12); poly([c.W, c.S, c.St, c.Wt]);
  ctx.fillStyle = shade(wall, -0.30); poly([c.S, c.E, c.Et, c.St]);
  // Dielenboden der Bucht
  ctx.fillStyle = (bay === 3) ? '#b59b6b' : '#caa674'; poly([c.Nt, c.Et, c.St, c.Wt]);
  ctx.strokeStyle = 'rgba(80,55,25,.4)'; ctx.lineWidth = Math.max(1, 0.7 * s);
  for (let t = 0.25; t < 1; t += 0.25) { const a = lerp(c.Wt, c.Nt, t), b = lerp(c.St, c.Et, t); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  // Eckpfosten + Querbalken (verbinden die 4 Buchten optisch zu einem Hof)
  const postH = 13 * s;
  for (const p of [c.Nt, c.Et, c.St, c.Wt]) {
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(2, 2.4 * s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - postH); ctx.stroke(); ctx.lineCap = 'butt';
  }
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = Math.max(1.4, 1.8 * s);
  for (const [a, b] of [[c.Nt, c.Et], [c.Nt, c.Wt]]) { ctx.beginPath(); ctx.moveTo(a.x, a.y - postH); ctx.lineTo(b.x, b.y - postH); ctx.stroke(); }
  // Pultdach (Ziegel) über der hinteren Buchthälfte – Waren davor bleiben sichtbar
  if (bay !== 3) { const dep = bay === 0 ? 0.6 : 0.2, up = (p, d) => ({ x: p.x, y: p.y - d }), mW = lerp(c.Wt, c.St, dep), mE = lerp(c.Et, c.St, dep);
    const A = up(c.Wt, postH + 1 * s), Nn = up(c.Nt, postH + 5 * s), Ee = up(c.Et, postH + 1 * s), MW = up(mW, postH - 1 * s), ME = up(mE, postH - 1 * s);
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1.6, 2 * s); ctx.lineCap = 'round';
    for (const p of [mW, mE]) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - postH + 1 * s); ctx.stroke(); } ctx.lineCap = 'butt';
    ctx.fillStyle = '#7a3a22'; poly([A, Nn, Ee, ME, MW]);
    ctx.fillStyle = '#b15f3a'; poly([MW, ME, { x: ME.x, y: ME.y - 1.6 * s }, { x: MW.x, y: MW.y - 1.6 * s }]);
    ctx.fillStyle = '#a85634'; poly([A, Nn, { x: (Nn.x + ME.x) / 2, y: (Nn.y + ME.y) / 2 }, MW]);
    ctx.fillStyle = '#8e4428'; poly([Nn, Ee, ME, { x: (Nn.x + ME.x) / 2, y: (Nn.y + ME.y) / 2 }]);
    tiledQuad(MW, { x: (Nn.x + ME.x) / 2, y: (Nn.y + ME.y) / 2 }, Nn, A); tiledQuad({ x: (Nn.x + ME.x) / 2, y: (Nn.y + ME.y) / 2 }, ME, Ee, Nn);
    ctx.fillStyle = 'rgba(20,12,6,.28)'; poly([MW, ME, lerp(ME, c.St, 0.25), lerp(MW, c.St, 0.25)]); }
  // Waren je Bucht (Höhe des Stapels ~ Lagerbestand)
  const cap = (typeof WH_CAP !== 'undefined') ? WH_CAP : 24;
  const amt = bay === 0 ? ((mst && mst.wood) || 0) : bay === 1 ? ((mst && mst.stone) || 0) : bay === 2 ? ((mst && mst.marble) || 0) : 0;
  const n = Math.min(9, Math.ceil(amt / cap * 9));
  const bx = c.cx + 1 * s, by = c.cy + 5 * s;
  if (bay === 0) {                                   // Holz: gestapelte Scheite
    for (let k = 0; k < n; k++) { const row = k % 3, lv = (k / 3) | 0;   // bis 3 Lagen
      const x = bx + (row - 1) * 3.0 * s, y = by - lv * 2.6 * s;
      ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.arc(x, y, 1.7 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#caa06a'; ctx.beginPath(); ctx.arc(x, y, 0.8 * s, 0, 7); ctx.fill(); }
  } else if (bay === 1 || bay === 2) {               // Stein / Marmor: Blöcke
    const top = bay === 2 ? '#e9e4d9' : '#9a948a', left = bay === 2 ? '#cdc8bd' : '#6f6a62', right = bay === 2 ? '#bdb8ad' : '#5e5a52';
    const pos = [[-2.4, 1.4], [2.4, 1.4], [0, 0.2], [-4.8, 0.2], [4.8, 0.2], [-2.4, -1.2], [2.4, -1.2], [0, -2.4], [0, 2.6]];
    for (let k = 0; k < n; k++) { const [dx, dy] = pos[k]; miniCube(bx + dx * s, by + dy * s, 3.0 * s, 3.0 * s, top, left, right); }
  } else {                                           // Reserve-Bucht: Kisten, Säcke, Amphoren + Lagerarbeiter
    propCrate(bx - 3 * s, by + 1 * s, s); propCrate(bx + 1 * s, by + 2.5 * s, s); propCrate(bx - 1 * s, by - 1.5 * s, s);
    propSack(bx + 5 * s, by + 1 * s, s, '#d8c8a0'); potShape(bx + 3 * s, by - 2 * s, '#a4593d', 'amph', s, 0.7);
    drawWorker(bx - 6 * s, by + 4 * s, s, gx + gy, '#9a8a6a', 'carry');
  }
  return { cx: c.cx, topY: c.Nt.y - postH };
}

// Straßensperre: rot-weißer Schlagbaum quer über die Straße (Läufer kehren um)
function isGarden(x, y) { return inBounds(x, y) && grid[y][x].type === 'garden'; }
// stabiler Pseudo-Zufall je Kachel (kein Flackern zwischen Frames)
function hash01(a, b) { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return ((h >>> 0) % 1000) / 1000; }

// kleiner Zierbaum (eine Kachel, eigene Tiefe -> keine Sortierprobleme)
function drawGardenTree(P, s, seed) {
  const th = 13 * s + seed * 3 * s, r = 6 * s + seed * 2 * s;
  ctx.save(); ctx.translate(P.x, P.y + 2 * s); ctx.scale(1, TH / TW);
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, 7); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = Math.max(1.6, 2 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(P.x, P.y - th * 0.55); ctx.stroke(); ctx.lineCap = 'butt';
  const cy = P.y - th;
  ctx.fillStyle = '#3f6e2f'; ctx.beginPath(); ctx.arc(P.x, cy, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#56913c'; ctx.beginPath(); ctx.arc(P.x - r * 0.3, cy - r * 0.35, r * 0.7, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(P.x - r * 0.45, cy - r * 0.5, r * 0.3, 0, 7); ctx.fill();
  return cy - r - 2 * s;
}

// kleiner Gartenpavillon (Gazebo) — sitzt auf dem Mittelpunkt eines 2×2-Blocks.
// Wird von der SÜDÖST-Kachel des Blocks gezeichnet (kommt in der Tiefensortierung
// zuletzt) und überdeckt damit korrekt die drei flachen Rasenkacheln dahinter.
function drawGardenPavilion(P, s) {
  const col = '#ece4cf', roof = '#b15f3a', hw = 11 * s, hh = 5.5 * s, colH = 17 * s;
  const pN = { x: P.x, y: P.y - hh }, pE = { x: P.x + hw, y: P.y }, pS = { x: P.x, y: P.y + hh }, pW = { x: P.x - hw, y: P.y };
  ctx.save(); ctx.translate(P.x, P.y + 2 * s); ctx.scale(1, TH / TW);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(0, 0, 13 * s, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = shade(col, -0.06); poly([pN, pE, pS, pW]);                      // Steinpodest
  ctx.strokeStyle = 'rgba(60,50,34,.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(pW.x, pW.y); ctx.lineTo(pN.x, pN.y); ctx.lineTo(pE.x, pE.y); ctx.stroke();
  const up = p => ({ x: p.x, y: p.y - colH });
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, 2.4 * s); ctx.lineCap = 'round';   // vier Säulen
  for (const p of [pN, pW, pE, pS]) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - colH); ctx.stroke(); }
  ctx.lineCap = 'butt';
  const rN = up(pN), rE = up(pE), rS = up(pS), rW = up(pW), apex = { x: P.x, y: P.y - colH - 13 * s };
  ctx.fillStyle = shade(roof, 0.06); poly([rW, rN, apex]);                        // Kegeldach (4 Flächen)
  ctx.fillStyle = roof; poly([rN, rE, apex]);
  ctx.fillStyle = shade(roof, -0.16); poly([rE, rS, apex]);
  ctx.fillStyle = shade(roof, -0.26); poly([rS, rW, apex]);
  ctx.fillStyle = '#d8b24a'; ctx.beginPath(); ctx.arc(apex.x, apex.y, 1.8 * s, 0, 7); ctx.fill();   // Spitze
  return apex.y - 2 * s;
}

function drawGarden(gx, gy, baseLift) {
  const s = cam.scale;
  const c = isoCorners(gx, gy, baseLift, 0);
  const ctr = { x: c.bx, y: c.by };
  // ---- Nachbarschaft bestimmen (Auto-Tiling) ----
  // Kanten der Raute <-> orthogonale Nachbarn:
  //   N–E-Kante = (gx,gy-1) · E–S = (gx+1,gy) · S–W = (gx,gy+1) · W–N = (gx-1,gy)
  const nNE = isGarden(gx, gy - 1), nSE = isGarden(gx + 1, gy), nSW = isGarden(gx, gy + 1), nWN = isGarden(gx - 1, gy);
  const dNW = isGarden(gx - 1, gy - 1);
  const exposed = (!nNE) + (!nSE) + (!nSW) + (!nWN);   // Anzahl freier (nicht angrenzender) Kanten
  const interior = exposed === 0;

  // Bodenschatten nur an Außenrändern (Innenflächen nicht doppelt abdunkeln)
  if (exposed) {
    ctx.save(); ctx.translate(c.bx, c.by + 2 * s); ctx.scale(1, TH / TW);
    ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.beginPath(); ctx.arc(0, 0, TW * 0.4 * s, 0, 7); ctx.fill(); ctx.restore();
  }
  // Rasen: VOLLE Raute (kantenlos tilebar) mit Verlauf
  const lawn = '#6f9a44';
  const g = ctx.createLinearGradient(c.N.x, c.N.y, c.S.x, c.S.y);
  g.addColorStop(0, shade(lawn, 0.12)); g.addColorStop(1, shade(lawn, -0.14));
  ctx.fillStyle = g; poly([c.N, c.E, c.S, c.W]);

  // Kantenmitten
  const mNE = lerp(c.N, c.E, 0.5), mES = lerp(c.E, c.S, 0.5), mSW = lerp(c.S, c.W, 0.5), mWN = lerp(c.W, c.N, 0.5);
  // ---- Kieswege: verbinden sich zu benachbarten Gärten (Netz) ----
  ctx.strokeStyle = 'rgba(228,218,194,.72)'; ctx.lineWidth = Math.max(1.6, 2.2 * s); ctx.lineCap = 'round';
  const link = (m, on) => { if (on) { ctx.beginPath(); ctx.moveTo(ctr.x, ctr.y); ctx.lineTo(m.x, m.y); ctx.stroke(); } };
  link(mNE, nNE); link(mES, nSE); link(mSW, nSW); link(mWN, nWN);
  if (exposed === 4) {                                  // freistehender Garten: klassisches Wegekreuz
    ctx.beginPath(); ctx.moveTo(mNE.x, mNE.y); ctx.lineTo(mSW.x, mSW.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mES.x, mES.y); ctx.lineTo(mWN.x, mWN.y); ctx.stroke();
  }
  ctx.lineCap = 'butt';
  if (exposed < 4) { ctx.fillStyle = 'rgba(228,218,194,.55)'; ctx.beginPath(); ctx.ellipse(ctr.x, ctr.y, 3 * s, 1.7 * s, 0, 0, 7); ctx.fill(); }   // Wegekreuzung

  // ---- Hecken NUR an freien Kanten -> Innenkanten verschwinden, Flächen verschmelzen ----
  const hedge = (P0, P1) => {
    const e0 = lerp(P0, ctr, 0.06), e1 = lerp(P1, ctr, 0.06);
    ctx.strokeStyle = 'rgba(150,140,116,.5)'; ctx.lineWidth = Math.max(1, 1.4 * s);   // dünne Steinkante
    ctx.beginPath(); ctx.moveTo(P0.x, P0.y); ctx.lineTo(P1.x, P1.y); ctx.stroke();
    for (const t of [0.22, 0.5, 0.78]) {                                              // Heckenbüsche (reihen sich über Kacheln zu einer Hecke)
      const p = lerp(lerp(e0, e1, t), ctr, 0.06), r = 3.3 * s;
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 1.2 * s, r, r * 0.45, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#4f7d34'; ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.3, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#67a043'; ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y - r * 0.55, r * 0.62, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(p.x - r * 0.4, p.y - r * 0.7, r * 0.26, 0, 7); ctx.fill();
    }
  };
  if (!nNE) hedge(c.N, c.E);
  if (!nSE) hedge(c.E, c.S);
  if (!nSW) hedge(c.S, c.W);
  if (!nWN) hedge(c.W, c.N);

  // ---- Mittelstück: Pavillon für ausgerichtete 2×2-Blöcke, sonst Bäume/Blüten ----
  let topY = ctr.y - 8 * s;
  // Diese Kachel ist die SÜDOST-Ecke eines 2×2-Blocks, wenn W-, N- und NW-Nachbar Gärten sind.
  const block2 = nNE && nWN && dNW;
  let pavilion = false;
  if (block2) {
    // Freistehender 2×2 (nichts grenzt erweiternd an) -> IMMER ein Pavillon (dein Beispiel: 4 -> 1 großer mit Pavillon).
    // In größeren Anlagen verteilt die Parität (ungerade/ungerade) die Pavillons überlappungsfrei,
    // dazwischen wachsen Bäume & Blumenbeete.
    const ext = [[gx - 1, gy - 2], [gx, gy - 2], [gx - 2, gy - 1], [gx - 2, gy], [gx - 1, gy + 1], [gx, gy + 1], [gx + 1, gy - 1], [gx + 1, gy]];
    const standalone = !ext.some(([ex, ey]) => isGarden(ex, ey));
    pavilion = standalone || (gx % 2 === 1 && gy % 2 === 1);
  }
  if (pavilion) {
    topY = drawGardenPavilion(c.N, s);                  // Mittelpunkt = gemeinsamer Eckpunkt der vier Kacheln
  } else if (interior) {                                 // voll umschlossene Kachel: üppige Bepflanzung
    const r = hash01(gx, gy);
    if (r < 0.5) topY = drawGardenTree(ctr, s, r);
    else {                                               // Blumenbeet
      const cols = ['#e4d24a', '#d85a7a', '#e08a3a', '#cf6fae', '#e8e0c0'];
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, rr = 3.2 * s;
        ctx.fillStyle = cols[(i + ((r * 5) | 0)) % cols.length];
        ctx.beginPath(); ctx.arc(ctr.x + Math.cos(a) * rr, ctr.y + Math.sin(a) * rr * (TH / TW), 1.4 * s, 0, 7); ctx.fill(); }
    }
  } else {                                               // Randkachel: ein dezentes Element zur offenen Seite
    const r = hash01(gx, gy);
    if (r < 0.4) drawGardenTree(ctr, s, r * 0.5), topY = ctr.y - 14 * s;
    else { const cols = ['#e4d24a', '#d85a7a', '#e08a3a', '#cf6fae'];
      for (const [col, dx, dy] of [[cols[0], 0, -1], [cols[1], -3, 2], [cols[2], 3, 1], [cols[3], 1, 4]]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ctr.x + dx * s, ctr.y + dy * s, 1.2 * s, 0, 7); ctx.fill(); } }
  }
  return { cx: c.cx, topY };
}

// ====== SKULPTUREN — EIN Baumenüfeld, mehrere Varianten ======
// Jede platzierte Skulptur wählt deterministisch (positionsbasiert -> stabil,
// kein Flackern, über die Karte gemischt) eine Variante. Alle Varianten haben
// identische Attraktivität/Kosten — reine optische Varianz.
const STATUE_NAMES = ['Statue', 'Reiterstandbild', 'Schmucksäule', 'Obelisk', 'Büste'];
function statueVariant(gx, gy) { return Math.floor(hash01(gx + 101, gy + 57) * STATUE_NAMES.length); }
function statueVariantName(gx, gy) { return STATUE_NAMES[statueVariant(gx, gy)]; }

// gepflasterter Platz (gemeinsam für alle Varianten)
function statuePlaza(c, ctr, s) {
  ctx.save(); ctx.translate(c.bx + 3 * s, c.by + 2 * s); ctx.scale(1, TH / TW);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(0, 0, TW * 0.3 * s, 0, 7); ctx.fill(); ctx.restore();
  const I = p => ({ x: ctr.x + (p.x - ctr.x) * 0.9, y: ctr.y + (p.y - ctr.y) * 0.9 });
  ctx.fillStyle = '#cabfa4'; poly([I(c.N), I(c.E), I(c.S), I(c.W)]);
  ctx.strokeStyle = 'rgba(60,45,28,.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(I(c.N).x, I(c.N).y); ctx.lineTo(I(c.S).x, I(c.S).y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(I(c.E).x, I(c.E).y); ctx.lineTo(I(c.W).x, I(c.W).y); ctx.stroke();
}
// zentrierter Marmorsockel; liefert oberen Mittelpunkt
function statuePlinth(c, ctr, baseH, col) {
  const P = p => ({ x: ctr.x + (p.x - ctr.x) * 0.42, y: ctr.y + (p.y - ctr.y) * 0.42 });
  const pN = P(c.N), pE = P(c.E), pS = P(c.S), pW = P(c.W), up = (p, d) => ({ x: p.x, y: p.y - d });
  ctx.fillStyle = shade(col, -0.14); poly([pW, pS, up(pS, baseH), up(pW, baseH)]);
  ctx.fillStyle = shade(col, -0.30); poly([pS, pE, up(pE, baseH), up(pS, baseH)]);
  ctx.fillStyle = col; poly([up(pN, baseH), up(pE, baseH), up(pS, baseH), up(pW, baseH)]);
  ctx.strokeStyle = 'rgba(60,50,34,.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(up(pW, baseH).x, up(pW, baseH).y); ctx.lineTo(up(pS, baseH).x, up(pS, baseH).y); ctx.lineTo(up(pE, baseH).x, up(pE, baseH).y); ctx.stroke();
  return { x: ctr.x, y: ctr.y - baseH };
}
// V0 — stehende Figur (Marmor)
function statueStanding(P, s, m, mSh) {
  const fx = P.x, fy = P.y, H = 20 * s, w = 4.6 * s;
  ctx.fillStyle = m; ctx.beginPath();
  ctx.moveTo(fx - w * 0.5, fy); ctx.lineTo(fx + w * 0.5, fy); ctx.lineTo(fx + w * 0.3, fy - H * 0.72); ctx.lineTo(fx - w * 0.3, fy - H * 0.72); ctx.closePath(); ctx.fill();
  ctx.fillStyle = mSh; ctx.beginPath();
  ctx.moveTo(fx + w * 0.04, fy); ctx.lineTo(fx + w * 0.5, fy); ctx.lineTo(fx + w * 0.3, fy - H * 0.72); ctx.lineTo(fx + w * 0.04, fy - H * 0.72); ctx.closePath(); ctx.fill();
  ctx.fillStyle = m; ctx.beginPath(); ctx.arc(fx, fy - H * 0.84, 2.6 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = m; ctx.lineWidth = Math.max(1.4, 1.6 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx, fy - H * 0.58); ctx.lineTo(fx + 5.5 * s, fy - H * 0.7); ctx.stroke(); ctx.lineCap = 'butt';
  return fy - H - 2 * s;
}
// V1 — Reiterstandbild (Bronze/Patina)
function statueEquestrian(P, s, br, brSh) {
  const cx = P.x, gnd = P.y, bw = 12 * s, legH = 7 * s, bodyY = gnd - legH;
  ctx.strokeStyle = brSh; ctx.lineWidth = Math.max(1.4, 1.7 * s); ctx.lineCap = 'round';   // vier Beine
  for (const dx of [-bw * 0.34, -bw * 0.12, bw * 0.12, bw * 0.34]) { ctx.beginPath(); ctx.moveTo(cx + dx, bodyY + 1.5 * s); ctx.lineTo(cx + dx * 1.08, gnd); ctx.stroke(); }
  ctx.lineCap = 'butt';
  ctx.fillStyle = br; ctx.beginPath(); ctx.ellipse(cx, bodyY, bw * 0.5, 4.6 * s, 0, 0, 7); ctx.fill();          // Rumpf
  ctx.fillStyle = brSh; ctx.beginPath(); ctx.ellipse(cx, bodyY + 1.6 * s, bw * 0.48, 3 * s, 0, 0, 7); ctx.fill();
  const nx = cx + bw * 0.42, ny = bodyY - 2 * s;                                                                 // Hals + Kopf (nach +x)
  ctx.fillStyle = br; ctx.beginPath(); ctx.moveTo(cx + bw * 0.28, bodyY - 2.5 * s); ctx.lineTo(nx, ny - 6 * s); ctx.lineTo(nx + 3.2 * s, ny - 6 * s); ctx.lineTo(cx + bw * 0.42, bodyY + 1 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(nx + 3.4 * s, ny - 6.6 * s, 2.4 * s, 1.7 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = brSh; ctx.lineWidth = Math.max(1.2, 1.4 * s);                                                // Schweif (nach -x)
  ctx.beginPath(); ctx.moveTo(cx - bw * 0.48, bodyY); ctx.lineTo(cx - bw * 0.64, bodyY + 4.5 * s); ctx.stroke();
  const rx = cx - 1 * s, rby = bodyY - 4 * s, rH = 9 * s;                                                        // Reiter
  ctx.fillStyle = br; ctx.fillRect(rx - 1.7 * s, rby - rH, 3.4 * s, rH);
  ctx.beginPath(); ctx.arc(rx, rby - rH - 1.7 * s, 2 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = br; ctx.lineWidth = Math.max(1.2, 1.5 * s); ctx.lineCap = 'round';                          // erhobener Arm
  ctx.beginPath(); ctx.moveTo(rx, rby - rH * 0.6); ctx.lineTo(rx + 5 * s, rby - rH * 0.5); ctx.stroke(); ctx.lineCap = 'butt';
  return rby - rH - 4 * s;
}
// V2 — Schmucksäule mit Bronze-Urne (vom Boden)
function statueColumnUrn(P, s, m, mSh, br) {
  const cx = P.x, gnd = P.y, H = 22 * s, w = 3.2 * s;
  ctx.fillStyle = m; ctx.fillRect(cx - w, gnd - H, w * 2, H);
  ctx.fillStyle = mSh; ctx.fillRect(cx + w * 0.1, gnd - H, w * 0.9, H);
  ctx.strokeStyle = 'rgba(120,110,90,.3)'; ctx.lineWidth = 1;
  for (const t of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(cx + w * t, gnd - H + 2 * s); ctx.lineTo(cx + w * t, gnd - 2 * s); ctx.stroke(); }
  ctx.fillStyle = m; ctx.fillRect(cx - w * 1.4, gnd - H - 2.5 * s, w * 2.8, 2.5 * s);   // Kapitell
  ctx.fillRect(cx - w * 1.4, gnd - 3 * s, w * 2.8, 3 * s);                              // Basis
  const uy = gnd - H - 2.5 * s;                                                          // Urne (Bronze)
  ctx.fillStyle = br; ctx.beginPath();
  ctx.moveTo(cx - 4.5 * s, uy - 2 * s); ctx.quadraticCurveTo(cx - 5.6 * s, uy - 9 * s, cx - 2.6 * s, uy - 11 * s);
  ctx.lineTo(cx + 2.6 * s, uy - 11 * s); ctx.quadraticCurveTo(cx + 5.6 * s, uy - 9 * s, cx + 4.5 * s, uy - 2 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(br, 0.12); ctx.beginPath(); ctx.ellipse(cx, uy - 11 * s, 3.2 * s, 1.2 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = br; ctx.lineWidth = Math.max(1.2, 1.5 * s);
  ctx.beginPath(); ctx.arc(cx - 4.4 * s, uy - 7 * s, 2 * s, -0.6, 2.0); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + 4.4 * s, uy - 7 * s, 2 * s, 1.1, 3.7); ctx.stroke();
  return uy - 12 * s;
}
// V3 — Obelisk (roter Granit, vom Boden)
function statueObelisk(P, s, gr, grSh) {
  const cx = P.x, gnd = P.y, H = 30 * s, wB = 4.4 * s, wT = 2.0 * s;
  ctx.fillStyle = grSh; ctx.fillRect(cx - wB * 1.1, gnd - 3 * s, wB * 2.2, 3 * s);       // Basisblock
  ctx.fillStyle = gr; ctx.beginPath();                                                   // Schaft Vorderseite
  ctx.moveTo(cx - wB, gnd - 3 * s); ctx.lineTo(cx + wB * 0.2, gnd - 3 * s); ctx.lineTo(cx + wT * 0.1, gnd - 3 * s - H); ctx.lineTo(cx - wT, gnd - 3 * s - H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = grSh; ctx.beginPath();                                                 // Schaft rechte Seite
  ctx.moveTo(cx + wB * 0.2, gnd - 3 * s); ctx.lineTo(cx + wB, gnd - 4.5 * s); ctx.lineTo(cx + wT * 0.6, gnd - 4.5 * s - H); ctx.lineTo(cx + wT * 0.1, gnd - 3 * s - H); ctx.closePath(); ctx.fill();
  const ty = gnd - 3 * s - H;                                                            // Pyramidion
  ctx.fillStyle = shade(gr, 0.08); ctx.beginPath(); ctx.moveTo(cx - wT, ty); ctx.lineTo(cx + wT * 0.1, ty); ctx.lineTo(cx - wT * 0.4, ty - 4 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = grSh; ctx.beginPath(); ctx.moveTo(cx + wT * 0.1, ty); ctx.lineTo(cx + wT * 0.6, ty - 1.5 * s); ctx.lineTo(cx - wT * 0.4, ty - 4 * s); ctx.closePath(); ctx.fill();
  return ty - 4.5 * s;
}
// V4 — Büste auf kurzer Säule (Marmor, vom Boden)
function statueBust(P, s, m, mSh) {
  const cx = P.x, gnd = P.y, H = 14 * s, w = 3.4 * s;
  ctx.fillStyle = m; ctx.fillRect(cx - w, gnd - H, w * 2, H);
  ctx.fillStyle = mSh; ctx.fillRect(cx + w * 0.1, gnd - H, w * 0.9, H);
  ctx.fillStyle = m; ctx.fillRect(cx - w * 1.3, gnd - H - 2 * s, w * 2.6, 2 * s);
  const by = gnd - H - 2 * s;
  ctx.fillStyle = m; ctx.beginPath(); ctx.moveTo(cx - 5 * s, by); ctx.lineTo(cx + 5 * s, by); ctx.lineTo(cx + 3.4 * s, by - 5 * s); ctx.lineTo(cx - 3.4 * s, by - 5 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = mSh; ctx.beginPath(); ctx.moveTo(cx + 0.2 * s, by); ctx.lineTo(cx + 5 * s, by); ctx.lineTo(cx + 3.4 * s, by - 5 * s); ctx.lineTo(cx + 0.2 * s, by - 5 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = m; ctx.beginPath(); ctx.arc(cx, by - 7.5 * s, 3 * s, 0, 7); ctx.fill();
  return by - 11 * s;
}

function drawStatue(gx, gy, baseLift) {
  const s = cam.scale;
  const marble = '#ece6d6', marbleSh = '#cfc7b2', bronze = '#6fae93', bronzeSh = '#4f8a72', gran = '#b9897a', granSh = '#8f6557';
  const c = isoCorners(gx, gy, baseLift, 0);
  const ctr = { x: c.bx, y: c.by };
  statuePlaza(c, ctr, s);
  const v = statueVariant(gx, gy);
  let topY;
  if (v === 2) topY = statueColumnUrn(ctr, s, marble, marbleSh, bronze);
  else if (v === 3) topY = statueObelisk(ctr, s, gran, granSh);
  else if (v === 4) topY = statueBust(ctr, s, marble, marbleSh);
  else {
    const top = statuePlinth(c, ctr, 12 * s, marble);
    topY = (v === 1) ? statueEquestrian(top, s, bronze, bronzeSh) : statueStanding(top, s, marble, marbleSh);
  }
  return { cx: c.cx, topY };
}

function drawRoadblock(gx, gy, baseLift) {
  const s = cam.scale;
  const c = isoCorners(gx, gy, baseLift, 0);
  const ctr = { x: c.bx, y: c.by };
  const L = lerp(c.W, ctr, 0.20), R = lerp(c.E, ctr, 0.20);
  const postH = 12 * s;
  const Lt = { x: L.x, y: L.y - postH }, Rt = { x: R.x, y: R.y - postH };
  // Schatten der Pfosten
  ctx.fillStyle = 'rgba(20,12,4,.18)';
  for (const p of [L, R]) { ctx.beginPath(); ctx.ellipse(p.x + 1.5 * s, p.y + 1 * s, 3 * s, 1.4 * s, 0, 0, 7); ctx.fill(); }
  // Pfosten
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = Math.max(2, 2.6 * s); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(Lt.x, Lt.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(R.x, R.y); ctx.lineTo(Rt.x, Rt.y); ctx.stroke();
  ctx.lineCap = 'butt';
  // Querbalken (rot) + weiße Streifen
  ctx.strokeStyle = '#c5332a'; ctx.lineWidth = Math.max(3, 3.6 * s);
  ctx.beginPath(); ctx.moveTo(Lt.x, Lt.y); ctx.lineTo(Rt.x, Rt.y); ctx.stroke();
  ctx.strokeStyle = '#f4f0e8'; ctx.lineWidth = Math.max(3, 3.6 * s);
  const seg = 6;
  for (let i = 0; i < seg; i += 2) { const p0 = lerp(Lt, Rt, i / seg), p1 = lerp(Lt, Rt, (i + 1) / seg);
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
  return { cx: c.cx, topY: Math.min(Lt.y, Rt.y) };
}


// ============================================================
//  MONUMENTE & KORNSPEICHER
// ============================================================
// Quader in Kachel-Koordinaten (u,v 0..1, Höhe h0..h1 in px bei Zoom 1); zeichnet die zwei Sichtwände + Deckel
function _mk(gx, gy, baseLift) {
  const s = cam.scale, bl = (baseLift || 0) * s;
  const P = (u, v, h) => { const p = project(gx + u, gy + v); return { x: p.x, y: p.y - bl - h * s }; };
  const box = (u0, v0, u1, v1, h0, h1, col, opt) => {
    const sw = [P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)];
    const se = [P(u1, v1, h0), P(u1, v0, h0), P(u1, v0, h1), P(u1, v1, h1)];
    const top = [P(u0, v0, h1), P(u1, v0, h1), P(u1, v1, h1), P(u0, v1, h1)];
    ctx.fillStyle = shade(col, -0.10); poly(sw);
    ctx.fillStyle = shade(col, -0.28); poly(se);
    if (!(opt && opt.noTop)) { ctx.fillStyle = shade(col, 0.06); poly(top); }
    return { sw, se, top };
  };
  return { s, P, box };
}
function _groundShadow(gx, gy, baseLift, k) {
  const s = cam.scale, p = project(gx + 0.5, gy + 0.5);
  ctx.save(); ctx.translate(p.x + 6 * s, p.y + 3 * s - (baseLift || 0) * s); ctx.scale(1, TH / TW);
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.arc(0, 0, TW * k * s, 0, 7); ctx.fill(); ctx.restore();
}
// Triumphbogen: Marmorbau mit großem Mitteldurchgang, Säulen, Attika mit Inschrift und bronzener Quadriga
function drawTriumphArch(gx, gy, baseLift) {
  const { s, P, box } = _mk(gx, gy, baseLift), M = '#ece4d0';
  _groundShadow(gx, gy, baseLift, 0.42);
  const c = isoCorners(gx, gy, baseLift, 0), ctr = { x: c.bx, y: c.by }; statuePlaza(c, ctr, s);
  const u0 = 0.12, u1 = 0.88, v0 = 0.36, v1 = 0.64, H = 34;
  // Durchgang quer (v-Richtung): dunkle Öffnung erst, dann Pfeiler
  const b = box(u0, v0, u1, v1, 0, H, M);
  const arch = (A, B, h, w, u, along) => {                                  // Bogenöffnung auf einer Wand
    const L = lerp(A[0], A[1], u - w / 2), R = lerp(A[0], A[1], u + w / 2);
    const top = h * s, rr = Math.hypot(R.x - L.x, R.y - L.y) / 2, mx = (L.x + R.x) / 2, my = (L.y + R.y) / 2;
    ctx.fillStyle = '#2a2219'; ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.x, L.y - top);
    ctx.ellipse(mx, my - top, rr, rr * 0.9, 0, Math.PI, 0); ctx.lineTo(R.x, R.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,150,90,.35)'; ctx.beginPath(); ctx.moveTo(L.x + (R.x - L.x) * 0.3, L.y + (R.y - L.y) * 0.3);      // Durchblick
    ctx.lineTo(L.x + (R.x - L.x) * 0.85, L.y + (R.y - L.y) * 0.85); ctx.lineTo(L.x + (R.x - L.x) * 0.85, L.y + (R.y - L.y) * 0.85 - top * 0.35); ctx.lineTo(L.x + (R.x - L.x) * 0.3, L.y + (R.y - L.y) * 0.3 - top * 0.35); ctx.fill();
    ctx.strokeStyle = 'rgba(80,66,44,.55)'; ctx.lineWidth = Math.max(1, 0.9 * s); ctx.beginPath(); ctx.ellipse(mx, my - top, rr + 1.2 * s, rr * 0.9 + 1.2 * s, 0, Math.PI, 0); ctx.stroke();
  };
  arch([b.sw[0], b.sw[1]], [], 15, 0.3, 0.5);                               // großer Mittelbogen
  arch([b.sw[0], b.sw[1]], [], 8, 0.11, 0.17); arch([b.sw[0], b.sw[1]], [], 8, 0.11, 0.83);
  arch([b.se[0], b.se[1]], [], 13, 0.4, 0.5);                               // Seitendurchgang
  // vorgesetzte Säulen auf der Schauseite
  for (const u of [0.04, 0.3, 0.7, 0.96]) { const p0 = lerp(b.sw[0], b.sw[1], u);
    ctx.fillStyle = '#f6f0e2'; ctx.fillRect(p0.x - 1.1 * s, p0.y - 30 * s, 2.2 * s, 30 * s);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(p0.x + 0.3 * s, p0.y - 30 * s, 0.8 * s, 30 * s);
    ctx.fillStyle = '#d8cdb2'; ctx.fillRect(p0.x - 1.7 * s, p0.y - 31.5 * s, 3.4 * s, 1.6 * s); }
  // Gesims + Attika mit Inschrift
  box(u0 - 0.02, v0 - 0.02, u1 + 0.02, v1 + 0.02, H, H + 2.5, '#f4eddb');
  const at = box(u0 + 0.02, v0 + 0.02, u1 - 0.02, v1 - 0.02, H + 2.5, H + 12, M);
  ctx.fillStyle = 'rgba(70,54,30,.55)';
  for (let i = 0; i < 2; i++) { const a = lerp(at.sw[3], at.sw[2], 0.15), bb = lerp(at.sw[3], at.sw[2], 0.85), y = (i + 1) * 3 * s;
    for (let k = 0; k < 9; k++) { const p = lerp(a, bb, (k + 0.5) / 9); ctx.fillRect(p.x - 0.8 * s, p.y + y, 1.5 * s, 1.2 * s); } }
  // Quadriga (Bronze, Patina)
  const q = P(0.5, 0.5, H + 12), br = '#5f9a80', brD = '#3f6f5b';
  for (let i = 0; i < 4; i++) { const x = q.x - 6 * s + i * 3.2 * s, y = q.y - 1 * s;
    ctx.fillStyle = i % 2 ? brD : br; ctx.beginPath(); ctx.ellipse(x, y - 3.4 * s, 2.2 * s, 1.4 * s, -0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x - 2 * s, y - 5.2 * s, 0.9 * s, 1.3 * s, 0.5, 0, 7); ctx.fill();
    ctx.strokeStyle = brD; ctx.lineWidth = Math.max(0.8, 0.6 * s); ctx.beginPath(); ctx.moveTo(x - 1 * s, y - 2.4 * s); ctx.lineTo(x - 1.5 * s, y); ctx.moveTo(x + 1.2 * s, y - 2.4 * s); ctx.lineTo(x + 1.6 * s, y); ctx.stroke(); }
  ctx.fillStyle = br; ctx.fillRect(q.x + 5 * s, q.y - 5 * s, 4 * s, 4 * s);                // Wagen
  ctx.beginPath(); ctx.arc(q.x + 7 * s, q.y - 8 * s, 1.3 * s, 0, 7); ctx.fill(); ctx.fillRect(q.x + 6.2 * s, q.y - 7 * s, 1.6 * s, 3 * s);   // Lenker
  const win = (typeof winterAmount === 'function') ? winterAmount(tickCount) : 0;
  if (win > 0) { ctx.fillStyle = 'rgba(244,247,252,' + (0.7 * win).toFixed(2) + ')'; poly(at.top); }
  return { cx: c.cx, topY: q.y - 10 * s };
}
// Ehrensäule (wie die Trajanssäule): Sockel mit Reliefs, Schaft mit Spiralfries, Kapitell und Kaiserstatue
function drawHonorColumn(gx, gy, baseLift) {
  const { s, P, box } = _mk(gx, gy, baseLift), M = '#ece4d0';
  _groundShadow(gx, gy, baseLift, 0.3);
  const c = isoCorners(gx, gy, baseLift, 0), ctr = { x: c.bx, y: c.by }; statuePlaza(c, ctr, s);
  // langer Schatten der Säule
  ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ctr.x, ctr.y); ctx.lineTo(ctr.x + 26 * s, ctr.y + 12 * s); ctx.stroke(); ctx.restore();
  const pl = box(0.3, 0.3, 0.7, 0.7, 0, 13, M);
  box(0.27, 0.27, 0.73, 0.73, 13, 15, '#f4eddb');
  for (const face of [pl.sw, pl.se]) { const a = lerp(face[0], face[1], 0.2), b = lerp(face[0], face[1], 0.8);    // Relief-Feld
    ctx.strokeStyle = 'rgba(90,72,44,.4)'; ctx.lineWidth = 1; ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y) - 10 * s, Math.abs(b.x - a.x), 7 * s + Math.abs(b.y - a.y)); }
  const base = P(0.5, 0.5, 15), H = 62 * s, r = 4.6 * s;
  // Schaft (Zylinder mit Licht links)
  const g = ctx.createLinearGradient(base.x - r, 0, base.x + r, 0);
  g.addColorStop(0, '#f6f0e2'); g.addColorStop(0.45, '#e6dcc4'); g.addColorStop(1, '#b8ab8c');
  ctx.fillStyle = g; ctx.fillRect(base.x - r, base.y - H, 2 * r, H);
  ctx.beginPath(); ctx.ellipse(base.x, base.y, r, r * 0.45, 0, 0, Math.PI); ctx.fill();
  // Spiralfries (vordere Bänder)
  ctx.strokeStyle = 'rgba(110,90,58,.55)'; ctx.lineWidth = Math.max(0.8, 0.7 * s);
  const turns = 9, step = H / turns;
  for (let i = 0; i < turns; i++) { const y0 = base.y - i * step;
    ctx.beginPath(); ctx.moveTo(base.x - r, y0 - step * 0.1); ctx.quadraticCurveTo(base.x, y0 - step * 0.2 + r * 0.45, base.x + r, y0 - step * 0.6); ctx.stroke();
    ctx.fillStyle = 'rgba(120,96,60,.25)';                                                       // Figürchen im Fries
    for (let k = 0; k < 3; k++) { const t = (k + 0.5) / 3, x = base.x - r + t * 2 * r, y = y0 - step * (0.12 + t * 0.48) + Math.sin(t * Math.PI) * r * 0.3;
      ctx.fillRect(x - 0.4 * s, y - 2.6 * s, 0.8 * s, 2.2 * s); } }
  // Kapitell + Statue
  ctx.fillStyle = '#f4eddb'; ctx.fillRect(base.x - r - 1.6 * s, base.y - H - 2.4 * s, 2 * r + 3.2 * s, 2.6 * s);
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(base.x + r * 0.4, base.y - H - 2.4 * s, r * 0.6 + 1.6 * s, 2.6 * s);
  const topY = statueStanding({ x: base.x, y: base.y - H - 2.4 * s }, s * 0.75, '#6fae93', '#4f8a72');
  return { cx: c.cx, topY };
}
// Kornspeicher (Horreum): langer, wuchtiger Speicherbau mit Strebepfeilern, Lüftungsschlitzen, Ziegeldach
function drawHorreum(gx, gy, baseLift) {
  const { s, P, box } = _mk(gx, gy, baseLift), W = '#c7a77a';
  _groundShadow(gx, gy, baseLift, 0.46);
  const u0 = 0.1, u1 = 0.9, v0 = 0.2, v1 = 0.8, H = 22;
  box(u0 - 0.03, v0 - 0.03, u1 + 0.03, v1 + 0.03, 0, 3, '#a89a80');                  // Sockel gegen Feuchtigkeit
  const b = box(u0, v0, u1, v1, 3, H, W, { noTop: true });
  // Strebepfeiler + Lüftungsschlitze
  for (const [A, B, n] of [[b.sw[0], b.sw[1], 5], [b.se[0], b.se[1], 4]]) {
    for (let i = 0; i <= n; i++) { const p = lerp(A, B, i / n); ctx.fillStyle = shade(W, -0.2); ctx.fillRect(p.x - 1 * s, p.y - 19 * s, 2 * s, 19 * s); }
    for (let i = 0; i < n; i++) { const p = lerp(A, B, (i + 0.5) / n); ctx.fillStyle = '#2e2418'; ctx.fillRect(p.x - 0.5 * s, p.y - 15 * s, 1 * s, 5 * s); } }
  // Tor auf der Schauseite
  const d = lerp(b.sw[0], b.sw[1], 0.5); ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.moveTo(d.x - 3 * s, d.y); ctx.lineTo(d.x - 3 * s, d.y - 8 * s);
  ctx.arc(d.x, d.y - 8 * s, 3 * s, Math.PI, 0); ctx.lineTo(d.x + 3 * s, d.y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(0.8, 0.6 * s); ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 10 * s); ctx.stroke();
  // Satteldach (First entlang u)
  const ridgeA = P(u0 - 0.04, 0.5, H + 9), ridgeB = P(u1 + 0.04, 0.5, H + 9);
  const eSW0 = P(u0 - 0.04, v1 + 0.05, H - 1), eSW1 = P(u1 + 0.04, v1 + 0.05, H - 1), eNE0 = P(u0 - 0.04, v0 - 0.05, H - 1), eNE1 = P(u1 + 0.04, v0 - 0.05, H - 1);
  ctx.fillStyle = shade(W, -0.32); poly([P(u1, v1, H), P(u1, v0, H), ridgeB]);                           // Giebeldreieck SE
  ctx.fillStyle = '#b8643c'; poly([eNE0, eNE1, ridgeB, ridgeA]);
  ctx.fillStyle = '#a3542f'; poly([eSW0, eSW1, ridgeB, ridgeA]);
  ctx.strokeStyle = 'rgba(70,28,12,.35)'; ctx.lineWidth = Math.max(0.8, 0.6 * s);
  for (let i = 1; i < 12; i++) { const a = lerp(eSW0, eSW1, i / 12), r = lerp(ridgeA, ridgeB, i / 12); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(r.x, r.y); ctx.stroke(); }
  ctx.strokeStyle = '#7d3c20'; ctx.lineWidth = Math.max(1, 1.2 * s); ctx.beginPath(); ctx.moveTo(ridgeA.x, ridgeA.y); ctx.lineTo(ridgeB.x, ridgeB.y); ctx.stroke();
  const win = (typeof winterAmount === 'function') ? winterAmount(tickCount) : 0;
  if (win > 0) { ctx.fillStyle = 'rgba(240,244,250,' + (0.75 * win).toFixed(2) + ')'; poly([eSW0, eSW1, ridgeB, ridgeA]); poly([eNE0, eNE1, ridgeB, ridgeA]); }
  // Säcke + Arbeiter am Tor
  if (typeof propSack === 'function') { const f = P(0.5, v1 + 0.16, 0); propSack(f.x - 5 * s, f.y, s); propSack(f.x - 2.5 * s, f.y + 1.2 * s, s); }
  if (typeof drawWorker === 'function' && grid[gy][gx].staffed !== false) { const f = P(0.62, v1 + 0.2, 0); drawWorker(f.x, f.y, s, gx + gy, '#c9b591', 'carry'); }
  return { cx: P(0.5, 0.5, 0).x, topY: ridgeA.y };
}

// Kleine Marmorstatue als Dachschmuck (Akroterion): 'god' = stehende Gottheit mit erhobenem Arm,
// 'nikeL'/'nikeR' = geflügelte Victoria an den Traufecken. Licht von links oben.
function marbleFigure(x, y, s, pose, seed) {
  const M = '#f3eee2', MS = '#cbc2ad', ED = 'rgba(70,60,40,.45)';
  ctx.lineWidth = Math.max(0.6, 0.45 * s); ctx.strokeStyle = ED;
  ctx.fillStyle = MS; ctx.fillRect(x - 1.6 * s, y - 1.2 * s, 3.2 * s, 1.2 * s);          // kleiner Sockel
  ctx.fillStyle = M; ctx.fillRect(x - 1.6 * s, y - 1.2 * s, 1.9 * s, 1.2 * s);
  const by = y - 1.2 * s;
  if (pose === 'god') {
    const H = 9.5 * s;
    ctx.fillStyle = M; ctx.beginPath(); ctx.moveTo(x - 1.6 * s, by); ctx.lineTo(x + 1.6 * s, by); ctx.lineTo(x + 1 * s, by - H * 0.7); ctx.lineTo(x - 1 * s, by - H * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = MS; ctx.beginPath(); ctx.moveTo(x + 0.2 * s, by); ctx.lineTo(x + 1.6 * s, by); ctx.lineTo(x + 1 * s, by - H * 0.7); ctx.lineTo(x + 0.2 * s, by - H * 0.7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,108,84,.45)'; ctx.beginPath(); ctx.moveTo(x - 0.5 * s, by - 0.5 * s); ctx.lineTo(x - 0.2 * s, by - H * 0.6); ctx.stroke();   // Faltenwurf
    ctx.fillStyle = M; ctx.strokeStyle = ED; ctx.beginPath(); ctx.arc(x, by - H * 0.82, 1.15 * s, 0, 7); ctx.fill(); ctx.stroke();   // Kopf
    ctx.lineCap = 'round'; ctx.strokeStyle = M; ctx.lineWidth = Math.max(0.9, 0.9 * s);                                              // erhobener Arm
    ctx.beginPath(); ctx.moveTo(x - 0.8 * s, by - H * 0.62); ctx.lineTo(x - 2.4 * s, by - H * 1.0); ctx.stroke();
    ctx.strokeStyle = MS; ctx.lineWidth = Math.max(0.6, 0.45 * s); ctx.beginPath(); ctx.moveTo(x - 2.6 * s, by - H * 1.12); ctx.lineTo(x - 2.2 * s, by + 0.2 * s); ctx.stroke();   // Zepter
    ctx.lineCap = 'butt';
  } else {
    const dir = pose === 'nikeR' ? 1 : -1, H = 7 * s;
    ctx.fillStyle = MS; ctx.strokeStyle = ED;                                                                                         // Flügel
    ctx.beginPath(); ctx.moveTo(x, by - H * 0.65); ctx.quadraticCurveTo(x + dir * 3.6 * s, by - H * 1.05, x + dir * 3.2 * s, by - H * 0.35); ctx.quadraticCurveTo(x + dir * 2 * s, by - H * 0.45, x, by - H * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = M; ctx.beginPath(); ctx.moveTo(x - 1.2 * s, by); ctx.lineTo(x + 1.2 * s, by); ctx.lineTo(x + 0.7 * s - dir * 0.6 * s, by - H * 0.72); ctx.lineTo(x - 0.7 * s - dir * 0.6 * s, by - H * 0.72); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - dir * 0.6 * s, by - H * 0.86, 0.95 * s, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = M; ctx.lineWidth = Math.max(0.7, 0.6 * s); ctx.beginPath(); ctx.moveTo(x - dir * 0.4 * s, by - H * 0.62); ctx.lineTo(x - dir * 2.4 * s, by - H * 0.8); ctx.stroke();
    ctx.strokeStyle = '#9fb27a'; ctx.lineWidth = Math.max(0.6, 0.4 * s); ctx.beginPath(); ctx.arc(x - dir * 2.8 * s, by - H * 0.84, 0.7 * s, 0, 7); ctx.stroke();   // Lorbeerkranz
  }
  ctx.lineWidth = 1;
}
// Marmortafel mit angedeuteter Inschrift mittig auf dem Gebälk (Unterkante A-B, Oberkante C-D)
function inscriptionPlaque(A, B, C, D, s) {
  const p0 = lerp(A, B, 0.3), p1 = lerp(A, B, 0.7), q0 = lerp(C, D, 0.3), q1 = lerp(C, D, 0.7);
  const ins = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  const a = ins(p0, q0, 0.2), b = ins(p1, q1, 0.2), c = ins(p1, q1, 0.8), d = ins(p0, q0, 0.8);
  ctx.fillStyle = '#f1ebdc'; poly([a, b, c, d]);
  ctx.strokeStyle = 'rgba(90,74,48,.45)'; ctx.lineWidth = Math.max(0.6, 0.5 * s); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = 'rgba(80,62,36,.55)';
  for (let r = 0; r < 2; r++) { const t = 0.36 + r * 0.3, L = ins(a, d, t), R = ins(b, c, t);
    for (let k = 0; k < 6; k++) { const u = 0.12 + (k + 0.5) / 6 * 0.76; ctx.fillRect(L.x + (R.x - L.x) * u - 0.45 * s, L.y + (R.y - L.y) * u - 0.3 * s, 0.9 * s, 0.6 * s); } }
  ctx.lineWidth = 1;
}


// ============================================================
//  BRÄNDE & RUINEN
// ============================================================
// Flammen, Funken und eine dunkle Rauchsäule über einem brennenden Gebäude (Stärke wächst mit der Branddauer);
// nach dem Löschen (charred) nur noch schwelender, heller Rauch.
function drawBurning(gx, gy) {
  const t = grid[gy][gx], s = cam.scale, e = ((TERR[t.terr] || TERR.grass).elev || 0) * STEP * s;
  const H = (typeof _occH === 'function') ? _occH(t.type, t) : 30;
  const p = project(gx + 0.5, gy + 0.5), cx = p.x, base = p.y - e;
  const top = base - H * 0.72 * s, wind = ENV.wind;
  const burning = t.burning > 0, prog = burning ? 1 - t.burning / BURN_TICKS : 0, k = burning ? 0.45 + 0.55 * Math.min(1, prog * 1.6) : 0;
  // Rauchsäule (bei Brand dunkel, nach dem Löschen hell und dünn)
  const nP = burning ? 14 : 7;
  for (let i = 0; i < nP; i++) {
    const tt = ((animT * (burning ? 0.55 : 0.35) + i / nP) % 1);
    const px = cx + Math.sin(tt * 5 + i + gx) * 3 * s + tt * (8 + 34 * wind) * s, py = top - 4 * s - tt * (burning ? 70 : 40) * s;
    const r = (3 + tt * (burning ? 11 : 6)) * s;
    const col = burning ? (tt < 0.25 ? '52,40,34' : '70,66,64') : '150,148,144';
    ctx.fillStyle = 'rgba(' + col + ',' + ((burning ? 0.5 : 0.28) * (1 - tt) * (burning ? k + 0.3 : 1)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
  }
  if (!burning) return;
  // Ruß an den Wänden
  ctx.fillStyle = 'rgba(30,20,14,' + (0.45 * k).toFixed(3) + ')';
  const W = TW * 0.42 * s;
  ctx.beginPath(); ctx.moveTo(cx - W, base - 2 * s); ctx.lineTo(cx, base + W * 0.5 - 2 * s); ctx.lineTo(cx + W, base - 2 * s); ctx.lineTo(cx + W, top + 4 * s); ctx.lineTo(cx, top + W * 0.5); ctx.lineTo(cx - W, top + 4 * s); ctx.closePath(); ctx.fill();
  // Flammenzungen über Dach und aus den Fenstern
  const nF = 7;
  for (let i = 0; i < nF; i++) {
    const u = (i + 0.5) / nF, x = cx + (u - 0.5) * 2 * W * 0.85, y = top + Math.abs(u - 0.5) * W * 0.5 + 2 * s;
    const ph = animT * (8 + i) + i * 2.1 + gx, h = (8 + 10 * k + Math.sin(ph) * 4) * s * (0.7 + 0.3 * Math.sin(i * 1.7));
    const lean = (wind * 5 + Math.sin(ph * 0.7) * 1.5) * s, w = (2.4 + k * 1.6) * s;
    for (const [col, f] of [['rgba(220,70,20,0.85)', 1], ['rgba(255,150,40,0.95)', 0.72], ['rgba(255,230,140,1)', 0.4]]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w * f, y);
      ctx.quadraticCurveTo(x - w * f * 0.6 + lean * 0.3, y - h * f * 0.6, x + lean * f, y - h * f);
      ctx.quadraticCurveTo(x + w * f * 0.7 + lean * 0.2, y - h * f * 0.5, x + w * f, y); ctx.closePath(); ctx.fill(); }
  }
  for (let i = 0; i < 2; i++) { const side = i ? 1 : -1, x = cx + side * W * 0.5, y = base - H * 0.32 * s;   // Flammen aus Fenstern
    const h = (4 + 3 * Math.sin(animT * 9 + i)) * s * k; ctx.fillStyle = 'rgba(255,140,40,0.9)';
    ctx.beginPath(); ctx.moveTo(x - 1.5 * s, y); ctx.quadraticCurveTo(x, y - h * 1.2, x + wind * 2 * s, y - h * 1.6); ctx.quadraticCurveTo(x + 1 * s, y - h * 0.6, x + 1.5 * s, y); ctx.fill(); }
  // Funken
  ctx.fillStyle = 'rgba(255,200,90,0.9)';
  for (let i = 0; i < 10; i++) { const tt = (animT * 0.9 + i * 0.137) % 1, x = cx + Math.sin(i * 7.3 + animT) * W * 0.6 + tt * wind * 20 * s, y = top - tt * 50 * s;
    ctx.globalAlpha = 1 - tt; ctx.fillRect(x, y, 0.9 * s, 0.9 * s); }
  ctx.globalAlpha = 1;
  // Löschtrupp: wenn eine Feuerwache in Reichweite ist, kippen zwei Männer Eimer ins Feuer
  if (grid.some((row, yy) => Math.abs(yy - gy) <= FIREHOUSE_REACH && row.some((c, xx) => c.type === 'firehouse' && c.staffed && Math.abs(xx - gx) <= FIREHOUSE_REACH))) {
    for (let i = 0; i < 2; i++) { const q = project(gx + 0.5 + (i ? 0.62 : -0.1), gy + (i ? 0.45 : 1.12)), wx = q.x, wy = q.y - e;
      _workKind = 'always'; drawWorker(wx, wy, s, gx * 3 + i, '#b8442e', 'stand'); _workKind = 'work';
      const ph = (animT * 1.4 + i * 0.5) % 1;                                          // Wasserschwall
      if (ph < 0.45) { ctx.strokeStyle = 'rgba(170,210,240,' + (0.8 * (1 - ph / 0.45)).toFixed(2) + ')'; ctx.lineWidth = Math.max(1, 1.2 * s); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(wx + (i ? -2 : 2) * s, wy - 8 * s); ctx.quadraticCurveTo((wx + cx) / 2, wy - 18 * s, cx + (i ? 4 : -4) * s, top + 6 * s); ctx.stroke(); ctx.lineCap = 'butt'; } }
  }
}
// Ruine: verkohlte Mauerreste mit gezackter Oberkante, gestürzte Balken, Schutthaufen; schwelt nach einem Brand noch eine Weile
function drawRuin(gx, gy, baseLift) {
  const t = grid[gy][gx], s = cam.scale, fire = t.ruinKind === 'fire';
  const c = isoCorners(gx, gy, baseLift, 0), P = (u, v, h) => { const p = project(gx + u, gy + v); return { x: p.x, y: p.y - (baseLift || 0) * s - h * s }; };
  const R = (i) => rng2(gx * 13 + i * 7, gy * 31 + i * 3);
  // verbrannter / staubiger Boden
  ctx.save(); ctx.translate(c.bx, c.by); ctx.scale(1, TH / TW);
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, TW * 0.48 * s);
  gr.addColorStop(0, fire ? 'rgba(30,22,16,.75)' : 'rgba(120,108,90,.6)'); gr.addColorStop(1, fire ? 'rgba(40,30,20,0)' : 'rgba(120,108,90,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, TW * 0.48 * s, 0, 7); ctx.fill(); ctx.restore();
  const L = Math.max(0, Math.min(4, t.ruinLvl | 0)), wallH = 8 + L * 4;
  const big = t.ruinOf && t.ruinOf !== 'house';
  const stone = big ? '#b4a68a' : ['#b79f7a', '#c4ad86', '#d1c2a2', '#d8ccb0', '#e2d8c2'][L];
  const sw = shade(stone, fire ? -0.42 : -0.12), se = shade(stone, fire ? -0.55 : -0.28);
  // Mauerreste: zwei Wandstücke (SW und SE) mit unregelmäßiger Bruchkante
  const wall = (u0, v0, u1, v1, col, seed) => { const n = 6, pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push(P(0.12 + (u0 + (u1 - u0) * u) * 0.76, 0.12 + (v0 + (v1 - v0) * u) * 0.76, 0)); }
    const tops = pts.map((p, i) => ({ x: p.x, y: p.y - wallH * s * (0.25 + 0.75 * R(seed + i)) * (i === 0 || i === n ? 1 : (R(seed + 20 + i) < 0.3 ? 0.35 : 1)) }));
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const p of pts) ctx.lineTo(p.x, p.y);
    for (let i = n; i >= 0; i--) ctx.lineTo(tops[i].x, tops[i].y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,22,14,.4)'; ctx.lineWidth = Math.max(0.6, 0.5 * s); ctx.beginPath(); for (let i = 0; i <= n; i++) i ? ctx.lineTo(tops[i].x, tops[i].y) : ctx.moveTo(tops[i].x, tops[i].y); ctx.stroke();
    if (fire) { ctx.fillStyle = 'rgba(20,14,10,.5)'; for (let i = 1; i < n; i += 2) { const a = lerp(pts[i], tops[i], 0.5); ctx.fillRect(a.x - 1 * s, a.y - 2 * s, 2 * s, 3 * s); } }   // ausgebrannte Fensterhöhlen
  };
  wall(0, 0, 0, 1, sw, 1);          // linke Rückwand-Reste (NW)
  wall(0, 0, 1, 0, se, 9);          // rechte Rückwand-Reste (NE)
  // Schutthaufen
  for (let i = 0; i < 9; i++) { const q = P(0.25 + R(40 + i) * 0.55, 0.3 + R(50 + i) * 0.55, 0), r = (1.4 + R(60 + i) * 2.4) * s;
    ctx.fillStyle = i % 3 === 0 ? shade(stone, -0.2) : i % 3 === 1 ? '#8a7f70' : (fire ? '#3a2e24' : '#a8977c');
    ctx.beginPath(); ctx.ellipse(q.x, q.y - r * 0.4, r * 1.3, r * 0.8, 0, 0, 7); ctx.fill(); }
  // verkohlte Balken / Dachsparren
  ctx.lineCap = 'round';
  for (let i = 0; i < (fire ? 4 : 2); i++) { const a = P(0.2 + R(70 + i) * 0.6, 0.25 + R(80 + i) * 0.5, 0), b = P(0.3 + R(90 + i) * 0.5, 0.2 + R(95 + i) * 0.6, 4 + R(99 + i) * wallH * 0.7);
    ctx.strokeStyle = fire ? '#241a12' : '#6a4a2c'; ctx.lineWidth = Math.max(1, 1.6 * s); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  ctx.lineCap = 'butt';
  // Glut + Rauch, solange es schwelt
  if (t.smolder > 0) { const k = Math.min(1, t.smolder / 30);
    for (let i = 0; i < 4; i++) { const q = P(0.35 + R(110 + i) * 0.35, 0.4 + R(120 + i) * 0.35, 0), fl = 0.6 + 0.4 * Math.sin(animT * 4 + i * 2);
      ctx.fillStyle = 'rgba(255,' + (90 + 60 * fl | 0) + ',30,' + (0.8 * k * fl).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(q.x, q.y - 1 * s, 1.4 * s, 0.7 * s, 0, 0, 7); ctx.fill(); }
    for (let i = 0; i < 6; i++) { const tt = (animT * 0.3 + i / 6) % 1, q = P(0.5, 0.55, 2);
      ctx.fillStyle = 'rgba(120,116,112,' + (0.32 * (1 - tt) * k).toFixed(3) + ')'; ctx.beginPath();
      ctx.arc(q.x + tt * (6 + 26 * ENV.wind) * s + Math.sin(tt * 6 + i) * 2 * s, q.y - tt * 40 * s, (2 + tt * 7) * s, 0, 7); ctx.fill(); } }
  return { cx: c.cx, topY: P(0.5, 0.5, wallH).y };
}


// ============================================================
//  SEUCHE & VERFALL (sichtbare Zustände)
// ============================================================
// Seuche: fahlgrüne Miasma-Schwaden, gelbes Warntuch am Fenster, ein Kranker liegt vor dem Haus
function drawPlague(gx, gy) {
  const t = grid[gy][gx], s = cam.scale, e = ((TERR[t.terr] || TERR.grass).elev || 0) * STEP * s;
  const H = (typeof _occH === 'function') ? _occH(t.type, t) : 30, p = project(gx + 0.5, gy + 0.5), cx = p.x, base = p.y - e;
  const f = project(gx + 0.6, gy + 0.96), fy = f.y - e - H * 0.45 * s, fl = Math.sin(animT * 2.5 + gx) * 0.8 * s;   // gelbes Tuch
  ctx.fillStyle = '#d8b630'; ctx.beginPath(); ctx.moveTo(f.x, fy); ctx.lineTo(f.x + 4 * s, fy + 0.6 * s); ctx.lineTo(f.x + 4 * s + fl, fy + 5 * s); ctx.lineTo(f.x + fl * 0.5, fy + 4.5 * s); ctx.closePath(); ctx.fill();
  const q = project(gx + 0.55, gy + 1.08), qy = q.y - e;                                          // Kranker auf einer Matte
  ctx.fillStyle = '#8a7a5a'; ctx.beginPath(); ctx.ellipse(q.x, qy, 5 * s, 1.8 * s, 0.15, 0, 7); ctx.fill();
  ctx.fillStyle = '#d8cfb8'; ctx.beginPath(); ctx.ellipse(q.x + 0.5 * s, qy - 0.8 * s, 3.4 * s, 1.2 * s, 0.15, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8a07a'; ctx.beginPath(); ctx.arc(q.x - 3 * s, qy - 1.3 * s, 1.2 * s, 0, 7); ctx.fill();
}
// Verfall (Einsturzgefahr): Risse im Mauerwerk, bröckelnde Ecke, gelegentlich rieselnder Staub
function drawDecay(gx, gy) {
  const t = grid[gy][gx], s = cam.scale, e = ((TERR[t.terr] || TERR.grass).elev || 0) * STEP * s;
  const H = (typeof _occH === 'function') ? _occH(t.type, t) : 30;
  const P = (u, v, h) => { const p = project(gx + u, gy + v); return { x: p.x, y: p.y - e - h * s }; };
  const R = (i) => rng2(gx * 19 + i * 5, gy * 23 + i * 11);
  ctx.strokeStyle = 'rgba(40,28,18,.7)'; ctx.lineWidth = Math.max(0.7, 0.55 * s); ctx.lineJoin = 'round';
  for (let k = 0; k < 3; k++) {                                       // Zickzack-Risse auf beiden Sichtwänden
    const se = k % 2 === 1, u = 0.2 + R(k) * 0.6, h0 = H * (0.25 + R(k + 5) * 0.4);
    let p = se ? P(0.94, u, h0) : P(u, 0.94, h0); ctx.beginPath(); ctx.moveTo(p.x, p.y);
    for (let j = 0; j < 4; j++) { p = { x: p.x + (R(k * 7 + j) - 0.5) * 3 * s, y: p.y - (2.5 + R(k * 9 + j) * 2) * s }; ctx.lineTo(p.x, p.y); }
    ctx.stroke(); }
  const c = P(0.94, 0.94, H * 0.62);                                  // abgebrochene Ecke
  ctx.fillStyle = 'rgba(60,44,30,.55)'; ctx.beginPath(); ctx.moveTo(c.x - 3 * s, c.y); ctx.lineTo(c.x, c.y + 2 * s); ctx.lineTo(c.x + 3 * s, c.y - 0.5 * s); ctx.lineTo(c.x, c.y - 3 * s); ctx.closePath(); ctx.fill();
  const ph = (animT * 0.25 + R(30)) % 1;                              // Staub rieselt
  if (ph < 0.3) { const d = P(0.94, 0.94, 0); ctx.fillStyle = 'rgba(190,175,150,' + (0.5 * (1 - ph / 0.3)).toFixed(2) + ')';
    for (let i = 0; i < 6; i++) ctx.fillRect(c.x + (R(40 + i) - 0.5) * 4 * s, c.y + ph / 0.3 * (d.y - c.y) * (0.3 + R(50 + i) * 0.7), 0.8 * s, 0.8 * s); }
}

// Miasma-Schwaden über einem Seuchenhaus (eigener Durchgang über den Dächern, damit sie nicht verdeckt werden)
const _sickTiles = [];
function drawMiasma(gx, gy) {
  const t = grid[gy][gx], s = cam.scale, e = ((TERR[t.terr] || TERR.grass).elev || 0) * STEP * s;
  const H = (typeof _occH === 'function') ? _occH(t.type, t) : 30, p = project(gx + 0.5, gy + 0.5);
  for (let i = 0; i < 10; i++) { const tt = (animT * 0.1 + i / 10) % 1, a = i / 10 * Math.PI * 2 + animT * 0.25;
    const x = p.x + Math.cos(a) * (8 + tt * 10) * s + tt * ENV.wind * 12 * s, y = p.y - e - H * 0.75 * s - tt * 22 * s + Math.sin(a) * 4 * s;
    ctx.fillStyle = 'rgba(140,165,80,' + (0.3 * Math.sin(tt * Math.PI)).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(x, y, (6 + tt * 9) * s, (3 + tt * 4.5) * s, 0, 0, 7); ctx.fill(); }
}
