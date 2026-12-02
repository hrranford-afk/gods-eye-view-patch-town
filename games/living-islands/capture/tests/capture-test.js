/* Test for the capture harness (capture/capture.js). Plain node. Part 1 is pure (no browser). Part 2 is a short real run
   (2 shots of 12 frames each) against the current default Gift page with software GL; skip it with CAPTURE_TEST_NO_RUN=1.
   Run: NODE_PATH=$(npm root -g) node capture/tests/capture-test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const C = require('../capture.js');
let pass = 0;
function ok(c, why) { if (!c) { console.error('FAIL: ' + why); process.exit(1); } pass++; console.log('PASS: ' + why); }
const good = () => ({ shots: [{ id: 'a', duration: 2, fps: 12, camera: { keys: [{ t: 0, anchor: 'yard', dist: 20 }, { t: 1, target: { x: 1, z: 2 }, dist: 12 }] } }] });
const reasons = (o, opts) => C.validateShotList(o, opts).errors.join(' | ');

/* ---- shot list validation */
ok(C.validateShotList(good()).ok, 'a good shot list is accepted');
ok(C.validateShotList(good().shots).ok, 'a bare array of shots is accepted');
ok(/empty/.test(reasons({ shots: [] })), 'an empty list is rejected with a plain reason');
ok(/array/.test(reasons({ nothing: 1 })), 'an object with no shots array is rejected');
ok(/id must be/.test(reasons({ shots: [{ id: 'Bad Id', duration: 1 }] })), 'a bad id is rejected');
ok(/used twice/.test(reasons({ shots: [{ id: 'a', duration: 1 }, { id: 'a', duration: 1 }] })), 'a repeated id is rejected');
ok(/duration must be/.test(reasons({ shots: [{ id: 'a', duration: 'x' }] })), 'a text duration is rejected');
ok(/duration must be/.test(reasons({ shots: [{ id: 'a', duration: 500 }] })), 'a 500 s duration is rejected');
ok(/fps must be/.test(reasons({ shots: [{ id: 'a', duration: 1, fps: 0 }] })), 'fps 0 is rejected');
ok(/1 to 3000/.test(reasons({ shots: [{ id: 'a', duration: 120, fps: 60 }] })), 'more than 3000 frames is rejected');
ok(/unknown field "durration"/.test(reasons({ shots: [{ id: 'a', durration: 1, duration: 1 }] })), 'a misspelled field is caught by name');
ok(/dev in a shot/.test(reasons({ shots: [{ id: 'a', duration: 1, query: 'dev=1' }] })), 'dev inside a shot query is rejected (clean by default, --dev is global)');
ok(/needs item/.test(reasons({ shots: [{ id: 'a', duration: 1, needs: ['custody'] }] })), 'a needs item with no kind is rejected');
ok(/not a plain handle path/.test(reasons({ shots: [{ id: 'a', duration: 1, needs: ['handle:alert(1)'] }] })), 'a needs handle that is code is rejected');
ok(/plain handle path/.test(reasons({ shots: [{ id: 'a', duration: 1, setup: [{ call: 'fetch("x")' }] }] })), 'a setup call that is code is rejected');
ok(/first camera key needs/.test(reasons({ shots: [{ id: 'a', duration: 1, camera: { keys: [{ t: 0, dist: 20 }] } }] })), 'a first camera key with nothing to look at is rejected');
ok(/t must rise/.test(reasons({ shots: [{ id: 'a', duration: 1, camera: { keys: [{ t: 0.5, anchor: 'yard' }, { t: 0.2, anchor: 'yard' }] } }] })), 'camera keys out of order are rejected');
ok(/not a known anchor/.test(reasons({ shots: [{ id: 'a', duration: 1, camera: { keys: [{ t: 0, anchor: 'moon' }] } }] })), 'an unknown anchor is rejected');
ok(/dist must be between/.test(reasons({ shots: [{ id: 'a', duration: 1, camera: { keys: [{ t: 0, anchor: 'yard', dist: 2 }] } }] })), 'a camera distance the page would clamp is rejected');
ok(/over 0.25/.test(reasons({ shots: [{ id: 'a', duration: 1, step: 1 }] }, { stepMode: 'clock' })), 'a clock-mode step over the game tick cap is rejected with the fix named');
ok(C.validateShotList({ shots: [{ id: 'a', duration: 1, step: 1 }] }, { stepMode: 'advance' }).ok, 'the same step is fine in advance mode');
const ex = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'shotlist.example.json'), 'utf8'));
const exv = C.validateShotList(ex, { stepMode: 'clock' });
ok(exv.ok && exv.shots.length === 10, 'the shipped example list is valid and has 10 shots (' + exv.errors.join('; ') + ')');
ok(exv.shots.every(s => (s.needs || []).length > 0 || /01|04/.test(s.id)), 'every example shot beyond the first reachable ones declares what it needs');

