#!/usr/bin/env python3
"""Mutant check for story.js. Copies story.js and the two engine tests to a temp dir, applies one deliberate
break at a time, and demands a plain 'FAIL:' line from the locked tests. Run: python3 mutants.py
(test_deck_real.js reads the real deck by a relative path, so it is run once on the good version only.)"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = ['test_story.js', 'test_story_trace.js']

M = [
 # ---- Great Wash gate and calendar
 ('gate_opens_on_841', "const GW_FROM = 842, GW_TO = 1080;", "const GW_FROM = 841, GW_TO = 1080;"),
 ('gate_closes_after_1100', "const GW_FROM = 842, GW_TO = 1080;", "const GW_FROM = 842, GW_TO = 1100;"),
 ('gate_ignores_done', "if (done === true) return", "if (false) return"),
 ('gate_never_closes', "if (day > GW_TO) return", "if (false) return"),
 ('gate_early_unchecked', "if (day < GW_FROM) return { eligible: false, state: 'early'", "if (false) return { eligible: false, state: 'early'"),
 ('wash_event_not_clamped', "deck.gwIds.has(e.id) ? Math.max(e.trigger.day_min, GW_FROM) : e.trigger.day_min, e.trigger.day_max]", "e.trigger.day_min, e.trigger.day_max]"),
 ('wash_gate_not_checked_when_due', "const g = greatWashGate(day, gw.done > 0);\n        if (!g.eligible)", "const g = greatWashGate(day, false);\n        if (!g.eligible)"),
 ('second_wash_allowed_on_restore', "const g = greatWashGate(en.day, gw.done > 0); if (!g.eligible)", "const g = greatWashGate(en.day, false); if (!g.eligible)"),
 ('wash_done_not_recorded', "if (fs.indexOf('great_wash_done') >= 0) gw.done = e.day || 1;", ""),
 ('year_off_by_one', "const year = Math.floor((day - 1) / CAL_YEAR) + 1", "const year = Math.floor(day / CAL_YEAR) + 1"),
 ('summer_starts_late', "['summer', 31, 120]", "['summer', 32, 120]"),
 ('winter_starts_early', "['winter', 211, 300]", "['winter', 210, 300]"),
 ('dayof_off_by_one', "(year - 1) * CAL_YEAR + (month - 1) * CAL_MONTH + dom;", "(year - 1) * CAL_YEAR + (month - 1) * CAL_MONTH + dom - 1;"),
 ('seasonstart_off_by_one', "return (year - 1) * CAL_YEAR + q[1];", "return (year - 1) * CAL_YEAR + q[1] + 1;"),
 ('calof_accepts_fractions', "if (!isInt(day) || day < 0) fail('calendar: day must", "if (day < 0) fail('calendar: day must"),
 ('act_not_capped', "Math.min(4, calOf(day).year)", "calOf(day).year"),
 # ---- seeded draw
 ('seed_ignored', "let h = fnv((seed >>> 0) + '|' + key);", "let h = fnv('|' + key);"),
 ('draw_rate_high', "const DRAW_RATE = 0.62,", "const DRAW_RATE = 0.9,"),
 ('second_draw_common', "SECOND_RATE = 0.12,", "SECOND_RATE = 0.5,"),
 ('drawn_cap_three', "DRAWN_PER_DAY = 2,", "DRAWN_PER_DAY = 3,"),
 ('far_places_not_penalised', "FAR_FACTOR = 0.55,", "FAR_FACTOR = 1,"),
 ('lean_ignored', "LEAN_FACTOR = 1.5;", "LEAN_FACTOR = 1;"),
 ('weights_ignored', "let w = e.weight;", "let w = 1;"),
 ('drawn_not_sorted', "drawn.sort((a, b) => cmp(a.id, b.id));", ""),
 ('forced_ties_unsorted', "return cmp(a.id, b.id);\n    }\n    function pickWeighted", "return 0;\n    }\n    function pickWeighted"),
 ('letters_not_first', "e.kind === 'letter' ? 0 : 1, e.trigger.day_min]", "1, e.trigger.day_min]"),
 ('opening_day_not_in_order', "e.kind === 'letter' ? 0 : 1, e.trigger.day_min];", "e.kind === 'letter' ? 0 : 1, 0];"),
 ('room_ignored', "if (firedToday(p.e.id, st.day) || offered >= room) continue;", "if (firedToday(p.e.id, st.day)) continue;"),
 ('quota_ignored', "const room = quota - (drawnOn.get(st.day) || 0);", "const room = 2 - (drawnOn.get(st.day) || 0);"),
 ('restore_cooldown_off_by_one', "if (lastFire.get(e.id) + e.cooldown_days > en.day) return", "if (lastFire.get(e.id) + e.cooldown_days >= en.day) return"),
 ('restore_wait_off_by_one', "fireOf.get(f0[0]).day + e.trigger.wait_days > en.day) return", "fireOf.get(f0[0]).day + e.trigger.wait_days >= en.day) return"),
 ('drawn_today_not_counted', "if (!ev.force) drawnOn.set(e.day, (drawnOn.get(e.day) || 0) + 1);", ""),
 ('plan_repeats_fired_today', "if (firedToday(p.e.id, st.day) || offered >= room) continue;", "if (offered >= room) continue;"),
 # ---- eligibility
 ('season_ignored', "if (e.season.indexOf('any') < 0 && e.season.indexOf(calOf(day).season) < 0) why.push", "if (false) why.push"),
 ('spring_low_not_a_low', "(tr.tide === 'low' && t === 'spring_low')", "false"),
 ('spring_high_not_a_high', "(tr.tide === 'high' && t === 'spring_high')", "false"),
 ('time_ignored', "if (tr.time && tr.time !== 'any' && st.time !== tr.time) why.push", "if (false) why.push"),
 ('location_ignored', "if (tr.location && tr.location !== 'any' && st.location !== tr.location) why.push", "if (false) why.push"),
 ('weather_ignored', "if (tr.weather && tr.weather.length && tr.weather.indexOf(st.weather) < 0) why.push", "if (false) why.push"),
 ('flags_all_ignored', "for (const f of tr.flags_all || []) if (!fl.has(f)) why.push", "for (const f of []) if (!fl.has(f)) why.push"),
 ('flags_any_needs_all', "!tr.flags_any.some((f) => fl.has(f))", "!tr.flags_any.every((f) => fl.has(f))"),
 ('flags_none_ignored', "for (const f of tr.flags_none || []) if (fl.has(f)) why.push", "for (const f of []) if (fl.has(f)) why.push"),
 ('stock_min_exclusive', "st.stock[k] >= tr.stock_min[k]", "st.stock[k] > tr.stock_min[k]"),
 ('stock_max_ignored', "for (const k of Object.keys(tr.stock_max || {}))", "for (const k of [])"),
 ('credit_min_ignored', "if (has(tr, 'credit_level_min') && !(isInt", "if (false && !(isInt"),
 ('credit_max_ignored', "if (has(tr, 'credit_level_max') && !(isInt", "if (false && !(isInt"),
 ('cash_min_ignored', "if (has(tr, 'cash_min') && !(isNum(st.cash) && st.cash >= tr.cash_min))", "if (false)"),
 ('robots_ignored', "if (has(tr, 'robots_min') && !(isInt(st.robots) && st.robots >= tr.robots_min))", "if (false)"),
 ('storm_days_max_ignored', "if (has(tr, 'since_storm_days_max') && !(isNum(st.since_storm_days) && st.since_storm_days <= tr.since_storm_days_max))", "if (false)"),
 ('storm_days_min_ignored', "if (has(tr, 'since_storm_days_min') && !(isNum(st.since_storm_days) && st.since_storm_days >= tr.since_storm_days_min))", "if (false)"),
 ('wait_days_off_by_one', "fireOf.get(fl0[0]).day + tr.wait_days > day) why.push", "fireOf.get(fl0[0]).day + tr.wait_days >= day) why.push"),
 ('after_not_awaited', "if (!fl0 || !fl0.length) why.push('waits for ' + a);", "if (false) why.push('waits for ' + a);"),
 ('cooldown_off_by_one', "lastFire.get(e.id) + e.cooldown_days > day) why.push", "lastFire.get(e.id) + e.cooldown_days >= day) why.push"),
 ('once_not_enforced_when_due', "if (e.repeat === 'once' && countOf(e.id) > 0) why.push('already fired (once only)');", ""),
 ('att_threshold_two', "if (att[a] >= 3) f.add('att_' + a);", "if (att[a] >= 2) f.add('att_' + a);"),
 ('stamps_threshold_two', "if (stamps >= 3) f.add('stamps_seen_3');", "if (stamps >= 2) f.add('stamps_seen_3');"),
 ('caller_flag_false_counts', "if (st.flags[k] === true) out.add(k);", "out.add(k);"),
 ('season_mismatch_allowed', "if (def(st, 'season') && st.season !== calOf(st.day).season) fail(", "if (false) fail("),
 ('bad_time_allowed', "if (def(st, 'time') && reg.time.indexOf(st.time) < 0) fail(", "if (false) fail("),
 # ---- banned content and deck rules
 ('duplicate_id_allowed', "if (ids.has(id)) errors.push(id + ': duplicate id');", ""),
 ('ai_allowed_in_act_one', "if (ctx.act <= 1 && BAN.ai.test(t))", "if (ctx.act <= 0 && BAN.ai.test(t))"),
 ('ai_banned_in_every_act', "if (ctx.act <= 1 && BAN.ai.test(t))", "if (ctx.act <= 4 && BAN.ai.test(t))"),
 ('relation_office_allowed', "if (ctx.voice === 'helper' || ctx.voice === 'office') {", "if (ctx.voice === 'helper') {"),
 ('relation_banned_for_narration', "if (ctx.voice === 'helper' || ctx.voice === 'office') {", "if (true) {"),
 ('relation_phrase_not_allowed', "BAN.relation.test(t.replace(RELATION_OK, ' '))", "BAN.relation.test(t)"),
 ('relation_phrase_any_family', "const RELATION_OK = /someone who has always thought of you as family/gi;", "const RELATION_OK = /family/gi;"),
 ('brand_allowed', "if (BAN.brand.test(t))", "if (false)"),
 ('place_allowed', "if (BAN.place.test(t))", "if (false)"),
 ('gore_allowed', "if (BAN.gore.test(t))", "if (false)"),
 ('despair_allowed', "if (BAN.despair.test(t))", "if (false)"),
 ('markup_allowed', "if (BAN.markup.test(t))", "if (false)"),
 ('money_in_letters_allowed', "if (ctx.letter && BAN.money.test(t))", "if (false)"),
 ('money_banned_everywhere', "if (ctx.letter && BAN.money.test(t))", "if (BAN.money.test(t))"),
 ('letter_may_ask', "if (ctx.letter && t.indexOf('?') >= 0)", "if (false)"),
 ('speech_allowed', "if (BAN.speech.test(t))", "if (false)"),
 ('helper_may_name_the_office', "if (BAN.helperSlip.test(t))", "if (false)"),
 ('cause_not_scanned', "if (isStr(e.cause)) for (const r of textProblems(e.cause,", "if (false) for (const r of textProblems(e.cause,"),
 ('variants_not_scanned', "else for (const r of textProblems(e.variants[a],", "else for (const r of textProblems('x',"),
 ('choice_labels_not_scanned', "for (const r of textProblems(c.label,", "for (const r of textProblems('x',"),
 ('cause_not_required', "if (!isStr(e.cause) || !e.cause.trim()) errors.push(id + ': a visible cause is required');", ""),
 ('short_text_allowed', "if (e.text.length < MIN_TEXT)", "if (false)"),
 ('letter_length_loose', "MAX_LETTER = 330,", "MAX_LETTER = 400,"),
 ('prelude_length_loose', "MAX_PRELUDE = 700,", "MAX_PRELUDE = 900,"),
 ('id_prefix_unchecked', "else if (id.indexOf(e.act === 0 ? 'p0_' : 'a' + e.act + '_') !== 0)", "else if (false)"),
 ('repeatable_without_cooldown', "else if (e.repeat === 'repeatable' && !(isInt(e.cooldown_days) && e.cooldown_days >= 1))", "else if (false)"),
 ('letter_may_repeat', "if (e.voice !== 'helper' || e.force !== true || e.repeat !== 'once') errors.push", "if (false) errors.push"),
 ('wash_may_repeat', "if (e.repeat !== 'once') errors.push(id + ': a Great Wash event fires once');", ""),
 ('wash_may_run_past_year_three', "if (e.trigger.day_max > GW_TO) errors.push", "if (false) errors.push"),
 ('small_storm_cap_ignored', "if (u > FIRST_STORM_MAX_UNITS) errors.push", "if (false) errors.push"),
 ('first_storm_hulk_allowed', "if (e.act === 1 && /hulk/i.test(String(e.text))) errors.push", "if (false) errors.push"),
 ('game_flag_settable', "else if (info.set_by !== 'deck') errs.push", "else if (false) errs.push"),
 ('unregistered_flag_settable', "if (!info) errs.push(where + ': ' + k + ' names an unregistered flag ' + f);", "if (false) errs.push('');"),
 ('after_cycle_allowed', "if (state.get(id) === 1) { errors.push(", "if (false) { errors.push("),
 ('unknown_after_allowed', "for (const r of a) if (!byId.has(r)) errors.push(e.id + ': waits for an unknown event ' + r);", ""),
 ('unknown_effect_allowed', "if (EFFECT_KEYS.indexOf(k) < 0) { errs.push(", "if (false) { errs.push("),
 ('stock_kind_unchecked', "if (!Array.isArray(allowed) || allowed.indexOf(kk) < 0) errs.push", "if (false) errs.push"),
 ('days_outside_act_allowed', "else if (range && (tr.day_min < range[0] || tr.day_max > range[1])) errs.push", "else if (false) errs.push"),
 ('duplicate_choice_allowed', "if (cid.has(c.id)) errors.push(id + ': duplicate choice id ' + c.id);", ""),
 ('schema_version_unchecked', "if (data.schema_version !== 1) errors.push('schema_version must be 1');", ""),
 # ---- firing
 ('fire_without_cause', "if (!isStr(cause) || !cause.trim()) fail('fire: a named cause is required (what visibly happened)');", ""),
 ('fire_not_idempotent_once', "if (e.repeat === 'once' && countOf(id) > 0) return { ok: true, replayed: true", "if (false) return { ok: true, replayed: true"),
 ('fire_not_idempotent_today', "if (e.repeat === 'repeatable' && firedToday(id, st.day)) return", "if (false) return"),
 ('fire_back_in_time', "if (st.day < lastDay) fail('fire: day '", "if (false) fail('fire: day '"),
 ('fire_without_being_due', "if (!ex.due) fail('fire: '", "if (false) fail('fire: '"),
 ('fire_logs_before_checks', "const err = checkEntry(en); if (err) fail(err);", "const err = checkEntry(en); log.push(cp(en)); if (err) fail(err);"),
 ('cause_not_trimmed', "day: st.day, cause: cause.trim() });", "day: st.day, cause: cause });"),
 ('log_number_wrong', "const nextN = () => log.length + 1;", "const nextN = () => log.length + 2;"),
 ('effects_return_flags', "const ENGINE_KEYS = ['flags_set', 'flags_clear', 'attitude'];", "const ENGINE_KEYS = [];"),
 ('flags_clear_ignored', "for (const f of ef.flags_clear || []) flags.delete(f);", ""),
 ('flags_set_ignored', "for (const f of ef.flags_set || []) flags.add(f);", ""),
 ('attitude_ignored', "for (const a of Object.keys(ef.attitude || {})) att[a] += ef.attitude[a];", ""),
 ('pending_for_every_fire', "if (hasEffects(c)) pend.set(e.n + ':event'", "if (true) pend.set(e.n + ':event'"),
 ('choice_effects_never_pending', "if (hasEffects(c)) pend.set(e.fire + ':choice'", "if (false) pend.set(e.fire + ':choice'"),
 ('mark_applied_without_cause', "if (!isStr(cause) || !cause.trim()) fail('markApplied: a named cause is required (which ledger entry applied it)');", ""),
 ('mark_applied_not_idempotent', "if (p.applied) return { ok: true, replayed: true };", ""),
 ('apply_flag_not_set', "pend.get(e.fire + ':' + e.what).applied = true;", ""),
 ('apply_twice_on_restore', "if (p.applied) return 'the ' + en.what", "if (false) return 'the ' + en.what"),
 ('apply_unnamed_on_restore', "if (!p) return 'log entry ' + en.n + ' applies an effect that was never named';", ""),
 ('apply_of_missing_fire', "if (!f || f.type !== 'fire') return 'log entry ' + en.n + ' applies a fire that does not exist';", ""),
 ('choose_twice_allowed', "if (chosen.has(en.fire)) return 'fire ' + en.fire + ' already has a choice';", ""),
 ('choose_replay_lost', "if (chosen.get(fireN) === choiceId) return { ok: true, replayed: true };", ""),
 ('choice_not_on_offer', "if (!e.choices || !e.choices.some((c) => c.id === en.choice)) return", "if (false) return"),
 ('choose_without_cause', "if (!isStr(cause) || !cause.trim()) fail('choose: a named cause is required');", ""),
 ('choice_effects_not_applied', "applyEffects(ch.effects || {});", ""),
 # ---- the log, snapshot, restore, audit
 ('log_gap_allowed', "if (en.n !== log.length + 1) return", "if (false) return"),
 ('unknown_type_allowed', "if (en.type !== 'fire' && en.type !== 'choose' && en.type !== 'apply') return", "if (false) return"),
 ('bad_day_allowed', "if (!isInt(en.day) || en.day < 0) return", "if (false) return"),
 ('time_may_run_backwards', "if (en.day < lastDay) return", "if (false) return"),
 ('entry_without_cause', "if (!isStr(en.cause) || !en.cause.trim()) return", "if (false) return"),
 ('unknown_event_on_restore', "if (!e) return 'log entry ' + en.n + ' fires an unknown event ' + en.id;", "if (!e) return '';"),
 ('once_twice_on_restore', "if (e.repeat === 'once' && countOf(e.id) > 0) return e.id + ' fires once only", "if (false) return e.id + ' fires once only"),
 ('same_day_repeat_on_restore', "if (lastFire.get(e.id) === en.day) return", "if (false) return"),
 ('cooldown_ignored_on_restore', "if (lastFire.get(e.id) + e.cooldown_days > en.day) return", "if (false) return"),
 ('window_ignored_on_restore', "if (en.day < w[0] || en.day > w[1]) return", "if (false) return"),
 ('season_ignored_on_restore', "return e.id + ' fired out of season';", "return '';"),
 ('after_ignored_on_restore', "if (!f0 || !f0.length) return e.id + ' fired before ' + a;", ""),
 ('wait_ignored_on_restore', "return e.id + ' fired before its wait after ' + a;", "return '';"),
 ('drawn_cap_ignored_on_restore', "if (!e.force && (drawnOn.get(en.day) || 0) >= DRAWN_PER_DAY) return", "if (false) return"),
 ('unknown_fire_ignored_on_choose', "if (!f || f.type !== 'fire') return 'log entry ' + en.n + ' answers a fire that does not exist';", ""),
 ('unknown_part_allowed', "if (en.what !== 'event' && en.what !== 'choice') return", "if (false) return"),
 ('summary_not_compared', "if (JSON.stringify(s.summary()) !== JSON.stringify(snap.summary)) fail(", "if (false) fail("),
 ('deck_not_compared', "if (snap.deckSig !== deck.sig) fail(", "if (false) fail("),
 ('version_not_compared', "if (!isObj(snap) || snap.version !== VERSION) fail(", "if (!isObj(snap)) fail("),
 ('seed_not_checked', "if (!isInt(snap.seed)) fail('bad snapshot: seed');", ""),
 ('log_type_not_checked', "if (!Array.isArray(snap.log)) fail('bad snapshot: log');", ""),
 ('snapshot_shares_log', "return { version: VERSION, seed, deckSig: deck.sig, log: log.map(cp), summary: summary() };", "return { version: VERSION, seed, deckSig: deck.sig, log: log, summary: summary() };"),
 ('log_view_shares_memory', "log: () => log.map(cp),", "log: () => log,"),
 ('commit_shares_memory', "const e = cp(en); log.push(e);", "const e = en; log.push(e);"),
 ('summary_forgets_applied', "const applied = Array.from(pend.values()).filter((p) => p.applied)", "const applied = Array.from(pend.values()).filter((p) => false)"),
 ('summary_forgets_choices', "chosen: Array.from(chosen.entries()).map((x) => x[0] + ':' + x[1]).sort(),", "chosen: [],"),
 ('pending_not_sorted_or_filtered', "pending: () => Array.from(pend.values()).filter((p) => !p.applied)", "pending: () => Array.from(pend.values())"),
 ('last_day_not_kept', "fireOf.set(e.n, e); lastDay = e.day;", "fireOf.set(e.n, e);"),
 ('audit_gap_unchecked', "if (en.n !== i + 1) fail('audit: the log is not gapless at ' + (i + 1));", ""),
 ('audit_backwards_unchecked', "if (en.day < prev) fail('audit: the log runs backwards at ' + en.n);", ""),
 ('audit_double_fire_unchecked', "if (seenOnce.has(en.id)) fail('audit: ' + en.id + ' fired twice');", ""),
 ('audit_wash_gate_unchecked', "if (en.day < GW_FROM || en.day > GW_TO) fail('audit: a Great Wash event fired outside the gate');", ""),
 ('audit_double_wash_unchecked', "if (gwDone > 1) fail('audit: the Great Wash fired more than once');", ""),
 ('audit_double_apply_unchecked', "if (seenApply.has(k)) fail('audit: an effect was applied twice');", ""),
 ('audit_unknown_event_unchecked', "if (!ev) fail('audit: entry ' + en.n + ' fires an unknown event');", ""),
 ('audit_ghost_apply_unchecked', "if (!snap.log.some((x) => x.type === 'fire' && x.n === en.fire)) fail(", "if (false) fail("),
 ('audit_round_trip_unchecked', "if (JSON.stringify(back.snapshot()) !== JSON.stringify(snap)) fail('audit: the story does not survive save and restore');", ""),
 ('panel_ignores_variants', "if (a) text = e.variants[a];", ""),
 ('panel_title_wrong', "const title = lm ? 'Letter ' + (NUM_WORDS[+lm[1]] || lm[1])", "const title = lm ? 'Letter ' + (NUM_WORDS[+lm[1] - 1] || lm[1])"),
 ('panel_not_plain', "return { id: e.id, title, lines: text.split('\\n'), plain: true };", "return { id: e.id, title, lines: [text], plain: true };"),
 ('explain_reasons_dropped', "if (why.length) return { due: false, reasons: why };", "if (why.length) return { due: false, reasons: [] };"),
 ('draw_depends_on_time_slot', "rand(seed, 'draw:' + st.day) < DRAW_RATE", "rand(seed, 'draw:' + st.day + ':' + st.time) < DRAW_RATE"),
]

def run(cwd, tests):
    for t in tests:
        p = subprocess.run(['node', os.path.join('tests', t)], cwd=cwd, capture_output=True, text=True)
        out = (p.stdout + p.stderr)
        if p.returncode != 0:
            fails = [l for l in out.splitlines() if l.startswith('FAIL:')]
            return t, p.returncode, fails[0] if fails else None, out.strip().splitlines()[-1] if out.strip() else ''
    return None, 0, None, ''

def main():
    src = open(os.path.join(HERE, 'story.js')).read()
    t, code, fl, _ = run(HERE, TESTS + ['test_deck_real.js'])  # the good version must pass everything first
    if code != 0:
        print('GOOD VERSION FAILS', t, fl); sys.exit(2)
    print('good version: all tests pass (including the real deck)')
    caught = 0; bad = []
    for name, old, new in M:
        if src.count(old) != 1:
            print('%-40s BAD MUTATION TEXT (found %d times)' % (name, src.count(old))); bad.append(name); continue
        d = tempfile.mkdtemp(prefix='mut_')
        try:
            shutil.copytree(os.path.join(HERE, 'tests'), os.path.join(d, 'tests'))
            shutil.copy(os.path.join(HERE, 'package.json'), d)
            open(os.path.join(d, 'story.js'), 'w').write(src.replace(old, new, 1))
            t, code, fl, last = run(d, TESTS)
            if code != 0 and fl:
                caught += 1; print('%-40s CAUGHT  %s' % (name, fl[:90]))
            else:
                bad.append(name); print('%-40s SURVIVED (exit=%s, no plain FAIL line) %s' % (name, code, last[:60]))
        finally:
            shutil.rmtree(d, ignore_errors=True)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(M)))
    sys.exit(0 if caught == len(M) else 1)

main()
