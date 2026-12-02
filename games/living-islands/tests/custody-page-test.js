/* THE GIFT, ONE PLANK WITH AN IDENTITY (gate G1), page test (headless chromium, software GL: not a device).
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/custody-page-test.js [only=1,2]
   1 flag OFF is unchanged: no custody script, no ledger, the opening has five floating instances, the save has no custody key, the default look page keeps hash 8d962c0c and 88,790 triangles
   2 phase 1, flag ON: the marked plank is a ledger item; water, tender (a boat within reach), dock (a tender at the landing), yard bay (a carry up the beach); stock counts it exactly once; refused steps change nothing; replay adds nothing
   3 phase 1 save and restore: at water, tender, dock, yard bay the same one plank in the same place after a save and a load (a reload of the page)
   (phases 2 and 3 are added to this file when they are built) */
import { launch, ROOT } from './shoot.js';
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const { browser, ctx } = await launch(); const NOISE = /GL Driver|GPU stall|ReadPixels/;
const SHOTS = process.env.CUSTODY_SHOTS || '';
async function open(qs, o = {}) {
  const p = o.page || await ctx.newPage(); p.setDefaultTimeout(240000); await p.setViewportSize({ width: o.w || 1200, height: o.h || 800 }); const errs = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs + (/glide=/.test(qs) ? '' : '&glide=0'));
  await waitReady(p, qs);
  return { p, errs };
}
async function waitReady(p, qs) {
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  if (/game=gift/.test(qs)) { await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 }); await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); await p.waitForTimeout(2500); }
}
const S = (p, f, a) => p.evaluate(f, a);
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + name + '.png' }); };
const cust = p => S(p, () => ({ st: __custody.state(), items: __custody.ledger().items(), log: __custody.log(), derived: window.LivingIslands.custody.stockCounts(__custody.ledger()), stock: __gift.state().stock, boat: __boat.state().b.load, errs: __gift.phys().state().errs, gerr: __gift.err(), floats: __gift.phys().floats(), counts: __gift.phys().state().counts, mesh: __custody.plankPos() }));
const BASE = '?game=gift&q=low&device=desktop&giftsave=1';
/* a real save and a real reload of the page: the same one plank in the same place, the same counts */
async function reloadCheck(p, qs, label) {
  const b = await cust(p); await S(p, () => __gift.save()); await p.reload(); await waitReady(p, qs); const a = await cust(p);
  ok(a.st && a.st.place === b.st.place && a.items.length === 1 && JSON.stringify(a.items) === JSON.stringify(b.items), label + ': after a save and a reload plank-001 is the same one item in the same place (' + (a.st && a.st.place) + ')');
  ok(a.stock.planks === b.stock.planks && a.boat.planks === b.boat.planks && a.derived.planks === b.derived.planks, label + ': the stock, the boat load and the derived stock are the same (stock ' + a.stock.planks + ', boat ' + a.boat.planks + ', derived ' + a.derived.planks + ')');
  ok(a.st.probs.length === 0 && a.st.errs.length === 0 && a.log.length >= b.log.length && a.mesh.visible, label + ': audit agrees, no custody error, the mesh is drawn' + (a.st.errs[0] ? ' ' + a.st.errs[0] : ''));
  return a;
}

