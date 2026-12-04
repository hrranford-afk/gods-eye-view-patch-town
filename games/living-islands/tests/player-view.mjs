/* PLAYER VIEW: what a player sees, and nothing else. Headless chromium on software GL (swiftshader), not a device (software GL does not draw the sea surface).
   Opens the real page with the given query at an iPad-landscape size and takes a frame every 2 s of REAL time (or as often as the machine can grab one; every frame is stamped with its true time). It never touches a camera handle and never advances the sim:
   the only inputs are the optional scripted taps and drags at screen positions, which a finger could do.
   Run: NODE_PATH=/opt/node22/lib/node_modules node tests/player-view.mjs q='?game=gift&level=1' out=shots/watchable/before name=level1 [secs=60] [every=2] [size=1180x820]
          [taps=12:590:410,30:200:300]            tap at second 12 at (590,410), and at second 30 at (200,300)
          [drags=20:400:400:700:450]              a one-finger drag at second 20 from (400,400) to (700,450)
          [zoom=40:60:590:400:300]                a second sheet: frames from second 40 to 60, cropped to a 300 px box centred on (590,400), enlarged
   Writes <out>/<name>_sheet.jpg (all frames, time stamped), <out>/<name>_frames/fNNN.jpg, and <out>/<name>_info.json (per frame: seconds since the scene was ready, page frames drawn, the words on screen). */
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const Q = arg('q', '?game=gift&level=1'), OUT = path.resolve(arg('out', 'shots/watchable')), NAME = arg('name', 'view'), SECS = +arg('secs', '60'), EVERY = +arg('every', '2'), [W, H] = arg('size', '1180x820').split('x').map(Number);
const list = k => arg(k, '').split(',').filter(Boolean).map(s => s.split(':').map(Number));
const TAPS = list('taps'), DRAGS = list('drags'), ZOOM = arg('zoom', '') ? arg('zoom', '').split(':').map(Number) : null, COLS = +arg('cols', '5');
const FR = path.join(OUT, NAME + '_frames'); fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); const three = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(three)) await ctx.route('**/three.min.js', r => r.fulfill({ path: three, contentType: 'application/javascript' }));
const p = await ctx.newPage(); p.setDefaultTimeout(900000); const errs = [];
p.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text())) errs.push(m.text()); }); p.on('pageerror', e => errs.push('pageerror ' + e.message));
await p.goto('file://' + ROOT + '/islands_look.html' + Q);
/* reading only: wait until the scene draws (a player waits for the same thing), then start the clock */
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
const t0 = Date.now(), info = [], todo = TAPS.map(a => ({ t: a[0], k: 'tap', a })).concat(DRAGS.map(a => ({ t: a[0], k: 'drag', a }))).sort((x, y) => x.t - y.t);
const words = () => p.evaluate(() => {
  const vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > .05 && r.width > 2 && r.height > 2; };
  const out = {}; for (const id of ['gd-hint', 'gd-toast', 'gd-strip', 'crew-hud', 'grip-cap', 'crew-say']) { const e = document.getElementById(id); if (e && vis(e) && e.textContent.trim()) out[id] = e.textContent.trim().slice(0, 200); } let game = null, robot = null, show = null; try { game = +window.__crew.model().t.toFixed(1); } catch (e) { /* no crew */ } try { const l = window.__gift.level(); robot = l.robotFrac === null ? null : +(l.robotFrac * 100).toFixed(1); show = l.show && (l.show.done ? 'done' : l.show.step); } catch (e) { /* no level */ }
  return { frames: window.__liFrames | 0, game, robotPct: robot, show, words: out };   /* reading only: the crew's own clock (seconds of game time: software GL runs the page far slower than a tablet), and the working robot's height as a percent of the screen height */
}).catch(() => ({ frames: -1, game: null, words: {} }));
let i = 0;
for (let t = 0; t <= SECS + 1e-6; t = Math.max(t + EVERY, (Date.now() - t0) / 1000), i++) {   /* real time: under software GL one frame grab can take longer than the step, so the next frame is taken at once and stamped with its true time */
  while (todo.length && todo[0].t <= t) {
    const d = todo.shift(), a = d.a;   /* a finger: a tap, or a one-finger drag */
    if (d.k === 'tap') await p.mouse.click(a[1], a[2]); else { await p.mouse.move(a[1], a[2]); await p.mouse.down(); for (let s = 1; s <= 8; s++) await p.mouse.move(a[1] + (a[3] - a[1]) * s / 8, a[2] + (a[4] - a[2]) * s / 8); await p.mouse.up(); }
  }
  const wait = t0 + t * 1000 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
  const at = (Date.now() - t0) / 1000, f = path.join(FR, 'f' + String(i).padStart(3, '0') + '.jpg');
  await p.screenshot({ path: f, type: 'jpeg', quality: 86 }); const w = await words(); info.push(Object.assign({ i, at: +at.toFixed(1), file: path.basename(f) }, w));
}
fs.writeFileSync(path.join(OUT, NAME + '_info.json'), JSON.stringify({ q: Q, size: [W, H], every: EVERY, note: 'real time, software GL, no camera handles, no sim advance', errs, frames: info }, null, 1));
/* the contact sheets: a plain page of the frames, photographed */
async function sheet(file, frames, tw, crop) {
  const th = Math.round(tw * (crop ? 1 : H / W)), s = await ctx.newPage();
  const cell = fr => {
    const src = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(FR, fr.file)).toString('base64');
    const img = crop ? '<div style="width:' + tw + 'px;height:' + th + 'px;overflow:hidden;position:relative"><img src="' + src + '" style="position:absolute;width:' + (W * tw / crop.s) + 'px;left:' + (-(crop.x - crop.s / 2) * tw / crop.s) + 'px;top:' + (-(crop.y - crop.s / 2) * tw / crop.s) + 'px"></div>' : '<img src="' + src + '" style="width:' + tw + 'px;height:' + th + 'px;display:block">';
    return '<div style="position:relative">' + img + '<b style="position:absolute;left:4px;top:3px;background:#000b;color:#fff;font:700 13px system-ui;padding:1px 5px;border-radius:4px">' + Math.round(fr.at) + 's' + (fr.game !== null && fr.game !== undefined ? ' g' + Math.round(fr.game) : '') + '</b></div>';   /* wall seconds, then the game's own seconds */
  };
  const cols = Math.min(COLS, frames.length), rows = Math.ceil(frames.length / cols); await s.setViewportSize({ width: cols * (tw + 4) + 4, height: rows * (th + 4) + 4 });
  await s.setContent('<body style="margin:0;background:#111"><div style="display:grid;grid-template-columns:repeat(' + cols + ',' + tw + 'px);gap:4px;padding:4px">' + frames.map(cell).join('') + '</div></body>');
  await s.waitForFunction(() => [...document.images].every(im => im.complete)); await s.screenshot({ path: file, type: 'jpeg', quality: 84, fullPage: true }); await s.close(); console.log('sheet', file, frames.length + ' frames');
}
await sheet(path.join(OUT, NAME + '_sheet.jpg'), info, 380);
if (ZOOM) await sheet(path.join(OUT, NAME + '_zoom.jpg'), info.filter(f => f.at >= ZOOM[0] - .5 && f.at <= ZOOM[1] + .5), 380, { x: ZOOM[2], y: ZOOM[3], s: ZOOM[4] });
const fps = info.length > 1 ? (info[info.length - 1].frames - info[0].frames) / (info[info.length - 1].at - info[0].at) : 0;
console.log('player-view', NAME, info.length + ' frames over ' + SECS + ' s', 'page fps ' + fps.toFixed(1), errs.length ? 'ERRORS ' + errs.slice(0, 3).join(' | ') : 'no console errors');
await browser.close();
