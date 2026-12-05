/* THE LOG CART, page layer and standalone demo (?game=gift&level=1&cart=demo).  The rules live in the pure ledger cart/cart_model.js.
   Loaded only with &cart=demo (one loader line and one frame-hook line in islands_look.html). With no flag this file is never fetched and nothing here runs.
   WHAT IT SHOWS: the long timber (3 m, too long for one robot) is not carried between two robots. The roller lifts ONE END at a time onto a small hand-built cart with its tool boom,
   drops the side stakes in, throws two straps over, backs onto the hitch eye, drops the pin, hooks the two crossed safety chains, winds the jack up and tows the cart to bearers by the planks heap,
   where it unhitches, unstraps and lowers one end at a time. Every step is asked of the ledger with numbers measured in the scene that frame; a refusal is shown in words and the demo stops there.
   THE DEMO RUNS WITHOUT THE CREW: the loader adds &crew=0, so no crew file is fetched and no two-robot carry runs. The level's own roller is LENT to the demo through the camp routine's own
   'task' state (the same door the crew uses): the camp still stands it on the ground, tilts it to the slope and plays its roll clip. Its boom is built here (two links, the second telescopes),
   a plain two-link reach; grip_view.js is not used. The roller is put beside the cart before the first frame (staging); after that nothing is moved by name.
   HELD AT EVERY MOMENT: the timber's pose is solved each frame from what holds its two ends (ground, bunk, bearer, closed tool). A stake, a strap hook, the pin and a chain hook are either in
   their place or rigidly in the closed tool. Nothing else moves them.
   DETAIL: q=low builds a light cart (about 800 triangles, same silhouette, same holds); otherwise the full one (round spoked wheels, stake pockets, ratchets, pin on a chain, crossed chains, jack handle).
   HONEST: strap tension is a counted number (two ratchet strokes), not an elastic model. The spring that dips the cart is a damped spring on the ledger's load, not tyre physics. The site and the
   route are fixed for the home island (world 9001): the shore there slopes about 6 degrees along the route and 8 across; the ledger has no brake or slope rule. The boom is not checked
   against the roller's own body. Bearers are in place before the demo starts. Allocation in the frame loop is not avoided here (a demo, one robot). */
(function (root) {
'use strict';
root.LI_CART = { on: false };
if (typeof window === 'undefined' || typeof document === 'undefined') return;
const Q0 = new URLSearchParams(location.search);
if (Q0.get('game') !== 'gift' || Q0.get('cart') !== 'demo') return;
const MD = root.LI_CART_MODEL; if (!MD) return;
const C = MD.C, PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const toward = (v, g, m) => Math.abs(g - v) <= m ? g : v + Math.sign(g - v) * m;
const LOW = Q0.get('q') === 'low' || Q0.get('cartlod') === 'low';
const FAULT = Q0.get('cartfault') || '', CAM = Q0.get('cartcam') || 'follow', RATE = clamp(Number(Q0.get('cartrate') || 1), .25, 8);
let T = null, L = null;
try { const st = document.createElement('style'); st.textContent = '#gd > *:not(#gd-right):not(#gd-fade):not(#gd-menu):not(#gs-panel),#gd-right > *:not(#gd-menu-btn):not(#gs-chip),#gd-hint,#gd-strip,#gd-phys,#gd-left,#gd-toast,#gd-compass,#gd-ledgerline,#gd-ledger-btn,#gd-notes-btn,#bd,#bd-main,#mn-goal,#mn-say,#crew-hud{display:none !important}';   /* the demo keeps Menu and Sound; the level's strip, cards, pointers, ledger and notebook have nothing to do with it */ document.documentElement.appendChild(st); } catch (e) { /* no page */ }
const V = { ready: false, errs: [], t: 0, frames: 0, refusals: [], halted: null, done: false, step: 0, cap: '', log: [], maxStep: 0, unheld: 0, reachMiss: 0 };
const ERR = (tag, e) => { if (V.errs.length < 30) V.errs.push(tag + ' ' + (e && e.message || e)); };
/* the site: the cart's axle at the start, its heading, and how far it is towed. findSite() looks for open, dry, gentle ground near the planks heap; this is only the fallback. */
let SITE = { x: 25.0, z: 4.5, yaw: PI / 2, tow: 5.5, LS: -1 };   /* LS: the side (sign of lat) the timber lies on and is unloaded to */
/* everything in the scene taller than a metre (trees, rocks, huts, heaps) is an obstacle: the work needs a clear strip 7 m wide and 17 m long. Among the clear strips the gentlest ground wins, then the nearest to the planks heap. */
function findSite(scene) {
  const obs = [], v = new T.Vector3(), m4 = new T.Matrix4(), sc = new T.Vector3(), q = new T.Quaternion(), bx = new T.Box3();
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const hb = g.boundingBox.max.y - g.boundingBox.min.y, rb = Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) / 2;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); m4.decompose(v, q, sc); if (hb * sc.y > 1.0 && rb * sc.x < 9) obs.push({ x: v.x, z: v.z, r: Math.min(1.6, rb * sc.x * .45) }); } }
    else { bx.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const h = bx.max.y - bx.min.y, r = Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z) / 2; if (h > 1.0 && r < 9 && bx.min.y > -2) obs.push({ x: (bx.min.x + bx.max.x) / 2, z: (bx.min.z + bx.max.z) / 2, r: Math.min(3, r * .8) }); } });
  let st = null; try { st = root.LI_PHYS.page.layout().stores; } catch (e) { st = null; } const home = st && st[0] ? st[0] : { x: SITE.x, z: SITE.z };
  if (st) for (const o of st) obs.push({ x: o.x, z: o.z, r: 2.2 });
  let best = null; const tow = SITE.tow;
  for (let yi = 0; yi < 8; yi++) for (const LS of [-1, 1]) { const yaw = wrap(yi * PI / 4), s = Math.sin(yaw), c = Math.cos(yaw);
    for (let X = home.x - 26; X <= home.x + 26; X += 1) for (let Z = home.z - 26; Z <= home.z + 26; Z += 1) {
      const P = (lat, al) => [X + lat * LS * c + al * s, Z - lat * LS * s + al * c]; let ok = true, hmin = 1e9, hmax = -1e9;
      for (const [lat, al] of [[0, 0], [0, tow], [1, -3], [1, 3.4], [3.4, -3], [3.4, 3.4], [-1.9, 0], [-1.9, tow + 5], [0, tow + 5.4], [1.15, tow], [3.4, tow + 3.4], [3.4, tow - 3], [-1.9, tow - 3]]) { const p = P(lat, al), h = root.__li.H(p[0], p[1]); if (h < 1.1) { ok = false; break; } hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
      if (!ok) continue; let cam = 0;
      for (const o of obs) { const dx = o.x - X, dz = o.z - Z, al = dx * s + dz * c, lat = (dx * c - dz * s) * LS; if (al > -5.6 - o.r && al < tow + 6.9 + o.r && lat > -3.0 - o.r && lat < 4.5 + o.r) { ok = false; break; } for (const a0 of [1, tow + 1]) { const ca = camAng(), qx = -Math.cos(ca) * 16, qz = Math.sin(ca) * 16, ux = lat, uz = al - a0, tt = clamp((ux * qx + uz * qz) / 256, 0, 1), dd = hyp(ux - qx * tt, uz - qz * tt); if (dd < 1.8 + o.r) cam++; } }
      if (!ok) continue; const h0 = root.__li.H(X, Z), along = Math.abs(root.__li.H(X + s * tow, Z + c * tow) - h0) / tow, cross = Math.abs(root.__li.H(X + c * 1.5, Z - s * 1.5) - root.__li.H(X - c * 1.5, Z + s * 1.5)) / 3;
      const score = along * 14 + cross * 10 + (hmax - hmin) * .6 + cam * 4 + hyp(X - home.x, Z - home.z) * .03; if (!best || score < best.score) best = { x: X, z: Z, yaw, LS, tow, score, along, cross, cam, obs: obs.length }; } }
  return best;
}
const TB = { len: 3.0, wid: .24, th: .12, mass: 43, grip: 1.25 };   /* the timber; grip: tool point, metres from its middle */
const K = { WRIST_V: .9, V_FREE: .8, ACC_FREE: .6, YAW_RATE: 1.4, DROP: .1, R_WHEEL: .3, TRACK: .52, DRAW_H: .38, JACK_AT: 1.45, LAT0: 1.0, ALONG0: -.035, LATB: 1.15, COUPLER: [0, .185, -.98], MOUNT: [0, .33, -.1], L1: .42, L2: .42, L2X: .95 };
const H = (x, z) => Math.max(root.__li.H(x, z), -.3);

/* ---------------- geometry: everything is merged, flat shaded, coloured per face (no textures) ---------------- */
const PAL = { paint: 0x4f8a86, paint2: 0x5b9a93, primer: 0xc9c2a4, rust: 0x8a5230, rust2: 0x6e3f24, iron: 0x3d4144, steel: 0x7c8487, rubber: 0x232526, wood: 0x9a7b55, wood2: 0xb39468, endgrain: 0xc9ac7c, web: 0xd8862e, web2: 0xc27324, yellow: 0xd9a520, cream: 0xd8cfae, blue: 0x5f7f8f, red: 0xb5442e };
const hash3 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function Acc() { this.p = []; this.c = []; }
/* col: a palette key, or [key, chipRate] for weathered paint (chips show primer and rust), or a function(centroid, normal) -> key */
Acc.prototype.add = function (geo, m, col) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m); const pos = g.attributes.position, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), cen = new T.Vector3(), k = new T.Color();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2); n.copy(c).sub(b).cross(a.clone().sub(b)).normalize(); cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    let key = typeof col === 'function' ? col(cen, n) : col, chip = 0; if (Array.isArray(key)) { chip = key[1]; key = key[0]; }
    const pn = cen.dot(n), q = hash3(Math.round(pn * 40) + Math.round(n.x * 3) * 7 + Math.round(n.y * 3) * 13 + Math.round(n.z * 3) * 29, Math.round((cen.x * (1 - Math.abs(n.x)) + cen.y * 2.7 * (1 - Math.abs(n.y))) * 9), Math.round(cen.z * (1 - Math.abs(n.z)) * 9));
    if (chip && q < chip) key = q < chip * .45 ? 'rust' : q < chip * .75 ? 'rust2' : 'primer';
    k.setHex(PAL[key] === undefined ? 0xff00ff : PAL[key]).convertSRGBToLinear(); const j = .9 + .2 * hash3(Math.round(q * 1e6), 7, 3) + (n.y > .5 ? .06 : n.y < -.5 ? -.12 : 0);
    for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(k.r * j, k.g * j, k.b * j); }
  }
  g.dispose(); return this;
};
Acc.prototype.box = function (w, h, d, x, y, z, col, rx, ry, rz) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)); m.setPosition(x, y, z); return this.add(new T.BoxGeometry(w, h, d), m, col); };
Acc.prototype.cyl = function (r0, r1, h, seg, x, y, z, col, axis, open) { const m = new T.Matrix4(); if (axis === 'x') m.makeRotationZ(PI / 2); else if (axis === 'z') m.makeRotationX(PI / 2); m.setPosition(x, y, z); return this.add(new T.CylinderGeometry(r0, r1, h, seg, 1, !!open), m, col); };
Acc.prototype.tor = function (r, tube, rs, ts, x, y, z, col, axis) { const m = new T.Matrix4(); if (axis === 'y') m.makeRotationX(PI / 2); else if (axis === 'x') m.makeRotationY(PI / 2); m.setPosition(x, y, z); return this.add(new T.TorusGeometry(r, tube, rs, ts), m, col); };
Acc.prototype.tris = function () { return this.p.length / 9; };
let MAT = null;
Acc.prototype.mesh = function (name) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, MAT); m.name = name; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; return m; };
const trisOf = o => { let n = 0; o.traverse(m => { if (m.isMesh && m.geometry && m.visible) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); }); return Math.round(n); };

