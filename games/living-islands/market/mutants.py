#!/usr/bin/env python3
"""Mutant check for market.js. Copies market.js and the locked tests to a temp dir, applies one deliberate break at a time,
and demands a plain 'FAIL:' line from the locked tests. Every mutant must be caught. Run: python3 mutants.py
(tests/balance.js reads the game's gift_day.js, so it is not part of this run; it has its own PASS:/FAIL: rules.)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = ['test_market.js', 'test_market_trace.js', 'test_market_cmd.js']

# (name, old text (must occur exactly once), new text)
M = [
 # --- witnesses: a physical fact must be present, exactly true, and known
 ('witness_false_passes', "if (w[k] !== true) fail(", "if (w[k] === undefined) fail("),
 ('witness_truthy_passes', "if (w[k] !== true) fail(", "if (!w[k]) fail("),
 ('witness_unknown_key_ok', "for (const k of Object.keys(w)) if (keys.indexOf(k) < 0) fail(label + ': witness \"' + k + '\" is not known here');", ""),
 ('witness_gets_modified', "function need(w, keys, label) {", "function need(w, keys, label) { if (w && typeof w === 'object') w.used = true;"),
 ('witness_not_an_object_ok', "if (!w || typeof w !== 'object' || Array.isArray(w)) fail(", "if (false) fail("),
 ('receive_witness_weak', "['shoreCleared', 'unitsOnDock'], 'receive'", "['shoreCleared'], 'receive'"),
 ('receive_witness_none', "need(a.witness, ['shoreCleared', 'unitsOnDock'], 'receive');", ""),
 ('sort_witness_weak', "['robotHoldsUnit', 'sortingSpaceClear'], 'sort'", "['robotHoldsUnit'], 'sort'"),
 ('sort_witness_none', "need(a.witness, ['robotHoldsUnit', 'sortingSpaceClear'], 'sort');", ""),
 ('clean_witness_no_water', "['robotHoldsUnit', 'washWaterRunning', 'gradeRead'], 'clean'", "['robotHoldsUnit', 'gradeRead'], 'clean'"),
 ('clean_witness_no_grade_read', "['robotHoldsUnit', 'washWaterRunning', 'gradeRead'], 'clean'", "['robotHoldsUnit', 'washWaterRunning'], 'clean'"),
 ('refine_witness_no_rack', "['robotAtRack', 'rackStationary', 'rackLoadEmpty'], 'refine'", "['rackStationary', 'rackLoadEmpty'], 'refine'"),
 ('refine_witness_no_stationary', "['robotAtRack', 'rackStationary', 'rackLoadEmpty'], 'refine'", "['robotAtRack', 'rackLoadEmpty'], 'refine'"),
 ('refine_witness_no_empty', "['robotAtRack', 'rackStationary', 'rackLoadEmpty'], 'refine'", "['robotAtRack', 'rackStationary'], 'refine'"),
 ('build_witness_weak', "['placedInBuild', 'buildSiteClear'], 'useInBuild'", "['placedInBuild'], 'useInBuild'"),
 ('arrive_witness_skipped', "if (!storm) need(a.witness, ['boatAtDock'], 'arrive');", ""),
 ('load_witness_none', "need(a.witness, ['loadedOntoBoat'], 'load');", ""),
 ('load_witness_wrong_key', "need(a.witness, ['loadedOntoBoat'], 'load');", "need(a.witness, ['boatDeparted'], 'load');"),
 ('depart_witness_none', "need(a.witness, ['boatDeparted'], 'depart');", ""),
 ('depart_witness_wrong_key', "need(a.witness, ['boatDeparted'], 'depart');", "need(a.witness, ['loadedOntoBoat'], 'depart');"),
 ('abort_witness_none', "need(a.witness, ['unloadedFromBoat'], 'abort');", ""),
 # --- calls: cause, op, replay
 ('cause_not_required', "function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(", "function needCause(c, label) { if (typeof c !== 'string') fail("),
 ('cause_never_required', "function needCause(c, label) { if (typeof c !== 'string' || !c.trim()) fail(label + ': a named cause is required'); }", "function needCause(c, label) { }"),
 ('args_missing_ok', "const args = (a, label) => { if (!a || typeof a !== 'object') fail(label + ': arguments missing'); needCause(a.cause, label); return a; };", "const args = (a, label) => { needCause(a.cause, label); return a; };"),
 ('op_id_unchecked', "if (!isId(spec.op)) fail(label + ': an op id", "if (false) fail(label + ': an op id"),
 ('replay_ignores_arguments', "if (e.fp !== fp) fail(label + ': op '", "if (false) fail(label + ': op '"),
 ('replay_runs_again', "return Object.assign(cp(e.result), { replayed: true });", "break;"),
 ('replay_not_marked', "return Object.assign(cp(e.result), { replayed: true });", "return cp(e.result);"),
 ('change_made_in_place', "const draft = cp(S);\n      const out = mutate(draft)", "const draft = S;\n      const out = mutate(draft)"),
 ('audit_before_commit_skipped', "try { validate(Object.assign({}, draft, { log: logArr.concat([entry]) })); } catch (e) { fail(label + ': refused, it would break the books: ' + e.message); }", ""),
 ('log_number_off_by_one', "n: logArr.length + 1, type: spec.type", "n: logArr.length, type: spec.type"),
 ('log_loses_args', "cause: spec.cause, args: cp(spec.args), result });", "cause: spec.cause, args: {}, result });"),
 ('log_loses_cause', "fp, cause: spec.cause, args:", "fp, cause: 'x', args:"),
 # --- receive
 ('receive_duplicate_id_ok', "if (has(d.units, x.id) || ids.indexOf(x.id) >= 0) fail('receive: unit '", "if (false) fail('receive: unit '"),
 ('receive_unknown_kind_ok', "if (STOCK_KINDS.indexOf(x.kind) < 0) fail('receive: unit '", "if (false) fail('receive: unit '"),
 ('receive_weight_unchecked', "if (!isInt(x.kg) || x.kg < 1 || x.kg > MAX_KG) fail(", "if (!isInt(x.kg)) fail("),
 ('receive_weight_may_be_zero', "if (!isInt(x.kg) || x.kg < 1 || x.kg > MAX_KG) fail(", "if (!isInt(x.kg) || x.kg < 0 || x.kg > MAX_KG) fail("),
 ('receive_empty_ok', "if (!Array.isArray(a.units) || a.units.length < 1 || a.units.length > MAX_UNITS_PER_CALL) fail('receive:", "if (!Array.isArray(a.units) || a.units.length > MAX_UNITS_PER_CALL) fail('receive:"),
 ('receive_starts_sorted', "level: 0, grade: 'raw', kg: x.kg, status: 'stock', sale: null, src: 'dock' };\n          }", "level: 1, grade: 'sorted', kg: x.kg, status: 'stock', sale: null, src: 'dock' };\n          }"),
 ('receive_intake_not_counted', "d.counts.intake += ids.length;", ""),
 # --- the ladder costs time and energy
 ('sort_is_free', "addWork(d, WORK.sort);", ""),
 ('clean_is_free', "addWork(d, WORK.clean);", ""),
 ('refine_is_free', "addWork(d, cost);", ""),
 ('sort_twice_ok', "if (u.level !== 0) fail('sort: unit '", "if (false) fail('sort: unit '"),
 ('clean_skips_sorting', "if (u.level !== 1) fail('clean: unit '", "if (false) fail('clean: unit '"),
 ('clean_unknown_grade_ok', "if (['good', 'poor', 'scrap'].indexOf(a.grade) < 0) fail('clean: grade must", "if (false) fail('clean: grade must"),
 ('scrap_stays_stock', "if (a.grade === 'scrap') { u.status = 'waste'; u.grade = 'scrap'; } else {", "if (a.grade === 'scrap') { u.grade = 'scrap'; } else {"),
 ('scrap_becomes_good', "if (a.grade === 'scrap') { u.status = 'waste'; u.grade = 'scrap'; } else { u.level = 2; u.grade = a.grade; }", "{ u.level = 2; u.grade = a.grade === 'scrap' ? 'good' : a.grade; }"),
 ('clean_ignores_grade', "else { u.level = 2; u.grade = a.grade; }", "else { u.level = 2; u.grade = 'good'; }"),
 ('sort_cost_hidden_from_log', "return { result: { unit: u.id, level: 1, cost: cp(WORK.sort) }, record: { unit: u.id, cost: cp(WORK.sort) } };", "return { result: { unit: u.id, level: 1, cost: cp(WORK.sort) }, record: { unit: u.id } };"),
 ('workwork_cost_energy_dropped', "d.work.minutes += c.minutes; d.work.energy += c.energy;", "d.work.minutes += c.minutes;"),
 ('workwork_cost_minutes_dropped', "d.work.minutes += c.minutes; d.work.energy += c.energy;", "d.work.energy += c.energy;"),
 # --- refining
 ('refine_any_count', "if (inputs.length !== r.inputs) fail('refine: '", "if (false) fail('refine: '"),
 ('refine_poor_ok', "if (u.level !== 2 || u.grade !== 'good') fail('refine: unit '", "if (u.level !== 2) fail('refine: unit '"),
 ('refine_unsorted_ok', "if (u.level !== 2 || u.grade !== 'good') fail('refine: unit '", "if (u.grade === 'poor') fail('refine: unit '"),
 ('refine_wrong_kind_ok', "if (u.kind !== r.from) fail('refine: '", "if (false) fail('refine: '"),
 ('refine_unknown_recipe_ok', "if (!r) fail('refine: there is no recipe for '", "if (false) fail('refine: there is no recipe for '"),
 ('refine_inputs_kept', "for (const id of inputs) d.units[id].status = 'consumed';", ""),
 ('refine_waste_hidden', "if (!Array.isArray(a.waste) || a.waste.length !== r.waste || !a.waste.every(isId)) fail(", "if (false) fail("),
 ('refine_two_parts_from_two', "if (!Array.isArray(a.out) || a.out.length !== r.outputs || !a.out.every(isId)) fail(", "if (!Array.isArray(a.out) || !a.out.every(isId)) fail("),
 ('refine_new_id_may_exist', "for (const id of fresh) if (has(d.units, id)) fail('refine: id '", "for (const id of []) if (has(d.units, id)) fail('refine: id '"),
 ('refine_ids_may_clash', "if (new Set(fresh).size !== fresh.length) fail(", "if (false) fail("),
 ('refine_part_keeps_all_weight', "kg: kg - wkg, status: 'stock'", "kg: kg, status: 'stock'"),
 ('refine_part_wrong_level', "level: 3, grade: 'part', kg:", "level: 2, grade: 'good', kg:"),
 ('refine_part_wrong_kind', "{ id, kind: a.part, level: 3,", "{ id, kind: r.from, level: 3,"),
 ('refine_waste_not_waste', "kg: wkg, status: 'waste', sale: null, src: 'refine' };", "kg: wkg, status: 'stock', sale: null, src: 'refine' };"),
 ('refine_made_not_counted', "d.counts.made += a.out.length; d.counts.offcuts += a.waste.length;", "d.counts.offcuts += a.waste.length;"),
 ('refine_cost_minutes_zero', "const cost = { minutes: r.minutes, energy: r.energy };", "const cost = { minutes: 0, energy: r.energy };"),
 ('refine_cost_energy_zero', "const cost = { minutes: r.minutes, energy: r.energy };", "const cost = { minutes: r.minutes, energy: 0 };"),
 ('recipe_timber_faster', "sawn_timber: { from: 'planks', inputs: 2, outputs: 1, waste: 1, minutes: 30, energy: 3 }", "sawn_timber: { from: 'planks', inputs: 2, outputs: 1, waste: 1, minutes: 10, energy: 3 }"),
 ('recipe_timber_cheaper', "sawn_timber: { from: 'planks', inputs: 2, outputs: 1, waste: 1, minutes: 30, energy: 3 }", "sawn_timber: { from: 'planks', inputs: 2, outputs: 1, waste: 1, minutes: 30, energy: 1 }"),
 ('recipe_timber_no_waste', "sawn_timber: { from: 'planks', inputs: 2, outputs: 1, waste: 1,", "sawn_timber: { from: 'planks', inputs: 2, outputs: 1, waste: 0,"),
 ('recipe_timber_two_out', "sawn_timber: { from: 'planks', inputs: 2, outputs: 1, waste: 1,", "sawn_timber: { from: 'planks', inputs: 2, outputs: 2, waste: 1,"),
 ('recipe_tin_slower', "tin_sheet: { from: 'metal', inputs: 2, outputs: 1, waste: 1, minutes: 20, energy: 2 }", "tin_sheet: { from: 'metal', inputs: 2, outputs: 1, waste: 1, minutes: 25, energy: 2 }"),
 ('recipe_tin_from_glass', "tin_sheet: { from: 'metal',", "tin_sheet: { from: 'glass',"),
 ('recipe_pane_free', "glass_pane: { from: 'glass', inputs: 2, outputs: 1, waste: 1, minutes: 25, energy: 3 }", "glass_pane: { from: 'glass', inputs: 2, outputs: 1, waste: 1, minutes: 25, energy: 0 }"),
 ('recipe_rope_instant', "coiled_rope: { from: 'rope', inputs: 2, outputs: 1, waste: 1, minutes: 15, energy: 1 }", "coiled_rope: { from: 'rope', inputs: 2, outputs: 1, waste: 1, minutes: 0, energy: 1 }"),
 # --- building uses stock up for good
 ('build_unit_not_used', "for (const id of ids) d.units[id].status = 'built';", ""),
 ('build_unit_becomes_consumed', "for (const id of ids) d.units[id].status = 'built';", "for (const id of ids) d.units[id].status = 'consumed';"),
 ('build_takes_unit_in_sale', "for (const id of ids) getUnit(d, id, 'useInBuild', 'stock');", "for (const id of ids) getUnit(d, id, 'useInBuild');"),
 ('build_id_unchecked', "if (!isId(a.build)) fail('useInBuild: the build needs a plain id');", ""),
 ('built_thing_is_sellable', "for (const id of ids) { getUnit(d, id, 'offer', 'stock');", "for (const id of ids) { getUnit(d, id, 'offer');"),
 # --- prices
 ('price_raw_ignores_weight', "if (u.level === 0) return Math.min(u.kg * PRICE.perKgRaw, PRICE.sorted[u.kind] - 1);", "if (u.level === 0) return PRICE.perKgRaw * 4;"),
 ('price_raw_uncapped', "if (u.level === 0) return Math.min(u.kg * PRICE.perKgRaw, PRICE.sorted[u.kind] - 1);", "if (u.level === 0) return u.kg * PRICE.perKgRaw;"),
 ('price_raw_cap_equal', "PRICE.sorted[u.kind] - 1);", "PRICE.sorted[u.kind]);"),
 ('price_sorted_by_weight', "if (u.level === 1) return PRICE.sorted[u.kind];", "if (u.level === 1) return PRICE.sorted[u.kind] * u.kg;"),
 ('price_good_poor_swapped', "(u.grade === 'good' ? PRICE.goodPct : PRICE.poorPct)", "(u.grade === 'good' ? PRICE.poorPct : PRICE.goodPct)"),
 ('price_part_ignores_kind', "if (u.level === 3) return PRICE.part[u.kind];", "if (u.level === 3) return PRICE.part.sawn_timber;"),
 ('price_waste_paid', "if (u.status === 'waste' || u.grade === 'scrap' || u.grade === 'offcut') return 0;", ""),
 ('price_scrap_grade_paid', "if (u.status === 'waste' || u.grade === 'scrap' || u.grade === 'offcut') return 0;", "if (u.status === 'waste' && u.grade === 'offcut') return 0;"),
 ('table_good_pct_flat', "goodPct: 220, poorPct: 150", "goodPct: 100, poorPct: 100"),
 ('table_poor_beats_good', "goodPct: 220, poorPct: 150", "goodPct: 150, poorPct: 220"),
 ('table_part_cheap', "tin_sheet: 280", "tin_sheet: 20"),
 ('table_raw_pays_too_much', "perKgRaw: 1,", "perKgRaw: 10,"),
 ('table_sorted_low', "sorted: { planks: 12,", "sorted: { planks: 2,"),
 ('work_sort_free_minutes', "sort: { minutes: 1, energy: 1 }", "sort: { minutes: 0, energy: 1 }"),
 ('work_sort_free_energy', "sort: { minutes: 1, energy: 1 }", "sort: { minutes: 1, energy: 0 }"),
 ('work_clean_free_minutes', "clean: { minutes: 1, energy: 1 }", "clean: { minutes: 0, energy: 1 }"),
 ('work_clean_free_energy', "clean: { minutes: 1, energy: 1 }", "clean: { minutes: 1, energy: 0 }"),
 # --- schedule and weather
 ('schedule_every_four', "every: 3, capacity: 24", "every: 4, capacity: 24"),
 ('schedule_first_day_one', "firstDay: 2, every: 3", "firstDay: 1, every: 3"),
 ('schedule_capacity_25', "every: 3, capacity: 24", "every: 3, capacity: 25"),
 ('boat_day_before_first', "day >= SCHEDULE.firstDay && (day - SCHEDULE.firstDay)", "(day - SCHEDULE.firstDay)"),
 ('boat_day_first_excluded', "day >= SCHEDULE.firstDay && (day - SCHEDULE.firstDay)", "day > SCHEDULE.firstDay && (day - SCHEDULE.firstDay)"),
 ('next_boat_rounds_down', "Math.ceil((day - SCHEDULE.firstDay) / SCHEDULE.every)", "Math.floor((day - SCHEDULE.firstDay) / SCHEDULE.every)"),
 ('next_boat_before_first', "if (day <= SCHEDULE.firstDay) return SCHEDULE.firstDay;", "if (day < SCHEDULE.firstDay) return SCHEDULE.firstDay + 1;"),
 ('storm_does_not_cancel', "const CANCEL_WEATHER = ['storm'];", "const CANCEL_WEATHER = [];"),
 ('fog_cancels', "const CANCEL_WEATHER = ['storm'];", "const CANCEL_WEATHER = ['storm', 'fog'];"),
 ('unknown_weather_ok', "if (WEATHERS.indexOf(weather) < 0) fail('the weather", "if (false) fail('the weather"),
 ('arrive_off_day_ok', "if (!isBoatDay(a.day)) fail('arrive: there is no", "if (false) fail('arrive: there is no"),
 ('arrive_fraction_ok', "if (!isInt(a.day)) fail('arrive: the day must", "if (false) fail('arrive: the day must"),
 ('arrive_same_day_twice', "if (d.sales.some((x) => x.day === a.day)) fail('arrive: the boat for day", "if (false) fail('arrive: the boat for day"),
 ('arrive_earlier_after_later', "if (d.sales.some((x) => x.day > a.day)) fail(", "if (false) fail("),
 ('arrive_while_docked', "if (d.sales.some((x) => x.state === 'docked')) fail(", "if (false) fail("),
 ('arrive_sale_id_reused', "if (d.sales.some((x) => x.id === a.sale)) fail('arrive: sale '", "if (false) fail('arrive: sale '"),
 ('storm_boat_docks', "state: storm ? 'cancelled' : 'docked'", "state: 'docked'"),
 ('storm_cancel_not_logged', "return { result: { sale: a.sale, state: sl.state }, record: { sale: a.sale, day: a.day, weather: a.weather, state: sl.state } };", "return { result: { sale: a.sale, state: sl.state }, record: { sale: a.sale, day: a.day, weather: a.weather } };"),
 # --- the sale: offer, load, keep, depart, abort
 ('offer_over_capacity', "if (live + ids.length > SCHEDULE.capacity) fail(", "if (live + ids.length > SCHEDULE.capacity + 1) fail("),
 ('offer_kept_still_counted', "const live = sl.offered.filter((id) => sl.kept.indexOf(id) < 0).length;", "const live = sl.offered.length;"),
 ('offer_same_unit_again', "if (sl.offered.indexOf(id) >= 0) fail('offer: unit ' + id + ' was already offered to this boat');", ""),
 ('offer_without_dock', "const sl = docked(d, a.sale, 'offer');", "const sl = getSale(d, a.sale, 'offer');"),
 ('offer_needs_no_sale_link', "d.units[id].status = 'offered'; d.units[id].sale = sl.id; sl.offered.push(id);", "d.units[id].status = 'offered'; sl.offered.push(id);"),
 ('load_unoffered_ok', "for (const id of ids) getUnit(d, id, 'load', 'offered');", "for (const id of ids) getUnit(d, id, 'load');"),
 ('load_not_marked_aboard', "for (const id of ids) { d.units[id].status = 'boat'; sl.loaded.push(id); }", "for (const id of ids) { sl.loaded.push(id); }"),
 ('load_not_recorded', "for (const id of ids) { d.units[id].status = 'boat'; sl.loaded.push(id); }", "for (const id of ids) { d.units[id].status = 'boat'; }"),
 ('load_on_sailed_boat', "const sl = docked(d, a.sale, 'load');", "const sl = getSale(d, a.sale, 'load');"),
 ('keep_aboard_unit', "getUnit(d, id, 'keep', 'offered');", "getUnit(d, id, 'keep');"),
 ('keep_not_back_in_stock', "d.units[id].status = 'stock'; d.units[id].sale = null; sl.kept.push(id); }\n          return { result: { kept: ids.length }", "d.units[id].sale = null; sl.kept.push(id); }\n          return { result: { kept: ids.length }"),
 ('keep_not_recorded', "d.units[id].status = 'stock'; d.units[id].sale = null; sl.kept.push(id); }\n          return { result: { kept: ids.length }", "d.units[id].status = 'stock'; d.units[id].sale = null; }\n          return { result: { kept: ids.length }"),
 ('depart_in_storm', "if (stormy(a.weather)) fail('depart: the boat will not sail in a '", "if (false) fail('depart: the boat will not sail in a '"),
 ('depart_with_units_waiting', "if (waiting.length) fail('depart: '", "if (false) fail('depart: '"),
 ('depart_empty_boat', "if (!sl.loaded.length) fail('depart: nothing is aboard');", ""),
 ('depart_pays_one_pound_a_unit', "for (const id of sl.loaded) cash += price(d.units[id]);", "for (const id of sl.loaded) cash += 1;"),
 ('depart_pays_nothing', "sl.state = 'sailed'; sl.cash = cash; d.cashPaid += cash;", "sl.state = 'sailed'; sl.cash = cash;"),
 ('depart_pays_double', "sl.state = 'sailed'; sl.cash = cash; d.cashPaid += cash;", "sl.state = 'sailed'; sl.cash = cash; d.cashPaid += cash + cash;"),
 ('depart_units_not_sold', "for (const id of sl.loaded) d.units[id].status = 'sold';", ""),
 ('depart_returns_wrong_cash', "return { result: { sale: sl.id, cash, sold: sl.loaded.length, kept: sl.kept.length }", "return { result: { sale: sl.id, cash: cash + 1, sold: sl.loaded.length, kept: sl.kept.length }"),
 ('depart_twice', "const sl = docked(d, a.sale, 'depart');", "const sl = getSale(d, a.sale, 'depart');"),
 ('abort_keeps_boat_units', "sl.loaded = []; sl.state = 'aborted';", "sl.state = 'aborted';"),
 ('abort_leaves_units_offered', "for (const id of back) { d.units[id].status = 'stock'; d.units[id].sale = null; sl.kept.push(id); }\n          sl.loaded", "for (const id of back) { sl.kept.push(id); }\n          sl.loaded"),
 ('abort_not_counted_as_kept', "for (const id of back) { d.units[id].status = 'stock'; d.units[id].sale = null; sl.kept.push(id); }\n          sl.loaded", "for (const id of back) { d.units[id].status = 'stock'; d.units[id].sale = null; }\n          sl.loaded"),
 ('list_may_repeat_a_unit', "if (new Set(v).size !== v.length) fail(label + ': a unit is listed twice');", ""),
 ('list_may_be_empty', "if (!Array.isArray(v) || v.length < 1 || v.length > MAX_UNITS_PER_CALL) fail(", "if (!Array.isArray(v) || v.length > MAX_UNITS_PER_CALL) fail("),
 ('list_unbounded', "if (!Array.isArray(v) || v.length < 1 || v.length > MAX_UNITS_PER_CALL) fail(", "if (!Array.isArray(v) || v.length < 1) fail("),
 ('list_bad_id_ok', "for (const id of v) if (!isId(id)) fail(label + ': \"' + id + '\" is not a plain id');", ""),
 ('unit_status_not_checked', "if (status && u.status !== status) fail(", "if (false) fail("),
 ('unknown_unit_ok', "if (!u) fail(label + ': there is no unit named ' + id);", "if (!u) return { status: 'stock', sale: null };"),
 # --- reads
 ('conservation_sold_before_sailing', "sold: sl.state === 'sailed' ? sl.loaded.length : 0", "sold: sl.loaded.length"),
 ('conservation_aboard_after_sailing', "aboard: sl.state === 'docked' ? sl.loaded.length : 0", "aboard: sl.loaded.length"),
 ('conservation_waiting_wrong', "const pending = sl.offered.length - sl.loaded.length - sl.kept.length;", "const pending = sl.offered.length - sl.loaded.length;"),
 ('quote_pays_nothing', "sum += price(u); }\n        return sum;", "sum += 0; }\n        return sum;"),
 ('units_filter_ignored', "filter((u) => !status || u.status === status)", "filter((u) => true)"),
 # --- the audit and the snapshot (the books must balance, and a saved copy is only believed if it replays to the same books)
 ('audit_cash_unchecked', "if (cash !== S.cashPaid) fail('cash paid does not match the sales');", ""),
 ('audit_sale_sum_unchecked', "if (sum !== sl.cash) fail(", "if (false) fail("),
 ('audit_sale_cash_without_sailing', "} else if (sl.cash !== 0) fail('sale ' + sl.id + ' paid cash but did not sail');", "}"),
 ('audit_gap_unchecked', "if (!e || e.n !== i + 1) fail(", "if (!e) fail("),
 ('audit_repeated_op_unchecked', "if (ops.has(e.op)) fail(", "if (false) fail("),
 ('audit_work_unchecked', "if (minutes !== S.work.minutes || energy !== S.work.energy) fail(", "if (false) fail("),
 ('audit_minutes_only', "if (minutes !== S.work.minutes || energy !== S.work.energy) fail(", "if (minutes !== S.work.minutes) fail("),
 ('audit_consumed_unchecked', "if (consumed !== cnt.consumed) fail(", "if (false) fail("),
 ('audit_counts_unchecked', "if (dock !== S.counts.intake || made !== S.counts.made || offcuts !== S.counts.offcuts) fail(", "if (false) fail("),
 ('audit_log_counts_unchecked', "if (intakeLogged !== S.counts.intake || madeLogged !== S.counts.made || wasteLogged !== S.counts.offcuts) fail(", "if (false) fail("),
 ('audit_waste_unchecked', "if (cnt.waste !== wasteLogged + scrapLogged) fail(", "if (false) fail("),
 ('audit_refine_accounting_unchecked', "if (e.inputs.length !== e.outputs.length + e.waste.length) fail(", "if (false) fail("),
 ('audit_never_offered_unchecked', "if (all.some((id) => sl.offered.indexOf(id) < 0)) fail(", "if (false) fail("),
 ('audit_repeated_offer_unchecked', "if (new Set(sl.offered).size !== sl.offered.length) fail(", "if (false) fail("),
 ('audit_waiting_unit_unchecked', "if (!u || u.status !== 'offered' || u.sale !== sl.id) fail(", "if (false) fail("),
 ('audit_loaded_unit_unchecked', "if (!u || u.sale !== sl.id || u.status !== (sl.state === 'sailed' ? 'sold' : 'boat')) fail(", "if (false) fail("),
 ('audit_kept_unit_unchecked', "if (!u || u.sale === sl.id) fail(", "if (false) fail("),
 ('audit_closed_sale_waiting', "if (sl.state !== 'docked' && pending.length) fail(", "if (false) fail("),
 ('audit_cancelled_with_units', "if (sl.state === 'cancelled' && sl.offered.length) fail(", "if (false) fail("),
 ('audit_aborted_with_loaded', "if (sl.state === 'aborted' && sl.loaded.length) fail(", "if (false) fail("),
 ('audit_over_capacity', "if (sl.loaded.length > SCHEDULE.capacity) fail(", "if (false) fail("),
 ('audit_empty_sailing', "if (!sl.loaded.length) fail('sale ' + sl.id + ' sailed empty');", ""),
 ('audit_storm_sailing', "if (CANCEL_WEATHER.indexOf(sl.weather) >= 0 && sl.state !== 'cancelled') fail(", "if (false) fail("),
 ('audit_day_unchecked', "if (!isInt(sl.day) || !isBoatDay(sl.day) || seenDay.has(sl.day)) fail(", "if (!isInt(sl.day)) fail("),
 ('audit_weather_unchecked', "if (WEATHERS.indexOf(sl.weather) < 0) fail(", "if (false) fail("),
 ('audit_two_boats_docked', "if (S.sales.filter((x) => x.state === 'docked').length > 1) fail(", "if (false) fail("),
 ('audit_unit_status_unchecked', "if (STATUSES.indexOf(u.status) < 0) fail(", "if (false) fail("),
 ('audit_unit_sale_link', "} else if (u.sale !== null) fail('unit ' + id + ' is not in a sale but names one');", "}"),
 ('audit_unit_not_in_sale_list', "if (!listed) fail('unit ' + id + ' is not listed as offered in its sale');", ""),
 ('audit_unit_sale_missing', "if (!sl) fail('unit ' + id + ' is in a sale that does not exist');", "if (!sl) return;"),
 ('audit_grade_unchecked', "else if ((GRADES[u.level] || []).indexOf(u.grade) < 0) fail(", "else if (false) fail("),
 ('audit_kind_unchecked', "if (kinds.indexOf(u.kind) < 0) fail(", "if (false) fail("),
 ('audit_weight_unchecked', "if (!isInt(u.kg) || u.kg < 1 || u.kg > 4 * MAX_KG) fail(", "if (!isInt(u.kg)) fail("),
 ('audit_waste_grade_unchecked', "if (isW) { if (WASTE_GRADES.indexOf(u.grade) < 0) fail(", "if (isW) { if (false) fail("),
 ('audit_dock_refined_history', "if (u.src === 'dock') { dock++; if (u.level > 2 || (u.grade === 'offcut')) fail(", "if (u.src === 'dock') { dock++; if (false) fail("),
 ('audit_version_unchecked', "if (!S || typeof S !== 'object' || S.version !== 1) fail('bad snapshot');\n    if (!S.units", "if (!S || typeof S !== 'object') fail('bad snapshot');\n    if (!S.units"),
 ('restore_without_replay', "if (!skipReplay && logArr.length) {", "if (false) {"),
 ('restore_replay_books_unchecked', "if (canon(m.snapshot()) !== canon(api.snapshot())) fail(", "if (false) fail("),
]


def run(cwd, tests):
    for t in tests:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=cwd, capture_output=True, text=True, timeout=600)
        out = (p.stdout + p.stderr)
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''


def check_one(item, src, target, basedir, tests, workdir_files):
    name, old, new = item
    if src.count(old) != 1:
        return name, 'BAD', 'BAD MUTATION TEXT (found %d times)' % src.count(old)
    d = tempfile.mkdtemp(prefix='mut_')
    try:
        shutil.copytree(os.path.join(basedir, 'tests'), os.path.join(d, 'tests'))
        for f in workdir_files:
            shutil.copy(os.path.join(basedir, f), d)
        open(os.path.join(d, target), 'w').write(src.replace(old, new, 1))
        try:
            t, code, fl, last = run(d, tests)
        except subprocess.TimeoutExpired:
            return name, 'SURVIVED', 'tests hung'
        if code != 0 and fl:
            return name, 'CAUGHT', fl[:95]
        return name, 'SURVIVED', 'exit=%s, no plain FAIL line %s' % (code, last[:60])
    finally:
        shutil.rmtree(d, ignore_errors=True)


def main():
    target = 'market.js'
    workdir_files = ['market.js', 'package.json']
    src = open(os.path.join(HERE, target)).read()
    t, code, fl, _ = run(HERE, TESTS)
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); return 2
    print('good version: all tests pass')
    with ThreadPoolExecutor(max_workers=6) as ex:
        res = list(ex.map(lambda it: check_one(it, src, target, HERE, TESTS, workdir_files), M))
    caught = 0
    for name, st, msg in res:
        print('%-42s %-8s %s' % (name, st, msg))
        if st == 'CAUGHT': caught += 1
    print('MUTANTS CAUGHT %d of %d' % (caught, len(M)))
    return 0 if caught == len(M) else 1


if __name__ == '__main__':
    sys.exit(main())
