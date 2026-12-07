#!/usr/bin/env node
/* L8 WILDLIFE checker. Run from games/living-islands:  node orders/jobs/L8/check.js
   DO NOT EDIT. Tests life/arrival_model.js against orders/jobs/L8/README.md. It follows every animal from step to step
   (its own shadow copy) with designed scenes and fixed-seed random ones. Last line: RESULT PASS or RESULT FAIL (n). */
'use strict';
const L = require('../lib.js');
const H = L.harness('L8 WILDLIFE');
const M = L.load(H, 'life/arrival_model.js', ['create', 'setConditions', 'step', 'animals', 'counts']);
if (!M) H.finish();
const SP = { bird: 10, seal: 1 }, OUT = 200, RAD = Math.PI / 180;

function inView(cam, p) {
  const dx = p[0] - cam.pos[0], dz = p[1] - cam.pos[1], dist = Math.hypot(dx, dz);
  if (dist > cam.range_m) return false; if (dist < 1e-9) return true;
  const fx = Math.sin(cam.dir_deg * RAD), fz = Math.cos(cam.dir_deg * RAD);
  const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / dist))) / RAD;
  return ang <= cam.fov_deg / 2;
}
const welcome = (sp, c) => sp === 'bird' ? (c.hide_built === true && c.trees >= 3) : c.shore_litter_kg <= 5;