/* the cart: origin on the ground under the middle of the axle, +z to the hitch, +x is lat. Wheels are their own meshes; so is every part that a tool moves. */
function buildCart() {
  const G = new T.Group(); G.name = 'log_cart'; G.rotation.order = 'YXZ'; const body = new T.Group(); body.name = 'cart_body'; G.add(body);
  const P = { G, body, wheels: [], stakes: {}, pockets: {} }, a = new Acc(), LS = SITE.LS, pt = ['paint', .34], pt2 = ['paint2', .28];
  /* the pole (drawbar) from behind the rear bunk to the hitch eye, in lengths so the chipped paint breaks along it */
  const n = LOW ? 3 : 6; for (let i = 0; i < n; i++) { const z0 = -.78 + i * 2.6 / n; a.box(.075, .075, 2.6 / n, 0, K.DRAW_H, z0 + 1.3 / n, i % 2 ? pt : pt2); }
  a.box(.05, .05, 1.0, 0, .3, 0, 'iron', 0, PI / 2, 0);                               /* the axle */
  a.box(.06, .09, .06, 0, .34, 0, 'rust');                                              /* axle to pole */
  if (!LOW) { a.box(.04, .04, .62, .16, .34, .3, pt, .14, -.5, 0); a.box(.04, .04, .62, -.16, .34, .3, pt, .14, .5, 0); }   /* two braces from the axle ends to the pole */
  for (const zb of [C.REAR, C.FRONT]) {
    for (let i = 0; i < (LOW ? 1 : 3); i++) { const w = .7 / (LOW ? 1 : 3); a.box(w, .1, .14, -.35 + w / 2 + i * w, C.BUNK_H - .05, zb, i % 2 ? 'wood2' : 'wood'); }   /* the bolster: a baulk of wood */
    a.box(.1, .05, .1, 0, C.BUNK_H - .125, zb, 'rust');                                 /* its saddle on the pole */
    if (!LOW) { a.box(.72, .012, .15, 0, C.BUNK_H + .004, zb, 'iron'); a.box(.03, .03, .03, .3, C.BUNK_H + .02, zb + .05, 'steel'); a.box(.03, .03, .03, -.3, C.BUNK_H + .02, zb - .05, 'steel'); }   /* a wear strip and two bolt heads */
    for (const sx of [-1, 1]) {
      const px = sx * .385, key = (zb === C.REAR ? 'rear' : 'front') + ':' + (sx < 0 ? 'L' : 'R'); P.pockets[key] = new T.Vector3(px, C.BUNK_H - .1, zb);
      if (LOW) a.box(.09, .14, .09, px, C.BUNK_H - .05, zb, c => c.y > C.BUNK_H ? 'iron' : 'rust');
      else { for (const [dx, dz, w, d] of [[-.038, 0, .014, .09], [.038, 0, .014, .09], [0, -.038, .062, .014], [0, .038, .062, .014]]) a.box(w, .15, d, px + dx, C.BUNK_H - .045, zb + dz, ['rust', 0]); a.box(.09, .014, .09, px, C.BUNK_H - .125, zb, 'iron'); a.box(.1, .03, .012, px, C.BUNK_H - .03, zb + .05, 'steel'); }   /* a real socket: four walls, a floor, a strap round it */
    }
  }
  /* strap stations: a reel with a ratchet on the loading side, a hook eye on the far side */
  P.strapZ = [C.REAR - .16, C.FRONT + .16];
  for (const zs of P.strapZ) {
    a.box(.05, .05, .1, 0, .37, zs + (zs < 0 ? .05 : -.05), 'rust'); a.box(.92, .035, .035, 0, .44, zs, pt);            /* a cross rail for the strap ends */
    a.cyl(.05, .05, .07, LOW ? 6 : 10, LS * .46, .44, zs, 'web2', 'z'); a.box(.02, .13, .09, LS * .46, .44, zs - .045, 'steel'); a.box(.02, .13, .09, LS * .46, .44, zs + .045, 'steel');   /* the reel between two cheeks */
    if (LOW) a.box(.05, .05, .03, -LS * .47, .44, zs, 'steel'); else a.tor(.03, .009, 4, 8, -LS * .475, .44, zs, 'steel', 'z');   /* the far eye */
  }
  /* hitch eye, lying flat so a pin drops through it */
  a.tor(.05, .016, LOW ? 3 : 5, LOW ? 6 : 12, 0, K.DRAW_H, C.HITCH, 'steel', 'y'); a.box(.05, .03, .08, 0, K.DRAW_H, C.HITCH - .085, 'rust');
  /* jack: an outer tube clamped to the pole; the inner leg and the wind handle are separate */
  a.box(.06, .22, .06, .07, K.DRAW_H - .02, K.JACK_AT, pt2); a.box(.1, .04, .08, .04, K.DRAW_H, K.JACK_AT, 'rust');
  /* the pin's holder and the chain anchors on the pole */
  a.box(.04, .03, .04, 0, K.DRAW_H + .05, 1.7, 'steel'); if (!LOW) { a.box(.03, .03, .03, .05, K.DRAW_H - .02, 1.78, 'steel'); a.box(.03, .03, .03, -.05, K.DRAW_H - .02, 1.78, 'steel'); a.box(.02, .05, .02, .09, K.DRAW_H + .02, 1.58, 'steel'); a.box(.02, .05, .02, -.09, K.DRAW_H + .02, 1.58, 'steel'); a.box(.22, .02, .03, 0, K.DRAW_H + .04, 1.58, 'rust'); }
  if (!LOW) { a.box(.3, .012, .1, 0, K.DRAW_H + .044, .25, 'primer'); a.box(.02, .02, .02, .13, K.DRAW_H + .05, .25, 'red'); }   /* a load plate on the pole: the load's middle belongs just ahead of the axle */
  body.add(a.mesh('cart_frame'));
  /* wheels */
  const w = new Acc();
  if (LOW) { w.cyl(K.R_WHEEL, K.R_WHEEL, .09, 10, 0, 0, 0, c => hyp(c.y, c.z) > .2 || Math.abs(c.x) < .04 ? 'rubber' : 'rust', 'x'); w.cyl(.11, .11, .11, 6, 0, 0, 0, 'rust2', 'x'); }
  else {
    w.add(new T.TorusGeometry(K.R_WHEEL - .04, .045, 6, 18), new T.Matrix4().makeRotationY(PI / 2), (c, nn) => (Math.round(Math.atan2(c.y, c.z) * 18 / PI) % 3 === 0 && hyp(c.y, c.z) > K.R_WHEEL - .02) ? 'iron' : 'rubber');   /* the tyre, with a tread block every third facet */
    w.add(new T.TorusGeometry(K.R_WHEEL - .085, .016, 4, 18), new T.Matrix4().makeRotationY(PI / 2), ['paint', .5]);   /* the rim */
    for (let i = 0; i < 6; i++) { const an = i * PI / 3; w.box(.022, .19, .03, 0, Math.cos(an) * .12, Math.sin(an) * .12, i % 2 ? 'rust' : ['paint', .5], an, 0, 0); }   /* six spokes */
    w.cyl(.045, .05, .12, 8, 0, 0, 0, 'rust2', 'x'); w.cyl(.02, .02, .15, 6, 0, 0, 0, 'steel', 'x');
  }
  for (const sx of [-1, 1]) { const m = w.mesh('cart_wheel'); m.position.set(sx * K.TRACK, K.R_WHEEL, 0); G.add(m); P.wheels.push(m); }
  /* stakes: lifted out and dropped in by a tool */
  const s = new Acc(); s.box(.048, .4, .048, 0, .2, 0, ['paint2', .4]); s.box(.056, .05, .056, 0, .4, 0, 'yellow'); if (!LOW) { s.box(.06, .014, .06, 0, .115, 0, 'iron'); s.box(.012, .06, .012, .03, .37, 0, 'steel'); }   /* a yellow cap, a stop collar that sits on the pocket rim */
  for (const key of MD.STAKES) { const m = s.mesh('cart_stake_' + key); m.userData = { key, state: 'in' }; m.position.copy(P.pockets[key]); body.add(m); P.stakes[key] = m; }
  /* jack leg (slides in the tube) and its wind handle */
  const j = new Acc(); j.box(.04, .36, .04, 0, .18, 0, 'steel'); j.box(.17, .02, .2, 0, .01, 0, 'rust'); if (!LOW) j.box(.17, .05, .02, 0, .035, .09, 'rust');   /* a spade foot */
  P.jack = j.mesh('cart_jack_leg'); P.jack.position.set(.07, 0, K.JACK_AT); body.add(P.jack);
  const hd = new Acc(); hd.box(.02, .05, .02, 0, .025, 0, 'steel'); hd.box(.11, .02, .02, .05, .055, 0, 'steel'); hd.box(.025, .06, .025, .1, .09, 0, 'red');
  P.handle = hd.mesh('cart_jack_handle'); P.handle.position.set(.07, K.DRAW_H + .09, K.JACK_AT); body.add(P.handle);
  /* ratchet handles, one per strap */
  P.ratchets = P.strapZ.map(zs => { const r = new Acc(); r.box(.03, .16, .03, 0, .08, 0, 'yellow'); r.box(.05, .03, .05, 0, .16, 0, 'red'); const m = r.mesh('cart_ratchet'); m.position.set(LS * .5, .46, zs); m.rotation.z = -LS * .5; body.add(m); return m; });
  /* a soft contact shadow under the cart (the page's own shadows are coarse at this size) */
  P.shadow = blob(1.5, 3.3); P.shadow.position.set(0, .03, .5); G.add(P.shadow);
  return P;
}
let _blobTex = null;
function blob(w, d) {
  if (!_blobTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.6, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); _blobTex = new T.CanvasTexture(cv); }
  const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: _blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.x = -PI / 2; m.renderOrder = 2; return m;
}
function buildTimber() {
  const a = new Acc(), n = LOW ? 1 : 5; for (let i = 0; i < n; i++) a.box(TB.wid, TB.th, TB.len / n, 0, 0, -TB.len / 2 + (i + .5) * TB.len / n, (c, nn) => Math.abs(nn.z) > .9 ? 'endgrain' : (i % 2 ? 'wood' : 'wood2'));
  if (!LOW) { a.box(TB.wid + .004, .02, .05, 0, TB.th / 2 - .012, -1.25, 'primer'); a.box(TB.wid + .004, .02, .05, 0, TB.th / 2 - .012, 1.25, 'primer'); }   /* two chalk marks where the tool takes it */
  const m = a.mesh('cart_timber'); m.userData.shadow = blob(.7, 3.3); return m;
}
function buildBearer(len) { const a = new Acc(); a.box(len, .1, .12, 0, .05, 0, c => Math.abs(c.x) > len / 2 - .01 ? 'endgrain' : 'wood'); return a.mesh('cart_bearer'); }
/* the tool head: a grapple whose two jaws go right round the timber. Origin: the wrist point; it hangs down -y; local z is the timber's axis. */
function buildTool() {
  const g = new T.Group(); g.name = 'cart_tool'; const a = new Acc(); a.cyl(.05, .055, .05, 8, 0, -.025, 0, 'rust'); a.cyl(.06, .06, .014, 8, 0, -.045, 0, 'yellow'); a.box(.34, .05, .09, 0, -.075, 0, ['cream', .25]); a.box(.1, .02, .094, 0, -.075, 0, 'blue');
  g.add(a.mesh('cart_tool_head')); g.userData.jaws = [];
  for (const sx of [-1, 1]) {
    const j = new Acc(), w = LOW ? .05 : .06;   /* the hinge is at the head's end; closed, the hook passes under the timber and the two tips overlap in the middle */
    j.box(.022, .19, w, sx * .012, -.095, 0, 'iron'); j.box(.15, .022, w, -sx * .053, -.185, 0, 'iron'); j.box(.03, .03, w + .006, -sx * .125, -.178, 0, 'yellow'); if (!LOW) { j.cyl(.018, .018, w + .02, 6, 0, 0, 0, 'steel', 'z'); j.box(.03, .05, w + .004, sx * .012, -.03, 0, 'rust'); }
    const m = j.mesh('cart_tool_jaw'); m.position.set(sx * .152, -.09, sx * .0); m.userData.sx = sx; g.add(m); g.userData.jaws.push(m);
  }
  return g;
}
function buildBoom() {
  const g = new T.Group(); g.name = 'cart_boom'; const mk = f => { const a = new Acc(); f(a); const m = a.mesh('cart_boom_part'); g.add(m); return m; }, u = g.userData;
  u.base = mk(a => { a.cyl(.1, .13, .1, 10, 0, -.06, 0, 'iron'); a.cyl(.085, .085, .09, 10, 0, .01, 0, 'rust'); });
  u.l1 = mk(a => { a.box(.12, .11, 1, 0, 0, .5, ['cream', .22]); a.box(.128, .118, .14, 0, 0, .3, 'blue'); });
  u.el = mk(a => { a.cyl(.07, .07, .14, 10, 0, 0, 0, 'rust', 'x'); });
  u.l2 = mk(a => { a.box(.1, .095, 1, 0, 0, .5, ['cream', .22]); a.box(.108, .103, .1, 0, 0, .93, 'yellow'); });
  u.rod = mk(a => { a.box(.06, .058, 1, 0, 0, .5, 'steel'); });
  u.wr = mk(a => { a.cyl(.05, .05, .07, 8, 0, .02, 0, 'iron'); });
  return g;
}
/* the roller's tow bar and clevis: a fork that slides over the hitch eye; the pin drops through both */
function buildCoupler() { const a = new Acc(); a.box(.06, .05, .42, 0, 0, .2, ['cream', .3]); a.box(.09, .016, .12, 0, .034, -.03, 'steel'); a.box(.09, .016, .12, 0, -.034, -.03, 'steel'); a.box(.09, .08, .02, 0, 0, .03, 'steel'); a.box(.3, .03, .04, 0, .0, .12, 'rust'); a.box(.03, .05, .03, .14, .02, .12, 'steel'); a.box(.03, .05, .03, -.14, .02, .12, 'steel'); return a.mesh('cart_coupler'); }
function buildPin() { const a = new Acc(); a.cyl(.012, .012, .17, 6, 0, -.045, 0, 'steel'); a.tor(.022, .007, 4, 8, 0, .06, 0, 'red', 'x'); return a.mesh('cart_pin'); }
function buildHook() { const a = new Acc(); a.box(.02, .07, .02, 0, -.035, 0, 'steel'); a.box(.05, .02, .02, .015, -.07, 0, 'steel'); a.box(.02, .04, .02, .04, -.055, 0, 'steel'); a.box(.035, .035, .035, 0, .0, 0, 'yellow'); return a.mesh('cart_hook'); }
/* a span between two points: a unit-long part (along +z) placed, aimed and stretched */
const _up = () => new T.Vector3(0, 1, 0);
function span(m, A, B) { m.position.copy(A); const d = B.distanceTo(A); if (d < 1e-5) { m.visible = false; return; } m.visible = true; m.lookAt(B); m.scale.z = d; }
function unitBox(w, h, key) { const a = new Acc(); a.box(w, h, 1, 0, 0, .5, key); const m = a.mesh('cart_span'); return m; }

