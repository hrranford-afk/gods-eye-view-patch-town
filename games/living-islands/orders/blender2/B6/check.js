/* B6 CLIFF RAILWAY KIT CHECK. node games/living-islands/orders/blender2/B6/check.js
   The track runs along Z (front = uphill = +Z). */
const path = require('path'), { checkModel } = require('../../blender/shape_lib.js');
const D = path.resolve(__dirname, '../../../assets/rail'); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++; };
const S = {
  sleeper: { size: { x: [1.0, 1.4], y: [0.08, 0.20], z: [0.15, 0.30] }, tris: [600, 100], nodes: [{ re: /^hold/ }] },
  rail_length: { size: { z: [4.9, 5.1], y: [0.06, 0.16], x: [0.04, 0.12] }, tris: [800, 100], nodes: [{ re: /^hold_a/ }, { re: /^hold_b/ }] },
  fishplate: { size: { long: [0.3, 0.7] }, tris: [400, 80], nodes: [{ re: /^hold/ }], count: [[/^bolt/, 4]] },
  spike: { size: { y: [0.08, 0.20] }, tris: [300, 60], heavy: { axis: 'y', end: 'top', ratio: 1.5, what: 'spike head (point at the bottom)' } },
  wagon: { size: { x: [0.8, 1.4], y: [0.4, 1.0], z: [1.2, 2.2] }, tris: [3000, 400], nodes: [{ re: /^bed/ }, { re: /^hitch/ }], count: [[/^wheel/, 4], [/^strap_point/, 4]], above: [[/^bed/, /^wheel/]], front: [/^hitch/] },
  winch_frame: { size: { y: [0.8, 2.0] }, tris: [3000, 400], nodes: [{ re: /^drum/ }, { re: /^brake/ }, { re: /^sheave/ }], count: [[/^anchor/, 2]], above: [[/^sheave/, /^drum/]] },
};
for (const [n, s] of Object.entries(S)) checkModel(path.join(D, n), n, s, ok);
console.log(f ? 'RESULT FAIL (' + f + ')' : 'RESULT PASS'); process.exit(f ? 1 : 0);
