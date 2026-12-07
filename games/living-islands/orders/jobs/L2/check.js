#!/usr/bin/env node
/* L2 STORE checker. Run from games/living-islands:  node orders/jobs/L2/check.js
   DO NOT EDIT. Works out the whole build from atlas/blueprints/B_Stone_Store.json by the rules in
   orders/jobs/L2/README.md and compares store/store_model.js with it after every step, including every refusal,
   early support removal, and a fixed-seed random walk. Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../lib.js');
const H = L.harness('L2 STORE');
const M = L.load(H, 'store/store_model.js', ['create', 'step', 'installed', 'staged', 'stock', 'offcuts', 'done', 'audit', 'blueprint', 'dirt', 'supports', 'carries', 'remove']);
if (!M) H.finish();
const BP = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'atlas', 'blueprints', 'B_Stone_Store.json'), 'utf8'));
const byId = new Map(BP.pieces.map(p => [p.id, p]));
const D = 1600;

/* ---------- the plan, worked out here from the file ---------- */
const plan = new Map(); { const done = new Set();
  for (const st of BP.steps) { const ins = []; for (const w of st.action.split(/[^A-Za-z0-9_]+/)) if (byId.has(w) && !done.has(w) && !ins.includes(w)) ins.push(w); ins.forEach(x => done.add(x)); plan.set(st.n, ins); } }
const LAST = BP.steps.length;
const cutIds = BP.cutting.flatMap(r => r.ordered_crosscuts.map(c => c.piece));
const OFF = BP.cutting.filter(r => r.offcut_LWT).map(r => ({ stock: r.stock_id, length: r.offcut_LWT[0], width: r.offcut_LWT[1], thickness: r.offcut_LWT[2] }));
const hole = p => (p.LWT_m[0] + 0.1) * (p.LWT_m[1] + 0.1) * p.LWT_m[2];
const footings = BP.pieces.filter(p => p.kind === 'precast footing');
function oNew() { return { next: 1, stock: BP.pieces.map(p => p.id), staged: [], installed: [], offcuts: [], dirt: { dug_kg: 0, backfilled_kg: 0, spoil_kg: 0, loose_kg: 0 }, sup: new Set(), jig: false }; }
function oStep(o, n) {
  if (!Number.isInteger(n) || n !== o.next || n > LAST) return false;
  if (n === 1) { const kg = footings.reduce((t, p) => t + hole(p) * D, 0); o.dirt.dug_kg += kg; o.dirt.loose_kg += kg; o.sup.add('gantry'); }
  if (n === 2) { for (const id of cutIds) { o.stock.splice(o.stock.indexOf(id), 1); o.staged.push(id); } o.offcuts = OFF.map(x => Object.assign({}, x)); }
  for (const id of plan.get(n)) {
    const from = o.staged.includes(id) ? o.staged : o.stock; from.splice(from.indexOf(id), 1); o.installed.push(id);
    const p = byId.get(id);
    if (p.kind === 'precast footing') { const back = (hole(p) - p.LWT_m[0] * p.LWT_m[1] * p.LWT_m[2]) * D, all = hole(p) * D; o.dirt.loose_kg -= all; o.dirt.backfilled_kg += back; o.dirt.spoil_kg += all - back; }
    if (/relieved post/.test(p.kind)) o.sup.add('guys_' + id);
    if (p.kind === 'bin internal cleat' && !o.jig) { o.jig = true; o.sup.add('bin_jig'); }
  }
  if (n === 36) for (const x of [...o.sup]) if (x === 'gantry' || x.startsWith('guys_')) o.sup.delete(x);
  if (n === 50) o.sup.delete('bin_jig');
  o.next = n + 1; return true;
}
const oCarries = o => o.next > 35;
function oRemove(o, x) {
  if (!o.sup.has(x)) return false;
  if ((x === 'gantry' || String(x).startsWith('guys_')) && !oCarries(o)) return false;
  if (x === 'bin_jig' && o.next <= 49) return false;
  o.sup.delete(x); return true;
}
function same(s, o, label) {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!eq(M.installed(s), o.installed)) return H.check(false, label + ': installed() should be ' + o.installed.length + ' pieces ending ' + o.installed.slice(-3).join(',') + ' (got ' + (M.installed(s) || []).length + ' ending ' + (M.installed(s) || []).slice(-3).join(',') + ')');
  if (!eq((M.staged(s) || []).slice().sort(), o.staged.slice().sort())) return H.check(false, label + ': staged() should be ' + JSON.stringify(o.staged));
  if (!eq((M.stock(s) || []).slice().sort(), o.stock.slice().sort())) return H.check(false, label + ': stock() should hold ' + o.stock.length + ' pieces, holds ' + (M.stock(s) || []).length);
  const oc = (M.offcuts(s) || []).map(x => x.stock + ':' + (+x.length).toFixed(4) + ':' + (+x.width).toFixed(4) + ':' + (+x.thickness).toFixed(4)).sort().join();
  if (oc !== o.offcuts.map(x => x.stock + ':' + x.length.toFixed(4) + ':' + x.width.toFixed(4) + ':' + x.thickness.toFixed(4)).sort().join()) return H.check(false, label + ': offcuts() wrong: ' + JSON.stringify(M.offcuts(s)));
  const d = M.dirt(s); for (const k of Object.keys(o.dirt)) if (!d || !L.near(d[k], o.dirt[k], 1e-6)) return H.check(false, label + ': dirt().' + k + ' should be ' + o.dirt[k].toFixed(3) + ', is ' + (d && d[k]));
  if (!eq((M.supports(s) || []).slice().sort(), [...o.sup].sort())) return H.check(false, label + ': supports() should be ' + JSON.stringify([...o.sup].sort()) + ', is ' + JSON.stringify(M.supports(s)));
  if (M.carries(s) !== oCarries(o)) return H.check(false, label + ': carries() should be ' + oCarries(o));
  if (M.done(s) !== (o.next === LAST + 1)) return H.check(false, label + ': done() should be ' + (o.next === LAST + 1));
  const a = M.audit(s); if (!a || a.ok !== true) return H.check(false, label + ': audit() should pass: ' + JSON.stringify(a));
  return true;
}
function tryStep(s, o, n, label) {
  const before = L.snap(s), r = M.step(s, n), want = oStep(o, n);
  if (want) { if (!H.check(L.accepted(r), label + ': step ' + JSON.stringify(n) + ' is accepted')) return false; }
  else if (!H.check(L.refused(r) && L.snap(s) === before, label + ': step ' + JSON.stringify(n) + ' must be refused and change nothing')) return false;
  return same(s, o, label + ' (after step ' + JSON.stringify(n) + ')');
}
function tryRemove(s, o, x, label) {
  const before = L.snap(s), r = M.remove(s, x), want = oRemove(o, x);
  if (want) { if (!H.check(L.accepted(r), label + ': remove ' + x + ' is allowed now')) return false; }
  else if (!H.check(L.refused(r) && L.snap(s) === before, label + ': remove ' + x + ' must be refused and change nothing')) return false;
  return same(s, o, label + ' (after remove ' + x + ')');
}

