// MOUNT AND TOOL COMPATIBILITY for The Gift workshop tool swap (part 1 of 3).
// Pure functions: no page, no 3D, no timers, no random. A small embedded copy of the proposed mount and tool
// vocabulary (game load tokens, not kilograms) and one question: may this tool class sit on this mount of this
// frame, given what is already installed? Unknown names give a plain reason; wrong argument types throw.
(function () {
  'use strict';
  const MOUNT_CLASSES = ['W1', 'W2', 'F1', 'F2', 'D1', 'D2', 'H1', 'B1', 'B2'];
  const TOOL_MOUNTS = ['W1', 'W2', 'F1', 'F2', 'D1', 'D2', 'H1'];   // B1 and B2 are drive bays, not tool mounts
  // [class, mount class, mass]
  const TOOL_TABLE = [
    ['jaw', 'W1', 1], ['grapple', 'W1', 1], ['suction', 'W1', 1], ['magnet', 'W1', 1], ['hook', 'W1', 1],
    ['planter', 'W1', 1], ['watering', 'W1', 1], ['inspect', 'W1', 1],
    ['blade', 'F1', 2], ['scoop', 'F1', 2], ['tamper', 'F1', 2],
    ['heavy_blade', 'F2', 3], ['heavy_scoop', 'F2', 3], ['heavy_tamper', 'F2', 3],
    ['fork', 'D2', 2], ['gantry', 'D2', 3], ['winch', 'D2', 2],
    ['basket', 'D1', 1], ['tank', 'D1', 1], ['cradle', 'D1', 1], ['saddle', 'D1', 1],
    ['trailer', 'H1', 0]
  ];
  const REDUCER = 'reducer';          // the W2 to W1 adapter: a part of its own, mass 1
  const REDUCER_MASS = 1;
  const FRAMES = {
    S: { name: 'Little relic', mounts: ['W1', 'F1', 'D1', 'H1'], grossBudget: 4, wristPayload: 3 },
    M: { name: 'Workshop mule', mounts: ['W2', 'F2', 'D2', 'H1'], grossBudget: 9, wristPayload: 7 }
  };
  const FRAME_IDS = Object.keys(FRAMES);
  const CLASS = {};
  for (const [id, mount, mass] of TOOL_TABLE) CLASS[id] = { mount, mass };
  CLASS[REDUCER] = { mount: 'W2', mass: REDUCER_MASS };
  const TOOL_CLASSES = TOOL_TABLE.map((t) => t[0]);

  const fail = (m) => { throw new Error(m); };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const known = (c) => typeof c === 'string' && has(CLASS, c);
  function massOf(c) { if (!known(c)) fail('unknown part class ' + String(c)); return CLASS[c].mass; }
  function mountOf(c) { if (!known(c)) fail('unknown part class ' + String(c)); return CLASS[c].mount; }
  function mountsOf(frame) {
    if (typeof frame !== 'string' || !has(FRAMES, frame)) fail('unknown frame class ' + String(frame));
    return FRAMES[frame].mounts.slice();
  }
  function grossBudget(frame) {
    mountsOf(frame);
    return FRAMES[frame].grossBudget;
  }

  // may this class sit on this mount of this frame? installed = classes already on the frame, NOT counting
  // whatever the new part replaces. Returns { ok, reason }; reason is '' when ok.
  function fits(frame, mount, tool, installed) {
    if (typeof frame !== 'string' || typeof mount !== 'string' || typeof tool !== 'string') fail('fits needs the frame, mount and tool as plain names');
    if (!Array.isArray(installed)) fail('fits needs the installed parts as a list of class names');
    for (const c of installed) if (!known(c)) fail('fits: the installed list holds an unknown part class');
    const no = (reason) => ({ ok: false, reason });
    if (!has(FRAMES, frame)) return no('unknown frame class ' + frame);
    if (MOUNT_CLASSES.indexOf(mount) < 0) return no('unknown mount class ' + mount);
    if (!known(tool)) return no('unknown tool class ' + tool);
    if (TOOL_MOUNTS.indexOf(mount) < 0) return no('mount ' + mount + ' is a drive bay, not a tool mount');
    const f = FRAMES[frame];
    if (f.mounts.indexOf(mount) < 0) return no('wrong frame class: frame ' + frame + ' has no ' + mount + ' mount');
    if (tool === REDUCER && installed.indexOf(REDUCER) >= 0) return no('a reducer is already installed');
    const c = CLASS[tool];
    if (c.mount !== mount) {
      if (mount === 'W2' && c.mount === 'W1') {
        if (installed.indexOf(REDUCER) < 0) return no('W1 tool ' + tool + ' into W2 needs the reducer installed');
      } else {
        return no('mount class mismatch: ' + tool + ' fits ' + c.mount + ', not ' + mount);
      }
    }
    let total = c.mass;
    for (const i of installed) total += CLASS[i].mass;
    if (total > f.grossBudget) return no('tool too heavy for the frame: ' + total + ' of ' + f.grossBudget + ' load units');
    return { ok: true, reason: '' };
  }

  // the payload a wrist may lift with this tool; null for any mount that is not a wrist. A W1 tool on a W2 wrist
  // (through the reducer) never lifts more than the small frame's wrist does.
  function wristPayload(frame, mount, tool) {
    mountsOf(frame);
    if (!known(tool)) fail('unknown part class ' + String(tool));
    if (mount !== 'W1' && mount !== 'W2') return null;
    const p = FRAMES[frame].wristPayload;
    return (mount === 'W2' && CLASS[tool].mount === 'W1') ? Math.min(p, FRAMES.S.wristPayload) : p;
  }

  const api = { fits, wristPayload, massOf, mountOf, mountsOf, grossBudget, MOUNT_CLASSES: MOUNT_CLASSES.slice(), TOOL_MOUNTS: TOOL_MOUNTS.slice(), TOOL_CLASSES: TOOL_CLASSES.slice(), FRAME_IDS: FRAME_IDS.slice(), REDUCER, REDUCER_MASS };
  if (typeof module !== 'undefined') module.exports = api;
  else { window.Workshop = window.Workshop || {}; window.Workshop.mounts = api; }
})();
