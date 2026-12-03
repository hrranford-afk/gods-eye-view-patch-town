/* dress.js: dressing for the level-one camp and shore of The Gift (window.LI_DRESS).
   Loaded by islands_look.html only with ?game=gift and (&level=1 or &dress=1); &dress=0 keeps it away. Without it the page is exactly as before.
   The owner's three target paintings (atlas/scene_*.jpg) have warm low light, small amber lamps, clutter that means something, pink sea thrift, rust and chipped paint.
   This file adds, as SCENERY ONLY (nothing here is stock, nothing can be picked up, nothing changes a game number):
     thrift clumps, grass tufts, shells and path stones (instanced); crates, drums, rope coils hung on stakes, glass floats netted in open crates, storm lanterns,
     a small lean-to with a workbench and tools, lantern posts along a stone-edged gravel way from the yard to the jetty (all one merged mesh with vertex colours and one small generated
     rust-and-chip texture); lamp glasses that light one by one at dusk and go out at dawn (emissive + a soft sprite glow + a ground pool, at most ONE real light, High only);
     a wet-sand sheen band that follows the tide line; a slightly warmer key light; and one delight: a gull that stands on a lantern post and hops to the next one when a robot comes by.
   How scenery is told from salvage: everything here is PUT AWAY (coils hang on stakes, floats sit netted in crates, crates and drums stand in tidy groups on dry ground above the
   storm line); loose pieces lying on the sand are the game's.
   PART A is pure (no THREE, no DOM, no clock, no Math.random): plan(seed, tier, env) and the lamp rule. tests/dress-test.js runs it in Node.
   PART B draws the plan. */
