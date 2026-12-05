/* Unit tests for parts/parts_model.js (the parts list). Run: node parts/tests/test_parts.js. Prints FAIL: lines and exits 1 on any failure. */
'use strict';
const M = require('../parts_model.js');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');

const kinds = ['planks', 'rope', 'glass', 'metal'];
function pieces() {   /* 24 pieces, six of each kind, all on the shore */
  const out = []; let i = 0;
  for (const k of kinds) for (let j = 0; j < 6; j++, i++) out.push({ id: k[0] + j, kind: k, x: 10 + i, z: -20 + i * 2, place: 'shore', unreach: null, out: false });
  return out;
}
const CAT = { rope: { name: 'Rope, 30 m' }, battery: { name: 'Bigger battery', kit: true }, solar: { name: 'Solar panel', kit: true } };
const NEEDS = { cistern: { metal: 2, planks: 1 }, jetty: { planks: 4, rope: 2 } };
function snap(o) {
  o = o || {};
  return Object.assign({
    crew: { pieces: pieces(), robots: [{ id: 'r1', role: 'hauler' }, { id: 'r2', role: 'hauler' }, { id: 'r3', role: 'sorter' }], teams: [{ id: 't1', front: 'r1', rear: 'r2' }] },
    game: { easy: true, spares: { open: false }, sp: { battery: 0, track: 0, lamp: 0 }, fault: [null, null, 'battery'], robots: [true, true, false], kits: { battery: 0, solar: 0 }, orders: [], crates: [], stock: { planks: 0, rope: 0, glass: 0, metal: 0 }, build: null, gh: 8 },
    boatIn: false, catalogue: CAT, needs: NEEDS, buildNames: { cistern: 'Rain cistern', jetty: 'Jetty' }, nextBuild: null,
    pos: { spares: { x: 1, z: 2 }, robot: { x: 3, z: 4 }, post: { x: 5, z: 6 }, landing: { x: 7, z: 8 }, yard: { x: 9, z: 10 } },
    world: { centre: { x: 0, z: 0 }, places: [{ name: 'the jetty', x: 40, z: 0 }, { name: 'the wreck', x: -30, z: -40 }, { name: 'the camp', x: 0, z: 25 }] }, found: []
  }, o);
}
const withGame = (s, patch) => Object.assign({}, s, { game: Object.assign({}, s.game, patch) });
const keyOf = (s, id) => M.keyRows(s).find(r => r.id === id || r.id.indexOf(id) === 0);

/* ---- every ledger piece appears exactly once; counts per kind add up ---- */
{ const s = snap(), o = M.build(s);
  eq(M.check(s, o), [], 'a plain snapshot passes check()');
  eq(o.washed.total, 24, 'the washed-up total is the crew piece count'); eq(o.washed.groups.map(g => g.kind), kinds, 'four groups in the crew order');
  ok(o.washed.groups.every(g => g.total === 6 && g.rows.length === 6), 'six of each kind'); ok(o.washed.groups.reduce((a, g) => a + g.total, 0) === 24, 'the kinds add up to the total');
  const ids = [].concat(...o.washed.groups.map(g => g.rows.map(r => r.id))); eq(new Set(ids).size, 24, 'no piece twice'); eq(ids.slice().sort(), s.crew.pieces.map(p => p.id).sort(), 'exactly the ledger pieces');
  const s2 = snap({ crew: { pieces: pieces().slice(0, 10), robots: [], teams: [] } }); eq(M.build(s2).washed.total, 10, 'a smaller ledger gives a smaller list'); eq(M.check(s2), [], 'and passes');
  const dup = snap(); dup.crew.pieces.push(Object.assign({}, dup.crew.pieces[0])); const od = M.build(dup); ok(M.check(dup, od).length > 0, 'a duplicated piece in the input is reported by check()');
  const none = snap({ crew: null }); eq(M.build(none).washed.total, 0, 'no crew: no washed-up rows'); eq(M.build(none).washed.groups, [], 'no groups');
  const odd = snap(); odd.crew.pieces.push({ id: 'x1', kind: 'shell', x: 0, z: 0, place: 'shore' }); eq(M.build(odd).washed.groups.length, 5, 'a kind outside the four still appears (it is in the ledger)'); eq(M.check(odd), [], 'and passes');
  const fake = M.build(s); fake.washed.groups[0].rows.push({ id: 'ghost' }); ok(M.check(s, fake).length > 0, 'a row with no ledger piece is reported');
  const s3 = snap(); s3.found = ['p0', 'p1', 'ghost']; eq(M.build(s3).washed.found, 2, 'a found id that is not in the ledger adds nothing'); eq(M.build(s3).washed.groups[0].text, 'Planks 2 of 6 found', 'the group line says "Planks 2 of 6 found"');
}
/* ---- the counts are read, never copied: change the input and the list follows ---- */
{ const s = snap(); const a = M.build(s).washed; s.crew.pieces[0].place = 'heap:planks:0'; const b = M.build(s).washed;
  eq(a.groups[0].rows[0].word, 'not found', 'a piece nobody has seen is "not found"'); eq(b.groups[0].rows[0].word, 'on a heap', 'a piece a robot set on a heap is "on a heap" at once'); eq(b.found, 1, 'and it counts as found'); }
