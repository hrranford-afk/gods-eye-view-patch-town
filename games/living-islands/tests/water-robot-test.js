/* WATER ROBOT TEST (pure node, no browser): the Archimedes-screw drive maths and the shallow-water job of water_robot.js.
   Run: node games/living-islands/tests/water-robot-test.js
   The drive: pitch x turns = distance, opposite hands, a steering difference, no motion = no turn, non-finite input refused. The job runs on the camp's own sim (camp_start.js) on a synthetic island. */
await import('../camp_start.js');
await import('../water_robot.js');
const C = globalThis.LI_CAMP, W = globalThis.LI_WATER_ROBOT, TAU = Math.PI * 2;
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-9);
const D = W.DRIVE;

/* ---- the screws as built ---- */
const hl = W.helixMeasure(W.helix(W.MODEL.hand.left, W.MODEL.pitch, W.MODEL.turns, 20, W.MODEL.rBlade)), hr = W.helixMeasure(W.helix(W.MODEL.hand.right, W.MODEL.pitch, W.MODEL.turns, 20, W.MODEL.rBlade));
ok(hl.hand === -1 && hr.hand === 1, 'the left screw is a left-hand helix and the right screw a right-hand one (measured from the blade points: ' + hl.hand + ', ' + hr.hand + ')');
ok(hl.turns >= 3 && near(hl.turns, W.MODEL.turns, 1e-6) && near(hr.turns, W.MODEL.turns, 1e-6), 'each blade has at least 3 full turns (' + hl.turns.toFixed(2) + ')');
ok(near(W.MODEL.pitch * W.MODEL.turns, W.MODEL.len, 1e-9), 'pitch x turns is the length of the screw (' + W.MODEL.pitch + ' x ' + W.MODEL.turns + ' = ' + W.MODEL.len + ' m)');
ok(Math.abs(W.MODEL.axisY - W.MODEL.rBlade) <= .001, 'the blades are the lowest part: the machine stands on its screws (blade bottom at ' + (W.MODEL.axisY - W.MODEL.rBlade).toFixed(3) + ' m)');

/* ---- turns match distance ---- */
let s = W.screwStep(D.pitch, 0);
ok(near(Math.abs(s.left), TAU, 1e-9) && near(Math.abs(s.right), TAU, 1e-9), 'one pitch of travel is exactly one turn of each screw');
s = W.screwStep(10, 0);
ok(near(Math.abs(s.left) / TAU * D.pitch, 10, 1e-9) && near(Math.abs(s.right) / TAU * D.pitch, 10, 1e-9), 'turns x pitch = distance over 10 m (' + (Math.abs(s.left) / TAU).toFixed(3) + ' turns of a ' + D.pitch.toFixed(2) + ' m pitch)');
ok(Math.sign(s.left) === -Math.sign(s.right) && near(s.left, -s.right, 1e-9), 'going straight the two screws turn opposite ways at the same rate');
ok(near(W.MODEL.hand.left * s.left * D.pitch / TAU, -10, 1e-9) && near(W.MODEL.hand.right * s.right * D.pitch / TAU, -10, 1e-9), 'the thread of each screw moves back along the hull by the distance travelled (it stands still on the ground: no slip, not spinning for show)');
const back = W.screwStep(-3, 0);
ok(Math.sign(back.left) === -Math.sign(s.left) && Math.sign(back.right) === -Math.sign(s.right), 'astern both screws reverse');
const r = W.screwRates(D.vWater, 0);
ok(near(Math.abs(r.left), D.vWater / D.pitch, 1e-9) && Math.abs(r.left) > .5 && Math.abs(r.left) < 4, 'at ' + D.vWater + ' m/s in water each screw makes ' + Math.abs(r.left).toFixed(2) + ' turns a second (speed / pitch)');

/* ---- steering ---- */
const tl = W.screwStep(1, .4), tr = W.screwStep(1, -.4);
ok(Math.abs(tl.right) > Math.abs(tl.left) && Math.abs(tr.left) > Math.abs(tr.right), 'a turn to the left turns the right screw more, a turn to the right the left screw more');
ok(near(tl.sR - tl.sL, .4 * D.track, 1e-9), 'the difference between the two sides is the turn angle x the distance between the screws');
const pv = W.screwStep(0, .5);
ok(near(pv.sL, -pv.sR, 1e-12) && Math.sign(pv.left) === Math.sign(pv.right) && pv.left !== 0, 'a turn on the spot: one side ahead and one astern (the two screws then turn the same way)');

