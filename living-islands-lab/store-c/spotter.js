/* THE LOOKOUT (the SPOTTER, a second robot type for the Gift). Loaded on a gift page only when the page has &spotter=1 (islands_look.html has one loader line; no flag = this file is never fetched and nothing changes: the default page keeps hash 8d962c0c and 88,790 triangles). See GIFT_SPOTTER.md.
   What it is: the tall three-legged stilt robot of the radical plans (assets/collector/world_robots/robot_596e2ce906_live.glb, recipe seed 5, plan 'spotter', 2,300 triangles) used as scenery with ONE job: LOOKOUT.
   It stands at the shore beside the dock (on the tide line, or at the dock end when the water allows), faces the sea, and sweeps its head slowly across it. When the storm layer says weather is due within LEAD game hours (before the storm starts, which is when hand play first
   hears of it) it turns its head to the weather, its lamp goes from a dim pulse to a quick amber blink, it walks up the beach to dry ground, and the page shows ONE toast (once per storm). Information only: it does not start, stop, delay or change a storm, the tide, the stock or the save.
   THE PHYSICAL CONTRACT (GIFT_PHYSICAL.md, custody_bridge.js): nothing moves by magic. The body only turns at a limited rate and only steps forward along the way it faces, at most SPEED metres a second (a pure rule, tested: no step is longer than SPEED * dt, and a turn is not a move). The head is a real joint: it turns at a
     limited rate, to a limited angle. It is walked with the model's own 'walk' clip, its time driven by the distance moved. HONEST: the legs are a looped clip, not planted feet: the feet may slide on the ground a little (turns, slopes, a changed speed). There is no foot IK.
   It carries nothing, it has no arm clip, it is not a robot of the camp routine (camp_start.js does not know it), it is not in the plank custody chain (custody_bridge.js is untouched and &custody=1 behaves exactly as before) and it is not a tap target.
   Robots are relics: no face, no speech, no feelings. The lamp is a status light (dim amber pulse = watching, quick amber blink = weather coming, steady amber = the storm is on).
   PART A (pure, no THREE, no DOM, no Math.random, no wall clock): the post, the step, the head, the lookout rule, the lamp. tests/spotter-test.js runs it in plain node.
   PART B (THREE + DOM): attach(api) loads the one GLB lazily (after the first frames, after the camp's own robots, one file, never two at once), places it, drives the head, the legs and the lamp. If the GLB cannot load, nothing is drawn and nothing is logged as an error. */
