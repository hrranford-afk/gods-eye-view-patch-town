// Locked test: one full dig, carry, tip, compact, bed, plant, drain, slump, erode chain, logged step by step with
// the exact mass in every reservoir, then the same chain with a save and restore after every single step, then
// a restore from every step followed by the rest of the chain. Do not edit to make a broken version pass.
const S = require('../soil.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
const MATS = ['topsoil', 'clay', 'sand', 'gravel', 'rubble', 'bedrock'];
const sum = (m) => MATS.reduce((a, k) => a + (m[k] || 0), 0);
function throws(fn) { try { fn(); } catch (e) { return e; } return null; }

const W = {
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
Object.values(W).forEach(Object.freeze); Object.freeze(W);

const CELLS = [];
for (let i = 0; i < 16; i++) CELLS.push({ mass: { topsoil: 300, sand: 100, gravel: 50, bedrock: 500 } });
CELLS[3].coastal = true; CELLS[15].coastal = true;
CELLS[6] = { mass: { bedrock: 800 } };
CELLS[7] = { mass: { topsoil: 200, bedrock: 500 }, protected: true };
CELLS[13] = { mass: { topsoil: 2000, bedrock: 500 } };
const EXPECT = {}; MATS.forEach((k) => { EXPECT[k] = CELLS.reduce((a, c) => a + (c.mass[k] || 0), 0); });
const TOTAL = sum(EXPECT);

// each step: [name, function, expected kg in [bucket, trailer, deposits, pile p1, sediment], expected log type]
const CHAIN = [
  ['create', () => S.createPatch({ w: 4, h: 4, cells: CELLS, bucketCapacity: 180, trailerCapacity: 200, piles: [{ id: 'p1', cell: 9 }, { id: 'p2', cell: 10 }], cause: 'work patch' }), [0, 0, 0, 0, 0], 'create'],
  ['dig a', (L) => L.scoop({ sweep: [{ cell: 0, kg: 100 }], witness: W.scoop, cause: 'dig at the north end' }), [100, 0, 0, 0, 0], 'scoop'],
  ['dig b', (L) => L.scoop({ sweep: [{ cell: 1, kg: 60 }], witness: W.scoop, cause: 'dig next to it' }), [160, 0, 0, 0, 0], 'scoop'],
  ['load trailer', (L) => L.loadTrailer({ witness: W.load, cause: 'bucket over the trailer opening' }), [0, 160, 0, 0, 0], 'load'],
  ['dig c', (L) => L.scoop({ sweep: [{ cell: 4, kg: 80 }], witness: W.scoop, cause: 'dig for the bed' }), [80, 160, 0, 0, 0], 'scoop'],
  ['spill', (L) => L.spill({ from: 'bucket', cell: 9, amount: 30, witness: W.spill, cause: 'bucket tipped on the track' }), [50, 160, 30, 0, 0], 'spill'],
  ['tip', (L) => L.tip({ target: { cell: 8 }, witness: W.tip, cause: 'fill the bed site' }), [0, 160, 30, 0, 0], 'tip'],
  ['spread', (L) => L.spread({ cell: 9, witness: W.spread, cause: 'level the spill' }), [0, 160, 0, 0, 0], 'spread'],
  ['compact', (L) => L.compact({ cells: [8, 9], witness: W.compact, cause: 'roller over the new ground' }), [0, 160, 0, 0, 0], 'compact'],
  ['rain', (L) => L.rain({ amount: 160, witness: W.rain, cause: 'shower' }), [0, 160, 0, 0, 0], 'rain'],
  ['bed', (L) => L.addBed({ cell: 8, witness: W.bed, cause: 'raised bed framed' }), [0, 160, 0, 0, 0], 'bed'],
  ['plant', (L) => L.plant({ cell: 8, id: 'seed1', witness: W.plant, cause: 'seedling set' }), [0, 160, 0, 0, 0], 'plant'],
  ['plant use', (L) => L.plantUse({ cell: 8, amount: 5, witness: W.use, cause: 'seedling drinks' }), [0, 160, 0, 0, 0], 'plantUse'],
  ['drain', (L) => L.drain({ witness: W.drain, cause: 'water sinks away' }), [0, 160, 0, 0, 0], 'drain'],
  ['unload trailer', (L) => L.unloadTrailer({ pile: 'p1', witness: W.unload, cause: 'trailer over the pile' }), [0, 0, 0, 160, 0], 'unload'],
  ['slump', (L) => L.slump({ passes: 8, cause: 'the mound settles' }), [0, 0, 0, 160, 0], 'slump'],
  ['erode', (L) => L.erode({ cells: [3], witness: W.erode, cause: 'high tide on the coast' }), [0, 0, 0, 160, 40], 'erode']
];

function place(L) {
  const s = L.snapshot();
  return [sum(s.bucket.mass), sum(s.trailer.mass), s.deposits.reduce((a, d) => a + sum(d.mass), 0), sum(s.piles.find((p) => p.id === 'p1').mass), sum(s.sediment.mass)];
}
function run(restoreEach) {
  let L = null;
  const trace = [];
  CHAIN.forEach(([name, fn, where, type], i) => {
    const r = fn(L);
    if (i === 0) L = r;
    if (restoreEach) {
      const before = J(L.snapshot());
      L = S.restorePatch(JSON.parse(before));
      check(J(L.snapshot()) === before, 'step ' + name + ': restore changed the ledger');
    }
    S.audit(L);
    check(S.totalMass(L) === TOTAL, 'step ' + name + ': total dry mass is ' + S.totalMass(L) + ', should always be ' + TOTAL + (restoreEach ? ' (after restore)' : ''));
    const mt = S.massTotals(L);
    MATS.forEach((k) => check(mt[k] === EXPECT[k], 'step ' + name + ': dry ' + k + ' is ' + mt[k] + ', should be ' + EXPECT[k]));
    check(J(place(L)) === J(where), 'step ' + name + ': bucket, trailer, deposits, pile, sediment hold ' + J(place(L)) + ', expected ' + J(where) + (restoreEach ? ' (after restore)' : ''));
    const w = S.waterTotals(L);
    check(w.in === w.inCells + w.drainage + w.plantUse + w.overflow, 'step ' + name + ': water in does not equal water held plus sinks');
    const log = L.log();
    check(log.length === i + 1 && log[i].n === i + 1 && log[i].type === type, 'step ' + name + ': log entry ' + (i + 1) + ' must be a numbered ' + type + ' entry, got ' + J(log[i]));
    check(typeof log[i].cause === 'string' && log[i].cause.trim().length > 0, 'step ' + name + ': log entry has no cause');
    trace.push(J(L.snapshot()));
  });
  return { L, trace };
}

const plain = run(false);
const L = plain.L;
// exact end state of the story
check(L.cell(0).mass.topsoil === 200 && L.cell(1).mass.topsoil === 240 && L.cell(4).mass.topsoil === 220, 'the three dug cells hold what the sweeps left');
check(L.cell(8).bed === true && L.cell(8).plant === 'seed1', 'the bed is planted');
check(L.cell(8).packed.topsoil === 100 && L.cell(9).packed.topsoil === 100, 'the roller packed 100 kg in each rolled cell');
check(L.cell(3).mass.topsoil === 260 && L.sediment().topsoil === 40, 'the coast lost 40 kg to the sediment reservoir');
check(L.cell(13).mass.topsoil < 2000, 'the tall mound slumped');
check(L.cell(6).mass.bedrock === 800 && L.cell(6).mass.topsoil === 0, 'bedrock never gave or took anything');
const w = S.waterTotals(L);
check(w.in === 160 && w.overflow === 10 && w.plantUse === 5 && w.drainage === 44 && w.inCells === 101, 'water ledger after the story: 160 in, 10 overflow (bare rock), 5 used by the seedling, 44 drained, 101 left; got ' + J(w));
check(L.cell(8).water === 3, 'the planted bed holds 3 L at the end');
check(L.heightMm(8) < 600 + 400, 'bed height is sane');
console.log('PASS: the chain gives exact mass in every reservoir at every step');

// the same chain with a save and restore after every single step
const withRestore = run(true);
check(plain.trace.length === withRestore.trace.length, 'both runs must have the same number of steps');
plain.trace.forEach((t, i) => check(t === withRestore.trace[i], 'step ' + CHAIN[i][0] + ': a run restored after every step differs from the run without restores'));
console.log('PASS: save and restore after every step gives identical results');

// a restore taken at every step, then the rest of the chain, ends in the same place
for (let k = 0; k < CHAIN.length; k++) {
  let X = S.restorePatch(JSON.parse(plain.trace[k]));
  for (let i = k + 1; i < CHAIN.length; i++) CHAIN[i][1](X);
  check(J(X.snapshot()) === plain.trace[CHAIN.length - 1], 'a restore after step ' + CHAIN[k][0] + ' followed by the remaining steps does not end where the plain run ends');
  check(S.totalMass(X) === TOTAL, 'restoring after step ' + CHAIN[k][0] + ' lost or duplicated mass');
}
console.log('PASS: a restore after any step followed by the rest of the chain ends identically');

// interruption: a step that is refused halfway changes nothing, and the real step still works once
{
  const stepOf = (n) => CHAIN.findIndex((c) => c[0] === n);
  const upTo = (n) => { const X = CHAIN[0][1](); for (let i = 1; i <= stepOf(n); i++) CHAIN[i][1](X); return X; };
  const cases = [
    ['dig c', (X, w) => X.scoop({ sweep: [{ cell: 4, kg: 80 }], witness: w, cause: 'interrupted' }), 'scoop'],
    ['load trailer', (X, w) => X.loadTrailer({ witness: w, cause: 'interrupted' }), 'load'],
    ['tip', (X, w) => X.tip({ target: { cell: 8 }, witness: w, cause: 'interrupted' }), 'tip'],
    ['unload trailer', (X, w) => X.unloadTrailer({ pile: 'p1', witness: w, cause: 'interrupted' }), 'unload']
  ];
  for (const [stepName, call, wk] of cases) {
    const i = stepOf(stepName);
    const X = upTo(CHAIN[i - 1][0]);
    for (const key of Object.keys(W[wk])) {
      const bad = Object.assign({}, W[wk]); bad[key] = false;
      const before = J(X.snapshot());
      check(throws(() => call(X, bad)), 'step ' + stepName + ': interrupted with ' + key + ' false but accepted');
      check(J(X.snapshot()) === before, 'step ' + stepName + ': an interrupted step changed the ledger');
    }
    CHAIN[i][1](X);
    check(J(X.snapshot()) === plain.trace[i], 'step ' + stepName + ': after an interruption the real step does not give the same result');
  }
  // a duplicate completion of a transfer cannot duplicate mass: the carrier is empty
  const dups = [
    ['load trailer', (X) => X.loadTrailer({ witness: W.load, cause: 'again' })],
    ['tip', (X) => X.tip({ target: { cell: 8 }, witness: W.tip, cause: 'again' })],
    ['spread', (X) => X.spread({ cell: 9, witness: W.spread, cause: 'again' })],
    ['bed', (X) => X.addBed({ cell: 8, witness: W.bed, cause: 'again' })],
    ['plant', (X) => X.plant({ cell: 8, id: 'seed2', witness: W.plant, cause: 'again' })],
    ['unload trailer', (X) => X.unloadTrailer({ pile: 'p1', witness: W.unload, cause: 'again' })]
  ];
  for (const [stepName, call] of dups) {
    const X = upTo(stepName);
    if (stepName === 'plant') { /* the bed already holds seed1 */ }
    const before = J(X.snapshot());
    check(throws(() => call(X)), 'step ' + stepName + ': a repeated completion was accepted');
    check(J(X.snapshot()) === before, 'step ' + stepName + ': a repeated completion changed the ledger');
    const R = S.restorePatch(JSON.parse(before));
    check(throws(() => call(R)), 'step ' + stepName + ': a repeated completion after a restore was accepted');
    check(J(R.snapshot()) === before, 'step ' + stepName + ': a repeated completion after a restore changed the ledger');
  }
}
console.log('PASS: interrupted and repeated steps never duplicate or lose mass');
console.log('PASS: 4 trace groups passed');
