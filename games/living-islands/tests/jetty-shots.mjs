/* JETTY BY FITTING: the capture script (jetty_fit.js). Headless chromium on software GL (swiftshader), not a device.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/jetty-shots.mjs [out=DIR] [only=demo,wide] [upto=N]      one at a time; each set loads the page once
   Sets: demo (every step at 700x1000 with q=low), wide (four of them at 1180x820). The demo is run on between pictures with __jetty.runTo (no waiting). */
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const OUT = path.resolve(arg('out', path.join(ROOT, 'shots/jetty/f1'))), ONLY = arg('only', ''), UPTO = Number(arg('upto', 99)); fs.mkdirSync(OUT, { recursive: true });
const D = '?game=gift&level=1&jetty=demo&q=low';
const STEPS = [['01_set_out', '__jetty.run(1)'], ['02_gripped', '__jetty.runTo("held"); __jetty.run(1)'], ['03_carried', '__jetty.runTo("carry"); __jetty.run(2.2)'], ['04_lowered_on_both_bearers', '__jetty.runTo("lowered"); __jetty.run(1)'],
  ['05_pushed_home', '__jetty.runTo("pushed"); __jetty.run(1)'], ['06_blade_in', '__jetty.runTo("blade_in"); __jetty.run(.5)'], ['07_bolt_a_going_in', '__jetty.runTo("bolt_a"); __jetty.run(.2)'], ['08_bolts_started', '__jetty.runTo("bolt_b"); __jetty.run(1)'],
  ['09_blade_out_gap', '__jetty.runTo("blade_out"); __jetty.run(.6)'], ['10_tightening_a', '__jetty.runTo("tight_a"); __jetty.run(.3)'], ['11_bolts_tight', '__jetty.runTo("tight_b"); __jetty.run(3)'], ['12_fixed_arm_folded', '__jetty.runTo("fixed"); __jetty.run(2)'],
  ['13_stock_empty', '__jetty.runTo("refused"); __jetty.run(2)'], ['14_back_with_nothing', '__jetty.runTo("back"); __jetty.run(2.6)'], ['15_unfinished', '__jetty.runTo("end"); __jetty.run(2)']];
const SETS = {
  demo: { size: [700, 1000], pages: [[D, STEPS]] },
  /* an iPad's size at default quality, with the quality changed by hand (a scene rebuild, as a real device does by itself) just before two of the pictures */
  ipad: { size: [698, 890], pages: [[D.replace('&q=low', ''), [['ipad_carry_after_quality_change', '__jetty.runTo("carry"); __jetty.run(.8); __li.setQuality("low")'], ['ipad_bolt_b_after_second_change', '__jetty.runTo("bolt_b"); __jetty.run(1); __li.setQuality("high")'], ['ipad_bolts_tight', '__jetty.runTo("tight_b"); __jetty.run(3)']]]] },
  wide: { size: [1180, 820], pages: [[D.replace('&q=low', ''), [STEPS[1], STEPS[3], STEPS[7], STEPS[10], STEPS[14]].map(s => ['wide_' + s[0], s[1]])]] }
};
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
for (const name of Object.keys(SETS)) { if (ONLY && !ONLY.split(',').includes(name)) continue; const S = SETS[name];
  for (const [qs, shots] of S.pages) {
    const c = await browser.newContext({ viewport: { width: S.size[0], height: S.size[1] } }); if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
    const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text())) errs.push(m.text()); });
    await p.goto('file://' + ROOT + '/islands_look.html' + qs); await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && window.__jetty && (__jetty.ready() || __jetty.errs().length), null, { timeout: 900000 }); await p.evaluate(() => __jetty.freeze(true));   /* the pictures are taken with time held; the demo is run on by hand between them */
    let k = 0; for (const [shot, js] of shots) { if (++k > UPTO) break; await p.evaluate(js); const f0 = await p.evaluate(() => window.__liFrames); await p.waitForFunction(a => window.__liFrames >= a, f0 + 5, { timeout: 900000 });
      const file = path.join(OUT, shot + '_' + S.size[0] + '.png'); await p.screenshot({ path: file }); const st = await p.evaluate(() => ({ cap: __jetty.caption(), count: __jetty.countLine(), errs: __jetty.errs(), notes: __jetty.notes(), halted: __jetty.halted(), tag: __jetty.tag() }));
      console.log(shot + ' [' + st.tag + '] | ' + st.cap + ' | ' + st.count + (st.errs.length ? ' | ERRS ' + st.errs.join('; ') : '') + (st.notes.length ? ' | notes ' + st.notes.join('; ') : '') + (st.halted ? ' | HALTED ' + st.halted : '') + ' | ' + Math.round(fs.statSync(file).size / 1024) + ' KB'); }
    if (errs.length) console.log('console errors: ' + errs.slice(0, 3).join(' | ')); await c.close(); } }
await browser.close();