H.part('reads the blueprint', () => {
  const src = fs.readFileSync(path.join(L.ROOT, 'store', 'store_model.js'), 'utf8');
  H.check(/readFileSync/.test(src) && /B_Stone_Store\.json/.test(src), 'store_model.js reads atlas/blueprints/B_Stone_Store.json with readFileSync');
  H.check(!/\b(?:76\.8|28\.8|51\.2|0\.543|1\.197)\b/.test(src), 'store_model.js does not copy numbers from the blueprint (76.8, 28.8, 51.2, 0.543, 1.197)');
  H.check(M.DIRT_KG_M3 === 1600, 'DIRT_KG_M3 is 1600');
  const b = M.blueprint(); H.check(b && b.name === BP.name && b.pieces.length === 129, 'blueprint() is the parsed file (129 pieces)');
  H.check([...plan.values()].reduce((t, l) => t + l.length, 0) === 129 && footings.length === 4, 'checker self-test: the steps install all 129 pieces, 4 footings');
});

H.part('the full build', () => {
  const s = M.create(), o = oNew();
  if (!same(s, o, 'create')) return;
  H.check(M.dirt(s).dug_kg === 0 && M.supports(s).length === 0 && M.installed(s).length === 0, 'create(): bare ground, nothing dug, nothing up, nothing installed');
  const names = ['gantry', 'guys_postFL', 'guys_postRR', 'bin_jig', 'scaffold', 'roof'];
  for (let n = 1; n <= LAST; n++) {
    for (const k of [n + 1, n - 1, 0, LAST + 1, n + 0.5, String(n), null]) if (k !== n) tryStep(s, o, k, 'full build at step ' + n);
    for (const x of names) { const t = JSON.parse(JSON.stringify(s)), u = JSON.parse(JSON.stringify(o, (k, v) => v instanceof Set ? [...v] : v)); u.sup = new Set(u.sup); tryRemove(t, u, x, 'early removal before step ' + n); }
    if (!tryStep(s, o, n, 'full build')) return;
  }
  H.check(M.done(s) && M.installed(s).length === 129 && M.staged(s).length === 0 && M.supports(s).length === 0, 'the store is finished: 129 installed, nothing waiting, every support down');
  const d = M.dirt(s); H.check(L.near(d.dug_kg, 320, 1e-6) && L.near(d.backfilled_kg, 115.2, 1e-6) && L.near(d.spoil_kg, 204.8, 1e-6) && L.near(d.loose_kg, 0, 1e-6), 'dirt at the end: 320 dug = 115.2 back + 204.8 spoil + 0 loose');
  H.check(M.step(s, 1).ok === false, 'a finished store refuses step 1');
});

