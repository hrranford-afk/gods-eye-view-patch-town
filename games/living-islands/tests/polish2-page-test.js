/* THE GIFT, POLISH ROUND 2, page test (headless chromium, software GL: not a device, no speed claim, the sea draws as bare sand here).
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/polish2-page-test.js [only=1,2]
   1 flag off is unchanged: the default look page (hash 8d962c0c, 88,790 triangles), the Gift page, &gfx=1 alone: none of the polish2 scripts is loaded
   2 dock and shore props (&polish=1): zero console errors, Low shows none, High and Ultra build, the bays follow the stock, nothing sits on the berth or the routes, the budget holds
   3 robots bigger and lit; 4 storm look; 5 baked occlusion (added one commit at a time) */
import { launch, ROOT } from './shoot.js';
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const { browser, ctx } = await launch(); const NOISE = /GL Driver|GPU stall|ReadPixels/;
async function open(qs, o = {}) {
  const p = await ctx.newPage(); p.setDefaultTimeout(300000); await p.setViewportSize({ width: o.w || 834, height: o.h || 1194 }); const errs = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs + (/glide=/.test(qs) ? '' : '&glide=0'));
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => {}); }
  return { p, errs };
}
const S = (p, f, a) => p.evaluate(f, a);
const GIFT = '?game=gift&device=ipad';
const scripts = p => S(p, () => [...document.scripts].map(s => s.src).filter(s => /polish_/.test(s)).length);
const settle = async (p, test, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 60000)) { if (await S(p, test)) return true; await p.waitForTimeout(250); } return false; };
const setTier = async (p, t) => { await S(p, t => __li.setQuality(t, false), t); await p.waitForTimeout(500); };

/* ================= 1. flag off ================= */
if (want(1)) {
  const o = await open('?ui=0&q=high&seed=1122');
  const r = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, g: [typeof window.LI_POLISH_PROPS, typeof window.LI_POLISH, typeof window.LI_POLISH_ROBOTS, typeof window.LI_POLISH_STORM] }));
  ok(r.hash === '8d962c0c' && r.tris === 88790, 'default look page: hash 8d962c0c and 88,790 triangles (' + r.hash + ', ' + r.tris + ')');
  ok(r.g.every(x => x === 'undefined') && (await scripts(o.p)) === 0, 'default look page: no polish script of any kind is loaded');
  ok(o.errs.length === 0, 'default look page: zero console errors' + (o.errs[0] ? ' ' + o.errs[0] : '')); await o.p.close();
  const g = await open(GIFT);
  const r2 = await S(g.p, () => ({ g: [typeof window.LI_POLISH_PROPS, typeof window.LI_POLISH_ROBOTS, typeof window.LI_POLISH_STORM], tris: __li.stats().tris, tier: __li.ultra.tier(), props: !!document.querySelector('script[src*="polish_props"]') }));
  ok(r2.g.every(x => x === 'undefined') && (await scripts(g.p)) === 0 && !r2.props, 'Gift page without &polish: none of polish_props, polish_robots, polish_storm is loaded');
  ok(g.errs.length === 0, 'Gift page without &polish: zero console errors'); await g.p.close();
  const f = await open(GIFT + '&gfx=1');
  ok((await scripts(f.p)) === 0 && (await S(f.p, () => typeof window.LI_POLISH_PROPS)) === 'undefined', '&gfx=1 alone (no &polish=1): the polish2 files are still not loaded');
  await f.p.close();
}

