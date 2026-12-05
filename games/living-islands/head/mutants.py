#!/usr/bin/env python3
"""Mutant check for head/mounts_model.js. Copies head/ to a temp dir, applies one deliberate break at a time,
and demands a plain 'FAIL:' line from the test (tests/test_mounts.js). Every mutant must be caught, or be named in SURVIVORS below with the reason.
A mutant whose old text is not in the model exactly once is STALE: the run ends with exit 2 (a stale pattern proves nothing).
Run: python3 head/mutants.py [-v] [name ...]        python3 head/mutants.py --stale-selftest   (must exit 2)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))

# (name, old text (must occur exactly once), new text)
M = [
 # ---- the tables ----
 ('roller_head_mount_large', "{ id: 'head', size: 'small', name: 'Head socket'", "{ id: 'head', size: 'large', name: 'Head socket'"),
 ('roller_head_carries_nothing', "pivot: .048, clearAbove: .75 } }, carries: 'head', takesHead", "pivot: .048, clearAbove: .75 } }, takesHead"),
 ('crab_one_head_mount', "    { id: 'head_r', size: 'small', name: 'Right head socket', source: { node: 'head', base: [-.03, -.014, .04], side: -1, at: [-.03, .51, .25] }, takesHead: ['stalk'] },\n", ""),
 ('crab_mounts_not_mirrored', "source: { node: 'head', base: [-.03, -.014, .04], side: -1,", "source: { node: 'head', base: [-.03, -.014, .02], side: -1,"),
 ('crab_mounts_same_side', "base: [-.03, -.014, .04], side: -1,", "base: [-.03, -.014, .04], side: 1,"),
 ('crab_mounts_back_on_shell', "{ id: 'head_l', size: 'small', name: 'Left head socket', source: { node: 'head', base: [.03, -.014, .04], side: 1, at: [.03, .51, .25] }", "{ id: 'head_l', size: 'small', name: 'Left head socket', source: { node: 'head', base: [.2, -.014, .04], side: 1, at: [.2, .51, .25] }"),
 ('crab_mount_place_misstated', "side: 1, at: [.03, .51, .25] }", "side: 1, at: [.03, .61, .25] }"),
 ('crab_shell_mount_kept', "const mountOf = (kind, id) => (MOUNTS[kind] || []).find(m => m.id === id) || null;", "const mountOf = (kind, id) => (MOUNTS[kind] || []).find(m => m.id === id || (id === 'shell_l' && m.id === 'head_l')) || null;"),
 ('neck_price_changed', "kind: 'neck', price: 160,", "kind: 'neck', price: 16,"),
 ('stalk_is_large', "name: 'Eye stalk', size: 'small',", "name: 'Eye stalk', size: 'large',"),
 ('catalogue_text_long', "text: 'A folding neck. The head can peer, crane and look down.'", "text: 'A folding neck. The head can peer, crane and look down at the floor in front.'"),
 ('camera_not_exported', "const partsList = () => Object.keys(PARTS).map(", "const partsList = () => Object.keys(PARTS).filter(k => k !== 'camera_head').map("),
 ('socket_pivot_moved', "at: [0, .672, -.052], pivot: .048,", "at: [0, .672, -.052], pivot: .148,"),
 # ---- the fit rule ----
 ('fit_ignores_size', "if (SIZES.indexOf(m.size) < 0 || p.size !== m.size) return { ok: false, why: 'wrong_size' };", ""),
 ('fit_ignores_taken', "if (r.fitted[mountId]) return { ok: false, why: 'mount_taken' };", ""),
 ('fit_unknown_mount_ok', "if (!m) return { ok: false, why: 'unknown_mount' };", "if (!m) return { ok: true };"),
 ('fit_unknown_part_ok', "if (!p) return { ok: false, why: 'unknown_part' };", "if (!p) return { ok: true };"),
 ('canfit_fits', "function canFit(S, id, mountId, partId, style) {\n  const r = S[id]; if (!r) return { ok: false, why: 'unknown_robot' };", "function canFit(S, id, mountId, partId, style) {\n  const r = S[id]; if (!r) return { ok: false, why: 'unknown_robot' }; if (PARTS[partId] && mountOf(r.kind, mountId) && !r.fitted[mountId] && PARTS[partId].size === mountOf(r.kind, mountId).size) r.fitted[mountId] = partId;"),
 ('refused_fit_still_fits', "const c = canFit(S, id, mountId, partId, style); if (c.ok) { S[id].fitted[mountId] = partId;", "const c = canFit(S, id, mountId, partId, style); if (S[id] && mountOf(S[id].kind, mountId) && !S[id].fitted[mountId]) S[id].fitted[mountId] = partId; if (c.ok) {"),
 ('unfit_keeps_part', "const part = r.fitted[mountId]; delete r.fitted[mountId]; delete r.style[mountId];", "const part = r.fitted[mountId]; delete r.style[mountId];"),
 ('unfit_empty_ok', "if (!r || !r.fitted[mountId]) return { ok: false, why: 'nothing_fitted' };", "if (!r) return { ok: false, why: 'nothing_fitted' };"),
 ('flag_default_fits_neck', "if (w.indexOf('neck') >= 0) out.push({ kind: 'roller', mount: 'head', part: 'neck_arm' });", "if (w.indexOf('neck') >= 0 || !w.length) out.push({ kind: 'roller', mount: 'head', part: 'neck_arm' });"),
 ('flag_one_stalk', "out.push({ kind: 'crab', mount: 'head_l', part: 'eye_stalk', style }); out.push({ kind: 'crab', mount: 'head_r', part: 'eye_stalk', style });", "out.push({ kind: 'crab', mount: 'head_l', part: 'eye_stalk', style });"),
 ('flag_camera_on_crab', "out.push({ kind: 'roller', mount: 'head', part: 'camera_head' });", "out.push({ kind: 'crab', mount: 'head_l', part: 'camera_head' });"),
 # ---- limits and stops ----
 ('no_end_stop_low', "if (q.x < d[0]) { q.x = d[0]; if (q.v < 0) q.v = 0; }", ""),
 ('no_end_stop_high', "if (q.x > d[1]) { q.x = d[1]; if (q.v > 0) q.v = 0; }", ""),
 ('stop_keeps_speed', "if (q.x > d[1]) { q.x = d[1]; if (q.v > 0) q.v = 0; }", "if (q.x > d[1]) { q.x = d[1]; }"),
 ('goals_not_clamped', "q.g = clamp(q.g, d[2], d[3]); const eye", "const eye"),
 ('big_frame_not_cut', "dt = Math.min(dt, .5); const B = body || BODY0, n = Math.ceil(dt / (1 / 120))", "const B = body || BODY0, n = 1"),
 ('zero_dt_steps', "function step(R, dt, body) { if (!(dt > 0)) return R;", "function step(R, dt, body) { if (dt < 0) return R; if (!(dt > 0)) dt = .1;"),
 # ---- the neck arm ----
 ('rest_not_on_head_place', "lean:  [-1.5, 1.05, -1.4, .95, 4, .8, -.9001],", "lean:  [-1.5, 1.05, -1.4, .95, 4, .8, -1.3],"),
 ('rest_head_not_level', "wrist: [-2.4, 1.3, -2.25, 1.15, 7, 1.4, -1.7881],", "wrist: [-2.4, 1.3, -2.25, 1.15, 7, 1.4, -1.5],"),
 ('link_stretches', "wz = ez + Math.sin(t2) * L2, wy = ey + Math.cos(t2) * L2,", "wz = ez + Math.sin(t2) * L2 * 1.2, wy = ey + Math.cos(t2) * L2,"),
 ('wrist_not_solved', "j.turn.g = turn; j.wrist.g = phi - (j.lean.x + j.elbow.x);", "j.turn.g = turn;"),
 ('wrist_ignores_arm', "j.turn.g = turn; j.wrist.g = phi - (j.lean.x + j.elbow.x);", "j.turn.g = turn; j.wrist.g = phi - 1.5;"),
 ('turn_not_solved', "j.turn.g = turn; j.wrist.g", "j.wrist.g"),
 ('look_swivel_stays', "R.gP = a.pitch * (s.pitchK === undefined ? 1 : s.pitchK); j.sw.g = a.yaw;", "R.gP = a.pitch * (s.pitchK === undefined ? 1 : s.pitchK);"),
 ('look_pitch_up', "R.gY = a.yaw; R.gP = a.pitch * (s.pitchK === undefined ? 1 : s.pitchK); j.sw.g", "R.gY = a.yaw; R.gP = -a.pitch * (s.pitchK === undefined ? 1 : s.pitchK); j.sw.g"),
 ('peer_no_reach', "if (s.reach) j.ext.g = clamp((a.dist - .55) / 1.1, .1, 1);", ""),
 ('peer_ends', "{ d: Infinity, lean: OVER.lean, elbow: OVER.elbow, reach: true, look: true, manner: 'lively' }]); }", "{ d: 1, lean: OVER.lean, elbow: OVER.elbow, reach: true, look: true, manner: 'lively' }]); }"),
 ('scan_one_side', "{ d: .75, sw: -.75, yaw: -1.35, pitch: -.1, lean: -.1, elbow: .8, roll: -.12, manner: 'lively' },", "{ d: .75, sw: .75, yaw: 1.35, pitch: -.1, lean: -.1, elbow: .8, roll: -.12, manner: 'lively' },"),
 ('scan_stays_folded', "const UP = { lean: -.3, elbow: .55, ext: .25 }", "const UP = { lean: -.9, elbow: 2.6, ext: 0 }"),
 ('floor_straight_there', "[{ d: .4, sw: 0, lean: -.6, elbow: 1.5, ext: 0, yaw: 0, pitch: .1, roll: 0, manner: 'lively' }, { d: .5, lean: .6,", "[{ d: .5, lean: .6,"),
 ('floor_no_reach', "{ d: 1.5, lean: .8, elbow: .9, ext: 1, look: !!p, yaw: 0, pitch: -1.3, manner: 'lively' }, { d: .7, lean: .8, elbow: .9, ext: 1,", "{ d: 1.5, lean: .8, elbow: .9, ext: 0, look: !!p, yaw: 0, pitch: -1.3, manner: 'lively' }, { d: .7, lean: .8, elbow: .9, ext: 0,"),
 ('floor_looks_level', "{ d: .5, lean: .7, elbow: 1.0, ext: .8, look: !!p, yaw: 0, pitch: -1.3, roll: 0, manner: 'lively' }]); }", "{ d: .5, lean: .7, elbow: 1.0, ext: .8, yaw: 0, pitch: 0, roll: 0, manner: 'lively' }]); }"),
 ('refused_no_tilt', "pitchK: .6, roll: .45, manner: 'lively' }, { d: 1.1, lean: .7, elbow: .9, ext: .8, look: !!tg, roll: -.34,", "pitchK: .6, roll: 0, manner: 'lively' }, { d: 1.1, lean: .7, elbow: .9, ext: .8, look: !!tg, roll: 0,"),
 ('refused_no_pull_back', "[{ d: .7, lean: -.9, elbow: 1.5, ext: 0, look: !!tg, pitchK: .6,", "[{ d: .7, lean: .7, elbow: .9, ext: .8, look: !!tg, pitchK: .6,"),
 ('track_restarts', "function track(R, p) { if (R.target && p) {", "function track(R, p) { R.acts++; if (R.target && p) {"),
 ('track_deaf', "R.target.y = +p.y || 0; R.target.z = +p.z; } return R; }", "R.target.y = +p.y || 0; } return R; }"),
 ('head_turn_slow_as_arm', "turn:  [-1.1, 1.1, -.95, .95, 8, 1.6, 0],", "turn:  [-1.1, 1.1, -.95, .95, 8, .3, 0],"),
 ('servo_no_overshoot', "spring = H1.spring,", "spring = (x, v, g, w, z, vmax, dt) => H1.spring(x, v, g, w, 1.2, vmax, dt),"),
 # ---- battery ----
 ('never_low', "if (!R.low && c < C.LOW) { R.low = true;", "if (!R.low && c < -1) { R.low = true;"),
 ('low_still_gets_up', "if (R.low && mood !== 'droop' && mood !== 'pop') steps = steps.map(", "if (false) steps = steps.map("),
 ('pops_too_soon', "else if (R.low && c >= C.FULL) { R.low = false;", "else if (R.low && c >= C.LOW) { R.low = false;"),
 ('no_pop', "else if (R.low && c >= C.FULL) { R.low = false; if (R.kind === 'neck') start(R, 'pop', null,", "else if (R.low && c >= C.FULL) { R.low = false; if (R.kind === 'neck') start(R, 'rest', null,"),
 # ---- idle, seed ----
 ('never_idle', "if (!R.act && !R.low && R.t >= R.idleAt) idle(R);", ""),
 ('idle_uses_clock', "const r = R.rnd, side = r() < .5 ? -1 : 1; R.idleAt", "const r = Math.random, side = r() < .5 ? -1 : 1; R.idleAt"),
 ('all_seeds_same_clock', "idleAt: C.IDLE_MIN + rnd() * (C.IDLE_MAX - C.IDLE_MIN) * .6,", "idleAt: C.IDLE_MIN,"),
 # ---- the stalks ----
 ('stalks_same_side', "const s = R.side || 1; return start(R, 'scan', null,", "const s = 1; return start(R, 'scan', null,"),
 ('stalks_no_delay', "delay: o.delay === undefined ? (side > 0 ? 0 : .18) : o.delay", "delay: o.delay === undefined ? 0 : o.delay"),
 ('stalk_pop_low', "function stalkPop(R) { return start(R, 'pop', null, [{ d: .5, ext: .9,", "function stalkPop(R) { return start(R, 'pop', null, [{ d: .5, ext: .3,"),
 ('stalk_look_not_aimed', "if (s.look && R.target) { const a = aimAt(R, B, R.target); j.sw.g = a.yaw; j.tilt.g = a.pitch; }", "if (s.look && R.target) { const a = aimAt(R, B, R.target); j.tilt.g = a.pitch; }"),
 ('stalk_aims_from_body_middle', "const toWorld = (B, m, p) => { const k = B.k || 1, lx = (m[0] + p[0]) * k,", "const toWorld = (B, m, p) => { const k = B.k || 1, lx = (p[0]) * k,"),
 ('stalk_eye_ignores_scale', "ly = (m[1] + p[1]) * k,", "ly = (m[1] + p[1]),"),
 ('stalk_refused_same', "const tg = p || R.target, up = R.side > 0; return start(R, 'puzzled', tg,", "const tg = p || R.target, up = true; return start(R, 'puzzled', tg,"),
 ('stalk_retract_stays_up', "function stalkRetract(R) { return start(R, 'retract', null, [{ d: .8, ext: 0,", "function stalkRetract(R) { return start(R, 'retract', null, [{ d: 99, ext: .8,"),
 ('stalk_droop_stays_up', "const STALK_DROOP = { ext: .12, sw: 0, tilt: -.6, splay: 1.15 };", "const STALK_DROOP = { ext: .8, sw: 0, tilt: 0, splay: 1.15 };"),
 ('stalk_droop_stands_straight', "const STALK_DROOP = { ext: .12, sw: 0, tilt: -.6, splay: 1.15 };", "const STALK_DROOP = { ext: .12, sw: 0, tilt: -.6 };"),
 # ---- stow and headroom ----
 ('headroom_ignored_neck', "if (!R.room) { for (const k of STOW.neck) j[k].g = NECK_J[k][6]; R.gP = clamp(R.gP, -NO_ROOM_PITCH, NO_ROOM_PITCH); }", ""),
 ('headroom_neck_swivel_free', "const STOW = { neck: ['sw', 'lean', 'elbow', 'ext'],", "const STOW = { neck: ['lean', 'elbow', 'ext'],"),
 ('headroom_neck_telescope_free', "const STOW = { neck: ['sw', 'lean', 'elbow', 'ext'],", "const STOW = { neck: ['sw', 'lean', 'elbow'],"),
 ('headroom_nod_free', "R.gP = clamp(R.gP, -NO_ROOM_PITCH, NO_ROOM_PITCH); }", "}"),
 ('headroom_ignored_stalk', "if (!R.room) { e = 0; sp = STALK_J.splay[6]; j.tilt.g = clamp(j.tilt.g, -NO_ROOM_PITCH, NO_ROOM_PITCH); }", ""),
 ('headroom_stalk_hinge_free', "if (!R.room) { e = 0; sp = STALK_J.splay[6];", "if (!R.room) { e = 0;"),
 ('headroom_stalk_telescope_free', "if (!R.room) { e = 0; sp = STALK_J.splay[6];", "if (!R.room) { sp = STALK_J.splay[6];"),
 ('headroom_ignored_camera', "if (!R.room) { j.h.g = 0; j.pitch.g = clamp(j.pitch.g, -NO_ROOM_PITCH, NO_ROOM_PITCH); }", ""),
 ('headroom_never_set', "function setHeadroom(R, clear) { R.room = !!clear; return R; }", "function setHeadroom(R, clear) { return R; }"),
 ('headroom_freezes_head', "if (!R.room) { for (const k of STOW.neck) j[k].g = NECK_J[k][6]; R.gP", "if (!R.room) { for (const k of STOW.neck) j[k].g = NECK_J[k][6]; R.gY = 0; R.gP"),
 ('starts_without_room', "charge: 1, low: false, room: true, side:", "charge: 1, low: false, room: false, side:"),
 ('act_end_stays_out', "if (s.rest) { for (const k in T) j[k].g = T[k][6]; R.gY = 0;", "if (s.rest) { R.gY = 0;"),
 ('stowed_always_true', "const stowed = R => STOW[R.kind].every(k => Math.abs(R.j[k].x - R.table[k][6]) < .02);", "const stowed = R => true;"),
 # ---- the camera head and its eye ----
 ('eye_frozen', "j.ex.g = gx; j.ey.g = gy;", ""),
 ('eye_no_vertical', "j.ex.g = gx; j.ey.g = gy;", "j.ex.g = gx;"),
 ('eye_never_blinks', "R.blink = .16; R.blinks++;", "R.blinks++;"),
 ('eye_stays_shut', "if (R.blink > 0) R.blink -= dt;", ""),
 ('eye_does_not_lead', "gx = clamp(wrap(a.yaw - j.yaw.x) / CG.EYE_YAW, -1, 1) + R.ex0 * .12;", "gx = R.ex0 * .12;"),
 ('eye_uses_clock', "const j = R.j, r = R.rnd; let gx = 0, gy = 0;", "const j = R.j, r = Math.random; let gx = 0, gy = 0;"),
 ('eye_slow_as_body', "const eye = R.kind === 'camera' && (k === 'ex' || k === 'ey' || k === 'lid'), hinge", "const eye = false, hinge"),
 ('camera_idle_raises_pole', "R.act = [{ d: 1.6 + r() * .8, h: 0, yaw: side", "R.act = [{ d: 1.6 + r() * .8, h: .5, yaw: side"),
 ('camera_look_pole_down', "h: o.h === undefined ? .5 : o.h, look: true, manner: 'lively' }]); }\nfunction camPeer", "h: 0, look: true, manner: 'lively' }]); }\nfunction camPeer"),
 ('camera_low_lid_open', "j.lid.g = R.blink > 0 ? 1 : R.low ? .62 :", "j.lid.g = R.blink > 0 ? 1 : R.low ? 0 :"),
 ('camera_gaze_ignores_pupil', "return { yaw: R.j.yaw.x + R.j.ex.x * CG.EYE_YAW,", "return { yaw: R.j.yaw.x,"),
 ('camera_settled_counts_eye', "if (R.kind === 'camera' && (k === 'ex' || k === 'ey' || k === 'lid')) continue;", ""),
 # ---- the crab's stalks: the head comes off, the 45 degree V, the fold, the eye styles ----
 ('crab_head_stays_on', "side: 1, at: [.03, .51, .25] }, takesHead: ['stalk'] },", "side: 1, at: [.03, .51, .25] } },"),
 ('crab_head_always_off', "function ownHeadShown(S, id) { const r = S[id]; if (!r) return true;", "function ownHeadShown(S, id) { const r = S[id]; if (!r) return true; if (r.kind === 'crab') return false;"),
 ('head_off_for_any_part', "mt.takesHead.indexOf(p.kind) >= 0) return false;", "mt.takesHead.length > 0) return false;"),
 ('neck_takes_roller_head', "carries: 'head', takesHead: ['camera'] },", "carries: 'head', takesHead: ['camera', 'neck'] },"),
 ('stalk_takes_roller_head', "carries: 'head', takesHead: ['camera'] },", "carries: 'head', takesHead: ['camera', 'stalk'] },"),
 ('camera_keeps_roller_head', "carries: 'head', takesHead: ['camera'] },", "carries: 'head', takesHead: [] },"),
 ('head_back_too_soon', "function ownHeadShown(S, id) { const r = S[id]; if (!r) return true;", "function ownHeadShown(S, id) { const r = S[id]; if (!r) return true; if (Object.keys(r.fitted).length < 2) return true;"),
 ('own_eyes_still_counted', "const own = ownHeadShown(S, id), parts =", "const own = true, parts ="),
 ('stalk_eyes_not_counted', "PARTS[f.part].kind === 'stalk' || PARTS[f.part].kind === 'camera').length;", "PARTS[f.part].kind === 'camera').length;"),
 ('style_default_slot', "style: 'round', styles: {", "style: 'slot', styles: {"),
 ('style_asked_ignored', "if (c.style) S[id].style[mountId] = c.style; } return c; }", "if (c.style) S[id].style[mountId] = PARTS[partId].style; } return c; }"),
 ('style_not_reported', "return { ok: true, style: p.styles ? (style || p.style) : null };", "return { ok: true, style: null };"),
 ('unknown_style_fits', "if (style !== undefined && style !== null && !(p.styles && p.styles[style])) return { ok: false, why: 'unknown_style' };", ""),
 ('style_on_any_part', "if (style !== undefined && style !== null && !(p.styles && p.styles[style])) return", "if (style !== undefined && style !== null && p.styles && !p.styles[style]) return"),
 ('unfit_keeps_style', "delete r.fitted[mountId]; delete r.style[mountId]; return { ok: true, part };", "delete r.fitted[mountId]; return { ok: true, part };"),
 ('flag_eyes_ignored', "const style = styleFlag(eyes); out.push(", "const style = styleFlag(); out.push("),
 ('flag_eyes_any_word', "const styleFlag = e => PARTS.eye_stalk.styles[String(e || '')] ? String(e) : PARTS.eye_stalk.style;", "const styleFlag = e => String(e || PARTS.eye_stalk.style);"),
 ('slot_line_too_long', "text: 'A pop-up stalk with a dark slot eye. Fit two.'", "text: 'A pop-up stalk with a dark slot eye like the visor it had before. Fit two.'"),
 ('styles_not_exported', "styles: p.styles ? Object.keys(p.styles).map(", "styles: p.styles && !p.style ? Object.keys(p.styles).map("),
 ('style_changes_motion', "R.style = styleFlag(o.style); R.wE = 0; return R; };", "R.style = styleFlag(o.style); R.wE = 0; if (R.style === 'slot') R.delay += .2; return R; };"),
 ('splay_not_45', "SEAT: .2, SPLAY: PI / 4,", "SEAT: .2, SPLAY: 1.1,"),
 ('splay_rest_not_flat', "splay: [.5, 1.65, PI / 4, PI / 2, 6, 1.2, PI / 2]", "splay: [.5, 1.65, PI / 4, PI / 2, 6, 1.2, 1.2]"),
 ('splay_inward', "s = R.side > 0 ? 1 : -1; return [s * Math.sin(a), Math.cos(a), 0]; }", "s = R.side > 0 ? 1 : -1; return [-s * Math.sin(a), Math.cos(a), 0]; }"),
 ('splay_both_one_side', "s = R.side > 0 ? 1 : -1; return [s * Math.sin(a), Math.cos(a), 0]; }", "s = 1; return [s * Math.sin(a), Math.cos(a), 0]; }"),
 ('splay_fore_and_aft', "return [s * Math.sin(a), Math.cos(a), 0]; }", "return [0, Math.cos(a), s * Math.sin(a)]; }"),
 ('stalk_stays_straight_up', "sp = s.splay !== undefined ? s.splay : e > .01 ? SG.SPLAY : STALK_J.splay[6];", "sp = s.splay !== undefined ? s.splay : STALK_J.splay[2];"),
 ('stalk_never_unfolds', "sp = s.splay !== undefined ? s.splay : e > .01 ? SG.SPLAY : STALK_J.splay[6];", "sp = STALK_J.splay[6];"),
 ('hinge_swings_past', "hinge ? Math.max(m[1], .7) : m[1], d[4] * slow, dt);", "m[1], d[4] * slow, dt);"),
 ('folds_flat_while_out', "if (sp > SG.GATE && j.ext.x > .1) sp = SG.GATE;", ""),
 ('telescope_out_while_flat', "if (j.splay.x > SG.GATE + .08) e = 0;", ""),
 ('act_end_keeps_want', "R.gY = 0; R.gP = 0; R.wE = 0; }", "R.gY = 0; R.gP = 0; }"),
 ('stowed_ignores_hinge', "stalk: ['ext', 'splay'], camera: ['h'] }", "stalk: ['ext'], camera: ['h'] }"),
 ('stowed_eye_past_the_body', "TRAVEL: .26, SEAT: .2,", "TRAVEL: .26, SEAT: .3,"),
 ('outline_wider_than_body', "const OUTLINE = { crab: { halfWidth: .351, front: .283 } };", "const OUTLINE = { crab: { halfWidth: .551, front: .283 } };"),
 ('eye_stays_at_hinge_length', "const stalkLen = R => SG.SEAT + R.j.ext.x * SG.TRAVEL;", "const stalkLen = R => SG.SEAT;"),
 ('reach_ignores_eye_size', "return { out: Math.abs(m[0] + a[0] * L) + SG.EYE_R, up: a[1] * L + SG.EYE_R, z: m[2] }; }", "return { out: Math.abs(m[0] + a[0] * L), up: a[1] * L, z: m[2] }; }"),
]
# Mutants the test is known not to catch, each with the reason. A survivor not named here fails the run.
SURVIVORS = {
 'unfit_keeps_style': 'no observable difference: fittedOf lists only fitted mounts, and every fit writes the style again (the default if none is asked), so a left-over style is never read',
}

def run_one(m):
    name, old, new = m
    d = tempfile.mkdtemp(prefix='mountmut_')
    try:
        shutil.copytree(HERE, os.path.join(d, 'head'), ignore=shutil.ignore_patterns('__pycache__'))
        f = os.path.join(d, 'head', 'mounts_model.js'); s = open(f).read()
        if s.count(old) != 1:
            return (name, 'STALE', 'old text occurs %d times' % s.count(old))
        open(f, 'w').write(s.replace(old, new))
        try:
            p = subprocess.run(['node', os.path.join('tests', 'test_mounts.js')], cwd=os.path.join(d, 'head'), capture_output=True, text=True, timeout=120)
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
    base = subprocess.run(['node', os.path.join(HERE, 'tests', 'test_mounts.js')], capture_output=True, text=True, timeout=120)
    if base.returncode != 0:
        print('the unmutated test fails:', base.stdout[-300:], base.stderr[-300:]); sys.exit(2)
    caught = stale = known = 0; bad = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        for name, res, why in ex.map(run_one, todo):
            if res == 'SURVIVED' and name in SURVIVORS: res = 'KNOWN'; why = SURVIVORS[name]; known += 1
            if res != 'CAUGHT' or '-v' in sys.argv: print('%-34s %-9s %s' % (name, res, why))
            if res == 'CAUGHT': caught += 1
            if res == 'STALE': stale += 1
            if res == 'SURVIVED': bad.append(name)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(todo)) + (', %d KNOWN SURVIVORS' % known if known else '') + (', %d STALE' % stale if stale else '') + (', UNEXPLAINED SURVIVORS: ' + ' '.join(bad) if bad else ''))
    sys.exit(2 if stale else 1 if bad else 0)

if __name__ == '__main__':
    main()
