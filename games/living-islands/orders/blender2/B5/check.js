/* B5 CRAB DETAIL CHECK. node games/living-islands/orders/blender2/B5/check.js
   Compares with the crab the game uses now (assets/collector/world_robots/robot_bb1ec8a239_live.glb). */
const path = require('path'), { checkModel, read } = require('../../blender/shape_lib.js');
const A = path.resolve(__dirname, '../../../assets'); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++; };
const R = read(path.join(A, 'collector/world_robots/robot_bb1ec8a239_live.glb')), rs = R.box.size;
const band = i => [rs[i] * 0.9, rs[i] * 1.1];
const H = checkModel(path.join(A, 'robots/crab_v2'), 'crab_v2', { size: { x: band(0), y: band(1), z: band(2) }, tris: [20000, 3500],
  nodes: [{ re: /^head/ }, { re: /^arm_base/ }, { re: /^arm_tip/ }, { re: /^claw_l_jaw/ }, { re: /^claw_r_jaw/ }, { re: /^hopper/ }, { re: /^pack_claw_1/ }, { re: /^pack_claw_2/ }, { re: /^pto/ }],
  count: [[/^leg_\d/, 6]], front: [/^head/], rear: [/^pto/, /^hopper/] }, ok);
if (H) for (const k of Object.keys(R.nodes).filter(k => /^(chassis|head|arm_|claw_|leg_|hopper)/.test(k))) ok(k in H.nodes, 'crab_v2: keeps the part name ' + k + ' (the game moves parts by name)');
console.log(f ? 'RESULT FAIL (' + f + ')' : 'RESULT PASS'); process.exit(f ? 1 : 0);
