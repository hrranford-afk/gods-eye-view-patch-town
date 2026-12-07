#!/usr/bin/env node
/* L4 EYES checker. Run from games/living-islands:  node orders/jobs/L4/check.js
   DO NOT EDIT. Tests crew/eyes_model.js through its API against the rules in orders/jobs/L4/README.md,
   with its own scenes and a fixed-seed random run. Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const L = require('../lib.js');
const H = L.harness('L4 EYES');
const M = L.load(H, 'crew/eyes_model.js', ['create', 'view', 'step']);
if (!M) H.finish();

const LIM = { left: [-150, 60], right: [-60, 150] }, PRI = { blade: 4, screw: 3, level: 2, collector: 1, robot: 0 };
/* ---------- oracle ---------- */
function oNew() { return { left: { yaw: 0, target: null }, right: { yaw: 0, target: null } }; }
function oValid(a) {
  if (!a || typeof a.dt !== 'number' || !Number.isFinite(a.dt) || a.dt <= 0 || a.dt > 1 || !Array.isArray(a.targets)) return false;
  const seen = new Set();
  for (const t of a.targets) {
    if (!t || typeof t.id !== 'string' || !t.id || seen.has(t.id) || !Object.prototype.hasOwnProperty.call(PRI, t.kind)) return false;
    if (typeof t.bearing_deg !== 'number' || !Number.isFinite(t.bearing_deg) || t.bearing_deg < -180 || t.bearing_deg > 180) return false;
    seen.add(t.id);
  }
  return true;
}
const reach = (e, b) => b >= LIM[e][0] && b <= LIM[e][1];
function oStep(o, a) {
  if (!oValid(a)) return null;
  const ts = a.targets.slice().sort((x, y) => PRI[y.kind] - PRI[x.kind] || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const T1 = ts.find(t => reach('left', t.bearing_deg) || reach('right', t.bearing_deg));
  let pick = { left: null, right: null };
  if (T1) {
    let own;
    if (reach('left', T1.bearing_deg) && reach('right', T1.bearing_deg)) own = Math.abs(o.right.yaw - T1.bearing_deg) < Math.abs(o.left.yaw - T1.bearing_deg) ? 'right' : 'left';
    else own = reach('left', T1.bearing_deg) ? 'left' : 'right';
    const oth = own === 'left' ? 'right' : 'left';
    pick[own] = T1;
    pick[oth] = ts.find(t => t !== T1 && reach(oth, t.bearing_deg)) || (reach(oth, T1.bearing_deg) ? T1 : null);
  }
  for (const e of ['left', 'right']) {
    const t = pick[e]; o[e].target = t ? t.id : null;
    if (t) { const m = 90 * a.dt, d = t.bearing_deg - o[e].yaw; o[e].yaw += Math.max(-m, Math.min(m, d)); }
  }
  return { left: o.left.target, right: o.right.target };
}
function same(s, o, label) {
  const v = M.view(s);
  for (const e of ['left', 'right']) {
    if (!v || !v[e] || v[e].target !== o[e].target) return H.check(false, label + ': ' + e + ' eye target should be ' + o[e].target + ', is ' + (v && v[e] && v[e].target));
    if (!L.near(v[e].yaw, o[e].yaw, 1e-7)) return H.check(false, label + ': ' + e + ' eye yaw should be ' + o[e].yaw.toFixed(4) + ', is ' + (v[e] && v[e].yaw));
  }
  return true;
}
function go(s, o, a, label) {
  const before = L.snap(s), r = M.step(s, a), want = oStep(o, a);
  if (!want) return H.check(L.refused(r) && L.snap(s) === before, label + ': must be refused and change nothing');
  if (!H.check(L.accepted(r) && r.left === want.left && r.right === want.right, label + ': step returns { ok: true, left: ' + want.left + ', right: ' + want.right + ' } (got ' + JSON.stringify(r) + ')')) return false;
  return same(s, o, label);
}

H.part('numbers', () => {
  H.check(M.LIMITS && M.LIMITS.left.min_deg === -150 && M.LIMITS.left.max_deg === 60 && M.LIMITS.right.min_deg === -60 && M.LIMITS.right.max_deg === 150, 'LIMITS left -150..60, right -60..150');
  H.check(M.TURN_DEG_S === 90, 'TURN_DEG_S 90');
  H.check(M.PRIORITY && Object.keys(PRI).every(k => M.PRIORITY[k] === PRI[k]) && Object.keys(M.PRIORITY).length === 5, 'PRIORITY blade 4, screw 3, level 2, collector 1, robot 0');
  const s = M.create(); H.check(L.snap(M.view(s)) === L.snap(oNew()), 'create() both eyes yaw 0, no target');
});

H.part('scenes', () => {
  let s = M.create(), o = oNew();
  go(s, o, { dt: 0.5, targets: [{ id: 'screw1', kind: 'screw', bearing_deg: 10 }, { id: 'col', kind: 'collector', bearing_deg: -100 }] }, 'screw ahead, collector far left');
  go(s, o, { dt: 1, targets: [{ id: 'screw1', kind: 'screw', bearing_deg: 10 }, { id: 'col', kind: 'collector', bearing_deg: -100 }] }, 'same again');
  go(s, o, { dt: 1, targets: [{ id: 'blade', kind: 'blade', bearing_deg: 120 }, { id: 'screw1', kind: 'screw', bearing_deg: 10 }] }, 'blade on the right only');
  go(s, o, { dt: 0.2, targets: [{ id: 'lv', kind: 'level', bearing_deg: 175 }] }, 'a target behind nobody can reach');
  go(s, o, { dt: 0.2, targets: [] }, 'no targets');
  go(s, o, { dt: 1, targets: [{ id: 'only', kind: 'robot', bearing_deg: 0 }] }, 'one target: both eyes may look');
  go(s, o, { dt: 1, targets: [{ id: 'b', kind: 'screw', bearing_deg: -30 }, { id: 'a', kind: 'screw', bearing_deg: 30 }] }, 'same priority: alphabetical');
  go(s, o, { dt: 1, targets: [{ id: 'far', kind: 'screw', bearing_deg: -140 }, { id: 'r', kind: 'level', bearing_deg: 140 }] }, 'left-only and right-only targets');
  s = M.create(); o = oNew();
  go(s, o, { dt: 1, targets: [{ id: 'x', kind: 'screw', bearing_deg: 50 }] }, 'tie on yaw goes to the left eye');
  for (const [a, why] of [[{ dt: 0, targets: [] }, 'dt 0'], [{ dt: 1.5, targets: [] }, 'dt 1.5'], [{ dt: '1', targets: [] }, 'dt as text'], [{ dt: 1 }, 'no targets list'],
    [{ dt: 1, targets: [{ id: 'a', kind: 'screw', bearing_deg: 0 }, { id: 'a', kind: 'level', bearing_deg: 5 }] }, 'repeated id'],
    [{ dt: 1, targets: [{ id: 'a', kind: 'fish', bearing_deg: 0 }] }, 'unknown kind'], [{ dt: 1, targets: [{ id: '', kind: 'screw', bearing_deg: 0 }] }, 'empty id'],
    [{ dt: 1, targets: [{ id: 'a', kind: 'screw', bearing_deg: 181 }] }, 'bearing 181'], [{ dt: 1, targets: [{ id: 'a', kind: 'screw', bearing_deg: NaN }] }, 'bearing NaN'], [null, 'no argument']])
    go(s, o, a, 'refuse ' + why);
});

H.part('random', () => {
  const R = L.rng(4242);
  const kinds = Object.keys(PRI);
  let good = true, bothIdleBad = 0;
  for (let w = 0; w < 200 && good; w++) {
    const s = M.create(), o = oNew();
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let i = 0; i < 50 && good; i++) {
      const n = R.int(0, 5), targets = [];
      for (let k = 0; k < n; k++) targets.push({ id: ids[k], kind: R.pick(kinds), bearing_deg: R() < 0.1 ? R.pick([60, -60, 150, -150, 180, -180]) : Math.round(R.range(-180, 180) * 10) / 10 });
      const bad = R() < 0.05;
      const a = { dt: bad ? R.pick([0, 2, -1]) : R.pick([0.05, 0.1, 0.25, 0.5, 1, R.range(0.01, 1)]), targets };
      const yl = M.view(s).left.yaw, yr = M.view(s).right.yaw;
      if (!go(s, o, a, 'random run ' + w + ' step ' + i)) { good = false; break; }
      if (!bad) {
        const v = M.view(s), anyReach = targets.some(t => reach('left', t.bearing_deg) || reach('right', t.bearing_deg));
        if (anyReach && v.left.target === null && v.right.target === null) bothIdleBad++;
        if (v.left.yaw < -150 - 1e-9 || v.left.yaw > 60 + 1e-9 || v.right.yaw < -60 - 1e-9 || v.right.yaw > 150 + 1e-9 || Math.abs(v.left.yaw - yl) > 90 * a.dt + 1e-9 || Math.abs(v.right.yaw - yr) > 90 * a.dt + 1e-9) { good = H.check(false, 'random run ' + w + ': a stalk left its limits or turned too fast'); }
      }
    }
  }
  if (good) H.check(true, '200 fixed-seed random runs of 50 steps follow the rules');
  H.check(bothIdleBad === 0, 'never both eyes idle while a target can be reached');
});

H.part('own tests', () => L.ownTests(H, 'crew/tests/test_eyes.js', 'crew/eyes_model.js', 40));
H.finish();
