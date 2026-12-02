/* polish.js: the pure rules of the look polish (no DOM, no GL). Run: node games/living-islands/tests/polish-test.js */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
await import(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'polish.js'));
const C = globalThis.LI_POLISH_CORE;
let n = 0, fails = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
ok(!!C && !globalThis.LI_POLISH, 'in node only the pure rules load (no page object)');

/* (1) tilt-shift for low cameras */
ok(C.tiltBlurK(.2) === 0 && C.tiltBlurK(.3) === 0, 'step 1: no blur at eye level (phi .2 to .3)');
ok(C.tiltBlurK(.93) <= .35 + 1e-9 && C.tiltBlurK(.93) > 0, 'step 1: a high camera keeps a mild blur (' + C.tiltBlurK(.93).toFixed(2) + ', was 1.0)');
let mono = true, prev = -1; for (let p = .1; p <= 1.5; p += .01) { const k = C.tiltBlurK(p); if (k < prev - 1e-12) mono = false; prev = k; }
ok(mono, 'step 1: the blur grows smoothly with the camera height (no pop)');
/* (2) smoke */
{
  let kept = 0; for (let i = 0; i < 40; i++) if (C.smokeKeep(i)) kept++;
  ok(kept === 16, 'step 2: 16 of the 40 smoke points are kept (was 40), got ' + kept);
  const phases = []; for (let i = 0; i < 40; i++) if (C.smokeKeep(i)) phases.push(i / 40); const gaps = phases.slice(1).map((x, i) => x - phases[i]);
  ok(Math.max.apply(null, gaps) <= .076 && phases[0] < .05 && phases[phases.length - 1] > .9, 'step 2: the kept points still fill the whole column from base to tip (largest gap ' + Math.max.apply(null, gaps).toFixed(3) + ')');
  ok(C.SMOKE.sizeK < .5 && C.SMOKE.alphaK < .8, 'step 2: smaller (x' + C.SMOKE.sizeK + ') and thinner (x' + C.SMOKE.alphaK + ')');
  const f = { x: 10, y: 2, z: -4 };
  for (const [cx, cz] of [[10, 26], [-20, -4], [40, 30], [10, -34]]) {
    const top = C.smokePoint(.95, .5, f, cx, cz); const dx = f.x - cx, dz = f.z - cz, L = Math.hypot(dx, dz); const along = ((top.x - f.x) * dx + (top.z - f.z) * dz) / L;
    ok(along > 4 && Math.abs(top.y - (f.y + 1 + .95 * C.SMOKE.rise)) < 1e-9, 'step 2: with the camera at (' + cx + ',' + cz + ') the tip leans ' + along.toFixed(1) + ' m away from it and rises ' + (top.y - f.y - 1).toFixed(1) + ' m');
  }
  const base = C.smokePoint(0, .5, f, 0, 0); ok(Math.hypot(base.x - f.x, base.z - f.z) < .3 && Math.abs(base.y - (f.y + 1)) < 1e-9, 'step 2: the plume starts at the fire');
  const near = C.smokePoint(.9, .5, f, f.x + .5, f.z); ok(isFinite(near.x) && isFinite(near.z), 'step 2: a camera on top of the fire gives finite points');
}
console.log(fails ? fails + ' of ' + n + ' FAILED' : n + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);
