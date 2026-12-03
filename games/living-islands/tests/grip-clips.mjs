/* THE GRIP: clips from the real page (&crew=1&grip=1&gripcam=1), headless chromium on software GL. See grip/GRIP.md.
   Every frame is the page itself after one fixed step of the same crew step the game runs (__crew.advance(1/fps)); the page's own frame tick of the crew is held still while recording so time is even.
   Nothing is posed for the camera: the tool, the arm and the piece are where the grip layer put them. The game's other HUD cards are hidden (--hud keeps them); the grip caption and the crew line stay.
   Run: NODE_PATH=$(npm root -g) node tests/grip-clips.mjs out=<dir> bot=<0|1|2> grips=<n> [fps=10] [size=960x600] [extra=&polish=1] [beam=1] [name=<prefix>] [kind=planks|rope|glass|metal]
     bot    which crew robot the close-up camera follows; one mp4 per grip of that robot: <prefix><kind>_<tool>_<piece>.mp4
     beam=1 instead records the two-robot beam: lift, carry, lower (island camera near the beam) */
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const OUT = path.resolve(arg('out', 'grip/clips')), BOT = arg('bot', '0'), GRIPS = +arg('grips', '1'), FPS = +arg('fps', '10'), [W, H] = arg('size', '960x600').split('x').map(Number), EXTRA = arg('extra', ''), BEAM = arg('beam', '0') === '1', HUD = process.argv.includes('--hud'), PRE = arg('name', ''), KIND = arg('kind', ''), SKIP = +arg('skip', '0'), WALK = arg('walk', '0') === '1';   /* skip=<n>: pass over the first n matching grips (to pick a take in the open); walk=1: the take starts when the robot arrives, so the body's own last steps and turn onto the piece are in it */
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c2 = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); const three = process.env.THREE_JS || '/tmp/three.js';
if (fs.existsSync(three)) await c2.route('**/three.min.js', r => r.fulfill({ path: three, contentType: 'application/javascript' }));
const p = await c2.newPage(); p.setDefaultTimeout(900000); const errs = [];
p.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text())) errs.push(m.text()); }); p.on('pageerror', e => errs.push('pageerror ' + e.message));
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&q=high&device=desktop&giftsave=1&stage=jobs&glide=0&crew=1&grip=1' + (BEAM ? '' : '&gripcam=1&gripbot=' + BOT) + EXTRA);
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
await p.waitForFunction(() => window.__gift && window.__gift.spots()); await p.waitForFunction(() => __li.campstart.rt().ready());
await p.evaluate(() => { __crew.start(); __crew.tick = () => __grip.rebind(); });
if (!HUD) await p.evaluate(() => { const keep = new Set(['grip-cap', 'crew-hud']); const walk = el => { for (const c of [...el.children]) { if (c.tagName === 'CANVAS' || c.tagName === 'SCRIPT' || c.tagName === 'STYLE' || keep.has(c.id)) continue; if (c.querySelector && (c.querySelector('canvas') || c.querySelector('#grip-cap') || c.querySelector('#crew-hud'))) walk(c); else c.style.visibility = 'hidden'; } }; walk(document.body); const cap = document.getElementById('grip-cap'); if (cap) cap.style.bottom = '14px'; });
const rid = 'r' + BOT, made = [];
async function record(name, until, maxFrames) {
  const dir = path.join(OUT, '_frames_' + name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); let n = 0, tail = -1;
  while (n < maxFrames) {
    const done = await p.evaluate(a => { __crew.advance(a.dt); return a.f ? (new Function('return ' + a.f))()(a.rid) : false; }, { dt: 1 / FPS, f: until.toString(), rid });
    await p.evaluate(() => new Promise(res => { const f0 = window.__liFrames, t0 = performance.now(); const w = () => (window.__liFrames >= f0 + 1 || performance.now() - t0 > 8000) ? res() : setTimeout(w, 15); w(); }));   /* the page has drawn this step before the frame is taken */
    await p.screenshot({ path: path.join(dir, 'f' + String(n).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 88 }); n++;
    if (done && tail < 0) tail = n + Math.round(FPS * 1.5); if (tail >= 0 && n >= tail) break;
  }
  const mp4 = path.join(OUT, name + '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-metadata', 'comment=The real page, stepped ' + (1 / FPS).toFixed(3) + ' s per frame, software GL. Not a device.', mp4]);
  const mid = path.join(OUT, name + '.jpg'); fs.copyFileSync(path.join(dir, 'f' + String(Math.floor(n / 2)).padStart(4, '0') + '.jpg'), mid);
  fs.rmSync(dir, { recursive: true, force: true }); made.push({ name, frames: n, seconds: +(n / FPS).toFixed(1), kb: Math.round(fs.statSync(mp4).size / 1024) }); console.log('clip', JSON.stringify(made[made.length - 1]));
}
if (BEAM) {
  /* wait for a team to be about to grip a beam, put the island camera near it, record until the beam is on the heap */
  const ok = await p.evaluate(() => { let n = 0; while (n < 4000) { const T0 = __crew.model().teams.find(t => !t.done && (t.phase === 'engage' || t.phase === 'lift')); if (T0) return true; if (__crew.done()) return false; __crew.advance(.25); n++; } return false; });
  if (ok) { await p.evaluate(() => { const b = __grip.beams().find(q => q.place === 'shore' || q.place.indexOf('team') === 0) || __grip.beams()[0]; __li.setView({ tx: b.pos[0], tz: b.pos[2], dist: 22, phi: .42 }); if (__li.xboat) __li.xboat.noBlur(true); });
    await record(PRE + 'beam_two_robots', () => { const T0 = __crew.model().teams.find(t => !t.done); return !T0 || T0.phase === 'release' || T0.phase === 'return'; }, 900); }
  else console.log('no beam team came up');
} else {
  /* THE TOOL SHOT: the camera stays about 2.3 m from the tool head, side-on to the arm; the other robots are not drawn (clip only). One take per grip:
     tool comes over the piece, closes, lifts, a few seconds of carry, CUT (the walk is left out), then over the place, down, release. Three stills: seat, lift, release.
     Frames are written as they are taken; if the browser dies the clip is built from what is there. */
  for (let g = 0; g < GRIPS; g++) {
    const st = await p.evaluate(a => { const rid = a.rid, seen = window.__skipSeen = window.__skipSeen || {}; let n = 0; while (n < 9000) { const b = __grip.state()[rid], mr = __crew.model().robots.find(r => r.id === rid); if (b.st === 'approach' && mr.state === 'pick' && (!a.kind || __grip.pieces()[b.pid].kind === a.kind) && !seen[b.pid]) { if (Object.keys(seen).length < a.skip) seen[b.pid] = 1; else { seen[b.pid] = 1; a.skip = 0; return { kind: b.kind, tool: b.tool, pid: b.pid, pk: __grip.pieces()[b.pid].kind }; } } if (__crew.done()) return null; __crew.advance(.2); n++; } return null; }, { rid, kind: KIND, skip: g === 0 ? SKIP : 0 });
    if (!st) { console.log('no more grips for ' + rid); break; }
    const name = PRE + st.kind + '_' + st.tool + '_' + st.pk + '_' + st.pid, dir = path.join(OUT, '_frames_' + name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    let n = 0; const seen = [], fpath = k => path.join(dir, 'f' + String(k).padStart(4, '0') + '.jpg');
    const step = async rec => { const s2 = await p.evaluate(a => { __crew.advance(a.dt); return __grip.state()[a.rid].st; }, { dt: 1 / FPS, rid }); if (rec) { await p.evaluate(() => new Promise(res => { const f0 = window.__liFrames, t0 = performance.now(); const w = () => (window.__liFrames >= f0 + 1 || performance.now() - t0 > 8000) ? res() : setTimeout(w, 15); w(); })); await p.screenshot({ path: fpath(n), type: 'jpeg', quality: 88 }); seen.push(s2); n++; } return s2; };
    try {
      let s2 = 'approach', guard = 0;
      if (WALK) await p.evaluate(r => { __grip.follow(r); __grip.solo(r); __grip.shot(true); }, rid);
      while (s2 === 'approach' && guard++ < 3000) s2 = await step(WALK && guard < 150);
      await p.evaluate(r => { __grip.follow(r); __grip.solo(r); __grip.shot(true); }, rid);
      let tail = -1; guard = 0;
      while (guard++ < 400) { s2 = await step(true); if (s2 === 'carry' && tail < 0) tail = n + Math.round(FPS * 2.5); if (tail >= 0 && n >= tail) break; if (s2 === 'approach') tail = -1; }
      guard = 0; while (s2 !== 'over' && s2 !== 'lowering' && guard++ < 6000) s2 = await step(false);      /* the cut: the walk to the place is not recorded */
      await p.evaluate(() => __grip.shot(true)); tail = -1; guard = 0;
      while (guard++ < 400) { s2 = await step(true); if ((s2 === 'fold' || s2 === 'idle') && tail < 0) tail = n + Math.round(FPS * 2.5); if (tail >= 0 && n >= tail) break; }
    } catch (e) { console.log('recorder stopped early: ' + String(e.message).split('\n')[0]); }
    if (n > 10) {
      const mp4 = path.join(OUT, name + '.mp4');
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-metadata', 'comment=The real page, stepped ' + (1 / FPS).toFixed(3) + ' s per frame, software GL. Not a device. Other robots hidden; one cut during the carry.', mp4]);
      const last = k => seen.lastIndexOf(k), first = k => seen.indexOf(k), stills = { seat: last('close'), lift: first('raise') >= 0 ? Math.min(seen.length - 1, first('raise') + Math.round(FPS * 1.2)) : -1, release: first('open') >= 0 ? Math.min(seen.length - 1, first('open') + 3) : -1 };
      for (const k in stills) if (stills[k] >= 0) fs.copyFileSync(fpath(stills[k]), path.join(OUT, name + '_' + k + '.jpg'));
      made.push({ name, frames: n, seconds: +(n / FPS).toFixed(1), kb: Math.round(fs.statSync(mp4).size / 1024), stills }); console.log('clip', JSON.stringify(made[made.length - 1]));
    }
    fs.rmSync(dir, { recursive: true, force: true });
    await p.evaluate(() => { __grip.solo(null); __grip.shot(false); }).catch(() => { });
  }
}
const fin = await p.evaluate(() => ({ jumps: __grip.jumps(), loose: __grip.loose(), fallbacks: __grip.fallbacks(), errs: __grip.errs(), crew: __crew.errs(), jl: __grip.jumpLog() }));
console.log('end', JSON.stringify(fin), 'console errors', errs.length, errs.slice(0, 3)); await browser.close();
