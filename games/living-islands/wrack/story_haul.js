// WRACK HAUL for The Gift, level 1 story "what the storm left" (part 1).
// Pure and repeatable: the whole day-2 haul is planned from a seed. No files, no network, no clock, no built-in random.
// Every piece has ONE source, ONE id and ONE place. The total is fixed first and split by source.
(function () {
  'use strict';
  const DEFAULT_TOTAL = 53, MIN_TOTAL = 24, MAX_TOTAL = 2000;
  const SOURCES = ['boathouse', 'pier_line', 'barge'];
  const PLACES = ['beach', 'adrift', 'sunk'];
  const KINDS = ['plank', 'rope', 'glass', 'metal', 'tin', 'net', 'float', 'shell'];
  const STOCK = { plank: 'planks', rope: 'rope', glass: 'glass', metal: 'metal', tin: 'metal', net: 'net', float: 'float', shell: 'shell' };
  const STOCK_KEYS = ['planks', 'rope', 'glass', 'metal', 'net', 'float', 'shell'];
  const SHARE = { boathouse: 24, pier_line: 14, barge: 15 }; // 53 in all
  const CODE = { boathouse: 'bh', pier_line: 'pl', barge: 'bg' };
  const HEAVY_MIN = 4;          // weight 4 and 5 never go adrift
  const ROPE_UNITS = 3;         // rope is scarce on purpose
  const RECIPES = {
    cistern: { metal: 2, planks: 1 },
    hide: { planks: 3, rope: 1 },
    jetty: { planks: 4, rope: 2 }
  };
  const JETTY_EVENT = 'a1_jetty_bones';
  const PATTERN_RE = /^N[0-9]+$/;
  const ID_RE = /^[A-Za-z0-9_-]+$/;
  const CLUE_MARK = { boathouse: 'faded blue paint', pier_line: 'a band of orange paint', barge: 'a swirl of green glass' };
  const MARKS = ['bare grey wood', 'a ring of rust', 'three scratched lines', 'a knot of tar', 'a small dent', 'a white stripe',
    'red paint worn thin', 'yellow paint flaking', 'a salt crust', 'a burn mark', 'a patch of moss', 'a pale scrape'];
  const KIND_WEIGHT = { plank: [2, 5], rope: [1, 2], glass: [2, 3], metal: [3, 5], tin: [1, 2], net: [2, 3], float: [1, 2], shell: [1, 2] };
  // words and digits that would make a mark readable lettering
  const LETTERING = /[0-9]|\b(letter|letters|word|words|name|names|text|written|writing|number|numbers|sign|label|brand|logo|inscription|inscribed|stamp|stamped|initial|initials|printed|print|reads|says|carved)\b/i;

  const fail = (m) => { throw new Error(m); };
  const isInt = (n) => typeof n === 'number' && isFinite(n) && Math.floor(n) === n;
  const noLettering = (s) => typeof s === 'string' && s.length > 0 && !LETTERING.test(s);

  function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function rnd(seed, key) {
    let h = fnv(seed + '|' + key);
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const pick = (seed, key, list) => list[Math.floor(rnd(seed, key) * list.length)];

  // the total is fixed first, then split by source (largest remainder, ties in source order)
  function splitTotal(total) {
    if (!isInt(total) || total < MIN_TOTAL || total > MAX_TOTAL) fail('total must be a whole number from ' + MIN_TOTAL + ' to ' + MAX_TOTAL);
    const whole = SOURCES.reduce((a, s) => a + SHARE[s], 0);
    const out = {}, rem = [];
    let given = 0;
    SOURCES.forEach((s) => { const num = total * SHARE[s]; out[s] = Math.floor(num / whole); given += out[s]; rem.push({ s, frac: num % whole }); });
    rem.sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < total - given; k++) out[rem[k].s] += 1;
    return out;
  }
  // per-source counts by place; must add up to the total BEFORE anything is spawned
  function placeSplit(total) {
    const per = splitTotal(total), out = {};
    SOURCES.forEach((s) => {
      const n = per[s];
      const adrift = s === 'boathouse' ? 0 : (s === 'pier_line' ? 1 : 1 + Math.floor(n / 5));
      const sunk = s === 'boathouse' ? 1 : 0;
      out[s] = { n, beach: n - adrift - sunk, adrift, sunk };
    });
    checkSplit(out, total);
    return out;
  }
  function checkSplit(split, total) {
    let b = 0, a = 0, k = 0;
    if (!split || typeof split !== 'object') fail('split: missing');
    SOURCES.forEach((s) => {
      const q = split[s];
      if (!q || !isInt(q.n) || !isInt(q.beach) || !isInt(q.adrift) || !isInt(q.sunk) || q.beach < 0 || q.adrift < 0 || q.sunk < 0) fail('split: bad counts for ' + s);
      if (q.beach + q.adrift + q.sunk !== q.n) fail('split: ' + s + ' places do not add up to its count');
      b += q.beach; a += q.adrift; k += q.sunk;
    });
    if (b + a + k !== total) fail('split: beach + adrift + sunk is ' + (b + a + k) + ', not ' + total);
    return true;
  }

  function cycle(list, count) { const o = []; for (let i = 0; i < count; i++) o.push(list[i % list.length]); return o; }
  function describe(source, split) {
    const n = split.n, d = [];
    const mk = (kind, o) => Object.assign({ kind, special: false, clue: false, place: 'beach', mark: null, weight: null }, o || {});
    if (source === 'boathouse') {
      d.push(mk('metal', { special: true, place: 'sunk', weight: 5, mark: 'a ring of rust' }));
      d.push(mk('plank', { clue: true, weight: 3, mark: CLUE_MARK.boathouse }));
      cycle(['plank', 'plank', 'tin', 'plank', 'tin', 'plank', 'metal'], n - 2).forEach((k) => d.push(mk(k)));
    } else if (source === 'pier_line') {
      d.push(mk('rope', { special: true, place: 'adrift', weight: 1, mark: 'a coil of tarred twine' }));
      d.push(mk('rope', { clue: true, weight: 2, mark: CLUE_MARK.pier_line }));
      d.push(mk('rope', { weight: 1 }));
      cycle(['net', 'float', 'plank', 'net', 'float'], n - 3).forEach((k) => d.push(mk(k)));
    } else {
      d.push(mk('glass', { special: true, place: 'adrift', weight: 1, mark: 'a bubble of blue glass' }));
      d.push(mk('glass', { clue: true, weight: 2, mark: CLUE_MARK.barge }));
      cycle(['float', 'shell', 'glass', 'shell', 'float'], n - 2).forEach((k, i) => d.push(mk(k, { place: i < split.adrift - 1 ? 'adrift' : 'beach' })));
    }
    return d;
  }

  function planHaul(seed, total) {
    if (!isInt(seed)) fail('planHaul: seed must be a whole number');
    if (total === undefined) total = DEFAULT_TOTAL;
    const split = placeSplit(total);               // asserts beach + adrift + sunk = total first
    const nail = 'N' + (1 + Math.floor(rnd(seed, 'nail') * 9));
    const out = [];
    SOURCES.forEach((s) => {
      describe(s, split[s]).forEach((d, i) => {
        const key = s + ':' + i;
        const lo = KIND_WEIGHT[d.kind][0], hi = KIND_WEIGHT[d.kind][1];
        const id = 'w' + seed + '-' + CODE[s] + (i < 10 ? '0' : '') + i;
        out.push({
          id, kind: d.kind, source: s, place: d.place,
          mark: d.mark || pick(seed, key + ':mark', MARKS),
          nailPattern: s === 'boathouse' && d.kind === 'plank' ? nail : null,
          weight: d.weight || lo + Math.floor(rnd(seed, key + ':w') * (hi - lo + 1)),
          x: rnd(seed, key + ':x') * 60, z: rnd(seed, key + ':z') * 20,
          special: d.special, clue: d.clue
        });
      });
    });
    checkHaul(out, total);
    return out;
  }

  function stockOf(items) {
    const c = {};
    STOCK_KEYS.forEach((k) => { c[k] = 0; });
    items.forEach((it) => { if (Object.prototype.hasOwnProperty.call(STOCK, it.kind)) c[STOCK[it.kind]] += 1; });
    return c;
  }
  function needOf(names) {
    const need = {};
    names.forEach((n) => {
      if (!Object.prototype.hasOwnProperty.call(RECIPES, n)) fail('unknown recipe ' + n);
      Object.keys(RECIPES[n]).forEach((k) => { need[k] = (need[k] || 0) + RECIPES[n][k]; });
    });
    return need;
  }
  // can this stock pay for all the named builds together?
  function canBuild(stock, names) {
    if (typeof names === 'string') names = [names];
    const need = needOf(names);
    return Object.keys(need).every((k) => (stock[k] || 0) >= need[k]);
  }

  // every rule of the haul, checked on a finished list
  function checkHaul(items, total) {
    if (!Array.isArray(items) || items.length !== total) fail('haul: must hold exactly ' + total + ' pieces');
    const ids = new Set(), by = { beach: [], adrift: [], sunk: [] };
    items.forEach((it) => {
      if (!it || typeof it.id !== 'string' || !ID_RE.test(it.id)) fail('haul: bad id');
      if (ids.has(it.id)) fail('haul: duplicate id ' + it.id);
      ids.add(it.id);
      if (KINDS.indexOf(it.kind) < 0) fail('haul: unknown kind ' + it.kind);
      if (SOURCES.indexOf(it.source) < 0) fail('haul: unknown source on ' + it.id);
      if (PLACES.indexOf(it.place) < 0) fail('haul: unknown place on ' + it.id);
      if (!isInt(it.weight) || it.weight < 1 || it.weight > 5) fail('haul: bad weight on ' + it.id);
      if (!noLettering(it.mark)) fail('haul: mark on ' + it.id + ' must be a colour and a mark, never lettering');
      if (it.nailPattern !== null && !(typeof it.nailPattern === 'string' && PATTERN_RE.test(it.nailPattern))) fail('haul: bad nailPattern on ' + it.id);
      if (it.place === 'adrift' && it.weight >= HEAVY_MIN) fail('haul: heavy piece ' + it.id + ' may not be adrift');
      by[it.place].push(it);
    });
    const patterns = new Set();
    SOURCES.forEach((s) => {
      const mine = items.filter((i) => i.source === s);
      const sp = mine.filter((i) => i.special);
      if (sp.length !== 1 || sp[0].place === 'beach') fail('haul: ' + s + ' needs exactly one special piece, off the beach');
      const cl = mine.filter((i) => i.clue);
      if (cl.length !== 1 || cl[0].place !== 'beach') fail('haul: ' + s + ' needs exactly one clue piece, ashore');
    });
    items.forEach((it) => {
      if (it.nailPattern !== null) { if (it.source !== 'boathouse' || it.kind !== 'plank') fail('haul: only boathouse planks carry a nail pattern'); patterns.add(it.nailPattern); }
      else if (it.source === 'boathouse' && it.kind === 'plank') fail('haul: boathouse plank ' + it.id + ' has no nail pattern');
    });
    if (patterns.size !== 1) fail('haul: boathouse planks must share exactly one nail pattern');
    if (items.filter((i) => i.kind === 'rope').length !== ROPE_UNITS) fail('haul: rope must be exactly ' + ROPE_UNITS + ' units');
    const ashore = stockOf(by.beach);
    if (!canBuild(ashore, ['cistern', 'jetty'])) fail('haul: the cistern and the jetty must both be possible from what is ashore');
    if (canBuild(ashore, ['hide', 'jetty'])) fail('haul: rope ashore must not pay for both the hide and the jetty');
    if (ashore.planks < RECIPES.cistern.planks + RECIPES.hide.planks + RECIPES.jetty.planks) fail('haul: planks must be plentiful');
    return true;
  }

  const api = {
    planHaul, splitTotal, placeSplit, checkSplit, checkHaul, stockOf, canBuild,
    DEFAULT_TOTAL, MIN_TOTAL, MAX_TOTAL, SOURCES, PLACES, KINDS, STOCK, STOCK_KEYS, RECIPES, HEAVY_MIN, ROPE_UNITS,
    JETTY_EVENT, PATTERN_RE, MARKS, CLUE_MARK, noLettering
  };
  if (typeof module !== 'undefined') module.exports = api; else { window.Wrack = window.Wrack || {}; window.Wrack.haul = api; }
})();