/* ---------------- the scene state ---------------- */
const S = { grp: null, cart: null, tb: null, boom: null, tool: null, R: null, marks: null, nMark: 0, bearers: [], cam: null };
const lw = (o, x, y, z) => o.localToWorld(new T.Vector3(x, y, z));
const cartPt = (lat, y, along) => lw(S.cart.body, lat, y, along);          /* a point on the sprung body */
const cartXZ = (lat, along) => { const K0 = S.cart.pose, s = Math.sin(K0.yaw), c = Math.cos(K0.yaw); return { x: K0.x + lat * c + along * s, z: K0.z - lat * s + along * c }; };   /* a ground point beside the cart */
function setup(scene) {
  T = root.THREE; MAT = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, metalness: .06 });
  const rt = root.__li.campstart.rt(), sim = rt.sim(), ri = sim.robots.findIndex(r => r.kind === 'roller'); if (ri < 0) throw new Error('the level has no roller');
  S.grp = new T.Group(); S.grp.name = 'cart_demo'; scene.add(S.grp);
  { let f = null; try { f = Q0.get('cartsite') ? null : findSite(scene); } catch (e) { ERR('site', e); } if (f) SITE = f; V.site = SITE; }
  /* the ledger */
  L = MD.create(); MD.addRobot(L, { id: 'roller', tool: 'grapple', endMax: 25, tow: true }); MD.addTimber(L, { id: 't1', len: TB.len, wid: TB.wid, mass: TB.mass, t: 0 }); MD.addHeap(L, { id: 'planks' });
  /* the cart, parked: jack down, the two loading-side stakes already out and stuck in the sand beside their pockets ("stakes off to load") */
  const P = S.cart = buildCart(); P.pose = { x: SITE.x, z: SITE.z, yaw: SITE.yaw, dip: 0, dipV: 0, spin: 0, jack: 0, hitched: false }; S.grp.add(P.G); placeCart(0);
  const side = SITE.LS < 0 ? 'L' : 'R';
  for (const bk of MD.BUNKS) { const key = bk + ':' + side, m = P.stakes[key]; MD.stake(L, key, false, 0); const g = cartXZ(SITE.LS * .62, (bk === 'rear' ? C.REAR : C.FRONT) + .2); S.grp.attach(m); m.position.set(g.x, H(g.x, g.z) - .13, g.z); m.rotation.set(.06, SITE.yaw, -.05); m.userData.state = 'sand'; }
  /* the timber on the shore beside the cart */
  const tb = S.tb = { mesh: buildTimber(), C: new T.Vector3(), d: new T.Vector3(), ends: { a: { rest: 'ground' }, b: { rest: 'ground' } }, held: null, onCart: false, lat: 0, mem: {} }; S.grp.add(tb.mesh); S.grp.add(tb.mesh.userData.shadow);
  { const A = cartXZ(SITE.LS * K.LAT0, K.ALONG0 - TB.len / 2), B = cartXZ(SITE.LS * K.LAT0, K.ALONG0 + TB.len / 2), a = new T.Vector3(A.x, H(A.x, A.z) + TB.th / 2, A.z), b = new T.Vector3(B.x, H(B.x, B.z) + TB.th / 2, B.z); tb.d.copy(b).sub(a).normalize(); tb.C.copy(a).add(b).multiplyScalar(.5); }
  /* the bearers where the cart will stop: two, their tops level (the downhill one stands on a packer) */
  { const s = Math.sin(SITE.yaw), c = Math.cos(SITE.yaw), ex = SITE.x + s * SITE.tow, ez = SITE.z + c * SITE.tow, at = al => ({ x: ex + SITE.LS * K.LATB * c + al * s, z: ez - SITE.LS * K.LATB * s + al * c }), p = [at(-.5), at(.9)], top = Math.max(H(p[0].x, p[0].z), H(p[1].x, p[1].z)) + .1;
    p.forEach((q, i) => { const m = buildBearer(.9); m.position.set(q.x, top - .1, q.z); m.rotation.y = SITE.yaw; S.grp.add(m); const gap = top - .1 - H(q.x, q.z); if (gap > .01) { const a = new Acc(); a.box(.5, gap + .04, .2, 0, -(gap + .04) / 2 + .001, 0, 'wood2'); m.add(a.mesh('cart_packer')); } S.bearers.push({ m, top: new T.Vector3(q.x, top, q.z), name: i ? 'front' : 'rear' }); });
    MD.layBearers(L, 'planks', { n: 2, slope: Math.atan2(S.bearers[1].top.y - S.bearers[0].top.y, 1.4) * 180 / PI }, 0); }
  /* the roller: lent by the camp routine, stood beside the cart before the first frame */
  const R = S.R = { i: ri, x: 0, z: 0, yaw: 0, v: 0, lean: 0, node: null, k: 2.08, f: 1, cov: 0, hand: new T.Vector3(), handT: new T.Vector3(), wrist: new T.Vector3(), jaw: 0, jawT: 0, toolYaw: SITE.yaw, carry: null, sh: null, goal: null };
  { const g = cartXZ(SITE.LS * 3.4, -3.05); R.x = g.x; R.z = g.z; R.yaw = wrap(SITE.yaw + (SITE.LS > 0 ? -PI / 2 : PI / 2)); const sr = sim.robots[ri]; sr.state = 'task'; sr.timer = 0; sr.since = 0; sr.tmove = false; sr.twork = false; sr.tstall = false; sr.path = null; sr.why = null; sr.at = 'at the log cart'; sr.x = R.x; sr.z = R.z; sr.yaw = R.yaw; sr.charge = Math.max(sr.charge || 0, .9); }
  S.boom = buildBoom(); S.grp.add(S.boom); S.tool = buildTool(); S.grp.add(S.tool); S.coupler = buildCoupler(); S.grp.add(S.coupler);
  /* small things a tool carries: the pin on its chain, two safety chain hooks, two strap hooks */
  S.pin = { m: buildPin(), state: 'holder' }; S.grp.add(S.pin.m);
  S.chains = [-1, 1].map(sx => ({ sx, m: buildHook(), state: 'peg', on: false })); S.chains.forEach(c => S.grp.add(c.m));
  S.straps = [0, 1].map(i => ({ i, m: buildHook(), state: 'reel', pts: [], tension: 0, strokes: 0, seg: [0, 1, 2, 3].map(() => { const m = unitBox(.05, .008, i ? 'web' : 'web2'); S.grp.add(m); return m; }) })); S.straps.forEach(s => S.grp.add(s.m));
  const linkGeo = (() => { const a = new Acc(); a.box(.012, .012, 1, 0, 0, .5, 'steel'); return a.mesh('x').geometry; })();
  S.links = []; for (let i = 0; i < (LOW ? 9 : 24); i++) { const m = new T.Mesh(linkGeo, MAT); m.name = 'cart_chain'; m.frustumCulled = false; S.grp.add(m); S.links.push(m); }
  /* ruts and the drag groove: flat dark dabs pressed into the sand */
  S.marks = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x1c140c, transparent: true, opacity: .32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), LOW ? 90 : 260); S.marks.count = 0; S.marks.frustumCulled = false; S.marks.renderOrder = 1; S.grp.add(S.marks);
  buildScript(); ui(); V.ready = true; root.LI_CART.on = true;
}

