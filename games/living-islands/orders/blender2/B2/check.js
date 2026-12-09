/* B2 RIGGING KIT CHECK. node games/living-islands/orders/blender2/B2/check.js */
const path = require('path'), { checkModel } = require('../../blender/shape_lib.js');
const D = path.resolve(__dirname, '../../../assets/kit'); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++; };
const S = {
  claw_clamp: { size: { long: [0.12, 0.40] }, tris: [1500, 300], nodes: [{ re: /^hold/ }, { re: /^jaw_a/ }, { re: /^jaw_b/ }] },
  snatch_block: { size: { long: [0.12, 0.35] }, tris: [1500, 300], nodes: [{ re: /^hold/ }, { re: /^sheave/ }, { re: /^eye/, along: { axis: 'y', f: [0.75, 1] } }], above: [[/^eye/, /^sheave/]] },
  hook_sling: { size: { y: [0.4, 1.2] }, tris: [1500, 300], nodes: [{ re: /^ring/, along: { axis: 'y', f: [0.85, 1] } }, { re: /^hook_a/, along: { axis: 'y', f: [0, 0.2] } }, { re: /^hook_b/, along: { axis: 'y', f: [0, 0.2] } }], above: [[/^ring/, /^hook_a/]], heavy: { axis: 'y', end: 'bottom', ratio: 1.5, what: 'two sling legs spread to two hooks' } },
  chock: { size: { long: [0.15, 0.50], y: [0.04, 0.20] }, tris: [800, 200], nodes: [{ re: /^hold/ }] },
  winch_drum: { size: { long: [0.25, 0.70] }, tris: [2500, 400], nodes: [{ re: /^drum/ }, { re: /^brake/ }, { re: /^dock/ }] },
  trestle: { size: { x: [0.8, 1.6], y: [0.6, 1.2] }, tris: [1500, 300], nodes: [{ re: /^beam/ }], count: [[/^leg/, 4]], above: [[/^beam/, /^leg/]], heavy: { axis: 'y', end: 'bottom', ratio: 1.15, what: 'splayed legs' } },
};
for (const [n, s] of Object.entries(S)) checkModel(path.join(D, n), n, s, ok);
console.log(f ? 'RESULT FAIL (' + f + ')' : 'RESULT PASS'); process.exit(f ? 1 : 0);
