#!/usr/bin/env node
/* L3 SOIL checker. Run from games/living-islands:  node orders/jobs/L3/check.js
   DO NOT EDIT. Tests garden/soil_tools.js through its API against the rules in orders/jobs/L3/README.md,
   with its own beds and a fixed-seed random walk. Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const L = require('../lib.js');
const H = L.harness('L3 SOIL');
const M = L.load(H, 'garden/soil_tools.js', ['createBed', 'hold', 'putDown', 'hoe', 'rake', 'held', 'cells', 'passes', 'level', 'ready', 'total', 'audit']);
if (!M) H.finish();
const MM_PER_KG = 1000 / (1300 * 0.25);

/* ---------- the oracle ---------- */
function oNew(rows) { return { rows: rows.map(r => r.map(c => ({ kg: c.kg, clods: c.clods }))), held: null, hoe: rows.map(() => 0), rake: rows.map(() => 0) }; }
const rowOk = (o, r) => Number.isInteger(r) && r >= 0 && r < o.rows.length;
function oDo(o, a, x) {
  if (a === 'hold') { if (o.held || (x !== 'hoe' && x !== 'rake')) return false; o.held = x; return true; }
  if (a === 'putDown') { if (!o.held) return false; o.held = null; return true; }
  if (!rowOk(o, x)) return false;
  const row = o.rows[x];
  if (a === 'hoe') { if (o.held !== 'hoe') return false; for (const c of row) c.clods = Math.floor(c.clods / 2); o.hoe[x]++; return true; }
  if (a === 'rake') {
    if (o.held !== 'rake' || o.hoe[x] < 1 || row.some(c => c.clods > 2)) return false;
    const mean = row.reduce((t, c) => t + c.kg, 0) / row.length;
    for (const c of row) { c.kg = c.kg + (mean - c.kg) / 2; c.clods = Math.max(0, c.clods - 1); }
    o.rake[x]++; return true;
  }
  return false;
}
const spread = row => Math.max(...row.map(c => c.kg)) - Math.min(...row.map(c => c.kg));
const oReady = (o, r) => o.hoe[r] >= 1 && o.rake[r] >= 1 && o.rows[r].every(c => c.clods <= 1) && spread(o.rows[r]) * MM_PER_KG <= 5;
const oTotal = o => o.rows.reduce((t, r) => t + r.reduce((u, c) => u + c.kg, 0), 0);

function compare(bed, o, label) {
  for (let r = 0; r < o.rows.length; r++) {
    const got = M.cells(bed, r);
    if (!Array.isArray(got) || got.length !== o.rows[r].length) return H.check(false, label + ': cells(row ' + r + ') has the wrong length');
    for (let i = 0; i < got.length; i++) {
      const w = o.rows[r][i];
      if (!L.near(got[i].kg, w.kg, 1e-9 * Math.max(1, w.kg)) || got[i].clods !== w.clods) return H.check(false, label + ': row ' + r + ' cell ' + i + ' is ' + JSON.stringify(got[i]) + ', should be ' + JSON.stringify(w));
    }
    const lv = M.level(bed, r), sp = spread(o.rows[r]);
    if (!lv || !L.near(lv.spread_kg, sp, 1e-9 * Math.max(1, sp)) || !L.near(lv.spread_mm, sp * MM_PER_KG, 1e-8 * Math.max(1, sp * MM_PER_KG))) return H.check(false, label + ': level(row ' + r + ') is wrong: ' + JSON.stringify(lv));
    if (M.ready(bed, r) !== oReady(o, r)) return H.check(false, label + ': ready(row ' + r + ') should be ' + oReady(o, r));
  }
  const p = M.passes(bed);
  if (!p || JSON.stringify(p.hoe) !== JSON.stringify(o.hoe) || JSON.stringify(p.rake) !== JSON.stringify(o.rake)) return H.check(false, label + ': passes() should be ' + JSON.stringify({ hoe: o.hoe, rake: o.rake }) + ', is ' + JSON.stringify(p));
  if (M.held(bed) !== o.held) return H.check(false, label + ': held() should be ' + o.held);
  const t = oTotal(o);
  if (!L.near(M.total(bed), t, 1e-9 * t)) return H.check(false, label + ': total() should be ' + t + ' (soil was made or lost)');
  const a = M.audit(bed); if (!a || a.ok !== true) return H.check(false, label + ': audit() should pass: ' + JSON.stringify(a));
  return true;
}
function doIt(bed, o, a, x, label) {
  const before = L.snap(bed);
  const fn = { hold: M.hold, putDown: M.putDown, hoe: M.hoe, rake: M.rake }[a];
  const r = a === 'putDown' ? fn(bed) : fn(bed, x);
  const want = oDo(o, a, x);
  if (want) { if (!H.check(L.accepted(r), label + ': ' + a + '(' + JSON.stringify(x) + ') is allowed')) return false; }
  else if (!H.check(L.refused(r) && L.snap(bed) === before, label + ': ' + a + '(' + JSON.stringify(x) + ') must be refused and change nothing')) return false;
  return compare(bed, o, label + ' after ' + a);
}
function mk(rows) { const r = M.createBed({ rows }); return r && r.ok ? r.bed : null; }

