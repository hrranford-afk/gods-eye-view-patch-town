#!/usr/bin/env python3
"""Mutant check for the story glue (story_glue.js PART A, the hooks in gift_day.js and the loader line in islands_look.html).
Applies one deliberate break at a time to a temp copy and demands a plain 'FAIL:' line from tests/story-glue-test.js.
Run: python3 games/living-islands/tests/story-glue-mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TEST = os.path.join(HERE, 'story-glue-test.js')
FILES = {'glue': 'story_glue.js', 'gift': 'gift_day.js', 'html': 'islands_look.html'}

M = [
 # which events the page may show
 ('act_two_allowed', 'glue', "const SHOWN_ACTS = [0, 1];", "const SHOWN_ACTS = [0, 1, 2];"),
 ('act_zero_refused', 'glue', "const SHOWN_ACTS = [0, 1];", "const SHOWN_ACTS = [1];"),
 ('act_check_gone', 'glue', "if (SHOWN_ACTS.indexOf(e.act) < 0) return", "if (false) return"),
 ('storm_kind_allowed', 'glue', "if (e.kind === 'storm') return", "if (false) return"),
 ('bottle_kind_allowed', 'glue', "if (e.kind === 'bottle') return", "if (false) return"),
 ('wash_event_allowed', 'glue', "if (isWash(e)) return 'a Great Wash event", "if (false) return 'a Great Wash event"),
 ('wash_flag_list_short', 'glue', "const WASH_FLAGS = ['wash_signs', 'great_wash_done'];", "const WASH_FLAGS = ['wash_signs'];"),
 ('built_elsewhere_ignored', 'glue', "if (Object.prototype.hasOwnProperty.call(BUILT_ELSEWHERE, e.id)) return", "if (false) return"),
 ('not_drawn_ignored', 'glue', "if (Object.prototype.hasOwnProperty.call(NOT_DRAWN, e.id)) return", "if (false) return"),
 ('lamp_dark_allowed', 'glue', "  a1_cairns_noticed: 'it says five cairns stand on the west skerry; the page draws none',\n  a1_lamp_oil_low: 'it says the headland lamp goes dark for a night; the page keeps the lamp lit'", "  a1_cairns_noticed: 'it says five cairns stand on the west skerry; the page draws none'"),
 ('choices_allowed', 'glue', "if (Array.isArray(e.choices) && e.choices.length) return", "if (false) return"),
 ('stock_effect_allowed', 'glue', "const CALLER_EFFECTS = ['stock', 'credit_delta',", "const CALLER_EFFECTS = ['credit_delta',"),
 ('cash_effect_allowed', 'glue', "'credit_delta', 'cash_delta', 'counts',", "'credit_delta', 'counts',"),
 ('counts_effect_allowed', 'glue', "'cash_delta', 'counts', 'food_days',", "'cash_delta', 'food_days',"),
 ('food_effect_allowed', 'glue', "'counts', 'food_days', 'delivery_delay_days'];", "'counts', 'delivery_delay_days'];"),
 ('delay_effect_allowed', 'glue', "'food_days', 'delivery_delay_days'];", "'food_days'];"),
 ('caller_effect_check_gone', 'glue', "if (hasCallerEffect(e.effects)) return", "if (false) return"),
 ('after_closure_gone', 'glue', "again = true; return false; } return true; });", "return false; } return true; });"),
 ('after_closure_keeps', 'glue', "if (miss.length) { excluded[e.id]", "if (false) { excluded[e.id]"),
 ('excluded_reason_empty', 'glue', "if (why) { excluded[e.id] = why; return false; }", "if (why) { excluded[e.id] = ''; return false; }"),
 # the game's facts as the engine's state
 ('dawn_starts_late', 'glue', "h >= 5 && h < 8 ? 'dawn'", "h >= 6 && h < 8 ? 'dawn'"),
 ('dawn_ends_late', 'glue', "h >= 5 && h < 8 ? 'dawn'", "h >= 5 && h < 9 ? 'dawn'"),
 ('day_ends_early', 'glue', "h >= 8 && h < 17 ? 'day'", "h >= 8 && h < 16 ? 'day'"),
 ('dusk_ends_early', 'glue', "h >= 17 && h < 21 ? 'dusk'", "h >= 17 && h < 20 ? 'dusk'"),
 ('hour_wraps_wrong', 'glue', "const hourOf = gh => ((gh % 24) + 24) % 24;", "const hourOf = gh => gh % 24;"),
 ('day_off_by_one', 'glue', "const dayOfGh = gh => Math.floor(gh / 24) + 1;", "const dayOfGh = gh => Math.floor(gh / 24);"),
 ('day_rounds', 'glue', "const dayOfGh = gh => Math.floor(gh / 24) + 1;", "const dayOfGh = gh => Math.round(gh / 24) + 1;"),
 ('spring_low_loose', 'glue', "h <= -0.74 ? 'spring_low'", "h <= -0.5 ? 'spring_low'"),
 ('spring_high_loose', 'glue', "h >= 0.9 ? 'spring_high'", "h >= 0.8 ? 'spring_high'"),
 ('low_loose', 'glue', "h <= -0.3 ? 'low'", "h <= -0.1 ? 'low'"),
 ('high_loose', 'glue', "h >= 0.3 ? 'high'", "h >= 0.1 ? 'high'"),
 ('tide_nan_passes', 'glue', "typeof h !== 'number' || !isFinite(h) ? undefined :", ""),
 ('place_far_view_ok', 'glue', "!(cam.dist <= 90)", "!(cam.dist <= 400)"),
 ('place_far_view_refused_early', 'glue', "!(cam.dist <= 90)", "!(cam.dist < 90)"),
 ('place_farthest_wins', 'glue', "k <= 1 && k < bk", "k <= 1 && k >= 0"),
 ('place_hut_radius_big', 'glue', "['hut', sp.hut, 9]", "['hut', sp.hut, 40]"),
 ('place_yard_is_hut', 'glue', "['home_yard', sp.fire, 12]", "['hut', sp.fire, 12]"),
 ('place_no_lamp', 'glue', ", ['lamp', sp.lamp, 14]];", "];"),
 ('place_beach_radius_zero', 'glue', "['home_beach', sp.shore, 14]", "['home_beach', sp.shore, 0.001]"),
 ('key_flag_always', 'glue', "if (f.letter1) flags.push('has_key');", "flags.push('has_key');"),
 ('key_flag_never', 'glue', "if (f.letter1) flags.push('has_key');", ""),
 ('robot_flag_always', 'glue', "if (robots > 0) flags.push('robot_started');", "flags.push('robot_started');"),
 ('robot_flag_falsy_array', 'glue', "const robots = (f.robots || []).filter(Boolean).length;", "const robots = (f.robots || []).length;"),
 ('barrel_flag_always', 'glue', "if (f.water) flags.push('barrel_up');", "flags.push('barrel_up');"),
 ('barrel_flag_is_key', 'glue', "if (f.water) flags.push('barrel_up');", "if (f.letter1) flags.push('barrel_up');"),
 ('weather_unknown_passes', 'glue', "if (WEATHER.indexOf(f.weather) >= 0) o.weather = f.weather;", "if (f.weather) o.weather = f.weather;"),
 ('weather_never', 'glue', "if (WEATHER.indexOf(f.weather) >= 0) o.weather = f.weather;", ""),
 ('weather_list_short', 'glue', "const WEATHER = ['storm', 'fog', 'rain', 'showers', 'overcast', 'fair', 'clear', 'goldenhour'];", "const WEATHER = ['storm', 'fog', 'rain', 'showers', 'overcast', 'fair', 'clear'];"),
 ('location_dropped', 'glue', "if (f.place) o.location = f.place;", ""),
 ('since_storm_open_storm', 'glue', "st.n > 0 && st.phase === 'none' ?", "st.n > 0 ?"),
 ('since_storm_before_first', 'glue', "st.n > 0 && st.phase === 'none' ?", "st.phase === 'none' ?"),
 ('since_storm_wrong_unit', 'glue', "(gh - (st.endGh || 0)) / 24)", "(gh - (st.endGh || 0)))"),
 ('negative_gh_passes', 'glue', "Math.max(0, f.gh)", "f.gh"),
 ('robots_count_dropped', 'glue', "const o = { day: dayOfGh(gh), time: timeOf(gh), flags, robots };", "const o = { day: dayOfGh(gh), time: timeOf(gh), flags };"),
 # the holds and the guard
 ('dock_not_held', 'glue', "if (f.stage === 'dock') return", "if (false) return"),
 ('storm_run_not_held', 'glue', "if (st.phase && st.phase !== 'none') return", "if (false) return"),
 ('storm_haul_not_held', 'glue', "if (st.phase && st.phase !== 'none') return", "if (st.phase === 'run') return"),
 ('first_storm_text_allowed', 'glue', "if (!firstStormDone && /storm|gale|wrack/i.test(e.text + ' ' + e.cause)) return", "if (false) return"),
 ('first_storm_word_gale_missed', 'glue', "/storm|gale|wrack/i.test(e.text + ' ' + e.cause)", "/storm|wrack/i.test(e.text + ' ' + e.cause)"),
 ('first_storm_done_early', 'glue', "const firstStormDone = !!(facts.storm && facts.storm.n > 0 && facts.storm.phase === 'none');", "const firstStormDone = !!(facts.storm && facts.storm.n >= 0);"),
 ('first_storm_text_only', 'glue', "e.text + ' ' + e.cause", "e.text"),
 ('guard_exclusion_gone', 'glue', "if (exclusion(e)) return 'not an event step one shows';", ""),
 ('gate_841', 'glue', "const GW_FROM = 842, GW_TO = 1080;", "const GW_FROM = 841, GW_TO = 1080;"),
 ('gate_end_1081', 'glue', "const GW_FROM = 842, GW_TO = 1080;", "const GW_FROM = 842, GW_TO = 1081;"),
 # letters and cards
 ('note_is_letter', 'glue', "const isLetterEv = e => e.kind === 'letter' && e.act >= 1;", "const isLetterEv = e => true;"),
 ('prelude_letter_is_card', 'glue', "const isLetterEv = e => e.kind === 'letter' && e.act >= 1;", "const isLetterEv = e => e.kind === 'letter';"),
 ('letter_is_note', 'glue', "const isLetterEv = e => e.kind === 'letter' && e.act >= 1;", "const isLetterEv = e => false;"),
 ('esc_amp_missed', 'glue', "{ '&': '&amp;', '<': '&lt;',", "{ '<': '&lt;',"),
 ('esc_lt_missed', 'glue', "'<': '&lt;', '>': '&gt;',", "'>': '&gt;',"),
 ('esc_quote_missed', 'glue', "'\"': '&quot;', \"'\": '&#39;'", "\"'\": '&#39;'"),
 ('title_note_default', 'glue', "(panelTitle || (e.kind === 'letter' ? 'A letter' : 'A note'))", "(panelTitle || 'A note')"),
 # the step
 ('step_ignores_hold', 'glue', "const hold = holdReason(facts); if (hold) { out.held = hold; return out; }", ""),
 ('step_skip_back_allowed', 'glue', "if (st.day < story.lastDay()) {", "if (false) {"),
 ('step_skip_back_off_by_one', 'glue', "if (st.day < story.lastDay()) {", "if (st.day <= story.lastDay()) {"),
 ('prelude_never', 'glue', "if (story.lastDay() === 0 && story.fired('p0_P1') === 0 && story.fired('p0_P2') === 0)", "if (false)"),
 ('prelude_order_unsorted', 'glue', "if (state.day === 0) items.sort((a, b) => (a.id < b.id ? -1 : 1));", ""),
 ('prelude_order_reversed', 'glue', "(a.id < b.id ? -1 : 1)", "(a.id < b.id ? 1 : -1)"),
 ('step_one_round_only', 'glue', "for (let round = 0; round < 6; round++) {", "for (let round = 0; round < 1; round++) {"),
 ('step_guard_ignored', 'glue', "const g = guard(e, state, facts); if (g) { out.errors.push(it.id + ': ' + g); continue; }", ""),
 ('step_cause_dropped', 'glue', "story.fire(it.id, e.cause + ' (' + label + ')', state)", "story.fire(it.id, ' ', state)"),
 ('step_day_wrong', 'glue', "out.fired.push({ id: it.id, n: r.entry.n, day: state.day,", "out.fired.push({ id: it.id, n: r.entry.n, day: st.day,"),
 ('step_errors_thrown', 'glue', "} catch (er) { out.errors.push(it.id + ': ' + er.message); }", "} catch (er) { throw er; }"),
 # the save
 ('sanitize_version_any', 'glue', "if (o.version !== 1 ||", "if ("),
 ('sanitize_seed_float', 'glue', "!isInt(o.seed) ||", ""),
 ('sanitize_sig_any', 'glue', "typeof o.deckSig !== 'string' ||", ""),
 ('sanitize_log_cap_big', 'glue', "o.log.length > 4000", "o.log.length > 4000000"),
 ('sanitize_log_items_any', 'glue', "if (!o.log.every(en => en && typeof en === 'object' && !Array.isArray(en))) return null;", ""),
 ('sanitize_no_copy', 'glue', "return JSON.parse(JSON.stringify({ version: o.version, seed: o.seed, deckSig: o.deckSig, log: o.log, summary: o.summary }));", "return o;"),
 ('open_refused_silent', 'glue', "note: 'the saved story was refused (' + e.message + '); a new story was started' }", "note: '' }"),
 ('open_wrong_shape_silent', 'glue', "note: saved ? 'the saved story had the wrong shape; a new story was started' : '' }", "note: '' }"),
 ('open_seed_signed', 'glue', "S.createStory(deck, { seed: seed >>> 0 }), deck, picked, restored: false, note: saved ?", "S.createStory(deck, { seed: seed | 0 }), deck, picked, restored: false, note: saved ?"),
 ('open_not_picked_deck', 'glue', "const picked = pickDeck(deckData), deck = S.loadDeck(picked.data)", "const picked = pickDeck(deckData), deck = S.loadDeck(deckData)"),
 ('papers_oldest_first', 'glue', "  return out.reverse();", "  return out;"),
 ('wash_guard_gone', 'glue', "if (isWash(e)) return st.day >= GW_FROM", "if (false) return st.day >= GW_FROM"),
 ('wash_guard_gate_loose', 'glue', "if (isWash(e)) return st.day >= GW_FROM &&", "if (isWash(e)) return st.day >= 800 &&"),
 ('sanitize_summary_any', 'glue', "|| !o.summary || typeof o.summary !== 'object')", ")"),
 ('open_refused_marked_restored', 'glue', "deck, picked, restored: false, note: 'the saved story was refused", "deck, picked, restored: true, note: 'the saved story was refused"),
 ('step_errors_dropped', 'glue', "out.errors.push(it.id + ': ' + g); continue; }", "continue; }"),
 # the page save and the loader (flag off must be untouched)
 ('state_copies_story_always', 'gift', "if (sy) s.story = sy; }", "if (o.story) s.story = o.story; }"),
 ('state_story_without_glue', 'gift', "const SG = root.LI_STORY_GLUE, sy = SG && SG.sanitize && o.story ? SG.sanitize(o.story) : null;", "const sy = o.story || null;"),
 ('state_story_unsanitised', 'gift', "SG.sanitize(o.story) : null;", "o.story : null;"),
 ('new_state_has_story', 'gift', "s.opening = bool(o.opening); s.dockDone = bool(o.dockDone);", "s.story = {}; s.opening = bool(o.opening); s.dockDone = bool(o.dockDone);"),
 ('loader_without_story_flag', 'html', "&&/[?&]story=1(&|$)/.test(location.search))document.write('<script src=\"story/story.js\">", "&&true)document.write('<script src=\"story/story.js\">"),
 ('loader_without_gift_flag', 'html', "<script>if(/[?&]game=gift/.test(location.search)&&/[?&]story=1(&|$)/.test", "<script>if(true&&/[?&]story=1(&|$)/.test"),
 ('loader_story_prefix', 'html', "story=1(&|$)/.test(location.search))document.write('<script src=\"story/story.js\">", "story=1/.test(location.search))document.write('<script src=\"story/story.js\">"),
 ('loader_glue_before_twin', 'html', "<script src=\"story/deck_twin.js\"><\\/script><script src=\"story_glue.js\"><\\/script>", "<script src=\"story_glue.js\"><\\/script><script src=\"story/deck_twin.js\"><\\/script>"),
]

def run(env_over):
    env = dict(os.environ); env.update(env_over)
    p = subprocess.run(['node', TEST], capture_output=True, text=True, env=env, timeout=300)
    out = p.stdout + p.stderr
    fails = [l for l in out.splitlines() if l.startswith('FAIL')]
    last = out.strip().splitlines()[-1] if out.strip() else ''
    return p.returncode, fails, last

def main():
    code, fails, last = run({})
    if code != 0:
        print('GOOD VERSION FAILS', fails[:3]); sys.exit(2)
    print('good version: ' + last)
    src = {k: open(os.path.join(ROOT, v)).read() for k, v in FILES.items()}
    caught = 0; bad = []
    for name, which, old, new in M:
        if src[which].count(old) != 1:
            print('%-36s BAD MUTATION TEXT (found %d times)' % (name, src[which].count(old))); bad.append(name); continue
        d = tempfile.mkdtemp(prefix='gluemut_')
        try:
            paths = {k: os.path.join(ROOT, v) for k, v in FILES.items()}
            tmp = os.path.join(d, FILES[which]); open(tmp, 'w').write(src[which].replace(old, new, 1)); paths[which] = tmp
            code, fails, last = run({'GLUE_FILE': paths['glue'], 'GIFT_FILE': paths['gift'], 'HTML_FILE': paths['html']})
            if code != 0 and fails:
                caught += 1; print('%-36s CAUGHT  %s' % (name, fails[0][:90]))
            else:
                bad.append(name); print('%-36s SURVIVED (exit=%s) %s' % (name, code, last[:60]))
        finally:
            shutil.rmtree(d, ignore_errors=True)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(M)))
    sys.exit(0 if caught == len(M) else 1)

main()
