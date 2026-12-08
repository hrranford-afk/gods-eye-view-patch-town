/* polish_props.js: dock and shore props for The Gift (&polish=1 only; islands_look.html loads this file only then, and polish.js hands it the page's handles).
   Pilings along the jetty, a plank deck extension, six lanterns (an emissive glass box and a soft additive halo that breathes slowly; NO point light), three small stock bays
   whose pile follows the REAL stock (one drawn piece for each real unit, up to the tier's cap; the stock is read from __gift.state().stock, the same counts the heaps use), mooring posts
   with rope wraps, and shoreline puddle decals. Everything is instanced (a handful of draw calls). No lettering, no faces, nothing that changes a gameplay number.
   Tiers (read from __li.ultra.tier(), the page's own tier handle, as graphics_menu.js does): Low shows none of it, High the light version, Ultra the full one.
   Placement keeps clear of the boat berth, the robots' routes, the robot stands and the stock heaps (planProps below, pure and tested in tests/polish2-test.js).
   Budget (the audit's rule): at most +4,000 triangles and +10 draw calls at Ultra, no new real-time lights. */
(function (root) {
  'use strict';
  const hypot = Math.hypot, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const hash = (k, s) => { let h = Math.imul(k | 0, 374761393) + Math.imul(s | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const KINDS = ['planks', 'rope', 'glass', 'metal'];

  /* ---------- the pure rules ---------- */
  const LEVELS = {
    low: null,   /* Low shows none of the new geometry */
    high: { pilings: 8, lanterns: 4, deckPlanks: 8, moor: 2, puddles: 6, halos: false, cap: { planks: 9, rope: 6, glass: 6, metal: 4 }, shadow: false },
    ultra: { pilings: 14, lanterns: 6, deckPlanks: 14, moor: 3, puddles: 12, halos: true, cap: { planks: 15, rope: 9, glass: 10, metal: 6 }, shadow: true }
  };
  /* piece counts: one drawn piece for each real unit, up to the cap. Monotonic (more stock never shows fewer pieces), none when the stock is empty. */
  const bayPieces = (count, cap) => count > 0 ? Math.min(cap, Math.round(count)) : 0;
  /* where piece i of a kind lies in its bay's own frame (x across the open front, z toward the back wall at -.52 ... front at +.5, y up from the floor top). Deterministic. */
  function baySlot(kind, i, half) {
    const j = hash(i, kind.length * 13 + kind.charCodeAt(0)) - .5, j2 = hash(i, 71 + kind.charCodeAt(1)) - .5;
    if (kind === 'planks') { const row = i % 3, lay = Math.floor(i / 3); return { x: j * .08, y: .035 + lay * .075, z: -.3 + row * .3 + j2 * .03, yaw: j * .12, s: 1 }; }
    if (kind === 'rope') { const col = i % 3, row = Math.floor(i / 3) % 2, lay = Math.floor(i / 6); return { x: -.5 + col * .5 + j * .05, y: .07 + lay * .13, z: -.22 + row * .42 + j2 * .04, yaw: j * 2, s: 1 }; }
    const left = kind === 'glass' && half; const x0 = half ? (kind === 'glass' ? -.62 : .08) : -.5, dx = half && kind === 'metal' ? .26 : .3;
    if (kind === 'glass') { const col = i % 3, row = Math.floor(i / 3) % 3, lay = Math.floor(i / 9); return { x: x0 + col * .22 + j * .03, y: .13 + lay * .27, z: -.3 + row * .26 + j2 * .03, yaw: j * 6, s: 1 }; }
    const col = i % 3, row = Math.floor(i / 3) % 2, lay = Math.floor(i / 6); return { x: x0 + col * dx + j * .03, y: .15 + lay * .3, z: -.15 + row * .36 + j2 * .03, yaw: j * 3, s: 1 };
  }
  function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; let k = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0; k = clamp(k, 0, 1); return hypot(px - (ax + dx * k), pz - (az + dz * k)); }
  /* is a prop of radius r at (x, z) clear of every keep-out circle {x, z, r} and every route segment [ax, az, bx, bz, halfWidth]? */
  function clear(x, z, r, keep, routes) {
    for (const k of keep) if (hypot(x - k.x, z - k.z) < k.r + r) return false;
    for (const s of routes) if (segDist(x, z, s[0], s[1], s[2], s[3]) < s[4] + r) return false;
    return true;
  }
  function frame(J) { const c = Math.cos(J.psi), s = Math.sin(J.psi); return { c, s, W: (lx, lz) => ({ x: J.ox + lx * c + lz * s, z: J.oz - lx * s + lz * c }) }; }
  /* the whole plan, in world metres. ctx: { J (the jetty's site: ox, oz, psi, deckY), H(x,z), keep [{x,z,r}], routes [[ax,az,bx,bz,w]], tide }. Pure: the same ctx gives the same plan. */
  function planProps(level, ctx) {
    const L = LEVELS[level]; if (!L) return null;
    const J = ctx.J, F = frame(J), H = ctx.H, keep = ctx.keep || [], routes = ctx.routes || [], P = { level, pilings: [], lanternPosts: [], lanterns: [], deck: [], stringers: [], moor: [], bays: [], puddles: [], footprints: [] };
    const fp = (kind, p, r) => { P.footprints.push({ kind, x: p.x, z: p.z, r }); };
    const deckY = J.deckY;
    /* the plank deck extension: out past the tip (local x 4.7 on), cut short where it would come within reach of the berth or the boat */
    const x0 = 4.75, pitch = .205;
    for (let k = 0; k < L.deckPlanks; k++) { const lx = x0 + k * pitch, p = F.W(lx, 0), pa = F.W(lx, .6), pb = F.W(lx, -.6); if (!clear(p.x, p.z, .25, keep, []) || !clear(pa.x, pa.z, .15, keep, []) || !clear(pb.x, pb.z, .15, keep, [])) break; P.deck.push({ x: p.x, z: p.z, y: deckY, yaw: J.psi, len: 1.66 }); }
    const extEnd = x0 + P.deck.length * pitch;
    if (P.deck.length >= 4) {
      for (const lz of [-.62, .62]) { const a = F.W(x0 - .1, lz), b = F.W(extEnd, lz); P.stringers.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y: deckY - .12, yaw: J.psi, len: extEnd - x0 + .1 }); }
      for (const lz of [-.9, .9]) for (const lx of [x0 + .15, extEnd - .1]) { const p = F.W(lx, lz); if (!clear(p.x, p.z, .14, keep, routes)) continue; P.pilings.push({ x: p.x, z: p.z, r: .12, top: deckY + .3, ext: true }); fp('piling', p, .12); }
    }
    /* pilings along the jetty (outside the deck's .83 half width), then the lantern posts, then mooring posts. Candidates in order of use; each is tested against the keep-outs. */
    const side = [];
    for (let lx = -.6; lx <= 4.0; lx += 1.0) for (const lz of [-1.08, 1.08]) side.push([lx, lz]);
    for (const [lx, lz] of side) { if (P.pilings.length >= L.pilings) break; const p = F.W(lx, lz); if (!clear(p.x, p.z, .14, keep, routes)) continue; P.pilings.push({ x: p.x, z: p.z, r: .12, top: deckY + .28 }); fp('piling', p, .12); }
    const lcand = [[.4, -1.1], [2.4, -1.1], [3.4, -1.1], [-.6, -1.1], [.4, 1.1], [2.4, 1.1], [3.4, 1.1], [-.6, 1.1]];
    if (P.deck.length >= 4) lcand.unshift([extEnd - .05, -.95], [extEnd - .05, .95]);
    for (const [lx, lz] of lcand) { if (P.lanterns.length >= L.lanterns) break; const p = F.W(lx, lz); if (!clear(p.x, p.z, .16, keep, routes) || P.lanternPosts.some(q => hypot(q.x - p.x, q.z - p.z) < 1.4)) continue; const top = deckY + 1.15; P.lanternPosts.push({ x: p.x, z: p.z, r: .075, top }); P.lanterns.push({ x: p.x, z: p.z, y: top + .1, phase: P.lanterns.length * 1.7 }); fp('lantern', p, .1); }
    /* more lantern posts at the open corners of the bays (the quay in the target has lanterns on its posts), until there are as many as the tier allows */
    const mcand = [[extEnd + .1, -.9], [extEnd + .1, .9], [-2.6, -1.6], [-2.6, 1.6], [4.35, -1.1]];
    for (const [lx, lz] of mcand) { if (P.moor.length >= L.moor) break; const p = F.W(lx, lz); if (!clear(p.x, p.z, .16, keep, routes) || P.pilings.some(q => hypot(q.x - p.x, q.z - p.z) < .35) || P.lanternPosts.some(q => hypot(q.x - p.x, q.z - p.z) < .35)) continue; const gy = Math.max(H(p.x, p.z), ctx.tide || 0); P.moor.push({ x: p.x, z: p.z, r: .13, top: Math.max(deckY - .2, gy + .9), wraps: 2 }); fp('moor', p, .14); }
    /* three stock bays on dry ground behind the jetty root: a scan of the dock's own frame, nearest the root first, clear of the heaps, routes and robot stands */
    const cands = [];
    for (let lx = -11; lx <= -2.5; lx += .75) for (let lz = -7; lz <= 7; lz += .75) { const p = F.W(lx, lz), h = H(p.x, p.z); if (h < 1.05 || h > 3.2) continue; const sl = hypot(H(p.x + .8, p.z) - H(p.x - .8, p.z), H(p.x, p.z + .8) - H(p.x, p.z - .8)) / 1.6; if (sl > .3) continue; cands.push({ x: p.x, z: p.z, lx, lz, d: hypot(lx + 2.5, (lz + 2.5) * 1.3) }); }
    cands.sort((a, b) => a.d - b.d);
    const root0 = F.W(-1.2, 0), kinds = [['planks'], ['rope'], ['glass', 'metal']];
    for (const c of cands) { if (P.bays.length >= 3) break; if (!clear(c.x, c.z, 1.15, keep, routes)) continue; if (P.bays.some(b => hypot(b.x - c.x, b.z - c.z) < 2.3)) continue; P.bays.push({ x: c.x, z: c.z, yaw: Math.atan2(root0.x - c.x, root0.z - c.z), kinds: kinds[P.bays.length] }); fp('bay', c, 1.0); }
    for (const b of P.bays) { const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw); for (const lx of [-.95, .95]) { if (P.lanterns.length >= L.lanterns) break; const p = { x: b.x + lx * cy + .62 * sy, z: b.z - lx * sy + .62 * cy }; if (!clear(p.x, p.z, .16, keep, routes) || P.lanternPosts.some(q => hypot(q.x - p.x, q.z - p.z) < 1.4) || P.moor.some(q => hypot(q.x - p.x, q.z - p.z) < .4)) continue; const top = Math.max(H(p.x, p.z), H(b.x, b.z)) + 1.45; P.lanternPosts.push({ x: p.x, z: p.z, r: .06, top, land: true }); P.lanterns.push({ x: p.x, z: p.z, y: top + .1, phase: P.lanterns.length * 1.7 }); fp('lantern', p, .1); } }
    /* puddles on the wet sand either side of the jetty: low flat ground a little above the water's edge */
    const pc = [];
    for (let lx = -7; lx <= 7; lx += .6) for (let lz = -9; lz <= 9; lz += .6) { const p = F.W(lx, lz), h = H(p.x, p.z); const td = ctx.tide || 0; if (h < td + .03 || h > td + .3) continue; let wet = false; for (let a2 = 0; a2 < 8 && !wet; a2++) { const ax = Math.cos(a2 * .785) * 2.2, az = Math.sin(a2 * .785) * 2.2; if (H(p.x + ax, p.z + az) < td - .02) wet = true; } if (!wet) continue;   /* only the strip of sand at the water's edge: higher ground is grass, and a puddle on grass looks like a stone */ if (Math.abs(lz) < 1.5 && lx > -1.8 && lx < 6.5) continue; const sl = hypot(H(p.x + .6, p.z) - H(p.x - .6, p.z), H(p.x, p.z + .6) - H(p.x, p.z - .6)) / 1.2; if (sl > .22) continue; if (!clear(p.x, p.z, .8, keep, routes)) continue; pc.push({ x: p.x, z: p.z, y: h, k: hash(Math.round(lx * 10) + 97 * Math.round(lz * 10), 5) }); }
    pc.sort((a, b) => a.k - b.k);
    for (const q of pc) { if (P.puddles.length >= L.puddles) break; if (P.puddles.some(b => hypot(b.x - q.x, b.z - q.z) < 1.8)) continue; P.puddles.push({ x: q.x, z: q.z, y: q.y, sx: .55 + hash(P.puddles.length, 3) * .6, sz: .4 + hash(P.puddles.length, 4) * .45, yaw: hash(P.puddles.length, 6) * 3.1 }); }
    return P;
  }
  const CORE = { LEVELS, KINDS, bayPieces, baySlot, clear, frame, planProps, segDist, hash };
  root.LI_POLISH_PROPS_CORE = CORE;
  if (typeof location === 'undefined' || typeof document === 'undefined') return;   /* node: only the pure rules */

  /* ---------- the page part ---------- */
  const Q = new URLSearchParams(location.search);
  if (Q.get('polish') !== '1') return;
  const S = { E: null, T: null, built: false, group: null, level: null, plan: null, err: [], t: 0, last: 0, stockAt: -9, stock: null, shown: {}, ims: {}, lanternBase: [], tries: 0, on: true };
  const tierNow = () => { try { return root.__li.ultra.tier(); } catch (e) { return 'high'; } };
  const ctxNow = () => {
    const E = S.E, li = root.__li, PH = root.LI_PHYS && root.LI_PHYS.page; if (!li || !PH || !PH.layoutReady || !PH.layoutReady()) return null;
    const J = li.repair && li.repair.site && li.repair.site(); if (!J) return null; const Lo = PH.layout(); if (!Lo || !Lo.dock) return null;
    const F = frame(J), keep = [], routes = [], rt = li.campstart.rt(), Y = rt.yard(), YP = Y && Y.points;
    Lo.dock.stand.forEach(s => keep.push({ x: s.x, z: s.z, r: .8 })); const tl = F.W(-.2, -1.6), sp = F.W(.5, -1.9); keep.push({ x: tl.x, z: tl.z, r: .8 }, { x: sp.x, z: sp.z, r: .8 });
    Lo.stores.forEach(s => keep.push({ x: s.x, z: s.z, r: 1.7 })); keep.push({ x: Lo.post.x, z: Lo.post.z, r: 1.5 });
    if (Lo.pad) keep.push({ x: Lo.pad.x, z: Lo.pad.z, r: 5.5 });   /* the unloading pad: a row of crate slots of about 7 m along the shore (its direction is not on the page's public layout) */
    try { root.LI_BOAT_DRIVE.page.landings().forEach(l => { const b = l.berth || l; if (b && isFinite(b.x)) keep.push({ x: b.x, z: b.z, r: 1.7 }); }); } catch (e) { /* no landings yet */ }
    try { const b = root.LI_BOAT_DRIVE.page.state(); if (b && b.ready && b.b && isFinite(b.b.x)) keep.push({ x: b.b.x, z: b.b.z, r: 1.8 }); } catch (e) { /* no boat yet */ }
    try { const t = root.__gift.spots().tender; if (t && t.wp) keep.push({ x: t.wp.x, z: t.wp.z, r: 1.2 }); } catch (e) { /* none */ }
    if (YP) {
      const ap = YP.apron; (YP.bays || []).forEach(b => routes.push([b.fx, b.fz, ap.x, ap.z, 1.4])); (YP.drops || []).forEach(d => routes.push([ap.x, ap.z, d.x, d.z, 1.4]));
      try { (rt.sim().pl.work || []).forEach(w => { let p = [ap.x, ap.z]; (w.via || []).concat([[w.x, w.z]]).forEach(q => { routes.push([p[0], p[1], q[0], q[1], 1.4]); p = q; }); }); } catch (e) { /* none */ }
      Lo.dock.stand.forEach(s => routes.push([ap.x, ap.z, s.x, s.z, 1.5]));
    }
    return { J, H: (x, z) => li.H(x, z), keep, routes, tide: (() => { try { return li.tide(); } catch (e) { return 0; } })() };
  };
  const scn = () => S.E.sceneNow ? S.E.sceneNow() : S.E.scene;   /* the page makes a new scene on every tier change (setQuality), and attach runs once, so ask for the live one */
  function mk(geo, color, n, shadow, o) {
    const m = new (o && o.basic ? S.T.MeshBasicMaterial : S.T.MeshStandardMaterial)(Object.assign(o && o.basic ? {} : { roughness: .88, metalness: .02, flatShading: true }, { color: new S.T.Color(color).convertSRGBToLinear() }, (o && o.mat) || {}));
    const im = new S.T.InstancedMesh(geo, m, n); im.frustumCulled = false; im.castShadow = !!shadow; im.receiveShadow = !(o && o.basic); im.setColorAt(0, new S.T.Color(1, 1, 1)); im.count = 0; S.group.add(im); return im;
  }
  let _q, _e, _m, _s, _p, _c;
  function scratch() { const t = S.T; _q = new t.Quaternion(); _e = new t.Euler(); _m = new t.Matrix4(); _s = new t.Vector3(); _p = new t.Vector3(); _c = new t.Color(); }
  function put(im, x, y, z, sx, sy, sz, ry, rx, rz, col) { const i = im.count++; _e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m); if (col !== undefined) im.setColorAt(i, _c.setHex(col).convertSRGBToLinear()); return i; }
  const WOOD = [0x4a3e33, 0x56463a, 0x3f352c, 0x504236], NEW = [0x86704f, 0x7a6244, 0x8f7b5a], GLASSC = [0x58b8a4, 0x6fb9a8, 0x4aa38f], METALC = [0x8d9291, 0x7b8180, 0x9a6a4a], ROPEC = [0xb19a6b, 0xa68f60, 0xc2ad7c];
  const pick = (a, k) => a[Math.floor(hash(k, 17) * a.length) % a.length];

  function build(ctx, level) {
    const t = S.T, L = LEVELS[level], P = planProps(level, ctx); if (!P) return; S.plan = P; S.level = level; scratch();
    const g = S.group = new t.Group(); g.name = 'polish_props'; scn().add(g); S.ims = {}; const sh = L.shadow;
    const H = ctx.H, deckY = ctx.J.deckY;
    /* A: cylinders (pilings, lantern posts, mooring posts, bottles, drums), unit height 1 so the instance scale sets the height */
    const cyl = new t.CylinderGeometry(1, 1, 1, 6, 1, false);
    const A = S.ims.cyl = mk(cyl, 0xffffff, 96, false);
    P.pilings.forEach((p, k) => { const base = Math.min(H(p.x, p.z), ctx.tide || 0) - .25, h = p.top - base; put(A, p.x, base + h / 2, p.z, p.r * (1 + hash(k, 2) * .1), h, p.r * (1 + hash(k, 3) * .1), hash(k, 4) * 3, 0, 0, pick(WOOD, k)); });
    P.lanternPosts.forEach((p, k) => { const base = (p.land ? H(p.x, p.z) : Math.min(H(p.x, p.z), ctx.tide || 0)) - .25, h = p.top - base; put(A, p.x, base + h / 2, p.z, p.r, h, p.r, 0, 0, 0, 0x4d4033); });
    P.moor.forEach((p, k) => { const base = H(p.x, p.z) - .1, h = p.top - base; put(A, p.x, base + h / 2, p.z, p.r, h, p.r, k, 0, 0, pick(WOOD, k + 9)); });
    /* B: boxes (deck planks, stringers, bay frames, plank piles, lantern caps), unit cube */
    const B = S.ims.box = mk(new t.BoxGeometry(1, 1, 1), 0xffffff, 140, sh);
    P.deck.forEach((p, k) => put(B, p.x, p.y - .02, p.z, .19, .045, p.len, p.yaw, 0, 0, pick(NEW, k)));
    P.stringers.forEach((p, k) => put(B, p.x, p.y, p.z, p.len, .09, .1, p.yaw, 0, 0, 0x5e4e3a));
    P.lanterns.forEach((p, k) => put(B, p.x, p.y - .13, p.z, .2, .04, .2, 0, 0, 0, 0x3d3329));
    P.lanterns.forEach((p, k) => put(B, p.x, p.y + .15, p.z, .17, .035, .17, .4, 0, 0, 0x3d3329));
    S.bayInfo = [];
    P.bays.forEach((b, bi) => {
      const cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), W = (lx, lz) => ({ x: b.x + lx * cy + lz * sy, z: b.z - lx * sy + lz * cy });
      let hMax = -9, hMin = 9; for (const [lx, lz] of [[-.8, -.55], [.8, -.55], [-.8, .55], [.8, .55], [0, 0]]) { const w = W(lx, lz), h = H(w.x, w.z); hMax = Math.max(hMax, h); hMin = Math.min(hMin, h); }
      const top = hMax + .07, c0 = W(0, 0); put(B, c0.x, (top + hMin - .15) / 2, c0.z, 1.6, top - hMin + .15, 1.1, b.yaw, 0, 0, 0x5e4e3a);
      const wall = (lx, lz, sx, sy, sz) => { const w = W(lx, lz); put(B, w.x, top + sy / 2, w.z, sx, sy, sz, b.yaw, 0, 0, pick(WOOD, bi * 7 + Math.round(lx * 10))); };
      wall(0, -.52, 1.6, .62, .07); wall(-.78, 0, .07, .5, 1.1); wall(.78, 0, .07, .5, 1.1); wall(-.78, .52, .1, .82, .1); wall(.78, .52, .1, .82, .1);
      S.bayInfo.push({ x: b.x, z: b.z, yaw: b.yaw, top, kinds: b.kinds });
    });
    /* C: rope coils (rope in the bays, and the wraps on the mooring posts) */
    const C = S.ims.rope = mk(new t.TorusGeometry(1, .3, 3, 8), 0xffffff, 48, false);
    P.moor.forEach((p, k) => { for (let w = 0; w < p.wraps; w++) put(C, p.x, p.top - .18 - w * .14, p.z, .17, .17, .17, 0, Math.PI / 2, 0, pick(ROPEC, k + w)); });
    /* D: the lantern glass, unlit (emissive only), brightness breathes per instance */
    const D = S.ims.glass = mk(new t.BoxGeometry(.16, .24, .16), 0xffffff, 8, false, { basic: true });
    P.lanterns.forEach((p, k) => put(D, p.x, p.y, p.z, 1, 1, 1, 0, 0, 0, 0xffc77a));
    /* E: puddles (flat, dark, sky-tinted, soft) */
    const E2 = S.ims.pud = mk(new t.CircleGeometry(1, 12), 0x7e9aab, 16, false, { basic: true, mat: { transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } });
    E2.renderOrder = 2;
    P.puddles.forEach(p => put(E2, p.x, p.y + .025, p.z, p.sx, p.sz, 1, p.yaw, -Math.PI / 2, 0));
    /* F: halos (Ultra only): soft additive sprites that face the camera */
    if (L.halos) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,200,120,.9)'); gr.addColorStop(.35, 'rgba(255,170,80,.35)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
      const tex = new t.CanvasTexture(cv);
      S.ims.halo = mk(new t.PlaneGeometry(1, 1), 0xffffff, 8, false, { basic: true, mat: { map: tex, transparent: true, blending: t.AdditiveBlending, depthWrite: false } });
      S.ims.halo.renderOrder = 3; P.lanterns.forEach(p => put(S.ims.halo, p.x, p.y, p.z, 1.1, 1.1, 1, 0, 0, 0, 0xffffff));
    }
    /* the bay contents are appended after the static pieces to the same three meshes (planks to the boxes, coils to the rope, bottles and drums to the cylinders), so the stock adds no draw call;
       refreshBays rewrites only that tail whenever the stock changes */
    S.bayBase = { box: B.count, cyl: A.count, rope: C.count }; S.shown = {}; S.drawn = { planks: 0, rope: 0, glass: 0, metal: 0 }; S.stock = null; S.stockAt = -9;
    S.built = true; show(S.on); refreshBays(true);
  }
  function refreshBays(force) {
    if (!S.built) return; let st = null; try { st = root.__gift.state().stock; } catch (e) { st = null; } if (!st) return;
    const L = LEVELS[S.level], want = {}; KINDS.forEach(k => { want[k] = bayPieces(st[k] || 0, L.cap[k]); });
    if (!force && KINDS.every(k => want[k] === S.shown[k])) return;
    S.shown = want; const P = S.plan, B = S.ims.box, A = S.ims.cyl, C = S.ims.rope; B.count = S.bayBase.box; A.count = S.bayBase.cyl; C.count = S.bayBase.rope; S.drawn = { planks: 0, rope: 0, glass: 0, metal: 0 };
    P.bays.forEach((b, bi) => {
      const info = S.bayInfo[bi], cy = Math.cos(b.yaw), sy = Math.sin(b.yaw), half = b.kinds.length > 1;
      b.kinds.forEach(kind => {
        for (let i = 0; i < want[kind]; i++) {
          const sl = baySlot(kind, i, half), x = info.x + sl.x * cy + sl.z * sy, z = info.z - sl.x * sy + sl.z * cy, y = info.top + sl.y;
          if (kind === 'planks') put(B, x, y, z, 1.1, .07, .17, b.yaw + sl.yaw, 0, 0, pick(NEW, i));
          else if (kind === 'rope') put(C, x, y, z, .2, .2, .2, b.yaw + sl.yaw, Math.PI / 2, 0, pick(ROPEC, i));
          else if (kind === 'glass') put(A, x, y, z, .06, .26, .06, sl.yaw, 0, 0, pick(GLASSC, i));
          else put(A, x, y, z, .15, .3, .15, sl.yaw, 0, 0, pick(METALC, i));
          S.drawn[kind]++;
        }
      });
    });
    [B, A, C].forEach(im => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
  }
  function glow(now) {
    const P = S.plan, D = S.ims.glass; if (!P || !D) return; let night = 1; try { const e = root.__li.clock.light().elev; night = e < 12 ? 1.35 : 1; } catch (e) { night = 1; }
    P.lanterns.forEach((p, i) => { const k = (.86 + .14 * Math.sin(now * .9 + p.phase) + .05 * Math.sin(now * 2.3 + p.phase * 2)) * night; D.setColorAt(i, _c.setRGB(1 * k, .78 * k, .48 * k).multiplyScalar(1)); });
    D.instanceColor.needsUpdate = true;
    const H2 = S.ims.halo; if (H2) { const cq = S.E.camera.quaternion; P.lanterns.forEach((p, i) => { const k = (.86 + .14 * Math.sin(now * .9 + p.phase)) * night * (1.0 + .0); _p.set(p.x, p.y, p.z); _s.set(1.1 * k, 1.1 * k, 1); _m.compose(_p, cq, _s); H2.setMatrixAt(i, _m); }); H2.instanceMatrix.needsUpdate = true; }
  }
  /* the page's own triangle counter (sceneTris) reads each mesh's own visibility, not its parent's, so hide the children as well as the group */
  function show(v) { if (!S.group) return; S.group.visible = !!v; S.group.children.forEach(c => { c.visible = !!v; }); }
  const api = {
    attach: function (E) { S.attaches = (S.attaches || 0) + 1; S.E = E; S.T = E.THREE; S.built = false; S.group = null; S.plan = null; S.level = null; S.tries = 0; S.ims = {}; },
    /* once a frame (from polish.js pre) */
    tick: function (on) {
      try {
        S.on = on !== false; const E = S.E; if (!E || !S.T) return; const sc = scn(); if (S.scene && S.scene !== sc) { S.built = false; S.group = null; S.plan = null; S.level = null; S.ims = {}; } S.scene = sc;   /* a new scene: the old group went with the old scene */
        const want = tierNow();   /* 'low', 'high' or 'ultra'; Low has no level, so nothing is built (and what was built is taken away) */
        if (S.built && S.level !== want) { if (S.group) { scn().remove(S.group); S.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } S.built = false; S.group = null; S.plan = null; S.level = null; }
        if (!S.built) { if (!LEVELS[want] || !S.on) return; if ((S.tries++ % 6) !== 0) return; const ctx = ctxNow(); if (!ctx) return; build(ctx, want); }
        show(S.on);
        const now = performance.now() / 1000; if (now - S.stockAt > .4) { S.stockAt = now; refreshBays(false); }
        glow(now);
      } catch (e) { S.err.push(e.message); if (S.err.length > 20) S.err.shift(); }
    },
    stats: function () {
      let tris = 0, calls = 0;
      if (S.group) S.group.traverse(o => { if (o.isMesh && o.visible && S.group.visible) { const g = o.geometry, n = (g.index ? g.index.count / 3 : g.attributes.position.count / 3) * (o.isInstancedMesh ? o.count : 1); if (o.isInstancedMesh && !o.count) return; tris += n; calls++; } });
      return { built: S.built, level: S.level, tris: Math.round(tris), calls, shown: Object.assign({}, S.shown), drawn: Object.assign({}, S.drawn), plan: S.plan && { pilings: S.plan.pilings.length, lanterns: S.plan.lanterns.length, deck: S.plan.deck.length, moor: S.plan.moor.length, bays: S.plan.bays.length, puddles: S.plan.puddles.length, halos: !!S.ims.halo }, err: S.err.slice() };
    },
    footprints: () => S.plan ? S.plan.footprints.slice() : [], plan: () => S.plan, bays: () => S.plan ? S.plan.bays.map(b => ({ x: b.x, z: b.z, yaw: b.yaw, kinds: b.kinds })) : [], ctx: ctxNow,
    group: () => S.group, state: () => ({ attaches: S.attaches, built: S.built, level: S.level, err: S.err.slice() })
  };
  root.LI_POLISH_PROPS = api;
})(typeof window !== 'undefined' ? window : globalThis);