/* ---------- 1. create ---------- */
H.part('create', () => {
  H.check(M.CELL_AREA_m2 === 0.25 && M.DENSITY_kg_m3 === 1300 && M.READY_SPREAD_mm === 5, 'numbers: CELL_AREA_m2 0.25, DENSITY_kg_m3 1300, READY_SPREAD_mm 5');
  const rows = [[{ kg: 100, clods: 8 }, { kg: 104, clods: 5 }, { kg: 96, clods: 0 }], [{ kg: 90, clods: 3 }, { kg: 110, clods: 20 }]];
  const bed = mk(rows);
  H.check(!!bed, 'createBed with good rows gives { ok: true, bed }');
  if (bed) { compare(bed, oNew(rows), 'new bed'); rows[0][0].kg = 999; H.check(M.cells(bed, 0)[0].kg === 100, 'changing the input later does not change the bed'); }
  const bads = [[], [[{ kg: 1, clods: 0 }]], [[{ kg: 0, clods: 0 }, { kg: 1, clods: 0 }]], [[{ kg: -1, clods: 0 }, { kg: 1, clods: 0 }]], [[{ kg: 1001, clods: 0 }, { kg: 1, clods: 0 }]],
    [[{ kg: 5, clods: 1.5 }, { kg: 1, clods: 0 }]], [[{ kg: 5, clods: 21 }, { kg: 1, clods: 0 }]], [[{ kg: 5, clods: -1 }, { kg: 1, clods: 0 }]], [[{ kg: NaN, clods: 0 }, { kg: 1, clods: 0 }]],
    Array(11).fill([{ kg: 5, clods: 0 }, { kg: 5, clods: 0 }]), [Array(21).fill({ kg: 5, clods: 0 })], [[{ kg: '5', clods: 0 }, { kg: 1, clods: 0 }]], null];
  bads.forEach((b, i) => { let r; try { r = M.createBed({ rows: b }); } catch (e) { r = null; } H.check(L.refused(r), 'createBed refuses bad bed #' + i); });
});

/* ---------- 2. the proper order, by hand ---------- */
H.part('by hand', () => {
  const rows = [[{ kg: 100, clods: 9 }, { kg: 112, clods: 4 }, { kg: 88, clods: 6 }, { kg: 100, clods: 0 }]];
  const bed = mk(rows), o = oNew(rows), lab = 'by hand';
  doIt(bed, o, 'hoe', 0, lab + ' (no tool)');
  doIt(bed, o, 'rake', 0, lab + ' (no tool)');
  doIt(bed, o, 'putDown', null, lab + ' (nothing held)');
  doIt(bed, o, 'hold', 'spade', lab + ' (unknown tool)');
  doIt(bed, o, 'hold', 'rake', lab);
  doIt(bed, o, 'rake', 0, lab + ' (rake before any hoe)');
  doIt(bed, o, 'hold', 'hoe', lab + ' (already holding the rake)');
  doIt(bed, o, 'hoe', 0, lab + ' (hoe while holding the rake)');
  doIt(bed, o, 'putDown', null, lab);
  doIt(bed, o, 'hold', 'hoe', lab);
  for (const bad of [-1, 1, 1.5, '0', null]) doIt(bed, o, 'hoe', bad, lab + ' (bad row)');
  doIt(bed, o, 'hoe', 0, lab + ' first hoe');
  doIt(bed, o, 'putDown', null, lab); doIt(bed, o, 'hold', 'rake', lab);
  doIt(bed, o, 'rake', 0, lab + ' (a clod of 4 left: hoe again first)');
  doIt(bed, o, 'putDown', null, lab); doIt(bed, o, 'hold', 'hoe', lab); doIt(bed, o, 'hoe', 0, lab + ' second hoe');
  doIt(bed, o, 'putDown', null, lab); doIt(bed, o, 'hold', 'rake', lab);
  for (let k = 0; k < 6; k++) doIt(bed, o, 'rake', 0, lab + ' rake ' + (k + 1));
  H.check(M.ready(bed, 0) === true, 'by hand: after 2 hoes and 6 rakes the row is ready');
  /* a row with small clods still needs the hoe first */
  const rows2 = [[{ kg: 100, clods: 1 }, { kg: 130, clods: 0 }, { kg: 70, clods: 2 }], [{ kg: 50, clods: 0 }, { kg: 50, clods: 0 }]];
  const b2 = mk(rows2), o2 = oNew(rows2);
  doIt(b2, o2, 'hold', 'rake', 'small clods'); doIt(b2, o2, 'rake', 0, 'small clods (rake before any hoe)'); doIt(b2, o2, 'rake', 1, 'flat row (rake before any hoe)');
  H.check(M.ready(b2, 1) === false, 'a flat row with no clods is still not ready without a hoe and a rake pass');
  doIt(b2, o2, 'putDown', null, 'small clods'); doIt(b2, o2, 'hold', 'hoe', 'small clods'); doIt(b2, o2, 'hoe', 0, 'small clods');
  doIt(b2, o2, 'putDown', null, 'small clods'); doIt(b2, o2, 'hold', 'rake', 'small clods'); doIt(b2, o2, 'rake', 0, 'small clods'); doIt(b2, o2, 'rake', 1, 'small clods (row 1 not hoed)');
});