/* ---- steps, banner, urls */
const sh = C.validateShotList({ shots: [{ id: 'a', duration: 2, fps: 12 }, { id: 'b', duration: 2, fps: 10, step: 0.2 }] }).shots;
ok(Math.abs(C.stepFor(sh[0]) - 1 / 12) < 1e-9 && sh[0].frames === 24, 'default step is 1/fps and frames = duration x fps');
ok(C.stepFor(sh[1]) === 0.2 && C.stepBanner(sh[1], 'clock').startsWith('STEPPED CAPTURE, not real time') && /0\.2000 s of game time per frame/.test(C.stepBanner(sh[1], 'clock')) && /2\.00x/.test(C.stepBanner(sh[1], 'clock')), 'the banner says STEPPED CAPTURE, not real time with the step size and speed');
ok(C.buildUrl('islands_look.html?game=gift&device=ipad', '', {}) === 'islands_look.html?game=gift&device=ipad&glide=0&dev=0', 'clean mode: dev=0 and no glide');
ok(/dev=1/.test(C.buildUrl('islands_look.html?game=gift', 'stage=yard', { dev: true })) && /stage=yard/.test(C.buildUrl('p.html?game=gift', 'stage=yard', { dev: true })), '--dev adds dev=1 and the shot query passes through');
ok(/custody=1/.test(C.buildUrl('p.html?game=gift', 'custody=1', { dev: true })) && /dev=1/.test(C.buildUrl('p.html?game=gift', 'custody=1', { dev: true })), 'extra parameters such as custody=1 pass through with the dev overlay');
ok(/stage=evening/.test(C.buildUrl('p.html?game=gift&stage=yard', { stage: 'evening' }, {})) && !/stage=yard/.test(C.buildUrl('p.html?game=gift&stage=yard', { stage: 'evening' }, {})), 'a shot parameter overrides the base');

/* ---- ffmpeg command construction */
const m = C.mp4Args({ pattern: 'f/frame_%05d.png', fps: 12, out: 'o.mp4', comment: C.BANNER });
ok(m.join(' ').includes('-framerate 12 -i f/frame_%05d.png') && m.includes('libx264') && m.includes('yuv420p') && m[m.length - 1] === 'o.mp4' && m.some(x => x === 'comment=' + C.BANNER), 'mp4 command: steady frame rate, h264, yuv420p, honesty tag in metadata, output last');
ok(m.indexOf('-framerate') < m.indexOf('-i'), 'the frame rate is an input option (before -i), so every frame lasts exactly 1/fps');
const g = C.gifArgs({ input: 'o.mp4', out: 'o.gif', width: 400, fps: 10 });
ok(g.join(' ').includes('palettegen') && g.join(' ').includes('scale=400:-1') && g[g.length - 1] === 'o.gif', 'gif command: palette, width, output');
const cc = C.concatArgs({ list: 'l.txt', out: 'film.mp4', comment: 'x' });
ok(cc.includes('concat') && cc.includes('-safe') && cc.includes('l.txt'), 'concat command uses the concat demuxer');
ok(C.frameName(7) === 'frame_00007.png', 'frame names are numbered with five digits');

