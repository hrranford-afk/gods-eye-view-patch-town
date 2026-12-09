/* SHAPE LIB for Blender order checks (B2+). Reads a .glb itself: real vertices, node transforms
   (TRS or matrix, through the hierarchy), so README claims are never trusted.
   Conventions (glTF): +Y is UP, +Z is the FRONT, metres. A model stands on the ground (lowest point y=0). */
const fs = require('fs');
const CT = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function mul(a, b) { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; }
function trs(n) {
  if (n.matrix) return n.matrix.slice();
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}
const app = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
function read(file) {
  const b = fs.readFileSync(file); if (b.readUInt32LE(0) !== 0x46546C67) throw new Error('not a glb');
  const jl = b.readUInt32LE(12), J = JSON.parse(b.slice(20, 20 + jl).toString('utf8'));
  let bin = null; if (b.length > 20 + jl) { const bl = b.readUInt32LE(20 + jl); bin = b.slice(28 + jl, 28 + jl + bl); }
  const acc = i => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], [T, sz] = CT[a.componentType], n = NC[a.type];
    const off = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || sz * n, out = [];
    for (let k = 0; k < a.count; k++) { const r = []; for (let c = 0; c < n; c++) { const o = bin.byteOffset + off + k * stride + c * sz; r.push(new T(bin.buffer.slice(o, o + sz))[0]); } out.push(n === 1 ? r[0] : r); } return out; };
  const verts = [], nodes = {}, T3 = []; let tris = 0;
  const walk = (ni, parent) => { const n = J.nodes[ni], m = mul(parent, trs(n));
    nodes[n.name || ('node' + ni)] = { p: app(m, [0, 0, 0]), mesh: n.mesh != null, vs: [] };
    if (n.mesh != null) for (const pr of J.meshes[n.mesh].primitives) { if ((pr.mode ?? 4) !== 4) continue;
      const P = acc(pr.attributes.POSITION).map(p => app(m, p)), ix = pr.indices != null ? acc(pr.indices) : P.map((_, i) => i);
      for (let t = 0; t + 2 < ix.length; t += 3) T3.push([P[ix[t]], P[ix[t + 1]], P[ix[t + 2]]]); tris += (pr.indices != null ? J.accessors[pr.indices].count : P.length) / 3;
      verts.push(...P); nodes[n.name || ('node' + ni)].vs.push(...P); }
    for (const c of n.children || []) walk(c, m); };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of (J.scenes ? J.scenes[J.scene || 0].nodes : J.nodes.map((_, i) => i))) walk(r, I);
  const box = vs => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of vs) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } return { mn, mx, size: mx.map((v, i) => v - mn[i]), c: mx.map((v, i) => (v + mn[i]) / 2) }; };
  for (const k in nodes) if (nodes[k].vs.length) nodes[k].box = box(nodes[k].vs);
  return { J, verts, T3, tris, nodes, box: box(verts), text: JSON.stringify(J).toLowerCase() };
}
// width of the model (largest extent across the other two axes) in a slice [f0,f1] of the axis (fractions of the box)
function sliceWidth(M, ax, f0, f1) { const b = M.box, lo = b.mn[ax] + f0 * b.size[ax], hi = b.mn[ax] + f1 * b.size[ax], o = [0, 1, 2].filter(i => i !== ax);
  let w = 0; const mn = [1e9, 1e9], mx = [-1e9, -1e9]; let n = 0;
  // every triangle that crosses the slice counts (so a long cylinder counts in its middle too)
  for (const t of M.T3) { const a0 = Math.min(t[0][ax], t[1][ax], t[2][ax]), a1 = Math.max(t[0][ax], t[1][ax], t[2][ax]); if (a1 < lo || a0 > hi) continue;
    n++; for (const p of t) o.forEach((a, j) => { mn[j] = Math.min(mn[j], p[a]); mx[j] = Math.max(mx[j], p[a]); }); }
  return n ? Math.max(mx[0] - mn[0], mx[1] - mn[1]) : 0; }
const BRANDS = /stanley|bosch|makita|dewalt|black ?& ?decker|ryobi|husqvarna|stihl|fiskars|spear ?& ?jackson|wolf.?garten|caterpillar|jcb|john ?deere|komatsu|liebherr|hilti|milwaukee/;
const AX = { x: 0, y: 1, z: 2 };
/* spec: { size:{x:[a,b],y:[a,b],z:[a,b],long:[a,b]}, tris:[hiMax, lowMax], ground:true, frontZ:true,
   heavy:{axis:'y', end:'top'|'bottom', ratio:2}, nodes:[{re:/^hold/, along:{axis:'y',f:[a,b]}}], above:[[reA, reB]], front:[re] } */