/* ---------------- the cart on the ground ---------------- */
function placeCart(dt) {
  const P = S.cart, K0 = P.pose, G = P.G, s = Math.sin(K0.yaw), c = Math.cos(K0.yaw);
  const wl = { x: K0.x - K.TRACK * c, z: K0.z + K.TRACK * s }, wr = { x: K0.x + K.TRACK * c, z: K0.z - K.TRACK * s }, hl = H(wl.x, wl.z), hr = H(wr.x, wr.z), y0 = (hl + hr) / 2;
  /* the spring: the sprung body sinks by the ledger's dip, with a little bounce */
  const target = L ? MD.loadOf(L).dip : 0; if (dt > 0) { const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n; for (let i = 0; i < n; i++) { K0.dipV += (-(K0.dip - target) * 140 - K0.dipV * 7) * h; K0.dip += K0.dipV * h; } }
  P.body.position.y = -K0.dip;
  /* the front is held by the jack foot on the ground or by the roller's clevis */
  let frontY, frontAt;
  if (K0.hitched && S.R && S.R.node) { frontY = couplerPt().y - K.DRAW_H; frontAt = C.HITCH; } else { const j = { x: K0.x + K.JACK_AT * s, z: K0.z + K.JACK_AT * c }; frontY = H(j.x, j.z) + .2 * K0.jack * 0; frontAt = K.JACK_AT; }
  const pitch = Math.atan2(frontY - (y0 - K0.dip), frontAt);
  G.position.set(K0.x, y0, K0.z); G.rotation.set(-pitch, K0.yaw, Math.atan2(hr - hl, 2 * K.TRACK)); P.jack.position.y = .2 * K0.jack; G.updateMatrixWorld(true);
  for (const w of P.wheels) w.rotation.x = K0.spin;
}
function couplerPt() { const R = S.R; return lw(R.node, K.COUPLER[0], K.COUPLER[1], K.COUPLER[2]); }
function mark(x, z, yaw, len, wid) { const M = S.marks, i = S.nMark % M.instanceMatrix.count; S.nMark++; const m = new T.Matrix4().compose(new T.Vector3(x, H(x, z) + .025, z), new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, yaw, 0, 'YXZ')), new T.Vector3(wid, len, 1)); M.setMatrixAt(i, m); M.count = Math.min(S.nMark, M.instanceMatrix.count); M.instanceMatrix.needsUpdate = true; }
function towFollow() {
  const P = S.cart, K0 = P.pose, e = couplerPt(), dx = e.x - K0.x, dz = e.z - K0.z, D = hyp(dx, dz), Lh = C.HITCH * Math.cos(P.G.rotation.x), slack = .025;
  if (Math.abs(D - Lh) <= slack) return 0; const want = D > Lh ? Lh + slack : Lh - slack, nx = e.x - dx / D * want, nz = e.z - dz / D * want, moved = hyp(nx - K0.x, nz - K0.z) * (D > Lh ? 1 : -1);
  K0.x = nx; K0.z = nz; K0.yaw = Math.atan2(dx, dz); K0.spin += moved / K.R_WHEEL; K0.rut = (K0.rut || 0) + Math.abs(moved);
  if (K0.rut > .22) { K0.rut = 0; const s = Math.sin(K0.yaw), c = Math.cos(K0.yaw); for (const sx of [-1, 1]) mark(K0.x + sx * K.TRACK * c, K0.z - sx * K.TRACK * s, K0.yaw, .3, .09); }
  return moved;
}

/* ---------------- the timber: its pose comes from what holds its two ends ---------------- */
const sOf = e => e === 'a' ? -1 : 1;
function restPoint(rest) {   /* the point on the timber's AXIS where this support carries it (a fixed point in the world this frame), or null for the ground */
  if (rest === 'bunk:rear') return cartPt(S.tb.ends.a.lat || 0, C.BUNK_H + TB.th / 2, C.REAR); if (rest === 'bunk:front') return cartPt(S.tb.ends.b.lat || 0, C.BUNK_H + TB.th / 2, C.FRONT);
  if (rest === 'bearer:rear') return S.bearers[0].top.clone().setY(S.bearers[0].top.y + TB.th / 2); if (rest === 'bearer:front') return S.bearers[1].top.clone().setY(S.bearers[1].top.y + TB.th / 2); return null;
}
function poseTimber() {
  const tb = S.tb, R = S.R; if (tb.onCart) return;
  if (tb.held && tb.held.carrying) {
    const e = tb.held.e, o = e === 'a' ? 'b' : 'a', sg = sOf(e) * TB.grip, G = toolPoint().clone(); G.y -= TB.th / 2; const P = restPoint(tb.ends[o].rest);
    if (P) { const dir = P.clone().sub(G).normalize(); tb.d.copy(dir).multiplyScalar(-sOf(e)); tb.C.copy(G).addScaledVector(tb.d, -sg); }
    else {   /* the other end is on the ground: it stays in line and is dragged or pushed along the sand */
      const E = tb.C.clone().addScaledVector(tb.d, sOf(o) * TB.len / 2), Lg = TB.len / 2 + TB.grip, u = new T.Vector3(E.x - G.x, 0, E.z - G.z).normalize(), E0 = E.clone();
      for (let i = 0; i < 3; i++) { const dy = G.y - E.y, r = Math.sqrt(Math.max(.01, Lg * Lg - dy * dy)); E.set(G.x + u.x * r, 0, G.z + u.z * r); E.y = H(E.x, E.z) + TB.th / 2; }
      tb.d.copy(E).sub(G).normalize().multiplyScalar(-sOf(e)); tb.C.copy(G).addScaledVector(tb.d, -sg);
      tb.drag = (tb.drag || 0) + hyp(E.x - E0.x, E.z - E0.z); if (tb.drag > .07) { tb.drag = 0; mark(E.x, E.z, Math.atan2(tb.d.x, tb.d.z), .16, .22); }
    }
  } else {
    const pa = restPoint(tb.ends.a.rest), pb = restPoint(tb.ends.b.rest);
    if (pa && pb) { tb.d.copy(pb).sub(pa).normalize(); tb.C.copy(pa).addScaledVector(tb.d, tb.mem.fromA); }
    else if (pa || pb) { const e = pa ? 'b' : 'a', P = pa || pb, E = tb.C.clone().addScaledVector(tb.d, sOf(e) * TB.len / 2); E.y = H(E.x, E.z) + TB.th / 2; tb.d.copy(P).sub(E).normalize().multiplyScalar(-sOf(e)); tb.C.copy(E).addScaledVector(tb.d, -sOf(e) * TB.len / 2); }
  }
}
function drawTimber() {
  const tb = S.tb, m = tb.mesh, sh = m.userData.shadow;
  if (!tb.onCart) { const z = tb.d, x = _up().cross(z).normalize(), y = z.clone().cross(x); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); m.position.copy(tb.C); }
  const c = tb.onCart ? m.getWorldPosition(new T.Vector3()) : tb.C, d = tb.onCart ? new T.Vector3(0, 0, 1).transformDirection(m.matrixWorld) : tb.d, g = H(c.x, c.z);
  sh.visible = !tb.onCart; sh.position.set(c.x, g + .03, c.z); sh.rotation.order = 'YXZ'; sh.rotation.set(-PI / 2, Math.atan2(d.x, d.z), 0); sh.material.opacity = clamp(1.1 - (c.y - g) * 1.6, .25, 1);
}
/* how far the timber's underside is above a support's top, measured where the axis passes over it */
function gapOver(top) { const tb = S.tb, hx = tb.d.x, hz = tb.d.z, t = ((top.x - tb.C.x) * hx + (top.z - tb.C.z) * hz) / (hx * hx + hz * hz); return tb.C.y + tb.d.y * t - TB.th / 2 - top.y; }
const bunkTop = which => cartPt(0, C.BUNK_H, which === 'rear' ? C.REAR : C.FRONT);
/* the timber's place in the cart's own frame (lat of a point, along of the middle) */
function inCart(p) { return S.cart.body.worldToLocal(p.clone()); }

/* ---------------- the roller: driving, the boom, the tool ---------------- */
function bindRoller() { const rt = root.__li.campstart.rt(), R = S.R, node = rt.node(R.i); if (!node) return false; if (node !== R.node) { R.node = node; const a = node.getObjectByName('shell_l'), b = node.getObjectByName('shell_r'); R.sh = a && b ? { a, b, za: a.rotation.z, zb: b.rotation.z } : null; } node.updateMatrixWorld(true); R.k = new T.Vector3().setFromMatrixColumn(node.matrixWorld, 0).length();
  /* The game holds a robot that the player has not started yet in its bay, every frame (gift_day.js holdRobots), and the camp then draws it there. On the low tier (two robots) the roller is that robot. When the lent state did not survive the frame, the demo seats the body itself, the way the camp's own place() does. */
  if (R.gOff === undefined) { const w = new T.Vector3().setFromMatrixPosition(node.matrixWorld); R.gOff = w.y - H(w.x, w.z) + .02; }
  if (R.wrote) R.own = rt.sim().robots[R.i].state !== 'task'; R.rx0 = node.rotation.x; seatRoller(); return true; }
