/* CLAMPS (The Gift): the crab's claws used as clamps. Owner decision (Harry, 8 Dec): no piece floats between being lifted and being screwed.
   A claw here is an F-clamp with crab-claw jaws: a fixed bar (the spine), a fixed upper jaw at its top and a lower jaw that slides down the bar to fit the stack;
   both jaws hinge open (about 100 deg) so the claw can be slid on and off a joint, and close onto it (the jaws are seen to close).
   Kit: the crab's two body claws (the model's own claw_l / claw_r, never replaced) and up to two spares carried in its backpack (on the hopper).
   Every claw has a place at all times: 'body', 'pack', 'hand' (in the arm), 'set' (hooked open on a support, waiting for its piece) or 'joint' (closed on a piece).
   A piece may only be let go by the winch or the arm if a closed claw, a chock or a screw holds it: Kit.release() counts every let-go and every one with no holder (floatBad).
   Sizes: the bar is 0.6 m; the jaws reach 0.15-0.72 m from the bar to the pads (telescoping jaws: a simplification); the lower jaw slides down the bar to the stack depth.
   findJoint(): searches the piece's own faces for a point near an edge with a support under it (raycast, stacks of up to three pieces), the claw clear of every
   obstacle when closed, while its jaws swing, along a slide-on path (out along s, then up; every 5 cm) and (pre) while the piece comes straight down onto it.
   Where no claw fits (a pack tight against its post, a panel on a continuous rail) it returns null and the caller must hold the piece another way.
   Reusable: knows nothing about the store. The caller gives it THREE, the meshes to clamp against and where its arm is. Used by store3_build.js (bench / store1 later).
   Local frame of a claw: origin = the upper pad's contact point on the piece; +Y = n (out of the stack, through the piece); +X = s (out past the edge, toward the bar); Z = X x Y. */
