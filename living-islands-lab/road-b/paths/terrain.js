// TERRAIN CELLS AND LEGALITY for The Gift path ledger (part 1 of 3).
// Pure functions: no page, no 3D, no timers, no random. A bounded grid (up to 16 x 16) of cells with plain
// terrain facts (slope, wetness, protected habitat flag, existing surface), and the rule for which cells a
// path may cross. Malformed arguments throw; a cell or chain that is merely not allowed returns a plain reason.
(function () {
  'use strict';
  const MAX_SIDE = 16;
  const SLOPE_MAX = 15;       // grade in percent; a cell steeper than this is too steep for a rubble path
  const WET_MIN = 2;          // wetness 0 dry, 1 damp, 2 wet, 3 standing water; 2 and above is wetland
  const WET_MAX = 3;
  const SURFACES = ['grass', 'sand', 'bare', 'shingle'];
  // illustrative game tuning, not engineering numbers: cost of entering a cell, before any path work
  const SURFACE_COST = { grass: 4, sand: 5, bare: 3, shingle: 3 };
  const FINISHED_COST = 2;    // cost of entering a cell of a finished (compacted and opened) segment
  const CELL_KEYS = ['slope', 'wetness', 'protectedHabitat', 'surface'];

  const isInt = (n) => typeof n === 'number' && Number.isInteger(n);
  const fail = (m) => { throw new Error(m); };
  const sameKeys = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === keys.slice().sort().join();

  // a validated copy of one cell
  function makeCell(c) {
    if (!sameKeys(c, CELL_KEYS)) fail('a cell needs exactly slope, wetness, protectedHabitat and surface');
    if (!isInt(c.slope) || c.slope < 0 || c.slope > 100) fail('slope must be a whole number of percent from 0 to 100');
    if (!isInt(c.wetness) || c.wetness < 0 || c.wetness > WET_MAX) fail('wetness must be a whole number from 0 to ' + WET_MAX);
    if (typeof c.protectedHabitat !== 'boolean') fail('protectedHabitat must be true or false');
    if (SURFACES.indexOf(c.surface) < 0) fail('surface must be one of ' + SURFACES.join(', '));
    return { slope: c.slope, wetness: c.wetness, protectedHabitat: c.protectedHabitat, surface: c.surface };
  }

  // why a cell may not carry a path: reasons are always listed in this order
  function legality(cell) {
    const c = makeCell(cell);
    const reasons = [];
    if (c.protectedHabitat) reasons.push('protected habitat');
    if (c.wetness >= WET_MIN) reasons.push('wetland');
    if (c.slope > SLOPE_MAX) reasons.push('too steep');
    return { legal: reasons.length === 0, reasons, reason: reasons.join(', ') };
  }
  const isLegal = (cell) => legality(cell).legal;

  function baseCost(cell) {
    const c = makeCell(cell);
    return SURFACE_COST[c.surface] + Math.floor(c.slope / 5);
  }

  function validateGrid(g) {
    if (!sameKeys(g, ['w', 'h', 'cells'])) fail('a grid needs exactly w, h and cells');
    if (!isInt(g.w) || !isInt(g.h) || g.w < 1 || g.h < 1 || g.w > MAX_SIDE || g.h > MAX_SIDE) fail('the grid is 1 to ' + MAX_SIDE + ' cells each way');
    if (!Array.isArray(g.cells) || g.cells.length !== g.w * g.h) fail('the grid needs exactly ' + (g.w * g.h) + ' cells');
    g.cells.forEach((c) => makeCell(c));
    return true;
  }
  function makeGrid(a) {
    if (!a || typeof a !== 'object') fail('makeGrid: arguments missing');
    const g = { w: a.w, h: a.h, cells: Array.isArray(a.cells) ? a.cells.map((c) => (c && typeof c === 'object' ? Object.assign({}, c) : c)) : a.cells };
    validateGrid(g);
    return { w: g.w, h: g.h, cells: g.cells.map(makeCell) };
  }

  function inGrid(grid, i) { return isInt(i) && i >= 0 && i < grid.w * grid.h; }
  function indexOf(grid, x, y) {
    validateGrid(grid);
    if (!isInt(x) || !isInt(y) || x < 0 || y < 0 || x >= grid.w || y >= grid.h) fail('indexOf: (' + x + ',' + y + ') is outside the grid');
    return y * grid.w + x;
  }
  function coordsOf(grid, i) {
    validateGrid(grid);
    if (!inGrid(grid, i)) fail('coordsOf: cell ' + i + ' is outside the grid');
    return { x: i % grid.w, y: Math.floor(i / grid.w) };
  }
  // the up to four cells that share an edge with i (no diagonals, no wrapping), in ascending order
  function nbs(grid, i) {
    const x = i % grid.w, out = [];
    if (i - grid.w >= 0) out.push(i - grid.w);
    if (x > 0) out.push(i - 1);
    if (x < grid.w - 1) out.push(i + 1);
    if (i + grid.w < grid.w * grid.h) out.push(i + grid.w);
    return out;
  }
  function neighbours(grid, i) {
    validateGrid(grid);
    if (!inGrid(grid, i)) fail('neighbours: cell ' + i + ' is outside the grid');
    return nbs(grid, i);
  }
  // the neighbour list of every cell at once: adjacency(grid)[i] equals neighbours(grid, i)
  function adjacency(grid) {
    validateGrid(grid);
    const out = [];
    for (let i = 0; i < grid.w * grid.h; i++) out.push(nbs(grid, i));
    return out;
  }
  const areNeighbours = (grid, a, b) => inGrid(grid, a) && inGrid(grid, b) && nbs(grid, a).indexOf(b) >= 0;
  function legalMap(grid) { validateGrid(grid); return grid.cells.map(isLegal); }

  // may a chain of cells carry a path? Checks cell by cell, in order, and reports the first problem.
  function chainLegality(grid, cells) {
    validateGrid(grid);
    if (!Array.isArray(cells) || cells.length === 0) return { ok: false, reason: 'the chain has no cells', badCell: null };
    const seen = new Set();
    for (let k = 0; k < cells.length; k++) {
      const c = cells[k];
      if (!inGrid(grid, c)) return { ok: false, reason: 'cell ' + c + ' is outside the grid', badCell: c };
      if (seen.has(c)) return { ok: false, reason: 'cell ' + c + ' is used twice', badCell: c };
      if (k > 0 && !areNeighbours(grid, cells[k - 1], c)) return { ok: false, reason: 'cell ' + cells[k - 1] + ' and cell ' + c + ' are not neighbours', badCell: c };
      const l = legality(grid.cells[c]);
      if (!l.legal) return { ok: false, reason: 'cell ' + c + ' is ' + l.reason, badCell: c };
      seen.add(c);
    }
    return { ok: true, reason: '', badCell: null };
  }

  const api = {
    makeCell, makeGrid, validateGrid, legality, isLegal, baseCost, indexOf, coordsOf, neighbours, adjacency, areNeighbours, legalMap, chainLegality,
    MAX_SIDE, SLOPE_MAX, WET_MIN, WET_MAX, SURFACES, SURFACE_COST, FINISHED_COST
  };
  if (typeof module !== 'undefined') module.exports = api; else { window.Paths = window.Paths || {}; window.Paths.terrain = api; }
})();
