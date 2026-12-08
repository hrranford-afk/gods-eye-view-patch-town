/* kit.js: the tiny shared kit for piece pages (classic script, no build step). Read pieces/lib/README.md.
   Load in this order:  <script src="../../vendor/three.min.js"></script> <script src="../lib/obb.js"></script> <script src="../lib/kit.js"></script>
   Everything is in real metres, kilograms and seconds. Ground is the plane y = 0. */
(function () {
  const T = window.THREE, K = {};

  /* stage({ground, sky, groundColor, shadows}) -> {renderer, scene, camera, lights, ground, onFrame[], frames}
     ground: side of the square ground in metres (default 20). onFrame functions get dt in seconds every frame. */
  K.stage = function (o) {
    o = o || {};
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = !!o.shadows;
    document.body.style.margin = '0'; document.body.style.overflow = 'hidden';
    document.body.appendChild(renderer.domElement);
    const scene = new T.Scene(); scene.background = new T.Color(o.sky || 0xbfd3e0);
    const camera = new T.PerspectiveCamera(o.fov || 45, innerWidth / innerHeight, 0.02, 3000);
    const hemi = new T.HemisphereLight(0xe4edf5, 0x6b5a40, 0.8), sun = new T.DirectionalLight(0xfff2dd, 0.85);
    sun.position.set(6, 10, 4); sun.castShadow = !!o.shadows; scene.add(hemi, sun);
    const W = o.ground || 20;
    const ground = new T.Mesh(new T.PlaneGeometry(W, W), new T.MeshLambertMaterial({ color: o.groundColor || 0x7d8a5a }));
    ground.rotation.x = -Math.PI / 2; ground.name = 'ground'; ground.receiveShadow = true; scene.add(ground);
    const st = { renderer, scene, camera, lights: { hemi, sun }, ground, onFrame: [], frames: 0 };
    addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
    let last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      const dt = Math.min(0.1, Math.max(0, ((now || last) - last) / 1000)); last = now || last;
      for (const f of st.onFrame) f(dt);
      renderer.render(scene, camera); st.frames++;
    })();
    return st;
  };

  /* orbit(camera, dom, {target:[x,y,z], dist, yaw, pitch}) -> {set({...}), update()}. Drag turns, wheel / pinch zooms.
     yaw 0 looks from +z towards -z; pitch is radians above the horizon. */
  K.orbit = function (camera, dom, o) {
    const s = { target: new T.Vector3().fromArray((o && o.target) || [0, 0.5, 0]), dist: (o && o.dist) || 6, yaw: (o && o.yaw) || 0, pitch: (o && o.pitch) || 0.4, min: 0.2, max: 500 };
    function update() {
      s.pitch = Math.max(-0.2, Math.min(1.5, s.pitch)); s.dist = Math.max(s.min, Math.min(s.max, s.dist));
      const c = Math.cos(s.pitch);
      camera.position.set(s.target.x + Math.sin(s.yaw) * c * s.dist, s.target.y + Math.sin(s.pitch) * s.dist, s.target.z + Math.cos(s.yaw) * c * s.dist);
      camera.lookAt(s.target);
    }
    s.set = function (p) { if (p.target) s.target.fromArray(p.target); for (const k of ['dist', 'yaw', 'pitch']) if (p[k] !== undefined) s[k] = p[k]; update(); return s; };
    s.update = update;
    const pts = new Map(); let pinch = 0;
    dom.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); });
    addEventListener('pointerup', e => { pts.delete(e.pointerId); pinch = 0; });
    addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { s.yaw -= (e.clientX - p[0]) * 0.008; s.pitch += (e.clientY - p[1]) * 0.006; }
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) s.dist *= pinch / d; pinch = d; }
      update();
    });
    dom.addEventListener('wheel', e => { s.dist *= Math.exp(e.deltaY * 0.001); update(); e.preventDefault(); }, { passive: false });
    update();
    return s;
  };

  /* player(steps, reset) -> step-player. steps: [{name, dur (s), run(u), data}] in order.
     run(u) must SET the scene from progress u (0..1) of that step, not add to it, so any time can be reached by seek().
     reset() puts the scene back to time 0 (called before every seek). Log entries: {name, t (start time), data}.
     p.seek(t), p.play(speed), p.pause(), p.fastForward(), p.tick(dt) (call from stage.onFrame), p.t, p.duration, p.log(), p.current() */
  K.player = function (steps, reset) {
    const p = { t: 0, playing: false, speed: 1, steps: [], duration: 0 };
    p.setSteps = function (list) {
      let t = 0; p.steps = list.map(s => { const x = Object.assign({}, s, { start: t }); t += Math.max(0, s.dur || 0); return x; });
      p.duration = t; p.seek(0);
    };
    p.seek = function (t) {
      p.t = Math.max(0, Math.min(p.duration, t)); if (reset) reset();
      for (const s of p.steps) {
        if (p.t < s.start) break;
        const u = s.dur > 0 ? Math.min(1, (p.t - s.start) / s.dur) : 1;
        if (s.run) s.run(u);
      }
      return p.t;
    };
    p.log = function () { return p.steps.filter(s => s.start <= p.t).map(s => ({ name: s.name, t: +s.start.toFixed(3), data: s.data || null })); };
    p.current = function () { const l = p.steps.filter(s => s.start <= p.t); return l.length ? l[l.length - 1].name : null; };
    p.play = function (speed) { p.speed = speed || 1; p.playing = true; if (p.t >= p.duration) p.seek(0); };
    p.pause = function () { p.playing = false; };
    p.fastForward = function () { p.playing = false; return p.seek(p.duration); };
    p.tick = function (dt) { if (!p.playing) return; p.seek(p.t + dt * p.speed); if (p.t >= p.duration) p.playing = false; };
    p.setSteps(steps || []);
    return p;
  };

  /* ledger(): every piece counted. Stock: used = made + offcuts + staged. Dirt (m3): dug = back + heaps.
     add(kind, n, note) with kind in used|made|offcuts|staged|dug|back|heaps; clear(); balance() -> {stock, dirt, ok}; get() -> copy */
  K.ledger = function () {
    const L = { lines: [] }, KINDS = ['used', 'made', 'offcuts', 'staged', 'dug', 'back', 'heaps'];
    L.clear = function () { for (const k of KINDS) L[k] = 0; L.lines = []; };
    L.add = function (kind, n, note) { if (!KINDS.includes(kind)) throw new Error('ledger: unknown kind ' + kind); L[kind] += n; L.lines.push({ kind, n, note: note || '' }); };
    L.balance = function () {
      const stock = Math.abs(L.used - (L.made + L.offcuts + L.staged)) < 1e-9, dirt = Math.abs(L.dug - (L.back + L.heaps)) < 1e-6;
      return { stock, dirt, ok: stock && dirt };
    };
    L.get = function () { const o = {}; for (const k of KINDS) o[k] = L[k]; o.lines = L.lines.slice(); return o; };
    L.clear();
    return L;
  };

  /* solids(list, allow) -> pairs that pass through each other right now (uses obb.js). For the page's own debugging;
     the checks measure this themselves. */
  K.solids = function (list, allow, tol) { return window.PieceOBB.passThrough(list, allow, tol); };

  /* stats(scene) -> {triangles, drawCalls} of visible meshes (instanced meshes count every instance). */
  K.stats = function (scene) {
    let tri = 0, calls = 0;
    scene.traverseVisible(o => {
      if (!o.isMesh || !o.geometry) return;
      const g = o.geometry, n = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
      tri += (n / 3) * (o.isInstancedMesh ? o.count : 1); calls++;
    });
    return { triangles: Math.round(tri), drawCalls: calls };
  };

  /* box(name, [x,y,z], colour) / cyl(name, radius, length, colour, axis 'y') : named meshes sitting with their base at y=0 of their parent
     unless centred:true. Handy for quick honest shapes; pages may make their own. */
  const mats = {};
  function mat(c) { return mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c })); }
  K.mat = mat;
  K.box = function (name, s, c, centred) { const g = new T.BoxGeometry(s[0], s[1], s[2]); if (!centred) g.translate(0, s[1] / 2, 0); const m = new T.Mesh(g, mat(c || 0x999999)); m.name = name; return m; };
  K.cyl = function (name, r, len, c, segs, centred) { const g = new T.CylinderGeometry(r, r, len, segs || 12); if (!centred) g.translate(0, len / 2, 0); const m = new T.Mesh(g, mat(c || 0x999999)); m.name = name; return m; };
  /* line between two points (rope, cable): a thin cylinder you can re-aim with K.aim(mesh, a, b) */
  K.rope = function (name, r, c) { const g = new T.CylinderGeometry(r, r, 1, 6); g.translate(0, 0.5, 0); const m = new T.Mesh(g, mat(c || 0x333333)); m.name = name; return m; };
  K.aim = function (m, a, b) {
    const A = new T.Vector3().fromArray(a), B = new T.Vector3().fromArray(b), d = B.clone().sub(A), L = d.length();
    m.position.copy(A); m.scale.set(1, Math.max(L, 1e-4), 1); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  };

  /* expose(api): publish the page hook window.__piece (see README). Fills defaults and sets ready:true. */
  K.expose = function (api) {
    const P = Object.assign({ ready: false, shots: [], errors: [], log: () => [], state: () => ({}), ledger: () => null,
      act: () => ({ ok: false, reason: 'no actions' }), reset: () => {}, seek: () => 0, duration: 0 });
    Object.defineProperties(P, Object.getOwnPropertyDescriptors(api)); /* keeps getters such as  get duration() { return player.duration } */
    window.__piece = P; P.ready = true; return P;
  };

  window.PieceKit = K;
})();
