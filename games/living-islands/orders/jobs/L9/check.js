#!/usr/bin/env node
/* L9 GLASS checker. Run from games/living-islands:  node orders/jobs/L9/check.js
   DO NOT EDIT. Tests glass/sort_model.js through its API against orders/jobs/L9/README.md with its own yards
   and a fixed-seed random run. Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const L = require('../lib.js');
const H = L.harness('L9 GLASS');
const M = L.load(H, 'glass/sort_model.js', ['create', 'sort', 'crush', 'lay', 'heap', 'bins', 'crushed', 'cullet', 'fines', 'panels', 'mass', 'audit']);
if (!M) H.finish();
const COL = ['clear', 'green', 'brown', 'blue'], NEED = { clear: 6, green: 4, brown: 4, blue: 1 };

/* ---------- oracle ---------- */
function oNew(bs) { const o = { start: 0, heap: bs.map(b => b.id), by: {}, bins: { clear: [], green: [], brown: [], blue: [] }, crushed: [], cullet: { clear: 0, green: 0, brown: 0, blue: 0 }, fines: 0, panels: [] };
  for (const b of bs) { o.by[b.id] = b; o.start += b.mass_kg; } return o; }
function oDo(o, a, x) {
  if (a === 'sort') { const i = o.heap.indexOf(x); if (typeof x !== 'string' || i < 0) return false; o.heap.splice(i, 1); o.bins[o.by[x].colour].push(x); return true; }
  if (a === 'crush') { if (!COL.includes(x) || !o.bins[x].length) return false; for (const id of o.bins[x]) { const m = o.by[id].mass_kg; o.cullet[x] += 0.97 * m; o.fines += 0.03 * m; o.crushed.push(id); } o.bins[x] = []; return true; }
  if (a === 'lay') { if (typeof x !== 'string' || !x || o.panels.includes(x)) return false; if (COL.some(c => o.cullet[c] < NEED[c])) return false; for (const c of COL) o.cullet[c] -= NEED[c]; o.panels.push(x); return true; }
  return false;
}
const sumIds = (o, ids) => ids.reduce((t, id) => t + o.by[id].mass_kg, 0);
function same(y, o, label) {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!eq(M.heap(y), o.heap)) return H.check(false, label + ': heap() should be ' + JSON.stringify(o.heap));
  const b = M.bins(y); if (!b || !COL.every(c => eq(b[c], o.bins[c]))) return H.check(false, label + ': bins() should be ' + JSON.stringify(o.bins) + ', is ' + JSON.stringify(b));
  if (!eq(M.crushed(y), o.crushed)) return H.check(false, label + ': crushed() should be ' + JSON.stringify(o.crushed));
  const c = M.cullet(y); if (!c || !COL.every(k => L.near(c[k], o.cullet[k], 1e-9 * Math.max(1, o.start)))) return H.check(false, label + ': cullet() should be ' + JSON.stringify(o.cullet) + ', is ' + JSON.stringify(c));
  if (!L.near(M.fines(y), o.fines, 1e-9 * Math.max(1, o.start))) return H.check(false, label + ': fines() should be ' + o.fines);
  if (!eq(M.panels(y), o.panels)) return H.check(false, label + ': panels() should be ' + JSON.stringify(o.panels));
  const m = M.mass(y), want = { heap: sumIds(o, o.heap), bins: COL.reduce((t, k) => t + sumIds(o, o.bins[k]), 0), cullet: COL.reduce((t, k) => t + o.cullet[k], 0), fines: o.fines, laid: 15 * o.panels.length };
  want.total = want.heap + want.bins + want.cullet + want.fines + want.laid;
  for (const k of Object.keys(want)) if (!m || !L.near(m[k], want[k], 1e-9 * Math.max(1, o.start))) return H.check(false, label + ': mass().' + k + ' should be ' + want[k] + ', is ' + (m && m[k]));
  if (!L.near(want.total, o.start, 1e-9 * o.start)) return H.check(false, 'checker self-test: total mass drifted');
  const au = M.audit(y); if (!au || au.ok !== true) return H.check(false, label + ': audit() should pass: ' + JSON.stringify(au));
  return true;
}
function doIt(y, o, a, x, label) {
  const before = L.snap(y), r = M[a](y, x), want = oDo(o, a, x);
  if (want) { if (!H.check(L.accepted(r), label + ': ' + a + '(' + JSON.stringify(x) + ') is allowed')) return false; }
  else if (!H.check(L.refused(r) && L.snap(y) === before, label + ': ' + a + '(' + JSON.stringify(x) + ') must be refused and change nothing')) return false;
  return same(y, o, label + ' after ' + a + '(' + JSON.stringify(x) + ')');
}
const mk = bs => { const r = M.create({ bottles: bs }); return r && r.ok ? r.yard : null; };

