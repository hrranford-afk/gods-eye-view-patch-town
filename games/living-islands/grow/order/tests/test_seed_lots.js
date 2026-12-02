// Locked test for PART 1 (seed_lots.js). Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random.
const L = require('../seed_lots.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function throws(fn) { try { fn(); } catch (e) { return true; } return false; }
const J = (o) => JSON.stringify(o);

check(L && ['getLot', 'soilSuitable', 'waterNeed', 'ticksToLeave', 'nextStage', 'judge'].every((k) => typeof L[k] === 'function'), 'getLot, soilSuitable, waterNeed, ticksToLeave, nextStage and judge must be exported');
check(J(L.STAGES) === J(['seed', 'sprout', 'young', 'mature', 'harvestable']), 'STAGES must be exactly seed, sprout, young, mature, harvestable in that order');
check(J(L.SEASONS) === J(['spring', 'summer', 'autumn', 'winter']), 'SEASONS must be exactly spring, summer, autumn, winter in that order');
check(J(L.WEATHERS) === J(['calm', 'rain', 'wind', 'storm', 'heat']), 'WEATHERS must be exactly calm, rain, wind, storm, heat in that order');
check(J(L.SURFACES) === J(['topsoil', 'clay', 'sand', 'gravel', 'rubble', 'bedrock']), 'SURFACES must be exactly topsoil, clay, sand, gravel, rubble, bedrock in that order');
check(L.WILT_MAX === 3, 'WILT_MAX must be 3');
check(J(L.LOT_IDS) === J(['hearthmint', 'moonkale', 'shorepine', 'sunbean']), 'LOT_IDS must be hearthmint, moonkale, shorepine, sunbean (sorted)');
for (const k of ['STAGES', 'SEASONS', 'WEATHERS', 'SURFACES', 'LOT_IDS']) {
  const before = J(L[k]);
  try { L[k].push('x'); } catch (e) { /* frozen lists throw */ }
  try { L[k][0] = 'x'; } catch (e) { /* frozen lists may throw */ }
  check(J(L[k]) === before, 'the exported list ' + k + ' must not be changeable by a caller');
}

// ---------- the table, exactly ----------
const T = {
  sunbean: { id: 'sunbean', name: 'Sunbean', kind: 'seed', soil: ['topsoil'], minTopsoilKg: 100, startStage: 'seed', water: [1, 1, 2, 2, 0], ticks: [2, 3, 3, 4], minLight: 2, maxExposure: 1, seasons: ['spring', 'summer'], badWeather: ['heat', 'storm'], waterCap: 4, yield: { item: 'beans', count: 6 }, seedsPerHarvest: 2, maxHarvests: 1 },
  moonkale: { id: 'moonkale', name: 'Moonkale', kind: 'seed', soil: ['topsoil', 'clay'], minTopsoilKg: 100, startStage: 'seed', water: [1, 1, 1, 2, 0], ticks: [2, 2, 3, 3], minLight: 1, maxExposure: 2, seasons: ['spring', 'autumn', 'winter'], badWeather: ['storm'], waterCap: 3, yield: { item: 'kale', count: 4 }, seedsPerHarvest: 1, maxHarvests: 3 },
  hearthmint: { id: 'hearthmint', name: 'Hearthmint', kind: 'seed', soil: ['topsoil', 'clay', 'sand'], minTopsoilKg: 100, startStage: 'seed', water: [1, 1, 1, 1, 0], ticks: [1, 2, 2, 2], minLight: 1, maxExposure: 2, seasons: ['spring', 'summer', 'autumn'], badWeather: ['heat'], waterCap: 3, yield: { item: 'mint', count: 5 }, seedsPerHarvest: 1, maxHarvests: 4 },
  shorepine: { id: 'shorepine', name: 'Shore pine', kind: 'sapling', soil: ['topsoil', 'sand'], minTopsoilKg: 100, startStage: 'young', water: [0, 0, 2, 2, 0], ticks: [1, 1, 4, 5], minLight: 1, maxExposure: 3, seasons: ['spring', 'summer', 'autumn', 'winter'], badWeather: [], waterCap: 4, yield: { item: 'cones', count: 3 }, seedsPerHarvest: 0, maxHarvests: 4 }
};
for (const id of L.LOT_IDS) check(J(L.getLot(id)) === J(T[id]), 'the seed lot ' + id + ' must match the table exactly (every field, same order)');
check(L.getLot('nosuch') === null && L.getLot(undefined) === null && L.getLot('toString') === null && L.getLot('__proto__') === null, 'getLot must give null for an unknown lot (including names like toString)');
const g1 = L.getLot('moonkale'); g1.water[0] = 99; g1.yield.count = 99; g1.soil.push('rubble');
check(J(L.getLot('moonkale')) === J(T.moonkale), 'changing a lot returned by getLot must not change the table');
const w0 = L.waterNeed('moonkale', 'seed');
check(w0 === 1, 'after a caller changed a returned lot, waterNeed must still read the real table');

// ---------- soil ----------
const SURF = ['topsoil', 'clay', 'sand', 'gravel', 'rubble', 'bedrock'];
for (const id of L.LOT_IDS) {
  for (const s of SURF) {
    const r = L.soilSuitable(id, { surface: s, topsoilKg: 100 });
    const want = T[id].soil.includes(s);
    check(r && typeof r.ok === 'boolean' && typeof r.reason === 'string' && r.reason.length > 0, 'soilSuitable must give { ok: true or false, reason: a plain sentence }, lot ' + id + ' on ' + s);
    check(r.ok === want, 'soilSuitable: ' + id + ' on ' + s + ' must be ' + want);
    const thin = L.soilSuitable(id, { surface: s, topsoilKg: 99 });
    check(thin.ok === false && thin.reason.length > 0, 'soilSuitable: ' + id + ' on ' + s + ' with only 99 kg of topsoil must be refused with a reason (100 kg is needed)');
    const rich = L.soilSuitable(id, { surface: s, topsoilKg: 5000 });
    check(rich.ok === want, 'soilSuitable: plenty of topsoil must not make a wrong surface suitable (' + id + ' on ' + s + ')');
  }
}
for (const id of L.LOT_IDS) for (const s of ['gravel', 'rubble', 'bedrock']) check(L.soilSuitable(id, { surface: s, topsoilKg: 5000 }).ok === false, 'rubble, gravel and bedrock are never growing soil (' + id + ' on ' + s + ')');
check(/rubble/.test(L.soilSuitable('moonkale', { surface: 'rubble', topsoilKg: 500 }).reason), 'the reason for rubble must name rubble');
check(/100/.test(L.soilSuitable('moonkale', { surface: 'topsoil', topsoilKg: 40 }).reason), 'the reason for thin topsoil must name the 100 kg needed');
check(throws(() => L.soilSuitable('nosuch', { surface: 'topsoil', topsoilKg: 100 })), 'soilSuitable must throw for an unknown lot');
for (const bad of [null, undefined, 'topsoil', 5, {}, { surface: 'topsoil' }, { topsoilKg: 100 }, { surface: 'mud', topsoilKg: 100 }, { surface: 'topsoil', topsoilKg: -1 }, { surface: 'topsoil', topsoilKg: 1.5 }, { surface: 'topsoil', topsoilKg: '100' }]) {
  check(throws(() => L.soilSuitable('moonkale', bad)), 'soilSuitable must throw for the bad soil ' + J(bad));
}

// ---------- water need, ticks, next stage ----------
for (const id of L.LOT_IDS) {
  L.STAGES.forEach((s, i) => {
    check(L.waterNeed(id, s) === T[id].water[i], 'waterNeed(' + id + ', ' + s + ') must be ' + T[id].water[i]);
    check(L.ticksToLeave(id, s) === (i < 4 ? T[id].ticks[i] : null), 'ticksToLeave(' + id + ', ' + s + ') must be ' + (i < 4 ? T[id].ticks[i] : 'null'));
  });
}
L.STAGES.forEach((s, i) => check(L.nextStage(s) === (i < 4 ? L.STAGES[i + 1] : null), 'nextStage(' + s + ') must be ' + (i < 4 ? L.STAGES[i + 1] : 'null')));
check(throws(() => L.waterNeed('nosuch', 'seed')) && throws(() => L.waterNeed('moonkale', 'tree')) && throws(() => L.waterNeed('moonkale')), 'waterNeed must throw for an unknown lot or stage');
check(throws(() => L.ticksToLeave('nosuch', 'seed')) && throws(() => L.ticksToLeave('moonkale', 'tree')), 'ticksToLeave must throw for an unknown lot or stage');
check(throws(() => L.nextStage('tree')) && throws(() => L.nextStage()), 'nextStage must throw for an unknown stage');

// ---------- judge: the whole grid against the written rules ----------
function oracle(lot, stage, c) {
  const i = L.STAGES.indexOf(stage);
  if (i >= 4) return 'hold';
  if (c.exposure > lot.maxExposure) return 'wilt';
  if (c.exposure >= 1 && lot.badWeather.includes(c.weather)) return 'wilt';
  if (lot.water[i] > 0 && !c.watered) return i === 0 ? 'hold' : 'wilt';
  if (c.light < lot.minLight) return 'hold';
  if (!lot.seasons.includes(c.season)) return 'hold';
  return 'grow';
}
const count = { grow: 0, hold: 0, wilt: 0 };
for (const id of L.LOT_IDS) {
  for (const stage of L.STAGES) {
    for (const watered of [true, false]) for (let light = 0; light <= 3; light++) for (let exposure = 0; exposure <= 3; exposure++) {
      for (const season of L.SEASONS) for (const weather of L.WEATHERS) {
        const c = Object.freeze({ watered, light, exposure, season, weather });
        const r = L.judge(id, stage, c);
        const want = oracle(T[id], stage, c);
        check(r && r.verdict === want && typeof r.reason === 'string' && r.reason.length > 0, 'judge(' + id + ', ' + stage + ', ' + J(c) + ') must be ' + want + (r ? ' but was ' + r.verdict : ''));
        count[want]++;
      }
    }
  }
}
check(count.grow > 100 && count.hold > 100 && count.wilt > 100, 'the judging grid must reach grow, hold and wilt');
const base = { watered: true, light: 3, exposure: 0, season: 'spring', weather: 'calm' };
const cond = (o) => Object.assign({}, base, o);
check(L.judge('sunbean', 'sprout', cond({ exposure: 2 })).verdict === 'wilt', 'a plant more exposed than its lot allows must wilt');
check(L.judge('sunbean', 'sprout', cond({ exposure: 0, weather: 'storm' })).verdict === 'grow', 'a fully sheltered plant (exposure 0) ignores bad weather');
check(L.judge('sunbean', 'sprout', cond({ exposure: 1, weather: 'storm' })).verdict === 'wilt', 'an exposed plant in bad weather must wilt');
check(L.judge('sunbean', 'seed', cond({ watered: false })).verdict === 'hold', 'a dry seed holds, it does not wilt');
check(L.judge('sunbean', 'sprout', cond({ watered: false })).verdict === 'wilt', 'a dry sprout wilts');
check(L.judge('sunbean', 'sprout', cond({ light: 1 })).verdict === 'hold', 'too little light holds growth, it does not harm');
check(L.judge('sunbean', 'sprout', cond({ season: 'winter' })).verdict === 'hold', 'out of season holds growth, it does not harm');
check(L.judge('shorepine', 'young', cond({ exposure: 3, weather: 'storm', season: 'winter', light: 1 })).verdict === 'grow', 'shore pine shrugs off exposure 3, a storm and winter');
check(L.judge('moonkale', 'harvestable', cond({ exposure: 3, watered: false })).verdict === 'hold', 'a harvestable plant only holds');
const wr = J(L.judge('moonkale', 'young', cond({ watered: false })));
check(wr === J(L.judge('moonkale', 'young', cond({ watered: false }))), 'judge must give the same answer for the same input');

const badC = [null, undefined, 'x', [], {}, cond({ watered: 'yes' }), cond({ watered: 1 }), cond({ watered: undefined }), cond({ light: -1 }), cond({ light: 4 }), cond({ light: 1.5 }), cond({ light: '2' }), cond({ exposure: -1 }), cond({ exposure: 4 }), cond({ exposure: 0.5 }), cond({ season: 'monsoon' }), cond({ weather: 'hail' }), cond({ extra: 1 })];
for (const b of badC) check(throws(() => L.judge('moonkale', 'young', b)), 'judge must throw for the bad conditions ' + J(b));
for (const k of ['watered', 'light', 'exposure', 'season', 'weather']) { const m = cond({}); delete m[k]; check(throws(() => L.judge('moonkale', 'young', m)), 'judge must throw when ' + k + ' is missing'); }
check(throws(() => L.judge('nosuch', 'young', base)) && throws(() => L.judge('moonkale', 'tree', base)) && throws(() => L.judge('moonkale', undefined, base)), 'judge must throw for an unknown lot or stage');
const keep = cond({}); L.judge('moonkale', 'young', keep);
check(J(keep) === J(base), 'judge must not change the conditions it is given');
console.log('PASS: seed lots, soil rules, water needs and gentle growth verdicts are exact');
