#!/usr/bin/env node
/* L11 RAILWAY checker. Run from games/living-islands:  node orders/jobs/L11/check.js
   DO NOT EDIT. Tests rail/rail_model.js through its API against its own copy of the rules (README.md):
   a full honest build must open the line, every rule must refuse wrong moves without changing anything,
   counts must always add up, and 300 fixed-seed random walks must match step by step. */
'use strict';
const L = require('../lib.js');
const H = L.harness('L11 RAILWAY');
const M = L.load(H, 'rail/rail_model.js', ['create', 'act', 'view', 'history']);
if (!M) H.finish();
const N = 34, P = 0.6, RL = 5, TOT = { sleeper: 34, rail: 8, fishplate: 6, spike: 140 }, CAP = { sleeper: 2, fishplate: 6, spike: 40 }, E9 = 1e-9;
const under = k => { let c = 0; for (let i = 0; i < N; i++) { const p = i * P; if (p >= k * RL - E9 && p <= (k + 1) * RL + E9) c++; } return c; };
const firstUnder = k => { for (let i = 0; i < N; i++) if (i * P >= k * RL - E9) return i; };
const lastUnder = k => { let l = -1; for (let i = 0; i < N; i++) if (i * P <= (k + 1) * RL + E9) l = i; return l; };
const near = (x, t, r) => Math.abs(x - t) <= r + E9;
const isNum = v => typeof v === 'number' && Number.isFinite(v);
function oNew() { return { x: 0, c: { sleeper: 0, rail: 0, fishplate: 0, spike: 0 }, st: Object.assign({}, TOT), lev: 0, sl: 0, r: { L: 0, R: 0 }, g: 0, sp: 0, pl: 0, pj: { L: [], R: [] }, open: false, h: [] }; }
function oAct(o, a, g) {
  g = g || {}; const ok = () => { o.h.push(a); return true; };
  switch (a) {
    case 'move': if (o.c.rail || !isNum(g.x) || g.x < 0 || g.x > 20) return false; o.x = g.x; return ok();
    case 'rail_carry': if (!o.c.rail || !isNum(g.x) || g.x < 0 || g.x > 20) return false; o.x = g.x; return ok();
    case 'pick': { const it = g.item, n = g.n; if (!(it in CAP) || !Number.isInteger(n) || n < 1 || o.x > 0.5 + E9 || o.st[it] < n || o.c[it] + n > CAP[it]) return false; o.st[it] -= n; o.c[it] += n; return ok(); }
    case 'pick_rail': if (o.x > 0.5 + E9 || o.st.rail < 1 || o.c.rail) return false; o.st.rail--; o.c.rail = 1; return ok();
    case 'level': { const i = g.i; if (!Number.isInteger(i) || i !== o.lev || i >= N || !near(o.x, i * P, 1)) return false; o.lev++; return ok(); }
    case 'lay_sleeper': { const i = g.i; if (!Number.isInteger(i) || i !== o.sl || i >= o.lev || o.c.sleeper < 1 || !near(o.x, i * P, 1)) return false; o.sl++; o.c.sleeper--; return ok(); }
    case 'lay_rail': { const s = g.side, k = g.k; if ((s !== 'L' && s !== 'R') || !Number.isInteger(k) || !o.c.rail || k !== o.r[s] || k >= 4 || o.sl <= lastUnder(k) || !near(o.x, k * RL + 2.5, 2.5)) return false; o.r[s]++; o.c.rail = 0; return ok(); }
    case 'gauge': { const k = g.k; if (!Number.isInteger(k) || k !== o.g || !(o.r.L > k && o.r.R > k) || !near(o.x, k * RL + 2.5, 2.5)) return false; o.g++; return ok(); }
    case 'spike': { const k = g.k; if (!Number.isInteger(k) || k !== o.sp || k >= o.g) return false; const need = 4 * under(k); if (o.c.spike < need || !near(o.x, k * RL + 2.5, 2.5)) return false; o.sp++; o.c.spike -= need; return ok(); }
    case 'fishplate': { const s = g.side, j = g.j; if ((s !== 'L' && s !== 'R') || ![1, 2, 3].includes(j) || !(o.r[s] > j) || o.pj[s].includes(j) || o.c.fishplate < 1 || !near(o.x, j * RL, 1)) return false; o.pj[s].push(j); o.pl++; o.c.fishplate--; return ok(); }
    case 'drop': { const it = g.item, n = g.n; if (!(it in TOT) || !Number.isInteger(n) || n < 1 || o.x > 0.5 + E9 || o.c[it] < n) return false; o.c[it] -= n; o.st[it] += n; return ok(); }
    case 'test_run': if (o.sp !== 4 || o.pl !== 6 || o.open || Object.values(o.c).some(v => v)) return false; o.open = true; return ok();
  }
  return false;
}
const oView = o => ({ x: o.x, carrying: Object.assign({}, o.c), stock: Object.assign({}, o.st), levelled: o.lev, sleepers: o.sl, rails: { L: o.r.L, R: o.r.R }, gauged: o.g, spiked: o.sp, plates: o.pl, open: o.open });
function diff(v, w, p) { p = p || 'view'; if (typeof w === 'object' && w) { if (!v || typeof v !== 'object') return p + ' missing'; for (const k of Object.keys(w)) { const d = diff(v[k], w[k], p + '.' + k); if (d) return d; } return null; }
  if (typeof w === 'number') return L.near(v, w, 1e-9) ? null : p + ' is ' + v + ', should be ' + w; return v === w ? null : p + ' is ' + JSON.stringify(v) + ', should be ' + JSON.stringify(w); }
