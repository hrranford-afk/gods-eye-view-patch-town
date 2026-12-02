/* graphics_auto.js: the pure Auto-graphics decision logic (no DOM, no clock).
   Run: node games/living-islands/tests/graphics-auto-test.js */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url));
await import(path.join(DIR, '..', 'graphics_auto.js'));
const A = globalThis.LI_GFX_AUTO;
let n = 0, fails = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

/* a deterministic noise source (the logic itself uses none) */
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
/* drive the logic at 60 frames a second with a cost model: cost(tier, rnd) in ms. returns the list of changes */
function drive(a, seconds, cost, o) {
  o = o || {}; const r = rng(o.seed || 7); const out = []; let t = o.t0 || 0; const tEnd = t + seconds; const dt = 1 / 60;
  while (t < tEnd) {
    t += dt; const ms = cost(a.state().tier, r, t); a.sample(t, ms);
    const d = a.decide(t, { ultraOk: o.ultraOk !== false, busy: o.busy ? o.busy(t) : false });
    if (d.tier) out.push({ t, tier: d.tier });
  }
  return { out, t };
}

/* 1 starts at High */
{ const a = A.create(); ok(a.state().tier === 'high' && a.state().mode === 'auto', 'Auto starts at High'); }

/* 2 a fast device steps up to Ultra, but not before 8 s, and not before the 30 s rule... (first change needs only the 8 s window) */
{
  const a = A.create(); const cost = (tier, r) => tier === 'ultra' ? 10 + r() * 2 : 8 + r() * 2;
  const r7 = drive(a, 7.5, cost); ok(r7.out.length === 0, 'fast frames for under 8 s (7.5) do not step up (' + r7.out.length + ' changes)');
  const r = drive(a, 3.5, cost, { t0: r7.t }); ok(r.out.length === 1 && r.out[0].tier === 'ultra', 'median under 14 ms for 8 s steps High to Ultra');
  ok(r.out[0].t >= 7.5 && r.out[0].t < 11, 'the step up came at about 8 s (' + r.out[0].t.toFixed(2) + ')');
}

/* 3 the up step needs ultra to be allowed */
{ const a = A.create(); const r = drive(a, 60, () => 9, { ultraOk: false }); ok(r.out.length === 0, 'ultra not allowed (AR): no step up, ever'); }

/* 4 a median at 15 ms (over 14) never steps up; a median of 13 with a bad 2 s slice does not either */
{
  const a = A.create(); const r = drive(a, 60, (t, r) => 15 + r()); ok(r.out.length === 0, 'median 15 ms: no step up');
  const b = A.create(); const r2 = drive(b, 60, (tier, r, t) => (t % 8) > 5.5 && (t % 8) < 7.8 ? 20 : 8); ok(r2.out.length === 0, 'a calm median with a rough 2 s slice: no step up (it must STAY under 14 ms)');
}

/* 5 down: p95 over 33 for 5 s, High to Low; and not before 5 s */
{
  const a = A.create(); const cost = () => 40;
  const r4 = drive(a, 4.5, cost); ok(r4.out.length === 0, '4.5 s of 40 ms frames: no step down yet');
  const r = drive(a, 4, cost, { t0: r4.t }); ok(r.out.length === 1 && r.out[0].tier === 'low', 'p95 over 33 ms for 5 s steps High to Low');
  const r2 = drive(a, 120, cost, { t0: r.t }); ok(r2.out.length === 0, 'at Low there is nowhere lower: it stays');
}

/* 6 a short slow patch (3 s) is not enough; a single hitch frame does not count */
{
  const a = A.create(); const r = drive(a, 60, (tier, rn, t) => (t > 20 && t < 23) ? 60 : 12 + rn()); ok(r.out.length === 0 || r.out.every(c => c.tier === 'ultra'), 'a 3 s slow patch does not step down');
  const b = A.create(); let k = 0; const r2 = drive(b, 60, () => (++k % 90 === 0) ? 400 : 20); ok(r2.out.length === 0, 'one 400 ms hitch every 1.5 s (p95 stays small) does not step down');
  const c = A.create(); const r3 = drive(c, 30, () => 5000); ok(r3.out.length === 0 && c.stats(30).n === 0, 'frames of 5 s (a hidden tab) are not samples');
}

/* 7 at most one change per 30 s, in every cost model */
{
  const models = {
    'high slow, ultra worse': (tier, r) => tier === 'ultra' ? 60 : tier === 'high' ? 40 : 38,
    'borderline': (tier, r) => tier === 'ultra' ? 28 + r() * 30 : 11 + r() * 3,
    'noisy fast': (tier, r) => 6 + r() * 14,
    'bursty': (tier, r, t) => ((t / 7) | 0) % 2 ? 50 : 9
  };
  for (const [name, cost] of Object.entries(models)) {
    const a = A.create(); const r = drive(a, 600, cost); let gap = Infinity; for (let i = 1; i < r.out.length; i++) gap = Math.min(gap, r.out[i].t - r.out[i - 1].t);
    ok(r.out.length < 2 || gap >= 30, name + ': ' + r.out.length + ' changes in 10 minutes, smallest gap ' + (r.out.length < 2 ? 'n/a' : gap.toFixed(1)) + ' s (rule: 30 s)');
  }
}