/* ---- piece words ---- */
{ const s = snap(); const P = s.crew.pieces; const W = id => M.build(s).washed.groups.flatMap(g => g.rows).find(r => r.id === id);
  s.found = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'r0', 'r1'];
  eq(W('p0').word, 'found', 'seen on the shore: found');
  P.find(p => p.id === 'p1').place = 'hand:r2'; eq([W('p1').word, W('p1').detail], ['carried', 'by Hauler 2'], 'carried by a named robot');
  P.find(p => p.id === 'p2').place = 'team:t1'; eq([W('p2').word, W('p2').detail], ['carried', 'by Hauler 1 and Hauler 2'], 'a long beam carried by the team');
  P.find(p => p.id === 'p3').place = 'intake:1'; eq(W('p3').word, 'on the pad', 'on the sorting pad');
  P.find(p => p.id === 'p4').place = 'used'; eq(W('p4').word, 'in a build', 'taken for a build');
  const q = P.find(p => p.id === 'p5'); q.unreach = 'no legal place to stand at it'; eq([W('p5').word, W('p5').detail], ['out of reach', 'no legal place to stand at it'], 'out of reach with the crew\'s own reason');
  const r1 = P.find(p => p.id === 'r1'); r1.out = true; r1.unreach = null; eq(W('r1').word, 'out of reach', 'out with no reason text still says out of reach'); ok(W('r1').detail.length > 0, 'and gives a reason');
  const nf = P.find(p => p.id === 'g0'); nf.unreach = 'blocked'; eq(W('g0').word, 'not found', 'an unfound piece is "not found" even when the crew cannot reach it');
  eq(M.robotNames({ robots: [{ id: 'a', role: 'sorter' }, { id: 'b', role: 'hauler' }] }), { a: 'Sorter', b: 'Hauler' }, 'one robot of a role has no number'); }
/* ---- FOUND rule ---- */
{ let rec = null, r; r = M.seeStep(rec, true, 10); ok(!r.found, 'first sight is not found'); rec = r.rec; r = M.seeStep(rec, true, 10.6); ok(!r.found, '0.6 s in view is not found'); rec = r.rec; r = M.seeStep(rec, true, 11.0); ok(r.found, 'one second in view is found');
  r = M.seeStep({ t0: 10 }, false, 10.5); eq(r.rec.t0, null, 'leaving the view resets the clock'); r = M.seeStep(r.rec, true, 12); ok(!r.found, 'and a later glance starts again'); ok(!M.seeStep({ t0: 10 }, false, 20).found, 'out of view for a long time is never found');
  const s = snap(); s.found = ['p0']; s.crew.pieces[1].place = 'hand:r1'; eq(M.autoFound(s), ['p1'], 'a robot reaching a piece finds it (the already found ones are not repeated)');
  const ids = ['a', 'b', 'c', 'd', 'e']; let c = 0, got = []; for (let i = 0; i < 4; i++) { const b = M.pickBatch(ids, c, 2); c = b.cursor; got = got.concat(b.ids); } eq(got, ['a', 'b', 'c', 'd', 'e', 'a', 'b', 'c'], 'the batch walks round the unfound pieces, two at a time'); eq(M.pickBatch([], 3, 2), { ids: [], cursor: 0 }, 'nothing to test'); }