/* ================= 1. flag off ================= */
if (want(1)) {
  const { p, errs } = await open(BASE);   /* no custody flag */
  const r = await S(p, () => ({ cu: typeof window.LI_CUSTODY, h: typeof window.__custody, scripts: [...document.scripts].map(s => s.src).filter(s => /custody/.test(s)).length, snap: Object.keys(__gift.phys().snapshot()), floats: __gift.phys().state().counts.floats, gerr: __gift.err(), perr: __gift.phys().state().errs, mk: __gift.phys().state().marker }));
  ok(r.cu === 'undefined' && r.h === 'undefined' && r.scripts === 0, 'flag off: no custody script is loaded and no custody global exists');
  ok(!r.snap.includes('cust'), 'flag off: the physical save has no custody key (' + r.snap.join(',') + ')');
  ok(r.floats === 5 && r.mk && (r.mk.tag === 'float' || r.mk.tag === 'spares'), 'flag off: the opening shows five floating instances (marker: ' + (r.mk && r.mk.tag) + ')');
  ok(errs.length === 0 && r.gerr.length === 0 && r.perr.length === 0, 'flag off: zero console errors, zero gift and physical errors' + (errs[0] ? ' ' + errs[0] : ''));
  await p.close();
  const { p: q } = await open('?game=gift&q=low&device=desktop&custody=0'); const r0 = await S(q, () => typeof window.LI_CUSTODY); ok(r0 === 'undefined', 'custody=0 is the same as no flag'); await q.close();
  const o = await open('?ui=0&q=high&seed=1122&custody=1'); const r2 = await S(o.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris, cu: typeof window.LI_CUSTODY })); ok(r2.hash === '8d962c0c' && r2.tris === 88790 && r2.cu === 'undefined', 'the default look page is unchanged even with the flag in the URL (hash ' + r2.hash + ', ' + r2.tris + ' triangles, no custody script)'); await o.p.close();
  const o2 = await open('?ui=0&q=high&seed=1122'); const r3 = await S(o2.p, () => ({ hash: __li.hashStatic(), tris: __li.stats().tris })); ok(r3.hash === '8d962c0c' && r3.tris === 88790, 'the default look page: hash ' + r3.hash + ', ' + r3.tris + ' triangles'); await o2.p.close();
}

