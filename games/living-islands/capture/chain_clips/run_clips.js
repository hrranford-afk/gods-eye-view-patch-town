/* G1 plank chain, six SHORT CLIPS, one page session, STEPPED CAPTURE (software GL, playwright fake clock, not real time).
   Builds on capture/chain_footage/run_chain.js and capture/capture.js (frame names, GL args, banner, same fake-clock stepping).
   What is new: the camera is computed EVERY FRAME from real world positions (plank mesh, boat, robot rig pad), with a fixed distance and look-at,
   set through __li.setView (tx, tz, ty, dist, phi, theta, fov; the page's own free-camera handle). __gift.focus is NOT used (it fights the camera).
   After each frame the subject is projected through the page's real camera, and whether it is on screen is logged (meta.json) so a lost subject is detected, not guessed.
   The harness injects a small helper object (window.__cc) into the page at run time to do the camera maths; no game file is edited.
   Run: NODE_PATH=$(npm root -g) node capture/chain_clips/run_clips.js --out DIR [--clips 1,2,3,4,5,6] [--urlq ...]
   Clips not in --clips are still PLAYED (the page is one running game) but not photographed. */
const fs = require('fs'), path = require('path'), cp = require('child_process'), net = require('net');
const cap = require('../capture.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg('out', '/tmp/clips_out')), SIZE = arg('size', '1024x768').split('x').map(Number);
const FILM = new Set(arg('clips', '1,2,3,4,5,6').split(','));
const STOP_AFTER = arg('stop', '');   /* stop after this clip id (debug) */
const ROOT = path.resolve(__dirname, '..', '..');
const URLQ = arg('urlq', 'islands_look.html?game=gift&device=ipad&custody=1&polish=1&gfx=1');
const STEP_MS = 250;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
fs.mkdirSync(OUT, { recursive: true });
const log = { url: URLQ, size: SIZE.join('x'), stepMs: STEP_MS, banner: cap.BANNER, glArgs: cap.SWIFTSHADER_ARGS, started: new Date().toISOString(), actions: [], clips: {}, errors: [], notes: [] };
const saveLog = () => fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(log, null, 1));

