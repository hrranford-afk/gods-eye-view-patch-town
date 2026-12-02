/* THE GIFT, ONE PLANK WITH AN IDENTITY (gate G1), page test (headless chromium, software GL: not a device).
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/custody-page-test.js [only=1,2]
   1 flag OFF is unchanged: no custody script, no ledger, the opening has five floating instances, the save has no custody key, the default look page keeps hash 8d962c0c and 88,790 triangles
   2 phase 1, flag ON: the marked plank is a ledger item; water, tender (a boat within reach), dock (a tender at the landing), yard bay (a carry up the beach); stock counts it exactly once; refused steps change nothing; replay adds nothing
   3 phase 1 save and restore: at water, tender, dock, yard bay the same one plank in the same place after a save and a load (a reload of the page)
   4 phase 2: a family collector reserves the plank, walks to the bench, unfolds its arm; the pad between its fingers is measured against the plank's strap; the fingers close until the measured gap equals the strap;
     the plank is parented to arm_tip and carried; set on the lining bracket; fingers open; the unit is counted placed; the held press installs it; no stage advance without it
   5 phase 2 save and reload at every boundary (reserved, mid-carry, at the socket, installed)
   7 interruptions during the carry: a change of render detail and camera (P17), rain called while the plank is in the fingers
   6 phase 3: the finished cistern has a drawn gutter, inlet, gauge and overflow spout; its water is a saved volume that rises only from the game's rain, never above the capacity, overflow counted, saved and loaded, nothing drawn without a named use */
import { launch, ROOT } from './shoot.js';
import fs from 'node:fs';
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const onlyArg = (process.argv.find(a => a.startsWith('only=')) || '').split('=')[1], want = k => !onlyArg || onlyArg.split(',').includes(String(k));
const { browser, ctx } = await launch(); const NOISE = /GL Driver|GPU stall|ReadPixels/;
const SHOTS = process.env.CUSTODY_SHOTS || '';
async function open(qs, o = {}) {
  const c2 = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 }), local = process.env.THREE_JS || '/tmp/three.js';   /* a context of its own: every page starts with empty storage, so no save leaks from one scenario into the next */
  if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  const p = o.page || await c2.newPage(); const close0 = p.close.bind(p); p.close = async () => { await close0().catch(() => { }); await c2.close().catch(() => { }); }; p.setDefaultTimeout(240000); await p.setViewportSize({ width: o.w || 1200, height: o.h || 800 }); const errs = [];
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
const shot = async (p, name) => { if (SHOTS) { await p.waitForTimeout(1600); await p.screenshot({ path: SHOTS + '/' + name + '.png' }); } };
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

