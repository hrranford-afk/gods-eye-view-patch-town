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
/* (3) grade */
{
  const grass = [.30, .38, .12], sand = [.55, .50, .40], shade = [.06, .08, .09], sky = [.5, .6, .8];   /* linear-ish display colours: a yellow-green ground, sand, a shadow, sky */
  const g0 = grass[1] / grass[0], g1 = C.grade(grass)[1] / C.grade(grass)[0];
  ok(g1 < g0 * .98, 'step 3: the ground is less yellow-green: G/R of grass ' + g0.toFixed(2) + ' to ' + g1.toFixed(2));
  const w0 = sand[0] / sand[2], w1 = C.grade(sand)[0] / C.grade(sand)[2];
  ok(w1 > w0 * 1.05, 'step 3: highlights are warmer: R/B of sand ' + w0.toFixed(2) + ' to ' + w1.toFixed(2));
  const s1 = C.grade(shade); ok(s1[2] / s1[0] > shade[2] / shade[0] * .98 && s1[2] >= shade[2] * .8, 'step 3: shadows stay cool (B/R ' + (shade[2] / shade[0]).toFixed(2) + ' to ' + (s1[2] / s1[0]).toFixed(2) + ')');
  const off = C.grade(grass, { warm: 0, greenCut: 0, sat: 0 }); ok(off.every((v, i) => Math.abs(v - grass[i]) < 1e-9), 'step 3: with every strength at 0 the colour is unchanged');
  let inRange = true, mono = true; for (let l = 0; l <= 1.0001; l += .05) { const o = C.grade([l, l * .9, l * .8]); if (o.some(v => v < 0 || v > 1)) inRange = false; }
  const ramp = []; for (let l = 0; l <= 1.0001; l += .02) ramp.push(C.grade([l, l, l])[1]); for (let i = 1; i < ramp.length; i++) if (ramp[i] < ramp[i - 1] - 1e-9) mono = false;
  ok(inRange && mono, 'step 3: output stays inside 0..1 and the grey ramp stays monotonic (no banding or reversal)');
  const lumIn = grass[0] * .3 + grass[1] * .59 + grass[2] * .11, lumOut = (a => a[0] * .3 + a[1] * .59 + a[2] * .11)(C.grade(grass)); ok(Math.abs(lumOut / lumIn - 1) < .12, 'step 3: brightness stays within 12 percent (' + (lumOut / lumIn).toFixed(2) + ')');
}
/* gentler defaults */
ok(C.GRADE.warm <= .5 && C.GRADE.greenCut <= .06, 'grade defaults are about half of the first try (warm ' + C.GRADE.warm + ', green cut ' + C.GRADE.greenCut + ')');
/* (4) low camera */
{
  const L = C.LOW;
  ok(L.phi >= .18 && L.phi <= .32 && L.fov >= 38 && L.fov <= 42, 'step 4: low camera phi ' + L.phi + ', fov ' + L.fov);
  const a = C.lowView({ phi: .9, dist: 62 }); ok(a.phi >= L.phiMin && a.phi <= L.phiMax && a.dist <= L.distMax, 'step 4: the opening view (phi .9, dist 62) becomes phi ' + a.phi + ', dist ' + a.dist);
  const b = C.lowView({ phi: .2, dist: 22 }); ok(b.phi === .2 && b.dist === 22, 'step 4: a view already low is kept (frameDock: dist 22)');
  const c = C.lowView({ phi: .05, dist: 5 }); ok(c.phi === L.phiMin, 'step 4: never below the page clamp (phi .2)');
  const d = C.lowView({}); ok(isFinite(d.phi) && isFinite(d.dist), 'step 4: a view without phi or dist still gives numbers');
}
console.log(fails ? fails + ' of ' + n + ' FAILED' : n + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);