function seatRoller() {
  const R = S.R, n = R.node; if (!R.own || !n) return; const x = R.x, z = R.z, fx = Math.sin(R.yaw), fz = Math.cos(R.yaw), hf = H(x + fx * .9, z + fz * .9), hb = H(x - fx * .9, z - fz * .9), hc = H(x, z);
  const p = new T.Vector3(x, Math.max(hc, (hf + hb) / 2) - .02 + clamp(R.gOff, -.1, .4), z); if (n.parent) { n.parent.updateMatrixWorld(true); n.parent.worldToLocal(p); }
  n.rotation.order = 'YXZ'; n.position.copy(p); n.rotation.set(-Math.atan2(hf - hb, 1.8), R.yaw, 0); R.rx0 = n.rotation.x; n.visible = true; n.updateMatrixWorld(true);
}
function driveRoller(dt) {
  const R = S.R, g = R.goal, sr = root.__li.campstart.rt().sim().robots[R.i]; let acc = 0;
  if (g && !g.done) {
    const dx = g.x - R.x, dz = g.z - R.z, dist = hyp(dx, dz);
    if (g.face !== undefined && dist < .04) { R.v = 0; R.yaw = wrap(R.yaw + clamp(wrap(g.face - R.yaw), -K.YAW_RATE * dt, K.YAW_RATE * dt)); if (Math.abs(wrap(g.face - R.yaw)) < .01) { R.yaw = g.face; g.done = true; } }
    else if (dist < .04) { R.x = g.x; R.z = g.z; R.v = 0; if (g.face === undefined) g.done = true; }
    else {
      const th = Math.atan2(dx, dz); if (g.rev === undefined) g.rev = Math.abs(wrap(th - R.yaw)) > PI / 2 + .15; const want = g.rev ? wrap(th + PI) : th, err = wrap(want - R.yaw);
      if (Math.abs(err) > .05 && Math.abs(R.v) < .03 && !g.rolling && dist > .3) R.yaw = wrap(R.yaw + clamp(err, -K.YAW_RATE * dt, K.YAW_RATE * dt));
      else { g.rolling = true; const vmax = g.vmax || K.V_FREE, a = g.acc || K.ACC_FREE, vt = Math.min(vmax, Math.max(.05, Math.sqrt(2 * a * .8 * dist))), v0 = Math.abs(R.v), v1 = toward(v0, vt, a * dt); acc = (v1 - v0) / Math.max(dt, 1e-4);
        if (g.cart) { try { MD.move(L, dt, Math.min(v1, MD.speedCap(L))); } catch (e) { refusal(e); } }
        const step = Math.min(v1 * dt, dist), sg = g.rev ? -1 : 1;
        /* the last few hand-widths are a straight creep onto the mark: no steering, so it always arrives */
        if (dist < .3) { R.x += dx / dist * step; R.z += dz / dist * step; R.v = v1 * (dx * Math.sin(R.yaw) + dz * Math.cos(R.yaw) < 0 ? -1 : 1); }
        else { R.yaw = wrap(R.yaw + clamp(err, -.5 * dt, .5 * dt)); R.x += Math.sin(R.yaw) * step * sg; R.z += Math.cos(R.yaw) * step * sg; R.v = v1 * sg; } }
    }
  } else R.v = 0;
  /* leaning into the pull: the nose dips while it speeds up with the cart behind, and lifts as it brakes */
  R.lean += ((g && g.cart && !g.done ? clamp(acc / C.ACC, -1, 1) * .075 : 0) - R.lean) * Math.min(1, dt * 5);
  R.wrote = true; sr.state = 'task'; sr.x = R.x; sr.z = R.z; sr.yaw = R.yaw; sr.tmove = Math.abs(R.v) > .03; sr.twork = false; sr.charge = Math.max(sr.charge, .6);
}
const toolPoint = () => new T.Vector3(S.R.wrist.x, S.R.wrist.y - K.DROP, S.R.wrist.z);   /* where the closed jaws hold */
function poseBoom(dt) {
  const R = S.R, node = R.node, k = R.k, u = S.boom.userData; node.rotation.x = (R.rx0 || 0) + R.lean; node.updateMatrixWorld(true);
  if (R.sh) { R.sh.a.rotation.z = R.sh.za + R.cov; R.sh.b.rotation.z = R.sh.zb - R.cov; }
  /* the hand goes to its target at a steady speed */
  const dh = R.handT.clone().sub(R.hand), dl = dh.length(), stepv = (R.handV || K.WRIST_V) * dt; if (dl <= stepv) R.hand.copy(R.handT); else R.hand.addScaledVector(dh, stepv / dl);
  R.jaw = toward(R.jaw, R.jawT, dt * 1.8);
  const M = lw(node, K.MOUNT[0], K.MOUNT[1], K.MOUNT[2]), kb = 2.08 /* the boom is one real length on every tier: the low tier draws a smaller roller (1.6), and a boom scaled with it cannot reach the bunks */, L1 = K.L1 * kb, L2a = K.L2 * kb, L2b = K.L2X * kb, dx = R.hand.x - M.x, dz = R.hand.z - M.z, r = hyp(dx, dz), dy = R.hand.y - M.y; let d = hyp(r, dy);
  let L2 = clamp(Math.max(L2a, d - .5 * L1), L2a, L2b); if (d > L1 + L2 - .01) { d = L1 + L2 - .01; if (R.f < .01) V.reachMiss++; }
  const psi = Math.atan2(dx, dz), a1 = Math.atan2(dy, r) + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), ex = Math.cos(a1) * L1, ey = Math.sin(a1) * L1, sc = d / Math.max(1e-6, hyp(r, dy)), b1 = Math.atan2(dy * sc - ey, r * sc - ex);
  /* folded: both links lie flat along the back, the second on the first, under the shell */
  const f = R.f, fs = f * f * (3 - 2 * f), psiF = node.rotation.y + PI, P = psi + wrap(psiF - psi) * fs, A = a1 + (.05 - a1) * fs, B = b1 + (PI - .1 - b1) * fs, LL = L2 + (L2a - L2) * fs;
  const hx = Math.sin(P), hz = Math.cos(P), E = new T.Vector3(M.x + hx * Math.cos(A) * L1, M.y + Math.sin(A) * L1, M.z + hz * Math.cos(A) * L1), W = new T.Vector3(E.x + hx * Math.cos(B) * LL, E.y + Math.sin(B) * LL, E.z + hz * Math.cos(B) * LL);
  R.wrist.copy(W); u.base.position.copy(M); u.base.rotation.y = P; span(u.l1, M, E); u.el.position.copy(E); u.el.rotation.set(0, P, 0); const dirF = W.clone().sub(E).normalize(), slv = E.clone().addScaledVector(dirF, L2a); span(u.l2, E, slv); span(u.rod, E.clone().addScaledVector(dirF, L2a * .5), W); u.wr.position.copy(W);
  S.boom.visible = true; S.tool.visible = R.f < .93; S.tool.position.copy(W); S.tool.rotation.set(0, R.toolYaw, 0);
  for (const j of S.tool.userData.jaws) j.rotation.z = j.userData.sx * (1 - R.jaw) * .95;
  /* the tow bar and clevis on its tail */
  const cp = couplerPt(); S.coupler.position.copy(cp); S.coupler.rotation.set(0, node.rotation.y, 0);
}
/* ---------------- things in the tool or in their place ---------------- */
function carried() {
  const R = S.R, P = S.cart, tp = toolPoint(), cy = P.pose.yaw;
  for (const key in P.stakes) { const m = P.stakes[key]; if (m.userData.state === 'tool') { m.position.set(tp.x, tp.y - .36, tp.z); m.rotation.set(0, cy, 0); } }
  /* the pin: in its holder on the pole, in the tool, or through the clevis and the eye. A short chain ties it to the pole. */
  const pin = S.pin, hold = cartPt(0, K.DRAW_H + .12, 1.7), eye = cartPt(0, K.DRAW_H + .07, C.HITCH); pin.m.position.copy(pin.state === 'tool' ? tp.clone().setY(tp.y - .04) : pin.state === 'in' ? eye : hold); pin.m.rotation.y = cy;
  let li = 0; const chain = (A, B, n, sag) => { let p0 = A; for (let i = 1; i <= n; i++) { const t = i / n, p = A.clone().lerp(B, t); p.y -= Math.sin(t * PI) * sag; const g = H(p.x, p.z) + .02; if (p.y < g) p.y = g; if (li < S.links.length) span(S.links[li++], p0, p); p0 = p; } };
  const nPin = LOW ? 3 : 6, nCh = LOW ? 3 : 9; chain(cartPt(0, K.DRAW_H + .06, 1.62), pin.m.position.clone().setY(pin.m.position.y + .06), nPin, .06);
  /* two safety chains from the pole: on their pegs, in the tool, or crossed over to the roller's tow bar */
  for (const c of S.chains) { const peg = cartPt(c.sx * .09, K.DRAW_H + .05, 1.58), anchor = cartPt(c.sx * .05, K.DRAW_H - .03, 1.78), eyeR = lw(R.node, -c.sx * .14 / R.k, K.COUPLER[1] + .045 / R.k, K.COUPLER[2] + .12 / R.k);
    c.m.position.copy(c.state === 'tool' ? tp : c.state === 'on' ? eyeR : peg); c.m.rotation.y = cy; chain(anchor, c.m.position.clone(), nCh, c.state === 'on' ? .1 : .05); }
  for (; li < S.links.length; li++) S.links[li].visible = false;
  /* the straps: webbing from the reel, over the corners it has passed, to the hook */
  const LS = SITE.LS, top = C.BUNK_H + TB.th + .012, half = TB.wid / 2 + .012;
  S.straps.forEach((s, i) => { const zs = P.strapZ[i], reel = cartPt(LS * .46, .49, zs), eye = cartPt(-LS * .475, .44, zs), c1 = cartPt(S.tb.lat + LS * half, top, zs), c2 = cartPt(S.tb.lat - LS * half, top, zs);
    const hook = s.state === 'tool' ? tp.clone() : s.state === 'on' ? eye : reel.clone().setY(reel.y + .03); s.m.position.copy(hook); s.m.rotation.set(0, cy + (LS > 0 ? PI : 0), s.state === 'reel' ? 0 : 0);
    const hl = inCart(hook), pts = [reel]; if (s.state !== 'reel' && S.tb.onCart) { if (LS * (hl.x - S.tb.lat) < half - .02) pts.push(c1); if (LS * (hl.x - S.tb.lat) < -half + .02 && hl.y < top + .25) pts.push(c2); } pts.push(hook); s.pts = pts; s.over = pts.length === 4;
    for (let q = 0; q < 4; q++) { const m = s.seg[q]; if (q < pts.length - 1 && s.state !== 'reel') { span(m, pts[q], pts[q + 1]); } else m.visible = false; }
    P.ratchets[i].rotation.z = -LS * (.5 - (s.ratchet || 0)); });
}