function counted(v) { if (!v || !v.stock || !v.carrying || !v.rails) return 'view incomplete';
  const fit = { sleeper: v.sleepers, rail: v.rails.L + v.rails.R, fishplate: v.plates, spike: [0, 1, 2, 3].filter(k => k < v.spiked).reduce((a, k) => a + 4 * under(k), 0) };
  for (const it of Object.keys(TOT)) if (v.stock[it] + v.carrying[it] + fit[it] !== TOT[it]) return it + ': stock ' + v.stock[it] + ' + carrying ' + v.carrying[it] + ' + fitted ' + fit[it] + ' != ' + TOT[it]; return null; }
function step(s, o, a, g, label) {
  const before = L.snap(s), hb = JSON.stringify(M.history(s)); let r; try { r = M.act(s, a, g); } catch (e) { return H.check(false, label + ': act(' + a + ') threw ' + e.message); }
  const want = oAct(o, a, g);
  if (want) { if (!H.check(L.accepted(r), label + ': ' + a + ' ' + JSON.stringify(g) + ' must be allowed (got ' + JSON.stringify(r) + ')')) return false; }
  else if (!H.check(L.refused(r) && L.snap(s) === before && JSON.stringify(M.history(s)) === hb, label + ': ' + a + ' ' + JSON.stringify(g) + ' must be refused with {ok:false, why} and change nothing')) return false;
  const v = M.view(s), d = diff(v, oView(o)); if (!H.check(!d, label + ': view after ' + a + (d ? ': ' + d : ''))) return false;
  const c = counted(v); if (!H.check(!c, label + ': every piece counted after ' + a + (c ? ': ' + c : ''))) return false;
  return H.check(JSON.stringify(M.history(s)) === JSON.stringify(o.h), label + ': history lists the accepted actions');
}
H.part('1 start', () => { const s = M.create(), o = oNew(); const d = diff(M.view(s), oView(o)); H.check(!d, 'create(): crab at 0, everything in stock' + (d ? ': ' + d : '')); H.check(!counted(M.view(s)), 'create(): totals 34 / 8 / 6 / 140'); });
H.part('2 full honest build opens the line', () => {
  const s = M.create(), o = oNew(); let ok = true; const go = (a, g) => { if (ok) ok = step(s, o, a, g, 'build'); };
  for (let i = 0; i < N; i += 2) { go('move', { x: 0 }); go('pick', { item: 'sleeper', n: Math.min(2, N - i) }); for (let j = i; j < Math.min(i + 2, N); j++) { go('move', { x: j * P }); go('level', { i: j }); go('lay_sleeper', { i: j }); } }
  for (let k = 0; k < 4; k++) { for (const sd of ['L', 'R']) { go('move', { x: 0 }); go('pick_rail'); go('rail_carry', { x: k * RL + 2.5 }); go('lay_rail', { side: sd, k }); } go('gauge', { k }); }
  for (let k = 0; k < 4; k++) { const need = 4 * under(k); go('move', { x: 0 }); go('pick', { item: 'spike', n: Math.min(40, need) }); if (need > 40) { go('move', { x: k * RL + 2.5 }); go('spike', { k }); /* refused: not enough */ go('move', { x: 0 }); go('pick', { item: 'spike', n: need - 40 }); } go('move', { x: k * RL + 2.5 }); go('spike', { k }); }
  go('move', { x: 0 }); go('pick', { item: 'fishplate', n: 6 }); for (let j = 1; j <= 3; j++) { go('move', { x: j * RL }); go('fishplate', { side: 'L', j }); go('fishplate', { side: 'R', j }); }
  go('move', { x: 0 }); go('test_run');
  H.check(ok && M.view(s).open === true, 'the honest build ends with the line open');
  const st = M.view(s).stock; H.check(st && st.sleeper === 0 && st.rail === 0 && st.fishplate === 0 && st.spike === 0, 'every piece used, none left over, none made up');
  const c = JSON.parse(JSON.stringify(s)); H.check(!diff(M.view(c), oView(o)), 'a JSON copy of the finished state reads the same');
});
H.part('3 rules refuse cheats', () => {
  const tries = [['lay_sleeper', { i: 0 }, 'lay a sleeper before levelling / without carrying one'], ['level', { i: 1 }, 'level out of order'], ['move', { x: 25 }, 'walk off the route'], ['pick', { item: 'sleeper', n: 3 }, 'carry 3 sleepers'], ['pick', { item: 'spike', n: 41 }, 'carry 41 spikes'],
    ['lay_rail', { side: 'L', k: 0 }, 'lay a rail with no sleepers'], ['test_run', null, 'open an unbuilt line'], ['teleport', { x: 5 }, 'unknown action'], ['pick', { item: 'magic', n: 1 }, 'pick an unknown item'], ['drop', { item: 'rail', n: 1 }, 'drop what you are not carrying']];
  for (const [a, g, why] of tries) { const s = M.create(), o = oNew(); step(s, o, a, g, 'cheat (' + why + ')'); }
  const s = M.create(), o = oNew(); step(s, o, 'pick_rail', undefined, 'rail'); step(s, o, 'move', { x: 3 }, 'walk with a 5 m rail using move (must use rail_carry)');
  step(s, o, 'rail_carry', { x: 2.5 }, 'rail'); step(s, o, 'lay_rail', { side: 'R', k: 0 }, 'lay rail 0 before its sleepers');
  step(s, o, 'pick', { item: 'sleeper', n: 1 }, 'pick far from the stock pile');
});
H.part('4 random walks', () => {
  const R = L.rng(20261213), A = ['move', 'rail_carry', 'pick', 'pick_rail', 'level', 'lay_sleeper', 'lay_rail', 'gauge', 'spike', 'fishplate', 'drop', 'test_run', 'fly'];
  let all = true;
  for (let w = 0; w < 300 && all; w++) { const s = M.create(), o = oNew();
    for (let i = 0; i < 120; i++) { const a = R.pick(A); let g;
      const tx = () => R() < 0.5 ? R.pick([0, o.lev * P, o.sl * P, Math.min(o.r.L, 3) * RL + 2.5, R.int(1, 3) * RL]) : R.range(-1, 21);
      if (a === 'move' || a === 'rail_carry') g = { x: tx() };
      if (a === 'pick' || a === 'drop') g = { item: R.pick(['sleeper', 'fishplate', 'spike', 'rail', 'gold']), n: R.pick([1, 2, R.int(1, 45), 0, 1.5]) };
      if (a === 'level' || a === 'lay_sleeper') g = { i: R.pick([o.lev, o.sl, R.int(0, 35)]) };
      if (a === 'lay_rail') g = { side: R.pick(['L', 'R', 'X']), k: R.pick([o.r.L, o.r.R, R.int(0, 4)]) };
      if (a === 'gauge' || a === 'spike') g = { k: R.pick([o.g, o.sp, R.int(0, 4)]) };
      if (a === 'fishplate') g = { side: R.pick(['L', 'R']), j: R.int(0, 4) };
      const before = L.snap(s); let r; try { r = M.act(s, a, g); } catch (e) { all = H.check(false, 'walk ' + w + ' step ' + i + ': ' + a + ' threw'); break; }
      const want = oAct(o, a, g);
      if (want !== L.accepted(r) || (!want && (!L.refused(r) || L.snap(s) !== before))) { all = H.check(false, 'walk ' + w + ' step ' + i + ': ' + a + ' ' + JSON.stringify(g) + (want ? ' should be allowed' : ' should be refused and change nothing')); break; }
      const v = M.view(s), d = diff(v, oView(o)) || counted(v); if (d) { all = H.check(false, 'walk ' + w + ' step ' + i + ' after ' + a + ': ' + d); break; } } }
  if (all) H.check(true, '300 fixed-seed random walks of 120 actions match the rules and keep every piece counted');
});
H.part('5 own tests', () => L.ownTests(H, 'rail/tests/test_rail.js', 'rail/rail_model.js', 50));
H.finish();
