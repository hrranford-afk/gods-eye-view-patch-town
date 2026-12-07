/* BLENDER PROPS CHECK. Run: node games/living-islands/orders/blender/check.js
   Strict: reads each .glb itself (no trust in README numbers). */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'), P = path.join(ROOT, 'assets', 'props');
// name: [min size m, max size m] for the longest side, and must-have hold point
const WANT = { hoe: [1.0, 1.6], rake: [1.0, 1.6], driver: [0.15, 0.45], grip: [0.10, 0.40], flower_pot: [0.12, 0.40] };
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function glb(file) {
  const b = fs.readFileSync(file); if (b.readUInt32LE(0) !== 0x46546C67) throw new Error('not a glb');
  const len = b.readUInt32LE(12), J = JSON.parse(b.slice(20, 20 + len).toString('utf8'));
  let tris = 0, min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9], names = [];
  for (const n of J.nodes || []) names.push(n.name || '');
  for (const m of J.meshes || []) for (const p of m.primitives) {
    if ((p.mode ?? 4) !== 4) continue;
    const a = p.indices != null ? J.accessors[p.indices] : J.accessors[p.attributes.POSITION];
    tris += a.count / 3;
    const pos = J.accessors[p.attributes.POSITION];
    if (pos.min) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], pos.min[i]); max[i] = Math.max(max[i], pos.max[i]); }
  }
  const size = max.map((v, i) => v - min[i]);
  return { tris, size, names, text: JSON.stringify(J).toLowerCase() };
}
const BRANDS = /stanley|bosch|makita|dewalt|black ?& ?decker|ryobi|husqvarna|stihl|fiskars|spear ?& ?jackson|wolf.?garten/;
for (const [name, [lo, hi]] of Object.entries(WANT)) {
  const d = path.join(P, name);
  const hiF = path.join(d, name + '.glb'), loF = path.join(d, name + '_low.glb'), rd = path.join(d, 'README.md');
  ok(fs.existsSync(hiF) && fs.existsSync(loF) && fs.existsSync(rd), name + ': has ' + name + '.glb, ' + name + '_low.glb and README.md');
  if (!fs.existsSync(hiF) || !fs.existsSync(loF)) continue;
  let H, L; try { H = glb(hiF); L = glb(loF); } catch (e) { ok(false, name + ': reads as glb (' + e.message + ')'); continue; }
  const long = Math.max(...H.size);
  ok(long >= lo && long <= hi, name + ': real size, longest side ' + long.toFixed(3) + ' m within ' + lo + '-' + hi);
  ok(Math.abs(Math.max(...L.size) - long) < 0.05 * long + 0.005, name + ': low version same size as detailed');
  ok(H.tris > 0 && H.tris <= 1500, name + ': detailed triangles ' + H.tris + ' (1..1500)');
  ok(L.tris > 0 && L.tris <= 300 && L.tris < H.tris, name + ': low triangles ' + L.tris + ' (1..300, fewer than detailed)');
  ok(H.names.some(n => /^hold/i.test(n)), name + ': has a node named hold* (where the robot grips it)');
  ok(!BRANDS.test(H.text) && !BRANDS.test(L.text), name + ': no brand names inside the files');
}
console.log(fails ? 'RESULT FAIL (' + fails + ')' : 'RESULT PASS'); process.exit(fails ? 1 : 0);
