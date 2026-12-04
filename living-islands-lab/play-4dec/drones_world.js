/* THE DRONE BODY IN THE 3D WORLD (&game=gift&menu=1&drones=1 only; loaded after drones/drones.js, see DRONES.md).
   A small procedural quad-rotor: a flat body with a dome, two crossed arms, four motors, four spinning rotor bars, two skids and a lamp. Muted worn paint (sage body, rust patches, grey arms), no face, no speech: a relic like the camp's robots.
   About 500 triangles in all (one merged body mesh with vertex colours, four rotor meshes, one lamp). A landing pad of about 130 triangles. No texture files, no model file.
   The body is only a picture of the model's state: place() puts it where the model says (x, z, height above the ground) and turns it only at a limited rate, so it cannot swing round faster than a real machine. It never moves by itself.
   The pure helpers (heading, lamp) have no THREE and no DOM. buildDrone / buildPad need the THREE global of the page (r128). */
(function (root) {
'use strict';
const TAU = Math.PI * 2;
const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const CFGW = { turn: 4.0, scanTurn: 0.6, lean: 0.14, spin: 70, scale: 1.5, skidDrop: 0.13, padTop: 0.1 };
/* the heading: turn toward the way it is going at a limited rate; hovering over a spot it scans slowly; on the pad it stays as it is. dt in seconds. */
function headingStep(yaw, vx, vz, phase, dt) {
  if (phase === 'survey') return wrap(yaw + CFGW.scanTurn * dt);
  const sp = Math.hypot(vx, vz); if (sp < 1e-6) return yaw;
  const want = Math.atan2(vx, vz), d = clamp(wrap(want - yaw), -CFGW.turn * dt, CFGW.turn * dt);
  return wrap(yaw + d);
}
/* the lamp: 'dim' pulse on the pad, 'steady' amber in flight, 'blink' while surveying, 'quick' when called home by weather */
function lampMode(d) {
  if (d.phase === 'pad') return 'dim';
  if (d.phase === 'survey') return 'blink';
  if (d.mission && d.mission.abort) return 'quick';
  return 'steady';
}
function lampLevel(mode, t) { return mode === 'steady' ? 0.95 : mode === 'blink' ? (Math.sin(t * 6) > 0 ? 1 : 0.2) : mode === 'quick' ? (Math.sin(t * 12) > 0 ? 1 : 0.1) : 0.2 + 0.1 * Math.sin(t * 1.3); }
const API = { CFGW, wrap, headingStep, lampMode, lampLevel };
root.LI_DRONES_WORLD = Object.assign(root.LI_DRONES_WORLD || {}, API);
if (typeof module === 'object' && module && module.exports) module.exports = API;
if (typeof window === 'undefined' || typeof document === 'undefined') return;

/* ---------------------------------------------------------------- the meshes (THREE) ---------------------------------------------------------------- */
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/* merge parts [{ geo, m (Matrix4 or null), col (hex), wear (0..1 chance of a rust patch) }] into one non-indexed BufferGeometry with a colour on every vertex (a little worn: each triangle is a touch lighter or darker, a few are rust) */
function merged(T, parts) {
  const pos = [], nor = [], col = [];
  let tri = 0;
  parts.forEach((p, pi) => {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); if (p.m) g.applyMatrix4(p.m); g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, base = new T.Color(p.col), rust = new T.Color(0x9a5a30);
    for (let i = 0; i < P.count; i += 3) {
      const r = hash(pi * 977 + i, 31), c = base.clone().multiplyScalar(0.86 + 0.28 * r);
      if (p.wear && hash(pi * 131 + i, 7) < p.wear) c.lerp(rust, 0.6);
      for (let k = 0; k < 3; k++) { pos.push(P.getX(i + k), P.getY(i + k), P.getZ(i + k)); nor.push(N.getX(i + k), N.getY(i + k), N.getZ(i + k)); col.push(c.r, c.g, c.b); }
      tri++;
    }
    g.dispose();
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.userData.tris = tri; return g;
}
const mat4 = (T, x, y, z, ry, rx) => { const m = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, 0, 'YXZ')); return m.compose(new T.Vector3(x, y, z), q, new T.Vector3(1, 1, 1)); };
function trisOf(obj) { let n = 0; obj.traverse(o => { if (o.isMesh) { const g = o.geometry; n += g.index ? g.index.count / 3 : g.attributes.position.count / 3; } }); return Math.round(n); }

function buildDrone(T, tint) {
  const sage = 0x8a9186, grey = 0x4d5250, dark = 0x34383a, skid = 0x5a5750, panel = tint || 0xc88a3a;
  const parts = [];
  parts.push({ geo: new T.BoxGeometry(0.46, 0.13, 0.46), m: mat4(T, 0, 0, 0), col: sage, wear: 0.12 });                                  /* the body */
  parts.push({ geo: new T.SphereGeometry(0.17, 12, 5, 0, TAU, 0, Math.PI / 2), m: mat4(T, 0, 0.065, 0), col: sage, wear: 0.1 });         /* the dome on top */
  parts.push({ geo: new T.BoxGeometry(0.3, 0.07, 0.2), m: mat4(T, 0, -0.1, 0), col: dark });                                              /* the battery pack underneath */
  parts.push({ geo: new T.BoxGeometry(0.24, 0.012, 0.1), m: mat4(T, 0, 0.068, -0.22), col: panel });                                      /* a painted tab (each drone has its own colour) */
  parts.push({ geo: new T.BoxGeometry(1.0, 0.04, 0.06), m: mat4(T, 0, 0.02, 0, Math.PI / 4), col: grey, wear: 0.08 });                   /* two crossed arms */
  parts.push({ geo: new T.BoxGeometry(1.0, 0.04, 0.06), m: mat4(T, 0, 0.02, 0, -Math.PI / 4), col: grey, wear: 0.08 });
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(s => { parts.push({ geo: new T.CylinderGeometry(0.065, 0.065, 0.07, 10), m: mat4(T, s[0] * 0.355, 0.05, s[1] * 0.355), col: dark }); });   /* four motors */
  [-1, 1].forEach(s => { parts.push({ geo: new T.BoxGeometry(0.56, 0.025, 0.035), m: mat4(T, 0, -0.135, s * 0.17), col: skid }); });     /* two skids */
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(s => { parts.push({ geo: new T.BoxGeometry(0.03, 0.12, 0.03), m: mat4(T, s[0] * 0.2, -0.07, s[1] * 0.17), col: skid }); });   /* four struts */
  const body = new T.Mesh(merged(T, parts), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0.05 }));
  body.castShadow = true; body.receiveShadow = false; body.frustumCulled = false;
  const g = new T.Group(); g.name = 'drone'; g.add(body);
  const rotors = [];
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach((s, i) => {
    const r = new T.Mesh(new T.BoxGeometry(0.52, 0.008, 0.045), new T.MeshStandardMaterial({ color: 0x23282a, roughness: 0.8, metalness: 0.05, flatShading: true }));
    r.position.set(s[0] * 0.355, 0.1, s[1] * 0.355); r.rotation.y = i * 0.7; r.castShadow = false; r.frustumCulled = false; g.add(r); rotors.push(r);
  });
  const lampMat = new T.MeshBasicMaterial({ color: 0xffb030 });
  const lamp = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), lampMat); lamp.position.set(0, 0.04, 0.24); lamp.frustumCulled = false; g.add(lamp);
  const wrapG = new T.Group(); wrapG.name = 'drone_wrap'; wrapG.add(g); wrapG.scale.setScalar(CFGW.scale);
  wrapG.userData = { body: g, rotors, lamp, lampMat };
  return wrapG;
}
function buildPad(T) {
  const parts = [];
  parts.push({ geo: new T.CylinderGeometry(2.1, 2.2, 0.1, 20), m: mat4(T, 0, 0.05, 0), col: 0x6d6a62, wear: 0.15 });                        /* a worn slab */
  parts.push({ geo: new T.BoxGeometry(0.16, 0.02, 1.5), m: mat4(T, -0.55, 0.11, 0), col: 0xcfc7a0, wear: 0.2 });                            /* a painted H */
  parts.push({ geo: new T.BoxGeometry(0.16, 0.02, 1.5), m: mat4(T, 0.55, 0.11, 0), col: 0xcfc7a0, wear: 0.2 });
  parts.push({ geo: new T.BoxGeometry(1.1, 0.02, 0.16), m: mat4(T, 0, 0.11, 0), col: 0xcfc7a0, wear: 0.2 });
  [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2 + Math.PI / 4; parts.push({ geo: new T.BoxGeometry(0.16, 0.12, 0.16), m: mat4(T, Math.sin(a) * 1.95, 0.14, Math.cos(a) * 1.95), col: 0x9a8f58 }); });   /* four corner lamps (unlit stubs) */
  const m = new T.Mesh(merged(T, parts), new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 }));
  m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; const g = new T.Group(); g.name = 'drone_pad'; g.add(m); return g;
}
/* put the body where the model says. d = a drone of the model, gy = the ground height under it, t = seconds (for the lamp and rotors), dt = seconds since the last picture */
function place(w, d, gy, dt, t, prev) {
  const u = w.userData, air = d.agl > 0.02, vx = prev ? d.x - prev.x : 0, vz = prev ? d.z - prev.z : 0;
  u.yaw = headingStep(u.yaw === undefined ? 0 : u.yaw, vx, vz, d.phase, dt);
  u.lean = (u.lean || 0) + (((d.phase === 'fly' || d.phase === 'home') ? CFGW.lean : 0) - (u.lean || 0)) * Math.min(1, dt * 6);
  w.position.set(d.x, gy + CFGW.skidDrop * CFGW.scale * 0.5 + d.agl, d.z);
  w.rotation.order = 'YXZ'; w.rotation.set(u.lean, u.yaw, 0);
  u.rotors.forEach((r, i) => { if (air) r.rotation.y += CFGW.spin * dt * (i % 2 ? 1 : -1); });
  const k = lampLevel(lampMode(d), t); u.lampMat.color.setRGB(1.0 * (0.25 + 0.75 * k), 0.62 * (0.25 + 0.75 * k), 0.12 * k);
}
Object.assign(root.LI_DRONES_WORLD, { buildDrone, buildPad, place, trisOf });
})(typeof window !== 'undefined' ? window : globalThis);