/* ---- zero and bad input ---- */
const z0 = W.screwStep(0, 0);
ok(z0.left === 0 && z0.right === 0, 'a stopped robot has stopped screws (zero speed = zero turn)');
ok([NaN, Infinity, -Infinity, undefined, null, 'x'].every(v => W.screwStep(v, 0) === null && W.screwStep(1, v) === null) && W.screwRates(NaN, 0) === null, 'non-finite distance or turn is refused (null)');
ok(W.screwStep(1, 0, { pitch: 0, track: 1, hand: D.hand }) === null && W.screwStep(1, 0, { pitch: NaN, track: 1, hand: D.hand }) === null, 'a zero or non-finite pitch is refused');
{ const b = { x: 0, z: 0, yaw: 0, aL: 0, aR: 0, odo: 0, path: 0 }, r1 = W.driveStep(b, { x: NaN, z: 3 }, .1, 1), r2 = W.driveStep(b, { x: 1, z: 3 }, NaN, 1), r3 = W.driveStep(b, { x: 1, z: 3 }, .1, Infinity);
  ok(!r1.ok && !r2.ok && !r3.ok && b.x === 0 && b.z === 0 && b.aL === 0 && b.aR === 0, 'driveStep refuses a non-finite target, time step or speed and moves nothing'); }

/* ---- a driven path: the screws account for every metre ---- */
{ const b = { x: 0, z: 0, yaw: 0, aL: 0, aR: 0, odo: 0, path: 0 }; let steps = 0, sumL = 0, sumR = 0, arrived = false, still = true;
  for (const tg of [{ x: 0, z: 12 }, { x: 9, z: 16 }, { x: 9, z: 4, rev: true }, { x: -6, z: -3 }]) { arrived = false;
    for (let k = 0; k < 4000 && !arrived; k++) { const a0 = b.aL, a1 = b.aR, x0 = b.x, z0 = b.z, y0 = b.yaw, q = W.driveStep(b, tg, .05, D.vWater); arrived = q.arrived; steps++; sumL += q.ds - q.dyaw * D.track / 2; sumR += q.ds + q.dyaw * D.track / 2;
      if (q.ds === 0 && q.dyaw === 0 && (b.aL !== a0 || b.aR !== a1 || b.x !== x0 || b.z !== z0 || b.yaw !== y0)) still = false; }
    if (!arrived) break; }
  ok(arrived, 'the machine reaches four targets in turn, one of them astern (' + steps + ' steps, ' + b.path.toFixed(1) + ' m)');
  ok(near(-W.MODEL.hand.left * b.aL / TAU * D.pitch, sumL, 1e-6) && near(-W.MODEL.hand.right * b.aR / TAU * D.pitch, sumR, 1e-6), 'over the whole path each screw turned exactly (its side\'s distance / pitch): left ' + (b.aL / TAU).toFixed(2) + ', right ' + (b.aR / TAU).toFixed(2) + ' turns');
  ok(near((sumL + sumR) / 2, b.odo, 1e-6) && b.path > 30, 'the mean of the two sides is the distance the centre moved (' + b.odo.toFixed(2) + ' m net, astern counted negative)');
  ok(still, 'a step with no motion never turned a screw'); }

/* ---- the job, on the camp's own sim ---- */
const bump = (x, z, cx, cz, r, h) => h * Math.exp(-(((x - cx) / r) ** 2 + ((z - cz) / r) ** 2));
const worldA = (x, z) => Math.max(bump(x, z, 28, 30, 15, 3.4), bump(x, z, -30, 40, 28, 3.2), bump(x, z, 6, -50, 20, 2.4), bump(x, z, -42, -26, 18, 3.0)) - .55;
const f = { x: 28.8, z: 36.9 }; f.y = worldA(f.x, f.z);
const env = { seed: 1122, H: worldA, tableR: 122, tier: 'high', camp: { fire: f, dir: [.12, .99] }, hard: [{ x: f.x, z: f.z, r: 4 }, { x: f.x - 4, z: f.z - 3, r: 4 }, { x: f.x + 3, z: f.z - 5, r: 4 }], clear: [] };
const pl = C.plan(env), bots = C.pickBots(1122, null, pl.nBays);
const day = { night: false, rain: false, tide: 0 };
/* the same camp without the water robot, as the control */
const simA = C.simCreate(pl, bots); C.simRun(simA, 1500, day);
const simB = C.simCreate(pl, bots), ws = W.jobCreate(simB, { H: worldA, rectDist: C.rectDist });
ok(!ws.berth.none && worldA(ws.berth.x, ws.berth.z) > .1, 'it has a berth on the sand beside a shore work site (height ' + worldA(ws.berth.x, ws.berth.z).toFixed(2) + ' m)');
let minClear = 1e9, maxLand = -1e9, wet = 0, dry = 0, scoopBad = 0, turnStopped = 0; const seen = {};
for (let t = 0; t < 1500; t += .25) { C.simStep(simB, .25, day); const a0 = ws.b.aL, a1 = ws.b.aR, x0 = ws.b.x, z0 = ws.b.z; W.jobStep(ws, .25); seen[ws.state] = 1;
  const b = ws.b, h = worldA(b.x, b.z); maxLand = Math.max(maxLand, h); if (h < -.3) wet++; else if (h > .1) dry++;
  for (const p of pl.pieces) minClear = Math.min(minClear, Math.hypot(b.x - p.cx, b.z - p.cz) - p.fr); minClear = Math.min(minClear, C.rectDist(pl.yard, b.x, b.z));
  if (b.x === x0 && b.z === z0 && !ws.moving && (b.aL !== a0 || b.aR !== a1)) turnStopped++;
  if (!(ws.scoop >= W.JOB.scoopUp - 1e-9 && ws.scoop <= W.JOB.scoopDown + 1e-9)) scoopBad++; }