H.part('numbers and create', () => {
  H.check(Array.isArray(M.COLOURS) && M.COLOURS.join() === COL.join(), 'COLOURS clear, green, brown, blue');
  H.check(M.PANEL_KG && COL.every(c => M.PANEL_KG[c] === NEED[c]), 'PANEL_KG clear 6, green 4, brown 4, blue 1');
  H.check(M.CULLET_SHARE === 0.97, 'CULLET_SHARE 0.97');
  const bs = [{ id: 'b1', colour: 'green', mass_kg: 0.5 }, { id: 'b2', colour: 'clear', mass_kg: 0.4 }];
  const y = mk(bs); H.check(!!y, 'create with good bottles'); if (y) { same(y, oNew(bs), 'new yard'); bs[0].mass_kg = 1.9; H.check(M.mass(y).heap === 0.9, 'changing the input later does not change the yard'); }
  const bad = [[{ id: 'a', colour: 'red', mass_kg: 0.5 }], [{ id: '', colour: 'clear', mass_kg: 0.5 }], [{ id: 'a', colour: 'clear', mass_kg: 0 }], [{ id: 'a', colour: 'clear', mass_kg: 2.5 }],
    [{ id: 'a', colour: 'clear', mass_kg: 0.5 }, { id: 'a', colour: 'green', mass_kg: 0.5 }], [{ id: 'a', colour: 'clear', mass_kg: NaN }], [{ id: 7, colour: 'clear', mass_kg: 0.5 }], null];
  bad.forEach((b, i) => { let r; try { r = M.create({ bottles: b }); } catch (e) { r = null; } H.check(L.refused(r), 'create refuses bad bottles #' + i); });
});

H.part('one panel by hand', () => {
  const bs = []; let k = 0;
  for (const [c, n, m] of [['clear', 13, 0.5], ['green', 9, 0.5], ['brown', 9, 0.5], ['blue', 3, 0.4]]) for (let i = 0; i < n; i++) bs.push({ id: 'g' + (k++), colour: c, mass_kg: m });
  const y = mk(bs), o = oNew(bs), lab = 'by hand';
  doIt(y, o, 'crush', 'clear', lab + ' (empty bin)');
  doIt(y, o, 'lay', 'p1', lab + ' (no cullet yet)');
  doIt(y, o, 'sort', 'nope', lab + ' (unknown bottle)');
  for (const b of bs) doIt(y, o, 'sort', b.id, lab);
  doIt(y, o, 'sort', 'g0', lab + ' (already sorted)');
  doIt(y, o, 'crush', 'red', lab + ' (unknown colour)');
  for (const c of ['clear', 'green', 'brown']) doIt(y, o, 'crush', c, lab);
  doIt(y, o, 'lay', 'p1', lab + ' (blue is short)');
  doIt(y, o, 'crush', 'blue', lab);
  doIt(y, o, 'lay', '', lab + ' (empty panel id)');
  doIt(y, o, 'lay', 'p1', lab);
  doIt(y, o, 'lay', 'p1', lab + ' (panel id used)');
  doIt(y, o, 'lay', 'p2', lab + ' (not enough for a second panel)');
  H.check(M.panels(y).length === 1 && L.near(M.mass(y).laid, 15), 'by hand: one panel laid, 15 kg');
});

H.part('random', () => {
  const R = L.rng(9090);
  let good = true;
  for (let w = 0; w < 80 && good; w++) {
    const n = R.int(5, 120), bs = [];
    for (let i = 0; i < n; i++) bs.push({ id: 'w' + w + '_' + i, colour: R.pick(['clear', 'clear', 'green', 'brown', 'blue']), mass_kg: Math.round(R.range(0.15, 1.2) * 1000) / 1000 });
    const y = mk(bs); if (!y) { good = H.check(false, 'random yard ' + w + ' refused by create'); break; }
    const o = oNew(bs);
    for (let i = 0; i < 200 && good; i++) {
      const a = R.pick(['sort', 'sort', 'sort', 'crush', 'lay']);
      const x = a === 'sort' ? (R() < 0.9 && o.heap.length ? R.pick(o.heap) : R.pick(bs).id) : a === 'crush' ? R.pick(COL.concat(['red'])) : R.pick(['p' + i, 'p' + i, 'p0', '']);
      const before = L.snap(y), r = M[a](y, x), want = oDo(o, a, x);
      if (want !== L.accepted(r) || (!want && (!L.refused(r) || L.snap(y) !== before))) { good = H.check(false, 'random yard ' + w + ' move ' + i + ': ' + a + '(' + JSON.stringify(x) + ') ' + (want ? 'should be allowed' : 'should be refused and change nothing')); break; }
      if (!same(y, o, 'random yard ' + w + ' move ' + i)) { good = false; break; }
      if (i % 25 === 0 && !same(JSON.parse(JSON.stringify(y)), o, 'random yard ' + w + ' JSON copy')) { good = false; break; }
    }
  }
  if (good) H.check(true, '80 fixed-seed random yards x 200 moves: every gram counted, panels only with enough of every colour');
});

H.part('audit', () => {
  const bs = [{ id: 'q1', colour: 'blue', mass_kg: 0.75 }, { id: 'q2', colour: 'green', mass_kg: 0.5 }];
  const y = mk(bs); M.sort(y, 'q1');
  /* a bottle copied: the id now appears twice */
  const t = JSON.parse(JSON.stringify(y));
  const dup = (obj, d) => { if (d > 6 || !obj || typeof obj !== 'object') return false; for (const k of Object.keys(obj)) { if (Array.isArray(obj[k]) && obj[k].includes('q2')) { obj[k].push('q1'); return true; } if (dup(obj[k], d + 1)) return true; } return false; };
  H.check(dup(t, 0) && M.audit(t).ok === false, 'audit() catches a bottle counted in two places');
  const u = JSON.parse(JSON.stringify(y));
  const bump = (obj, d) => { if (d > 6 || !obj || typeof obj !== 'object') return false; for (const k of Object.keys(obj)) { if (obj[k] === 0.5) { obj[k] = 0.9; return true; } if (bump(obj[k], d + 1)) return true; } return false; };
  H.check(bump(u, 0) && M.audit(u).ok === false, 'audit() catches glass that grew (0.5 kg became 0.9 kg)');
});

H.part('own tests', () => L.ownTests(H, 'glass/tests/test_glass.js', 'glass/sort_model.js', 40));
H.finish();
