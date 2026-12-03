/* polish round 2: the pure rules (no DOM, no GL). Run: node games/living-islands/tests/polish2-test.js
   Step 1 polish_props.js (dock and shore props), step 2 polish_robots.js (bigger, lit robots), step 3 polish_storm.js (storm look), step 4 baked occlusion. Sections are added one commit at a time. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
await import(path.join(here, '..', 'polish_props.js'));
let n = 0, fails = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

/* ================= step 1: the dock and shore props ================= */
{
  const C = globalThis.LI_POLISH_PROPS_CORE;
  ok(!!C && !globalThis.LI_POLISH_PROPS, 'in node only the pure rules load (no page object)');
  ok(C.LEVELS.low === null && C.planProps('low', {}) === null, 'step 1: Low shows none of the new geometry (no plan at all)');
  ok(C.LEVELS.high && C.LEVELS.ultra && C.LEVELS.high.pilings < C.LEVELS.ultra.pilings && C.LEVELS.high.lanterns < C.LEVELS.ultra.lanterns && C.LEVELS.ultra.lanterns === 6 && C.LEVELS.ultra.moor === 3, 'step 1: High is the light version of Ultra (fewer pilings, lanterns, deck planks), Ultra has six lanterns and three mooring posts');
  ok(C.LEVELS.ultra.halos === true && C.LEVELS.high.halos === false, 'step 1: the lantern halos are Ultra only; no real light exists anywhere in the module');
  /* bays follow the stock: one drawn piece per real unit up to the cap, none for none, never fewer for more */
  let mono = true, one = true; for (const k of C.KINDS) for (const lv of ['high', 'ultra']) { const cap = C.LEVELS[lv].cap[k]; let prev = -1; for (let c = 0; c <= 80; c++) { const v = C.bayPieces(c, cap); if (v < prev) mono = false; prev = v; if (c <= cap && v !== c) one = false; if (v > cap) one = false; } }
  ok(mono && one, 'step 1: a bay shows one piece for each real unit up to its cap (planks, rope, glass, metal), never fewer for more');
  ok(C.bayPieces(0, 15) === 0 && C.bayPieces(-3, 15) === 0 && C.bayPieces(4, 15) === 4 && C.bayPieces(99, 15) === 15, 'step 1: empty stock gives an empty bay, a huge stock is capped');
  let inside = true, det = true; for (const k of C.KINDS) for (let i = 0; i < 20; i++) for (const half of [false, true]) { const a = C.baySlot(k, i, half), b = C.baySlot(k, i, half); if (JSON.stringify(a) !== JSON.stringify(b)) det = false; if (Math.abs(a.x) > .75 || a.z < -.5 || a.z > .5 || a.y < 0 || a.y > 1.2) inside = false; }
  ok(inside && det, 'step 1: every piece of every kind lies inside its bay (x within the walls, z between the back wall and the open front) and the slots are deterministic');
  /* a plan on a synthetic shore: dock at the origin facing +x; land to the west, water to the east */
  const H = (x, z) => x < -2 ? 1.3 + (-2 - x) * .02 : (x < 4 ? 1.3 - (x + 2) * .26 : -.25);
  const J = { ox: 0, oz: 0, psi: .4, deckY: 1.45 };
  const F = C.frame(J);
  const berth = F.W(7.4, 2.4), boat = F.W(6.8, 3.2);
  const keep = [{ x: berth.x, z: berth.z, r: 1.7 }, { x: boat.x, z: boat.z, r: 1.8 }]; const st = F.W(1.2, 1.5); keep.push({ x: st.x, z: st.z, r: .8 });
  const from = F.W(-14, 9), to = F.W(1.2, 1.5); const routes = [[from.x, from.z, to.x, to.z, 1.5]];
  const ctx = { J, H, keep, routes, tide: 0 };
  const U = C.planProps('ultra', ctx), Hh = C.planProps('high', ctx);
  ok(U && Hh && JSON.stringify(U) === JSON.stringify(C.planProps('ultra', ctx)), 'step 1: the plan is deterministic (the same shore gives the same plan)');
  ok(U.bays.length === 3 && U.lanterns.length === 6 && U.pilings.length >= 6 && U.moor.length >= 1 && U.deck.length >= 4, 'step 1: Ultra on a clear shore: 3 bays, lanterns, pilings, a deck extension, mooring posts (got ' + [U.bays.length, U.lanterns.length, U.pilings.length, U.deck.length, U.moor.length].join('/') + ')');
  ok(Hh.pilings.length <= U.pilings.length && Hh.lanterns.length <= U.lanterns.length && Hh.deck.length <= U.deck.length && Hh.puddles.length <= U.puddles.length, 'step 1: High never has more of anything than Ultra');
  let bad = 0; for (const f of U.footprints) { if (!C.clear(f.x, f.z, f.r * .5, keep, routes)) bad++; }
  ok(bad === 0, 'step 1: no footprint (piling, lantern, mooring post, bay) sits on the berth, the boat, a robot stand or a route (' + bad + ' of ' + U.footprints.length + ' do)');
  /* the deck extension stops short of the berth and the boat */
  let nearest = 1e9; for (const d of U.deck) for (const k of keep) nearest = Math.min(nearest, Math.hypot(d.x - k.x, d.z - k.z) - k.r);
  ok(nearest > 0, 'step 1: no deck plank reaches into a keep-out circle (clearest gap ' + nearest.toFixed(2) + ' m)');
  const open = C.planProps('ultra', { J, H, keep: [], routes: [], tide: 0 }), blocked = C.planProps('ultra', { J, H, keep: [{ x: F.W(5.5, 0).x, z: F.W(5.5, 0).z, r: 1 }], routes: [], tide: 0 });
  ok(open.deck.length === C.LEVELS.ultra.deckPlanks && blocked.deck.length < open.deck.length, 'step 1: a blocked sea end shortens the deck extension (' + open.deck.length + ' planks open, ' + blocked.deck.length + ' with the way blocked)');
  const lanternPos = U.lanterns.map(l => [l.x, l.z]); let apart = true; for (let i = 0; i < lanternPos.length; i++) for (let j = i + 1; j < lanternPos.length; j++) if (Math.hypot(lanternPos[i][0] - lanternPos[j][0], lanternPos[i][1] - lanternPos[j][1]) < 1.4) apart = false;
  ok(apart, 'step 1: lanterns are spread out (never closer than 1.4 m)');
  let spaced = true; for (let i = 0; i < U.bays.length; i++) for (let j = i + 1; j < U.bays.length; j++) if (Math.hypot(U.bays[i].x - U.bays[j].x, U.bays[i].z - U.bays[j].z) < 2.3) spaced = false;
  const kinds = U.bays.map(b => b.kinds.join('+')).join(',');
  ok(spaced && kinds === 'planks,rope,glass+metal', 'step 1: bays are 2.3 m apart and hold planks, rope, and glass with metal (' + kinds + ')');
  let dry = true; for (const b of U.bays) if (H(b.x, b.z) < 1.05) dry = false; for (const p of U.puddles) if (H(p.x, p.z) > .31 || H(p.x, p.z) < .03) dry = false;
  ok(dry, 'step 1: bays stand on dry land and puddles only on the thin strip of wet sand at the water\'s edge');
  /* triangle budget, counted from the geometry sizes used in the page (cylinder 6 sides closed 24, box 12, torus 3x8 48, circle 12 sides 12, plane 2, lantern box 12, drum 8 sides 32) */
  const tris = U.pilings.length * 24 + U.lanternPosts.length * 24 + U.moor.length * 24 + (U.deck.length + U.stringers.length + 2 * U.lanterns.length + U.bays.length * 7) * 12 + U.moor.length * 2 * 48 + U.lanterns.length * 12 + U.puddles.length * 12 + U.lanterns.length * 2 + 15 * 12 + 9 * 48 + 10 * 24 + 6 * 32;
  ok(tris <= 4000, 'step 1: the whole plan with full bays is at most 4,000 triangles by the geometry sizes (about ' + tris + ')');
}