(function (root) {
  'use strict';
  const hypot = Math.hypot, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
  const hash = (k, s) => { let h = Math.imul(k | 0, 374761393) + Math.imul(s | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  function rng(seed) { let a = (seed >>> 0) || 1; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ====================================================================== PART A: the pure rules ====================================================================== */
  const DRY_Y = 1.1, SOLID_Y = 1.25;   /* metres above mean sea level. Nothing is placed below DRY_Y (the highest tide is 1.01); crates, drums, coils, floats and the bench stand higher still (SOLID_Y), up the beach from where a storm leaves most of its pieces */
  /* per tier: how many of each. Triangles per piece are in TRI (the builders in part B are held to them by the page check). */
  const TIERS = {
    low: { thrift: 24, grass: 50, shells: 10, stoneGap: 1.6, posts: 4, crates: 2, drums: 1, coils: 1, bags: 1, lanterns: 2, bench: 1, pathStep: 3, sheen: 300, sheenR: 26, sheenCell: 1.6, light: 0, gull: 1, shadow: false },
    high: { thrift: 110, grass: 250, shells: 50, stoneGap: .6, posts: 8, crates: 8, drums: 4, coils: 5, bags: 3, lanterns: 4, bench: 1, pathStep: 1, sheen: 2400, sheenR: 44, sheenCell: 1.0, light: 1, gull: 1, shadow: true },
    ultra: { thrift: 110, grass: 250, shells: 50, stoneGap: .6, posts: 8, crates: 8, drums: 4, coils: 5, bags: 3, lanterns: 4, bench: 1, pathStep: 1, sheen: 2400, sheenR: 44, sheenCell: 1.0, light: 1, gull: 1, shadow: true }
  };
  /* triangles for one of each: the most a piece can have (a stacked crate, a four-float bag). The page check holds the built meshes to the estimate made from these. */
  const TRI = { thrift: 44, grass: 7, shells: 8, stone: 15, post: 200, crate: 260, drum: 200, coil: 340, bag: 600, lantern: 160, bench: 2250, pathPer: 8, lamp: 8, sprite: 2, gull: 40, caster: 800 };
  const HEADROOM = .04;   /* the planner keeps the worst-case count this far under the tier's budget */
  const BUDGET = { low: { tris: 8000, calls: 12 }, high: { tris: 25000, calls: 40 }, ultra: { tris: 25000, calls: 40 } };
  function triEstimate(P) {
    const c = P.counts;
    return c.thrift * TRI.thrift + c.grass * TRI.grass + c.shells * TRI.shells + c.stones * TRI.stone + c.posts * TRI.post + c.crates * TRI.crate + c.drums * TRI.drum + c.coils * TRI.coil + c.bags * TRI.bag +
      c.lanterns * TRI.lantern + c.bench * TRI.bench + Math.ceil(c.path / (P.pathStep || TIERS[P.tier].pathStep || 1)) * TRI.pathPer + c.lamps * (TRI.lamp + 2 * TRI.sprite) + TRI.gull + 6 * TRI.sprite + TIERS[P.tier].sheen + (TIERS[P.tier].shadow ? 2 * TRI.caster : 0);   /* the shadow boxes are drawn twice: once into the shadow map, once (writing nothing) in the main pass */
  }
  function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; let k = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0; k = clamp(k, 0, 1); return hypot(px - (ax + dx * k), pz - (az + dz * k)); }
  /* a keep-out is a circle {x,z,r,what} or a capsule {ax,az,bx,bz,r,what} */
  /* skip: {what: true} leaves a kind out; {what: number} takes that many metres off its radius (small things may stand at the edge of a robot corridor, not in its track) */
  function hits(x, z, r, keep, skip) {
    for (let i = 0; i < keep.length; i++) { const k = keep[i]; let kr = k.r; if (skip && skip[k.what] !== undefined) { if (skip[k.what] === true || skip[k.what] === 1) continue; kr -= skip[k.what]; }
      const d = k.ax !== undefined ? segDist(x, z, k.ax, k.az, k.bx, k.bz) : hypot(x - k.x, z - k.z); if (d < kr + r) return k; }
    return null;
  }
  const EDGE = { corridor: .45, apron: 1.2 };   /* for stones, flowers, grass and shells */
  /* lamp i of n lights when the sun is lower than its own mark, so they come on one after another through dusk, and go out one after another through dawn. Pure. */
  function lampMark(i, n) { return 8 - 10 * (n > 1 ? i / (n - 1) : 0); }   /* the first at golden hour (sun 8 degrees up), the last just after sunset */
  function lampOn(i, n, sunElevDeg) { return sunElevDeg < lampMark(i, n); }

  /* the whole plan in world metres. env: { H(x,z), keep [..], yard {x,z,yaw,apron{x,z}}, jetty {x,z,dx,dz} (root and seaward direction), dryY? }. The same (seed, tier, env) gives the same plan. */
  function plan(seed, tier, env) {
    const T = TIERS[tier] || TIERS.high, H = env.H, keep = env.keep || [], dry = env.dryY === undefined ? DRY_Y : env.dryY, solidY = env.solidY === undefined ? SOLID_Y : env.solidY, R = rng((seed >>> 0) * 31 + 977);
    const P = { seed, tier: TIERS[tier] ? tier : 'high', dryY: dry, solidY, path: [], pathDry: [], stones: [], posts: [], bench: null, crates: [], drums: [], coils: [], bags: [], lanterns: [], thrift: [], grass: [], shells: [], solid: [], counts: null };
    const dryAt = (x, z, r) => H(x, z) >= dry && H(x + r, z) >= dry && H(x - r, z) >= dry && H(x, z + r) >= dry && H(x, z - r) >= dry;
    const flatAt = (x, z, r, lim) => { const h = H(x, z); return Math.abs(H(x + r, z) - h) < lim && Math.abs(H(x - r, z) - h) < lim && Math.abs(H(x, z + r) - h) < lim && Math.abs(H(x, z - r) - h) < lim; };
    const freeOf = (x, z, r) => { for (const s of P.solid) if (hypot(x - s.x, z - s.z) < s.r + r) return false; return true; };
    const ok = (x, z, r, lim, skip) => dryAt(x, z, r) && (lim === undefined || flatAt(x, z, Math.max(r, .3), lim)) && !hits(x, z, r, keep, skip) && freeOf(x, z, r);
    const solid = (kind, x, z, r) => { P.solid.push({ kind, x, z, r }); };

    /* ---- the way from the yard to the jetty: straight, or bent once round whatever stands between ---- */
    const Y = env.yard, J = env.jetty, A = (() => { if (!Y.apron) return { x: Y.x, z: Y.z }; const dx = Y.apron.x - Y.x, dz = Y.apron.z - Y.z, l = hypot(dx, dz) || 1, k = (Y.apron.r || 2.4) + .3; return { x: Y.apron.x + dx / l * k, z: Y.apron.z + dz / l * k }; })(), B = { x: J.x - J.dx * .5, z: J.z - J.dz * .5 };
    const SOFT = { corridor: true, apron: true, yard: true, jetty: true, shore: true, work: true };   /* the way may cross these; props may not stand on them */
    /* the way: the cheapest walk over a one-metre grid that keeps 1.3 m off everything hard and likes dry ground, then pulled straight and rounded */
    const samp = []; { const pad = 14, x0 = Math.floor(Math.min(A.x, B.x) - pad), z0 = Math.floor(Math.min(A.z, B.z) - pad), nx = Math.ceil(Math.abs(A.x - B.x) + 2 * pad) + 1, nz = Math.ceil(Math.abs(A.z - B.z) + 2 * pad) + 1, N = nx * nz;
      const cellCost = new Float32Array(N), id = (i, j) => j * nx + i, ci = p => clamp(Math.round(p.x - x0), 0, nx - 1), cj = p => clamp(Math.round(p.z - z0), 0, nz - 1);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i, z = z0 + j, h = H(x, z); cellCost[id(i, j)] = hits(x, z, 1.3, keep, SOFT) ? 200 : 1 + (h < dry ? 6 + (dry - h) * 30 : 0) + (hits(x, z, .9, keep, { corridor: 0 }) ? .6 : 0); }
      const s0 = id(ci(A), cj(A)), s1 = id(ci(B), cj(B)), dist = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N); dist[s0] = 0;
      for (let it = 0; it < N; it++) { let u = -1, bd = 1e9; for (let k = 0; k < N; k++) if (!done[k] && dist[k] < bd) { bd = dist[k]; u = k; } if (u < 0 || u === s1) break; done[u] = 1; const ui = u % nx, uj = (u - ui) / nx;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const vi = ui + di, vj = uj + dj; if (vi < 0 || vj < 0 || vi >= nx || vj >= nz) continue; const v = id(vi, vj), w = (di && dj ? 1.4142 : 1) * (cellCost[u] + cellCost[v]) * .5; if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; } } }
      let cells = []; for (let u = s1; u >= 0; u = prev[u]) { cells.push({ x: x0 + u % nx, z: z0 + Math.floor(u / nx) }); if (u === s0) break; } cells.reverse(); cells[0] = { x: A.x, z: A.z }; cells[cells.length - 1] = { x: B.x, z: B.z };
      /* pull the string: drop a corner when the straight line past it is no worse */
      const lineBad = (a, b) => { const l = hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(l / .5)); for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n; if (hits(x, z, 1.3, keep, SOFT) || H(x, z) < dry - .05) return true; } return false; };
      const pts = [cells[0]]; let a = 0; while (a < cells.length - 1) { let b = cells.length - 1; while (b > a + 1 && lineBad(cells[a], cells[b])) b--; pts.push(cells[b]); a = b; }
      /* round the corners twice (corner cutting), then sample every 0.5 m */
      let pl = pts; for (let r = 0; r < 2; r++) { const o = [pl[0]]; for (let k = 0; k + 1 < pl.length; k++) { const p = pl[k], q = pl[k + 1]; if (k > 0) o.push({ x: p.x * .75 + q.x * .25, z: p.z * .75 + q.z * .25 }); if (k + 2 < pl.length) o.push({ x: p.x * .25 + q.x * .75, z: p.z * .25 + q.z * .75 }); } o.push(pl[pl.length - 1]); pl = o; }
      for (let k = 0; k + 1 < pl.length; k++) { const p = pl[k], q = pl[k + 1], n = Math.max(1, Math.round(hypot(q.x - p.x, q.z - p.z) / .5)); for (let m = 0; m < n; m++) samp.push({ x: p.x + (q.x - p.x) * m / n, z: p.z + (q.z - p.z) * m / n }); } samp.push({ x: B.x, z: B.z }); }
    const L0 = hypot(B.x - A.x, B.z - A.z) || 1;
    let run = 0; for (let i = 0; i < samp.length; i++) { const p = samp[i], q = samp[Math.min(samp.length - 1, i + 1)], o = samp[Math.max(0, i - 1)]; const dx = q.x - o.x, dz = q.z - o.z, l = hypot(dx, dz) || 1; p.tx = dx / l; p.tz = dz / l; p.nx = -p.tz; p.nz = p.tx; if (i) run += hypot(p.x - o.x, p.z - o.z); p.s = run; p.dry = H(p.x, p.z) >= dry; }
    P.path = samp; P.pathDry = samp.filter(p => p.dry);
    const HALF = .85;   /* half the width of the gravel */
    /* edging stones, both sides */
    let nextS = 0; for (const p of samp) { if (p.s < nextS) continue; nextS = p.s + T.stoneGap; for (const sd of [1, -1]) { const j = R() - .5, x = p.x + p.nx * sd * (HALF + .08 + j * .1) + p.tx * j * .2, z = p.z + p.nz * sd * (HALF + .08 + j * .1) + p.tz * j * .2, sz = .12 + R() * .09; const yaw = R() * TAU;
      if (dryAt(x, z, .15) && !hits(x, z, .15, keep, EDGE)) P.stones.push({ x, z, r: sz, yaw, sq: .55 + R() * .3 }); } }
    /* lantern posts: alternate sides, every few metres, nudged along the way until one fits */
    { const dryLen = samp.filter(q => q.dry).length * .5, total = run, want = T.posts, gap = Math.max(3.4, Math.min(7, dryLen / Math.max(1, want)));
      let side = 1; for (let s0 = 1.6; s0 < total && P.posts.length < want; s0 += gap) { let put = false; for (const ds of [0, .6, -.6, 1.2, -1.2]) { if (put) break; for (const sd of [side, -side]) { const p = samp.reduce((b2, q) => Math.abs(q.s - (s0 + ds)) < Math.abs(b2.s - (s0 + ds)) ? q : b2, samp[0]), x = p.x + p.nx * sd * (HALF + .45), z = p.z + p.nz * sd * (HALF + .45);
        if (ok(x, z, .22, .35, { corridor: .25 }) && !P.posts.some(q => hypot(q.x - x, q.z - z) < 2.6)) { P.posts.push({ x, z, r: .22, yaw: Math.atan2(-p.nx * sd, -p.nz * sd), lean: (R() - .5) * .08, s: p.s }); solid('post', x, z, .3); put = true; side = -sd; break; } } } }
      P.posts.sort((a, b) => a.s - b.s); }

    /* ---- the lean-to with the workbench: on the ring just outside the yard, facing the yard ---- */
    { const cands = []; for (let k = 0; k < 216; k++) { const a = Y.yaw + (k % 36) * TAU / 36 + .11, rr = [6.2, 7.6, 9.2, 11, 13, 15][Math.floor(k / 36)]; cands.push({ x: Y.x + Math.cos(a) * rr, z: Y.z + Math.sin(a) * rr, k }); }
      /* prefer a place near the start of the way, so that the bench and its lamp are part of the same picture */
      cands.sort((a, b) => (hypot(a.x - A.x, a.z - A.z) + hash(a.k, seed)) - (hypot(b.x - A.x, b.z - A.z) + hash(b.k, seed)));
      for (const c of cands) { if (H(c.x, c.z) < dry + .08 || !ok(c.x, c.z, 1.9, .3)) continue; if (P.path.some(p => hypot(p.x - c.x, p.z - c.z) < 2.9)) continue; P.bench = { x: c.x, z: c.z, r: 1.9, yaw: Math.atan2(Y.x - c.x, Y.z - c.z) }; solid('bench', c.x, c.z, 1.9); break; } }

    /* ---- tidy groups of crates, drums, coils on stakes, floats in crates, storm lanterns: round the bench and at points along the way ---- */
    const anchors = []; if (P.bench) anchors.push({ x: P.bench.x, z: P.bench.z, r0: 2.3, r1: 4.2 });
    const dryPts = P.pathDry; for (const f of [.12, .45, .78, 1]) { const p = dryPts[Math.min(dryPts.length - 1, Math.floor(f * (dryPts.length - 1)))]; if (p) anchors.push({ x: p.x, z: p.z, r0: 1.5, r1: 3.6 }); }
    anchors.push({ x: Y.x, z: Y.z, r0: 6, r1: 9.5 });
    const scatter = (list, kind, n, r, lim, mk) => { let tries = 0, ai = list.length; while (list.length < n && tries < n * 60 && anchors.length) { tries++; const a = anchors[(ai + tries) % anchors.length], ang = R() * TAU, rr = a.r0 + R() * (a.r1 - a.r0), x = a.x + Math.cos(ang) * rr, z = a.z + Math.sin(ang) * rr;
      if (H(x, z) < solidY || !ok(x, z, r, lim)) continue; if (P.path.some(p => hypot(p.x - x, p.z - z) < HALF + r + .15)) continue; const it = mk(x, z); it.x = x; it.z = z; it.r = r; list.push(it); solid(kind, x, z, r); } };
    scatter(P.crates, 'crate', T.crates, .5, .22, () => ({ yaw: R() * TAU, paint: Math.floor(R() * 4), w: .62 + R() * .2, h: .42 + R() * .16, stack: R() < .3 }));
    scatter(P.drums, 'drum', T.drums, .42, .22, () => ({ yaw: R() * TAU, paint: Math.floor(R() * 3), lying: R() < .25 }));
    scatter(P.bags, 'bag', T.bags, .5, .22, () => ({ yaw: R() * TAU, n: 3 + Math.floor(R() * 2), v: Math.floor(R() * 1000) }));
    scatter(P.coils, 'coil', T.coils, .36, .3, () => ({ yaw: R() * TAU, turns: 3 + Math.floor(R() * 2) }));
    /* storm lanterns stand ON a crate where there is one (first the crates that are not stacked), or on the ground */
    { const tops = P.crates.filter(c => !c.stack); for (let i = 0; i < T.lanterns; i++) { const c = tops[i]; if (c) { c.lantern = true; P.lanterns.push({ x: c.x + Math.sin(c.yaw) * .12, z: c.z + Math.cos(c.yaw) * .12, r: .12, on: 'crate', top: c.h, yaw: R() * TAU }); } } }

    /* ---- thrift and grass in clumps; shells high on the dry sand ---- */
    const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2, reach = Math.max(18, L0 * .5 + 14);
    const nearThings = () => { const pick = R(); if (pick < .5 && P.pathDry.length) { const p = P.pathDry[Math.floor(R() * P.pathDry.length)], sd = R() < .5 ? 1 : -1, off = HALF + .5 + R() * 2.4; return { x: p.x + p.nx * sd * off, z: p.z + p.nz * sd * off }; }
      if (pick < .8 && P.solid.length) { const s = P.solid[Math.floor(R() * P.solid.length)], a = R() * TAU, rr = s.r + .25 + R() * .9; return { x: s.x + Math.cos(a) * rr, z: s.z + Math.sin(a) * rr }; }
      const a = R() * TAU, rr = Math.sqrt(R()) * reach; return { x: cx + Math.cos(a) * rr, z: cz + Math.sin(a) * rr }; };
    const flora = (list, n, r, spread, per) => { let tries = 0; while (list.length < n && tries < n * 30) { tries++; const c = nearThings(); const m = Math.min(n - list.length, per[0] + Math.floor(R() * (per[1] - per[0] + 1)));
      for (let k = 0; k < m; k++) { const a = R() * TAU, rr = Math.sqrt(R()) * spread, x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
        if (!dryAt(x, z, r) || hits(x, z, r, keep, EDGE) || !freeOf(x, z, r * .5)) continue; if (P.path.some(p => hypot(p.x - x, p.z - z) < HALF + r * .6)) continue; list.push({ x, z, r, yaw: R() * TAU, s: .75 + R() * .6, v: R() }); } } };
    flora(P.thrift, T.thrift, .22, 1.3, [3, 7]);
    flora(P.grass, T.grass, .16, 1.1, [2, 6]);
    /* shells: laid along the edges of the way, between the stones (someone lined the path with them), and a few by the bench */
    { let tries = 0; const pd = P.pathDry; while (P.shells.length < T.shells && tries < T.shells * 40 && pd.length) { tries++; let x, z; { const p = pd[Math.floor(R() * pd.length)], sd = R() < .5 ? 1 : -1, off = HALF + .02 + R() * .3; x = p.x + p.nx * sd * off; z = p.z + p.nz * sd * off; }
      if (!dryAt(x, z, .1) || hits(x, z, .1, keep, EDGE) || !freeOf(x, z, .1)) continue; P.shells.push({ x, z, r: .1, yaw: R() * TAU, s: .7 + R() * .6, v: R() }); } }

    /* count, then trim to the budget. The way's length (so its ribbon and its stones) depends on where the game put the yard and the jetty, so the worst-case count is checked here and
       the small things are taken off the END of their lists, a few at a time and always in the same order, until the count is under the tier's budget less the headroom. Same input, same trim. */
    const count = () => { const lamps = P.posts.length + P.lanterns.length + (P.bench ? 1 : 0);
      P.counts = { thrift: P.thrift.length, grass: P.grass.length, shells: P.shells.length, stones: P.stones.length, posts: P.posts.length, crates: P.crates.length, drums: P.drums.length, coils: P.coils.length, bags: P.bags.length, lanterns: P.lanterns.length, bench: P.bench ? 1 : 0, path: Math.max(0, P.path.length - 1), lamps };
      P.tris = triEstimate(P); return P.tris; };
    const cap = Math.floor(BUDGET[P.tier].tris * (1 - HEADROOM)); P.cap = cap; P.trimmed = 0;
    const order = [[P.grass, 6], [P.stones, 4], [P.thrift, 2], [P.shells, 2]];
    let guard = 0; while (count() > cap && guard++ < 5000) { let cut = false; for (const [list, k] of order) { if (list.length) { list.length = Math.max(0, list.length - k); cut = true; P.trimmed += k; if (count() <= cap) break; } } if (!cut) break; }
    /* if the small things are all gone and it is still over (a very long way), the ribbon itself is thinned: the same shape drawn from every second, third ... point */
    P.pathStep = TIERS[P.tier].pathStep || 1; while (count() > cap && P.pathStep < 64) P.pathStep++;
    count();
    return P;
  }
  /* every placed thing as {kind,x,z,r}: what the test walks */
  function footprints(P) { const out = []; const add = (kind, a) => { for (const o of a) out.push({ kind, x: o.x, z: o.z, r: o.r }); };
    add('thrift', P.thrift); add('grass', P.grass); add('shell', P.shells); add('stone', P.stones.map(s => ({ x: s.x, z: s.z, r: .15 }))); add('post', P.posts); add('crate', P.crates); add('drum', P.drums); add('coil', P.coils); add('bag', P.bags); add('lantern', P.lanterns); if (P.bench) add('bench', [P.bench]); return out; }
  function planHash(P) { let h = 2166136261 >>> 0; const mix = v => { v = Math.round(v * 100) | 0; for (let i = 0; i < 4; i++) { h ^= (v >>> (i * 8)) & 255; h = Math.imul(h, 16777619) >>> 0; } }; for (const f of footprints(P)) { mix(f.x); mix(f.z); mix(f.r); } return ('00000000' + h.toString(16)).slice(-8); }
  /* does the URL ask for the dressing? (the page's loader uses the same rule) */
  function wanted(search) { const q = String(search || ''); return /[?&]game=gift(&|$)/.test(q) && /[?&](level|dress)=1(&|$)/.test(q) && !/[?&]dress=0(&|$)/.test(q); }

  const CORE = { DRY_Y, SOLID_Y, EDGE, HEADROOM, TIERS, TRI, BUDGET, plan, footprints, planHash, hits, segDist, lampOn, lampMark, triEstimate, wanted, hash, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = CORE;
  root.LI_DRESS = root.LI_DRESS || {}; root.LI_DRESS.core = CORE;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  /* ====================================================================== PART B: the page layer ====================================================================== */
  let C = null, D = null;   /* the page's handles; the built dressing */
  const srgb = v => Math.pow(v, 2.2);
  const lin = c => [srgb(c[0]), srgb(c[1]), srgb(c[2])];
  const COL = {
    wood: lin([.62, .50, .36]), woodD: lin([.42, .32, .22]), woodG: lin([.56, .54, .50]), rope: lin([.80, .68, .46]), ropeD: lin([.60, .48, .30]),
    cream: lin([.93, .88, .74]), teal: lin([.42, .66, .62]), yellow: lin([.95, .72, .16]), red: lin([.74, .30, .22]), rust: lin([.58, .30, .15]), rustD: lin([.36, .19, .11]), primer: lin([.50, .46, .42]),
    steel: lin([.50, .52, .53]), dark: lin([.17, .17, .18]), tin: lin([.72, .74, .74]), glassG: lin([.36, .80, .66]), glassB: lin([.40, .74, .84]), net: lin([.40, .32, .20]),
    gravel: lin([.80, .72, .58]), gravelD: lin([.66, .58, .46]), stone: lin([.62, .60, .56]), stoneD: lin([.40, .39, .38]), shell: lin([.96, .90, .82]), shellP: lin([.95, .76, .70]),
    leaf: lin([.46, .56, .30]), leafD: lin([.26, .36, .20]), straw: lin([.66, .64, .38]), pink: lin([.94, .50, .72]), pinkL: lin([.98, .70, .84]), pinkD: lin([.80, .36, .62]), white: lin([.94, .94, .92]), gullG: lin([.62, .66, .70]), beak: lin([.94, .70, .20])
  };
  const PAINTS = ['cream', 'teal', 'yellow', 'red'];

  /* a small generated texture: near white, with rust streaks running down and chips. It multiplies the vertex colour of the painted pieces. No image is downloaded. */
  function rustTexture(THREE) {
    const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), R = rng(4217);
    g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 900; i++) { const v = 215 + Math.floor(R() * 40); g.fillStyle = 'rgba(' + v + ',' + (v - 6) + ',' + (v - 14) + ',.5)'; g.fillRect(R() * N, R() * N, 1 + R() * 3, 1 + R() * 2); }
    for (let i = 0; i < 30; i++) { const x = R() * N, y = R() * N, len = 10 + R() * 40, w = 1 + R() * 2.2, gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, 'rgba(120,58,26,' + (.3 + R() * .35) + ')'); gr.addColorStop(1, 'rgba(150,80,36,0)'); g.fillStyle = gr; g.fillRect(x, y, w, len); g.fillRect(x, y - N, w, len); }
    for (let i = 0; i < 34; i++) { const x = R() * N, y = R() * N, r = .8 + R() * 2.6; g.fillStyle = R() < .6 ? 'rgba(112,60,30,.7)' : 'rgba(128,120,110,.6)'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6, rr = r * (.6 + R() * .7); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
    g.fillStyle = '#fff'; g.fillRect(0, N - 10, 10, 10);   /* a clean patch: plain pieces read this texel (uv .03,.03) */
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 2; return t;
  }

  /* ---------- a tiny geometry builder: flat-shaded triangles with vertex colours, a matrix, and paint that weathers ---------- */
  function builder(THREE) {
    const pos = [], col = [], uv = [], M = new THREE.Matrix4(), v = new THREE.Vector3(), st = []; let face = 0, wx = null, quadId = 0, inQuad = false;
    const B = {
      n: () => pos.length / 9,
      push() { st.push(M.clone()); return B; }, pop() { M.copy(st.pop()); return B; }, reset() { M.identity(); return B; },
      at(x, y, z, yaw, pitch, roll) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch || 0, yaw || 0, roll || 0, 'YXZ')); m.setPosition(x, y, z); M.multiply(m); return B; },
      scale(x, y, z) { M.multiply(new THREE.Matrix4().makeScale(x, y === undefined ? x : y, z === undefined ? x : z)); return B; },
      /* weather: {rust 0..1, chip 0..1, y0, y1 (local span over which rust gathers at the bottom), tex true} or null */
      weather(w) { wx = w; return B; },
      tri(a, b, c, ca, cb, cc) { face++; const gid = inQuad ? quadId : face + 100000, P3 = [a, b, c], CC = [ca, cb || ca, cc || ca]; const chip = wx && hash(gid, 91) < (wx.chip || 0), chipC = hash(gid, 17) < .45 ? COL.rust : COL.primer, j = .93 + .14 * hash(gid, 7);
        for (let i = 0; i < 3; i++) { const p = P3[i]; const c0 = CC[i]; let r = c0[0] * j, g = c0[1] * j, b2 = c0[2] * j; v.set(p[0], p[1], p[2]).applyMatrix4(M);
          if (wx) { if (chip) { r += (chipC[0] - r) * .8; g += (chipC[1] - g) * .8; b2 += (chipC[2] - b2) * .8; } const yn = wx.y1 > wx.y0 ? clamp((p[1] - wx.y0) / (wx.y1 - wx.y0), 0, 1) : .5, hv = hash(Math.round(v.x * 40) + Math.round(v.y * 40) * 131, Math.round(v.z * 40)); const k = clamp((wx.rust || 0) * (1.1 - yn * 1.0) * (.25 + 1.0 * hv), 0, .85); r += (COL.rust[0] - r) * k; g += (COL.rust[1] - g) * k; b2 += (COL.rust[2] - b2) * k; }
          pos.push(v.x, v.y, v.z); col.push(r, g, b2);
          if (wx && wx.tex) uv.push((p[0] + p[2]) * .55 + hash(gid >> 3, 5) * .5, p[1] * .55 + .2); else uv.push(.03, .03); } },
      quad(a, b, c, d, c0, c1) { quadId++; inQuad = true; B.tri(a, b, c, c0, c0, c1 || c0); B.tri(a, c, d, c0, c1 || c0, c1 || c0); inQuad = false; },
      /* a box centred on (x, y, z); seg cuts each face into seg x seg quads so that chips and rust have somewhere to fall */
      box(x, y, z, w, h, d, c, seg) { seg = seg || 1; const X = [x - w / 2, x + w / 2], Yv = [y - h / 2, y + h / 2], Z = [z - d / 2, z + d / 2];
        const faceQ = (o, u, vv) => { for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) { const f = (a, b) => [o[0] + u[0] * a + vv[0] * b, o[1] + u[1] * a + vv[1] * b, o[2] + u[2] * a + vv[2] * b]; B.quad(f(i / seg, j / seg), f((i + 1) / seg, j / seg), f((i + 1) / seg, (j + 1) / seg), f(i / seg, (j + 1) / seg), c); } };
        faceQ([X[0], Yv[0], Z[1]], [w, 0, 0], [0, h, 0]); faceQ([X[1], Yv[0], Z[0]], [-w, 0, 0], [0, h, 0]); faceQ([X[1], Yv[0], Z[1]], [0, 0, -d], [0, h, 0]); faceQ([X[0], Yv[0], Z[0]], [0, 0, d], [0, h, 0]);
        faceQ([X[0], Yv[1], Z[1]], [w, 0, 0], [0, 0, -d]); faceQ([X[0], Yv[0], Z[0]], [w, 0, 0], [0, 0, d]); return B; },
      /* an upright tube from y0 to y1 with radii r0, r1; bands cuts it along its height; caps closes the ends */
      cyl(x, y0, z, r0, r1, y1, n, c, bands, caps) { bands = bands || 1; for (let b = 0; b < bands; b++) { const ya = y0 + (y1 - y0) * b / bands, yb = y0 + (y1 - y0) * (b + 1) / bands, ra = r0 + (r1 - r0) * b / bands, rb = r0 + (r1 - r0) * (b + 1) / bands;
        for (let i = 0; i < n; i++) { const a0 = i * TAU / n, a1 = (i + 1) * TAU / n; B.quad([x + Math.cos(a0) * ra, ya, z + Math.sin(a0) * ra], [x + Math.cos(a0) * rb, yb, z + Math.sin(a0) * rb], [x + Math.cos(a1) * rb, yb, z + Math.sin(a1) * rb], [x + Math.cos(a1) * ra, ya, z + Math.sin(a1) * ra], c); } }
        if (caps !== false) for (let i = 0; i < n; i++) { const a0 = i * TAU / n, a1 = (i + 1) * TAU / n; B.tri([x, y1, z], [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1], [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1], caps && caps.length ? caps : c); if (caps === 2) B.tri([x, y0, z], [x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0], [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0], c); } return B; },
      /* a ball: an octahedron cut once (32 triangles), or a plain octahedron (8) */
      ball(x, y, z, rx, ry, rz, c, fine, c2) { const O = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
        const P3 = p => [x + p[0] * rx, y + p[1] * ry, z + p[2] * rz], nrm = p => { const l = hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; }, mid = (a, b) => nrm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
        for (const f of F) { const a = O[f[0]], b = O[f[1]], c3 = O[f[2]]; if (!fine) { B.tri(P3(a), P3(b), P3(c3), c, c2 || c, c); continue; } const ab = mid(a, b), bc = mid(b, c3), ca = mid(c3, a); for (const t of [[a, ab, ca], [ab, b, bc], [ca, bc, c3], [ab, bc, ca]]) B.tri(P3(t[0]), P3(t[1]), P3(t[2]), t[0][1] > .5 || t[1][1] > .5 ? (c2 || c) : c, c, c); } return B; },
      /* a ring lying flat (axis y): R the ring, r the tube */
      torus(x, y, z, R, r, n, m, c, c2) { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const P3 = (ii, jj) => { const a = ii * TAU / n, b = jj * TAU / m, rr = R + Math.cos(b) * r; return [x + Math.cos(a) * rr, y + Math.sin(b) * r, z + Math.sin(a) * rr]; }; B.quad(P3(i, j), P3(i, j + 1), P3(i + 1, j + 1), P3(i + 1, j), (i & 1) && c2 ? c2 : c); } return B; },
      build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }
    };
    return B;
  }

  /* ---------- the unit pieces for the instanced sets ---------- */
  function thriftGeo(THREE) { const B = builder(THREE), R = rng(11);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + R(), l = .16 + R() * .1, w = .035; B.tri([Math.cos(a) * .03 - Math.sin(a) * w, 0, Math.sin(a) * .03 + Math.cos(a) * w], [Math.cos(a) * .03 + Math.sin(a) * w, 0, Math.sin(a) * .03 - Math.cos(a) * w], [Math.cos(a) * l, .09 + R() * .05, Math.sin(a) * l], COL.leafD, COL.leafD, COL.leaf); }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + R() * .8, rr = i ? .05 + R() * .11 : 0, hx = Math.cos(a) * rr, hz = Math.sin(a) * rr, hy = .2 + R() * .14, s = .034 + R() * .014;
      B.tri([hx * .3, .02, hz * .3], [hx * .3 + .012, .02, hz * .3 + .008], [hx, hy - s, hz], COL.leafD, COL.leafD, COL.leaf);   /* the stalk */
      const top = [hx, hy + s * .9, hz], P3 = k => [hx + Math.cos(k * TAU / 5) * s * 1.15, hy, hz + Math.sin(k * TAU / 5) * s * 1.15]; for (let k = 0; k < 5; k++) B.tri(top, P3(k + 1), P3(k), COL.pinkL, COL.pink, COL.pinkD); }   /* the head: a little pink dome */
    return B.build(); }
  function grassGeo(THREE) { const B = builder(THREE), R = rng(23);
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + R(), l = .08 + R() * .16, h = .2 + R() * .22, w = .02, bx = Math.cos(a) * .03, bz = Math.sin(a) * .03, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      B.tri([bx - px, 0, bz - pz], [bx + px, 0, bz + pz], [Math.cos(a) * l, h, Math.sin(a) * l], COL.leafD, COL.leafD, i % 3 ? COL.leaf : COL.straw); }
    return B.build(); }
  function stoneGeo(THREE) { const B = builder(THREE), n = 5, a = k => k * TAU / n, lo = k => [Math.cos(a(k)), 0, Math.sin(a(k)) * .85], hi = k => [Math.cos(a(k) + .35) * .62, .5, Math.sin(a(k) + .35) * .55];
    for (let k = 0; k < n; k++) { B.tri(lo(k), hi(k), lo(k + 1), COL.stoneD, COL.stone, COL.stoneD); B.tri(lo(k + 1), hi(k), hi(k + 1), COL.stoneD, COL.stone, COL.stone); B.tri([0, .6, 0], hi(k + 1), hi(k), COL.stone); } return B.build(); }
  function shellGeo(THREE) { const B = builder(THREE); const n = 6; for (let i = 0; i < n; i++) { const a0 = -1.1 + i * 2.2 / n, a1 = -1.1 + (i + 1) * 2.2 / n; B.tri([0, .01, -.03], [Math.sin(a0) * .1, i & 1 ? .028 : .04, Math.cos(a0) * .1], [Math.sin(a1) * .1, i & 1 ? .04 : .028, Math.cos(a1) * .1], COL.shellP, COL.shell, COL.shell); }
    B.tri([-.03, .01, -.03], [.03, .01, -.03], [0, .03, .0], COL.shellP); B.tri([-.02, .012, -.05], [.02, .012, -.05], [0, .02, -.03], COL.shell); return B.build(); }
  function gullGeo(THREE, mode) { const B = builder(THREE), w = COL.white, g = COL.gullG;
    B.ball(0, .13, 0, .06, .055, .12, w, false, w); B.ball(0, .2, .1, .04, .04, .045, w, false, w);
    B.tri([-.012, .2, .14], [.012, .2, .14], [0, .19, .19], COL.beak); B.tri([-.03, .13, -.1], [.03, .13, -.1], [0, .12, -.2], g, g, COL.dark);
    if (mode === 0) { for (const s of [1, -1]) { B.quad([s * .058, .17, .06], [s * .062, .1, .04], [s * .04, .11, -.17], [s * .05, .16, -.1], g); } B.tri([-.015, .08, 0], [-.012, .08, .01], [-.014, 0, .01], COL.beak); B.tri([.015, .08, 0], [.012, .08, .01], [.014, 0, .01], COL.beak); }
    else { const up = mode === 1 ? .16 : -.08; for (const s of [1, -1]) { B.quad([s * .05, .15, .07], [s * .05, .15, -.07], [s * .26, .15 + up * .6, -.06], [s * .26, .15 + up * .6, .06], g, w); B.tri([s * .26, .15 + up * .6, .06], [s * .26, .15 + up * .6, -.06], [s * .46, .15 + up, -.03], g, g, COL.dark); } }
    return B.build(); }

  /* ---------- the static pieces, built straight into one merged mesh ---------- */
  function buildStatic(THREE, P, H, lamps) {
    const B = builder(THREE), R = rng(P.seed * 7 + 3), parts = {}; let n0 = 0; const mark = k => { parts[k] = B.n() - n0; n0 = B.n(); };
    /* the gravel way: a ribbon on the ground, only where the ground is dry */
    { const st = P.pathStep || TIERS[P.tier].pathStep || 1, pts = P.path.filter((q, k) => k % st === 0 || k === P.path.length - 1), HALF = .85; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; if (!a.dry || !b.dry) continue; const ja = (hash(i, 3) - .5) * .12, jb = (hash(i + 1, 3) - .5) * .12;
      const pt = (p, k, j) => { const x = p.x + p.nx * k * (HALF + j), z = p.z + p.nz * k * (HALF + j); return [x, H(x, z) + .035 + .02 * (1 - Math.abs(k)), z]; }, ks = [-1, -.45, .05, .5, 1];
      for (let q = 0; q < 4; q++) { const sh = .93 + .12 * hash(i * 4 + q, 19), mid = q === 1 || q === 2, c = (mid ? COL.gravel : COL.gravelD).map(v2 => v2 * sh); B.quad(pt(a, ks[q + 1], q === 3 ? ja : 0), pt(b, ks[q + 1], q === 3 ? jb : 0), pt(b, ks[q], q === 0 ? jb : 0), pt(a, ks[q], q === 0 ? ja : 0), c); } } }
    mark('path'); const paintOf = i => COL[PAINTS[i % PAINTS.length]];
    /* crates: weathered boards; some painted and chipped, one in three with a hazard-yellow corner band */
    for (const c of P.crates) { const y = H(c.x, c.z), painted = c.paint < 2; B.reset().at(c.x, y, c.z, c.yaw);
      const one = (y0, w, h, d, pc) => { B.weather({ rust: pc ? .35 : .12, chip: pc ? .12 : .03, y0, y1: y0 + h, tex: true }); B.box(0, y0 + h / 2, 0, w, h, d, pc || (R() < .5 ? COL.wood : COL.woodG), pc ? 3 : 2); B.weather(null);
        for (const sx of [1, -1]) for (const sz of [1, -1]) B.box(sx * (w / 2 + .012), y0 + h / 2, sz * (d / 2 + .012), .05, h + .02, .05, COL.woodD);
        B.box(0, y0 + h * .5, d / 2 + .014, w, .055, .02, COL.woodD); B.box(0, y0 + h * .5, -d / 2 - .014, w, .055, .02, COL.woodD);
        if (pc && c.paint === 1) { B.weather({ rust: .3, chip: .3, y0, y1: y0 + h, tex: true }); B.box(-w / 2 + .09, y0 + h - .07, d / 2 + .02, .16, .1, .02, COL.yellow, 2); B.weather(null); } };
      one(0, c.w, c.h, c.w * .78, painted ? paintOf(c.paint + (c.stack ? 1 : 0)) : null);
      if (c.stack) { B.at(.04, 0, -.03, .5); one(c.h + .01, c.w * .7, c.h * .8, c.w * .55, c.paint === 2 ? COL.teal : null); } }
    mark('crates');
    /* drums: ribbed, painted, rust gathering at the foot; a few lie on their side with wedges */
    for (const d of P.drums) { const y = H(d.x, d.z), pc = [COL.teal, COL.cream, COL.red][d.paint % 3]; B.reset().at(d.x, y, d.z, d.yaw); if (d.lying) B.at(0, .3, 0, 0, Math.PI / 2);
      B.weather({ rust: .6, chip: .1, y0: 0, y1: .88, tex: true }); B.cyl(0, 0, 0, .29, .29, .88, 10, pc, 5, COL.steel); B.weather({ rust: .5, chip: .1, y0: 0, y1: .88, tex: true });
      for (const yy of [.02, .3, .58, .84]) B.cyl(0, yy, 0, .305, .305, yy + .035, 10, d.paint === 1 ? COL.yellow : pc, 1, false); B.weather(null); B.cyl(.14, .88, .06, .035, .035, .9, 5, COL.dark, 1);
      if (d.lying) { B.reset().at(d.x, y, d.z, d.yaw); for (const s of [1, -1]) B.box(s * .2, .05, .44, .14, .1, .16, COL.woodD); } }
    mark('drums');
    /* rope coils HUNG on a stake (put away, so plainly not the loose rope the robots gather) */
    for (const c of P.coils) { const y = H(c.x, c.z); B.reset().at(c.x, y, c.z, c.yaw); B.box(0, .5, 0, .09, 1.0, .09, COL.woodD); B.box(0, .88, .06, .05, .05, .2, COL.wood);
      for (let t = 0; t < c.turns; t++) { B.push().at(0, .62 - t * .012, .085 + t * .028, 0, Math.PI / 2 - .12, (hash(t, c.turns) - .5) * .3); B.torus(0, 0, 0, .2 + t * .012, .028, 9, 4, COL.rope, COL.ropeD); B.pop(); } }
    mark('coils');
    /* glass floats, netted, sitting in an open slatted crate */
    for (const g of P.bags) { const y = H(g.x, g.z); B.reset().at(g.x, y, g.z, g.yaw);
      B.box(0, .03, 0, .78, .05, .6, COL.woodD); for (const s of [1, -1]) { for (const yy of [.14, .3]) { B.box(0, yy, s * .29, .8, .07, .025, COL.woodG); B.box(s * .39, yy, 0, .025, .07, .58, COL.woodG); } for (const s2 of [1, -1]) B.box(s * .385, .2, s2 * .285, .045, .4, .045, COL.woodD); }
      const spots = [[-.19, .2, -.08], [.17, .2, .09], [-.02, .2, .12], [.02, .42, -.02]];
      for (let i = 0; i < g.n; i++) { const s = spots[i], rr = .15 + hash(g.v, i) * .035, gc = hash(g.v, i + 9) < .6 ? COL.glassG : COL.glassB; B.ball(s[0], s[1] + rr * .2, s[2], rr, rr, rr, gc, true, [gc[0] * 1.5 + .1, gc[1] * 1.4 + .1, gc[2] * 1.4 + .1]);
        B.push().at(s[0], s[1] + rr * .2, s[2], hash(g.v, i + 3) * 3); B.torus(0, 0, 0, rr + .008, .009, 6, 3, COL.net); B.at(0, 0, 0, 0, Math.PI / 2); B.torus(0, 0, 0, rr + .008, .009, 6, 3, COL.net); B.pop(); } }
    mark('bags');
    /* storm lanterns: a round base, four cage bars, a cap with a carrying ring. The glass is a lamp (drawn by the lamp set). */
    const storm = (x, y, z, yaw) => { B.reset().at(x, y, z, yaw); B.weather({ rust: .45, chip: .2, y0: 0, y1: .3, tex: true }); B.cyl(0, 0, 0, .075, .065, .05, 8, COL.teal, 1, COL.steel);
      for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .4; B.box(Math.cos(a) * .058, .12, Math.sin(a) * .058, .01, .15, .01, COL.dark); } B.cyl(0, .19, 0, .07, .035, .235, 8, COL.teal, 1, COL.steel); B.weather(null); B.cyl(0, .235, 0, .02, .02, .26, 5, COL.dark, 1);
      B.push().at(0, .285, 0, 0, Math.PI / 2); B.torus(0, 0, 0, .045, .006, 8, 3, COL.dark); B.pop(); lamps.push({ x, y: y + .12, z, r: .042, h: .1, kind: 'storm', pool: .9 }); };
    for (const l of P.lanterns) storm(l.x, H(l.x, l.z) + (l.top || 0) + .005, l.z, l.yaw);
    mark('lanterns');
    /* lantern posts along the way: a leaning post with a bracket, a hanging lantern, a collar of stones */
    P.posts.forEach((p, i) => { const y = H(p.x, p.z); B.reset().at(p.x, y - .1, p.z, p.yaw, p.lean, p.lean * .6);
      B.box(0, .9, 0, .1, 1.8, .1, i % 3 ? COL.woodD : COL.woodG); B.box(0, 1.66, .16, .06, .06, .42, COL.woodD); B.box(0, 1.52, .09, .04, .22, .04, COL.woodD);
      B.weather({ rust: .3, chip: .3, y0: .2, y1: .6, tex: true }); B.box(0, .42, 0, .115, .26, .115, i % 2 ? COL.yellow : COL.cream, 2); B.weather(null);   /* a chipped painted band low on the post */
      B.box(0, 1.6, .32, .012, .08, .012, COL.dark);
      B.weather({ rust: .4, chip: .2, y0: 1.3, y1: 1.6, tex: true }); B.cyl(0, 1.535, .32, .1, .03, 1.58, 4, COL.teal, 1, COL.steel); B.box(0, 1.345, .32, .13, .025, .13, COL.teal); B.weather(null);
      for (const sx of [1, -1]) for (const sz of [1, -1]) B.box(sx * .055, 1.44, .32 + sz * .055, .012, .19, .012, COL.dark);
      for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + hash(i, k) * 1.2, rr = .13 + hash(i, k + 5) * .05; B.ball(Math.cos(a) * rr, .13, Math.sin(a) * rr, .07, .05, .06, COL.stoneD, false, COL.stone); }
      const m = new THREE.Vector3(0, 1.44, .32).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.lean, p.yaw, p.lean * .6, 'YXZ')).setPosition(p.x, y - .1, p.z));
      lamps.push({ x: m.x, y: m.y, z: m.z, r: .05, h: .15, kind: 'post', post: i, pool: 2.8, gy: y }); });
    mark('posts');
    /* the lean-to with the workbench */
    if (P.bench) { const b = P.bench, y = H(b.x, b.z); B.reset().at(b.x, y, b.z, b.yaw);
      for (const sx of [1, -1]) { B.box(sx * 1.25, 1.0, -.7, .1, 2.0, .1, COL.woodD); B.box(sx * 1.25, 1.2, .75, .1, 2.4, .1, COL.woodD); B.push().at(sx * 1.25, 2.2, .03, 0, -.27); B.box(0, 0, 0, .08, .08, 1.75, COL.wood); B.pop(); }
      B.box(0, 1.98, -.7, 2.6, .08, .08, COL.wood); B.box(0, 2.38, .75, 2.6, .08, .08, COL.wood);
      /* the roof: five corrugated sheets, each its own faded paint, rust running down */
      B.push().at(0, 2.27, .03, 0, -.27); for (let k = 0; k < 5; k++) { B.weather({ rust: .5, chip: .1, y0: -.6, y1: .9, tex: true }); B.box(-1.16 + k * .58, .03 + (k & 1) * .012, 0, .6, .025, 1.95, [COL.cream, COL.teal, COL.rust, COL.cream, COL.teal][k], 4); } B.weather(null); B.pop();
      /* a half wall of boards at the back, with a tool board */
      for (let k = 0; k < 9; k++) B.box(-1.12 + k * .28, .95 + (hash(k, 4) - .5) * .1, -.72, .25, 1.5 + (hash(k, 6) - .5) * .2, .03, k % 3 ? COL.woodG : COL.wood);
      B.box(.1, 1.45, -.69, 1.3, .6, .02, COL.woodD);
      for (let k = 0; k < 5; k++) { B.box(-.42 + k * .2, 1.45 + (k & 1) * .04, -.675, .03, .3 + (k % 3) * .06, .012, COL.steel); B.box(-.42 + k * .2, 1.62 + (k & 1) * .04 + (k % 3) * .03, -.675, .07, .05, .012, COL.steel); }
      B.box(.52, 1.5, -.675, .05, .34, .02, COL.wood); B.box(.52, 1.69, -.675, .16, .07, .05, COL.dark);   /* a hammer */
      /* the bench: a thick top on four legs, a shelf, a painted drawer cabinet */
      B.box(0, .84, -.3, 1.9, .07, .62, COL.wood, 2); for (const sx of [1, -1]) for (const sz of [-.55, -.06]) B.box(sx * .86, .41, sz, .08, .82, .08, COL.woodD); B.box(0, .28, -.3, 1.7, .04, .5, COL.woodD);
      B.weather({ rust: .4, chip: .12, y0: .3, y1: .8, tex: true }); B.box(-.5, .56, -.3, .5, .5, .46, COL.teal, 3); B.weather(null); for (const yy of [.42, .58, .72]) { B.box(-.5, yy, -.065, .44, .012, .012, COL.dark); B.box(-.5, yy + .05, -.06, .08, .02, .02, COL.steel); }
      /* a vice, a tin of bolts, two spanners, a rag, and a tin mug */
      B.weather({ rust: .35, chip: .25, y0: .87, y1: 1.05, tex: true }); B.box(.62, .93, -.12, .14, .12, .2, COL.teal, 2); B.box(.62, 1.0, -.02, .16, .08, .04, COL.teal); B.weather(null); B.box(.62, 1.0, .05, .16, .08, .03, COL.steel); B.box(.62, .96, .12, .02, .02, .12, COL.steel); B.box(.62, .96, .18, .12, .015, .015, COL.steel);
      B.cyl(.22, .875, -.42, .06, .06, .95, 7, COL.tin, 1, COL.dark);
      B.push().at(-.1, .882, -.2, .5); B.box(0, 0, 0, .3, .012, .028, COL.steel); B.box(.16, 0, 0, .05, .012, .06, COL.steel); B.box(-.16, 0, 0, .05, .012, .06, COL.steel); B.pop(); B.push().at(.12, .882, -.08, -.9); B.box(0, 0, 0, .24, .012, .024, COL.steel); B.box(.13, 0, 0, .045, .012, .05, COL.steel); B.pop();
      B.push().at(-.62, .882, -.12, .3); B.box(0, 0, 0, .26, .012, .2, COL.red, 2); B.pop();
      B.weather({ rust: .25, chip: .3, y0: .875, y1: .97, tex: true }); B.cyl(.32, .875, -.12, .045, .048, .965, 8, COL.cream, 1, COL.dark); B.weather(null); B.push().at(.375, .92, -.12, 0, 0, Math.PI / 2); B.torus(0, 0, 0, .026, .007, 6, 3, COL.cream); B.pop();
      B.cyl(.32, .958, -.12, .05, .05, .968, 8, lin([.2, .3, .5]), 1, false);   /* the blue rim of the mug */
      { const w = new THREE.Vector3(-.2, .876, -.42).applyMatrix4(new THREE.Matrix4().makeRotationY(b.yaw).setPosition(b.x, y, b.z)); storm(w.x, w.y, w.z, b.yaw + .6); B.reset().at(b.x, y, b.z, b.yaw); }
      /* a bucket of thrift by the front post, a spare plank leaning (too tidy to be salvage) */
      { const w = new THREE.Vector3(1.0, 0, .95).applyMatrix4(new THREE.Matrix4().makeRotationY(b.yaw).setPosition(b.x, y, b.z)); B.reset().at(b.x, y + (H(w.x, w.z) - y), b.z, b.yaw); }
      B.weather({ rust: .55, chip: .1, y0: 0, y1: .3, tex: true }); B.cyl(1.0, 0, .95, .13, .17, .3, 8, COL.teal, 2, COL.woodD); B.weather(null);
      for (let k = 0; k < 6; k++) { const a = k * TAU / 6, rr = k ? .08 : 0, hx = 1.0 + Math.cos(a) * rr, hz = .95 + Math.sin(a) * rr, hy = .42 + hash(k, 12) * .1; B.tri([hx - .01, .3, hz], [hx + .01, .3, hz], [hx, hy, hz], COL.leaf); B.ball(hx, hy + .02, hz, .04, .035, .04, COL.pink, false, COL.pinkL); }
      /* the lamp under the roof: a flex, a shade, and the glass (a lamp) */
      B.reset().at(b.x, y, b.z, b.yaw); B.box(0, 2.12, 0, .012, .34, .012, COL.dark); B.weather({ rust: .4, chip: .1, y0: 1.9, y1: 2.0, tex: true }); B.cyl(0, 1.89, 0, .17, .05, 1.97, 8, COL.teal, 1, COL.steel); B.weather(null);
      const m = new THREE.Vector3(0, 1.86, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(b.yaw).setPosition(b.x, y, b.z)); lamps.push({ x: m.x, y: m.y, z: m.z, r: .06, h: .08, kind: 'bench', pool: 3.2, gy: y }); }
    mark('bench'); const geo = B.build(); geo.userData.parts = parts; return geo;
  }

  /* ---------- what casts the shadows: plain boxes standing in for the props (a few hundred triangles), drawn only into the shadow map. The detailed mesh casts none, so the sun's pass stays cheap. ---------- */
  function buildCaster(THREE, P, H) {
    const B = builder(THREE), c = [1, 1, 1];
    for (const k of P.crates) { B.reset().at(k.x, H(k.x, k.z), k.z, k.yaw); B.box(0, k.h / 2, 0, k.w, k.h, k.w * .78, c); if (k.stack) B.box(.04, k.h + k.h * .4, -.03, k.w * .7, k.h * .8, k.w * .55, c); }
    for (const d of P.drums) { B.reset().at(d.x, H(d.x, d.z), d.z, d.yaw); if (d.lying) B.box(0, .3, 0, .58, .58, .88, c); else B.cyl(0, 0, 0, .29, .29, .88, 6, c, 1); }
    for (const k of P.coils) { B.reset().at(k.x, H(k.x, k.z), k.z, k.yaw); B.box(0, .5, 0, .09, 1.0, .09, c); B.box(0, .6, .1, .44, .44, .1, c); }
    for (const g of P.bags) { B.reset().at(g.x, H(g.x, g.z), g.z, g.yaw); B.box(0, .22, 0, .8, .44, .6, c); }
    for (const q of P.posts) { B.reset().at(q.x, H(q.x, q.z) - .1, q.z, q.yaw, q.lean, q.lean * .6); B.box(0, .9, 0, .1, 1.8, .1, c); B.box(0, 1.66, .16, .06, .06, .42, c); B.box(0, 1.46, .32, .13, .26, .13, c); }
    if (P.bench) { const b = P.bench; B.reset().at(b.x, H(b.x, b.z), b.z, b.yaw); for (const sx of [1, -1]) { B.box(sx * 1.25, 1.0, -.7, .1, 2.0, .1, c); B.box(sx * 1.25, 1.2, .75, .1, 2.4, .1, c); }
      B.push().at(0, 2.27, .03, 0, -.27); B.box(0, .03, 0, 2.95, .03, 1.95, c); B.pop(); B.box(0, .95, -.72, 2.5, 1.5, .03, c); B.box(0, .84, -.3, 1.9, .07, .62, c); B.box(-.5, .56, -.3, .5, .5, .46, c); }
    return B.build();
  }

  /* ---------- glow sprites: billboards (the halo round a lamp, the gull never) and flat pools of warm light on the ground; one draw call ---------- */
  function spriteMesh(THREE, n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const aPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), aCol = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); aCol.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPos', aPos); g.setAttribute('aCol', aCol); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {},
      vertexShader: 'attribute vec4 aPos;attribute vec4 aCol;varying vec2 vU;varying vec4 vC;void main(){vU=position.xy;vC=aCol;float s=abs(aPos.w);vec4 mv;if(aPos.w<0.0){mv=modelViewMatrix*vec4(aPos.xyz+vec3(position.x,0.0,position.y)*s,1.0);}else{mv=modelViewMatrix*vec4(aPos.xyz,1.0);mv.xy+=position.xy*s;}gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec2 vU;varying vec4 vC;void main(){float d=length(vU);float a=smoothstep(1.0,0.0,d);a=a*a*(0.6+0.4*a);gl_FragColor=vec4(vC.rgb*vC.a*a,1.0);}' });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'dress_glow'; return { mesh, aPos, aCol };
  }
  /* ---------- the wet-sand sheen: a coarse copy of the shore between the tide marks; the fragment keeps only a narrow band just above the water ---------- */
  function sheenMesh(THREE, H, cx, cz, T) {
    let Rr = T.sheenR; const cell = T.sheenCell; let pos = [], hh = [];
    for (let pass = 0; pass < 5; pass++) { pos = []; hh = []; const n = Math.ceil(Rr / cell);
      for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const x0 = cx + i * cell, z0 = cz + j * cell; if ((i + .5) * (i + .5) + (j + .5) * (j + .5) > n * n) continue; const h00 = H(x0, z0), h10 = H(x0 + cell, z0), h01 = H(x0, z0 + cell), h11 = H(x0 + cell, z0 + cell), lo = Math.min(h00, h10, h01, h11), hi = Math.max(h00, h10, h01, h11);
        if (hi < -1.15 || lo > 1.5) continue; const q = [[x0, h00, z0], [x0, h01, z0 + cell], [x0 + cell, h11, z0 + cell], [x0, h00, z0], [x0 + cell, h11, z0 + cell], [x0 + cell, h10, z0]]; for (const p of q) { pos.push(p[0], p[1] + .045, p[2]); hh.push(p[1]); } }
      if (pos.length / 9 <= T.sheen) break; Rr *= .82; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(hh, 1)); g.computeBoundingSphere();
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uTide: { value: 0 }, uCol: { value: new THREE.Color(1, .8, .6) }, uK: { value: .5 } },
      vertexShader: 'attribute float aH;varying float vH;varying vec3 vW;void main(){vH=aH;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'uniform float uTide;uniform vec3 uCol;uniform float uK;varying float vH;varying vec3 vW;float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){float d=vH-uTide;float b=smoothstep(-0.03,0.03,d)*(1.0-smoothstep(0.06,0.42,d));vec3 V=normalize(cameraPosition-vW);float f=pow(1.0-clamp(V.y,0.0,1.0),2.0);float sp=0.85+0.3*hs(floor(vW.xz*7.0));gl_FragColor=vec4(uCol*b*uK*(0.35+1.1*f)*sp,1.0);}' });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; mesh.name = 'dress_sheen'; return mesh;
  }

  /* ---------- where the page's own things are: every circle or capsule a prop must stay off ---------- */
  function envFromPage() {
    const li = C.li(), cs = li && li.campstart, rt = cs && cs.rt && cs.rt(), pl = cs && cs.plan && cs.plan(), G = root.__gift, S = G && G.spots && G.spots(), J = C.jetty && C.jetty();
    if (!rt || !pl || !S || !J) return null; const Y = rt.yard(), keep = [], add = (x, z, r, what) => { if (isFinite(x) && isFinite(z)) keep.push({ x, z, r, what }); };
    for (const p of pl.yard.pads || []) add(p.x, p.z, p.r + .2, 'yard'); for (const p of pl.placed || []) add(p.x, p.z, p.r + .5, 'building');
    for (const c of pl.clearAll || []) if (c.corridor) add(c.x, c.z, c.r + .15, 'corridor');
    for (const w of pl.work || []) add(w.x, w.z, 2.2, 'work');
    const yp = Y.points || {}; for (const b of yp.bays || []) { add(b.x, b.z, 1.7, 'bay'); if (b.fx !== undefined) add(b.fx, b.fz, 1.2, 'bay'); } for (const p of yp.piles || []) add(p.x, p.z, 1.3, 'heap'); for (const p of yp.drops || []) add(p.x, p.z, 1.1, 'heap'); if (yp.heap) add(yp.heap.x, yp.heap.z, 1.6, 'heap'); if (yp.bench) add(yp.bench.x, yp.bench.z, 1.4, 'building'); if (yp.apron) add(yp.apron.x, yp.apron.z, yp.apron.r || 2.4, 'apron');
    /* the Gift builds its stock bays and its post a few frames after the page starts. The plan must not depend on which frame it was made in, so it waits for them (settled()); only static
       things are read here: nothing that moves (robots, boats, seals) and no clock. */
    let nb = 0; try { for (const b of G.bays()) { add(b.x, b.z, 1.5, 'heap'); nb++; } } catch (e) { /* none */ }
    /* the stock bays stand in a row: the gaps between them count too */
    { const hb = keep.filter(k => k.what === 'heap'); for (let i = 0; i + 1 < hb.length; i++) if (hypot(hb[i].x - hb[i + 1].x, hb[i].z - hb[i + 1].z) < 3.2) keep.push({ ax: hb[i].x, az: hb[i].z, bx: hb[i + 1].x, bz: hb[i + 1].z, r: 1.4, what: 'heap' }); }
    add(S.crate && S.crate.x, S.crate && S.crate.z, 1.6, 'building'); if (S.tender && S.tender.drop) add(S.tender.drop.x, S.tender.drop.z, 1.8, 'heap'); if (S.hut) add(S.hut.x, S.hut.z, 4.5, 'building'); if (S.stump) add(S.stump.x, S.stump.z, 3.2, 'building'); if (S.wreck) add(S.wreck.x, S.wreck.z, 5.5, 'building'); if (S.barrel) add(S.barrel.x, S.barrel.z, 2.2, 'building'); if (S.shore) add(S.shore.x, S.shore.z, 2.5, 'shore');
    for (const k in (S.build || {})) add(S.build[k].x, S.build[k].z, 4.6, 'building'); for (const f of S.finds || []) add(f.x, f.z, 1.3, 'heap');
    let hasPost = false; try { const o = G.objs(); if (o.post) { add(o.post.position.x, o.post.position.z, 1.2, 'building'); hasPost = true; } } catch (e) { /* none */ }
    if ((!nb || !hasPost) && !C.giveUp) return null;   /* not settled yet */
    keep.push({ ax: J.ox - J.dx * 2.2, az: J.oz - J.dz * 2.2, bx: J.ox + J.dx * 13, bz: J.oz + J.dz * 13, r: 2.6, what: 'jetty' });
    /* the page's own scenery (rocks, trees, tents, the fire): anything in its lists with a place */
    const W = C.W || {}, each = (a, f) => { if (Array.isArray(a)) for (const o of a) if (o && typeof o.x === 'number' && typeof o.z === 'number') f(o); };
    each(W.rocks, o => add(o.x, o.z, clamp(Math.max(o.sx || .3, o.sz || .3) + .15, .3, 6), 'rock')); each(W.conifers, o => add(o.x, o.z, 1.1, 'tree')); each(W.broad, o => add(o.x, o.z, 1.4, 'tree')); each(W.shrubs, o => add(o.x, o.z, .6, 'shrub'));
    each(W.houses, o => add(o.x, o.z, 3.4, 'building')); each(W.tents, o => add(o.x, o.z, 2.4, 'building')); each(W.logs, o => add(o.x, o.z, (o.len || 2) * .5 + .2, 'log')); each(W.crates, o => add(o.x, o.z, .9, 'building'));   /* boats are left out: they move, and they are on the water, where nothing is placed anyway */
    if (W.camp) { for (const kk in W.camp) { const o = W.camp[kk]; if (o && typeof o.x === 'number' && typeof o.z === 'number') add(o.x, o.z, 2.2, 'building'); else each(o, q => add(q.x, q.z, 2.2, 'building')); } }
    return { H: C.H, keep, yard: { x: Y.x, z: Y.z, yaw: Y.yaw, apron: yp.apron ? { x: yp.apron.x, z: yp.apron.z, r: yp.apron.r || 2.4 } : null }, jetty: { x: J.ox, z: J.oz, dx: J.dx, dz: J.dz } };
  }

  function tierNow() { let t = 'high'; try { t = C.tier(); } catch (e) { /* the default */ } return TIERS[t] ? t : (t === 'low' ? 'low' : 'high'); }
  function dispose() { if (!D) return; if (D.group.parent) D.group.parent.remove(D.group); D.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); for (const m of D.mats) m.dispose(); if (D.tex) D.tex.dispose(); if (D.light && D.light.parent) D.light.parent.remove(D.light); D = null; }

  function build() {
    const THREE = C.THREE, env = envFromPage(); if (!env) return false;
    const tier = tierNow(), T = TIERS[tier], P = plan(C.seed, tier, env), H = C.H, scene = C.scene();
    const group = new THREE.Group(); group.name = 'li_dress'; scene.add(group);
    const tex = rustTexture(THREE), mats = [];
    const mPaint = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex }), mPlain = new THREE.MeshLambertMaterial({ vertexColors: true }), mFlora = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); mats.push(mPaint, mPlain, mFlora);
    const lamps = [];
    const stat = new THREE.Mesh(buildStatic(THREE, P, H, lamps), mPaint); stat.name = 'dress_static'; stat.castShadow = false; stat.receiveShadow = true; group.add(stat);
    if (T.shadow) { const mc = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); mats.push(mc); const cast = new THREE.Mesh(buildCaster(THREE, P, H), mc); cast.name = 'dress_caster'; cast.castShadow = true; cast.renderOrder = -1; group.add(cast); }
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    const inst = (name, geo, mat, list, f) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); m.name = name; list.forEach((o, i) => { f(o, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tint); }); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
    const thr = inst('dress_thrift', thriftGeo(THREE), mFlora, P.thrift, o => { dummy.position.set(o.x, H(o.x, o.z) - .01, o.z); dummy.rotation.set(0, o.yaw, 0); dummy.scale.setScalar(o.s * 1.25); const k = .8 + o.v * .4; tint.setRGB(k, .85 + o.v * .3, k); });
    const grs = inst('dress_grass', grassGeo(THREE), mFlora, P.grass, o => { dummy.position.set(o.x, H(o.x, o.z) - .01, o.z); dummy.rotation.set(0, o.yaw, 0); dummy.scale.set(o.s * 1.2, o.s * (1 + o.v * .6), o.s * 1.2); tint.setRGB(.8 + o.v * .35, .85 + o.v * .2, .7 + o.v * .3); });
    inst('dress_stones', stoneGeo(THREE), mPlain, P.stones, o => { dummy.position.set(o.x, H(o.x, o.z) - .02, o.z); dummy.rotation.set(0, o.yaw, 0); dummy.scale.set(o.r * 1.2, o.r * 1.5 * o.sq, o.r * 1.1); const k = .78 + hash(Math.round(o.x * 50), Math.round(o.z * 50)) * .4; tint.setRGB(k, k * .98, k * .94); });
    inst('dress_shells', shellGeo(THREE), mFlora, P.shells, o => { dummy.position.set(o.x, H(o.x, o.z) + .005, o.z); dummy.rotation.set(0, o.yaw, 0); dummy.scale.setScalar(o.s * .95); tint.setRGB(.9, .8 + o.v * .1, .72 + o.v * .15); });
    /* the lamp glasses: one instanced set, a colour each (dull by day, amber when lit) */
    lamps.sort((a, b) => (a.kind === 'post' ? a.post : a.kind === 'bench' ? -1 : 100) - (b.kind === 'post' ? b.post : b.kind === 'bench' ? -1 : 100));
    const lg = builder(THREE); lg.ball(0, 0, 0, 1, 1, 1, [1, 1, 1], false); const mLamp = new THREE.MeshBasicMaterial({ vertexColors: false }); mats.push(mLamp);
    tint.setRGB(.2, .17, .12); const lampM = inst('dress_lamps', lg.build(), mLamp, lamps, o => { dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(o.r, o.h * .5, o.r); });
    const SP = spriteMesh(THREE, lamps.length * 2 + 6); mats.push(SP.mesh.material); group.add(SP.mesh);
    lamps.forEach((l, i) => { l.lvl = 0; l.ph = hash(i, 77) * 10; SP.aPos.setXYZW(i * 2, l.x, l.y, l.z, l.kind === 'bench' ? .9 : l.kind === 'post' ? .7 : .5); const gy = l.gy !== undefined ? l.gy : H(l.x, l.z); SP.aPos.setXYZW(i * 2 + 1, l.x, gy + .07, l.z, -l.pool); });
    for (let i = lamps.length * 2; i < lamps.length * 2 + 6; i++) SP.aPos.setXYZW(i, 0, -50, 0, .01);
    SP.aPos.needsUpdate = true;
    /* the tide-line sheen */
    const J = env.jetty, sheen = sheenMesh(THREE, H, J.x + J.dx * 2, J.z + J.dz * 2, T); mats.push(sheen.material); group.add(sheen);
    /* the gull */
    let gull = null; if (T.gull && P.posts.length >= 2) { const geos = [gullGeo(THREE, 0), gullGeo(THREE, 1), gullGeo(THREE, 2)], m = new THREE.Mesh(geos[0], mPlain); m.name = 'dress_gull'; m.frustumCulled = false; group.add(m); const tops = lamps.filter(l => l.kind === 'post').map(l => { const p = P.posts[l.post]; return { x: p.x + Math.sin(p.lean * .6) * -1.7 * 0 + 0, y: l.gy + 1.71, z: p.z, i: l.post }; });
      gull = { m, geos, tops, at: tops.length - 1, to: -1, t: 0, calm: 0, yaw: 0, hops: 0, chk: 0 }; const tp = tops[gull.at]; m.position.set(tp.x, tp.y, tp.z); }
    /* at most one real light: the lamp over the bench, High only */
    let light = null; if (T.light && P.bench) { const b = lamps.find(l => l.kind === 'bench'); if (b) { light = new THREE.PointLight(0xffb060, 0, 9, 2); light.position.set(b.x, b.y - .15, b.z); light.name = 'dress_light'; group.add(light); } }
    let tris = 0, calls = 0; group.traverse(o => { if (o.isMesh) { calls++; const g = o.geometry; tris += (g.index ? g.index.count / 3 : g.attributes.position.count / 3) * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); } });
    const parts = Object.assign({}, stat.geometry.userData.parts); group.traverse(o => { if (o.isMesh && o !== stat) { const g = o.geometry; parts[o.name] = Math.round((g.index ? g.index.count / 3 : g.attributes.position.count / 3) * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1)); } });
    D = { group, P, env, tier, parts, lamps, lampM, SP, sheen, gull, light, mats, tex, thr, grs, tris: Math.round(tris), meshes: calls, sunOut: null, t: 0, weathered: false, elev: null };
    return true;
  }

  /* the plain water robot (water_robot.js, &water=1): rust on its vertex colours, once. Its shapes and its numbers are untouched. */
  function weatherBarge() {
    const scene = C.scene(), node = scene.getObjectByName('water_robot_body'); if (!node) return false; let n = 0;
    node.traverse(o => { if (!o.isMesh || !o.geometry || o.userData.dressed) return; const g = o.geometry, c = g.attributes.color, p = g.attributes.position; if (!c || !p) return; o.userData.dressed = true; n++;
      let y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
      for (let i = 0; i < c.count; i += 3) { const f = i / 3, yn = y1 > y0 ? (p.getY(i) - y0) / (y1 - y0) : .5, chip = hash(f, 91) < .05, k = clamp((.05 + .34 * (1 - yn) * (1 - yn)) * (.2 + 1.3 * hash(f, 33)), 0, .6);
        for (let j = 0; j < 3 && i + j < c.count; j++) { let r = c.getX(i + j), g2 = c.getY(i + j), b = c.getZ(i + j); const lum = r * .3 + g2 * .59 + b * .11; if (lum > .28 && hash(f, 5) < .45) { const pc = hash(f, 6) < .5 ? COL.cream : COL.teal; r += (pc[0] - r) * .6; g2 += (pc[1] - g2) * .6; b += (pc[2] - b) * .6; }
          const kk = k * (.7 + .6 * hash(i + j, 9)), rc = chip ? COL.rustD : COL.rust, kc = chip ? Math.max(kk, .55) : kk; c.setXYZ(i + j, r + (rc[0] - r) * kc, g2 + (rc[1] - g2) * kc, b + (rc[2] - b) * kc); } }
      c.needsUpdate = true; });
    return n > 0;
  }

  function frame(dt) {
    if (!C) return; const scene = C.scene();
    if (D && (D.group.parent !== scene || D.tier !== tierNow())) dispose();   /* a tier change makes a new scene: build again for the new tier */
    if (!D) { C.wait = (C.wait || 0) + 1; if (C.wait % 5 !== 1) return; C.giveUp = C.wait > 3000;   /* after about a minute of frames with no bays or post (a page that never makes them) it is built from what there is, and says so */
      try { if (!build()) return; if (C.giveUp) D.unsettled = true; } catch (e) { C.err = String(e && e.stack || e); C = null; return; } }
    dt = Math.min(.1, dt || 0); D.t += dt; const t = D.t;
    if (!D.weathered && (Math.round(t * 2) % 4 === 0)) { try { D.weathered = weatherBarge(); } catch (e) { D.weathered = true; } }
    let elev = 30; try { const e = C.sunElev(); if (e !== null && e !== undefined && isFinite(e)) elev = e; } catch (e) { /* no clock: day */ } if (D.forceElev !== undefined && D.forceElev !== null) elev = D.forceElev; D.elev = elev;
    /* the lamps */
    const L = D.lamps, n = L.length, col = D.SP.aCol; let any = false; const c = new C.THREE.Color();
    for (let i = 0; i < n; i++) { const l = L[i], on = lampOn(i, n, elev) ? 1 : 0, rate = on > l.lvl ? 1.6 : .7; l.lvl += clamp(on - l.lvl, -dt * rate, dt * rate); const fl = l.lvl * (.9 + .06 * Math.sin(t * 7.3 + l.ph) + .04 * Math.sin(t * 13.1 + l.ph * 2));
      if (Math.abs(fl - (l.shown || 0)) > .002) { any = true; l.shown = fl; c.setRGB(.2 + 1.0 * fl, .17 + .62 * fl, .12 + .2 * fl); D.lampM.setColorAt(i, c); const dark = clamp((14 - elev) / 14, .4, 1); col.setXYZW(i * 2, 1, .62, .25, fl * .8 * dark); col.setXYZW(i * 2 + 1, 1, .58, .24, fl * .5 * dark); } }
    if (any) { D.lampM.instanceColor.needsUpdate = true; col.needsUpdate = true; }
    if (D.light) { const b = L.find(l => l.kind === 'bench'); D.light.intensity = b ? b.lvl * 1.5 : 0; D.light.visible = D.light.intensity > .01; }
    /* the sheen follows the tide and takes the colour of the light */
    { const u = D.sheen.material.uniforms; u.uTide.value = C.tide(); const day = clamp((elev + 5) / 14, .06, 1), low = clamp(1 - elev / 30, 0, 1); u.uCol.value.setRGB(.55 + .45 * low, .6 + .1 * low, .68 - .3 * low); u.uK.value = (.6 * day + .3 * day * low) * (D.sheenBoost || 1); }
    /* a warmer key light: the page sets the sun's colour, this leans it a little toward amber (only once for each value the page writes) */
    try { const sun = C.sun && C.sun(); if (sun && C.warm !== false) { const o = D.sunOut; if (!o || Math.abs(sun.color.r - o[0]) > 1e-6 || Math.abs(sun.color.g - o[1]) > 1e-6 || Math.abs(sun.color.b - o[2]) > 1e-6) { sun.color.setRGB(sun.color.r * 1.06, sun.color.g * .985, sun.color.b * .86); D.sunOut = [sun.color.r, sun.color.g, sun.color.b]; } } } catch (e) { /* the page's light stays */ }
    /* the gull: stands on a post; a robot within five metres sends it to the next free post */
    const G = D.gull; if (G) { G.chk -= dt; const m = G.m;
      if (G.to < 0) { const tp = G.tops[G.at]; m.position.set(tp.x, tp.y + (elev < 0 ? -.015 : 0), tp.z); m.rotation.set(0, G.yaw + Math.sin(t * .35 + 1) * .5 + (Math.sin(t * 1.9) > .93 ? .5 : 0), 0); m.scale.set(1.6, elev < 0 ? 1.35 : 1.6, 1.6); G.calm += dt;
        if (G.chk <= 0) { G.chk = .5; let near = false; try { const rb = C.robots(); for (const r of rb) if (hypot(r.x - tp.x, r.z - tp.z) < 5) near = true; } catch (e) { /* no robots yet */ }
          if ((near || D.shoo) && G.calm > 2 && G.tops.length > 1) { D.shoo = false; let best = -1, bd = -1; try { const rb = C.robots(); G.tops.forEach((q, k) => { if (k === G.at) return; let d = 1e9; for (const r of rb) d = Math.min(d, hypot(r.x - q.x, r.z - q.z)); d = Math.min(d, 30) - hypot(q.x - tp.x, q.z - tp.z) * .3; if (d > bd) { bd = d; best = k; } }); } catch (e) { best = (G.at + 1) % G.tops.length; } if (best < 0) best = (G.at + 1) % G.tops.length; G.to = best; G.t = 0; G.hops++; } } }
      else { const a = G.tops[G.at], b = G.tops[G.to], d = hypot(b.x - a.x, b.z - a.z), dur = 1.2 + d * .16; G.t += dt; const k = clamp(G.t / dur, 0, 1), e = k * k * (3 - 2 * k); m.position.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e + Math.sin(k * Math.PI) * (1.2 + d * .08), a.z + (b.z - a.z) * e); G.yaw = Math.atan2(b.x - a.x, b.z - a.z); m.rotation.set(0, G.yaw, Math.sin(t * 3) * .12); m.scale.setScalar(1.6);
        const want = k > .94 ? G.geos[0] : G.geos[1 + (Math.floor(t * 7) & 1)]; if (m.geometry !== want) m.geometry = want; if (k >= 1) { G.at = G.to; G.to = -1; G.calm = 0; m.geometry = G.geos[0]; } } }
  }

  function attach(ctx) {
    if (!wanted(location.search)) return null; C = ctx; C.wait = 0;
    root.__dress = {
      ready: () => !!D, settled: () => !!(D && !D.unsettled), err: () => (C && C.err) || null, plan: () => D && D.P, counts: () => D && Object.assign({}, D.P.counts), tris: () => D ? D.tris : 0, parts: () => D && D.parts, meshes: () => D ? D.meshes : 0, tier: () => D && D.tier, hash: () => D && planHash(D.P), estimate: () => D && D.P.tris,
      lamps: () => D ? D.lamps.map(l => ({ kind: l.kind, x: l.x, y: l.y, z: l.z, lvl: l.lvl })) : [], lit: () => D ? D.lamps.filter(l => l.lvl > .5).length : 0, elev: () => D && D.elev, forceElev: v => { if (D) D.forceElev = v; }, settle: () => { if (D) for (let i = 0; i < 80; i++) frame(.1); },
      bench: () => D && D.P.bench, jetty: () => D && D.env.jetty, yard: () => D && D.env.yard, posts: () => D ? D.P.posts.map(p => ({ x: p.x, z: p.z })) : [], path: () => D ? D.P.path.map(p => ({ x: p.x, z: p.z, dry: p.dry })) : [], keep: () => D ? D.env.keep : [],
      gull: () => D && D.gull ? { at: D.gull.at, to: D.gull.to, hops: D.gull.hops, x: D.gull.m.position.x, y: D.gull.m.position.y, z: D.gull.m.position.z } : null, shoo: () => { if (D) { D.shoo = true; if (D.gull) { D.gull.calm = 9; D.gull.chk = 0; } } },
      sheenK: v => { if (D) D.sheenBoost = v; }, /* what the dressing costs in this view: the scene drawn once with it and once without (shadow pass included), straight to the canvas. For the page check. */
      measure: () => { if (!D || !C.renderer) return null; const info = C.renderer.info, ar = info.autoReset, sc = C.scene(), one = () => { info.reset(); C.renderer.render(sc, C.camera); return { calls: info.render.calls, tris: info.render.triangles }; }; info.autoReset = false; const was = D.group.visible; D.group.visible = true; one(); const a = one(); D.group.visible = false; const b = one(); D.group.visible = was; info.autoReset = ar; return { calls: a.calls - b.calls, tris: a.tris - b.tris, withIt: a, without: b }; },
      barge: () => !!(D && D.weathered && C.scene().getObjectByName('water_robot_body')), show: on => { if (D) D.group.visible = !!on; }, warm: on => { C.warm = !!on; }, light: () => !!(D && D.light), frame
    };
    return root.__dress;
  }
  root.LI_DRESS.attach = attach; root.LI_DRESS.frame = frame;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
