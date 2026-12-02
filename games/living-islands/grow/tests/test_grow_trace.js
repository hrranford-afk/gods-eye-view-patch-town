// Locked test: one small garden story from tender orders to harvest, logged step by step, then the same story with a
// save and restore after every single step, and a restart from every saved step. Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random.
const G = require('../grow.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }

const WS = {
  tender: { orderDelivered: true }, hole: { dibberTouchesGround: true, holeClear: true },
  seed: { holePrepared: true, seedPlaced: true }, sapling: { holePrepared: true, rootBallHeld: true, stemNotGripped: true },
  water: { waterFlowing: true, nozzleOverPlant: true }, rain: { rainFalling: true, inletOpen: true }, tick: { clockTicked: true, conditionsRead: true },
  harvest: { fruitInHand: true, storeOpen: true }, transplant: { holePrepared: true, rootBallHeld: true, stemNotGripped: true, carrierClear: true }
};
Object.values(WS).forEach(Object.freeze); Object.freeze(WS);
const GOOD = Object.freeze({ light: 3, exposure: 0, season: 'spring', weather: 'calm' });
const EXPOSED = Object.freeze({ light: 3, exposure: 3, season: 'spring', weather: 'calm' });
const TICKS_TO_RIPE = 10;     // after tick 4: sunbean (sprout 3 + young 3 + mature 4 good ticks) is the slowest and decides when all three are ripe

function newGarden() {
  return G.createGarden({
    plots: [
      { id: 'a1', surface: 'topsoil', topsoilKg: 200 }, { id: 'a2', surface: 'topsoil', topsoilKg: 200, shelter: 1 }, { id: 'a3', surface: 'topsoil', topsoilKg: 200 },
      { id: 'c1', surface: 'clay', topsoilKg: 150 }, { id: 'n1', surface: 'topsoil', topsoilKg: 200, nursery: true }, { id: 'n2', surface: 'topsoil', topsoilKg: 200, nursery: true },
      { id: 'r1', surface: 'rubble', topsoilKg: 400 }, { id: 'h1', surface: 'topsoil', topsoilKg: 200, protected: true }
    ],
    tanks: [{ id: 'tankA', capacity: 100, litres: 60 }, { id: 'tankB', capacity: 20, litres: 0 }],
    stores: [{ id: 'barn', capacity: 40 }],
    cause: 'story garden'
  });
}
const call = (g, name, a) => (name === 'harvest' || name === 'transplant' ? G[name](g, a) : g[name](a));
const st = (g, id) => { const p = g.getPlant(id); return p.stage + ':' + p.progress + ' wilt ' + p.wilt + ' water ' + p.water + ' on ' + p.plot; };

// ---------- the story: each step is one or more logged calls ----------
const STEPS = [];
const step = (name, run, after) => STEPS.push({ name, run, after });
const one = (name, op, fn, args, after) => step(name, (rec) => { rec(fn, Object.assign({ op, cause: name }, args)); }, after);
one('tender moonkale', 's1', 'tender', { order: 'T1', lot: 'moonkale', count: 2, witness: WS.tender }, (g) => check(g.getStock('moonkale') === 2, 'two moonkale seeds came with order T1'));
one('tender shorepine', 's2', 'tender', { order: 'T2', lot: 'shorepine', count: 1, witness: WS.tender });
one('tender sunbean', 's3', 'tender', { order: 'T3', lot: 'sunbean', count: 1, witness: WS.tender });
one('hole in tray 1', 's4', 'prepareHole', { plot: 'n1', witness: WS.hole });
one('sow moonkale in tray 1', 's5', 'plant', { plot: 'n1', lot: 'moonkale', id: 'm1', witness: WS.seed }, (g) => check(g.getStock('moonkale') === 1 && st(g, 'm1') === 'seed:0 wilt 0 water 0 on n1', 'm1 is a seed in tray 1 and one moonkale seed is left'));
one('hole in tray 2', 's6', 'prepareHole', { plot: 'n2', witness: WS.hole });
one('heel in the sapling', 's7', 'plant', { plot: 'n2', lot: 'shorepine', id: 'pine', witness: WS.sapling }, (g) => check(g.getStock('shorepine') === 0 && st(g, 'pine') === 'young:0 wilt 0 water 0 on n2', 'the sapling starts young and the shorepine stock is 0'));
one('hole in plot a1', 's8', 'prepareHole', { plot: 'a1', witness: WS.hole });
one('sow sunbean in a1', 's9', 'plant', { plot: 'a1', lot: 'sunbean', id: 'sb', witness: WS.seed });
one('rain into tank B', 's10', 'collectRain', { tank: 'tankB', litres: 10, witness: WS.rain }, (g) => check(J(G.waterTotals(g)) === J({ origin: 60, collected: 10, inTanks: 70, inPlants: 0, used: 0 }), 'rain adds 10 litres, counted as collected'));
one('water m1', 's11', 'water', { plant: 'm1', tank: 'tankA', litres: 2, witness: WS.water });
one('water pine', 's12', 'water', { plant: 'pine', tank: 'tankB', litres: 4, witness: WS.water });
one('water sb', 's13', 'water', { plant: 'sb', tank: 'tankA', litres: 4, witness: WS.water }, (g) => check(J(G.waterTotals(g)) === J({ origin: 60, collected: 10, inTanks: 60, inPlants: 10, used: 0 }), 'ten litres moved from the tanks into the plants'));
one('tick 1', 's14', 'tick', { tick: 1, conditions: GOOD, witness: WS.tick });
one('tick 2', 's15', 'tick', { tick: 2, conditions: GOOD, witness: WS.tick }, (g) => {
  check(st(g, 'm1') === 'sprout:0 wilt 0 water 0 on n1' && st(g, 'pine') === 'young:2 wilt 0 water 0 on n2' && st(g, 'sb') === 'sprout:0 wilt 0 water 2 on a1', 'after two good ticks: m1 sprouted, pine at 2 of 4, sb sprouted; got ' + st(g, 'm1') + ' / ' + st(g, 'pine') + ' / ' + st(g, 'sb'));
});
one('tick 3, exposed', 's16', 'tick', { tick: 3, conditions: EXPOSED, witness: WS.tick }, (g) => {
  check(st(g, 'm1') === 'sprout:0 wilt 1 water 0 on n1' && st(g, 'pine') === 'young:2 wilt 1 water 0 on n2' && st(g, 'sb') === 'sprout:0 wilt 1 water 1 on a1', 'the exposed, thirsty plants wilt a little, none dies; got ' + st(g, 'm1') + ' / ' + st(g, 'pine') + ' / ' + st(g, 'sb'));
});
one('water m1 again', 's17', 'water', { plant: 'm1', tank: 'tankA', litres: 3, witness: WS.water });
one('water pine again', 's18', 'water', { plant: 'pine', tank: 'tankB', litres: 4, witness: WS.water });
one('water sb again', 's19', 'water', { plant: 'sb', tank: 'tankA', litres: 3, witness: WS.water });
one('tick 4, recovery', 's20', 'tick', { tick: 4, conditions: GOOD, witness: WS.tick }, (g) => {
  check(st(g, 'm1') === 'sprout:0 wilt 0 water 2 on n1' && st(g, 'pine') === 'young:2 wilt 0 water 2 on n2' && st(g, 'sb') === 'sprout:0 wilt 0 water 3 on a1', 'watered plants recover one wilt level without growing; got ' + st(g, 'm1') + ' / ' + st(g, 'pine') + ' / ' + st(g, 'sb'));
});
one('hole in a2', 's21', 'prepareHole', { plot: 'a2', witness: WS.hole });
one('move m1 out to a2', 's22', 'transplant', { plant: 'm1', to: 'a2', witness: WS.transplant }, (g) => check(st(g, 'm1') === 'sprout:0 wilt 0 water 2 on a2' && g.getPlot('n1').plant === null && g.getPlot('a2').plant === 'm1', 'm1 moved to a2 with everything it had'));
one('hole in a3', 's23', 'prepareHole', { plot: 'a3', witness: WS.hole });
one('move pine out to a3', 's24', 'transplant', { plant: 'pine', to: 'a3', witness: WS.transplant }, (g) => check(st(g, 'pine') === 'young:2 wilt 0 water 2 on a3' && g.getPlants().length === 3, 'pine moved to a3, nothing lost or copied'));
for (let t = 1; t <= TICKS_TO_RIPE; t++) {
  const tickNo = 4 + t;
  step('feed and tick ' + tickNo, (rec, g) => {
    for (const p of g.getPlants()) {
      if (p.spent || p.stage === 'harvestable') continue;
      const need = G.waterNeed(p.lot, p.stage), cap = G.getLot(p.lot).waterCap;
      if (p.water < need) rec('water', { op: 'f' + tickNo + p.id, cause: 'feed', plant: p.id, tank: 'tankA', litres: cap - p.water, witness: WS.water });
    }
    rec('tick', { op: 'k' + tickNo, cause: 'clock ' + tickNo, tick: tickNo, conditions: GOOD, witness: WS.tick });
  }, t === TICKS_TO_RIPE - 1 ? (g) => check(['m1', 'pine', 'sb'].some((id) => g.getPlant(id).stage !== 'harvestable'), 'one tick earlier not every plant may be ripe: no instant harvest') : (t === TICKS_TO_RIPE ? (g) => check(['m1', 'pine', 'sb'].every((id) => g.getPlant(id).stage === 'harvestable'), 'after ' + TICKS_TO_RIPE + ' more ticks all three plants are harvestable; got ' + ['m1', 'pine', 'sb'].map((id) => g.getPlant(id).stage).join()) : undefined));
}
one('pick the kale', 'h1', 'harvest', { plant: 'm1', store: 'barn', witness: WS.harvest }, (g) => check(J(g.getStore('barn').items) === J({ kale: 4 }) && g.getStock('moonkale') === 2 && st(g, 'm1').startsWith('mature:0'), 'kale: 4 in the barn, a seed saved, m1 mature again'));
one('pick the beans', 'h2', 'harvest', { plant: 'sb', store: 'barn', witness: WS.harvest }, (g) => check(g.getPlant('sb').spent === true && g.getStock('sunbean') === 2 && g.getStore('barn').items.beans === 6, 'sunbean gives 6 beans and 2 seeds, and is spent'));
one('pick the cones', 'h3', 'harvest', { plant: 'pine', store: 'barn', witness: WS.harvest }, (g) => check(g.getYielded().kale === 4 && g.getYielded().beans === 6 && g.getYielded().cones === 3, 'the counted harvest is 4 kale, 6 beans, 3 cones'));
one('hole in tray 1 again', 's25', 'prepareHole', { plot: 'n1', witness: WS.hole });
one('sow a saved seed', 's26', 'plant', { plot: 'n1', lot: 'moonkale', id: 'kid', witness: WS.seed }, (g) => check(g.getStock('moonkale') === 1 && st(g, 'kid') === 'seed:0 wilt 0 water 0 on n1', 'a seed saved from a harvest is planted: stock 2 to 1'));

const POKES = [
  (g) => g.tick({ op: 'poke1', cause: 'poke', tick: g.getTick() + 2, conditions: GOOD, witness: WS.tick }),
  (g) => g.water({ op: 'poke2', cause: 'poke', plant: 'm1', tank: 'nowhere', litres: 1, witness: WS.water }),
  (g) => g.plant({ op: 'poke3', cause: 'poke', plot: 'r1', lot: 'moonkale', id: 'rubbled', witness: WS.seed }),
  (g) => G.harvest(g, { op: 'poke4', cause: 'poke', plant: 'nosuch', store: 'barn', witness: WS.harvest }),
  (g) => G.transplant(g, { op: 'poke5', cause: 'poke', plant: 'nosuch', to: 'a1', witness: WS.transplant }),
  (g) => g.collectRain({ op: 'poke6', cause: 'poke', tank: 'tankB', litres: 5, witness: { rainFalling: false, inletOpen: true } }),
  (g) => g.prepareHole({ op: 'poke7', cause: 'poke', plot: 'h1', witness: WS.hole })
];

// run the steps from `from` to the end on garden g. between steps `between(i, g)` may swap in a restored garden.
function runChain(g, from, between, journals) {
  for (let i = from; i < STEPS.length; i++) {
    const journal = [];
    const rec = (name, a) => { journal.push([name, a]); return call(g, name, a); };
    STEPS[i].run(rec, g);
    if (journals) journals[i] = journal;
    if (STEPS[i].after) STEPS[i].after(g);
    g = between(i, g) || g;
  }
  return g;
}
const wholeBooks = (g, i) => {
  G.audit(g);
  const w = G.waterTotals(g);
  check(w.origin + w.collected === w.inTanks + w.inPlants + w.used, 'step ' + i + ' (' + STEPS[i].name + '): water in must equal water held');
  const ordered = g.getOrders().reduce((s, o) => s + o.count, 0), saved = g.getPlants().reduce((s, p) => s + p.harvests * G.getLot(p.lot).seedsPerHarvest, 0);
  const stock = G.LOT_IDS.reduce((s, k) => s + g.getStock(k), 0);
  check(stock + g.getPlants().length === ordered + saved, 'step ' + i + ' (' + STEPS[i].name + '): stock + planted must equal ordered + saved from harvests');
  const log = g.getLog();
  check(log.every((e, k) => e.n === k + 1), 'step ' + i + ': the log must be numbered 1, 2, 3 with no gaps');
};

// ---------- A: the straight run ----------
const snaps = [], journals = [];
let lens = [];
const g1 = runChain(newGarden(), 0, (i, g) => {
  snaps[i] = J(g.snapshot());
  wholeBooks(g, i);
  lens[i] = g.getLog().length;
  for (let p = 0; p < POKES.length; p++) {
    check(throws(() => POKES[p](g)), 'step ' + i + ': the refused poke ' + (p + 1) + ' must be refused');
    check(J(g.snapshot()) === snaps[i], 'step ' + i + ' (' + STEPS[i].name + '): an interrupted or refused call changed the garden (poke ' + (p + 1) + ')');
  }
  return g;
}, journals);
const final = J(g1.snapshot());
check(snaps.length === STEPS.length && lens.every((n, i) => i === 0 || n > lens[i - 1]), 'every step must add at least one log entry');
check(g1.getTick() === 4 + TICKS_TO_RIPE, 'the story has ' + (4 + TICKS_TO_RIPE) + ' ticks');
check(J(g1.getPlants().map((p) => [p.id, p.lot, p.stage, p.harvests, p.spent, p.plot])) === J([['kid', 'moonkale', 'seed', 0, false, 'n1'], ['m1', 'moonkale', 'mature', 1, false, 'a2'], ['pine', 'shorepine', 'mature', 1, false, 'a3'], ['sb', 'sunbean', 'mature', 1, true, 'a1']]), 'the final plants: kid seed in n1, m1 mature in a2, pine mature in a3, sb mature and spent in a1; got ' + J(g1.getPlants().map((p) => [p.id, p.stage, p.harvests, p.spent, p.plot])));
const SJ = (o) => J(Object.keys(o).sort().map((k) => [k, o[k]]));
check(SJ(g1.getStore('barn').items) === SJ({ kale: 4, beans: 6, cones: 3 }) && g1.getStock('moonkale') === 1 && g1.getStock('sunbean') === 2 && g1.getStock('shorepine') === 0, 'the barn holds 4 kale, 6 beans, 3 cones; stock is moonkale 1, sunbean 2, shorepine 0');
check(g1.getWater().origin === 60 && g1.getWater().collected === 10, 'the garden started with 60 litres and collected 10');
check(g1.getLog()[0].type === 'create' && g1.getLog().filter((e) => e.type === 'harvest').length === 3 && g1.getLog().filter((e) => e.type === 'transplant').length === 2 && g1.getLog().filter((e) => e.type === 'tick').length === 4 + TICKS_TO_RIPE, 'the log shows 3 harvests, 2 transplants and every tick');

// every step repeated (same op ids) changes nothing
{
  const g = runChain(newGarden(), 0, (i, gg) => {
    for (const [name, a] of journals[i]) {
      const r = call(gg, name, a);
      check(r.replayed === true, 'step ' + i + ' (' + STEPS[i].name + '): repeating ' + name + ' with the same op id must be marked replayed');
    }
    check(J(gg.snapshot()) === snaps[i], 'step ' + i + ' (' + STEPS[i].name + '): repeating a completed step must change nothing');
    return gg;
  });
  check(J(g.snapshot()) === final, 'the story with a repeat after every step must end the same');
}

// ---------- B: save and restore after every step ----------
{
  let k = 0;
  const g = runChain(newGarden(), 0, (i, gg) => {
    const r = G.restoreGarden(JSON.parse(J(gg.snapshot())));
    check(J(r.snapshot()) === snaps[i], 'step ' + i + ' (' + STEPS[i].name + '): save and restore must give the same garden as the straight run');
    k++;
    return r;
  });
  check(J(g.snapshot()) === final && k === STEPS.length, 'the story with a restore after every step must end the same');
}

// ---------- C: restart from every saved step ----------
for (let i = 0; i < STEPS.length; i++) {
  const g = runChain(G.restoreGarden(JSON.parse(snaps[i])), i + 1, (j, gg) => { check(J(gg.snapshot()) === snaps[j], 'restarted from step ' + i + ', step ' + j + ' (' + STEPS[j].name + ') must match the straight run'); return gg; });
  check(J(g.snapshot()) === final, 'a restart from step ' + i + ' (' + STEPS[i].name + ') must end exactly like the straight run');
}

// ---------- D: a corrupt save is refused at every step ----------
for (const i of [3, 8, 14, 22, 30, STEPS.length - 1]) {
  const s = JSON.parse(snaps[i]);
  s.stock.moonkale += 1;
  check(throws(() => G.restoreGarden(s)), 'step ' + i + ': a save with an invented seed must be refused');
  const w = JSON.parse(snaps[i]); w.tanks[0].litres += 1;
  check(throws(() => G.restoreGarden(w)), 'step ' + i + ': a save with invented water must be refused');
  const l = JSON.parse(snaps[i]); l.log[l.log.length - 1].n += 1;
  check(throws(() => G.restoreGarden(l)), 'step ' + i + ': a save with a gap in the log must be refused');
}
console.log('PASS: the whole story keeps its books at every step, repeats and restores exactly, and refuses what is wrong');