/* page-side helper: camera maths from real world positions, and a projection check. Injected by the harness. */
const HELPER = () => {
  const ground = (x, z) => { try { return __custody.ground(x, z); } catch (e) { return 0; } };
  const fin = v => Number.isFinite(v);
  const boat = () => { const b = __boat.state().b; return { x: b.x, y: 0.4, z: b.z }; };
  const plank = () => { try { const m = __custody.plankPos(); if (fin(m.x) && fin(m.y) && fin(m.z)) return { x: m.x, y: m.y, z: m.z }; } catch (e) { } return null; };
  const pad = () => { try { const r = __custody.rig(0); if (r && r.pad.every(fin)) return { x: r.pad[0], y: r.pad[1], z: r.pad[2] }; } catch (e) { } return null; };
  const robot = () => { const r = __li.campstart.rt().sim().robots[0]; return { x: r.x, y: ground(r.x, r.z) + 0.8, z: r.z }; };
  const cistern = () => { const p = __gift.spots().build.cistern; return { x: p.x, y: ground(p.x, p.z) + 1.0, z: p.z }; };
  const subj = k => {
    if (k === 'boat') return boat();
    if (k === 'plank') return plank() || boat();
    if (k === 'pad') return pad() || robot();
    if (k === 'robot') return robot();
    if (k === 'cistern') return cistern();
    if (k === 'padplank') { const a = pad(), b = plank(); return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 } : (a || b || robot()); }
    if (k === 'mid') { const a = boat(), b = plank() || a; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, sep: Math.hypot(a.x - b.x, a.z - b.z) }; }
    throw new Error('subject ' + k);
  };
  window.__cc = {
    subj,
    /* spec: {subj, r (horizontal distance), h (camera height above the subject), theta (rad) or mode, fov} */
    aim(spec) {
      const s = subj(spec.subj); let r = spec.r, h = spec.h, th = spec.theta;
      if (s.sep !== undefined) { r = Math.max(r, s.sep * 1.25 + 4); h = Math.max(h, r * .55); }
      if (spec.mode === 'padSide' || spec.mode === 'padFront' || spec.mode === 'padOver') {
        const rg = __custody.rig(0); let dx = 0, dz = 1;
        if (rg) { const f = rg.fwd, sd = rg.side; const a = spec.mode === 'padSide' ? [.9, .25] : spec.mode === 'padFront' ? [.25, .9] : [.55, .55]; const sg = spec.sgn || 1; dx = sd[0] * a[0] * sg + f[0] * a[1]; dz = sd[2] * a[0] * sg + f[2] * a[1]; }
        th = Math.atan2(dx, dz) + (spec.dth || 0);
      }
      let H = s.y + h; const d0 = Math.hypot(r, H), k = d0 < 9 ? 9 / d0 : 1; r *= k; H *= k; if (H < 0.5) H = 0.5;   /* the page clamps dist to >= 9 */
      const dist = Math.hypot(r, H), phi = Math.atan2(H, r);
      const ph = Math.min(phi, 1.45);
      /* the boat's own camera follow (boat_drive.js line 723) pulls cam.tx/tz onto the boat every tick unless the gift is "focusing"; __gift.focus with the SAME values keeps that follow off for the tick and agrees with setView, so nothing fights */
      try { const bm = __boat.state().mode; if (bm === 'drive' || bm === 'errand' || bm === 'docking') __gift.focus(s.x + .7, s.z, dist, th, ph); } catch (e) { }   /* 0.7 m off on purpose: focusTick clears the focus at once if the camera is already within 0.2 m of it, which would let the boat follow back in mid-tick; setView below puts the camera exactly on the subject each frame */
      __li.setView({ tx: s.x, tz: s.z, ty: s.y, dist, phi: ph, theta: th, fov: spec.fov || 30 });
      return { s, dist, phi, theta: th };
    },
    /* project a world point through the page's real camera: ndc x,y (-1..1), z behind camera flag */
    proj(p) { const cam = __custody.camera(); cam.updateMatrixWorld(true); const V = cam.position.constructor; const v = new V(p.x, p.y, p.z).project(cam); return { x: +v.x.toFixed(3), y: +v.y.toFixed(3), z: +v.z.toFixed(3), behind: v.z > 1 }; }
  };
};