/* the shadow: what the checker knows must be true */
function shadow(R, off) { return { R, off: { bird: off.bird, seal: off.seal }, total: { bird: off.bird, seal: off.seal }, an: new Map(), cond: { hide_built: false, trees: 0, shore_litter_kg: 1000 }, used: new Set() }; }
const tol = v => 1e-6 * Math.max(1, Math.abs(v));
function stepCheck(w, sh, a, label) {
  const before = L.snap(w);
  const r = M.step(w, a);
  const okArgs = a && typeof a.dt_s === 'number' && a.dt_s > 0 && a.dt_s <= 60 && a.camera && Array.isArray(a.camera.pos) && a.camera.pos.length === 2 && a.camera.pos.every(Number.isFinite) &&
    Number.isFinite(a.camera.dir_deg) && Number.isFinite(a.camera.fov_deg) && a.camera.fov_deg >= 1 && a.camera.fov_deg <= 180 && Number.isFinite(a.camera.range_m) && a.camera.range_m > 0;
  if (!okArgs) return H.check(L.refused(r) && L.snap(w) === before, label + ': bad step arguments must be refused and change nothing');
  if (!H.check(L.accepted(r) && Array.isArray(r.arrived) && Array.isArray(r.landed) && Array.isArray(r.left), label + ': step returns { ok: true, arrived, landed, left }')) return false;
  const list = M.animals(w), now = new Map();
  for (const x of list) { if (now.has(x.id)) return H.check(false, label + ': animal ' + x.id + ' listed twice'); now.set(x.id, x); }
  const R = sh.R, dt = a.dt_s, landed = [], left = [], presentAfterA = { bird: [], seal: [] };
  /* a + b: movers */
  const exp = new Map();
  for (const [id, o] of sh.an) {
    const d = Math.hypot(o.pos[0], o.pos[1]), ux = o.pos[0] / d, uz = o.pos[1] / d, v = SP[o.species];
    if (o.state === 'arriving') { const nd = d - v * dt; if (nd <= R) { exp.set(id, { species: o.species, state: 'present', pos: [ux * R, uz * R] }); landed.push(id); presentAfterA[o.species].push(id); } else exp.set(id, { species: o.species, state: 'arriving', pos: [ux * nd, uz * nd] }); }
    else if (o.state === 'departing') { const nd = d + v * dt; if (nd >= R + OUT) { left.push(id); } else exp.set(id, { species: o.species, state: 'departing', pos: [ux * nd, uz * nd] }); }
    else { exp.set(id, { species: o.species, state: 'present', pos: o.pos.slice() }); presentAfterA[o.species].push(id); }
  }
  for (const id of left) sh.off[sh.an.get(id).species]++;
  if (!H.check(JSON.stringify(r.landed.slice().sort()) === JSON.stringify(landed.slice().sort()), label + ': landed should be ' + JSON.stringify(landed) + ', is ' + JSON.stringify(r.landed))) return false;
  if (!H.check(JSON.stringify(r.left.slice().sort()) === JSON.stringify(left.slice().sort()), label + ': left should be ' + JSON.stringify(left) + ', is ' + JSON.stringify(r.left))) return false;
  /* d: one present starts departing per unwelcome species */
  for (const sp of ['bird', 'seal']) {
    if (welcome(sp, sh.cond) || !presentAfterA[sp].length) continue;
    const goers = presentAfterA[sp].filter(id => now.has(id) && now.get(id).state === 'departing');
    if (!H.check(goers.length === 1, label + ': ' + sp + 's are not welcome, so exactly one present ' + sp + ' must start leaving (' + goers.length + ' did)')) return false;
    exp.get(goers[0]).state = 'departing';
  }
  /* old animals: exactly where the rules put them */
  for (const [id, e] of exp) {
    const g = now.get(id);
    if (!g) return H.check(false, label + ': animal ' + id + ' vanished (only animals that reach ' + OUT + ' m out go back offshore)');
    if (g.state !== e.state || g.species !== e.species || !Array.isArray(g.pos) || !L.near(g.pos[0], e.pos[0], tol(e.pos[0])) || !L.near(g.pos[1], e.pos[1], tol(e.pos[1])))
      return H.check(false, label + ': animal ' + id + ' should be ' + e.state + ' at ' + e.pos.map(v => v.toFixed(3)) + ', is ' + g.state + ' at ' + (g.pos || []).map(v => (+v).toFixed(3)));
  }
  /* c: new arrivals */
  const fresh = list.filter(x => !exp.has(x.id));
  for (const id of left) if (now.has(id)) return H.check(false, label + ': ' + id + ' left but is still listed');
  for (const sp of ['bird', 'seal']) {
    const mine = fresh.filter(x => x.species === sp);
    let gridFree = false; for (let k = 0; k < 360 && !gridFree; k++) if (!inView(a.camera, [Math.sin(k * RAD) * (R + OUT), Math.cos(k * RAD) * (R + OUT)])) gridFree = true;
    const can = welcome(sp, sh.cond) && sh.off[sp] > 0;
    const want = can && gridFree ? [1] : can ? [0, 1] : [0];
    if (!H.check(want.includes(mine.length), label + ': ' + sp + ' arrivals this step should be ' + want.join(' or ') + ' (were ' + mine.length + ')')) return false;
    for (const x of mine) {
      if (sh.used.has(x.id)) return H.check(false, label + ': id ' + x.id + ' was used before; ids are never reused');
      const d = Math.hypot(x.pos[0], x.pos[1]);
      if (!H.check(x.state === 'arriving' && L.near(d, R + OUT, tol(R + OUT)), label + ': a new ' + sp + ' starts arriving exactly ' + OUT + ' m outside the shore')) return false;
      if (!H.check(!inView(a.camera, x.pos), label + ': a new ' + sp + ' never starts where the camera can see it')) return false;
      sh.off[sp]--; sh.used.add(x.id); exp.set(x.id, { species: sp, state: 'arriving', pos: x.pos.slice() });
    }
  }
  if (!H.check(JSON.stringify(r.arrived.slice().sort()) === JSON.stringify(fresh.map(x => x.id).sort()), label + ': arrived lists the new ids')) return false;
  sh.an = exp;
  /* counts */
  const c = M.counts(w);
  for (const sp of ['bird', 'seal']) {
    const st = s => [...exp.values()].filter(x => x.species === sp && x.state === s).length;
    const want = { offshore: sh.off[sp], arriving: st('arriving'), present: st('present'), departing: st('departing'), total: sh.total[sp] };
    if (!H.check(c && c[sp] && Object.keys(want).every(k => c[sp][k] === want[k]), label + ': counts().' + sp + ' should be ' + JSON.stringify(want) + ', is ' + JSON.stringify(c && c[sp]))) return false;
    if (want.offshore + want.arriving + want.present + want.departing !== want.total) return H.check(false, 'checker self-test: count drift');
  }
  return true;
}
function setC(w, sh, cnd, label) {
  const before = L.snap(w), r = M.setConditions(w, cnd);
  const ok = cnd && typeof cnd.hide_built === 'boolean' && Number.isInteger(cnd.trees) && cnd.trees >= 0 && typeof cnd.shore_litter_kg === 'number' && Number.isFinite(cnd.shore_litter_kg) && cnd.shore_litter_kg >= 0;
  if (ok) { sh.cond = Object.assign({}, cnd); return H.check(L.accepted(r), label + ': setConditions ' + JSON.stringify(cnd) + ' is accepted'); }
  return H.check(L.refused(r) && L.snap(w) === before, label + ': setConditions ' + JSON.stringify(cnd) + ' must be refused and change nothing');
}
const mk = (R, off) => { const r = M.create({ island_radius_m: R, offshore: off }); return r && r.ok ? r.world : null; };
const CAM = { pos: [0, 0], dir_deg: 0, fov_deg: 60, range_m: 100 };