/* ---------------- the script: one step at a time, each asks the ledger ---------------- */
let SEQ = [];
function refusal(e) { if (!e || !e.refused) { ERR('step', e); V.halted = 'error: ' + (e && e.message); return; } V.refusals.push({ step: V.step, code: e.code, text: e.message, t: +V.t.toFixed(1) }); V.halted = e.message.replace('cart refused: ', 'Refused: '); }
const ask = fn => { try { fn(); return true; } catch (e) { refusal(e); return false; } };
function buildScript() {
  const R = S.R, LS = SITE.LS, add = (cap, fn) => SEQ.push({ cap, fn }), face = rel => wrap(S.cart.pose.yaw + rel), side = LS < 0 ? 'L' : 'R';
  const toward0 = LS > 0 ? -PI / 2 : PI / 2;   /* heading that points from the loading side at the cart */
  const go = (cap, lat, along, rel, o) => add(cap, st => { if (!st.g) { const p = cartXZ(lat, along); st.g = R.goal = Object.assign({ x: p.x, z: p.z }, rel === null ? {} : { face: face(rel) }, o || {}); } return st.g.done; });
  const wait = (cap, s) => add(cap, st => st.t >= s);
  const handTo = (cap, pf, v) => add(cap, st => { if (!st.p) st.p = pf().clone(); R.handT.copy(st.p); R.handV = v || K.WRIST_V; return R.hand.distanceTo(R.handT) < .004; });
  const unfold = cap => { add(cap, st => { R.cov = toward(R.cov, 1, st.dt * 1.6); return R.cov >= 1; }); add(cap, st => { if (!st.i) { st.i = 1; const m = lw(R.node, K.MOUNT[0], K.MOUNT[1], K.MOUNT[2]), tc = S.tb.onCart ? S.tb.mesh.getWorldPosition(new T.Vector3()) : S.tb.C, dd = new T.Vector3(tc.x - m.x, 0, tc.z - m.z).normalize(); m.addScaledVector(dd, 1.5); m.y += .5; R.hand.copy(m); R.handT.copy(m); } R.f = toward(R.f, 0, st.dt * .9); return R.f <= 0; }); };
  const fold = cap => { add(cap, st => { R.jawT = 0; R.f = toward(R.f, 1, st.dt * .9); return R.f >= 1; }); add(cap, st => { R.cov = toward(R.cov, 0, st.dt * 1.6); return R.cov <= 0; }); };
  const jaws = (cap, to) => add(cap, st => { R.jawT = to; return Math.abs(R.jaw - to) < .01; });
  const up = (p, h) => p.clone().setY(p.y + h);
  /* a small thing: go over it, come down, close; carry; set it; open */
  const pick = (cap, pf, on) => { handTo(cap, () => up(pf(), .22 + K.DROP)); handTo(cap, () => up(pf(), K.DROP), .35); jaws(cap, 1); add(cap, () => { on(); return true; }); };
  const put = (cap, pf, on, lift) => { handTo(cap, () => up(R.hand, lift || .3)); handTo(cap, () => up(pf(), (lift || .3) + K.DROP)); handTo(cap, () => up(pf(), K.DROP), .3); add(cap, () => { on(); return !V.halted; }); jaws(cap, 0); handTo(cap, () => up(R.hand, .2)); };

  /* ---- one end of the timber ---- */
  const takeEnd = e => {
    const gp = () => S.tb.C.clone().addScaledVector(S.tb.d, sOf(e) * TB.grip).setY(S.tb.C.y + S.tb.d.y * sOf(e) * TB.grip + TB.th / 2), nm = e === 'a' ? 'rear' : 'front';
    add('The roller swings its grapple over the ' + nm + ' end', st => { R.toolYaw = Math.atan2(S.tb.d.x, S.tb.d.z); R.handT.copy(up(gp(), .25 + K.DROP)); R.handV = K.WRIST_V; return R.hand.distanceTo(R.handT) < .004; });
    handTo('The open jaws come down over the timber', () => up(gp(), K.DROP), .3);
    jaws('The jaws close right round the timber', 1);
    add('The jaws close right round the timber', st => { const gap = toolPoint().distanceTo(gp()); st.ok = ask(() => MD.close(L, 'roller', 't1', e, { gap, wrap: R.jaw, still: Math.abs(R.v) < .01 }, V.t)); if (st.ok) { S.tb.held = { e, carrying: true, y0: gp().y, g0: null }; S.tb.held.grip = toolPoint().clone(); } return st.ok; });
    wait('Closed. A pause before it takes the weight', .6);
    add('Test lift: a small rise', st => { if (!st.i) { st.i = 1; st.y = R.hand.y; } R.handT.copy(R.hand).setY(st.y + .03); R.handV = .05; return R.hand.y >= st.y + .03 - .001; });
    add('Test lift: held still. It holds', st => { if (st.t < .8) return false; const rise = toolPoint().y - S.tb.held.grip.y; return ask(() => MD.testLift(L, 'roller', { rise, held: st.t, slip: slipNow(e) }, V.t)); });
    add('It lifts the ' + nm + ' end: one end up, the other still resting', st => { if (!st.i) { st.i = 1; st.y = R.hand.y; } R.handT.copy(R.hand).setY(st.y + .16); R.handV = .3; if (R.hand.y < st.y + .159) return false; return ask(() => MD.lift(L, 'roller', { rise: toolPoint().y - S.tb.held.grip.y, slip: slipNow(e) }, V.t)); });
  };
  const slipNow = e => { const tb = S.tb, g = tb.C.clone().addScaledVector(tb.d, sOf(e) * TB.grip); g.y += TB.th / 2; return Math.max(0, g.distanceTo(toolPoint()) - .02); };
  /* swing the held end over its support and lower until it is measured resting there */
  const setEnd = (e, where, topF, latErr) => {
    const nm = e === 'a' ? 'rear' : 'front', isBunk = where.indexOf('bunk') === 0, words = isBunk ? 'the ' + where.slice(5) + ' bunk' : 'the ' + where.slice(7) + ' bearer';
    /* the tool's target: the place over the support, moved along the timber to where the tool holds it */
    const over = h => { const top = topF(), tb = S.tb, ax = new T.Vector3(tb.d.x, 0, tb.d.z).normalize(), o = e === 'a' ? 'b' : 'a', P = restPoint(tb.ends[o].rest) || tb.C.clone().addScaledVector(tb.d, sOf(o) * TB.len / 2);
      const dirH = new T.Vector3(top.x - P.x, 0, top.z - P.z).normalize(), far = hyp(top.x - P.x, top.z - P.z), now = hyp(R.hand.x - P.x, R.hand.z - P.z); void ax; void far;
      return new T.Vector3(P.x + dirH.x * now, top.y + TB.th + K.DROP + h, P.z + dirH.z * now); };
    add('It carries that end up and across to ' + words, st => { if (!st.i) { st.i = 1; st.y = Math.max(R.hand.y, topF().y + TB.th + K.DROP + .3); } R.handT.copy(R.hand).setY(st.y); R.handV = .35; return Math.abs(R.hand.y - st.y) < .004; });
    add('It carries that end up and across to ' + words, st => { const t = over(0); t.y = R.hand.y; if (latErr) { const c = Math.cos(S.cart.pose.yaw), s = Math.sin(S.cart.pose.yaw); t.x += latErr * c; t.z -= latErr * s; } R.handT.copy(t); R.handV = .4; return R.hand.distanceTo(t) < .004; });
    add('It lowers slowly until the timber rests on ' + words, st => { const gap = gapOver(topF()); if (gap > .004) { R.handT.copy(R.hand).setY(R.hand.y - Math.min(.02, Math.max(.0015, gap * .5))); R.handV = gap > .06 ? .22 : .07; return false; }
      R.handT.copy(R.hand); const tb = S.tb, mid = inCart(tb.C), p2 = inCart(tb.C.clone().add(tb.d)), zb = where === 'bunk:rear' ? C.REAR : C.FRONT, pe = { x: mid.x + (zb - mid.z) / (p2.z - mid.z) * (p2.x - mid.x) };
      const w = isBunk ? { gap, lat: +pe.x.toFixed(3), side, along: +mid.z.toFixed(3) } : { gap };
      if (!ask(() => MD.setOn(L, 'roller', isBunk ? where : 'bearer:planks', w, V.t))) return false;
      tb.ends[e].rest = where; tb.ends[e].lat = w.lat || 0; tb.held.carrying = false; settle(); tb.lat = ((tb.ends.a.lat || 0) + (tb.ends.b.lat || 0)) / 2; return true; });
    wait('Set down. The cart ' + (isBunk ? 'dips as it takes the weight' : 'rises as the weight comes off'), .9);
    jaws('The jaws open: that end now rests on ' + words, 0);
    add('The jaws open: that end now rests on ' + words, st => { const okk = ask(() => MD.open(L, 'roller', { clear: .05 }, V.t)); if (okk) S.tb.held = null; return okk; });
    handTo('The tool lifts clear', () => up(R.hand, .28));
  };
  /* both ends resting: remember how the timber lies on its two supports; on both bunks it rides with the cart from here */
  function settle() { const tb = S.tb, pa = restPoint(tb.ends.a.rest), pb = restPoint(tb.ends.b.rest); if (pa && pb) tb.mem.fromA = tb.C.clone().sub(pa).dot(tb.d); if (tb.ends.a.rest.indexOf('bunk') === 0 && tb.ends.b.rest.indexOf('bunk') === 0) { drawTimber(); S.cart.body.attach(tb.mesh); tb.onCart = true; } }
  function unsettle() { const tb = S.tb; if (!tb.onCart) return; S.grp.attach(tb.mesh); tb.onCart = false; tb.mesh.getWorldPosition(tb.C); tb.d.set(0, 0, 1).transformDirection(tb.mesh.matrixWorld); const pa = restPoint(tb.ends.a.rest); tb.mem.fromA = tb.C.clone().sub(pa).dot(tb.d); }

  /* ---- stakes ---- */
  const stakeIn = (bk, cap) => { const key = bk + ':' + side, m = S.cart.stakes[key]; pick(cap, () => m.getWorldPosition(new T.Vector3()).setY(m.getWorldPosition(new T.Vector3()).y + .36), () => { m.userData.state = 'tool'; });
    put(cap, () => cartPt(S.cart.pockets[key].x, S.cart.pockets[key].y + .36, S.cart.pockets[key].z), () => { if (ask(() => MD.stake(L, key, true, V.t))) { S.cart.body.attach(m); m.position.copy(S.cart.pockets[key]); m.rotation.set(0, 0, 0); m.userData.state = 'in'; } }, .42); };
  const stakeOut = (bk, cap, latTo) => { const key = bk + ':' + side, m = S.cart.stakes[key], p = S.cart.pockets[key]; pick(cap, () => cartPt(p.x, p.y + .36, p.z), () => { if (ask(() => MD.stake(L, key, false, V.t))) { S.grp.attach(m); m.userData.state = 'tool'; } });
    put(cap, () => { const g = cartXZ(latTo, p.z + .2); return new T.Vector3(g.x, H(g.x, g.z) - .13 + .36, g.z); }, () => { m.userData.state = 'sand'; }, .42); };
  /* ---- straps ---- */
  const strapOn = i => { const s = S.straps[i], zs = () => S.cart.strapZ[i], nm = i ? 'front' : 'rear', top = () => C.BUNK_H + TB.th + .3;
    pick('It takes the ' + nm + ' strap hook from its reel', () => cartPt(LS * .46, .52, zs()), () => { s.state = 'tool'; });
    handTo('It draws the strap up', () => cartPt(LS * .46, top(), zs()).setY(cartPt(0, top(), zs()).y + K.DROP)); handTo('over the timber', () => up(cartPt(-LS * .475, top(), zs()), K.DROP), .6);
    handTo('and down to the eye on the far side', () => up(cartPt(-LS * .475, .47, zs()), K.DROP), .4); add('The hook is in the eye', () => { s.state = 'on'; return true; }); jaws('The hook is in the eye', 0);
    handTo('Back to the ratchet', () => up(cartPt(-LS * .475, top(), zs()), K.DROP)); handTo('Back to the ratchet', () => up(cartPt(LS * .5, top(), zs()), K.DROP)); handTo('Back to the ratchet', () => up(cartPt(LS * .56, .64, zs()), K.DROP), .5); jaws('It takes the ratchet handle', 1);
    for (let k = 0; k < 2; k++) { add('It works the ratchet: the strap pulls tight over the timber', st => { s.ratchet = Math.min(.9, st.t * 1.6); R.handT.copy(up(cartPt(LS * (.56 - .1 * s.ratchet), .64 - .09 * s.ratchet, zs()), K.DROP)); R.handV = .5; if (st.t < .65) return false; s.tension += 110; return true; }); add('It works the ratchet: the strap pulls tight over the timber', st => { s.ratchet = Math.max(0, .9 - st.t * 2.2); R.handT.copy(up(cartPt(LS * (.56 - .1 * s.ratchet), .64 - .09 * s.ratchet, zs()), K.DROP)); return st.t > .45; }); }
    add('The ' + nm + ' strap is tight', () => ask(() => MD.strap(L, i, true, { tension: s.tension, over: !!s.over }, V.t))); jaws('The ' + nm + ' strap is tight', 0); handTo('The ' + nm + ' strap is tight', () => up(R.hand, .25)); };
  const strapOff = i => { const s = S.straps[i], zs = () => S.cart.strapZ[i], nm = i ? 'front' : 'rear', top = () => C.BUNK_H + TB.th + .3;
    handTo('It reaches over to the ' + nm + ' ratchet', () => up(cartPt(LS * .56, .64 + .3, zs()), K.DROP)); handTo('It reaches over to the ' + nm + ' ratchet', () => up(cartPt(LS * .56, .64, zs()), K.DROP), .4); jaws('It trips the ratchet: the strap goes slack', 1);
    add('It trips the ratchet: the strap goes slack', st => { s.ratchet = Math.min(.9, st.t * 2); if (st.t < .5) return false; if (!ask(() => MD.strap(L, i, false, null, V.t))) return false; s.tension = 0; s.ratchet = 0; return true; }); jaws('The ' + nm + ' strap is slack', 0);
    handTo('It lifts the hook out of the eye', () => up(cartPt(LS * .5, top(), zs()), K.DROP)); pick('It lifts the hook out of the eye', () => cartPt(-LS * .475, .47, zs()), () => { s.state = 'tool'; });
    handTo('and carries the strap back over to its reel', () => up(cartPt(-LS * .475, top(), zs()), K.DROP)); handTo('and carries the strap back over to its reel', () => up(cartPt(LS * .46, top(), zs()), K.DROP), .6); handTo('and carries the strap back over to its reel', () => up(cartPt(LS * .46, .52, zs()), K.DROP), .4);
    add('The ' + nm + ' strap is off', () => { s.state = 'reel'; return true; }); jaws('The ' + nm + ' strap is off', 0); handTo('The ' + nm + ' strap is off', () => up(R.hand, .25)); };
  /* ---- hitch, pin, chains, jack ---- */
  const windJack = (upw, cap) => { handTo(cap, () => up(cartPt(.17, K.DRAW_H + .2, K.JACK_AT), .2 + K.DROP)); handTo(cap, () => up(cartPt(.17, K.DRAW_H + .2, K.JACK_AT), K.DROP), .3); jaws(cap, 1);
    add(cap, st => { if (!st.i) { st.i = 1; if (!ask(() => MD.jack(L, upw, V.t))) return false; st.j0 = S.cart.pose.jack; } const q = Math.min(1, st.t / 2.4); S.cart.handleA = (S.cart.handleA || 0) + st.dt * (upw ? 7 : -7); S.cart.handle.rotation.y = S.cart.handleA; S.cart.pose.jack = st.j0 + ((upw ? 1 : 0) - st.j0) * q; R.handT.copy(up(cartPt(.07 + .1 * Math.cos(S.cart.handleA), K.DRAW_H + .2, K.JACK_AT - .1 * Math.sin(S.cart.handleA)), K.DROP)); R.handV = 2; return q >= 1; });
    jaws(cap, 0); handTo(cap, () => up(R.hand, .25)); };
  const hitchUp = () => {
    go('The roller drives round to the front of the cart', LS * 2.3, 5.4, null); go('The roller drives round to the front of the cart', 0, 5.4, 0);
    add('It backs up slowly: the clevis slides over the hitch eye', st => { const e = cartPt(0, K.DRAW_H, C.HITCH), cp = { x: R.x + Math.sin(R.yaw) * K.COUPLER[2] * R.k, z: R.z + Math.cos(R.yaw) * K.COUPLER[2] * R.k }, gap = hyp(cp.x - e.x, cp.z - e.z);   /* the coupler's place from the roller's own driven position: the drawn body follows it */
      if (!st.g || (st.g.done && gap > .006 && (st.n = (st.n || 0) + 1) < 40)) st.g = R.goal = { x: R.x + (e.x - cp.x), z: R.z + (e.z - cp.z), rev: st.g ? undefined : true, vmax: .22, acc: .3 };
      if (!st.g.done || st.t - (st.t0 || 0) < .3) { if (!st.g.done) st.t0 = st.t; return false; } if (gap > .006 && st.n < 40) return false;
      if (!ask(() => MD.latch(L, 'roller', true, { gap }, V.t))) return false; S.cart.pose.hitched = true; return true; });
    wait('On the eye. It stops and settles', .5); unfold('The shell opens; the boom reaches back to the hitch');
    add('The shell opens; the boom reaches back to the hitch', () => { R.toolYaw = S.cart.pose.yaw; return true; });
    pick('It takes the pin from its holder', () => cartPt(0, K.DRAW_H + .2, 1.7), () => { S.pin.state = 'tool'; });
    put('It drops the pin through the clevis and the eye', () => cartPt(0, K.DRAW_H + .16, C.HITCH), () => { if (ask(() => MD.pin(L, true, V.t))) S.pin.state = 'in'; }, .16);
    S.chains.forEach((c, i) => { pick('It takes the ' + (i ? 'second' : 'first') + ' safety chain', () => cartPt(c.sx * .09, K.DRAW_H + .06, 1.58), () => { c.state = 'tool'; });
      put('and hooks it across to the far side of the tow bar: the two chains cross', () => lw(R.node, -c.sx * .14 / R.k, K.COUPLER[1] + .05 / R.k, K.COUPLER[2] + .12 / R.k), () => { if (ask(() => MD.chain(L, i, true, { crossed: inCart(cartPt(c.sx * .05, 0, 1.78)).x * inCart(lw(R.node, -c.sx * .14 / R.k, 0, K.COUPLER[2])).x < 0 }, V.t))) c.state = 'on'; }, .14); });
    windJack(true, 'It winds the jack leg up'); fold('The boom folds away under the shell');
  };
  const unhitch = () => {
    unfold('The shell opens; the boom reaches back'); add('', () => { R.toolYaw = S.cart.pose.yaw; return true; }); windJack(false, 'It winds the jack leg down until the spade foot bites');
    S.chains.forEach((c, i) => { pick('It unhooks the ' + (i ? 'second' : 'first') + ' safety chain', () => lw(R.node, -c.sx * .14 / R.k, K.COUPLER[1] + .05 / R.k, K.COUPLER[2] + .12 / R.k), () => { if (ask(() => MD.chain(L, i, false, null, V.t))) c.state = 'tool'; }); put('and hangs it back on its peg', () => cartPt(c.sx * .09, K.DRAW_H + .06, 1.58), () => { c.state = 'peg'; }, .14); });
    pick('It pulls the pin', () => cartPt(0, K.DRAW_H + .16, C.HITCH), () => { if (ask(() => MD.pin(L, false, V.t))) S.pin.state = 'tool'; });
    put('and puts it back in its holder', () => cartPt(0, K.DRAW_H + .2, 1.7), () => { S.pin.state = 'holder'; }, .16); fold('The boom folds away');
    add('It rolls forward off the hitch eye', st => { if (!st.i) { st.i = 1; if (!ask(() => MD.latch(L, 'roller', false, null, V.t))) return false; S.cart.pose.hitched = false; const p = cartXZ(0, 5.0); st.g = R.goal = { x: p.x, z: p.z, rev: false, vmax: .3 }; } return st.g && st.g.done; });
  };
  const depart = cap => add(cap, () => ask(() => MD.depart(L, V.t)));
  const tow = () => { add('It takes up the slack and leans into the pull. A slow start', st => { if (!st.g) { const p = cartXZ(0, -K.COUPLER[2] * R.k + C.HITCH + SITE.tow); st.g = R.goal = { x: p.x, z: p.z, rev: false, vmax: C.V_LOADED, acc: C.ACC * .9, cart: true }; } if (st.t > 2.2 && !st.c) { st.c = 1; setCap('Towing: half a metre a second, the load low between the stakes, both straps tight'); } return st.g.done; });
    add('It slows and stops. The cart settles', st => { const v = Math.max(0, L.cart.v - C.ACC * st.dt); if (st.dt > 0 && L.cart.v > 0) { try { MD.move(L, st.dt, v); } catch (e) { refusal(e); } } return L.cart.v <= 0 && st.t > 1; }); add('The cart has arrived beside the bearers', () => ask(() => MD.arrive(L, V.t))); };

  /* ================= the run ================= */
  wait('A long timber lies on the shore. The log cart stands beside it: jack down, the two near stakes out', 1.5);
  go('The roller rolls up to the rear end of the timber', LS * 1.0, -3.28, toward0); unfold('Its shell opens and the boom unfolds');
  takeEnd('a'); setEnd('a', 'bunk:rear', () => bunkTop('rear')); fold('The boom folds away. One end is on the cart, the other still on the sand');
  go('It backs off and goes round to the front end', LS * 3.4, -3.28, null, { rev: true }); go('It backs off and goes round to the front end', LS * 3.4, 3.45, null); go('It goes round to the front end', LS * 1.0, 3.45, toward0);
  unfold('The shell opens and the boom unfolds'); takeEnd('b'); setEnd('b', 'bunk:front', () => bunkTop('front'), FAULT === 'lopsided' ? -LS * .13 : 0); fold('Both ends are on the bunks');
  go('It moves to the side of the cart', LS * 1.9, 3.45, null, { rev: true }); go('It moves to the side of the cart', LS * 1.9, .2, null); unfold('The shell opens');
  add('', () => { R.toolYaw = S.cart.pose.yaw; return true; });
  stakeIn('rear', 'It pulls the rear stake out of the sand and drops it in its pocket'); stakeIn('front', 'Then the front stake: the load is between four stakes');
  if (FAULT === 'lopsided') {
    add('It reaches for the strap', st => { if (st.t < 1) return false; let e = null; try { MD.strap(L, 0, true, { tension: 220, over: true }, V.t); } catch (x) { e = x; } if (e && e.refused) { V.refusals.push({ step: V.step, code: e.code, text: e.message, t: +V.t.toFixed(1), recovered: true }); setCap('Refused: ' + e.message.replace('cart refused: ', '') + '. It must lift the front end and set it straight'); st.r = 1; } return true; });
    wait('', 2.5); stakeOut('front', 'The front stake comes out again', LS * .62); fold('It goes back to the front end'); go('It goes back to the front end', LS * 1.9, 3.45, null, { rev: true }); go('It goes back to the front end', LS * 1.0, 3.45, toward0); unfold('The boom unfolds');
    add('', () => { unsettle(); return true; }); takeEnd('b'); setEnd('b', 'bunk:front', () => bunkTop('front'), 0); fold('Re-seated: the timber lies straight');
    go('Back to the side', LS * 1.9, 3.45, null, { rev: true }); go('Back to the side', LS * 1.9, .2, null); unfold('The shell opens'); add('', () => { R.toolYaw = S.cart.pose.yaw; return true; }); stakeIn('front', 'The front stake goes back in');
  }
  strapOn(0); if (FAULT !== 'strap') strapOn(1); fold('The boom folds away');
  hitchUp();
  if (FAULT === 'strap') {
    add('It tries to pull away', st => { if (st.t < .8) return false; let e = null; try { MD.depart(L, V.t); } catch (x) { e = x; } if (e && e.refused) { V.refusals.push({ step: V.step, code: e.code, text: e.message, t: +V.t.toFixed(1), recovered: true }); setCap('Refused: ' + e.message.replace('cart refused: ', '') + '. It has to go back'); } return true; });
    wait('', 2.5); unhitch(); go('It goes back to the side of the cart', LS * 2.3, 5.0, null); go('It goes back to the side of the cart', LS * 1.9, .2, null); unfold('The shell opens'); add('', () => { R.toolYaw = S.cart.pose.yaw; return true; }); strapOn(1); fold('Now both straps are on'); hitchUp();
  }
  depart('Checked: both ends on bunks, four stakes in, two straps tight, latched and pinned, jack up, load just ahead of the axle'); tow();
  unhitch();
  go('It goes round to the far side of the cart', -LS * 1.9, 5.0, null); go('It goes round to the far side of the cart', -LS * 1.9, .2, null); unfold('The shell opens');
  add('', () => { R.toolYaw = S.cart.pose.yaw; return true; }); strapOff(1); strapOff(0);
  stakeOut('front', 'It lifts the front stake out and stands it in the sand', -LS * .8); stakeOut('rear', 'and the rear stake', -LS * .8); fold('The boom folds away');
  go('It goes round behind the cart to the rear end', -LS * 1.9, -3.05, null); go('It goes round behind the cart to the rear end', LS * 1.0, -3.05, wrap(toward0 + PI));
  unfold('The boom unfolds'); add('', () => { unsettle(); return true; }); takeEnd('a'); setEnd('a', 'bearer:rear', () => S.bearers[0].top.clone()); fold('One end is on the bearers, the other still on the cart');
  go('It goes round to the front end', LS * 3.4, -3.05, null); go('It goes round to the front end', LS * 3.4, 3.45, null); go('It goes round to the front end', LS * 1.0, 3.45, toward0);
  unfold('The boom unfolds'); takeEnd('b'); setEnd('b', 'bearer:front', () => S.bearers[1].top.clone()); fold('The boom folds away');
  add('The long timber lies on its bearers. Next: stakes back in, and the cart goes back for the other one', st => { V.done = true; return false; });
}
function runScript(dt) {
  if (V.halted || V.step >= SEQ.length) return; let guard = 0;
  while (V.step < SEQ.length && guard++ < 8) { const s = SEQ[V.step]; s.st = s.st || { t: 0 }; s.st.dt = dt; if (!s.st.t && s.cap) setCap(s.cap); let done = false; try { done = s.fn(s.st); } catch (e) { refusal(e); } s.st.t += dt; if (V.halted) { setCap(V.halted); return; } if (!done) return; V.step++; dt = 0; }
}

