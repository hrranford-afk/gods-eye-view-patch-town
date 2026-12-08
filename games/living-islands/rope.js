/* rope.js - ropes that obey solids (shared: store3 now; bench / store1 can use it later).
   A rope is a polyline of contact points. Between two fixed ends (sheave, block, hook, drum, anchor, tool tip)
   a taut rope runs straight; where that straight line would cut a solid it bends over the solid's edge instead,
   and the bend is kept as a visible contact point (rope on an edge = friction, so each edge contact is counted).
   Slack ropes sag (parabola). Solids are oriented boxes (OBB): a mesh's own bounding box in its world matrix.
   API (window.LIROPE, needs THREE):
     obb(T, mesh, name, tag)          -> one OBB from a mesh
     obbsOf(T, roots, name)           -> OBBs of every mesh under the roots
     boxObb(T, box3, matrixWorld, n)  -> OBB from a local Box3 and a world matrix (robot bodies)
     pen(T, a, b, o)                  -> deepest penetration (m) of segment a-b into OBB o (0 = clear)
     route(T, a, b, obbs, opt)        -> [a, ...edge contacts, b]  (opt: r rope radius, tol, depth, skip(o))
     sag(T, a, b, slack, n)           -> points of a slack rope hanging between a and b
     check(T, pts, obbs, tol, skip)   -> { hits, worst, what } for a drawn polyline
     draw(T, o, pts, parent, mat, r)  -> keeps a pool of cylinders on o.segs, one per segment */