/* ---- camera path */
const keys = C.resolveKeys([{ t: 0, target: { x: 0, z: 0 }, dist: 20, theta: 0, phi: 0.5 }, { t: 1, target: { x: 10, z: 0 }, dist: 10, theta: 1, phi: 0.5, ease: 'linear' }], {}, {});
ok(keys.ok && keys.keys.length === 2, 'camera keys resolve');
const c0 = C.camAt(keys.keys, 0), c5 = C.camAt(keys.keys, 0.5), c1 = C.camAt(keys.keys, 1);
ok(c0.tx === 0 && c1.tx === 10 && Math.abs(c5.tx - 5) < 1e-9 && Math.abs(c5.dist - 15) < 1e-9, 'camera path hits both ends and the middle (linear)');
const e = C.resolveKeys([{ t: 0, target: { x: 0, z: 0 } }, { t: 1, target: { x: 10, z: 0 } }], {}, {}).keys;
ok(C.camAt(e, 0.25).tx < 2.5 && C.camAt(e, 0.75).tx > 7.5, 'inOutCubic easing starts slow and ends slow');
const eye = C.resolveKeys([{ t: 0, target: { x: 0, z: 0 }, eye: { x: 0, y: 10, z: 10 } }], {}, {}).keys[0];
ok(Math.abs(eye.dist - Math.hypot(10, 10)) < 1e-9 && Math.abs(eye.phi - Math.PI / 4) < 1e-9 && Math.abs(eye.theta) < 1e-9, 'an eye position is converted to the page orbit (theta, phi, dist)');
const missing = C.resolveKeys([{ t: 0, anchor: 'float0' }], { float0: null }, {});
ok(!missing.ok && /not available/.test(missing.reason), 'a missing anchor is reported, not invented');

/* ---- needs: a missing feature is skipped honestly */
const src = ["const Q=new URLSearchParams(location.search);Q.get('stage');Q.has('weather')"];
ok(C.pageReadsParam(src, 'stage') && C.pageReadsParam(src, 'weather') && !C.pageReadsParam(src, 'custody'), 'the page parameter scan finds what the page reads and not what it does not');
ok(C.checkStaticNeeds(['&stage=yard'], { sources: src }).met, 'a parameter the page reads is met');
const nc = C.checkStaticNeeds(['&custody=1'], { sources: src });
ok(!nc.met && /does not read the parameter "custody"/.test(nc.reason), 'a parameter the page does not read: skipped, with the reason');
const nf = C.checkStaticNeeds(['feature:a boathook that lifts planks'], { sources: src, have: [] });
ok(!nf.met && /does not exist yet: a boathook/.test(nf.reason), 'a feature that does not exist yet: skipped, with the reason');
ok(C.checkStaticNeeds(['feature:a boathook that lifts planks'], { sources: src, have: ['boathook'] }).met, '--have clears a feature need when the owner says it now exists');
ok(!C.checkStaticNeeds(['&stage=yard'], { sources: [] }).met, 'with no page source to read, a parameter need is skipped, never assumed');

/* ---- handle resolver (runs here against a fake window, the same source that is sent into the page) */
global.window = { __gift: { setHour: h => h, phys: () => ({ advance: s => s * 2 }) } };
ok(C.resolveHandleInPage('__gift.phys().advance', [3], true).value === 6, 'a handle path with a getter call is resolved and called');
const mh = C.resolveHandleInPage('__gift.boathook.lift', [], true);
ok(!mh.ok && /does not exist/.test(mh.reason), 'a missing handle is reported as not there');
ok(C.resolveHandleInPage('__gift.setHour', [], false).ok, 'a handle can be checked for presence without calling it');
const an = C.anchorsInPage(['float0', 'yard']);
ok(an.float0 === null && an.yard === null, 'anchors that the page cannot answer come back null');
delete global.window;

/* ---- the log */
const log = C.newLog({ mode: 'stepped' });
C.logShot(log, { id: 'x', status: 'skipped', reason: 'needs a feature that does not exist yet: y' });
ok(log.banner === 'STEPPED CAPTURE, not real time' && log.shots[0].status === 'skipped' && JSON.parse(JSON.stringify(log)).shots.length === 1, 'the log carries the banner and a skipped shot, and survives JSON');
ok(C.newLog({ mode: 'real-time' }).banner.startsWith('REAL-TIME'), 'a real-time log says REAL-TIME, never stepped');