/* ---- KEY tab for game states ---- */
{ let s = snap();
  ok(keyOf(s, 'spares') && keyOf(s, 'spares').state === 'unopened', 'crate unopened: a spares crate row, "unopened"');
  const f = keyOf(s, 'fix2'); ok(f && f.state === 'not fitted' && /battery/.test(f.title) && /spares crate/.test(f.detail), 'battery not fitted: the stalled robot\'s battery row says it is in the crate');
  s = withGame(s, { spares: { open: true }, sp: { battery: 2, track: 1, lamp: 1 } }); ok(!keyOf(s, 'spares'), 'crate opened: the crate row goes'); ok(/You have one/.test(keyOf(s, 'fix2').detail), 'and the battery row says you have one');
  s = withGame(s, { fault: [null, null, null], robots: [true, true, true] }); ok(!keyOf(s, 'fix2'), 'battery fitted: its row goes');
  s = withGame(snap(), { kits: { battery: 1, solar: 0 } }); ok(keyOf(s, 'kit_battery') && /Bigger battery kit/.test(keyOf(s, 'kit_battery').title), 'a kit in the yard is a row'); ok(!keyOf(s, 'kit_solar'), 'no solar row without a solar kit');
  const o = { id: 'o1', item: 'rope', due: 31, delays: 0, delivered: false, taken: false };
  s = withGame(snap(), { orders: [o], gh: 14 }); eq(keyOf(s, 'order_').state, 'ordered', 'order placed: "ordered"');
  s = withGame(snap(), { orders: [o], gh: 29 }); eq(keyOf(s, 'order_').state, 'on the boat', 'within hours of the due time: "on the boat"');
  s = Object.assign(withGame(snap(), { orders: [o], gh: 14 }), { boatIn: true }); eq(keyOf(s, 'order_').state, 'on the boat', 'the boat in the bay: "on the boat"');
  s = withGame(snap(), { orders: [Object.assign({}, o, { delays: 1 })], gh: 14 }); eq(keyOf(s, 'order_').state, 'on the boat', 'a delayed landing is still on the boat');
  const od = Object.assign({}, o, { delivered: true });
  s = withGame(snap(), { orders: [od], crates: [{ n: 2, item: 'rope', opened: false, x: 70, z: 80 }], gh: 33 }); const l = keyOf(s, 'order_'); eq(l.state, 'landed', 'delivered, crate shut: "landed"'); eq(l.at, { x: 70, z: 80 }, 'a landed crate row points at the crate'); ok(l.need, 'a landed crate is waiting for the player');
  s = withGame(snap(), { orders: [od], crates: [{ n: 2, item: 'rope', opened: true }], gh: 33 }); eq(keyOf(s, 'order_').state, 'opened', 'crate opened: "opened"'); ok(!keyOf(s, 'order_').need, 'an opened crate is not waiting');
  s = withGame(snap(), { orders: [Object.assign({}, od, { item: 'battery', taken: true })], crates: [], gh: 33 }); eq(keyOf(s, 'order_').state, 'opened', 'a kit taken from its crate: "opened"');
  const many = []; for (let i = 0; i < 5; i++) many.push(Object.assign({}, od, { id: 'o' + i })); s = withGame(snap(), { orders: many, crates: many.map((m, i) => ({ n: i + 2, item: 'rope', opened: true })), gh: 40 }); eq(M.keyRows(s).filter(r => /^order_/.test(r.id)).length, 2, 'only the newest two opened deliveries stay on the key tab');
  s = Object.assign(withGame(snap(), { stock: { planks: 2, rope: 0, glass: 0, metal: 0 } }), { nextBuild: 'jetty' }); const b = keyOf(s, 'build_'); eq(b.title, 'Jetty needs 2 more planks and 2 more rope', 'a build short of pieces says exactly what'); eq(b.state, 'short', 'its state is short');
  s = Object.assign(withGame(snap(), { stock: { planks: 1, rope: 0, glass: 0, metal: 2 } }), { nextBuild: 'cistern' }); eq(keyOf(s, 'build_').state, 'ready', 'a build with the stock in hand is "ready"');
  s = Object.assign(withGame(snap(), { stock: { planks: 0, rope: 0, glass: 0, metal: 0 }, build: 'cistern' }), { nextBuild: 'jetty' }); ok(!keyOf(s, 'build_'), 'once a build is chosen there is no shortage row');
  eq(M.keyRows(withGame(snap(), { easy: false, fault: [] })).length, 0, 'a normal-start game with nothing waiting has an empty key tab');
  eq(M.build(snap()).keyWaiting, 2, 'the handle count is the key parts waiting (crate and battery)'); }
