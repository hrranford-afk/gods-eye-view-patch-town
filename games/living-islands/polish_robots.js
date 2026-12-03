/* polish_robots.js: the camp robots, bigger and lit (&polish=1 only; islands_look.html loads this file only then, and polish.js hands it the page's handles).
   (1) The robots' display scale goes up a little (x1.25; camp_start.js draws them at E_ROBOT 1.6, which the audit found small beside the dock and dark in the shed). Only the drawn node is scaled:
       the simulation (speeds, routes, bays, the custody chain) is not touched and is not even read except for positions.
   (2) A faint warm emissive on the robot body materials, so a machine in shade still reads (no real light).
   (3) A warm emissive wash on the work area: soft additive pools of light on the ground in each bay, at the jetty's robot stands and under each robot (instanced, one draw call, no point light).
   Tiers (read from __li.ultra.tier()): the scale and the body glow are free and apply on every tier (they are why a robot is readable at the default camera on an iPad); the pools are new geometry,
   so Low shows none, High the bays and stands, Ultra all of it. Budget: at most 14 instanced quads, 1 draw call, 28 triangles. */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  /* ---------- the pure rules ---------- */
  const K = { scale: 1.25, emissive: [.55, .3, .12], intensity: .1, poolR: { bay: 1.5, stand: 1.1, robot: .95 }, poolMax: 14 };
  const LEVELS = { low: null, high: { bays: true, stands: true, robots: false }, ultra: { bays: true, stands: true, robots: true } };
  /* the pools to draw: bays (centre between the back post line and the front mark), the jetty's robot stands, and one under each robot. Pure. */
  function poolPlan(level, bays, stands, robots) {
    const L = LEVELS[level]; if (!L) return []; const out = [];
    if (L.bays) bays.forEach(b => out.push({ kind: 'bay', x: (b.x + b.fx) / 2, z: (b.z + b.fz) / 2, r: K.poolR.bay }));
    if (L.stands) stands.forEach(s => out.push({ kind: 'stand', x: s.x, z: s.z, r: K.poolR.stand }));
    if (L.robots) robots.forEach(r => out.push({ kind: 'robot', x: r.x, z: r.z, r: K.poolR.robot, id: r.id }));
    return out.slice(0, K.poolMax);
  }
  /* how bright the wash is: warmer and stronger as the sun goes down, a quiet glow by day (elev: the sun's height in degrees, undefined = unknown) */
  const washK = elev => elev === undefined || !isFinite(elev) ? .7 : clamp(1.05 - elev / 55, .3, 1);
  const scaleOf = (base, on) => on ? base * K.scale : base;
  const CORE = { K, LEVELS, poolPlan, washK, scaleOf };
  root.LI_POLISH_ROBOTS_CORE = CORE;
  if (typeof location === 'undefined' || typeof document === 'undefined') return;   /* node: only the pure rules */

  /* ---------- the page part ---------- */
  const Q = new URLSearchParams(location.search);
  if (Q.get('polish') !== '1') return;
  const S = { E: null, T: null, nodes: {}, mats: new Map(), on: false, group: null, im: null, level: null, plan: [], err: [], applied: 0, tries: 0 };
  const scn = () => S.E.sceneNow ? S.E.sceneNow() : S.E.scene;
  const tierNow = () => { try { return root.__li.ultra.tier(); } catch (e) { return 'high'; } };
  const rtNow = () => { try { const r = root.__li.campstart.rt(); return r && r.ready && r.ready() ? r : null; } catch (e) { return null; } };
  function robotNodes(rt) {
    const out = []; rt.robots().forEach(r => { if (!r.ready) return; const nd = scn().getObjectByName('robot_' + r.id); if (nd) out.push({ r, nd }); }); return out;
  }
  /* (1) and (2): set or restore the scale and the body glow. The base scale is read once from the node and remembered, so toggling is exact. */
  function applyLook(rt, on) {
    robotNodes(rt).forEach(({ nd }) => {
      if (nd.userData.polishBase === undefined) nd.userData.polishBase = nd.scale.x;
      const want = scaleOf(nd.userData.polishBase, on); if (!root.LI_LEVEL1 && Math.abs(nd.scale.x - want) > 1e-6) { nd.scale.setScalar(want); S.applied++; }   /* &level=1: physical.js sets the one display scale, this file only lights the robots */
      nd.traverse(o => { if (!o.isMesh || !o.material || !o.material.emissive || o.material.name === 'Lamp' || o.material.name === 'Glow') return; const m = o.material;
        if (!S.mats.has(m)) S.mats.set(m, { c: m.emissive.clone(), i: m.emissiveIntensity }); const st = S.mats.get(m);
        if (on) { m.emissive.setRGB(K.emissive[0], K.emissive[1], K.emissive[2]); m.emissiveIntensity = K.intensity; } else { m.emissive.copy(st.c); m.emissiveIntensity = st.i; } });
    });
    S.look = on;
  }
  function buildPools(level) {
    const t = S.T; scratch();
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,190,110,.75)'); gr.addColorStop(.5, 'rgba(255,160,80,.28)'); gr.addColorStop(1, 'rgba(255,140,60,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
    const g = S.group = new t.Group(); g.name = 'polish_robots'; scn().add(g);
    const geo = new t.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const m = new t.MeshBasicMaterial({ map: new t.CanvasTexture(cv), transparent: true, blending: t.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const im = S.im = new t.InstancedMesh(geo, m, K.poolMax); im.frustumCulled = false; im.renderOrder = 3; im.count = 0; im.setColorAt(0, new t.Color(1, 1, 1)); g.add(im); S.level = level;
  }
  let _q, _m, _p, _s, _c;
  function scratch() { if (_q) return; const t = S.T; _q = new t.Quaternion(); _m = new t.Matrix4(); _p = new t.Vector3(); _s = new t.Vector3(); _c = new t.Color(); }
  function drawPools(rt, level) {
    const li = root.__li, Y = rt.yard(), YP = Y && Y.points; if (!YP) return;
    const stands = []; try { root.LI_PHYS.page.layout().dock.stand.forEach(s => stands.push(s)); } catch (e) { /* no dock yet */ }
    const robots = rt.robots().filter(r => r.ready).map(r => ({ x: r.x, z: r.z, id: r.id }));
    const plan = poolPlan(level, YP.bays || [], stands, robots); S.plan = plan;
    let elev; try { elev = li.clock.light().elev; } catch (e) { elev = undefined; } const k = washK(elev);
    const im = S.im; im.count = 0;
    plan.forEach((p, i) => { const y = li.H(p.x, p.z) + .07; _p.set(p.x, y, p.z); _s.set(p.r * 2, 1, p.r * 2); _m.compose(_p, _q.identity(), _s); im.setMatrixAt(i, _m); const f = (p.kind === 'robot' ? .55 : .8) * k; im.setColorAt(i, _c.setRGB(f, f, f)); im.count++; });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  const api = {
    attach: function (E) { S.E = E; S.T = E.THREE; S.nodes = {}; S.group = null; S.im = null; S.level = null; S.plan = []; S.look = false; S.mats = new Map(); S.tries = 0; S.attaches = (S.attaches || 0) + 1; },
    tick: function (on) {
      try {
        S.on = on !== false; if (!S.E || !S.T) return; const rt = rtNow(); if (!rt) return;
        const sc = scn(); if (S.scene && S.scene !== sc) { S.group = null; S.im = null; S.level = null; S.mats = new Map(); S.look = false; } S.scene = sc;
        if ((S.tries++ % 6) === 0 || S.look !== S.on) applyLook(rt, S.on);   /* a few times a second: new robots (a load) and the toggle */
        const lv = tierNow(), L = LEVELS[lv];
        if (S.group && (S.level !== lv || !L)) { scn().remove(S.group); S.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); S.group = null; S.im = null; S.level = null; }
        if (!L || !S.on) { if (S.group) S.group.visible = false; return; }
        if (!S.group) buildPools(lv); S.group.visible = true; drawPools(rt, lv);
      } catch (e) { S.err.push(e.message); if (S.err.length > 20) S.err.shift(); }
    },
    stats: function () { let tris = 0, calls = 0; if (S.group && S.group.visible && S.im && S.im.count) { tris = S.im.count * 2; calls = 1; } return { level: S.level, pools: S.im ? S.im.count : 0, tris, calls, plan: S.plan.map(p => p.kind), look: !!S.look, applied: S.applied, err: S.err.slice() }; },
    robots: function () { const rt = rtNow(); if (!rt) return []; return robotNodes(rt).map(({ r, nd }) => ({ id: r.id, scale: nd.scale.x, base: nd.userData.polishBase, size: nd.userData.polishBase !== undefined ? null : null })); },
    state: () => ({ on: S.on, look: !!S.look, level: S.level, err: S.err.slice() })
  };
  root.LI_POLISH_ROBOTS = api;
})(typeof window !== 'undefined' ? window : globalThis);
