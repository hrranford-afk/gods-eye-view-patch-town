#!/usr/bin/env node
/* L5 BUILD ENGINE checker. Run from games/living-islands:  node orders/jobs/L5/check.js
   DO NOT EDIT. Runs build/engine.js on the real blueprints next to the EXISTING models (bench, frame), checks the bin and the
   store against their files, then on fixed-seed random blueprints made here, against the rules in orders/jobs/L5/README.md.
   Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../lib.js');
const H = L.harness('L5 BUILD ENGINE');
const E = L.load(H, 'build/engine.js', ['plan', 'create', 'step', 'setHead', 'needs', 'installed', 'staged', 'stock', 'offcuts', 'done', 'audit']);
if (!E) H.finish();
const rd = f => JSON.parse(fs.readFileSync(path.join(L.ROOT, 'atlas', 'blueprints', f + '.json'), 'utf8'));
const ROB = ['crab', 'collector', 'roller'];
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = a => (a || []).slice().sort();
const mk = (bp, o) => { const r = E.create(bp, o); return r && r.ok ? r.state : null; };

/* ---------- the checker's own engine (oracle) for random blueprints ---------- */
function oPlan(bp) {
  if (!bp || !Array.isArray(bp.pieces) || !bp.pieces.length || !Array.isArray(bp.steps) || !bp.steps.length) return null;
  const ids = new Set(); for (const p of bp.pieces) { if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id)) return null; ids.add(p.id); }
  if (bp.steps.some((s, i) => !s || s.n !== i + 1)) return null;
  const d = bp.steps.some(s => Array.isArray(s.installs)) ? 'installs' : bp.steps.some(s => Array.isArray(s.piece_ids)) ? 'piece_ids' : 'text';
  const cutN = (bp.steps.find(s => s.stage_cut_stock === true) || bp.steps.find(s => /\bsaw\b/i.test(String(s.tool || ''))) || {}).n || 0;
  const cut = (bp.cutting || []).flatMap(r => (r.ordered_crosscuts || []).map(c => c.piece)); if (cut.some(id => !ids.has(id))) return null;
  const seen = new Set(), steps = [];
  for (const s of bp.steps) {
    let ins = d === 'text' ? [] : (s[d] || []).slice();
    if (d === 'text') for (const w of String(s.action || '').split(/[^A-Za-z0-9_]+/)) if (ids.has(w) && !seen.has(w) && !ins.includes(w)) ins.push(w);
    for (const id of ins) { if (!ids.has(id) || seen.has(id)) return null; seen.add(id); }
    const hosts = s.n === cutN ? (s.stage_fixings_for || []) : [];
    steps.push({ n: s.n, installs: ins, cuts: s.n === cutN, stage: s.n === cutN ? cut.concat((bp.joints || []).filter(j => j.fixing && hosts.includes(j.pieces[0])).map(j => j.fixing)) : [],
      robots: ROB.filter(r => new RegExp('\\b' + r + '\\b', 'i').test(String(s.robot || ''))), tool: String(s.tool || ''), support: String(s.support || '') });
  }
  return { steps, ids: [...ids], off: (bp.cutting || []).filter(r => Array.isArray(r.offcut_LWT)).map(r => ({ stock: r.stock_id, length: r.offcut_LWT[0], width: r.offcut_LWT[1], thickness: r.offcut_LWT[2] })) };
}
function oNew(P, robots) { return { P, robots, next: 1, stock: P.ids.slice(), staged: [], installed: [], offcuts: [] }; }
function oStep(o, n) {
  if (!Number.isInteger(n) || n !== o.next || n > o.P.steps.length) return false;
  const st = o.P.steps[n - 1];
  if (st.robots.some(r => !o.robots.includes(r))) return false;
  for (const id of st.stage) { o.stock.splice(o.stock.indexOf(id), 1); o.staged.push(id); }
  if (st.cuts) o.offcuts = o.P.off.map(x => Object.assign({}, x));
  for (const id of st.installs) { const f = o.staged.includes(id) ? o.staged : o.stock; f.splice(f.indexOf(id), 1); o.installed.push(id); }
  o.next++; return true;
}
function same(s, o, label) {
  if (!eq(E.installed(s), o.installed)) return H.check(false, label + ': installed() should be ' + JSON.stringify(o.installed).slice(0, 200));
  if (!eq(sorted(E.staged(s)), sorted(o.staged))) return H.check(false, label + ': staged() should be ' + JSON.stringify(o.staged).slice(0, 200));
  if (!eq(sorted(E.stock(s)), sorted(o.stock))) return H.check(false, label + ': stock() wrong');
  if (!eq(E.offcuts(s), o.offcuts)) return H.check(false, label + ': offcuts() should be ' + JSON.stringify(o.offcuts));
  if (E.done(s) !== (o.next > o.P.steps.length)) return H.check(false, label + ': done() wrong');
  const a = E.audit(s); if (!a || a.ok !== true) return H.check(false, label + ': audit() should pass');
  return true;
}

