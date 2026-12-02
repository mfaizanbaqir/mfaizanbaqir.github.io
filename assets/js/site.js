/* Muhammad Faizan Baqir — site behaviour */
(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SELF = 'M. F. Baqir';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);

  // Palette shared by every figure (figures sit on dark panels in both themes)
  const COL = {
    blue: '#8aaeff', blueDeep: '#1f3f99', gold: '#e8b464', goldDeep: '#c98a2e',
    ink: '#e9edf4', dim: '#7f8ba0', faint: 'rgba(255,255,255,0.08)',
  };
  const SCALE = [[35, 72, 196], [110, 150, 255], [214, 224, 245], [232, 180, 100], [201, 120, 46]];
  function cmap(k, alpha = 1) {
    const x = clamp(k, 0, 0.999) * (SCALE.length - 1), i = Math.floor(x), f = x - i;
    const c = SCALE[i].map((v, j) => Math.round(v + (SCALE[i + 1][j] - v) * f));
    return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
  }

  async function getJSON(path) {
    try {
      const r = await fetch(path, { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (e) {
      console.warn('Could not load', path, e);
      return null;
    }
  }

  /* ---------- toast & copy ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg || 'Copied'); }
    catch { toast('Copy failed, please select manually'); }
  }

  /* ---------- theme ---------- */
  $('#theme-toggle').addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
  });

  /* ---------- header, menu, scroll-spy, progress ---------- */
  const header = $('.site-header');
  const progress = $('#scroll-progress');
  const onScroll = () => {
    header.classList.toggle('scrolled', scrollY > 8);
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const nav = $('#site-nav');
  const menuBtn = $('#menu-toggle');
  const setMenu = (open) => {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const navLinks = $$('a', nav);
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach((s) => spy.observe(s));

  /* ---------- reveal ---------- */
  const revealer = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); revealer.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  const observeReveals = (scope = document) => $$('.reveal:not(.in)', scope).forEach((el) => revealer.observe(el));
  observeReveals();

  $$('[data-copy]').forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy, 'Email address copied')));
  $('#year').textContent = new Date().getFullYear();

  /* ---------- canvas helpers ---------- */
  function visibleLoop(el, frame) {
    let raf = 0, visible = false;
    const tick = (t) => { frame(t); if (visible) raf = requestAnimationFrame(tick); };
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible && !reduceMotion) raf = requestAnimationFrame(tick);
    }).observe(el);
    frame(performance.now());
  }
  function fitCanvas(canvas, w, h) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(W / w, 0, 0, H / h, 0, 0);
    return ctx;
  }
  function panel(ctx, P, title) {
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(P.x, P.y, P.w, P.h, 12) : ctx.rect(P.x, P.y, P.w, P.h);
    ctx.fill(); ctx.stroke();
    if (title) {
      ctx.font = '10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = COL.dim; ctx.textAlign = 'left';
      ctx.fillText(title, P.x + 14, P.y + 20);
    }
  }
  function polyline(ctx, pts) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  }
  function bindRange(input, onInput) {
    const sync = () => {
      const pct = ((input.value - input.min) / (input.max - input.min)) * 100;
      input.style.setProperty('--fill', pct + '%');
      onInput(Number(input.value));
    };
    input.addEventListener('input', sync);
    sync();
  }
  window.FB = { $, $$, clamp, COL, cmap, fitCanvas, panel, polyline, bindRange, visibleLoop, reduceMotion };
  if (reduceMotion) document.querySelectorAll('svg.ag').forEach((s) => s.pauseAnimations && s.pauseAnimations());

  /* =========================================================
     1. Virtual impact test — pinned-pinned Euler–Bernoulli beam
     ========================================================= */
  (() => {
    const canvas = $('#lab-canvas');
    if (!canvas) return;
    const N = 6, ZETA = 0.04, US = 0.78, F = 3.4;
    const F1 = 21.4; // displayed fundamental (Hz); pinned beam: f_n = n^2 f1
    // slow-motion display frequencies (compressed from n^2 so all six modes stay visible at 60 fps)
    const om = Array.from({ length: N }, (_, i) => 2 * Math.PI * 0.45 * Math.pow(i + 1, 1.5));
    const q = new Float64Array(N), v = new Float64Array(N), E = new Float64Array(N);
    const trace = new Float32Array(420);
    let head = 0, last = performance.now(), lastUser = -1e9, tapEnergy = 1, hoverU = null, gain = 1;
    let drive = 0.31, frf = [];
    const ripples = [];
    const phi = (n, u) => Math.sin(n * Math.PI * u);
    const LO = Math.log(0.45), HI = Math.log(N * N * 1.25);

    function computeFRF() {
      frf = [];
      for (let i = 0; i <= 260; i++) {
        const w = Math.exp(LO + (HI - LO) * (i / 260));
        let re = 0, im = 0;
        for (let n = 1; n <= N; n++) {
          const wn = n * n, a = wn * wn - w * w, b = 2 * ZETA * wn * w, num = phi(n, US) * phi(n, drive), d = a * a + b * b;
          re += (num * a) / d; im -= (num * b) / d;
        }
        frf.push(20 * Math.log10(Math.hypot(re, im) + 1e-9));
      }
    }
    function tap(u, strength = 1) {
      drive = u;
      // unit impulse on unit-modal-mass modes: delta v_n = F * phi_n(x0)
      for (let n = 1; n <= N; n++) v[n - 1] += F * strength * phi(n, u);
      tapEnergy = 0;
      for (let n = 0; n < N; n++) tapEnergy += 0.5 * (v[n] * v[n] + om[n] * om[n] * q[n] * q[n]);
      ripples.push({ u, t: performance.now() });
      computeFRF();
      $('#lab-x').textContent = `x = ${u.toFixed(2)} L`;
    }
    function layout() {
      const w = canvas.clientWidth, h = canvas.clientHeight, wide = w > 720;
      const pad = wide ? 28 : 16;
      const beamH = wide ? h * 0.54 : h * 0.46;
      const xL = pad + (wide ? 40 : 22), xR = w - pad - (wide ? 40 : 22);
      const cy = beamH * 0.56, A = beamH * 0.2, t = wide ? 30 : 22;
      const top = beamH + 8, bot = h - pad;
      const plots = wide
        ? [{ x: pad, y: top, w: (w - pad * 3) * 0.48, h: bot - top }, { x: pad * 2 + (w - pad * 3) * 0.48, y: top, w: (w - pad * 3) * 0.52, h: bot - top }]
        : [{ x: pad, y: top, w: w - pad * 2, h: (bot - top - 12) / 2 }, { x: pad, y: top + (bot - top + 12) / 2, w: w - pad * 2, h: (bot - top - 12) / 2 }];
      return { w, h, wide, xL, xR, cy, A, t, beamH, plots };
    }

    function draw(tNow) {
      const Lo = layout();
      if (!Lo.w) return;
      const dt = Math.min(0.033, (tNow - last) / 1000 || 0);
      last = tNow;
      const sub = 8, hs = dt / sub;
      let total = 0, acc = 0;
      for (let n = 0; n < N; n++) {
        for (let i = 0; i < sub; i++) { v[n] += (-2 * ZETA * om[n] * v[n] - om[n] * om[n] * q[n]) * hs; q[n] += v[n] * hs; }
        E[n] = 0.5 * (v[n] * v[n] + om[n] * om[n] * q[n] * q[n]);
        total += E[n];
        acc += (-2 * ZETA * om[n] * v[n] - om[n] * om[n] * q[n]) * phi(n + 1, US);
      }
      trace[head] = acc; head = (head + 1) % trace.length;
      let peak = 0; for (let i = 0; i < trace.length; i++) peak = Math.max(peak, Math.abs(trace[i]));
      gain += (Math.max(peak, 1) - gain) * 0.08;
      const Emax = Math.max(...E);
      $('#lab-mode').textContent = Emax > 1e-4 ? String(E.indexOf(Emax) + 1) : '–';
      if (!reduceMotion && tNow - lastUser > 7000 && total < tapEnergy * 0.03) { tap(0.12 + Math.random() * 0.36, 0.75); lastUser = tNow - 3500; }

      const ctx = fitCanvas(canvas, Lo.w, Lo.h);
      ctx.clearRect(0, 0, Lo.w, Lo.h);
      const { xL, xR, cy, A, t } = Lo;
      const X = (u) => xL + (xR - xL) * u;
      const sum = (f) => (u) => { let s = 0; for (let n = 0; n < N; n++) s += f(n) * phi(n + 1, u); return s; };
      const wAt = sum((n) => q[n]);
      const kAt = (u) => Math.abs(sum((n) => q[n] * ((n + 1) * Math.PI) ** 2)(u));
      const vAt = (u) => Math.abs(sum((n) => v[n])(u));
      const Y = (u) => cy + wAt(u) * A;

      ctx.setLineDash([4, 6]); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
      polyline(ctx, [[X(0), cy], [X(1), cy]]); ctx.stroke(); ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (const u of [0, 1]) {
        const x = X(u), y = cy + t / 2;
        polyline(ctx, [[x, y], [x - 11, y + 18], [x + 11, y + 18]]); ctx.closePath(); ctx.fill(); ctx.stroke();
        for (let i = -12; i <= 8; i += 5) { polyline(ctx, [[x + i, y + 24], [x + i + 5, y + 19]]); ctx.stroke(); }
      }

      // FE substructure: quad mesh coloured by bending strain (curvature)
      const ne = Lo.wide ? 14 : 9;
      for (let e = 0; e < ne; e++) {
        const u0 = (e / ne) * 0.5, u1 = ((e + 1) / ne) * 0.5;
        const fill = cmap(kAt((u0 + u1) / 2) / 25, 0.6);
        for (let layer = 0; layer < 2; layer++) {
          const a = -t / 2 + (layer * t) / 2, b = a + t / 2;
          polyline(ctx, [[X(u0), Y(u0) + a], [X(u1), Y(u1) + a], [X(u1), Y(u1) + b], [X(u0), Y(u0) + b]]);
          ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
          ctx.strokeStyle = 'rgba(220,230,255,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
        }
      }
      ctx.fillStyle = '#dfe7ff';
      for (let e = 0; e <= ne; e++) { const u = (e / ne) * 0.5; for (const o of [-t / 2, 0, t / 2]) { ctx.beginPath(); ctx.arc(X(u), Y(u) + o, 1.6, 0, 7); ctx.fill(); } }

      // ML substructure: neural lattice, neurons glow with local velocity
      const nc = Lo.wide ? 9 : 6, rows = [-t / 2, 0, t / 2];
      const cols = Array.from({ length: nc + 1 }, (_, i) => 0.5 + (i / nc) * 0.5);
      ctx.lineWidth = 0.7;
      for (let i = 0; i < nc; i++) {
        const ua = cols[i], ub = cols[i + 1], act = clamp(vAt((ua + ub) / 2) / F, 0, 1);
        ctx.strokeStyle = `rgba(232,180,100,${0.16 + act * 0.6})`;
        for (const ra of rows) for (const rb of rows) { polyline(ctx, [[X(ua), Y(ua) + ra], [X(ub), Y(ub) + rb]]); ctx.stroke(); }
      }
      for (const u of cols) {
        const act = clamp(vAt(u) / F, 0, 1);
        for (const r of rows) {
          ctx.beginPath(); ctx.arc(X(u), Y(u) + r, 3 + act * 2.2, 0, 7);
          ctx.fillStyle = `rgba(${Math.round(232 + act * 20)},${Math.round(180 + act * 30)},${Math.round(100 + act * 60)},${0.75 + act * 0.25})`;
          ctx.shadowColor = 'rgba(232,180,100,0.9)'; ctx.shadowBlur = act * 16; ctx.fill(); ctx.shadowBlur = 0;
        }
      }

      // interface
      const xi = X(0.5), yi = Y(0.5);
      ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
      polyline(ctx, [[xi, yi - t - 16], [xi, yi + t + 6]]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#fff'; for (const r of rows) { ctx.beginPath(); ctx.arc(xi, yi + r, 3.2, 0, 7); ctx.fill(); }

      ctx.font = '500 11px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = COL.blue; ctx.fillText('FE SUBSTRUCTURE', X(0.25), 26);
      ctx.fillStyle = COL.gold; ctx.fillText('ML SUBSTRUCTURE', X(0.75), 26);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText('interface  λ', xi, yi - t - 22);

      const xs = X(US), ys = Y(US) - t / 2;
      ctx.fillStyle = COL.ink; ctx.fillRect(xs - 5, ys - 10, 10, 10);
      ctx.fillStyle = 'rgba(233,237,244,0.7)'; ctx.font = '10px "JetBrains Mono", monospace'; ctx.fillText('acc.', xs, ys - 15);

      if (hoverU !== null) {
        const xh = X(hoverU);
        ctx.strokeStyle = 'rgba(232,180,100,0.5)'; ctx.setLineDash([2, 4]);
        polyline(ctx, [[xh, 40], [xh, Lo.beamH - 22]]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = COL.gold; ctx.fillText(`${hoverU.toFixed(2)} L`, xh, Lo.beamH - 10);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i], age = (tNow - r.t) / 1000;
        if (age > 1.2) { ripples.splice(i, 1); continue; }
        const x = X(r.u), y = Y(r.u);
        ctx.strokeStyle = `rgba(232,180,100,${1 - age / 1.2})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 6 + age * 70, 0, 7); ctx.stroke();
        if (age < 0.45) {
          const a = 1 - age / 0.45;
          ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 2;
          polyline(ctx, [[x, y - t / 2 - 46], [x, y - t / 2 - 8]]); ctx.stroke();
          polyline(ctx, [[x - 6, y - t / 2 - 14], [x, y - t / 2 - 4], [x + 6, y - t / 2 - 14]]); ctx.fill();
          ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.fillText('F(t)', x + 18, y - t / 2 - 36);
        }
      }

      const [P1, P2] = Lo.plots;
      panel(ctx, P1, `ACCELERATION · x = ${US} L`);
      panel(ctx, P2, `FRF |H(ω)| · impact ${drive.toFixed(2)} L → sensor ${US} L`);

      const mid = P1.y + P1.h / 2 + 8, amp = P1.h / 2 - 22;
      ctx.strokeStyle = COL.faint; polyline(ctx, [[P1.x + 12, mid], [P1.x + P1.w - 12, mid]]); ctx.stroke();
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 1.3;
      polyline(ctx, Array.from(trace, (_, i) => [P1.x + 12 + (i / (trace.length - 1)) * (P1.w - 24), mid - clamp(trace[(head + i) % trace.length] / gain, -1, 1) * amp]));
      ctx.stroke();

      if (frf.length) {
        const top = P2.y + 34, bot = P2.y + P2.h - 26, left = P2.x + 14, right = P2.x + P2.w - 14;
        const mx = Math.max(...frf), mn = mx - 70;
        const FX = (w) => left + ((Math.log(w) - LO) / (HI - LO)) * (right - left);
        ctx.textAlign = 'center'; ctx.font = '10.5px "JetBrains Mono", monospace';
        let lastLabel = -1e9;
        for (let n = 1; n <= N; n++) {
          const x = FX(n * n), glow = Emax > 0 ? Math.sqrt(E[n - 1] / Emax) : 0;
          ctx.strokeStyle = `rgba(232,180,100,${0.1 + glow * 0.7})`; ctx.lineWidth = 1 + glow * 2;
          polyline(ctx, [[x, top], [x, bot]]); ctx.stroke();
          ctx.fillStyle = `rgba(233,237,244,${0.45 + glow * 0.55})`;
          if (x - lastLabel > 56) { ctx.fillText(`${Math.round(F1 * n * n)} Hz`, x, bot + 16); lastLabel = x; }
        }
        ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.6;
        polyline(ctx, frf.map((db, i) => [FX(Math.exp(LO + (HI - LO) * (i / 260))), bot - clamp((db - mn) / (mx - mn), 0, 1) * (bot - top)]));
        ctx.stroke();
      }
    }

    function uFromEvent(e) {
      const r = canvas.getBoundingClientRect(), Lo = layout();
      if (e.clientY - r.top > Lo.beamH) return null;
      return clamp((e.clientX - r.left - Lo.xL) / (Lo.xR - Lo.xL), 0.03, 0.97);
    }
    canvas.addEventListener('pointerdown', (e) => {
      const u = uFromEvent(e);
      if (u === null) return;
      lastUser = performance.now();
      tap(u, 1);
      if (reduceMotion) draw(performance.now());
    });
    canvas.addEventListener('pointermove', (e) => { hoverU = e.pointerType === 'mouse' ? uFromEvent(e) : null; });
    canvas.addEventListener('pointerleave', () => (hoverU = null));

    computeFRF();
    if (!reduceMotion) tap(0.31, 0.9);
    visibleLoop(canvas, draw);
    new ResizeObserver(() => draw(performance.now())).observe(canvas);
  })();

  /* ---------- count-up stats ---------- */
  function setStat(el, value) {
    if (!el || value == null || isNaN(value)) return;
    el.dataset.target = value;
    if (el.dataset.done) el.textContent = value;
  }
  const statObserver = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      statObserver.unobserve(en.target);
      $$('dd', en.target).forEach((dd) => {
        const target = Number(dd.dataset.target ?? dd.textContent);
        dd.dataset.done = '1';
        if (reduceMotion || !target) { dd.textContent = target; return; }
        const t0 = performance.now();
        const step = (t) => {
          const k = Math.min(1, (t - t0) / 1100);
          dd.textContent = Math.round(target * (1 - (1 - k) ** 3));
          if (k < 1) requestAnimationFrame(step); else dd.textContent = dd.dataset.target ?? target;
        };
        requestAnimationFrame(step);
      });
    });
  }, { threshold: 0.4 });
  statObserver.observe($('#stats'));

  getJSON('data/scholar.json').then((s) => {
    if (!s) return;
    $$('[data-scholar]').forEach((el) => setStat(el, s[el.dataset.scholar]));
    if (s.updated) {
      const d = new Date(s.updated + 'T00:00:00');
      if (!isNaN(d)) $('#scholar-updated').textContent = ` · last updated ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
  });

  /* ---------- publications ---------- */
  const authorsHTML = (list) => list.map((a) => (a === SELF ? `<span class="me">${esc(a)}</span>` : esc(a))).join(', ');
  const doiURL = (d) => (d ? (d.startsWith('http') ? d : 'https://doi.org/' + d) : null);
  const firstAuthor = (p) => p.authors[0] === SELF;

  function bibtex(p) {
    const authors = p.authors.map((a) => { const parts = a.split(' '); const last = parts.pop(); return `${last}, ${parts.join(' ')}`; }).join(' and ');
    const fields = [['title', `{${p.title}}`], ['author', authors]];
    let type = 'article';
    if (p.kind === 'journal') {
      const m = String(p.volume || '').match(/^(\d+)\((\d+)\)$/);
      fields.push(['journal', p.journal]);
      if (m) fields.push(['volume', m[1]], ['number', m[2]]); else if (p.volume) fields.push(['volume', p.volume]);
      if (p.pages) fields.push(['pages', p.pages.replace('-', '--')]);
      fields.push(['year', p.year]);
      if (p.doi) fields.push(['doi', p.doi.replace(/^https?:\/\/doi\.org\//, '')]);
    } else if (p.kind === 'conference') {
      type = 'inproceedings';
      fields.push(['booktitle', p.conference], ['address', p.location], ['year', p.year]);
    } else {
      type = 'unpublished';
      fields.push(['note', `${p.status}, ${p.journal}`], ['year', new Date().getFullYear()]);
    }
    return `@${type}{${p.id},\n` + fields.map(([k, v]) => `  ${k.padEnd(9)} = {${v}}`).join(',\n') + '\n}';
  }
  const dialog = $('#cite-dialog');
  $('#cite-copy').addEventListener('click', () => copy($('#cite-text').textContent, 'BibTeX copied'));
  function openCite(p) {
    $('#cite-text').textContent = bibtex(p);
    if (dialog.showModal) dialog.showModal(); else copy(bibtex(p), 'BibTeX copied');
  }

  getJSON('data/publications.json').then((data) => {
    if (!data) { $('#pub-list').innerHTML = '<li class="pub-empty">Publications could not be loaded. Please see Google Scholar.</li>'; return; }
    const all = [
      ...data.journals.map((p) => ({ ...p, kind: 'journal' })),
      ...(data.under_review || []).map((p) => ({ ...p, kind: 'review' })),
      ...data.conferences.map((p) => ({ ...p, kind: 'conference' })),
    ];
    const byId = new Map(all.map((p) => [p.id, p]));
    setStat($('[data-stat="journals"]'), data.journals.length);
    setStat($('[data-stat="first"]'), data.journals.filter(firstAuthor).length);
    setStat($('[data-stat="conferences"]'), data.conferences.length);

    $('#selected-pubs').innerHTML = data.journals.filter((p) => p.selected).map((p) => `
      <a class="sel-card reveal" href="${esc(doiURL(p.doi))}" target="_blank" rel="noopener">
        <div class="sel-top">
          <span class="sel-venue">${esc(p.journal)} · ${p.year}</span>
          <span class="sel-badges">${p.quartile ? `<span class="badge badge-q" title="Journal Citation Reports quartile">JCR ${esc(p.quartile)}</span>` : ''}${p.award ? '<span class="badge badge-award">★ Award</span>' : firstAuthor(p) ? '<span class="badge badge-first">First author</span>' : ''}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.summary || '')}</p>
        ${p.award ? `<p class="muted"><strong>${esc(p.award)}</strong>, 2026</p>` : ''}
        <div class="sel-foot"><span>${authorsHTML(p.authors.slice(0, 3))}${p.authors.length > 3 ? ' et al.' : ''}</span><span class="arrow" aria-hidden="true">↗</span></div>
      </a>`).join('');
    observeReveals($('#selected-pubs'));

    const counts = { all: all.length, journal: 0, review: 0, conference: 0 };
    all.forEach((p) => counts[p.kind]++);
    $$('[data-count]').forEach((el) => (el.textContent = counts[el.dataset.count]));

    let filter = 'all', query = '';
    const typeLabel = { journal: 'Journal', review: 'Under review', conference: 'Conference' };
    function itemHTML(p) {
      const venue = p.kind === 'journal'
        ? `<em>${esc(p.journal)}</em>${p.volume ? `, ${esc(p.volume)}` : ''}${p.pages ? `, ${esc(p.pages)}` : ''}, ${p.year}`
        : p.kind === 'review' ? `<em>${esc(p.journal)}</em>` : `<em>${esc(p.conference)}</em>, ${esc(p.location)}, ${esc(p.date)}`;
      const badges = [
        p.quartile ? `<span class="badge badge-q" title="Journal Citation Reports quartile">JCR ${esc(p.quartile)}</span>` : '',
        p.award ? `<span class="badge badge-award">★ ${esc(p.award)}</span>` : '',
        p.kind === 'review' ? `<span class="badge badge-review">${esc(p.status)}</span>` : '',
      ].join('');
      const doi = doiURL(p.doi);
      return `<li class="pub">
        <span class="pub-type">${typeLabel[p.kind]}</span>
        <div>
          <p class="pub-title">${firstAuthor(p) ? '<span class="star" title="First author">★</span>' : ''}${esc(p.title)}</p>
          <p class="pub-authors">${authorsHTML(p.authors)}</p>
          <p class="pub-venue">${venue}</p>
          ${badges ? `<div class="pub-badges">${badges}</div>` : ''}
        </div>
        <div class="pub-actions">
          ${doi ? `<a class="chip-btn" href="${esc(doi)}" target="_blank" rel="noopener">DOI ↗</a>` : ''}
          <button type="button" class="chip-btn" data-cite="${esc(p.id)}">Cite</button>
        </div>
      </li>`;
    }
    function render() {
      const q = query.trim().toLowerCase();
      const items = all.filter((p) => (filter === 'all' || p.kind === filter) &&
        (!q || [p.title, p.journal, p.conference, p.location, ...p.authors].join(' ').toLowerCase().includes(q)));
      if (!items.length) { $('#pub-list').innerHTML = '<li class="pub-empty">No publications match your search.</li>'; return; }
      const groups = new Map();
      items.forEach((p) => {
        const key = p.kind === 'review' ? 'Under review' : String(p.year);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(p);
      });
      const keys = [...groups.keys()].sort((a, b) => (a === 'Under review' ? -1 : b === 'Under review' ? 1 : b - a));
      $('#pub-list').innerHTML = keys.map((k) => `<li class="pub-year" aria-hidden="true">${k}</li>${groups.get(k).map(itemHTML).join('')}`).join('');
    }
    render();
    $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
      filter = b.dataset.filter;
      $$('[data-filter]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      render();
    }));
    let searchTimer;
    $('#pub-search').addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { query = e.target.value; render(); }, 120);
    });
    $('#pub-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cite]');
      if (b) openCite(byId.get(b.dataset.cite));
    });
  });

  /* =========================================================
     5. Experience: research timeline + local clocks
     ========================================================= */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  getJSON('data/publications.json').then((pubs) => {
    const host = $('#journey');
    if (!host) return;
    const T0 = 2021, T1 = 2027.5;
    const pos = (y, m) => (((y + (m - 1) / 12) - T0) / (T1 - T0)) * 100; // m = month, may be fractional
    const now = new Date();
    const nowPos = pos(now.getFullYear(), now.getMonth() + 1 + now.getDate() / 31);
    const bar = (a, b, tone, future = false) => `<i class="jr-bar${future ? ' future' : ''}" style="left:${a}%;width:${Math.max(0.8, b - a)}%;--tone:${tone}"></i>`;
    const rows = [
      { label: 'Kyung Hee University', sub: 'PhD · Yongin, South Korea', html: bar(pos(2021, 3), Math.min(nowPos, pos(2027, 3)), 'var(--accent)') + (nowPos < pos(2027, 3) ? bar(nowPos, pos(2027, 3), 'var(--accent)', true) : '') },
      { label: 'Lund University', sub: 'Guest doctoral · Sweden', html: bar(pos(2024, 5), pos(2024, 7), 'var(--accent-2)') },
      { label: 'University of Auckland', sub: 'Visiting PhD · New Zealand', html: bar(pos(2026, 1), pos(2026, 4), '#2f9e8f') },
    ];
    // milestones: conferences (month known) + award
    const events = new Map();
    (pubs?.conferences || []).forEach((c) => {
      const [mon, yr] = String(c.date).split(' ');
      const m = MONTHS.indexOf(mon) + 1;
      if (!m) return;
      const short = (c.conference.match(/\(([^)]+)\)/) || [])[1] || c.conference;
      const key = `${yr}-${m}-${short}`;
      if (!events.has(key)) events.set(key, { y: +yr, m, short: short.replace(/\s*\d{4}$/, ''), title: `${short} · ${c.location}`, items: [] });
      events.get(key).items.push(c.title);
    });
    const ev = [...events.values(), { y: 2026, m: 2, short: 'BK21 award', award: true, title: 'BK21 FOUR Outstanding Paper Award', items: ['Feb 2026 · for the iterative dual Craig–Bampton method'] }]
      .sort((a, b) => a.y + a.m / 12 - (b.y + b.m / 12));
    const lab = (x, t, side) => `<span class="jr-lab ${side}" style="left:${x}%">${esc(t)}</span>`;
    const dots = ev.map((e, i) =>
      lab(pos(e.y, e.m + 0.5), e.short, i % 2 ? 'dn' : 'up') +
      `<span class="jr-dot${e.award ? ' award' : pos(e.y, e.m + 0.5) > 60 ? ' tip-r' : ''}" tabindex="0" style="left:${pos(e.y, e.m + 0.5)}%;--tone:var(--accent)"><span class="jr-tip"><b>${esc(e.title)}</b><br>${e.items.map(esc).join('<br>')}</span></span>`).join('');
    rows.push({ label: 'Papers & awards', sub: `${(pubs?.conferences || []).length} conference papers · 1 award`, html: dots, tall: true });
    const flag = (y, m, t, tip, cls) => lab(pos(y, m), t, cls === 'future' ? 'dn end' : 'up') + `<span class="jr-dot jr-flag ${cls}${pos(y, m) > 60 ? ' tip-r' : ''}" tabindex="0" style="left:${pos(y, m)}%"><span class="jr-tip"><b>${tip}</b></span></span>`;
    rows[0].html += flag(2026, 9.5, 'Proposal defence', 'PhD proposal defence · Sep 2026', 'past') + flag(2027, 3, 'PhD (expected)', 'Expected graduation · Feb 2027', 'future');
    rows[0].tall = true;
    const years = Array.from({ length: 7 }, (_, i) => T0 + i);
    host.innerHTML =
      `<div class="jr-axis">${years.map((y) => `<span style="left:${pos(y, 1)}%">${y}</span>`).join('')}</div>` +
      rows.map((r) => `<div class="jr-row${r.tall ? ' tall' : ''}"><div class="jr-label">${esc(r.label)}<small>${esc(r.sub)}</small></div><div class="jr-track">${r.html}</div></div>`).join('') +
      `<div class="jr-today-wrap" style="position:absolute;inset:0 0 0 var(--lbl,210px);pointer-events:none"><i class="jr-today" style="left:${nowPos}%"><span>today</span></i></div>`;
    host.insertAdjacentHTML('afterend', '<p class="jr-legend"><span><i class="b"></i>research appointment (dashed: expected)</span><span><i></i>conference paper</span><span><i class="d"></i>award</span><span><i class="f"></i>PhD milestone</span></p>');
  });

  function tick() {
    $$('.place[data-tz]').forEach((p) => {
      try {
        const t = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: p.dataset.tz }).format(new Date());
        $('.place-clock', p).textContent = `${t} local time`;
      } catch {}
    });
    try {
      const t = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' }).format(new Date());
      $('#cx-time').textContent = `${t} KST · UTC+9`;
    } catch {}
  }
  tick();
  setInterval(tick, 30000);

  /* =========================================================
     6. Collaboration network: rotating globe + co-author graph
     ========================================================= */
  const GEO = {
    'Kyung Hee University': { lat: 37.24, lon: 127.08, city: 'Yongin', short: 'Kyung Hee Univ.' },
    KAIST: { lat: 36.37, lon: 127.36, city: 'Daejeon', short: 'KAIST' },
    'Seoul National University': { lat: 37.46, lon: 126.95, city: 'Seoul', short: 'Seoul National Univ.' },
    'Sejong University': { lat: 37.55, lon: 127.07, city: 'Seoul', short: 'Sejong Univ.' },
    'Lund University': { lat: 55.71, lon: 13.19, city: 'Lund', short: 'Lund Univ.' },
    'Luleå University of Technology': { lat: 65.62, lon: 22.14, city: 'Luleå', short: 'Luleå Univ. of Tech.' },
    'Aarhus University': { lat: 56.16, lon: 10.2, city: 'Aarhus', short: 'Aarhus Univ.' },
    'University of Colorado Boulder': { lat: 40.01, lon: -105.27, city: 'Boulder', short: 'CU Boulder' },
    'University of Seville': { lat: 37.39, lon: -5.98, city: 'Seville', short: 'Univ. of Seville' },
    'University of Auckland': { lat: -36.85, lon: 174.77, city: 'Auckland', short: 'Univ. of Auckland' },
  };
  const HOME = 'Kyung Hee University';
  const COUNTRY_COLOR = { 'South Korea': '#8aaeff', Sweden: '#e8b464', 'United States': '#7dd3c0', Denmark: '#c4a7ff', Spain: '#f2a3b3', 'New Zealand': '#6cc5f0' };
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.\-\s]/g, '').toLowerCase();
  const abbrev = (full) => {
    const parts = full.split(' ');
    const last = parts.pop();
    const initials = parts.flatMap((p) => p.split('-')).map((p) => p[0] + '.').join(' ');
    return `${initials} ${last}`;
  };
  const D2R = Math.PI / 180;
  const toVec = (lat, lon) => [Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R)];

  Promise.all([getJSON('data/collaborations.json'), getJSON('data/world-dots.json'), getJSON('data/publications.json')]).then(([data, world, pubs]) => {
    if (!data) return;
    const inst = data.byUniversity.filter((u) => GEO[u.name]);
    const byName = new Map(inst.map((u) => [u.name, u]));
    const countries = [...new Set(inst.map((u) => u.country))];
    $('#net-count').textContent = data.byAuthor.length;
    $('#net-inst').textContent = inst.length;
    $('#net-countries').textContent = countries.length;

    // shared works per institution, matched by author name against the publication list
    const allPubs = pubs ? [
      ...pubs.journals.map((p) => ({ ...p, venue: `${p.journal} · ${p.year}` })),
      ...(pubs.under_review || []).map((p) => ({ ...p, venue: `${p.journal} · ${p.status}` })),
      ...pubs.conferences.map((p) => ({ ...p, venue: `${(p.conference.match(/\(([^)]+)\)/) || [])[1] || p.conference} · ${p.year}` })),
    ] : [];
    const worksOf = (u) => {
      const keys = new Set(u.authors.map((a) => norm(abbrev(a))));
      return allPubs.filter((p) => p.authors.some((a) => keys.has(norm(a))));
    };
    const mismatch = inst.filter((u) => allPubs.length && worksOf(u).length !== u.papers).map((u) => `${u.name}: ${worksOf(u).length} vs ${u.papers}`);
    if (mismatch.length) console.warn('[network] shared-work count mismatch', mismatch);

    let selected = 'Lund University';
    const listeners = [];
    const list = $('#net-list');
    const ordered = [...inst].sort((a, b) => b.papers - a.papers);
    const maxP = Math.max(...ordered.map((u) => u.papers));
    list.innerHTML = ordered.map((u) => `<tr data-inst="${esc(u.name)}" tabindex="0" style="--c:${COUNTRY_COLOR[u.country]}"><td><i></i>${esc(u.name)}<small>${esc(u.country)}</small></td><td>${u.authors.length}</td><td><span class="nt-cell"><span class="nt-bar"><b style="width:${(u.papers / maxP) * 100}%"></b></span>${u.papers}</span></td></tr>`).join('');
    let hoverT;
    list.addEventListener('mouseover', (e) => { const r = e.target.closest('[data-inst]'); if (!r || r.dataset.inst === selected) return; clearTimeout(hoverT); hoverT = setTimeout(() => select(r.dataset.inst, true), 160); });
    list.addEventListener('keydown', (e) => { const r = e.target.closest('[data-inst]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(r.dataset.inst, true); } });
    list.addEventListener('click', (e) => { const b = e.target.closest('[data-inst]'); if (b) select(b.dataset.inst, true); });

    function select(name, focus = false) {
      if (!byName.has(name)) return;
      selected = name;
      const u = byName.get(name), g = GEO[name], works = worksOf(u);
      $$('tr', list).forEach((b) => b.classList.toggle('on', b.dataset.inst === name));
      $('#net-detail').innerHTML = `<p class="mono">${esc(g.city)} · ${esc(u.country)}</p>
        <h3>${esc(u.name)}</h3>
        <p>${u.papers} shared work${u.papers > 1 ? 's' : ''} · ${u.authors.length} co-author${u.authors.length > 1 ? 's' : ''}</p>
        <ul class="net-people">${u.authors.map((p) => `<li><span class="av" style="--c:${COUNTRY_COLOR[u.country]}">${esc(p.split(' ').filter(Boolean).map((x) => x[0]).slice(0, 2).join(''))}</span>${esc(p)}</li>`).join('')}</ul>
        ${works.length ? `<ul class="net-papers">${works.slice(0, 4).map((w) => `<li>${esc(w.title)}<small>${esc(w.venue)}</small></li>`).join('')}${works.length > 4 ? `<li>+ ${works.length - 4} more<small>see publications</small></li>` : ''}</ul>` : ''}`;
      listeners.forEach((fn) => fn(name, focus));
    }

    // view tabs
    $$('.globe-tabs [data-view]').forEach((b) => b.addEventListener('click', () => {
      $$('.globe-tabs [data-view]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      $('.net-graph').hidden = b.dataset.view !== 'graph';
    }));

    /* --- globe --- */
    (() => {
      const canvas = $('#net-globe');
      if (!canvas || !world) return;
      const land = [];
      world.rows.forEach((row, r) => {
        const lat = world.latTop - r * world.step;
        const skip = Math.max(1, Math.round(1 / Math.max(0.2, Math.cos(lat * D2R)))); // equal-area thinning toward the poles
        for (let c = 0; c < row.length; c++) if (row[c] === '1' && c % skip === 0) land.push(toVec(lat, world.lon0 + c * world.step + world.step / 2));
      });
      const grat = [];
      for (let lat = -60; lat <= 60; lat += 30) grat.push(Array.from({ length: 121 }, (_, i) => toVec(lat, -180 + i * 3)));
      for (let lon = -180; lon < 180; lon += 30) grat.push(Array.from({ length: 61 }, (_, i) => toVec(-90 + i * 3, lon)));
      const home = toVec(GEO[HOME].lat, GEO[HOME].lon);
      const partners = inst.filter((u) => u.name !== HOME).map((u) => ({ u, v: toVec(GEO[u.name].lat, GEO[u.name].lon) }));
      partners.forEach((p) => {
        const dot = clamp(home[0] * p.v[0] + home[1] * p.v[1] + home[2] * p.v[2], -1, 1);
        p.ang = Math.acos(dot);
        p.path = Array.from({ length: 64 }, (_, i) => {
          const t = i / 63;
          if (p.ang < 1e-6) return { v: home, h: 0 };
          const a = Math.sin((1 - t) * p.ang) / Math.sin(p.ang), b = Math.sin(t * p.ang) / Math.sin(p.ang);
          return { v: [a * home[0] + b * p.v[0], a * home[1] + b * p.v[1], a * home[2] + b * p.v[2]], h: Math.sin(Math.PI * t) * 0.32 * Math.min(1, p.ang / 1.6) };
        });
      });
      let lam = 80, phi = 28, tLam = null, tPhi = null, last = performance.now(), introStart = null, idleUntil = 0, drag = null, hover = null;
      function project(v, h = 0) {
        const L = lam * D2R, P = phi * D2R;
        const x1 = v[0] * Math.cos(L) + v[1] * Math.sin(L), y1 = -v[0] * Math.sin(L) + v[1] * Math.cos(L), z1 = v[2];
        const X = y1, Y = Math.cos(P) * z1 - Math.sin(P) * x1, Z = Math.sin(P) * z1 + Math.cos(P) * x1;
        const s = 1 + h;
        return { x: X * s, y: Y * s, z: Z, vis: Z > 0 || Math.hypot(X, Y) * s > 1 };
      }
      function geom() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        return { w, h, cx: w / 2, cy: h / 2 + 6, R: Math.min(w, h) * 0.36 };
      }
      function focusOn(name) {
        const p = partners.find((q) => q.u.name === name);
        const v = p ? p.path[Math.round(p.path.length / 2)].v : home;
        const lat = Math.asin(clamp(v[2] / Math.hypot(...v), -1, 1)) / D2R, lon = Math.atan2(v[1], v[0]) / D2R;
        tLam = lam + ((((lon - lam) % 360) + 540) % 360) - 180;
        tPhi = clamp(lat, -50, 60);
        idleUntil = performance.now() + 7000;
      }
      listeners.push((name, focus) => { if (focus) focusOn(name); });

      function draw(t) {
        const G = geom();
        if (!G.w) return;
        const dt = Math.min(0.05, (t - last) / 1000 || 0);
        last = t;
        if (tLam !== null) {
          lam += (tLam - lam) * Math.min(1, dt * 3.2); phi += (tPhi - phi) * Math.min(1, dt * 3.2);
          if (Math.abs(tLam - lam) < 0.05 && Math.abs(tPhi - phi) < 0.05) tLam = tPhi = null;
        } else if (!drag && !reduceMotion && t > idleUntil) lam += dt * 5;
        const ctx = fitCanvas(canvas, G.w, G.h);
        ctx.clearRect(0, 0, G.w, G.h);
        const { cx, cy, R } = G;
        const S = (p) => [cx + p.x * R, cy - p.y * R];

        // atmosphere + sphere
        const atm = ctx.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.25);
        atm.addColorStop(0, 'rgba(138,174,255,0.35)'); atm.addColorStop(1, 'rgba(138,174,255,0)');
        ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 7); ctx.fill();
        const sph = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
        sph.addColorStop(0, '#16224a'); sph.addColorStop(1, '#070c1c');
        ctx.fillStyle = sph; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(138,174,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();

        // graticule
        ctx.strokeStyle = 'rgba(138,174,255,0.08)'; ctx.lineWidth = 0.7;
        grat.forEach((line) => {
          ctx.beginPath(); let pen = false;
          line.forEach((v) => { const p = project(v); if (p.z > 0) { const [x, y] = S(p); pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; } else pen = false; });
          ctx.stroke();
        });
        // land dots
        for (const v of land) {
          const p = project(v);
          if (p.z <= 0) continue;
          const [x, y] = S(p);
          ctx.fillStyle = `rgba(170,190,235,${0.18 + p.z * 0.5})`;
          const r = 0.7 + p.z * 0.9;
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
        // arcs
        const intro = reduceMotion ? 1 : introStart === null ? 0 : clamp((t - introStart) / 2400, 0, 1);
        partners.forEach((p, i) => {
          if (p.ang < 0.03) return;
          const on = p.u.name === selected || p.u.name === hover;
          const grow = clamp(intro * 1.7 - i * 0.08, 0, 1);
          if (grow <= 0) return;
          const n = Math.max(2, Math.round(grow * (p.path.length - 1)));
          for (let k = 0; k < n; k++) {
            const a = project(p.path[k].v, p.path[k].h), b = project(p.path[k + 1].v, p.path[k + 1].h);
            if (!a.vis || !b.vis) continue;
            const tt = k / (p.path.length - 1);
            ctx.strokeStyle = on ? `rgba(${Math.round(232 + 23 * tt)},${Math.round(180 + 75 * tt)},${Math.round(100 + 155 * tt)},0.95)` : `rgba(232,180,100,${0.22 + 0.25 * (1 - tt)})`;
            ctx.lineWidth = on ? 2.2 : 1 + Math.sqrt(p.u.papers) * 0.35;
            const [x1, y1] = S(a), [x2, y2] = S(b);
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          }
          if (grow >= 1 && !reduceMotion) {
            const ph = (t / 2600 + i * 0.19) % 1;
            for (let s = 0; s < 5; s++) {
              const tt = ph - s * 0.02;
              if (tt < 0) continue;
              const idx = tt * (p.path.length - 1), k = Math.floor(idx), f = idx - k;
              const A = p.path[k], B = p.path[Math.min(k + 1, p.path.length - 1)];
              const v = [A.v[0] + (B.v[0] - A.v[0]) * f, A.v[1] + (B.v[1] - A.v[1]) * f, A.v[2] + (B.v[2] - A.v[2]) * f];
              const pr = project(v, A.h + (B.h - A.h) * f);
              if (!pr.vis) continue;
              const [x, y] = S(pr);
              ctx.fillStyle = on ? `rgba(255,240,210,${0.95 - s * 0.17})` : `rgba(232,180,100,${0.7 - s * 0.13})`;
              ctx.beginPath(); ctx.arc(x, y, (on ? 2.8 : 2) - s * 0.25, 0, 7); ctx.fill();
            }
          }
        });
        // partner markers
        partners.forEach((p) => {
          const pr = project(p.v);
          if (pr.z <= 0) return;
          const [x, y] = S(pr), on = p.u.name === selected || p.u.name === hover, r = 2.4 + Math.sqrt(p.u.papers) * 1.1;
          p.screen = [x, y];
          if (on) { ctx.strokeStyle = 'rgba(232,180,100,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7); ctx.stroke(); }
          ctx.fillStyle = on ? COL.gold : COL.blue; ctx.shadowColor = on ? 'rgba(232,180,100,1)' : 'rgba(138,174,255,0.9)'; ctx.shadowBlur = on ? 14 : 8;
          ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
        });
        partners.forEach((p) => { if (project(p.v).z <= 0) p.screen = null; });
        // home
        const hp = project(home);
        if (hp.z > 0) {
          const [x, y] = S(hp), pulse = reduceMotion ? 0.5 : (t / 1800) % 1;
          for (const k of [0, 0.5]) {
            const q = (pulse + k) % 1;
            ctx.strokeStyle = `rgba(232,180,100,${0.75 * (1 - q)})`; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(x, y, 5 + q * 24, 0, 7); ctx.stroke();
          }
          ctx.fillStyle = COL.gold; ctx.shadowColor = 'rgba(232,180,100,1)'; ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
          ctx.font = '600 11px Inter, sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
          ctx.fillText('Yongin · home lab', x + 12, y + 4);
        }
        // selected label
        const sel = partners.find((p) => p.u.name === (hover || selected));
        if (sel && sel.screen && sel.ang >= 0.03) {
          const [x, y] = sel.screen, g = GEO[sel.u.name];
          const text = g.short, sub = `${g.city} · ${sel.u.papers} work${sel.u.papers > 1 ? 's' : ''}`;
          ctx.font = '600 12px Inter, sans-serif';
          const w1 = ctx.measureText(text).width;
          ctx.font = '10px "JetBrains Mono", monospace';
          const bw = Math.max(w1, ctx.measureText(sub).width) + 20, right = x > G.w * 0.62, bx = right ? x - bw - 14 : x + 14, by = y - 20;
          ctx.fillStyle = 'rgba(7,12,24,0.9)'; ctx.strokeStyle = 'rgba(232,180,100,0.55)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, 40, 8) : ctx.rect(bx, by, bw, 40); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '600 12px Inter, sans-serif'; ctx.fillText(text, bx + 10, by + 17);
          ctx.fillStyle = COL.gold; ctx.font = '10px "JetBrains Mono", monospace'; ctx.fillText(sub, bx + 10, by + 31);
        }
      }

      const hit = (e) => {
        const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        let best = null, bd = 16;
        partners.forEach((p) => { if (p.screen) { const d = Math.hypot(p.screen[0] - x, p.screen[1] - y); if (d < bd) { bd = d; best = p.u.name; } } });
        return best;
      };
      canvas.addEventListener('pointerdown', (e) => {
        const h = hit(e);
        if (h) { select(h, true); return; }
        drag = { x: e.clientX, y: e.clientY, lam, phi };
        canvas.setPointerCapture(e.pointerId);
        tLam = tPhi = null;
      });
      canvas.addEventListener('pointermove', (e) => {
        if (drag) {
          lam = drag.lam - (e.clientX - drag.x) * 0.35;
          phi = clamp(drag.phi + (e.clientY - drag.y) * 0.3, -60, 70);
          idleUntil = performance.now() + 5000;
          if (reduceMotion) draw(performance.now());
          return;
        }
        if (e.pointerType !== 'mouse') return;
        const h = hit(e);
        hover = h;
        canvas.style.cursor = h ? 'pointer' : '';
      });
      const end = () => (drag = null);
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
      canvas.addEventListener('pointerleave', () => (hover = null));
      new IntersectionObserver(([en]) => { if (en.isIntersecting && introStart === null) introStart = performance.now(); }, { threshold: 0.3 }).observe(canvas);
      listeners.push(() => reduceMotion && draw(performance.now()));
      visibleLoop(canvas, draw);
      new ResizeObserver(() => draw(performance.now())).observe(canvas);
    })();

    /* --- radial co-author graph --- */
    (() => {
      const svg = $('#network-svg');
      const NS = 'http://www.w3.org/2000/svg';
      const el = (tag, attrs = {}, parent = svg) => {
        const n = document.createElementNS(NS, tag);
        Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
        parent.appendChild(n);
        return n;
      };
      const order = ['South Korea', 'New Zealand', 'United States', 'Spain', 'Denmark', 'Sweden'];
      const ring = [...inst].sort((a, b) => order.indexOf(a.country) - order.indexOf(b.country) || b.papers - a.papers);
      const R_INST = 235, R_AUTH = 140;
      const gRing = el('g'), gEdges = el('g'), gNodes = el('g');
      el('circle', { class: 'ring', r: R_INST, cx: 0, cy: 0 }, gRing);
      el('circle', { class: 'ring', r: R_AUTH, cx: 0, cy: 0 }, gRing);
      const nodes = new Map();
      ring.forEach((u, i) => {
        const ang = -Math.PI / 2 + (i / ring.length) * Math.PI * 2;
        const x = Math.cos(ang) * R_INST, y = Math.sin(ang) * R_INST, r = 5 + Math.sqrt(u.papers) * 2.6;
        const g = el('g', { class: 'node inst', tabindex: 0, role: 'button', 'aria-label': `${u.name}, ${u.country}` }, gNodes);
        el('circle', { cx: x, cy: y, r, fill: COUNTRY_COLOR[u.country] || '#ccc' }, g);
        const right = Math.cos(ang) >= -0.01;
        el('text', { x: x + (right ? r + 7 : -(r + 7)), y: y + 4, 'text-anchor': right ? 'start' : 'end' }, g).textContent = GEO[u.name].short;
        nodes.set(u.name, { ang, x, y, g, edges: [], authors: [] });
        g.addEventListener('mouseenter', () => select(u.name));
        g.addEventListener('focus', () => select(u.name));
        g.addEventListener('click', () => select(u.name));
      });
      const center = el('g', { class: 'node center' }, gNodes);
      el('circle', { cx: 0, cy: 0, r: 34, fill: '#1f3f99' }, center);
      el('circle', { cx: 0, cy: 0, r: 44, fill: 'none', stroke: 'rgba(232,180,100,.45)' }, center);
      el('text', { x: 0, y: 5, 'text-anchor': 'middle' }, center).textContent = 'M. F. Baqir';
      const grouped = new Map();
      data.byAuthor.forEach((a) => { if (!grouped.has(a.university)) grouped.set(a.university, []); grouped.get(a.university).push(a); });
      grouped.forEach((authors, uni) => {
        const node = nodes.get(uni);
        if (!node) return;
        authors.forEach((a, k) => {
          const ang = node.ang + (k - (authors.length - 1) / 2) * 0.085;
          const x = Math.cos(ang) * R_AUTH, y = Math.sin(ang) * R_AUTH;
          const e1 = el('line', { class: 'edge edge-a', x1: 0, y1: 0, x2: x, y2: y }, gEdges);
          const e2 = el('path', { class: 'edge', d: `M${x},${y} Q${Math.cos(ang) * (R_AUTH + 50)},${Math.sin(ang) * (R_AUTH + 50)} ${node.x},${node.y}` }, gEdges);
          const g = el('g', { class: 'node author' }, gNodes);
          el('circle', { cx: x, cy: y, r: 2.6 + Math.sqrt(a.papers) * 1.1 }, g);
          el('title', {}, g).textContent = `${a.name} · ${a.papers} shared work${a.papers > 1 ? 's' : ''}`;
          node.edges.push(e1, e2);
          node.authors.push(g);
        });
      });
      svg.appendChild(gNodes);
      listeners.push((name) => {
        const n = nodes.get(name);
        svg.classList.add('focus');
        $$('.on', svg).forEach((x) => x.classList.remove('on'));
        if (!n) return;
        n.g.classList.add('on'); center.classList.add('on');
        n.edges.forEach((e) => e.classList.add('on'));
        n.authors.forEach((g) => g.classList.add('on'));
      });
    })();

    select(selected);
  });

  /* =========================================================
     7. News: featured latest item + filterable timeline
     ========================================================= */
  const fmtDate = (d) => { const [y, m] = String(d).split('-'); return m ? `${MONTHS[+m - 1]} ${y}` : y; };
  const TONE = { Publication: 'var(--accent)', Conference: '#6d5bd0', Award: 'var(--accent-2)', 'Research visit': '#2f9e8f', Milestone: '#d0563b' };
  getJSON('data/news.json').then((items) => {
    if (!items) return;
    const listEl = $('#news-list'), more = $('#news-more'), filters = $('#news-filters');
    const types = ['All', ...new Set(items.map((n) => n.type))];
    let type = 'All', expanded = false;
    filters.innerHTML = types.map((t) => `<button type="button" role="tab" data-ntype="${esc(t)}" aria-selected="${t === 'All'}">${esc(t)}</button>`).join('');
    const itemHTML = (n) => `<li class="nl" style="--tone:${TONE[n.type] || 'var(--accent)'}">
      <span class="nl-date mono">${String(n.date).length > 4 ? esc(fmtDate(n.date).slice(0, 3)) : ''}</span>
      <div><p class="nl-type mono">${esc(n.type)}</p>
      <h3>${n.link ? `<a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)} ↗</a>` : esc(n.title)}</h3>
      <p>${esc(n.summary)}</p></div>
    </li>`;
    function render() {
      const pool = items.filter((n) => type === 'All' || n.type === type);
      const LIMIT = 8, shown = expanded ? pool : pool.slice(0, LIMIT);
      let html = '', year = '';
      shown.forEach((n) => { const y = String(n.date).slice(0, 4); if (y !== year) { year = y; html += `<li class="nl-year" aria-hidden="true">${y}</li>`; } html += itemHTML(n); });
      listEl.innerHTML = html;
      more.hidden = expanded || pool.length <= LIMIT;
    }
    filters.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ntype]');
      if (!b) return;
      type = b.dataset.ntype;
      $$('[data-ntype]', filters).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      render();
    });
    more.addEventListener('click', () => { expanded = true; render(); });
    render();
  });
})();

