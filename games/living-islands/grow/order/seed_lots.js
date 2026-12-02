// seed_lots.js (reference layer cut from grow.js; not part of any order)
(function () {
  'use strict';
  const cp = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const ID = /^[A-Za-z0-9_-]+$/;
  const isId = (s) => typeof s === 'string' && s.length <= 40 && ID.test(s);
  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const isNat = (n) => isInt(n) && n >= 0;
  const isPos = (n) => isInt(n) && n > 0;
  const fail = (m) => { throw new Error(m); };
  const sameKeys = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === keys.slice().sort().join();
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  function canon(o) {
    if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
    return JSON.stringify(o === undefined ? null : o);
  }
  function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }
  const args = (a, label) => { if (!a || typeof a !== 'object') fail(label + ': arguments missing'); needCause(a.cause, label); return a; };
    const STAGES = ['seed', 'sprout', 'young', 'mature', 'harvestable'];
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const WEATHERS = ['calm', 'rain', 'wind', 'storm', 'heat'];
  const SURFACES = ['topsoil', 'clay', 'sand', 'gravel', 'rubble', 'bedrock'];
  const NEVER_SOIL = ['gravel', 'rubble', 'bedrock'];   // no lot ever grows here
  const WILT_MAX = 3;
  // fictional seed lots. water[i] = litres a plant of that stage needs each tick; ticks[i] = good ticks needed to leave stage i.
  const LOTS = {
    sunbean: { id: 'sunbean', name: 'Sunbean', kind: 'seed', soil: ['topsoil'], minTopsoilKg: 100, startStage: 'seed',
      water: [1, 1, 2, 2, 0], ticks: [2, 3, 3, 4], minLight: 2, maxExposure: 1, seasons: ['spring', 'summer'], badWeather: ['heat', 'storm'],
      waterCap: 4, yield: { item: 'beans', count: 6 }, seedsPerHarvest: 2, maxHarvests: 1 },
    moonkale: { id: 'moonkale', name: 'Moonkale', kind: 'seed', soil: ['topsoil', 'clay'], minTopsoilKg: 100, startStage: 'seed',
      water: [1, 1, 1, 2, 0], ticks: [2, 2, 3, 3], minLight: 1, maxExposure: 2, seasons: ['spring', 'autumn', 'winter'], badWeather: ['storm'],
      waterCap: 3, yield: { item: 'kale', count: 4 }, seedsPerHarvest: 1, maxHarvests: 3 },
    hearthmint: { id: 'hearthmint', name: 'Hearthmint', kind: 'seed', soil: ['topsoil', 'clay', 'sand'], minTopsoilKg: 100, startStage: 'seed',
      water: [1, 1, 1, 1, 0], ticks: [1, 2, 2, 2], minLight: 1, maxExposure: 2, seasons: ['spring', 'summer', 'autumn'], badWeather: ['heat'],
      waterCap: 3, yield: { item: 'mint', count: 5 }, seedsPerHarvest: 1, maxHarvests: 4 },
    shorepine: { id: 'shorepine', name: 'Shore pine', kind: 'sapling', soil: ['topsoil', 'sand'], minTopsoilKg: 100, startStage: 'young',
      water: [0, 0, 2, 2, 0], ticks: [1, 1, 4, 5], minLight: 1, maxExposure: 3, seasons: ['spring', 'summer', 'autumn', 'winter'], badWeather: [],
      waterCap: 4, yield: { item: 'cones', count: 3 }, seedsPerHarvest: 0, maxHarvests: 4 }
  };
  const LOT_IDS = Object.keys(LOTS).sort();
  const stageIndex = (s) => STAGES.indexOf(s);
  const getLot = (id) => (typeof id === 'string' && has(LOTS, id) ? cp(LOTS[id]) : null);
  function lotOrFail(id, label) { if (typeof id !== 'string' || !has(LOTS, id)) fail(label + ': there is no seed lot named ' + id); return LOTS[id]; }
  function stageOrFail(s, label) { if (stageIndex(s) < 0) fail(label + ': ' + s + ' is not a growth stage'); return stageIndex(s); }
  // is this plot's ground right for the lot? soil = { surface, topsoilKg }
  function soilSuitable(lotId, soil) {
    const lot = lotOrFail(lotId, 'soilSuitable');
    if (!soil || typeof soil !== 'object' || SURFACES.indexOf(soil.surface) < 0 || !isNat(soil.topsoilKg)) fail('soilSuitable: soil must be { surface, topsoilKg }');
    if (NEVER_SOIL.indexOf(soil.surface) >= 0) return { ok: false, reason: soil.surface + ' is not growing soil' };
    if (lot.soil.indexOf(soil.surface) < 0) return { ok: false, reason: lot.name + ' does not grow in ' + soil.surface };
    if (soil.topsoilKg < lot.minTopsoilKg) return { ok: false, reason: lot.name + ' needs ' + lot.minTopsoilKg + ' kg of topsoil, the plot has ' + soil.topsoilKg };
    return { ok: true, reason: 'suitable' };
  }
  function waterNeed(lotId, stage) { const lot = lotOrFail(lotId, 'waterNeed'); return lot.water[stageOrFail(stage, 'waterNeed')]; }
  // good ticks needed to leave a stage; null for harvestable
  function ticksToLeave(lotId, stage) { const lot = lotOrFail(lotId, 'ticksToLeave'), i = stageOrFail(stage, 'ticksToLeave'); return i >= 4 ? null : lot.ticks[i]; }
  function nextStage(stage) { const i = stageOrFail(stage, 'nextStage'); return i >= 4 ? null : STAGES[i + 1]; }
  function checkConditions(c, label) {
    if (!sameKeys(c, ['watered', 'light', 'exposure', 'season', 'weather'])) fail(label + ': conditions must be exactly watered, light, exposure, season, weather');
    if (typeof c.watered !== 'boolean') fail(label + ': watered must be true or false');
    if (!isInt(c.light) || c.light < 0 || c.light > 3) fail(label + ': light must be a whole number 0 to 3');
    if (!isInt(c.exposure) || c.exposure < 0 || c.exposure > 3) fail(label + ': exposure must be a whole number 0 to 3');
    if (SEASONS.indexOf(c.season) < 0) fail(label + ': season must be one of ' + SEASONS.join(', '));
    if (WEATHERS.indexOf(c.weather) < 0) fail(label + ': weather must be one of ' + WEATHERS.join(', '));
  }
  // what one tick of these conditions does to one plant: 'grow' | 'hold' | 'wilt' (a setback, never death)
  function judge(lotId, stage, cond) {
    const lot = lotOrFail(lotId, 'judge'), i = stageOrFail(stage, 'judge');
    checkConditions(cond, 'judge');
    if (i >= 4) return { verdict: 'hold', reason: 'ready to be picked' };
    if (cond.exposure > lot.maxExposure) return { verdict: 'wilt', reason: 'too exposed' };
    if (cond.exposure >= 1 && lot.badWeather.indexOf(cond.weather) >= 0) return { verdict: 'wilt', reason: 'bad weather: ' + cond.weather };
    if (lot.water[i] > 0 && !cond.watered) return i === 0 ? { verdict: 'hold', reason: 'the seed is dry' } : { verdict: 'wilt', reason: 'too dry' };
    if (cond.light < lot.minLight) return { verdict: 'hold', reason: 'too dark' };
    if (lot.seasons.indexOf(cond.season) < 0) return { verdict: 'hold', reason: 'out of season' };
    return { verdict: 'grow', reason: 'good conditions' };
  }
  [STAGES, SEASONS, WEATHERS, SURFACES, LOT_IDS].forEach(Object.freeze);
  const P1 = { STAGES, SEASONS, WEATHERS, SURFACES, WILT_MAX, LOT_IDS, getLot, soilSuitable, waterNeed, ticksToLeave, nextStage, judge };
    const api = P1;
  if (typeof module !== 'undefined') module.exports = api; else { window.Grow = window.Grow || {}; window.Grow.seedlots = api; }
})();