H.part('numbers and create', () => {
  H.check(M.SPEED_M_S && M.SPEED_M_S.bird === 10 && M.SPEED_M_S.seal === 1 && M.SPAWN_OUT_M === 200 && Array.isArray(M.SPECIES) && M.SPECIES.join() === 'bird,seal', 'numbers: bird 10 m/s, seal 1 m/s, 200 m out');
  const w = mk(100, { bird: 3, seal: 2 }); H.check(!!w, 'create a world');
  if (w) { const c = M.counts(w); H.check(c && c.bird.offshore === 3 && c.bird.total === 3 && c.seal.offshore === 2 && M.animals(w).length === 0, 'a new world has everyone offshore and no animal on the map'); }
  for (const b of [{ island_radius_m: 5, offshore: { bird: 1, seal: 1 } }, { island_radius_m: 100, offshore: { bird: -1, seal: 1 } }, { island_radius_m: 100, offshore: { bird: 1.5, seal: 1 } }, { island_radius_m: 100, offshore: { bird: 1, seal: 501 } }, { island_radius_m: 100, offshore: { bird: 1 } }, { island_radius_m: NaN, offshore: { bird: 1, seal: 1 } }, null])
  { let r; try { r = M.create(b); } catch (e) { r = null; } H.check(L.refused(r), 'create refuses ' + JSON.stringify(b)); }
});

