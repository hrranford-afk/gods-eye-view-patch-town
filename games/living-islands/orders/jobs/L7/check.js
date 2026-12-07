#!/usr/bin/env node
/* L7 TREES checker. Run from games/living-islands:  node orders/jobs/L7/check.js
   DO NOT EDIT. Tests grow/tree_model.js against orders/jobs/L7/README.md with its own forests and a fixed-seed
   random run of game days. Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../lib.js');
const H = L.harness('L7 TREES');
const M = L.load(H, 'grow/tree_model.js', ['create', 'sow', 'plant', 'day', 'clear', 'trees', 'counts', 'audit', 'shape']);
if (!M) H.finish();
const G = require(path.join(L.ROOT, 'grow', 'grow.js'));
const SOILS = G.SURFACES.filter(s => ['gravel', 'rubble', 'bedrock'].indexOf(s) < 0);
const FAC = { topsoil: 1, clay: 0.6, sand: 0.5 };

/* ---------- oracle ---------- */
function oNew(seeds, seed) { return { seeds, seed, stock: seeds, list: [] }; }
function oDo(o, a, x) {
  if (a === 'sow') { if (!Number.isInteger(x) || x < 1 || x > o.stock) return false; for (let i = 0; i < x; i++) { const k = o.list.length + 1; o.list.push({ id: 't' + k, state: 'nursery', age_days: 0, height_m: 0, soil: null, dry_days: 0, shape: M.shape(o.seed * 1000 + k) }); } o.stock -= x; return true; }
  if (a === 'plant') { const t = x && o.list.find(q => q.id === x.id); if (!t || t.state !== 'nursery' || t.age_days < 30 || SOILS.indexOf(x.soil) < 0) return false; t.state = 'ground'; t.soil = x.soil; t.height_m = 0.3; t.dry_days = 0; return true; }
  if (a === 'clear') { const t = o.list.find(q => q.id === x); if (!t || t.state !== 'dead') return false; t.state = 'cleared'; return true; }
  if (a === 'day') {
    const w = (x && x.water) || {};
    if (typeof w !== 'object' || Array.isArray(w)) return false;
    for (const id of Object.keys(w)) { const t = o.list.find(q => q.id === id); if (!t || t.state !== 'ground' || typeof w[id] !== 'number' || !Number.isFinite(w[id]) || w[id] < 0) return false; }
    for (const t of o.list) {
      if (t.state === 'nursery') { t.age_days++; t.height_m = Math.min(0.3, 0.01 * t.age_days); }
      else if (t.state === 'ground') {
        t.age_days++; const v = w[t.id] || 0; let g = 0;
        if (v < 2) t.dry_days++; else { t.dry_days = 0; g = (v <= 10 ? 0.01 : 0.005) * FAC[t.soil]; }
        t.height_m = Math.min(t.height_m + g, t.shape.max_height_m);
        if (t.dry_days >= 7) t.state = 'dead';
      }
    }
    return true;
  }
  return false;
}
function same(f, o, label) {
  const got = M.trees(f);
  if (!Array.isArray(got) || got.length !== o.list.length) return H.check(false, label + ': trees() should list ' + o.list.length + ' trees, lists ' + (got && got.length));
  for (let i = 0; i < got.length; i++) {
    const g = got[i], w = o.list[i];
    for (const k of ['id', 'state', 'age_days', 'soil', 'dry_days']) if (g[k] !== w[k]) return H.check(false, label + ': tree ' + w.id + ' ' + k + ' should be ' + JSON.stringify(w[k]) + ', is ' + JSON.stringify(g[k]));
    if (!L.near(g.height_m, w.height_m, 1e-9)) return H.check(false, label + ': tree ' + w.id + ' height_m should be ' + w.height_m.toFixed(4) + ', is ' + g.height_m);
    if (JSON.stringify(g.shape) !== JSON.stringify(w.shape)) return H.check(false, label + ': tree ' + w.id + ' shape should be shape(seed x 1000 + ' + (i + 1) + ')');
  }
  const c = M.counts(f), n = s => o.list.filter(t => t.state === s).length;
  const want = { seeds_in: o.seeds, stock: o.stock, nursery: n('nursery'), ground: n('ground'), dead: n('dead'), cleared: n('cleared') };
  if (!c || Object.keys(want).some(k => c[k] !== want[k])) return H.check(false, label + ': counts() should be ' + JSON.stringify(want) + ', is ' + JSON.stringify(c));
  const a = M.audit(f); if (!a || a.ok !== true) return H.check(false, label + ': audit() should pass');
  return true;
}
function doIt(f, o, a, x, label) {
  const before = L.snap(f), r = M[a](f, x), want = oDo(o, a, x);
  if (want) { if (!H.check(L.accepted(r), label + ': ' + a + ' ' + JSON.stringify(x) + ' is allowed')) return false; }
  else if (!H.check(L.refused(r) && L.snap(f) === before, label + ': ' + a + ' ' + JSON.stringify(x) + ' must be refused and change nothing')) return false;
  return same(f, o, label);
}
const mk = (seeds, seed) => { const r = M.create({ seeds, seed }); return r && r.ok ? r.forest : null; };