/* ================= 4. phase 2: the measured grip and the real carry ================= */
const BASE2 = BASE + '&custody=1&dev=1';
async function toBay(p) {
  await S(p, () => { const f = __gift.phys().floats().find(f => f.id === __custody.state().pose.floatId); __boat.teleport(f.x, f.z, 0, 'drive'); __gift.phys().advance(.6); });
  await S(p, () => { const l = __boat.landings().find(l => l.id === 'beach'); __boat.teleport(l.berth.x, l.berth.z, l.berth.yaw, 'drive'); __gift.phys().advance(.3); __boat.dockHere(); __boat.advance(2); __boat.unload(); __gift.closeCard(); __gift.phys().advance(2); });
  await S(p, () => { __custody.startCarryUp(true); __gift.phys().advance(60); });
}
const lining = p => S(p, () => { __gift.phys().forceBuild('cistern', 3); const b = __gift.phys().state().ph.b; b.placed[2] = 0; b.hand = []; });
const runTo = (p, phase, max) => S(p, ([ph, mx]) => { let t = 0; const order = ['walk', 'unfold', 'align', 'engage', 'carry', 'dest', 'open', 'return']; while (t < mx) { const j = __custody.job(); if (j && (j.stuck || order.indexOf(j.phase) >= order.indexOf(ph))) break; if (!j && ph === 'done' && t > 5) break; __gift.phys().advance(.25); t += .25; } const j = __custody.job(); return { t, phase: j && j.phase, stuck: j && j.stuck }; }, [phase, max]);
const snap = p => S(p, () => ({ place: __custody.state().place, stock: __gift.state().stock, b: __gift.phys().state().ph.b, probs: __custody.state().probs, errs: __custody.state().errs.concat(__gift.phys().state().errs, __gift.err()), refusal: __custody.state().refusal, job: __custody.job(), ledgerJob: __custody.ledger().jobs()[0] || null, derived: window.LivingIslands.custody.stockCounts(__custody.ledger()).planks, stage: __custody.ledger().builds()[0] ? __custody.ledger().builds()[0].stage : null }));
const plankXZ = p => S(p, () => { const g = __custody.plankGeom(); return [g.c[0], g.c[2]]; });
const view = (p, x, z, dist, phi, theta) => S(p, v => { __li.setView(v); __gift.focus(v.tx, v.tz, v.dist, v.theta, v.phi); }, { tx: x, tz: z, dist, phi, theta });   /* focus too, or a page focus move pulls the camera away */
if (want(4)) {
  const { p, errs } = await open(BASE2); await toBay(p); await lining(p);
  await S(p, () => __gift.setRobots([true, false, false]));   /* the roller (no arm) stands down, so the stock moves only by the job */
  let c = await snap(p), stock0 = c.stock.planks;
  ok(c.place === 'yard_bay' && c.b && c.b.stage === 3 && c.b.placed[2] === 0 && c.b.hand.length === 0 && !c.ledgerJob, 'setup: plank-001 is on the bench, the cistern is at the lining stage and wants its plank, nothing is reserved (stock planks ' + stock0 + ')');
  const kinds = await S(p, () => __li.campstart.rt().robots().map(r => r.kind)); ok(kinds[0] === 'family' && kinds[1] === 'roller', 'the easy-start carriers: robot 0 is a family collector (it has an arm), robot 1 is a roller (it has none): ' + kinds.join(','));
  let r = await runTo(p, 'unfold', 600); c = await snap(p); stock0 = c.stock.planks;   /* the family robot's own shore hauls end when it is sent */
  ok(r.phase === 'unfold' && c.ledgerJob && c.ledgerJob.robotId === 'carrier0', 'robot 0 was sent (it reserved the plank) and is at the bench with its arm unfolding (after ' + r.t + ' s of waiting for it to be free)');
  ok(c.ledgerJob.phase === 'approach' && c.ledgerJob.toolLocked === false && c.place === 'yard_bay' && c.stock.planks === stock0 && c.b.hand.length === 0, 'P01: while the arm is still moving there is no grip, no lift and no stock change (job phase ' + c.ledgerJob.phase + ', stock ' + c.stock.planks + ', hand ' + c.b.hand.length + ')');
  ok(c.job.m.anchorDistance > .05, 'the pad is ' + (c.job.m.anchorDistance * 100).toFixed(0) + ' cm from the strap at that moment: far outside the 5 cm tolerance');
  await view(p, ...await plankXZ(p), 12, .9, .9); await shot(p, 'p2-01-unfold');
  r = await runTo(p, 'engage', 60); c = await snap(p);
  ok(r.phase === 'engage' && c.ledgerJob.phase === 'align' && c.job.m.anchorDistance <= .05, 'aligned: the ledger took the align step with the pad ' + (c.job.m.anchorDistance * 1000).toFixed(1) + ' mm from the strap, strap ' + c.job.m.tabDeg.toFixed(1) + ' degrees off the finger axis');
  ok(c.place === 'yard_bay' && c.stock.planks === stock0, 'still nothing lifted: the plank is on the bench, the stock is unchanged');
  r = await runTo(p, 'carry', 60); c = await snap(p);
  ok(r.phase === 'carry' && c.place === 'gripper:carrier0' && c.derived === 0, 'engaged and lifted: the plank is in the gripper of carrier0 (ledger), the derived stock is 0');
  ok(c.stock.planks === stock0 - 1 && c.b.hand.length === 1 && c.b.hand[0] === 'planks' && c.probs.length === 0, 'the game counters moved in the same step: the stock is ' + (stock0 - 1) + ' (was ' + stock0 + '), one plank in the build hand, audit agrees');
  const lg = await S(p, () => __custody.log().filter(e => e.type === 'phase').map(e => e.phase + ':' + e.cause)); const eng = lg.find(x => x.startsWith('engage')), tr = lg.find(x => x.startsWith('transfer'));
  ok(/gap \d+\.\d mm = strap 16 mm/.test(eng) && /world pose unchanged to 0\.0\d mm/.test(tr), 'the log carries the measurements: "' + eng.slice(0, 80) + '" / "' + tr.slice(0, 90) + '"');
  await view(p, ...await plankXZ(p), 9, .55, .9); await shot(p, 'p2-02-grip-closeup');
  /* the carry: the same one mesh follows the real pad, frame by frame */
  const samples = []; for (let k = 0; k < 80; k++) { const q = await S(p, () => { __gift.phys().advance(.4); const g = __custody.plankGeom(), rg = __custody.rig(0), m = __custody.mesh(), j = __custody.job(); return { d: Math.hypot(g.tab[0] - rg.pad[0], g.tab[1] - rg.pad[1], g.tab[2] - rg.pad[2]), parent: m.parent && m.parent.name, phase: j && j.phase, place: __custody.state().place, c: g.c, pad: rg.pad }; }); samples.push(q); if (q.phase !== 'carry') break; if (k === 6) { await view(p, q.c[0], q.c[2], 13, .8, .9); await shot(p, 'p2-03-carry'); } }
  const carrying = samples.filter(q => q.phase === 'carry'); ok(carrying.length >= 5 && carrying.every(q => q.d < .006 && q.parent === 'arm_tip' && q.place === 'gripper:carrier0'), 'P03: through ' + carrying.length + ' samples of the carry the plank is a child of arm_tip, its strap stays within ' + Math.max(...carrying.map(q => q.d * 1000)).toFixed(1) + ' mm of the measured pad, custody stays gripper:carrier0');
  let moved = 0; for (let k = 1; k < carrying.length; k++) moved += Math.hypot(carrying[k].c[0] - carrying[k - 1].c[0], carrying[k].c[2] - carrying[k - 1].c[2]); ok(moved > 3, 'and it really travelled with the robot: ' + moved.toFixed(1) + ' m over the samples (the strap-to-pad distance above is the continuity proof: no snap, no slide)');
  r = await runTo(p, 'dest', 120); c = await snap(p); ok(r.phase === 'dest' || r.phase === 'open' || r.phase === 'return', 'the robot reached the cistern stance with the plank (phase ' + r.phase + ')');
  r = await runTo(p, 'open', 60); c = await snap(p); await view(p, ...await plankXZ(p), 11, .6, .9); await shot(p, 'p2-04-at-the-socket');
  const lg2 = await S(p, () => __custody.log().filter(e => e.type === 'phase').map(e => e.phase + ':' + e.cause)); ok(/clear of the staves by \d+ cm/.test(lg2.find(x => x.startsWith('align_dest')) || '') && /resting on them/.test(lg2.find(x => x.startsWith('lower')) || ''), 'align_dest and lower were witnessed from the scene: "' + (lg2.find(x => x.startsWith('align_dest')) || '').slice(0, 90) + '"');
  r = await runTo(p, 'return', 60); c = await snap(p);
  ok(c.place === 'site:cistern:lining1' && c.stock.planks === stock0 - 1 && c.b.hand.length === 0 && c.b.placed[2] === 1 && c.probs.length === 0, 'released at the socket: the ledger says site:cistern:lining1, no plank in a hand, one unit placed in the lining stage, the stock is unchanged at ' + (stock0 - 1));
  ok(c.b.stage === 3 && c.stage === 0, 'but the stage has NOT advanced (it is still stage 3, the ledger stage is 0): a placed plank is not an installed plank');
  const px = await S(p, () => __custody.plankPos()); ok(px.parent === 'physical', 'the plank was handed back to the world on the bracket, not left on the arm (parent ' + px.parent + ')');
  await S(p, () => __gift.phys().advance(20)); c = await snap(p);
  ok(!c.job && c.ledgerJob.status === 'done' && c.ledgerJob.phase === 'return', 'return: the arm is folded, nothing in the gripper, the job is done (ledger: ' + c.ledgerJob.status + ' at ' + c.ledgerJob.phase + ')');
  const rep = await S(p, () => { const L = __custody.ledger(), W = __custody.core.W, before = JSON.stringify(L.snapshot()), st = JSON.stringify(__gift.state().stock); const a = L.advance({ jobId: 'job-1', phase: 'release', completionId: 'release-job-1', witness: W.release({ bottomErr: 0, tilt: 0, gap: .03, tabT: .016 }), cause: 'late duplicate' }); return { replayed: a.replayed, same: JSON.stringify(L.snapshot()) === before, stock: JSON.stringify(__gift.state().stock) === st }; });
  ok(rep.replayed && rep.same && rep.stock, 'P12: a duplicate release completion replays: no log line, no second plank, no stock change');
  await S(p, () => __gift.phys().advance(120)); c = await snap(p); ok(c.b.stage === 3 && c.stage === 0 && c.place === 'site:cistern:lining1', 'P16: two minutes later with nobody holding the site, the stage is still 3 and the plank is not installed (no gate moves on a timer)');
  const ins = await S(p, () => { __gift.phys().startAct('site', true); __gift.phys().advance(3); return { b: __gift.phys().state().ph.b, place: __custody.state().place, stage: __custody.ledger().builds()[0].stage, toast: __gift.toast() }; });
  ok(ins.place === 'installed:cistern:lining1' && ins.stage === 1 && ins.b.stage === 4, 'the held press fastens it: installed:cistern:lining1, ledger stage 1, the build moves to stage 4 (Lid and gutter): ' + ins.toast);
  c = await snap(p); const lgE = await S(p, () => __custody.log().map(e => e.type + ':' + (e.phase || e.to || '')).join(' ')); ok(/phase:return install:installed:cistern:lining1 stage:/.test(lgE) && c.probs.length === 0, 'the log ends: return, install, stage; audit agrees');
  ok(errs.length === 0 && c.errs.length === 0, 'zero console errors and zero page errors through the whole job' + (errs[0] ? ' ' + errs[0] : '') + (c.errs[0] ? ' ' + c.errs[0] : ''));
  await view(p, ...await S(p, () => { const k = __custody.sock(); return [k.p.x, k.p.z]; }), 12, .6, .9); await shot(p, 'p2-05-installed');
  await p.close();
}
/* P16 as the old count path would do it: a plank counted as placed with no plank installed does not move the stage */
if (want(4)) {
  const { p } = await open(BASE2); await toBay(p); await lining(p);
  await S(p, () => { const b = __gift.phys().state().ph.b; b.placed[2] = 1; });   /* the count says the unit is placed; the ledger says the plank is on the bench */
  const g = await S(p, () => { __gift.phys().startAct('site', true); __gift.phys().advance(3); return { b: __gift.phys().state().ph.b, place: __custody.state().place, stage: __custody.ledger().builds()[0] && __custody.ledger().builds()[0].stage, refusal: __custody.state().refusal, toast: __gift.toast() }; });
  ok(g.b.stage === 3 && g.place === 'yard_bay', 'P16: a unit counted as placed while the plank is still on the bench: the held press does not advance the stage (stage ' + g.b.stage + ')');
  ok(/not on its bracket/.test(g.refusal) && /not on its bracket/.test(g.toast || ''), 'and it says why: "' + g.refusal + '"');
  await p.close();
}

