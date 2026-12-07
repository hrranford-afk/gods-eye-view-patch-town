/* THE ISLAND SITE PLAN (g-plan-1) for The Gift, level 1: the reserved plots, so a builder places its building on its plot instead of searching for open ground.
   CommonJS and browser global (window.LI_PLAN). No fetch, no page state. Data: the PLOTS and ROADS blocks below are written by plan/build_plan.js
   (from atlas/island_plan.json); do not edit them by hand. Units: page metres, x east, z south.
   A plot: { name, kind: 'existing'|'new'|'wild', x, z (centre), w (length along heading), d (across), heading (radians; 0 = w along +x) }.
   API: plot(name) -> the plot (a copy) or null;  plots(kind?) -> all;  corners(p) -> 4 [x,z];  contains(p, x, z, margin=0) -> bool;
        toWorld(p, u, v) -> [x,z] of the plot-local point (u along w, v along d, from the centre);  overlaps(a, b) -> bool (rectangles touch or cross);
        roads() -> the glass road routes [{to, width, points:[[x,z]..]}]. */
(function (root) {
  'use strict';
  const PLOTS = /*PLOTS*/[{"name":"camp","kind":"existing","x":40.45,"z":9.73,"w":26,"d":15,"heading":-2.28},
  {"name":"rusted hut","kind":"existing","x":12,"z":-7.5,"w":7,"d":7,"heading":0},
  {"name":"cottage","kind":"existing","x":4.6,"z":2.41,"w":9,"d":9,"heading":0},
  {"name":"cistern","kind":"existing","x":11.46,"z":-14.04,"w":4,"d":4,"heading":0},
  {"name":"kiosk","kind":"existing","x":41.33,"z":-12.97,"w":6,"d":6,"heading":0},
  {"name":"bird hide","kind":"existing","x":72,"z":44.5,"w":5,"d":5,"heading":0},
  {"name":"lamp stump","kind":"existing","x":52,"z":-34,"w":6,"d":6,"heading":0},
  {"name":"stone store","kind":"new","x":10,"z":21,"w":10,"d":11,"heading":1.57},
  {"name":"crab workshop","kind":"new","x":24,"z":-25,"w":8,"d":6,"heading":0},
  {"name":"solar shed","kind":"new","x":17,"z":-20,"w":6,"d":5,"heading":0.79},
  {"name":"lookout","kind":"new","x":-4,"z":-16,"w":5,"d":5,"heading":0},
  {"name":"garden 1","kind":"new","x":-24,"z":19,"w":12,"d":10,"heading":-0.71},
  {"name":"garden 2","kind":"new","x":-33,"z":-17,"w":12,"d":10,"heading":1.57},
  {"name":"tree nursery","kind":"new","x":-8,"z":16,"w":10,"d":8,"heading":-0.71},
  {"name":"orchard","kind":"new","x":-45,"z":-12,"w":16,"d":12,"heading":1.57},
  {"name":"barge landing","kind":"new","x":6,"z":37,"w":6,"d":16,"heading":0.39},
  {"name":"seal shore 1","kind":"wild","x":-90,"z":20.5,"w":15,"d":14,"heading":0},
  {"name":"seal shore 2","kind":"wild","x":79,"z":45.5,"w":7,"d":6,"heading":0},
  {"name":"wild heath","kind":"wild","x":-17,"z":-10,"w":17,"d":29,"heading":0}]/*END*/;
  const ROADS = /*ROADS*/[{"to":"barge landing","width":3,"points":[[41,12],[26,17],[23,17],[22,18],[21,21],[21,23],[16,28],[8,34]]},{"to":"stone store","width":3,"points":[[17,25],[15,24]]},{"to":"crab workshop","width":3,"points":[[42,11],[48,-9],[47,-16],[45,-18],[28,-25]]},{"to":"garden 1","width":1.5,"points":[[30,-25],[30,-29],[29,-30],[13,-35],[-37,-25],[-46,-22],[-51,-22],[-52,-21],[-54,7],[-29,16]]},{"to":"tree nursery","width":1.5,"points":[[-31,12],[-25,10],[-12,14]]},{"to":"garden 2","width":1.5,"points":[[-34,-24],[-34,-23]]},{"to":"orchard","width":1.5,"points":[[-43,-21],[-43,-19]]},{"to":"solar shed","width":3,"points":[[17,-30],[15,-29],[14,-28],[14,-25],[17,-22]]},{"to":"lookout","width":1.5,"points":[[14,-23],[-2,-18]]}]/*END*/;
  const copy = o => JSON.parse(JSON.stringify(o));
  function plot(name) { const p = PLOTS.find(q => q.name === name); return p ? copy(p) : null; }
  function plots(kind) { return copy(kind ? PLOTS.filter(p => p.kind === kind) : PLOTS); }
  function toWorld(p, u, v) { const c = Math.cos(p.heading), s = Math.sin(p.heading); return [p.x + u * c + v * s, p.z - u * s + v * c]; }
  function corners(p) { return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(k => toWorld(p, k[0] * p.w / 2, k[1] * p.d / 2)); }
  function contains(p, x, z, margin) { const m = margin || 0, c = Math.cos(p.heading), s = Math.sin(p.heading), dx = x - p.x, dz = z - p.z, u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) <= p.w / 2 + m && Math.abs(v) <= p.d / 2 + m; }
  /* separating axis test on two rectangles */
  function overlaps(a, b) { const A = corners(a), B = corners(b);
    for (const R of [A, B]) for (let k = 0; k < 2; k++) { const ex = R[k + 1][0] - R[k][0], ez = R[k + 1][1] - R[k][1], nx = -ez, nz = ex;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const q of A) { const t = q[0] * nx + q[1] * nz; a0 = Math.min(a0, t); a1 = Math.max(a1, t); } for (const q of B) { const t = q[0] * nx + q[1] * nz; b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
      if (a1 <= b0 || b1 <= a0) return false; }
    return true; }
  const API = { plot, plots, roads: () => copy(ROADS), corners, contains, toWorld, overlaps };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.LI_PLAN = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