/* ---------- 1. the bench top and the bench frame: identical to the existing models ---------- */
H.part('bench and frame', () => {
  H.check(Array.isArray(E.ROBOTS) && E.ROBOTS.join() === ROB.join(), 'ROBOTS is crab, collector, roller');
  const src = fs.readFileSync(path.join(L.ROOT, 'build', 'engine.js'), 'utf8');
  H.check(!/bench_model|frame_model|B1_Stone_Bin|B_Stone_Store|A0_Workbench|A_Workbench|readFileSync/.test(src), 'engine.js does not read files or call the old models (it must work from the blueprint object alone)');
  const cases = [['A_Workbench_Three_Boards', require(path.join(L.ROOT, 'bench', 'bench_model.js')), s => s.cut],
                 ['A0_Workbench_Frame', require(path.join(L.ROOT, 'frame', 'frame_model.js')), s => s.cut]];
  for (const [f, Mo, stg] of cases) {
    const bp = rd(f), e = mk(bp), m = Mo.create();
    if (!H.check(!!e, f + ': create() accepts the blueprint')) continue;
    let good = true;
    for (let n = 1; n <= bp.steps.length && good; n++) {
      for (const k of [n + 1, n - 1, 0, bp.steps.length + 1]) { if (k === n) continue; const b = L.snap(e), r = E.step(e, k), r2 = Mo.step(m, k); if (r2.ok || !L.refused(r) || L.snap(e) !== b) good = H.check(false, f + ': step ' + k + ' when ' + n + ' is next must be refused (like the old model) and change nothing'); }
      const a = E.step(e, n), b = Mo.step(m, n);
      if (!(L.accepted(a) && b.ok)) { good = H.check(false, f + ': step ' + n + ' should be accepted (old model: ' + b.ok + ', engine: ' + JSON.stringify(a) + ')'); break; }
      if (!eq(E.installed(e), Mo.installed(m))) good = H.check(false, f + ': after step ' + n + ' installed() differs from the old model: ' + JSON.stringify(E.installed(e)).slice(0, 160) + ' vs ' + JSON.stringify(Mo.installed(m)).slice(0, 160));
      else if (!eq(sorted(E.staged(e)), sorted(stg(m)))) good = H.check(false, f + ': after step ' + n + ' staged() differs from the old model');
      else if (!eq(E.offcuts(e), Mo.offcuts(m))) good = H.check(false, f + ': after step ' + n + ' offcuts() differ from the old model');
      else if (E.done(e) !== Mo.done(m)) good = H.check(false, f + ': after step ' + n + ' done() differs from the old model');
      else if (!E.audit(e).ok) good = H.check(false, f + ': audit fails after step ' + n);
    }
    if (good) H.check(true, f + ': every step, refusal, installed, staged, offcuts and done identical to the old model');
    const c = JSON.parse(JSON.stringify(e)); H.check(eq(E.installed(c), Mo.installed(m)) && E.done(c), f + ': a JSON copy of the state reads the same');
  }
  /* the frame's level check */
  const bp = rd('A0_Workbench_Frame'), F = require(path.join(L.ROOT, 'frame', 'frame_model.js'));
  const legs = bp.handoff.existing_anchor_ids, last = bp.steps.length;
  for (const [dz, label] of [[0.003, 'one leg head 3 mm high'], [0.0015, 'one leg head 1.5 mm high (over the 1 mm limit)'], [0.0009, 'one leg head 0.9 mm high (inside the limits)'], [-0.0021, 'one leg head 2.1 mm low']]) {
    const e = mk(bp), m = F.create(); for (let n = 1; n < last; n++) { E.step(e, n); F.step(m, n); }
    const z = E.installed(e).includes(legs[1]) ? bp.pieces.find(p => p.id === legs[1]) : null;
    const zz = z.centre_m[2] + z.LWT_m[0] / 2 + dz;
    const sr = E.setHead(e, legs[1], zz); m.head_z_m[legs[1]] = zz;
    const b = L.snap(e), r = E.step(e, last), r2 = F.step(m, last);
    H.check(L.accepted(sr) && (r2.ok ? L.accepted(r) : (L.refused(r) && L.snap(e) === b)), 'frame level check, ' + label + ': engine ' + (r2.ok ? 'accepts' : 'refuses') + ' the last step like the old model');
  }
  const e = mk(bp); E.step(e, 1);
  H.check(L.refused(E.setHead(e, legs[0], 0.9)), 'setHead on a leg that is not installed yet is refused');
  H.check(L.refused(E.setHead(e, 'nope', 0.9)), 'setHead on a piece that is not an anchor is refused');
});