/* ================= step 2: robots bigger and lit ================= */
{
  await import(path.join(here, '..', 'polish_robots.js'));
  const R = globalThis.LI_POLISH_ROBOTS_CORE;
  ok(!!R && !globalThis.LI_POLISH_ROBOTS, 'in node only the pure rules of polish_robots load');
  ok(R.K.scale > 1.1 && R.K.scale <= 1.4 && Math.abs(1.6 * R.K.scale - 2) < 1e-9, 'step 2: the display scale rises a little (x' + R.K.scale + ': the camp\'s 1.6 becomes ' + (1.6 * R.K.scale).toFixed(2) + ')');
  ok(R.scaleOf(1.6, false) === 1.6 && R.scaleOf(1.92, false) === 1.92 && R.scaleOf(1.6, true) > 1.6, 'step 2: switching the look off gives back exactly the page\'s own scale');
  const bays = [0, 1, 2, 3].map(i => ({ x: i * 2, z: 0, fx: i * 2, fz: 2.4 })), stands = [{ x: 10, z: 10 }, { x: 11, z: 11 }], robots = [0, 1, 2, 3].map(i => ({ id: i, x: i, z: 3 }));
  ok(R.poolPlan('low', bays, stands, robots).length === 0, 'step 2: Low shows no new geometry (no light pools)');
  const ph = R.poolPlan('high', bays, stands, robots), pu = R.poolPlan('ultra', bays, stands, robots);
  ok(ph.length === 6 && ph.every(p => p.kind !== 'robot') && pu.length === 10 && pu.filter(p => p.kind === 'robot').length === 4, 'step 2: High washes the bays and the stands (' + ph.length + ' pools), Ultra adds one under each robot (' + pu.length + ')');
  ok(R.poolPlan('ultra', Array.from({ length: 20 }, (_, i) => ({ x: i, z: 0, fx: i, fz: 1 })), stands, robots).length <= R.K.poolMax && R.K.poolMax * 2 <= 28 && JSON.stringify(R.poolPlan('ultra', bays, stands, robots)) === JSON.stringify(pu), 'step 2: never more than ' + R.K.poolMax + ' pools (28 triangles, one draw call), and the plan is deterministic');
  let dec = true, prev = 2; for (let e = -10; e <= 80; e += 2) { const k = R.washK(e); if (k > prev + 1e-12 || k < .3 || k > 1) dec = false; prev = k; }
  ok(dec && R.washK(undefined) > .3, 'step 2: the wash is stronger as the sun goes down and never leaves .3 to 1 (a quiet glow by day)');
}

