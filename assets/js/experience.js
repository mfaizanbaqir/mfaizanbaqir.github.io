/* Experience illustrations: small, physically based scenes for each research position.
   - Kyung Hee: aircraft wing split into two substructures; the outboard part is replaced by a
     trained network, coupled through interface forces, and the assembly vibrates in the exact
     first bending and first torsion mode shapes of a uniform cantilever.
   - Lund: cross-laminated timber building (uniform shear building, exact first mode) excited by
     ground vibration from a passing train; top-floor acceleration is recorded.
   - Auckland: satellite on an electrodynamic shaker under a sine sweep; the response follows the
     base-excitation transmissibility of a damped single-degree-of-freedom system.
   Motion is slowed and amplitudes are exaggerated for display. */
(() => {
  const FB = window.FB;
  if (!FB) return;
  const { fitCanvas, visibleLoop, cmap, reduceMotion } = FB;
  const MONO = '"JetBrains Mono", ui-monospace, monospace';
  const txt = (ctx, s, x, y, col = 'rgba(200,212,232,0.75)', size = 9, align = 'left') => {
    ctx.font = `${size}px ${MONO}`; ctx.fillStyle = col; ctx.textAlign = align; ctx.fillText(s, x, y);
  };
  const quad = (ctx, P) => { ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.closePath(); };

  /* ---------------- Kyung Hee: data-driven substructuring of an aircraft wing ----------------
     A 13 s story on a half-span aircraft model: split the wing at mid-span, replace the outboard
     part by a trained network, couple the parts through interface forces λ, and show the coupled
     wing in its first bending and first torsion modes (exact uniform-cantilever shapes). */
  const B1 = 1.8751040687, S1 = 0.7340955137;
  const bend = (x) => Math.cosh(B1 * x) - Math.cos(B1 * x) - S1 * (Math.sinh(B1 * x) - Math.sin(B1 * x));
  const BEND1 = bend(1);
  const ease = (a) => (a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a));
  const NET = [[0.62, [0.25, 0.5, 0.75]], [0.77, [0.14, 0.38, 0.62, 0.86]], [0.92, [0.3, 0.7]]];
  const STEPS = ['Split', 'Learn', 'Couple', 'Vibrate'];
  function wing(ctx, w, h, t) {
    const S = Math.min(w / 4.5, h / 2.75), ox = w * 0.2, oy = h * 0.6;
    const P = (x, y, z) => [ox + x * S + y * S * 0.26, oy - y * S * 0.52 - z * S * 0.9];
    const sec = (t % 13000) / 1000;
    const win = (a, b, c, d) => ease((sec - a) / (b - a)) * (1 - ease((sec - c) / (d - c)));
    const sep = win(1.0, 2.2, 6.0, 7.0), ml = win(3.0, 4.2, 12.3, 12.9), lam = win(6.2, 6.7, 7.6, 8.3);
    const vib = win(7.6, 8.2, 12.2, 12.8), mode = sec < 10.2 ? 0 : 1, mfade = Math.min(1, Math.abs(sec - 10.2) / 0.35);
    const step = sec < 3 || sec > 12.6 ? 0 : sec < 6.2 ? 1 : sec < 7.6 ? 2 : 3;
    const ph = Math.sin(sec * 2 * Math.PI * (mode ? 1.3 : 0.85)) * vib * mfade;
    const L = 3, nx = 18, ny = 6, GAP = 0.34;
    const shape = (xi, eta, c) => (mode === 0 ? 0.42 * (bend(xi) / BEND1) : 0.3 * Math.sin((Math.PI * xi) / 2) * (eta - 0.38) * c);
    const geo = (xi, eta, out) => {
      const c = 1 - 0.5 * xi, y = 0.42 * xi + eta * c;
      return { x: xi * L + (out ? sep * GAP : 0), y, z: shape(xi, eta, c) * ph + (out ? sep * 0.1 : 0) };
    };
    const at = (xi, eta, out, dz = 0) => { const q = geo(xi, eta, out); return P(q.x, q.y, q.z + dz); };

    // fuselage: shaded tube along the flight direction, with fin and tailplane
    const XC = -0.3, R = 0.27;
    const rad = (y) => R * Math.min(1, Math.sqrt(Math.max(0, (y + 1.05) / 0.75))) * (y > 1.3 ? 1 - 0.62 * Math.min(1, (y - 1.3) / 0.8) : 1);
    [['#14213d', 1, 0], ['#22355c', 0.78, 0.16], ['#33497a', 0.42, 0.42]].forEach(([col, k, up]) => {
      ctx.fillStyle = col;
      for (let y = -1.05; y <= 2.1; y += 0.03) { const r = rad(y); if (r <= 0) continue; const c = P(XC, y, up * r); ctx.beginPath(); ctx.arc(c[0], c[1], r * S * k, 0, 7); ctx.fill(); }
    });
    ctx.fillStyle = 'rgba(160,190,240,0.55)';
    for (let y = -0.35; y < 1.2; y += 0.17) { const c = P(XC + R * 0.55, y, R * 0.45); ctx.beginPath(); ctx.arc(c[0], c[1], 1.3, 0, 7); ctx.fill(); }
    quad(ctx, [P(XC + 0.06, -0.82, 0.12), P(XC + 0.2, -0.62, 0.2), P(XC + 0.12, -0.55, 0.26), P(XC - 0.04, -0.75, 0.2)]);
    ctx.fillStyle = 'rgba(143,176,255,0.75)'; ctx.fill();
    quad(ctx, [P(XC, 1.45, R * 0.7), P(XC, 2.05, 0.12), P(XC, 2.18, 0.82), P(XC, 1.92, 0.82)]); ctx.fillStyle = '#26385e'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.stroke();
    quad(ctx, [P(XC, 1.7, 0.05), P(XC + 0.78, 1.98, 0.05), P(XC + 0.78, 2.14, 0.05), P(XC, 2.06, 0.05)]); ctx.fillStyle = '#2c4170'; ctx.fill(); ctx.stroke();

    // engine on a pylon under the inboard wing (moves with the wing)
    const nz = geo(0.3, 0.3, false).z + 0.08, n0 = 0.9;
    const pa = P(n0, 0.24, nz - 0.02), pb = P(n0, 0.24, nz - 0.16);
    ctx.strokeStyle = '#3a5080'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
    [['#1a2a4c', 1, 0], ['#3a5285', 0.6, 0.04]].forEach(([col, k, up]) => {
      ctx.fillStyle = col;
      for (let y = -0.32; y <= 0.42; y += 0.03) { const c = P(n0, y, nz - 0.24 + up); ctx.beginPath(); ctx.arc(c[0], c[1], 0.11 * S * k, 0, 7); ctx.fill(); }
    });
    const inl = P(n0, -0.33, nz - 0.24); ctx.fillStyle = '#0a1326'; ctx.beginPath(); ctx.ellipse(inl[0], inl[1], 0.08 * S, 0.075 * S, 0, 0, 7); ctx.fill();

    // undeformed outline (ghost) while vibrating
    if (vib > 0.05) {
      ctx.strokeStyle = `rgba(255,255,255,${0.12 * vib})`; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
      quad(ctx, [P(0, 0, 0), P(L, 0.42, 0), P(L, 0.92, 0), P(0, 1, 0)]); ctx.stroke(); ctx.setLineDash([]);
    }

    // wing surface: inboard part Ω₁ (finite elements), outboard part Ω₂ (finite elements, then a network)
    const ref = 0.42;
    [false, true].forEach((out) => {
      const i0 = out ? nx / 2 : 0, i1 = out ? nx : nx / 2, z0 = out ? sep * 0.1 : 0;
      for (let j = ny - 1; j >= 0; j--) for (let i = i0; i < i1; i++) {
        const c = [geo(i / nx, j / ny, out), geo((i + 1) / nx, j / ny, out), geo((i + 1) / nx, (j + 1) / ny, out), geo(i / nx, (j + 1) / ny, out)];
        const amp = c.reduce((s, q) => s + Math.abs(q.z - z0), 0) / 4;
        quad(ctx, c.map((q) => P(q.x, q.y, q.z)));
        const sh = 0.6 + 0.4 * (1 - j / ny);
        ctx.fillStyle = vib > 0.02 ? cmap(0.12 + 0.85 * Math.min(1, amp / ref), 0.94) : `rgb(${Math.round(78 * sh)},${Math.round(112 * sh)},${Math.round(178 * sh)})`;
        ctx.fill();
        if (out && ml > 0) { ctx.fillStyle = `rgba(150,110,240,${ml * (0.62 - 0.4 * vib)})`; ctx.fill(); }
        const mesh = out ? 1 - ml : 1;
        if (mesh > 0.02) { ctx.strokeStyle = `rgba(10,22,48,${0.6 * mesh})`; ctx.lineWidth = 0.7; ctx.stroke(); }
      }
      // leading-edge highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.1; ctx.beginPath();
      for (let i = i0; i <= i1; i++) { const p = at(i / nx, 0, out); i > i0 ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
      ctx.stroke();
    });

    // the network inside Ω₂: nodes, edges and signals travelling through it
    if (ml > 0.02) {
      const nodes = NET.map(([xi, etas]) => etas.map((eta) => at(xi, eta, true, 0.03)));
      ctx.strokeStyle = `rgba(225,215,255,${0.32 * ml})`; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let l = 0; l < nodes.length - 1; l++) nodes[l].forEach((a) => nodes[l + 1].forEach((b) => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }));
      ctx.stroke();
      nodes.flat().forEach((p, k) => {
        const pulse = 0.5 + 0.5 * Math.sin(sec * 5 + k);
        ctx.fillStyle = `rgba(255,255,255,${ml})`; ctx.beginPath(); ctx.arc(p[0], p[1], 2.2 + pulse * 0.9, 0, 7); ctx.fill();
        ctx.strokeStyle = `rgba(180,150,255,${ml})`; ctx.lineWidth = 1; ctx.stroke();
      });
      for (let k = 0; k < 4; k++) {
        const u = (sec * 0.9 + k / 4) % 1, a = nodes[0][k % 3], b = nodes[1][(k * 3 + 1) % 4], c = nodes[2][k % 2];
        const [p, q, r] = u < 0.5 ? [a, b, u * 2] : [b, c, u * 2 - 1];
        ctx.fillStyle = `rgba(232,180,100,${ml})`; ctx.beginPath(); ctx.arc(p[0] + (q[0] - p[0]) * r, p[1] + (q[1] - p[1]) * r, 2, 0, 7); ctx.fill();
      }
    }

    // interface at mid-span: both faces glow; interface forces λ appear while coupling
    ctx.save(); ctx.shadowColor = '#e8b464'; ctx.shadowBlur = 10; ctx.strokeStyle = '#e8b464'; ctx.lineWidth = 2.2;
    [false, true].forEach((out) => { const A = at(0.5, 0, out), Bq = at(0.5, 1, out); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(Bq[0], Bq[1]); ctx.stroke(); });
    ctx.restore();
    if (lam > 0.02) {
      const col = `rgba(232,180,100,${lam})`;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.3;
      [0.2, 0.5, 0.8].forEach((eta) => {
        const a = at(0.5, eta, false, 0.02), b = at(0.5, eta, true, 0.02), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        [-1, 1].forEach((sg) => {
          ctx.beginPath(); ctx.moveTo(mx + sg * 11, my); ctx.lineTo(mx + sg * 4, my); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(mx + sg * 1.5, my); ctx.lineTo(mx + sg * 5, my - 2.6); ctx.lineTo(mx + sg * 5, my + 2.6); ctx.closePath(); ctx.fill();
        });
      });
      const tp = at(0.5, 1, false, 0.05); txt(ctx, 'λ', tp[0] + 4, tp[1] - 6, col, 12, 'center');
    }

    // labels, caption and step bar
    const l1 = at(0.22, 1.15, false, 0.06), l2 = at(0.78, 1.2, true, 0.1);
    txt(ctx, 'Ω₁ · FE', l1[0], l1[1], '#b9c8ff', 9.5, 'center');
    txt(ctx, ml > 0.5 ? 'Ω₂ · ML' : 'Ω₂ · FE', l2[0], l2[1], ml > 0.5 ? '#d4c4ff' : '#b9c8ff', 9.5, 'center');
    const cap = ['Split the wing into substructures', 'Learn Ω₂ with a neural network', 'Couple the parts through λ', mode ? 'Coupled wing · 1st torsion mode' : 'Coupled wing · 1st bending mode'][step];
    txt(ctx, cap, 12, 18, 'rgba(232,236,244,0.92)', 9.5);
    const sw = (w - 24) / STEPS.length;
    STEPS.forEach((s, k) => {
      const x = 12 + k * sw, on = k === step;
      ctx.fillStyle = on ? '#e8b464' : k < step ? 'rgba(232,180,100,0.45)' : 'rgba(255,255,255,0.14)'; ctx.fillRect(x, h - 22, sw - 6, 2.5);
      txt(ctx, `${k + 1} ${s}`, x, h - 8, on ? '#f3d9a6' : 'rgba(200,212,232,0.55)', 8.5);
    });
  }

  /* ---------------- Lund: CLT building + train-induced vibration ---------------- */
  const NST = 5, PHI = Array.from({ length: NST + 1 }, (_, i) => Math.sin((Math.PI * i) / (2 * NST + 1)) / Math.sin((Math.PI * NST) / (2 * NST + 1)));
  const accBuf = new Float32Array(120); let accHead = 0, lastAcc = 0;
  function building(ctx, w, h, t) {
    const S = Math.min(w / 4.4, h / 3.0), ox = w * 0.04, oy = h * 0.88;
    const P = (x, y, z) => [ox + x * S + y * S * 0.5, oy - y * S * 0.28 - z * S];
    // ground plane and track
    ctx.fillStyle = 'rgba(120,150,200,0.06)'; quad(ctx, [P(-0.2, -0.4, 0), P(4.4, -0.4, 0), P(4.4, 2.3, 0), P(-0.2, 2.3, 0)]); ctx.fill();
    ctx.strokeStyle = 'rgba(200,212,232,0.35)'; ctx.lineWidth = 1;
    [0.0, 0.18].forEach((y) => { const a = P(-0.2, y, 0), b = P(4.4, y, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
    // train position (periodic pass), envelope of excitation at the building
    const T = 7.5, s = ((t / 1000) % T) / T, xt = -2.4 + s * 9.2, xb = 2.2;
    const env = Math.exp(-(((xt - xb) / 1.6) ** 2));
    // ground waves from the train
    for (let k = 0; k < 4; k++) {
      const r = (((t / 1000) * 0.9 + k * 0.25) % 1) * 1.8, al = (1 - r / 1.8) * 0.5 * Math.min(1, Math.max(0, 1 - Math.abs(xt - 1.8) / 4));
      if (al <= 0.01) continue;
      ctx.strokeStyle = `rgba(143,176,255,${al})`; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let a = 0; a <= 32; a++) { const th = (a / 32) * Math.PI; const q = P(xt + 0.6 + Math.cos(th) * r, 0.09 + Math.sin(th) * r * 0.9, 0); a ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.stroke();
    }
    // building response: first mode of a uniform shear building
    const u = 0.16 * env * Math.sin((t / 1000) * 2 * Math.PI * 1.4);
    const x0 = 1.7, x1 = 3.2, y0 = 0.8, y1 = 1.6, hs = 0.34;
    const off = (z) => { const f = z / hs, i = Math.min(NST - 1, Math.floor(f)), r = f - i; return u * (PHI[i] + (PHI[i + 1] - PHI[i]) * r); };
    for (let i = 0; i < NST; i++) {
      const za = i * hs, zb = (i + 1) * hs, da = off(za), db = off(zb);
      // side wall (x = x1)
      quad(ctx, [P(x1 + da, y0, za), P(x1 + da, y1, za), P(x1 + db, y1, zb), P(x1 + db, y0, zb)]);
      ctx.fillStyle = '#8a5a2b'; ctx.fill();
      // front wall (y = y0) with CLT colour and windows
      quad(ctx, [P(x0 + da, y0, za), P(x1 + da, y0, za), P(x1 + db, y0, zb), P(x0 + db, y0, zb)]);
      const g = ctx.createLinearGradient(0, P(0, y0, zb)[1], 0, P(0, y0, za)[1]); g.addColorStop(0, '#d9a868'); g.addColorStop(1, '#b98245');
      ctx.fillStyle = g; ctx.fill();
      for (let wn = 0; wn < 3; wn++) {
        const wx0 = x0 + 0.13 + wn * 0.47, wx1 = wx0 + 0.28, wz0 = za + 0.08, wz1 = za + 0.25, d0 = off(wz0), d1 = off(wz1);
        quad(ctx, [P(wx0 + d0, y0, wz0), P(wx1 + d0, y0, wz0), P(wx1 + d1, y0, wz1), P(wx0 + d1, y0, wz1)]);
        ctx.fillStyle = 'rgba(20,40,80,0.85)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 0.8; ctx.stroke();
      }
      // CLT floor slab edge: three lamellae
      for (let l = 0; l < 3; l++) {
        const z = zb - 0.012 - l * 0.02, d = off(z), a = P(x0 + d, y0, z), b = P(x1 + d, y0, z), c = P(x1 + d, y1, z);
        ctx.strokeStyle = l === 1 ? 'rgba(90,55,20,0.9)' : 'rgba(250,220,170,0.75)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
      }
    }
    // roof
    const dr = off(NST * hs), zr = NST * hs;
    quad(ctx, [P(x0 + dr, y0, zr), P(x1 + dr, y0, zr), P(x1 + dr, y1, zr), P(x0 + dr, y1, zr)]); ctx.fillStyle = '#e2b97e'; ctx.fill();
    // sensor on the roof
    const sp = P(x1 - 0.3 + dr, y0 + 0.3, zr); ctx.fillStyle = '#e8b464'; ctx.fillRect(sp[0] - 3, sp[1] - 4, 6, 4);
    // train (three cars) drawn in front
    for (let c = 0; c < 3; c++) {
      const xa = xt - c * 0.72, xb2 = xa + 0.66, ya = -0.02, yb = 0.2, zt = 0.24;
      quad(ctx, [P(xa, ya, zt), P(xb2, ya, zt), P(xb2, yb, zt), P(xa, yb, zt)]); ctx.fillStyle = '#c9d3e6'; ctx.fill();
      quad(ctx, [P(xa, ya, 0.03), P(xb2, ya, 0.03), P(xb2, ya, zt), P(xa, ya, zt)]); ctx.fillStyle = c ? '#9fb4ff' : '#e8eefc'; ctx.fill();
      const wy = P(xa + 0.08, ya, 0.13), wy2 = P(xb2 - 0.08, ya, 0.18);
      ctx.fillStyle = 'rgba(15,28,51,0.85)'; ctx.fillRect(wy[0], wy2[1], wy2[0] - wy[0], wy[1] - wy2[1]);
    }
    // recorded roof acceleration (acceleration of the modal motion ∝ −ω² u)
    if (t - lastAcc > 40) { accBuf[accHead++ % accBuf.length] = -u; lastAcc = t; }
    const gx = 10, gy = 10, gw = 96, gh = 34;
    ctx.fillStyle = 'rgba(10,22,48,0.7)'; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(gx, gy, gw, gh, 6) : ctx.rect(gx, gy, gw, gh); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e8b464'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < accBuf.length; i++) { const v = accBuf[(accHead + i) % accBuf.length], x = gx + 4 + (i / (accBuf.length - 1)) * (gw - 8), y = gy + gh / 2 - (v / 0.16) * (gh / 2 - 4); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    txt(ctx, 'roof acceleration', gx + 4, gy + gh + 11, 'rgba(200,212,232,0.6)', 8);
    txt(ctx, 'CLT building · train-induced vibration', 12, h - 10, 'rgba(232,236,244,0.9)', 9);
  }

  /* ---------------- Auckland: satellite sine-sweep test ---------------- */
  const FN = 32, ZETA = 0.05, F0 = 5, F1 = 100, SWEEP = 9000;
  const trans = (f) => { const r = f / FN, n = 1 + (2 * ZETA * r) ** 2, d = (1 - r * r) ** 2 + (2 * ZETA * r) ** 2; return Math.sqrt(n / d); };
  function satellite(ctx, w, h, t) {
    const s = (t % SWEEP) / SWEEP, f = F0 * (F1 / F0) ** s, T = trans(f);
    const vis = Math.sin((t / 1000) * 2 * Math.PI * 5);
    const base = 1.2 * vis, resp = Math.min(16, 1.2 * T) * Math.sin((t / 1000) * 2 * Math.PI * 5 - Math.atan2(2 * ZETA * (f / FN) ** 3, 1 - (f / FN) ** 2 + (2 * ZETA * f / FN) ** 2));
    const cx = w * 0.3, gy = h - 22;
    // shaker on its trunnion
    ctx.fillStyle = '#1c2b4b'; ctx.fillRect(cx - 50, gy - 6, 100, 8);
    ctx.fillStyle = '#26385e'; ctx.fillRect(cx - 44, gy - 30, 10, 26); ctx.fillRect(cx + 34, gy - 30, 10, 26);
    const bg = ctx.createLinearGradient(cx - 34, 0, cx + 34, 0); bg.addColorStop(0, '#2c3f66'); bg.addColorStop(0.45, '#5a6f9a'); bg.addColorStop(1, '#22345a');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(cx, gy - 18, 34, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.stroke();
    // armature table (moves with the base)
    const ty = gy - 40 - base;
    ctx.fillStyle = '#8b9bb9'; ctx.fillRect(cx - 4, ty, 8, gy - 38 - ty);
    ctx.fillStyle = '#c3cde0'; ctx.beginPath(); ctx.ellipse(cx, ty, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
    // adapter cone + satellite (moves with the response)
    const sy = ty - 6 - (resp - base) * 0.9;
    ctx.fillStyle = '#7e8aa3'; ctx.beginPath(); ctx.moveTo(cx - 22, ty - 2); ctx.lineTo(cx + 22, ty - 2); ctx.lineTo(cx + 14, sy); ctx.lineTo(cx - 14, sy); ctx.closePath(); ctx.fill();
    const bw = 48, bh = 44, top = sy - bh;
    const gold = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0); gold.addColorStop(0, '#9c6b1e'); gold.addColorStop(0.35, '#e8c16e'); gold.addColorStop(0.6, '#c8933a'); gold.addColorStop(1, '#7d5214');
    ctx.fillStyle = gold; ctx.fillRect(cx - bw / 2, top, bw, bh);
    ctx.fillStyle = '#a8742a'; ctx.beginPath(); ctx.moveTo(cx + bw / 2, top); ctx.lineTo(cx + bw / 2 + 12, top - 8); ctx.lineTo(cx + bw / 2 + 12, top + bh - 8); ctx.lineTo(cx + bw / 2, top + bh); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f0d491'; ctx.beginPath(); ctx.moveTo(cx - bw / 2, top); ctx.lineTo(cx - bw / 2 + 12, top - 8); ctx.lineTo(cx + bw / 2 + 12, top - 8); ctx.lineTo(cx + bw / 2, top); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,15,0.45)'; ctx.lineWidth = 0.8;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(cx - bw / 2 + i * 12, top + 2); ctx.lineTo(cx - bw / 2 + i * 12 - 3, top + bh - 2); ctx.stroke(); }
    // stowed solar panels on both sides (flex a little more than the bus near resonance)
    const flap = (resp - base) * 0.35;
    [[-1, cx - bw / 2 - 6], [1, cx + bw / 2 + 14]].forEach(([sd, px]) => {
      ctx.fillStyle = '#1d3a7a'; ctx.fillRect(px - 3, top + 2 - flap * 0.4, 6, bh - 6);
      ctx.strokeStyle = 'rgba(143,176,255,0.6)'; ctx.lineWidth = 0.6;
      for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(px - 3, top + 2 + k * (bh - 6) / 5 - flap * 0.4); ctx.lineTo(px + 3, top + 2 + k * (bh - 6) / 5 - flap * 0.4); ctx.stroke(); }
    });
    // antenna
    ctx.strokeStyle = '#dfe6f2'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx + 4, top - 4); ctx.lineTo(cx + 4, top - 16); ctx.stroke();
    ctx.fillStyle = '#e9eef8'; ctx.beginPath(); ctx.ellipse(cx + 4, top - 18, 11, 4, -0.2, 0, Math.PI * 2); ctx.fill();
    // accelerometers
    ctx.fillStyle = '#e8b464'; ctx.fillRect(cx + 26, ty - 4, 5, 4); ctx.fillRect(cx - 4, top + 8, 5, 5);
    // live transmissibility plot
    const px0 = w * 0.58, px1 = w - 12, py0 = 22, py1 = h - 30, lx = (fq) => px0 + (Math.log(fq / F0) / Math.log(F1 / F0)) * (px1 - px0);
    const TM = trans(FN), ly = (v) => py1 - (Math.log10(Math.max(v, 0.08)) + 1.1) / (Math.log10(TM) + 1.25) * (py1 - py0);
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.strokeRect(px0, py0, px1 - px0, py1 - py0);
    ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(px0, ly(1)); ctx.lineTo(px1, ly(1)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#e8b464'; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let i = 0; i <= 160; i++) { const fq = F0 * (F1 / F0) ** ((i / 160) * s); const x = lx(fq), y = ly(trans(fq)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(lx(f), ly(T), 2.6, 0, Math.PI * 2); ctx.fill();
    txt(ctx, 'sine sweep', px0, py0 - 7, 'rgba(200,212,232,0.6)', 8);
    txt(ctx, `${f.toFixed(0)} Hz`, px1, py0 - 7, '#e8eefc', 8.5, 'right');
    txt(ctx, 'a_sat / a_base', px0 + 4, py0 + 11, 'rgba(200,212,232,0.55)', 7.5);
    txt(ctx, 'satellite on shaker', 12, h - 8, 'rgba(232,236,244,0.9)', 9);
  }

  const SCENES = { khu: wing, lund: building, akl: satellite };
  document.querySelectorAll('canvas.pos-ill[data-ill]').forEach((cv) => {
    const fn = SCENES[cv.dataset.ill];
    if (!fn) return;
    // each scene's story starts from its first step whenever the card scrolls into view
    let start = performance.now(), seen = false;
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !seen) start = performance.now();
      seen = en.isIntersecting;
    }).observe(cv);
    const frame = (now) => {
      const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
      const ctx = fitCanvas(cv, w, h); ctx.clearRect(0, 0, w, h);
      fn(ctx, w, h, reduceMotion ? 1800 : Math.max(0, now - start));
    };
    visibleLoop(cv, frame);
    new ResizeObserver(() => frame(performance.now())).observe(cv);
  });
})();
