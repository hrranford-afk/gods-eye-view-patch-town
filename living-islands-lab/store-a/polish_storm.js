/* polish_storm.js: the storm's look (&polish=1 only; islands_look.html loads this file only then, and polish.js hands it the page's handles).
   It reads the storm's own timeline (__storm.state(): phase, ts, build) and changes only how the picture is drawn while that timeline runs:
   (1) the wave height on the GPU: x1 outside the storm, easing down to x.5 in the hush before it, up to x1.5 at the peak and back to x1 as it passes. Only the wave sea's own shader uniforms
       (uW amplitude, uWHs) are scaled after the page has written them for the frame; the CPU twin the boat, crates and timber read (wvH, WVS.W) is never touched, so the boat's physics is unchanged.
   (2) lightning in the post pass: a brief exposure lift on a seeded schedule. A flash is one smooth pulse under 150 ms (a fast rise, a quick fall; no flicker, no strobing), consecutive flashes are
       more than 5 s apart (so any 10 s window holds at most 2), and they only come in the heavy part of the storm. With prefers-reduced-motion the flashes are skipped altogether.
   (3) a darker, cooler grade: a little less exposure, less warmth and less saturation, in proportion to the storm.
   Nothing else about the storm or its haul changes (no state is written, no handle is replaced). Tiers: no geometry is added, so it costs the same at every tier. Off the storm timeline it does nothing at all. */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sm01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const hash = (k, s) => { let h = Math.imul(k | 0, 374761393) + Math.imul(s | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  /* ---------- the pure rules (ts = the storm's own seconds, B = its build-up length; storm.js: build, then 60 s of storm, then 70 s of showers) ---------- */
  const T = { storm: 60, showers: 70, hush: .2, peakAt: 30, flashFrom: .7, flashMs: 110, gapMin: 5.2, gapSpan: 7, expo: .9, dark: { expo: .2, warm: .8, sat: .22 }, wave: { lo: .5, hi: 1.5 } };
  const endOf = B => B + T.storm + T.showers;
  /* the wave height factor: 1 off the timeline, down to .5 in the hush, up to 1.5 at the surge, held through the storm, back to 1 over the showers. Continuous everywhere. */
  function waveK(ts, B) {
    if (!(B > 0) || ts <= 0 || ts >= endOf(B)) return 1;
    const a = T.hush * B, pk = B + T.peakAt, hold = B + T.storm, W = T.wave;
    if (ts < a) return 1 + (W.lo - 1) * sm01(ts / a);
    if (ts < pk) return W.lo + (W.hi - W.lo) * sm01((ts - a) / (pk - a));
    if (ts < hold) return W.hi;
    return W.hi + (1 - W.hi) * sm01((ts - hold) / (endOf(B) - hold));
  }
  /* how stormy the picture is, 0..1: rises through the build-up, full through the storm, gone by the end of the showers */
  function stormK(ts, B) {
    if (!(B > 0) || ts <= 0 || ts >= endOf(B)) return 0;
    const hold = B + T.storm; if (ts < .25 * B) return 0; if (ts < B) return sm01((ts - .25 * B) / (.75 * B)); if (ts < hold) return 1; return 1 - sm01((ts - hold) / (endOf(B) - hold));
  }
  /* lightning is in the heavy part only: from 70 percent of the build-up to the end of the storm proper (not the showers) */
  const lightningOn = (ts, B) => B > 0 && ts >= T.flashFrom * B && ts < B + T.storm;
  /* the seeded schedule in "active seconds" (real time spent with lightningOn): the n-th flash starts at flashAt(seed, n). Gaps are gapMin .. gapMin + gapSpan, never under 5.2 s,
     so two flashes are always more than 5 s apart and a 10 s window holds at most two. The first flash is 2 to 6 s in. */
  function flashAt(seed, n) { let t = 2 + hash(seed, 11) * 4; for (let i = 1; i <= n; i++) t += T.gapMin + hash(seed + i * 7, 13) * T.gapSpan; return t; }
  const flashPeak = (seed, n) => .55 + .45 * hash(seed + n * 3, 17);
  /* the exposure pulse of one flash, u = seconds since it began: a rise in 18 ms, a fall to nothing by flashMs. Smooth, one hump, no second pulse. Returns 0..1. */
  function pulse(u) { const D = T.flashMs / 1000, R = .018; if (u <= 0 || u >= D) return 0; return u < R ? sm01(u / R) : 1 - sm01((u - R) / (D - R)); }
  /* the flash level (0..1) at active time t for a seed */
  function flashLevel(seed, t) {
    if (t < 0) return 0; let n = 0; while (flashAt(seed, n + 1) <= t) n++;   /* n: the latest flash that has begun (or 0, the first) */
    return flashPeak(seed, n) * pulse(t - flashAt(seed, n));
  }
  /* the grade change for storm k 0..1 and flash level f (0..1): exposure factor, warm factor, saturation delta */
  const grade = (k, f) => ({ expo: (1 - T.dark.expo * k) * (1 + T.expo * f), warm: 1 - T.dark.warm * k, sat: -T.dark.sat * k });
  const CORE = { T, waveK, stormK, lightningOn, flashAt, flashPeak, pulse, flashLevel, grade, endOf };
  root.LI_POLISH_STORM_CORE = CORE;
  if (typeof location === 'undefined' || typeof document === 'undefined') return;   /* node: only the pure rules */

  /* ---------- the page part ---------- */
  const Q = new URLSearchParams(location.search);
  if (Q.get('polish') !== '1') return;
  const S = { E: null, water: null, st: null, polled: -9, ts: 0, B: 0, phase: 'none', k: 0, wk: 1, active: 0, flash: 0, flashes: 0, skipped: 0, lastFlashN: -1, expoWrote: null, expoBase: 1, last: 0, reduced: false, redAt: -9, err: [], seed: 0, base: null, applied: 0, polPrev: null, frozen: null };
  const now = () => performance.now() / 1000;
  const reducedNow = t => { if (t - S.redAt > 1) { S.redAt = t; try { S.reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { S.reduced = false; } } return S.reduced; };
  function findWater() { let w = null; (S.E.sceneNow ? S.E.sceneNow() : S.E.scene).traverse(o => { if (!w && o.material && o.material.uniforms && o.material.uniforms.uW && o.material.uniforms.uWHs && o.geometry && !o.isPoints) w = o; }); return w; }
  const api = {
    attach: function (E) { S.E = E; S.water = null; S.expoWrote = null; S.last = 0; try { S.seed = (root.__li && root.__li.seed | 0) || 1; } catch (e) { S.seed = 1; } },
    tick: function (on) {
      try {
        const E = S.E; if (!E) return; const t = now(), dt = S.last ? Math.min(.25, t - S.last) : 0; S.last = t;
        let on2 = on !== false; const st = root.__storm && root.__storm.state && (t - S.polled > .1) ? (S.polled = t, root.__storm.state()) : null;
        if (st) { S.phase = st.phase; S.B = st.build || 0; S.ts = st.ts || 0; S.pt = t; } else if (S.pt !== undefined && S.phase === 'run') { S.ts += dt; }   /* between polls the clock runs on locally */
        const live = on2 && S.phase === 'run' && S.B > 0;
        S.k = live ? stormK(S.ts, S.B) : 0; S.wk = live ? waveK(S.ts, S.B) : 1;
        /* lightning: active seconds only count while the heavy part runs; reduced motion skips every flash (the schedule still advances, so turning it off later does not burst) */
        let f = 0;
        if (live && lightningOn(S.ts, S.B)) {
          if (S.frozen !== null) S.active = S.frozen; else S.active += dt; const lv = flashLevel(S.seed, S.active);
          let n = 0; while (flashAt(S.seed, n + 1) <= S.active) n++;
          if (n !== S.lastFlashN && S.active >= flashAt(S.seed, n)) { S.lastFlashN = n; if (reducedNow(t)) S.skipped++; else S.flashes++; }
          f = reducedNow(t) ? 0 : lv;
        } else if (!live) { S.active = 0; S.lastFlashN = -1; }
        S.flash = f;
        /* (1) the wave uniforms, after the page's wvUpdate wrote them for this frame; the page rewrites them whole every frame, so this never accumulates */
        if (S.wk !== 1) {
          if (!S.water || !S.water.parent) S.water = findWater();
          const u = S.water && S.water.material.uniforms; if (u) { u.uW.value.forEach(v => { v.w *= S.wk; }); u.uWHs.value *= S.wk; S.applied++; }
        }
      } catch (e) { S.err.push(e.message); if (S.err.length > 20) S.err.shift(); }
    },
    /* called by polish.js after it set the grade uniforms for the frame (only while the cinematic look is on) */
    grade: function (u, on) {
      try {
        if (S.expoWrote !== null && u.uExp.value !== S.expoWrote) S.expoBase = u.uExp.value;   /* the page wrote a new exposure: that is the base */
        else if (S.expoWrote === null) S.expoBase = u.uExp.value;
        if (!on || (S.k <= 0 && S.flash <= 0)) { if (S.expoWrote !== null) { u.uExp.value = S.expoBase; S.expoWrote = null; } return; }
        const g = grade(S.k, S.flash); u.uExp.value = S.expoBase * g.expo; S.expoWrote = u.uExp.value;
        if (u.uPol && u.uPol.value.w > 0) { u.uPol.value.x *= g.warm; u.uPol.value.z = Math.max(-.6, u.uPol.value.z + g.sat); }
      } catch (e) { S.err.push(e.message); }
    },
    /* for the tests: the first wave's amplitude as the GPU has it and as the CPU twin (the boat's physics) has it, and the water's own height-scale uniform */
    waveCheck: function () { const E = S.E; if (!S.water || !S.water.parent) S.water = findWater(); const u = S.water && S.water.material.uniforms, P = root.__li && root.__li.sea && root.__li.sea.params && root.__li.sea.params(); return { gpu: u ? u.uW.value.map(v => v.w) : null, cpu: P && P.waves ? P.waves.map(w => w.A) : null, k: S.wk }; },
    /* tests only: hold the lightning clock at t active seconds (null lets it run) so a 110 ms flash can be looked at on a slow renderer */
    freeze: t => { S.frozen = t === null ? null : +t; },
    stats: () => ({ k: S.k, waveK: S.wk, flash: S.flash, flashes: S.flashes, skipped: S.skipped, reduced: S.reduced, phase: S.phase, ts: S.ts, build: S.B, active: S.active, applied: S.applied, seed: S.seed, err: S.err.slice() }),
    state: () => ({ phase: S.phase, k: S.k, wk: S.wk, err: S.err.slice() })
  };
  root.LI_POLISH_STORM = api;
})(typeof window !== 'undefined' ? window : globalThis);