(function (root) {
'use strict';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hypot = Math.hypot;
const TAU = Math.PI * 2;

/* ====================================================================== PART A ====================================================================== */
const VERSION = 1;
const CFG = {
  hash: '596e2ce906', file: '../assets/collector/world_robots/robot_596e2ce906_live.glb',
  speed: 0.6,        /* page m/s of the body (robots.js gives the spotter .40, camp_start.js multiplies robots by 1.5; TUNING) */
  bodyTurn: 1.6,     /* rad/s the body can turn */
  headTurn: 1.4,     /* rad/s the head can turn */
  headMax: 1.35,     /* rad the head can turn away from the body's front, either way (about 77 degrees) */
  faceTol: 0.6,      /* rad: the body steps forward only when it faces its goal this closely (a turn is not a move) */
  arrive: 0.35,      /* m: the post is reached inside this */
  lead: 1.5,         /* game hours before a storm is due that the lookout raises it (hand play hears at 0: the storm layer's own toast when the storm starts) */
  replan: 3,         /* s between looks at where the post should be */
  hyst: 1.2,         /* m a new post must differ by before the lookout leaves the old one (the tide moves it slowly: no pacing to and fro) */
  dryWatch: 0.45,    /* m above the tide the ground must be to stand on, watching */
  dryAlert: 1.55,    /* m above the sea's zero the ground must be when weather is coming (the surge peaks at 1.3 m: storm.js SURGE_HW) */
  lateral: 3.2,      /* m beside the dock axis (the dock's own stand posts are at 1.5; this keeps the lookout out of the robots' way) */
  scanFrom: 4.2, scanTo: -9.0, scanStep: 0.2,   /* local x along the dock axis, from the tip to well inland */
  scan: 0.55, scanRate: 0.35,   /* the idle sweep: +-0.55 rad of head either side of the sea, one sweep in about 18 s */
  weatherOff: 0.42,  /* rad: when the storm's own place is not known the weather is taken a little off the dock's bearing, to a side drawn from the seed */
  E: 1.6             /* exaggeration, as the camp's robots (E_ROBOT 1.6: a 1 m machine reads as 1.6 m) */
};
const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const turnToward = (cur, want, maxStep) => cur + clamp(wrap(want - cur), -maxStep, maxStep);
function hashI(k, salt) { let h = Math.imul(k | 0, 374761393) + Math.imul(salt | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

/* the dock frame (the repair jetty): local x runs from the land out to sea; local z is across. W maps local to world exactly as physical.js dockInfo does. */
function frameOf(site) { const c = Math.cos(site.psi), s = Math.sin(site.psi); return { ox: site.ox, oz: site.oz, psi: site.psi, W: (lx, lz) => ({ x: site.ox + lx * c + lz * s, z: site.oz - lx * s + lz * c }), seaYaw: Math.atan2(c, -s) }; }

/* the post: the most seaward point, beside the dock, with dry enough ground to stand on (the dock end when the ground reaches it, else the tide line). dry = metres above the tide (or above fixed level when dryAbs is set). */
function choosePost(frame, H, tide, o) {
  o = o || {}; const dry = o.dry === undefined ? CFG.dryWatch : o.dry, side = o.side === undefined ? 1 : o.side, free = o.free || (() => true), need = o.abs ? Math.max(dry, tide + CFG.dryWatch) : tide + dry;
  for (let lx = CFG.scanFrom; lx >= CFG.scanTo - 1e-9; lx -= CFG.scanStep) {
    const p = frame.W(lx, side * CFG.lateral); if (H(p.x, p.z) >= need && free(p.x, p.z)) return { x: p.x, z: p.z, yaw: frame.seaYaw, lx, kind: lx >= 3.0 ? 'dock-end' : 'tide-line' };
  }
  let best = null;   /* nothing dry enough: stand on the highest free ground of the scan (ties go to the more inland point) */
  for (let lx = CFG.scanFrom; lx >= CFG.scanTo - 1e-9; lx -= CFG.scanStep) { const p = frame.W(lx, side * CFG.lateral), h = H(p.x, p.z); if (free(p.x, p.z) && (!best || h >= best.h)) best = { x: p.x, z: p.z, h, lx }; }
  if (!best) { const p = frame.W(CFG.scanTo, side * CFG.lateral); best = { x: p.x, z: p.z, h: 0, lx: CFG.scanTo }; }
  return { x: best.x, z: best.z, yaw: frame.seaYaw, lx: best.lx, kind: 'fallback' };
}

/* the lookout rule. phase and n come from the storm layer's saved state (none, run, haul), gh is the game's hour, due the hour the next storm is due (storm.js nextDue), warnedFor the storm number already raised.
   'alert' = weather is due within lead (or is already blowing in as rain); raise = say it, once. Hand play first hears of a storm at gh >= due (when it starts). */
function lookout(i) {
  const lead = i.lead === undefined ? CFG.lead : i.lead;
  if (i.phase === 'run') return { mode: 'storm', raise: false };
  if (i.phase === 'none' && isFinite(i.due) && i.due - i.gh <= lead) return { mode: 'alert', raise: i.warnedFor !== (i.n | 0) + 1, early: i.due - i.gh };
  if (i.phase === 'none' && (i.weather === 'rain' || i.weather === 'storm' || i.weather === 'showers')) return { mode: 'alert', raise: false };
  return { mode: 'watch', raise: false };
}
const warnLeadGh = (due, gh) => Math.max(0, due - gh);   /* how many game hours before the storm starts the warning shows */

/* where the head should point, relative to the body (rad, clamped): the idle sweep across the sea, or the weather */
function headWant(mode, bodyYaw, seaYaw, weatherYaw, t) {
  const abs = (mode === 'alert' || mode === 'storm') ? weatherYaw : seaYaw + CFG.scan * Math.sin(t * CFG.scanRate * TAU / 2);
  return clamp(wrap(abs - bodyYaw), -CFG.headMax, CFG.headMax);
}
/* the lamp: 0 dim pulse, 1 quick blink, 2 steady */
function lampCode(mode) { return mode === 'storm' ? 'steady' : mode === 'alert' ? 'blink' : 'dim'; }
function lampLevel(code, t) { return code === 'steady' ? .9 : code === 'blink' ? (Math.sin(t * 5.2) > 0 ? 1 : .15) : .22 + .1 * Math.sin(t * 1.1); }

/* one step of the body toward a goal: turn at a limited rate, then step forward along the way it faces (only when it faces the goal closely), at most speed * dt. No sideways slide, no jump. */
function stepBody(s, goal, dt, c) {
  c = c || CFG; let { x, z, yaw } = s, moved = 0, turned = 0, arrived = true;
  if (goal) {
    const dx = goal.x - x, dz = goal.z - z, d = hypot(dx, dz);
    if (d > c.arrive) {
      arrived = false; const want = Math.atan2(dx, dz), y2 = turnToward(yaw, want, c.bodyTurn * dt); turned = Math.abs(wrap(y2 - yaw)); yaw = y2;
      if (Math.abs(wrap(want - yaw)) < c.faceTol) { moved = Math.min(c.speed * dt, d); x += Math.sin(yaw) * moved; z += Math.cos(yaw) * moved; }
    }
  }
  return { x, z, yaw, moved, turned, arrived };
}

/* the spotter's whole state and its tick: one pure function of (state, environment, dt). env = { frame (or null), H, tide, free, gh, phase, n, due, weather, weatherYaw (or null), seed } */
function newSpot(start, seaYaw) { return { x: start.x, z: start.z, yaw: seaYaw === undefined ? 0 : seaYaw, head: 0, t: 0, since: 1e9, post: null, mode: 'watch', warnedFor: 0, walkD: 0, raised: 0, log: [] }; }
function tickSpot(S, env, dt) {
  S.t += dt; S.since += dt; const out = { raise: false, moved: 0 };
  const lk = lookout({ phase: env.phase, gh: env.gh, due: env.due, n: env.n, warnedFor: S.warnedFor, weather: env.weather });
  if (lk.mode !== S.mode) { S.log.push({ t: +S.t.toFixed(2), from: S.mode, to: lk.mode }); if (S.log.length > 40) S.log.shift(); S.mode = lk.mode; S.since = 1e9; }
  if (lk.raise) { S.warnedFor = (env.n | 0) + 1; S.raised++; out.raise = true; out.early = lk.early; }
  /* the post: looked at every few seconds, left only when a new one is clearly elsewhere */
  const ret = S.mode === 'watch' ? 0 : 1;
  if (env.frame && (S.post === null || S.since >= CFG.replan || S.retMode !== ret)) {
    S.since = 0; S.retMode = ret; const cand = choosePost(env.frame, env.H, env.tide, { dry: ret ? CFG.dryAlert : CFG.dryWatch, abs: !!ret, side: env.side, free: env.free });
    if (!S.post || hypot(cand.x - S.post.x, cand.z - S.post.z) > CFG.hyst || (ret && S.post.lx > cand.lx + 1e-9 && S.post.kind !== 'fallback')) S.post = cand;
  }
  const seaYaw = env.frame ? env.frame.seaYaw : S.yaw;
  const goal = S.post, b = stepBody(S, goal, dt);
  S.x = b.x; S.z = b.z; S.yaw = b.yaw; S.walking = b.moved > 1e-9; out.moved = b.moved; S.walkD += b.moved;
  if (b.arrived && S.post) S.yaw = turnToward(S.yaw, seaYaw, CFG.bodyTurn * dt);   /* at the post it settles facing the sea */
  const wy = env.weatherYaw !== null && env.weatherYaw !== undefined ? env.weatherYaw : seaYaw + (hashI(env.seed | 0, 77) < .5 ? -1 : 1) * CFG.weatherOff;
  S.head = turnToward(S.head, headWant(S.mode, S.yaw, seaYaw, wy, S.t), CFG.headTurn * dt);
  S.head = clamp(S.head, -CFG.headMax, CFG.headMax);
  S.lamp = lampCode(S.mode);
  return out;
}

const api = { VERSION, CFG, wrap, turnToward, frameOf, choosePost, lookout, warnLeadGh, headWant, lampCode, lampLevel, stepBody, newSpot, tickSpot, hashI };
if (typeof module === 'object' && module && module.exports) module.exports = api;
root.LI_SPOTTER = Object.assign(root.LI_SPOTTER || {}, api);
if (typeof window === 'undefined' || typeof document === 'undefined') return;

/* ====================================================================== PART B: the page ====================================================================== */
let A = null, T = null;
const P = { on: false, S: null, t: 0, load: 'wait', node: null, group: null, nodes: null, rest: null, tracks: null, lampMat: null, walkDur: 1, walkT: 0, gOff: 0, errs: [], tris: 0, frame: null, shore: null, startAt: 0, toasts: 0, last: null, ticks: 0 };
const SOFT = (f, tag) => { try { return f(); } catch (e) { if (P.errs.length < 20) P.errs.push(tag + ' ' + e.message); return undefined; } };
function b64buf(s) { const bin = atob(s), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8.buffer; }

/* the dock frame of the repair jetty; with no jetty the shore spot of the Gift (the sea lies away from the fire) */
function dockFrame() {
  if (P.frame && P.frame.dock) return P.frame;
  const li = A.li(), J = li && li.repair && li.repair.site && li.repair.site();
  if (J) { P.frame = frameOf(J); P.frame.dock = true; return P.frame; }
  if (P.t < 10) return null;   /* the repair jetty is found a little after the first frames: wait for it (at most 10 s of play), then fall back to the Gift's shore spot */
  if (P.frame) return P.frame;
  const sh = A.shore(), f = A.fire(); if (sh && f) { const d = hypot(sh.x - f.x, sh.z - f.z) || 1, ux = (sh.x - f.x) / d, uz = (sh.z - f.z) / d; P.frame = { ox: sh.x, oz: sh.z, psi: Math.atan2(-uz, ux), W: (lx, lz) => ({ x: sh.x + lx * ux - lz * uz, z: sh.z + lx * uz + lz * ux }), seaYaw: Math.atan2(ux, uz) }; }
  return P.frame;
}
function startPlace() {   /* it arrives from the yard side: the first post is some metres off, so the first thing it does is walk (no appearance at the post) */
  const f = dockFrame(); if (!f) return null; const p = f.W(CFG.scanTo + 2.5, -CFG.lateral * 1.6); return { x: p.x, z: p.z };
}
function env() {
  const f = dockFrame(), st = root.__storm && root.__storm.save ? root.__storm.save() : null, SP = root.LI_STORM && root.__storm && root.__storm.swirlPlan ? root.__storm.swirlPlan() : null;
  const gs = A.S(), seed = A.seed(); let due = Infinity; try { if (st && root.LI_STORM && root.LI_STORM.nextDue) due = root.LI_STORM.nextDue(st, seed); } catch (e) { due = Infinity; }
  const S = P.S; let wy = null; if (SP && isFinite(SP.x) && (st && st.phase === 'run')) wy = Math.atan2(SP.x - S.x, SP.z - S.z);
  return { frame: f, H: (x, z) => A.H(x, z), tide: A.tide(), free: (x, z) => A.free(x, z, 1.1), gh: gs.gh, phase: st ? st.phase : 'none', n: st ? st.n : 0, due, weather: A.weather(), weatherYaw: wy, seed, side: 1 };
}

/* ---- loading: one GLB, lazily, never two at once, only after the first frames and after the camp's own robots ---- */
function loadGlb(cb) {
  const h = CFG.hash, url = CFG.file;
  const viaScript = () => {
    if (root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[h]) { cb(b64buf(root.LI_ROBOT_GLB[h])); return; }
    const s = document.createElement('script'); s.src = url.replace(/\.glb$/, '.js');
    s.onload = () => cb(root.LI_ROBOT_GLB && root.LI_ROBOT_GLB[h] ? b64buf(root.LI_ROBOT_GLB[h]) : null); s.onerror = () => cb(null); document.head.appendChild(s);
  };
  if (/^https?:/.test(location.protocol) && root.fetch) fetch(url).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); }).then(cb, viaScript); else viaScript();
}
function prepare(gltf) {
  const g = gltf.scene.clone(true); g.name = 'spotter'; const nodes = {}; g.traverse(n => { nodes[n.name] = n; });
  P.nodes = nodes; P.rest = {}; for (const k in nodes) P.rest[k] = { q: nodes[k].quaternion.clone(), s: nodes[k].scale.clone() };
  const walk = (gltf.animations || []).find(c => c.name === 'walk'); P.walkDur = walk ? walk.duration : 1;
  P.tracks = walk ? walk.tracks.map(tr => { const dot = tr.name.lastIndexOf('.'); return { node: tr.name.slice(0, dot), prop: tr.name.slice(dot + 1), it: tr.createInterpolant(new Float32Array(tr.getValueSize())) }; }) : [];
  g.traverse(n => {
    if (!n.isMesh) return; n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false;
    if (n.material && (n.material.name === 'Lamp' || n.material.name === 'Glow')) { const m = n.material.clone(); n.material = m; if (m.name === 'Lamp') P.lampMat = m; else if (m.emissive) { m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 0; } }   /* the visor glow strip stays dark: a machine, not a face */
  });
  g.scale.setScalar(CFG.E); g.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(g), sz = new T.Vector3(); box.getSize(sz); P.gOff = clamp(-box.min.y, -.05, .12); P.size = [sz.x, sz.y, sz.z];
  let t = 0; g.traverse(n => { if (n.isMesh) { const gm = n.geometry; t += gm.index ? gm.index.count / 3 : gm.attributes.position.count / 3; } }); P.tris = Math.round(t);
  P.group = new T.Group(); P.group.name = 'spotter_group'; P.group.add(g); A.scene().add(P.group); P.node = g; P.load = 'ok';
  sync(0);
}
function maybeLoad() {
  if (P.load !== 'wait') return;
  if (P.t < 1.5 || !P.S) return;                                  /* after the first frames */
  let ready = true; try { const r = A.li().campstart.rt(); ready = !!(r && r.ready()); } catch (e) { ready = true; }
  if (!ready && P.t < 20) return;                                  /* after the camp's own robots have loaded (one file at a time), at most 20 s of waiting */
  if (!T.GLTFLoader) { P.load = 'failed'; return; }
  P.load = 'loading';
  loadGlb(buf => {
    if (!buf) { P.load = 'failed'; return; }
    try { new T.GLTFLoader().parse(buf, '', g => SOFT(() => prepare(g), 'prepare'), () => { P.load = 'failed'; }); } catch (e) { P.load = 'failed'; }
  });
}
/* ---- the picture of the state: ground, head joint, walk clip, lamp ---- */
function sync(dt) {
  if (!P.node || !P.S) return; const S = P.S, n = P.node, H = A.H;
  const fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), lx = Math.cos(S.yaw), lz = -Math.sin(S.yaw), fl = .5 * CFG.E * .8, fw = .34 * CFG.E * .8;
  const y = Math.max(H(S.x, S.z), H(S.x + fx * fl, S.z + fz * fl), H(S.x - fx * fl, S.z - fz * fl), H(S.x + lx * fw, S.z + lz * fw), H(S.x - lx * fw, S.z - lz * fw)) - .03 + (P.gOff || 0);   /* stilts: the highest ground under the feet, so no foot is buried */
  n.rotation.order = 'YXZ'; n.position.set(S.x, y, S.z); n.rotation.set(0, S.yaw, 0);
  const nd = P.nodes;
  for (const tr of P.tracks) { const k = nd[tr.node]; if (k) { k.quaternion.copy(P.rest[tr.node].q); } }
  const tc = ((P.walkT % P.walkDur) + P.walkDur) % P.walkDur;
  if (S.walking) for (const tr of P.tracks) { const k = nd[tr.node]; if (!k || tr.prop !== 'quaternion') continue; const v = tr.it.evaluate(tc); k.quaternion.set(v[0], v[1], v[2], v[3]); }
  const head = nd.head; if (head) { const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), S.head); head.quaternion.copy(q.multiply(P.rest.head.q)); }   /* a real joint on the model's own head node, turned about the vertical */
  if (P.lampMat && P.lampMat.emissive) { const k = lampLevel(S.lamp, P.S.t); P.lampMat.emissive.setRGB(1.0 * k, .62 * k, .08 * k); P.lampMat.emissiveIntensity = 2.2; }
}
function stepOnce(dt) {
  const e = env(), out = tickSpot(P.S, e, dt); P.last = out; P.ticks++; P.walkT += out.moved / CFG.speed;   /* clip seconds advance with the distance moved: one cycle of the clip per speed * duration metres */
  if (out.raise) { P.toasts++; SOFT(() => A.toast('The lookout on the shore has turned its lamp to the sea. Weather is coming in: there is time to bring the boat in.', 7000), 'toast'); }
  return out;
}
function tick(dt) {
  if (!P.on) return; dt = clamp(dt, 0, .25); P.t += dt;
  if (!P.S) { const sp = SOFT(startPlace, 'start'); if (!sp) return; const f = dockFrame(); P.S = newSpot(sp, f.seaYaw); }
  SOFT(() => stepOnce(dt), 'step'); maybeLoad(); SOFT(() => sync(dt), 'sync');
}
/* test and picture hook: the same step, run faster (no jump: every step is the one above). Used by the page test and the picture script only. */
function advance(sec) { let t = 0, d = 0; while (t < sec - 1e-9) { const q = Math.min(.1, sec - t); if (!P.S) { tick(q); } else { P.t += q; const o = stepOnce(q); d += o.moved; } t += q; } maybeLoad(); SOFT(() => sync(0), 'sync'); return d; }
function attach(a) {
  if (A) return api2; A = a; T = a.THREE(); P.on = true; return api2;
}
const api2 = {
  state: () => P.S && { x: P.S.x, z: P.S.z, yaw: P.S.yaw, head: P.S.head, mode: P.S.mode, lamp: P.S.lamp, walking: !!P.S.walking, walkD: P.S.walkD, post: P.S.post && { x: P.S.post.x, z: P.S.post.z, kind: P.S.post.kind, lx: P.S.post.lx }, warnedFor: P.S.warnedFor, raised: P.S.raised, log: P.S.log.slice(), t: P.S.t },
  load: () => P.load, tris: () => P.tris, size: () => P.size || null, err: () => P.errs.slice(), toasts: () => P.toasts, advance, tick, frame: () => P.frame && { seaYaw: P.frame.seaYaw }, node: () => P.node,
  headNode: () => P.nodes && P.nodes.head || null, ticks: () => P.ticks, env: () => P.S ? env() : null, visible: () => !!(P.group && P.group.visible)
};
root.LI_SPOTTER.page = api2; root.LI_SPOTTER.attach = attach; root.__spotter = api2;
})(typeof window !== 'undefined' ? window : globalThis);