/* ---------- 3. fixed-seed random walks ---------- */
H.part('random', () => {
  const R = L.rng(73311);
  let good = true;
  for (let w = 0; w < 120 && good; w++) {
    const nr = R.int(1, 4), rows = [];
    for (let r = 0; r < nr; r++) { const nc = R.int(2, 12), row = []; for (let i = 0; i < nc; i++) row.push({ kg: Math.round(R.range(60, 140) * 1000) / 1000, clods: R.int(0, 20) }); rows.push(row); }
    const bed = mk(rows); if (!bed) { good = H.check(false, 'random bed ' + w + ' was refused by createBed'); break; }
    const o = oNew(rows);
    for (let i = 0; i < 60 && good; i++) {
      const a = R.pick(['hold', 'putDown', 'hoe', 'rake', 'rake', 'hoe']);
      const x = a === 'hold' ? R.pick(['hoe', 'rake', 'hoe', 'rake', 'fork']) : R() < 0.9 ? R.int(0, nr - 1) : R.pick([nr, -1, 0.5]);
      const before = L.snap(bed);
      const fn = { hold: M.hold, putDown: M.putDown, hoe: M.hoe, rake: M.rake }[a];
      const r = a === 'putDown' ? fn(bed) : fn(bed, x), want = oDo(o, a, x);
      if (want !== L.accepted(r) || (!want && (!L.refused(r) || L.snap(bed) !== before))) { good = H.check(false, 'random bed ' + w + ' move ' + i + ': ' + a + '(' + JSON.stringify(x) + ') ' + (want ? 'should be allowed' : 'should be refused and change nothing')); break; }
      if (!compare(bed, o, 'random bed ' + w + ' move ' + i)) { good = false; break; }
      if (i % 10 === 0 && !compare(JSON.parse(JSON.stringify(bed)), o, 'random bed ' + w + ' JSON copy')) { good = false; break; }
    }
  }
  if (good) H.check(true, '120 fixed-seed random beds x 60 moves follow the rules, soil total never changes');
});

/* ---------- 4. audit catches soil made or lost ---------- */
H.part('audit', () => {
  const rows = [[{ kg: 100, clods: 0 }, { kg: 120, clods: 0 }]];
  const bed = mk(rows);
  const findKg = (obj, depth) => { /* change the first 120 kg found anywhere in the bed: soil made from nothing */
    if (depth > 6 || !obj || typeof obj !== 'object') return false;
    for (const k of Object.keys(obj)) { if (obj[k] === 120) { obj[k] = 125; return true; } if (findKg(obj[k], depth + 1)) return true; }
    return false; };
  const t = JSON.parse(JSON.stringify(bed));
  const changed = findKg(t, 0);
  H.check(changed && M.audit(t).ok === false, 'audit() catches 5 kg of soil that came from nowhere');
});

H.part('own tests', () => L.ownTests(H, 'garden/tests/test_soil_tools.js', 'garden/soil_tools.js', 40));
H.finish();
