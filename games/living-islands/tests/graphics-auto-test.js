/* graphics_auto.js: the pure Auto-graphics decision logic (no DOM, no clock). The step up is relative to the display's own refresh interval.
   Run: node games/living-islands/tests/graphics-auto-test.js */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
await import(path.join(DIR, '..', 'graphics_auto.js'));
const A = globalThis.LI_GFX_AUTO;
let n = 0, fails = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
/* what requestAnimationFrame shows: work time rounded up to whole refreshes of a display with refresh R ms, plus a little vsync jitter */
const R60 = 1000 / 60, R120 = 1000 / 120;
const vs = (work, R, r) => R * Math.max(1, Math.ceil(work / R - 1e-9)) + (r() - .5) * R * .06;
function drive(a, seconds, cost, o) {
  o = o || {}; const r = rng(o.seed || 7); const out = []; let t = o.t0 || 0; const tEnd = t + seconds;
  while (t < tEnd) {
    const ms = cost(a.state().tier, r, t); t += ms / 1000; a.sample(t, ms);
    const d = a.decide(t, { ultraOk: o.ultraOk !== false, upOk: o.upOk, busy: o.busy ? o.busy(t) : false });
    if (d.tier) out.push({ t, tier: d.tier });
  }
  return { out, t };
}
const fastAt = R => (tier, r) => vs(tier === 'ultra' ? R * .8 : R * .5, R, r);   /* work fits inside one refresh at every tier */

/* 1 starts at High */
{ const a = A.create(); ok(a.state().tier === 'high' && a.state().mode === 'auto', 'Auto starts at High'); }

/* 2 the refresh-relative step up works on 60 Hz and on 120 Hz, from the same rule */
for (const [name, R] of [['60 Hz', R60], ['120 Hz', R120]]) {
  const a = A.create(); a.setRefresh(R);
  const r7 = drive(a, 7.5, fastAt(R)); ok(r7.out.length === 0, name + ': every refresh hit for 7.5 s: no step up yet');
  const r = drive(a, 3.5, fastAt(R), { t0: r7.t }); ok(r.out.length === 1 && r.out[0].tier === 'ultra' && r.out[0].t < 11, name + ': hitting every refresh for 8 s steps High to Ultra (at ' + (r.out[0] ? r.out[0].t.toFixed(2) : 'never') + ' s)');
}
{ const a = A.create(); a.setRefresh(R60); const r = drive(a, 30, () => 18.5); ok(r.out.length === 0, 'frames of 18.5 ms on a 60 Hz screen (16.7 ms refresh) are not "hitting every refresh": no step up'); }
/* 60 Hz: a game that misses every other refresh (33 ms) never climbs; one that misses sometimes never climbs */
{
  const a = A.create(); a.setRefresh(R60); const r = drive(a, 60, (tier, rn) => vs(20, R60, rn)); ok(r.out.length === 1 && r.out[0].tier === 'low', 'a game that needs two refreshes per frame on 60 Hz (33.3 ms) steps DOWN, not up');
  const b = A.create(); b.setRefresh(R60); const r2 = drive(b, 120, (tier, rn) => vs(rn() < .3 ? 20 : 9, R60, rn)); ok(r2.out.every(c => c.tier !== 'ultra'), '60 Hz: 30 percent missed refreshes (p95 over 25 percent above the refresh): no step up');
  const c = A.create(); c.setRefresh(R60); const r3 = drive(c, 120, (tier, rn) => vs(rn() < .03 ? 20 : 9, R60, rn)); ok(r3.out.length === 1 && r3.out[0].tier === 'ultra', '60 Hz: 3 percent missed refreshes still counts as hitting them (the 95th percentile is on the refresh)');
}
/* the refresh is learned from the frames when it was not told: a 120 Hz stream starting with the 60 Hz default */
{ const a = A.create(); const r = drive(a, 30, fastAt(R120)); ok(Math.abs(a.refresh() - R120) < .5, 'the refresh is learned from the lowest stable interval seen (' + a.refresh().toFixed(2) + ' ms)'); ok(r.out.length === 1 && r.out[0].tier === 'ultra', 'a 120 Hz stream climbs once the refresh is known'); }
/* 3 ultra not allowed or the device class does not allow an automatic climb */
{ const a = A.create(); a.setRefresh(R60); ok(drive(a, 60, fastAt(R60), { ultraOk: false }).out.length === 0, 'ultra not allowed: no step up, ever');
  const b = A.create(); b.setRefresh(R60); ok(drive(b, 60, fastAt(R60), { upOk: false }).out.length === 0, 'the device class does not allow an automatic climb (upOk false): no step up'); }