/* 8 no flapping: ultra that is too slow steps down once and is never tried again (the ceiling latch) */
{
  const a = A.create(); const cost = (tier, r) => tier === 'ultra' ? 36 + r() * 8 : 11 + r() * 2;
  const r = drive(a, 1200, cost);
  ok(r.out.length === 2 && r.out[0].tier === 'ultra' && r.out[1].tier === 'high', 'High is fast, Ultra too slow: up once, down once, then it stays (changes: ' + r.out.map(c => c.tier).join(', ') + ')');
  ok(a.state().ceiling === 'high', 'the ceiling is latched at High after the step down');
  const wasChanges = a.state().changes.length; drive(a, 600, () => 8, { t0: r.t }); ok(a.state().changes.length === wasChanges && a.state().tier === 'high', 'even with perfect frames afterwards it does not climb again (hysteresis)');
}

/* 9 hysteresis band: frames that sit between the thresholds change nothing in either direction */
{
  const a = A.create(); const r = drive(a, 600, (tier, rn) => 20 + rn() * 8); ok(r.out.length === 0, 'frames of 20 to 28 ms (between 14 and 33): no change in 10 minutes');
  const b = A.create(); const r2 = drive(b, 600, (tier, rn) => tier === 'ultra' ? 20 + rn() * 10 : 12 + rn()); ok(r2.out.length === 1 && r2.out[0].tier === 'ultra', 'ultra costing 20 to 30 ms is inside the band: it stays on Ultra (' + r2.out.length + ' change)');
}

/* 10 the 30 s rule counts a change made by the player */
{
  const a = A.create(); const c = a.choose(0, 'auto'); ok(c.tier === 'high' && c.mode === 'auto', 'choosing Auto sets High');
  const r = drive(a, 25, () => 9); ok(r.out.length === 0, 'after the player chose Auto at 0 s, no automatic change before the 30 s are up (and not before 8 s of fresh samples)');
  const r2 = drive(a, 15, () => 9, { t0: r.t }); ok(r2.out.length === 1 && r2.out[0].t >= 30, 'then it may step up (at ' + (r2.out[0] ? r2.out[0].t.toFixed(1) : 'never') + ' s)');
}

/* 11 busy: no change while the player holds a build action or a boat berth manoeuvre; it acts after */
{
  const a = A.create(); const r = drive(a, 40, () => 45, { busy: t => t < 20 });
  ok(r.out.length === 1 && r.out[0].t >= 20 && r.out[0].tier === 'low', 'busy until 20 s: the step down waits for it (came at ' + (r.out[0] ? r.out[0].t.toFixed(1) : 'never') + ' s)');
  const b = A.create(); const r2 = drive(b, 120, () => 9, { busy: () => true }); ok(r2.out.length === 0, 'busy the whole time: never changes');
}

/* 12 a manual choice turns Auto off, for every tier, and Auto stays off */
{
  for (const tier of ['low', 'high', 'ultra']) {
    const a = A.create(); const c = a.choose(5, tier); const r = drive(a, 600, () => tier === 'low' ? 5 : 90, { t0: 5 });
    ok(c.mode === 'manual' && c.tier === tier && r.out.length === 0 && a.state().mode === 'manual', 'manual ' + tier + ': Auto off, no change in 10 minutes whatever the frame times');
  }
  const a = A.create(); a.choose(1, 'low'); const c = a.choose(100, 'auto'); ok(c.mode === 'auto' && a.state().mode === 'auto' && a.state().tier === 'high', 'choosing Auto again turns it back on at High');
  const b = A.create(); b.choose(0, 'ultra'); ok(b.decide(100, { ultraOk: true }).reason === 'manual', 'decide says manual');
  const u = A.create(); drive(u, 20, () => 40); u.choose(30, 'auto'); ok(u.state().ceiling === 'ultra', 'choosing Auto clears the ceiling latch');
}

/* 13 the page ended on another tier than asked: note() keeps the record true and does not count as a decision */
{ const a = A.create(); a.note(3, 'low'); ok(a.state().tier === 'low' && a.state().changes.length === 0, 'note(): the record follows the page without a decision'); }

/* 14 purity: same input gives the same output; nothing reads a clock or random */
{
  const run = () => { const a = A.create(); const r = drive(a, 300, (tier, rn) => tier === 'ultra' ? 40 : 10 + rn() * 3); return JSON.stringify(r.out); };
  ok(run() === run(), 'deterministic: the same samples give the same decisions');
  const src = fs.readFileSync(path.join(DIR, '..', 'graphics_auto.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/Date\.|performance\.|Math\.random|document\.|window\.[a-z]/.test(src.replace(/window\.LI_GFX_AUTO|typeof window/g, '')), 'the source has no Date, performance, Math.random or DOM use');
}

console.log(fails ? fails + ' of ' + n + ' FAILED' : n + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);
