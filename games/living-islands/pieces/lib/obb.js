/* obb.js: "nothing passes through anything". Oriented boxes + separating-axis test.
   Browser: window.PieceOBB (needs window.THREE). The checks inject their OWN copy of this file into the page,
   so a page cannot fake the answer by changing its copy.
   box(obj)          -> 8 world corners of obj's bounding box measured in obj's OWN frame (all visible meshes under it), or null if hidden/empty
   size(obj)         -> [x, y, z] of that box in metres (world scale applied)
   depth(a, b)       -> how far two boxes go into each other in metres (0 = apart or only touching)
   passThrough(objs, allow, tol) -> [{a, b, depth}] for every pair deeper than tol (default 0.002 m), skipping pairs in allow ("a|b") */
(function (root) {
  function shown(o, top) { for (let c = o; c; c = c.parent) { if (!c.visible) return false; if (c === top) break; } return true; }
  function box(o) {
    const T = root.THREE;
    if (!o || !shown(o, null)) return null;
    o.updateWorldMatrix(true, true);
    const inv = new T.Matrix4().copy(o.matrixWorld).invert(), m = new T.Matrix4(), v = new T.Vector3(), b = new T.Box3();
    o.traverse(c => {
      if (!c.isMesh || !shown(c, o) || !c.geometry) return;
      const g = c.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const k = g.boundingBox; m.multiplyMatrices(inv, c.matrixWorld);
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? k.max.x : k.min.x, i & 2 ? k.max.y : k.min.y, i & 4 ? k.max.z : k.min.z).applyMatrix4(m); b.expandByPoint(v); }
    });
    if (b.isEmpty()) return null;
    const pts = [];
    for (let i = 0; i < 8; i++) pts.push(new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld));
    return pts;
  }
  function size(o) { const p = box(o); if (!p) return null; return [p[1].distanceTo(p[0]), p[2].distanceTo(p[0]), p[4].distanceTo(p[0])]; }
  function axes(p) { return [p[1].clone().sub(p[0]), p[2].clone().sub(p[0]), p[4].clone().sub(p[0])]; }
  function depthPts(A, B) {
    const a = axes(A), b = axes(B), list = a.concat(b);
    for (const x of a) for (const y of b) list.push(x.clone().cross(y));
    let best = Infinity;
    for (const ax of list) {
      const L = ax.length(); if (L < 1e-9) continue; ax.multiplyScalar(1 / L);
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of A) { const d = p.dot(ax); a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const p of B) { const d = p.dot(ax); b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      const o = Math.min(a1, b1) - Math.max(a0, b0);
      if (o <= 0) return 0;
      best = Math.min(best, o);
    }
    return best === Infinity ? 0 : best;
  }
  function depth(a, b) { const A = box(a), B = box(b); return A && B ? depthPts(A, B) : 0; }
  function passThrough(objs, allow, tol) {
    tol = tol === undefined ? 0.002 : tol; allow = allow || [];
    const out = [], bx = objs.map(o => [o, box(o)]);
    for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) {
      const [a, A] = bx[i], [b, B] = bx[j]; if (!A || !B) continue;
      if (allow.includes(a.name + '|' + b.name) || allow.includes(b.name + '|' + a.name)) continue;
      const d = depthPts(A, B); if (d > tol) out.push({ a: a.name, b: b.name, depth: +d.toFixed(4) });
    }
    return out;
  }
  root.PieceOBB = { box, size, depth, passThrough };
})(typeof window !== 'undefined' ? window : globalThis);
