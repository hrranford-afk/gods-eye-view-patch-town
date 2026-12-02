// WRACK LEDGER V2 for The Gift, level 1 story "what the storm left" (part 2).
// Every piece is in exactly one of five places: beach, adrift, sunk, pockets, used. The id moves; nothing is copied or lost.
// A call that fails changes nothing and logs nothing. Pure: no files, no network, no clock, no built-in random.
(function () {
  'use strict';
  const PLACES = ['beach', 'adrift', 'sunk', 'pockets', 'used'];
  const KINDS = ['plank', 'rope', 'glass', 'metal', 'tin', 'net', 'float', 'shell'];
  const SOURCES = ['boathouse', 'pier_line', 'barge'];
  const LOG_TYPES = ['add', 'pickUp', 'use', 'adrift', 'land', 'sink', 'move', 'recover'];
  const ITEM_KEYS = ['id', 'kind', 'source', 'place', 'mark', 'nailPattern', 'weight', 'x', 'z', 'special', 'clue'];
  const SNAP_KEYS = ['version', 'beach', 'adrift', 'sunk', 'pockets', 'used', 'meta', 'log'];
  const VERSION = 2, HEAVY_MIN = 4, X_MAX = 60, Z_MAX = 20;
  const RECOVERY_TOOLS_TODAY = Object.freeze([]); // nothing recovers a sunk piece today
  const ID_RE = /^[A-Za-z0-9_-]+$/, PATTERN_RE = /^N[0-9]+$/;
  const LETTERING = /[0-9]|\b(letter|letters|word|words|name|names|text|written|writing|number|numbers|sign|label|brand|logo|inscription|inscribed|stamp|stamped|initial|initials|printed|print|reads|says|carved)\b/i;

  const cp = (o) => JSON.parse(JSON.stringify(o));
  const fail = (m) => { throw new Error(m); };
  const isNum = (n) => typeof n === 'number' && isFinite(n);
  const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  function pos(x, z, label) {
    if (!isNum(x) || x < 0 || x >= X_MAX || !isNum(z) || z < 0 || z >= Z_MAX) fail(label + ': x must be 0 up to ' + X_MAX + ' and z 0 up to ' + Z_MAX);
  }
  // returns a clean copy in fixed key order, set to the given place, or throws
  function clean(it, place, label) {
    if (!isObj(it)) fail(label + ': item must be an object');
    Object.keys(it).forEach((k) => { if (ITEM_KEYS.indexOf(k) < 0) fail(label + ': unknown field ' + k); });
    if (typeof it.id !== 'string' || !ID_RE.test(it.id)) fail(label + ': bad id');
    if (KINDS.indexOf(it.kind) < 0) fail(label + ': unknown kind');
    if (SOURCES.indexOf(it.source) < 0) fail(label + ': unknown source');
    if (typeof it.mark !== 'string' || it.mark.length === 0 || LETTERING.test(it.mark)) fail(label + ': mark must be a colour and a mark, no lettering');
    if (it.nailPattern !== null && !(typeof it.nailPattern === 'string' && PATTERN_RE.test(it.nailPattern))) fail(label + ': bad nailPattern');
    if (!isNum(it.weight) || Math.floor(it.weight) !== it.weight || it.weight < 1 || it.weight > 5) fail(label + ': weight must be a whole number 1 to 5');
    pos(it.x, it.z, label);
    if (typeof it.special !== 'boolean' || typeof it.clue !== 'boolean') fail(label + ': special and clue must be true or false');
    if (place === 'adrift' && it.weight >= HEAVY_MIN) fail(label + ': a heavy piece never goes adrift');
    const o = {};
    ITEM_KEYS.forEach((k) => { o[k] = k === 'place' ? place : it[k]; });
    return o;
  }

  function build(state, opts) {
    const tools = opts && Array.isArray(opts.recoveryTools) ? opts.recoveryTools.filter((t) => typeof t === 'string').slice() : [];
    const z = {};
    PLACES.forEach((p) => { z[p] = new Map(); });
    const seen = new Set();
    PLACES.forEach((p) => state[p].forEach((it) => {
      if (!isObj(it) || it.place !== p) fail('restore: an item in ' + p + ' must say place ' + p);
      const c = clean(it, p, 'restore');
      if (seen.has(c.id)) fail('restore: duplicate id ' + c.id);
      seen.add(c.id); z[p].set(c.id, c);
    }));
    if (!isObj(state.meta)) fail('restore: meta must be an object');
    let meta = cp(state.meta);
    if (!Array.isArray(state.log)) fail('restore: log must be a list');
    const logArr = state.log.map(cp);
    const added = new Set();
    logArr.forEach((e, i) => {
      if (!isObj(e) || e.n !== i + 1 || LOG_TYPES.indexOf(e.type) < 0 || typeof e.id !== 'string') fail('restore: bad log at ' + (i + 1));
      if (e.type === 'add') { if (added.has(e.id)) fail('restore: item ' + e.id + ' added twice'); added.add(e.id); }
      else if (!added.has(e.id)) fail('restore: log event ' + e.n + ' names an item that was never added');
    });
    if (added.size !== seen.size) fail('restore: the log and the items do not match');
    seen.forEach((id) => { if (!added.has(id)) fail('restore: item ' + id + ' has no add event'); });

    const note = (type, id) => { logArr.push({ n: logArr.length + 1, type, id }); };
    const where = (id) => PLACES.find((p) => z[p].has(id)) || null;
    const need = (id, from, label) => {
      if (typeof id !== 'string') fail(label + ': id must be a string');
      const p = where(id);
      if (from.indexOf(p) < 0) fail(label + ': ' + id + ' is ' + (p ? 'in ' + p : 'unknown') + ', not in ' + from.join(' or '));
      return z[p].get(id);
    };
    const relocate = (it, to) => { z[it.place].delete(it.id); it.place = to; z[to].set(it.id, it); };
    const sorted = (p) => Array.from(z[p].values()).sort(byId).map(cp);

    const api = {
      add(item) {
        let place = 'beach';
        if (isObj(item) && item.place !== undefined) { place = item.place; if (['beach', 'adrift', 'sunk'].indexOf(place) < 0) fail('add: a new piece starts on the beach, adrift or sunk, not ' + place); }
        const c = clean(item, place, 'add');
        if (where(c.id)) fail('add: duplicate id ' + c.id);
        z[place].set(c.id, c); note('add', c.id);
      },
      pickUp(id) { const it = need(id, ['beach'], 'pickUp'); relocate(it, 'pockets'); note('pickUp', id); return cp(it); },
      use(id) { const it = need(id, ['pockets'], 'use'); relocate(it, 'used'); note('use', id); },
      setAdrift(id) {
        const it = need(id, ['beach'], 'setAdrift');
        if (it.weight >= HEAVY_MIN) fail('setAdrift: ' + id + ' is too heavy to go adrift');
        relocate(it, 'adrift'); note('adrift', id);
      },
      landAdrift(id, x, zz) { const it = need(id, ['adrift'], 'landAdrift'); pos(x, zz, 'landAdrift'); relocate(it, 'beach'); it.x = x; it.z = zz; note('land', id); },
      sink(id) { const it = need(id, ['beach', 'adrift'], 'sink'); relocate(it, 'sunk'); note('sink', id); },
      moveOnBeach(id, x, zz) { const it = need(id, ['beach'], 'moveOnBeach'); pos(x, zz, 'moveOnBeach'); it.x = x; it.z = zz; note('move', id); },
      // refused unless a recovery witness says a suitable tool is fitted; today no tool is suitable
      recover(id, witness) {
        const it = need(id, ['sunk'], 'recover');
        if (!isObj(witness) || witness.fitted !== true || typeof witness.tool !== 'string' || tools.indexOf(witness.tool) < 0) fail('recover: refused, no fitted recovery tool for ' + id);
        relocate(it, 'beach'); note('recover', id);
      },
      where: (id) => where(id),
      item(id) { const p = where(id); return p ? cp(z[p].get(id)) : null; },
      onBeach: () => sorted('beach'), adrift: () => sorted('adrift'), sunk: () => sorted('sunk'), pockets: () => sorted('pockets'), used: () => sorted('used'),
      counts() {
        const c = {}; let t = 0;
        PLACES.forEach((p) => { c[p] = z[p].size; t += z[p].size; });
        c.total = t; return c;
      },
      getMeta: () => cp(meta),
      setMeta(m) { if (!isObj(m)) fail('setMeta: meta must be an object'); meta = cp(m); },
      log: () => logArr.map(cp),
      snapshot() { const s = { version: VERSION }; PLACES.forEach((p) => { s[p] = sorted(p); }); s.meta = cp(meta); s.log = logArr.map(cp); return s; }
    };
    return api;
  }

  function createLedger(opts) {
    const s = { meta: {}, log: [] };
    PLACES.forEach((p) => { s[p] = []; });
    return build(s, opts);
  }
  function restoreLedger(snap, opts) {
    if (!isObj(snap) || snap.version !== VERSION) fail('restore: not a version ' + VERSION + ' snapshot');
    Object.keys(snap).forEach((k) => { if (SNAP_KEYS.indexOf(k) < 0) fail('restore: unknown place or field ' + k); });
    PLACES.forEach((p) => { if (!Array.isArray(snap[p])) fail('restore: ' + p + ' must be a list'); });
    return build(cp(snap), opts);
  }

  const api = { createLedger, restoreLedger, PLACES, KINDS, SOURCES, LOG_TYPES, ITEM_KEYS, HEAVY_MIN, RECOVERY_TOOLS_TODAY };
  if (typeof module !== 'undefined') module.exports = api; else { window.Wrack = window.Wrack || {}; window.Wrack.ledger = api; }
})();