(function (root) {
  'use strict';
  const L = {};
  L.obb = (T, m, name, tag) => { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (b.isEmpty()) return null;
    const M = m.matrixWorld.clone(), inv = M.clone().invert(), wb = b.clone().applyMatrix4(M); return { name, tag, min: b.min.clone(), max: b.max.clone(), M, inv, wb }; };
  L.obbsOf = (T, roots, name) => { const out = []; for (const r of roots) { if (!r || !r.visible) continue; r.updateMatrixWorld(true); r.traverse(m => { if (!m.isMesh || !m.visible) return; let p = m, vis = true; while (p && p !== r) { if (!p.visible) vis = false; p = p.parent; } if (!vis) return; const o = L.obb(T, m, name || r.name, r); if (o) out.push(o); }); } return out; };
  L.boxObb = (T, box, M, name, tag) => { if (!box || box.isEmpty()) return null; const MM = M.clone(); return { name, tag, min: box.min.clone(), max: box.max.clone(), M: MM, inv: MM.clone().invert(), wb: box.clone().applyMatrix4(MM) }; };
  /* local depth of a point inside a box: distance to the nearest face (<=0 outside) and that face's axis/sign */
  const depthAt = (p, o) => { let best = Infinity, ax = 0, sg = 1; const k = ['x', 'y', 'z']; for (let i = 0; i < 3; i++) { const a = k[i], lo = p[a] - o.min[a], hi = o.max[a] - p[a]; if (lo < 0 || hi < 0) return { d: 0 }; if (lo < best) { best = lo; ax = i; sg = -1; } if (hi < best) { best = hi; ax = i; sg = 1; } } return { d: best, ax, sg }; };
  /* clip the local segment to the box (slab method), then the deepest point of the inside part (sampled every 1 cm) */
  L.deep = (T, a, b, o) => { if (!segBoxOverlap(a, b, o.wb)) return null; const A = a.clone().applyMatrix4(o.inv), B = b.clone().applyMatrix4(o.inv), D = B.clone().sub(A); let t0 = 0, t1 = 1;
    for (const k of ['x', 'y', 'z']) { if (Math.abs(D[k]) < 1e-12) { if (A[k] < o.min[k] || A[k] > o.max[k]) return null; continue; } let u = (o.min[k] - A[k]) / D[k], v = (o.max[k] - A[k]) / D[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return null; }
    const len = D.length() * (t1 - t0), n = Math.max(2, Math.min(200, Math.ceil(len / .01))); let best = { d: 0 }; const P = new T.Vector3();
    for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; P.copy(A).addScaledVector(D, t); const r = depthAt(P, o); if (r.d > best.d) best = { d: r.d, ax: r.ax, sg: r.sg, t, P: P.clone() }; } return best.d > 0 ? best : null; };
  const segBoxOverlap = (a, b, wb) => !(Math.max(a.x, b.x) < wb.min.x || Math.min(a.x, b.x) > wb.max.x || Math.max(a.y, b.y) < wb.min.y || Math.min(a.y, b.y) > wb.max.y || Math.max(a.z, b.z) < wb.min.z || Math.min(a.z, b.z) > wb.max.z);
  L.pen = (T, a, b, o) => { const r = L.deep(T, a, b, o); return r ? r.d : 0; };
  /* the ends a rope is tied or reeved to are not obstacles for that rope */
  const near = (T, p, o, m) => { const q = p.clone().applyMatrix4(o.inv); return q.x > o.min.x - m && q.x < o.max.x + m && q.y > o.min.y - m && q.y < o.max.y + m && q.z > o.min.z - m && q.z < o.max.z + m; };
  L.ends = (T, a, b, obbs, m) => obbs.filter(o => !near(T, a, o, m) && !near(T, b, o, m));
  /* taut route: where the straight line cuts a solid, the rope goes over that solid's edges instead - two contact points, one on each edge it
     bends over (in the box's own frame: along the travel axis, over the face that gives the shortest way round, clear of every other solid) */
  const inAny = (T, w, solid, tol) => solid.some(o => { const q = w.clone().applyMatrix4(o.inv); return q.x > o.min.x + tol && q.x < o.max.x - tol && q.y > o.min.y + tol && q.y < o.max.y - tol && q.z > o.min.z + tol && q.z < o.max.z - tol; });
  function edgeWrap(T, p, q, o, r, solid) { const A = p.clone().applyMatrix4(o.inv), B = q.clone().applyMatrix4(o.inv), D = B.clone().sub(A), k3 = ['x', 'y', 'z'];
    const j = k3.reduce((b, k) => Math.abs(D[k]) > Math.abs(D[b]) ? k : b, 'x'), up = D[j] > 0, jin = up ? o.min[j] - r : o.max[j] + r, jout = up ? o.max[j] + r : o.min[j] - r;
    const aOut = up ? A[j] < o.min[j] : A[j] > o.max[j], bOut = up ? B[j] > o.max[j] : B[j] < o.min[j]; let best = null;
    for (const k of k3) { if (k === j) continue; for (const sg of [1, -1]) { const pts = [], at = jj => { const t = (jj - A[j]) / D[j], P = A.clone().addScaledVector(D, Math.max(0, Math.min(1, t))); P[j] = jj; P[k] = sg > 0 ? Math.max(P[k], o.max[k] + r) : Math.min(P[k], o.min[k] - r); return P; };
        if (aOut) pts.push(at(jin)); else { const P = A.clone(); P[k] = sg > 0 ? Math.max(P[k], o.max[k] + r) : Math.min(P[k], o.min[k] - r); if (P.distanceTo(A) > 1e-6) pts.push(P); }
        if (bOut) pts.push(at(jout)); else { const P = B.clone(); P[k] = sg > 0 ? Math.max(P[k], o.max[k] + r) : Math.min(P[k], o.min[k] - r); if (P.distanceTo(B) > 1e-6) pts.push(P); }
        const W = pts.map(P => P.applyMatrix4(o.M)); if (!W.length) continue; let len = p.distanceTo(W[0]) + W[W.length - 1].distanceTo(q); for (let i = 0; i + 1 < W.length; i++) len += W[i].distanceTo(W[i + 1]);
        const clash = W.some(w => inAny(T, w, solid, .001)) ? 10 : 0; if (!best || len + clash < best.len) best = { len: len + clash, W }; } }
    return best ? best.W : null; }
  L.route = (T, a, b, obbs, opt) => { opt = opt || {}; const r = opt.r || .012, tol = opt.tol || .002, depth = opt.depth || 10, solid = L.ends(T, a, b, obbs, opt.endM || .03), contacts = [];
    const go = (p, q, lv) => { if (p.distanceTo(q) < 1e-4) return [p, q]; let worst = null, wo = null; for (const o of solid) { const h = L.deep(T, p, q, o); if (h && h.d > tol && (!worst || h.d > worst.d)) { worst = h; wo = o; } }
      if (!worst || lv >= depth) return [p, q];
      let W = edgeWrap(T, p, q, wo, r, solid);
      if (!W) { const k = ['x', 'y', 'z'][worst.ax], P = worst.P.clone(); P[k] = worst.sg > 0 ? wo.max[k] + r : wo.min[k] - r; W = [P.applyMatrix4(wo.M)]; }
      for (const w of W) contacts.push({ on: wo.name, at: w.clone() });
      let out = [p]; const chain = [p, ...W, q]; for (let i = 0; i + 1 < chain.length; i++) out = out.concat(go(chain[i], chain[i + 1], lv + 1).slice(1)); return out; };
    let pts = go(a.clone(), b.clone(), 0); pts.contacts = contacts;
    /* still cutting something after the deepest pass: once more with twice the clearance */
    if (!opt.retry && L.check(T, pts, obbs, opt.tol2 || .008).hits) { const p2 = L.route(T, a, b, obbs, Object.assign({}, opt, { r: r * 2, retry: true })); if (!L.check(T, p2, obbs, opt.tol2 || .008).hits) return p2; }
    return pts; };
  L.sag = (T, a, b, slack, n) => { n = n || 8; const d = a.distanceTo(b), s = Math.max(0, slack || 0), dip = s > 0 ? Math.sqrt(Math.max(0, (d + s) * (d + s) - d * d)) / 2 : 0, out = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= dip * 4 * t * (1 - t); out.push(p); } return out; };
  L.check = (T, pts, obbs, tol, skip) => { let hits = 0, worst = 0, what = ''; const solid = L.ends(T, pts[0], pts[pts.length - 1], obbs, .03);
    for (let i = 0; i + 1 < pts.length; i++) for (const o of solid) { if (skip && skip(o)) continue; const d = L.pen(T, pts[i], pts[i + 1], o); if (d > worst) { worst = d; what = o.name; } if (d > tol) hits++; } return { hits, worst, what }; };
  L.draw = (T, o, pts, parent, mat, r) => { o.segs = o.segs || []; const up = new T.Vector3(0, 1, 0); let i = 0;
    for (; pts && i + 1 < pts.length; i++) { let m = o.segs[i]; if (!m) { m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 6, 1, true), mat); m.frustumCulled = false; m.name = (o.name || 'rope') + '_s' + i; parent.add(m); o.segs.push(m); } const a = pts[i], b = pts[i + 1], d = a.distanceTo(b); if (d < 1e-4) { m.visible = false; continue; } m.visible = true; m.position.copy(a).add(b).multiplyScalar(.5); m.scale.set(1, d, 1); m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); }
    for (; i < o.segs.length; i++) o.segs[i].visible = false; };
  root.LIROPE = L;
})(typeof window !== 'undefined' ? window : globalThis);