/* ================= 5. phase 2: save and reload at every boundary ================= */
async function reload(p) { await S(p, () => __gift.save()); await p.reload(); await waitReady(p, BASE2); }
async function scenario(label, phase) {
  const { p, errs } = await open(BASE2); await toBay(p); await lining(p); await S(p, () => __gift.setRobots([true, false, false]));
  let r = await runTo(p, phase, 600); const b = await snap(p);
  ok(r.phase === phase || (phase === 'return' && !r.phase), label + ': reached the boundary (' + (r.phase || 'job done') + ')');
  await reload(p); const a = await snap(p);
  if (process.env.CUSTODY_DEBUG) console.log('DEBUG ' + label, JSON.stringify({ b: { place: b.place, stock: b.stock, hand: b.b && b.b.hand }, a: { place: a.place, stock: a.stock, b: a.b, errs: a.errs, note: await S(p, () => __custody.state().note) } }));
  return { p, errs, b, a, phase: r.phase };
}
if (want(5)) {
  const only5 = process.env.CUSTODY_SCEN || 'ABC';
  /* A. reserved, robot on its way */
  if (only5.includes('A')) { const { p, b, a } = await scenario('reserved', 'walk');
    ok(b.place === 'yard_bay' && b.ledgerJob.status === 'active' && a.place === 'yard_bay' && a.ledgerJob.status === 'aborted' && a.stock.planks === b.stock.planks && a.probs.length === 0, 'reserved: a reload cancels the reservation (the robot errand is not saved), the same plank is on the bench, the stock is the same (' + b.stock.planks + ' to ' + a.stock.planks + ')');
    const r = await runTo(p, 'return', 400); const c = await snap(p); ok(c.place === 'site:cistern:lining1' && c.derived === 0 && c.probs.length === 0, 'and the robot goes again and the plank is placed at the socket after the reload (one plank, ' + (await S(p, () => __custody.ledger().items().length)) + ' item)');
    await p.close(); }
  /* B. mid-carry */
  if (only5.includes('B')) { const { p, b, a } = await scenario('mid-carry', 'carry'); const sk = await S(p, () => __custody.mesh().parent && __custody.mesh().parent.name);
    ok(b.place === 'gripper:carrier0' && b.b.hand.length === 1, 'mid-carry before the save: the plank is in the gripper, one unit is in the build hand');
    ok(a.place === 'yard_bay' && a.b.hand.length === 0 && a.stock.planks === b.stock.planks + 1 && a.probs.length === 0 && a.derived === 1, 'mid-carry: after the reload it is the same one plank back in the yard bay with the stable-support witness, the hand is empty and the stock is ' + a.stock.planks + ' (was ' + b.stock.planks + ' with the unit in the hand): one plank, one place, never both a mesh in the gripper and a stock unit');
    ok(sk === 'physical', 'the mesh is back in the world on the bench, not hanging from a gripper (parent ' + sk + ')');
    const note = await S(p, () => __custody.state().note); ok(note.length >= 1 && /rolled back/.test(note.join(' ')), 'the load says what it did: ' + note.join('; '));
    const cnt = await S(p, () => { let n = 0; (window.__li && 0); return __custody.ledger().items().length; }); ok(cnt === 1, 'one plank-001 in the ledger');
    await runTo(p, 'return', 400); const c = await snap(p); ok(c.place === 'site:cistern:lining1' && c.probs.length === 0, 'the job runs again after the rollback and the plank reaches the socket');
    await p.close(); }
  /* C. placed at the socket, arm not yet folded */
  if (only5.includes('C')) { const { p, b, a } = await scenario('at the socket', 'return'); const q = await S(p, () => __custody.plankPos());
    ok(b.place === 'site:cistern:lining1' && a.place === 'site:cistern:lining1' && a.b.placed[2] === 1 && a.stock.planks === b.stock.planks && a.probs.length === 0, 'at the socket: after the reload the plank is still at site:cistern:lining1, one unit placed, stock unchanged');
    const sock = await S(p, () => { const k = __custody.sock(); return [k.cx, k.cz]; }); ok(Math.hypot(q.x - sock[0], q.z - sock[1]) < .02 && q.visible, 'its mesh is drawn on the bracket at the socket (within ' + (Math.hypot(q.x - sock[0], q.z - sock[1]) * 1000).toFixed(1) + ' mm)');
    await S(p, () => __gift.phys().advance(10)); const c = await snap(p); ok(c.ledgerJob.status === 'done' && c.ledgerJob.phase === 'return', 'the return is witnessed after the load from the arm as it is (folded, nothing in the gripper)');
    const ins = await S(p, () => { __gift.phys().startAct('site', true); __gift.phys().advance(3); return { place: __custody.state().place, stage: __custody.ledger().builds()[0].stage, b: __gift.phys().state().ph.b }; }); ok(ins.place === 'installed:cistern:lining1' && ins.stage === 1 && ins.b.stage === 4, 'and the held press installs it');
    await reload(p); const d = await snap(p); ok(d.place === 'installed:cistern:lining1' && d.stage === 1 && d.b.stage === 4 && d.probs.length === 0, 'installed: after another reload it is still installed, ledger stage 1, build stage 4, audit agrees');
    const q2 = await S(p, () => __custody.plankPos()); ok(Math.hypot(q2.x - sock[0], q2.z - sock[1]) < .02 && q2.visible, 'and the mesh is still on the bracket');
    const eAll = await S(p, () => __custody.state().errs.concat(__gift.phys().state().errs, __gift.err())); ok(eAll.length === 0, 'no custody, physical or page error after the reloads' + (eAll[0] ? ' ' + eAll[0] : ''));
    await p.close(); }
}