/* ---------------- words, camera ---------------- */
function ui() { const e = document.createElement('div'); e.id = 'cart-cap'; e.style.cssText = 'position:fixed;left:14px;top:14px;z-index:9;max-width:min(640px,calc(100vw - 190px));padding:9px 16px;border-radius:12px;background:rgba(244,238,222,.94);color:#2b2620;font:700 16px/1.3 Georgia,serif;text-align:left;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.25)';    /* the level's goal line, the boat button and the stock panel have nothing to do with the demo */ document.body.appendChild(e); S.capEl = e; }
function setCap(t) { if (!t || t === V.cap) return; V.cap = t; if (S.capEl) S.capEl.textContent = t; }
/* The demo owns the camera: after the page has placed its own, the demo places the real camera itself, every frame, so no goal glide of the level can pull the view away.
   One steady view at any shape of screen: the roller, the whole timber and the whole cart inside the middle of it. On a wide screen the eye stands on the side the roller never works from, a little ahead; on a tall screen it stands behind and looks along the cart, so the length of the work runs up the screen. */
const camAng = () => CAM === 'side' ? 0 : (root.innerWidth < root.innerHeight ? -1.15 : .55);
function camera(dt, cam, camera3) {
  if (CAM === 'free' || !camera3) return;
  const R = S.R, tb = S.tb, side = CAM === 'side', asp = camera3.aspect || root.innerWidth / Math.max(1, root.innerHeight), tall = asp < 1, cy = Math.cos(SITE.yaw), sy = Math.sin(SITE.yaw), ang = camAng(), el = side ? .13 : tall ? .62 : .46;
  const base = Math.atan2(-cy * SITE.LS * Math.cos(ang) + sy * Math.sin(ang), sy * SITE.LS * Math.cos(ang) + cy * Math.sin(ang));
  const rx = Math.cos(base), rz = -Math.sin(base), fx0 = Math.sin(base), fz0 = Math.cos(base), tc = tb.onCart ? tb.mesh.getWorldPosition(new T.Vector3()) : tb.C, td = tb.onCart ? new T.Vector3(0, 0, 1).transformDirection(tb.mesh.matrixWorld) : tb.d;
  const pts = [[R.x, R.z], [R.x + Math.sin(R.yaw) * .9, R.z + Math.cos(R.yaw) * .9], [R.x - Math.sin(R.yaw) * 1.6, R.z - Math.cos(R.yaw) * 1.6], [tc.x + td.x * 1.5, tc.z + td.z * 1.5], [tc.x - td.x * 1.5, tc.z - td.z * 1.5]];
  if (R.f < .9) pts.push([R.wrist.x, R.wrist.z]);
  { const a = cartXZ(0, -.8), b = cartXZ(0, 2.05); pts.push([a.x, a.z], [b.x, b.z]); }
  let r0 = 1e9, r1 = -1e9, f0 = 1e9, f1 = -1e9; for (const q of pts) { const pr = q[0] * rx + q[1] * rz, pf = q[0] * fx0 + q[1] * fz0; r0 = Math.min(r0, pr); r1 = Math.max(r1, pr); f0 = Math.min(f0, pf); f1 = Math.max(f1, pf); }
  const tv = Math.tan((camera3.fov || 30) * PI / 360), mr = (r0 + r1) / 2, mf = (f0 + f1) / 2, fx = mr * rx + mf * fx0, fz = mr * rz + mf * fz0;
  const wantD = clamp(Math.max((r1 - r0 + .5) / (.72 * 2 * tv * asp), ((f1 - f0) * Math.sin(el) + 2.0 * Math.cos(el) + .5) / (.64 * 2 * tv)), 9, 30);
  const c = S.cam || (S.cam = { x: fx, z: fz, d: wantD }), k = Math.min(1, dt * .7); c.x += (fx - c.x) * k; c.z += (fz - c.z) * k; c.d += (wantD - c.d) * Math.min(1, dt * .5);
  const gy = H(c.x, c.z) + .55, hrel = c.d * Math.sin(el), hd = c.d * Math.cos(el), ex = c.x + Math.sin(base) * hd, ez = c.z + Math.cos(base) * hd;
  camera3.position.set(ex, Math.max(gy + hrel, H(ex, ez) + 1.2), ez); camera3.lookAt(c.x, gy, c.z); camera3.updateMatrixWorld(true);
  /* the page's own camera numbers are kept near the same view (its distance rules for detail read them): it stands at an absolute height and looks at a point at sea level, or at cam.ty when it has one */
  if (cam) { const yT = 'ty' in cam ? (cam.ty = gy) : 0, f = (gy - yT) / hrel, hor = hd * (1 + f), py = gy + hrel; cam.theta = base; cam.tx = c.x - Math.sin(base) * hd * f; cam.tz = c.z - Math.cos(base) * hd * f; cam.dist = hyp(hor, py); cam.phi = Math.atan2(py, hor); }
}

