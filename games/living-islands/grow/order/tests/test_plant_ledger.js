// Locked test for PART 2 (plant_ledger.js, which uses seed_lots.js). Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random (a seeded generator lives inside this file).
const L = require('../seed_lots.js');
const G = require('../plant_ledger.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));

check(G && ['createGarden', 'restoreGarden', 'audit', 'waterTotals', 'checkWitness'].every((k) => typeof G[k] === 'function'), 'createGarden, restoreGarden, audit, waterTotals and checkWitness must be exported');

// ---------- witnesses (frozen: the ledger must never write to a witness it is given) ----------
const WS = {
  tender: { orderDelivered: true },
  hole: { dibberTouchesGround: true, holeClear: true },
  seed: { holePrepared: true, seedPlaced: true },
  sapling: { holePrepared: true, rootBallHeld: true, stemNotGripped: true },
  water: { waterFlowing: true, nozzleOverPlant: true },
  rain: { rainFalling: true, inletOpen: true },
  tick: { clockTicked: true, conditionsRead: true }
};
Object.values(WS).forEach(Object.freeze); Object.freeze(WS);
const GOOD = { light: 2, exposure: 0, season: 'spring', weather: 'calm' };
const COND = (o) => Object.freeze(Object.assign({}, GOOD, o || {}));
let N = 0;
const op = () => 'op' + (++N);
const A = {
  tender: (g, o) => g.tender(Object.assign({ op: op(), order: 'ord' + (++N), cause: 'tender order', witness: WS.tender }, o)),
  hole: (g, plot, o) => g.prepareHole(Object.assign({ op: op(), plot, cause: 'dibber hole', witness: WS.hole }, o)),
  plant: (g, plot, lot, id, o) => g.plant(Object.assign({ op: op(), plot, lot, id, cause: 'planted', witness: lot === 'shorepine' ? WS.sapling : WS.seed }, o)),
  water: (g, plant, tank, litres, o) => g.water(Object.assign({ op: op(), plant, tank, litres, cause: 'watered', witness: WS.water }, o)),
  rain: (g, tank, litres, o) => g.collectRain(Object.assign({ op: op(), tank, litres, cause: 'rain in the gutter', witness: WS.rain }, o)),
  tick: (g, cond, o) => g.tick(Object.assign({ op: op(), tick: g.getTick() + 1, conditions: cond || COND(), cause: 'game clock', witness: WS.tick }, o))
};

// ---------- fixture ----------
function plotsSpec() {
  return [
    { id: 'a1', surface: 'topsoil', topsoilKg: 200 },
    { id: 'a2', surface: 'topsoil', topsoilKg: 200, shelter: 1 },
    { id: 'a3', surface: 'topsoil', topsoilKg: 200, shelter: 2 },
    { id: 'c1', surface: 'clay', topsoilKg: 150 },
    { id: 's1', surface: 'sand', topsoilKg: 150 },
    { id: 'r1', surface: 'rubble', topsoilKg: 500 },
    { id: 'g1', surface: 'gravel', topsoilKg: 500 },
    { id: 'b1', surface: 'bedrock', topsoilKg: 0 },
    { id: 'th', surface: 'topsoil', topsoilKg: 50 },
    { id: 'h1', surface: 'topsoil', topsoilKg: 200, protected: true },
    { id: 'n1', surface: 'topsoil', topsoilKg: 200, nursery: true },
    { id: 'n2', surface: 'topsoil', topsoilKg: 200, nursery: true }
  ];
}
function mk(o) {
  o = o || {};
  return G.createGarden({
    plots: o.plots || plotsSpec(),
    tanks: o.tanks || [{ id: 'tankA', capacity: 40, litres: 20 }, { id: 'tankB', capacity: 10, litres: 0 }],
    stores: o.stores || [{ id: 'barn', capacity: 30 }, { id: 'tiny', capacity: 3 }],
    cause: 'test garden'
  });
}
// a garden part way through the story
function mid() {
  const g = mk();
  A.tender(g, { order: 'T1', lot: 'moonkale', count: 3 }); A.tender(g, { order: 'T2', lot: 'shorepine', count: 2 }); A.tender(g, { order: 'T3', lot: 'sunbean', count: 2 });
  A.hole(g, 'c1'); A.plant(g, 'c1', 'moonkale', 'pk');
  A.hole(g, 'n1'); A.plant(g, 'n1', 'shorepine', 'pine');
  A.hole(g, 'a1'); A.plant(g, 'a1', 'sunbean', 'bean');
  A.water(g, 'pk', 'tankA', 2); A.water(g, 'pine', 'tankA', 3); A.rain(g, 'tankB', 6);
  A.tick(g); A.tick(g, COND({ light: 0 }));
  return g;
}

// ---------- checkWitness ----------
check(throws(() => G.checkWitness(undefined, ['a'], 'x')) && throws(() => G.checkWitness(null, ['a'], 'x')) && throws(() => G.checkWitness('a', ['a'], 'x')) && throws(() => G.checkWitness({}, ['a'], 'x')) && throws(() => G.checkWitness({ a: false }, ['a'], 'x')) && throws(() => G.checkWitness({ a: 'true' }, ['a'], 'x')) && throws(() => G.checkWitness({ a: 1 }, ['a'], 'x')) && throws(() => G.checkWitness({ a: true, b: null }, ['a', 'b'], 'x')), 'checkWitness must throw for a missing, false, text, number or null fact');
check(!throws(() => G.checkWitness({ a: true, b: true }, ['a', 'b'], 'x')) && !throws(() => G.checkWitness({ a: true }, [], 'x')), 'checkWitness must accept facts that are all exactly true');

// ---------- creating a garden ----------
const bad = (name, f) => check(throws(f), 'createGarden must refuse ' + name);
const mkP = (p) => { const a = plotsSpec(); a[0] = Object.assign({}, a[0], p); return a; };
bad('a missing cause', () => G.createGarden({ plots: plotsSpec(), tanks: [], stores: [] }));
bad('a blank cause', () => G.createGarden({ plots: plotsSpec(), tanks: [], stores: [], cause: '  ' }));
bad('no arguments', () => G.createGarden());
bad('no plots', () => G.createGarden({ plots: [], tanks: [], stores: [], cause: 'c' }));
bad('more than 24 plots', () => G.createGarden({ plots: Array.from({ length: 25 }, (_, i) => ({ id: 'p' + i, surface: 'topsoil', topsoilKg: 100 })), cause: 'c' }));
bad('a repeated plot id', () => G.createGarden({ plots: [plotsSpec()[0], plotsSpec()[0]], cause: 'c' }));
bad('a bad plot id', () => G.createGarden({ plots: mkP({ id: 'a b' }), cause: 'c' }));
bad('an unknown surface', () => G.createGarden({ plots: mkP({ surface: 'mud' }), cause: 'c' }));
bad('negative topsoil', () => G.createGarden({ plots: mkP({ topsoilKg: -1 }), cause: 'c' }));
bad('fractional topsoil', () => G.createGarden({ plots: mkP({ topsoilKg: 1.5 }), cause: 'c' }));
bad('too much topsoil', () => G.createGarden({ plots: mkP({ topsoilKg: 5001 }), cause: 'c' }));
bad('shelter 3', () => G.createGarden({ plots: mkP({ shelter: 3 }), cause: 'c' }));
bad('shelter -1', () => G.createGarden({ plots: mkP({ shelter: -1 }), cause: 'c' }));
bad('a tank with more water than room', () => G.createGarden({ plots: plotsSpec(), tanks: [{ id: 't', capacity: 5, litres: 6 }], cause: 'c' }));
bad('a tank with no capacity', () => G.createGarden({ plots: plotsSpec(), tanks: [{ id: 't', capacity: 0, litres: 0 }], cause: 'c' }));
bad('a tank with fractional water', () => G.createGarden({ plots: plotsSpec(), tanks: [{ id: 't', capacity: 5, litres: 0.5 }], cause: 'c' }));
bad('a repeated tank id', () => G.createGarden({ plots: plotsSpec(), tanks: [{ id: 't', capacity: 5, litres: 1 }, { id: 't', capacity: 5, litres: 1 }], cause: 'c' }));
bad('more than 6 tanks', () => G.createGarden({ plots: plotsSpec(), tanks: Array.from({ length: 7 }, (_, i) => ({ id: 't' + i, capacity: 5, litres: 1 })), cause: 'c' }));
bad('a store with no capacity', () => G.createGarden({ plots: plotsSpec(), stores: [{ id: 's', capacity: 0 }], cause: 'c' }));
bad('a repeated store id', () => G.createGarden({ plots: plotsSpec(), stores: [{ id: 's', capacity: 3 }, { id: 's', capacity: 3 }], cause: 'c' }));
bad('more than 6 stores', () => G.createGarden({ plots: plotsSpec(), stores: Array.from({ length: 7 }, (_, i) => ({ id: 's' + i, capacity: 5 })), cause: 'c' }));
check(!throws(() => G.createGarden({ plots: [{ id: 'only', surface: 'topsoil', topsoilKg: 0 }], cause: 'a garden with no tanks and no stores' })), 'a garden may have no tanks and no stores');

const g0 = mk();
check(g0.getTick() === 0 && G.audit(g0) === true, 'a new garden starts at tick 0 and passes its audit');
check(J(g0.getLog()) === J([{ n: 1, type: 'create', op: 'create', fp: 'create', cause: 'test garden', result: { ok: true } }]), 'a new garden has exactly one log entry: #1 create with its cause');
check(L.LOT_IDS.every((k) => g0.getStock(k) === 0) && g0.getStock('nosuch') === null, 'a new garden has no seeds or saplings at all (stock 0 for every lot, null for an unknown lot)');
check(J(g0.getWater()) === J({ origin: 20, collected: 0, used: 0 }) && J(G.waterTotals(g0)) === J({ origin: 20, collected: 0, inTanks: 20, inPlants: 0, used: 0 }), 'the only water at the start is what the tanks were given');
check(J(g0.getPlot('a2')) === J({ id: 'a2', surface: 'topsoil', topsoilKg: 200, protected: false, nursery: false, shelter: 1, hole: false, plant: null }), 'a plot reads back with id, surface, topsoilKg, protected, nursery, shelter, hole, plant');
check(g0.getPlot('zz') === null && g0.getPlant('zz') === null && g0.getTank('zz') === null && g0.getStore('zz') === null, 'unknown names read as null');
check(J(g0.getPlots().map((p) => p.id)) === J(plotsSpec().map((p) => p.id).sort()), 'getPlots must be sorted by id');
check(J(g0.getTank('tankA')) === J({ id: 'tankA', capacity: 40, litres: 20 }) && J(g0.getStore('barn')) === J({ id: 'barn', capacity: 30, items: {} }), 'tanks and stores read back as given (stores start empty)');
check(g0.getPlants().length === 0 && g0.getOrders().length === 0 && J(g0.getYielded()) === '{}', 'a new garden has no plants, no orders and no harvest');
{
  const p = g0.getPlot('a1'); p.hole = true; p.surface = 'clay';
  const s = g0.snapshot(); s.plots[0].hole = true; s.tanks[0].litres = 1; s.log.push('x');
  g0.getLog()[0].cause = 'changed'; g0.getTank('tankA').litres = 0; g0.getStore('barn').items.x = 1;
  check(J(g0.getPlot('a1')).includes('"hole":false') && g0.getTank('tankA').litres === 20 && g0.getLog()[0].cause === 'test garden' && J(g0.getStore('barn').items) === '{}' && G.audit(g0), 'changing anything a view or snapshot returns must never change the garden');
}

// ---------- every operation: witness, cause and op id are all demanded; a refusal changes nothing ----------
const OPS = [
  { name: 'tender', keys: Object.keys(WS.tender), call: (g, o) => g.tender(Object.assign({ order: 'TX', lot: 'moonkale', count: 1 }, o)), w: WS.tender },
  { name: 'prepareHole', keys: Object.keys(WS.hole), call: (g, o) => g.prepareHole(Object.assign({ plot: 'a2' }, o)), w: WS.hole },
  { name: 'plant seed', keys: Object.keys(WS.seed), call: (g, o) => g.plant(Object.assign({ plot: 'a3', lot: 'moonkale', id: 'pnew' }, o)), w: WS.seed },
  { name: 'plant sapling', keys: Object.keys(WS.sapling), call: (g, o) => g.plant(Object.assign({ plot: 'n2', lot: 'shorepine', id: 'snew' }, o)), w: WS.sapling },
  { name: 'water', keys: Object.keys(WS.water), call: (g, o) => g.water(Object.assign({ plant: 'pk', tank: 'tankA', litres: 1 }, o)), w: WS.water },
  { name: 'collectRain', keys: Object.keys(WS.rain), call: (g, o) => g.collectRain(Object.assign({ tank: 'tankA', litres: 5 }, o)), w: WS.rain },
  { name: 'tick', keys: Object.keys(WS.tick), call: (g, o) => g.tick(Object.assign({ tick: g.getTick() + 1, conditions: COND() }, o)), w: WS.tick }
];
function ready() {
  const g = mk();
  A.tender(g, { order: 'R1', lot: 'moonkale', count: 3 }); A.tender(g, { order: 'R2', lot: 'shorepine', count: 2 });
  A.hole(g, 'c1'); A.plant(g, 'c1', 'moonkale', 'pk'); A.hole(g, 'a3'); A.hole(g, 'n2');
  return g;
}
for (const o of OPS) {
  const g = ready();
  const snap = () => J(g.snapshot());
  const before = snap(), n0 = g.getLog().length;
  const attempt = (label, extra) => {
    let threw = false;
    try { o.call(g, Object.assign({ op: 'try' + (++N), cause: 'a cause', witness: o.w }, extra)); } catch (e) { threw = true; }
    check(threw, o.name + ' must be refused: ' + label);
    check(snap() === before && g.getLog().length === n0, o.name + ' refused (' + label + ') but the garden changed or the log grew');
  };
  for (const c of [undefined, null, '', '   ', 5, {}]) attempt('cause ' + J(c), { cause: c });
  for (const id of [undefined, null, '', 'a b', 5, 'x'.repeat(41)]) attempt('op id ' + J(id), { op: id });
  for (const w of [undefined, null, 'yes', 0, true, {}, []]) attempt('witness ' + J(w), { witness: w });
  for (const k of o.keys) {
    const missing = Object.assign({}, o.w); delete missing[k];
    attempt('witness ' + k + ' missing', { witness: missing });
    for (const v of [false, 'true', 1, null, undefined, 'yes', {}]) attempt('witness ' + k + ' is ' + J(v), { witness: Object.assign({}, o.w, { [k]: v }) });
  }
  const r = o.call(g, { op: 'good' + (++N), cause: 'finally good', witness: o.w });
  check(r && r.ok === true, o.name + ' must succeed with a witness that is all true, a cause and an op id');
  check(g.getLog().length === n0 + 1 && g.getLog()[n0].n === n0 + 1 && g.getLog()[n0].cause === 'finally good' && g.getLog()[n0].op.startsWith('good'), o.name + ' must add exactly one numbered log entry with its cause and op id');
  check(G.audit(g) === true, 'the books must still balance after ' + o.name);
}
check(!throws(() => A.hole(mk(), 'a1', { witness: Object.assign({ extra: 1 }, WS.hole) })), 'an extra fact in a witness must not hurt');

// ---------- tender: seeds and saplings are a finite stock with named sources ----------
{
  const g = mk();
  const r = A.tender(g, { order: 'north', lot: 'moonkale', count: 5 });
  check(r.ok === true && r.lot === 'moonkale' && r.stock === 5 && g.getStock('moonkale') === 5, 'a tender order adds exactly its count to the stock of its lot, and says the new stock');
  check(J(g.getOrders()) === J([{ id: 'north', lot: 'moonkale', count: 5 }]), 'the order is remembered by name, lot and count');
  const e = g.getLog()[1];
  check(e.n === 2 && e.type === 'tender' && e.order === 'north' && e.lot === 'moonkale' && e.count === 5, 'the log names the order, the lot and the count');
  const snap = J(g.snapshot()), n = g.getLog().length;
  check(throws(() => A.tender(g, { order: 'north', lot: 'moonkale', count: 5 })) && throws(() => A.tender(g, { order: 'north', lot: 'sunbean', count: 1 })), 'a tender order delivers once: the same order name again (with a new op id) must be refused');
  for (const c of [0, -1, 1.5, 51, '3', null, undefined, NaN, Infinity]) check(throws(() => A.tender(g, { order: 'o' + N, lot: 'moonkale', count: c })), 'a tender count of ' + c + ' must be refused');
  check(!throws(() => A.tender(g, { order: 'o' + (++N), lot: 'moonkale', count: 50 })), 'a tender count of 50 is allowed');
  for (const lot of ['nosuch', undefined, null, 5, '__proto__']) check(throws(() => A.tender(g, { order: 'o' + (++N), lot })), 'an unknown lot ' + lot + ' must be refused');
  for (const id of [undefined, '', 'a b', 5]) check(throws(() => A.tender(g, { order: id })), 'a bad order name ' + J(id) + ' must be refused');
  check(g.getStock('moonkale') === 55 && g.getStock('sunbean') === 0, 'refused orders must not change any stock');
  check(G.audit(g) && g.getLog().length === n + 1, 'refused orders log nothing');
  void snap;
}

// ---------- holes ----------
{
  const g = mk();
  check(A.hole(g, 'a1').plot === 'a1' && g.getPlot('a1').hole === true, 'prepareHole must mark the plot as having a prepared hole');
  check(g.getLog()[1].type === 'prepareHole' && g.getLog()[1].plot === 'a1', 'the log names the plot of the hole');
  check(throws(() => A.hole(g, 'a1')), 'a second hole in the same plot must be refused');
  check(throws(() => A.hole(g, 'h1')) && g.getPlot('h1').hole === false, 'protected habitat must never get a hole');
  check(throws(() => A.hole(g, 'b1')), 'nobody can dig a hole in bedrock');
  check(throws(() => A.hole(g, 'zz')) && throws(() => A.hole(g, undefined)), 'a hole needs a real plot');
  check(!throws(() => A.hole(g, 'r1')) && !throws(() => A.hole(g, 'g1')) && !throws(() => A.hole(g, 'n1')), 'a hole can be dug in rubble, gravel and a nursery tray (planting there is judged later)');
  A.tender(g, { lot: 'moonkale', count: 1 }); A.plant(g, 'n1', 'moonkale', 'x1');
  check(throws(() => A.hole(g, 'n1')), 'a plot that has a plant must not get a hole');
}

// ---------- planting ----------
{
  const g = mk();
  A.tender(g, { order: 'a', lot: 'moonkale', count: 2 }); A.tender(g, { order: 'b', lot: 'shorepine', count: 1 }); A.tender(g, { order: 'c', lot: 'sunbean', count: 1 });
  for (const p of ['a1', 'a2', 'c1', 's1', 'r1', 'g1', 'th', 'n1', 'n2']) A.hole(g, p);
  const snap0 = J(g.snapshot());
  const cantPlant = (why, plot, lot, id, o) => { check(throws(() => A.plant(g, plot, lot, id, o)), 'planting must be refused: ' + why); check(J(g.snapshot()) === snap0, 'a refused planting (' + why + ') must change nothing'); };
  cantPlant('no hole', 'a3', 'moonkale', 'x');
  cantPlant('rubble is not soil', 'r1', 'moonkale', 'x');
  cantPlant('gravel is not soil', 'g1', 'moonkale', 'x');
  cantPlant('thin topsoil (50 kg, 100 needed)', 'th', 'moonkale', 'x');
  cantPlant('sand does not suit moonkale', 's1', 'moonkale', 'x');
  cantPlant('clay does not suit sunbean', 'c1', 'sunbean', 'x');
  cantPlant('protected habitat', 'h1', 'moonkale', 'x');
  cantPlant('bedrock', 'b1', 'moonkale', 'x');
  cantPlant('unknown plot', 'zz', 'moonkale', 'x');
  cantPlant('unknown lot', 'a1', 'nosuch', 'x');
  cantPlant('bad plant id', 'a1', 'moonkale', 'a b');
  cantPlant('no id', 'a1', 'moonkale', undefined);
  cantPlant('a sapling needs the root ball held', 'n2', 'shorepine', 'x', { witness: WS.seed });
  cantPlant('the stem must not be gripped', 'n2', 'shorepine', 'x', { witness: { holePrepared: true, rootBallHeld: true, stemNotGripped: false } });
  cantPlant('a seed lot needs seedPlaced, not a root ball', 'a1', 'moonkale', 'x', { witness: WS.sapling });
  check(/rubble/.test(String((() => { try { A.plant(g, 'r1', 'moonkale', 'x'); } catch (e) { return e.message; } })())), 'the refusal for rubble must say rubble');
  const r = A.plant(g, 'a1', 'moonkale', 'k1');
  check(r.ok === true && r.plant === 'k1' && r.stage === 'seed' && r.stock === 1 && g.getStock('moonkale') === 1, 'planting a seed uses exactly one from stock and says the stage and remaining stock');
  check(J(g.getPlant('k1')) === J({ id: 'k1', lot: 'moonkale', plot: 'a1', stage: 'seed', progress: 0, wilt: 0, water: 0, harvests: 0, spent: false }), 'a new plant starts at its lot start stage with no progress, no wilt, no water, no harvests');
  check(g.getPlot('a1').hole === false && g.getPlot('a1').plant === 'k1', 'planting uses up the hole and puts the plant on the plot');
  check(throws(() => A.plant(g, 'a1', 'moonkale', 'k2')), 'a plot with a plant cannot take another');
  check(throws(() => A.plant(g, 'a2', 'moonkale', 'k1')), 'a plant id cannot be used twice');
  const s = A.plant(g, 'n2', 'shorepine', 'sp');
  check(s.stage === 'young' && g.getPlant('sp').stage === 'young' && g.getStock('shorepine') === 0, 'a sapling starts as young');
  check(throws(() => A.plant(g, 'a2', 'shorepine', 'sp2')), 'there must be no sapling left to plant once the stock is 0');
  A.plant(g, 'c1', 'moonkale', 'k3');
  check(g.getStock('moonkale') === 0 && throws(() => A.plant(g, 'a2', 'moonkale', 'k4')), 'planting with no seeds left in stock must be refused (no free seeds)');
  check(g.getLog().filter((e) => e.type === 'plant').map((e) => e.plant + '@' + e.plot + ':' + e.lot).join() === 'k1@a1:moonkale,sp@n2:shorepine,k3@c1:moonkale', 'the log names each plant, plot and lot');
  A.plant(g, 'a2', 'sunbean', 'sb');
  check(g.getPlant('sb').stage === 'seed' && G.audit(g), 'a seed of another lot can be planted too');
  check(!throws(() => { const h = mk(); A.tender(h, { lot: 'shorepine', count: 1 }); A.hole(h, 's1'); A.plant(h, 's1', 'shorepine', 'sandpine'); }), 'shore pine grows in sand');
  check(!throws(() => { const h = mk(); A.tender(h, { lot: 'hearthmint', count: 1 }); A.hole(h, 's1'); A.plant(h, 's1', 'hearthmint', 'm'); }), 'hearthmint grows in sand');
}

// ---------- water: drawn from a named tank, never created ----------
{
  const g = mk();
  A.tender(g, { lot: 'moonkale', count: 2 }); A.hole(g, 'a1'); A.plant(g, 'a1', 'moonkale', 'k1'); A.hole(g, 'a2'); A.plant(g, 'a2', 'moonkale', 'k2');
  const tot = () => { const w = G.waterTotals(g); return w.origin + w.collected === w.inTanks + w.inPlants + w.used; };
  check(tot(), 'at the start, water in equals water held');
  const r = A.water(g, 'k1', 'tankA', 2);
  check(r.ok === true && r.plantWater === 2 && r.tankLitres === 18 && g.getTank('tankA').litres === 18 && g.getPlant('k1').water === 2, 'watering moves exactly those litres from the named tank into the plant');
  check(J(G.waterTotals(g)) === J({ origin: 20, collected: 0, inTanks: 18, inPlants: 2, used: 0 }) && tot(), 'the water totals must show where every litre is');
  check(g.getLog()[g.getLog().length - 1].tank === 'tankA' && g.getLog()[g.getLog().length - 1].plant === 'k1' && g.getLog()[g.getLog().length - 1].litres === 2, 'the log names the plant, the tank and the litres');
  const before = J(g.snapshot());
  check(throws(() => A.water(g, 'k1', 'tankA', 2)), 'watering above what the plant can hold (moonkale holds 3) must be refused');
  check(throws(() => A.water(g, 'k2', 'tankB', 1)), 'watering from an empty tank must be refused');
  check(throws(() => A.water(g, 'k2', 'zz', 1)) && throws(() => A.water(g, 'zz', 'tankA', 1)), 'watering needs a real tank and a real plant');
  for (const l of [0, -1, 1.5, '1', null, undefined]) check(throws(() => A.water(g, 'k2', 'tankA', l)), 'watering ' + l + ' litres must be refused');
  check(J(g.snapshot()) === before, 'refused watering changes nothing');
  A.water(g, 'k1', 'tankA', 1);
  check(g.getPlant('k1').water === 3 && throws(() => A.water(g, 'k1', 'tankA', 1)), 'a plant can be filled up to its cap and not beyond');
  A.rain(g, 'tankB', 7);
  check(g.getTank('tankB').litres === 7 && g.getWater().collected === 7 && tot() && G.waterTotals(g).origin === 20, 'collected rain goes into the named tank and is counted as collected, not as origin');
  check(g.getLog()[g.getLog().length - 1].type === 'collectRain' && g.getLog()[g.getLog().length - 1].tank === 'tankB' && g.getLog()[g.getLog().length - 1].litres === 7, 'the log names the tank and the litres of rain');
  check(throws(() => A.rain(g, 'tankB', 4)), 'rain must not overfill a tank (room for 3)');
  check(throws(() => A.rain(g, 'tankA', 1001)) && throws(() => A.rain(g, 'zz', 1)), 'rain needs a real tank and at most 1000 litres');
  for (const l of [0, -1, 1.5, '2', null]) check(throws(() => A.rain(g, 'tankA', l)), 'rain of ' + l + ' litres must be refused');
  check(!throws(() => A.rain(g, 'tankB', 3)) && g.getTank('tankB').litres === 10, 'rain can fill a tank exactly to capacity');
  const big = mk({ tanks: [{ id: 'big', capacity: 5000, litres: 0 }] });
  check(throws(() => A.rain(big, 'big', 1001)) && !throws(() => A.rain(big, 'big', 1000)) && big.getTank('big').litres === 1000, 'one rain call may bring at most 1000 litres');
  A.water(g, 'k2', 'tankB', 3);
  check(g.getTank('tankB').litres === 7 && tot() && G.audit(g), 'water taken from the second tank leaves the first alone');
}

// ---------- ticks: discrete game time under recorded conditions ----------
{
  const g = mk();
  A.tender(g, { lot: 'moonkale', count: 1 });
  check(throws(() => g.tick({ op: 'x1', tick: 2, conditions: COND(), cause: 'c', witness: WS.tick })) && throws(() => g.tick({ op: 'x2', tick: 0, conditions: COND(), cause: 'c', witness: WS.tick })) && throws(() => g.tick({ op: 'x3', tick: 1.5, conditions: COND(), cause: 'c', witness: WS.tick })) && throws(() => g.tick({ op: 'x4', tick: '1', conditions: COND(), cause: 'c', witness: WS.tick })) && throws(() => g.tick({ op: 'x5', conditions: COND(), cause: 'c', witness: WS.tick })), 'ticks go one at a time: only the next number is allowed');
  const badConds = [undefined, null, 'x', {}, COND({ light: 4 }), COND({ light: -1 }), COND({ light: 1.5 }), COND({ exposure: 4 }), COND({ exposure: -1 }), COND({ season: 'monsoon' }), COND({ weather: 'hail' }), COND({ extra: 1 }), { light: 2, exposure: 0, season: 'spring' }, { exposure: 0, season: 'spring', weather: 'calm' }];
  for (const c of badConds) check(throws(() => g.tick({ op: op(), tick: g.getTick() + 1, conditions: c, cause: 'c', witness: WS.tick })), 'a tick with the conditions ' + J(c) + ' must be refused');
  check(g.getTick() === 0 && g.getLog().length === 2, 'refused ticks change nothing');
  const r = A.tick(g, COND({ light: 3, season: 'summer', weather: 'rain' }));
  check(r.tick === 1 && g.getTick() === 1 && Array.isArray(r.events) && r.events.length === 0 && r.grew === 0 && r.wilted === 0 && r.held === 0 && r.advanced === 0 && r.recovered === 0 && r.waiting === 0, 'a tick with no plants still counts the time and reports zero of everything');
  const e = g.getLog()[g.getLog().length - 1];
  check(e.type === 'tick' && e.tick === 1 && J(e.conditions) === J({ light: 3, exposure: 0, season: 'summer', weather: 'rain' }), 'the log records the tick number and the exact conditions');
  check(throws(() => A.tick(g, COND(), { tick: 1 })), 'the same tick number twice (new op id) must be refused');
}
// the growth of one plant, exactly
{
  const g = mk();
  A.tender(g, { lot: 'moonkale', count: 1 }); A.hole(g, 'a1'); A.plant(g, 'a1', 'moonkale', 'k');
  A.rain(g, 'tankA', 10);
  const st = () => { const p = g.getPlant('k'); return p.stage + ':' + p.progress + ':w' + p.wilt + ':l' + p.water; };
  check(st() === 'seed:0:w0:l0', 'a new seed starts at seed:0 with no water');
  let r = A.tick(g);
  check(st() === 'seed:0:w0:l0' && r.held === 1 && r.events[0].event === 'held' && r.events[0].plant === 'k', 'a dry seed cannot advance and does not wilt: it is held');
  A.water(g, 'k', 'tankA', 3);
  r = A.tick(g);
  check(st() === 'seed:1:w0:l2' && r.grew === 1 && r.events[0].event === 'grew', 'a watered seed in good conditions gains one progress and uses its water need (1 litre)');
  r = A.tick(g);
  check(st() === 'sprout:0:w0:l1' && r.advanced === 1 && r.events[0].event === 'advanced' && r.events[0].stage === 'sprout', 'enough progress moves it to the next stage, and only one stage per tick');
  r = A.tick(g, COND({ light: 0 }));
  check(st() === 'sprout:0:w0:l0' && r.held === 1, 'too dark: water is used up (1 litre) but there is no growth and no harm');
  A.water(g, 'k', 'tankA', 3);
  r = A.tick(g, COND({ season: 'summer' }));
  check(st() === 'sprout:0:w0:l2' && r.held === 1, 'out of season: held, no harm');
  r = A.tick(g, COND({ exposure: 3 }));
  check(st() === 'sprout:0:w1:l1' && r.wilted === 1 && r.events[0].event === 'wilted' && r.events[0].wilt === 1, 'too much exposure causes a visible setback: wilt 1, and water is still used');
  r = A.tick(g, COND({ weather: 'storm', exposure: 1 }));
  check(st() === 'sprout:0:w2:l0' && r.wilted === 1, 'a storm on an exposed plant wilts it further');
  r = A.tick(g);
  check(st() === 'sprout:0:w3:l0' && r.wilted === 1, 'a sprout with no water wilts again (wilt 3)');
  r = A.tick(g);
  check(st() === 'sprout:0:w3:l0' && r.wilted === 1 && g.getPlant('k') !== null && G.audit(g), 'wilt never goes above 3 and a plant never dies: it only gets set back');
  for (let i = 0; i < 6; i++) A.tick(g);
  check(st() === 'sprout:0:w3:l0', 'many dry ticks still leave the plant at wilt 3, the same stage and the same progress (no instant death)');
  A.water(g, 'k', 'tankA', 3);
  r = A.tick(g);
  check(st() === 'sprout:0:w2:l2' && r.recovered === 1 && r.events[0].event === 'recovered', 'once watered the plant recovers one wilt level per good tick, and does not grow while it recovers');
  A.tick(g); A.tick(g);
  check(st() === 'sprout:0:w0:l0', 'three good ticks take wilt 3 back to 0 with no progress');
  A.water(g, 'k', 'tankA', 3);
  r = A.tick(g);
  check(st() === 'sprout:1:w0:l2' && r.grew === 1, 'growth restarts after recovery');
  r = A.tick(g);
  check(st() === 'young:0:w0:l1' && r.advanced === 1, 'sprout becomes young after 2 good ticks');
  const feed = () => { const p = g.getPlant('k'); if (p.water < L.waterNeed('moonkale', p.stage)) A.water(g, 'k', 'tankA', 3 - p.water); return A.tick(g); };
  for (let i = 0; i < 3; i++) feed();
  check(g.getPlant('k').stage === 'mature' && g.getPlant('k').progress === 0, 'young becomes mature after 3 good ticks');
  for (let i = 0; i < 2; i++) feed();
  check(g.getPlant('k').stage === 'mature' && g.getPlant('k').progress === 2, 'mature is not harvestable until its 3rd good tick: no instant harvest');
  feed();
  check(g.getPlant('k').stage === 'harvestable' && g.getPlant('k').progress === 0 && g.getPlant('k').wilt === 0, 'after the 3rd good tick the plant is harvestable');
  const wBefore = J(g.getWater()), lBefore = g.getPlant('k').water;
  r = A.tick(g, COND({ exposure: 3, weather: 'storm' }));
  check(r.waiting === 1 && r.events[0].event === 'waiting' && g.getPlant('k').stage === 'harvestable' && g.getPlant('k').wilt === 0 && g.getPlant('k').water === lBefore && J(g.getWater()) === wBefore, 'a harvestable plant just waits: no wilt, no water used, no change');
  check(G.audit(g), 'the books balance after a whole life');
}
// shelter lowers the exposure a plant feels
{
  const g = mk();
  A.tender(g, { lot: 'sunbean', count: 3 });
  for (const p of ['a1', 'a2', 'a3']) { A.hole(g, p); A.plant(g, p, 'sunbean', 'b' + p); A.water(g, 'b' + p, 'tankA', 4); }
  let r = A.tick(g, COND({ exposure: 2, light: 3 }));
  check(J(r.events.map((e) => e.plant + ':' + e.event)) === J(['ba1:wilted', 'ba2:grew', 'ba3:grew']), 'exposure 2 against sunbean (limit 1): shelter 0 wilts, shelter 1 and 2 do not; events are listed by plant id');
  r = A.tick(g, COND({ exposure: 1, weather: 'storm', light: 3 }));
  check(J(r.events.map((e) => e.plant + ':' + e.event)) === J(['ba1:wilted', 'ba2:advanced', 'ba3:advanced']), 'a storm hurts only plants that feel some exposure (exposure minus shelter, never below 0)');
  check(r.wilted === 1 && r.advanced === 2 && r.grew === 0 && r.held === 0 && r.recovered === 0 && r.waiting === 0, 'the tick result counts each kind of event');
  check(g.getPlant('ba1').wilt === 2 && g.getPlant('ba2').wilt === 0, 'only the exposed plant carries wilt');
}
// a full model of the tick rules against a long seeded run
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
{
  const R = rng(20260101);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const g = mk({ tanks: [{ id: 'big', capacity: 100000, litres: 50000 }] });
  const lay = [['a1', 'sunbean', 'q1', 0], ['a2', 'moonkale', 'q2', 1], ['a3', 'hearthmint', 'q3', 2], ['c1', 'moonkale', 'q4', 0], ['s1', 'hearthmint', 'q5', 0], ['n1', 'shorepine', 'q6', 0]];
  const model = {};
  for (const [plot, lot, id] of lay) { A.tender(g, { lot, count: 1 }); A.hole(g, plot); A.plant(g, plot, lot, id); model[id] = { lot, shelter: g.getPlot(plot).shelter, stage: L.getLot(lot).startStage, progress: 0, wilt: 0, water: 0 }; }
  let used = 0;
  const seen = {};
  for (let t = 1; t <= 160; t++) {
    for (const [, lot, id] of lay) {
      if (R() < 0.6) { const room = L.getLot(lot).waterCap - model[id].water; if (room > 0) { const l = 1 + Math.floor(R() * room); A.water(g, id, 'big', l); model[id].water += l; } }
    }
    const c = { light: Math.floor(R() * 4), exposure: R() < 0.5 ? 0 : Math.floor(R() * 4), season: pick(L.SEASONS), weather: pick(L.WEATHERS) };
    const r = A.tick(g, Object.freeze(Object.assign({}, c)));
    const want = [];
    for (const [, lot, id] of lay.slice().sort((a, b) => (a[2] < b[2] ? -1 : 1))) {
      const m = model[id], T = L.getLot(lot), si = L.STAGES.indexOf(m.stage);
      let ev;
      if (m.stage === 'harvestable') ev = 'waiting';
      else {
        const n = T.water[si], watered = n > 0 && m.water >= n;
        if (watered) { m.water -= n; used += n; }
        const v = L.judge(lot, m.stage, { watered: n === 0 || watered, light: c.light, exposure: Math.max(0, c.exposure - m.shelter), season: c.season, weather: c.weather }).verdict;
        if (v === 'wilt') { m.wilt = Math.min(3, m.wilt + 1); ev = 'wilted'; }
        else if (v === 'hold') ev = 'held';
        else if (m.wilt > 0) { m.wilt -= 1; ev = 'recovered'; }
        else { m.progress += 1; ev = 'grew'; if (m.progress >= T.ticks[si]) { m.stage = L.STAGES[si + 1]; m.progress = 0; ev = 'advanced'; } }
      }
      want.push(id + ':' + ev); seen[ev] = (seen[ev] || 0) + 1;
    }
    check(J(r.events.map((e) => e.plant + ':' + e.event)) === J(want), 'tick ' + t + ': the events must follow the written rules, wanted ' + want.join() + ' got ' + r.events.map((e) => e.plant + ':' + e.event).join());
    for (const [, , id] of lay) {
      const p = g.getPlant(id), m = model[id];
      check(p.stage === m.stage && p.progress === m.progress && p.wilt === m.wilt && p.water === m.water, 'tick ' + t + ': plant ' + id + ' must be ' + m.stage + ':' + m.progress + ' wilt ' + m.wilt + ' water ' + m.water + ' but is ' + p.stage + ':' + p.progress + ' wilt ' + p.wilt + ' water ' + p.water);
    }
    check(g.getWater().used === used && G.audit(g), 'tick ' + t + ': water used must be counted exactly and the books must balance');
  }
  check(['grew', 'advanced', 'held', 'wilted', 'recovered', 'waiting'].every((k) => seen[k] > 5), 'the long run must have used every kind of event several times: ' + J(seen));
}
// the order plants went in must not matter
{
  const build = (order) => {
    const g = mk();
    for (const lot of ['sunbean', 'moonkale', 'hearthmint']) A.tender(g, { lot, count: 2 });
    for (const [plot, lot, id] of order) { A.hole(g, plot); A.plant(g, plot, lot, id); A.water(g, id, 'tankA', 2); }
    return g;
  };
  const a = [['a1', 'sunbean', 'zz'], ['c1', 'moonkale', 'mm'], ['s1', 'hearthmint', 'aa']];
  const g1 = build(a), g2 = build(a.slice().reverse());
  check(J(g1.getPlants()) === J(g2.getPlants()) && J(g1.getPlants().map((p) => p.id)) === J(['aa', 'mm', 'zz']), 'plants are listed sorted by id however they were added');
  for (let i = 0; i < 4; i++) {
    const r1 = A.tick(g1, COND({ exposure: i % 2 })), r2 = A.tick(g2, COND({ exposure: i % 2 }));
    check(J(r1.events) === J(r2.events) && J(g1.snapshot().plants) === J(g2.snapshot().plants), 'a tick must act on plants in id order, whatever order they were added in');
  }
}

// ---------- replay: the same call twice changes nothing ----------
{
  const g = mk();
  const calls = [
    ['tender', { op: 'r-1', order: 'T', lot: 'moonkale', count: 2, cause: 'order in', witness: WS.tender }],
    ['prepareHole', { op: 'r-2', plot: 'a1', cause: 'hole', witness: WS.hole }],
    ['plant', { op: 'r-3', plot: 'a1', lot: 'moonkale', id: 'k', cause: 'plant it', witness: WS.seed }],
    ['water', { op: 'r-4', plant: 'k', tank: 'tankA', litres: 2, cause: 'water it', witness: WS.water }],
    ['collectRain', { op: 'r-5', tank: 'tankB', litres: 4, cause: 'rain', witness: WS.rain }],
    ['tick', { op: 'r-6', tick: 1, conditions: COND(), cause: 'clock', witness: WS.tick }]
  ];
  const results = calls.map(([name, a]) => g[name](a));
  const snap = J(g.snapshot());
  const g2 = G.restoreGarden(g.snapshot());
  calls.forEach(([name, a], i) => {
    for (const h of [g, g2]) {
      const r = h[name](a);
      check(r.replayed === true && J(Object.assign({}, r, { replayed: undefined })) === J(Object.assign({}, results[i], { replayed: undefined })), 'repeating ' + name + ' with the same op id must give the same result marked replayed');
      check(J(h.snapshot()) === snap, 'repeating ' + name + ' with the same op id must change nothing (also after a restore)');
      const r2 = h[name](Object.assign({}, a, { cause: 'a different cause text' }));
      check(r2.replayed === true && J(h.snapshot()) === snap, 'a replay may carry a different cause text and still changes nothing');
    }
    check(results[i].replayed === undefined, 'the first call must not be marked replayed');
  });
  check(throws(() => g.tender(Object.assign({}, calls[0][1], { count: 3 }))) && throws(() => g.water(Object.assign({}, calls[3][1], { litres: 1 }))) && throws(() => g.tick(Object.assign({}, calls[5][1], { conditions: COND({ light: 3 }) }))) && throws(() => g.prepareHole(Object.assign({}, calls[1][1], { plot: 'a2' }))), 'an op id reused with different arguments must be refused');
  check(throws(() => g.water({ op: 'r-1', plant: 'k', tank: 'tankA', litres: 1, cause: 'x', witness: WS.water })), 'an op id used by a different kind of call must be refused');
  check(J(g.snapshot()) === snap, 'those refusals changed nothing');
  const n = g.getLog().length;
  check(throws(() => g.water({ op: 'fresh-1', plant: 'k', tank: 'tankA', litres: 9, cause: 'too much', witness: WS.water })) && g.getLog().length === n, 'a refused call is not logged');
  const ok = g.water({ op: 'fresh-1', plant: 'k', tank: 'tankA', litres: 1, cause: 'now it is fine', witness: WS.water });
  check(ok.ok === true && ok.replayed === undefined && g.getLog().length === n + 1, 'an op id that was only refused can be used again with corrected arguments');
}

// ---------- the log ----------
{
  const g = mid();
  const log = g.getLog();
  check(log.every((e, i) => e.n === i + 1 && typeof e.type === 'string' && typeof e.cause === 'string' && e.cause.trim() && typeof e.op === 'string' && typeof e.fp === 'string' && e.result && e.result.ok === true), 'every log entry has n (1, 2, 3 with no gaps), type, cause, op, fp and result.ok');
  check(new Set(log.map((e) => e.op)).size === log.length, 'op ids in the log are all different');
  check(J(log.map((e) => e.type)) === J(['create', 'tender', 'tender', 'tender', 'prepareHole', 'plant', 'prepareHole', 'plant', 'prepareHole', 'plant', 'water', 'water', 'collectRain', 'tick', 'tick']), 'the log types must follow the calls made, in order');
  check(log[1].cause === 'tender order' && log[5].cause === 'planted', 'each entry carries the cause it was given');
  log[3].cause = 'hacked'; log.push({});
  check(g.getLog()[3].cause === 'tender order' && g.getLog().length === 15, 'changing the log returned by getLog must not change the garden');
}

// ---------- save and restore ----------
{
  const g = mid();
  const s = g.snapshot(), j = J(s);
  check(J(Object.keys(s)) === J(['version', 'tick', 'plots', 'tanks', 'stores', 'plants', 'orders', 'stock', 'seedsFromHarvest', 'water', 'yielded', 'log']), 'a snapshot has exactly the fields version, tick, plots, tanks, stores, plants, orders, stock, seedsFromHarvest, water, yielded, log');
  check(s.version === 1 && s.tick === 2, 'a snapshot has version 1 and the tick');
  check(J(s.plots.map((p) => p.id)) === J(s.plots.map((p) => p.id).slice().sort()) && J(s.plants.map((p) => p.id)) === J(['bean', 'pine', 'pk']), 'snapshot lists are sorted by id');
  const h = G.restoreGarden(JSON.parse(j));
  check(J(h.snapshot()) === j && G.audit(h), 'restore must give back exactly the same garden');
  check(h.getLog().length === g.getLog().length && h.getTick() === 2, 'numbering and tick carry on after a restore');
  // the same next steps on both give the same garden
  for (const x of [g, h]) { A.water(x, 'bean', 'tankA', 2); A.tick(x, COND({ light: 3, season: 'summer' })); A.hole(x, 'a2'); A.tender(x, { order: 'T9', lot: 'sunbean', count: 1 }); }
  const sa = g.snapshot(), sb = h.snapshot();
  sa.log.forEach((e, i) => { e.op = 'x' + i; }); sb.log.forEach((e, i) => { e.op = 'x' + i; });
  check(J(sa.plants) === J(sb.plants) && J(sa.water) === J(sb.water) && J(sa.stock) === J(sb.stock) && sa.log.length === sb.log.length && sa.log[sa.log.length - 1].n === sa.log.length, 'a restored garden must carry on exactly like the original, numbering included');
  // restoring does not share data with the snapshot given
  const raw = JSON.parse(j); const k = G.restoreGarden(raw); raw.plants[0].stage = 'harvestable'; raw.log.length = 0;
  check(J(k.snapshot()) === j, 'a restored garden must not share data with the snapshot it was made from');
  // frozen snapshot is fine
  const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
  check(!throws(() => G.restoreGarden(deepFreeze(JSON.parse(j)))), 'restoring from a frozen snapshot must work');
}
{
  const base = mid().snapshot();
  const corrupt = [];
  const C = (name, f) => corrupt.push([name, f]);
  C('version 2', (s) => { s.version = 2; });
  C('version as text', (s) => { s.version = '1'; });
  C('an extra field', (s) => { s.extra = 1; });
  C('a missing water ledger', (s) => { delete s.water; });
  C('a missing log', (s) => { delete s.log; });
  C('negative tick', (s) => { s.tick = -1; });
  C('fractional tick', (s) => { s.tick = 1.5; });
  C('a repeated plot id', (s) => { s.plots[1].id = s.plots[0].id; });
  C('an unknown surface', (s) => { s.plots[0].surface = 'mud'; });
  C('negative topsoil', (s) => { s.plots[0].topsoilKg = -5; });
  C('shelter 3', (s) => { s.plots[0].shelter = 3; });
  C('a plot with an extra field', (s) => { s.plots[0].extra = 1; });
  C('a plot with a hole and a plant', (s) => { s.plots.find((p) => p.id === 'c1').hole = true; });
  C('a hole on protected habitat', (s) => { s.plots.find((p) => p.id === 'h1').hole = true; });
  C('a hole in bedrock', (s) => { s.plots.find((p) => p.id === 'b1').hole = true; });
  C('a plot naming a plant that is not there', (s) => { s.plots.find((p) => p.id === 'a2').plant = 'ghost'; });
  C('a plant on a plot that does not exist', (s) => { s.plants[0].plot = 'zz'; });
  C('a plant and plot that disagree', (s) => { s.plots.find((p) => p.id === 'c1').plant = null; });
  C('a plant on protected habitat', (s) => { s.plots.find((p) => p.id === 'a1').plant = null; s.plots.find((p) => p.id === 'h1').plant = 'bean'; s.plants.find((p) => p.id === 'bean').plot = 'h1'; });
  C('a plant on rubble', (s) => { s.plots.find((p) => p.id === 'c1').plant = null; s.plots.find((p) => p.id === 'r1').plant = 'pk'; s.plants.find((p) => p.id === 'pk').plot = 'r1'; });
  C('a repeated plant id', (s) => { s.plants.push(cp(s.plants[0])); });
  C('an unknown lot on a plant', (s) => { s.plants[0].lot = 'nosuch'; });
  C('an unknown stage', (s) => { s.plants[0].stage = 'tree'; });
  C('a sapling younger than it can start', (s) => { s.plants.find((p) => p.id === 'pine').stage = 'seed'; });
  C('progress at or above the ticks needed', (s) => { s.plants.find((p) => p.id === 'bean').progress = 9; });
  C('negative progress', (s) => { s.plants.find((p) => p.id === 'bean').progress = -1; });
  C('wilt 4', (s) => { s.plants[0].wilt = 4; });
  C('negative wilt', (s) => { s.plants[0].wilt = -1; });
  C('a wilted harvestable plant', (s) => { const p = s.plants.find((q) => q.id === 'bean'); p.stage = 'harvestable'; p.progress = 0; p.wilt = 1; });
  C('plant water above its cap (the tank pays, so the books still balance)', (s) => { const p = s.plants.find((q) => q.id === 'pk'); const d = 4 - p.water; p.water = 4; s.tanks[0].litres -= d; });
  C('a repeated store id', (s) => { s.stores[1].id = s.stores[0].id; });
  C('a store with no capacity', (s) => { s.stores[0].capacity = 0; });
  C('more harvests than the lot gives', (s) => { s.plants.find((p) => p.id === 'bean').harvests = 2; });
  C('a wrong spent flag', (s) => { s.plants.find((p) => p.id === 'bean').spent = true; });
  C('a plant with an extra field', (s) => { s.plants[0].extra = 1; });
  C('invented stock', (s) => { s.stock.moonkale += 1; });
  C('lost stock', (s) => { s.stock.moonkale -= 1; });
  C('negative stock', (s) => { s.stock.sunbean = -1; });
  C('a missing stock lot', (s) => { delete s.stock.sunbean; });
  C('an unknown stock lot', (s) => { s.stock.nosuch = 0; });
  C('seeds saved that no harvest gave', (s) => { s.seedsFromHarvest.moonkale = 1; s.stock.moonkale += 1; });
  C('a repeated order id', (s) => { s.orders[1].id = s.orders[0].id; });
  C('an order for no seeds', (s) => { s.orders[0].count = 0; });
  C('an order for an unknown lot', (s) => { s.orders[0].lot = 'nosuch'; });
  C('a tank holding more than its capacity', (s) => { s.tanks[0].litres = 41; });
  C('water created in a tank', (s) => { s.tanks[0].litres += 1; });
  C('water lost from a tank', (s) => { s.tanks[0].litres -= 1; });
  C('water created in a plant', (s) => { s.plants.find((p) => p.id === 'pk').water += 1; });
  C('water used that was not', (s) => { s.water.used += 1; });
  C('rain that never came', (s) => { s.water.collected += 1; });
  C('a different opening volume', (s) => { s.water.origin += 1; });
  C('negative water used', (s) => { s.water.used = -1; });
  C('a tank with an extra field', (s) => { s.tanks[0].extra = 1; });
  C('a repeated tank id', (s) => { s.tanks[1].id = s.tanks[0].id; });
  C('a harvest that no plant gave', (s) => { s.yielded.kale = 4; });
  C('an item in a store that nobody harvested', (s) => { s.stores[0].items.kale = 4; });
  C('an item nobody can grow', (s) => { s.stores[0].items.gold = 1; });
  C('a store over its capacity', (s) => { s.stores[1].items.kale = 4; });
  C('a log with a gap', (s) => { s.log[3].n = 9; });
  C('a log that starts at 0', (s) => { s.log.forEach((e) => { e.n -= 1; }); });
  C('a log with a repeated op id', (s) => { s.log[3].op = s.log[2].op; });
  C('a log entry with a blank cause', (s) => { s.log[2].cause = ' '; });
  C('a log that does not start with create', (s) => { s.log[0].type = 'tender'; });
  C('a log entry with no result', (s) => { delete s.log[4].result; });
  C('a log entry whose result is not ok', (s) => { s.log[4].result.ok = false; });
  C('an empty log', (s) => { s.log = []; });
  C('no plots', (s) => { s.plots = []; });
  C('a second plant with the same id (books otherwise balanced)', (s) => { const c = cp(s.plants[0]); c.water = 0; s.plants.push(c); s.stock[c.lot] -= 1; });
  C('a sapling that starts as a seed (progress 0)', (s) => { const p = s.plants.find((q) => q.id === 'pine'); p.stage = 'seed'; p.progress = 0; });
  C('progress equal to the ticks needed to leave the stage', (s) => { const p = s.plants.find((q) => q.id === 'bean'); p.progress = L.ticksToLeave(p.lot, p.stage); });
  C('a plot naming a plant that lives on another plot', (s) => { s.plots.find((p) => p.id === 'a2').plant = 'bean'; });
  C('an order of nothing', (s) => { s.orders.push({ id: 'T9', lot: 'moonkale', count: 0 }); });
  C('an order of 51 (the stock raised to match)', (s) => { s.orders[0].count = 51; s.stock.moonkale += 48; });
  C('a plant that was never ordered (stock below zero)', (s) => { s.orders = s.orders.filter((o) => o.id !== 'T3'); s.stock.sunbean = -1; });
  C('negative water used (a tank raised to match)', (s) => { const x = s.water.used; s.water.used = -1; s.tanks[0].litres += x + 1; });
  C('a harvest of something nobody grows', (s) => { s.yielded.gold = 1; });
  for (const [name, f] of corrupt) {
    const s = cp(base); f(s);
    check(throws(() => G.restoreGarden(s)), 'restore must reject corrupt data: ' + name);
  }
  for (const bad of [null, undefined, 'x', 5, [], {}, { version: 1 }]) check(throws(() => G.restoreGarden(bad)), 'restore must reject ' + J(bad));
  check(corrupt.length >= 60 && !throws(() => G.restoreGarden(cp(base))), 'the uncorrupted snapshot must restore');
}

// ---------- transact: the one door for every change (used by harvest and transplant) ----------
{
  const g = mid();
  const base = J(g.snapshot()), n0 = g.getLog().length;
  const spec = (o) => Object.assign({ type: 'rainfall', op: 'tx-' + (++N), cause: 'test change', args: { litres: 2 } }, o);
  const move = (d) => { d.tanks[0].litres -= 2; d.water.used += 2; return { result: { moved: 2 }, record: { litres: 2 } }; };
  for (const s of [undefined, null, 'x', spec({ type: 'a b' }), spec({ type: undefined }), spec({ op: undefined }), spec({ op: 'a b' }), spec({ cause: '' }), spec({ cause: undefined })]) check(throws(() => g.transact(s, move)), 'transact must refuse the bad spec ' + J(s));
  check(throws(() => g.transact(spec(), undefined)) && throws(() => g.transact(spec(), 'x')), 'transact needs a function that makes the change');
  check(J(g.snapshot()) === base, 'refused transacts change nothing');
  let calls = 0;
  check(throws(() => g.transact(spec(), (d) => { calls++; d.tanks[0].litres = 0; throw new Error('plain refusal'); })) && J(g.snapshot()) === base && calls === 1, 'a change that throws must leave the garden exactly as it was');
  check(throws(() => g.transact(spec(), (d) => { d.tanks[0].litres += 1; return {}; })) && J(g.snapshot()) === base, 'a change that would unbalance the books (water out of nothing) must be refused and change nothing');
  check(throws(() => g.transact(spec(), (d) => { d.stock.moonkale += 1; return {}; })) && J(g.snapshot()) === base, 'a change that invents a seed must be refused');
  check(throws(() => g.transact(spec(), (d) => { d.plants[0].stage = 'nonsense'; return {}; })) && J(g.snapshot()) === base, 'a change that breaks a plant must be refused');
  check(g.getLog().length === n0, 'refused transacts log nothing');
  const sp = spec({ op: 'tx-ok' });
  const r = g.transact(sp, move);
  check(r.ok === true && r.moved === 2 && g.getTank('tankA').litres === 20 - 5 - 2 + 0 && G.audit(g), 'a good change is applied and its result returned with ok true');
  const e = g.getLog()[n0];
  check(g.getLog().length === n0 + 1 && e.n === n0 + 1 && e.type === 'rainfall' && e.op === 'tx-ok' && e.cause === 'test change' && e.litres === 2 && e.result.moved === 2 && e.result.ok === true, 'a good change adds one numbered log entry with type, op, cause, the record fields and the result');
  const snap1 = J(g.snapshot());
  const r2 = g.transact(sp, (d) => { calls += 100; return move(d); });
  check(r2.replayed === true && r2.moved === 2 && calls === 1 && J(g.snapshot()) === snap1, 'the same op and args again must not run the change again, and is marked replayed');
  check(throws(() => g.transact(spec({ op: 'tx-ok', args: { litres: 3 } }), move)) && throws(() => g.transact(spec({ op: 'tx-ok', type: 'other' }), move)), 'the same op id with other args or another type must be refused');
  const r3 = g.transact(spec({ op: 'tx-rec' }), (d) => { d.tanks[0].litres -= 1; d.water.used += 1; return { result: { ok: false, extra: 1 }, record: { n: 99, type: 'evil', op: 'evil', cause: 'evil', fp: 'x', result: 5, note: 'kept' } }; });
  const e3 = g.getLog()[g.getLog().length - 1];
  check(r3.ok === true && r3.extra === 1 && e3.n === n0 + 2 && e3.type === 'rainfall' && e3.op.startsWith('tx-') && e3.cause === 'test change' && e3.result.ok === true && e3.note === 'kept' && e3.fp !== 'x', 'a change cannot overwrite the number, type, op, cause, fp or ok of its own log entry');
  r.moved = 99; r2.moved = 98;
  check(g.getLog()[n0].result.moved === 2, 'the result handed back must be a copy');
  const noResult = g.transact(spec({ op: 'tx-none' }), (d) => { d.tick += 0; });
  check(noResult.ok === true && g.getLog()[g.getLog().length - 1].op === 'tx-none', 'a change may return nothing');
  const seenDraft = [];
  g.transact(spec({ op: 'tx-draft' }), (d) => { seenDraft.push(d); d.plots.find((p) => p.id === 'a2').hole = true; return {}; });
  seenDraft[0].plots.find((p) => p.id === 'a2').hole = false; seenDraft[0].tick = 99;
  check(g.getPlot('a2').hole === true && g.getTick() === 2 && G.audit(g), 'what a change was given must not stay linked to the garden');
  const h = G.restoreGarden(g.snapshot());
  check(h.transact(sp, move).replayed === true, 'a replay is still recognised after a restore');
}

// ---------- a long seeded run: every refusal changes nothing, every success keeps the books ----------
{
  const R = rng(777);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const g = mk();
  const okBy = {};
  let accepted = 0, rain = 0, plantsMade = 0, orderTotal = 0;
  const plotIds = ['a1', 'a2', 'a3', 'c1', 's1', 'r1', 'g1', 'b1', 'th', 'h1', 'n1', 'n2', 'zz'];
  let nid = 0;
  for (let i = 0; i < 900; i++) {
    const before = J(g.snapshot()), n0 = g.getLog().length;
    const kind = pick(['tender', 'hole', 'hole', 'plant', 'plant', 'water', 'water', 'water', 'rain', 'tick', 'tick', 'tick', 'tick']);
    const wrong = R() < 0.12;
    const wit = (w) => (wrong ? Object.assign({}, w, { [Object.keys(w)[0]]: pick([false, 'true', null, 1]) }) : w);
    let call, extra = 0;
    const plants = g.getPlants();
    if (kind === 'tender') { const lot = pick(L.LOT_IDS), count = pick([1, 2, 3, 0, 51]); const order = R() < 0.2 ? 'dup' : 'o' + (++nid); call = () => A.tender(g, { order, lot, count, witness: wit(WS.tender) }); extra = count; }
    else if (kind === 'hole') call = () => A.hole(g, pick(plotIds), { witness: wit(WS.hole) });
    else if (kind === 'plant') { const lot = pick(L.LOT_IDS); call = () => A.plant(g, pick(plotIds), lot, R() < 0.1 ? 'same' : 'pl' + (++nid), { witness: wit(lot === 'shorepine' ? WS.sapling : WS.seed) }); }
    else if (kind === 'water') call = () => A.water(g, plants.length ? pick(plants).id : 'none', pick(['tankA', 'tankB', 'tankC']), pick([1, 1, 2, 3, 4, 0]), { witness: wit(WS.water) });
    else if (kind === 'rain') { const l = pick([1, 5, 9, 40, 0]); call = () => A.rain(g, pick(['tankA', 'tankB']), l, { witness: wit(WS.rain) }); extra = l; }
    else call = () => A.tick(g, COND({ light: Math.floor(R() * 4), exposure: Math.floor(R() * 4), season: pick(L.SEASONS), weather: pick(L.WEATHERS) }), { tick: g.getTick() + (R() < 0.05 ? 2 : 1), witness: wit(WS.tick) });
    let res = null;
    try { res = call(); } catch (e) { res = null; }
    if (res === null) {
      check(J(g.snapshot()) === before && g.getLog().length === n0, 'step ' + i + ' (' + kind + ') was refused but changed the garden or the log');
    } else {
      accepted++; okBy[kind] = (okBy[kind] || 0) + 1;
      if (kind === 'tender') orderTotal += extra;
      if (kind === 'rain') rain += extra;
      if (kind === 'plant') plantsMade++;
      check(g.getLog().length === n0 + 1 && g.getLog()[n0].n === n0 + 1, 'step ' + i + ' (' + kind + ') must add exactly one numbered log entry');
    }
    check(G.audit(g) === true, 'step ' + i + ' broke the books');
    const w = G.waterTotals(g);
    check(w.origin + w.collected === w.inTanks + w.inPlants + w.used && w.collected === rain && w.origin === 20, 'step ' + i + ': water must never be created or lost (origin 20 + rain ' + rain + ')');
    const stockSum = L.LOT_IDS.reduce((s, k) => s + g.getStock(k), 0);
    check(stockSum + g.getPlants().length === orderTotal && g.getPlants().length === plantsMade, 'step ' + i + ': seeds and saplings must only come from tender orders: stock + planted = ordered');
    if (i % 60 === 0) check(J(G.restoreGarden(g.snapshot()).snapshot()) === J(g.snapshot()), 'step ' + i + ': a restore must give the same garden');
  }
  check(['tender', 'hole', 'plant', 'water', 'rain', 'tick'].every((k) => okBy[k] >= 5), 'the long run must have many accepted steps of every kind: ' + J(okBy));
  check(g.getPlants().some((p) => p.stage !== 'seed' && p.stage !== 'young') && g.getPlants().some((p) => p.wilt > 0 || p.stage === 'harvestable' || p.stage === 'mature'), 'the long run must have grown some plants');
}
// nothing the ledger is given may be changed by it
{
  const g = mk();
  const frozen = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(frozen); Object.freeze(o); } return o; };
  const w = frozen({ orderDelivered: true });
  g.tender(frozen({ op: 'f1', order: 'f', lot: 'moonkale', count: 1, cause: 'c', witness: w }));
  g.prepareHole(frozen({ op: 'f2', plot: 'a1', cause: 'c', witness: frozen({ dibberTouchesGround: true, holeClear: true }) }));
  g.plant(frozen({ op: 'f3', plot: 'a1', lot: 'moonkale', id: 'k', cause: 'c', witness: frozen({ holePrepared: true, seedPlaced: true }) }));
  g.water(frozen({ op: 'f4', plant: 'k', tank: 'tankA', litres: 1, cause: 'c', witness: frozen({ waterFlowing: true, nozzleOverPlant: true }) }));
  g.tick(frozen({ op: 'f5', tick: 1, conditions: { light: 2, exposure: 0, season: 'spring', weather: 'calm' }, cause: 'c', witness: frozen({ clockTicked: true, conditionsRead: true }) }));
  check(G.audit(g), 'frozen arguments must work: the ledger must not write to what it is given');
  const spec = { plots: plotsSpec(), tanks: [{ id: 't', capacity: 9, litres: 3 }], stores: [{ id: 's', capacity: 9 }], cause: 'c' };
  const before = J(spec); G.createGarden(spec);
  check(J(spec) === before, 'createGarden must not change the specification it is given');
}
{
  const g = mid();
  const bad = g.snapshot(); bad.tanks[0].litres += 1;
  check(G.audit(g) === true && throws(() => G.audit({ snapshot: () => bad })), 'audit must return true for a good garden and throw for one whose books are broken');
  const bad2 = g.snapshot(); bad2.stock.moonkale += 1;
  check(throws(() => G.audit({ snapshot: () => bad2 })), 'audit must notice invented seeds');
}
console.log('PASS: the growth ledger keeps finite seeds, never creates water, grows only by ticks, recovers from wilt, and survives save and restore');