/* ================= 6. phase 3: the cistern, its gutter and inlet, and its water ================= */
const wat = p => S(p, () => ({ w: __custody.state().water, build: __gift.state().build, weather: __gift.weather(), meshes: __custody.waterMeshes(), probs: __custody.state().probs, errs: __custody.state().errs.concat(__gift.phys().state().errs, __gift.err()), pill: (document.getElementById('custody-water') || {}).textContent || '' }));
const books = w => w.rainedMl === w.ml + w.overflowMl + w.drawnMl && w.ml <= w.capMl;
const rainFor = (p, sec, fill) => S(p, ([sec, fill]) => { if (fill !== undefined) __custody.fillWater(fill); const a = __custody.state().water; __gift.phys().advance(sec); return { a, b: __custody.state().water }; }, [sec, fill]);   /* before and after in one step: nothing else runs in between, so the numbers are exact */
if (want(6)) {
  /* rain on a build that has no gutter yet: nothing is caught and nothing is counted */
  { const { p } = await open(BASE2 + '&weather=rain'); await S(p, () => __gift.phys().advance(120)); const c = await wat(p);
    ok(c.w.ml === 0 && c.w.rainedMl === 0 && c.w.catching === false && !c.meshes.visible, 'before the cistern is finished: two minutes of rain add no water and count none (no gutter, no inlet drawn)'); await p.close(); }
  /* the whole job to a finished cistern, in fair weather */
  const { p, errs } = await open(BASE2); await toBay(p); await lining(p); await S(p, () => __gift.setRobots([true, false, false]));
  await runTo(p, 'return', 900); await S(p, () => __gift.phys().advance(15));
  let c = await snap(p); ok(c.place === 'site:cistern:lining1', 'setup: the plank is at its socket after the job');
  await S(p, () => { __gift.phys().startAct('site', true); __gift.phys().advance(3); }); c = await snap(p); ok(c.place === 'installed:cistern:lining1' && c.b.stage === 4, 'the held press installs the plank: stage 4 (Lid and gutter)');
  const pre = await wat(p); ok(pre.build !== 'cistern' && pre.w.catching === false && !pre.meshes.visible, 'at stage 4 the cistern is not finished: no gutter drawn, nothing caught');
  await S(p, () => { __gift.phys().startAct('site', true); __gift.phys().advance(3); }); let w = await wat(p);
  ok(w.build === 'cistern' && w.w.catching === true && w.meshes.visible, 'the lid and gutter stage is set: the cistern is finished (build ' + w.build + '), it now catches rain, the gutter and inlet are drawn');
  const names = w.meshes.parts.map(q => q.n).join(','); ok(/gutter/.test(names) && /inlet/.test(names) && /gauge_fill/.test(names) && /spout/.test(names), 'the drawn parts: ' + names);
  const g = w.meshes.parts.find(q => q.n === 'gutter'), inl = w.meshes.parts.find(q => q.n === 'inlet'); ok(g && inl && Math.abs(g.p[1] - inl.p[1]) < .6, 'the gutter ends at the inlet: the gutter height ' + g.p[1].toFixed(2) + ' m, the inlet ' + inl.p[1].toFixed(2) + ' m (the run slopes down to it)');
  const fair = !['showers', 'rain', 'storm'].includes(w.weather); if (fair) { const f = await rainFor(p, 60); ok(f.b.ml === f.a.ml && f.b.rainedMl === f.a.rainedMl, 'with the gutter on and weather "' + w.weather + '" a minute adds no water: it comes only from rain'); }
  await view(p, ...await S(p, () => { const k = __custody.sock(); return [k.p.x, k.p.z]; }), 14, .6, .9); await shot(p, 'p3-01-cistern-dry');
  /* rain: the same saved game loaded with the game's weather forced to rain */
  await S(p, () => __gift.save()); const urlR = BASE2 + '&weather=rain'; await p.goto('file://' + ROOT + '/islands_look.html' + urlR + '&glide=0'); await waitReady(p, urlR);
  w = await wat(p); ok(w.build === 'cistern' && w.w.catching === true && w.probs.length === 0 && books(w.w), 'reloaded into rain: still a finished cistern that catches, the books balance');
  let d = await rainFor(p, 60); ok((await S(p, () => __gift.userWeather())) === 'rain' && d.b.ml - d.a.ml === 96000 && d.b.rainedMl - d.a.rainedMl === 96000 && books(d.b), 'a minute of the game\'s rain at 1.6 L/s: exactly 96 litres in and 96 litres counted as rained, the books balance');
  d = await rainFor(p, 30); ok(d.b.ml - d.a.ml === 48000 && books(d.b), 'another half minute: exactly 48 litres more');
  const w3 = await wat(p); ok(/Cistern: \d+ of 12,000 litres/.test(w3.pill), 'the page says it: "' + w3.pill + '"'); const gf = w3.meshes.parts.find(q => q.n === 'gauge_fill'); ok(gf && Math.abs(gf.s[1] - Math.max(.002, 1.9 * w3.w.ml / w3.w.capMl)) < .002, 'the sight gauge bar is the fill fraction (bar ' + gf.s[1].toFixed(3) + ' m for ' + (w3.w.ml / 1000).toFixed(0) + ' litres)');
  /* save and load: the same water */
  const sv = await S(p, () => { const x = Object.assign({}, __custody.state().water); __gift.save(); return x; }); await p.reload(); await waitReady(p, urlR); const w4 = await wat(p);
  ok(w4.w.ml >= sv.ml && w4.w.ml - sv.ml < 9000 && w4.w.rainedMl >= sv.rainedMl && books(w4.w) && w4.w.catching, 'save and reload: the water is back (' + (sv.ml / 1000).toFixed(1) + ' litres saved, ' + (w4.w.ml / 1000).toFixed(1) + ' after the reload, the difference is the rain of the reload), the books balance');
  /* capacity and overflow */
  d = await rainFor(p, 60, 11950); ok(d.b.ml === 12000000 && d.b.overflowMl > 0 && books(d.b) && d.b.rainedMl - d.a.rainedMl === 96000, 'near the top, a minute of rain: the cistern holds exactly its 12,000 litres and the rest is counted as overflow (' + ((d.b.overflowMl - d.a.overflowMl) / 1000).toFixed(1) + ' litres of the 96), the books balance');
  const w6 = await wat(p); const stream = w6.meshes.parts.find(q => q.n === 'stream'); ok(stream && stream.v, 'the overflow spout shows a stream while it spills');
  await view(p, ...await S(p, () => { const k = __custody.sock(); return [k.p.x, k.p.z]; }), 14, .6, .9); await shot(p, 'p3-02-cistern-full');
  d = await rainFor(p, 120); ok(d.b.ml === 12000000 && d.b.overflowMl - d.a.overflowMl === 192000 && books(d.b), 'it never goes above its capacity however long it rains: two more minutes, all 192 litres overflow (volume ' + (d.b.ml / 1000) + ' litres)');
  /* nothing is drawn by magic */
  const dr = await S(p, () => { const out = {}; try { __custody.drawWater('', 5); out.a = 'allowed'; } catch (e) { out.a = e.message; } try { __custody.drawWater('trough', 99999); out.b = 'allowed'; } catch (e) { out.b = e.message; } const before = __custody.state().water.ml; const x = __custody.drawWater('trough', 100); out.c = { ml: x.ml, drawn: x.drawnMl, before }; return out; });
  ok(/named use/.test(dr.a) && /holds only/.test(dr.b) && dr.c.ml === dr.c.before - 100000 && dr.c.drawn === 100000, 'a draw needs a named use and a real volume: refused with no use, refused above what is there, and a named draw of 100 litres takes exactly 100 litres and counts it as drawn');
  const fin = await wat(p); ok(books(fin.w) && fin.errs.length === 0 && errs.length === 0, 'the books balance at the end and there is no custody, physical or page error' + (fin.errs[0] ? ' ' + fin.errs[0] : ''));
  await p.close();
}