/* ---- CLI: a dry run skips the shots that cannot be reached and says so, no browser needed */
const dry = cp.spawnSync('node', [path.join(__dirname, '..', 'capture.js'), '--dry-run'], { encoding: 'utf8' });
ok(dry.status === 0 && dry.stdout.startsWith('STEPPED CAPTURE, not real time') && /SKIP  05-gripper-closing: the page does not read the parameter "custody"/.test(dry.stdout) && /SKIP  02-boathook-lift: needs a feature that does not exist yet/.test(dry.stdout), 'dry run prints the banner and skips the unreachable example shots by name');
const bad = path.join(__dirname, 'bad.tmp.json'); fs.writeFileSync(bad, JSON.stringify({ shots: [{ id: 'a', duration: -1 }] }));
const rb = cp.spawnSync('node', [path.join(__dirname, '..', 'capture.js'), '--dry-run', '--shots', bad], { encoding: 'utf8' }); fs.unlinkSync(bad);
ok(rb.status === 2 && /not valid/.test(rb.stderr) && /duration must be/.test(rb.stderr), 'the CLI refuses a bad shot list with exit 2 and a plain reason');

/* ---- real run */
if (process.env.CAPTURE_TEST_NO_RUN === '1') { console.log('real run skipped (CAPTURE_TEST_NO_RUN=1)'); console.log(pass + ' checks passed'); process.exit(0); }
const out = process.env.CAPTURE_TEST_OUT || path.join(require('os').tmpdir(), 'capture-test-' + process.pid);
console.log('real run: 2 shots x 12 frames, software GL, ' + out);
const r = cp.spawnSync('node', [path.join(__dirname, '..', 'capture.js'), '--shots', path.join(__dirname, '..', 'shotlist.smoke.json'), '--out', out, '--size', '960x600'], { encoding: 'utf8', timeout: 900000 });
if (r.status !== 0) { console.error(r.stdout + r.stderr); ok(false, 'the real run exits 0'); }
ok(/STEPPED CAPTURE, not real time/.test(r.stdout), 'the real run printed STEPPED CAPTURE, not real time');
const L = JSON.parse(fs.readFileSync(path.join(out, 'log.json'), 'utf8'));
ok(L.banner === 'STEPPED CAPTURE, not real time' && L.summary.captured === 2 && L.summary.failed === 0, 'log.json has the banner and 2 captured shots');
for (const s of L.shots) {
  const dir = path.join(out, s.files.frames), pngs = fs.readdirSync(dir).filter(f => /^frame_\d{5}\.png$/.test(f)).sort();
  ok(pngs.length === 12 && pngs[0] === 'frame_00001.png' && pngs[11] === 'frame_00012.png', s.id + ': 12 numbered PNG frames');
  const sz = fs.statSync(path.join(dir, pngs[0])).size, sz2 = fs.statSync(path.join(dir, pngs[11])).size;
  ok(sz > 20000 && sz2 > 20000 && fs.readFileSync(path.join(dir, pngs[0])).slice(1, 4).toString() === 'PNG', s.id + ': frames are real PNG files with content');
  ok(fs.readFileSync(path.join(dir, pngs[0])).compare(fs.readFileSync(path.join(dir, pngs[11]))) !== 0, s.id + ': first and last frame differ (the camera and clock moved)');
  const mp4 = path.join(out, s.files.mp4); ok(fs.existsSync(mp4) && fs.statSync(mp4).size > 1000, s.id + ': mp4 exists');
  const pr = cp.spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,r_frame_rate', '-of', 'csv=p=0', mp4], { encoding: 'utf8' });
  ok(/^12\/1,12\s*$/.test(pr.stdout.trim()) || /^12,12\/1\s*$/.test(pr.stdout.trim()), s.id + ': mp4 has 12 frames at 12 fps (' + pr.stdout.trim() + ')');
  ok(s.stepped && s.stepped.banner === 'STEPPED CAPTURE, not real time' && Math.abs(s.stepped.stepSeconds - 1 / 12) < 1e-6 && s.steps.length >= 1 && /stage|glide/.test(s.url) && s.camera.keys.length === 2 && s.pageRenderedFrames === 12, s.id + ': log has the step size, the setup calls, the url and the camera keys, and the page rendered exactly 12 frames');
}
ok(fs.existsSync(path.join(out, 'film.mp4')), 'the combined film.mp4 exists');
console.log(pass + ' checks passed; output in ' + out);
