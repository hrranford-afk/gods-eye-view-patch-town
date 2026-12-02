// Locked test for the soil patch ledger (soil.js). Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random (a seeded generator lives inside this file).
const S = require('../soil.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
let passes = 0;
function pass(msg) { passes++; console.log('PASS: ' + msg); }

check(S && ['createPatch', 'restorePatch', 'audit', 'massTotals', 'totalMass', 'waterTotals'].every((k) => typeof S[k] === 'function'), 'createPatch, restorePatch, audit, massTotals, totalMass and waterTotals must be exported');
const MATS = ['topsoil', 'clay', 'sand', 'gravel', 'rubble', 'bedrock'];

// ---------- witnesses (frozen: the ledger must never write to a witness it is given) ----------
const WS = {
  scoop: { toolTouchesGround: true, groundExcavatable: true, withinReach: true },
  tip: { bucketOverTarget: true, targetClear: true, targetVisible: true },
  load: { bucketOverTrailerOpening: true, trailerOpeningClear: true },
  unload: { trailerOverTarget: true, targetClear: true, targetVisible: true },
  spill: { spillObserved: true, landsOnGround: true },
  spread: { toolOverDeposit: true, targetClear: true, targetVisible: true },
  compact: { rollerContact: true, rollerOnGround: true },
  erode: { wavesReachCells: true },
  rain: { rainFalling: true },
  drain: { drainagePathOpen: true },
  bed: { bedFramed: true, siteCleared: true },
  plant: { seedlingInBed: true },
  use: { plantRooted: true }
};
Object.values(WS).forEach(Object.freeze); Object.freeze(WS);
const WK = { scoop: 'scoop', tip: 'tip', loadTrailer: 'load', unloadTrailer: 'unload', spill: 'spill', spread: 'spread', compact: 'compact', erode: 'erode', rain: 'rain', drain: 'drain', addBed: 'bed', plant: 'plant', plantUse: 'use' };
const NONE = { none: true };
function go(L, op, a, w) {
  const x = Object.assign({ cause: 'test ' + op }, a || {});
  if (op !== 'slump' && w !== NONE) x.witness = w === undefined ? WS[WK[op]] : w;
  return L[op](x);
}

// ---------- fixture: 4 x 4 patch ----------
function spec(tweak) {
  const cells = [];
  for (let i = 0; i < 16; i++) cells.push({ mass: { topsoil: 300, sand: 100, gravel: 50, bedrock: 500 } });
  cells[2] = { mass: { topsoil: 300, sand: 100, gravel: 50, bedrock: 500 }, packed: { topsoil: 100 } };
  cells[3].coastal = true; cells[15].coastal = true;
  cells[5] = { mass: { rubble: 200, topsoil: 100, clay: 80, bedrock: 500 } };
  cells[6] = { mass: { bedrock: 800 } };
  cells[7] = { mass: { topsoil: 200, bedrock: 500 }, protected: true };
  if (tweak) tweak(cells);
  return cells;
}
function expectTotals(cells) {
  const t = {}; MATS.forEach((k) => { t[k] = 0; });
  cells.forEach((c) => MATS.forEach((k) => { t[k] += (c.mass && c.mass[k]) || 0; }));
  return t;
}
function mk(opts) {
  opts = opts || {};
  const cells = spec(opts.tweak);
  const L = S.createPatch({ w: 4, h: 4, cells, bucketCapacity: opts.bucket || 180, trailerCapacity: opts.trailer || 200, piles: [{ id: 'p1', cell: 9 }, { id: 'p2', cell: 10 }], cause: 'test patch' });
  return { L, cells, tot: expectTotals(cells) };
}

// independent checks, computed from the snapshot rather than from the ledger's own audit
function invariants(L, F, label) {
  try { S.audit(L); } catch (e) { check(false, label + ': audit failed: ' + e.message); }
  const s = L.snapshot();
  const t = {}; MATS.forEach((k) => { t[k] = 0; });
  const add = (m, where) => MATS.forEach((k) => {
    check(Number.isInteger(m[k]) && m[k] >= 0, label + ': ' + where + ' has a bad ' + k + ' mass ' + m[k]);
    t[k] += m[k];
  });
  let water = 0;
  s.cells.forEach((c, i) => {
    add(c.mass, 'cell ' + i);
    check(c.mass.bedrock === (F.cells[i].mass.bedrock || 0), label + ': bedrock moved in cell ' + i);
    Object.keys(c.packed).forEach((k) => check(c.packed[k] >= 0 && c.packed[k] <= c.mass[k], label + ': packed ' + k + ' outside 0..mass in cell ' + i));
    check(Number.isInteger(c.water) && c.water >= 0, label + ': negative water in cell ' + i);
    water += c.water;
  });
  s.deposits.forEach((d) => add(d.mass, 'deposit ' + d.cell));
  s.piles.forEach((p) => add(p.mass, 'pile ' + p.id));
  add(s.bucket.mass, 'bucket'); add(s.trailer.mass, 'trailer'); add(s.sediment.mass, 'sediment');
  MATS.forEach((k) => check(t[k] === F.tot[k], label + ': dry ' + k + ' mass is ' + t[k] + ', should always be ' + F.tot[k]));
  const bt = MATS.reduce((a, k) => a + s.bucket.mass[k], 0), tt = MATS.reduce((a, k) => a + s.trailer.mass[k], 0);
  check(bt <= s.bucketCapacity, label + ': bucket holds ' + bt + ' over capacity ' + s.bucketCapacity);
  check(tt <= s.trailerCapacity, label + ': trailer holds ' + tt + ' over capacity ' + s.trailerCapacity);
  check(s.bucket.mass.bedrock === 0 && s.trailer.mass.bedrock === 0 && s.sediment.mass.bedrock === 0, label + ': bedrock got into a carrier or the sea');
  const w = s.water;
  check(w.rain === water + w.drainage + w.plantUse + w.overflow, label + ': water was created or lost: in ' + w.rain + ', held ' + water + ', drained ' + w.drainage + ', plants ' + w.plantUse + ', overflow ' + w.overflow);
  s.log.forEach((e, i) => check(e.n === i + 1, label + ': log has a gap at ' + (i + 1)));
  const mt = S.massTotals(L);
  MATS.forEach((k) => check(mt[k] === F.tot[k], label + ': massTotals ' + k + ' is ' + mt[k]));
  check(S.totalMass(L) === MATS.reduce((a, k) => a + F.tot[k], 0), label + ': totalMass is wrong');
}
function throws(fn) { try { fn(); } catch (e) { return e; } return null; }
function refuse(L, op, a, w, label) {
  const before = J(L.snapshot()), n = L.log().length;
  const e = throws(() => go(L, op, a, w));
  check(e, label + ': should have been refused but was accepted');
  check(typeof e.message === 'string' && e.message.length > 5, label + ': refusal has no plain reason');
  check(J(L.snapshot()) === before, label + ': a refused call changed the ledger');
  check(L.log().length === n, label + ': a refused call wrote to the log');
}
function ok(L, op, a, w, F, label) {
  const e = throws(() => { ok.last = go(L, op, a, w); });
  check(!e, label + ': should have worked but was refused: ' + (e && e.message));
  if (F) invariants(L, F, label);
  return ok.last;
}
const tot = (m) => MATS.reduce((a, k) => a + (m[k] || 0), 0);

// ===================================================================== creation
{
  const bad = (o, why) => check(throws(() => S.createPatch(Object.assign({ w: 2, h: 2, cells: [{ mass: { topsoil: 5 } }, { mass: {} }, { mass: {} }, { mass: {} }], cause: 'c' }, o))), 'createPatch accepted ' + why);
  check(!throws(() => S.createPatch({ w: 12, h: 12, cells: Array.from({ length: 144 }, () => ({ mass: { topsoil: 10 } })), cause: 'max' })), 'a 12 x 12 patch must be allowed');
  bad({ w: 13, h: 2, cells: Array.from({ length: 26 }, () => ({ mass: {} })) }, 'a patch wider than 12');
  bad({ w: 2, h: 13, cells: Array.from({ length: 26 }, () => ({ mass: {} })) }, 'a patch taller than 12');
  bad({ w: 0, h: 2, cells: [] }, 'a zero-wide patch');
  bad({ w: 1.5 }, 'a fractional size');
  bad({ cells: [{ mass: {} }] }, 'the wrong number of cells');
  bad({ cells: [{ mass: { topsoil: -1 } }, { mass: {} }, { mass: {} }, { mass: {} }] }, 'negative mass');
  bad({ cells: [{ mass: { topsoil: 1.5 } }, { mass: {} }, { mass: {} }, { mass: {} }] }, 'fractional mass');
  bad({ cells: [{ mass: { mud: 5 } }, { mass: {} }, { mass: {} }, { mass: {} }] }, 'an unknown material');
  bad({ cells: [{ mass: { topsoil: 5 }, packed: { topsoil: 9 } }, { mass: {} }, { mass: {} }, { mass: {} }] }, 'more packed than total');
  bad({ cells: [{ mass: { bedrock: 5 }, packed: { bedrock: 1 } }, { mass: {} }, { mass: {} }, { mass: {} }] }, 'packed bedrock');
  bad({ cause: '' }, 'a missing cause');
  bad({ bucketCapacity: 0 }, 'a zero bucket');
  bad({ trailerCapacity: -5 }, 'a negative trailer');
  bad({ piles: [{ id: 'a', cell: 9 }] }, 'a pile off the patch');
  bad({ piles: [{ id: 'a', cell: 1 }, { id: 'a', cell: 2 }] }, 'a duplicate pile name');
  const { L } = mk();
  check(L.log().length === 1 && L.log()[0].type === 'create' && L.log()[0].n === 1, 'the log must start with a numbered create entry');
  check(L.size().w === 4 && L.size().h === 4, 'size must be reported');
  pass('creation: bounded patch, sane inputs only, numbered log starts at 1');
}

// ===================================================================== scoop
{
  const F = mk(), L = F.L;
  invariants(L, F, 'start');
  const r = ok(L, 'scoop', { sweep: [{ cell: 0, kg: 100 }] }, undefined, F, 'scoop 100');
  check(r.taken === 100 && L.bucket().total === 100 && L.bucket().mass.topsoil === 100, 'a 100 kg sweep must put exactly 100 kg of topsoil in the bucket');
  check(L.cell(0).mass.topsoil === 200, 'the cell must lose exactly what the bucket gained');
  // the sweep decides: two cells, exact amounts; layers go top-down (rubble first on cell 5)
  ok(L, 'scoop', { sweep: [{ cell: 5, kg: 30 }, { cell: 1, kg: 20 }] }, undefined, F, 'scoop two cells');
  check(L.cell(5).mass.rubble === 170 && L.cell(5).mass.topsoil === 100 && L.cell(1).mass.topsoil === 280, 'the sweep, not the cell, must decide what is removed (rubble first from cell 5, 20 kg from cell 1)');
  check(L.bucket().mass.rubble === 30 && L.bucket().total === 150, 'bucket must hold the swept rubble and topsoil');
  // partial fill at capacity: room is 30, sweep asks 100
  const r2 = ok(L, 'scoop', { sweep: [{ cell: 4, kg: 100 }] }, undefined, F, 'scoop to full');
  check(r2.taken === 30 && L.bucket().total === 180, 'a bucket with 30 kg of room must take only 30 kg');
  check(L.cell(4).mass.topsoil === 270, 'only the taken 30 kg may leave the ground');
  refuse(L, 'scoop', { sweep: [{ cell: 4, kg: 10 }] }, undefined, 'full bucket');
  // fresh patch for shape refusals
  const G = mk(), M = G.L;
  refuse(M, 'scoop', { sweep: [{ cell: 6, kg: 50 }] }, undefined, 'bedrock only cell');
  refuse(M, 'scoop', { sweep: [{ cell: 7, kg: 50 }] }, undefined, 'protected vegetation');
  refuse(M, 'scoop', { sweep: [{ cell: 0, kg: 50 }, { cell: 7, kg: 50 }] }, undefined, 'a sweep touching protected vegetation takes nothing at all');
  refuse(M, 'scoop', { sweep: [] }, undefined, 'empty sweep');
  refuse(M, 'scoop', {}, undefined, 'no sweep');
  refuse(M, 'scoop', { sweep: [{ cell: 16, kg: 5 }] }, undefined, 'cell outside the patch');
  refuse(M, 'scoop', { sweep: [{ cell: -1, kg: 5 }] }, undefined, 'negative cell');
  refuse(M, 'scoop', { sweep: [{ cell: 1.5, kg: 5 }] }, undefined, 'fractional cell');
  refuse(M, 'scoop', { sweep: [{ cell: 1, kg: 0 }] }, undefined, 'zero kg');
  refuse(M, 'scoop', { sweep: [{ cell: 1, kg: -5 }] }, undefined, 'negative kg');
  refuse(M, 'scoop', { sweep: [{ cell: 1, kg: 2.5 }] }, undefined, 'fractional kg');
  refuse(M, 'scoop', { sweep: [{ cell: 1, kg: 5 }, { cell: 1, kg: 5 }] }, undefined, 'same cell twice');
  refuse(M, 'scoop', { sweep: [{ cell: 1 }] }, undefined, 'no amount');
  refuse(M, 'scoop', { sweep: [{ cell: 1, kg: 5 }], cause: '' }, undefined, 'no cause');
  // a cell with bedrock and soil gives only soil; bedrock stays forever
  const H = mk({ bucket: 5000 });
  H.L.scoop({ sweep: [{ cell: 8, kg: 1000 }], witness: WS.scoop, cause: 'dig down' });
  check(H.L.cell(8).mass.bedrock === 500 && tot(H.L.cell(8).mass) === 500, 'digging a cell empty must leave exactly its bedrock');
  check(H.L.bucket().total === 450, 'all excavatable mass of the cell must be in the bucket, no bedrock');
  invariants(H.L, H, 'dug down');
  refuse(H.L, 'scoop', { sweep: [{ cell: 8, kg: 10 }] }, undefined, 'nothing left but bedrock');
  // packed ground: loose goes first, then packed (cell 2 has 100 kg packed topsoil, 200 loose)
  const P = mk({ bucket: 5000 });
  P.L.scoop({ sweep: [{ cell: 2, kg: 260 }], witness: WS.scoop, cause: 'dig packed' });
  check(P.L.cell(2).packed.topsoil === 40 && P.L.cell(2).mass.topsoil === 40, 'loose soil leaves before packed soil');
  invariants(P.L, P, 'packed dig');
  pass('scoop: the sweep decides, partial fill, full bucket refuses, bedrock and protected ground never leave');
}

// ===================================================================== bed cells cannot be dug
{
  const F = mk(), L = F.L;
  ok(L, 'addBed', { cell: 1 }, undefined, F, 'bed');
  refuse(L, 'scoop', { sweep: [{ cell: 1, kg: 10 }] }, undefined, 'a bed is not excavated');
  refuse(L, 'compact', { cells: [1] }, undefined, 'a bed is not rolled');
  pass('beds and protected vegetation are never dug or rolled');
}

// ===================================================================== tip
{
  const F = mk(), L = F.L;
  ok(L, 'scoop', { sweep: [{ cell: 5, kg: 150 }, { cell: 0, kg: 20 }] }, undefined, F, 'fill');
  refuse(L, 'tip', { target: { cell: 8 }, amount: 171 }, undefined, 'more than the bucket holds');
  refuse(L, 'tip', { target: { cell: 8 }, amount: 0 }, undefined, 'zero amount');
  refuse(L, 'tip', { target: { cell: 8 }, amount: 2.5 }, undefined, 'fractional amount');
  refuse(L, 'tip', { target: { cell: 99 } }, undefined, 'cell off the patch');
  refuse(L, 'tip', { target: { pile: 'nope' } }, undefined, 'unknown pile');
  refuse(L, 'tip', { target: {} }, undefined, 'no target');
  refuse(L, 'tip', {}, undefined, 'no target at all');
  refuse(L, 'tip', { target: { cell: 7 } }, undefined, 'protected vegetation is not buried');
  const r = ok(L, 'tip', { target: { cell: 8 }, amount: 100 }, undefined, F, 'tip 100');
  check(r.moved === 100 && L.bucket().total === 70 && tot(L.cell(8).mass) === tot(F.cells[8].mass) + 100, 'tipping 100 kg must move exactly 100 kg');
  check(L.cell(8).mass.rubble === 100 && L.bucket().mass.rubble === 50, 'rubble is tipped in layer order and is never turned into topsoil');
  check(L.cell(8).mass.topsoil === 300 && L.cell(8).mass.clay === 0, 'tipped rubble must not become topsoil');
  ok(L, 'tip', { target: { pile: 'p1' } }, undefined, F, 'tip rest to pile');
  check(L.bucket().total === 0 && tot(L.pile('p1').mass) === 70, 'the rest of the bucket goes to the named pile');
  refuse(L, 'tip', { target: { cell: 8 } }, undefined, 'empty bucket');
  // planted ground is not buried
  const G = mk(), M = G.L;
  M.addBed({ cell: 1, witness: WS.bed, cause: 'bed' }); M.plant({ cell: 1, id: 'seed1', witness: WS.plant, cause: 'seedling' });
  M.scoop({ sweep: [{ cell: 0, kg: 40 }], witness: WS.scoop, cause: 'dig' });
  refuse(M, 'tip', { target: { cell: 1 } }, undefined, 'planted seedling');
  pass('tip: exact amounts, only onto declared cells or piles, materials never change');
}

// ===================================================================== trailer
{
  const F = mk({ trailer: 250 }), L = F.L;
  refuse(L, 'loadTrailer', {}, undefined, 'empty bucket');
  ok(L, 'scoop', { sweep: [{ cell: 0, kg: 180 }] }, undefined, F, 'fill 1');
  ok(L, 'loadTrailer', {}, undefined, F, 'load 1');
  check(L.trailer().total === 180 && L.bucket().total === 0, 'the bucket load must be in the trailer, and only there');
  ok(L, 'scoop', { sweep: [{ cell: 1, kg: 180 }] }, undefined, F, 'fill 2');
  const r = ok(L, 'loadTrailer', {}, undefined, F, 'load 2 (room for 70)');
  check(r.moved === 70 && L.trailer().total === 250 && L.bucket().total === 110, 'a trailer with 70 kg of room takes 70 kg; the rest stays in the bucket, nothing is lost or spilled');
  refuse(L, 'loadTrailer', {}, undefined, 'full trailer');
  refuse(L, 'loadTrailer', { amount: 5 }, undefined, 'full trailer even for a small amount');
  // partial amounts and unloading
  const G = mk(), M = G.L;
  M.scoop({ sweep: [{ cell: 0, kg: 100 }], witness: WS.scoop, cause: 'dig' });
  refuse(M, 'loadTrailer', { amount: 101 }, undefined, 'more than the bucket holds');
  refuse(M, 'loadTrailer', { amount: 0 }, undefined, 'zero amount');
  ok(M, 'loadTrailer', { amount: 60 }, undefined, G, 'load 60');
  check(M.trailer().total === 60 && M.bucket().total === 40, 'a 60 kg load moves exactly 60 kg');
  refuse(M, 'unloadTrailer', { pile: 'zz' }, undefined, 'unknown pile');
  refuse(M, 'unloadTrailer', { pile: 'p1', amount: 61 }, undefined, 'more than the trailer holds');
  ok(M, 'unloadTrailer', { pile: 'p2', amount: 25 }, undefined, G, 'unload 25');
  check(M.trailer().total === 35 && tot(M.pile('p2').mass) === 25, 'unloading moves exactly 25 kg to the pile');
  ok(M, 'unloadTrailer', { pile: 'p2' }, undefined, G, 'unload rest');
  refuse(M, 'unloadTrailer', { pile: 'p2' }, undefined, 'empty trailer');
  pass('trailer: capacity never exceeded, remainder stays in the bucket, piles are named');
}

// ===================================================================== spill and deposits
{
  const F = mk(), L = F.L;
  refuse(L, 'spill', { from: 'bucket', cell: 9 }, undefined, 'empty bucket');
  ok(L, 'scoop', { sweep: [{ cell: 0, kg: 90 }] }, undefined, F, 'fill');
  refuse(L, 'spill', { from: 'sky', cell: 9 }, undefined, 'unknown source');
  refuse(L, 'spill', { cell: 9 }, undefined, 'no source');
  refuse(L, 'spill', { from: 'bucket', cell: 99 }, undefined, 'landing off the patch');
  refuse(L, 'spill', { from: 'bucket', cell: 9, amount: 91 }, undefined, 'more than the bucket holds');
  ok(L, 'spill', { from: 'bucket', cell: 9, amount: 40 }, undefined, F, 'spill 40');
  check(L.bucket().total === 50 && tot(L.deposit(9)) === 40 && L.deposit(9).topsoil === 40, 'a 40 kg spill becomes a 40 kg ground deposit on that cell, and nothing else');
  check(tot(L.cell(9).mass) === tot(F.cells[9].mass), 'a deposit is not yet part of the ground');
  const h0 = L.heightMm(9);
  check(h0 > 561, 'a deposit must show in the height of its cell');
  ok(L, 'spill', { from: 'bucket', cell: 9 }, undefined, F, 'spill rest');
  check(L.bucket().total === 0 && tot(L.deposit(9)) === 90, 'the whole load can spill');
  refuse(L, 'spread', { cell: 10 }, undefined, 'no deposit there');
  refuse(L, 'spread', { cell: 99 }, undefined, 'off the patch');
  ok(L, 'spread', { cell: 9 }, undefined, F, 'spread');
  check(tot(L.deposit(9)) === 0 && L.cell(9).mass.topsoil === 390, 'spreading moves the deposit into the ground of that cell');
  // trailer spill
  const G = mk(), M = G.L;
  M.scoop({ sweep: [{ cell: 0, kg: 60 }], witness: WS.scoop, cause: 'dig' });
  M.loadTrailer({ witness: WS.load, cause: 'load' });
  ok(M, 'spill', { from: 'trailer', cell: 12, amount: 15 }, undefined, G, 'trailer spill');
  check(M.trailer().total === 45 && tot(M.deposit(12)) === 15, 'a trailer spill is a ground deposit too');
  // a deposit may land on protected ground but cannot be spread into it
  refuse(M, 'spill', { from: 'sky', cell: 12 }, undefined, 'a spill from an unknown source, even though the trailer holds soil');
  refuse(M, 'spill', { cell: 12 }, undefined, 'a spill with no source, even though the trailer holds soil');
  M.spill({ from: 'trailer', cell: 7, witness: WS.spill, cause: 'spill on protected' });
  refuse(M, 'spread', { cell: 7 }, undefined, 'protected vegetation takes no spread');
  invariants(M, G, 'protected deposit');
  pass('spill: becomes a ground deposit, accounted, visible in height, spread only into open ground');
}

// ===================================================================== compaction
{
  const F = mk(), L = F.L;
  const h0 = L.heightMm(0), m0 = tot(L.cell(0).mass);
  const r = ok(L, 'compact', { cells: [0] }, undefined, F, 'compact');
  check(r.packed === 100, 'one pass packs the step amount of loose soil');
  check(tot(L.cell(0).mass) === m0, 'compaction must not change mass');
  check(L.heightMm(0) < h0, 'compaction must lower the surface');
  check(L.cell(0).packed.topsoil === 100, 'packed mass is recorded');
  check(S.totalMass(L) === MATS.reduce((a, k) => a + F.tot[k], 0), 'total mass after compaction');
  // repeated passes until fully packed, then refused
  for (let i = 0; i < 20 && !throws(() => go(L, 'compact', { cells: [0] })); i++) invariants(L, F, 'compact again');
  check(L.cell(0).packed.topsoil === 300 && L.cell(0).packed.sand === 100 && L.cell(0).packed.gravel === 50, 'a fully rolled cell is all packed');
  check(L.heightMm(0) < h0 - 40, 'a fully rolled cell is clearly lower');
  refuse(L, 'compact', { cells: [0] }, undefined, 'nothing loose left');
  refuse(L, 'compact', { cells: [] }, undefined, 'no cells');
  refuse(L, 'compact', {}, undefined, 'no cell list');
  refuse(L, 'compact', { cells: [0, 0] }, undefined, 'a cell twice');
  refuse(L, 'compact', { cells: [1, 99] }, undefined, 'a cell off the patch');
  refuse(L, 'compact', { cells: [7] }, undefined, 'protected vegetation');
  refuse(L, 'compact', { cells: [6] }, undefined, 'bedrock-only cell has nothing to pack');
  // only where the roller touches
  const G = mk(), M = G.L;
  const hh = [1, 2, 3].map((i) => M.heightMm(i));
  M.compact({ cells: [1], witness: WS.compact, cause: 'roll' });
  check(M.heightMm(1) < hh[0] && M.heightMm(2) === hh[1] && M.heightMm(3) === hh[2], 'only the rolled cell changes height');
  // one pass is bounded
  const P = mk({ tweak: (c) => { c[0].mass.topsoil = 1000; } });
  P.L.compact({ cells: [0], witness: WS.compact, cause: 'roll' });
  check(P.L.cell(0).packed.topsoil === 100, 'one pass cannot pack more than the step amount in a cell');
  pass('compaction: height changes through density, mass never, only under the roller');
}

// ===================================================================== slump
{
  const mound = (c) => { c[9].mass.topsoil = 3000; };
  const F = mk({ tweak: mound }), L = F.L;
  const heightsOf = (X) => Array.from({ length: 16 }, (_, i) => X.heightMm(i));
  const hmax0 = Math.max.apply(null, heightsOf(L));
  const packed0 = L.snapshot().cells.map((c) => J(c.packed));
  let moved = 0, calls = 0, last;
  for (; calls < 3000; calls++) {
    const b = J(L.snapshot());
    last = L.slump({ cause: 'settle' });
    invariants(L, F, 'slump call ' + calls);
    check(last.moved <= 35 * 2 * 16, 'one slump pass moved ' + last.moved + ' kg, over the bound');
    if (last.moved === 0) { check(J(L.snapshot()) === b, 'a slump that moves nothing must change nothing and log nothing'); break; }
    moved += last.moved;
  }
  check(last.moved === 0, 'slumping must come to rest within 3000 calls');
  check(moved > 1000 && Math.max.apply(null, heightsOf(L)) < hmax0, 'the mound must have slumped down');
  check(L.heightMm(9) > 0 && tot(L.cell(9).mass) < 3000 + 600, 'the mound lost material');
  // at rest: no unprotected neighbour pair is steeper than the slope limit; and idempotent
  const hs = heightsOf(L);
  for (let i = 0; i < 16; i++) {
    if (i % 4 < 3 && !F.cells[i].protected && !F.cells[i + 1].protected) check(Math.abs(hs[i] - hs[i + 1]) <= S.SLOPE_MM, 'at rest, cells ' + i + ' and ' + (i + 1) + ' differ by ' + Math.abs(hs[i] - hs[i + 1]) + ' mm');
    if (i + 4 < 16 && !F.cells[i].protected && !F.cells[i + 4].protected) check(Math.abs(hs[i] - hs[i + 4]) <= S.SLOPE_MM, 'at rest, cells ' + i + ' and ' + (i + 4) + ' differ by ' + Math.abs(hs[i] - hs[i + 4]) + ' mm');
  }
  const rest = J(L.snapshot());
  L.slump({ cause: 'again' }); L.slump({ cause: 'again', passes: 8 });
  check(J(L.snapshot()) === rest, 'slump must be idempotent at rest');
  check(L.snapshot().cells.every((c, i) => J(c.packed) === packed0[i]), 'slumping must never move packed ground');
  check(L.cell(7).mass.topsoil === 200, 'slumping must never move mass into or out of protected vegetation');
  // determinism: a second ledger from the same start ends identical
  const G = mk({ tweak: mound });
  for (let i = 0; i < calls + 1; i++) G.L.slump({ cause: 'settle' });
  check(J(G.L.snapshot().cells) === J(L.snapshot().cells), 'slump must be deterministic');
  // a bounded single pass
  const P = mk({ tweak: mound });
  const r = P.L.slump({ cause: 'one pass' });
  check(r.moved > 0 && r.moved <= S.SLUMP_MAX * 4, 'one pass from a single tall cell moves at most the bound for its four neighbours');
  // passes are validated and bounded
  const Q = mk({ tweak: mound });
  refuse(Q.L, 'slump', { passes: 0 }, NONE, 'zero passes');
  refuse(Q.L, 'slump', { passes: 9 }, NONE, 'too many passes');
  refuse(Q.L, 'slump', { passes: 1.5 }, NONE, 'fractional passes');
  refuse(Q.L, 'slump', { cause: '' }, NONE, 'no cause');
  ok(Q.L, 'slump', { passes: 3 }, NONE, Q, 'three passes');
  // beds do not slump
  const B = mk({ tweak: mound });
  B.L.addBed({ cell: 10, witness: WS.bed, cause: 'bed' });
  const bm = tot(B.L.cell(10).mass);
  for (let i = 0; i < 300; i++) B.L.slump({ cause: 'settle' });
  check(tot(B.L.cell(10).mass) === bm, 'a bed must not receive slumped soil');
  invariants(B.L, B, 'slump beside a bed');
  // protected vegetation beside a mound is neither buried nor eaten
  const PR = mk({ tweak: (c) => { c[11].mass.topsoil = 3000; } });
  for (let i = 0; i < 400; i++) PR.L.slump({ cause: 'settle' });
  check(PR.L.cell(7).mass.topsoil === 200 && tot(PR.L.cell(7).mass) === 700, 'slumping must not touch protected vegetation next to a mound');
  invariants(PR.L, PR, 'mound beside protected ground');
  // a wet mound: water the lost soil can no longer hold leaves through overflow, counted
  const WT = mk({ tweak: mound });
  WT.L.rain({ amount: 100000, witness: WS.rain, cause: 'wet' });
  const wetBefore = WT.L.water().overflow;
  for (let i = 0; i < 500; i++) { WT.L.slump({ cause: 'settle' }); invariants(WT.L, WT, 'wet slump ' + i); }
  check(WT.L.water().overflow > wetBefore, 'a wet mound that slumps must push surplus water out through the counted overflow');
  // rubble stays rubble, clay stays clay through slumping
  const R = mk({ tweak: (c) => { c[9].mass.rubble = 1500; c[9].mass.clay = 600; } });
  for (let i = 0; i < 1000; i++) R.L.slump({ cause: 'settle' });
  const inv = R.L.inventory();
  check(inv.ground.rubble === 1500 + 200 && inv.ground.clay === 600 + 80, 'slumping moves materials but never changes one into another');
  check(R.L.snapshot().cells.some((c, i) => i !== 9 && i !== 5 && c.mass.rubble > 0), 'rubble must actually have spread to neighbours');
  invariants(R.L, R, 'rubble slump');
  pass('slump: bounded, conservative, deterministic, loose only, idempotent at rest');
}

// ===================================================================== water
{
  const F = mk(), L = F.L;
  const dry = J(L.snapshot().cells.map((c) => c.mass));
  refuse(L, 'rain', { amount: 0 }, undefined, 'zero rain');
  refuse(L, 'rain', { amount: -5 }, undefined, 'negative rain');
  refuse(L, 'rain', { amount: 2.5 }, undefined, 'fractional rain');
  refuse(L, 'rain', { amount: 1000000 }, undefined, 'absurd rain');
  refuse(L, 'rain', {}, undefined, 'no amount');
  refuse(L, 'drain', {}, undefined, 'nothing to drain');
  const r = ok(L, 'rain', { amount: 160 }, undefined, F, 'rain 160');
  // 10 L per cell; cell 6 is bedrock only and holds none, so its 10 L overflow
  check(r.overflow === 10 && r.kept === 150, 'rain on bare bedrock cannot soak in: it overflows and is counted');
  check(L.cell(0).water === 10 && L.cell(6).water === 0, 'rain falls evenly on cells');
  const w = S.waterTotals(L);
  check(w.in === 160 && w.inCells === 150 && w.overflow === 10 && w.drainage === 0 && w.plantUse === 0, 'water ledger after rain');
  check(J(L.snapshot().cells.map((c) => c.mass)) === dry, 'rain and water never change dry mass');
  // remainder is given to the first cells, deterministically
  const G = mk(), M = G.L;
  ok(M, 'rain', { amount: 18 }, undefined, G, 'rain 18');
  check(M.cell(0).water === 2 && M.cell(1).water === 2 && M.cell(2).water === 1 && M.cell(15).water === 1, '18 L over 16 cells: the 2 left over go to the first two cells');
  // heavy rain fills to capacity and counts overflow; capacity never exceeded
  const H = mk(), N = H.L;
  ok(N, 'rain', { amount: 100000 }, undefined, H, 'cloudburst');
  const wt = S.waterTotals(N);
  check(wt.overflow > 90000 && wt.inCells > 0 && wt.in === wt.inCells + wt.overflow, 'a cloudburst mostly overflows and every litre is counted');
  check(N.cell(0).water === 87, 'cell 0 holds 75 + 10 + 2 litres at most');
  // drain: only to the named sink, a quarter at a time
  const before = N.waterInCells();
  const d = ok(N, 'drain', {}, undefined, H, 'drain');
  check(N.waterInCells() === before - d.drained && S.waterTotals(N).drainage === d.drained && d.drained > 0, 'drained water goes to the drainage sink');
  check(N.cell(0).water === 87 - Math.ceil(87 / 4), 'each cell drains a quarter (rounded up)');
  for (let i = 0; i < 40 && !throws(() => go(N, 'drain')); i++) invariants(N, H, 'drain again');
  check(N.waterInCells() === 0, 'repeated drainage empties the ground');
  // digging a wet cell: water that no longer fits leaves through overflow, counted, never vanishes
  const W = mk({ bucket: 5000 }), K = W.L;
  K.rain({ amount: 100000, witness: WS.rain, cause: 'wet' });
  const had = K.cell(0).water, ov = K.water().overflow;
  ok(K, 'scoop', { sweep: [{ cell: 0, kg: 300 }] }, undefined, W, 'dig wet cell');
  check(K.cell(0).water < had && K.water().overflow === ov + (had - K.cell(0).water), 'water a dug cell can no longer hold is counted as overflow');
  // slump and erosion on wet cells keep the ledger exact
  const E = mk(), Ee = E.L;
  Ee.rain({ amount: 100000, witness: WS.rain, cause: 'wet' });
  ok(Ee, 'erode', { cells: [3] }, undefined, E, 'erode a wet cell');
  pass('water: a separate ledger, rain in, named sinks, overflow counted, capacity never exceeded');
}

// ===================================================================== beds, plants, plant use
{
  const F = mk(), L = F.L;
  { const T = mk({ tweak: (c) => { c[13].mass.topsoil = 99; } }); refuse(T.L, 'addBed', { cell: 13 }, undefined, 'one kg short of the topsoil a bed needs'); ok(T.L, 'addBed', { cell: 5 }, undefined, T, 'exactly the topsoil a bed needs'); }
  refuse(L, 'addBed', { cell: 7 }, undefined, 'protected vegetation');
  refuse(L, 'addBed', { cell: 99 }, undefined, 'off the patch');
  refuse(L, 'addBed', { cell: 6 }, undefined, 'bedrock');
  refuse(L, 'plant', { cell: 1, id: 'a1' }, undefined, 'no bed yet');
  const before = S.massTotals(L);
  ok(L, 'addBed', { cell: 1 }, undefined, F, 'bed');
  check(J(S.massTotals(L)) === J(before), 'making a bed moves no mass');
  refuse(L, 'addBed', { cell: 1 }, undefined, 'bed twice');
  refuse(L, 'plant', { cell: 1, id: 'bad id!' }, undefined, 'bad plant id');
  refuse(L, 'plant', { cell: 1 }, undefined, 'no plant id');
  ok(L, 'plant', { cell: 1, id: 'a1' }, undefined, F, 'plant');
  refuse(L, 'plant', { cell: 1, id: 'a2' }, undefined, 'bed already planted');
  ok(L, 'addBed', { cell: 8 }, undefined, F, 'second bed');
  refuse(L, 'plant', { cell: 8, id: 'a1' }, undefined, 'plant id reused');
  refuse(L, 'plantUse', { cell: 1, amount: 1 }, undefined, 'dry ground: no water to use');
  refuse(L, 'plantUse', { cell: 8, amount: 1 }, undefined, 'unplanted bed');
  L.rain({ amount: 160, witness: WS.rain, cause: 'rain' });
  refuse(L, 'plantUse', { cell: 8, amount: 1 }, undefined, 'unplanted bed, even though it holds water');
  refuse(L, 'plantUse', { cell: 0, amount: 1 }, undefined, 'open ground, even though it holds water');
  refuse(L, 'plantUse', { cell: 1, amount: 11 }, undefined, 'more than the cell holds');
  refuse(L, 'plantUse', { cell: 1, amount: 0 }, undefined, 'zero use');
  refuse(L, 'plantUse', { cell: 1, amount: 1.5 }, undefined, 'fractional use');
  ok(L, 'plantUse', { cell: 1, amount: 4 }, undefined, F, 'plant use');
  const w = S.waterTotals(L);
  check(L.cell(1).water === 6 && w.plantUse === 4 && w.in === 160, 'plant use is an accounted sink: 4 L left the cell for the plantUse sink');
  check(L.cell(1).plant === 'a1' && L.cell(1).bed === true, 'plant and bed are recorded on the cell');
  pass('beds and plants: no mass moves; water use is an accounted sink');
}

// ===================================================================== erosion
{
  const F = mk(), L = F.L;
  refuse(L, 'erode', { cells: [0] }, undefined, 'inland cell');
  refuse(L, 'erode', { cells: [3, 0] }, undefined, 'one inland cell spoils the whole call');
  refuse(L, 'erode', { cells: [] }, undefined, 'no cells');
  refuse(L, 'erode', { cells: [3, 3] }, undefined, 'a cell twice');
  refuse(L, 'erode', { cells: [99] }, undefined, 'off the patch');
  const gone0 = tot(L.cell(3).mass);
  const r = ok(L, 'erode', { cells: [3, 15] }, undefined, F, 'erode');
  check(r.eroded === 80 && tot(L.sediment()) === 80, 'two coastal cells lose 40 kg each into the sediment reservoir');
  check(tot(L.cell(3).mass) === gone0 - 40 && L.sediment().topsoil === 80, 'erosion is a transfer to the sediment reservoir, not deletion (topsoil goes first here)');
  check(S.totalMass(L) === MATS.reduce((a, k) => a + F.tot[k], 0), 'erosion must not delete mass');
  for (let i = 0; i < 30 && !throws(() => go(L, 'erode', { cells: [3] })); i++) invariants(L, F, 'erode again');
  check(L.cell(3).mass.bedrock === 500 && tot(L.cell(3).mass) === 500, 'erosion takes every excavatable layer but never bedrock');
  check(L.sediment().topsoil >= 300 + 40 && L.sediment().sand >= 100 && L.sediment().gravel >= 50, 'sediment keeps the materials it received');
  refuse(L, 'erode', { cells: [3] }, undefined, 'nothing left to erode');
  pass('erosion: only coastal cells, bounded, moves mass to the sediment reservoir, bedrock stays');
}

// ===================================================================== witnesses: every physical fact must be exactly true
{
  function rich() {
    const F = mk(), L = F.L;
    L.scoop({ sweep: [{ cell: 0, kg: 100 }], witness: WS.scoop, cause: 'dig' });
    L.loadTrailer({ witness: WS.load, cause: 'load' });
    L.scoop({ sweep: [{ cell: 1, kg: 50 }], witness: WS.scoop, cause: 'dig' });
    L.spill({ from: 'bucket', cell: 9, amount: 20, witness: WS.spill, cause: 'spill' });
    L.rain({ amount: 320, witness: WS.rain, cause: 'rain' });
    L.addBed({ cell: 8, witness: WS.bed, cause: 'bed' });
    L.plant({ cell: 8, id: 'a1', witness: WS.plant, cause: 'plant' });
    L.addBed({ cell: 10, witness: WS.bed, cause: 'bed' });
    invariants(L, F, 'rich start');
    return F;
  }
  const CALLS = {
    scoop: { sweep: [{ cell: 2, kg: 10 }] }, tip: { target: { cell: 11 } }, loadTrailer: {}, unloadTrailer: { pile: 'p1' },
    spill: { from: 'bucket', cell: 12 }, spread: { cell: 9 }, compact: { cells: [0] }, erode: { cells: [3] }, rain: { amount: 100 },
    drain: {}, addBed: { cell: 12 }, plant: { cell: 10, id: 'b2' }, plantUse: { cell: 8, amount: 1 }
  };
  const BADS = [['false', false], ['missing', undefined], ['the string true', 'true'], ['the number 1', 1], ['null', null], ['an object', {}]];
  for (const op of Object.keys(CALLS)) {
    const good = rich(); // each op works once with full witnesses
    ok(good.L, op, CALLS[op], undefined, good, op + ' with every fact true');
    for (const key of Object.keys(WS[WK[op]])) {
      for (const [name, v] of BADS) {
        const F = rich(), w = Object.assign({}, WS[WK[op]]);
        if (v === undefined) delete w[key]; else w[key] = v;
        refuse(F.L, op, CALLS[op], w, op + ' with witness ' + key + ' ' + name);
      }
    }
    const F = rich();
    refuse(F.L, op, CALLS[op], NONE, op + ' with no witness at all');
    refuse(F.L, op, CALLS[op], null, op + ' with a null witness');
    refuse(F.L, op, CALLS[op], 'yes', op + ' with a text witness');
    refuse(F.L, op, Object.assign({}, CALLS[op], { cause: '   ' }), undefined, op + ' with a blank cause');
  }
  // the ledger never writes to a witness
  check(Object.isFrozen(WS.scoop), 'witnesses stay frozen');
  pass('witnesses: every op refuses a missing, false or non-true physical fact and changes nothing');
}

// ===================================================================== snapshot, restore, corrupt data
{
  const F = mk(), L = F.L;
  L.scoop({ sweep: [{ cell: 5, kg: 120 }, { cell: 2, kg: 50 }], witness: WS.scoop, cause: 'dig' });
  L.tip({ target: { pile: 'p1' }, amount: 40, witness: WS.tip, cause: 'tip' });
  L.spill({ from: 'bucket', cell: 12, amount: 10, witness: WS.spill, cause: 'spill' });
  L.loadTrailer({ witness: WS.load, cause: 'load' });
  L.compact({ cells: [0, 1], witness: WS.compact, cause: 'roll' });
  L.rain({ amount: 200, witness: WS.rain, cause: 'rain' });
  L.addBed({ cell: 1, witness: WS.bed, cause: 'bed' });
  L.plant({ cell: 1, id: 'a1', witness: WS.plant, cause: 'plant' });
  L.plantUse({ cell: 1, amount: 3, witness: WS.use, cause: 'use' });
  L.erode({ cells: [3], witness: WS.erode, cause: 'tide' });
  L.drain({ witness: WS.drain, cause: 'drain' });
  L.scoop({ sweep: [{ cell: 4, kg: 30 }], witness: WS.scoop, cause: 'dig again' });
  invariants(L, F, 'built state');
  const snap = L.snapshot();
  const R = S.restorePatch(JSON.parse(J(snap)));
  check(J(R.snapshot()) === J(snap), 'a restored ledger must give back an identical snapshot');
  invariants(R, F, 'restored');
  check(J(R.log()) === J(L.log()), 'the log must survive a restore');
  // after restoring, work continues identically
  const a = go(L, 'scoop', { sweep: [{ cell: 4, kg: 10 }] }), b = go(R, 'scoop', { sweep: [{ cell: 4, kg: 10 }] });
  check(J(a) === J(b) && J(L.snapshot()) === J(R.snapshot()), 'work after a restore must match work without one');
  // snapshots are copies; restore does not alias its input
  const s2 = L.snapshot(); s2.cells[0].mass.topsoil += 999; s2.bucket.mass.sand = 5; s2.log.pop();
  invariants(L, F, 'after tampering with a returned snapshot');
  const src = JSON.parse(J(snap)), R2 = S.restorePatch(src);
  src.cells[0].mass.topsoil = 12345; src.log.length = 0;
  check(J(R2.snapshot()) === J(snap), 'restore must copy its input, not keep a reference to it');
  // views are copies: changing one changes nothing
  const v1 = L.cell(0); v1.mass.topsoil += 777; v1.water += 5;
  const v2 = L.bucket(); v2.mass.sand += 9;
  const v3 = L.log(); v3.pop(); L.water().rain += 3; L.sediment().sand += 4; L.trailer().mass.clay += 4; L.deposit(12).sand += 5; L.pile('p1').mass.sand += 6; L.inventory().ground.sand += 7; L.size().w = 99;
  invariants(L, F, 'after tampering with returned views');
  check(L.cell(0).mass.topsoil !== v1.mass.topsoil && L.log().length === v3.length + 1, 'returned views must be copies');
  const w = Object.assign({}, WS.scoop); Object.freeze(w);
  check(!throws(() => L.scoop({ sweep: [{ cell: 4, kg: 1 }], witness: w, cause: 'frozen witness ok' })), 'a frozen witness must be accepted');
  // corrupt data is rejected, one fault at a time
  let kinds = 0;
  const bad = (name, mut) => {
    kinds++;
    const x = JSON.parse(J(snap)); mut(x);
    check(throws(() => S.restorePatch(x)), 'restore accepted corrupt data: ' + name);
  };
  check(throws(() => S.restorePatch(null)), 'restore accepted null');
  check(throws(() => S.restorePatch('x')), 'restore accepted a string');
  check(throws(() => S.restorePatch({})), 'restore accepted an empty object');
  check(throws(() => S.restorePatch(JSON.parse(J(Object.assign({}, snap, { version: 2 }))))), 'restore accepted another version');
  bad('mass created in a cell', (x) => { x.cells[0].mass.topsoil += 1; });
  bad('mass lost from a cell', (x) => { x.cells[0].mass.sand -= 1; });
  bad('mass moved between materials', (x) => { x.cells[0].mass.sand -= 5; x.cells[0].mass.clay += 5; });
  bad('negative mass (balanced elsewhere)', (x) => { x.cells[0].mass.gravel = -5; x.cells[1].mass.gravel += 5 + 0; x.cells[1].mass.gravel += 0; });
  bad('fractional mass', (x) => { x.cells[0].mass.topsoil += 0.5; x.cells[1].mass.topsoil -= 0.5; });
  bad('bucket mass invented', (x) => { x.bucket.mass.topsoil += 1; });
  bad('trailer mass doubled', (x) => { x.trailer.mass.rubble *= 2; x.trailer.mass.topsoil *= 2; });
  bad('bucket over capacity (balanced)', (x) => { x.bucketCapacity = 5; });
  bad('trailer over capacity', (x) => { x.trailerCapacity = 5; });
  bad('bucket carrying bedrock', (x) => { x.bucket.mass.bedrock = 1; x.cells[0].mass.bedrock -= 1; });
  bad('packed more than total', (x) => { x.cells[0].packed.topsoil = x.cells[0].mass.topsoil + 1; });
  bad('negative packed', (x) => { x.cells[0].packed.sand = -1; });
  bad('deposit mass invented', (x) => { x.deposits[0].mass.topsoil += 1; });
  bad('deposit listed empty', (x) => { x.deposits.push({ cell: 14, mass: { topsoil: 0, clay: 0, sand: 0, gravel: 0, rubble: 0, bedrock: 0 } }); });
  bad('deposit on two entries for one cell', (x) => { x.deposits.push(JSON.parse(J(x.deposits[0]))); });
  bad('deposit off the patch', (x) => { x.deposits[0].cell = 99; });
  bad('pile mass invented', (x) => { x.piles[0].mass.topsoil += 1; });
  bad('duplicate pile', (x) => { x.piles.push(JSON.parse(J(x.piles[0]))); });
  bad('pile off the patch', (x) => { x.piles[0].cell = 99; });
  bad('sediment invented', (x) => { x.sediment.mass.sand += 1; });
  bad('origin edited to hide a loss', (x) => { x.origin.mass.topsoil -= 1; });
  bad('water created in a cell', (x) => { x.cells[0].water += 1; });
  bad('water ledger raised', (x) => { x.water.rain += 1; });
  bad('water ledger lowered', (x) => { x.water.drainage -= 1; });
  bad('negative water sink', (x) => { x.water.overflow = -1; x.water.rain -= 1; });
  bad('cell water over its capacity', (x) => { x.cells[0].water += 500; x.water.rain += 500; });
  bad('missing water field', (x) => { delete x.water.plantUse; });
  bad('plant without a bed', (x) => { x.cells[0].plant = 'ghost'; });
  bad('two plants with one id', (x) => { x.cells[0].bed = true; x.cells[0].plant = 'a1'; });
  bad('bed on protected ground', (x) => { x.cells[7].bed = true; });
  bad('cell with an extra field', (x) => { x.cells[0].colour = 'red'; });
  bad('cell with a missing field', (x) => { delete x.cells[0].coastal; });
  bad('wrong number of cells', (x) => { x.cells.pop(); });
  bad('an extra empty cell', (x) => { x.cells.push(JSON.parse(J(x.cells[6])).mass && { mass: { topsoil: 0, clay: 0, sand: 0, gravel: 0, rubble: 0, bedrock: 0 }, packed: { topsoil: 0, clay: 0, sand: 0, gravel: 0, rubble: 0 }, coastal: false, protected: false, bed: false, plant: null, water: 0 }); });
  bad('patch grown past 12', (x) => { x.w = 13; });
  {
    const z = () => ({ topsoil: 0, clay: 0, sand: 0, gravel: 0, rubble: 0, bedrock: 0 });
    const strip = S.createPatch({ w: 12, h: 1, cells: Array.from({ length: 12 }, () => ({ mass: { topsoil: 1 } })), cause: 'strip' }).snapshot();
    check(!throws(() => S.restorePatch(JSON.parse(J(strip)))), 'a 12 x 1 snapshot must restore');
    const wide = JSON.parse(J(strip)); wide.w = 13; wide.cells.push({ mass: z(), packed: { topsoil: 0, clay: 0, sand: 0, gravel: 0, rubble: 0 }, coastal: false, protected: false, bed: false, plant: null, water: 0 });
    check(throws(() => S.restorePatch(wide)), 'restore accepted a patch 13 cells wide');
    const tall = JSON.parse(J(strip)); tall.w = 1; tall.h = 12; check(!throws(() => S.restorePatch(tall)), 'a 1 x 12 snapshot must restore');
    tall.h = 13; tall.cells.push(JSON.parse(J(wide.cells[12]))); check(throws(() => S.restorePatch(tall)), 'restore accepted a patch 13 cells tall');
    kinds += 2;
  }
  bad('log with a gap', (x) => { x.log.splice(2, 1); });
  bad('log out of order', (x) => { const t = x.log[1]; x.log[1] = x.log[2]; x.log[2] = t; });
  bad('log entry without a cause', (x) => { x.log[3].cause = ''; });
  bad('log not an array', (x) => { x.log = {}; });
  bad('log starting at zero', (x) => { x.log.forEach((e) => { e.n -= 1; }); });
  bad('extra top-level field', (x) => { x.bonus = 1; });
  bad('missing top-level field', (x) => { delete x.sediment; });
  bad('bucket with an extra field', (x) => { x.bucket.note = 'x'; });
  bad('material field missing', (x) => { delete x.cells[0].mass.clay; });
  bad('unknown material', (x) => { x.cells[0].mass.mud = 0; });
  pass('restore rejects corrupt data (' + kinds + ' kinds) and copies what it is given');
}

// ===================================================================== a long deterministic random-looking sequence
{
  let seed = 20240607;
  const rnd = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 8) % n; };
  const F = mk({ tweak: (c) => { c[9].mass.topsoil = 1200; c[12].mass.rubble = 400; } }), L = F.L;
  const OPS = ['scoop', 'scoop', 'scoop', 'tip', 'tip', 'loadTrailer', 'unloadTrailer', 'spill', 'spread', 'spread', 'compact', 'slump', 'slump', 'erode', 'rain', 'drain', 'addBed', 'plant', 'plantUse'];
  const ok_ = {}; const refused_ = {};
  const plantNames = ['a', 'b', 'c', 'd', 'e', 'f'];
  let restoreAt = 0;
  for (let step = 0; step < 4000; step++) {
    const op = OPS[rnd(OPS.length)];
    const cell = rnd(18) - 1; // sometimes invalid
    const amount = rnd(5) === 0 ? rnd(300) - 20 : undefined;
    let a = {};
    if (op === 'scoop') a = { sweep: [{ cell, kg: 1 + rnd(90) }].concat(rnd(3) === 0 ? [{ cell: rnd(16), kg: 1 + rnd(50) }] : []) };
    else if (op === 'tip') a = { target: rnd(3) === 0 ? { pile: rnd(2) ? 'p1' : 'p2' } : { cell }, amount };
    else if (op === 'loadTrailer') a = { amount };
    else if (op === 'unloadTrailer') a = { pile: rnd(2) ? 'p1' : 'p2', amount };
    else if (op === 'spill') a = { from: rnd(2) ? 'bucket' : 'trailer', cell, amount };
    else if (op === 'spread') a = { cell };
    else if (op === 'compact') a = { cells: [cell, rnd(16)].slice(0, 1 + rnd(2)) };
    else if (op === 'slump') a = { passes: 1 + rnd(3) };
    else if (op === 'erode') a = { cells: rnd(2) ? [3] : [3, 15] };
    else if (op === 'rain') a = { amount: 1 + rnd(400) };
    else if (op === 'addBed') a = { cell };
    else if (op === 'plant') a = { cell, id: plantNames[rnd(6)] };
    else if (op === 'plantUse') a = { cell, amount: 1 + rnd(6) };
    // one call in eight carries one wrong physical fact
    let w;
    if (op !== 'slump' && rnd(8) === 0) {
      const key = Object.keys(WS[WK[op]]);
      const k = key[rnd(key.length)];
      w = Object.assign({}, WS[WK[op]]); if (rnd(2)) w[k] = false; else delete w[k];
      const before = J(L.snapshot()), n = L.log().length;
      check(throws(() => go(L, op, a, w)), 'step ' + step + ': ' + op + ' with a wrong witness was accepted');
      check(J(L.snapshot()) === before && L.log().length === n, 'step ' + step + ': ' + op + ' with a wrong witness changed something');
      continue;
    }
    const before = J(L.snapshot()), n = L.log().length;
    const e = throws(() => go(L, op, a, w));
    if (e) {
      refused_[op] = (refused_[op] || 0) + 1;
      check(J(L.snapshot()) === before && L.log().length === n, 'step ' + step + ': refused ' + op + ' (' + e.message + ') changed something');
    } else {
      ok_[op] = (ok_[op] || 0) + 1;
      const grew = L.log().length - n;
      check(grew === 1 || (op === 'slump' && grew === 0), 'step ' + step + ': ' + op + ' wrote ' + grew + ' log entries');
    }
    invariants(L, F, 'step ' + step + ' ' + op);
    // save and load mid-sequence at a changing interval: no mass duplicated or lost
    if (step >= restoreAt) {
      const R = S.restorePatch(JSON.parse(J(L.snapshot())));
      check(J(R.snapshot()) === J(L.snapshot()), 'step ' + step + ': restore changed the ledger');
      invariants(R, F, 'restored at step ' + step);
      restoreAt = step + 1 + rnd(7);
    }
  }
  for (const op of ['scoop', 'tip', 'loadTrailer', 'unloadTrailer', 'spill', 'spread', 'spread', 'compact', 'slump', 'erode', 'rain', 'drain', 'addBed', 'plant', 'plantUse']) {
    check((ok_[op] || 0) >= 5, 'the random sequence must exercise ' + op + ' successfully at least 5 times, got ' + (ok_[op] || 0));
  }
  check(Object.keys(refused_).length >= 8, 'the random sequence must also exercise refusals');
  const w = S.waterTotals(L);
  check(w.in > 0 && w.drainage > 0 && w.overflow > 0 && w.plantUse > 0, 'the random sequence must reach every water sink');
  check(tot(L.sediment()) > 0 && tot(L.trailer().mass) >= 0, 'the random sequence must reach the sea');
  pass('4000 random-looking operations: mass equal after each, never negative, capacities held, log gapless');
}