function checkModel(dir, name, spec, ok) {
  const path = require('path'), hiF = path.join(dir, name + '.glb'), loF = path.join(dir, name + '_low.glb'), rd = path.join(dir, 'README.md');
  ok(fs.existsSync(hiF) && fs.existsSync(loF) && fs.existsSync(rd), name + ': has ' + name + '.glb, ' + name + '_low.glb, README.md');
  if (!fs.existsSync(hiF) || !fs.existsSync(loF)) return;
  let H, L; try { H = read(hiF); L = read(loF); } catch (e) { ok(false, name + ': reads as glb with real vertices (' + e.message + ')'); return; }
  ok(H.verts.length > 0 && L.verts.length > 0, name + ': has vertices');
  if (!H.verts.length || !L.verts.length) return;
  const s = H.box.size, f = v => v.toFixed(3);
  for (const k of ['x', 'y', 'z']) if (spec.size && spec.size[k]) ok(s[AX[k]] >= spec.size[k][0] && s[AX[k]] <= spec.size[k][1], name + ': ' + k + ' size ' + f(s[AX[k]]) + ' m within ' + spec.size[k].join('-') + (k === 'y' ? ' (Y is UP)' : k === 'z' ? ' (Z is front-back)' : ''));
  if (spec.size && spec.size.long) { const l = Math.max(...s); ok(l >= spec.size.long[0] && l <= spec.size.long[1], name + ': longest side ' + f(l) + ' m within ' + spec.size.long.join('-')); }
  ok(L.box.size.every((v, i) => Math.abs(v - s[i]) < 0.05 * Math.max(...s) + 0.005), name + ': low version same size in x, y and z (not rotated)');
  const [th, tl] = spec.tris || [1500, 300];
  ok(H.tris > 0 && H.tris <= th, name + ': detailed triangles ' + H.tris + ' (1..' + th + ')');
  ok(L.tris > 0 && L.tris <= tl && L.tris < H.tris, name + ': low triangles ' + L.tris + ' (1..' + tl + ', fewer than detailed)');
  if (spec.ground !== false) ok(Math.abs(H.box.mn[1]) <= 0.01 && Math.abs(L.box.mn[1]) <= 0.01, name + ': stands on the ground, lowest point y=' + f(H.box.mn[1]) + ' (must be 0 +-1 cm; not floating, not sunk, not upside down below ground)');
  ok(Math.abs(H.box.c[0]) <= 0.15 * s[0] + 0.02 && Math.abs(H.box.c[2]) <= 0.15 * s[2] + 0.02, name + ': centred on its origin in x and z (centre ' + f(H.box.c[0]) + ', ' + f(H.box.c[2]) + ')');
  if (spec.heavy) { const a = AX[spec.heavy.axis], e = spec.heavy.end === 'top' ? [0.85, 1] : [0, 0.15], mid = sliceWidth(H, a, 0.35, 0.65), end = sliceWidth(H, a, e[0], e[1]), oth = sliceWidth(H, a, ...(spec.heavy.end === 'top' ? [0, 0.15] : [0.85, 1]));
    ok(end >= spec.heavy.ratio * Math.max(mid, 1e-4) && end > oth, name + ': the wide part (' + (spec.heavy.what || 'head') + ') is at the ' + spec.heavy.end + ' end of ' + spec.heavy.axis + ': end width ' + f(end) + ' vs middle ' + f(mid) + ' vs other end ' + f(oth) + ' (catches upside down / wrong way round)'); }
  for (const nd of spec.nodes || []) { const k = Object.keys(H.nodes).find(n => nd.re.test(n));
    ok(!!k, name + ': has a node matching ' + nd.re); if (!k || !nd.along) continue;
    const a = AX[nd.along.axis], fr = ((H.nodes[k].box ? H.nodes[k].box.c : H.nodes[k].p)[a] - H.box.mn[a]) / (s[a] || 1);
    ok(fr >= nd.along.f[0] && fr <= nd.along.f[1], name + ': ' + k + ' sits at ' + (fr * 100).toFixed(0) + '% along ' + nd.along.axis + ' (wanted ' + nd.along.f.map(v => v * 100 + '%').join('-') + ')'); }
  for (const [ra, rb] of spec.above || []) { const a = Object.keys(H.nodes).find(n => ra.test(n) && H.nodes[n].box), b = Object.keys(H.nodes).find(n => rb.test(n) && H.nodes[n].box);
    ok(!!a && !!b && H.nodes[a].box.c[1] > H.nodes[b].box.c[1], name + ': mesh ' + ra + ' is above mesh ' + rb); }
  for (const r of spec.front || []) { const a = Object.keys(H.nodes).find(n => r.test(n));
    ok(!!a && (H.nodes[a].box||{c:H.nodes[a].p}).c[2] > H.box.c[2] + 0.1 * s[2], name + ': ' + r + ' faces the FRONT (+Z)'); }
  for (const [ra, rb] of spec.higher || []) { const a = Object.keys(H.nodes).find(n => ra.test(n) && H.nodes[n].box), b = Object.keys(H.nodes).find(n => rb.test(n) && H.nodes[n].box);
    ok(!!a && !!b && H.nodes[a].box.mx[1] > H.nodes[b].box.mx[1] + 0.05, name + ': top of ' + ra + ' is higher than top of ' + rb); }
  for (const r of spec.rear || []) { const a = Object.keys(H.nodes).find(n => r.test(n));
    ok(!!a && (H.nodes[a].box||{c:H.nodes[a].p}).c[2] < H.box.c[2] - 0.1 * s[2], name + ': ' + r + ' is at the REAR (-Z)'); }
  for (const [r, n] of spec.count || []) { const c = Object.keys(H.nodes).filter(k => r.test(k)).length; ok(c >= n, name + ': ' + c + ' nodes matching ' + r + ' (at least ' + n + ')'); }
  ok(!BRANDS.test(H.text) && !BRANDS.test(L.text), name + ': no brand names inside the files');
  return H;
}
module.exports = { read, sliceWidth, checkModel, BRANDS };