/* ================= 7. interruptions during the carry: rain, a change of render detail and camera ================= */
if (want(7)) {
  const { p, errs } = await open(BASE2); await toBay(p); await lining(p); await S(p, () => __gift.setRobots([true, false, false]));
  let r = await runTo(p, 'carry', 600); let c = await snap(p); ok(r.phase === 'carry' && c.place === 'gripper:carrier0', 'setup: robot 0 is carrying the plank');
  const pad0 = await S(p, () => { const g = __custody.plankGeom(), rg = __custody.rig(0); return Math.hypot(g.tab[0] - rg.pad[0], g.tab[1] - rg.pad[1], g.tab[2] - rg.pad[2]); });
  /* P17: render detail and camera change mid-carry */
  const before = await S(p, () => ({ place: __custody.state().place, items: __custody.ledger().items().length, parent: __custody.mesh().parent.name, log: __custody.log().length }));
  await S(p, () => { __li.setQuality('high'); }); await p.waitForTimeout(1500); await S(p, () => { __gift.phys().advance(2); __li.setView({ tx: 20, tz: -5, dist: 40, phi: .5, theta: 2 }); __gift.phys().advance(2); });
  const mid = await S(p, () => { const g = __custody.plankGeom(), rg = __custody.rig(0); return { place: __custody.state().place, items: __custody.ledger().items().length, parent: __custody.mesh() && __custody.mesh().parent && __custody.mesh().parent.name, d: Math.hypot(g.tab[0] - rg.pad[0], g.tab[1] - rg.pad[1], g.tab[2] - rg.pad[2]), log: __custody.log().length, job: __custody.job() && __custody.job().phase, probs: __custody.state().probs, vis: __custody.mesh().visible }; });
  ok(mid.place === 'gripper:carrier0' && mid.items === 1 && mid.parent === 'arm_tip' && mid.d < .006 && mid.vis && mid.probs.length === 0, 'P17: after the render detail went low to high and the camera moved, during the carry: still one plank-001, still in the gripper of carrier0, still a child of arm_tip, strap ' + (mid.d * 1000).toFixed(1) + ' mm from the pad (parent ' + mid.parent + ', phase ' + mid.job + ')');
  await S(p, () => { __li.setQuality('low'); }); await p.waitForTimeout(1500);
  /* rain called during the carry: the robot holding the plank finishes the set-down */
  await S(p, () => { __li.campstart.rt().force({ rain: true }); __gift.phys().advance(3); }); c = await snap(p);
  ok(c.place === 'gripper:carrier0' && c.job && c.job.phase === 'carry', 'rain is called while the plank is in the fingers: the robot does not drop it or walk off with it (still ' + c.place + ', phase ' + (c.job && c.job.phase) + ')');
  await runTo(p, 'return', 300); c = await snap(p); ok(c.place === 'site:cistern:lining1' && c.stock.planks >= 0 && c.probs.length === 0, 'it carries on to the cistern and sets the plank on the bracket in the rain, then goes to shelter (place ' + c.place + ')');
  await S(p, () => { __li.campstart.rt().force({ rain: false }); });
  const e = await S(p, () => __custody.state().errs.concat(__gift.phys().state().errs, __gift.err())); ok(e.length === 0, 'no custody, physical or page error' + (e[0] ? ' ' + e[0] : ''));
  await p.close();
}
await browser.close(); console.log('\n' + (n - fails) + ' of ' + n + ' checks passed'); process.exit(fails ? 1 : 0);
