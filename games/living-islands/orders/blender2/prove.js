/* PROOF that the B2-B5 checks catch wrong shapes. node games/living-islands/orders/blender2/prove.js
   Builds tiny box models (right and wrong) in a temp folder and runs the shape rules on them. */
const fs = require('fs'), os = require('os'), path = require('path'), { checkModel } = require('../blender/shape_lib.js');
function glb(file, boxes) { // boxes: [{name, mn:[x,y,z], mx:[x,y,z]}]
  const pos = [], idx = [], nodes = [], meshes = [], acc = [], views = []; let off = 0, ioff = 0;
  const F = [[0,1,2,0,2,3],[4,6,5,4,7,6],[0,4,5,0,5,1],[1,5,6,1,6,2],[2,6,7,2,7,3],[3,7,4,3,4,0]];
  boxes.forEach((b, i) => { const [a, c] = [b.mn, b.mx]; const v = [[a[0],a[1],a[2]],[c[0],a[1],a[2]],[c[0],c[1],a[2]],[a[0],c[1],a[2]],[a[0],a[1],c[2]],[c[0],a[1],c[2]],[c[0],c[1],c[2]],[a[0],c[1],c[2]]];
    const base = pos.length / 3; v.forEach(p => pos.push(...p)); F.flat().forEach(k => idx.push(k));
    acc.push({ bufferView: 0, byteOffset: base * 12, componentType: 5126, count: 8, type: 'VEC3', min: a, max: c });
    acc.push({ bufferView: 1, byteOffset: i * 72, componentType: 5123, count: 36, type: 'SCALAR' });
    meshes.push({ primitives: [{ attributes: { POSITION: 2 * i }, indices: 2 * i + 1 }] }); nodes.push({ name: b.name, mesh: i }); });
  const P = Buffer.from(new Float32Array(pos).buffer), I = Buffer.from(new Uint16Array(idx).buffer), bin = Buffer.concat([P, I, Buffer.alloc((4 - (P.length + I.length) % 4) % 4)]);
  const J = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors: acc, buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: P.length }, { buffer: 0, byteOffset: P.length, byteLength: I.length }] };
  let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
  const h = Buffer.alloc(12); h.writeUInt32LE(0x46546C67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4E4F534A, 4); const c2 = Buffer.alloc(8); c2.writeUInt32LE(bin.length, 0); c2.writeUInt32LE(0x004E4942, 4);
  fs.writeFileSync(file, Buffer.concat([h, c1, js, c2, bin])); }
const flip = bs => bs.map(b => ({ name: b.name, mn: [b.mn[0], H - b.mx[1], b.mn[2]], mx: [b.mx[0], H - b.mn[1], b.mx[2]] }));
let H = 1.0, bad = 0; const T = fs.mkdtempSync(path.join(os.tmpdir(), 'shape-'));
function run(label, name, spec, boxes, wantPass) { const d = path.join(T, label, name); fs.mkdirSync(d, { recursive: true });
  glb(path.join(d, name + '.glb'), boxes); glb(path.join(d, name + '_low.glb'), boxes); fs.writeFileSync(path.join(d, 'README.md'), 'x');
  let f = [], spec2 = Object.assign({ tris: [1500, 300] }, spec); checkModel(d, name, spec2, (c, m) => { if (!c) f.push(m); });
  // low must have fewer tris: ignore that one rule for the proof (same boxes used for both)
  f = f.filter(m => !/low triangles/.test(m)); const pass = !f.length;
  console.log((pass === wantPass ? 'OK   ' : 'WRONG') + ' ' + label + ': expected ' + (wantPass ? 'PASS' : 'FAIL') + ', got ' + (pass ? 'PASS' : 'FAIL: ' + f[0])); if (pass !== wantPass) bad++; }