/* ---------- 2. the stone bin (installs dialect) and the store (text dialect) ---------- */
H.part('bin and store', () => {
  const bp = rd('B1_Stone_Bin'), e = mk(bp); if (!H.check(!!e, 'B1 bin: create')) return;
  let exp = [], good = true;
  for (const st of bp.steps) { if (!L.accepted(E.step(e, st.n))) { good = H.check(false, 'B1 bin: step ' + st.n + ' refused'); break; } exp = exp.concat(st.installs);
    if (!eq(E.installed(e), exp)) { good = H.check(false, 'B1 bin: after step ' + st.n + ' installed() should be ' + JSON.stringify(exp)); break; }
    if (st.n >= 2 && E.staged(e).indexOf('shelf') < 0) { good = H.check(false, 'B1 bin: after the cut step the shelf waits in staged()'); break; } }
  if (good) H.check(E.done(e) && E.installed(e).length === bp.totals.installed_at_end && eq(sorted(E.staged(e)), bp.totals.kept_staged) && eq(sorted(E.offcuts(e).map(o => o.length.toFixed(3))), sorted(bp.cutting.map(c => c.offcut_LWT[0].toFixed(3)))), 'B1 bin: 24 installed, shelf kept staged, offcuts as the file says');
  const binModel = path.join(L.ROOT, 'bin', 'bin_model.js');
  if (fs.existsSync(binModel)) { const B = require(binModel), m = B.create(), f = mk(bp); let same2 = true; for (const st of bp.steps) { B.step(m, st.n); E.step(f, st.n); if (!eq(E.installed(f), B.installed(m)) || !eq(sorted(E.staged(f)), sorted(B.staged(m)))) same2 = false; } H.check(same2, 'B1 bin: identical to bin/bin_model.js at every step'); }
  const sb = rd('B_Stone_Store'), P = oPlan(sb);
  const s = mk(sb, { robots: ['crab', 'collector'] });
  const b = L.snap(s), r = E.step(s, 1);
  H.check(L.refused(r) && L.snap(s) === b, 'Store: step 1 needs the roller; with only crab and collector on site it is refused and changes nothing');
  const nd = E.needs(s, 1); H.check(nd && eq(sorted(nd.robots), ['collector', 'crab', 'roller']) && nd.tool === sb.steps[0].tool && nd.support === sb.steps[0].support && eq(nd.installs, []), 'Store: needs(1) gives the robots, tool and support of step 1');
  const t = mk(sb), o = oNew(P, ROB); let g2 = true;
  for (let n = 1; n <= sb.steps.length && g2; n++) { const rr = E.step(t, n); oStep(o, n); if (!L.accepted(rr) || !same(t, o, 'Store step ' + n)) g2 = false; }
  if (g2) H.check(E.installed(t).length === 129 && E.done(t), 'Store: all 50 steps read from the action text, 129 pieces installed');
});

/* ---------- 3. bad blueprints ---------- */
H.part('bad blueprints', () => {
  const ok = { name: 'x', pieces: [{ id: 'a' }, { id: 'b' }], steps: [{ n: 1, installs: ['a'], robot: 'crab' }, { n: 2, installs: ['b'], robot: 'crab' }] };
  H.check(L.accepted(E.plan(ok)) && Array.isArray(E.plan(ok).steps) && E.plan(ok).steps.length === 2, 'a small good blueprint plans');
  const bads = { 'no pieces': { pieces: [], steps: ok.steps }, 'repeated piece id': { pieces: [{ id: 'a' }, { id: 'a' }], steps: ok.steps }, 'empty id': { pieces: [{ id: '' }, { id: 'b' }], steps: ok.steps },
    'no steps': { pieces: ok.pieces, steps: [] }, 'steps misnumbered': { pieces: ok.pieces, steps: [{ n: 1, installs: ['a'] }, { n: 3, installs: ['b'] }] },
    'unknown piece': { pieces: ok.pieces, steps: [{ n: 1, installs: ['a', 'zz'] }] }, 'installed twice': { pieces: ok.pieces, steps: [{ n: 1, installs: ['a'] }, { n: 2, installs: ['a', 'b'] }] },
    'cutting names an unknown piece': { pieces: ok.pieces, steps: ok.steps, cutting: [{ stock_id: 's', ordered_crosscuts: [{ piece: 'q' }] }] } };
  for (const [k, bp] of Object.entries(bads)) { let r, c; try { r = E.plan(bp); c = E.create(bp); } catch (e) { r = null; } H.check(L.refused(r) && L.refused(c), 'plan() and create() refuse a blueprint with ' + k); }
  let r; try { r = E.create(ok, { robots: ['crab', 'dragon'] }); } catch (e) { r = null; } H.check(L.refused(r), 'create() refuses an unknown robot');
});