/* ---------------- the frame ---------------- */
function frame(dt, scene, camera3, cam) {
  try {
    if (!root.__li || !root.__li.ready || !root.__li.campstart || !root.__li.campstart.rt() || !root.THREE) return;
    if (!V.ready) { const rt = root.__li.campstart.rt(); if (!rt.sim() || !rt.node(0)) return; if (V.failed) return; try { setup(scene); } catch (e) { V.failed = true; ERR('setup', e); return; } }
    { let o = S.grp; while (o.parent) o = o.parent; if (o !== scene) scene.add(S.grp); }
    if (!bindRoller()) return; const full = Math.min(.1, dt);
    /* cartrate runs the same small steps more often (a test aid): the motion itself is never coarser than a tenth of a second */
    for (let n = dt > 0 ? Math.max(1, Math.round(RATE)) : 1; n > 0; n--) { dt = RATE < 1 ? full * RATE : full; V.frames++;
    if (dt > 0) { V.t += dt; runScript(dt); driveRoller(dt); seatRoller(); }
    if (S.cart.pose.hitched) towFollow(); placeCart(dt); poseBoom(dt); poseTimber(); carried(); drawTimber();
    /* the audit: the ledger must be sound and each end of the timber must be held by something */
    if (dt > 0 && V.frames % 6 === 0) { const a = MD.audit(L); if (a.length && V.log.length < 20) V.log.push({ t: V.t, audit: a }); for (const e of MD.ENDS) if (!MD.supportOf(L, L.timbers.t1, e)) V.unheld++; }
    camera(dt, cam, camera3); }
  } catch (e) { ERR('frame', e); }
}
root.LI_CART.frame = frame;
root.__cart = {
  ready: () => V.ready, site: () => V.site, errs: () => V.errs.slice(), done: () => V.done, halted: () => V.halted, step: () => V.step, steps: () => SEQ.length, caption: () => V.cap, t: () => V.t, refusals: () => V.refusals.slice(), auditLog: () => V.log.slice(), unheld: () => V.unheld, reachMiss: () => V.reachMiss,
  model: () => L, counts: () => L && MD.counts(L), place: () => L && MD.placeOf(L, L.timbers.t1), holds: () => L && { a: MD.supportOf(L, L.timbers.t1, 'a'), b: MD.supportOf(L, L.timbers.t1, 'b') }, log: () => L ? L.log.map(e => e.cause) : [],
  tris: () => S.grp ? { cart: trisOf(S.cart.G), all: trisOf(S.grp), low: LOW } : null,
  cartPose: () => S.cart && Object.assign({}, S.cart.pose), timber: () => S.tb && { x: S.tb.onCart ? S.tb.mesh.getWorldPosition(new T.Vector3()).x : S.tb.C.x, y: S.tb.onCart ? S.tb.mesh.getWorldPosition(new T.Vector3()).y : S.tb.C.y, z: S.tb.onCart ? S.tb.mesh.getWorldPosition(new T.Vector3()).z : S.tb.C.z, onCart: S.tb.onCart },
  roller: () => S.R && { x: S.R.x, z: S.R.z, yaw: S.R.yaw, v: S.R.v, fold: S.R.f, jaw: S.R.jaw, cov: S.R.cov, hand: [S.R.hand.x, S.R.hand.y, S.R.hand.z], goal: !!(S.R.goal && !S.R.goal.done) }   /* cov, hand, goal: read by the roller's head (head.js) */
};
})(typeof window !== 'undefined' ? window : globalThis);