(function (root) {
'use strict';
const CL = root.LI_CLAMPS = { version: 1 };
const DIM = { jt: .045, w: .075, pt: .016, pw: .06, sw: .05, R: .15, Ls: .6, open: 1.75 };   /* jaw bar thickness / width, pad thickness / width, bar section, reach (pad centre to bar), bar length, open angle (rad) */
CL.DIM = DIM;
CL.make = function (T, name, opt) {
  opt = opt || {}; const d = DIM;
  const red = new T.MeshStandardMaterial({ color: opt.color || 0xe0401c, roughness: .5, metalness: .15 }), dark = new T.MeshStandardMaterial({ color: 0x24262a, roughness: .85 }), steel = new T.MeshStandardMaterial({ color: 0xc9ced2, roughness: .35, metalness: .6 });
  const g = new T.Group(); g.name = name;
  const box = (mat, nm, parent) => { const m = new T.Mesh(new T.BoxGeometry(1, 1, 1), mat); m.name = name + '_' + nm; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; (parent || g).add(m); return m; };
  const spine = box(steel, 'bar'), slide = box(red, 'slide');
  const jaw = nm => { const h = new T.Group(); h.name = name + '_' + nm; g.add(h); return { h, bar: box(red, nm + '_jaw', h), tip: box(red, nm + '_tip', h), pad: box(dark, nm + '_pad', h) }; };
  const C = { R: d.R, name, grp: g, spine, slide, up: jaw('up'), lo: jaw('lo'), D: .1, open: 0, openT: 0, at: 'pack', on: null, slot: null, off: null, uses: 0 };
  C.shape = function (D, R_) { C.D = D; const R = C.R = R_ || d.R, top = d.pt + d.jt;
    spine.scale.set(d.sw, d.Ls, d.w * .8); spine.position.set(R, top - d.Ls / 2, 0);
    slide.scale.set(d.sw * 1.5, d.jt * 1.6, d.w * 1.05); slide.position.set(R, -D - d.pt - d.jt / 2, 0);
    for (const [J, hy, sg] of [[C.up, d.pt + d.jt / 2, 1], [C.lo, -D - d.pt - d.jt / 2, -1]]) { J.h.position.set(R, hy, 0);
      const L = R + d.pw / 2; J.bar.scale.set(L, d.jt, d.w); J.bar.position.set(-L / 2, 0, 0);
      J.tip.scale.set(d.pw * .5, d.jt * .7, d.w * .9); J.tip.position.set(-R - d.pw / 2 + d.pw * .25, sg * d.jt * .6, 0);
      J.pad.scale.set(d.pw, d.pt, d.w); J.pad.position.set(-R, -sg * (d.jt / 2 + d.pt / 2), 0); } C.pose(); };
  C.pose = function () { const a = C.open * d.open; C.up.h.rotation.set(0, 0, -a); C.lo.h.rotation.set(0, 0, a); };
  C.step = function (dt) { const v = 1.4 * dt; C.open = Math.abs(C.openT - C.open) <= v ? C.openT : C.open + Math.sign(C.openT - C.open) * v; C.pose(); return C.open === C.openT; };
  C.parts = () => [spine, slide, C.up.bar, C.up.tip, C.up.pad, C.lo.bar, C.lo.tip, C.lo.pad];
  C.shape(.1); return C;
};
/* the claw's pose: origin at p, X = s, Y = n */
CL.quat = function (T, n, s) { const z = new T.Vector3().crossVectors(s, n).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(s.clone().normalize(), n.clone().normalize(), z)); };
/* points through a claw's solid parts (each part's box shrunk by 3 mm), in world */
CL.points = function (T, C, out) { out = out || []; C.grp.updateMatrixWorld(true); for (const m of C.parts()) { const sx = m.scale.x, sy = m.scale.y, sz = m.scale.z, n = [sx, sy, sz].map(s => Math.max(1, Math.min(6, Math.ceil(s / .05))));
    const ex = [.5 - .003 / sx, .5 - .003 / sy, .5 - .003 / sz].map(e => Math.max(0, e));
    for (let i = 0; i <= n[0]; i++) for (let j = 0; j <= n[1]; j++) for (let k = 0; k <= n[2]; k++) out.push(new T.Vector3(-ex[0] + 2 * ex[0] * i / n[0], -ex[1] + 2 * ex[1] * j / n[1], -ex[2] + 2 * ex[2] * k / n[2]).applyMatrix4(m.matrixWorld)); }
  return out; };
/* obstacles: meshes with their own-axes boxes shrunk by 2 mm (a pad touching a face is not an overlap) */
CL.obstacles = function (T, list) { return list.filter(o => o.mesh).map(o => { const m = o.mesh, g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (!o.matrix) m.updateMatrixWorld(true); return { name: o.name, mesh: m, box: g.boundingBox.clone().expandByScalar(o.pad === undefined ? -.002 : o.pad), inv: new T.Matrix4().copy(o.matrix || m.matrixWorld).invert() }; }); };
CL.hit = function (T, pts, obs, shift) { const v = new T.Vector3(); for (const o of obs) for (const p of pts) { v.copy(p); if (shift) v.sub(shift); v.applyMatrix4(o.inv); if (o.box.containsPoint(v)) return o.name; } return null; };
/* find a joint for piece mesh `mesh` resting on one of `supports`: a point on its outer face near an edge, with the stack (piece + support) inside the jaws,
   the claw clear of every obstacle closed, open along its slide-on path (out along s, then up), and (pre) open while the piece comes down onto it.
   opt: { mesh, supports:[mesh], obstacles:[{name, mesh}], mount: Vector3, reach, near: Vector3 (prefer near it), pre: bool, descend: [Vector3 offsets of the piece] } */
CL.findJoint = function (T, opt) {
  const m = opt.mesh, g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); m.updateMatrixWorld(true); const bb = g.boundingBox, mn = bb.min.toArray(), mx = bb.max.toArray(), ext = [0, 1, 2].map(i => mx[i] - mn[i]);
  const ax = [0, 1, 2].map(i => new T.Vector3().setFromMatrixColumn(m.matrixWorld, i).normalize());
  const st = CL.lastStats = { gen: 0, down: 0, reach: 0, contact: 0, far: 0, deep: 0, cands: 0, closed: 0, path: 0, descend: 0, hits: {} }; const rc = new T.Raycaster(), obs = CL.obstacles(T, opt.obstacles), probe = opt.probe, up = new T.Vector3(0, 1, 0), cands = [];
  const fr = [-.49, -.47, -.44, -.4, -.36, -.31, -.27, -.18, -.09, 0, .09, .18, .27, .31, .36, .4, .44, .47, .49];
  for (let k = 0; k < 3; k++) for (let mm = 0; mm < 3; mm++) { if (mm === k) continue; const q = 3 - k - mm;
    for (const sg of [-1, 1]) for (const tg of [-1, 1]) for (const f of (ext[q] < .2 ? [0] : fr)) for (const inset0 of [.025, .05, .08, .13, .2, .3, .4, .52, .58, .65, 0]) {
      const inset = inset0 || +(ext[mm] * .3).toFixed(4); if (!inset0 && ext[mm] > .1) continue; if (inset > ext[mm] * .45) continue; if (inset > .32 && ext[mm] < 1) continue;
      const u = [0, 0, 0]; u[k] = sg > 0 ? mx[k] : mn[k]; u[mm] = tg > 0 ? mx[mm] - inset : mn[mm] + inset; u[q] = (mn[q] + mx[q]) / 2 + f * ext[q];
      const U = new T.Vector3(u[0], u[1], u[2]).applyMatrix4(m.matrixWorld), n = ax[k].clone().multiplyScalar(sg), s = ax[mm].clone().multiplyScalar(tg);
      st.gen++; if (s.y < -.35) { st.down++; continue; }   /* the bar never hangs below the joint (it could not be lifted off) */
      if (opt.mount) { const r = Math.hypot(U.x - opt.mount.x, U.z - opt.mount.z); if (typeof opt.reach === 'function' ? !opt.reach(U, r) : r > opt.reach) { st.reach++; continue; } }
      /* contact: from just inside the piece's far face, the support within 12 mm; then the support's far side */
      const O = U.clone().sub(n.clone().multiplyScalar(ext[k] - .002)); rc.set(O, n.clone().negate()); rc.near = 0; rc.far = opt.gap || .03; const h = rc.intersectObjects(opt.supports, false)[0]; if (!h) { st.contact++; continue; }
      const O2 = h.point.clone().sub(n.clone().multiplyScalar(.5)); rc.set(O2, n); rc.far = .5; const h2 = rc.intersectObject(h.object, false)[0]; if (!h2) { st.far++; continue; }
      let Ds = h.point.distanceTo(h2.point); if (Ds < .01) continue; const stack = [h.object.name];
      /* the support may sit on another piece (a rail on a header): the jaw goes under the whole stack */
      for (let g2 = 0; g2 < 2; g2++) { const E = h.point.clone().sub(n.clone().multiplyScalar(Ds)); rc.set(E.clone().add(n.clone().multiplyScalar(.001)), n.clone().negate()); rc.near = 0; rc.far = .006; const h3 = rc.intersectObjects(opt.supports.filter(o => !stack.includes(o.name)), false)[0]; if (!h3) break;
        rc.set(h3.point.clone().sub(n.clone().multiplyScalar(.5)), n); rc.far = .5; const h4 = rc.intersectObject(h3.object, false)[0]; if (!h4) break; const more = h3.point.distanceTo(h4.point); if (Ds + more > DIM.Ls - .1 - ext[k]) break; Ds += h3.distance + more; stack.push(h3.object.name); } const D = ext[k] - .002 + h.distance + Ds; if (D > DIM.Ls - .1) { st.deep++; continue; }
      let score = (opt.near ? U.distanceTo(opt.near) * 3 : 0) + (opt.mount ? Math.hypot(U.x - opt.mount.x, U.z - opt.mount.z) * .3 : 0) + inset * .5 + Math.abs(s.y) * .2;
      cands.push({ U, n, s, D, score, support: stack.join('+'), k, f, inset, mm, tg, sg });
    } }
  cands.sort((a, b) => a.score - b.score); st.cands = cands.length; let tried = 0;
  const all = []; for (const c of cands) c.score += 0; for (const R of [DIM.R, .24, .34, .46, .6, .72]) for (const c of cands) if (R > c.inset + .04) all.push(Object.assign({}, c, { R, score: c.score + (R - DIM.R) * 2 })); all.sort((a, b) => a.score - b.score);
  for (const c of all) { if (tried++ > 900) break; const q = CL.quat(T, c.n, c.s);
    probe.shape(c.D, c.R); probe.grp.position.copy(c.U); probe.grp.quaternion.copy(q); probe.open = 0; probe.pose();
    { const w = CL.hit(T, CL.points(T, probe), obs); if (w && (st.top = st.top || []).length < 14) st.top.push([c.k, c.sg, c.mm, c.tg, c.f, c.inset, c.R, c.support.replace(/store3_|_m/g, ''), +c.D.toFixed(2), w]); if (w) { st.closed++; st.hits[w] = (st.hits[w] || 0) + 1; continue; } }
    let bad = false; for (const o of [.25, .5, .75]) { probe.open = o; probe.pose(); const w = CL.hit(T, CL.points(T, probe), obs); if (w) { bad = true; st.hits['swing:' + w] = (st.hits['swing:' + w] || 0) + 1; break; } } if (bad) { st.path++; continue; }
    probe.open = 1; probe.pose();
    /* the slide-on path (checked open at every 5 cm): out along s, then up; or (under something) further out along s, then up there */
    const sv = k_ => c.s.clone().multiplyScalar(k_), uv = k_ => up.clone().multiplyScalar(k_); let path = null;
    for (const rise of [.55, .3]) { for (const out of [0, .25, .6, .9, 1.3]) { let okP = true; const P_ = { out, app: out ? [sv(out).add(uv(Math.min(.3, rise - .05))), sv(out)] : [uv(Math.min(.3, rise - .05)), uv(.1)], rise };
      const offs = []; for (let a = 0; a <= out + 1e-6; a += .05) offs.push(sv(a)); for (let u = .05; u <= rise + 1e-6; u += .05) offs.push(sv(out).add(uv(u)));
      for (const off of offs) { probe.grp.position.copy(c.U).add(off); const w = CL.hit(T, CL.points(T, probe), obs); if (w) { okP = false; st.hits['open:' + w] = (st.hits['open:' + w] || 0) + 1; break; } }
      if (okP) { path = P_.app; path.rise = rise; break; } } if (path) break; }
    if (!path) bad = true;
    if (bad) { st.path++; continue; }
    if (opt.pre && opt.descend) { probe.grp.position.copy(c.U); const pts = CL.points(T, probe), own = obs.filter(o => o.mesh === m); for (const off of opt.descend) if (CL.hit(T, pts, own, off)) { bad = true; break; } }
    if (bad) { st.descend++; continue; }
    probe.open = 0; probe.pose(); return Object.assign(c, { q, tried, of: all.length, path }); }
  return null;
};
/* the kit: every claw, where it is, and the let-go rule */
CL.Kit = function () { this.all = []; this.floatBad = 0; this.floatWhat = ''; this.releases = []; this.overlap = 0; this.overlapWhat = ''; this.checks = 0; this.placed = 0; this.misses = []; };
CL.Kit.prototype.add = function (C, at, slot) { C.at = at; C.slot = slot === undefined ? null : slot; this.all.push(C); return C; };
CL.Kit.prototype.count = function (at) { return this.all.filter(c => c.at === at).length; };
CL.Kit.prototype.spare = function () { return this.all.find(c => c.at === 'pack') || null; };
CL.Kit.prototype.on = function (id) { return this.all.filter(c => (c.at === 'joint' || c.at === 'set') && c.on === id); };
CL.Kit.prototype.holds = function (id) { return this.all.some(c => c.at === 'joint' && c.on === id && c.open === 0); };
CL.Kit.prototype.line = function () { const b = this.count('body'), p = this.count('pack'), j = this.count('joint') + this.count('set'), h = this.count('hand');
  return 'Clamps: ' + b + ' on, ' + p + ' in pack' + (j ? ', ' + j + ' on a joint' : '') + (h ? ', ' + h + ' in the arm' : '') + '.'; };
/* every let-go of a piece by the winch or the arm: held by a closed claw, a chock or a screw, or it floats */
CL.Kit.prototype.release = function (id, by, other) { const clamp = this.holds(id), ok = clamp || !!other; const r = { id, by, holder: clamp ? 'clamp' : other || null }; this.releases.push(r); if (!ok) { this.floatBad++; this.floatWhat = id + ' let go by the ' + by + ' with nothing holding it'; } return ok; };
CL.Kit.prototype.report = function () { return { floatBad: this.floatBad, floatWhat: this.floatWhat, releases: this.releases.slice(), overlap: this.overlap, overlapWhat: this.overlapWhat, checks: this.checks, placed: this.placed, misses: this.misses.slice(), where: this.all.map(c => ({ name: c.name, at: c.at, on: c.on, open: +c.open.toFixed(2), uses: c.uses })), line: this.line() }; };
})(typeof window !== 'undefined' ? window : globalThis);