/* ---- clues never hold coordinates ---- */
{ const s = snap(), w = s.world;
  for (const p of s.crew.pieces) { const c = M.clue(p, w); ok(!/[0-9]/.test(c), 'the clue for ' + p.id + ' has no digits: ' + c); ok(/ side of the island/.test(c) || /middle/.test(c), 'the clue names a side: ' + c); }
  eq(M.clue({ x: 40, z: 2 }, w), 'On the east side of the island, near the jetty.', 'east of the centre, by the jetty'); eq(M.clue({ x: -28, z: -45 }, w), 'On the north-west side of the island, near the wreck.', 'north-west, by the wreck');
  eq(M.clue({ x: 0, z: 90 }, w), 'On the south side of the island.', 'a long way from any place: only the side'); eq(M.clue({ x: 2, z: 1 }, w), 'In the middle of the island, near the camp.', 'the middle');
  eq(M.sideOf(0, -50, { x: 0, z: 0 }), 'north', 'north is -z'); eq(M.sideOf(50, 0, { x: 0, z: 0 }), 'east', 'east is +x'); eq(M.sideOf(0, 50, { x: 0, z: 0 }), 'south', 'south is +z'); eq(M.sideOf(-50, 0, { x: 0, z: 0 }), 'west', 'west is -x');
  const pc = { x: 30, z: -10 }, from = { x: 0, z: 40 }, a = M.aimToward(pc, from, w);
  ok(Math.abs(Math.hypot(a.x - pc.x, a.z - pc.z) - M.AIM_OFF) < 1e-6, 'the camera aims ' + M.AIM_OFF + ' m short of the piece, not at it'); ok(Math.hypot(a.x - from.x, a.z - from.z) < Math.hypot(pc.x - from.x, pc.z - from.z), 'and on the near side of it');
  const near = M.aimToward({ x: 5, z: 5 }, { x: 4, z: 4 }, w); ok(Math.hypot(near.x - 5, near.z - 5) > 10, 'when the camera is already close the aim still stays off the piece');
  const th = a.theta, fx = -Math.sin(th), fz = -Math.cos(th), ux = (pc.x - a.x) / M.AIM_OFF, uz = (pc.z - a.z) / M.AIM_OFF; ok(Math.abs(fx - ux) < 1e-6 && Math.abs(fz - uz) < 1e-6, 'the heading faces the piece (camera stands at target + (sin th, cos th))'); }
/* ---- extra checks that pin the details ---- */
{ const s = snap(), o = M.build(s); o.washed.total = 5; ok(M.check(s, o).length > 0, 'check() reports a total that is not the ledger count');
  const f = snap(); f.found = ['p1']; f.crew.pieces[1].place = 'hand:r1'; eq(M.autoFound(f), [], 'a robot-reached piece already in the saved list is not added again');
  eq(M.keyRows(withGame(snap(), { fault: [null, null, 'battery'], robots: [true, true, true] })).filter(r => /^fix/.test(r.id)).length, 0, 'a battery that is fitted (the robot works) has no row even if the fault record is still there');
  const od = { id: 'o1', item: 'rope', due: 31, delays: 0, delivered: true, taken: false }, two = [od, Object.assign({}, od, { id: 'o2' })];
  const s2 = withGame(snap(), { orders: two, crates: [{ n: 2, item: 'rope', opened: true }, { n: 3, item: 'rope', opened: false, x: 1, z: 1 }], gh: 40 }); const ord = M.keyRows(s2).filter(r => /^order_/.test(r.id)).map(r => r.state).sort(); eq(ord, ['landed', 'opened'], 'two deliveries of one item: each is matched to its own crate');
  const s3 = withGame(snap(), { orders: [Object.assign({}, od, { taken: true })], crates: [], gh: 40 }); eq(M.keyRows(s3).length, 3, 'three rows: crate, battery, an opened order'); eq(M.build(s3).keyWaiting, 2, 'but the handle counts only the two that wait on the player');
  const near = M.aimToward({ x: 6, z: 8 }, { x: 6, z: 3 }, snap().world), want = { x: 6 - .6 * M.AIM_OFF, z: 8 - .8 * M.AIM_OFF }; ok(Math.hypot(near.x - want.x, near.z - want.z) < 1e-6, 'when the camera already looks at the piece the aim comes from the island centre instead'); }
console.log((bad ? 'FAILED ' : 'OK ') + (n - bad) + ' of ' + n); process.exit(bad ? 1 : 0);
