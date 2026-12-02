/* Muhammad Faizan Baqir — live demos built from the doctoral thesis
   "Data-Driven Dynamic Substructuring by Integrating Machine Learning into Dual-Assembly Frameworks" (KHU, 2027).
   Every number shown by these figures is computed here, in the browser, except the timing race,
   which replays Table 5.9 of the thesis. */
(() => {
  'use strict';
  const U = window.FB;
  if (!U) return;
  const { $, $$, clamp, COL, fitCanvas, panel, polyline, bindRange, visibleLoop, reduceMotion } = U;
  const MONO = '"JetBrains Mono", monospace';

  /* =========================================================
     Small dense linear algebra (real + complex)
     ========================================================= */
  const mat = (n, m = n) => Array.from({ length: n }, () => new Float64Array(m));
  const eye = (n) => { const A = mat(n); for (let i = 0; i < n; i++) A[i][i] = 1; return A; };
  function mul(A, B) {
    const n = A.length, k = B.length, m = B[0].length, C = mat(n, m);
    for (let i = 0; i < n; i++) {
      const Ai = A[i], Ci = C[i];
      for (let p = 0; p < k; p++) { const a = Ai[p]; if (!a) continue; const Bp = B[p]; for (let j = 0; j < m; j++) Ci[j] += a * Bp[j]; }
    }
    return C;
  }
  const tr = (A) => { const n = A.length, m = A[0].length, T = mat(m, n); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) T[j][i] = A[i][j]; return T; };
  const addM = (A, B, s = 1) => A.map((r, i) => r.map((v, j) => v + s * B[i][j]));
  const pick = (A, rows, cols) => rows.map((r) => Float64Array.from(cols, (c) => A[r][c]));
  function blkdiag(...Ms) {
    const n = Ms.reduce((s, M) => s + M.length, 0), m = Ms.reduce((s, M) => s + (M.length ? M[0].length : 0), 0);
    const C = mat(n, m); let r0 = 0, c0 = 0;
    for (const M of Ms) { if (!M.length) continue; M.forEach((row, i) => row.forEach((v, j) => (C[r0 + i][c0 + j] = v))); r0 += M.length; c0 += M[0].length; }
    return C;
  }
  function inv(A) { // Gauss–Jordan, partial pivoting
    const n = A.length, M = A.map((r) => Float64Array.from(r)), I = eye(n);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]]; [I[c], I[p]] = [I[p], I[c]];
      const d = M[c][c];
      for (let j = 0; j < n; j++) { M[c][j] /= d; I[c][j] /= d; }
      for (let r = 0; r < n; r++) {
        if (r === c) continue; const f = M[r][c]; if (!f) continue;
        for (let j = 0; j < n; j++) { M[r][j] -= f * M[c][j]; I[r][j] -= f * I[c][j]; }
      }
    }
    return I;
  }
  function cholesky(A) {
    const n = A.length, L = mat(n);
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-300)) : s / L[j][j];
    }
    return L;
  }
  function jacobi(S) { // symmetric eigenproblem, cyclic Jacobi
    const n = S.length, A = S.map((r) => Float64Array.from(r)), V = eye(n);
    let scale = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) scale += A[i][j] * A[i][j];
    for (let sweep = 0; sweep < 80; sweep++) {
      let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
      if (off <= 1e-30 * scale) break;
      for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
        const apq = A[p][q]; if (Math.abs(apq) < 1e-300) continue;
        const th = (A[q][q] - A[p][p]) / (2 * apq);
        const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
      }
    }
    const idx = [...Array(n).keys()].sort((a, b) => A[a][a] - A[b][b]);
    return { vals: idx.map((i) => A[i][i]), vecs: idx.map((i) => Float64Array.from(V, (row) => row[i])) }; // vecs[k] = k-th eigenvector
  }
  function geig(K, M) { // K x = lam M x, M SPD; eigenvectors M-normalised
    const L = cholesky(M), Li = inv(L), C = mul(mul(Li, K), tr(Li));
    for (let i = 0; i < C.length; i++) for (let j = 0; j < i; j++) { const v = 0.5 * (C[i][j] + C[j][i]); C[i][j] = v; C[j][i] = v; }
    const { vals, vecs } = jacobi(C), LiT = tr(Li);
    return { vals, vecs: vecs.map((y) => Float64Array.from(LiT, (row) => row.reduce((s, v, k) => s + v * y[k], 0))) };
  }
  // complex solve A X = B (A: n×n, B: n×m) with separate real / imaginary arrays
  function csolve(Ar, Ai, Br, Bi) {
    const n = Ar.length, m = Br[0].length;
    const R = Ar.map((r) => Float64Array.from(r)), I = Ai.map((r) => Float64Array.from(r));
    const xr = Br.map((r) => Float64Array.from(r)), xi = Bi.map((r) => Float64Array.from(r));
    for (let c = 0; c < n; c++) {
      let p = c, best = R[c][c] ** 2 + I[c][c] ** 2;
      for (let r = c + 1; r < n; r++) { const v = R[r][c] ** 2 + I[r][c] ** 2; if (v > best) { best = v; p = r; } }
      if (p !== c) { [R[c], R[p]] = [R[p], R[c]]; [I[c], I[p]] = [I[p], I[c]]; [xr[c], xr[p]] = [xr[p], xr[c]]; [xi[c], xi[p]] = [xi[p], xi[c]]; }
      const dr = R[c][c], di = I[c][c], dd = dr * dr + di * di;
      for (let r = c + 1; r < n; r++) {
        const ar = R[r][c], ai = I[r][c]; if (!ar && !ai) continue;
        const fr = (ar * dr + ai * di) / dd, fi = (ai * dr - ar * di) / dd;
        for (let k = c; k < n; k++) { const br = R[c][k], bi = I[c][k]; R[r][k] -= fr * br - fi * bi; I[r][k] -= fr * bi + fi * br; }
        for (let k = 0; k < m; k++) { const br = xr[c][k], bi = xi[c][k]; xr[r][k] -= fr * br - fi * bi; xi[r][k] -= fr * bi + fi * br; }
      }
    }
    for (let r = n - 1; r >= 0; r--) {
      const dr = R[r][r], di = I[r][r], dd = dr * dr + di * di;
      for (let k = 0; k < m; k++) {
        let sr = xr[r][k], si = xi[r][k];
        for (let j = r + 1; j < n; j++) { sr -= R[r][j] * xr[j][k] - I[r][j] * xi[j][k]; si -= R[r][j] * xi[j][k] + I[r][j] * xr[j][k]; }
        xr[r][k] = (sr * dr + si * di) / dd; xi[r][k] = (si * dr - sr * di) / dd;
      }
    }
    return { re: xr, im: xi };
  }

  /* ---------- Euler–Bernoulli beam finite elements (w, θ per node) ---------- */
  function beamFE(n, L, EI, rA) {
    const le = L / n, N = 2 * (n + 1), K = mat(N), M = mat(N), a = EI / le ** 3, b = (rA * le) / 420, l = le, l2 = le * le;
    const k = [[12, 6 * l, -12, 6 * l], [6 * l, 4 * l2, -6 * l, 2 * l2], [-12, -6 * l, 12, -6 * l], [6 * l, 2 * l2, -6 * l, 4 * l2]];
    const m = [[156, 22 * l, 54, -13 * l], [22 * l, 4 * l2, 13 * l, -3 * l2], [54, 13 * l, 156, -22 * l], [-13 * l, -3 * l2, -22 * l, 4 * l2]];
    for (let e = 0; e < n; e++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { K[2 * e + i][2 * e + j] += a * k[i][j]; M[2 * e + i][2 * e + j] += b * m[i][j]; }
    return { K, M, le };
  }
  // Hermite interpolation of a beam deflection given nodal w and θ
  function hermite(w, th, le, sub = 6) {
    const pts = [];
    for (let e = 0; e < w.length - 1; e++) for (let s = 0; s < sub; s++) {
      const x = s / sub, N1 = 1 - 3 * x * x + 2 * x ** 3, N2 = le * (x - 2 * x * x + x ** 3), N3 = 3 * x * x - 2 * x ** 3, N4 = le * (-x * x + x ** 3);
      pts.push([(e + x) * le, N1 * w[e] + N2 * th[e] + N3 * w[e + 1] + N4 * th[e + 1]]);
    }
    pts.push([(w.length - 1) * le, w[w.length - 1]]);
    return pts;
  }
  function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function lhs(n, dims, rnd) { // Latin hypercube in [0,1]^dims
    const cols = Array.from({ length: dims }, () => { const p = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; });
    return Array.from({ length: n }, (_, i) => cols.map((c) => (c[i] + rnd()) / n));
  }
  const fmtSci = (v) => { if (!isFinite(v)) return '∞'; const e = Math.floor(Math.log10(Math.abs(v))); return e >= 4 ? `${(v / 10 ** e).toFixed(1)}×10${String(e).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).replace('-', '⁻')}` : v.toFixed(v < 10 ? 2 : 0); };
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function arrow(ctx, x0, y0, x1, y1, head = 6) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    polyline(ctx, [[x0, y0], [x1, y1]]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - head * Math.cos(a - 0.45), y1 - head * Math.sin(a - 0.45)); ctx.lineTo(x1 - head * Math.cos(a + 0.45), y1 - head * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
  }
  function label(ctx, text, x, y, color = COL.dim, align = 'left', size = 10.5, weight = '') {
    ctx.font = `${weight} ${size}px ${MONO}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(text, x, y);
  }

  /* =========================================================
     A. The DDDS idea — a floor (finite elements) and three walls
        from one learned family. The final mode shape is a computed
        eigenmode of the drawn plane frame.
     ========================================================= */
  (() => {
    const canvas = $('#concept-canvas');
    if (!canvas) return;
    const cap = $('#concept-cap'), stageBtns = $$('[data-stage]');
    const STAGES = [
      ['Split', 'A large structure is divided into components. Parts that stay the same keep their ordinary finite element models.'],
      ['Learn', 'The part that keeps changing (here the walls: height and thickness) is learned once, from simulations of that part alone.'],
      ['Reuse', 'For any new design, the trained network returns the component instantly, ready to plug in. Nothing is rebuilt.'],
      ['Assemble', 'Physics joins the parts at their interfaces, exactly as for ordinary components, and the whole structure is solved. Shown: a computed vibration mode of this frame.'],
    ];
    const DUR = [4200, 5200, 5000, 8000];
    let stage = 0, t0 = performance.now(), auto = true, pausedUntil = 0, modeNo = 0;
    const rnd = mulberry(7);
    const newDesigns = () => [0, 1, 2].map(() => ({ h: 0.24 + rnd() * 0.2, s: 0.75 + rnd() * 0.5 }));
    let designs = newDesigns(), prevDesigns = designs.map((d) => ({ ...d })), modes = null;
    const samples = lhs(24, 2, mulberry(3));

    // ---- plane frame FE (u, v, θ per node): floor clamped at both ends, three walls rising from it
    function frameModes(des) {
      const nodes = [], els = [], NF = 12, NW = 5;
      for (let i = 0; i <= NF; i++) nodes.push([i / NF, 0]);
      const base = [3, 6, 9];
      const props = { floor: { EA: 2e4, EI: 1, rA: 1 } };
      des.forEach((d, j) => {
        let prev = base[j];
        for (let k = 1; k <= NW; k++) { nodes.push([base[j] / NF, (d.h * k) / NW]); els.push([prev, nodes.length - 1, { EA: 2e4, EI: 0.22 * d.s ** 3, rA: 0.55 * d.s }]); prev = nodes.length - 1; }
      });
      for (let i = 0; i < NF; i++) els.push([i, i + 1, props.floor]);
      const N = nodes.length * 3, K = mat(N), M = mat(N);
      for (const [a, b, p] of els) {
        const [xa, ya] = nodes[a], [xb, yb] = nodes[b], L = Math.hypot(xb - xa, yb - ya), c = (xb - xa) / L, s = (yb - ya) / L;
        const ea = p.EA / L, ei = p.EI, L2 = L * L, L3 = L2 * L, mm = (p.rA * L) / 420, ma = (p.rA * L) / 6;
        const kl = [
          [ea, 0, 0, -ea, 0, 0], [0, 12 * ei / L3, 6 * ei / L2, 0, -12 * ei / L3, 6 * ei / L2], [0, 6 * ei / L2, 4 * ei / L, 0, -6 * ei / L2, 2 * ei / L],
          [-ea, 0, 0, ea, 0, 0], [0, -12 * ei / L3, -6 * ei / L2, 0, 12 * ei / L3, -6 * ei / L2], [0, 6 * ei / L2, 2 * ei / L, 0, -6 * ei / L2, 4 * ei / L]];
        const ml = [
          [2 * ma, 0, 0, ma, 0, 0], [0, 156 * mm, 22 * L * mm, 0, 54 * mm, -13 * L * mm], [0, 22 * L * mm, 4 * L2 * mm, 0, 13 * L * mm, -3 * L2 * mm],
          [ma, 0, 0, 2 * ma, 0, 0], [0, 54 * mm, 13 * L * mm, 0, 156 * mm, -22 * L * mm], [0, -13 * L * mm, -3 * L2 * mm, 0, -22 * L * mm, 4 * L2 * mm]];
        const T = mat(6); for (const o of [0, 3]) { T[o][o] = c; T[o][o + 1] = s; T[o + 1][o] = -s; T[o + 1][o + 1] = c; T[o + 2][o + 2] = 1; }
        const kg = mul(mul(tr(T), kl), T), mg = mul(mul(tr(T), ml), T), dofs = [3 * a, 3 * a + 1, 3 * a + 2, 3 * b, 3 * b + 1, 3 * b + 2];
        for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { K[dofs[i]][dofs[j]] += kg[i][j]; M[dofs[i]][dofs[j]] += mg[i][j]; }
      }
      const fixed = new Set([0, 1, 2, 3 * NF, 3 * NF + 1, 3 * NF + 2]);
      const free = [...Array(N).keys()].filter((i) => !fixed.has(i));
      const { vals, vecs } = geig(pick(K, free, free), pick(M, free, free));
      return {
        nodes, els, freq: vals.slice(0, 3).map(Math.sqrt),
        shapes: vecs.slice(0, 3).map((v) => {
          const u = new Float64Array(N); free.forEach((d, i) => (u[d] = v[i]));
          let mx = 0; for (let i = 0; i < nodes.length; i++) mx = Math.max(mx, Math.hypot(u[3 * i], u[3 * i + 1]));
          return Array.from({ length: nodes.length }, (_, i) => [u[3 * i] / mx, u[3 * i + 1] / mx]);
        }),
      };
    }
    modes = frameModes(designs);

    function setStage(s, manual) {
      stage = s; t0 = performance.now();
      if (s === 2) { prevDesigns = designs.map((d) => ({ ...d })); designs = newDesigns(); modes = frameModes(designs); }
      if (manual) { auto = false; pausedUntil = performance.now() + 15000; }
      stageBtns.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === s)); b.classList.toggle('done', i < s); });
      cap.innerHTML = `<b>${s + 1} · ${STAGES[s][0]}.</b> ${STAGES[s][1]}`;
    }
    stageBtns.forEach((b, i) => b.addEventListener('click', () => { started = true; setStage(i, true); }));
    $$('[data-cmode]').forEach((b) => b.addEventListener('click', () => {
      modeNo = Number(b.dataset.cmode);
      $$('[data-cmode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      started = true;
      if (stage !== 3) setStage(3, true);
    }));
    setStage(0);

    // The story plays once, from step 1, when the figure first comes into view, and ends on the
    // assembled, vibrating structure. "Replay" starts it again from step 1.
    let started = false;
    const replay = $('#concept-replay');
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !started) { started = true; auto = true; setStage(0); }
    }, { threshold: 0.35 }).observe(canvas);
    if (replay) replay.addEventListener('click', () => { replay.hidden = true; auto = true; pausedUntil = 0; setStage(0); });

    const ease = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
    const thumbs = samples.slice(0, 12).map(([a, b]) => ({ h: 0.24 + a * 0.2, s: 0.75 + b * 0.5 }));
    const rgb = (k, a = 1) => { const c = clamp(k, 0, 1), A = [70, 110, 230], B = [240, 170, 80]; return `rgba(${A.map((v, i) => Math.round(v + (B[i] - v) * c)).join(',')},${a})`; };
    function poly(ctx, pts, fill, stroke, lw = 1) {
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    }
    // a small isometric wall-on-slab icon used for designs / samples
    function wallThumb(ctx, x, y, size, d, col, alpha = 1) {
      const k = size, hw = (0.05 + 0.05 * d.s) * k, H = (d.h / 0.44) * k * 0.9, dz = k * 0.32;
      ctx.globalAlpha = alpha;
      poly(ctx, [[x - k * 0.5, y], [x + k * 0.5, y], [x + k * 0.5 + dz, y - dz * 0.6], [x - k * 0.5 + dz, y - dz * 0.6]], 'rgba(70,110,230,0.55)', 'rgba(138,174,255,0.6)', 0.8);
      poly(ctx, [[x + hw, y - 2], [x + hw, y - 2 - H], [x + hw + dz * 0.8, y - 2 - H - dz * 0.48], [x + hw + dz * 0.8, y - 2 - dz * 0.48]], col, null);
      poly(ctx, [[x - hw, y - 2], [x + hw, y - 2], [x + hw, y - 2 - H], [x - hw, y - 2 - H]], '#a8741a', null);
      poly(ctx, [[x - hw, y - 2 - H], [x + hw, y - 2 - H], [x + hw + dz * 0.8, y - 2 - H - dz * 0.48], [x - hw + dz * 0.8, y - 2 - H - dz * 0.48]], '#ffd9a0', null);
      ctx.globalAlpha = 1;
    }
    function netIcon(ctx, x, y, w, h, now, lit) {
      const L = [3, 5, 5, 3], lx = (i) => x + (i / (L.length - 1)) * w, ly = (i, j) => y + ((j + 0.5) / L[i]) * h;
      ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(138,174,255,0.18)';
      for (let i = 0; i < L.length - 1; i++) for (let a = 0; a < L[i]; a++) for (let b = 0; b < L[i + 1]; b++) { polyline(ctx, [[lx(i), ly(i, a)], [lx(i + 1), ly(i + 1, b)]]); ctx.stroke(); }
      const pulse = ((now / 800) % 1) * (L.length - 1);
      L.forEach((n, i) => { for (let j = 0; j < n; j++) { const on = lit && Math.abs(pulse - i) < 0.5; ctx.fillStyle = on ? COL.gold : 'rgba(138,174,255,0.75)'; ctx.beginPath(); ctx.arc(lx(i), ly(i, j), on ? 4.2 : 3.2, 0, 7); ctx.fill(); } });
    }
    function draw(now) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w) return;
      if (!auto && now > pausedUntil) auto = true;
      let el = started ? now - t0 : 0;
      if (auto && started && !reduceMotion && el > DUR[stage] && stage < 3) { setStage(stage + 1); el = 0; }
      if (replay && replay.hidden && stage === 3 && (el > DUR[3] || !auto)) replay.hidden = false;
      if (reduceMotion) el = 1e5;
      stageBtns.forEach((b, i) => b.style.setProperty('--prog', i === stage ? clamp(el / DUR[stage], 0, 1) : i < stage ? 1 : 0));
      const ctx = fitCanvas(canvas, w, h);
      ctx.clearRect(0, 0, w, h);
      const wide = w > 640;
      const S = wide ? { x: 0, y: 0, w: w * 0.6, h } : { x: 0, y: 0, w, h: h * 0.56 };
      const P = wide ? { x: w * 0.6 + 6, y: 18, w: w * 0.4 - 24, h: h - 36 } : { x: 12, y: h * 0.56, w: w - 24, h: h * 0.44 - 12 };

      // ---- scene: oblique projection of the frame, extruded in depth
      const D = 0.5, kx = 0.42, ky = 0.24;
      const sc = Math.min(S.w / (1.22 + kx * D), (S.h - 60) / (0.62 + ky * D));
      const ox = S.x + (S.w - (1 + kx * D) * sc) / 2, oy = S.y + S.h - 46;
      const pr = (x, y, z) => [ox + (x + kx * z) * sc, oy - (y + ky * z) * sc];
      const k = stage === 2 ? ease(el / 1800) : 1;
      const des = designs.map((d, j) => ({ h: prevDesigns[j].h + (d.h - prevDesigns[j].h) * k, s: prevDesigns[j].s + (d.s - prevDesigns[j].s) * k }));
      const lift = stage === 0 ? 0.08 * ease(el / 800) : stage === 3 ? 0.08 * (1 - ease(el / 900)) : 0.08;
      const vib = stage === 3 && el > 1100 ? ease((el - 1100) / 600) : 0;
      const osc = reduceMotion ? 1 : Math.sin((now / 1000) * 2 * Math.PI * (0.8 + 0.25 * modeNo));
      const amp = vib * osc * 0.06, shp = modes.shapes[modeNo];
      const NP = (i) => { const [x, y] = modes.nodes[i]; return [x + shp[i][0] * amp, y + shp[i][1] * amp]; };
      const heat = (i) => (vib ? Math.hypot(...shp[i]) * Math.abs(osc) * vib : 0);

      // ground shadow & abutments
      const sh = ctx.createRadialGradient(...pr(0.5 + kx * D * 0.3, -0.1, 0), 4, ...pr(0.5 + kx * D * 0.3, -0.1, 0), sc * 0.8);
      sh.addColorStop(0, 'rgba(138,174,255,0.16)'); sh.addColorStop(1, 'rgba(138,174,255,0)');
      ctx.fillStyle = sh; ctx.fillRect(S.x, S.y, S.w, S.h);
      const th = 0.035;
      for (const [xa, xb] of [[-0.07, 0], [1, 1.07]]) {
        poly(ctx, [pr(xa, -0.12, 0), pr(xb, -0.12, 0), pr(xb, th * 0, 0), pr(xa, 0, 0)], '#2a3348', 'rgba(255,255,255,0.12)');
        poly(ctx, [pr(xa, 0, 0), pr(xb, 0, 0), pr(xb, 0, D), pr(xa, 0, D)], '#39435c', 'rgba(255,255,255,0.12)');
        poly(ctx, [pr(xb, -0.12, 0), pr(xb, -0.12, D), pr(xb, 0, D), pr(xb, 0, 0)], '#222a3c', 'rgba(255,255,255,0.12)');
      }
      // floor slab: top face with FE mesh, then front face
      for (let i = 0; i < 12; i++) {
        const [xa, ya] = NP(i), [xb, yb] = NP(i + 1), hh = (heat(i) + heat(i + 1)) / 2;
        const fill = vib ? rgb(hh, 0.75) : 'rgba(55,95,215,0.62)';
        for (let q = 0; q < 3; q++) {
          const z0 = (D * q) / 3, z1 = (D * (q + 1)) / 3;
          poly(ctx, [pr(xa, ya, z0), pr(xb, yb, z0), pr(xb, yb, z1), pr(xa, ya, z1)], fill, 'rgba(160,190,255,0.45)', 0.7);
        }
        poly(ctx, [pr(xa, ya, 0), pr(xb, yb, 0), pr(xb, yb - th, 0), pr(xa, ya - th, 0)], vib ? rgb(hh, 0.95) : '#1f3c94', 'rgba(160,190,255,0.35)', 0.6);
      }
      const [xe, ye] = NP(12);
      poly(ctx, [pr(xe, ye, 0), pr(xe, ye, D), pr(xe, ye - th, D), pr(xe, ye - th, 0)], '#18306f', null);

      // walls
      const z0 = 0.07, z1 = D - 0.07;
      des.forEach((d, j) => {
        const base = [3, 6, 9][j], ids = [base, ...Array.from({ length: 5 }, (_, q) => 13 + j * 5 + q)];
        const pts = ids.map((id, q) => {
          if (vib > 0) return NP(id);
          const x = modes.nodes[base][0];
          return [x, lift + (d.h * q) / 5];
        });
        const hw = 0.009 + 0.012 * d.s;
        const ghost = stage === 1, a = ghost ? 0.28 : 1;
        // interface strip on the floor
        if (lift > 0.005 || (stage === 3 && el < 1600)) {
          const g = stage === 3 ? 1 - ease((el - 600) / 1000) : 1, [bx, by] = NP(base);
          ctx.shadowColor = 'rgba(255,236,200,0.9)'; ctx.shadowBlur = 10 * g;
          poly(ctx, [pr(bx - hw, by, z0), pr(bx + hw, by, z0), pr(bx + hw, by, z1), pr(bx - hw, by, z1)], `rgba(255,236,200,${0.55 * g})`, null);
          ctx.shadowBlur = 0;
        }
        for (let q = 0; q < 5; q++) {
          const [xa, ya] = pts[q], [xb, yb] = pts[q + 1], hh = vib ? (heat(ids[q]) + heat(ids[q + 1])) / 2 : 0;
          const side = vib ? rgb(0.35 + 0.65 * hh) : `rgba(232,180,100,${0.88 * a})`;
          poly(ctx, [pr(xa + hw, ya, z0), pr(xb + hw, yb, z0), pr(xb + hw, yb, z1), pr(xa + hw, ya, z1)], side, `rgba(255,220,160,${0.35 * a})`, 0.6);
          poly(ctx, [pr(xa - hw, ya, z0), pr(xa + hw, ya, z0), pr(xb + hw, yb, z0), pr(xb - hw, yb, z0)], vib ? rgb(0.2 + 0.6 * hh) : `rgba(185,122,31,${a})`, null);
        }
        const [xt, yt] = pts[5];
        poly(ctx, [pr(xt - hw, yt, z0), pr(xt + hw, yt, z0), pr(xt + hw, yt, z1), pr(xt - hw, yt, z1)], vib ? '#ffe2b0' : `rgba(255,217,160,${a})`, null);
        if (ghost) { ctx.setLineDash([4, 4]); poly(ctx, [pr(xt + hw, yt, z0), pr(xt + hw, yt, z1), pr(pts[0][0] + hw, pts[0][1], z1), pr(pts[0][0] + hw, pts[0][1], z0)], null, 'rgba(232,180,100,0.7)', 1); ctx.setLineDash([]); }
        if (wide && stage >= 2 && !vib && k > 0.99) { const [lx, ly] = pr(xt, yt + 0.03, z0); label(ctx, `design ${j + 1}`, lx, ly - 4, COL.gold, 'center', 9.5); }
      });
      // scene labels
      const [fx, fy] = pr(0.02, -0.04, 0);
      label(ctx, 'Floor · physics model (finite elements)', fx, fy + 20, COL.blue, 'left', 10);
      if (!vib) { const [wx, wy] = pr(0.02, 0.5, 0); label(ctx, 'Walls · learned model', wx, Math.max(S.y + 18, wy - 6), COL.gold, 'left', 10); }
      else label(ctx, `vibration mode ${modeNo + 1} · computed`, ...pr(0.02, 0.52, 0), COL.ink, 'left', 10);

      // ---- side panel
      roundRect(ctx, P.x, P.y, P.w, P.h, 14); ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.stroke();
      const px = P.x + 18, pw = P.w - 36;
      label(ctx, `STEP ${stage + 1} OF 4`, px, P.y + 24, COL.dim, 'left', 9.5);
      ctx.font = `500 ${wide ? 22 : 18}px Newsreader, Georgia, serif`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
      ctx.fillText(['Split the structure', 'Learn the changing part', 'Reuse it for new designs', 'Assemble and solve'][stage], px, P.y + (wide ? 52 : 46));
      const top = P.y + (wide ? 72 : 60), avail = P.y + P.h - top - 14;
      if (stage === 0) {
        const rows = [['Physics model', 'parts that do not change', 0], ['Learned model', 'the part that keeps changing', 1], ['Interface', 'where forces and motions must match', 2]];
        const rh = Math.min(64, avail / 3);
        rows.forEach(([a, b, t], i) => {
          const y = top + i * rh, al = ease((el - i * 300) / 500);
          ctx.globalAlpha = reduceMotion ? 1 : al;
          if (t === 0) { poly(ctx, [[px, y + 30], [px + 30, y + 30], [px + 40, y + 22], [px + 10, y + 22]], 'rgba(55,95,215,0.8)', 'rgba(160,190,255,0.6)'); }
          if (t === 1) wallThumb(ctx, px + 18, y + 34, 34, { h: 0.4, s: 1 }, 'rgba(232,180,100,0.95)');
          if (t === 2) { ctx.shadowColor = 'rgba(255,236,200,0.9)'; ctx.shadowBlur = 10; poly(ctx, [[px + 2, y + 28], [px + 34, y + 28], [px + 40, y + 22], [px + 8, y + 22]], 'rgba(255,236,200,0.8)', null); ctx.shadowBlur = 0; }
          label(ctx, a, px + 56, y + 20, '#fff', 'left', 12, '600');
          label(ctx, b, px + 56, y + 36, COL.dim, 'left', 10.5);
          ctx.globalAlpha = 1;
        });
      } else if (stage === 1) {
        const cols = wide ? 4 : 6, cw = Math.min(48, (pw * 0.62) / cols), shown = reduceMotion ? 12 : Math.floor(clamp(el / 2600, 0, 1) * 12);
        label(ctx, 'simulations of the wall alone', px, top + 6, COL.dim, 'left', 10);
        thumbs.slice(0, shown).forEach((d, i) => wallThumb(ctx, px + 16 + (i % cols) * cw, top + 50 + Math.floor(i / cols) * 46, cw * 0.6, d, 'rgba(232,180,100,0.9)'));
        const nx = px + cols * cw + 18, nw = Math.max(40, px + pw - nx);
        if (wide) { netIcon(ctx, nx, top + 20, nw, Math.min(120, avail - 60), now, true); label(ctx, 'training…', nx + nw / 2, top + 6, COL.blue, 'center', 10); }
        const by = P.y + P.h - 30, prog = reduceMotion ? 1 : clamp(el / (DUR[1] - 400), 0, 1);
        roundRect(ctx, px, by, pw, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
        roundRect(ctx, px, by, pw * prog, 6, 3); ctx.fillStyle = COL.gold; ctx.fill();
        label(ctx, 'one network for the whole wall family', px, by - 8, COL.ink, 'left', 10);
      } else if (stage === 2) {
        netIcon(ctx, px, top + 10, Math.min(90, pw * 0.3), Math.min(100, avail - 40), now, true);
        const x0 = px + Math.min(90, pw * 0.3) + 24, cw = (px + pw - x0) / 3;
        designs.forEach((d, j) => {
          const a = reduceMotion ? 1 : ease((el - 500 - j * 350) / 500);
          wallThumb(ctx, x0 + cw * (j + 0.4), top + 92, Math.min(46, cw * 0.7), d, 'rgba(232,180,100,0.95)', a);
          ctx.globalAlpha = a; label(ctx, `design ${j + 1}`, x0 + cw * (j + 0.4), top + 112, COL.gold, 'center', 9.5); ctx.globalAlpha = 1;
        });
        label(ctx, 'instant · nothing is rebuilt', px, top + 140, COL.ink, 'left', 10.5);
      } else {
        const f = modes.freq, rows = ['interfaces joined by physics', 'structure solved as one model'];
        rows.forEach((r, i) => { const a = reduceMotion ? 1 : ease((el - 300 - i * 400) / 400); ctx.globalAlpha = a; label(ctx, '✓', px, top + 14 + i * 24, COL.gold, 'left', 12); label(ctx, r, px + 20, top + 14 + i * 24, '#fff', 'left', 11); ctx.globalAlpha = 1; });
        const ty = top + 70;
        label(ctx, 'COMPUTED NATURAL FREQUENCIES (relative)', px, ty, COL.dim, 'left', 9);
        const fmax = f[2];
        f.forEach((v, i) => {
          const y = ty + 16 + i * 26, bw = (pw - 90) * (v / fmax);
          label(ctx, `mode ${i + 1}`, px, y + 9, i === modeNo ? '#fff' : COL.dim, 'left', 10);
          roundRect(ctx, px + 56, y, Math.max(4, bw * (reduceMotion ? 1 : ease((el - 900) / 700))), 10, 4); ctx.fillStyle = i === modeNo ? COL.gold : 'rgba(138,174,255,0.6)'; ctx.fill();
          label(ctx, `${(v / f[0]).toFixed(2)} f₁`, px + pw, y + 9, i === modeNo ? COL.gold : COL.dim, 'right', 10);
        });
      }
    }
    visibleLoop(canvas, draw);
    new ResizeObserver(() => draw(performance.now())).observe(canvas);
  })();

  /* =========================================================
     B. Component mode synthesis with the modified dual Craig–Bampton
        method (thesis Eq. 6.7). Two aluminium beam components:
        Ω1 clamped–free (40×10 mm, 0.5 m), Ω2 free–free (40×6 mm, 0.5 m).
     ========================================================= */
  (() => {
    const root = $('#xp-cms');
    if (!root) return;
    const cParts = $('#cms-parts'), cGlob = $('#cms-global'), cErr = $('#cms-err');
    const HZ = Math.sqrt((70e9 * 0.04 * 0.01 ** 3) / 12 / (2700 * 0.04 * 0.01)) / (2 * Math.PI); // ω (EI = ρA = 1 units) → Hz
    const n1 = 10, n2 = 10, hRatio = 0.6;
    const A = beamFE(n1, 0.5, 1, 1), Bm = beamFE(n2, 0.5, hRatio ** 3, hRatio);
    const keep1 = [...Array(A.K.length).keys()].slice(2);
    const K1 = pick(A.K, keep1, keep1), M1 = pick(A.M, keep1, keep1), K2 = Bm.K, M2 = Bm.M;
    const N1 = K1.length, N2 = K2.length, N = N1 + N2;
    const Bc = mat(2, N); Bc[0][N1 - 2] = 1; Bc[0][N1] = -1; Bc[1][N1 - 1] = 1; Bc[1][N1 + 1] = -1;
    // exact (primal) reference
    const Lp = mat(N, N - 2);
    for (let i = 0; i < N1; i++) Lp[i][i] = 1;
    Lp[N1][N1 - 2] = 1; Lp[N1 + 1][N1 - 1] = 1;
    for (let i = 2; i < N2; i++) Lp[N1 + i][N1 + i - 2] = 1;
    const Kfull = blkdiag(K1, K2), Mfull = blkdiag(M1, M2);
    const ex = geig(mul(mul(tr(Lp), Kfull), Lp), mul(mul(tr(Lp), Mfull), Lp));
    const exVecs = ex.vecs.map((v) => Float64Array.from(Lp, (row) => row.reduce((s, x, k) => s + x * v[k], 0)));
    function compModes(K, M) {
      const { vals, vecs } = geig(K, M), tol = 1e-8 * vals[vals.length - 1];
      const rb = [], el = [], lam = [];
      vals.forEach((v, i) => (Math.abs(v) < tol ? rb.push(vecs[i]) : (el.push(vecs[i]), lam.push(v))));
      return { R: rb, Phi: el, Lam: lam };
    }
    const C1 = compModes(K1, M1), C2 = compModes(K2, M2);
    const colsToMat = (cols, n) => { const Mx = mat(n, cols.length); cols.forEach((c, j) => c.forEach((v, i) => (Mx[i][j] = v))); return Mx; };
    const resid = (Phi, Lam, d, pw) => { const n = Phi[0].length, F = mat(n); for (let k = d; k < Phi.length; k++) { const s = 1 / Lam[k] ** pw, p = Phi[k]; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) F[i][j] += s * p[i] * p[j]; } return F; };
    const cond = (Mx) => { const v = jacobi(Mx).vals; return Math.abs(v[v.length - 1] / v[0]); };
    // classical Craig–Bampton of the same assembly: d fixed-interface modes per component + 2 interface constraint modes
    const Np = N - 2, Kp = mul(mul(tr(Lp), Kfull), Lp), Mp = mul(mul(tr(Lp), Mfull), Lp);
    const Ib = [N1 - 2, N1 - 1], I1 = [...Array(N1 - 2).keys()], I2 = Array.from({ length: Np - N1 }, (_, i) => N1 + i), Ii = [...I1, ...I2];
    const fix1 = geig(pick(Kp, I1, I1), pick(Mp, I1, I1)), fix2 = geig(pick(Kp, I2, I2), pick(Mp, I2, I2));
    const Psi = mul(inv(pick(Kp, Ii, Ii)), pick(Kp, Ii, Ib));
    function craigBampton(d) {
      const cols = [], pad = (v, idx) => { const c = new Float64Array(Np); idx.forEach((g, i) => (c[g] = v[i])); return c; };
      fix1.vecs.slice(0, d).forEach((v) => cols.push(pad(v, I1)));
      fix2.vecs.slice(0, d).forEach((v) => cols.push(pad(v, I2)));
      Ib.forEach((b, j) => { const c = new Float64Array(Np); c[b] = 1; Ii.forEach((g, i) => (c[g] = -Psi[i][j])); cols.push(c); });
      const T = colsToMat(cols, Np), TT = tr(T);
      return geig(mul(mul(TT, Kp), T), mul(mul(TT, Mp), T)).vals;
    }

    function reduce(d) {
      const nR1 = C1.R.length, nR2 = C2.R.length;
      const R = blkdiag(colsToMat(C1.R, N1), colsToMat(C2.R, N2));
      const Rm = R;
      const Pd = blkdiag(colsToMat(C1.Phi.slice(0, d), N1), colsToMat(C2.Phi.slice(0, d), N2));
      const V = Rm.map((row, i) => Float64Array.from([...row, ...Pd[i]]));
      const nA = nR1 + nR2, nz = nA + 2 * d;
      const Ld = [...C1.Lam.slice(0, d), ...C2.Lam.slice(0, d)];
      const Fr1 = blkdiag(resid(C1.Phi, C1.Lam, d, 1), resid(C2.Phi, C2.Lam, d, 1));
      const Fr2 = blkdiag(resid(C1.Phi, C1.Lam, d, 2), resid(C2.Phi, C2.Lam, d, 2));
      const BT = tr(Bc), Frb1 = mul(mul(Bc, Fr1), BT), Frb2 = mul(mul(Bc, Fr2), BT);
      const G1 = inv(Frb1), G2 = mul(mul(G1, Frb2), G1);
      const BV = mul(Bc, V), BVT = tr(BV);
      const Mm = addM(eye(nz), mul(mul(BVT, G2), BV));
      const Kd = mat(nz); Ld.forEach((l, i) => (Kd[nA + i][nA + i] = l));
      const Km = addM(Kd, mul(mul(BVT, G1), BV));
      const md = geig(Km, Mm);
      // physical shapes: u = (I − D0 B) V z,  D0 = Fr1 Bᵀ Γ1   (thesis Eq. 6.13)
      const D0 = mul(mul(Fr1, BT), G1), T0 = addM(V, mul(mul(D0, Bc), V), -1);
      const shapes = md.vecs.slice(0, 6).map((z) => Float64Array.from(T0, (row) => row.reduce((s, v, k) => s + v * z[k], 0)));
      // original DCB pair (Eq. 2.60): indefinite, with nonphysical eigenvalues
      const nD = nz + 2, MD = mat(nD), KD = mat(nD);
      for (let i = 0; i < nz; i++) MD[i][i] = 1;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { MD[nz + i][nz + j] = Frb2[i][j]; KD[nz + i][nz + j] = -Frb1[i][j]; }
      for (let i = 0; i < nz; i++) { KD[i][i] = Kd[i][i]; for (let j = 0; j < 2; j++) { KD[i][nz + j] = BV[j][i]; KD[nz + j][i] = BV[j][i]; } }
      const dcb = geig(KD, MD);
      const cb = craigBampton(d);
      return {
        size: nz, lam: md.vals, shapes, cb, cbSize: cb.length, condM: cond(Mm), condDCB: cond(MD),
        neg: dcb.vals.filter((v) => v < -1e-6 * Math.abs(ex.vals[0])).length,
      };
    }

    let d = 2, sel = 0, res = reduce(d);
    const out = (id, v) => { const e = $(id); if (e) e.textContent = v; };
    function update() {
      res = reduce(d);
      if (sel >= res.size) { sel = 0; $$('[data-gmode]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.gmode === '0'))); }
      out('#cms-d-out', d);
      out('#cms-size', `${res.size} vs ${N - 2}`);
      out('#cms-cond', `${res.condM.toFixed(1)}  ·  DCB ${fmtSci(res.condDCB)}`);
      out('#cms-neg', `${res.neg} → 0`);
      const e = (Math.abs(res.lam[sel] - ex.vals[sel]) / ex.vals[sel]) * 100;
      out('#cms-f', `${(Math.sqrt(res.lam[sel]) * HZ).toFixed(2)} Hz (exact ${(Math.sqrt(ex.vals[sel]) * HZ).toFixed(2)})`);
      out('#cms-e', e < 1e-4 ? '< 0.0001 %' : `${e.toPrecision(2)} %`);
      $$('[data-gmode]').forEach((b) => (b.disabled = Number(b.dataset.gmode) >= res.size));
      drawParts(performance.now()); drawGlobal(performance.now()); tweenErr();
    }
    window.__cms = { reduce, craigBampton, exact: () => ex.vals, HZ }; // exposed for verification

    function beamPts(u, offset, nNodes, clampedFirst) { // u: comp-level displacement block → w at nodes
      const w = [], th = [];
      if (clampedFirst) { w.push(0); th.push(0); }
      for (let i = 0; i < (clampedFirst ? nNodes - 1 : nNodes); i++) { w.push(u[offset + 2 * i]); th.push(u[offset + 2 * i + 1]); }
      return { w, th };
    }

    function drawParts(now) {
      const w = cParts.clientWidth, h = cParts.clientHeight; if (!w) return;
      const ctx = fitCanvas(cParts, w, h); ctx.clearRect(0, 0, w, h);
      panel(ctx, { x: 0.5, y: 0.5, w: w - 1, h: h - 1 }, w < 460 ? 'KEPT COMPONENT MODES' : 'EACH COMPONENT, DESCRIBED BY A FEW OF ITS OWN MODES');
      const ph = reduceMotion ? 1 : Math.cos((now / 1000) * 2 * Math.PI * 0.8);
      const groups = [
        { name: 'Ω1 · clamped–free', col: COL.blue, modes: [...C1.Phi.slice(0, d).map((p, i) => ({ v: p, tag: `φ${i + 1}` }))], clamped: true, n: n1 + 1, le: A.le },
        { name: 'Ω2 · free–free', col: COL.gold, modes: [...C2.R.map((p, i) => ({ v: p, tag: i ? 'rigid θ' : 'rigid w' })), ...C2.Phi.slice(0, d).map((p, i) => ({ v: p, tag: `φ${i + 1}` }))], clamped: false, n: n2 + 1, le: Bm.le },
      ];
      const narrow = w < 560;
      const gx = (gi) => (narrow ? 14 : 14 + gi * (w - 28) / 2), gw = narrow ? w - 28 : (w - 28) / 2 - 10;
      groups.forEach((g, gi) => {
        const y0 = narrow ? 36 + gi * ((h - 44) / 2) : 36, gh = narrow ? (h - 44) / 2 - 6 : h - 48;
        label(ctx, g.name, gx(gi), y0 + 4, g.col, 'left', 10.5);
        const m = g.modes.length, cols = Math.min(m, narrow ? 4 : 4), rows = Math.ceil(m / cols);
        const cw = gw / cols, ch = (gh - 16) / rows;
        g.modes.forEach((md, i) => {
          const cx = gx(gi) + (i % cols) * cw, cy = y0 + 14 + Math.floor(i / cols) * ch;
          roundRect(ctx, cx + 2, cy, cw - 6, ch - 6, 6); ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fill();
          const { w: ww, th } = beamPts(md.v, 0, g.n, g.clamped);
          const mx = Math.max(...ww.map(Math.abs)) || 1;
          const pts = hermite(ww.map((v) => v / mx), th.map((v) => v / mx), 1 / (ww.length - 1), 4);
          const bx = cx + 10, bw = cw - 26, by = cy + (ch - 6) / 2 + 4, amp = Math.min(ch * 0.28, 14);
          ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; polyline(ctx, [[bx, by], [bx + bw, by]]); ctx.stroke();
          ctx.strokeStyle = g.col; ctx.lineWidth = 2; polyline(ctx, pts.map(([x, y]) => [bx + x * bw, by - y * amp * ph])); ctx.stroke();
          if (g.clamped) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; polyline(ctx, [[bx, by - 8], [bx, by + 8]]); ctx.stroke(); }
          label(ctx, md.tag, cx + 8, cy + 12, COL.dim, 'left', 9);
        });
      });
    }

    function drawGlobal(now) {
      const w = cGlob.clientWidth, h = cGlob.clientHeight; if (!w) return;
      const ctx = fitCanvas(cGlob, w, h); ctx.clearRect(0, 0, w, h);
      panel(ctx, { x: 0.5, y: 0.5, w: w - 1, h: h - 1 }, `ASSEMBLED MODE ${sel + 1}`);
      const ph = reduceMotion ? 1 : Math.cos((now / 1000) * 2 * Math.PI * 0.6);
      const exV = exVecs[sel], mdV = res.shapes[sel];
      const toW = (u) => { const a = beamPts(u, 0, n1 + 1, true), b = beamPts(u, N1, n2 + 1, false); return { a, b }; };
      const E = toW(exV), Mv = toW(mdV);
      const all = [...E.a.w, ...E.b.w], mx = Math.max(...all.map(Math.abs)) || 1;
      let dot = 0; for (let i = 0; i < N; i++) dot += exV[i] * mdV[i];
      const sgn = dot < 0 ? -1 : 1, mxm = Math.max(...[...Mv.a.w, ...Mv.b.w].map(Math.abs)) || 1;
      const bx = 34, bw = w - 68, by = h / 2 + 8, amp = Math.min(h * 0.3, 48);
      const seg = (W, scale, s, x0, x1, le) => hermite(W.w.map((v) => (s * v) / scale), W.th.map((v) => (s * v) / scale), le, 6).map(([x, y]) => [x0 + (x / 0.5) * (x1 - x0), by - y * amp * ph]);
      const xm = bx + bw / 2;
      // ghost exact
      ctx.strokeStyle = 'rgba(233,237,244,0.35)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      polyline(ctx, [...seg(E.a, mx, 1, bx, xm, A.le), ...seg(E.b, mx, 1, xm, bx + bw, Bm.le)]); ctx.stroke();
      // m-DCB
      ctx.lineWidth = 3;
      ctx.strokeStyle = COL.blue; polyline(ctx, seg(Mv.a, mxm, sgn, bx, xm, A.le)); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = COL.gold; polyline(ctx, seg(Mv.b, mxm, sgn, xm, bx + bw, Bm.le)); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; polyline(ctx, [[bx, by - 22], [bx, by + 22]]); ctx.stroke();
      for (let y = -20; y <= 14; y += 6) { polyline(ctx, [[bx, by + y], [bx - 6, by + y + 6]]); ctx.stroke(); }
      ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; polyline(ctx, [[xm, by - amp - 8], [xm, by + amp + 8]]); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, 'interface · λ condensed', xm, by + amp + 22, COL.dim, 'center', 9.5);
      label(ctx, '— exact FE', w - 16, 20, 'rgba(233,237,244,0.7)', 'right', 10);
      label(ctx, '— m-DCB', w - 100, 20, COL.gold, 'right', 10);
    }

    const errOf = (v, k) => (v === undefined ? undefined : (Math.abs(v - ex.vals[k]) / ex.vals[k]) * 100);
    const LOGMIN = -7, LOGMAX = 3, lg = (e) => clamp(Math.log10(Math.max(e, 10 ** LOGMIN)), LOGMIN, LOGMAX);
    let shown = null, tw0 = 0;
    const target = () => Array.from({ length: 6 }, (_, k) => [errOf(res.cb[k], k), errOf(res.lam[k], k)].map((e) => (e === undefined ? undefined : lg(e))));
    function tweenErr() {
      const from = shown || target(); tw0 = performance.now();
      const go = (t) => {
        const a = reduceMotion ? 1 : Math.min(1, (t - tw0) / 650), ea = 1 - (1 - a) ** 3, to = target();
        drawErr(to.map((r, k) => r.map((v, m) => (v === undefined || from[k][m] === undefined ? v : from[k][m] + (v - from[k][m]) * ea))));
        if (a < 1) requestAnimationFrame(go); else shown = to;
      };
      requestAnimationFrame(go);
    }
    const sup = (n) => String(n).replace(/\d/g, (x) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[x]);
    const fmtE = (e) => (e >= 100 ? `${Math.round(e)} %` : e < 1e-6 ? '< 1e-6 %' : e < 0.01 ? `${e.toExponential(0)} %` : `${e.toPrecision(2)} %`);
    const fmtR = (r) => { if (r < 10) return r.toFixed(1); if (r < 1000) return String(Math.round(r)); const k = Math.floor(Math.log10(r)); return `${Math.round(r / 10 ** k)}·10${sup(k)}`; };

    function drawErr(pos) {
      const w = cErr.clientWidth, h = cErr.clientHeight; if (!w) return;
      pos = pos || shown || (shown = target());
      const ctx = fitCanvas(cErr, w, h); ctx.clearRect(0, 0, w, h);
      const nar = w < 520;
      panel(ctx, { x: 0.5, y: 0.5, w: w - 1, h: h - 1 }, nar ? 'ERROR vs FULL FE' : `EIGENVALUE ERROR AGAINST THE FULL FE MODEL (${N - 2} DOF)`);
      const nm = 6, top = 50, bot = 30, rowH = (h - top - bot) / nm;
      const cName = 16, cF = nar ? 66 : 82, x0 = nar ? 132 : 150, x1 = w - (nar ? 56 : 96);
      // accuracy axis: 100 % on the left, 1e-7 % on the right, so "further right" = "more accurate"
      const FX = (L) => x0 + ((LOGMAX - L) / (LOGMAX - LOGMIN)) * (x1 - x0);
      const CBC = '#9fb4ff';
      // legend
      ctx.fillStyle = CBC; ctx.beginPath(); ctx.arc((nar ? 16 : x0) + 4, top - 17, 4, 0, 2 * Math.PI); ctx.fill();
      label(ctx, `Craig–Bampton · ${res.cbSize} DOF`, (nar ? 16 : x0) + 13, top - 13, CBC, 'left', 9);
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc((nar ? 170 : x0 + 150), top - 17, 4, 0, 2 * Math.PI); ctx.fill();
      label(ctx, `m-DCB · ${res.size} DOF`, (nar ? 179 : x0 + 159), top - 13, COL.gold, 'left', 9);
      if (!nar) label(ctx, 'error ratio CB ÷ m-DCB', w - 16, top - 13, COL.dim, 'right', 8.5);
      // background: red (poor) → green (accurate) wash, decade grid
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, 'rgba(239,122,107,0.10)'); g.addColorStop(0.45, 'rgba(232,180,100,0.05)'); g.addColorStop(1, 'rgba(47,158,143,0.12)');
      roundRect(ctx, x0 - 6, top - 4, x1 - x0 + 12, rowH * nm + 8, 8); ctx.fillStyle = g; ctx.fill();
      (nar ? [2, -2, -6] : [2, 0, -2, -4, -6]).forEach((d) => {
        const x = FX(d); ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1;
        polyline(ctx, [[x, top - 4], [x, top + rowH * nm + 4]]); ctx.stroke();
        label(ctx, d === 0 ? '1 %' : d === 2 ? '100 %' : `10⁻${sup(-d)} %`, x, h - 13, COL.dim, 'center', 8.5);
      });
      label(ctx, 'more accurate →', x1, h - 2, 'rgba(47,190,170,0.8)', 'right', 8.5);
      
      for (let k = 0; k < nm; k++) {
        const y = top + k * rowH, cy = y + rowH / 2;
        if (k === sel) { roundRect(ctx, 8, y + 2, w - 16, rowH - 4, 8); ctx.fillStyle = 'rgba(232,180,100,0.08)'; ctx.fill(); }
        label(ctx, `Mode ${k + 1}`, cName, cy + 4, k === sel ? COL.ink : COL.dim, 'left', 10, k === sel ? '600' : '');
        label(ctx, `${(Math.sqrt(ex.vals[k]) * HZ).toFixed(1)} Hz`, cF, cy + 4, COL.ink, 'left', 10);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; polyline(ctx, [[x0, cy], [x1, cy]]); ctx.stroke();
        const [Lc, Lm] = pos[k];
        if (Lc === undefined || Lm === undefined) { label(ctx, `mode ${k + 1} not in a ${res.size}-DOF model`, (x0 + x1) / 2, cy + 4, COL.dim, 'center', 9); continue; }
        const xc = FX(Lc), xm = FX(Lm);
        // connector: from the Craig–Bampton result to the m-DCB result
        if (Math.abs(xm - xc) > 12) {
          const gl = ctx.createLinearGradient(xc, 0, xm, 0); gl.addColorStop(0, 'rgba(159,180,255,0.15)'); gl.addColorStop(1, 'rgba(232,180,100,0.85)');
          ctx.strokeStyle = gl; ctx.lineWidth = 2.5; polyline(ctx, [[xc, cy], [xm - Math.sign(xm - xc) * 9, cy]]); ctx.stroke();
          const sx = Math.sign(xm - xc); ctx.fillStyle = 'rgba(232,180,100,0.85)'; ctx.beginPath();
          ctx.moveTo(xm - sx * 7, cy); ctx.lineTo(xm - sx * 13, cy - 4); ctx.lineTo(xm - sx * 13, cy + 4); ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#0a1630'; ctx.strokeStyle = CBC; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(xc, cy, 5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.shadowColor = 'rgba(232,180,100,0.9)'; ctx.shadowBlur = 12; ctx.fillStyle = COL.gold;
        ctx.beginPath(); ctx.arc(xm, cy, 6, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
        // exact values (from the solved models, not the tweened positions)
        const ec = errOf(res.cb[k], k), em = errOf(res.lam[k], k);
        if (!nar && rowH > 34) {
          label(ctx, fmtE(ec), xc, cy - 9, CBC, 'center', 8.5);
          label(ctx, fmtE(em), xm, cy + 17, COL.gold, 'center', 8.5);
        }
        const r = ec / Math.max(em, 10 ** LOGMIN), better = r >= 1;
        label(ctx, better ? `${em < 10 ** LOGMIN ? '> ' : ''}×${fmtR(r)}` : `×${(1 / r).toFixed(1)} CB`, w - 16, cy + 5, better ? COL.gold : CBC, 'right', nar ? 10 : 12, '600');
      }
    }
    function drawAll(now) { drawParts(now); drawGlobal(now); drawErr(); }
    bindRange($('#cms-d'), (v) => { d = v; update(); });
    $$('[data-gmode]').forEach((b) => b.addEventListener('click', () => {
      sel = Number(b.dataset.gmode);
      $$('[data-gmode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      update();
    }));
    visibleLoop(cGlob, (t) => { drawParts(t); drawGlobal(t); });
    new ResizeObserver(() => drawAll(performance.now())).observe(root);
  })();

  /* =========================================================
     C. Frequency-domain DDDS with a network trained here, now.
        Ω_FE: aluminium cantilever (finite elements).
        Ω_ML(t, E): aluminium extension, 0.6 m, retained set
        R = {w_b, θ_b, w(0.2), w(0.4), w(0.6)}. Target: the condensed
        dynamic stiffness Z̃_R(ω; t, E) (thesis Eq. 4.9 and Ch. 5),
        real and imaginary parts learned by two separate networks.
     ========================================================= */
  (() => {
    const root = $('#xp-ddds');
    if (!root) return;
    const cShape = $('#dd-shape'), cTrain = $('#dd-train'), cFrf = $('#dd-frf');
    const RHO = 2700, BW = 0.04, GAM = 0.02, LML = 0.4, NEL = 8;
    const sec = (t, E) => ({ EI: (E * BW * t ** 3) / 12, rA: RHO * BW * t });
    // the learned segment is pinned at its far end (w = 0 at x = 0.4 m), so its condensed operator is non-singular
    const ACT = [...Array(2 * (NEL + 1)).keys()].filter((i) => i !== 2 * NEL);
    const RSET = [0, 1, 8], NR = RSET.length, NUP = (NR * (NR + 1)) / 2, FIDX = 2;
    const ISET = [...Array(ACT.length).keys()].filter((i) => !RSET.includes(i));
    const UP = []; for (let i = 0; i < NR; i++) for (let j = i; j < NR; j++) UP.push([i, j]);
    const T_RANGE = [6, 12], E_RANGE = [60, 80], F_RANGE = [2, 200];

    // exact condensation of the learned component at one frequency (and the interior map for recovery)
    function condense(t, E, f, withInterior) {
      const { EI, rA } = sec(t / 1000, E * 1e9), FE = beamFE(NEL, LML, EI, rA), K = pick(FE.K, ACT, ACT), M = pick(FE.M, ACT, ACT), w2 = (2 * Math.PI * f) ** 2;
      const Zr = K.map((r, i) => r.map((v, j) => v - w2 * M[i][j])), Zi = K.map((r) => r.map((v) => GAM * v));
      const IIr = pick(Zr, ISET, ISET), IIi = pick(Zi, ISET, ISET), IRr = pick(Zr, ISET, RSET), IRi = pick(Zi, ISET, RSET);
      const X = csolve(IIr, IIi, IRr, IRi); // Z_ii^-1 Z_iR
      const Rr = pick(Zr, RSET, RSET), Ri = pick(Zi, RSET, RSET), RIr = pick(Zr, RSET, ISET), RIi = pick(Zi, RSET, ISET);
      for (let a = 0; a < NR; a++) for (let b = 0; b < NR; b++) {
        let sr = 0, si = 0;
        for (let k = 0; k < ISET.length; k++) { sr += RIr[a][k] * X.re[k][b] - RIi[a][k] * X.im[k][b]; si += RIr[a][k] * X.im[k][b] + RIi[a][k] * X.re[k][b]; }
        Rr[a][b] -= sr; Ri[a][b] -= si;
      }
      return withInterior ? { re: Rr, im: Ri, X } : { re: Rr, im: Ri };
    }

    // attached FE parts (clamped aluminium cantilevers)
    const NEIGH = {
      a: { L: 1.0, t: 0.010, n: 10, name: 'FE part · 1.0 m × 10 mm' },
      b: { L: 0.7, t: 0.014, n: 7, name: 'FE part · 0.7 m × 14 mm' },
    };
    Object.values(NEIGH).forEach((nb) => {
      const s = sec(nb.t, 70e9), { K, M, le } = beamFE(nb.n, nb.L, s.EI, s.rA);
      const keep = [...Array(K.length).keys()].slice(2);
      nb.K = pick(K, keep, keep); nb.M = pick(M, keep, keep); nb.le = le; nb.N = keep.length;
    });

    // dual assembly: [Z_FE 0 B_FEᵀ; 0 Z̃_R B_MLᵀ; B_FE B_ML 0] {u_FE; u_R; λ} = {0; f_R; 0}
    function assemble(nb, ZR, f) {
      const w2 = (2 * Math.PI * f) ** 2, n = nb.N + NR + 2, Ar = mat(n), Ai = mat(n);
      for (let i = 0; i < nb.N; i++) for (let j = 0; j < nb.N; j++) { Ar[i][j] = nb.K[i][j] - w2 * nb.M[i][j]; Ai[i][j] = GAM * nb.K[i][j]; }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NR; j++) { Ar[nb.N + i][nb.N + j] = ZR.re[i][j]; Ai[nb.N + i][nb.N + j] = ZR.im[i][j]; }
      const lr = nb.N + NR;
      [[nb.N - 2, nb.N], [nb.N - 1, nb.N + 1]].forEach(([a, b], k) => { Ar[lr + k][a] = 1; Ar[a][lr + k] = 1; Ar[lr + k][b] = -1; Ar[b][lr + k] = -1; });
      const Br = mat(n, 1), Bi = mat(n, 1); Br[nb.N + FIDX][0] = 1; // unit force at the retained point w(0.2 m)
      const x = csolve(Ar, Ai, Br, Bi);
      return { re: x.re.map((r) => r[0]), im: x.im.map((r) => r[0]) };
    }

    // ---- data set: Latin hypercube designs × frequency lines
    const NF_TRAIN = 24;
    const fLines = Array.from({ length: NF_TRAIN }, (_, i) => F_RANGE[0] * (F_RANGE[1] / F_RANGE[0]) ** (i / (NF_TRAIN - 1)));
    const toT = (u) => T_RANGE[0] + u * (T_RANGE[1] - T_RANGE[0]), toE = (u) => E_RANGE[0] + u * (E_RANGE[1] - E_RANGE[0]);
    const lg = (v, [a, b]) => ((Math.log(v) - Math.log(a)) / (Math.log(b) - Math.log(a))) * 2 - 1; // inputs standardised on a log scale
    const feat = (t, E, f) => [lg(t, T_RANGE), lg(E, E_RANGE), lg(f, F_RANGE)];
    function makeSet(designs) {
      const X = [], Yr = [], Yi = [];
      designs.forEach(([t, E]) => fLines.forEach((f) => {
        const Z = condense(t, E, f), ei = sec(t / 1000, E * 1e9).EI; // targets divided by the design's EI (non-dimensionalisation)
        X.push(feat(t, E, f)); Yr.push(UP.map(([a, b]) => Z.re[a][b] / ei)); Yi.push(UP.map(([a, b]) => Z.im[a][b] / ei));
      }));
      return { X, Yr, Yi };
    }

    // ---- a small fully connected network, Adam, mean-squared error on standardised targets
    class Net {
      constructor(sizes, rnd) {
        this.sizes = sizes; this.W = []; this.b = [];
        for (let l = 0; l < sizes.length - 1; l++) {
          const a = Math.sqrt(6 / (sizes[l] + sizes[l + 1]));
          this.W.push(Float64Array.from({ length: sizes[l] * sizes[l + 1] }, () => (rnd() * 2 - 1) * a));
          this.b.push(new Float64Array(sizes[l + 1]));
        }
        this.mW = this.W.map((w) => new Float64Array(w.length)); this.vW = this.W.map((w) => new Float64Array(w.length));
        this.mb = this.b.map((w) => new Float64Array(w.length)); this.vb = this.b.map((w) => new Float64Array(w.length));
        this.gW = this.W.map((w) => new Float64Array(w.length)); this.gb = this.b.map((w) => new Float64Array(w.length));
        this.step = 0;
      }
      forward(x, keep) {
        let a = Float64Array.from(x); const acts = [a];
        for (let l = 0; l < this.W.length; l++) {
          const nin = this.sizes[l], nout = this.sizes[l + 1], W = this.W[l], z = Float64Array.from(this.b[l]);
          for (let j = 0; j < nout; j++) { let s = z[j]; const o = j * nin; for (let i = 0; i < nin; i++) s += W[o + i] * a[i]; z[j] = l < this.W.length - 1 ? Math.tanh(s) : s; }
          a = z; if (keep) acts.push(a);
        }
        return keep ? acts : a;
      }
      accumulate(x, y) {
        const acts = this.forward(x, true), L = this.W.length;
        let delta = Float64Array.from(acts[L], (v, j) => v - y[j]);
        let loss = 0; delta.forEach((v) => (loss += v * v));
        for (let l = L - 1; l >= 0; l--) {
          const nin = this.sizes[l], nout = this.sizes[l + 1], W = this.W[l], aPrev = acts[l], gW = this.gW[l], gb = this.gb[l];
          const next = l > 0 ? new Float64Array(nin) : null;
          for (let j = 0; j < nout; j++) {
            const dj = delta[j]; gb[j] += dj; const o = j * nin;
            for (let i = 0; i < nin; i++) { gW[o + i] += dj * aPrev[i]; if (next) next[i] += W[o + i] * dj; }
          }
          if (next) for (let i = 0; i < nin; i++) next[i] *= 1 - aPrev[i] * aPrev[i];
          delta = next;
        }
        return loss / y.length;
      }
      apply(n, lr) {
        this.step++; const b1 = 0.9, b2 = 0.999, c1 = 1 - b1 ** this.step, c2 = 1 - b2 ** this.step;
        const upd = (P, G, Mm, Vv) => { for (let k = 0; k < P.length; k++) { const g = G[k] / n; Mm[k] = b1 * Mm[k] + (1 - b1) * g; Vv[k] = b2 * Vv[k] + (1 - b2) * g * g; P[k] -= (lr * (Mm[k] / c1)) / (Math.sqrt(Vv[k] / c2) + 1e-8); G[k] = 0; } };
        for (let l = 0; l < this.W.length; l++) { upd(this.W[l], this.gW[l], this.mW[l], this.vW[l]); upd(this.b[l], this.gb[l], this.mb[l], this.vb[l]); }
      }
      snapshot() { return { W: this.W.map((w) => Float64Array.from(w)), b: this.b.map((w) => Float64Array.from(w)) }; }
      restore(s) { this.W = s.W.map((w) => Float64Array.from(w)); this.b = s.b.map((w) => Float64Array.from(w)); }
    }
    const stats = (Y) => { const n = Y.length, m = Y[0].length, mu = new Float64Array(m), sd = new Float64Array(m); Y.forEach((y) => y.forEach((v, j) => (mu[j] += v / n))); Y.forEach((y) => y.forEach((v, j) => (sd[j] += (v - mu[j]) ** 2 / n))); return { mu, sd: sd.map((v) => Math.sqrt(v) || 1) }; };

    // ---- state
    const EPOCHS = 400, BATCH = 16;
    let nTrain = 32, model = null, training = false, epoch = 0, hist = [], best = null, testR2 = null;
    let query = { t: 8.3, E: 73.5 }, nbKey = 'a', fI = 0, curves = null, dirty = true;
    const FD = Array.from({ length: 220 }, (_, i) => Math.exp(Math.log(F_RANGE[0]) + ((Math.log(F_RANGE[1]) - Math.log(F_RANGE[0])) * i) / 219));
    let designs = { train: [], val: [], test: [] };

    function startTraining() {
      const rnd = mulberry(11 + nTrain);
      designs.train = lhs(nTrain, 2, rnd).map(([a, b]) => [toT(a), toE(b)]);
      designs.val = lhs(8, 2, mulberry(97)).map(([a, b]) => [toT(a), toE(b)]);
      designs.test = lhs(12, 2, mulberry(131)).map(([a, b]) => [toT(a), toE(b)]);
      const tr0 = makeSet(designs.train), va = makeSet(designs.val), te = makeSet(designs.test);
      const sR = stats(tr0.Yr), sI = stats(tr0.Yi);
      const norm = (Y, s) => Y.map((y) => y.map((v, j) => (v - s.mu[j]) / s.sd[j]));
      model = {
        sR, sI, data: { X: tr0.X, R: norm(tr0.Yr, sR), I: norm(tr0.Yi, sI) }, val: { X: va.X, R: norm(va.Yr, sR), I: norm(va.Yi, sI) }, test: te,
        re: new Net([3, 40, 40, NUP], mulberry(5)), im: new Net([3, 40, 40, NUP], mulberry(6)), order: [...Array(tr0.X.length).keys()], rnd: mulberry(23),
      };
      epoch = 0; hist = []; best = { val: Infinity }; testR2 = null; training = true; dirty = true;
      $('#dd-status').textContent = 'training…';
      $('#dd-r2').textContent = '–'; $('#dd-frac').textContent = '–'; $('#dd-db').textContent = '–';
      setTimeout(pump, 0);
    }
    function valLoss() {
      let s = 0; const v = model.val;
      v.X.forEach((x, k) => { const pr = model.re.forward(x), pi = model.im.forward(x); for (let j = 0; j < NUP; j++) s += (pr[j] - v.R[k][j]) ** 2 + (pi[j] - v.I[k][j]) ** 2; });
      return s / (v.X.length * NUP * 2);
    }
    function trainEpoch() {
      const { data, order, rnd } = model;
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      const lr = 5e-3 * (0.5 + 0.5 * Math.cos((Math.PI * epoch) / EPOCHS)) + 5e-5;
      let loss = 0;
      for (let s = 0; s < order.length; s += BATCH) {
        const idx = order.slice(s, s + BATCH);
        idx.forEach((k) => { loss += model.re.accumulate(data.X[k], data.R[k]) + model.im.accumulate(data.X[k], data.I[k]); });
        model.re.apply(idx.length, lr); model.im.apply(idx.length, lr);
      }
      epoch++;
      const vl = valLoss();
      hist.push([loss / (order.length * 2), vl]);
      if (vl < best.val) best = { val: vl, epoch, re: model.re.snapshot(), im: model.im.snapshot() };
    }
    function finishTraining() {
      training = false;
      model.re.restore(best.re); model.im.restore(best.im); // early stopping: best validation epoch
      // R² of real and imaginary parts on the held-out test designs (standardised entries)
      const te = model.test; let ssr = 0, sst = 0;
      te.X.forEach((x, k) => {
        const pr = model.re.forward(x), pi = model.im.forward(x);
        for (let j = 0; j < NUP; j++) {
          const yr = (te.Yr[k][j] - model.sR.mu[j]) / model.sR.sd[j], yi = (te.Yi[k][j] - model.sI.mu[j]) / model.sI.sd[j];
          ssr += (pr[j] - yr) ** 2 + (pi[j] - yi) ** 2; sst += yr * yr + yi * yi;
        }
      });
      testR2 = 1 - ssr / sst;
      $('#dd-status').textContent = `trained · best epoch ${best.epoch}`;
      $('#dd-r2').textContent = testR2.toFixed(4);
      dirty = true;
    }
    function predict(t, E, f) {
      const x = feat(t, E, f), pr = model.re.forward(x), pi = model.im.forward(x), re = mat(NR), im = mat(NR), ei = sec(t / 1000, E * 1e9).EI;
      UP.forEach(([a, b], j) => { const vr = (pr[j] * model.sR.sd[j] + model.sR.mu[j]) * ei, vi = (pi[j] * model.sI.sd[j] + model.sI.mu[j]) * ei; re[a][b] = re[b][a] = vr; im[a][b] = im[b][a] = vi; });
      return { re, im };
    }
    // FE–FE reference and FE–ML hybrid over the display grid
    function computeCurves() {
      const nb = NEIGH[nbKey], have = !!model && epoch > 0;
      const out = { exact: [], hyb: [], ex: [], hy: [] };
      FD.forEach((f) => {
        const Z = condense(query.t, query.E, f, true), ue = assemble(nb, Z, f);
        // recover the interior of the exact component: u_i = −Z_ii⁻¹ Z_iR u_R
        const uR = { re: ue.re.slice(nb.N, nb.N + NR), im: ue.im.slice(nb.N, nb.N + NR) }, full = { re: new Float64Array(2 * (NEL + 1)), im: new Float64Array(2 * (NEL + 1)) };
        RSET.forEach((g, a) => { full.re[ACT[g]] = uR.re[a]; full.im[ACT[g]] = uR.im[a]; });
        ISET.forEach((q, k) => { const g = ACT[q]; let sr = 0, si = 0; for (let b = 0; b < NR; b++) { sr += Z.X.re[k][b] * uR.re[b] - Z.X.im[k][b] * uR.im[b]; si += Z.X.re[k][b] * uR.im[b] + Z.X.im[k][b] * uR.re[b]; } full.re[g] = -sr; full.im[g] = -si; });
        out.ex.push({ nb: ue, ml: full });
        const mid = 2 * (Math.round(nb.n / 2) - 1);
        out.exact.push(Math.hypot(ue.re[mid], ue.im[mid]));
        if (have) { const uh = assemble(nb, predict(query.t, query.E, f), f); out.hy.push(uh); out.hyb.push(Math.hypot(uh.re[mid], uh.im[mid])); }
      });
      if (have) {
        let num = 0, a = 0, b = 0, s = 0;
        // FRAC on the complex transfer FRF, and mean dB deviation
        const mid = 2 * (Math.round(NEIGH[nbKey].n / 2) - 1);
        out.ex.forEach((e, i) => {
          const xr = e.nb.re[mid], xi = e.nb.im[mid], yr = out.hy[i].re[mid], yi = out.hy[i].im[mid];
          num += (xr * yr + xi * yi) ** 2 + (xi * yr - xr * yi) ** 2; a += xr * xr + xi * xi; b += yr * yr + yi * yi;
          s += Math.abs(20 * Math.log10(out.hyb[i] / out.exact[i]));
        });
        // FRAC = |Σ x* y|² / (Σ|x|² Σ|y|²)
        let cr = 0, ci = 0; out.ex.forEach((e, i) => { const xr = e.nb.re[mid], xi = e.nb.im[mid], yr = out.hy[i].re[mid], yi = out.hy[i].im[mid]; cr += xr * yr + xi * yi; ci += xr * yi - xi * yr; });
        out.frac = (cr * cr + ci * ci) / (a * b); out.db = s / FD.length; void num;
      }
      curves = out; dirty = false;
      if (fI === 0) { const e = out.exact; let best = 1; for (let i = 2; i < e.length - 1; i++) if (e[i] > e[i - 1] && e[i] > e[i + 1] && FD[i] > 10) { best = i; break; } fI = best; }
      $('#dd-frac').textContent = out.frac ? out.frac.toFixed(4) : '–';
      $('#dd-db').textContent = out.db !== undefined ? `${out.db.toFixed(2)} dB` : '–';
    }
    window.__ddds = { condense, assemble, NEIGH, predict: (t, E, f) => predict(t, E, f), state: () => ({ training, epoch, testR2, curves, best: best && best.epoch, hist }) };

    // ---- drawing
    function drawShape(now) {
      const w = cShape.clientWidth, h = cShape.clientHeight; if (!w || !curves) return;
      const ctx = fitCanvas(cShape, w, h); ctx.clearRect(0, 0, w, h);
      const nb = NEIGH[nbKey], Ltot = nb.L + LML;
      panel(ctx, { x: 0.5, y: 0.5, w: w - 1, h: h - 1 }, `${w < 560 ? 'DEFLECTION' : 'OPERATING DEFLECTION'} AT ${FD[fI].toFixed(1)} Hz`);
      const x0 = 30, sx = (w - 60) / Ltot, by = h / 2 + 6, amp = Math.min(h * 0.3, 120);
      const ph = reduceMotion ? 0 : (now / 1000) * 2 * Math.PI * 0.7, c = Math.cos(ph), s = Math.sin(ph);
      const ex = curves.ex[fI], hy = curves.hy[fI];
      const val = (re, im) => re * c - im * s;
      let mx = 0; for (let i = 0; i < nb.N; i += 2) mx = Math.max(mx, Math.hypot(ex.nb.re[i], ex.nb.im[i]));
      for (let i = 0; i < ex.ml.re.length; i += 2) mx = Math.max(mx, Math.hypot(ex.ml.re[i], ex.ml.im[i]));
      const wN = (u) => { const w2 = [0], th = [0]; for (let i = 0; i < nb.N; i += 2) { w2.push(val(u.re[i], u.im[i]) / mx); th.push(val(u.re[i + 1], u.im[i + 1]) / mx); } return { w: w2, th }; };
      const wM = (u) => { const w2 = [], th = []; for (let i = 0; i < u.re.length; i += 2) { w2.push(val(u.re[i], u.im[i]) / mx); th.push(val(u.re[i + 1], u.im[i + 1]) / mx); } return { w: w2, th }; };
      const E1 = wN(ex.nb), E2 = wM(ex.ml);
      const P = (pts, xo) => pts.map(([x, y]) => [x0 + (xo + x) * sx, by - y * amp]);
      // learned zone
      ctx.fillStyle = 'rgba(232,180,100,0.06)'; ctx.fillRect(x0 + nb.L * sx, 34, LML * sx, h - 50);
      ctx.strokeStyle = 'rgba(232,180,100,0.25)'; ctx.setLineDash([3, 4]); ctx.strokeRect(x0 + nb.L * sx, 34, LML * sx, h - 50); ctx.setLineDash([]);
      const narrow = w < 560;
      label(ctx, narrow ? 'Ω_ML' : 'Ω_ML(t, E) · learned', x0 + nb.L * sx + 6, h - 40, COL.gold, 'left', 9.5);
      if (!narrow) label(ctx, 'retained points only', x0 + nb.L * sx + 8, h - 26, COL.dim, 'left', 9);
      label(ctx, narrow ? `Ω_FE · ${nb.L} m` : `Ω_FE · finite elements · ${nb.name.split('·')[1].trim()}`, x0 + 8, h - 26, COL.blue, 'left', 9.5);
      // exact (ghost)
      ctx.strokeStyle = 'rgba(233,237,244,0.3)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      polyline(ctx, [...P(hermite(E1.w, E1.th, nb.le, 6), 0), ...P(hermite(E2.w, E2.th, LML / NEL, 6), nb.L)]); ctx.stroke();
      ctx.lineCap = 'butt';
      if (hy) {
        const H1 = wN(hy);
        ctx.strokeStyle = COL.blue; ctx.lineWidth = 2.6; polyline(ctx, P(hermite(H1.w, H1.th, nb.le, 6), 0)); ctx.stroke();
        const xs = [0, 0.2], idx = [0, 2];
        const pts = idx.map((k, j) => [x0 + (nb.L + xs[j]) * sx, by - (val(hy.re[nb.N + k], hy.im[nb.N + k]) / mx) * amp]);
        pts.push([x0 + (nb.L + LML) * sx, by]);
        ctx.strokeStyle = 'rgba(232,180,100,0.6)'; ctx.setLineDash([2, 4]); ctx.lineWidth = 1.4; polyline(ctx, pts); ctx.stroke(); ctx.setLineDash([]);
        pts.forEach(([x, y]) => { ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 1.5; ctx.stroke(); });
      } else label(ctx, 'train the network to see the hybrid FE–ML response', w / 2, by + amp + 22, COL.dim, 'center', 10);
      // clamp, interface, force
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; polyline(ctx, [[x0, by - 22], [x0, by + 22]]); ctx.stroke();
      for (let y = -20; y <= 14; y += 6) { polyline(ctx, [[x0, by + y], [x0 - 6, by + y + 6]]); ctx.stroke(); }
      const xi = x0 + nb.L * sx; ctx.setLineDash([2, 3]); polyline(ctx, [[xi, by - amp - 6], [xi, by + amp + 6]]); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, 'λ', xi - 6, by + amp + 4, COL.ink, 'right', 11);
      const xt = x0 + Ltot * sx, xf = x0 + (nb.L + 0.2) * sx; ctx.strokeStyle = COL.ink; ctx.fillStyle = COL.ink; ctx.lineWidth = 1.5;
      arrow(ctx, xf, by - amp - 18, xf, by - amp + 2, 5); label(ctx, 'F', xf - 6, by - amp - 20, COL.ink, 'right', 10);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(xt, by); ctx.lineTo(xt - 8, by + 13); ctx.lineTo(xt + 8, by + 13); ctx.closePath(); ctx.stroke();
      polyline(ctx, [[xt - 12, by + 13], [xt + 12, by + 13]]); ctx.stroke();
      const xm = x0 + (Math.round(nb.n / 2) / nb.n) * nb.L * sx; ctx.fillStyle = 'rgba(138,174,255,0.9)'; ctx.beginPath(); ctx.moveTo(xm, by + 10); ctx.lineTo(xm - 5, by + 18); ctx.lineTo(xm + 5, by + 18); ctx.closePath(); ctx.fill();
      label(ctx, 'response', xm, by + 31, COL.blue, 'center', 9);
      const ly = w < 560 ? 38 : 20;
      label(ctx, '— FE–FE exact', w - 14, ly, 'rgba(233,237,244,0.7)', 'right', 10);
      label(ctx, '● FE–ML hybrid', w - 112, ly, COL.gold, 'right', 10);
    }
    function drawTrain() {
      const w = cTrain.clientWidth, h = cTrain.clientHeight; if (!w) return;
      const ctx = fitCanvas(cTrain, w, h); ctx.clearRect(0, 0, w, h);
      panel(ctx, { x: 0.5, y: 0.5, w: w - 1, h: h - 1 }, 'TRAINING');
      const sq = Math.min(h - 60, w * 0.4);
      const D = { x: w - sq - 16, y: 40, w: sq, h: sq };
      const G = { x: 44, y: 40, w: D.x - 44 - 22, h: sq };
      // loss (log)
      ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.strokeRect(G.x, G.y, G.w, G.h);
      
      label(ctx, 'MSE (log) vs epoch', G.x, G.y - 6, COL.dim, 'left', 9);
      if (hist.length) {
        const lo = -5, hi = 0.5, FY = (v) => G.y + G.h - ((clamp(Math.log10(v), lo, hi) - lo) / (hi - lo)) * G.h, FX = (i) => G.x + (i / (EPOCHS - 1)) * G.w;
        for (let p = -4; p <= 0; p += 2) { const y = FY(10 ** p); ctx.strokeStyle = 'rgba(255,255,255,0.06)'; polyline(ctx, [[G.x, y], [G.x + G.w, y]]); ctx.stroke(); label(ctx, `1e${p}`, G.x - 5, y + 3, COL.dim, 'right', 9); }
        ctx.lineWidth = 1.6; ctx.strokeStyle = COL.gold; polyline(ctx, hist.map((v, i) => [FX(i), FY(v[0])])); ctx.stroke();
        ctx.strokeStyle = 'rgba(138,174,255,0.9)'; polyline(ctx, hist.map((v, i) => [FX(i), FY(v[1])])); ctx.stroke();
        if (!training && best.epoch) { const x = FX(best.epoch - 1); ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; polyline(ctx, [[x, G.y], [x, G.y + G.h]]); ctx.stroke(); ctx.setLineDash([]); }
        label(ctx, '— train', G.x + 6, G.y + G.h + 14, COL.gold, 'left', 9); label(ctx, '— val', G.x + 52, G.y + G.h + 14, COL.blue, 'left', 9);
      }
      // design space
      ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.strokeRect(D.x, D.y, D.w, D.h);
      const PX = (t) => D.x + ((t - T_RANGE[0]) / (T_RANGE[1] - T_RANGE[0])) * D.w, PY = (E) => D.y + D.h - ((E - E_RANGE[0]) / (E_RANGE[1] - E_RANGE[0])) * D.h;
      designs.train.forEach(([t, E]) => { ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(PX(t), PY(E), 2.6, 0, 7); ctx.fill(); });
      designs.test.forEach(([t, E]) => { ctx.strokeStyle = 'rgba(233,237,244,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(PX(t), PY(E), 3, 0, 7); ctx.stroke(); });
      const qx = PX(query.t), qy = PY(query.E);
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 1.4; polyline(ctx, [[qx - 8, qy], [qx + 8, qy]]); ctx.stroke(); polyline(ctx, [[qx, qy - 8], [qx, qy + 8]]); ctx.stroke();
      label(ctx, 't →', D.x + D.w, D.y + D.h + 14, COL.dim, 'right', 9); label(ctx, 'E ↑', D.x, D.y + D.h + 14, COL.dim, 'left', 9);
      label(ctx, '● train ○ test + query', D.x + D.w, 20, COL.dim, 'right', 8.5);
    }
    function drawFrf() {
      const w = cFrf.clientWidth, h = cFrf.clientHeight; if (!w || !curves) return;
      const ctx = fitCanvas(cFrf, w, h); ctx.clearRect(0, 0, w, h);
      panel(ctx, { x: 0.5, y: 0.5, w: w - 1, h: h - 1 }, 'TRANSFER |H| (dB) · drag');
      const left = 16, right = w - 16, top = 40, bot = h - 26;
      const db = curves.exact.map((v) => 20 * Math.log10(v)), lo = Math.min(...db) - 3, hi = Math.max(...db) + 4;
      const FX = (i) => left + (i / (FD.length - 1)) * (right - left), FY = (v) => bot - ((v - lo) / (hi - lo)) * (bot - top);
      ctx.strokeStyle = 'rgba(233,237,244,0.6)'; ctx.lineWidth = 1.4; polyline(ctx, db.map((v, i) => [FX(i), FY(v)])); ctx.stroke();
      if (curves.hyb.length) { ctx.strokeStyle = COL.gold; ctx.setLineDash([5, 3]); ctx.lineWidth = 1.8; polyline(ctx, curves.hyb.map((v, i) => [FX(i), FY(20 * Math.log10(v))])); ctx.stroke(); ctx.setLineDash([]); }
      const x = FX(fI); ctx.strokeStyle = 'rgba(138,174,255,0.8)'; ctx.setLineDash([3, 3]); polyline(ctx, [[x, top], [x, bot]]); ctx.stroke(); ctx.setLineDash([]);
      [2, 10, 50, 200].forEach((f) => { const i = (Math.log(f / F_RANGE[0]) / Math.log(F_RANGE[1] / F_RANGE[0])) * (FD.length - 1); label(ctx, `${f} Hz`, FX(i), bot + 16, COL.dim, 'center', 9); });
      label(ctx, '— exact', right, 20, 'rgba(233,237,244,0.7)', 'right', 10); label(ctx, '-- FE–ML', right - 58, 20, COL.gold, 'right', 10);
    }
    const pickF = (e) => { const r = cFrf.getBoundingClientRect(); fI = Math.round(clamp((e.clientX - r.left - 16) / (r.width - 32), 0, 1) * (FD.length - 1)); };
    let dragging = false;
    cFrf.addEventListener('pointerdown', (e) => { dragging = true; cFrf.setPointerCapture(e.pointerId); pickF(e); drawFrf(); });
    cFrf.addEventListener('pointermove', (e) => { if (dragging || e.pointerType === 'mouse') { pickF(e); drawFrf(); } });
    cFrf.addEventListener('pointerup', () => (dragging = false));

    bindRange($('#dd-t'), (v) => { query.t = v / 10; $('#dd-t-out').textContent = `${query.t.toFixed(1)} mm`; dirty = true; if (reduceMotion) frame(0); });
    bindRange($('#dd-E'), (v) => { query.E = v / 10; $('#dd-E-out').textContent = `${query.E.toFixed(1)} GPa`; dirty = true; if (reduceMotion) frame(0); });
    $$('[data-nb]').forEach((b) => b.addEventListener('click', () => { nbKey = b.dataset.nb; $$('[data-nb]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); fI = 0; dirty = true; if (reduceMotion) frame(0); }));
    $$('[data-ntrain]').forEach((b) => b.addEventListener('click', () => { nTrain = Number(b.dataset.ntrain); $$('[data-ntrain]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); startTraining(); }));
    $('#dd-retrain').addEventListener('click', startTraining);

    let started = false;
    new IntersectionObserver(([en]) => { if (en.isIntersecting && !started) { started = true; startTraining(); } }, { rootMargin: '200px' }).observe(root);
    function frame(now) {
      if (dirty && (!training || !curves)) computeCurves();
      drawShape(now); drawTrain(); drawFrf();
    }
    // training runs in short slices, independent of the animation loop (it continues when scrolled away)
    function pump() {
      if (!training) return;
      const t0 = performance.now();
      const e0 = epoch;
      while (training && performance.now() - t0 < 12) { trainEpoch(); if (epoch >= EPOCHS) finishTraining(); }
      $('#dd-epoch').textContent = `${epoch} / ${EPOCHS}`;
      if (training && Math.floor(epoch / 40) > Math.floor(e0 / 40)) computeCurves(); // interim prediction with the current weights
      if (training) setTimeout(pump, 0); else frame(performance.now());
      if (reduceMotion) drawTrain();
    }
    visibleLoop(cShape, frame);
    new ResizeObserver(() => frame(performance.now())).observe(root);
  })();

  /* ---------- plane frame finite elements (u, v, θ per node), shared by the hero ---------- */
  function frameSolve(nodes, els, fixedNodes, nm) {
    const N = nodes.length * 3, K = mat(N), M = mat(N);
    for (const [a, b, p] of els) {
      const [xa, ya] = nodes[a], [xb, yb] = nodes[b], L = Math.hypot(xb - xa, yb - ya), c = (xb - xa) / L, s = (yb - ya) / L;
      const ea = p.EA / L, ei = p.EI, L2 = L * L, L3 = L2 * L, mm = (p.rA * L) / 420, ma = (p.rA * L) / 6;
      const kl = [
        [ea, 0, 0, -ea, 0, 0], [0, 12 * ei / L3, 6 * ei / L2, 0, -12 * ei / L3, 6 * ei / L2], [0, 6 * ei / L2, 4 * ei / L, 0, -6 * ei / L2, 2 * ei / L],
        [-ea, 0, 0, ea, 0, 0], [0, -12 * ei / L3, -6 * ei / L2, 0, 12 * ei / L3, -6 * ei / L2], [0, 6 * ei / L2, 2 * ei / L, 0, -6 * ei / L2, 4 * ei / L]];
      const ml = [
        [2 * ma, 0, 0, ma, 0, 0], [0, 156 * mm, 22 * L * mm, 0, 54 * mm, -13 * L * mm], [0, 22 * L * mm, 4 * L2 * mm, 0, 13 * L * mm, -3 * L2 * mm],
        [ma, 0, 0, 2 * ma, 0, 0], [0, 54 * mm, 13 * L * mm, 0, 156 * mm, -22 * L * mm], [0, -13 * L * mm, -3 * L2 * mm, 0, -22 * L * mm, 4 * L2 * mm]];
      const T = mat(6); for (const o of [0, 3]) { T[o][o] = c; T[o][o + 1] = s; T[o + 1][o] = -s; T[o + 1][o + 1] = c; T[o + 2][o + 2] = 1; }
      const kg = mul(mul(tr(T), kl), T), mg = mul(mul(tr(T), ml), T), dofs = [3 * a, 3 * a + 1, 3 * a + 2, 3 * b, 3 * b + 1, 3 * b + 2];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { K[dofs[i]][dofs[j]] += kg[i][j]; M[dofs[i]][dofs[j]] += mg[i][j]; }
    }
    const fixed = new Set(fixedNodes.flatMap((n) => [3 * n, 3 * n + 1, 3 * n + 2]));
    const free = [...Array(N).keys()].filter((i) => !fixed.has(i));
    const { vals, vecs } = geig(pick(K, free, free), pick(M, free, free));
    return vecs.slice(0, nm).map((v, k) => {
      const u = new Float64Array(N); free.forEach((d, i) => (u[d] = v[i]));
      let mx = 0; for (let i = 0; i < nodes.length; i++) mx = Math.max(mx, Math.hypot(u[3 * i], u[3 * i + 1]));
      return { w: Math.sqrt(vals[k]), d: Array.from({ length: nodes.length }, (_, i) => [u[3 * i] / mx, u[3 * i + 1] / mx]) };
    });
  }

  /* =========================================================
     Hero animation — a three-storey frame is split into storeys,
     the top storey is "learned", the parts are reassembled and the
     frame vibrates in its computed eigenmodes.
     ========================================================= */
  (() => {
    const canvas = $('#hero-anim');
    if (!canvas) return;
    const steps = $$('.ha-steps span');
    const LEVELS = 3, BAYS = 3, SUBC = 3, SUBB = 3;
    let topH = 0.3, model = null;
    function build() {
      const H = [0, 0.34, 0.66, 0.66 + topH];
      const nodes = [], els = [], key = new Map(), owner = [];
      const node = (x, y, s) => { const k = `${x.toFixed(4)},${y.toFixed(4)}`; if (!key.has(k)) { key.set(k, nodes.length); nodes.push([x, y]); owner.push(s); } return key.get(k); };
      const col = { EA: 3e4, EI: 1.0, rA: 1 }, beam = { EA: 3e4, EI: 2.2, rA: 2.4 };
      for (let s = 1; s <= LEVELS; s++) {
        for (let c = 0; c <= BAYS; c++) { // columns of storey s
          const x = c / BAYS;
          for (let k = 0; k < SUBC; k++) {
            const a = node(x, H[s - 1] + ((H[s] - H[s - 1]) * k) / SUBC, s), b = node(x, H[s - 1] + ((H[s] - H[s - 1]) * (k + 1)) / SUBC, s);
            els.push([a, b, col, s, 'c']);
          }
        }
        for (let c = 0; c < BAYS; c++) for (let k = 0; k < SUBB; k++) {
          const a = node(c / BAYS + k / (BAYS * SUBB), H[s], s), b = node(c / BAYS + (k + 1) / (BAYS * SUBB), H[s], s);
          els.push([a, b, beam, s, 'b']);
        }
      }
      const base = nodes.map((p, i) => (p[1] === 0 ? i : -1)).filter((i) => i >= 0);
      const modes = frameSolve(nodes, els.map(([a, b, p]) => [a, b, p]), base, 3);
      model = { nodes, els, H, modes, base };
    }
    build();
    const CYCLE = 12000;
    let t0 = performance.now(), cycle = 0;
    const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    function draw(now) {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
      let t = reduceMotion ? 9000 : now - t0;
      if (t > CYCLE) { t0 = now; t = 0; cycle++; topH = 0.22 + ((cycle * 0.37) % 1) * 0.16; build(); }
      const ctx = fitCanvas(canvas, w, h); ctx.clearRect(0, 0, w, h);
      // phases: 0 whole · 1 split · 2 learn · 3 reassemble · 4 vibrate
      const split = t < 1200 ? 0 : t < 2400 ? ease((t - 1200) / 1200) : t < 5600 ? 1 : t < 6800 ? 1 - ease((t - 5600) / 1200) : 0;
      const learn = t > 2400 && t < 5600 ? (t - 2400) / 3200 : 0;
      const vib = t > 6800 ? ease((t - 6800) / 700) * (t > CYCLE - 600 ? 1 - ease((t - (CYCLE - 600)) / 600) : 1) : 0;
      const phase = t < 1200 ? 0 : t < 2400 ? 1 : t < 5600 ? 2 : t < 6800 ? 3 : 4;
      steps.forEach((s, i) => s.classList.toggle('on', i === Math.min(3, Math.max(0, phase - 1))));
      const m = model.modes[t > 9400 ? 1 : 0];
      const sc = Math.min(w * 0.46, (h - 92) / (0.66 + topH)), ox = w / 2 - sc / 2, gy = h - 22;
      const gap = 12 * split, amp = 0.075 * sc * vib * Math.sin((now / 1000) * 2 * Math.PI * (t > 9400 ? 1.6 : 0.9));
      const P = (i, s) => {
        const [x, y] = model.nodes[i];
        return [ox + x * sc + m.d[i][0] * amp, gy - y * sc - m.d[i][1] * amp - (s - 1) * gap - (s === 3 ? gap * 0.6 : 0)];
      };
      // ground
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
      polyline(ctx, [[ox - 30, gy], [ox + sc + 30, gy]]); ctx.stroke();
      for (let x = ox - 26; x < ox + sc + 30; x += 9) { polyline(ctx, [[x, gy], [x - 6, gy + 7]]); ctx.stroke(); }
      // elements
      const glow = 0.5 + 0.5 * Math.sin(now / 260);
      for (const [a, b, , s, type] of model.els) {
        const pa = P(a, s), pb = P(b, s);
        const learned = s === 3;
        let col = learned ? COL.gold : COL.blue;
        if (vib > 0) {
          const ma = Math.hypot(...m.d[a]), mb = Math.hypot(...m.d[b]);
          col = cmapRGBA(((ma + mb) / 2) * Math.abs(Math.sin((now / 1000) * 2 * Math.PI * (t > 9400 ? 1.6 : 0.9))) * vib);
        }
        ctx.strokeStyle = col; ctx.lineWidth = type === 'b' ? 4 : 3; ctx.lineCap = 'round';
        if (learned && learn > 0) { ctx.shadowColor = 'rgba(232,180,100,0.9)'; ctx.shadowBlur = 10 + 10 * glow; }
        polyline(ctx, [pa, pb]); ctx.stroke(); ctx.shadowBlur = 0;
      }
      ctx.lineCap = 'butt';
      // interface points while split
      if (split > 0.05) {
        const lv = [model.H[1], model.H[2]];
        model.nodes.forEach(([x, y], i) => {
          const L = lv.indexOf(y); if (L < 0 || Math.abs(x * BAYS - Math.round(x * BAYS)) > 1e-6) return;
          const s = L + 1;
          for (const ss of [s, s + 1]) { const p = P(i, ss); ctx.fillStyle = `rgba(233,237,244,${split})`; ctx.beginPath(); ctx.arc(p[0], p[1], 2.6, 0, 7); ctx.fill(); }
        });
      }
      // learning: data particles flowing into the top storey
      if (learn > 0) {
        const tx = ox + sc + 34, ty = gy - (0.66 + topH / 2) * sc - 2.6 * 12;
        const lay = [3, 4, 3];
        lay.forEach((n, li) => { for (let j = 0; j < n; j++) { ctx.fillStyle = 'rgba(138,174,255,0.8)'; ctx.beginPath(); ctx.arc(tx + li * 16, ty - 16 + ((j + 0.5) / n) * 32, 2.6, 0, 7); ctx.fill(); } });
        ctx.strokeStyle = 'rgba(138,174,255,0.18)'; ctx.lineWidth = 0.7;
        for (let li = 0; li < 2; li++) for (let a = 0; a < lay[li]; a++) for (let b = 0; b < lay[li + 1]; b++) { polyline(ctx, [[tx + li * 16, ty - 16 + ((a + 0.5) / lay[li]) * 32], [tx + (li + 1) * 16, ty - 16 + ((b + 0.5) / lay[li + 1]) * 32]]); ctx.stroke(); }
        for (let k = 0; k < 6; k++) {
          const q = (learn * 3 + k / 6) % 1, x = tx - 6 - q * 28, y = ty + Math.sin(q * 6 + k) * 6;
          ctx.fillStyle = `rgba(232,180,100,${0.9 * (1 - q)})`; ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
        }
      }
      // reassembly sparks
      if (t > 6500 && t < 7300) {
        const q = (t - 6500) / 800;
        [model.H[1], model.H[2]].forEach((y) => { for (let c = 0; c <= BAYS; c++) {
          const x = ox + (c / BAYS) * sc, yy = gy - y * sc;
          ctx.strokeStyle = `rgba(255,236,200,${1 - q})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, yy, 3 + q * 14, 0, 7); ctx.stroke();
        } });
      }
    }
    function cmapRGBA(k) { const c = clamp(k, 0, 1); const a = [138, 174, 255], b = [232, 180, 100]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * c)).join(',')})`; }
    visibleLoop(canvas, draw);
    new ResizeObserver(() => draw(performance.now())).observe(canvas);
  })();

  /* =========================================================
     Model order reduction — what the dropped modes do.
     Simply supported beam (EI = ρA = L = 1), 60 exact modes
     φn = √2 sin nπx, ωn = (nπ)². Harmonic point force at x = 0.27.
       truncated        u ≈ Σ_{n≤k} φnφn(xf)/(ωn² − ω²)
       + residual       + Σ_{n>k} φnφn(xf)/ωn²
       + higher order   + ω² Σ_{n>k} φnφn(xf)/ωn⁴
     ========================================================= */
  (() => {
    const cS = $('#mor-shape'), cE = $('#mor-errc');
    if (!cS) return;
    const NM = 60, XF = 0.27, NX = 161;
    const wn = Array.from({ length: NM }, (_, i) => ((i + 1) * Math.PI) ** 2);
    const xs = Array.from({ length: NX }, (_, i) => i / (NX - 1));
    const phi = (n, x) => Math.SQRT2 * Math.sin((n + 1) * Math.PI * x);
    const pf = wn.map((_, n) => phi(n, XF));
    const PH = wn.map((_, n) => xs.map((x) => phi(n, x)));
    let k = 2, frac = 0.3;
    const METHODS = [
      { name: 'Truncated', col: '#ef7a6b' },
      { name: '+ residual flexibility', col: COL.blue },
      { name: '+ higher-order term', col: COL.gold },
    ];
    function shapes(w) {
      const full = new Float64Array(NX), tr0 = new Float64Array(NX), r1 = new Float64Array(NX), r2 = new Float64Array(NX);
      for (let n = 0; n < NM; n++) {
        const dyn = pf[n] / (wn[n] - w * w), s1 = pf[n] / wn[n], s2 = (w * w * pf[n]) / wn[n] ** 2, p = PH[n];
        for (let i = 0; i < NX; i++) { full[i] += dyn * p[i]; if (n < k) tr0[i] += dyn * p[i]; else { r1[i] += s1 * p[i]; r2[i] += s2 * p[i]; } }
      }
      const a = tr0, b = tr0.map((v, i) => v + r1[i]), c = tr0.map((v, i) => v + r1[i] + r2[i]);
      return { full, red: [a, b, c] };
    }
    const relErr = (u, ref) => { let s = 0, r = 0; for (let i = 0; i < NX; i++) { s += (u[i] - ref[i]) ** 2; r += ref[i] ** 2; } return Math.sqrt(s / r); };
    const wOf = (f) => f * Math.sqrt(wn[k]); // fraction of the first dropped natural frequency
    let curves = null;
    function errCurves() {
      const F = Array.from({ length: 140 }, (_, i) => (i / 139) * 0.97);
      curves = { F, e: [0, 1, 2].map((m) => F.map((f) => { const S = shapes(wOf(f)); return relErr(S.red[m], S.full); })) };
    }
    function update() {
      errCurves();
      const S = shapes(wOf(frac));
      $('#mor-k-out').textContent = k;
      $('#mor-w-out').textContent = `${Math.round(frac * 100)} %`;
      const fmt = (e) => (e < 1e-5 ? '< 0.001 %' : `${(e * 100).toPrecision(2)} %`);
      $('#mor-e0').textContent = fmt(relErr(S.red[0], S.full));
      $('#mor-e1').textContent = fmt(relErr(S.red[1], S.full));
      $('#mor-e2').textContent = fmt(relErr(S.red[2], S.full));
      drawE();
    }
    function drawS(now) {
      const w = cS.clientWidth, h = cS.clientHeight; if (!w) return;
      const ctx = fitCanvas(cS, w, h); ctx.clearRect(0, 0, w, h);
      const nar = w < 560, pad = 16;
      const S = shapes(wOf(frac)), mx = Math.max(...S.full.map(Math.abs)) || 1;
      const osc = reduceMotion ? 1 : Math.cos((now / 1000) * 2 * Math.PI * 0.6);
      const x0 = pad + (nar ? 8 : 128), x1 = w - pad - (nar ? 8 : 70), X = (x) => x0 + x * (x1 - x0);

      // 1 · the modes: kept vs dropped
      const A = { x: pad, y: pad, w: w - 2 * pad, h: Math.round(h * 0.2) };
      panel(ctx, A, nar ? 'MODES USED' : 'WHICH MODES THE REDUCED MODEL USES');
      const tw = Math.min(64, (A.w * 0.55) / Math.max(k, 3)), ty = A.y + A.h * 0.62;
      for (let n = 0; n < k; n++) {
        const cx = A.x + 16 + n * (tw + 8);
        roundRect(ctx, cx, A.y + 30, tw, A.h - 40, 8); ctx.fillStyle = 'rgba(232,180,100,0.1)'; ctx.fill(); ctx.strokeStyle = 'rgba(232,180,100,0.5)'; ctx.stroke();
        ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.8;
        polyline(ctx, Array.from({ length: 25 }, (_, i) => [cx + 6 + ((tw - 12) * i) / 24, ty - Math.sin(((n + 1) * Math.PI * i) / 24) * (A.h * 0.18) * osc])); ctx.stroke();
        label(ctx, `φ${n + 1}`, cx + 6, A.y + 42, COL.gold, 'left', 9);
      }
      const dx = A.x + 16 + k * (tw + 8) + 10, dw = A.x + A.w - 16 - dx;
      roundRect(ctx, dx, A.y + 30, dw, A.h - 40, 8); ctx.fillStyle = 'rgba(138,174,255,0.06)'; ctx.fill(); ctx.strokeStyle = 'rgba(138,174,255,0.3)'; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
      for (let n = k; n < Math.min(NM, k + 14); n++) {
        ctx.strokeStyle = `rgba(138,174,255,${0.35 - (n - k) * 0.02})`; ctx.lineWidth = 0.8;
        polyline(ctx, Array.from({ length: 40 }, (_, i) => [dx + 8 + ((dw - 16) * i) / 39, ty - Math.sin(((n + 1) * Math.PI * i) / 39) * (A.h * 0.12)])); ctx.stroke();
      }
      label(ctx, `${NM - k} dropped modes${nar ? '' : ' → kept only as residual terms'}`, dx + 8, A.y + 42, COL.blue, 'left', 9);

      // 2 · the true deflection
      const B = { x: pad, y: A.y + A.h + 10, w: w - 2 * pad, h: Math.round(h * 0.27) };
      panel(ctx, B, nar ? 'TRUE DEFLECTION' : 'TRUE DEFLECTION (full model) UNDER F sin ωt');
      const by = B.y + B.h * 0.58, amp = B.h * 0.3, xf = X(XF);
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; polyline(ctx, [[x0, by], [x1, by]]); ctx.stroke();
      const grad = ctx.createLinearGradient(x0, 0, x1, 0); grad.addColorStop(0, '#8aaeff'); grad.addColorStop(1, '#c9d6ff');
      ctx.strokeStyle = grad; ctx.lineWidth = 5; ctx.lineCap = 'round';
      polyline(ctx, xs.map((x, i) => [X(x), by + (S.full[i] / mx) * amp * osc])); ctx.stroke(); ctx.lineCap = 'butt';
      [x0, x1].forEach((x) => { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x - 7, by + 12); ctx.lineTo(x + 7, by + 12); ctx.closePath(); ctx.stroke(); });
      ctx.strokeStyle = COL.ink; ctx.fillStyle = COL.ink; ctx.lineWidth = 1.6;
      arrow(ctx, xf, B.y + 30, xf, by - amp * 0.9 - 4, 6); label(ctx, 'F', xf + 7, B.y + 40, COL.ink, 'left', 10);

      // 3 · what each reduced model misses (same magnification for all three)
      const C = { x: pad, y: B.y + B.h + 10, w: w - 2 * pad, h: h - (B.y + B.h + 10) - pad };
      const Dm = METHODS.map((_, m) => S.red[m].map((v, i) => v - S.full[i]));
      const dmx = Math.max(...Dm[0].map(Math.abs)) || 1, mag = mx / dmx;
      panel(ctx, C, `WHAT EACH REDUCED MODEL MISSES · magnified ×${mag >= 10 ? Math.round(mag) : mag.toFixed(1)}`);
      const rh = (C.h - 34) / 3;
      METHODS.forEach((m, j) => {
        const cy = C.y + 30 + rh * (j + 0.5), e = relErr(S.red[j], S.full), ra = rh * 0.36;
        ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; polyline(ctx, [[x0, cy], [x1, cy]]); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, cy);
        xs.forEach((x, i) => ctx.lineTo(X(x), cy + (Dm[j][i] / dmx) * ra * osc));
        ctx.lineTo(x1, cy); ctx.closePath();
        ctx.fillStyle = m.col.startsWith('#ef') ? 'rgba(239,122,107,0.35)' : m.col === COL.blue ? 'rgba(138,174,255,0.35)' : 'rgba(232,180,100,0.4)'; ctx.fill();
        ctx.strokeStyle = m.col; ctx.lineWidth = 1.6; polyline(ctx, xs.map((x, i) => [X(x), cy + (Dm[j][i] / dmx) * ra * osc])); ctx.stroke();
        if (nar) { label(ctx, m.name, x0, cy - ra - 2, m.col, 'left', 9.5); label(ctx, (e * 100).toPrecision(2) + ' %', x1, cy - ra - 2, m.col, 'right', 9.5); }
        else { label(ctx, m.name.replace('+ ', '+ '), pad + 12, cy + 4, m.col, 'left', 10); label(ctx, `${(e * 100).toPrecision(2)} %`, w - pad - 12, cy + 4, m.col, 'right', 11, '600'); }
      });
      ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1; polyline(ctx, [[xf, B.y + B.h - 4], [xf, C.y + C.h - 6]]); ctx.stroke(); ctx.setLineDash([]);
    }
    function drawE() {
      const w = cE.clientWidth, h = cE.clientHeight; if (!w || !curves) return;
      const ctx = fitCanvas(cE, w, h); ctx.clearRect(0, 0, w, h);
      panel(ctx, { x: 0.5, y: 0.5, w: w - 1, h: h - 1 }, 'SHAPE ERROR vs EXCITATION FREQUENCY (log)');
      const left = 52, right = w - 16, top = 40, bot = h - 30, lo = -6, hi = 0;
      const FX = (f) => left + (f / 0.97) * (right - left), FY = (e) => bot - ((clamp(Math.log10(Math.max(e, 1e-9)), lo, hi) - lo) / (hi - lo)) * (bot - top);
      for (let p = lo; p <= hi; p += 2) { const y = FY(10 ** p); ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1; polyline(ctx, [[left, y], [right, y]]); ctx.stroke(); label(ctx, ({ '-6': '1e-4 %', '-4': '0.01 %', '-2': '1 %', '0': '100 %' })[p], left - 6, y + 3, COL.dim, 'right', 9); }
      // kept natural frequencies inside the band
      for (let n = 0; n < k; n++) { const f = Math.sqrt(wn[n] / wn[k]); const x = FX(f); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.setLineDash([2, 4]); polyline(ctx, [[x, top], [x, bot]]); ctx.stroke(); ctx.setLineDash([]); label(ctx, `ω${n + 1}`, x, bot + 13, COL.dim, 'center', 9); }
      label(ctx, w < 560 ? `ω${k + 1} →` : `ω${k + 1} (first dropped) →`, right, bot + 13, COL.dim, 'right', 9);
      curves.e.forEach((e, m) => { ctx.strokeStyle = METHODS[m].col; ctx.lineWidth = 1.8; polyline(ctx, curves.F.map((f, i) => [FX(f), FY(e[i])])); ctx.stroke(); });
      const x = FX(frac); ctx.strokeStyle = 'rgba(233,237,244,0.7)'; ctx.setLineDash([3, 3]); polyline(ctx, [[x, top], [x, bot]]); ctx.stroke(); ctx.setLineDash([]);
    }
    bindRange($('#mor-k'), (v) => { k = v; update(); });
    bindRange($('#mor-w'), (v) => { frac = v / 100; update(); });
    const pickW = (e) => { const r = cE.getBoundingClientRect(); frac = clamp(((e.clientX - r.left - 52) / (r.width - 68)) * 0.97, 0, 0.95); const s = $('#mor-w'); s.value = Math.round(frac * 100); s.dispatchEvent(new Event('input')); };
    let dragging = false;
    cE.addEventListener('pointerdown', (e) => { dragging = true; cE.setPointerCapture(e.pointerId); pickW(e); });
    cE.addEventListener('pointermove', (e) => dragging && pickW(e));
    cE.addEventListener('pointerup', () => (dragging = false));
    visibleLoop(cS, drawS);
    new ResizeObserver(() => { drawS(performance.now()); drawE(); }).observe(cS.parentElement);
    window.__mor = { shapes, relErr, setK: (v) => { k = v; } };
  })();
})();
