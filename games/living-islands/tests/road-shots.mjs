/* ROAD WORK PARTS: the capture script (road.js). Headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/road-shots.mjs [out=DIR] [only=set,set]      one at a time; each set loads the page once
   Sets: scoop (dig, carry, tip: three frames each of the second cycle), parts (each part fitted by flag on the roller, held at the demo site: quarter and side), collector (hitch, trailer and hopper by flag on the collector),
         demo (the demo's steps at 700x1000 with q=low), wide (three of them at 1180x820). The demo is run on between pictures with __road.runTo (no waiting). */
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const OUT = path.resolve(arg('out', path.join(ROOT, 'shots/road/r1'))), ONLY = arg('only', ''); fs.mkdirSync(OUT, { recursive: true });
const H = '?game=gift&level=1&q=low&road=demo&roadhold=1&fit=', D = '?game=gift&level=1&road=demo&q=low';
const SETS = {
  parts: { size: [700, 1000], pages: [
    [H + 'hopper,spreader', [['hopper_spreader_quarter', '__road.view("quarter")'], ['hopper_spreader_side', '__road.view("side")'], ['hopper_spreader_rear', '__road.view("rear")']]],
    [H + 'blade', [['blade_quarter', '__road.view("frontq")'], ['blade_side', '__road.view("side")'], ['blade_lowered_tilted_front', '__road.view("front"); __road.joint("roller","front_blade","lift",0); __road.joint("roller","front_blade","tilt",.26); __road.run(3)']]],
    [H + 'rake', [['rake_quarter', '__road.view("frontq")'], ['rake_lowered_side', '__road.view("side"); __road.joint("roller","edging_rake","lift",0); __road.run(3)']]],
    [H + 'hitch,trailer', [['roller_hitch_trailer_quarter', '__road.view("quarter")'], ['roller_hitch_trailer_side', '__road.view("side")'], ['roller_hitch_close', '__road.zoom(.42)']]]] },
  collector: { size: [700, 1000], pages: [
    [H + 'collector:hopper,collector:spreader,collector:blade&bot=collector', [['collector_hopper_spreader_blade_quarter', '__road.view("quarter")'], ['collector_hopper_spreader_blade_side', '__road.view("side")'], ['collector_hopper_spreader_blade_front', '__road.view("frontq")']]],
    [H + 'collector:hitch,collector:trailer&bot=collector', [['collector_hitch_trailer_quarter', '__road.view("quarter")'], ['collector_hitch_close', '__road.zoom(.42)']]]] },
  demo: { size: [700, 1000], pages: [
    [D, [['demo_a_standard', '__road.run(1)'], ['demo_b_fitted', '__road.runTo("b"); __road.run(2)'], ['demo_c_scoop_in_pile', '__road.runTo("c_dig"); __road.run(.4)'], ['demo_c_scoop_over_hopper', '__road.runTo("c_tip"); __road.run(.4)'], ['demo_c_loaded', '__road.runTo("d")'],
      ['demo_d_strip_being_laid', '__road.run(7)'], ['demo_d_strip_laid', '__road.runTo("e")'], ['demo_e_rolling_back', '__road.run(9)'], ['demo_e_strip_rolled', '__road.runTo("e_done"); __road.run(1.5)'], ['demo_e_strip_rolled_side', '__road.view("side")'],
      ['demo_f1_refused', '__road.view(""); __road.runTo("f1"); __road.run(2)'], ['demo_f2_hitched', '__road.runTo("f3"); __road.run(.1)'], ['demo_f3_mid_corner', '__road.runTo("f3corner"); __road.run(4.2)'], ['demo_f3_mid_corner_top', '__road.view("top")'], ['demo_f3_after_corner', '__road.view(""); __road.runTo("end")']]]] },
  scoop: { size: [700, 1000], pages: [
    [D, [['scoop_dig_1', '__road.zoom(.92); __road.runTo("c_dig"); __road.run(.2)'], ['scoop_dig_2', '__road.run(.2)'], ['scoop_dig_3', '__road.runTo("c_carry"); __road.run(.2)'], ['scoop_carry_1', '__road.run(.45)'], ['scoop_carry_2', '__road.run(.45)'], ['scoop_carry_3', '__road.run(.45)'],
      ['scoop_tip_1', '__road.runTo("c_tip"); __road.run(.3)'], ['scoop_tip_2', '__road.run(.15)'], ['scoop_tip_3', '__road.run(.2)'], ['scoop_site_and_gap', '__road.zoom(1); __road.run(.1)']]]] },
  wide: { size: [1180, 820], pages: [
    [D.replace('&q=low', ''), [['wide_c_scoop_over_hopper', '__road.runTo("c_tip"); __road.run(.4)'], ['wide_d_strip_being_laid', '__road.runTo("d"); __road.run(7)'], ['wide_f3_mid_corner', '__road.runTo("f3corner"); __road.run(4.2)']]]] }
};
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
for (const name of Object.keys(SETS)) { if (ONLY && !ONLY.split(',').includes(name)) continue; const S = SETS[name];
  for (const [qs, shots] of S.pages) {
    const c = await browser.newContext({ viewport: { width: S.size[0], height: S.size[1] } }); if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
    const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text())) errs.push(m.text()); });
    await p.goto('file://' + ROOT + '/islands_look.html' + qs); await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && window.__road && __road.ready(), null, { timeout: 900000 }); await p.evaluate(() => __road.freeze(true));   /* the pictures are taken with time held; the demo is run on by hand between them */
    for (const [shot, js] of shots) { await p.evaluate(js); const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + 3, { timeout: 900000 });
      const file = path.join(OUT, shot + '_' + S.size[0] + '.png'); await p.screenshot({ path: file }); const st = await p.evaluate(() => ({ cap: __road.caption(), count: __road.countLine(), errs: __road.errs(), notes: __road.notes(), res: __road.results().filter(r => !r.ok).map(r => r.text) }));
      console.log(shot + ' | ' + st.cap + ' | ' + st.count + (st.errs.length ? ' | ERRS ' + st.errs.join('; ') : '') + (st.notes.length ? ' | notes ' + st.notes.join('; ') : '') + (st.res.length ? ' | refused ' + st.res.join('; ') : '') + ' | ' + Math.round(fs.statSync(file).size / 1024) + ' KB'); }
    if (errs.length) console.log('console errors: ' + errs.slice(0, 3).join(' | ')); await c.close(); } }
await browser.close();
