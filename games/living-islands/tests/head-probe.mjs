/* THE ROLLER'S HEAD against the real crew and grip: a probe, not a pass/fail test. Headless chromium on software GL.
   Run: NODE_PATH=$(npm root -g) node tests/head-probe.mjs [q=...] [secs=400]
   It steps the crew with its own test clock (__crew.advance, 0.1 s a step) and the head's frame after each step, and prints, for the roller: which robots the crew has, every change of
   (crew state, grip stage, head mood), and for each grip: when the head began to peer and when the boom was granted its unfold. Robot places are read from the sim (the nodes are only placed on a drawn frame),
   so the head's angles in this probe are not exact; the order of events is. */
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const Q = arg('q', '?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&glide=0&crew=1&grip=1&head=1'),   /* the grip page test's own page: the clearing job ready to start */ SECS = +arg('secs', '400');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c = await browser.newContext({ viewport: { width: 700, height: 1000 } }); if (fs.existsSync('/tmp/three.js')) await c.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
const p = await c.newPage(); p.setDefaultTimeout(900000); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text())) errs.push(m.text()); });
await p.goto('file://' + ROOT + '/islands_look.html' + Q);
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && window.__head && __head.ready() && window.__crew, null, { timeout: 900000 });
const info = await p.evaluate(() => { const sim = __li.campstart.rt().sim(); __crew.start(); __crew.tick = () => __grip.rebind(); return { robots: sim.robots.map((r, i) => i + ':' + r.kind + ':' + r.state + ':' + (r.charge || 0).toFixed(2)), crew: __crew.map().map(m => m.id + '=' + sim.robots[m.i].kind), roller: __head.body().ri }; });
console.log('robots', info.robots.join('  '), '| crew', info.crew.join(' '), '| roller is r' + info.roller);
let out = { log: [], grips: [] }, t = 0;
while (t < SECS) {
  const r = await p.evaluate(() => { const rid = 'r' + __head.body().ri, W = window.__hp || (window.__hp = { last: '', log: [], grips: {}, n: 0 }), MD = __crew.MD, M = __head.model();
    for (let k = 0; k < 100; k++) { __crew.advance(.1); LI_HEAD.frame(.1, null, null, null); const J = __crew.model(), mr = MD.robotOf(J, rid), G = __grip.peek(rid), key = (mr ? mr.state : '-') + '/' + (G ? G.st : '-') + '/' + M.mood;
      if (key !== W.last && W.log.length < 400) { W.log.push(J.t.toFixed(1) + ' ' + key); W.last = key; }
      if (G && G.P) { const g = W.grips[G.grips] || (W.grips[G.grips] = { piece: G.P.id, kind: G.P.kind }); if (g.peer === undefined && M.mood === 'peer') g.peer = +J.t.toFixed(1); if (g.unfold === undefined && G.st === 'unfold') g.unfold = +J.t.toFixed(1); if (g.seat === undefined && G.P.held === rid) g.seat = +J.t.toFixed(1); if (M.mood === 'puzzled') g.puzzled = (g.puzzled || 0) + 1; } }
    const J = __crew.model(); return { t: J.t, log: W.log, grips: W.grips, done: J.done, acts: M.acts, moods: M.log.map(e => e.mood), herr: __head.errs(), gerr: __grip.errs(), cerr: __crew.errs(), cons: __grip.consistent(), jumps: __grip.jumps() }; });
  out = r; t += 10; if (r.done) break;
}
console.log(out.log.join('\n')); console.log('grips by the roller (game seconds): ' + JSON.stringify(out.grips));
console.log('head acts ' + out.acts + ', moods ' + JSON.stringify(out.moods.reduce((a, m) => (a[m] = (a[m] || 0) + 1, a), {})));
console.log('errors: head ' + JSON.stringify(out.herr) + ' grip ' + JSON.stringify(out.gerr) + ' crew ' + JSON.stringify(out.cerr) + ' ledger against crew ' + JSON.stringify(out.cons) + ' jumps ' + out.jumps + ' console ' + JSON.stringify(errs.slice(0, 3)));
await browser.close();