/* 4 down: p95 over 33 ms (or 2 x refresh) for 5 s; not before */
{
  const a = A.create(); a.setRefresh(R60); const cost = () => 40;
  const r4 = drive(a, 4.5, cost); ok(r4.out.length === 0, '4.5 s of 40 ms frames: no step down yet');
  const r = drive(a, 4, cost, { t0: r4.t }); ok(r.out.length === 1 && r.out[0].tier === 'low', 'p95 over 33 ms for 5 s steps High to Low');
  ok(drive(a, 120, cost, { t0: r.t }).out.length === 0, 'at Low there is nowhere lower: it stays');
  const b = A.create(); b.setRefresh(R120); const rb = drive(b, 10, () => 20); ok(rb.out.length === 1 && rb.out[0].tier === 'low', '120 Hz: 20 ms frames (under 33 ms but over 2 x 8.3 ms) step down: the limit is also 2 x refresh');
  const c = A.create(); c.setRefresh(R60); ok(drive(c, 60, () => 28).out.length === 0, '60 Hz: 28 ms frames (under both limits) change nothing');
}
/* 5 short slow patch, hitches, hidden tab */
{
  const a = A.create(); a.setRefresh(R60); const r = drive(a, 60, (tier, rn, t) => (t > 20 && t < 23) ? 60 : vs(9, R60, rn)); ok(r.out.every(c => c.tier === 'ultra'), 'a 3 s slow patch does not step down');
  const b = A.create(); b.setRefresh(R60); let k = 0; ok(drive(b, 60, () => (++k % 90 === 0) ? 400 : 20).out.length === 0, 'one 400 ms hitch every 90 frames (p95 stays small) does not step down');
  const c = A.create(); ok(drive(c, 30, () => 5000).out.length === 0 && c.stats(30).n === 0, 'frames of 5 s (a hidden tab) are not samples');
}
/* 6 at most one change per 30 s in every cost model, both refresh rates */
for (const [rn_, R] of [['60 Hz', R60], ['120 Hz', R120]]) {
  const models = {
    'slow everywhere': () => 45,
    'ultra too heavy': (tier, r) => tier === 'ultra' ? 36 + r() * 8 : vs(R * .6, R, r),
    'borderline': (tier, r) => tier === 'ultra' ? 28 + r() * 30 : vs(R * .9, R, r),
    'noisy': (tier, r) => R * .5 + r() * 14,
    'bursty': (tier, r, t) => ((t / 7) | 0) % 2 ? 50 : vs(R * .5, R, r)
  };
  for (const [name, cost] of Object.entries(models)) {
    const a = A.create(); a.setRefresh(R); const r = drive(a, 600, cost); let gap = Infinity; for (let i = 1; i < r.out.length; i++) gap = Math.min(gap, r.out[i].t - r.out[i - 1].t);
    ok(r.out.length < 2 || gap >= 30, rn_ + ' ' + name + ': ' + r.out.length + ' changes in 10 minutes, smallest gap ' + (r.out.length < 2 ? 'n/a' : gap.toFixed(1)) + ' s (rule: 30 s)');
  }
}
/* 7 no flapping, and the demotion is remembered for the session */
{
  const a = A.create(); a.setRefresh(R60); const cost = (tier, r) => tier === 'ultra' ? 36 + r() * 8 : vs(R60 * .6, R60, r);
  const r = drive(a, 1200, cost);
  ok(r.out.length === 2 && r.out[0].tier === 'ultra' && r.out[1].tier === 'high', 'High is fast, Ultra too slow: up once, down once, then it stays (' + r.out.map(c => c.tier).join(', ') + ')');
  ok(a.state().demoted === true, 'the demotion is remembered');
  const was = a.state().changes.length; drive(a, 600, fastAt(R60), { t0: r.t }); ok(a.state().changes.length === was && a.state().tier === 'high', 'even with perfect frames afterwards it never climbs again this session');
  const b = A.create(); b.setRefresh(R60); drive(b, 40, () => 45); ok(b.state().tier === 'low' && b.state().demoted, 'stepped down to Low: demoted');
  drive(b, 600, fastAt(R60), { t0: 40 }); ok(b.state().tier === 'low', 'and Auto never steps up from Low, even when the frames get perfect');
  b.choose(700, 'manual'); b.choose(710, 'auto'); ok(b.state().demoted === false && b.state().tier === 'high', 'the player choosing Auto again forgets the demotion and starts at High');
}
/* 8 hysteresis band */
{
  const a = A.create(); a.setRefresh(R60); ok(drive(a, 600, (tier, rn) => 20 + rn() * 8).out.length === 0, 'frames of 20 to 28 ms on 60 Hz (between "hitting" and the down limits): no change in 10 minutes');
  const b = A.create(); b.setRefresh(R60); const r2 = drive(b, 600, (tier, rn) => tier === 'ultra' ? 20 + rn() * 10 : vs(R60 * .6, R60, rn)); ok(r2.out.length === 1 && r2.out[0].tier === 'ultra', 'ultra costing 20 to 30 ms is inside the band: it stays on Ultra (' + r2.out.length + ' change)');
}
/* 9 the 30 s rule counts the player's change */
{
  const a = A.create(); a.setRefresh(R60); const c = a.choose(0, 'auto'); ok(c.tier === 'high' && c.mode === 'auto', 'choosing Auto sets High');
  const r = drive(a, 25, fastAt(R60)); ok(r.out.length === 0, 'after the player chose Auto at 0 s, no automatic change before 30 s');
  const r2 = drive(a, 15, fastAt(R60), { t0: r.t }); ok(r2.out.length === 1 && r2.out[0].t >= 30, 'then it may step up (at ' + (r2.out[0] ? r2.out[0].t.toFixed(1) : 'never') + ' s)');
}
/* 10 busy */
{
  const a = A.create(); a.setRefresh(R60); const r = drive(a, 40, () => 45, { busy: t => t < 20 });
  ok(r.out.length === 1 && r.out[0].t >= 20 && r.out[0].tier === 'low', 'busy until 20 s: the step down waits for it (came at ' + (r.out[0] ? r.out[0].t.toFixed(1) : 'never') + ' s)');
  const b = A.create(); b.setRefresh(R60); ok(drive(b, 120, fastAt(R60), { busy: () => true }).out.length === 0, 'busy the whole time: never changes');
}
/* 11 manual choice turns Auto off */
{
  for (const tier of ['low', 'high', 'ultra']) {
    const a = A.create(); a.setRefresh(R60); const c = a.choose(5, tier); const r = drive(a, 600, () => tier === 'low' ? 5 : 90, { t0: 5 });
    ok(c.mode === 'manual' && c.tier === tier && r.out.length === 0 && a.state().mode === 'manual', 'manual ' + tier + ': Auto off, no change in 10 minutes whatever the frame times');
  }
  const b = A.create(); b.choose(0, 'ultra'); ok(b.decide(100, { ultraOk: true }).reason === 'manual', 'decide says manual');
}
/* 12 note, purity */
{
  const a = A.create(); a.note(3, 'low'); ok(a.state().tier === 'low' && a.state().changes.length === 0, 'note(): the record follows the page without a decision');
  const run = () => { const a = A.create(); a.setRefresh(R60); return JSON.stringify(drive(a, 300, (tier, rn) => tier === 'ultra' ? 40 : vs(8, R60, rn)).out); };
  ok(run() === run(), 'deterministic: the same samples give the same decisions');
  const src = fs.readFileSync(path.join(DIR, '..', 'graphics_auto.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/Date\.|performance\.|Math\.random|document\.|window\.[a-z]/.test(src.replace(/window\.LI_GFX_AUTO|typeof window/g, '')), 'the source has no Date, performance, Math.random or DOM use');
}
console.log(fails ? fails + ' of ' + n + ' FAILED' : n + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);
