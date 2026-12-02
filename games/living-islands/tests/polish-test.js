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
console.log(fails ? fails + ' of ' + n + ' FAILED' : n + ' of ' + n + ' checks passed');
process.exit(fails ? 1 : 0);