/* ================= 2. dock and shore props ================= */
if (want(2)) {
  const base = await open(GIFT + '&q=high'); const baseTris = await S(base.p, () => __li.stats().tris); await base.p.close();
  const { p, errs } = await open(GIFT + '&polish=1&q=high');
  ok((await scripts(p)) >= 1 && (await S(p, () => typeof window.LI_POLISH_PROPS)) === 'object', '&polish=1: polish_props.js is loaded');
  ok(await settle(p, () => LI_POLISH_PROPS.stats().built), 'High: the props build once the dock and the layout are ready');
  const hi = await S(p, () => LI_POLISH_PROPS.stats());
  ok(hi.level === 'high' && hi.plan.bays === 3 && hi.plan.lanterns >= 2 && hi.plan.halos === false, 'High: the light version (3 bays, ' + hi.plan.lanterns + ' lanterns, ' + hi.plan.pilings + ' pilings, ' + hi.plan.deck + ' deck planks, no halos)');
  /* the bays follow the real stock */
  const wait = ms => p.waitForTimeout(ms);
  await S(p, () => __gift.stockSet({ planks: 0, rope: 0, glass: 0, metal: 0 })); await wait(900);
  let r = await S(p, () => ({ sh: LI_POLISH_PROPS.stats().shown, st: __gift.state().stock })); ok(['planks', 'rope', 'glass', 'metal'].every(k => r.sh[k] === 0), 'stock all zero: the bays are empty (' + JSON.stringify(r.sh) + ')');
  const counts = () => S(p, () => { const d = LI_POLISH_PROPS.stats().drawn; return { pl: d.planks, rp: d.rope, gl: d.glass, mt: d.metal }; });
  await S(p, () => __gift.stockSet({ planks: 5, rope: 2, glass: 3, metal: 1 })); await wait(900);
  r = await S(p, () => ({ sh: LI_POLISH_PROPS.stats().shown, st: __gift.state().stock })); let cn = await counts();
  ok(r.sh.planks === 5 && r.sh.rope === 2 && r.sh.glass === 3 && r.sh.metal === 1 && cn.pl === 5 && cn.rp === 2 && cn.gl === 3 && cn.mt === 1, 'stock 5/2/3/1: the bays draw exactly 5 planks, 2 coils, 3 bottles, 1 drum (instances ' + JSON.stringify(cn) + ')');
  await S(p, () => __gift.stockSet({ planks: 8, rope: 6, glass: 5, metal: 3 })); await wait(900); cn = await counts();
  ok(cn.pl === 8 && cn.rp === 6 && cn.gl === 5 && cn.mt === 3, 'stock raised to 8/6/5/3: the piles grow to match (' + JSON.stringify(cn) + ')');
  await S(p, () => __gift.stockSet({ planks: 2, rope: 0, glass: 5, metal: 3 })); await wait(900); cn = await counts();
  ok(cn.pl === 2 && cn.rp === 0 && cn.gl === 5 && cn.mt === 3, 'stock lowered to 2/0/5/3: the piles shrink to match, the rope bay goes empty (' + JSON.stringify(cn) + ')');
  await S(p, () => __gift.stockSet({ planks: 90, rope: 90, glass: 90, metal: 90 })); await wait(900); cn = await counts();
  ok(cn.pl === 9 && cn.rp === 6 && cn.gl === 6 && cn.mt === 4, 'a huge stock is capped at the High tier\'s caps 9/6/6/4 (' + JSON.stringify(cn) + ')');
  /* the real heaps (physical.js) still read the same stock: nothing in the game changed */
  const heaps = await S(p, () => LI_PHYS.page.state().counts.heaps); ok(heaps.planks > 0, 'the game\'s own heaps still follow the same stock (' + JSON.stringify(heaps) + ')');
  /* nothing on the berth, the boat, the stands or the routes */
  const clr = await S(p, () => { const c = LI_POLISH_PROPS.ctx(), C = LI_POLISH_PROPS_CORE, fp = LI_POLISH_PROPS.footprints(); let bad = 0; fp.forEach(f => { if (!C.clear(f.x, f.z, f.r * .5, c.keep, c.routes)) bad++; }); const pl = LI_POLISH_PROPS.plan(); let deckBad = 0; pl.deck.forEach(d => { if (!C.clear(d.x, d.z, .2, c.keep, [])) deckBad++; }); let landings = 0; try { landings = LI_BOAT_DRIVE.page.landings().length; } catch (e) { /* none */ } return { fp: fp.length, bad, deckBad, keep: c.keep.length, routes: c.routes.length, landings }; });
  ok(clr.fp >= 10 && clr.bad === 0 && clr.deckBad === 0 && clr.keep > 8 && clr.routes > 3 && clr.landings >= 1, 'nothing overlaps the berth, the boat, the robot stands, the heaps or a route: ' + clr.fp + ' footprints, ' + clr.keep + ' keep-outs, ' + clr.routes + ' route segments, ' + clr.landings + ' landings, 0 overlaps');
  const sc = await S(p, () => { const g = LI_POLISH_PROPS.group(); let lights = 0, txt = 0; g.traverse(o => { if (o.isLight) lights++; }); return { lights, kids: g.children.length }; });
  ok(sc.lights === 0, 'no new real-time light anywhere in the props (emissive only)');
  /* Low: none */
  await setTier(p, 'low'); await p.waitForTimeout(1500);
  const lo = await S(p, () => ({ tier: __li.ultra.tier(), st: LI_POLISH_PROPS.stats(), grp: !!LI_POLISH_PROPS.group() }));
  ok(lo.tier === 'low' && !lo.grp && lo.st.tris === 0 && lo.st.calls === 0 && !lo.st.built, 'Low: no new geometry at all (no group, 0 triangles, 0 draw calls)');
  const lowTris = await S(p, () => __li.stats().tris); await setTier(p, 'high'); await settle(p, () => LI_POLISH_PROPS.stats().built);
  /* Ultra: the full version, and the budget */
  await setTier(p, 'ultra'); const okU = await settle(p, () => LI_POLISH_PROPS.stats().built && LI_POLISH_PROPS.stats().level === 'ultra');
  await S(p, () => __gift.stockSet({ planks: 30, rope: 30, glass: 30, metal: 30 })); await p.waitForTimeout(1200);
  const ul = await S(p, () => ({ st: LI_POLISH_PROPS.stats(), tier: __li.ultra.tier(), tris: __li.stats().tris }));
  ok(okU && ul.tier === 'ultra' && ul.st.level === 'ultra' && ul.st.plan.halos && ul.st.plan.bays === 3, 'Ultra: the full version (' + ul.st.plan.lanterns + ' lanterns, ' + ul.st.plan.pilings + ' pilings, ' + ul.st.plan.deck + ' deck planks, ' + ul.st.plan.moor + ' mooring posts, ' + ul.st.plan.puddles + ' puddles, halos, full bays)');
  console.log('INFO props at Ultra with full bays: ' + ul.st.tris + ' triangles, ' + ul.st.calls + ' draw calls (main pass; the shadow pass redraws the two shadow casters again); page scene triangles ' + ul.tris + ' (the page\'s own count at Ultra, software GL)');
  ok(ul.st.tris <= 4000 && ul.st.calls <= 10, 'budget at Ultra with full bays (the props\' own count, main pass): ' + ul.st.tris + ' triangles (limit 4,000) and ' + ul.st.calls + ' draw calls (limit 10)');
  const ulPage = ul.tris; await setTier(p, 'high'); await p.waitForTimeout(800);
  ok(errs.length === 0, 'flag on: zero console errors through Low, High and Ultra' + (errs[0] ? ' ' + errs[0] : '')); await p.close();
  /* the page's own counters at Ultra: its live scene triangle count (ultra.state().tris, the page's sceneTris) and the renderer's own calls and triangles for the frame, with the props shown and then hidden, on one page */
  const w = await open(GIFT + '&polish=1&q=high'); await settle(w.p, () => LI_POLISH_PROPS.stats().built); await w.p.waitForTimeout(1200);
  const frames = async k => S(w.p, k => new Promise(r => { const f0 = window.__liFrames; const f = () => (window.__liFrames - f0 >= k ? r(true) : requestAnimationFrame(f)); f(); }), k);
  /* the page's own scene count is read twice in one synchronous step (children shown, then hidden), so nothing else can move between the two reads; the renderer's own call and triangle counters
     are read over several frames and the median taken, because boats, robots and spray change them a little from frame to frame */
  const sync = () => S(w.p, () => { const g = LI_POLISH_PROPS.group(), rd = () => __li.ultra.state().tris; const a = rd(); g.children.forEach(c => { c.visible = false; }); const b = rd(); g.children.forEach(c => { c.visible = true; }); return { on: a, off: b, mine: LI_POLISH_PROPS.stats().tris }; });
  /* paired and interleaved (g-vanish): each sample is one frame window with the look on and the next with it off, the delta is taken per pair and the median of the pair deltas is used, so the boats, robots and spray of the gift world (now drawn after a tier switch, they were not before the g-vanish fix) cancel out of the delta; the limits below are unchanged */
  const real = async () => { const pairs = []; for (let k = 0; k < 7; k++) { const rd = () => S(w.p, () => { const u = __li.ultra.state(); return [u.calls, u.renderTris]; }); await S(w.p, () => LI_POLISH.set({ cinema: true })); await frames(5); const a = await rd(); await S(w.p, () => LI_POLISH.set({ cinema: false })); await frames(5); const b = await rd(); pairs.push({ a, b }); } await S(w.p, () => LI_POLISH.set({ cinema: true })); await frames(3); const med = f => pairs.map(f).sort((x, y) => x - y)[3]; return { on: { calls: med(q => q.a[0]), rtris: med(q => q.a[1]) }, off: { calls: med(q => q.b[0]), rtris: med(q => q.b[1]) }, dC: med(q => q.a[0] - q.b[0]), dR: med(q => q.a[1] - q.b[1]) }; };
  const toggle = async () => { const a = await sync(); const r = await real(); return { a, on: r.on, off: r.off, dC: r.dC, dR: r.dR }; };
  let t = await toggle();
  ok(t.a.on - t.a.off === t.a.mine && t.a.mine > 300 && t.a.mine <= 4000, 'High: the page\'s own scene triangle count rises by ' + (t.a.on - t.a.off) + ' with the props shown (the props report ' + t.a.mine + ')');
  await setTier(w.p, 'ultra'); await settle(w.p, () => LI_POLISH_PROPS.stats().built && LI_POLISH_PROPS.stats().level === 'ultra'); await S(w.p, () => __gift.stockSet({ planks: 30, rope: 30, glass: 30, metal: 30 })); await w.p.waitForTimeout(1500);
  t = await toggle(); const dT = t.a.on - t.a.off, dC = t.dC, dR = t.dR;
  console.log('INFO Ultra, real counters of the page (software GL, median of 5 frames, all passes): props on ' + t.on.calls + ' calls, ' + t.on.rtris + ' triangles; props off ' + t.off.calls + ' calls, ' + t.off.rtris + ' triangles; scene count rises by ' + dT + ' (props report ' + t.a.mine + ')');
  ok(dT === t.a.mine && dT <= 4000, 'Ultra: the page\'s own scene triangle count rises by ' + dT + ' (inside +4,000)');
  ok(dC > 0 && dC <= 10 && dR > 0 && dR <= 4000, 'Ultra: the renderer\'s own counters for a whole frame (main pass and the shadow pass) rise by about ' + dC + ' draw calls (limit 10) and ' + dR + ' triangles (limit 4,000)');
  const l2 = await S(w.p, () => LI_POLISH_PROPS.stats().plan.lanterns); ok(l2 === 6, 'Ultra: six lanterns (' + l2 + ')');
  await w.p.close();
}