/* floating contact button: visible from the first screen, hidden once the contact section is on screen */
(() => {
  const fab = document.querySelector('.fab-contact'), contact = document.querySelector('#contact');
  if (!fab || !contact) return;
  let atContact = false, scrollingDown = false, lastY = window.scrollY;
  const small = matchMedia('(max-width: 760px)');
  // on phones it would sit on top of the text, so it hides while the reader scrolls down and returns on the way up
  const sync = () => fab.classList.toggle('show', !atContact && !(small.matches && scrollingDown));
  setTimeout(sync, 600);
  new IntersectionObserver(([e]) => { atContact = e.isIntersecting; sync(); }, { threshold: 0.15 }).observe(contact);
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (Math.abs(y - lastY) < 8) return;
    const down = y > lastY && y > 200;
    lastY = y;
    if (down !== scrollingDown) { scrollingDown = down; sync(); }
  }, { passive: true });
})();

/* public visit count from GoatCounter (shown only once the counter is enabled and has data) */
(() => {
  const box = document.getElementById('visits'), out = document.getElementById('visits-n');
  if (!box || !out || !/^https?:$/.test(location.protocol) || /^(localhost|127\.)/.test(location.hostname)) return;
  fetch('https://faizanbaqir.goatcounter.com/counter/TOTAL.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d && d.count) { out.textContent = String(d.count).trim(); box.hidden = false; } })
    .catch(() => {});
})();

/* live demos: one stage, four tabs (also opened from the research cards and #xp-… links) */
(() => {
  const tabs = [...document.querySelectorAll('.demo-tabs [role="tab"]')];
  if (!tabs.length) return;
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  function show(i, focus) {
    tabs.forEach((t, j) => {
      const on = i === j;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels[j].hidden = !on;
      if (on) panels[j].classList.add('in');
    });
    if (focus) tabs[i].focus();
  }
  const byName = (name) => tabs.findIndex((t) => t.dataset.demo === name);
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(i));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (k) { e.preventDefault(); show((i + k + tabs.length) % tabs.length, true); }
      if (e.key === 'Home') { e.preventDefault(); show(0, true); }
      if (e.key === 'End') { e.preventDefault(); show(tabs.length - 1, true); }
    });
  });
  // links elsewhere on the page that point to a demo
  document.querySelectorAll('a[data-demo]').forEach((a) => a.addEventListener('click', (e) => {
    const i = byName(a.dataset.demo);
    if (i < 0) return;
    e.preventDefault();
    show(i);
    document.getElementById('demos').scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + panels[i].id);
  }));
  // deep links such as #xp-cms
  const fromHash = () => {
    const i = panels.findIndex((p) => '#' + p.id === location.hash);
    if (i >= 0) { show(i); requestAnimationFrame(() => document.getElementById('demos').scrollIntoView({ block: 'start' })); }
  };
  window.addEventListener('hashchange', fromHash);
  fromHash();

  // previous / next pager under the stage, plus swipe on touch screens
  const cur = () => tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  const name = (i) => tabs[(i + tabs.length) % tabs.length].querySelector('span').firstChild.textContent.trim();
  const pager = document.querySelector('.demo-pager');
  const syncPager = () => {
    if (!pager) return;
    const i = cur();
    pager.querySelector('.dp-prev .dp-name').textContent = name(i - 1);
    pager.querySelector('.dp-next .dp-name').textContent = name(i + 1);
    pager.querySelectorAll('.dp-dots i').forEach((d, j) => d.classList.toggle('on', j === i));
  };
  const go = (step) => {
    const i = (cur() + step + tabs.length) % tabs.length;
    show(i);
    panels[i].classList.remove('slide-l', 'slide-r');
    void panels[i].offsetWidth; // restart the entry animation
    panels[i].classList.add(step > 0 ? 'slide-l' : 'slide-r');
    const head = document.querySelector('.demo-tabs');
    if (head.getBoundingClientRect().top < 0) head.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  tabs.forEach((t) => t.addEventListener('click', syncPager));
  window.addEventListener('hashchange', syncPager);
  pager?.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => { go(+b.dataset.step); syncPager(); }));
  syncPager();
  // swipe: only on non-interactive parts, so sliders, canvases and plots keep their own gestures
  const NO_SWIPE = 'input, select, textarea, button, a, canvas, svg, [role="slider"], .seg';
  let sx = 0, sy = 0, ok = false;
  panels.forEach((p) => {
    p.addEventListener('touchstart', (e) => {
      ok = e.touches.length === 1 && !e.target.closest(NO_SWIPE);
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    }, { passive: true });
    p.addEventListener('touchend', (e) => {
      if (!ok) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) { go(dx < 0 ? 1 : -1); syncPager(); }
    }, { passive: true });
  });
})();

/* back to top: the header is sticky, so scroll the window itself rather than to an element */
document.querySelectorAll('a[href="#top"]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}));

/* floating profile rail: hidden while the contact card (which lists the same profiles) is on screen */
(() => {
  const rail = document.querySelector('.profile-rail'), contact = document.querySelector('#contact');
  if (!rail || !contact) return;
  new IntersectionObserver(([e]) => rail.classList.toggle('away', e.isIntersecting), { threshold: 0.15 }).observe(contact);
})();
