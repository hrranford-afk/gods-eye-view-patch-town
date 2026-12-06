/* THE NECK ARM AND THE EYE STALKS: still captures of the demo for looking at (not a pass/fail test). Headless chromium on software GL.
   Run: NODE_PATH=$(npm root -g) node tests/mounts-shots.mjs out=<dir> [bot=roller|crab] [q=low] [size=700x1000] [only=name,name]
   Each shot holds the demo on one step, runs the model on by a fixed time, picks a camera view and saves a PNG (device scale 1). */
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const OUT = arg('out', path.join(ROOT, 'shots/head/m1')), BOT = arg('bot', 'roller'), QL = arg('q', 'low'), [W, Hh] = arg('size', '700x1000').split('x').map(Number), only = arg('only', '');
/* [name, demo step, seconds run on, view] */
const CRAB = []; for (const [st, a] of [['round', 0], ['slot', 10]]) { for (const v of ['front', 'quarter', 'top']) { CRAB.push(['crab_' + st + '_down_' + v, 1 + a, 2, v]); CRAB.push(['crab_' + st + '_up_' + v, 2 + a, 2.5, v]); }
  CRAB.push(['crab_' + st + '_own_ways_front', 3 + a, 1.0, 'front']); CRAB.push(['crab_' + st + '_own_ways_quarter', 3 + a, 1.0, 'quarter']); CRAB.push(['crab_' + st + '_piece_and_tap_quarter', 5 + a, 2.5, 'quarter', 4 + a, 2]); CRAB.push(['crab_' + st + '_piece_and_tap_top', 5 + a, 2.5, 'top', 4 + a, 2]); CRAB.push(['crab_' + st + '_up_close', 2 + a, 2.5, 'close']); }
CRAB.push(['crab_round_roof_quarter', 9, 1, 'quarter'], ['crab_slot_roof_quarter', 16, 1, 'quarter'], ['crab_round_low_front', 7, 4, 'front'], ['crab_round_peek_quarter', 10, 6.5, 'quarter']);
const SHOTS = BOT === 'crab' ? [
  ['crab_standard_front', 0, 1, 'front'], ['crab_standard_quarter', 0, 1, 'quarter'], ['crab_standard_top', 0, 1, 'top'], ...CRAB
] : [
  ['roller_standard', 0, 1, 'quarter'], ['roller_standard_close', 0, 1, 'close'], ['roller_standard_side', 0, 1, 'side'], ['neck_rest', 1, 2, 'quarter'], ['neck_rest_close', 1, 2, 'close'], ['neck_rest_side', 1, 2, 'side'], ['neck_rest_back', 1, 2, 'back'],
  ['neck_scan_left', 2, .85, 'front'], ['neck_peer', 3, 3, 'quarter'], ['neck_peer_close', 3, 3, 'close'], ['neck_peer_top', 3, 3, 'top'], ['neck_peer_mid', 3, .55, 'quarter'], ['neck_refused', 4, .6, 'quarter'], ['neck_floor', 5, 2.2, 'side'], ['neck_floor_quarter', 5, 2.2, 'quarter'], ['neck_floor_mid', 5, .7, 'side'], ['neck_droop', 7, 4, 'side'], ['neck_pop', 8, .45, 'side', 7, 4], ['neck_roof_stays_folded', 10, 1.0, 'quarter'],
  ['camera_stowed', 11, 1.2, 'quarter'], ['camera_stowed_close', 11, 2.1, 'close'], ['camera_scan', 12, .8, 'quarter', 11, 1], ['camera_peer', 13, 1.5, 'quarter', 11, 1], ['camera_peer_close', 13, .5, 'close', 11, 1], ['camera_refused_close', 14, .5, 'close', 11, 1], ['camera_side', 13, 3, 'side', 11, 1]
];
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c = await browser.newContext({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1 }); if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text())) errs.push(m.text()); });
const PARK = arg('park', '');   /* park=neck (or camera, stalks, none): not the demo: the plain level with that fitted, the camera close on the roller where it is parked, and the measured heights */
if (PARK) {
  await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&q=' + QL + (PARK === 'none' ? '&fit=' : '&fit=' + PARK) + arg('extra', ''));
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && window.__mounts && __li.campstart && __li.campstart.rt() && __li.campstart.rt().node(1), null, { timeout: 900000 });
  fs.mkdirSync(OUT, { recursive: true });
  if (PARK !== 'none') { await p.waitForFunction(() => __mounts.ready(), null, { timeout: 900000 }); for (const v of ['yard', 'yardside']) { await p.evaluate(v2 => { __mounts.tell('roller', 'scan'); __mounts.parkCam('roller', v2); }, v); const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(n => window.__liFrames >= n + 4, f0, { timeout: 900000 }); await p.screenshot({ path: path.join(OUT, 'parked_' + PARK + '_' + v + '_' + W + '.png') }); } }
  else await p.screenshot({ path: path.join(OUT, 'parked_none_' + W + '.png') });
  console.log('parked', JSON.stringify(await p.evaluate(() => ({ roller: __mounts.parked('roller'), crab: __mounts.parked('crab'), units: __mounts.units().map(u => ({ type: u.type, mood: u.mood, room: u.room, stowed: u.stowed })), report: __mounts.report(), errs: __mounts.errs() }))), 'console', JSON.stringify(errs.slice(0, 4)));
  await browser.close(); process.exit(0);
}
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&q=' + QL + '&head=demo' + (BOT === 'crab' ? '&bot=crab' : ''));
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && window.__mounts && __mounts.ready() && __mounts.steps().length > 0, null, { timeout: 900000 });
fs.mkdirSync(OUT, { recursive: true }); const info = {};
for (const [name, step, secs, view, pre, preSecs] of SHOTS) {
  if (only && !only.split(',').includes(name)) continue;
  await p.evaluate(([i, s, v, pre, ps]) => { __mounts.view(v); if (pre !== undefined) { __mounts.demoHold(pre); __mounts.advance(ps); __mounts.demoStep(i); } else __mounts.demoHold(i); __mounts.advance(s); }, [step, secs, view, pre, preSecs]);
  const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(n => window.__liFrames >= n + 3, f0, { timeout: 900000 });
  await p.evaluate(s => { __mounts.advance(0); }, 0);
  await p.screenshot({ path: path.join(OUT, name + '_' + W + '.png') });
  info[name] = await p.evaluate(() => ({ cap: __mounts.caption(), units: __mounts.units().map(u => { const e = u.head || u.eye, t = u.target; let dot = null; if (t) { const d = [t[0] - e[0], t[1] - e[1], t[2] - e[2]], l = Math.hypot(d[0], d[1], d[2]); dot = (d[0] * u.face[0] + d[1] * u.face[1] + d[2] * u.face[2]) / l; } return { type: u.type, mood: u.mood, joints: u.joints, gaze: u.gaze, dot }; }), report: __mounts.report() }));
  console.log(name, JSON.stringify(info[name].units.map(u => u.mood + (u.dot === null ? '' : ' onTarget ' + u.dot.toFixed(3)) + ' ' + Object.keys(u.joints).map(k => k + ' ' + u.joints[k].toFixed(2)).join(' '))));
}
console.log('notes', JSON.stringify(await p.evaluate(() => __mounts.notes())), 'errors', JSON.stringify(await p.evaluate(() => __mounts.errs())), 'console', JSON.stringify(errs.slice(0, 4)));
await browser.close();