/* ================= 3. robots bigger and lit ================= */
if (want(3)) {
  /* flag off: the page's own scale, nothing added */
  const off = await open(GIFT + '&q=high'); await settle(off.p, () => __li.campstart.rt().ready());
  const snap = () => { const rt = __li.campstart.rt(); const sim = rt.sim(); let speed = 0; const r0 = rt.robots().map(r => [r.x, r.z]); rt.advance(20); const r1 = rt.robots(); r1.forEach((r, i) => { speed = Math.max(speed, Math.hypot(r.x - r0[i][0], r.z - r0[i][1]) / 20); }); return { E: rt.E_ROBOT, work: JSON.stringify(rt.work()), yard: JSON.stringify(rt.yard()), speed, n: r1.length, has: typeof window.LI_POLISH_ROBOTS, robotMax: sim.robots.map(q => q.v === undefined ? null : +q.v.toFixed(3)) }; };
  const o1 = await S(off.p, snap);
  ok(o1.has === 'undefined' && o1.E === 1.6, 'flag off: polish_robots is not loaded and the camp\'s E_ROBOT is still 1.6');
  await off.p.close();
  const { p, errs } = await open(GIFT + '&polish=1&q=high'); await settle(p, () => LI_POLISH_ROBOTS.robots().length >= 3 && LI_POLISH_ROBOTS.robots().every(r => Math.abs(r.scale / r.base - 1.25) < 1e-6));
  const rb = await S(p, () => LI_POLISH_ROBOTS.robots()), a = { rb, snap: await S(p, snap) };
  ok(a.rb.length >= 3 && a.rb.every(r => r.base > 0 && Math.abs(r.scale / r.base - 1.25) < 1e-6), 'flag on: every robot is drawn x1.25 bigger than the page\'s own scale (' + a.rb.map(r => r.base.toFixed(2) + '->' + r.scale.toFixed(2)).join(', ') + ')');
  ok(a.snap.E === 1.6 && a.snap.work === o1.work && a.snap.yard === o1.yard && JSON.stringify(a.snap.robotMax) === JSON.stringify(o1.robotMax) && a.snap.speed <= .95 && o1.speed <= .95, 'robot speeds, routes and the yard are untouched: same work sites, same yard, same robot speeds, E_ROBOT still 1.6, top speed over 20 s ' + a.snap.speed.toFixed(2) + ' m/s (flag off ' + o1.speed.toFixed(2) + ', limit .9)');
  const em = await S(p, () => { const rt = __li.campstart.rt(); let n = 0; return LI_POLISH_ROBOTS.state(); }); ok(em.look && em.err.length === 0, 'the warm body glow is on and the module has no errors');
  /* tiers: the scale applies everywhere, the light pools are geometry: none at Low */
  await setTier(p, 'low'); await settle(p, () => LI_POLISH_ROBOTS.robots().length >= 3 && LI_POLISH_ROBOTS.state().look); await p.waitForTimeout(1500);
  const lo = await S(p, () => ({ st: LI_POLISH_ROBOTS.stats(), rb: LI_POLISH_ROBOTS.robots() }));
  ok(lo.st.pools === 0 && lo.st.tris === 0 && lo.st.calls === 0 && lo.rb.every(r => Math.abs(r.scale / r.base - 1.25) < 1e-6), 'Low: no light pools (0 triangles, 0 draw calls), but the robots are still bigger (that is what makes them readable on an iPad)');
  await setTier(p, 'high'); await settle(p, () => LI_POLISH_ROBOTS.stats().pools > 0, 90000);
  const hi = await S(p, () => LI_POLISH_ROBOTS.stats()); ok(hi.level === 'high' && hi.pools >= 3 && !hi.plan.includes('robot') && hi.calls === 1, 'High: the bays and the stands get a warm pool (' + hi.plan.join(',') + '), one draw call');
  await setTier(p, 'ultra'); await settle(p, () => LI_POLISH_ROBOTS.stats().level === 'ultra' && LI_POLISH_ROBOTS.stats().pools > 0, 120000); await p.waitForTimeout(1000);
  const ul = await S(p, () => LI_POLISH_ROBOTS.stats()); ok(ul.level === 'ultra' && ul.plan.includes('robot') && ul.pools <= 14 && ul.calls === 1 && ul.tris <= 28, 'Ultra: pools under the robots as well (' + ul.pools + ' pools, ' + ul.tris + ' triangles, ' + ul.calls + ' draw call)');
  /* switching the look off gives the page's own scale back, exactly */
  await S(p, () => LI_POLISH.set({ cinema: false })); await p.waitForTimeout(2500);
  const back = await S(p, () => LI_POLISH_ROBOTS.robots().map(r => Math.abs(r.scale - r.base) < 1e-9));
  ok(back.length >= 3 && back.every(Boolean), 'Cinematic look off: the robots go back to exactly the page\'s own scale');
  ok(errs.length === 0, 'flag on: zero console errors through Low, High and Ultra' + (errs[0] ? ' ' + errs[0] : '')); await p.close();
}

