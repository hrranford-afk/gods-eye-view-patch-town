/* STORM53 PAGE TEST (headless chromium, software GL). The flag in the real page: &storm53=1 starts the first storm with 11 heaps holding 47 units and a saved record of the 6 left over (53 in all);
   without the flag the same page still has 8 small heaps and no record. Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/storm53-page-test.js */
import { launch, ROOT } from './shoot.js';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const NOISE = /GL Driver|GPU stall|ReadPixels/;
async function run(extra) {
  const { browser, ctx } = await launch();
  const p = await ctx.newPage(); p.setDefaultTimeout(240000); await p.setViewportSize({ width: 1100, height: 700 }); const errs = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html?ui=0&q=high&game=gift&storm=1&stormsec=20&giftsave=1&glide=0&physical=0&dev=1' + extra);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 });
  await p.evaluate(() => { __gift.wipe(); });
  await p.waitForFunction(() => __storm.state().phase === 'run', null, { timeout: 120000 });
  await p.evaluate(() => { __storm.finish(); });
  await p.waitForFunction(() => __storm.state().phase === 'haul', null, { timeout: 240000 });
  const r = await p.evaluate(() => ({ heaps: __storm.heaps(), save: __storm.save(), plan: __storm.plan().heaps.map(h => h.src || null) }));
  await browser.close(); return { r, errs };
}
{
  const { r, errs } = await run('&storm53=1');
  const units = r.heaps.reduce((s, h) => s + h.n0, 0), left = (r.save.res || []).reduce((s, e) => s + e.n, 0);
  ok(r.heaps.length === 11 && units === 47, 'flag on: ' + r.heaps.length + ' heaps, ' + units + ' units');
  ok(r.save.t53 === true && left === 6 && units + left === 53, 'flag on: saved record of ' + left + ' left over; ' + (units + left) + ' in all');
  ok(r.plan.every(s => s && s.storm === 1), 'flag on: every heap carries a source tag');
  ok(errs.length === 0, 'flag on: 0 console errors ' + errs.join(' | '));
}
{
  const { r, errs } = await run('');
  ok(r.heaps.length === 8 && !('t53' in r.save) && !('res' in r.save) && r.plan.every(s => s === null), 'flag off: 8 small heaps, no record, no tags');
  ok(errs.length === 0, 'flag off: 0 console errors ' + errs.join(' | '));
}
console.log(fails ? fails + ' FAILED' : 'all storm53 page tests passed');
process.exit(fails ? 1 : 0);
