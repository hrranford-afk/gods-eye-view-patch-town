#!/usr/bin/env python3
"""Mutant check for drones.js. Copies drones/, paths/, soil/ and DRONES.md to a temp dir, applies one deliberate
break at a time to drones.js (or to the DRONES.md rules table), and demands a plain 'FAIL:' line from the locked tests.
Run: python3 mutants.py"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TESTS = ['test_drones.js', 'test_drones_ledgers.js', 'test_drones_cmd.js']
JS, MD = 'drones.js', 'DRONES.md'

# (name, file, old text (must occur exactly once), new text)
M = [
 # ---- numbers of the table
 ('speed_5', JS, "speed: 4,          // m/s", "speed: 5,          // m/s"),
 ('speed_3', JS, "speed: 4,          // m/s", "speed: 3,          // m/s"),
 ('link_30', JS, "link: 28,", "link: 30,"),
 ('link_20', JS, "link: 28,", "link: 20,"),
 ('reserve_zero', JS, "reserve: 0.15,", "reserve: 0,"),
 ('reserve_10', JS, "reserve: 0.15,", "reserve: 0.10,"),
 ('charge_fast', JS, "chargeRate: 0.02,", "chargeRate: 0.04,"),
 ('fly_drain_less', JS, "flyDrain: 0.02,", "flyDrain: 0.015,"),
 ('hover_drain_zero', JS, "hoverDrain: 0.008,", "hoverDrain: 0,"),
 ('climb_drain_zero', JS, "climbDrain: 0.02,", "climbDrain: 0,"),
 ('desc_drain_zero', JS, "descDrain: 0.008,", "descDrain: 0,"),
 ('wind_max_12', JS, "windMax: 8,", "windMax: 12,"),
 ('survey_soil_short', JS, "survey: { routes: 3, soil: 6, water: 3, everything: 9 }", "survey: { routes: 3, soil: 3, water: 3, everything: 9 }"),
 ('survey_routes_zero', JS, "survey: { routes: 3, soil: 6, water: 3, everything: 9 }", "survey: { routes: 0, soil: 6, water: 3, everything: 9 }"),
 ('foot_small', JS, "foot: 4.6,", "foot: 3.0,"),
 ('foot_big', JS, "foot: 4.6,", "foot: 6.5,"),
 ('upload_instant', JS, "uploadT: 2,", "uploadT: 0,"),
 # ---- pure rules
 ('leg_cost_ignores_speed', JS, "const legCost = (m) => m / CFG.speed * CFG.flyDrain;", "const legCost = (m) => m * CFG.flyDrain;"),
 ('return_cost_no_landing', JS, "const returnCost = (m, agl) => legCost(m) + landCost(agl === undefined ? CFG.agl : agl);", "const returnCost = (m, agl) => legCost(m);"),
 ('weather_rain_ignored', JS, "if (e.rain) return { code: 'weather', why: 'Too wet to fly. Wait for the rain to stop.' };", ""),
 ('weather_wind_ge', JS, "if (e.wind > CFG.windMax) return", "if (e.wind >= CFG.windMax) return"),
 ('weather_wind_ignored', JS, "if (e.wind > CFG.windMax) return { code: 'weather', why: 'Too windy to fly. ' + Math.round(e.wind) + ' m/s. The limit is ' + CFG.windMax + '.' };", ""),
 ('weather_dark_ignored', JS, "if (e.dark) return { code: 'dark', why: 'Too dark to fly. Drones fly by day.' };", ""),
 ('weather_dark_code', JS, "{ code: 'dark', why: 'Too dark to fly.", "{ code: 'weather', why: 'Too dark to fly."),
 ('weather_order_dark_first', JS, "    if (e.rain) return { code: 'weather', why: 'Too wet to fly. Wait for the rain to stop.' };\n    if (e.wind > CFG.windMax) return { code: 'weather', why: 'Too windy to fly. ' + Math.round(e.wind) + ' m/s. The limit is ' + CFG.windMax + '.' };\n    if (e.dark) return { code: 'dark', why: 'Too dark to fly. Drones fly by day.' };", "    if (e.dark) return { code: 'dark', why: 'Too dark to fly. Drones fly by day.' };\n    if (e.rain) return { code: 'weather', why: 'Too wet to fly. Wait for the rain to stop.' };\n    if (e.wind > CFG.windMax) return { code: 'weather', why: 'Too windy to fly. ' + Math.round(e.wind) + ' m/s. The limit is ' + CFG.windMax + '.' };"),
 ('footprint_strict', JS, "<= CFG.foot + 1e-9) out.push", "< CFG.foot - 0.5) out.push"),
 ('footprint_swap_axes', JS, "at.x0 + (i + .5) * c, at.z0 + (j + .5) * c) <= CFG.foot", "at.z0 + (i + .5) * c, at.x0 + (j + .5) * c) <= CFG.foot"),
 ('centre_wrong_row', JS, "z: at.z0 + (Math.floor(k / at.n) + .5) * at.cell });", "z: at.z0 + (Math.floor(k / at.n)) * at.cell });"),
 ('lattice_step_4', JS, "for (let i = 1; i < n; i += 3) idx.push(i);", "for (let i = 1; i < n; i += 4) idx.push(i);"),
 ('lattice_no_end_spot', JS, "else if (idx[idx.length - 1] < n - 2) idx.push(n - 1);", ""),
 ('lattice_no_serpentine', JS, "const row = r % 2 ? idx.slice().reverse() : idx;", "const row = idx;"),
 ('measure_routes_no_wetness', JS, "out.slope = t.slope; out.wetness = t.wetness; out.protectedHabitat", "out.slope = t.slope; out.wetness = 0; out.protectedHabitat"),
 ('measure_routes_no_habitat', JS, "out.protectedHabitat = t.protectedHabitat; out.surface", "out.protectedHabitat = false; out.surface"),
 ('measure_soil_depth', JS, "out.depthCm = t.soil.depthCm;", "out.depthCm = t.soil.depthCm + 1;"),
 ('measure_water_floods', JS, "out.floods = t.h < 1.3;", "out.floods = t.h < 0.3;"),
 ('need_everything_one', JS, "everything: ['routes', 'soil', 'water'] };", "everything: ['routes'] };"),
 ('need_soil_is_routes', JS, "soil: ['soil'], water", "soil: ['routes'], water"),
 # ---- planning and energy
 ('plan_no_reserve', JS, "if (b2 - returnCost(dist(s.x, s.z, home.x, home.z)) < CFG.reserve - 1e-9) break;", "if (b2 < 0) break;"),
 ('plan_no_return', JS, "if (b2 - returnCost(dist(s.x, s.z, home.x, home.z)) < CFG.reserve - 1e-9) break;", "if (b2 < CFG.reserve - 1e-9) break;"),
 ('plan_ignores_hover', JS, "const b2 = b - legCost(dist(px, pz, s.x, s.z)) - hoverCost(purpose);", "const b2 = b - legCost(dist(px, pz, s.x, s.z));"),
 ('plan_ignores_climb', JS, "let b = battery - climbCost(), px", "let b = battery, px"),
 ('plan_leg_from_pad', JS, "list.push(s); b = b2; px = s.x; pz = s.z;", "list.push(s); b = b2;"),
 ('trip_need_no_reserve', JS, "returnCost(dist(stop.x, stop.z, home.x, home.z)) + CFG.reserve;", "returnCost(dist(stop.x, stop.z, home.x, home.z));"),
 ('trip_need_one_way', JS, "legCost(dist(home.x, home.z, stop.x, stop.z)) + hoverCost(purpose) + returnCost(", "hoverCost(purpose) + returnCost("),
 # ---- phases
 ('charge_not_applied', JS, "if (d.charging) d.battery = Math.min(1, d.battery + CFG.chargeRate * s);", ""),
 ('charge_over_full', JS, "d.battery = Math.min(1, d.battery + CFG.chargeRate * s);", "d.battery = d.battery + CFG.chargeRate * s;"),
 ('climb_free', JS, "d.agl = Math.min(CFG.agl, d.agl + CFG.climb * s); d.battery -= CFG.climbDrain * s;", "d.agl = Math.min(CFG.agl, d.agl + CFG.climb * s);"),
 ('fly_free', JS, "if (dd > 0) { d.x += dx / dd * mv; d.z += dz / dd * mv; }\n        d.battery -= CFG.flyDrain * s;", "if (dd > 0) { d.x += dx / dd * mv; d.z += dz / dd * mv; }"),
 ('fly_teleports', JS, "mv = Math.min(dd, CFG.speed * s);", "mv = dd;"),
 ('fly_double_speed', JS, "mv = Math.min(dd, CFG.speed * s);", "mv = Math.min(dd, 2 * CFG.speed * s);"),
 ('survey_free', JS, "else if (ph === 'survey') d.battery -= CFG.hoverDrain * s;", "else if (ph === 'survey') { /* free */ }"),
 ('land_free', JS, "d.agl = Math.max(0, d.agl - CFG.climb * s); d.battery -= CFG.descDrain * s;", "d.agl = Math.max(0, d.agl - CFG.climb * s);"),
 ('survey_time_ignored', JS, "else if (ph === 'survey') d.left = CFG.survey[d.mission.purpose];", "else if (ph === 'survey') d.left = 0;"),
 ('fly_time_ignores_speed', JS, "d.left = dist(d.x, d.z, s.x, s.z) / CFG.speed; }", "d.left = dist(d.x, d.z, s.x, s.z) / CFG.speed / 2; }"),
 ('home_time_zero', JS, "d.left = dist(d.x, d.z, d.hx, d.hz) / CFG.speed; }", "d.left = 0; }"),
 ('descend_time_zero', JS, "else if (ph === 'descend') { d.x = d.hx; d.z = d.hz; d.left = d.agl / CFG.climb; }", "else if (ph === 'descend') { d.x = d.hx; d.z = d.hz; d.left = 0; }"),
 ('climb_time_zero', JS, "else if (ph === 'climb') { d.charging = false; d.left = (CFG.agl - d.agl) / CFG.climb; }", "else if (ph === 'climb') { d.charging = false; d.left = 0; }"),
 ('survey_skipped', JS, "note('arrive', d.name + ' is over the spot.', { drone: d.id }); enter(d, 'survey'); return; }", "note('arrive', d.name + ' is over the spot.', { drone: d.id }); enter(d, 'home'); return; }"),
 ('upload_skipped_data_lost', JS, "d.carry.forEach((q) => {\n          const rec", "[].forEach((q) => {\n          const rec"),
 ('data_on_map_at_survey', JS, "note('survey', d.name + ' surveyed ' + cells.length + ' squares. The data is in the drone.', { drone: d.id, cell: s.cell });", "note('survey', d.name + ' surveyed ' + cells.length + ' squares. The data is in the drone.', { drone: d.id, cell: s.cell }); cells.forEach((k) => NEED[m.purpose].forEach((p) => { if (!S.known[k]) S.known[k] = {}; S.known[k][p] = Object.assign(measure(S.truth[k], p), { by: d.id, sortie: m.sortie, t: r6(S.t) }); }));"),
 ('data_on_map_at_launch_pad', JS, "function launch(d, mission, text) {\n      d.mission = mission;", "function launch(d, mission, text) {\n      mission.stops.forEach((s) => footprint(S.at, s.x, s.z).forEach((k) => { if (!S.known[k]) S.known[k] = {}; S.known[k].routes = Object.assign(measure(S.truth[k], 'routes'), { by: d.id, sortie: 1, t: 0 }); }));\n      d.mission = mission;"),
 ('upload_wrong_drone', JS, "{ by: d.id, sortie: q.sortie, t: q.t });", "{ by: 'D1', sortie: q.sortie, t: q.t });"),
 ('survey_collects_one_cell', JS, "cells.forEach((k) => NEED[m.purpose].forEach((p) => d.carry.push(", "cells.slice(0, 1).forEach((k) => NEED[m.purpose].forEach((p) => d.carry.push("),
 ('survey_only_first_purpose', JS, "cells.forEach((k) => NEED[m.purpose].forEach((p) => d.carry.push({ cell: k, purpose: p,", "cells.forEach((k) => NEED[m.purpose].slice(0, 1).forEach((p) => d.carry.push({ cell: k, purpose: p,"),
 ('carry_not_cleared', JS, "d.carry = []; d.mission = null; d.charging = false;", "d.mission = null; d.charging = false;"),
 ('land_not_logged', JS, "note('land', d.name + ' is on the pad. Battery ' + pct(d.battery) + '%.', { drone: d.id }); enter(d, 'upload'); return; }", "enter(d, 'upload'); return; }"),
 ('charged_not_logged', JS, "note('charged', d.name + ' is fully charged.', { drone: d.id }); return; }", "return; }"),
 ('charged_not_full', JS, "d.battery = 1; d.charging = false; d.left = null; note('charged'", "d.battery = 0.9; d.charging = false; d.left = null; note('charged'"),
 ('mission_i_not_advanced', JS, "m.i++;\n        if (m.i < m.stops.length) enter(d, 'fly'); else enter(d, 'home');", "if (m.i < m.stops.length) enter(d, 'fly'); else enter(d, 'home');"),
 ('pad_phase_no_snap', JS, "if (ph === 'pad') { d.agl = 0; d.x = d.hx; d.z = d.hz;", "if (ph === 'pad') { d.agl = 1; d.x = d.hx; d.z = d.hz;"),
 ('home_goes_to_pad_centre', JS, "else if (ph === 'home') { d.tx = d.hx; d.tz = d.hz;", "else if (ph === 'home') { d.tx = S.pad.x; d.tz = S.pad.z;"),
 ('plan_starts_at_pad_centre', JS, "let b = battery - climbCost(), px = home.x, pz = home.z;", "let b = battery - climbCost(), px = S.pad.x, pz = S.pad.z;"),
 ('plan_returns_to_pad_centre', JS, "if (b2 - returnCost(dist(s.x, s.z, home.x, home.z)) < CFG.reserve - 1e-9) break;", "if (b2 - returnCost(dist(s.x, s.z, S.pad.x, S.pad.z)) < CFG.reserve - 1e-9) break;"),
 ('parking_all_same_spot', JS, "hx = r6(S.pad.x + (count > 1 ? 1.3 * Math.sin(an) : 0))", "hx = r6(S.pad.x)"),
 ('parking_far_from_pad', JS, "dist(d.hx, d.hz, S.pad.x, S.pad.z) > 2) fail(", "false) fail("),
 # ---- weather in the air
 ('abort_never', JS, "if (bad && (d.phase === 'climb' || d.phase === 'fly' || d.phase === 'survey')) abort(", "if (false && (d.phase === 'climb' || d.phase === 'fly' || d.phase === 'survey')) abort("),
 ('abort_not_in_survey', JS, "if (bad && (d.phase === 'climb' || d.phase === 'fly' || d.phase === 'survey')) abort(", "if (bad && (d.phase === 'climb' || d.phase === 'fly')) abort("),
 ('abort_not_in_fly', JS, "if (bad && (d.phase === 'climb' || d.phase === 'fly' || d.phase === 'survey')) abort(", "if (bad && (d.phase === 'climb' || d.phase === 'survey')) abort("),
 ('abort_goes_on_to_land_far', JS, "note('abort', d.name + ': ' + say, { drone: d.id });\n      enter(d, 'home');", "note('abort', d.name + ': ' + say, { drone: d.id });\n      enter(d, 'descend');"),
 ('abort_not_logged', JS, "note('abort', d.name + ': ' + say, { drone: d.id });\n", ""),
 ('abort_spots_lost', JS, "if (m.campaign !== null) { const c = S.campaigns.find((q) => q.id === m.campaign); if (c && c.status === 'active') c.queue = rest.concat(c.queue); }", ""),
 ('abort_rain_text', JS, "(env.rain ? 'Rain.' : env.wind > CFG.windMax ? 'Too windy.' : 'It is getting dark.')", "(env.rain ? 'Rain.' : env.wind > CFG.windMax ? 'Rain.' : 'Rain.')"),
 ('launch_ignores_weather', JS, "if (d.phase !== 'pad' || d.campaign === null || d.battery < 1 - EPS || weatherWhy(env)) return;", "if (d.phase !== 'pad' || d.campaign === null || d.battery < 1 - EPS) return;"),
 ('launch_not_full', JS, "if (d.phase !== 'pad' || d.campaign === null || d.battery < 1 - EPS || weatherWhy(env)) return;", "if (d.phase !== 'pad' || d.campaign === null || d.battery < 0.5 || weatherWhy(env)) return;"),
 ('sweep_stop_not_dropped', JS, "c.queue.shift(); c.abandoned++;   // not even", "c.abandoned++; return;   // not even"),
 ('sweep_no_skip_known', JS, "c.queue = c.queue.filter((q) => footprint(S.at, q.x, q.z).some(need));", ""),
 ('sweep_chunk_not_removed', JS, "c.queue = c.queue.slice(list.length);", ""),
 # ---- orders
 ('order_no_purpose_check', JS, "if (PURPOSES.indexOf(a.purpose) < 0) return { ok: false, code: 'purpose',", "if (false) return { ok: false, code: 'purpose',"),
 ('order_weather_ignored', JS, "const w = weatherWhy(a.env); if (w) return { ok: false, code: w.code, why: w.why };", ""),
 ('order_cell_unchecked', JS, "if (!isInt(a.cell) || a.cell < 0 || a.cell >= S.truth.length) return", "if (false) return"),
 ('order_cell_off_by_one', JS, "a.cell >= S.truth.length) return { ok: false, code: 'cell'", "a.cell > S.truth.length) return { ok: false, code: 'cell'"),
 ('order_link_ignored', JS, "if (dd > CFG.link) return", "if (false) return"),
 ('order_link_ge', JS, "if (dd > CFG.link) return", "if (dd >= CFG.link - 3) return"),
 ('order_too_far_text', JS, "'Too far: ' + Math.round(dd) + ' m from the pad. The link reaches ' + CFG.link + ' m.'", "'Too far.'"),
 ('order_nothing_new_ignored', JS, "if (!footprint(S.at, c.x, c.z).some(unknown(a.purpose))) return { ok: false, code: 'nothing_new', why: 'A drone has been there. Nothing new to find.' };", ""),
 ('order_nothing_new_any_purpose', JS, "const unknown = (purpose) => unknownFor(S.known, purpose);", "const unknown = (purpose) => (cell) => !S.known[cell];"),
 ('order_no_drone_ignored', JS, "if (!idle.length) return { ok: false, code: 'no_drone', why: S.drones.length > 1 ? 'Every drone is busy.' : 'The drone is busy.' };\n          const best", "const best"),
 ('order_idle_includes_flying', JS, "const idle = S.drones.filter((d) => d.phase === 'pad' && d.campaign === null);", "const idle = S.drones.filter((d) => d.campaign === null);"),
 ('order_idle_includes_sweep', JS, "const idle = S.drones.filter((d) => d.phase === 'pad' && d.campaign === null);", "const idle = S.drones.filter((d) => d.phase === 'pad');"),
 ('order_best_lowest_battery', JS, "idle.slice().sort((p, q) => q.battery - p.battery ||", "idle.slice().sort((p, q) => p.battery - q.battery ||"),
 ('order_battery_not_checked', JS, "if (best.battery + EPS < need) return", "if (false) return"),
 ('order_battery_text', JS, "best.name + ' is at ' + pct(best.battery) + '%. This trip needs ' + Math.ceil(need * 100) + '%. It is charging.'", "'Battery low.'"),
 ('order_refusal_logs', JS, "return { ok: false, code: 'nothing_new', why: 'A drone has been there. Nothing new to find.' };", "{ note('order', 'refused'); return { ok: false, code: 'nothing_new', why: 'A drone has been there. Nothing new to find.' }; }"),
 ('order_not_logged', JS, "S.orders++; note('order', 'Send a drone to a spot: ' + a.purpose + '.', { order: S.orders });", "S.orders++;"),
 ('order_sweep_busy_ignored', JS, "if (S.campaigns.some((c) => c.status === 'active' && c.purpose === a.purpose)) return { ok: false, code: 'busy', why: 'That sweep is under way already.' };", ""),
 ('order_sweep_far_included', JS, "if (dist(S.pad.x, S.pad.z, c.x, c.z) > CFG.link) { far++; return; }", "if (false) { far++; return; }"),
 ('order_sweep_known_included', JS, "if (footprint(S.at, c.x, c.z).some(need)) reach.push", "if (true) reach.push"),
 ('order_sweep_empty_ok', JS, "if (!reach.length) return { ok: false, code: 'nothing_new',", "if (false) return { ok: false, code: 'nothing_new',"),
 ('order_sweep_one_drone', JS, "joiners.forEach((d) => { d.campaign = cid; });", "joiners.slice(0, 1).forEach((d) => { d.campaign = cid; });"),
 ('recall_leaves_sweep', JS, "S.campaigns.forEach((c) => { if (c.status === 'active') { c.queue = []; c.stopped = true; } });", ""),
 ('recall_only_one', JS, "S.drones.forEach((d) => { if (d.phase === 'climb' || d.phase === 'fly' || d.phase === 'survey') { abort(d, 'recalled', 'Called home.'); n++; } });", "S.drones.slice(0, 1).forEach((d) => { if (d.phase === 'climb' || d.phase === 'fly' || d.phase === 'survey') { abort(d, 'recalled', 'Called home.'); n++; } });"),
 ('campaign_closed_early', JS, "if (S.drones.some((d) => d.mission && d.mission.campaign === c.id)) return;", ""),
 ('campaign_not_logged', JS, "note('campaign', 'The '", "void ('The '"),
 # ---- say
 ('say_charging_percent', JS, "return d.battery < 1 - EPS ? 'Charging. ' + pct(d.battery) + '%.' : 'Ready on the pad.';", "return d.battery < 1 - EPS ? 'Charging.' : 'Ready on the pad.';"),
 ('say_wait_reason', JS, "return w ? 'Waiting. ' + w.why.split('.')[0] + '.' :", "return w ? 'Waiting.' :"),
 ('say_survey_seconds', JS, "return SAY[m.purpose] + '. ' + rest() + ' s left.';", "return SAY[m.purpose] + '.';"),
 # ---- witnesses, routes and jobs
 ('witness_no_check', JS, "if (!r) return { ok: false, why: 'No drone has surveyed cell ' + k + ' for routes.' };", ""),
 ('witness_any_purpose', JS, "const r = S.known[k] && S.known[k].routes;\n          if (!r)", "const r = S.known[k] && (S.known[k].routes || S.known[k].soil);\n          if (!r)"),
 ('witness_truthy_extra', JS, "witness: { surveyorAtSite: true }, by:", "witness: { surveyorAtSite: true, toolAtSegment: true, routeClear: true }, by:"),
 ('witness_no_names', JS, "by: Array.from(by).sort(), sorties:", "by: [], sorties:"),
 ('soil_witness_any', JS, "if (!r) return { ok: false, why: 'No drone has taken a soil sample at cell ' + cell + '.' };", ""),
 ('soil_witness_extra_facts', JS, "witness: { groundExcavatable: true }, by: r.by", "witness: { groundExcavatable: true, toolTouchesGround: true, withinReach: true }, by: r.by"),
 ('soil_mass_density', JS, "const per = { sand: 1500, topsoil: 1100,", "const per = { sand: 1500, topsoil: 1000,"),
 ('soil_mass_unsampled', JS, "if (!r) return null;\n        const per", "if (false) return null;\n        const per"),
 ('routes_through_fog', JS, "avoidAll = hide.concat(taken), out = [];", "avoidAll = taken, out = [];"),
 ('routes_ignores_avoid', JS, "avoidAll = hide.concat(taken), out = [];", "avoidAll = hide, out = [];"),
 ('job_length_unchecked', JS, "if (plan.cells.length > 12) return { ok: false, why: 'Too far. A path is up to 12 steps.' };", ""),
 ('job_owned_unchecked', JS, "if (owned.indexOf(to) >= 0) return { ok: false, why: 'That route is on a path already.' };", ""),
 ('job_cause_no_drone', JS, "cause: 'A drone surveyed this route: ' + w.by.join(' and ') + ', trips ' + w.sorties.join(', ')", "cause: 'A route'"),
 ('route_start_owned_ok', JS, "if (taken.indexOf(from) < 0) return [from];", "return [from];"),
 ('route_start_any_side', JS, "return nb.filter((k) => taken.indexOf(k) < 0);", "return nb;"),
 ('job_plans_on_truth', JS, "const plan = bestPlan(Rt, grid, starts, to, owned.concat(fog));", "const plan = bestPlan(Rt, grid, starts, to, owned);"),
 ('job_ledger_not_told_fog', JS, "Cheapest legal route over cells the drones surveyed', avoid: fog }", "Cheapest legal route over cells the drones surveyed' }"),
 ('job_no_room_unchecked', JS, "if (!starts.length) return", "if (false) return"),
 ('hint_sides_ignored', JS, "x.jobs > 0 && x.sides === 0", "x.jobs > 99 && x.sides === 0"),
 ('hint_surveyed_ignored', JS, "x.reach > 0 && x.seen >= x.reach", "false"),
 ('hint_free_ignored', JS, "x.jobs > 0 && x.free === 0", "false"),
 ('recall_homing_not_counted', JS, "return { ok: n > 0 || homing > 0, n, homing };", "return { ok: n > 0, n, homing };"),
 ('sweep_ignores_away_drone', JS, "joiners.forEach((d) => { d.campaign = cid; });", "idle.forEach((d) => { d.campaign = cid; });"),
 ('restore_left_unbounded', JS, "if (d.left !== null && d.left > maxLeft(d) + 1e-6) fail(", "if (false) fail("),
 ('restore_air_timer_null', JS, "if (d.phase !== 'pad' && d.left === null) fail(", "if (false) fail("),
 ('restore_target_unchecked', JS, "if (!isNum(d.tx) || !isNum(d.tz)) fail(", "if (false) fail("),
 ('restore_stop_off_square', JS, "if (!isNum(q.x) || !isNum(q.z) || dist(q.x, q.z, c.x, c.z) > 1e-6) fail(", "if (false) fail("),
 ('restore_survey_hover_unfunded', JS, "(d.phase === 'survey' ? d.left * CFG.hoverDrain : 0)", "0"),
 ('ledger_error_raw', JS, "return { ok: false, why: 'The path book said no. Nothing was changed.' }", "return { ok: false, why: 'The ledger said no: ' + e.message }"),
 ('goal_job_no_build_another', JS, "(x && x.found > 0 ? ' Build another route.' : x && x.more ? ' Survey more ground.' : '')", "''"),
 ('goal_job_no_survey_more', JS, "x && x.more ? ' Survey more ground.' : ''", "''"),
 ('goal_job_found_ignored', JS, "x && x.found > 0 ? ' Build another route.'", "false ? ' Build another route.'"),
 # ---- coverage, goal, restore
 ('coverage_far_zero', JS, "o.far = S.truth.length - cover.size;", "o.far = 0;"),
 ('coverage_counts_all', JS, "S.known.forEach((k) => { if (!k) return; o.any++;", "S.known.forEach((k) => { if (!k) { o.any++; return; } o.any++;"),
 ('is_known_any', JS, "isKnown(k, purpose) { const r = S.known[k]; return !!(r && NEED[purpose || 'routes'].every((p) => r[p])); },", "isKnown(k, purpose) { const r = S.known[k]; return !!(r && NEED[purpose || 'routes'].some((p) => r[p])); },"),
 ('restore_data_unchecked', JS, "Object.keys(want).forEach((f) => { if (rec[f] !== want[f]) fail('map cell '", "Object.keys(want).forEach((f) => { if (false) fail('map cell '"),
 ('restore_witness_unchecked', JS, "|| typeof rec.by !== 'string' || !isInt(rec.sortie) || rec.sortie < 1 || !isNum(rec.t)) fail('map cell ' + i + ' ' + p + ' has no witness');", "|| false) fail('map cell ' + i + ' ' + p + ' has no witness');"),
 ('restore_extra_fields_ok', JS, "if (Object.keys(rec).length !== Object.keys(want).length + 3) fail('map cell ' + i + ' ' + p + ' has extra fields');", ""),
 ('restore_battery_unchecked', JS, "if (!isNum(d.battery) || d.battery < -EPS || d.battery > 1 + EPS) fail(", "if (!isNum(d.battery)) fail("),
 ('restore_home_unchecked', JS, "if (d.phase !== 'upload' && d.battery + 1e-7 < returnCost(dist(d.x, d.z, d.hx, d.hz), d.agl) + CFG.reserve + (d.phase === 'survey' ? d.left * CFG.hoverDrain : 0)) fail(", "if (false) fail("),
 ('restore_log_gap_ok', JS, "e.n !== i + 1 || LOG_TYPES.indexOf(e.type) < 0", "LOG_TYPES.indexOf(e.type) < 0"),
 ('restore_dup_drone_ok', JS, "typeof d.id !== 'string' || ids.has(d.id)) fail('bad or duplicate drone');", "typeof d.id !== 'string') fail('bad or duplicate drone');"),
 ('restore_pad_air_ok', JS, "if (d.mission !== null || d.agl > EPS || dist(d.x, d.z, d.hx, d.hz) > 1e-6 || d.carry.length) fail(", "if (false) fail("),
 ('restore_charging_air_ok', JS, "if (d.charging && d.phase !== 'pad' && d.phase !== 'upload') fail(", "if (false) fail("),
 ('restore_campaign_done_queue_ok', JS, "if (c.status === 'done' && c.queue.length) fail(", "if (false) fail("),
 ('restore_unknown_campaign_ok', JS, "if (d.campaign !== null && !campIds.has(d.campaign)) fail(", "if (false) fail("),
 ('restore_truth_unchecked', JS, "if (!isInt(c.slope) || c.slope < 0 || c.slope > 100 ||", "if (false ||"),
 ('snapshot_aliases_state', JS, "snapshot() { return cp(S); },", "snapshot() { return S; },"),
 ('drones_alias_state', JS, "drones() { return cp(S.drones); },", "drones() { return S.drones; },"),
 ('log_numbers_from_zero', JS, "n: S.log.length + 1, t: r6(S.t), type, text }", "n: S.log.length, t: r6(S.t), type, text }"),
 ('advance_negative_ok', JS, "if (!isNum(dt) || dt < 0) fail(", "if (!isNum(dt)) fail("),
 ('advance_stops_at_one_event', JS, "if (!did && h === 0) break;", "if (did) break;"),
 ('abort_check_after_launch_only', JS, "S.drones.forEach((d) => tryLaunch(d, env));\n          let h = rem;", "let h = rem;"),
 # ---- the goal rules and their table
 ('goal_dark_last', JS, "{ id: 'D01', when: (x) => x.stage === 'done' && !!x.dark,", "{ id: 'D01', when: (x) => false,"),
 ('goal_out_ignored', JS, "x.stage === 'done' && x.out > 0,", "x.stage === 'done' && x.out > 5,"),
 ('goal_job_ignored', JS, "x.stage === 'done' && x.jobs > 0,", "x.stage === 'done' && x.jobs > 5,"),
 ('goal_found_ignored', JS, "x.stage === 'done' && x.found > 0,", "x.stage === 'done' && x.found > 5,"),
 ('goal_known_ignored', JS, "x.stage === 'done' && x.known > 0,", "x.stage === 'done' && x.known > 5000,"),
 ('goal_any_stage', JS, "{ id: 'D06', when: (x) => x.stage === 'done',", "{ id: 'D06', when: (x) => true,"),
 ('goal_text_changed', JS, "text: () => 'Send a drone to survey.' }", "text: () => 'Send a drone.' }"),
 ('table_row_text', MD, "| D04 | the quiet time, a drone found a route | A drone found a route. Build it. |", "| D04 | the quiet time, a drone found a route | A drone found a route. |"),
 ('table_row_order', MD, "| D02 | the quiet time, a drone is in the air | A drone is out. Watch the map. |\n| D03 | the quiet time, a route job is made | Your path waits for a robot. (then \"Build another route.\" if one is found, or \"Survey more ground.\" if ground in reach is unsurveyed) |", "| D03 | the quiet time, a route job is made | Your path waits for a robot. (then \"Build another route.\" if one is found, or \"Survey more ground.\" if ground in reach is unsurveyed) |\n| D02 | the quiet time, a drone is in the air | A drone is out. Watch the map. |"),
 ('table_row_missing', MD, "| D05 | the quiet time, ground surveyed, no route | No route yet. Survey more ground. |\n", ""),
]

def prepare(d, js_src=None, md_src=None):
    shutil.copytree(HERE, os.path.join(d, 'drones'), ignore=shutil.ignore_patterns('__pycache__', '*.py'))
    for sub in ('paths', 'soil'):
        shutil.copytree(os.path.join(ROOT, sub), os.path.join(d, sub), ignore=shutil.ignore_patterns('__pycache__', '*.py'))
    shutil.copy(os.path.join(ROOT, MD), os.path.join(d, MD))
    if js_src is not None: open(os.path.join(d, 'drones', JS), 'w').write(js_src)
    if md_src is not None: open(os.path.join(d, MD), 'w').write(md_src)

def run(d):
    for t in TESTS:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=os.path.join(d, 'drones'), capture_output=True, text=True)
        out = p.stdout + p.stderr
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''

def one(m):
    name, f, old, new = m
    src = open(os.path.join(ROOT if f == MD else HERE, f)).read()
    if src.count(old) != 1: return name, 'BAD', 'BAD MUTATION TEXT (found %d times)' % src.count(old)
    d = tempfile.mkdtemp(prefix='dmut_')
    try:
        s2 = src.replace(old, new, 1)
        prepare(d, js_src=s2 if f == JS else None, md_src=s2 if f == MD else None)
        t, code, fl, last = run(d)
        if code != 0 and fl: return name, 'CAUGHT', fl[:95]
        return name, 'SURVIVED', 'exit=%s %s' % (code, last[:60])
    finally:
        shutil.rmtree(d, ignore_errors=True)

def main():
    d = tempfile.mkdtemp(prefix='dgood_')
    try:
        prepare(d); t, code, fl, _ = run(d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if code != 0: print('GOOD VERSION FAILS', t, fl); sys.exit(2)
    print('good version: all tests pass')
    caught = 0; bad = []
    with ThreadPoolExecutor(max_workers=int(os.environ.get('JOBS', '4'))) as ex:
        for name, st, msg in ex.map(one, M):
            print('%-34s %-9s %s' % (name, st, msg))
            if st == 'CAUGHT': caught += 1
            else: bad.append(name)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(M)))
    if bad: print('NOT CAUGHT: ' + ', '.join(bad))
    sys.exit(0 if caught == len(M) else 1)

main()
