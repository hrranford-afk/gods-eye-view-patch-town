#!/usr/bin/env python3
"""Mutant check for the wrack parts (story_haul.js, wrack_ledger.js, jetty_moment.js).
Copies the parts and tests to a temp dir, applies one deliberate break at a time, and demands a plain 'FAIL:' line.
The three locked tests (the ones in the test order) run first; the trace test only counts as a second line of defence.
Run: python3 mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
LOCKED = ['test_story_haul.js', 'test_wrack_ledger.js', 'test_jetty_moment.js']
TRACE = ['test_wrack_trace.js']
H, L, J = 'story_haul.js', 'wrack_ledger.js', 'jetty_moment.js'

M = [
 # ---------------- part 1: story_haul.js ----------------
 (1, 'default_total_54', H, "DEFAULT_TOTAL = 53,", "DEFAULT_TOTAL = 54,"),
 (1, 'min_total_lower', H, "MIN_TOTAL = 24,", "MIN_TOTAL = 20,"),
 (1, 'max_total_higher', H, "MAX_TOTAL = 2000;", "MAX_TOTAL = 3000;"),
 (1, 'shares_swapped', H, "{ boathouse: 24, pier_line: 14, barge: 15 }", "{ boathouse: 24, pier_line: 15, barge: 14 }"),
 (1, 'heavy_min_5', H, "HEAVY_MIN = 4;", "HEAVY_MIN = 5;"),
 (1, 'rope_units_4', H, "ROPE_UNITS = 3;", "ROPE_UNITS = 4;"),
 (1, 'jetty_needs_one_rope', H, "jetty: { planks: 4, rope: 2 }", "jetty: { planks: 4, rope: 1 }"),
 (1, 'hide_needs_two_planks', H, "hide: { planks: 3, rope: 1 }", "hide: { planks: 2, rope: 1 }"),
 (1, 'cistern_needs_one_metal', H, "cistern: { metal: 2, planks: 1 }", "cistern: { metal: 1, planks: 1 }"),
 (1, 'tin_is_not_metal', H, "tin: 'metal', net: 'net'", "tin: 'tin', net: 'net'"),
 (1, 'split_smallest_remainder_first', H, "rem.sort((a, b) => b.frac - a.frac);", "rem.sort((a, b) => a.frac - b.frac);"),
 (1, 'split_drops_a_remainder', H, "for (let k = 0; k < total - given; k++)", "for (let k = 0; k < total - given - 1; k++)"),
 (1, 'split_rounds_not_floors', H, "out[s] = Math.floor(num / whole);", "out[s] = Math.round(num / whole);"),
 (1, 'split_accepts_small_total', H, "!isInt(total) || total < MIN_TOTAL || total > MAX_TOTAL", "!isInt(total) || total > MAX_TOTAL"),
 (1, 'split_accepts_fraction', H, "if (!isInt(total) || total < MIN_TOTAL", "if (typeof total !== 'number' || total < MIN_TOTAL"),
 (1, 'pier_two_adrift', H, "(s === 'pier_line' ? 1 :", "(s === 'pier_line' ? 2 :"),
 (1, 'barge_quarter_adrift', H, "1 + Math.floor(n / 5)", "1 + Math.floor(n / 4)"),
 (1, 'boathouse_nothing_sunk', H, "const sunk = s === 'boathouse' ? 1 : 0;", "const sunk = s === 'boathouse' ? 0 : 0;"),
 (1, 'checksplit_total_unchecked', H, "if (b + a + k !== total) fail(", "if (false) fail("),
 (1, 'checksplit_source_sum_unchecked', H, "if (q.beach + q.adrift + q.sunk !== q.n) fail(", "if (false) fail("),
 (1, 'checksplit_negative_ok', H, "q.beach < 0 || q.adrift < 0 || q.sunk < 0", "false"),
 (1, 'checksplit_fraction_ok', H, "!isInt(q.n) || !isInt(q.beach) || !isInt(q.adrift) || !isInt(q.sunk) ||", ""),
 (1, 'boathouse_special_adrift', H, "d.push(mk('metal', { special: true, place: 'sunk',", "d.push(mk('metal', { special: true, place: 'adrift',"),
 (1, 'boathouse_no_clue', H, "mk('plank', { clue: true, weight: 3,", "mk('plank', { clue: false, weight: 3,"),
 (1, 'pier_lacks_third_rope', H, "d.push(mk('rope', { weight: 1 }));", "d.push(mk('net', { weight: 2 }));"),
 (1, 'pier_cycle_adds_rope', H, "['net', 'float', 'plank', 'net', 'float']", "['net', 'float', 'rope', 'net', 'float']"),
 (1, 'pier_cycle_no_plank', H, "['net', 'float', 'plank', 'net', 'float']", "['net', 'float', 'net', 'net', 'float']"),
 (1, 'boathouse_cycle_few_planks', H, "['plank', 'plank', 'tin', 'plank', 'tin', 'plank', 'metal']", "['tin', 'plank', 'tin', 'tin', 'metal', 'tin', 'metal']"),
 (1, 'barge_sheds_planks', H, "['float', 'shell', 'glass', 'shell', 'float']", "['float', 'shell', 'plank', 'shell', 'float']"),
 (1, 'barge_extra_adrift_off_by_one', H, "i < split.adrift - 1 ? 'adrift' : 'beach'", "i < split.adrift ? 'adrift' : 'beach'"),
 (1, 'nail_on_every_plank', H, "nailPattern: s === 'boathouse' && d.kind === 'plank' ? nail : null,", "nailPattern: d.kind === 'plank' ? nail : null,"),
 (1, 'nail_on_boathouse_tin', H, "nailPattern: s === 'boathouse' && d.kind === 'plank' ? nail : null,", "nailPattern: s === 'boathouse' ? nail : null,"),
 (1, 'nail_differs_per_plank', H, "d.kind === 'plank' ? nail : null,", "d.kind === 'plank' ? 'N' + (1 + Math.floor(rnd(seed, key + ':n') * 9)) : null,"),
 (1, 'nail_constant', H, "const nail = 'N' + (1 + Math.floor(rnd(seed, 'nail') * 9));", "const nail = 'N1';"),
 (1, 'plank_weight_up_to_six', H, "plank: [2, 5]", "plank: [2, 7]"),
 (1, 'float_weight_zero', H, "float: [1, 2]", "float: [0, 2]"),
 (1, 'adrift_weight_heavy', H, "glass: [2, 3]", "glass: [4, 5]"),
 (1, 'ids_collide_across_sources', H, "pier_line: 'pl', barge: 'bg'", "pier_line: 'bg', barge: 'bg'"),
 (1, 'id_ignores_seed', H, "const id = 'w' + seed + '-' + CODE[s]", "const id = 'w' + '-' + CODE[s]"),
 (1, 'x_outside_beach', H, "x: rnd(seed, key + ':x') * 60,", "x: rnd(seed, key + ':x') * 61,"),
 (1, 'z_outside_beach', H, "z: rnd(seed, key + ':z') * 20,", "z: rnd(seed, key + ':z') * 21,"),
 (1, 'seed_unchecked', H, "if (!isInt(seed)) fail('planHaul: seed must be a whole number');", ""),
 (1, 'default_total_dropped', H, "if (total === undefined) total = DEFAULT_TOTAL;", ""),
 (1, 'mark_with_digit', H, "'three scratched lines'", "'three scratched lines 3'"),
 (1, 'mark_with_lettering_word', H, "'a white stripe'", "'a stamped stripe'"),
 (1, 'clue_mark_shared_with_pool', H, "const MARKS = ['bare grey wood',", "const MARKS = ['faded blue paint', 'bare grey wood',"),
 (1, 'lettering_allows_digits', H, "const LETTERING = /[0-9]|", "const LETTERING = /"),
 (1, 'lettering_allows_empty', H, "typeof s === 'string' && s.length > 0 && !LETTERING.test(s)", "typeof s === 'string' && !LETTERING.test(s)"),
 (1, 'lettering_case_sensitive', H, ")\\b/i;\n\n  const fail", ")\\b/;\n\n  const fail"),
 (1, 'lettering_partial_words', H, "|reads|says|carved)\\b/i;\n\n  const fail", "|reads|says)\\b/i;\n\n  const fail"),
 (1, 'stock_keys_reordered', H, "STOCK_KEYS = ['planks', 'rope', 'glass', 'metal', 'net', 'float', 'shell']", "STOCK_KEYS = ['rope', 'planks', 'glass', 'metal', 'net', 'float', 'shell']"),
 (1, 'stock_counts_double', H, "c[STOCK[it.kind]] += 1;", "c[STOCK[it.kind]] += 2;"),
 (1, 'canbuild_strict', H, "(stock[k] || 0) >= need[k]", "(stock[k] || 0) > need[k]"),
 (1, 'canbuild_any_one', H, ".every((k) => (stock[k] || 0) >= need[k])", ".some((k) => (stock[k] || 0) >= need[k])"),
 (1, 'need_not_summed', H, "need[k] = (need[k] || 0) + RECIPES[n][k];", "need[k] = RECIPES[n][k];"),
 (1, 'canbuild_string_ignored', H, "if (typeof names === 'string') names = [names];", ""),
 (1, 'checkhaul_count_unchecked', H, "if (!Array.isArray(items) || items.length !== total) fail(", "if (!Array.isArray(items)) fail("),
 (1, 'checkhaul_duplicate_ok', H, "if (ids.has(it.id)) fail(", "if (false) fail("),
 (1, 'checkhaul_bad_id_ok', H, "if (!it || typeof it.id !== 'string' || !ID_RE.test(it.id)) fail('haul: bad id');", "if (!it) fail('haul: bad id');"),
 (1, 'checkhaul_kind_unchecked', H, "if (KINDS.indexOf(it.kind) < 0) fail(", "if (false) fail("),
 (1, 'checkhaul_source_unchecked', H, "if (SOURCES.indexOf(it.source) < 0) fail(", "if (false) fail("),
 (1, 'checkhaul_weight_unchecked', H, "if (!isInt(it.weight) || it.weight < 1 || it.weight > 5) fail(", "if (false) fail("),
 (1, 'checkhaul_mark_unchecked', H, "if (!noLettering(it.mark)) fail(", "if (false) fail("),
 (1, 'checkhaul_pattern_format_unchecked', H, "if (it.nailPattern !== null && !(typeof it.nailPattern === 'string' && PATTERN_RE.test(it.nailPattern))) fail(", "if (false) fail("),
 (1, 'checkhaul_heavy_adrift_ok', H, "if (it.place === 'adrift' && it.weight >= HEAVY_MIN) fail(", "if (false) fail("),
 (1, 'checkhaul_special_unchecked', H, "if (sp.length !== 1 || sp[0].place === 'beach') fail(", "if (false) fail("),
 (1, 'checkhaul_special_on_beach_ok', H, "if (sp.length !== 1 || sp[0].place === 'beach') fail(", "if (sp.length !== 1) fail("),
 (1, 'checkhaul_clue_unchecked', H, "if (cl.length !== 1 || cl[0].place !== 'beach') fail(", "if (false) fail("),
 (1, 'checkhaul_clue_afloat_ok', H, "if (cl.length !== 1 || cl[0].place !== 'beach') fail(", "if (cl.length !== 1) fail("),
 (1, 'checkhaul_stray_pattern_ok', H, "if (it.source !== 'boathouse' || it.kind !== 'plank') fail('haul: only boathouse planks carry a nail pattern');", ""),
 (1, 'checkhaul_stray_pattern_pier_ok', H, "if (it.source !== 'boathouse' || it.kind !== 'plank')", "if (it.kind !== 'plank')"),
 (1, 'checkhaul_missing_pattern_ok', H, "else if (it.source === 'boathouse' && it.kind === 'plank') fail(", "else if (false) fail("),
 (1, 'checkhaul_two_patterns_ok', H, "if (patterns.size !== 1) fail(", "if (patterns.size > 2) fail("),
 (1, 'checkhaul_rope_count_unchecked', H, "if (items.filter((i) => i.kind === 'rope').length !== ROPE_UNITS) fail(", "if (false) fail("),
 (1, 'checkhaul_rope_below_ok', H, "length !== ROPE_UNITS) fail(", "length > ROPE_UNITS) fail("),
 (1, 'checkhaul_rope_above_ok', H, "length !== ROPE_UNITS) fail(", "length < ROPE_UNITS) fail("),
 (1, 'checkhaul_cistern_jetty_unchecked', H, "if (!canBuild(ashore, ['cistern', 'jetty'])) fail(", "if (false) fail("),
 (1, 'checkhaul_rope_not_scarce', H, "if (canBuild(ashore, ['hide', 'jetty'])) fail(", "if (false) fail("),
 (1, 'checkhaul_planks_not_plentiful', H, "if (ashore.planks < RECIPES.cistern.planks + RECIPES.hide.planks + RECIPES.jetty.planks) fail(", "if (false) fail("),
 (1, 'checkhaul_planks_threshold_low', H, "if (ashore.planks < RECIPES.cistern.planks + RECIPES.hide.planks + RECIPES.jetty.planks) fail(", "if (ashore.planks < RECIPES.jetty.planks) fail("),
 # ---------------- part 2: wrack_ledger.js ----------------
 (2, 'places_reordered', L, "const PLACES = ['beach', 'adrift', 'sunk', 'pockets', 'used'];", "const PLACES = ['beach', 'adrift', 'pockets', 'sunk', 'used'];"),
 (2, 'version_three', L, "const VERSION = 2,", "const VERSION = 3,"),
 (2, 'heavy_min_five', L, "HEAVY_MIN = 4,", "HEAVY_MIN = 5,"),
 (2, 'beach_wider', L, "X_MAX = 60,", "X_MAX = 61,"),
 (2, 'beach_deeper', L, "Z_MAX = 20;", "Z_MAX = 21;"),
 (2, 'recovery_tool_exists_today', L, "Object.freeze([])", "Object.freeze(['grapple'])"),
 (2, 'default_ledger_knows_a_tool', L, "opts.recoveryTools.filter((t) => typeof t === 'string').slice() : [];", "opts.recoveryTools.filter((t) => typeof t === 'string').slice() : ['grapple'];"),
 (2, 'log_types_missing_sink', L, "'move', 'recover'];", "'move'];"),
 (2, 'recover_needs_no_fitted', L, "witness.fitted !== true || ", ""),
 (2, 'recover_any_tool_ok', L, "typeof witness.tool !== 'string' || tools.indexOf(witness.tool) < 0", "typeof witness.tool !== 'string'"),
 (2, 'recover_tool_not_checked_in_list', L, "|| tools.indexOf(witness.tool) < 0) fail('recover", ") fail('recover"),
 (2, 'recover_of_beach_piece', L, "need(id, ['sunk'], 'recover')", "need(id, ['sunk', 'beach', 'adrift'], 'recover')"),
 (2, 'recover_not_logged', L, "relocate(it, 'beach'); note('recover', id);", "relocate(it, 'beach');"),
 (2, 'recover_to_pockets', L, "relocate(it, 'beach'); note('recover', id);", "relocate(it, 'pockets'); note('recover', id);"),
 (2, 'recover_changes_before_refusal', L, "const it = need(id, ['sunk'], 'recover');\n", "const it = need(id, ['sunk'], 'recover'); relocate(it, 'beach');\n"),
 (2, 'item_extra_field_ok', L, "Object.keys(it).forEach((k) => { if (ITEM_KEYS.indexOf(k) < 0) fail(label + ': unknown field ' + k); });", ""),
 (2, 'id_with_spaces_ok', L, "const ID_RE = /^[A-Za-z0-9_-]+$/", "const ID_RE = /^.+$/"),
 (2, 'unknown_kind_ok', L, "if (KINDS.indexOf(it.kind) < 0) fail(label + ': unknown kind');", ""),
 (2, 'unknown_source_ok', L, "if (SOURCES.indexOf(it.source) < 0) fail(label + ': unknown source');", ""),
 (2, 'lettering_mark_ok', L, "|| LETTERING.test(it.mark)) fail(", ") fail("),
 (2, 'empty_mark_ok', L, "typeof it.mark !== 'string' || it.mark.length === 0 ||", "typeof it.mark !== 'string' ||"),
 (2, 'lettering_digits_ok', L, "const LETTERING = /[0-9]|", "const LETTERING = /"),
 (2, 'lettering_words_shortened', L, "|reads|says|carved)\\b/i;\n\n  const cp", "|reads|says)\\b/i;\n\n  const cp"),
 (2, 'nailpattern_unchecked', L, "if (it.nailPattern !== null && !(typeof it.nailPattern === 'string' && PATTERN_RE.test(it.nailPattern))) fail(label + ': bad nailPattern');", ""),
 (2, 'nailpattern_loose', L, "PATTERN_RE = /^N[0-9]+$/", "PATTERN_RE = /^[Nn][0-9]*$/"),
 (2, 'weight_zero_ok', L, "it.weight < 1 || it.weight > 5", "it.weight < 0 || it.weight > 5"),
 (2, 'weight_six_ok', L, "it.weight < 1 || it.weight > 5", "it.weight < 1 || it.weight > 6"),
 (2, 'weight_fraction_ok', L, "Math.floor(it.weight) !== it.weight || ", ""),
 (2, 'position_edge_inclusive', L, "x >= X_MAX ||", "x > X_MAX ||"),
 (2, 'position_negative_ok', L, "x < 0 || x >= X_MAX", "x >= X_MAX"),
 (2, 'position_z_edge_inclusive', L, "z >= Z_MAX) fail", "z > Z_MAX) fail"),
 (2, 'position_nan_ok', L, "function pos(x, z, label) {\n    if (!isNum(x) || x < 0", "function pos(x, z, label) {\n    if (typeof x !== 'number' || x < 0"),
 (2, 'special_flag_unchecked', L, "if (typeof it.special !== 'boolean' || typeof it.clue !== 'boolean') fail(label + ': special and clue must be true or false');", ""),
 (2, 'heavy_adrift_add_ok', L, "if (place === 'adrift' && it.weight >= HEAVY_MIN) fail(label + ': a heavy piece never goes adrift');", ""),
 (2, 'item_keys_reordered', L, "const ITEM_KEYS = ['id', 'kind', 'source', 'place',", "const ITEM_KEYS = ['id', 'kind', 'place', 'source',"),
 (2, 'add_may_start_in_pockets', L, "['beach', 'adrift', 'sunk'].indexOf(place) < 0", "['beach', 'adrift', 'sunk', 'pockets'].indexOf(place) < 0"),
 (2, 'add_ignores_place', L, "place = item.place; if", "if"),
 (2, 'add_duplicate_ok', L, "if (where(c.id)) fail('add: duplicate id ' + c.id);", ""),
 (2, 'add_not_logged', L, "z[place].set(c.id, c); note('add', c.id);", "z[place].set(c.id, c);"),
 (2, 'pickup_without_moving', L, "relocate(it, 'pockets'); note('pickUp', id); return cp(it);", "note('pickUp', id); return cp(it);"),
 (2, 'pickup_returns_live_item', L, "relocate(it, 'pockets'); note('pickUp', id); return cp(it);", "relocate(it, 'pockets'); note('pickUp', id); return it;"),
 (2, 'pickup_from_adrift', L, "need(id, ['beach'], 'pickUp')", "need(id, ['beach', 'adrift'], 'pickUp')"),
 (2, 'pickup_from_sunk', L, "need(id, ['beach'], 'pickUp')", "need(id, ['beach', 'sunk'], 'pickUp')"),
 (2, 'pickup_not_logged', L, "note('pickUp', id)", "note('move', id)"),
 (2, 'use_from_beach', L, "need(id, ['pockets'], 'use')", "need(id, ['pockets', 'beach'], 'use')"),
 (2, 'use_not_moving', L, "relocate(it, 'used'); note('use', id);", "note('use', id);"),
 (2, 'adrift_heavy_ok', L, "if (it.weight >= HEAVY_MIN) fail('setAdrift: ' + id + ' is too heavy to go adrift');", ""),
 (2, 'adrift_heavy_off_by_one', L, "if (it.weight >= HEAVY_MIN) fail('setAdrift", "if (it.weight > HEAVY_MIN) fail('setAdrift"),
 (2, 'adrift_moves_before_heavy_check', L, "const it = need(id, ['beach'], 'setAdrift');\n", "const it = need(id, ['beach'], 'setAdrift'); relocate(it, 'adrift');\n"),
 (2, 'adrift_from_sunk', L, "need(id, ['beach'], 'setAdrift')", "need(id, ['beach', 'sunk'], 'setAdrift')"),
 (2, 'adrift_event_named_wrong', L, "note('adrift', id)", "note('drift', id)"),
 (2, 'land_keeps_old_position', L, "relocate(it, 'beach'); it.x = x; it.z = zz; note('land', id);", "relocate(it, 'beach'); note('land', id);"),
 (2, 'land_only_x', L, "it.x = x; it.z = zz; note('land', id);", "it.x = x; note('land', id);"),
 (2, 'land_position_unchecked', L, "pos(x, zz, 'landAdrift'); relocate(it, 'beach');", "relocate(it, 'beach');"),
 (2, 'land_moves_before_position_check', L, "pos(x, zz, 'landAdrift'); relocate(it, 'beach');", "relocate(it, 'beach'); pos(x, zz, 'landAdrift');"),
 (2, 'land_from_beach', L, "need(id, ['adrift'], 'landAdrift')", "need(id, ['adrift', 'beach'], 'landAdrift')"),
 (2, 'land_from_sunk', L, "need(id, ['adrift'], 'landAdrift')", "need(id, ['adrift', 'sunk'], 'landAdrift')"),
 (2, 'land_event_named_wrong', L, "note('land', id)", "note('landed', id)"),
 (2, 'sink_only_from_beach', L, "need(id, ['beach', 'adrift'], 'sink')", "need(id, ['beach'], 'sink')"),
 (2, 'sink_only_from_adrift', L, "need(id, ['beach', 'adrift'], 'sink')", "need(id, ['adrift'], 'sink')"),
 (2, 'sink_from_pockets', L, "need(id, ['beach', 'adrift'], 'sink')", "need(id, ['beach', 'adrift', 'pockets'], 'sink')"),
 (2, 'sink_not_moving', L, "relocate(it, 'sunk'); note('sink', id);", "note('sink', id);"),
 (2, 'sink_not_logged', L, "relocate(it, 'sunk'); note('sink', id);", "relocate(it, 'sunk');"),
 (2, 'move_off_beach', L, "need(id, ['beach'], 'moveOnBeach')", "need(id, ['beach', 'adrift'], 'moveOnBeach')"),
 (2, 'move_position_unchecked', L, "pos(x, zz, 'moveOnBeach'); it.x = x; it.z = zz;", "it.x = x; it.z = zz;"),
 (2, 'move_sets_before_check', L, "pos(x, zz, 'moveOnBeach'); it.x = x; it.z = zz;", "it.x = x; it.z = zz; pos(x, zz, 'moveOnBeach');"),
 (2, 'move_ignores_z', L, "pos(x, zz, 'moveOnBeach'); it.x = x; it.z = zz;", "pos(x, zz, 'moveOnBeach'); it.x = x;"),
 (2, 'move_not_logged', L, "note('move', id)", "0"),
 (2, 'need_ignores_place', L, "if (from.indexOf(p) < 0) fail(", "if (false) fail("),
 (2, 'item_returns_live_piece', L, "return p ? cp(z[p].get(id)) : null;", "return p ? z[p].get(id) : null;"),
 (2, 'item_unknown_gives_object', L, "return p ? cp(z[p].get(id)) : null;", "return p ? cp(z[p].get(id)) : {};"),
 (2, 'where_unknown_undefined', L, "PLACES.find((p) => z[p].has(id)) || null;", "PLACES.find((p) => z[p].has(id));"),
 (2, 'lists_not_sorted', L, "Array.from(z[p].values()).sort(byId).map(cp)", "Array.from(z[p].values()).map(cp)"),
 (2, 'lists_sorted_backwards', L, "(a.id < b.id ? -1 : a.id > b.id ? 1 : 0)", "(a.id < b.id ? 1 : a.id > b.id ? -1 : 0)"),
 (2, 'lists_sorted_by_locale', L, "(a.id < b.id ? -1 : a.id > b.id ? 1 : 0)", "a.id.toLowerCase() < b.id.toLowerCase() ? -1 : a.id.toLowerCase() > b.id.toLowerCase() ? 1 : 0"),
 (2, 'counts_no_total', L, "c.total = t; return c;", "return c;"),
 (2, 'counts_total_misses_used', L, "PLACES.forEach((p) => { c[p] = z[p].size; t += z[p].size; });", "PLACES.forEach((p) => { c[p] = z[p].size; if (p !== 'used') t += z[p].size; });"),
 (2, 'meta_getter_alias', L, "getMeta: () => cp(meta),", "getMeta: () => meta,"),
 (2, 'meta_setter_alias', L, "meta = cp(m); },", "meta = m; },"),
 (2, 'meta_setter_accepts_anything', L, "if (!isObj(m)) fail('setMeta: meta must be an object'); ", ""),
 (2, 'snapshot_meta_alias', L, "s.meta = cp(meta);", "s.meta = meta;"),
 (2, 'snapshot_log_alias', L, "s.log = logArr.map(cp); return s;", "s.log = logArr; return s;"),
 (2, 'snapshot_no_version', L, "const s = { version: VERSION };", "const s = {};"),
 (2, 'snapshot_drops_log', L, "s.log = logArr.map(cp); return s;", "s.log = []; return s;"),
 (2, 'snapshot_drops_meta', L, "s.meta = cp(meta);", "s.meta = {};"),
 (2, 'log_returns_live_list', L, "log: () => logArr.map(cp),", "log: () => logArr,"),
 (2, 'log_numbers_from_zero', L, "n: logArr.length + 1, type", "n: logArr.length, type"),
 (2, 'restore_wrong_version_ok', L, "snap.version !== VERSION", "false"),
 (2, 'restore_unknown_key_ok', L, "Object.keys(snap).forEach((k) => { if (SNAP_KEYS.indexOf(k) < 0) fail('restore: unknown place or field ' + k); });", ""),
 (2, 'restore_item_place_unchecked', L, "if (!isObj(it) || it.place !== p) fail(", "if (!isObj(it)) fail("),
 (2, 'restore_duplicate_id_ok', L, "if (seen.has(c.id)) fail('restore: duplicate id ' + c.id);", ""),
 (2, 'restore_meta_unchecked', L, "if (!isObj(state.meta)) fail('restore: meta must be an object');", ""),
 (2, 'restore_log_gap_ok', L, "e.n !== i + 1 || ", ""),
 (2, 'restore_log_from_zero_ok', L, "e.n !== i + 1", "e.n !== i"),
 (2, 'restore_log_type_unchecked', L, "LOG_TYPES.indexOf(e.type) < 0 ||", ""),
 (2, 'restore_log_add_twice_ok', L, "if (added.has(e.id)) fail('restore: item ' + e.id + ' added twice');", ""),
 (2, 'restore_log_unknown_item_ok', L, "else if (!added.has(e.id)) fail('restore: log event '", "else if (false) fail('restore: log event '"),
 (2, 'restore_log_item_mismatch_ok', L, "if (added.size !== seen.size) fail('restore: the log and the items do not match');", ""),
 (2, 'restore_item_without_add_ok', L, "seen.forEach((id) => { if (!added.has(id)) fail('restore: item ' + id + ' has no add event'); });", ""),
 (2, 'restore_resets_log', L, "const logArr = state.log.map(cp);", "const logArr = [];"),
 (2, 'restore_clears_meta', L, "let meta = cp(state.meta);", "let meta = {};"),
 (2, 'restore_heavy_adrift_ok', L, "if (place === 'adrift' && it.weight >= HEAVY_MIN)", "if (place === 'adrift' && false)"),
 # ---------------- part 3: jetty_moment.js ----------------
 (3, 'socket_unknown_build_ok', J, "|| H.RECIPES[socket.build] === undefined) fail(", ") fail("),
 (3, 'socket_pattern_unchecked', J, "if (socket.nailPattern !== null && !(typeof socket.nailPattern === 'string' && H.PATTERN_RE.test(socket.nailPattern))) fail('onInstall: socket nailPattern must be null or a pattern id');", ""),
 (3, 'socket_pattern_undefined_ok', J, "if (socket.nailPattern !== null && !(", "if (socket.nailPattern !== null && socket.nailPattern !== undefined && !("),
 (3, 'unknown_item_unchecked', J, "if (!it) fail('onInstall: unknown item ' + itemId);", "if (!it) return null;"),
 (3, 'unused_piece_accepted', J, "if (it.place !== 'used') fail(", "if (false) fail("),
 (3, 'pocket_piece_accepted', J, "if (it.place !== 'used') fail(", "if (it.place !== 'used' && it.place !== 'pockets') fail("),
 (3, 'other_build_fires', J, "if (socket.build !== 'jetty') return null;", ""),
 (3, 'only_cistern_blocked', J, "if (socket.build !== 'jetty') return null;", "if (socket.build === 'cistern') return null;"),
 (3, 'fires_every_time', J, "if (done.indexOf(H.JETTY_EVENT) >= 0) return null;", ""),
 (3, 'kind_unchecked', J, "if (it.kind !== 'plank' || ", "if ("),
 (3, 'source_unchecked', J, "it.source !== 'boathouse' || ", ""),
 (3, 'source_pier_accepted', J, "it.source !== 'boathouse' ||", "it.source === 'barge' ||"),
 (3, 'unpatterned_piece_fires', J, "it.nailPattern === null || ", ""),
 (3, 'pattern_mismatch_fires', J, "|| it.nailPattern !== socket.nailPattern) return null;", ") return null;"),
 (3, 'pattern_prefix_match', J, "it.nailPattern !== socket.nailPattern", "it.nailPattern.charAt(1) !== socket.nailPattern.charAt(1)"),
 (3, 'event_not_remembered', J, "ledger.setMeta(meta);\n    return H.JETTY_EVENT;", "return H.JETTY_EVENT;"),
 (3, 'meta_story_keys_dropped', J, "Object.assign({}, meta.story, {", "Object.assign({}, {"),
 (3, 'other_meta_dropped', J, "ledger.setMeta(meta);\n    return H.JETTY_EVENT;", "ledger.setMeta({ story: meta.story });\n    return H.JETTY_EVENT;"),
 (3, 'story_record_no_item', J, "jettyBones: { item: itemId, pattern: socket.nailPattern }", "jettyBones: { pattern: socket.nailPattern }"),
 (3, 'story_record_no_pattern', J, "jettyBones: { item: itemId, pattern: socket.nailPattern }", "jettyBones: { item: itemId }"),
 (3, 'wrong_event_id', J, "const api = { onInstall, hasFired, canRepair, EVENT_ID: H.JETTY_EVENT };", "const api = { onInstall, hasFired, canRepair, EVENT_ID: 'a1_jetty' };"),
 (3, 'event_returned_is_wrong', J, "ledger.setMeta(meta);\n    return H.JETTY_EVENT;", "ledger.setMeta(meta);\n    return true;"),
 (3, 'fired_forgets_list', J, "return story.fired.slice();", "return [];"),
 (3, 'fired_damage_unchecked', J, "if (!isObj(story) || !Array.isArray(story.fired) || story.fired.some((e) => typeof e !== 'string')) fail('meta.story is damaged');", ""),
 (3, 'fired_entries_unchecked', J, " || story.fired.some((e) => typeof e !== 'string')", ""),
 (3, 'hasfired_off_by_one', J, "return fired(ledger).indexOf(H.JETTY_EVENT) >= 0;", "return fired(ledger).indexOf(H.JETTY_EVENT) > 0;"),
 (3, 'canrepair_wrong_place', J, "H.stockOf(ledger.pockets())", "H.stockOf(ledger.used())"),
 (3, 'canrepair_wrong_build', J, "H.canBuild(H.stockOf(ledger.pockets()), 'jetty')", "H.canBuild(H.stockOf(ledger.pockets()), 'hide')"),
]

def run(cwd, tests):
    for t in tests:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=cwd, capture_output=True, text=True)
        out = p.stdout + p.stderr
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''

def main():
    srcs = {f: open(os.path.join(HERE, f)).read() for f in (H, L, J)}
    t, code, fl, _ = run(HERE, LOCKED + TRACE)
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); sys.exit(2)
    print('good version: all tests pass')
    caught = 0; locked_caught = {1: 0, 2: 0, 3: 0}; total = {1: 0, 2: 0, 3: 0}; bad = []
    for part, name, f, old, new in M:
        total[part] += 1
        src = srcs[f]
        if src.count(old) != 1:
            print('%-38s BAD MUTATION TEXT (found %d times)' % (name, src.count(old))); bad.append(name); continue
        d = tempfile.mkdtemp(prefix='mutw_')
        try:
            shutil.copytree(os.path.join(HERE, 'tests'), os.path.join(d, 'tests'))
            shutil.copy(os.path.join(HERE, 'package.json'), d)
            for g, s in srcs.items():
                open(os.path.join(d, g), 'w').write(src.replace(old, new, 1) if g == f else s)
            t, code, fl, last = run(d, LOCKED)
            if code != 0 and fl:
                caught += 1; locked_caught[part] += 1; print('%-38s CAUGHT  %s' % (name, fl[:90]))
                continue
            t2, code2, fl2, last2 = run(d, TRACE)
            if code2 != 0 and fl2:
                caught += 1; print('%-38s CAUGHT BY TRACE ONLY  %s' % (name, fl2[:70]))
            else:
                bad.append(name); print('%-38s SURVIVED (exit=%s, no plain FAIL line) %s' % (name, code, last[:60]))
        finally:
            shutil.rmtree(d, ignore_errors=True)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(M)))
    print('by the three locked tests alone: part 1 %d of %d, part 2 %d of %d, part 3 %d of %d' % (locked_caught[1], total[1], locked_caught[2], total[2], locked_caught[3], total[3]))
    sys.exit(0 if caught == len(M) and not bad else 1)

main()