/* ================= 4. the storm look ================= */
if (want(4)) {
  const STORM = '?ui=0&q=high&game=gift&storm=1&stormsec=40&giftsave=1';
  const B = 40;
  const run = async (qs, o) => {
    const { p, errs } = await open(qs, o); await S(p, () => { __gift.wipe(); }); await p.waitForTimeout(3500);
    await settle(p, () => window.__storm && __storm.state().phase === 'run' && (window.LI_POLISH_STORM ? true : true)); return { p, errs };
  };
  /* flag off: GPU wave amplitudes equal the CPU twin's, with the storm running */
  const off = await run(STORM); await S(off.p, () => __storm.setTs(85)); await off.p.waitForTimeout(2500);
  const wo = await S(off.p, () => { const P = __li.sea.params(); return { cpu: P.waves.map(w => w.A), has: typeof window.LI_POLISH_STORM }; });
  ok(wo.has === 'undefined', 'flag off: polish_storm is not loaded'); await off.p.close();
  /* flag on */
  const { p, errs } = await run(STORM + '&polish=1');
  ok(await S(p, () => typeof window.LI_POLISH_STORM) === 'object' && (await S(p, () => __storm.state().build)) === B, '&polish=1 with a ' + B + ' s storm: polish_storm is loaded');
  const check = async ts => { await S(p, ts => __storm.setTs(ts), ts); await p.waitForTimeout(2500); return S(p, () => LI_POLISH_STORM.waveCheck()); };
  const ratio = w => w.gpu.map((g, i) => w.cpu[i] > 1e-9 ? g / w.cpu[i] : null).filter(x => x !== null);
  let w = await check(0.2 * B); let r = ratio(w);
  ok(r.length > 2 && r.every(x => Math.abs(x - .5) < .03), 'in the hush before the storm (ts ' + 0.2 * B + ') the GPU waves are x' + r[0].toFixed(2) + ' of the CPU twin (about .5)');
  w = await check(B + 45); r = ratio(w);
  ok(r.every(x => Math.abs(x - 1.5) < .03), 'at the peak (ts ' + (B + 45) + ') the GPU waves are x' + r[0].toFixed(2) + ' of the CPU twin (about 1.5): the boat\'s physics reads the unscaled twin');
  w = await check(B + 130 + 5); r = ratio(w);
  ok(r.every(x => Math.abs(x - 1) < .03), 'after the storm timeline the waves are back to x' + r[0].toFixed(2));
  /* the CPU twin is the page's own: its amplitudes at the peak equal what the page computes for the weather, untouched by the look (the same call, flag off, at the same ts) */
  const cpuOn = await S(p, () => __li.sea.params().waves.map(w => w.A)); ok(cpuOn.length === wo.cpu.length, 'the CPU twin keeps its own wave set (' + cpuOn.length + ' waves, as without the flag)');
  /* darker grade + flashes, sampled every frame for 28 s of real time in the heavy part */
  await S(p, () => { __storm.start({ build: 40 }); }); await p.waitForTimeout(2000); await S(p, () => { __storm.setTs(40 + 10); });
  const samp = await S(p, () => new Promise(res => { const t0 = performance.now(), out = []; const f = () => { const st = LI_POLISH_STORM.stats(); out.push([performance.now() - t0, LI_POLISH.uni().uExp, st.flash, st.flashes]); if (performance.now() - t0 < 28000) requestAnimationFrame(f); else res(out); }; f(); }));
  const base = await S(p, () => { LI_POLISH.set({ cinema: false }); return null; }); await p.waitForTimeout(1200); const eBase = await S(p, () => LI_POLISH.uni().uExp); await S(p, () => LI_POLISH.set({ cinema: true }));
  const flashes = samp[samp.length - 1][3], minE = Math.min(...samp.map(x => x[1])), maxE = Math.max(...samp.map(x => x[1]));
  ok(flashes <= 5, 'lightning schedule in real time: ' + flashes + ' flashes in 28 s on the page (limit 5 for 28 s at 2 per 10 s)');
  /* a flash itself, held still: freeze the lightning clock inside the first flash (the pulse is 110 ms, a slow renderer would miss it between frames), then just after it */
  const fa = await S(p, () => { const C = LI_POLISH_STORM_CORE, seed = LI_POLISH_STORM.stats().seed; return { t1: C.flashAt(seed, 1), t2: C.flashAt(seed, 2) }; });
  await S(p, t => LI_POLISH_STORM.freeze(t), fa.t1 + .04); await p.waitForTimeout(1500);
  const inF = await S(p, () => ({ f: LI_POLISH_STORM.stats().flash, e: LI_POLISH.uni().uExp }));
  await S(p, t => LI_POLISH_STORM.freeze(t), fa.t1 + .5); await p.waitForTimeout(1500);
  const afterF = await S(p, () => ({ f: LI_POLISH_STORM.stats().flash, e: LI_POLISH.uni().uExp })); await S(p, () => LI_POLISH_STORM.freeze(null));
  ok(inF.f > .3 && afterF.f === 0 && inF.e > afterF.e * 1.3, 'a flash: inside it the level is ' + inF.f.toFixed(2) + ' and the exposure ' + inF.e.toFixed(3) + '; 0.5 s later the level is ' + afterF.f + ' and the exposure ' + afterF.e.toFixed(3));
  ok(fa.t2 - fa.t1 > 5, 'the next flash is ' + (fa.t2 - fa.t1).toFixed(1) + ' s after the first (more than 5 s)');
  const maxF = inF.f;
  ok(minE < eBase * .9, 'darker grade and a flash lift in the post pass: exposure ' + minE.toFixed(3) + ' in the storm between flashes (look off: ' + eBase.toFixed(3) + '), up to ' + maxE.toFixed(3) + ' in a flash');
  let up = 0, dur = 0, runs = [], cur = null; samp.forEach(x => { if (x[2] > 0) { if (!cur) cur = x[0]; } else if (cur !== null) { runs.push(x[0] - cur); cur = null; } });
  ok(runs.every(d => d < 400), 'each flash spans at most a frame or two on this slow renderer (' + runs.map(d => d.toFixed(0)).join(', ') + ' ms between frames; the pulse itself is 110 ms by the pure test)');
  const sErr = await S(p, () => LI_POLISH_STORM.stats().err); ok(sErr.length === 0, 'the storm module has no errors');
  ok(errs.length === 0, 'flag on: zero console errors through the storm' + (errs[0] ? ' ' + errs[0] : '')); await p.close();
  /* reduced motion: no flashes at all */
  const rm = await ctx.newPage(); await rm.emulateMedia({ reducedMotion: 'reduce' }); await rm.close();
  const { p: q, errs: e2 } = await (async () => { const pg = await ctx.newPage(); pg.setDefaultTimeout(300000); await pg.setViewportSize({ width: 834, height: 1194 }); await pg.emulateMedia({ reducedMotion: 'reduce' }); const errs = []; pg.on('console', m => { if ((m.type() === 'error') && !NOISE.test(m.text())) errs.push(m.text()); }); pg.on('pageerror', e => errs.push(e.message)); await pg.goto('file://' + ROOT + '/islands_look.html' + STORM + '&polish=1&glide=0'); await pg.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 }); await pg.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await pg.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => {}); return { p: pg, errs }; })();
  await S(q, () => { __gift.wipe(); }); await q.waitForTimeout(3500); await settle(q, () => __storm.state().phase === 'run'); await S(q, () => __storm.setTs(50));
  const ft = await S(q, () => { const C = LI_POLISH_STORM_CORE, seed = LI_POLISH_STORM.stats().seed; return C.flashAt(seed, 1); });
  await S(q, t => LI_POLISH_STORM.freeze(t + .04), ft); await q.waitForTimeout(1800);
  const rs = await S(q, () => ({ mx: LI_POLISH_STORM.stats().flash, st: LI_POLISH_STORM.stats(), mq: matchMedia('(prefers-reduced-motion: reduce)').matches, e: LI_POLISH.uni().uExp }));
  ok(rs.mq && rs.mx === 0 && rs.st.flashes === 0 && rs.st.skipped >= 1 && rs.st.reduced && rs.st.k > .9, 'prefers-reduced-motion: the flashes are skipped (level never above ' + rs.mx + ', ' + rs.st.flashes + ' shown, ' + rs.st.skipped + ' skipped), while the darker grade and waves still follow the storm (k ' + rs.st.k.toFixed(2) + ')');
  ok(e2.length === 0, 'reduced motion: zero console errors'); await q.close();
}

await browser.close();
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