/* ---------- 4. fixed-seed random blueprints ---------- */
H.part('random blueprints', () => {
  const R = L.rng(5151); let good = true;
  for (let w = 0; w < 150 && good; w++) {
    const np = R.int(2, 40), pieces = []; for (let i = 0; i < np; i++) pieces.push({ id: 'p' + i + (R() < 0.3 ? '_x' : ''), kind: 'part' });
    const ids = pieces.map(p => p.id), order = ids.slice().sort(() => R() - 0.5);
    const cutting = []; let ci = 0; const cutters = order.slice(0, R.int(0, Math.min(6, np)));
    while (ci < cutters.length) { const k = R.int(1, 3), row = { stock_id: 'st' + cutting.length, ordered_crosscuts: cutters.slice(ci, ci + k).map(piece => ({ piece })) }; if (R() < 0.7) row.offcut_LWT = [Math.round(R.range(0.01, 1) * 1000) / 1000, 0.1, 0.02]; cutting.push(row); ci += k; }
    const ns = R.int(2, 12), lists = []; let pi = 0;
    for (let n = 1; n <= ns; n++) { const take = n === ns ? order.length - pi : R.int(0, Math.max(0, Math.ceil((order.length - pi) / (ns - n + 1)) + 1)); lists.push(order.slice(pi, pi + take)); pi += lists[n - 1].length; }
    /* the cut step: cut pieces are never installed before it */
    const cutN = R.int(1, ns), useFlag = R() < 0.5;
    for (let n = 1; n < cutN; n++) { const moved = lists[n - 1].filter(id => cutters.includes(id)); lists[n - 1] = lists[n - 1].filter(id => !cutters.includes(id)); lists[cutN - 1] = lists[cutN - 1].concat(moved); }
    const dialect = R.pick(['installs', 'installs', 'text', 'piece_ids']), steps = [];
    for (let n = 1; n <= ns; n++) {
      const ins = lists[n - 1];
      const st = { n, robot: R.pick(['crab', 'collector carries; crab fixes', 'roller prepares', 'Crab', 'sole crab', 'crabby helper', '']), tool: n === cutN && !useFlag ? R.pick(['camp saw', 'clamped Saw, grip']) : R.pick(['grip', 'driver', 'sawdust brush', 'probe', 'seesaw']), support: R.pick(['jig', 'bed', '']) };
      if (n === cutN && useFlag) st.stage_cut_stock = true;
      if (n > cutN && R() < 0.2) st.tool = 'saw';
      if (dialect === 'text') st.action = 'Place ' + ins.join(', ') + ' then check.'; else if (ins.length || R() < 0.5) st[dialect] = ins;
      steps.push(st);
    }
    if (dialect !== 'text' && !steps.some(s => s[dialect])) steps[0][dialect] = [];
    const bp = { name: 'rand' + w, pieces, steps, cutting };
    const P = oPlan(bp);
    const robots = R() < 0.7 ? ROB.slice() : ROB.filter(() => R() < 0.6);
    const s = mk(bp, { robots });
    if (!P) { let r; try { r = E.create(bp, { robots }); } catch (e) { r = null; } if (!L.refused(r)) good = H.check(false, 'random blueprint ' + w + ' is bad (' + JSON.stringify(bp).slice(0, 120) + ') and must be refused'); continue; }
    if (!s) { good = H.check(false, 'random blueprint ' + w + ' is good and must be accepted: ' + JSON.stringify(bp).slice(0, 200)); break; }
    const p = E.plan(bp);
    if (!p || !p.ok || !Array.isArray(p.steps) || !P.steps.every((st, i) => p.steps[i] && eq(p.steps[i].installs, st.installs) && p.steps[i].cuts === st.cuts && eq(sorted(p.steps[i].robots), sorted(st.robots)) && p.steps[i].tool === st.tool && p.steps[i].support === st.support)) { good = H.check(false, 'random blueprint ' + w + ': plan() steps differ from the rules'); break; }
    const o = oNew(P, robots);
    for (let i = 0; i < 30 && good; i++) {
      const n = R() < 0.75 ? o.next : R.int(-1, ns + 2), b = L.snap(s), r = E.step(s, n), want = oStep(o, n);
      if (want !== L.accepted(r) || (!want && (!L.refused(r) || L.snap(s) !== b))) { good = H.check(false, 'random blueprint ' + w + ' step ' + n + (want ? ' should be accepted' : ' should be refused (order or robots) and change nothing') + ': ' + JSON.stringify(r)); break; }
      if (!same(s, o, 'random blueprint ' + w + ' after step ' + n)) good = false;
    }
  }
  if (good) H.check(true, '150 fixed-seed random blueprints (three dialects, cutting, robots on site) run by the rules');
});

H.part('own tests', () => L.ownTests(H, 'build/tests/test_engine.js', 'build/engine.js', 60));
H.finish();