ok(['out', 'gather', 'carry', 'drop'].every(k => seen[k]), 'in 25 minutes of camp day it goes out, gathers, carries and puts ashore (states seen: ' + Object.keys(seen).join(', ') + ')');
ok(ws.delivered >= 2, 'it put ' + ws.delivered + ' floating pieces ashore (' + ws.trips + ' trips)');
ok(wet > 20 && dry > 20, 'it works in the water and on the sand (' + wet + ' steps over deep water, ' + dry + ' steps on dry sand)');
ok(maxLand < W.JOB.landMax + .01, 'it stays on the low shore, never on high ground (highest ground under it ' + maxLand.toFixed(2) + ' m)');
ok(minClear > .5, 'it keeps clear of the kit pieces and the yard (closest ' + minClear.toFixed(2) + ' m outside a footprint)');
ok(turnStopped === 0 && scoopBad === 0, 'a standing robot never turned its screws, and the scoop stayed inside its travel');
const total = s2 => s2.heap.metal + s2.heap.plastic + s2.heap.wood;
ok(total(simB) >= total(simA), 'the land robots take over: the heap with the water robot (' + total(simB) + ') is at least the heap without it (' + total(simA) + ')');
ok(Object.keys(simB.heap).join() === Object.keys(simA.heap).join() && simB.robots.length === simA.robots.length, 'no new stock and no new robot in the camp sim: the same three heaps, the same land robots');
{ const put = ws.log.filter(l => l.what === 'put ashore').length, sc = ws.log.filter(l => l.what === 'scooped').length; ok(sc >= put && put >= 1, 'every piece put ashore was scooped from the water first (log: ' + sc + ' scooped, ' + put + ' put ashore in the last 60 notes)'); }
/* night: it finishes the trip and rests at its berth */
for (let t = 0; t < 400; t += .25) { C.simStep(simB, .25, { night: true, rain: false, tide: 0 }); W.jobStep(ws, .25); }
ok(ws.state === 'rest' && Math.hypot(ws.b.x - ws.berth.x, ws.b.z - ws.berth.z) < .7 && ws.load === null, 'at night it finishes its trip and rests at its berth with an empty scoop (state ' + ws.state + ')');
{ const a0 = ws.b.aL; for (let t = 0; t < 60; t += .25) W.jobStep(ws, .25); ok(ws.b.aL === a0, 'resting, the screws do not turn'); }
{ const a0 = ws.b.aL, x0 = ws.b.x; W.jobStep(ws, NaN); W.jobStep(ws, -1); W.jobStep(ws, Infinity); ok(ws.b.aL === a0 && ws.b.x === x0, 'a non-finite or negative time step is refused by the job'); }
/* determinism */
{ const s1 = C.simCreate(pl, bots), w1 = W.jobCreate(s1, { H: worldA, rectDist: C.rectDist }), s2 = C.simCreate(pl, bots), w2 = W.jobCreate(s2, { H: worldA, rectDist: C.rectDist });
  W.jobRun(w1, 600, C.simStep, day); W.jobRun(w2, 600, C.simStep, day); ok(w1.b.x === w2.b.x && w1.b.aL === w2.b.aL && w1.delivered === w2.delivered, 'the same seed gives the same run (no hidden randomness)'); }

console.log((n - fails) + ' of ' + n + ' passed');
process.exit(fails ? 1 : 0);