H.part('random', () => {
  const R = L.rng(2929); let good = true;
  const names = ['gantry', 'guys_postFL', 'guys_postFR', 'guys_postRL', 'guys_postRR', 'bin_jig', 'jig', ''];
  for (let w = 0; w < 25 && good; w++) {
    const s = M.create(), o = oNew();
    for (let i = 0; i < 160 && good; i++) {
      const r = R();
      if (r < 0.6) { const n = R() < 0.8 ? o.next : R.int(-1, 52); if (!tryStep(s, o, n, 'random walk ' + w + ' move ' + i)) good = false; }
      else if (!tryRemove(s, o, R.pick(names), 'random walk ' + w + ' move ' + i)) good = false;
      if (good && i % 40 === 0) { const c = JSON.parse(JSON.stringify(s)); if (!same(c, o, 'random walk ' + w + ' JSON copy')) good = false; }
    }
  }
  if (good) H.check(true, '25 fixed-seed random walks: steps and early support removals follow the rules');
});

H.part('audit', () => {
  const s = M.create(); for (let n = 1; n <= 20; n++) M.step(s, n);
  const t1 = JSON.parse(JSON.stringify(s)); const dupe = (obj, d) => { if (d > 6 || !obj || typeof obj !== 'object') return false; if (Array.isArray(obj) && obj.includes('postFL')) { obj.push('F1'); return true; } for (const k of Object.keys(obj)) if (dupe(obj[k], d + 1)) return true; return false; };
  H.check(dupe(t1, 0) && M.audit(t1).ok === false, 'audit() catches a screw counted twice');
  const t2 = JSON.parse(JSON.stringify(s)); const drop = (obj, d) => { if (d > 6 || !obj || typeof obj !== 'object') return false; if (Array.isArray(obj) && obj.includes('roof')) { obj.splice(obj.indexOf('roof'), 1); return true; } for (const k of Object.keys(obj)) if (drop(obj[k], d + 1)) return true; return false; };
  H.check(drop(t2, 0) && M.audit(t2).ok === false, 'audit() catches a missing piece (the roof vanished from stock)');
  const t3 = JSON.parse(JSON.stringify(s)); const sp = M.dirt(s).spoil_kg; const bump = (obj, d) => { if (d > 6 || !obj || typeof obj !== 'object') return false; for (const k of Object.keys(obj)) { if (typeof obj[k] === 'number' && Math.abs(obj[k] - sp) < 1e-9 && /spoil/i.test(k)) { obj[k] += 10; return true; } if (bump(obj[k], d + 1)) return true; } return false; };
  H.check(bump(t3, 0) && M.audit(t3).ok === false, 'audit() catches 10 kg of spoil from nowhere');
  const t4 = JSON.parse(JSON.stringify(s)); const oc = (obj, d) => { if (d > 6 || !obj || typeof obj !== 'object') return false; if (Array.isArray(obj) && obj.length && obj[0] && obj[0].stock && typeof obj[0].length === 'number') { obj[0].length += 0.2; return true; } for (const k of Object.keys(obj)) if (oc(obj[k], d + 1)) return true; return false; };
  H.check(oc(t4, 0) && M.audit(t4).ok === false, 'audit() catches an offcut 0.2 m too long');
});

H.part('own tests', () => L.ownTests(H, 'store/tests/test_store.js', 'store/store_model.js', 80));
H.finish();