/* ================= step 3: the storm look ================= */
{
  await import(path.join(here, '..', 'polish_storm.js'));
  const W = globalThis.LI_POLISH_STORM_CORE;
  ok(!!W && !globalThis.LI_POLISH_STORM, 'in node only the pure rules of polish_storm load');
  for (const B of [45, 150]) {
    let lo = 9, hi = 0, maxStep = 0, prev = W.waveK(-5, B), cont = true;
    for (let ts = -5; ts <= W.endOf(B) + 10; ts += .05) { const v = W.waveK(ts, B); lo = Math.min(lo, v); hi = Math.max(hi, v); maxStep = Math.max(maxStep, Math.abs(v - prev)); prev = v; }
    ok(Math.abs(lo - .5) < 1e-3 && Math.abs(hi - 1.5) < 1e-9 && maxStep < .03, 'step 3: build ' + B + ' s: the wave factor runs from x.5 (the hush) to x1.5 (the peak) and is continuous (lowest ' + lo.toFixed(3) + ', highest ' + hi.toFixed(3) + ', biggest step ' + maxStep.toFixed(4) + ')');
    ok(W.waveK(-1, B) === 1 && W.waveK(0, B) === 1 && W.waveK(W.endOf(B) + 1, B) === 1 && W.waveK(B + 45, B) === 1.5, 'step 3: build ' + B + ' s: x1 before and after the storm timeline (nothing changes off it), x1.5 at the peak');
    let rise = true, p = 0; for (let ts = 0; ts <= B; ts += .5) { const v = W.stormK(ts, B); if (v < p - 1e-12 || v < 0 || v > 1) rise = false; p = v; }
    ok(rise && W.stormK(B + 10, B) === 1 && W.stormK(-3, B) === 0 && W.stormK(W.endOf(B) + 1, B) === 0, 'step 3: build ' + B + ' s: the darkness rises through the build-up, is full in the storm and gone after');
    ok(!W.lightningOn(.5 * B, B) && W.lightningOn(.8 * B, B) && W.lightningOn(B + 30, B) && !W.lightningOn(B + 61, B) && !W.lightningOn(-1, B), 'step 3: build ' + B + ' s: lightning only in the heavy part (70 percent of the build-up to the end of the storm proper)');
  }
  /* the schedule: every seed */
  let minGap = 99, worst = 0, longest = 0, humpOk = true, bad = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const t = []; for (let i = 0; i < 60; i++) t.push(W.flashAt(seed, i));
    for (let i = 1; i < t.length; i++) minGap = Math.min(minGap, t[i] - t[i - 1]);
    for (let i = 0; i < t.length; i++) { let c = 0; for (let j = i; j < t.length && t[j] < t[i] + 10; j++) c++; worst = Math.max(worst, c); }
  }
  ok(minGap > 5 && worst <= 2, 'step 3: over 400 seeds, flashes are always more than 5 s apart (closest ' + minGap.toFixed(2) + ' s) and any 10 s window holds at most ' + worst + ' flashes (limit 2)');
  /* the pulse: one smooth hump under 150 ms */
  let up = 0, down = 0, last = 0, maxJump = 0, nz = 0; for (let u = -.01; u <= .2; u += .001) { const v = W.pulse(u); if (v > 0) { nz = u; } maxJump = Math.max(maxJump, Math.abs(v - last)); if (v > last + 1e-12) { if (down) humpOk = false; up++; } else if (v < last - 1e-12) down++; last = v; }
  ok(W.pulse(-.01) === 0 && W.pulse(.15) === 0 && W.pulse(W.T.flashMs / 1000) === 0 && nz < .15 && W.T.flashMs < 150, 'step 3: a flash lasts ' + W.T.flashMs + ' ms (under 150), nothing after ' + (nz * 1000).toFixed(0) + ' ms');
  ok(humpOk && maxJump < .2, 'step 3: a flash is one smooth hump (a rise, then a fall, no second pulse), the largest 1 ms step is ' + maxJump.toFixed(3) + ': no strobing');
  /* measured on the level itself, 5 ms steps over 120 s of active time: count flashes (rising edges) and the longest time above zero */
  for (const seed of [1, 7, 42, 1122, 99999]) {
    let edges = [], above = 0, run = 0, prev = 0, mx = 0, maxLevel = 0;
    for (let t = 0; t <= 120; t += .005) { const v = W.flashLevel(seed, t); maxLevel = Math.max(maxLevel, v); if (v > 0 && prev === 0) { edges.push(t); run = 0; } if (v > 0) { run += .005; mx = Math.max(mx, run); } prev = v; }
    let w2 = 0; for (let i = 0; i < edges.length; i++) { let c = 0; for (let j = i; j < edges.length && edges[j] < edges[i] + 10; j++) c++; w2 = Math.max(w2, c); }
    ok(edges.length >= 8 && w2 <= 2 && mx < .15 && maxLevel <= 1, 'step 3: seed ' + seed + ': ' + edges.length + ' flashes in 120 s, at most ' + w2 + ' in any 10 s, the longest ' + (mx * 1000).toFixed(0) + ' ms, peak level ' + maxLevel.toFixed(2));
  }
  const g0 = W.grade(0, 0), g1 = W.grade(1, 0), g2 = W.grade(1, 1);
  ok(g0.expo === 1 && g0.warm === 1 && g0.sat === 0 && g1.expo < 1 && g1.warm < 1 && g1.sat < 0 && g2.expo > g1.expo, 'step 3: no storm, no change; a full storm is darker (x' + g1.expo.toFixed(2) + '), cooler and less saturated; a flash lifts the exposure to x' + g2.expo.toFixed(2));
}

console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
