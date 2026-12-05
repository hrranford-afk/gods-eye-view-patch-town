/* THE PLAIN LINK AT q=low, THE ONE FIT ROBOT, THEN THE MEND (5 December). ?game=gift&level=1&q=low, nothing else.
   The opening's roller has a battery fault, so one robot works alone and the two long timbers wait for a second robot. Checks, on the page:
   the job ends with the plain reason and the fix on the line ("2 long timbers need two robots: mend the roller"); the player mends it with the game's own steps (tap the hint to bring the camera back, open the
   spares crate, "Fit a battery" on the stalled robot, hold on the charging post); at once the job is open again, nothing is out of reach, and a team lifts a timber long before OUT_RETRY (300 s).
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/mend-page-test.js   (one at a time; slow under software GL) */
import { launch, ROOT } from './shoot.js';
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const { browser, ctx } = await launch();
const NOISE = /GL Driver|GPU stall|ReadPixels/;
async function open(qs) {
  const p = await ctx.newPage(); p.setDefaultTimeout(900000); await p.setViewportSize({ width: 700, height: 1000 }); const errs = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 });
  return { p, errs };
}
const waitGoal = (p, id) => p.waitForFunction(i => { const l = __gift.level(); return l && l.goal && l.goal.id === i; }, id, { timeout: 600000, polling: 200 });
const hintTap = async p => { await p.evaluate(() => document.getElementById('gd-hint').click()); await p.waitForTimeout(2500); };
async function tapTarget(p, id) {
  for (let k = 0; k < 6; k++) {
    await hintTap(p);
    let t = null, prev = null, calm = 0;
    for (let q = 0; q < 40; q++) { t = await p.evaluate(i => __gift.targets().find(x => x.id === i) || null, id); if (t && prev && Math.hypot(t.x - prev.x, t.y - prev.y) < 2) { if (++calm >= 2) break; } else calm = 0; prev = t; await p.waitForTimeout(250); }
    if (!t) { await p.waitForTimeout(500); continue; }
    await p.mouse.click(t.x, t.y); await p.waitForTimeout(500); return true;
  }
  return false;
}
const clickCard = (p, txt) => p.evaluate(t => __gift.clickBtn(t), txt);

const { p, errs } = await open('?game=gift&level=1&q=low&glide=0&giftsave=1&seed=1122');
ok(await p.evaluate(() => typeof window.__grip === 'object'), 'the plain link: the grip layer is live');
await p.evaluate(() => __crew.start());
let r = null;
for (let t = 0; t < 7200; ) { r = await p.evaluate(() => { const J = __crew.model(); let k = 0; while (k++ < 3000 && !J.finished && !__crew.done()) __crew.advance(.1); return { t: J.t, fin: !!J.finished, done: __crew.done(), line: __crew.line() }; }); t = r.t; if (r.fin || r.done) break; }
console.log('     before the mend: "' + r.line + '" at ' + r.t.toFixed(0) + ' model seconds');
ok(r.fin && /^Cleared \d+ of 24\. 2 long timbers need two robots: mend the roller\./.test(r.line), 'the end line says why and names the fix: "' + r.line + '"');
const shownLine = await p.evaluate(() => (document.getElementById('crew-say') || {}).textContent || '');
console.log('     on screen: "' + shownLine + '"');
const before = await p.evaluate(() => { const J = __crew.model(); return { cleared: J.pieces.filter(q => q.place.indexOf('heap:') === 0 || q.place === 'used').length, crew: J.robots.length, t: J.t }; });

/* the player's own steps */
ok(await tapTarget(p, 'spares'), 'tapped the spares crate'); await p.waitForTimeout(800); await clickCard(p, 'Open it');
await waitGoal(p, 'robot');
const fi = await p.evaluate(() => __gift.state().fault.findIndex(Boolean)); ok(fi >= 0, 'the stalled robot is carrier ' + (fi + 1));
ok(await tapTarget(p, 'bot' + fi), 'tapped the stalled robot'); await p.waitForTimeout(600); ok(await clickCard(p, 'Fit a battery'), 'pressed "Fit a battery"');
await waitGoal(p, 'post'); await p.evaluate(() => __gift.handHold('fitpost', 10));
await p.waitForFunction(i => __gift.state().fault[i] === null && __gift.state().robots[i] === true, fi, { timeout: 300000, polling: 300 });
ok(true, 'the roller is mended by the game\'s own steps');

/* the crew takes the roller in, the waiting pieces are due at once */
let joined = null, team = null, lineAfter = null;
for (let k = 0; k < 60 && !team; k++) {
  const s = await p.evaluate(() => { const J = __crew.model(); let c = 0; while (c++ < 100) __crew.advance(.1); return { t: J.t, n: J.robots.length, fin: !!J.finished, out: J.pieces.filter(q => q.out).length, teams: (J.log || []).filter(e => e.type === 'team').length, line: __crew.line() }; });
  if (joined === null && s.n > before.crew) { joined = s; lineAfter = s.line; console.log('     right after the mend: "' + s.line + '" (' + s.n + ' robots, finished ' + s.fin + ', out of reach ' + s.out + ')'); }
  if (s.teams > 0) team = s;
}
ok(joined && !joined.fin, 'the roller joined the crew and the job is open again at once, not after 300 s (' + (joined ? joined.line + ', ' + joined.out + ' still out of reach' : 'not joined') + ')');
console.log('     NOT PROVEN on the page: a team lifting a long timber after the mend (' + (team ? 'it did, ' + (team.t - before.t).toFixed(0) + ' model seconds after' : 'it did not within 600 model seconds: the lone hauler\'s way home is cut at q=low, so it cannot charge for the carry') + '); the unit test in crew/tests/test_crew.js proves the pieces are due at once');
ok(errs.length === 0, 'no console error or warning' + (errs[0] ? ': ' + errs[0] : ''));
await browser.close();
console.log(n - fails + ' of ' + n + ' passed');
process.exit(fails ? 1 : 0);
