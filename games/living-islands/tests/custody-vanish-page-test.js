/* g-vanish regression: with &custody=1&polish=1&gfx=1 the marked plank, its yard bench (two sleepers) and the lining bracket were NOT DRAWN.
   Cause: &gfx=1 may switch the quality tier at attach time, setQuality() rebuilds the scene (a new THREE.Scene), and the gift modules had already taken the old one:
   the gift root (with the custody plank, bench and bracket inside) hung in a scene nobody renders. Same for a live tier change (Auto stepping, the Low/High buttons).
   This test finds the scene the renderer REALLY draws (a hook on renderer.render with the perspective camera) and checks, from the page's own handles, that the plank,
   a sleeper and the bracket are inside it and not hidden, on the yard bench, for every flag combination and after live tier switches. No quality is forced (no &q=), so the rebuild happens.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/custody-vanish-page-test.js   (not from a directory whose path contains "story")
   Headless chromium, software GL: not a device. */
import { launch, ROOT } from './shoot.js';
import fs from 'node:fs';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const { browser } = await launch();
const HOOK = () => {
  window.__scenes = [];
  const iv = setInterval(() => {
    if (window.THREE && THREE.WebGLRenderer && !THREE.WebGLRenderer.__h) {
      const O = THREE.WebGLRenderer;
      const N = function (...a) { const r = new O(...a); const o = r.render; r.render = function (s, c) { if (s && s.isScene && c && c.isPerspectiveCamera) { window.__lastScene = s; if (window.__scenes.indexOf(s) < 0) window.__scenes.push(s); } return o.apply(this, arguments); }; return r; };
      N.__h = 1; N.prototype = O.prototype; Object.keys(O).forEach(k => { N[k] = O[k]; }); THREE.WebGLRenderer = N; clearInterval(iv);
    }
  }, 1);
};
const LIVE = () => {   /* what is in the scene the renderer draws */
  const live = window.__lastScene; if (!live) return { noScene: true };
  const inLive = o => { for (; o; o = o.parent) if (o === live) return true; return false; };
  const shown = o => { for (; o; o = o.parent) if (o.visible === false) return false; return true; };
  const find = n => { let r = null; live.traverse(o => { if (o.name === n && !r) r = o; }); return r; };
  const m = __custody.mesh(), sl = find('sleeper'), br = find('lining_bracket');
  return { scenes: window.__scenes.length, plank: inLive(m), plankShown: shown(m), sleeper: !!sl && inLive(sl), sleeperShown: !!sl && shown(sl), bracket: !!br && inLive(br), bracketShown: !!br && shown(br), gift: !!find('gift_day'), boat: !!find('boat_drive'), place: __custody.state().place };
};
async function run(extra, label, live) {
  const c2 = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const local = process.env.THREE_JS || '/tmp/three.js'; if (fs.existsSync(local)) await c2.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
  await c2.addInitScript(HOOK);
  const p = await c2.newPage(); p.setDefaultTimeout(240000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + ROOT + '/islands_look.html?game=gift&device=ipad&custody=1' + extra);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); await p.waitForTimeout(2500);
  const S = f => p.evaluate(f);
  const check = async (tag) => {
    await p.waitForTimeout(800); const r = await S(LIVE);
    ok(!r.noScene && r.plank && r.plankShown && r.sleeper && r.sleeperShown && r.bracket && r.gift && r.boat, label + ' ' + tag + ': plank, sleeper, bracket, gift root and boat group are in the scene the renderer draws, plank and sleeper shown ' + JSON.stringify(r));
  };
  await check('on the water');
  if (live) { await S(() => __li.setQuality('low')); await check('after a live switch to Low'); await S(() => __li.setQuality('high')); await check('after a live switch back to High'); }
  await S(() => { const f = __gift.phys().floats().find(f => f.id === __custody.state().pose.floatId); __boat.teleport(f.x, f.z, 0, 'drive'); __gift.phys().advance(.6); });
  await S(() => { const l = __boat.landings().find(l => l.id === 'beach'); __boat.teleport(l.berth.x, l.berth.z, l.berth.yaw, 'drive'); __gift.phys().advance(.3); __boat.dockHere(); __boat.advance(2); __boat.unload(); __gift.closeCard(); __gift.phys().advance(2); });
  await S(() => { __custody.startCarryUp(true); __gift.phys().advance(60); });
  await p.waitForTimeout(1500);
  const r = await S(LIVE); ok(r.place === 'yard_bay', label + ': the ledger says yard_bay (' + r.place + ')');
  await check('on the yard bench');
  await S(() => { __gift.phys().forceBuild('cistern', 3); });   /* the lining stage: the bracket is laid */
  await p.waitForTimeout(1500);
  const b = await S(LIVE); ok(b.bracket && b.bracketShown, label + ': the lining bracket is in the live scene and shown at the lining stage ' + JSON.stringify(b));
  ok(errs.length === 0, label + ': no page error ' + (errs[0] || ''));
  await c2.close();
}
await run('', 'no flags', false);
await run('&polish=1', 'polish only', false);
await run('&gfx=1', 'gfx only', true);
await run('&polish=1&gfx=1', 'polish + gfx', true);
await browser.close();
console.log(fails ? 'FAILED ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