H.part('builds on grow.js', () => {
  const src = fs.readFileSync(path.join(L.ROOT, 'grow', 'tree_model.js'), 'utf8');
  H.check(/require\(\s*['"]\.\/grow(\.js)?['"]\s*\)/.test(src) && /SURFACES/.test(src), 'tree_model.js requires ./grow.js and uses its SURFACES');
  H.check(M.SOIL_FACTOR && Object.keys(M.SOIL_FACTOR).sort().join() === SOILS.slice().sort().join() && SOILS.every(s => M.SOIL_FACTOR[s] === FAC[s]), 'SOIL_FACTOR is topsoil 1, clay 0.6, sand 0.5 (the growing soils of grow.js)');
  H.check(M.SAPLING_DAYS === 30 && M.SAPLING_HEIGHT_M === 0.3 && M.DRY_DAYS_DIE === 7, 'SAPLING_DAYS 30, SAPLING_HEIGHT_M 0.3, DRY_DAYS_DIE 7');
});

H.part('shapes', () => {
  const S = []; let okRange = true, okDet = true, okNb = true;
  for (let n = 1; n <= 200; n++) {
    const s = M.shape(n); S.push(s);
    if (!s || !(s.max_height_m >= 3 && s.max_height_m <= 12) || !(s.crown_radius_m >= 1 && s.crown_radius_m <= 5) || !(s.trunk_lean_deg >= -8 && s.trunk_lean_deg <= 8) || !Number.isInteger(s.branches) || s.branches < 3 || s.branches > 9) okRange = false;
    if (JSON.stringify(M.shape(n)) !== JSON.stringify(s)) okDet = false;
    if (n > 1 && JSON.stringify(S[n - 2]) === JSON.stringify(s)) okNb = false;
  }
  H.check(okRange, 'shape(n): every value inside its range for n = 1..200');
  H.check(okDet, 'shape(n): the same n gives the same shape');
  H.check(okNb, 'shape(n): neighbours are never the same');
  const pairs = new Set(S.map(s => s && (Math.round(s.max_height_m * 10) + '/' + s.branches)));
  H.check(pairs.size >= 150, 'shape(n): at least 150 different (height, branches) pairs over 200 trees (has ' + pairs.size + ')');
  const hs = S.map(s => s ? s.max_height_m : 0), mean = hs.reduce((a, b) => a + b, 0) / hs.length, sd = Math.sqrt(hs.reduce((a, b) => a + (b - mean) * (b - mean), 0) / hs.length);
  H.check(sd >= 1.5, 'shape(n): max height spread (sd) at least 1.5 m (is ' + sd.toFixed(2) + ')');
  const R = L.rng(31); let far = true; for (let i = 0; i < 300; i++) { const n = R.int(201, 1e7); const s = M.shape(n); if (!s || !(s.max_height_m >= 3 && s.max_height_m <= 12) || !Number.isInteger(s.branches) || s.branches < 3 || s.branches > 9) far = false; }
  H.check(far, 'shape(n): stays inside its ranges for big n too (300 fixed-seed random n up to 10 million)');
});

H.part('by hand', () => {
  for (const b of [{ seeds: 0, seed: 1 }, { seeds: 501, seed: 1 }, { seeds: 2.5, seed: 1 }, { seeds: 5, seed: -1 }, { seeds: 5, seed: 1.5 }, null]) { let r; try { r = M.create(b); } catch (e) { r = null; } H.check(L.refused(r), 'create refuses ' + JSON.stringify(b)); }
  const f = mk(10, 7), o = oNew(10, 7), lab = 'by hand';
  same(f, o, 'new forest');
  doIt(f, o, 'sow', 11, lab + ' (more than the stock)'); doIt(f, o, 'sow', 0, lab + ' (zero)'); doIt(f, o, 'sow', 1.5, lab + ' (half a seed)');
  doIt(f, o, 'sow', 4, lab);
  doIt(f, o, 'plant', { id: 't1', soil: 'topsoil' }, lab + ' (too young)');
  for (let d = 0; d < 30; d++) doIt(f, o, 'day', { water: {} }, lab + ' nursery day ' + d);
  doIt(f, o, 'day', { water: { t1: 5 } }, lab + ' (water a nursery tree)');
  for (const soil of ['gravel', 'rubble', 'bedrock', 'mud']) doIt(f, o, 'plant', { id: 't1', soil }, lab + ' (soil ' + soil + ')');
  doIt(f, o, 'plant', { id: 't9', soil: 'topsoil' }, lab + ' (unknown tree)');
  doIt(f, o, 'plant', { id: 't1', soil: 'topsoil' }, lab); doIt(f, o, 'plant', { id: 't2', soil: 'clay' }, lab); doIt(f, o, 'plant', { id: 't3', soil: 'sand' }, lab);
  doIt(f, o, 'plant', { id: 't1', soil: 'topsoil' }, lab + ' (already planted)');
  for (let d = 0; d < 20; d++) doIt(f, o, 'day', { water: { t1: 5, t2: 12, t3: d % 2 ? 1 : 3 } }, lab + ' growing day ' + d);
  doIt(f, o, 'day', { water: { t1: -1 } }, lab + ' (negative water)'); doIt(f, o, 'day', { water: { t1: 'lots' } }, lab + ' (water as text)');
  doIt(f, o, 'clear', 't1', lab + ' (clear a living tree)');
  for (let d = 0; d < 8; d++) doIt(f, o, 'day', { water: { t1: 5, t2: 5 } }, lab + ' t3 is not watered, day ' + d);
  H.check(M.trees(f)[2].state === 'dead', 'by hand: t3 died after 7 dry days and is still listed');
  doIt(f, o, 'day', { water: { t3: 5 } }, lab + ' (water a dead tree)');
  doIt(f, o, 'clear', 't3', lab); doIt(f, o, 'clear', 't3', lab + ' (clear twice)');
  const c = M.counts(f); H.check(c.seeds_in === 10 && c.stock + c.nursery + c.ground + c.dead + c.cleared === 10, 'by hand: seed in = stock + nursery + ground + dead + cleared');
});

H.part('random', () => {
  const R = L.rng(707); let good = true;
  for (let w = 0; w < 30 && good; w++) {
    const seeds = R.int(1, 60), seed = R.int(0, 99999), f = mk(seeds, seed), o = oNew(seeds, seed);
    if (!f) { good = H.check(false, 'random forest ' + w + ' refused'); break; }
    for (let i = 0; i < 300 && good; i++) {
      const a = R.pick(['day', 'day', 'day', 'day', 'sow', 'plant', 'plant', 'clear']);
      let x;
      const ground = o.list.filter(t => t.state === 'ground');
      if (a === 'sow') x = R.pick([1, 2, 3, R.int(1, seeds + 2)]);
      if (a === 'plant') x = { id: o.list.length ? R.pick(o.list).id : 't1', soil: R.pick(G.SURFACES) };
      if (a === 'clear') x = o.list.length ? R.pick(o.list).id : 't1';
      if (a === 'day') { const water = {}; for (const t of ground) if (R() < 0.8) water[t.id] = R.pick([0, 1, 2, 5, 10, 10.5, 30, R.range(0, 15)]); if (R() < 0.05) water[R.pick(o.list.length ? o.list : [{ id: 'zz' }]).id] = R.pick([-2, 3]); x = { water }; }
      const before = L.snap(f), r = M[a](f, x), want = oDo(o, a, x);
      if (want !== L.accepted(r) || (!want && (!L.refused(r) || L.snap(f) !== before))) { good = H.check(false, 'random forest ' + w + ' move ' + i + ': ' + a + ' ' + JSON.stringify(x) + (want ? ' should be allowed' : ' should be refused and change nothing')); break; }
      if (!same(f, o, 'random forest ' + w + ' move ' + i)) { good = false; break; }
      if (i % 60 === 0 && !same(JSON.parse(JSON.stringify(f)), o, 'random forest ' + w + ' JSON copy')) { good = false; break; }
    }
  }
  if (good) H.check(true, '30 fixed-seed random forests x 300 moves: growth, death and counts follow the rules');
});

H.part('audit', () => {
  const f = mk(5, 3); M.sow(f, 2);
  const t = JSON.parse(JSON.stringify(f));
  /* a tree copied: the list where tree t1 lives gets a second copy of it */
  const dup = (obj, d) => { if (d > 6 || !obj || typeof obj !== 'object') return false;
    if (Array.isArray(obj)) { const i = obj.findIndex(q => q && q.id === 't1'); if (i >= 0) { obj.push(JSON.parse(JSON.stringify(obj[i]))); return true; } }
    for (const k of Object.keys(obj)) { if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k]) && obj[k].id === 't1' && k === 't1') { obj.t1_copy = JSON.parse(JSON.stringify(obj[k])); obj.t1_copy.id = 't1'; return true; } if (dup(obj[k], d + 1)) return true; }
    return false; };
  H.check(dup(t, 0) && M.audit(t).ok === false, 'audit() catches a tree counted twice (a copy of t1 added)');
});

H.part('own tests', () => L.ownTests(H, 'grow/tests/test_trees.js', 'grow/tree_model.js', 40));
H.finish();