/* ================= 2. phase 1: the plank from the water to the yard bay ================= */
if (want(2) || want(3)) {
  const { p, errs } = await open(BASE + '&custody=1&dev=1');
  let c = await cust(p);
  ok(c.st && c.st.place === 'water' && c.items.length === 1 && c.items[0].id === 'plank-001' && c.items[0].kind === 'plank', 'flag on: the marked plank is the one ledger item and it is in the water');
  const f0 = c.floats.find(f => f.id === c.st.pose.floatId);
  ok(f0 && !f0.gone && f0.kind === 'planks' && c.counts.floats === 4, 'it is the first floating plank, drawn as its own mesh (the instanced floats show four, not five)');
  ok(c.mesh.visible && Math.hypot(c.mesh.x - f0.x, c.mesh.z - f0.z) < .01, 'its mesh is where the float is, on the water');
  ok(c.derived.planks === 0 && c.stock.planks === 0 && c.log.length === 1, 'the plank is not in any stock: derived stock 0, game stock 0, one log line');
  const dev = await S(p, () => (document.getElementById('custody-dev') || {}).textContent || ''); ok(/plank-001 @ water/.test(dev) && /audit: ok/.test(dev), 'the developer overlay shows the ledger state, the plank place and the log');
  await shot(p, 'p1-01-water');
  if (want(3)) { c = await reloadCheck(p, BASE + '&custody=1&dev=1', 'in the water'); const f = c.floats.find(q => q.id === c.st.pose.floatId); ok(Math.hypot(c.mesh.x - f.x, c.mesh.z - f.z) < .01 && c.counts.floats === 4, 'in the water: the mesh is at the saved float position and the instances show four'); }
  /* nobody acts: nothing moves */
  await S(p, () => __gift.phys().advance(120)); c = await cust(p); ok(c.st.place === 'water' && c.log.length === 1, 'two minutes with nobody acting: the plank is still in the water, no log line added');
  /* a boat too far away loads nothing */
  await S(p, ([x, z]) => { __boat.teleport(x - 5, z, 0, 'drive'); __gift.phys().advance(.6); }, [f0.x, f0.z]); c = await cust(p);
  ok(c.st.place === 'water' && Object.values(c.boat).reduce((a, b) => a + b, 0) === 0, 'a boat five metres away does not load it');
  /* row over it */
  await S(p, ([x, z]) => { __boat.teleport(x, z, 0, 'drive'); __gift.phys().advance(.6); }, [f0.x, f0.z]); c = await cust(p);
  ok(c.st.place === 'tender' && c.boat.planks === 1 && c.stock.planks === 0 && c.derived.planks === 0, 'rowing over it: the ledger says tender, the boat load holds one plank, the stock none');
  ok(c.st.probs.length === 0 && c.log.length === 2 && c.log[1].type === 'transfer' && c.log[1].from === 'water' && c.log[1].to === 'tender', 'audit agrees; the log has the water to tender transfer with its cause: ' + (c.log[1] && c.log[1].cause));
  await S(p, () => __gift.phys().advance(.4)); c = await cust(p); ok(c.mesh.parent !== 'physical' && c.mesh.visible, 'the plank mesh is parented to the boat (it moves with the boat): parent ' + c.mesh.parent);
  const w0 = await S(p, () => __custody.plankPos()); await S(p, () => { const b = __boat.state().b; __boat.teleport(b.x + 3, b.z + 3, b.yaw, 'drive'); __boat.advance(.5); __gift.phys().advance(.4); }); const w1 = await S(p, () => __custody.plankPos()); ok(Math.hypot(w1.x - w0.x, w1.z - w0.z) > 2.5, 'when the boat moves three metres the plank moves with it (' + Math.hypot(w1.x - w0.x, w1.z - w0.z).toFixed(2) + ' m)');
  await shot(p, 'p1-02-tender');
  if (want(3)) { c = await reloadCheck(p, BASE + '&custody=1&dev=1', 'on the tender'); }
  /* the other floats still load as before: the count path is unchanged for them */
  const f1 = c.floats.find(f => f.kind === 'planks' && !f.gone); await S(p, ([x, z]) => { __boat.teleport(x, z, 0, 'drive'); __gift.phys().advance(.6); }, [f1.x, f1.z]); c = await cust(p);
  ok(c.boat.planks === 2 && c.st.place === 'tender' && c.log.length === 2 && c.items.length === 1, 'another floating plank loads by count only: the boat holds two, there is still one plank-001 and no new log line');
  /* unload at the beach landing: the tender at the landing */
  if (want(3)) { /* save while on the tender, below */ }
  await S(p, () => { const l = __boat.landings().find(l => l.id === 'beach'); __boat.teleport(l.berth.x, l.berth.z, l.berth.yaw, 'drive'); __gift.phys().advance(.3); __boat.dockHere(); __boat.advance(2); });
  c = await cust(p); const mode = await S(p, () => __boat.state().mode);
  await S(p, () => { __boat.unload(); __gift.closeCard(); __gift.phys().advance(.2); }); c = await cust(p);
  ok(c.st.place === 'dock' && c.stock.planks === 1 && c.boat.planks === 0 && c.derived.planks === 0, 'unloaded at the landing (mode ' + mode + '): plank-001 is on the dock, the other plank is in the stock (1), the plank is NOT in the stock yet');
  ok(c.st.probs.length === 0 && c.log[c.log.length - 1].to === 'dock', 'audit agrees and the log ends with tender to dock');
  await S(p, () => __gift.phys().advance(1.5)); await shot(p, 'p1-03-dock');
  if (want(3)) { c = await reloadCheck(p, BASE + '&custody=1&dev=1', 'on the dock'); }
  c = await cust(p); const d0 = await S(p, () => __custody.state().pose.dock); ok(Math.hypot(c.mesh.x - d0.x, c.mesh.z - d0.z) < .05, 'after the glide the plank lies at the dock spot');
  /* a second unload with nothing aboard changes nothing */
  const logN = c.log.length; await S(p, () => { __boat.unload(); __gift.closeCard(); }); c = await cust(p); ok(c.log.length === logN && c.st.place === 'dock', 'a second unload with nothing aboard changes nothing');
  /* carry up the beach */
  const tg = await S(p, () => __gift.phys().targets().filter(t => t.id === 'pplank001').length); ok(tg === 1, 'the plank on the dock is a target to hold');
  await S(p, () => { __custody.startCarryUp(false); __gift.phys().advance(3); }); c = await cust(p); ok(c.st.carry && c.st.place === 'dock', 'nobody holding: the carry does not move (the plank is still on the dock) after three seconds');
  const m0 = await S(p, () => __custody.plankPos()); ok(Math.hypot(m0.x - d0.x, m0.z - d0.z) < .05, 'and the plank has not moved from the dock spot');
  await S(p, () => { __gift.phys().hold('pplank001'); __gift.phys().advance(4); }); const m1 = await S(p, () => __custody.plankPos()); c = await cust(p); ok(Math.hypot(m1.x - d0.x, m1.z - d0.z) > 2 && c.st.place === 'dock', 'while held it is carried (' + Math.hypot(m1.x - d0.x, m1.z - d0.z).toFixed(1) + ' m from the dock) and its custody stays "dock"');
  await shot(p, 'p1-04-carry');
  if (want(3)) { c = await reloadCheck(p, BASE + '&custody=1&dev=1', 'mid-carry up the beach'); ok(c.st.place === 'dock' && !c.st.carry, 'mid-carry: custody is still the dock (the hands are free after a load), the plank lies at the dock spot'); }
  await S(p, () => { __custody.startCarryUp(false); __gift.phys().hold('pplank001'); __gift.phys().advance(90); __gift.phys().hold(null); }); c = await cust(p);
  ok(c.st.place === 'yard_bay' && c.stock.planks >= 1 && c.derived.planks === 1 && c.st.probs.length === 0, 'carried to the yard bench: plank-001 is in the yard bay, the stock holds it once (stock ' + c.stock.planks + '), derived stock 1');
  ok(c.counts.heaps.planks === c.stock.planks - 1, 'the heap draws one piece fewer than the stock: plank-001 is its own mesh, not a heap piece too (stock ' + c.stock.planks + ', heap pieces ' + c.counts.heaps.planks + ')');
  const rk = await S(p, () => __custody.rackSpot()); ok(Math.hypot(c.mesh.x - rk.x, c.mesh.z - rk.z) < .05 && c.mesh.y > 0, 'its mesh lies on the bench');
  ok(c.log.map(e => e.type + ':' + (e.to || '')).join(' ') === 'add:water transfer:tender transfer:dock transfer:yard_bay', 'the whole log is add, then water, tender, dock, yard bay: ' + c.log.map(e => e.to).join(','));
  await shot(p, 'p1-05-bay');
  if (want(3)) { c = await reloadCheck(p, BASE + '&custody=1&dev=1', 'in the yard bay'); ok(c.counts.heaps.planks === c.stock.planks - 1, 'in the yard bay: the heap draws one piece fewer than the stock again after the load'); }
  /* nothing happens for a long time: no duplicate, no loss */
  const before = JSON.stringify(c.log); await S(p, () => __gift.phys().advance(180)); c = await cust(p); ok(JSON.stringify(c.log) === before && c.stock.planks >= 1 && c.st.place === 'yard_bay' && c.items.length === 1, 'three minutes with the robots working the dock: the same log, plank-001 still in the bay, never taken as a count unit (stock ' + c.stock.planks + '), still one plank');
  const e2 = await S(p, () => __gift.phys().state().errs.concat(__gift.err(), __custody.state().errs)); ok(errs.length === 0 && e2.length === 0, 'zero console errors and zero page errors through the whole chain' + (errs[0] ? ' ' + errs[0] : '') + (e2[0] ? ' ' + e2[0] : ''));
  const logFull = c.log, stockEnd = c.stock;
  await p.close();
}
await browser.close(); console.log('\n' + (n - fails) + ' of ' + n + ' checks passed'); process.exit(fails ? 1 : 0);
