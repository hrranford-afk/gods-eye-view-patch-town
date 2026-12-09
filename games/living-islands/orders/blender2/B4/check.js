/* B4 FINISHED BUILDINGS (far views) CHECK. node games/living-islands/orders/blender2/B4/check.js */
const path = require('path'), { checkModel } = require('../../blender/shape_lib.js');
const D = path.resolve(__dirname, '../../../assets/buildings'); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++; };
const S = {
  stone_store: { size: { x: [1.8, 2.8], y: [2.6, 3.4], z: [2.8, 3.9] }, tris: [6000, 800], nodes: [{ re: /^roof/ }, { re: /^front_header/ }], count: [[/^post/, 4], [/^panel/, 4]], above: [[/^roof|^panel/, /^post/]], higher: [[/^post_rear/, /^post_front/]], front: [/^front_header/] },
  stone_bin: { size: { long: [0.8, 2.5], y: [0.5, 1.5] }, tris: [3000, 500], count: [[/^wall/, 3]], front: [/^opening|^front/] },
  work_bench: { size: { long: [1.4, 3.0], y: [0.7, 1.1] }, tris: [2500, 400], nodes: [{ re: /^top/ }], count: [[/^leg/, 4]], above: [[/^top/, /^leg/]], heavy: { axis: 'y', end: 'top', ratio: 1.2, what: 'bench top' } },
};
for (const [n, s] of Object.entries(S)) checkModel(path.join(D, n), n, s, ok);
console.log(f ? 'RESULT FAIL (' + f + ')' : 'RESULT PASS'); process.exit(f ? 1 : 0);