// ===================================================================== no invisible placement, no pickup from nowhere
{
  const F = mk(), L = F.L;
  // there is no call that adds mass or takes it from nowhere
  const names = Object.keys(L);
  check(!names.some((k) => /^(add|give|create|spawn|set|pickup|grab|grow)/i.test(k) && k !== 'addBed'), 'the ledger must offer no way to invent stock');
  // with an empty bucket and trailer nothing can be placed anywhere
  for (const [op, a] of [['tip', { target: { cell: 1 } }], ['tip', { target: { pile: 'p1' } }], ['loadTrailer', {}], ['unloadTrailer', { pile: 'p1' }], ['spill', { from: 'bucket', cell: 1 }], ['spill', { from: 'trailer', cell: 1 }], ['spread', { cell: 1 }]]) {
    refuse(L, op, a, undefined, 'placing with nothing carried: ' + op);
  }
  // placement needs the target to be visible and clear
  ok(L, 'scoop', { sweep: [{ cell: 0, kg: 30 }] }, undefined, F, 'fill');
  refuse(L, 'tip', { target: { cell: 1 } }, Object.assign({}, WS.tip, { targetVisible: false }), 'invisible target');
  refuse(L, 'tip', { target: { pile: 'p1' } }, Object.assign({}, WS.tip, { targetClear: false }), 'blocked target');
  refuse(L, 'unloadTrailer', { pile: 'p1' }, undefined, 'nothing in trailer to place');
  // over the trailer opening is required: a tip witness is not a trailer witness
  refuse(L, 'loadTrailer', {}, WS.tip, 'a tip witness does not open the trailer');
  refuse(L, 'tip', { target: { cell: 1 } }, WS.load, 'a trailer witness does not allow tipping');
  refuse(L, 'scoop', { sweep: [{ cell: 1, kg: 5 }] }, WS.compact, 'a roller witness does not allow scooping');
  // timers cannot change anything: calling nothing changes nothing, and the ledger has no tick
  check(!names.some((k) => /tick|update|step|advance|timer|time/i.test(k)), 'there must be no timer or tick entry point');
  pass('no invisible placement, no mass from nowhere, no timer-driven change');
}

console.log('PASS: ' + passes + ' test groups passed');
