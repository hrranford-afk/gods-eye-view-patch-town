// ROUTE PLANNER AND COST QUERY for The Gift path ledger (part 2 of 3).
// Pure functions over a terrain grid (part 1). No page, no timers, no random: the same question always gets the
// same answer. A route is a chain of neighbouring cells. Entering a cell costs its base cost, or the finished
// cost if (and only if) that cell is listed as finished. A cell that is not legal terrain, or is listed as
// avoided, can never be entered, whatever else is listed. Malformed arguments throw; "no route" is a plain reason.
(function () {
  'use strict';
  const T = (typeof module !== 'undefined') ? require('./terrain.js') : window.Paths.terrain;

  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const fail = (m) => { throw new Error(m); };
  const inGrid = (grid, i) => isInt(i) && i >= 0 && i < grid.w * grid.h;

  function readOpts(grid, opts, label) {
    T.validateGrid(grid);
    const out = { finished: new Set(), avoid: new Set() };
    if (opts === undefined) return out;
    if (!opts || typeof opts !== 'object' || Array.isArray(opts)) fail(label + ': options must be an object');
    for (const k of Object.keys(opts)) if (k !== 'finished' && k !== 'avoid') fail(label + ': unknown option ' + k);
    for (const k of ['finished', 'avoid']) {
      if (opts[k] === undefined) continue;
      if (!Array.isArray(opts[k])) fail(label + ': ' + k + ' must be a list of cells');
      for (const c of opts[k]) { if (!inGrid(grid, c)) fail(label + ': ' + k + ' lists cell ' + c + ' which is outside the grid'); out[k].add(c); }
    }
    return out;
  }
  // cost of entering cell i, or null if it can never be entered
  function stepOf(grid, i, o) {
    const cell = grid.cells[i];
    if (o.avoid.has(i) || !T.isLegal(cell)) return null;
    return o.finished.has(i) ? T.FINISHED_COST : T.baseCost(cell);
  }
  function stepCost(grid, i, opts) {
    const o = readOpts(grid, opts, 'stepCost');
    if (!inGrid(grid, i)) fail('stepCost: cell ' + i + ' is outside the grid');
    return stepOf(grid, i, o);
  }

  // the cost of walking a given chain of cells: the sum of the cost of entering every cell after the first
  function routeCost(grid, cells, opts) {
    const o = readOpts(grid, opts, 'routeCost');
    const chain = T.chainLegality(grid, cells);
    if (!chain.ok) return { ok: false, reason: chain.reason };
    let cost = 0;
    for (let k = 0; k < cells.length; k++) {
      if (o.avoid.has(cells[k])) return { ok: false, reason: 'cell ' + cells[k] + ' is not available' };
      if (k > 0) cost += stepOf(grid, cells[k], o);
    }
    return { ok: true, cost };
  }

  // cheapest legal route. Ties: fewer cells first, then the list that is smaller number by number from the start.
  function planRoute(grid, from, to, opts) {
    const o = readOpts(grid, opts, 'planRoute');
    if (!inGrid(grid, from)) fail('planRoute: start cell ' + from + ' is outside the grid');
    if (!inGrid(grid, to)) fail('planRoute: end cell ' + to + ' is outside the grid');
    for (const [name, c] of [['start', from], ['end', to]]) {
      if (o.avoid.has(c)) return { ok: false, reason: name + ' cell ' + c + ' is not available' };
      const l = T.legality(grid.cells[c]);
      if (!l.legal) return { ok: false, reason: name + ' cell ' + c + ' is ' + l.reason };
    }
    const n = grid.w * grid.h;
    const step = [], adj = T.adjacency(grid);
    for (let i = 0; i < n; i++) step.push(stepOf(grid, i, o));
    const dc = new Array(n).fill(Infinity), ds = new Array(n).fill(Infinity), done = new Array(n).fill(false);
    dc[to] = 0; ds[to] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++) {
        if (done[i] || dc[i] === Infinity) continue;
        if (u < 0 || dc[i] < dc[u] || (dc[i] === dc[u] && ds[i] < ds[u])) u = i;
      }
      if (u < 0) break;
      done[u] = true;
      for (const p of adj[u]) {
        if (done[p] || step[p] === null) continue;
        const c = dc[u] + step[u], s = ds[u] + 1;
        if (c < dc[p] || (c === dc[p] && s < ds[p])) { dc[p] = c; ds[p] = s; }
      }
    }
    if (dc[from] === Infinity) return { ok: false, reason: 'no legal route from ' + from + ' to ' + to };
    const cells = [from];
    let cur = from;
    while (cur !== to) {
      let next = -1;
      for (const nb of adj[cur]) {
        if (step[nb] === null || dc[nb] === Infinity) continue;
        if (step[nb] + dc[nb] === dc[cur] && 1 + ds[nb] === ds[cur]) { next = nb; break; }
      }
      cells.push(next);
      cur = next;
    }
    return { ok: true, cells, cost: dc[from] };
  }

  const api = { planRoute, routeCost, stepCost };
  if (typeof module !== 'undefined') module.exports = api; else { window.Paths = window.Paths || {}; window.Paths.route = api; }
})();
