#!/usr/bin/env python3
"""Mutant check for the catalogue order ledger (prices.js, order_ledger.js, crate.js).
Copies the folder to a temp dir, applies one deliberate break at a time to one file, and demands a plain
'FAIL:' line from that part's OWN locked test (prices -> test_prices.js, order_ledger -> test_order_ledger.js,
crate -> test_crate.js). A mutant that only the trace test catches counts as SURVIVED here.
Run: python3 mutants.py            (all)      python3 mutants.py crate   (one part)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = {'prices': 'prices.js', 'order_ledger': 'order_ledger.js', 'crate': 'crate.js'}
OWN_TEST = {'prices': 'test_prices.js', 'order_ledger': 'test_order_ledger.js', 'crate': 'test_crate.js'}
ALL_TESTS = ['test_prices.js', 'test_order_ledger.js', 'test_crate.js', 'test_parcel_trace.js']

# (part, name, old, new)   each old must occur exactly once in that part's file
M = [
 # ------------------------------------------------------------------ part 1: prices.js
 ('prices', 'start_cash_61000', "const START_CASH = 60000;", "const START_CASH = 61000;"),
 ('prices', 'start_credit_900000', "const START_CREDIT = 940000;", "const START_CREDIT = 900000;"),
 ('prices', 'credit_percent_75', "const CREDIT_PERCENT = 80;", "const CREDIT_PERCENT = 75;"),
 ('prices', 'cash_percent_25', "const CASH_PERCENT = 20;", "const CASH_PERCENT = 25;"),
 ('prices', 'max_delays_3', "const MAX_WEATHER_DELAYS = 2;", "const MAX_WEATHER_DELAYS = 3;"),
 ('prices', 'arrival_hour_8', "const ARRIVAL_HOUR = 7;", "const ARRIVAL_HOUR = 8;"),
 ('prices', 'week_hours_167', "const WEEK_HOURS = 168;", "const WEEK_HOURS = 167;"),
 ('prices', 'storm_delay_12', "{ storm: 24, fog: 5, rain: 3,", "{ storm: 12, fog: 5, rain: 3,"),
 ('prices', 'fog_delay_6', "fog: 5, rain: 3,", "fog: 6, rain: 3,"),
 ('prices', 'showers_delay_0', "showers: 1, overcast: 0", "showers: 0, overcast: 0"),
 ('prices', 'rope_price_39', "['rope', 'Rope, 30 m', 'item', 38, 0]", "['rope', 'Rope, 30 m', 'item', 39, 0]"),
 ('prices', 'tools_price_400', "['tools', 'Tool roll', 'item', 420, 0]", "['tools', 'Tool roll', 'item', 400, 0]"),
 ('prices', 'pump_not_slower', "'Hand pump', 'item', 560, 24]", "'Hand pump', 'item', 560, 0]"),
 ('prices', 'battery_price_190', "['battery', 'Bigger battery', 'kit', 180, 0]", "['battery', 'Bigger battery', 'kit', 190, 0]"),
 ('prices', 'cottage_not_slower', "'Cottage', 'build', 85000, 24]", "'Cottage', 'build', 85000, 0]"),
 ('prices', 'jetty_total_17000', "'build', 18000, 0]", "'build', 17000, 0]"),
 ('prices', 'kiosk_is_an_item', "'Kiosk', 'build', 42000, 24]", "'Kiosk', 'item', 42000, 24]"),
 ('prices', 'split_floors', "Math.round(total * CREDIT_PERCENT / 100)", "Math.floor(total * CREDIT_PERCENT / 100)"),
 ('prices', 'split_ceils', "Math.round(total * CREDIT_PERCENT / 100)", "Math.ceil(total * CREDIT_PERCENT / 100)"),
 ('prices', 'split_allows_fractions', "if (!isWhole(total)) fail('A total must be a whole amount of money.');", ""),
 ('prices', 'builds_all_credit', "return r.kind === 'build' ? split(r.price) : { credit: r.price, cash: 0 };", "return { credit: r.price, cash: 0 };"),
 ('prices', 'forged_price_accepted', "if (e[k] !== real[k]) fail(", "if (k !== 'price' && e[k] !== real[k]) fail("),
 ('prices', 'forged_extra_field_accepted', "if (JSON.stringify(Object.keys(e).sort()) !== JSON.stringify(Object.keys(real).sort())) fail('That is not the catalogue entry as displayed.');", ""),
 ('prices', 'credit_checked_before_cash',
  "if (c.cash > funds.cash) return { ok: false, cost: c, why: 'Not enough cash. You have ' + pound(funds.cash) + '.' };\n    if (c.credit > funds.credit) return { ok: false, cost: c, why: 'Not enough delivery credit. You have ' + pound(funds.credit) + '.' };",
  "if (c.credit > funds.credit) return { ok: false, cost: c, why: 'Not enough delivery credit. You have ' + pound(funds.credit) + '.' };\n    if (c.cash > funds.cash) return { ok: false, cost: c, why: 'Not enough cash. You have ' + pound(funds.cash) + '.' };"),
 ('prices', 'exact_cash_not_enough', "if (c.cash > funds.cash) return", "if (c.cash >= funds.cash) return"),
 ('prices', 'exact_credit_not_enough', "if (c.credit > funds.credit) return", "if (c.credit >= funds.credit) return"),
 ('prices', 'funds_may_be_negative', "if (!f || typeof f !== 'object' || !isWhole(f.cash) || !isWhole(f.credit))", "if (!f || typeof f !== 'object' || typeof f.cash !== 'number' || typeof f.credit !== 'number')"),
 ('prices', 'refund_ignores_earlier_refund', "return { cash: paid.cash - a.cash, credit: paid.credit - a.credit };", "return { cash: paid.cash, credit: paid.credit };"),
 ('prices', 'refund_more_than_paid_allowed', "if (a.cash > paid.cash || a.credit > paid.credit) fail('More was refunded than was paid.');", ""),
 ('prices', 'refund_hands_back_the_payment_object', "    return { cash: paid.cash - a.cash, credit: paid.credit - a.credit };", "    if (already === undefined) return paid;\n    return { cash: paid.cash - a.cash, credit: paid.credit - a.credit };"),
 ('prices', 'eta_rounds_up', "(Math.floor(hour / DAY_HOURS) + 1) * DAY_HOURS", "(Math.ceil(hour / DAY_HOURS) + 1) * DAY_HOURS"),
 ('prices', 'eta_ignores_extra', "+ ARRIVAL_HOUR + extra;", "+ ARRIVAL_HOUR;"),
 ('prices', 'eta_negative_hour_allowed', "if (typeof hour !== 'number' || !isFinite(hour) || hour < 0) fail('An hour must be a number of game hours, zero or more.');\n    if (!isWhole(extra))", "if (!isWhole(extra))"),
 ('prices', 'unknown_weather_is_fine', "if (typeof weather !== 'string' || !has(WEATHER_DELAY, weather)) fail('Unknown weather: ' + String(weather) + '.');", "if (typeof weather !== 'string' || !has(WEATHER_DELAY, weather)) return 0;"),
 ('prices', 'contents_shared', "return CONTENTS[id].slice();", "return CONTENTS[id];"),
 ('prices', 'tools_contents_reordered', "tools: ['saw', 'hammer', 'plane', 'knife']", "tools: ['hammer', 'saw', 'plane', 'knife']"),
 ('prices', 'part_ids_zero_based', "orderId + '-p' + (i + 1)", "orderId + '-p' + i"),
 ('prices', 'crate_id_suffix', "return orderId + '-crate';", "return orderId + '-box';"),
 ('prices', 'crate_label_reworded', "return 'Order ' + orderId + ': ' + e.name;", "return 'Order ' + orderId + ' - ' + e.name;"),
 ('prices', 'clock_day_from_zero', "const d = Math.floor(hour / DAY_HOURS) + 1,", "const d = Math.floor(hour / DAY_HOURS),"),
 ('prices', 'pound_without_commas', ".replace(/\\B(?=(\\d{3})+(?!\\d))/g, ',')", ""),
 ('prices', 'ids_may_hold_colons', "const ID = /^[A-Za-z0-9_-]{1,40}$/;", "const ID = /^[A-Za-z0-9_:-]{1,40}$/;"),
 ('prices', 'ids_may_be_41_long', "const ID = /^[A-Za-z0-9_-]{1,40}$/;", "const ID = /^[A-Za-z0-9_-]{1,41}$/;"),
 ('prices', 'negative_whole_numbers', "typeof n === 'number' && Number.isInteger(n) && n >= 0;", "typeof n === 'number' && Number.isInteger(n);"),

 # ------------------------------------------------------------------ part 2: order_ledger.js
 ('order_ledger', 'order_debits_no_cash', "cash -= c.cash; credit -= c.credit;\n        const o = {", "credit -= c.credit;\n        const o = {"),
 ('order_ledger', 'order_debits_no_credit', "cash -= c.cash; credit -= c.credit;\n        const o = {", "cash -= c.cash;\n        const o = {"),
 ('order_ledger', 'cancel_refunds_no_cash', "cash += r.cash; credit += r.credit;", "credit += r.credit;"),
 ('order_ledger', 'cancel_refunds_one_extra', "cash += r.cash; credit += r.credit;", "cash += r.cash; credit += r.credit + 1;"),
 ('order_ledger', 'replay_is_refused', "return { ok: true, replayed: true, state: old.state };", "fail('placeOrder: order id ' + a.orderId + ' already exists');"),
 ('order_ledger', 'order_id_reuse_for_other_entry', "if (old.entry !== ent.id) fail('placeOrder: order id ' + a.orderId + ' was already used for something else');", ""),
 ('order_ledger', 'unaffordable_order_wording_lost', "if (!r.ok) fail('placeOrder: ' + r.why);", "if (!r.ok) fail('placeOrder: refused');"),
 ('order_ledger', 'funds_not_checked_on_restore', "if (cash - c.cash < 0 || credit - c.credit < 0) fail('the funds cannot cover order ' + e.order);", ""),
 ('order_ledger', 'last_pound_not_spendable', "if (cash - c.cash < 0 || credit - c.credit < 0)", "if (cash - c.cash <= 0 || credit - c.credit <= 0)"),
 ('order_ledger', 'debit_not_checked_on_restore', "if (e.cash !== -c.cash || e.credit !== -c.credit) fail('the debit must be exactly the price of ' + ent.id);", ""),
 ('order_ledger', 'refund_not_checked_on_restore', "if (e.cash !== r.cash || e.credit !== r.credit) fail('a cancel must refund exactly what was paid');", ""),
 ('order_ledger', 'cancel_allowed_in_transit', "if (o.state !== 'placed') fail('order ' + o.id + ' cannot be cancelled: '", "if (o.state !== 'placed' && o.state !== 'in_transit') fail('order ' + o.id + ' cannot be cancelled: '"),
 ('order_ledger', 'cancel_allowed_twice', "if (o.state !== 'placed') fail('order ' + o.id + ' cannot be cancelled: '", "if (o.state !== 'placed' && o.state !== 'cancelled') fail('order ' + o.id + ' cannot be cancelled: '"),
 ('order_ledger', 'cancel_allowed_after_delay', "if (o.state !== 'placed') fail('order ' + o.id + ' cannot be cancelled: '", "if (o.state !== 'placed' && o.state !== 'delayed') fail('order ' + o.id + ' cannot be cancelled: '"),
 ('order_ledger', 'due_ignores_extra_hours', "due: P.etaFor(e.hour, ent.extra)", "due: P.etaFor(e.hour, 0)"),
 ('order_ledger', 'third_delay_allowed', "if (o.delays >= P.MAX_WEATHER_DELAYS) fail(", "if (o.delays > P.MAX_WEATHER_DELAYS) fail("),
 ('order_ledger', 'fair_weather_delays', "if (d <= 0) fail(e.weather", "if (d < 0) fail(e.weather"),
 ('order_ledger', 'delay_before_due_allowed', "if (e.hour < o.due) fail('order ' + o.id + ' is not due until ' + P.clockText(o.due) + ', so the boat cannot be late yet');", ""),
 ('order_ledger', 'delay_adds_no_hours', "o.due += d; o.delays += 1;", "o.delays += 1;"),
 ('order_ledger', 'delay_not_counted', "o.delays += 1; o.delayH += d;", "o.delayH += d;"),
 ('order_ledger', 'delay_hours_not_totalled', "o.delayH += d; o.state = 'delayed';", "o.state = 'delayed';"),
 ('order_ledger', 'delay_keeps_state_in_transit', "o.state = 'delayed';\n        o.reason", "o.reason"),
 ('order_ledger', 'delay_without_visible_reason', "o.reason = 'The boat could not land in ' + e.weather + ' weather: ' + d + ' hours late.';", "o.reason = '';"),
 ('order_ledger', 'delay_size_not_checked', "if (e.by !== d) fail(", "if (false) fail("),
 ('order_ledger', 'delay_changes_before_it_checks', "const d = P.weatherDelay(e.weather);\n        if (d <= 0) fail(e.weather + ' weather does not stop the boat landing');\n", "const d = P.weatherDelay(e.weather);\n        o.due += d;\n        if (d <= 0) fail(e.weather + ' weather does not stop the boat landing');\n"),
 ('order_ledger', 'arrive_before_due_allowed', "if (e.hour < o.due) fail('order ' + o.id + ' is not due until ' + P.clockText(o.due));", ""),
 ('order_ledger', 'arrive_needs_no_witness', "need(a.witness, ['tenderAtDock'], 'arrive');", ""),
 ('order_ledger', 'ship_needs_no_witness', "need(a.witness, ['tenderLoaded'], 'ship');", ""),
 ('order_ledger', 'unload_needs_no_witness', "need(a.witness, ['crateUnloaded'], 'unload');", ""),
 ('order_ledger', 'open_needs_no_witness', "need(a.witness, ['crateOpen'], 'open');", ""),
 ('order_ledger', 'delay_needs_no_witness', "need(a.witness, ['boatCannotLand'], 'delay');", ""),
 ('order_ledger', 'any_truthy_witness_will_do', "if (w[k] !== true) fail(", "if (!w[k]) fail("),
 ('order_ledger', 'hours_may_go_backwards', "if (e.hour < o.hour) fail(", "if (false) fail("),
 ('order_ledger', 'unload_from_any_state', "if (o.state !== 'arrived') fail('order ' + o.id + ' cannot be unloaded from ' + o.state);", ""),
 ('order_ledger', 'open_from_any_state', "if (o.state !== 'unloaded') fail('order ' + o.id + ' cannot be opened from ' + o.state);", ""),
 ('order_ledger', 'ship_from_any_state', "if (o.state !== 'placed') fail('order ' + o.id + ' cannot ship from ' + o.state);", ""),
 ('order_ledger', 'arrive_from_any_state', "if (o.state !== 'in_transit' && o.state !== 'delayed') fail('order ' + o.id + ' is not on the tender, so it cannot arrive');", ""),
 ('order_ledger', 'delay_from_any_state', "if (o.state !== 'in_transit' && o.state !== 'delayed') fail('order ' + o.id + ' is not on the tender, so it cannot be delayed');", ""),
 ('order_ledger', 'reason_survives_arrival', "o.state = 'arrived'; o.reason = '';", "o.state = 'arrived';"),
 ('order_ledger', 'log_numbers_start_at_zero', "const note = (type, f) => apply(Object.assign({ n: logArr.length + 1, type }, f));", "const note = (type, f) => apply(Object.assign({ n: logArr.length, type }, f));"),
 ('order_ledger', 'restore_allows_blank_cause', "if (typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log entry ' + e.n + ': a named cause is required');", ""),
 ('order_ledger', 'restore_skips_money_check', "if (st.cash !== cash || st.credit !== credit) fail('bad snapshot: the money does not match the log');", ""),
 ('order_ledger', 'restore_skips_orders_check', "if (!Array.isArray(st.orders) || canon(st.orders) !== canon(Array.from(orders.values()).sort(byId))) fail('bad snapshot: the orders do not match the log');", "if (!Array.isArray(st.orders)) fail('bad snapshot: the orders do not match the log');"),
 ('order_ledger', 'restore_allows_extra_fields', "if (keysOf(e) !== KEYS[e.type]) fail(", "if (false) fail("),
 ('order_ledger', 'restore_allows_any_start', "if ((e.type === 'start') !== (e.n === 1)) fail('bad log: only entry 1 may be the start');", ""),
 ('order_ledger', 'restore_allows_negative_opening', "if (e.cash < 0 || e.credit < 0) fail('bad log: opening funds cannot be negative');", ""),
 ('order_ledger', 'restore_allows_fractions', "if (!isInt(e.cash) || !isInt(e.credit)) fail(", "if (false) fail("),
 ('order_ledger', 'restore_allows_bad_hours', "if (!isHour(e.hour)) fail(", "if (false) fail("),
 ('order_ledger', 'restore_lets_other_steps_move_money', "if (e.type !== 'cancel' && (e.cash !== 0 || e.credit !== 0)) fail(", "if (false) fail("),
 ('order_ledger', 'restore_allows_gaps', "if (e.n !== logArr.length + 1) fail(", "if (false) fail("),
 ('order_ledger', 'restore_allows_second_debit', "if (orders.has(e.order)) fail('order ' + e.order + ' already exists');", ""),
 ('order_ledger', 'paper_week_rounds_up', "week: Math.floor(hour / P.WEEK_HOURS) + 1", "week: Math.ceil(hour / P.WEEK_HOURS)"),
 ('order_ledger', 'paper_says_everything_is_orderable', "orderable: r.ok,", "orderable: true,"),
 ('order_ledger', 'paper_lists_cancelled_orders', "o.state === 'placed' || o.state === 'in_transit' || o.state === 'delayed')", "o.state === 'placed' || o.state === 'in_transit' || o.state === 'delayed' || o.state === 'cancelled')"),
 ('order_ledger', 'paper_hides_the_reason', "why: r.why, arrives", "why: '', arrives"),
 ('order_ledger', 'order_view_shares_data', "cp(orders.get(id)) : null", "orders.get(id) : null"),
 ('order_ledger', 'log_view_shares_data', "log: () => logArr.map(cp),", "log: () => logArr,"),
 ('order_ledger', 'orders_not_sorted', "orders: () => Array.from(orders.values()).sort(byId).map(cp),", "orders: () => Array.from(orders.values()).map(cp),"),
 ('order_ledger', 'delayed_order_not_in_transit', "return !!o && (o.state === 'in_transit' || o.state === 'delayed');", "return !!o && o.state === 'in_transit';"),
 ('order_ledger', 'delayed_status_hides_reason', "case 'delayed': return o.reason + ' Now due about ' + due + '.';", "case 'delayed': return 'On the tender, due about ' + due + '.';"),
 ('order_ledger', 'zero_funds_become_defaults', "const cash = a.cash === undefined ? P.START_CASH : a.cash,", "const cash = a.cash || P.START_CASH,"),

 # ------------------------------------------------------------------ part 3: crate.js
 ('crate', 'crate_starts_on_the_dock', "label: P.crateLabel(o.id, o.entry), place: 'tender',", "label: P.crateLabel(o.id, o.entry), place: 'dock',"),
 ('crate', 'load_does_not_ship_the_order', "        L.ship(a);\n        const id = P.crateId(a.orderId);", "        const id = P.crateId(a.orderId);"),
 ('crate', 'parts_exist_as_soon_as_the_tender_leaves', "        note('load', {", "        P.partIds(o.id, o.entry).forEach((pid, i) => parts.set(pid, { id: pid, order: o.id, entry: o.entry, name: P.contents(o.entry)[i], place: 'yard_bay' }));\n        note('load', {"),
 ('crate', 'crate_made_before_the_ship_is_checked', "        L.ship(a);\n        const id = P.crateId(a.orderId);\n        crates.set(id, {", "        crates.set(P.crateId(a.orderId), { id: P.crateId(a.orderId), order: a.orderId, entry: 'rope', label: 'x', place: 'tender', contains: [], opened: false });\n        L.ship(a);\n        const id = P.crateId(a.orderId);\n        crates.set(id, {"),
 ('crate', 'unload_lands_in_the_yard', "        c.place = 'dock';\n        note('unload'", "        c.place = 'yard_bay';\n        note('unload'"),
 ('crate', 'unload_needs_no_dock_support', "need(a.witness, ['tenderAtDock', 'itemSupportedOnDock'], 'unloadCrate');", "need(a.witness, ['tenderAtDock'], 'unloadCrate');"),
 ('crate', 'unload_needs_no_tender_witness', "need(a.witness, ['tenderAtDock', 'itemSupportedOnDock'], 'unloadCrate');", "need(a.witness, ['itemSupportedOnDock'], 'unloadCrate');"),
 ('crate', 'crate_moves_before_unload_is_checked', "        L.unload({ orderId: a.orderId, hour: a.hour, witness: { crateUnloaded: true }, cause: a.cause });\n        c.place = 'dock';", "        c.place = 'dock';\n        L.unload({ orderId: a.orderId, hour: a.hour, witness: { crateUnloaded: true }, cause: a.cause });"),
 ('crate', 'carry_needs_no_bay_support', "need(a.witness, ['bayClear', 'itemSupportedInBay'], 'carryToYard');", "need(a.witness, ['bayClear'], 'carryToYard');"),
 ('crate', 'carry_needs_no_clear_bay', "need(a.witness, ['bayClear', 'itemSupportedInBay'], 'carryToYard');", "need(a.witness, ['itemSupportedInBay'], 'carryToYard');"),
 ('crate', 'carry_straight_from_the_tender', "if (c.place !== 'dock') fail('carryToYard: the crate is at ' + c.place + ', not on the dock');", ""),
 ('crate', 'open_on_the_dock', "if (c.place !== 'yard_bay') fail('openCrate: the crate is at ' + c.place + ', not in the yard bay');", ""),
 ('crate', 'open_needs_no_open_lid', "need(a.witness, ['lidOpen'], 'openCrate');", ""),
 ('crate', 'opened_parts_land_on_the_dock', "name: names[i], place: 'yard_bay' }));", "name: names[i], place: 'dock' }));"),
 ('crate', 'opened_crate_keeps_its_contents', "c.contains = []; c.opened = true;", "c.opened = true;"),
 ('crate', 'opened_crate_not_marked_open', "c.contains = []; c.opened = true;", "c.contains = [];"),
 ('crate', 'every_part_gets_the_first_name', "name: names[i], place", "name: names[0], place"),
 ('crate', 'parts_made_before_the_open_is_checked', "        L.open({ orderId: a.orderId, hour: a.hour, witness: { crateOpen: true }, cause: a.cause });\n        const names = P.contents(c.entry), ids = c.contains.slice();\n        ids.forEach((id, i) => parts.set(id, { id, order: c.order, entry: c.entry, name: names[i], place: 'yard_bay' }));", "        const names = P.contents(c.entry), ids = c.contains.slice();\n        ids.forEach((id, i) => parts.set(id, { id, order: c.order, entry: c.entry, name: names[i], place: 'yard_bay' }));\n        L.open({ orderId: a.orderId, hour: a.hour, witness: { crateOpen: true }, cause: a.cause });"),
 ('crate', 'part_can_be_used_twice', "if (p.place !== 'yard_bay') fail('usePart: part ' + p.id + ' has already been used');", ""),
 ('crate', 'repeated_use_is_refused', "return { ok: true, replayed: true };", "fail('usePart: that use id was already used');"),
 ('crate', 'use_id_reused_for_another_part', "if (uses.get(a.useId) !== a.partId) fail(", "if (false) fail("),
 ('crate', 'use_needs_no_site_witness', "need(a.witness, ['partAtSite', 'partFitted'], 'usePart');", "need(a.witness, ['partFitted'], 'usePart');"),
 ('crate', 'use_needs_no_fitting_witness', "need(a.witness, ['partAtSite', 'partFitted'], 'usePart');", "need(a.witness, ['partAtSite'], 'usePart');"),
 ('crate', 'used_part_stays_in_the_bay', "p.place = 'used'; uses.set(a.useId, p.id);", "uses.set(a.useId, p.id);"),
 ('crate', 'use_leaves_no_record', "p.place = 'used'; uses.set(a.useId, p.id);", "p.place = 'used';"),
 ('crate', 'arrival_unloads_the_crate', "        L.arrive(a);\n        note('arrive'", "        L.arrive(a);\n        c.place = 'dock';\n        note('arrive'"),
 ('crate', 'bay_counts_used_parts', ".concat(Array.from(parts.values()).filter((p) => p.place === 'yard_bay').map((p) => p.id))", ".concat(Array.from(parts.values()).map((p) => p.id))"),
 ('crate', 'bay_counts_crates_anywhere', "Array.from(crates.values()).filter((c) => c.place === 'yard_bay').map((c) => c.id).concat(", "Array.from(crates.values()).map((c) => c.id).concat("),
 ('crate', 'closed_part_reported_in_the_bay', "return h ? 'crate:' + h : null;", "return h ? 'yard_bay' : null;"),
 ('crate', 'crate_view_shares_data', "crate: (id) => (crates.has(id) ? cp(crates.get(id)) : null),", "crate: (id) => (crates.has(id) ? crates.get(id) : null),"),
 ('crate', 'parts_view_shares_data', "parts: () => Array.from(parts.values()).sort(byId).map(cp),", "parts: () => Array.from(parts.values()).sort(byId),"),
 ('crate', 'yard_log_numbers_start_at_zero', "const note = (type, f) => { logArr.push(Object.assign({ n: logArr.length + 1, type }, f)); };", "const note = (type, f) => { logArr.push(Object.assign({ n: logArr.length, type }, f)); };"),
 ('crate', 'snapshot_forgets_the_use_records', "parts: api.parts(), uses: u, log", "parts: api.parts(), uses: {}, log"),
 ('crate', 'restore_lets_a_crate_stay_on_the_tender', "if (c.place !== 'tender') fail('crate ' + c.id + ' must still be on the tender');", ""),
 ('crate', 'restore_lets_unloaded_crate_stay_aboard', "} else if (c.place === 'tender') fail('crate ' + c.id + ' is unloaded but still on the tender');", "}"),
 ('crate', 'restore_accepts_any_label', "if (c.label !== P.crateLabel(o.id, o.entry)) fail('crate ' + c.id + ' has the wrong label');", ""),
 ('crate', 'restore_accepts_a_wrong_closed_crate', "if (c.opened || canon(c.contains) !== canon(pids)) fail(", "if (false) fail("),
 ('crate', 'restore_accepts_a_half_open_crate', "if (c.place !== 'yard_bay' || !c.opened || c.contains.length !== 0) fail(", "if (false) fail("),
 ('crate', 'restore_accepts_wrong_part_names', "if (!p || p.order !== o.id || p.entry !== o.entry || p.name !== names[i]) fail(", "if (!p) fail("),
 ('crate', 'restore_accepts_a_crate_without_a_shipped_order', "if (!o || o.state === 'placed' || o.state === 'cancelled') fail('crate ' + c.id + ' has no shipped order');", ""),
 ('crate', 'restore_accepts_parts_of_a_closed_crate', "if (!o || o.state !== 'opened') fail('part ' + p.id + ' exists but its crate was never opened');", "if (!o) fail('part ' + p.id + ' exists but its crate was never opened');"),
 ('crate', 'restore_accepts_a_stranger_part', "if (P.partIds(p.order, p.entry).indexOf(p.id) < 0) fail(", "if (false) fail("),
 ('crate', 'restore_accepts_two_use_records_for_one_part', "if (usedParts.size !== uses.size) fail('a part has two use records');", ""),
 ('crate', 'restore_ignores_use_records_versus_place', "if ((p.place === 'used') !== usedParts.has(p.id)) fail(", "if (false) fail("),
 ('crate', 'restore_accepts_a_use_of_nothing', "for (const id of usedParts) if (!parts.has(id)) fail('a use record names a part that does not exist');", ""),
 ('crate', 'restore_ignores_extra_load_entries', "count('load') !== crates.size ||", "false ||"),
 ('crate', 'restore_ignores_extra_arrive_entries', "count('arrive') !== inState('arrived', 'unloaded', 'opened') ||", "false ||"),
 ('crate', 'restore_ignores_extra_unload_entries', "count('unload') !== inState('unloaded', 'opened') ||", "false ||"),
 ('crate', 'restore_ignores_extra_carry_entries', "count('carry') !== inYard ||", "false ||"),
 ('crate', 'restore_ignores_extra_open_entries', "count('open') !== opened ||", "false ||"),
 ('crate', 'restore_ignores_extra_use_entries', "count('use') !== uses.size) fail(", "false) fail("),
 ('crate', 'restore_allows_a_second_start', "if ((e.type === 'start') !== (i === 0)) fail('bad log at ' + (i + 1));", ""),
 ('crate', 'restore_allows_unknown_log_types', "TYPES.indexOf(e.type) < 0 || typeof e.cause", "typeof e.cause"),
 ('crate', 'restore_allows_gaps_in_the_yard_log', "if (!e || e.n !== i + 1 ||", "if (!e ||"),
 ('crate', 'restore_allows_a_blank_yard_cause', "typeof e.cause !== 'string' || !e.cause.trim()) fail('bad log at '", "false) fail('bad log at '"),
 ('crate', 'restore_allows_extra_crate_fields', "if (!c || typeof c !== 'object' || Object.keys(c).sort().join() !== CK) fail('bad crate');", "if (!c || typeof c !== 'object') fail('bad crate');"),
 ('crate', 'restore_allows_duplicate_crates', "c.id !== P.crateId(c.order) || crates.has(c.id)", "c.id !== P.crateId(c.order)"),
 ('crate', 'restore_allows_extra_part_fields', "if (!p || typeof p !== 'object' || Object.keys(p).sort().join() !== PK) fail('bad part');", "if (!p || typeof p !== 'object') fail('bad part');"),
 ('crate', 'restore_allows_a_part_in_a_odd_place', "if (p.place !== 'yard_bay' && p.place !== 'used') fail('bad part ' + p.id);", ""),
 ('crate', 'restore_allows_duplicate_parts', "if (typeof p.id !== 'string' || parts.has(p.id)) fail('bad or duplicate part id');", "if (typeof p.id !== 'string') fail('bad or duplicate part id');"),
]

def run(cwd, only=None):
    tests = ALL_TESTS if only is None else [only]
    for t in tests:
        path = os.path.join(cwd, 'tests', t)
        if not os.path.exists(path):
            continue
        p = subprocess.run(['node', path], cwd=cwd, capture_output=True, text=True, timeout=300)
        out = (p.stdout + p.stderr)
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''

def one(args):
    name, part, old, new = args
    d = tempfile.mkdtemp(prefix='mut_')
    try:
        shutil.copytree(os.path.join(HERE, 'tests'), os.path.join(d, 'tests'))
        for f in list(FILES.values()) + ['package.json']:
            shutil.copy(os.path.join(HERE, f), d)
        fp = os.path.join(d, FILES[part])
        src = open(fp).read()
        open(fp, 'w').write(src.replace(old, new, 1))
        t, code, fl, last = run(d, OWN_TEST[part])
        return name, part, code, fl, last
    finally:
        shutil.rmtree(d, ignore_errors=True)

def main():
    want = sys.argv[1] if len(sys.argv) > 1 else None
    srcs = {k: open(os.path.join(HERE, v)).read() for k, v in FILES.items()}
    t, code, fl, _ = run(HERE)
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); sys.exit(2)
    print('good version: all tests pass')
    todo, bad = [], []
    names = set()
    for part, name, old, new in M:
        if want and part != want:
            continue
        if name in names:
            print('%-44s DUPLICATE NAME' % name); bad.append(name); continue
        names.add(name)
        if srcs[part].count(old) != 1:
            print('%-44s BAD MUTATION TEXT (found %d times)' % (name, srcs[part].count(old))); bad.append(name); continue
        if old == new:
            print('%-44s MUTATION CHANGES NOTHING' % name); bad.append(name); continue
        todo.append((name, part, old, new))
    caught = 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        for name, part, code, fl, last in ex.map(one, todo):
            if code != 0 and fl:
                caught += 1; print('%-44s CAUGHT  %s' % (name, fl[:90]))
            else:
                bad.append(name); print('%-44s SURVIVED (exit=%s, no plain FAIL line) %s' % (name, code, last[:60]))
    total = len(todo) + len([b for b in bad if b not in [t[0] for t in todo]])
    print('MUTANTS CAUGHT %d of %d' % (caught, total))
    sys.exit(0 if caught == total else 1)

main()
