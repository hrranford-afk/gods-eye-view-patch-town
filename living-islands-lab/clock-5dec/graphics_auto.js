/* graphics_auto.js: the pure decision logic of the Gift's "Auto" graphics setting (&gfx=1).
   No DOM, no wall clock, no Math.random: the caller passes the time `t` (seconds, any origin that only moves forward) with every call and gets decisions back.
   It does not touch the page; graphics_menu.js feeds it frame times and applies what it returns (through the page's own setQuality).

   Rules (the owner's brief as corrected by the coordinator; the numbers are the defaults below):
   - Auto starts at High.
   - The display's own refresh interval is learned first (setRefresh(ms) from an idle measurement, and the lowest stable interval seen: the lowest median of 60 consecutive frames).
     A fixed "median under 14 ms" can never be true on a 60 Hz screen, so every UP test is relative to that refresh.
   - Up: only High to Ultra, only where ultra is allowed (ctx.ultraOk) and the device class allows an automatic climb (ctx.upOk, default true), and never after a step down in this session.
     For 8 s the median frame time must stay within 5 percent of the refresh (the game hits every refresh), the 95th percentile within 25 percent of it, and so must every 2 s slice.
   - Down: Ultra to High, or High to Low, when the 95th percentile stays over 33 ms, or over 2 x refresh, for 5 s.
   - At most one change per 30 s (a change made by the player counts too). Samples in the first 2 s after a change are ignored (the page rebuilds on a switch).
   - Hysteresis: a step down is remembered for the session (`demoted`): Auto never steps up again until the player picks Auto again. Auto never steps up from Low.
   - Never changes while the player is busy (holding a build action, or a boat berth manoeuvre; the caller says so with `busy`).
   - A manual choice turns Auto off for good (until the player picks Auto again).
   A frame of 1000 ms or more (a hidden tab) is not a sample. */
(function (root) {
  'use strict';
  const ORDER = ['low', 'high', 'ultra'];
  const DEF = { startTier: 'high', refreshMs: 1000 / 60, upMedianTol: .05, upP95Tol: .25, upSec: 8, upSliceSec: 2, downP95Ms: 33, downP95Refresh: 2, downSec: 5, minGapSec: 30, settleSec: 2, maxSampleMs: 1000, minSamples: 10, coverSlackSec: .1, learnN: 60 };
  const median = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
  const pctl = (a, q) => { const s = a.slice().sort((x, y) => x - y); if (!s.length) return 0; return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))]; };
  function create(opt) {
    const C = Object.assign({}, DEF, opt || {});
    const S = { mode: 'auto', tier: C.startTier, lastChange: -Infinity, demoted: false, samples: [], recent: [], refresh: C.refreshMs, changes: [], reason: 'start' };
    const keep = Math.max(C.upSec, C.downSec) + 1;
    const setRefresh = ms => { if (ms >= 5 && ms <= 40) S.refresh = ms; };
    function reset(t) { S.samples = []; S.lastChange = t; }
    function sample(t, ms) {
      if (!(ms > 0) || ms >= C.maxSampleMs) return;
      S.recent.push(ms); if (S.recent.length > C.learnN) S.recent.shift();
      if (S.recent.length === C.learnN) { const m = median(S.recent); if (m >= 5 && m < S.refresh * .98) S.refresh = m; }   /* the lowest stable interval seen */
      if (t < S.lastChange + C.settleSec) return;
      S.samples.push({ t, ms });
      while (S.samples.length && S.samples[0].t < t - keep) S.samples.shift();
    }
    function window_(t, sec) {   /* samples of the last `sec` seconds, or null when they do not cover the span */
      const w = S.samples.filter(s => s.t >= t - sec);
      if (w.length < C.minSamples) return null;
      if (w[0].t > t - sec + C.coverSlackSec) return null;
      return w;
    }
    function move(t, tier, why) { S.changes.push({ t, from: S.tier, to: tier, why }); S.tier = tier; S.reason = why; reset(t); }
    const fits = (ms, R) => median(ms) <= R * (1 + C.upMedianTol) && pctl(ms, .95) <= R * (1 + C.upP95Tol);
    function decide(t, ctx) {
      ctx = ctx || {};
      if (S.mode !== 'auto') return { tier: null, reason: 'manual' };
      if (ctx.busy) return { tier: null, reason: 'busy' };
      if (t - S.lastChange < C.minGapSec) return { tier: null, reason: 'gap' };
      const i = ORDER.indexOf(S.tier), R = S.refresh;
      const wd = window_(t, C.downSec);
      if (wd && i > 0) {
        const p95 = pctl(wd.map(s => s.ms), .95);
        if (p95 > C.downP95Ms || p95 > C.downP95Refresh * R) { const to = ORDER[i - 1]; S.demoted = true; move(t, to, 'p95 ' + p95.toFixed(0) + ' ms over the limit for ' + C.downSec + ' s'); return { tier: to, reason: S.reason }; }
      }
      if (S.tier === 'high' && ctx.ultraOk && ctx.upOk !== false && !S.demoted) {
        const wu = window_(t, C.upSec);
        if (wu && fits(wu.map(s => s.ms), R)) {
          let calm = true;
          for (let a = t - C.upSec; a < t - 1e-9 && calm; a += C.upSliceSec) { const sl = wu.filter(s => s.t >= a && s.t < a + C.upSliceSec); if (sl.length && !fits(sl.map(s => s.ms), R)) calm = false; }
          if (calm) { move(t, 'ultra', 'every refresh hit (' + R.toFixed(1) + ' ms) for ' + C.upSec + ' s'); return { tier: 'ultra', reason: S.reason }; }
        }
      }
      return { tier: null, reason: 'steady' };
    }
    /* the player chose: a tier turns Auto off, 'auto' turns it on again at the start tier (and forgets the demotion) */
    function choose(t, what) {
      if (what === 'auto') { S.mode = 'auto'; S.demoted = false; S.changes.push({ t, from: S.tier, to: C.startTier, why: 'player chose Auto' }); S.tier = C.startTier; S.reason = 'player chose Auto'; reset(t); return { tier: C.startTier, mode: 'auto' }; }
      if (ORDER.indexOf(what) < 0) return { tier: S.tier, mode: S.mode };
      S.mode = 'manual'; S.changes.push({ t, from: S.tier, to: what, why: 'player chose ' + what }); S.tier = what; S.reason = 'player chose ' + what; reset(t); return { tier: what, mode: 'manual' };
    }
    /* the page ended on another tier than asked (ultra refused): keep the record true without counting a decision */
    function note(t, tier) { if (ORDER.indexOf(tier) >= 0 && tier !== S.tier) { S.tier = tier; if (S.mode === 'auto' && tier === 'high') S.demoted = true; reset(t); } }
    function stats(t, sec) { const w = S.samples.filter(s => s.t >= t - (sec || C.downSec)).map(s => s.ms); return { n: w.length, median: median(w), p95: pctl(w, .95) }; }
    return { sample, decide, choose, note, setRefresh, stats, refresh: () => S.refresh, state: () => ({ mode: S.mode, tier: S.tier, demoted: S.demoted, ceiling: S.demoted ? S.tier : 'ultra', refresh: S.refresh, lastChange: S.lastChange, reason: S.reason, changes: S.changes.slice(), n: S.samples.length }), cfg: C };
  }
  const api = { create, median, pctl, DEF, ORDER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LI_GFX_AUTO = api;
})(typeof window !== 'undefined' ? window : globalThis);
