#!/usr/bin/env python3
"""Mutant check for cart/cart_model.js. Copies cart/ to a temp dir, applies one deliberate break at a time,
and demands a plain 'FAIL:' line from the locked test (tests/test_cart.js). Every mutant must be caught.
A mutant whose old text is not in the model exactly once is STALE: the run ends with exit 2 (a stale pattern proves nothing).
Run: python3 cart/mutants.py [-v] [name ...]        python3 cart/mutants.py --stale-selftest   (must exit 2)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
D = lambda old: (old, '')            # the rule is simply removed

# (name, old text (must occur exactly once), new text)
M = [
 # ---- constants ----
 ('cap_three', "CAP: 2,", "CAP: 3,"),
 ('wrap_half_ok', "WRAP: .9,", "WRAP: .5,"),
 ('test_hold_zero', "TEST_HOLD: .6,", "TEST_HOLD: 0,"),
 ('loaded_as_fast_as_empty', "V_EMPTY: .9, V_LOADED: .5,", "V_EMPTY: .9, V_LOADED: .9,"),
 ('tongue_band_open_low', "TONGUE_MIN: .04,", "TONGUE_MIN: -9,"),
 ('tongue_band_open_high', "TONGUE_MAX: .2,", "TONGUE_MAX: 9,"),
 ('skew_loose', "SKEW: .05,", "SKEW: .5,"),
 ('spring_zero', "SPRING: .0016,", "SPRING: 0,"),
 ('rear_bunk_ahead_of_axle', "REAR: -.55,", "REAR: .55,"),
 # ---- adding ----
 ('robot_dup', ) + D("need(!L.robots[o.id], 'duplicate', o.id); "),
 ('robot_no_endmax', ) + D("need(num(o.endMax) && o.endMax > 0, 'bad_witness', 'endMax');"),
 ('robot_tows_by_default', "tow: o.tow === true,", "tow: true,"),
 ('timber_dup', ) + D("need(!L.timbers[o.id], 'duplicate', o.id);\n"),
 ('timber_unmeasured', ) + D("need(num(o.len) && o.len > 0 && num(o.mass) && o.mass > 0 && num(o.wid) && o.wid > 0, 'bad_witness', 'len, wid, mass');"),
 ('heap_dup', "need(!L.heaps[o.id], 'duplicate', o.id); L.heaps[o.id]", "L.heaps[o.id]"),
 ('bearers_one_ok', "need(w.n >= 2 && Math.abs(w.slope) <= C.SLOPE_MAX,", "need(w.n >= 1 && Math.abs(w.slope) <= C.SLOPE_MAX,"),
 ('bearers_slope_ignored', "need(w.n >= 2 && Math.abs(w.slope) <= C.SLOPE_MAX,", "need(w.n >= 2,"),
 ('bearers_slope_one_sided', "need(w.n >= 2 && Math.abs(w.slope) <= C.SLOPE_MAX,", "need(w.n >= 2 && w.slope <= C.SLOPE_MAX,"),
 ('bearers_not_recorded', "h.bearers = w.n; say(", "say("),
 # ---- close ----
 ('close_hands_full', "need(!r.grip, 'hands_full', rid); need(!tb.ends[e].tool", "need(!tb.ends[e].tool"),
 ('close_end_taken', ) + D("need(!tb.ends[e].tool, 'end_taken', tid + ' ' + e);"),
 ('close_while_hitched', ) + D("need(L.cart.latched !== rid, 'hands_full', rid + ' is hitched to the cart');"),
 ('close_moving_robot', ) + D("need(w.still === true, 'not_still');"),
 ('close_gap_ignored', ) + D("need(Math.abs(w.gap) <= C.CONTACT, 'not_at_end', 'gap ' + w.gap);"),
 ('close_gap_one_sided', "need(Math.abs(w.gap) <= C.CONTACT, 'not_at_end'", "need(w.gap <= C.CONTACT, 'not_at_end'"),
 ('close_wrap_ignored', ) + D("need(w.wrap >= C.WRAP, 'not_round', 'wrap ' + w.wrap);"),
 ('close_weight_ignored', ) + D("need(tb.mass / 2 <= r.endMax, 'too_heavy', tb.mass / 2 + ' kg');"),
 ('close_on_strapped', ) + D("need(!(bunkOf(tb.ends[e].rest) && L.cart.straps.some(Boolean)), 'strapped');\n"),
 ('close_takes_weight_at_once', "tb.ends[e].tool = rid; tb.ends[e].tested = false;", "tb.ends[e].tool = rid; tb.ends[e].tested = true; tb.ends[e].lifted = true;"),
 ('close_bad_end_name', "need(tb && ENDS.includes(e), 'unknown', tid + ' ' + e);", "need(tb, 'unknown', tid + ' ' + e);"),
 # ---- test lift ----
 ('test_twice', ) + D(" need(!h.E.tested, 'already_tested');"),
 ('test_other_end_loose', ) + D("need(h.O.lifted ? h.O.tested && !!h.O.tool : !!h.O.rest, 'other_end_loose');"),
 ('test_tiny_rise_ok', ) + D("need(w.rise >= C.TEST_MIN, 'no_test_lift', 'rise ' + w.rise);"),
 ('test_big_rise_ok', ) + D("need(w.rise <= C.TEST_MAX, 'test_too_big', 'rise ' + w.rise);"),
 ('test_not_held_ok', ) + D("need(w.held >= C.TEST_HOLD, 'test_too_short', 'held ' + w.held);"),
 ('test_slip_ok', "need(Math.abs(w.slip) <= C.SLIP, 'slipped', 'slip ' + w.slip);\n  h.E.tested", "\n  h.E.tested"),
 ('test_slip_one_sided', "need(Math.abs(w.slip) <= C.SLIP, 'slipped', 'slip ' + w.slip);\n  h.E.tested", "need(w.slip <= C.SLIP, 'slipped', 'slip ' + w.slip);\n  h.E.tested"),
 ('test_end_stays_on_ground', "h.E.tested = true; h.E.lifted = true;", "h.E.tested = true;"),
 ('test_without_closed_tool', "need(r.grip, 'not_closed', rid);", ""),
 # ---- lift ----
 ('lift_without_test', ) + D("need(h.E.tested && h.E.lifted, 'no_test_lift'); "),
 ('lift_slip_ok', "need(Math.abs(w.slip) <= C.SLIP, 'slipped', 'slip ' + w.slip); need(w.rise >= C.CLEAR", "need(w.rise >= C.CLEAR"),
 ('lift_low_ok', ) + D("need(w.rise >= C.CLEAR, 'not_clear', 'rise ' + w.rise);"),
 ('lift_out_between_stakes', ) + D("if (fb) need(!L.cart.stakes[fb + ':L'] || !L.cart.stakes[fb + ':R'], 'stake_in_way', fb);"),
 ('lift_not_recorded', "h.E.raised = true; say(", "say("),
 # ---- set on ----
 ('set_not_lifted', ) + D("need(h.E.lifted, 'not_lifted'); "),
 ('set_gap_ignored', ) + D("need(Math.abs(w.gap) <= C.SEAT, 'not_seated', 'gap ' + w.gap);"),
 ('set_unknown_bunk', ) + D("need(BUNKS.includes(bk), 'unknown', where); "),
 ('set_bunk_unraised', "need(BUNKS.includes(bk), 'unknown', where); need(h.E.raised, 'not_clear');", "need(BUNKS.includes(bk), 'unknown', where);"),
 ('set_on_moving_cart', "need(h.E.raised, 'not_clear'); need(!K.moving, 'cart_moving');", "need(h.E.raised, 'not_clear');"),
 ('set_on_loose_cart', ) + D("need(steady(L), 'cart_loose');"),
 ('set_through_stake', ) + D("need(!K.stakes[bk + ':' + w.side], 'stake_in_way', bk + ' ' + w.side);"),
 ('set_side_unmeasured', "need(num(w.lat) && (w.side === 'L' || w.side === 'R'), 'bad_witness', 'lat, side');", "need(num(w.lat), 'bad_witness', 'lat, side'); w.side = w.side || 'L';"),
 ('set_same_bunk', ) + D("need(!(bunkOf(h.O.rest) === bk && !h.O.lifted), 'same_bunk');"),
 ('set_bunk_full', "need(touchingCart(L).filter(tb => tb !== h.tb && ENDS.some(e => !tb.ends[e].lifted && bunkOf(tb.ends[e].rest) === bk)).length < C.CAP, 'bunk_full');", ""),
 ('set_span_ignored', ) + D("need(w.along - h.tb.len / 2 <= C.REAR - C.OVERHANG_MIN && w.along + h.tb.len / 2 >= C.FRONT + C.OVERHANG_MIN, 'too_short_span', 'centre at ' + w.along);"),
 ('set_span_rear_only', "need(w.along - h.tb.len / 2 <= C.REAR - C.OVERHANG_MIN && w.along + h.tb.len / 2 >= C.FRONT + C.OVERHANG_MIN,", "need(w.along - h.tb.len / 2 <= C.REAR - C.OVERHANG_MIN,"),
 ('set_span_front_only', "need(w.along - h.tb.len / 2 <= C.REAR - C.OVERHANG_MIN && w.along + h.tb.len / 2 >= C.FRONT + C.OVERHANG_MIN,", "need(w.along + h.tb.len / 2 >= C.FRONT + C.OVERHANG_MIN,"),
 ('set_along_unmeasured', "need(num(w.along), 'bad_witness', 'along'); ", ""),
 ('set_along_not_kept', "along = w.along; }", "along = .2; }"),
 ('set_lat_not_kept', "h.E.lat = bk ? w.lat : 0;", "h.E.lat = 0;"),
 ('set_no_bearers', ) + D("need(L.heaps[hp].bearers >= 2, 'no_bearers', hp);"),
 ('set_unknown_heap', "need(L.heaps[hp], 'unknown', hp); need(L.heaps[hp].bearers >= 2, 'no_bearers', hp);", "need(!L.heaps[hp] || L.heaps[hp].bearers >= 2, 'no_bearers', hp);"),
 ('set_anywhere', ) + D("need(where === 'ground', 'unknown', where);"),
 ('set_keeps_end_in_air', "h.E.rest = where; h.E.lifted = false;", "h.E.rest = where;"),
 # ---- open ----
 ('open_in_air', ) + D("need(!h.E.lifted, 'would_drop');"),
 ('open_unmeasured', ) + D(" need(w && num(w.clear), 'bad_witness');"),
 ('open_keeps_grip', "h.r.grip = null; h.E.tool = null;", "h.E.tool = null;"),
 ('open_keeps_end_claim', "h.r.grip = null; h.E.tool = null;", "h.r.grip = null;"),
 # ---- stakes ----
 ('stake_unknown', ) + D("need(STAKES.includes(sid), 'unknown', sid); "),
 ('stake_while_moving', "need(STAKES.includes(sid), 'unknown', sid); need(!K.moving, 'cart_moving');", "need(STAKES.includes(sid), 'unknown', sid);"),
 ('stake_same_state', ) + D(" need(K.stakes[sid] !== !!on, 'state', sid + ' is already ' + (on ? 'in' : 'out'));"),
 ('stake_out_when_strapped', ) + D("if (!on) need(!K.straps.some(Boolean), 'strapped');"),
 ('stake_in_through_timber', "need(sgn * E.lat + tb.wid / 2 <= C.BUNK_HALF + 1e-9, 'lopsided',", "need(true, 'lopsided',"),
 ('stake_not_recorded', "K.stakes[sid] = !!on; say(", "say("),
 # ---- straps ----
 ('strap_unknown', ) + D("need(i === 0 || i === 1, 'unknown', 'strap ' + i); "),
 ('strap_same_state', ) + D("need(K.straps[i] !== !!on, 'state', 'strap ' + i + ' is already ' + (on ? 'on' : 'off'));"),
 ('unstrap_while_moving', ) + D("need(!K.moving, 'cart_moving', 'no unstrap while moving'); "),
 ('unstrap_not_recorded', "K.straps[i] = false; say(", "say("),
 ('strap_empty_cart', ) + D("need(onCart(L).length > 0, 'no_load'); "),
 ('strap_half_loaded', ) + D("need(touchingCart(L).length === onCart(L).length, 'half_loaded');\n"),
 ('strap_tool_on_load', ) + D("need(!onCart(L).some(tb => ENDS.some(e => tb.ends[e].tool)), 'tool_on_load'); "),
 ('strap_stakes_out', ) + D("need(STAKES.every(s => K.stakes[s]), 'stakes_out'); "),
 ('strap_lopsided', ) + D("need(!lopsided(L).length, 'lopsided', lopsided(L).join(' '));"),
 ('strap_slack', "w.over === true && w.tension >= C.STRAP_MIN, 'strap_loose'", "w.over === true, 'strap_loose'"),
 ('strap_not_over', "need(w && num(w.tension) && w.over === true &&", "need(w && num(w.tension) &&"),
 ('strap_not_recorded', "K.straps[i] = true; say(", "say("),
 # ---- hitch ----
 ('latch_no_tow_hitch', ) + D("need(r.tow, 'cannot_tow', rid); "),
 ('latch_taken', ) + D("need(!K.latched, 'state', 'the hitch is taken'); "),
 ('latch_hands_full', "need(!r.grip, 'hands_full', rid); need(w && num(w.gap)", "need(w && num(w.gap)"),
 ('latch_gap_ignored', "need(w && num(w.gap) && Math.abs(w.gap) <= C.HITCH_GAP, 'no_hitch');", "need(true, 'no_hitch');"),
 ('latch_not_recorded', "K.latched = rid; say(", "say("),
 ('unlatch_not_latched', ) + D("need(K.latched === rid, 'not_latched'); "),
 ('unlatch_pinned', ) + D("need(!K.pinned, 'pinned'); "),
 ('unlatch_jack_up', "need(!K.pinned, 'pinned'); need(K.jack === 'down', 'jack_up');", "need(!K.pinned, 'pinned');"),
 ('unlatch_moving', "const K = L.cart, r = L.robots[rid]; need(r, 'unknown', rid); need(!K.moving, 'cart_moving');", "const K = L.cart, r = L.robots[rid]; need(r, 'unknown', rid);"),
 ('unlatch_not_recorded', "K.latched = null; say(", "say("),
 ('chain_unknown', ) + D("need(i === 0 || i === 1, 'unknown', 'chain ' + i); "),
 ('chain_while_moving', "need(i === 0 || i === 1, 'unknown', 'chain ' + i); need(!K.moving, 'cart_moving');", "need(i === 0 || i === 1, 'unknown', 'chain ' + i);"),
 ('chain_same_state', ) + D(" need(K.chains[i] !== !!on, 'state', 'chain ' + i);"),
 ('chain_unlatched', "if (on) { need(K.latched, 'not_latched'); need(w && w.crossed === true, 'chains_uncrossed'); }", "if (on) { need(w && w.crossed === true, 'chains_uncrossed'); }"),
 ('chain_uncrossed_ok', "if (on) { need(K.latched, 'not_latched'); need(w && w.crossed === true, 'chains_uncrossed'); }", "if (on) { need(K.latched, 'not_latched'); }"),
 ('chain_not_recorded', "K.chains[i] = !!on; say(", "say("),
 ('unlatch_chained', ) + D("need(!K.chains.some(Boolean), 'chained'); "),
 ('go_chain_off', ) + D("if (!K.chains[0] || !K.chains[1]) return q('chain_off'); "),
 ('go_one_chain_enough', "if (!K.chains[0] || !K.chains[1]) return q('chain_off');", "if (!K.chains[0] && !K.chains[1]) return q('chain_off');"),
 ('audit_chain', "bad.push('a safety chain is hooked to nothing');", "void 0;"),
 ('pin_open_hitch', "if (on) need(K.latched, 'not_latched'); else", "if (on) need(true, 'not_latched'); else"),
 ('pin_out_jack_up', "else need(K.jack === 'down', 'jack_up');", "else need(true, 'jack_up');"),
 ('pin_same_state', ) + D(" need(K.pinned !== !!on, 'state', 'pin');"),
 ('pin_while_moving', "const K = L.cart; need(!K.moving, 'cart_moving'); need(K.pinned !== !!on, 'state', 'pin');", "const K = L.cart; need(K.pinned !== !!on, 'state', 'pin');"),
 ('jack_same_state', ) + D(" need((K.jack === 'up') !== !!up, 'state', 'jack');"),
 ('jack_while_moving', "const K = L.cart; need(!K.moving, 'cart_moving'); need((K.jack === 'up') !== !!up, 'state', 'jack');", "const K = L.cart; need((K.jack === 'up') !== !!up, 'state', 'jack');"),
 ('jack_up_unlatched', "if (up) { need(K.latched, 'not_latched'); need(K.pinned, 'not_pinned'); }", "if (up) { need(K.pinned, 'not_pinned'); }"),
 ('jack_up_unpinned', "if (up) { need(K.latched, 'not_latched'); need(K.pinned, 'not_pinned'); }", "if (up) { need(K.latched, 'not_latched'); }"),
 # ---- travel ----
 ('go_unlatched', ) + D("if (!K.latched) return q('not_latched'); "),
 ('go_unpinned', ) + D("if (!K.pinned) return q('not_pinned'); "),
 ('go_jack_down', ) + D("if (K.jack !== 'up') return q('jack_down');"),
 ('go_half_loaded', ) + D("if (touch.length !== on.length) return q('half_loaded'); "),
 ('go_tool_on_load', ) + D("if (on.some(tb => ENDS.some(e => tb.ends[e].tool))) return q('tool_on_load');"),
 ('go_stakes_out', ) + D("if (!STAKES.every(s => K.stakes[s])) return q('stakes_out');"),
 ('go_lopsided', ) + D("if (lopsided(L).length) return q('lopsided'); "),
 ('go_strap_forgotten', ) + D("if (!K.straps[0] || !K.straps[1]) return q('strap_off');"),
 ('go_one_strap_enough', "if (!K.straps[0] || !K.straps[1]) return q('strap_off');", "if (!K.straps[0] && !K.straps[1]) return q('strap_off');"),
 ('go_front_strap_unchecked', "if (!K.straps[0] || !K.straps[1]) return q('strap_off');", "if (!K.straps[0]) return q('strap_off');"),
 ('go_tail_heavy', ) + D("if (ld.tongue < C.TONGUE_MIN) return q('tail_heavy'); "),
 ('go_nose_heavy', ) + D("if (ld.tongue > C.TONGUE_MAX) return q('nose_heavy'); "),
 ('depart_unchecked', "const w = whyNotGo(L); if (w) refuse(w[1]);", ""),
 ('depart_twice', ) + D("need(!K.moving, 'state', 'already on a journey'); "),
 ('depart_not_moving', "K.moving = true; K.v = 0; K.trips++;", "K.v = 0; K.trips++;"),
 ('depart_not_carried', " for (const tb of onCart(L)) tb.carried = true;", ""),
 ('move_parked', "need(K.moving, 'not_moving'); need(num(dt)", "need(num(dt)"),
 ('move_unmeasured', "need(num(dt) && dt > 0 && num(v) && v >= 0, 'bad_witness');", "v = v || 0;"),
 ('move_backwards', "num(v) && v >= 0, 'bad_witness');", "num(v), 'bad_witness');"),
 ('move_no_cap', ) + D("need(v <= speedCap(L) + 1e-9, 'too_fast', v + ' m/s'); "),
 ('move_cap_always_empty', "const speedCap = L => touchingCart(L).length ? C.V_LOADED : C.V_EMPTY;", "const speedCap = L => C.V_EMPTY;"),
 ('move_snatch', ) + D("need(Math.abs(v - K.v) <= C.ACC * dt + 1e-9, 'too_hard', 'from ' + K.v + ' to ' + v);"),
 ('move_dead_stop', "need(Math.abs(v - K.v) <= C.ACC * dt + 1e-9, 'too_hard'", "need(v - K.v <= C.ACC * dt + 1e-9, 'too_hard'"),
 ('move_no_distance', "K.dist += (K.v + v) / 2 * dt; K.v = v;", "K.v = v;"),
 ('arrive_parked', "need(K.moving, 'not_moving'); need(K.v <= C.STILL", "need(K.v <= C.STILL"),
 ('arrive_rolling', ) + D("need(K.v <= C.STILL, 'not_stopped', K.v + ' m/s');"),
 ('arrive_still_moving', "K.moving = false; K.v = 0; say(L, 'arrive'", "K.v = 0; say(L, 'arrive'"),
 # ---- reading ----
 ('support_trusts_any_tool', "return E.tool && L.robots[E.tool] && L.robots[E.tool].grip && L.robots[E.tool].grip.timber === tb.id && L.robots[E.tool].grip.end === e ? 'tool:' + E.tool : null;", "return 'tool:' + E.tool;"),
 ('place_cart_with_one_end', "if (ba && bb) return 'cart';", "if (ba || bb) return 'cart';"),
 ('place_heap_with_one_end', "if (ha && hb && ha === hb) return 'heap:' + ha;", "if (ha || hb) return 'heap:' + (ha || hb);"),
 ('place_down_is_shore', "return tb.carried ? 'down' : 'shore';", "return 'shore';"),
 ('place_unloading_is_loading', "return tb.carried ? 'unloading' : 'loading';", "return 'loading';"),
 ('load_half_counted_whole', "mass += tb.mass / 2; mom +=", "mass += tb.mass; mom +="),
 ('load_centre_wrong', "const centre = mass ? mom / mass : 0;", "const centre = mass ? .2 : 0;"),
 ('lopsided_skew_ignored', "if (Math.abs(a - b) > C.SKEW || Math.max(", "if (Math.max("),
 ('lopsided_overhang_ignored', "if (Math.abs(a - b) > C.SKEW || Math.max(Math.abs(a), Math.abs(b)) + tb.wid / 2 > C.BUNK_HALF + 1e-9) out.push(tb.id);", "if (Math.abs(a - b) > C.SKEW) out.push(tb.id);"),
 ('lopsided_overlap_ignored', "if (Math.abs(la - lb) < (on[i].wid + on[j].wid) / 2 - 1e-9) {", "if (false) {"),
 ('steady_always', "const steady = L => L.cart.jack === 'down' || !!L.cart.latched;", "const steady = L => true;"),
 ('counts_heap_not_counted', "{ c.heap++; c.heaps[p.slice(5)]", "{ c.heaps[p.slice(5)]"),
 # ---- audit ----
 ('audit_unsupported_end', "if (!s) bad.push(id + ' end ' + e + ' is held by nothing');", ""),
 ('audit_untested_lift', "if (E.lifted && !E.tested) bad.push(id + ' end ' + e + ' is in the air without a test lift');", ""),
 ('audit_tool_claim', "bad.push(id + ' end ' + e + ' names a tool that does not hold it');", "void 0;"),
 ('audit_robot_claim', "bad.push(rid + ' holds an end that does not know it');", "void 0;"),
 ('audit_no_bearers', "bad.push(id + ' end ' + e + ' rests where no bearers are');", "void 0;"),
 ('audit_pin', "if (K.pinned && !K.latched) bad.push('the pin is in an open hitch');", ""),
 ('audit_jack', "bad.push('the jack is up and the drawbar is held by nothing');", "void 0;"),
 ('audit_moving', "if (w) bad.push('the cart is moving but: ' + w[0]);", ""),
 ('audit_speed_parked', "bad.push('the cart has speed but is not on a journey');", "void 0;"),
 ('audit_over_speed', "bad.push('the cart is over its speed');", "void 0;"),
 # ---- refusals and log ----
 ('refusal_not_marked', "e.refused = true; e.code = code;", "e.code = code;"),
 ('refusal_no_code', "e.refused = true; e.code = code;", "e.refused = true;"),
 ('log_not_written', "L.log.push(e); return e;", "return e;"),
 ('log_not_numbered', "function say(L, type, who, what, cause, t) { L.n++;", "function say(L, type, who, what, cause, t) {"),
]

def run_one(m):
    name, old, new = m
    d = tempfile.mkdtemp(prefix='cartmut_')
    try:
        shutil.copytree(HERE, os.path.join(d, 'cart'), ignore=shutil.ignore_patterns('__pycache__'))
        f = os.path.join(d, 'cart', 'cart_model.js'); s = open(f).read()
        if s.count(old) != 1:
            return (name, 'STALE', 'old text occurs %d times' % s.count(old))
        open(f, 'w').write(s.replace(old, new))
        try:
            p = subprocess.run(['node', os.path.join('tests', 'test_cart.js')], cwd=os.path.join(d, 'cart'), capture_output=True, text=True, timeout=120)
        except subprocess.TimeoutExpired:
            return (name, 'CAUGHT', 'FAIL: (timeout: the run never finished)')
        fails = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith('FAIL:')]
        if p.returncode != 0 and fails:
            return (name, 'CAUGHT', fails[0][:110])
        return (name, 'SURVIVED', 'exit %d' % p.returncode)
    finally:
        shutil.rmtree(d, ignore_errors=True)

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    todo = [m for m in M if not args or m[0] in args]
    if '--stale-selftest' in sys.argv:   # proves the runner refuses a pattern that is not in the model
        todo = [('selftest_stale', 'this text is not in the model', '')]
    names = [m[0] for m in M]
    if len(set(names)) != len(names):
        print('duplicate mutant names'); sys.exit(2)
    base = subprocess.run(['node', os.path.join(HERE, 'tests', 'test_cart.js')], capture_output=True, text=True, timeout=120)
    if base.returncode != 0:
        print('the unmutated test fails:', base.stdout[-300:], base.stderr[-300:]); sys.exit(2)
    caught = stale = 0
    with ThreadPoolExecutor(max_workers=3) as ex:
        for name, res, why in ex.map(run_one, todo):
            if res != 'CAUGHT' or '-v' in sys.argv: print('%-34s %-9s %s' % (name, res, why))
            if res == 'CAUGHT': caught += 1
            if res == 'STALE': stale += 1
    print('MUTANTS CAUGHT %d of %d' % (caught, len(todo)) + (', %d STALE' % stale if stale else ''))
    sys.exit(2 if stale else 0 if caught == len(todo) else 1)

if __name__ == '__main__':
    main()