let frameNo = 0;
(async () => {
  const { chromium } = require('playwright');
  const port = await freePort();
  const server = cp.spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  await sleep(1500);
  const browser = await chromium.launch({ args: cap.SWIFTSHADER_ARGS });
  const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1 });
  if (fs.existsSync('/tmp/three.js')) await ctx.route('**/three.min.js', r => r.fulfill({ path: '/tmp/three.js', contentType: 'application/javascript' }));
  let p = await ctx.newPage(); p.setDefaultTimeout(900000);
  const hook = pg => { pg.on('console', m => { if (m.type() === 'error' && !/GL Driver|GPU stall|ReadPixels/.test(m.text()) && log.errors.length < 40) log.errors.push(m.text()); }); pg.on('pageerror', e => { if (log.errors.length < 40) log.errors.push('pageerror ' + e.message); }); };
  hook(p);
  async function openPage(q) {
    await p.goto('http://127.0.0.1:' + port + '/' + q);
    await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2);
    await p.waitForFunction(() => window.__gift && window.__gift.spots());
    await p.waitForFunction(() => window.__li.campstart && window.__li.campstart.rt().ready(), null, { timeout: 60000 }).catch(() => { });
    await p.waitForTimeout(3500);
    await p.evaluate(() => { try { window.__gift.phys().advance(0.1); } catch (e) { } });
    await p.evaluate(HELPER);
  }
  async function clockOn() { await ctx.clock.install(); await p.clock.pauseAt(new Date(Date.now() + 5000)); for (let i = 0; i < 40; i++) await p.clock.fastForward(100); }
  await openPage(URLQ); await clockOn();

  let C = null;   /* current clip record */
  const startClip = (id, title) => { C = { id, title, frames: [], dir: path.join(OUT, 'frames', 'clip' + id) }; log.clips[id] = C; if (FILM.has(id)) fs.mkdirSync(C.dir, { recursive: true }); console.log('=== CLIP ' + id + ' ' + title + (FILM.has(id) ? '' : ' (played, not photographed)')); };
  let evNote = '';   /* what is real vs a button, shown in the caption until changed */
  const setNote = s => { evNote = s; };
  const act = async (kind, what, fn, a) => { const r = await p.evaluate(fn, a); log.actions.push({ clip: C && C.id, frame: C ? C.frames.length : 0, kind, what, result: r === undefined ? null : r }); console.log('ACTION [' + kind + '] ' + what + ' -> ' + JSON.stringify(r)); return r; };
  const readState = () => p.evaluate(() => {
    const o = {}; try { const c = __custody.state(); o.place = c.place; o.errs = c.errs.length; o.probs = c.probs.length; o.ml = c.water && c.water.ml; o.overflow = c.water && c.water.overflowMl; } catch (e) { }
    try { const b = __boat.state(); o.boat = { mode: b.mode, x: +b.b.x.toFixed(1), z: +b.b.z.toFixed(1), at: b.b.at }; } catch (e) { }
    try { const j = __custody.job(); o.job = j ? { phase: j.phase, stuck: j.stuck } : null; } catch (e) { }
    try { const m = __custody.plankPos(); o.plank = { x: +m.x.toFixed(2), y: +m.y.toFixed(2), z: +m.z.toFixed(2) }; } catch (e) { }
    try { const r = __custody.rig(0); if (r) o.pad = r.pad.map(v => +v.toFixed(2)); o.gap = r && r.gap; } catch (e) { }
    try { const b = __gift.phys().state().ph.b; o.build = b && { id: b.id, stage: b.stage }; } catch (e) { }
    try { o.weather = __gift.weather(); } catch (e) { }
    try { o.tide = +__boat.camInfo().tide.toFixed(3); o.gh = +__gift.state().gh.toFixed(2); } catch (e) { }
    return o;
  });
  const ticks = async n => { for (let i = 0; i < n; i++) await p.clock.fastForward(STEP_MS); };
  /* run n frames, each = stride ticks of 0.25 s; the camera is re-aimed from the REAL subject position before the last tick of each frame; screenshot after it.
     view(i,n) -> aim spec; until() -> stop early. Returns true if until() was met. */
  async function seq(n, stride, view, until, opts) {
    opts = opts || {}; const film = FILM.has(C.id); let hit = false;
    if (film && C.frames.length === 0) { await p.evaluate(s => window.__cc.aim(s), view(0, n)); await p.clock.fastForward(STEP_MS); await p.evaluate(s => window.__cc.aim(s), view(0, n)); await p.clock.fastForward(STEP_MS); }   /* settle the camera onto the subject before the first photographed frame (not photographed) */
    for (let i = 0; i < n; i++) {
      if (!film) { await ticks(stride); if (until && await until()) { hit = true; break; } continue; }
      if (stride > 1) await ticks(stride - 1);
      const aimed = await p.evaluate(s => window.__cc.aim(s), view(i, n));
      await p.clock.fastForward(STEP_MS);
      const proj = await p.evaluate(s => window.__cc.proj(window.__cc.subj(s)), view(i, n).subj);
      const st = await readState(); const plp = await p.evaluate(() => window.__cc.proj(window.__cc.subj('plank')));
      frameNo++; const idx = C.frames.length + 1, fn = 'f' + String(idx).padStart(4, '0') + '.jpg';
      await p.screenshot({ path: path.join(C.dir, fn), type: 'jpeg', quality: 90 });
      const inFrame = !proj.behind && Math.abs(proj.x) < 0.85 && Math.abs(proj.y) < 0.85;
      C.frames.push({ n: idx, file: fn, stride, note: typeof evNote === 'function' ? evNote() : evNote, place: st.place, job: st.job && st.job.phase, boat: st.boat && st.boat.mode, ml: st.ml, overflow: st.overflow, gap: st.gap, tide: st.tide, gh: st.gh, py: st.plank && st.plank.y, adv: opts.adv || null, proj, plp, inFrame, dist: aimed.dist });
      if (idx % 10 === 1) console.log('  clip' + C.id + ' f' + idx + ' ' + st.place + ' ' + (st.job ? st.job.phase : '') + ' proj ' + proj.x + ',' + proj.y + (inFrame ? '' : ' OUT'));
      if (until && await until()) { hit = true; break; }
    }
    saveLog(); return hit;
  }
  const place = () => p.evaluate(() => __custody.state().place);
  const done = id => { saveLog(); return STOP_AFTER === id; };
  const fin = async () => { log.finished = new Date().toISOString(); log.final = await readState(); saveLog(); await browser.close(); server.kill(); process.exit(0); };

  /* ================= CLIP 1: the plank floats; the tender reaches it and loads it ================= */
  startClip('1', 'plank floating, tender reaches it and loads it');
  await act('setup', '__gift.setHour(8): game clock to 08:00 (the arrival is 05:00); low tide (-0.34 m). Tried 12:30 (high tide) first: the unload then refuses (witness itemSupportedOnDock false), so the whole run stays at 08:00', () => { __gift.setHour(8); return 8; });
  setNote('REAL: the plank drifts on the game sea; nothing pressed');
  if (arg('nosea', '')) { await p.evaluate(() => { let o = __custody.mesh(); while (o.parent) o = o.parent; const hid = []; o.traverse(m => { if (m.isMesh && m.material && m.material.uniforms && m.material.uniforms.uSeaT) { m.visible = false; hid.push(m.name || 'sea'); } }); window.__hid = hid; }); log.notes.push('DIAGNOSTIC ONLY: sea mesh hidden: ' + (await p.evaluate(() => window.__hid))); }
  if (arg('listmesh', '')) { const L = await p.evaluate(() => { let o = __custody.mesh(); while (o.parent) o = o.parent; const out = []; o.traverse(m => { if (m.isMesh && m.visible) { const g = m.geometry, n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; const u = m.material && m.material.uniforms ? Object.keys(m.material.uniforms).slice(0, 5).join('|') : ''; out.push([m.name || '-', m.type, Math.round(n * (m.isInstancedMesh ? m.count : 1)), m.renderOrder, m.material && m.material.transparent, u]); } }); return out.sort((a, b) => b[2] - a[2]).slice(0, 14); }); console.log(JSON.stringify(L, null, 0).replace(/\],\[/g, '],\n[')); return fin(); }
  if (arg('hideidx', '')) { const k = +arg('hideidx'); const nm = await p.evaluate(k => { let o = __custody.mesh(); while (o.parent) o = o.parent; const out = []; o.traverse(m => { if (m.isMesh && m.visible) { const g = m.geometry, n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; out.push([m, n * (m.isInstancedMesh ? m.count : 1)]); } }); out.sort((a, b) => b[1] - a[1]); out[k][0].visible = false; return out[k][0].name + '/' + out[k][0].type; }, k); log.notes.push('DIAGNOSTIC hid mesh ' + nm); console.log('hid', nm); }
  if (arg('anc', '')) { console.log(JSON.stringify(await p.evaluate(() => { const m = __custody.mesh(); const out = []; let o = m; while (o) { out.push([o.name || o.type, o.visible, o.layers.mask, o.scale.toArray().map(v => +v.toFixed(2))]); o = o.parent; } const body = m.getObjectByName('plank_body'); body.geometry.computeBoundingBox(); return { anc: out, bb: body.geometry.boundingBox, mat: body.material.type, depthTest: body.material.depthTest, side: body.material.side, ro: body.renderOrder, fc: body.frustumCulled, tide: __boat.camInfo().tide, y: m.position.y }; }))); return fin(); }
  if (arg('bigplank', '')) { await p.evaluate(() => { const m = __custody.mesh(); const b = m.getObjectByName('plank_body'); b.material = b.material.clone(); b.material.color.set(0xff0000); b.scale.set(1, 12, 6); log = 1; }).catch(() => { }); log.notes.push('DIAGNOSTIC plank body recoloured red and scaled'); }
  if (arg('probe', '')) { const q = arg('probe').split(',').map(Number); await seq(4, 1, i => ({ subj: 'plank', r: q[0], h: q[1], theta: q[2], fov: q[3] }), null); return fin(); }
  await seq(24, 1, i => ({ subj: 'plank', r: 11, h: 5, theta: .5 + i * .012, fov: 30 }), null);
  await act('state', 'boat mode', () => { const m = __boat.state().mode; if (m === 'idle') { __boat.press(); } return { was: m, now: __boat.state().mode }; });
  let tries = 0;
  const chase = async () => { const r = await p.evaluate(() => { const f = __gift.phys().floats().find(f => f.id === __custody.state().pose.floatId); if (!f) return null; return { ok: __boat.goTo(f.x, f.z, false), x: f.x, z: f.z }; }); if (tries++ < 3) log.actions.push({ clip: '1', frame: C.frames.length, kind: 'tap', what: '__boat.goTo(plank x,z): a tap on the water at the plank', result: r }); };
  await chase(); setNote('TAP (handle __boat.goTo on the plank) then REAL: the boat autopilot rows, the game loads the plank when within reach');
  let loaded = false;
  for (let blk = 0; blk < 16 && !loaded; blk++) { loaded = await seq(12, 2, i => ({ subj: 'mid', r: 9, h: 5, theta: .9 + blk * .04 + i * .01, fov: 30 }), async () => (await place()) === 'tender'); if (!loaded) await chase(); }
  setNote('REAL: loaded, the plank rides on the tender (ledger place: tender)');
  if (loaded) await seq(14, 1, i => ({ subj: 'boat', r: 8, h: 4.5, theta: 1 + i * .03, fov: 30 }), null);
  if (done('1')) return fin();

  /* ================= CLIP 2: row to the dock, dock, unload onto the dock ================= */
  startClip('2', 'rowing to the dock, docking, unloading onto the dock');
  await act('tap', '__boat.goTo(beach berth): tap on the water at the beach landing', () => { const l = __boat.landings().find(l => l.id === 'beach'); window.__berth = l.berth; return __boat.goTo(l.berth.x, l.berth.z, false); });
  setNote('TAP (__boat.goTo at the beach berth) then REAL: the boat autopilot rows');
  let docked = false;
  for (let blk = 0; blk < 18 && !docked; blk++) {
    await seq(10, 3, i => ({ subj: 'boat', r: 15, h: 8, theta: 1.2 + blk * .03, fov: 30 }), null);
    const r = await p.evaluate(() => { const bt = window.__berth, bs = __boat.state().b, d = Math.hypot(bs.x - bt.x, bs.z - bt.z), ln = d < 3.2 ? 'beach' : 'far'; const b = ln === 'beach' ? __boat.dockHere() : false; return { dockHere: b, dist: +d.toFixed(1), at: __boat.state().b.at, mode: __boat.state().mode }; });
    if (r.dockHere) { log.actions.push({ clip: '2', frame: C.frames.length, kind: 'button', what: '__boat.dockHere(): the Dock button, pressed when the boat was within 3.2 m of the berth', result: r }); docked = true; }
  }
  if (docked) {
    setNote('BUTTON (__boat.dockHere = Dock) then REAL: the docking glide');
    await seq(16, 1, i => ({ subj: 'boat', r: 11, h: 6, theta: 1.3, fov: 30 }), async () => (await p.evaluate(() => __boat.state().mode)) === 'docked');
    setNote('docked; next frame: BUTTON __boat.unload() (the Unload button)');
    await seq(3, 1, i => ({ subj: 'boat', r: 11, h: 6, theta: 1.3, fov: 30 }), null);
    await act('button', '__boat.unload(); __gift.closeCard(): the Unload button on the dock card', () => { __boat.unload(); __gift.closeCard(); return { place: __custody.state().place, refusal: __custody.state().refusal }; });
    setNote('REAL after the Unload press: the plank is lifted onto dry ground by the game (ledger place: dock)');
    await seq(26, 1, i => ({ subj: 'plank', r: 9, h: 4.5, theta: 1.0 + i * .02, fov: 30 }), null);
  }
  if (done('2')) return fin();

  /* ================= CLIP 3: carried up the beach to the yard bench ================= */
  startClip('3', 'plank carried up the beach to the yard bench');
  await act('button', '__custody.startCarryUp(true): handler of the "Carry it up" card button (card not opened on screen)', () => { __custody.startCarryUp(true); return { place: __custody.state().place, carry: !!__custody.state().carry }; });
  setNote('BUTTON (__custody.startCarryUp = Carry it up) then REAL: the game walks the plank up the path');
  const inBay = async () => (await place()) === 'yard_bay';
  await seq(200, 4, i => ({ subj: 'plank', r: 5, h: 8, theta: .9 + i * .006, fov: 20 }), inBay);
  setNote('REAL: arrived on the yard bench (ledger place: yard_bay)');
  await seq(30, 1, i => ({ subj: 'plank', r: 5, h: 8, theta: 1.2 + i * .03, fov: 20 }), null);
  if (done('3')) return fin();

  /* ================= CLIP 4: robot walks to the bench, arm unfolds, fingers close on the strap, lifts, carries ================= */
  startClip('4', 'robot walks to the bench, arm unfolds, fingers close on the strap, lifts, carries');
  await act('shortcut', '__gift.phys().forceBuild("cistern",3) + placed[2]=0, hand=[]: jumps the cistern to its lining stage (same set-up as tests/custody-page-test.js); the earlier cistern stages are not played', () => { __gift.phys().forceBuild('cistern', 3); const b = __gift.phys().state().ph.b; b.placed[2] = 0; b.hand = []; return { stage: b.stage }; });
  /* the robot is reserved and sent by the game; the wait before it moves is not photographed in this clip */
  setNote('waiting for the game to send robot 0 (not photographed)');
  let moved = false; const r0 = await p.evaluate(() => { const r = __li.campstart.rt().sim().robots[0]; return [r.x, r.z]; });
  for (let i = 0; i < 400 && !moved; i++) { await ticks(2); moved = await p.evaluate(a => { const j = __custody.job(); const r = __li.campstart.rt().sim().robots[0]; return !!j && Math.hypot(r.x - a[0], r.z - a[1]) > 0.6; }, r0); }
  setNote('REAL: the game sent robot 0 (job reserved by the page); it walks to the bench');
  await seq(120, 2, i => ({ subj: 'robot', r: 12, h: 6, theta: .8, fov: 30 }), async () => { const j = await p.evaluate(() => __custody.job()); return !!(j && j.phase === 'unfold'); });
  setNote('REAL: the arm unfolds (job phase from the game) / grip close-up on the pad between the fingers');
  const phases = [];
  const ph = async () => { const j = await p.evaluate(() => __custody.job()); if (j && phases[phases.length - 1] !== j.phase) { phases.push(j.phase); log.actions.push({ clip: '4', frame: C.frames.length, kind: 'game', what: 'job phase now ' + j.phase, result: null }); } return j; };
  const padView = (i, sgn) => ({ subj: 'pad', r: 9, h: 2.2, mode: 'padSide', sgn: sgn || 1, fov: 15 });
  await seq(60, 1, i => padView(i), async () => { const j = await ph(); return !!(j && j.phase === 'carry'); });
  await seq(160, 2, i => ({ subj: 'padplank', r: 10, h: 3.5, mode: 'padOver', fov: 22 }), async () => { await ph(); const pl = await place(); return pl.startsWith('site:') || pl.startsWith('installed'); });
  log.phases4 = phases.slice();
  /* clip 5 begins as the plank reaches the bracket; clip 4 ends when the carry ends */
  if (done('4')) return fin();

  /* ================= CLIP 5: robot sets the plank on the bracket; the held press fastens it ================= */
  startClip('5', 'set on the cistern bracket, held press fastens it (installed)');
  setNote('REAL: the plank is on the lining bracket (place site:...)');
  await seq(40, 1, i => ({ subj: 'padplank', r: 10, h: 3.5, mode: 'padOver', fov: 22 }), async () => { await ph(); const j = await p.evaluate(() => __custody.job()); return !j; });
  await act('button', '__gift.phys().startAct("site", true): the held press on the cistern site that fastens the plank', () => { __gift.phys().startAct('site', true); return null; });
  setNote('BUTTON (__gift.phys().startAct "site" = the held press) then REAL: the game fastens the plank');
  await seq(70, 1, i => ({ subj: 'plank', r: 8, h: 4, theta: 1.1 + i * .01, fov: 30 }), async () => (await place()).startsWith('installed'));
  setNote('REAL: installed (ledger place: installed:cistern:lining1)');
  await seq(16, 1, i => ({ subj: 'plank', r: 9, h: 4.5, theta: 1.3 + i * .02, fov: 30 }), null);
  if (done('5')) return fin();

  /* ================= CLIP 6: rain fills the cistern ================= */
  startClip('6', 'rain filling the cistern');
  await act('button', 'second held press on the site (__gift.phys().startAct "site"): the stage after lining is Lid and gutter, which finishes the cistern', () => { __gift.phys().startAct('site', true); __gift.phys().advance(3); const b = __gift.phys().state().ph.b; return { build: b && b.id, stage: b && b.stage, catching: __custody.state().water.catching, done: __gift.state().build }; });
  const saved = await p.evaluate(() => { __gift.save(); return { build: __gift.state().build, catching: __custody.state().water.catching }; });
  log.notes.push('clip 6: finished cistern state ' + JSON.stringify(saved) + '; saved with __gift.save(), the page reloaded with &weather=rain (the game URL parameter; weather cannot be switched at run time on this page, __gift.userWeather reads the URL), fake clock installed again');
  await p.clock.resume(); await openPage(URLQ + '&weather=rain&glide=0'); { const fnow = await p.evaluate(() => Date.now()); await p.clock.pauseAt(fnow + 500); for (let i = 0; i < 40; i++) await p.clock.fastForward(100); }   /* the fake clock is context-level: do not install it twice; run it free while the page loads, then pause again */
  await p.evaluate(() => __gift.setHour(8));
  const w0 = await p.evaluate(() => ({ weather: __gift.weather(), user: __gift.userWeather(), water: __custody.state().water, build: __gift.state().build, wm: __custody.waterMeshes() && __custody.waterMeshes().visible }));
  log.notes.push('clip 6 after reload: ' + JSON.stringify(w0)); console.log(JSON.stringify(w0));
  const ADV = 100;   /* game seconds advanced per frame with __gift.phys().advance (the physical layer's own step, as the page test does), plus one clock tick so the page draws */
  setNote('TIME-LAPSE: each frame = __gift.phys().advance(' + ADV + ' s) of the game\'s own rain at 1.6 L/s (a handle call, not real time); water level is the game\'s own number');
  for (let i = 0; i < 70; i++) {
    if (FILM.has('6')) {
      await p.evaluate(a => __gift.phys().advance(a), ADV);
      const aimed = await p.evaluate(s => window.__cc.aim(s), { subj: 'cistern', r: 9, h: 4.2, theta: .9 + Math.sin(i / 14) * .45, fov: 30 });
      await p.clock.fastForward(STEP_MS);
      const st = await readState(); const proj = await p.evaluate(() => window.__cc.proj(window.__cc.subj('cistern')));
      const idx = C.frames.length + 1, fn = 'f' + String(idx).padStart(4, '0') + '.jpg';
      await p.screenshot({ path: path.join(C.dir, fn), type: 'jpeg', quality: 90 });
      C.frames.push({ n: idx, file: fn, stride: 1, note: evNote, ml: st.ml, overflow: st.overflow, weather: st.weather, adv: ADV, proj, inFrame: !proj.behind && Math.abs(proj.x) < .85 && Math.abs(proj.y) < .85, dist: aimed.dist });
      if (i % 10 === 0) console.log('  clip6 f' + idx + ' ml ' + st.ml + ' ovf ' + st.overflow + ' ' + st.weather);
    }
  }
  saveLog();
  return fin();
})().catch(e => { log.fatal = String(e && e.stack || e); try { saveLog(); } catch (x) { } console.error(e); process.exit(1); });