H.part('designed', () => {
  let w = mk(100, { bird: 3, seal: 2 }), sh = shadow(100, { bird: 3, seal: 2 }), lab = 'nothing done yet';
  for (let i = 0; i < 5; i++) stepCheck(w, sh, { dt_s: 10, camera: CAM }, lab);
  H.check(M.animals(w).length === 0, 'no animal comes to a dirty shore with no hide');
  setC(w, sh, { hide_built: true, trees: 2, shore_litter_kg: 5.01 }, 'two trees'); for (let i = 0; i < 3; i++) stepCheck(w, sh, { dt_s: 10, camera: CAM }, 'hide and 2 trees, 5.01 kg litter');
  H.check(M.animals(w).length === 0, 'two trees and 5.01 kg of litter are not enough');
  setC(w, sh, { hide_built: true, trees: 3, shore_litter_kg: 5 }, 'welcome');
  for (let i = 0; i < 60; i++) stepCheck(w, sh, { dt_s: 7, camera: { pos: [0, -50], dir_deg: (i * 37) % 360, fov_deg: 120, range_m: 1000 } }, 'welcome, camera turning, step ' + i);
  H.check(M.counts(w).bird.present === 3 && M.counts(w).seal.present + M.counts(w).seal.arriving === 2, 'after a while all 3 birds landed and both seals came in');
  setC(w, sh, { hide_built: false, trees: 3, shore_litter_kg: 50 }, 'hide gone, shore dirty');
  for (let i = 0; i < 400; i++) stepCheck(w, sh, { dt_s: 5, camera: CAM }, 'unwelcome, step ' + i);
  H.check(M.counts(w).bird.offshore === 3 && M.counts(w).seal.offshore === 2 && M.animals(w).length === 0, 'when unwelcome, everyone swims or flies back out and is counted offshore again');
  /* the whole ring in view: nobody may start */
  w = mk(50, { bird: 2, seal: 0 }); sh = shadow(50, { bird: 2, seal: 0 });
  setC(w, sh, { hide_built: true, trees: 9, shore_litter_kg: 0 }, 'ring');
  const big = { pos: [0, -5000], dir_deg: 0, fov_deg: 30, range_m: 20000 };
  for (let i = 0; i < 4; i++) stepCheck(w, sh, { dt_s: 1, camera: big }, 'camera sees the whole sea ring');
  H.check(M.animals(w).length === 0, 'when the camera sees the whole ring, no animal appears');
  stepCheck(w, sh, { dt_s: 1, camera: { pos: [0, -5000], dir_deg: 0, fov_deg: 30, range_m: 4900 } }, 'camera cannot reach the ring');
  H.check(M.animals(w).length === 1, 'as soon as part of the ring is out of view, one bird starts');
  /* refusals */
  for (const bad of [{ dt_s: 0, camera: CAM }, { dt_s: 61, camera: CAM }, { dt_s: 5 }, { dt_s: 5, camera: Object.assign({}, CAM, { fov_deg: 0 }) }, { dt_s: 5, camera: Object.assign({}, CAM, { fov_deg: 200 }) }, { dt_s: 5, camera: Object.assign({}, CAM, { range_m: 0 }) }, { dt_s: 5, camera: Object.assign({}, CAM, { pos: [1] }) }, null])
    stepCheck(w, sh, bad, 'refuse step ' + JSON.stringify(bad));
  for (const bad of [{ hide_built: 'yes', trees: 3, shore_litter_kg: 0 }, { hide_built: true, trees: -1, shore_litter_kg: 0 }, { hide_built: true, trees: 2.5, shore_litter_kg: 0 }, { hide_built: true, trees: 3, shore_litter_kg: -1 }, { hide_built: true, trees: 3 }, null])
    setC(w, sh, bad, 'refuse');
});

H.part('random', () => {
  const R = L.rng(8080); let good = true;
  for (let wi = 0; wi < 40 && good; wi++) {
    const rad = R.int(20, 600), off = { bird: R.int(0, 12), seal: R.int(0, 8) };
    const w = mk(rad, off), sh = shadow(rad, off);
    if (!w) { good = H.check(false, 'random world ' + wi + ' refused'); break; }
    for (let i = 0; i < 250 && good; i++) {
      if (i % 25 === 0 && !setC(w, sh, { hide_built: R() < 0.6, trees: R.int(0, 6), shore_litter_kg: R.pick([0, 3, 5, 5.5, 40]) }, 'random world ' + wi)) { good = false; break; }
      const camera = R() < 0.1 ? { pos: [0, -(rad + 200) * 30], dir_deg: 0, fov_deg: 20, range_m: 1e7 } : { pos: [R.range(-800, 800), R.range(-800, 800)], dir_deg: R.range(-180, 360), fov_deg: R.range(1, 180), range_m: R.range(10, 3000) };
      if (!stepCheck(w, sh, { dt_s: R.pick([0.5, 1, 5, 20, 60, R.range(0.1, 60)]), camera }, 'random world ' + wi + ' step ' + i)) { good = false; break; }
      if (i % 50 === 49) { const copy = JSON.parse(JSON.stringify(w)); if (JSON.stringify(M.counts(copy)) !== JSON.stringify(M.counts(w))) { good = H.check(false, 'a JSON copy of the world must read the same'); } }
    }
  }
  if (good) H.check(true, '40 fixed-seed random worlds x 250 steps: every animal counted, paths straight, never spawned in view');
});

H.part('own tests', () => L.ownTests(H, 'life/tests/test_arrival.js', 'life/arrival_model.js', 40));
H.finish();
