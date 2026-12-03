#!/usr/bin/env python3
"""Mutant check for the path-making ledger (terrain.js, route.js, paths.js).
Copies the folder to a temp dir, applies one deliberate break at a time to one file, and demands a plain
'FAIL:' line from that part's OWN locked test (terrain -> test_terrain.js, route -> test_route.js,
paths -> test_paths.js). A mutant that only the trace test catches counts as SURVIVED here.
Run: python3 mutants.py            (all)      python3 mutants.py terrain   (one part)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = {'terrain': 'terrain.js', 'route': 'route.js', 'paths': 'paths.js'}
OWN_TEST = {'terrain': 'test_terrain.js', 'route': 'test_route.js', 'paths': 'test_paths.js'}
ALL_TESTS = ['test_terrain.js', 'test_route.js', 'test_paths.js', 'test_paths_trace.js']

# (part, name, old, new)   old/new may be lists of strings for a multi-place break; each old must occur exactly once
M = [
 # ------------------------------------------------------------------ part 1: terrain.js
 ('terrain', 'max_side_17', "const MAX_SIDE = 16;", "const MAX_SIDE = 17;"),
 ('terrain', 'max_side_15', "const MAX_SIDE = 16;", "const MAX_SIDE = 15;"),
 ('terrain', 'slope_limit_16', "const SLOPE_MAX = 15;", "const SLOPE_MAX = 16;"),
 ('terrain', 'slope_limit_14', "const SLOPE_MAX = 15;", "const SLOPE_MAX = 14;"),
 ('terrain', 'wet_min_3', "const WET_MIN = 2;", "const WET_MIN = 3;"),
 ('terrain', 'wet_min_1', "const WET_MIN = 2;", "const WET_MIN = 1;"),
 ('terrain', 'finished_cost_3', "const FINISHED_COST = 2;", "const FINISHED_COST = 3;"),
 ('terrain', 'finished_cost_1', "const FINISHED_COST = 2;", "const FINISHED_COST = 1;"),
 ('terrain', 'grass_cost_5', "grass: 4, sand: 5, bare: 3, shingle: 3 };", "grass: 5, sand: 5, bare: 3, shingle: 3 };"),
 ('terrain', 'sand_cost_4', "grass: 4, sand: 5, bare: 3, shingle: 3 };", "grass: 4, sand: 4, bare: 3, shingle: 3 };"),
 ('terrain', 'shingle_cost_4', "grass: 4, sand: 5, bare: 3, shingle: 3 };", "grass: 4, sand: 5, bare: 3, shingle: 4 };"),
 ('terrain', 'slope_penalty_per_six', "Math.floor(c.slope / 5)", "Math.floor(c.slope / 6)"),
 ('terrain', 'slope_penalty_rounds', "Math.floor(c.slope / 5)", "Math.round(c.slope / 5)"),
 ('terrain', 'slope_penalty_dropped', "return SURFACE_COST[c.surface] + Math.floor(c.slope / 5);", "return SURFACE_COST[c.surface];"),
 ('terrain', 'cell_extra_keys_allowed', "if (!sameKeys(c, CELL_KEYS)) fail('a cell needs exactly slope, wetness, protectedHabitat and surface');", "if (!c || typeof c !== 'object') fail('a cell needs exactly slope, wetness, protectedHabitat and surface');"),
 ('terrain', 'slope_over_100_allowed', "c.slope < 0 || c.slope > 100", "c.slope < 0 || c.slope > 1000"),
 ('terrain', 'negative_slope_allowed', "c.slope < 0 || c.slope > 100", "c.slope > 100"),
 ('terrain', 'wetness_over_3_allowed', "c.wetness < 0 || c.wetness > WET_MAX", "c.wetness < 0"),
 ('terrain', 'text_flag_allowed', "if (typeof c.protectedHabitat !== 'boolean') fail('protectedHabitat must be true or false');", ""),
 ('terrain', 'unknown_surface_allowed', "if (SURFACES.indexOf(c.surface) < 0) fail(", "if (false) fail("),
 ('terrain', 'make_cell_aliases_input', "return { slope: c.slope, wetness: c.wetness, protectedHabitat: c.protectedHabitat, surface: c.surface };", "return c;"),
 ('terrain', 'reasons_wrong_order', "if (c.protectedHabitat) reasons.push('protected habitat');\n    if (c.wetness >= WET_MIN) reasons.push('wetland');", "if (c.wetness >= WET_MIN) reasons.push('wetland');\n    if (c.protectedHabitat) reasons.push('protected habitat');"),
 ('terrain', 'protected_not_a_reason', "if (c.protectedHabitat) reasons.push('protected habitat');", ""),
 ('terrain', 'wetland_not_a_reason', "if (c.wetness >= WET_MIN) reasons.push('wetland');", ""),
 ('terrain', 'steep_not_a_reason', "if (c.slope > SLOPE_MAX) reasons.push('too steep');", ""),
 ('terrain', 'steep_at_the_limit', "c.slope > SLOPE_MAX", "c.slope >= SLOPE_MAX"),
 ('terrain', 'reasons_joined_without_space', "reasons.join(', ')", "reasons.join(',')"),
 ('terrain', 'wetland_reworded', "reasons.push('wetland')", "reasons.push('wet ground')"),
 ('terrain', 'steep_reworded', "reasons.push('too steep')", "reasons.push('steep')"),
 ('terrain', 'one_reason_still_legal', "legal: reasons.length === 0", "legal: reasons.length <= 1"),
 ('terrain', 'grid_cell_count_unchecked', "g.cells.length !== g.w * g.h", "g.cells.length < 1"),
 ('terrain', 'grid_cells_unchecked', "g.cells.forEach((c) => makeCell(c));", ""),
 ('terrain', 'grid_height_unbounded', "g.w > MAX_SIDE || g.h > MAX_SIDE", "g.w > MAX_SIDE"),
 ('terrain', 'make_grid_aliases_input', "return { w: g.w, h: g.h, cells: g.cells.map(makeCell) };", "return { w: g.w, h: g.h, cells: a.cells };"),
 ('terrain', 'index_column_major', "return y * grid.w + x;", "return x * grid.h + y;"),
 ('terrain', 'index_edge_allowed', "x >= grid.w || y >= grid.h", "x > grid.w || y > grid.h"),
 ('terrain', 'coords_swapped', "return { x: i % grid.w, y: Math.floor(i / grid.w) };", "return { x: Math.floor(i / grid.w), y: i % grid.w };"),
 ('terrain', 'left_neighbour_wraps', "if (x > 0) out.push(i - 1);", "if (i > 0) out.push(i - 1);"),
 ('terrain', 'right_neighbour_wraps', "if (x < grid.w - 1) out.push(i + 1);", "if (i + 1 < grid.w * grid.h) out.push(i + 1);"),
 ('terrain', 'top_row_cell_zero_dropped', "if (i - grid.w >= 0) out.push(i - grid.w);", "if (i - grid.w > 0) out.push(i - grid.w);"),
 ('terrain', 'bottom_neighbour_off_grid', "if (i + grid.w < grid.w * grid.h) out.push(i + grid.w);", "if (i + grid.w <= grid.w * grid.h) out.push(i + grid.w);"),
 ('terrain', 'neighbours_not_ascending', "if (x > 0) out.push(i - 1);\n    if (x < grid.w - 1) out.push(i + 1);", "if (x < grid.w - 1) out.push(i + 1);\n    if (x > 0) out.push(i - 1);"),
 ('terrain', 'diagonal_neighbour_added', "if (x > 0) out.push(i - 1);", "if (x > 0) out.push(i - 1);\n    if (x > 0 && i - grid.w - 1 >= 0) out.push(i - grid.w - 1);"),
 ('terrain', 'adjacency_drops_last_cell', "for (let i = 0; i < grid.w * grid.h; i++) out.push(nbs(grid, i));", "for (let i = 0; i < grid.w * grid.h - 1; i++) out.push(nbs(grid, i));"),
 ('terrain', 'cell_is_its_own_neighbour', "nbs(grid, a).indexOf(b) >= 0;", "(a === b || nbs(grid, a).indexOf(b) >= 0);"),
 ('terrain', 'chain_allows_repeats', "if (seen.has(c)) return { ok: false, reason: 'cell ' + c + ' is used twice', badCell: c };", ""),
 ('terrain', 'chain_allows_jumps', "if (k > 0 && !areNeighbours(grid, cells[k - 1], c)) return { ok: false, reason: 'cell ' + cells[k - 1] + ' and cell ' + c + ' are not neighbours', badCell: c };", ""),
 ('terrain', 'chain_skips_first_cell_legality', "const l = legality(grid.cells[c]);", "const l = k === 0 ? { legal: true } : legality(grid.cells[c]);"),
 ('terrain', 'chain_outside_reworded', "' is outside the grid', badCell: c }", "' is off the grid', badCell: c }"),
 ('terrain', 'chain_empty_is_fine', "if (!Array.isArray(cells) || cells.length === 0) return", "if (!Array.isArray(cells)) return"),
 ('terrain', 'chain_reports_wrong_cell', "return { ok: false, reason: 'cell ' + c + ' is ' + l.reason, badCell: c };", "return { ok: false, reason: 'cell ' + c + ' is ' + l.reason, badCell: cells[0] };"),
 ('terrain', 'legal_map_inverted', "return grid.cells.map(isLegal);", "return grid.cells.map((c) => !isLegal(c));"),
 ('terrain', 'in_grid_edge_allowed', "i >= 0 && i < grid.w * grid.h; }", "i >= 0 && i <= grid.w * grid.h; }"),
 # ------------------------------------------------------------------ part 2: route.js
 ('route', 'unknown_option_allowed', "if (k !== 'finished' && k !== 'avoid') fail(label + ': unknown option ' + k);", ""),
 ('route', 'option_cell_outside_allowed', "for (const c of opts[k]) { if (!inGrid(grid, c)) fail(label + ': ' + k + ' lists cell ' + c + ' which is outside the grid'); out[k].add(c); }", "for (const c of opts[k]) { out[k].add(c); }"),
 ('route', 'option_not_a_list_allowed', "if (!Array.isArray(opts[k])) fail(label + ': ' + k + ' must be a list of cells');", ""),
 ('route', 'options_type_unchecked', "if (!opts || typeof opts !== 'object' || Array.isArray(opts)) fail(label + ': options must be an object');", ""),
 ('route', 'avoid_ignored_in_step', "if (o.avoid.has(i) || !T.isLegal(cell)) return null;", "if (!T.isLegal(cell)) return null;"),
 ('route', 'illegal_ignored_in_step', "if (o.avoid.has(i) || !T.isLegal(cell)) return null;", "if (o.avoid.has(i)) return null;"),
 ('route', 'finished_beats_legality', "if (o.avoid.has(i) || !T.isLegal(cell)) return null;", "if (o.finished.has(i)) return T.FINISHED_COST;\n    if (o.avoid.has(i) || !T.isLegal(cell)) return null;"),
 ('route', 'finished_beats_avoid', "if (o.avoid.has(i) || !T.isLegal(cell)) return null;", "if (!T.isLegal(cell)) return null;\n    if (o.finished.has(i)) return T.FINISHED_COST;\n    if (o.avoid.has(i)) return null;"),
 ('route', 'finished_cost_one', "o.finished.has(i) ? T.FINISHED_COST : T.baseCost(cell)", "o.finished.has(i) ? 1 : T.baseCost(cell)"),
 ('route', 'finished_ignored', "return o.finished.has(i) ? T.FINISHED_COST : T.baseCost(cell);", "return T.baseCost(cell);"),
 ('route', 'any_finished_discounts_all', "return o.finished.has(i) ? T.FINISHED_COST : T.baseCost(cell);", "return o.finished.size > 0 ? T.FINISHED_COST : T.baseCost(cell);"),
 ('route', 'base_cost_constant', "T.FINISHED_COST : T.baseCost(cell);", "T.FINISHED_COST : 4;"),
 ('route', 'step_cost_outside_unchecked', "if (!inGrid(grid, i)) fail('stepCost: cell ' + i + ' is outside the grid');", ""),
 ('route', 'cost_counts_start_cell', "if (k > 0) cost += stepOf(grid, cells[k], o);", "cost += stepOf(grid, cells[k], o);"),
 ('route', 'cost_skips_last_cell', "if (k > 0) cost += stepOf(grid, cells[k], o);", "if (k > 0 && k < cells.length - 1) cost += stepOf(grid, cells[k], o);"),
 ('route', 'cost_route_ignores_avoid', "if (o.avoid.has(cells[k])) return { ok: false, reason: 'cell ' + cells[k] + ' is not available' };", ""),
 ('route', 'cost_route_ignores_chain_faults', "if (!chain.ok) return { ok: false, reason: chain.reason };", ""),
 ('route', 'cost_route_vague_reason', "return { ok: false, reason: chain.reason };", "return { ok: false, reason: 'bad route' };"),
 ('route', 'plan_illegal_end_allowed', "if (!l.legal) return { ok: false, reason: name + ' cell ' + c + ' is ' + l.reason };", ""),
 ('route', 'plan_avoided_end_allowed', "if (o.avoid.has(c)) return { ok: false, reason: name + ' cell ' + c + ' is not available' };", ""),
 ('route', 'plan_no_route_reworded', "'no legal route from ' + from + ' to ' + to", "'no route'"),
 ('route', 'plan_start_outside_unchecked', "if (!inGrid(grid, from)) fail('planRoute: start cell ' + from + ' is outside the grid');", ""),
 ('route', 'plan_end_outside_unchecked', "if (!inGrid(grid, to)) fail('planRoute: end cell ' + to + ' is outside the grid');", ""),
 ('route', 'plan_tie_fewer_cells_lost', "if (c < dc[p] || (c === dc[p] && s < ds[p])) { dc[p] = c; ds[p] = s; }", "if (c < dc[p]) { dc[p] = c; ds[p] = s; }"),
 ('route', 'plan_wrong_step_priced', "const c = dc[u] + step[u], s = ds[u] + 1;", "const c = dc[u] + step[p], s = ds[u] + 1;"),
 ('route', 'plan_cells_not_counted', "const c = dc[u] + step[u], s = ds[u] + 1;", "const c = dc[u] + step[u], s = ds[u];"),
 ('route', 'plan_walks_largest_first', "for (const nb of adj[cur]) {", "for (const nb of adj[cur].slice().reverse()) {"),
 ('route', 'plan_walk_ignores_cell_count', "&& 1 + ds[nb] === ds[cur]", ""),
 ('route', 'plan_cost_off_by_one', "return { ok: true, cells, cost: dc[from] };", "return { ok: true, cells, cost: dc[from] + 1 };"),
 ('route', 'plan_cost_is_cell_count', "return { ok: true, cells, cost: dc[from] };", "return { ok: true, cells, cost: ds[from] };"),
 ('route', 'plan_forgets_start_cell', "const cells = [from];", "const cells = [];"),
 ('route', 'plan_picks_dearest_first', "if (u < 0 || dc[i] < dc[u] || (dc[i] === dc[u] && ds[i] < ds[u])) u = i;", "if (u < 0 || dc[i] > dc[u]) u = i;"),
 ('route', 'plan_avoid_only_at_ends', "for (let i = 0; i < n; i++) step.push(stepOf(grid, i, o));", "for (let i = 0; i < n; i++) step.push(T.isLegal(grid.cells[i]) ? (o.finished.has(i) ? T.FINISHED_COST : T.baseCost(grid.cells[i])) : null);"),
 ('route', 'avoid_read_as_finished', "out[k].add(c); }", "out.finished.add(c); }"),
 ('route', 'whole_numbers_unchecked', "const isInt = (n) => typeof n === 'number' && Number.isInteger(n);", "const isInt = (n) => typeof n === 'number';"),
 ('route', 'grid_edge_cell_allowed', "i >= 0 && i < grid.w * grid.h;\n", "i >= 0 && i <= grid.w * grid.h;\n"),
 ('route', 'cost_query_wrong_when_finished_start', "if (k > 0) cost += stepOf(grid, cells[k], o);", "if (k > 0) cost += (o.finished.has(cells[0]) ? 0 : 0) + stepOf(grid, cells[k], o) + (o.finished.has(cells[k]) && k === 1 ? 1 : 0);"),
 # ------------------------------------------------------------------ part 3: paths.js
 ('paths', 'witness_false_passes', "if (w[k] !== true) fail(", "if (w[k] === undefined) fail("),
 ('paths', 'witness_truthy_passes', "if (w[k] !== true) fail(", "if (!w[k]) fail("),
 ('paths', 'witness_gets_modified', "function need(w, keys, label) {", "function need(w, keys, label) { if (w) w.used = true;"),
 ('paths', 'cause_not_required', "function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }", "function needCause(c, label) {}"),
 ('paths', 'passes_minimum_one', "if (w.compactionPasses < PASSES_REQUIRED)", "if (w.compactionPasses < 1)"),
 ('paths', 'passes_no_maximum', "if (!isInt(w.compactionPasses) || w.compactionPasses > MAX_PASSES)", "if (!isInt(w.compactionPasses))"),
 ('paths', 'passes_may_be_fractional', "if (!isInt(w.compactionPasses) || w.compactionPasses > MAX_PASSES)", "if (typeof w.compactionPasses !== 'number' || w.compactionPasses > MAX_PASSES)"),
 ('paths', 'passes_may_be_missing', "if (!has(w, 'compactionPasses')) fail(label + ': witness compactionPasses is missing');", ""),
 ('paths', 'rubble_per_cell_50', "const RUBBLE_PER_CELL = 40;", "const RUBBLE_PER_CELL = 50;"),
 ('paths', 'segment_length_5', "const SEG_LEN = 4;", "const SEG_LEN = 5;"),
 ('paths', 'path_limit_13', "const MAX_PATH_CELLS = 12;", "const MAX_PATH_CELLS = 13;"),
 ('paths', 'path_limit_11', "const MAX_PATH_CELLS = 12;", "const MAX_PATH_CELLS = 11;"),
 ('paths', 'passes_required_2', "const PASSES_REQUIRED = 3;", "const PASSES_REQUIRED = 2;"),
 ('paths', 'max_passes_13', "const MAX_PASSES = 12;", "const MAX_PASSES = 13;"),
 ('paths', 'survey_without_witness', "need(a.witness, ['surveyorAtSite'], 'survey');", ""),
 ('paths', 'clear_without_tool', "need(a.witness, ['toolAtSegment', 'routeClear'], 'clear');", "need(a.witness, ['routeClear'], 'clear');"),
 ('paths', 'clear_without_route_clear', "need(a.witness, ['toolAtSegment', 'routeClear'], 'clear');", "need(a.witness, ['toolAtSegment'], 'clear');"),
 ('paths', 'reserve_without_witness', "need(a.witness, ['rubbleAtSite'], 'reserve');", ""),
 ('paths', 'spread_without_tool', "need(a.witness, ['toolAtSegment', 'routeClear'], 'spread');", "need(a.witness, ['routeClear'], 'spread');"),
 ('paths', 'spread_without_route_clear', "need(a.witness, ['toolAtSegment', 'routeClear'], 'spread');", "need(a.witness, ['toolAtSegment'], 'spread');"),
 ('paths', 'compact_without_tool', "need(a.witness, ['toolAtSegment'], 'compact');", ""),
 ('paths', 'open_without_witness', "need(a.witness, ['routeClear'], 'open');", ""),
 ('paths', 'rollback_without_witness', "need(a.witness, ['rubbleGatheredBack'], 'rollback');", ""),
 ('paths', 'blocked_not_reported', "if (s.state === 'blocked') fail(label + ': segment ' + s.id + ' is blocked and stays blocked');", ""),
 ('paths', 'any_state_allowed', "if (allowed.indexOf(s.state) >= 0) return;", "return;"),
 ('paths', 'already_done_not_reported', "if (STATES.indexOf(s.state) > STATES.indexOf(allowed[allowed.length - 1])) fail(", "if (false) fail("),
 ('paths', 'clear_twice_allowed', "gate(s, ['routed'], 'clear');", "gate(s, ['routed', 'cleared'], 'clear');"),
 ('paths', 'reserve_twice_allowed', "gate(s, ['cleared'], 'reserve');", "gate(s, ['cleared', 'reserved'], 'reserve');"),
 ('paths', 'spread_after_spread_allowed', "gate(s, ['reserved', 'spreading'], 'spread');", "gate(s, ['reserved', 'spreading', 'spread'], 'spread');"),
 ('paths', 'spread_needs_spreading_first', "gate(s, ['reserved', 'spreading'], 'spread');", "gate(s, ['reserved'], 'spread');"),
 ('paths', 'compact_while_spreading', "gate(s, ['spread'], 'compact');", "gate(s, ['spread', 'spreading'], 'compact');"),
 ('paths', 'open_before_compact', "gate(s, ['compacted'], 'open');", "gate(s, ['compacted', 'spread'], 'open');"),
 ('paths', 'rollback_not_from_routed', "gate(s, ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted'], 'rollback');", "gate(s, ['cleared', 'reserved', 'spreading', 'spread', 'compacted'], 'rollback');"),
 ('paths', 'rollback_not_from_compacted', "gate(s, ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted'], 'rollback');", "gate(s, ['routed', 'cleared', 'reserved', 'spreading', 'spread'], 'rollback');"),
 ('paths', 'rollback_of_open_allowed', ["if (s.state === 'open') fail('rollback: segment ' + s.id + ' is open and finished, it is not rolled back');", "gate(s, ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted'], 'rollback');"], ["", "gate(s, ['routed', 'cleared', 'reserved', 'spreading', 'spread', 'compacted', 'open'], 'rollback');"]),
 ('paths', 'survey_same_name_twice', "if (paths.has(a.path)) fail('survey: path ' + a.path + ' is already surveyed');", ""),
 ('paths', 'survey_any_name', "if (!isId(a.path)) fail('survey: a path needs a plain name');", ""),
 ('paths', 'survey_outside_grid', "if (!cellOk(c)) fail('survey: ' + name + ' cell ' + c + ' is outside the grid');", ""),
 ('paths', 'survey_on_owned_cell', "if (owner.has(c)) fail('survey: cell ' + c + ' already belongs to segment ' + owner.get(c));", ""),
 ('paths', 'survey_swaps_ends', "from: a.from, to: a.to, state: 'surveyed'", "from: a.to, to: a.from, state: 'surveyed'"),
 ('paths', 'route_twice_allowed', "if (p.state !== 'surveyed') fail('legalRoute: path ' + p.id + ' is already routed');", ""),
 ('paths', 'route_ignores_owned_cells', "const keep = new Set(owner.keys());", "const keep = new Set();"),
 ('paths', 'route_ignores_caller_avoid', "(a.avoid || []).forEach((c) => keep.add(c));", ""),
 ('paths', 'route_avoid_unchecked', "a.avoid.some((c) => !cellOk(c))", "false"),
 ('paths', 'route_avoid_not_list_ok', "(!Array.isArray(a.avoid) || ", "(false || "),
 ('paths', 'route_refusal_vague', "if (!r.ok) fail('legalRoute: ' + r.reason);", "if (!r.ok) fail('legalRoute: cannot do that');"),
 ('paths', 'route_no_length_limit', "if (r.cells.length > MAX_PATH_CELLS) fail(", "if (false) fail("),
 ('paths', 'segments_overlap', "r.cells.slice(k * SEG_LEN, (k + 1) * SEG_LEN)", "r.cells.slice(k * SEG_LEN, (k + 1) * SEG_LEN + 1)"),
 ('paths', 'segments_numbered_from_zero', "const id = p.id + '-' + (k + 1);", "const id = p.id + '-' + k;"),
 ('paths', 'segments_not_owned', "ids.forEach((id) => segs.get(id).cells.forEach((c) => owner.set(c.cell, id)));", ""),
 ('paths', 'path_forgets_segments', "p.state = 'routed'; p.segments = ids;", "p.state = 'routed'; p.segments = [];"),
 ('paths', 'clear_leaves_ground_natural', "s.state = 'cleared'; s.cells.forEach((c) => { c.work = 'cleared'; });", "s.state = 'cleared';"),
 ('paths', 'reserve_unsuitable_rubble', "if (!src.suitable) fail(", "if (false) fail("),
 ('paths', 'reserve_more_than_stock', "if (f.kg > src.stock) fail(", "if (false) fail("),
 ('paths', 'reserve_same_source_twice', "if (seen.has(f.source)) fail('reserve: source ' + f.source + ' is listed twice');", ""),
 ('paths', 'reserve_more_than_needed', "if (sum !== needOf(s)) fail(", "if (sum < needOf(s)) fail("),
 ('paths', 'reserve_less_than_needed', "if (sum !== needOf(s)) fail(", "if (sum > needOf(s)) fail("),
 ('paths', 'reserve_zero_or_negative', "if (!isPos(f.kg)) fail('reserve:", "if (!isInt(f.kg)) fail('reserve:"),
 ('paths', 'reserve_creates_rubble', "for (const f of a.from) sources.get(f.source).stock -= f.kg;", ""),
 ('paths', 'reserve_keeps_callers_list', "s.allot = a.from.map((f) => ({ source: f.source, kg: f.kg }));", "s.allot = a.from;"),
 ('paths', 'reserve_entry_shape_unchecked', "if (!sameKeys(f, ['source', 'kg'])) fail(", "if (!f) fail("),
 ('paths', 'reserve_half_applied_on_refusal', "sum += f.kg;\n      }", "sum += f.kg; src.stock -= f.kg;\n      }"),
 ('paths', 'spread_any_cell', "if (!c) fail('spread: cell ' + a.cell + ' is not in segment ' + s.id);", ""),
 ('paths', 'spread_same_cell_twice', "if (c.rubble > 0) fail('spread: cell ' + a.cell + ' already has its rubble');", ""),
 ('paths', 'spread_cell_shows_cleared', "c.rubble = RUBBLE_PER_CELL; c.work = 'spread';", "c.rubble = RUBBLE_PER_CELL; c.work = 'cleared';"),
 ('paths', 'spread_done_too_early', "s.state = s.cells.every((x) => x.rubble > 0) ? 'spread' : 'spreading';", "s.state = s.cells.some((x) => x.rubble > 0) ? 'spread' : 'spreading';"),
 ('paths', 'compact_leaves_work_state', "s.cells.forEach((c) => { c.work = 'compacted'; });", ""),
 ('paths', 'compact_records_wrong_passes', "s.passes = a.witness.compactionPasses; s.state = 'compacted';", "s.passes = PASSES_REQUIRED; s.state = 'compacted';"),
 ('paths', 'compact_eats_rubble', "s.cells.forEach((c) => { c.work = 'compacted'; });", "s.cells.forEach((c) => { c.work = 'compacted'; c.rubble -= 5; });"),
 ('paths', 'open_does_not_open', "s.state = 'open';", "s.state = 'compacted';"),
 ('paths', 'rollback_loses_rubble', "for (const r of s.allot) sources.get(r.source).stock += r.kg;", ""),
 ('paths', 'rollback_returns_extra', "sources.get(r.source).stock += r.kg;", "sources.get(r.source).stock += r.kg + 1;"),
 ('paths', 'rollback_leaves_rubble_on_cells', "s.cells.forEach((c) => { c.work = 'natural'; c.rubble = 0; });", "s.cells.forEach((c) => { c.work = 'natural'; });"),
 ('paths', 'rollback_forgets_cause', "s.state = 'blocked'; s.reason = a.cause;", "s.state = 'blocked'; s.reason = 'failed';"),
 ('paths', 'rollback_does_not_block', "s.state = 'blocked'; s.reason = a.cause;", "s.state = 'cleared'; s.reason = null;"),
 ('paths', 'rollback_reports_nothing_returned', "const returned = s.allot.map(cp);", "const returned = [];"),
 ('paths', 'compacted_counts_as_finished', "filter((s) => s.state === 'open')", "filter((s) => s.state === 'open' || s.state === 'compacted')"),
 ('paths', 'unblocked_counts_as_finished', "filter((s) => s.state === 'open')", "filter((s) => s.state !== 'blocked')"),
 ('paths', 'spread_counts_as_finished', "filter((s) => s.state === 'open')", "filter((s) => s.state === 'open' || s.state === 'spread')"),
 ('paths', 'finished_cells_unsorted', "const sortNum = (a) => a.slice().sort((x, y) => x - y);", "const sortNum = (a) => a.slice();"),
 ('paths', 'travel_route_ignores_finished', "R.planRoute(grid, from, to, { finished: finished() })", "R.planRoute(grid, from, to, {})"),
 ('paths', 'travel_cost_ignores_finished', "R.routeCost(grid, cells, { finished: finished() })", "R.routeCost(grid, cells, {})"),
 ('paths', 'cell_view_finished_early', "view.finished = s.state === 'open';", "view.finished = s.state === 'compacted' || s.state === 'open';"),
 ('paths', 'segment_view_shares_data', "const segCopy = (s) => cp(s);", "const segCopy = (s) => s;"),
 ('paths', 'path_view_shares_data', "path: (id) => (paths.has(id) ? cp(paths.get(id)) : null),", "path: (id) => (paths.has(id) ? paths.get(id) : null),"),
 ('paths', 'sources_view_shares_data', "sources: () => Array.from(sources.values()).map(cp),", "sources: () => Array.from(sources.values()),"),
 ('paths', 'log_view_shares_data', "log: () => logArr.map(cp),", "log: () => logArr,"),
 ('paths', 'snapshot_shares_data', "return cp({\n        version: 1,", "return ({\n        version: 1,"),
 ('paths', 'reserved_total_wrong', "reserved += a - g; onGround += g;", "reserved += a; onGround += g;"),
 ('paths', 'stock_total_uses_given', "stock += s.stock; });", "stock += s.kg; });"),
 ('paths', 'log_numbers_start_at_zero', "n: logArr.length + 1, type, cause }", "n: logArr.length, type, cause }"),
 ('paths', 'log_drops_cause', "{ n: logArr.length + 1, type, cause }", "{ n: logArr.length + 1, type }"),
 ('paths', 'create_log_numbered_wrong', "log: [{ n: 1, type: 'create'", "log: [{ n: 0, type: 'create'"),
 ('paths', 'restore_ignores_origin', "if (st.origin !== originSum) fail(", "if (false) fail("),
 ('paths', 'restore_ignores_source_balance', "if (v.kg !== v.stock + v.allotted) fail(", "if (false) fail("),
 ('paths', 'restore_ignores_broken_chain', "if (!chain.ok) fail('path ' + p.id + ' is not a legal chain: ' + chain.reason);", ""),
 ('paths', 'restore_allows_shared_cells', "seqCells.forEach((c) => { if (owner.has(c)) fail('cell ' + c + ' belongs to two segments'); owner.set(c, p.id); });", "seqCells.forEach((c) => { owner.set(c, p.id); });"),
 ('paths', 'restore_allows_long_path', "if (total > MAX_PATH_CELLS) fail(", "if (false) fail("),
 ('paths', 'restore_allows_short_middle_segment', "if (k < p.segments.length - 1 && s.cells.length !== SEG_LEN) fail(", "if (false) fail("),
 ('paths', 'restore_allows_big_segment', "if (!Array.isArray(s.cells) || s.cells.length < 1 || s.cells.length > SEG_LEN) fail(", "if (!Array.isArray(s.cells)) fail("),
 ('paths', 'restore_allows_wrong_ends', "if (seqCells[0] !== p.from || seqCells[seqCells.length - 1] !== p.to) fail(", "if (false) fail("),
 ('paths', 'restore_allows_wrong_segment_names', "if (!s || s.path !== p.id || s.index !== k + 1 || s.id !== p.id + '-' + (k + 1)) fail(", "if (!s) fail("),
 ('paths', 'restore_allows_wrong_reserved_amount', "} else if (st2 === 'reserved') { expectAll('cleared', 0); if (allotSum !== need2) fail(", "} else if (st2 === 'reserved') { expectAll('cleared', 0); if (false) fail("),
 ('paths', 'restore_allows_spreading_without_a_cell', "if (k < 1 || k >= cnt) fail(", "if (false) fail("),
 ('paths', 'restore_allows_wrong_spread_amount', "} else if (st2 === 'spread') { expectAll('spread', RUBBLE_PER_CELL); if (allotSum !== need2) fail(", "} else if (st2 === 'spread') { expectAll('spread', RUBBLE_PER_CELL); if (false) fail("),
 ('paths', 'restore_allows_wrong_open_amount', "} else { expectAll('compacted', RUBBLE_PER_CELL); if (allotSum !== need2) fail(", "} else { expectAll('compacted', RUBBLE_PER_CELL); if (false) fail("),
 ('paths', 'restore_allows_rubble_on_unreserved', "if (allotSum !== 0) fail('segment ' + s.id + ' is ' + st2 + ' but holds reserved rubble');", ""),
 ('paths', 'restore_allows_bad_pass_count', "if (!isInt(s.passes) || s.passes < PASSES_REQUIRED || s.passes > MAX_PASSES) fail(", "if (!isInt(s.passes)) fail("),
 ('paths', 'restore_allows_stray_passes', "else if (s.passes !== 0) fail(", "else if (false) fail("),
 ('paths', 'restore_allows_blocked_without_reason', "if (typeof s.reason !== 'string' || !s.reason.trim()) fail(", "if (false) fail("),
 ('paths', 'restore_allows_stray_reason', "} else if (s.reason !== null) fail(", "} else if (false) fail("),
 ('paths', 'restore_allows_wrong_work_state', "if (c.work !== work || c.rubble !== rub) fail(", "if (c.rubble !== rub) fail("),
 ('paths', 'restore_allows_wrong_cell_rubble', "if (c.work !== work || c.rubble !== rub) fail(", "if (c.work !== work) fail("),
 ('paths', 'restore_allows_double_allotment', "|| seenSrc.has(a.source) || !isPos(a.kg)) fail(", "|| !isPos(a.kg)) fail("),
 ('paths', 'restore_allows_zero_allotment', "|| seenSrc.has(a.source) || !isPos(a.kg)) fail(", "|| seenSrc.has(a.source)) fail("),
 ('paths', 'restore_allows_log_gap', "e.n !== i + 1 ||", ""),
 ('paths', 'restore_allows_unknown_log_type', "LOG_TYPES.indexOf(e.type) < 0 ||", ""),
 ('paths', 'restore_allows_blank_log_cause', "typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at '", "false) fail('bad log at '"),
 ('paths', 'restore_allows_unknown_path_state', "if (p.state !== 'surveyed' && p.state !== 'routed') fail(", "if (false) fail("),
 ('paths', 'restore_allows_surveyed_with_segments', "if (p.state === 'surveyed') { if (p.segments.length !== 0) fail(", "if (p.state === 'surveyed') { if (false) fail("),
 ('paths', 'restore_allows_orphan_segment', "if (!p || p.segments.indexOf(s.id) < 0) fail('segment ' + s.id + ' has no path');", "if (!p) fail('segment ' + s.id + ' has no path');"),
 ('paths', 'create_origin_wrong', "origin: sources.reduce((t, s) => t + s.kg, 0)", "origin: sources.reduce((t, s) => t + s.kg, 0) + 1"),
 ('paths', 'create_stock_starts_empty', "kg: s.kg, stock: s.kg };", "kg: s.kg, stock: 0 };"),
 ('paths', 'audit_checks_nothing', "function audit(ledger) { validate(cp(ledger.snapshot())); return true; }", "function audit(ledger) { return true; }"),
 ('paths', 'rubble_totals_wrong', "function rubbleTotals(ledger) { return ledger.rubble(); }", "function rubbleTotals(ledger) { return {}; }"),
]


def run(cwd, tests):
    for t in tests:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=cwd, capture_output=True, text=True, timeout=300)
        out = p.stdout + p.stderr
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''


def apply(src, old, new):
    olds = old if isinstance(old, list) else [old]
    news = new if isinstance(new, list) else [new]
    for o, n in zip(olds, news):
        if src.count(o) != 1:
            return None, o
        src = src.replace(o, n, 1)
    return src, None


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    # the good version must pass every test first
    t, code, fl, _ = run(HERE, ALL_TESTS)
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); sys.exit(2)
    print('good version: all tests pass')
    srcs = {k: open(os.path.join(HERE, v)).read() for k, v in FILES.items()}
    per = {k: [0, 0] for k in FILES}
    bad = []

    def one(item):
        part, name, old, new = item
        src, missing = apply(srcs[part], old, new)
        if src is None:
            return part, name, 'bad', 'BAD MUTATION TEXT (not exactly once): ' + str(missing)[:60]
        d = tempfile.mkdtemp(prefix='mut_')
        try:
            shutil.copytree(os.path.join(HERE, 'tests'), os.path.join(d, 'tests'))
            for f in FILES.values():
                shutil.copy(os.path.join(HERE, f), d)
            shutil.copy(os.path.join(HERE, 'package.json'), d)
            open(os.path.join(d, FILES[part]), 'w').write(src)
            try:
                t, code, fl, last = run(d, [OWN_TEST[part]])
            except subprocess.TimeoutExpired:
                return part, name, 'bad', 'SURVIVED (tests hung)'
            if code != 0 and fl:
                return part, name, 'ok', 'CAUGHT  ' + fl[:90]
            return part, name, 'bad', 'SURVIVED (exit=%s, no plain FAIL line) %s' % (code, last[:60])
        finally:
            shutil.rmtree(d, ignore_errors=True)

    items = [m for m in M if not only or m[0] == only]
    for part, name, status, msg in ThreadPoolExecutor(max_workers=max(1, os.cpu_count() or 1)).map(one, items):
        per[part][1] += 1
        if status == 'ok': per[part][0] += 1
        else: bad.append(name)
        print('%-8s %-40s %s' % (part, name, msg))
    tot = sum(v[0] for v in per.values()); n = sum(v[1] for v in per.values())
    for k, v in per.items():
        if v[1]: print('  %-8s caught %d of %d' % (k, v[0], v[1]))
    print('MUTANTS CAUGHT %d of %d' % (tot, n))
    if bad: print('NOT CAUGHT: ' + ', '.join(bad))
    sys.exit(0 if tot == n and not bad else 1)

main()
