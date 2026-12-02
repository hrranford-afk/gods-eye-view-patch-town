// Locked test for PART 3 (harvest.js, which uses seed_lots.js and plant_ledger.js). Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random (a seeded generator lives inside this file).
const L = require('../seed_lots.js');
const G = require('../plant_ledger.js');
const H = require('../harvest.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }
const J = (o) => JSON.stringify(o);
const cp = (o) => JSON.parse(JSON.stringify(o));
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

check(H && typeof H.harvest === 'function' && typeof H.transplant === 'function', 'harvest and transplant must be exported');

const WS = {
  tender: { orderDelivered: true },
  hole: { dibberTouchesGround: true, holeClear: true },
  seed: { holePrepared: true, seedPlaced: true },
  sapling: { holePrepared: true, rootBallHeld: true, stemNotGripped: true },
  water: { waterFlowing: true, nozzleOverPlant: true },
  rain: { rainFalling: true, inletOpen: true },
  tick: { clockTicked: true, conditionsRead: true },
  harvest: { fruitInHand: true, storeOpen: true },
  transplant: { holePrepared: true, rootBallHeld: true, stemNotGripped: true, carrierClear: true }
};
Object.values(WS).forEach(Object.freeze); Object.freeze(WS);
const COND = (o) => Object.freeze(Object.assign({ light: 3, exposure: 0, season: 'spring', weather: 'calm' }, o || {}));
let N = 0;
const op = () => 'op' + (++N);
const A = {
  tender: (g, o) => g.tender(Object.assign({ op: op(), order: 'ord' + (++N), cause: 'tender order', witness: WS.tender }, o)),
  hole: (g, plot, o) => g.prepareHole(Object.assign({ op: op(), plot, cause: 'dibber hole', witness: WS.hole }, o)),
  plant: (g, plot, lot, id, o) => g.plant(Object.assign({ op: op(), plot, lot, id, cause: 'planted', witness: lot === 'shorepine' ? WS.sapling : WS.seed }, o)),
  water: (g, plant, tank, litres, o) => g.water(Object.assign({ op: op(), plant, tank, litres, cause: 'watered', witness: WS.water }, o)),
  rain: (g, tank, litres, o) => g.collectRain(Object.assign({ op: op(), tank, litres, cause: 'rain in the gutter', witness: WS.rain }, o)),
  tick: (g, cond, o) => g.tick(Object.assign({ op: op(), tick: g.getTick() + 1, conditions: cond || COND(), cause: 'game clock', witness: WS.tick }, o)),
  harvest: (g, plant, store, o) => H.harvest(g, Object.assign({ op: op(), plant, store, cause: 'picked', witness: WS.harvest }, o)),
  transplant: (g, plant, to, o) => H.transplant(g, Object.assign({ op: op(), plant, to, cause: 'moved out', witness: WS.transplant }, o))
};
function mk(o) {
  o = o || {};
  return G.createGarden({
    plots: [
      { id: 'a1', surface: 'topsoil', topsoilKg: 200 }, { id: 'a2', surface: 'topsoil', topsoilKg: 200, shelter: 1 }, { id: 'a3', surface: 'topsoil', topsoilKg: 200, shelter: 2 },
      { id: 'c1', surface: 'clay', topsoilKg: 150 }, { id: 's1', surface: 'sand', topsoilKg: 150 }, { id: 'r1', surface: 'rubble', topsoilKg: 500 },
      { id: 'g1', surface: 'gravel', topsoilKg: 500 }, { id: 'th', surface: 'topsoil', topsoilKg: 50 }, { id: 'h1', surface: 'topsoil', topsoilKg: 200, protected: true },
      { id: 'n1', surface: 'topsoil', topsoilKg: 200, nursery: true }, { id: 'n2', surface: 'topsoil', topsoilKg: 200, nursery: true }, { id: 'n3', surface: 'topsoil', topsoilKg: 200, nursery: true }
    ],
    tanks: o.tanks || [{ id: 'tankA', capacity: 2000, litres: 1500 }],
    stores: o.stores || [{ id: 'barn', capacity: 30 }, { id: 'tiny', capacity: 3 }],
    cause: 'test garden'
  });
}
function sow(g, plot, lot, id) { if (g.getStock(lot) < 1) A.tender(g, { lot, count: 1 }); A.hole(g, plot); return A.plant(g, plot, lot, id); }
// water every plant that is short, then tick, until every plant is harvestable or spent (bounded)
function tickAll(g, cond) {
  for (const p of g.getPlants()) {
    if (p.spent || p.stage === 'harvestable') continue;
    const need = L.waterNeed(p.lot, p.stage), cap = L.getLot(p.lot).waterCap;
    if (p.water < need) A.water(g, p.id, 'tankA', cap - p.water);
  }
  return A.tick(g, cond);
}
function ripen(g, ids) {
  let guard = 0;
  while (ids.some((id) => g.getPlant(id).stage !== 'harvestable')) { if (++guard > 80) throw new Error('a plant never ripened'); tickAll(g); }
}
const ripeGarden = () => { const g = mk(); sow(g, 'c1', 'moonkale', 'pk'); ripen(g, ['pk']); return g; };

// ---------- harvest: witness, cause and op id are demanded; a refusal changes nothing ----------
{
  const g = ripeGarden();
  const before = J(g.snapshot()), n0 = g.getLog().length;
  const attempt = (label, extra) => {
    check(throws(() => H.harvest(g, Object.assign({ op: 'try' + (++N), plant: 'pk', store: 'barn', cause: 'a cause', witness: WS.harvest }, extra))), 'harvest must be refused: ' + label);
    check(J(g.snapshot()) === before && g.getLog().length === n0, 'a refused harvest (' + label + ') must change nothing and log nothing');
  };
  for (const c of [undefined, null, '', '  ', 5]) attempt('cause ' + J(c), { cause: c });
  for (const id of [undefined, null, '', 'a b', 5]) attempt('op id ' + J(id), { op: id });
  for (const w of [undefined, null, 'yes', 0, {}, []]) attempt('witness ' + J(w), { witness: w });
  for (const k of Object.keys(WS.harvest)) {
    const m = Object.assign({}, WS.harvest); delete m[k];
    attempt('witness ' + k + ' missing', { witness: m });
    for (const v of [false, 'true', 1, null]) attempt('witness ' + k + ' is ' + J(v), { witness: Object.assign({}, WS.harvest, { [k]: v }) });
  }
  attempt('unknown plant', { plant: 'zz' }); attempt('unknown store', { store: 'zz' }); attempt('no plant', { plant: undefined }); attempt('no store', { store: undefined });
  attempt('the store is too small (tiny holds 3, kale gives 4)', { store: 'tiny' });
  check(H.harvest(g, { op: 'good', plant: 'pk', store: 'barn', cause: 'finally', witness: WS.harvest }).ok === true, 'a ripe plant, a named store and true witnesses must give a harvest');
  check(g.getLog().length === n0 + 1 && g.getLog()[n0].n === n0 + 1 && g.getLog()[n0].cause === 'finally' && g.getLog()[n0].op === 'good', 'a harvest adds exactly one numbered log entry with its cause and op id');
}

// ---------- a harvest, exactly ----------
{
  const g = mk();
  sow(g, 'c1', 'moonkale', 'pk');
  const stages = [];
  const tryHarvest = (why) => { const b = J(g.snapshot()); check(throws(() => A.harvest(g, 'pk', 'barn')), 'no instant harvest: ' + why); check(J(g.snapshot()) === b, 'the refused harvest (' + why + ') must change nothing'); };
  tryHarvest('a fresh seed');
  while (g.getPlant('pk').stage !== 'harvestable') {
    stages.push(g.getPlant('pk').stage);
    if (g.getPlant('pk').stage !== 'seed' || stages.length % 3 === 0) tryHarvest('a ' + g.getPlant('pk').stage + ' plant');
    tickAll(g);
  }
  check(g.getTick() === 10, 'a moonkale needs 2 + 2 + 3 + 3 = 10 good ticks to be harvestable, it took ' + g.getTick());
  check(g.getStock('moonkale') === 0 && J(g.getYielded()) === '{}' && J(g.getStore('barn').items) === '{}', 'before the harvest there is no stock, no yield and nothing in the store');
  const wBefore = J(G.waterTotals(g)), pw = g.getPlant('pk').water;
  const r = A.harvest(g, 'pk', 'barn');
  check(J(r) === J({ plant: 'pk', item: 'kale', count: 4, seeds: 1, store: 'barn', harvests: 1, spent: false, ok: true }), 'the harvest result must name plant, item, count, seeds, store, harvests, spent: ' + J(r));
  check(J(g.getStore('barn').items) === J({ kale: 4 }) && J(g.getYielded()) === J({ kale: 4 }), 'the yield is counted and lands in the named store, 4 kale');
  check(g.getStock('moonkale') === 1 && g.snapshot().seedsFromHarvest.moonkale === 1, 'one seed is saved from the harvest, counted as coming from a harvest');
  check(J(g.getPlant('pk')) === J({ id: 'pk', lot: 'moonkale', plot: 'c1', stage: 'mature', progress: 0, wilt: 0, water: pw, harvests: 1, spent: false }), 'after a harvest the plant goes back to mature with no progress, one harvest counted, and keeps its water');
  check(J(G.waterTotals(g)) === wBefore, 'a harvest does not touch water');
  const e = g.getLog()[g.getLog().length - 1];
  check(e.type === 'harvest' && e.plant === 'pk' && e.store === 'barn' && e.item === 'kale' && e.count === 4 && e.seeds === 1 && e.n === g.getLog().length, 'the log names the plant, store, item, count and seeds saved');
  tryHarvest('it was just picked');
  for (let i = 0; i < 2; i++) { tickAll(g); tryHarvest('mature again, ' + (i + 1) + ' of 3 ticks'); }
  tickAll(g);
  check(g.getPlant('pk').stage === 'harvestable', 'it is harvestable again after 3 more good ticks');
  A.harvest(g, 'pk', 'barn');
  check(g.getPlant('pk').harvests === 2 && J(g.getStore('barn').items) === J({ kale: 8 }) && g.getStock('moonkale') === 2, 'second harvest: 8 kale in the store and 2 seeds saved');
  ripen(g, ['pk']);
  const r3 = A.harvest(g, 'pk', 'barn');
  check(r3.harvests === 3 && r3.spent === true && g.getPlant('pk').spent === true && g.getPlant('pk').stage === 'mature', 'moonkale gives 3 harvests, and then it is spent and rests as mature');
  check(J(g.getYielded()) === J({ kale: 12 }) && g.getStock('moonkale') === 3 && G.audit(g), 'three harvests: 12 kale counted, 3 seeds saved, books balance');
  const used = g.getWater().used, snap = J(g.getPlant('pk'));
  tryHarvest('a spent plant has given all it will');
  let rr = null;
  for (let i = 0; i < 12; i++) rr = tickAll(g);
  check(rr.waiting === 1 && J(g.getPlant('pk')) === snap && g.getWater().used === used, 'a spent plant just waits: it does not grow, wilt or use water');
  const next = (() => { A.hole(g, 'a1'); return A.plant(g, 'a1', 'moonkale', 'kid'); })();
  check(next.ok && g.getStock('moonkale') === 2, 'seeds saved from a parent plant can be planted (stock goes 3 to 2)');
}
{
  // other lots
  const g = mk();
  sow(g, 'a1', 'sunbean', 'sb'); sow(g, 'n1', 'shorepine', 'sp'); sow(g, 's1', 'hearthmint', 'hm');
  ripen(g, ['sb', 'sp', 'hm']);
  check(g.getPlant('sp').stage === 'harvestable' && g.getTick() === 12, 'sunbean (2 + 3 + 3 + 4 = 12 ticks) sets the pace: everything is ripe at tick 12, got ' + g.getTick());
  const r1 = A.harvest(g, 'sb', 'barn');
  check(r1.item === 'beans' && r1.count === 6 && r1.seeds === 2 && r1.spent === true && g.getPlant('sb').spent === true && g.getStock('sunbean') === 2, 'sunbean: 6 beans, 2 seeds saved, and it is spent after one harvest');
  const r2 = A.harvest(g, 'sp', 'barn');
  check(r2.item === 'cones' && r2.count === 3 && r2.seeds === 0 && g.getStock('shorepine') === 0 && g.getPlant('sp').harvests === 1 && g.getPlant('sp').spent === false, 'shore pine: 3 cones, no seeds saved');
  const r3 = A.harvest(g, 'hm', 'barn');
  check(r3.item === 'mint' && r3.count === 5 && J(g.getStore('barn').items) === J({ beans: 6, cones: 3, mint: 5 }) && J(g.getYielded()) === J({ beans: 6, cones: 3, mint: 5 }), 'different items are counted separately in the same store');
  check(J(Object.keys(g.getStore('barn').items).sort()) === J(['beans', 'cones', 'mint']) && G.audit(g), 'the store lists each item once');
  // the new seeds can be planted, but only as many as were saved
  A.hole(g, 'a2'); A.hole(g, 'a3'); A.hole(g, 'c1');
  A.plant(g, 'a2', 'sunbean', 'sb2'); A.plant(g, 'a3', 'sunbean', 'sb3');
  check(g.getStock('sunbean') === 0 && throws(() => A.plant(g, 'c1', 'sunbean', 'sb4')), 'only the seeds a parent plant gave can be planted: the third is refused');
}
{
  // a store has one capacity for all its items together
  const g = mk({ stores: [{ id: 'barn', capacity: 8 }, { id: 'tiny', capacity: 3 }] });
  sow(g, 'a1', 'sunbean', 'sb'); sow(g, 'n1', 'shorepine', 'sp'); sow(g, 's1', 'hearthmint', 'hm');
  ripen(g, ['sb', 'sp', 'hm']);
  A.harvest(g, 'sb', 'barn');                          // 6 of 8 used
  const b = J(g.snapshot());
  check(throws(() => A.harvest(g, 'sp', 'barn')) && throws(() => A.harvest(g, 'hm', 'barn')) && J(g.snapshot()) === b, 'a store is full when all its items together would pass its capacity (6 of 8 used, 3 more will not fit); a refusal changes nothing');
  check(A.harvest(g, 'sp', 'tiny').ok === true && g.getStore('tiny').items.cones === 3 && throws(() => A.harvest(g, 'hm', 'tiny')), 'a store can be filled exactly to its capacity, and then refuses more');
  check(G.audit(g) && J(g.getYielded()) === J({ beans: 6, cones: 3 }), 'the counted harvest matches what the stores hold');
}

// ---------- replay ----------
{
  const g = ripeGarden();
  const r = H.harvest(g, { op: 'h-1', plant: 'pk', store: 'barn', cause: 'picked', witness: WS.harvest });
  const snap = J(g.snapshot());
  const r2 = H.harvest(g, { op: 'h-1', plant: 'pk', store: 'barn', cause: 'picked again, same op', witness: WS.harvest });
  check(r2.replayed === true && r2.count === r.count && r.replayed === undefined && J(g.snapshot()) === snap && g.getStore('barn').items.kale === 4, 'harvesting again with the same op id must not give the yield twice');
  const h = G.restoreGarden(g.snapshot());
  check(H.harvest(h, { op: 'h-1', plant: 'pk', store: 'barn', cause: 'x', witness: WS.harvest }).replayed === true && J(h.snapshot()) === snap, 'the replay is still recognised after save and restore');
  check(throws(() => H.harvest(g, { op: 'h-1', plant: 'pk', store: 'tiny', cause: 'x', witness: WS.harvest })), 'the same op id with another store must be refused');
  check(throws(() => H.harvest(g, { op: 'h-1', plant: 'zz', store: 'barn', cause: 'x', witness: WS.harvest })), 'the same op id with another plant must be refused');
  check(throws(() => A.harvest(g, 'pk', 'barn')) && J(g.snapshot()) === snap, 'a new op id on the same ripe-then-picked plant is refused: it is mature now');
}

// ---------- restore after harvests: the counts must match ----------
{
  const g = mk();
  sow(g, 'a1', 'sunbean', 'sb'); sow(g, 'c1', 'moonkale', 'pk');
  ripen(g, ['sb', 'pk']);
  A.harvest(g, 'sb', 'barn'); A.harvest(g, 'pk', 'barn');
  const base = g.snapshot();
  check(J(G.restoreGarden(cp(base)).snapshot()) === J(base), 'a garden with harvests must restore exactly');
  const corrupt = [];
  const C = (name, f) => corrupt.push([name, f]);
  C('a harvest count lowered', (s) => { s.yielded.kale = 3; });
  C('a harvest count raised', (s) => { s.yielded.beans = 7; });
  C('a harvest item removed', (s) => { delete s.yielded.beans; });
  C('an item taken from a store', (s) => { s.stores[0].items.kale = 3; });
  C('an item added to a store', (s) => { s.stores[0].items.kale = 5; });
  C('a store item removed', (s) => { delete s.stores[0].items.beans; });
  C('a zero item in a store', (s) => { s.stores[0].items.mint = 0; });
  C('a harvest count removed from a plant', (s) => { s.plants.find((p) => p.id === 'pk').harvests = 0; });
  C('a harvest count added to a plant', (s) => { s.plants.find((p) => p.id === 'pk').harvests = 2; });
  C('a plant made unspent', (s) => { s.plants.find((p) => p.id === 'sb').spent = false; });
  C('seeds saved removed', (s) => { s.seedsFromHarvest.sunbean = 0; });
  C('seeds saved removed with stock', (s) => { s.seedsFromHarvest.sunbean = 0; s.stock.sunbean -= 2; });
  C('seeds invented in stock', (s) => { s.stock.moonkale += 1; });
  C('a store holding more than its capacity', (s) => { s.stores[0].capacity = 5; });
  C('a harvest count and its store lowered together', (s) => { s.yielded.kale = 3; s.stores[0].items.kale = 3; });
  C('a spent plant that is not resting as mature', (s) => { s.plants.find((p) => p.id === 'sb').stage = 'young'; });
  for (const [name, f] of corrupt) { const s = cp(base); f(s); check(throws(() => G.restoreGarden(s)), 'restore must reject corrupt harvest data: ' + name); }
}

// ---------- transplant ----------
function nursery() {
  const g = mk();
  sow(g, 'n1', 'moonkale', 'nk'); sow(g, 'n2', 'shorepine', 'np');
  tickAll(g); tickAll(g);            // moonkale seed -> sprout
  A.hole(g, 'a2'); A.hole(g, 'a3');
  return g;
}
{
  const g = nursery();
  check(g.getPlant('nk').stage === 'sprout' && g.getPlant('np').stage === 'young', 'the nursery fixture has a sprout and a young sapling');
  const before = J(g.snapshot()), n0 = g.getLog().length;
  const attempt = (label, extra) => {
    check(throws(() => H.transplant(g, Object.assign({ op: 'try' + (++N), plant: 'np', to: 'a3', cause: 'a cause', witness: WS.transplant }, extra))), 'transplant must be refused: ' + label);
    check(J(g.snapshot()) === before && g.getLog().length === n0, 'a refused transplant (' + label + ') must change nothing and log nothing');
  };
  for (const c of [undefined, null, '', ' ', 5]) attempt('cause ' + J(c), { cause: c });
  for (const id of [undefined, null, '', 'a b', 5]) attempt('op id ' + J(id), { op: id });
  for (const w of [undefined, null, 'yes', 0, {}, []]) attempt('witness ' + J(w), { witness: w });
  for (const k of Object.keys(WS.transplant)) {
    const m = Object.assign({}, WS.transplant); delete m[k];
    attempt('witness ' + k + ' missing', { witness: m });
    for (const v of [false, 'true', 1, null]) attempt('witness ' + k + ' is ' + J(v), { witness: Object.assign({}, WS.transplant, { [k]: v }) });
  }
  attempt('unknown plant', { plant: 'zz' }); attempt('unknown plot', { to: 'zz' }); attempt('no plant', { plant: undefined }); attempt('no plot', { to: undefined });
  attempt('the destination has no prepared hole (a1)', { to: 'a1' });
  attempt('shore pine does not grow in clay', { to: 'c1' });
  attempt('the destination is protected habitat', { to: 'h1' });
  attempt('the destination is a nursery tray', { to: 'n3' });
  attempt('the plant is going to its own tray', { to: 'n2' });
  A.hole(g, 'r1'); A.hole(g, 's1'); A.hole(g, 'th'); A.hole(g, 'n3'); A.hole(g, 'g1');
  const before2 = J(g.snapshot()), n1 = g.getLog().length;
  const attempt2 = (label, plant, to) => { check(throws(() => A.transplant(g, plant, to)), 'transplant must be refused: ' + label); check(J(g.snapshot()) === before2 && g.getLog().length === n1, 'a refused transplant (' + label + ') must change nothing'); };
  attempt2('rubble is not soil', 'np', 'r1'); attempt2('gravel is not soil', 'np', 'g1'); attempt2('the topsoil is too thin', 'np', 'th');
  attempt2('moonkale does not grow in sand', 'nk', 's1'); attempt2('a nursery tray is not a plot', 'nk', 'n3');
  check(/rubble/.test((() => { try { A.transplant(g, 'np', 'r1'); } catch (e) { return e.message; } return ''; })()), 'the refusal for rubble must say rubble');
  // a seed has no root ball
  A.tender(g, { lot: 'moonkale', count: 1 }); A.plant(g, 'n3', 'moonkale', 'seedling');
  A.hole(g, 'a1');
  check(g.getPlant('seedling').stage === 'seed' && throws(() => A.transplant(g, 'seedling', 'a1')), 'a seed has no root ball and cannot be transplanted');
  // a plant that was never in the nursery
  sow(g, 'c1', 'moonkale', 'direct');
  check(throws(() => A.transplant(g, 'direct', 'a1')), 'only a plant in a nursery tray can be transplanted');
  check(G.audit(g), 'after the refusals the books still balance');
}
{
  const g = nursery();
  tickAll(g, COND({ light: 3 }));
  const was = g.getPlant('np'), waterBefore = J(G.waterTotals(g)), stockBefore = L.LOT_IDS.map((k) => g.getStock(k)).join(), tickBefore = g.getTick();
  const r = A.transplant(g, 'np', 'a3');
  check(J(r) === J({ plant: 'np', from: 'n2', to: 'a3', ok: true }), 'the result names plant, from, to: ' + J(r));
  const now = g.getPlant('np');
  check(J(Object.assign({}, now, { plot: was.plot })) === J(was) && now.plot === 'a3', 'the same plant keeps its identity, stage, progress, wilt, water and harvests, and only its plot changes');
  check(g.getPlot('n2').plant === null && g.getPlot('n2').hole === false && g.getPlot('a3').plant === 'np' && g.getPlot('a3').hole === false, 'the tray is empty with no hole, and the new plot holds the plant with its hole used up');
  check(J(G.waterTotals(g)) === waterBefore && L.LOT_IDS.map((k) => g.getStock(k)).join() === stockBefore && g.getTick() === tickBefore && g.getPlants().length === 2, 'a transplant moves one plant and nothing else: no water, stock or time changes, no plant is added or lost');
  const e = g.getLog()[g.getLog().length - 1];
  check(e.type === 'transplant' && e.plant === 'np' && e.from === 'n2' && e.to === 'a3' && e.n === g.getLog().length, 'the log names the plant and both plots');
  check(throws(() => A.transplant(g, 'np', 'a2')), 'a plant that has left the nursery cannot be transplanted again');
  // the tray can be used again
  A.hole(g, 'n2');
  A.tender(g, { lot: 'moonkale', count: 1 }); A.plant(g, 'n2', 'moonkale', 'again');
  check(g.getPlot('n2').plant === 'again' && G.audit(g), 'the empty tray can take a new plant');
  // the new plot's shelter now applies
  const before = g.getPlant('nk');
  for (const p of g.getPlants()) if (p.id === 'nk' && p.water < 1) A.water(g, 'nk', 'tankA', 3);
  const wiltBefore = g.getPlant('nk').wilt;
  let rt = A.tick(g, COND({ exposure: 3 }));
  check(rt.events.find((x) => x.plant === 'nk').event === 'wilted' && g.getPlant('nk').wilt === wiltBefore + 1, 'in the tray (shelter 0) exposure 3 wilts a moonkale (limit 2)');
  A.transplant(g, 'nk', 'a2');
  A.water(g, 'nk', 'tankA', 1);
  rt = A.tick(g, COND({ exposure: 3 }));
  check(rt.events.find((x) => x.plant === 'nk').event !== 'wilted' && g.getPlant('nk').stage === before.stage && g.getPlant('nk').plot === 'a2', 'after the move to a sheltered plot (shelter 1) the same exposure 3 no longer wilts it, because the new plot is the one that counts');
  // replay and restore
  const snap = J(g.snapshot());
  const a = { op: 'tp-1', plant: 'again', to: 'a1', cause: 'x', witness: WS.transplant };
  check(throws(() => H.transplant(g, a)), 'a seed cannot be moved, and that refusal did not use the op id');
  A.water(g, 'again', 'tankA', 3); for (let i = 0; i < 9 && g.getPlant('again').stage === 'seed'; i++) tickAll(g);
  A.hole(g, 'a1');
  const rr = H.transplant(g, a);
  const snap2 = J(g.snapshot());
  check(rr.ok === true && H.transplant(g, a).replayed === true && J(g.snapshot()) === snap2, 'transplanting again with the same op id changes nothing and is marked replayed');
  check(H.transplant(G.restoreGarden(g.snapshot()), a).replayed === true, 'the replay is recognised after a restore');
  check(throws(() => H.transplant(g, Object.assign({}, a, { to: 'a2' }))), 'the same op id with another plot must be refused');
  void snap;
  const base = g.snapshot();
  check(J(G.restoreGarden(cp(base)).snapshot()) === J(base), 'a garden after transplants restores exactly');
  const bad = [
    ['the plant says the tray but the plot says otherwise', (s) => { s.plants.find((p) => p.id === 'np').plot = 'n2'; }],
    ['the tray still names the plant', (s) => { s.plots.find((p) => p.id === 'n2').plant = 'np'; }],
    ['the plant is on two plots', (s) => { s.plots.find((p) => p.id === 'a1').plant = 'np'; }],
    ['the plant is on a plot that does not exist', (s) => { s.plants.find((p) => p.id === 'np').plot = 'gone'; }]
  ];
  for (const [name, f] of bad) { const s = cp(base); f(s); check(throws(() => G.restoreGarden(s)), 'restore must reject: ' + name); }
}
{
  // a sapling bought from the tender goes into the tray, then out to the plot
  const g = mk();
  A.tender(g, { lot: 'shorepine', count: 2 }); A.hole(g, 'n1'); A.hole(g, 'a1');
  check(throws(() => A.plant(g, 'n1', 'shorepine', 'ss', { witness: { holePrepared: true, rootBallHeld: true, stemNotGripped: false } })), 'a sapling must not be held by the stem');
  A.plant(g, 'n1', 'shorepine', 'ss');
  A.transplant(g, 'ss', 'a1');
  check(g.getPlant('ss').plot === 'a1' && g.getStock('shorepine') === 1 && G.audit(g), 'a sapling can go from the tender order, to a tray, to a plot, using exactly one sapling from stock');
}

// ---------- a long seeded run over every operation ----------
{
  const R = rng(4242);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const g = mk({ stores: [{ id: 'barn', capacity: 40 }, { id: 'tiny', capacity: 6 }] });
  const plotIds = ['a1', 'a2', 'a3', 'c1', 's1', 'r1', 'g1', 'th', 'h1', 'n1', 'n2', 'n3', 'zz'];
  const okBy = {};
  let rain = 0, ordered = 0, saved = 0, planted = 0, nid = 0;
  const yielded = {};
  for (let i = 0; i < 800; i++) {
    const before = J(g.snapshot()), n0 = g.getLog().length;
    const kind = pick(['tender', 'hole', 'hole', 'plant', 'plant', 'water', 'water', 'rain', 'tick', 'care', 'care', 'care', 'harvest', 'harvest', 'transplant', 'transplant', 'transplant', 'plant']);
    const wrong = R() < 0.1;
    const wit = (w) => (wrong ? Object.assign({}, w, { [Object.keys(w)[0]]: pick([false, 'true', null, 1]) }) : w);
    const plants = g.getPlants();
    const any = () => (plants.length ? pick(plants).id : 'none');
    let call, tag = kind, extra = 0;
    if (kind === 'tender') { const lot = pick(L.LOT_IDS), count = pick([1, 2, 3, 3]); extra = count; call = () => A.tender(g, { order: 'o' + (++nid), lot, count, witness: wit(WS.tender) }); }
    else if (kind === 'hole') call = () => A.hole(g, R() < 0.8 ? pick(['n1', 'n2', 'n3', 'a1', 'a2', 'a3', 'c1', 's1']) : pick(plotIds), { witness: wit(WS.hole) });
    else if (kind === 'plant') { const stocked = L.LOT_IDS.filter((k) => g.getStock(k) > 0), holes = g.getPlots().filter((p) => p.hole).map((p) => p.id); const lot = stocked.length && R() < 0.9 ? pick(stocked) : pick(L.LOT_IDS); call = () => A.plant(g, holes.length && R() < 0.85 ? pick(holes) : pick(plotIds), lot, 'pl' + (++nid), { witness: wit(lot === 'shorepine' ? WS.sapling : WS.seed) }); }
    else if (kind === 'water') call = () => A.water(g, any(), 'tankA', pick([1, 2, 3, 4]), { witness: wit(WS.water) });
    else if (kind === 'rain') { const l = pick([5, 20]); extra = l; call = () => A.rain(g, 'tankA', l, { witness: wit(WS.rain) }); }
    else if (kind === 'tick') { tag = 'tick'; call = () => A.tick(g, COND({ light: Math.floor(R() * 4), exposure: Math.floor(R() * 4), season: pick(L.SEASONS), weather: pick(L.WEATHERS) }), { witness: wit(WS.tick) }); }
    else if (kind === 'care') { tag = 'tick'; call = () => { for (const p of plants) { if (!p.spent && p.stage !== 'harvestable') { const need = L.waterNeed(p.lot, p.stage), cap = L.getLot(p.lot).waterCap; if (p.water < need && R() < 0.95) { try { A.water(g, p.id, 'tankA', cap - p.water); } catch (e) { /* tank may be dry */ } } } } return A.tick(g, COND()); }; }
    else if (kind === 'harvest') call = () => A.harvest(g, R() < 0.8 ? pick(plants.filter((p) => p.stage === 'harvestable').concat(plants).map((p) => p.id).concat(['none'])) : any(), pick(['barn', 'barn', 'tiny', 'zz']), { witness: wit(WS.harvest) });
    else call = () => { const inTray = plants.filter((p) => g.getPlot(p.plot).nursery).map((p) => p.id), holesOut = g.getPlots().filter((p) => p.hole && !p.nursery).map((p) => p.id); return A.transplant(g, R() < 0.85 && inTray.length ? pick(inTray) : any(), R() < 0.85 && holesOut.length ? pick(holesOut) : pick(plotIds), { witness: wit(WS.transplant) }); };
    // a 'care' step may water first, so compare to the state before the first change only when it fully refuses
    const beforeCare = kind === 'care' ? null : before;
    let res = null;
    try { res = call(); } catch (e) { res = null; }
    if (res === null) {
      if (beforeCare !== null) check(J(g.snapshot()) === beforeCare && g.getLog().length === n0, 'step ' + i + ' (' + kind + ') was refused but changed the garden or the log');
    } else {
      okBy[tag] = (okBy[tag] || 0) + 1;
      if (kind === 'tender') ordered += extra;
      if (kind === 'rain') rain += extra;
      if (kind === 'plant') planted++;
      if (kind === 'harvest') { saved += res.seeds; yielded[res.item] = (yielded[res.item] || 0) + res.count; check(res.count === L.getLot(g.getPlant(res.plant).lot).yield.count, 'step ' + i + ': the harvest count must be the lot yield'); }
      if (kind !== 'care') check(g.getLog().length === n0 + 1 && g.getLog()[n0].n === n0 + 1, 'step ' + i + ' (' + kind + ') must add exactly one numbered log entry');
    }
    check(G.audit(g) === true, 'step ' + i + ' (' + kind + ') broke the books');
    const w = G.waterTotals(g);
    check(w.origin + w.collected === w.inTanks + w.inPlants + w.used && w.collected === rain, 'step ' + i + ': water must never be created or lost');
    const stockSum = L.LOT_IDS.reduce((s, k) => s + g.getStock(k), 0);
    check(stockSum === ordered + saved - planted && g.getPlants().length === planted, 'step ' + i + ': stock must be ordered + saved from harvests - planted (' + stockSum + ' vs ' + (ordered + saved - planted) + ')');
    const held = {};
    for (const s of ['barn', 'tiny']) for (const k of Object.keys(g.getStore(s).items)) held[k] = (held[k] || 0) + g.getStore(s).items[k];
    check(J(Object.keys(held).sort().map((k) => [k, held[k]])) === J(Object.keys(yielded).sort().map((k) => [k, yielded[k]])) && J(Object.keys(g.getYielded()).sort().map((k) => [k, g.getYielded()[k]])) === J(Object.keys(held).sort().map((k) => [k, held[k]])), 'step ' + i + ': what the stores hold must equal what was harvested, item by item');
    if (i % 50 === 0) check(J(G.restoreGarden(g.snapshot()).snapshot()) === J(g.snapshot()), 'step ' + i + ': a restore must give the same garden');
  }
  check(['tender', 'hole', 'plant', 'water', 'rain', 'tick', 'harvest', 'transplant'].every((k) => okBy[k] >= 1), 'the long run must have accepted steps of every kind: ' + J(okBy));
}
console.log('PASS: harvests are counted into named stores, seeds come only from tender orders and parent harvests, and transplants keep one plant\'s identity');
