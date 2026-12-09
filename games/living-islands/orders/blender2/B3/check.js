/* B3 ISLAND PIECES CHECK. node games/living-islands/orders/blender2/B3/check.js */
const path = require('path'), { checkModel } = require('../../blender/shape_lib.js');
const D = path.resolve(__dirname, '../../../assets/island'); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++; };
const S = {
  rock_small: { size: { long: [0.2, 0.6] }, tris: [800, 150], nodes: [{ re: /^hold/ }] },
  rock_big: { size: { long: [0.8, 2.0], y: [0.4, 1.4] }, tris: [2000, 300] },
  driftwood_plank: { size: { long: [1.5, 3.0], y: [0.02, 0.12] }, tris: [800, 150], nodes: [{ re: /^hold/ }] },
  jetty_pile: { size: { y: [2.0, 4.0], x: [0.15, 0.40], z: [0.15, 0.40] }, tris: [800, 150], heavy: { axis: 'y', end: 'bottom', ratio: 0, what: 'pointed foot is at the BOTTOM: the top end must be WIDER than the foot' } },
  dune_grass: { size: { y: [0.15, 0.6] }, tris: [1200, 200], heavy: { axis: 'y', end: 'top', ratio: 1.5, what: 'blades fanning out' } },
  sapling: { size: { y: [0.5, 1.5] }, tris: [1500, 250], heavy: { axis: 'y', end: 'top', ratio: 2, what: 'leafy crown' }, nodes: [{ re: /^root/, along: { axis: 'y', f: [0, 0.1] } }] },
};
// jetty pile: special: pointed foot -> top end wider than bottom end
const { read, sliceWidth } = require('../../blender/shape_lib.js'); const fs = require('fs');
for (const [n, s] of Object.entries(S)) { const H = checkModel(path.join(D, n), n, n === 'jetty_pile' ? Object.assign({}, s, { heavy: null }) : s, ok);
  if (n === 'jetty_pile' && H) { const top = sliceWidth(H, 1, 0.9, 1), foot = sliceWidth(H, 1, 0, 0.05); ok(top > 1.5 * foot, 'jetty_pile: pointed foot at the bottom (top width ' + top.toFixed(3) + ' > 1.5 x foot ' + foot.toFixed(3) + '; catches upside down)'); } }
console.log(f ? 'RESULT FAIL (' + f + ')' : 'RESULT PASS'); process.exit(f ? 1 : 0);