// sapling: thin stem, wide crown on top
H = 1.0; const sap = [{ name: 'root', mn: [-.02, 0, -.02], mx: [.02, .05, .02] }, { name: 'stem', mn: [-.02, 0, -.02], mx: [.02, .7, .02] }, { name: 'crown', mn: [-.3, .7, -.3], mx: [.3, 1.0, .3] }];
const sapS = { size: { y: [0.5, 1.5] }, heavy: { axis: 'y', end: 'top', ratio: 2 }, nodes: [{ re: /^root/, along: { axis: 'y', f: [0, 0.1] } }] };
run('sapling_right', 'sapling', sapS, sap, true);
run('sapling_upside_down', 'sapling', sapS, flip(sap), false);
run('sapling_floating', 'sapling', sapS, sap.map(b => ({ name: b.name, mn: [b.mn[0], b.mn[1] + .3, b.mn[2]], mx: [b.mx[0], b.mx[1] + .3, b.mx[2]] })), false);
run('sapling_lying_down', 'sapling', sapS, sap.map(b => ({ name: b.name, mn: [b.mn[1] - .5, 0, b.mn[2] + .3], mx: [b.mx[1] - .5, b.mx[0] + .3, b.mx[2] + .3] })), false);
// rake standing: handle below, wide head at the top (the 2-bit's upside-down rake must fail)
H = 1.5; const rake = [{ name: 'handle', mn: [-.015, 0, -.015], mx: [.015, 1.42, .015] }, { name: 'head', mn: [-.2, 1.42, -.03], mx: [.2, 1.5, .03] }, { name: 'hold', mn: [-.01, .7, -.01], mx: [.01, .72, .01] }];
const rakeS = { size: { y: [1.0, 1.6] }, heavy: { axis: 'y', end: 'top', ratio: 2, what: 'rake head' }, nodes: [{ re: /^hold/, along: { axis: 'y', f: [0.3, 0.7] } }] };
run('rake_right', 'rake', rakeS, rake, true);
run('rake_upside_down', 'rake', rakeS, flip(rake), false);
// stone store: rear posts higher than front, front header at +Z
H = 3; const st = [{ name: 'post_front_l', mn: [-1, 0, 1.4], mx: [-.9, 2.1, 1.5] }, { name: 'post_front_r', mn: [.9, 0, 1.4], mx: [1, 2.1, 1.5] }, { name: 'post_rear_l', mn: [-1, 0, -1.5], mx: [-.9, 2.9, -1.4] }, { name: 'post_rear_r', mn: [.9, 0, -1.5], mx: [1, 2.9, -1.4] }, { name: 'front_header', mn: [-1, 2.0, 1.4], mx: [1, 2.2, 1.6] }, { name: 'roof', mn: [-1.1, 2.2, -1.6], mx: [1.1, 3.0, 1.6] }, { name: 'panel_1', mn: [-1, 2.9, -1], mx: [-.5, 3, 1] }, { name: 'panel_2', mn: [-.5, 2.9, -1], mx: [0, 3, 1] }, { name: 'panel_3', mn: [0, 2.9, -1], mx: [.5, 3, 1] }, { name: 'panel_4', mn: [.5, 2.9, -1], mx: [1, 3, 1] }];
const stS = { size: { x: [1.8, 2.8], y: [2.6, 3.4], z: [2.8, 3.9] }, count: [[/^post/, 4], [/^panel/, 4]], above: [[/^roof|^panel/, /^post/]], higher: [[/^post_rear/, /^post_front/]], front: [/^front_header/] };
run('store_right', 'stone_store', stS, st, true);
run('store_back_to_front', 'stone_store', stS, st.map(b => ({ name: b.name, mn: [b.mn[0], b.mn[1], -b.mx[2]], mx: [b.mx[0], b.mx[1], -b.mn[2]] })), false);
run('store_upside_down', 'stone_store', stS, (H = 3, flip(st)), false);
console.log(bad ? 'PROOF FAILED (' + bad + ')' : 'PROOF OK: right models pass, upside-down / floating / lying / back-to-front fail');
process.exit(bad ? 1 : 0);
