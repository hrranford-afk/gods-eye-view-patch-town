#!/usr/bin/env node
/* THE GIFT: CAPTURE HARNESS. Records real gameplay of the Gift page for the opening film.
   Run (see CAPTURE.md):  NODE_PATH=$(npm root -g) node capture/capture.js --shots capture/shotlist.example.json
   Drives the page ONLY through handles and page parameters that already exist (islands_look.html, __gift, __li, __boat).
   Never edits a game file. Never fakes a shot: a shot whose needs are not met is skipped and logged as skipped. */
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const net = require('net');

const BANNER = 'STEPPED CAPTURE, not real time';
const REAL_BANNER = 'REAL-TIME RECORDING (playwright video of the live page; frame timing is the browser\'s own, not stepped)';
const SWIFTSHADER_ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'];
const DEFAULT_BASE = 'islands_look.html?game=gift&device=ipad';
const EASES = ['linear', 'inOutCubic', 'inOutSine', 'outCubic', 'inCubic'];
const MAX_CLOCK_STEP = 0.25;   /* gift_day.js caps one tick at 0.25 s (Math.min(.25, ...)), so one stepped frame cannot carry more than that in clock mode */
const SHOT_KEYS = ['id', 'title', 'query', 'needs', 'setup', 'camera', 'duration', 'fps', 'step', 'note'];
const CAM_KEY_KEYS = ['t', 'anchor', 'target', 'eye', 'dist', 'theta', 'phi', 'ty', 'fov', 'ease'];
const ANCHOR_RE = /^(float\d+|tender|tender-wp|yard|post|dock|crate|hut|stump|shore|wreck|barrel|robot\d+|build:(cottage|kiosk|cistern|hide)|site:(jetty|cottage|kiosk|cistern|hide))$/;
const PATH_RE = /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*(\(\))?)*$/;   /* a plain handle path such as __gift.phys().advance; no arbitrary code */

/* ------------------------------------------------------------------ pure helpers (tested in tests/capture-test.js) */

const isNum = v => typeof v === 'number' && Number.isFinite(v);

function parseQuery(q) {   /* "a=1&b=2" or {a:1} -> array of [k,v] */
  if (q === undefined || q === null || q === '') return [];
  if (typeof q === 'string') return q.replace(/^[?&]/, '').split('&').filter(Boolean).map(p => { const i = p.indexOf('='); return i < 0 ? [decodeURIComponent(p), ''] : [decodeURIComponent(p.slice(0, i)), decodeURIComponent(p.slice(i + 1))]; });
  return Object.keys(q).map(k => [k, String(q[k])]);
}

function validateShotList(input, opts) {
  opts = opts || {};
  const errors = [];
  let list = input;
  if (list && !Array.isArray(list) && typeof list === 'object') list = list.shots;
  if (!Array.isArray(list)) return { ok: false, errors: ['the shot list must be an array of shots, or an object with a "shots" array'], shots: [] };
  if (list.length === 0) return { ok: false, errors: ['the shot list is empty'], shots: [] };
  const ids = new Set(), shots = [];
  list.forEach((s, i) => {
    const E = m => errors.push('shot ' + (i + 1) + (s && typeof s.id === 'string' ? ' ("' + s.id + '")' : '') + ': ' + m);
    if (!s || typeof s !== 'object' || Array.isArray(s)) { E('a shot must be an object'); return; }
    Object.keys(s).forEach(k => { if (!SHOT_KEYS.includes(k)) E('unknown field "' + k + '" (allowed: ' + SHOT_KEYS.join(', ') + ')'); });
    if (typeof s.id !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/.test(s.id)) E('id must be lower-case letters, digits, - or _ (got ' + JSON.stringify(s.id) + ')');
    else if (ids.has(s.id)) E('id is used twice'); else ids.add(s.id);
    if (!isNum(s.duration) || s.duration < 0.1 || s.duration > 120) E('duration must be a number of seconds between 0.1 and 120 (got ' + JSON.stringify(s.duration) + ')');
    const fps = s.fps === undefined ? 12 : s.fps;
    if (!Number.isInteger(fps) || fps < 1 || fps > 60) E('fps must be a whole number from 1 to 60 (got ' + JSON.stringify(s.fps) + ')');
    if (isNum(s.duration) && Number.isInteger(fps)) { const n = Math.round(s.duration * fps); if (n < 1 || n > 3000) E('duration x fps gives ' + n + ' frames; it must be 1 to 3000'); }
    if (s.step !== undefined) {
      if (!isNum(s.step) || s.step <= 0 || s.step > 10) E('step (game seconds per captured frame) must be a number above 0 and at most 10 (got ' + JSON.stringify(s.step) + ')');
      else if (opts.stepMode === 'clock' && s.step > MAX_CLOCK_STEP) E('step ' + s.step + ' s is over ' + MAX_CLOCK_STEP + ' s: the game caps one tick at 0.25 s, so use --step-mode advance for bigger steps');
    }
    if (s.query !== undefined) {
      if (typeof s.query === 'string') { if (/\s/.test(s.query)) E('query must not contain spaces'); }
      else if (s.query && typeof s.query === 'object' && !Array.isArray(s.query)) { Object.keys(s.query).forEach(k => { if (!/^[\w.-]+$/.test(k)) E('query key "' + k + '" is not a plain name'); if (!['string', 'number', 'boolean'].includes(typeof s.query[k])) E('query value for "' + k + '" must be text, a number or true/false'); }); }
      else E('query must be a text like "stage=yard&weather=rain" or an object of plain values');
      if (parseQuery(s.query).some(([k]) => k === 'dev')) E('do not set dev in a shot; clean mode is the default and --dev turns the developer overlay on for the whole run');
    }
    if (s.needs !== undefined) {
      if (!Array.isArray(s.needs)) E('needs must be a list of text items');
      else s.needs.forEach(n => { if (typeof n !== 'string' || !(/^&[\w.-]+(=.*)?$/.test(n) || /^handle:/.test(n) || /^feature:\S.*/.test(n))) E('needs item ' + JSON.stringify(n) + ' must look like "&param=value", "handle:__gift.phys().floats" or "feature:text about something that does not exist yet"'); else if (/^handle:/.test(n) && !PATH_RE.test(n.slice(7))) E('needs item ' + JSON.stringify(n) + ' is not a plain handle path'); });
    }
    if (s.setup !== undefined) {
      if (!Array.isArray(s.setup)) E('setup must be a list of steps');
      else s.setup.forEach((st, j) => {
        const W = m => E('setup step ' + (j + 1) + ' ' + m);
        if (!st || typeof st !== 'object') { W('must be an object'); return; }
        Object.keys(st).forEach(k => { if (!['call', 'args', 'wait', 'note'].includes(k)) W('has unknown field "' + k + '"'); });
        if (st.wait !== undefined) { if (!isNum(st.wait) || st.wait < 0 || st.wait > 60000) W('wait must be milliseconds from 0 to 60000'); if (st.call !== undefined) W('cannot have both call and wait'); }
        else if (typeof st.call !== 'string' || !PATH_RE.test(st.call)) W('needs "call" with a plain handle path such as "__gift.phys().advance" (got ' + JSON.stringify(st.call) + ')');
        else if (st.args !== undefined && !Array.isArray(st.args)) W('args must be a list');
      });
    }
    if (s.camera !== undefined && s.camera !== null) {
      const c = s.camera;
      if (typeof c !== 'object' || Array.isArray(c)) E('camera must be an object with keys');
      else {
        Object.keys(c).forEach(k => { if (!['keys', 'ease'].includes(k)) E('camera has unknown field "' + k + '"'); });
        if (c.ease !== undefined && !EASES.includes(c.ease)) E('camera ease must be one of ' + EASES.join(', '));
        if (!Array.isArray(c.keys) || c.keys.length < 1) E('camera.keys must hold at least one keyframe');
        else {
          let prev = -1;
          c.keys.forEach((k, j) => {
            const K = m => E('camera key ' + (j + 1) + ' ' + m);
            if (!k || typeof k !== 'object') { K('must be an object'); return; }
            Object.keys(k).forEach(x => { if (!CAM_KEY_KEYS.includes(x)) K('has unknown field "' + x + '"'); });
            if (!isNum(k.t) || k.t < 0 || k.t > 1) K('t must be a number from 0 (start of the shot) to 1 (end)'); else { if (k.t <= prev) K('t must rise from one key to the next'); prev = k.t; }
            if (k.anchor !== undefined && (typeof k.anchor !== 'string' || !ANCHOR_RE.test(k.anchor))) K('anchor "' + k.anchor + '" is not a known anchor (float0.., site:cistern.., tender, tender-wp, yard, post, dock, crate, hut, stump, shore, wreck, barrel, robot0.., build:cistern..)');
            if (k.target !== undefined && !(k.target && isNum(k.target.x) && isNum(k.target.z))) K('target needs numbers x and z (and optional y)');
            if (k.eye !== undefined && !(k.eye && isNum(k.eye.x) && isNum(k.eye.y) && isNum(k.eye.z))) K('eye needs numbers x, y and z');
            if (k.eye !== undefined && k.anchor === undefined && k.target === undefined && j === 0) K('an eye position needs an anchor or a target to look at');
            ['dist', 'theta', 'phi', 'ty', 'fov'].forEach(f => { if (k[f] !== undefined && !isNum(k[f])) K(f + ' must be a number'); });
            if (k.dist !== undefined && isNum(k.dist) && (k.dist < 9 || k.dist > 420)) K('dist must be between 9 and 420 (the page clamps it)');
            if (k.ease !== undefined && !EASES.includes(k.ease)) K('ease must be one of ' + EASES.join(', '));
          });
          if (c.keys[0] && c.keys[0].anchor === undefined && c.keys[0].target === undefined && c.keys[0].eye === undefined) E('the first camera key needs an anchor or a target');
        }
      }
    }
    if (typeof s.id === 'string') {
      const frames = isNum(s.duration) ? Math.round(s.duration * fps) : 0;
      shots.push(Object.assign({}, s, { fps, frames, step: s.step === undefined ? null : s.step }));
    }
  });
  return { ok: errors.length === 0, errors, shots: errors.length ? [] : shots };
}

/* the step size in game seconds for one captured frame: explicit step, else 1/fps (game speed 1x) */
function stepFor(shot) { return shot.step !== null && shot.step !== undefined ? shot.step : 1 / shot.fps; }

function stepBanner(shot, mode) {
  const st = stepFor(shot);
  return BANNER + ': ' + st.toFixed(4) + ' s of game time per frame, ' + shot.fps + ' fps output (' + (st * shot.fps).toFixed(2) + 'x game speed), step mode ' + mode;
}

function buildUrl(base, shotQuery, opts) {   /* base: full URL or path with query; later keys win; clean mode adds dev=0 */
  opts = opts || {};
  const i = base.indexOf('?'), head = i < 0 ? base : base.slice(0, i), pairs = [];
  const put = (k, v) => { const at = pairs.findIndex(p => p[0] === k); if (at >= 0) pairs[at][1] = v; else pairs.push([k, v]); };
  parseQuery(i < 0 ? '' : base.slice(i + 1)).forEach(([k, v]) => put(k, v));
  parseQuery(opts.extra).forEach(([k, v]) => put(k, v));
  parseQuery(shotQuery).forEach(([k, v]) => put(k, v));
  if (!pairs.some(p => p[0] === 'glide')) pairs.push(['glide', '0']);   /* the dawn camera glide would fight the camera path */
  put('dev', opts.dev ? '1' : '0');
  return head + '?' + pairs.map(([k, v]) => encodeURIComponent(k) + (v === '' ? '' : '=' + encodeURIComponent(v).replace(/%2C/g, ',')).replace(/%3A/g, ':')).join('&');
}

/* page parameters a page really reads: looks for  get('name') / has('name')  in the given source texts */
function pageReadsParam(sources, name) {
  const re = new RegExp('(?:get|has)\\(\\s*[\'"]' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\'"]\\s*\\)');
  return sources.some(t => re.test(t));
}

/* static needs (no browser): returns {met, reason} ; handle needs are checked later in the page (see runtimeNeeds) */
function checkStaticNeeds(needs, ctx) {
  for (const n of needs || []) {
    if (n.startsWith('&')) {
      const name = n.slice(1).split('=')[0];
      if (!ctx.sources || ctx.sources.length === 0) return { met: false, reason: 'cannot verify page parameter "' + name + '": no page source to read (give --root, or the shot is skipped, never assumed)' };
      if (!pageReadsParam(ctx.sources, name)) return { met: false, reason: 'the page does not read the parameter "' + name + '" (needs ' + n + ')' };
    } else if (n.startsWith('feature:')) {
      const f = n.slice(8).trim();
      if (!(ctx.have || []).some(h => h && f.includes(h))) return { met: false, reason: 'needs a feature that does not exist yet: ' + f };
    }
  }
  return { met: true, reason: '' };
}

function easeFn(name, u) {
  switch (name) {
    case 'linear': return u;
    case 'inCubic': return u * u * u;
    case 'outCubic': return 1 - Math.pow(1 - u, 3);
    case 'inOutSine': return -(Math.cos(Math.PI * u) - 1) / 2;
    default: return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  }
}

/* resolved keys: [{t,tx,tz,ty,dist,theta,phi,fov,ease}] -> the camera at u in 0..1. Self-contained (it is also sent into the page for --real-time). */
function camAt(keys, u, shotEase) {
  const ease = (name, x) => name === 'linear' ? x : name === 'inCubic' ? x * x * x : name === 'outCubic' ? 1 - Math.pow(1 - x, 3) : name === 'inOutSine' ? -(Math.cos(Math.PI * x) - 1) / 2 : (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const F = ['tx', 'tz', 'ty', 'dist', 'theta', 'phi', 'fov'];
  u = Math.max(0, Math.min(1, u));
  if (u <= keys[0].t) { const o = {}; F.forEach(f => { if (keys[0][f] !== undefined) o[f] = keys[0][f]; }); return o; }
  const last = keys[keys.length - 1];
  if (u >= last.t) { const o = {}; F.forEach(f => { if (last[f] !== undefined) o[f] = last[f]; }); return o; }
  let i = 0; while (i < keys.length - 2 && u > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], x = ease(b.ease || shotEase || 'inOutCubic', (u - a.t) / (b.t - a.t)), o = {};
  F.forEach(f => { if (a[f] !== undefined && b[f] !== undefined) o[f] = a[f] + (b[f] - a[f]) * x; else if (b[f] !== undefined) o[f] = b[f]; else if (a[f] !== undefined) o[f] = a[f]; });
  return o;
}

/* fill the gaps in the keyframes: anchors become x,z; a missing field is carried from the key before (or from the page camera at the start);
   an eye position is converted to the page's orbit (theta, phi, dist) around the target. */
function resolveKeys(keys, anchors, start) {
  const out = []; let cur = Object.assign({ tx: 0, tz: 0, ty: 0, dist: 22, theta: 0.7, phi: 0.62 }, start || {});
  for (const k of keys) {
    const n = Object.assign({}, cur); n.t = k.t; delete n.ease;
    let at = null;
    if (k.anchor !== undefined) { at = anchors[k.anchor]; if (!at) return { ok: false, reason: 'anchor "' + k.anchor + '" is not available on this page right now' }; }
    if (k.target) at = k.target;
    if (at) { n.tx = at.x; n.tz = at.z; if (at.y !== undefined && isNum(at.y)) n.ty = at.y; }
    ['dist', 'theta', 'phi', 'ty', 'fov'].forEach(f => { if (k[f] !== undefined) n[f] = k[f]; });
    if (k.eye) {
      const dx = k.eye.x - n.tx, dy = k.eye.y - (n.ty || 0), dz = k.eye.z - n.tz, d = Math.hypot(dx, dy, dz) || 1;
      n.dist = d; n.theta = Math.atan2(dx, dz); n.phi = Math.asin(Math.max(-1, Math.min(1, dy / d)));   /* inverse of the page's applyCam */
    }
    if (k.ease) n.ease = k.ease;
    out.push(n); cur = n;
  }
  return { ok: true, keys: out };
}

function mp4Args(o) {   /* o: {pattern, fps, out, comment, startNumber} */
  const a = ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(o.fps)];
  if (o.startNumber !== undefined) a.push('-start_number', String(o.startNumber));
  a.push('-i', o.pattern, '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', String(o.fps), '-movflags', '+faststart');
  if (o.comment) a.push('-metadata', 'comment=' + o.comment);
  a.push(o.out); return a;
}
function gifArgs(o) {   /* o: {input, inputFps, out, width, fps}; input is an mp4 or a frame pattern */
  const a = ['-y', '-hide_banner', '-loglevel', 'error'];
  if (o.inputFps) a.push('-framerate', String(o.inputFps));
  a.push('-i', o.input, '-vf', 'fps=' + (o.fps || 10) + ',scale=' + (o.width || 480) + ':-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse', '-loop', '0', o.out); return a;
}
function concatArgs(o) { return ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', o.list, '-c', 'copy', '-movflags', '+faststart', '-metadata', 'comment=' + (o.comment || ''), o.out]; }
function extractArgs(o) { return ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(o.skip || 0), '-i', o.input, '-t', String(o.duration), '-vf', 'fps=' + o.fps, o.pattern]; }
function webmToMp4Args(o) { return ['-y', '-hide_banner', '-loglevel', 'error', '-ss', String(o.skip || 0), '-i', o.input, '-t', String(o.duration), '-vf', 'fps=' + o.fps + ',pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-metadata', 'comment=' + (o.comment || ''), o.out]; }

function frameName(i) { return 'frame_' + String(i).padStart(5, '0') + '.png'; }

/* the log: one object, written as log.json */
function newLog(info) { return Object.assign({ harness: 'capture.js', banner: info.mode === 'real-time' ? REAL_BANNER : BANNER, shots: [] }, info); }
function logShot(log, entry) { log.shots.push(entry); return entry; }

/* "__gift.phys().advance" -> resolves in the page; returns {ok, reason, value}. Source text of this function is sent into the page. */
function resolveHandleInPage(pathStr, args, callIt) {
  const parts = pathStr.split('.'); let obj = window, parent = window;
  for (let i = 0; i < parts.length; i++) {
    const m = /^([\w$]+)(\(\))?$/.exec(parts[i]); if (!m) return { ok: false, reason: 'bad path ' + pathStr };
    if (obj === undefined || obj === null) return { ok: false, reason: pathStr + ': "' + parts[i - 1] + '" is not there on this page' };
    parent = obj; obj = obj[m[1]];
    if (obj === undefined || obj === null) return { ok: false, reason: pathStr + ': "' + m[1] + '" does not exist on this page' };
    if (m[2]) { if (typeof obj !== 'function') return { ok: false, reason: pathStr + ': "' + m[1] + '" is not a function' }; obj = obj.call(parent); }
  }
  if (!callIt) return { ok: true };
  if (typeof obj !== 'function') return { ok: false, reason: pathStr + ' is not a function' };
  let v; try { v = obj.apply(parent, args || []); } catch (e) { return { ok: false, reason: pathStr + ' threw: ' + e.message, threw: true }; }
  try { JSON.stringify(v); } catch (e) { v = String(v); }
  return { ok: true, value: v === undefined ? null : v };
}

/* named places in the world, read only from the page's own handles; null when the handle is not there */
function anchorsInPage(names) {
  const out = {}, f = (fn) => { try { return fn(); } catch (e) { return null; } };
  const xz = o => (o && typeof o.x === 'number' && typeof o.z === 'number') ? { x: o.x, z: o.z } : null;
  names.forEach(n => {
    let r = null; const m = /^float(\d+)$/.exec(n), r2 = /^robot(\d+)$/.exec(n), b = /^build:(\w+)$/.exec(n);
    if (m) r = f(() => xz(window.__gift.phys().floats().filter(q => !q.gone)[+m[1]]));
    else if (r2) r = f(() => xz(window.__li.campstart.rt().sim().robots[+r2[1]]));
    else if (b) r = f(() => xz(window.__gift.spots().build[b[1]]));
    else if (/^site:/.test(n)) r = f(() => xz(window.__gift.phys().siteOf(n.slice(5)).mark));   /* where the player's build site mark stands (physical.js siteOf) */
    else if (n === 'tender') r = f(() => xz(window.__gift.spots().tender.drop));
    else if (n === 'tender-wp') r = f(() => xz(window.__gift.spots().tender.wp));
    else if (n === 'yard') r = f(() => { const s = window.__gift.phys().layout().stores; return xz({ x: s.reduce((a, q) => a + q.x, 0) / s.length, z: s.reduce((a, q) => a + q.z, 0) / s.length }); });   /* the middle of the four stock stores */
    else if (n === 'post') r = f(() => xz(window.__gift.phys().layout().post));
    else if (n === 'dock') r = f(() => xz(window.__gift.phys().layout().dock.mid));
    else r = f(() => xz(window.__gift.spots()[n]));
    out[n] = r;
  });
  return out;
}

/* ------------------------------------------------------------------ run-time (needs playwright, ffmpeg, a page) */

function parseArgs(argv) {
  const o = { shots: path.join(__dirname, 'shotlist.example.json'), out: null, url: null, base: DEFAULT_BASE, root: path.resolve(__dirname, '..'), port: 0, size: '1280x720', only: null, dev: false, extra: '', realTime: false, glArgs: SWIFTSHADER_ARGS.slice(), hideHud: false, stepMode: 'clock', three: process.env.THREE_JS || (fs.existsSync('/tmp/three.js') ? '/tmp/three.js' : null), dryRun: false, keepFrames: true, have: [], gif: true, concat: true, readyTimeout: 300 };
  const need = (i, k) => { if (i + 1 >= argv.length) throw new Error('missing value after ' + k); return argv[i + 1]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--shots': o.shots = need(i, a); i++; break;
      case '--out': o.out = need(i, a); i++; break;
      case '--url': o.url = need(i, a); i++; break;
      case '--base': o.base = need(i, a); i++; break;
      case '--root': o.root = path.resolve(need(i, a)); i++; break;
      case '--port': o.port = +need(i, a); i++; break;
      case '--size': o.size = need(i, a); i++; break;
      case '--only': o.only = need(i, a).split(','); i++; break;
      case '--extra': o.extra = need(i, a); i++; break;
      case '--have': o.have = need(i, a).split(';').map(s => s.trim()).filter(Boolean); i++; break;
      case '--gl-args': { const v = need(i, a); o.glArgs = v === 'none' ? [] : v.split(/\s+/).filter(Boolean); i++; break; }
      case '--step-mode': o.stepMode = need(i, a); i++; break;
      case '--three': o.three = need(i, a); i++; break;
      case '--ready-timeout': o.readyTimeout = +need(i, a); i++; break;
      case '--dev': o.dev = true; break;
      case '--real-time': o.realTime = true; break;
      case '--hide-hud': o.hideHud = true; break;
      case '--dry-run': o.dryRun = true; break;
      case '--no-gif': o.gif = false; break;
      case '--no-concat': o.concat = false; break;
      case '-h': case '--help': o.help = true; break;
      default: throw new Error('unknown option ' + a + ' (try --help)');
    }
  }
  if (!['clock', 'advance'].includes(o.stepMode)) throw new Error('--step-mode must be clock or advance');
  if (!/^\d+x\d+$/.test(o.size)) throw new Error('--size must look like 1280x720');
  return o;
}

const HELP = 'Usage: NODE_PATH=$(npm root -g) node capture/capture.js [options]\n' +
  '  --shots FILE        shot list JSON (default capture/shotlist.example.json)\n  --out DIR           output folder (default capture/out/<time>)\n' +
  '  --url URL | --base PATH?QUERY   a full page URL, or the path and query served from --root (default ' + DEFAULT_BASE + ')\n' +
  '  --root DIR          folder to serve with python3 -m http.server (default the living-islands folder); also the page source used to check needs\n' +
  '  --size WxH          viewport (default 1280x720)     --only id,id   run only these shots\n' +
  '  --dev               add the page\'s developer overlay (&dev=1)     --extra "a=b&c=d"  extra page parameters for every shot\n' +
  '  --real-time         record the live page with playwright video (for a real GPU machine) instead of stepped capture\n' +
  '  --step-mode clock|advance   clock (default): the page\'s own clock is stepped with playwright\'s clock; advance: __gift.phys().advance(step) per frame\n' +
  '  --gl-args "..."|none   chromium args (default "' + SWIFTSHADER_ARGS.join(' ') + '"; "none" for a real GPU)\n' +
  '  --hide-hud          hide the game\'s DOM interface in the frames (canvas only)\n  --have "feature a;feature b"   features that now exist (clears matching feature: needs)\n' +
  '  --three FILE        local three.js r128 (default $THREE_JS or /tmp/three.js if present; else the page\'s CDN)\n  --dry-run           validate the list, check needs, print the plan, open no browser\n  --no-gif --no-concat   skip the gif or the combined film\n';

function freePort() { return new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); }); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function waitPort(port, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const ok = await new Promise(r => { const c = net.connect(port, '127.0.0.1', () => { c.destroy(); r(true); }); c.on('error', () => r(false)); }); if (ok) return true; await sleep(150); } return false; }
function readSources(root) { const out = []; try { fs.readdirSync(root).filter(f => /\.(html|js)$/.test(f)).forEach(f => out.push(fs.readFileSync(path.join(root, f), 'utf8'))); } catch (e) { /* none */ } return out; }
function run(cmd, args) { const r = cp.spawnSync(cmd, args, { encoding: 'utf8' }); return { ok: r.status === 0, err: (r.stderr || '') + (r.error ? String(r.error) : '') }; }
function gitHead(dir) { const r = cp.spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: dir, encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : null; }

async function main(argv) {
  const o = parseArgs(argv);
  if (o.help) { process.stdout.write(HELP); return 0; }
  const mode = o.realTime ? 'real-time' : 'stepped';
  let raw; try { raw = JSON.parse(fs.readFileSync(o.shots, 'utf8')); } catch (e) { console.error('cannot read the shot list ' + o.shots + ': ' + e.message); return 2; }
  const v = validateShotList(raw, { stepMode: o.realTime ? null : o.stepMode });
  if (!v.ok) { console.error('The shot list is not valid:\n  ' + v.errors.join('\n  ')); return 2; }
  let shots = v.shots;
  if (o.only) { const bad = o.only.filter(i => !shots.some(s => s.id === i)); if (bad.length) { console.error('--only names shots that are not in the list: ' + bad.join(', ')); return 2; } shots = shots.filter(s => o.only.includes(s.id)); }

  const outDir = path.resolve(o.out || path.join(__dirname, 'out', new Date().toISOString().replace(/[:.]/g, '-')));
  const sources = readSources(o.root);
  const log = newLog({ mode, started: new Date().toISOString(), args: { shots: o.shots, size: o.size, dev: o.dev, extra: o.extra, stepMode: o.realTime ? null : o.stepMode, glArgs: o.glArgs, hideHud: o.hideHud, url: o.url, base: o.base, have: o.have }, overlay: o.dev ? 'DEV overlay on (&dev=1)' : 'CLEAN (&dev=0, no developer overlay)', root: o.root, rootGitHead: gitHead(o.root), node: process.version, ffmpeg: null, playwright: null });
  console.log(mode === 'real-time' ? REAL_BANNER : BANNER + ' (every frame is rendered after the game clock was advanced by a fixed step; this is NOT live footage)');

  /* static needs first: skipped shots are logged and never opened */
  const plan = [];
  for (const s of shots) {
    const n = checkStaticNeeds(s.needs, { sources, have: o.have });
    if (!n.met) { console.log('SKIP  ' + s.id + ': ' + n.reason); logShot(log, { id: s.id, title: s.title || null, status: 'skipped', reason: n.reason, needs: s.needs || [] }); } else plan.push(s);
  }
  if (o.dryRun) { plan.forEach(s => console.log('PLAN  ' + s.id + ': ' + s.frames + ' frames at ' + s.fps + ' fps' + (mode === 'stepped' ? ', ' + stepBanner(s, o.stepMode) : ''))); console.log('dry run: nothing captured'); return 0; }

  fs.mkdirSync(outDir, { recursive: true });
  const ff = run('ffmpeg', ['-version']); if (!ff.ok) { console.error('ffmpeg is not available: ' + ff.err); return 3; }
  log.ffmpeg = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).stdout.split('\n')[0];
  let chromium; try { chromium = require('playwright').chromium; log.playwright = require('playwright/package.json').version; } catch (e) { console.error('playwright is not installed (use NODE_PATH=$(npm root -g)): ' + e.message); return 3; }

  let server = null, baseUrl = o.url;
  if (!baseUrl) {
    const port = o.port || await freePort();
    server = cp.spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: o.root, stdio: 'ignore' });
    if (!await waitPort(port, 10000)) { console.error('the page server did not start'); server.kill(); return 3; }
    baseUrl = 'http://127.0.0.1:' + port + '/' + o.base.replace(/^\//, '');
  }
  const [W, H] = o.size.split('x').map(Number);
  const browser = await chromium.launch({ args: o.glArgs });
  const mkctx = async (extra) => { const c = await browser.newContext(Object.assign({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }, extra || {})); if (o.three) await c.route('**/three.min.js', r => r.fulfill({ path: o.three, contentType: 'application/javascript' })); return c; };
  const resultsMp4 = [];
  try {
    for (const s of plan) {
      const entry = await captureShot(o, s, { mkctx, outDir, baseUrl, mode, W, H });
      logShot(log, entry);
      if (entry.status === 'captured') resultsMp4.push(entry);
      fs.writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(log, null, 1));   /* written after every shot so a crash keeps the record */
    }
  } finally { await browser.close(); if (server) server.kill(); }

  if (o.concat && resultsMp4.length > 1) {
    const list = path.join(outDir, 'concat.txt'); fs.writeFileSync(list, resultsMp4.map(e => "file '" + path.resolve(outDir, e.files.mp4) + "'").join('\n') + '\n');
    const r = run('ffmpeg', concatArgs({ list, out: path.join(outDir, 'film.mp4'), comment: log.banner })); log.film = r.ok ? 'film.mp4' : null; if (!r.ok) log.filmError = r.err;
  }
  if (o.gif && resultsMp4.length) {
    const src = resultsMp4.length > 1 && log.film ? path.join(outDir, 'film.mp4') : path.resolve(outDir, resultsMp4[0].files.mp4);
    const r = run('ffmpeg', gifArgs({ input: src, out: path.join(outDir, 'film.gif'), width: 480, fps: 10 })); log.gif = r.ok ? 'film.gif' : null; if (!r.ok) log.gifError = r.err;
  }
  log.finished = new Date().toISOString();
  log.summary = { captured: log.shots.filter(x => x.status === 'captured').length, skipped: log.shots.filter(x => x.status === 'skipped').length, failed: log.shots.filter(x => x.status === 'failed').length };
  fs.writeFileSync(path.join(outDir, 'log.json'), JSON.stringify(log, null, 1));
  console.log('done: ' + JSON.stringify(log.summary) + ' -> ' + outDir);
  return log.summary.failed ? 1 : 0;
}

async function openShotPage(ctx, url, o, errs) {
  const p = await ctx.newPage(); p.setDefaultTimeout(o.readyTimeout * 1000);
  const NOISE = /GL Driver|GPU stall|ReadPixels/;
  p.on('console', m => { if ((m.type() === 'error') && !NOISE.test(m.text()) && errs.length < 30) errs.push(m.text()); });
  p.on('pageerror', e => { if (errs.length < 30) errs.push('pageerror ' + e.message); });
  await p.goto(url);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: o.readyTimeout * 1000 });
  if (/[?&]game=gift/.test(url)) {
    await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: o.readyTimeout * 1000 });
    await p.waitForFunction(() => window.__li.campstart && window.__li.campstart.rt().ready(), null, { timeout: 60000 }).catch(() => { });
    await p.waitForTimeout(3500);   /* the page's own settle time (tests/physical-render.js waits the same) */
    await p.evaluate(() => { try { window.__gift.phys().advance(0.1); } catch (e) { /* opening not on this stage */ } });
  }
  if (o.hideHud) await p.addStyleTag({ content: 'body > *:not(canvas) , #gd, #gd * { visibility: hidden !important; } canvas { visibility: visible !important; }' });
  return p;
}

async function captureShot(o, s, env) {
  const t0 = Date.now(), entry = { id: s.id, title: s.title || null, status: 'failed', mode: env.mode, needs: s.needs || [], fps: s.fps, frames: s.frames, duration: s.duration, steps: [], errors: [] };
  const url = buildUrl(env.baseUrl, s.query, { dev: o.dev, extra: o.extra }); entry.url = url; entry.overlay = o.dev ? 'dev' : 'clean';
  const shotDir = path.join(env.outDir, 'frames', s.id); fs.mkdirSync(shotDir, { recursive: true });
  const ctxOpts = env.mode === 'real-time' ? { recordVideo: { dir: path.join(env.outDir, 'video-' + s.id), size: { width: env.W, height: env.H } } } : null;
  const ctx = await env.mkctx(ctxOpts), errs = entry.errors; let p;
  const skip = (reason) => { entry.status = 'skipped'; entry.reason = reason; entry.frames = 0; console.log('SKIP  ' + s.id + ': ' + reason); try { fs.rmSync(shotDir, { recursive: true, force: true }); } catch (e) { /* none */ } };
  try {
    const tCreate = Date.now();
    p = await openShotPage(ctx, url, o, errs);
    /* needs that only the live page can answer */
    for (const n of s.needs || []) if (n.startsWith('handle:')) {
      const r = await p.evaluate(`(${resolveHandleInPage.toString()})(${JSON.stringify(n.slice(7))}, [], false)`);
      if (!r.ok) { skip('needs handle that is not on the page: ' + r.reason); return entry; }
    }
    /* setup: only handles that already exist; each one logged with what it returned */
    for (const st of s.setup || []) {
      if (st.wait !== undefined) { await p.waitForTimeout(st.wait); entry.steps.push({ wait: st.wait }); continue; }
      const r = await p.evaluate(`(${resolveHandleInPage.toString()})(${JSON.stringify(st.call)}, ${JSON.stringify(st.args || [])}, true)`);
      entry.steps.push({ call: st.call, args: st.args || [], ok: r.ok, result: r.ok ? r.value : r.reason });
      if (!r.ok) { if (r.threw) { entry.reason = 'setup step failed: ' + r.reason; console.log('FAIL  ' + s.id + ': ' + entry.reason); return entry; } skip('setup handle is missing on this page: ' + r.reason); return entry; }
    }
    /* camera */
    const startCam = await p.evaluate(() => { try { return window.__li.clock.cam(); } catch (e) { return null; } });
    let keys = null, ease = null;
    if (s.camera && s.camera.keys) {
      const names = Array.from(new Set(s.camera.keys.map(k => k.anchor).filter(Boolean)));
      const anchors = await p.evaluate(`(${anchorsInPage.toString()})(${JSON.stringify(names)})`);
      const rk = resolveKeys(s.camera.keys, anchors, startCam || {});
      if (!rk.ok) { skip(rk.reason); return entry; }
      keys = rk.keys; ease = s.camera.ease || null; entry.camera = { applied: 'through the page\'s own orbit camera handle: __li.setView({tx,tz,ty,dist,theta,phi}) and __gift.focus (the page has no free eye-position handle; an eye key is converted to the orbit)', anchors, ease: ease || 'inOutCubic', keys };
    } else entry.camera = { applied: 'none: the game\'s own camera is left alone (default framing)', start: startCam };
    const setCam = async (u) => { if (!keys) return null; const c = camAt(keys, u, ease); await p.evaluate(c => { window.__li.setView(c); try { window.__gift.focus(c.tx, c.tz, c.dist, c.theta, c.phi); } catch (e) { /* focus is optional */ } }, c); return c; };

    if (env.mode === 'real-time') return await realTime(o, s, env, entry, { p, ctx, keys, ease, tCreate, shotDir, t0 });

    /* STEPPED CAPTURE */
    const step = stepFor(s);
    entry.stepped = { banner: BANNER, mode: o.stepMode, stepSeconds: step, fps: s.fps, speed: step * s.fps, statement: stepBanner(s, o.stepMode) };
    console.log(stepBanner(s, o.stepMode) + '  [' + s.id + ', ' + s.frames + ' frames]');
    const fake = await ctx.clock.install().then(() => true).catch(e => { entry.clockError = e.message; return false; });
    if (o.stepMode === 'clock' && !fake) { entry.reason = 'could not install the playwright clock: ' + entry.clockError; return entry; }
    if (fake) await p.clock.pauseAt(new Date(Date.now() + 5000));
    const perFrame = o.stepMode === 'clock' ? async () => { await p.clock.fastForward(Math.round(step * 1000)); } : async () => { await p.evaluate(sec => window.__gift.phys().advance(sec), step); if (fake) await p.clock.fastForward(17); };
    entry.cameraSamples = [];
    await setCam(0); for (let i = 0; i < 4; i++) if (fake) await p.clock.fastForward(100);   /* settle the camera snap, not captured */
    const f0 = await p.evaluate(() => window.__liFrames);
    for (let i = 0; i < s.frames; i++) {
      const u = s.frames > 1 ? i / (s.frames - 1) : 0, c = await setCam(u);
      await perFrame();
      await p.screenshot({ path: path.join(shotDir, frameName(i + 1)) });
      if (c && i % Math.max(1, Math.floor(s.frames / 12)) === 0) entry.cameraSamples.push({ frame: i + 1, u: +u.toFixed(4), cam: c });
      if (i === 0 || (i + 1) % 6 === 0 || i + 1 === s.frames) process.stdout.write('  ' + s.id + ' frame ' + (i + 1) + '/' + s.frames + '\n');
    }
    entry.pageRenderedFrames = (await p.evaluate(() => window.__liFrames)) - f0;
    entry.gameTimeAdvanced = +(step * s.frames).toFixed(4);
    entry.honesty = 'Game time was advanced ' + step.toFixed(4) + ' s per frame by ' + (o.stepMode === 'clock' ? 'playwright\'s fake clock (the page\'s own loop ticked once per frame, dt = step; performance.now and requestAnimationFrame are the clock\'s)' : '__gift.phys().advance(step) plus one clock tick; the sky and sea ran on the clock\'s tiny tick only') + '. Wall time per frame is irrelevant. The footage is NOT real time.';
    return await assemble(o, s, env, entry, shotDir, s.fps, log2comment(s, o), t0);
  } catch (e) {
    entry.status = 'failed'; entry.reason = 'error: ' + (e && e.message ? e.message.split('\n')[0] : String(e)); console.log('FAIL  ' + s.id + ': ' + entry.reason); return entry;
  } finally { try { await ctx.close(); } catch (e) { /* closed */ } }
}

function log2comment(s, o) { return o.realTime ? REAL_BANNER : stepBanner(s, o.stepMode); }

async function assemble(o, s, env, entry, shotDir, fps, comment, t0) {
  const mp4 = path.join(env.outDir, s.id + '.mp4'), gif = path.join(env.outDir, s.id + '.gif');
  const a = mp4Args({ pattern: path.join(shotDir, 'frame_%05d.png'), fps, out: mp4, comment });
  const r = run('ffmpeg', a); entry.ffmpeg = { mp4: ['ffmpeg'].concat(a).join(' ') };
  if (!r.ok) { entry.status = 'failed'; entry.reason = 'ffmpeg failed: ' + r.err.slice(0, 300); return entry; }
  let gifOk = false;
  if (o.gif) { const g = gifArgs({ input: mp4, out: gif, width: 400, fps: Math.min(fps, 10) }); const gr = run('ffmpeg', g); entry.ffmpeg.gif = ['ffmpeg'].concat(g).join(' '); gifOk = gr.ok; }
  entry.files = { frames: path.relative(env.outDir, shotDir), firstFrame: path.join(path.relative(env.outDir, shotDir), frameName(1)), mp4: s.id + '.mp4', gif: gifOk ? s.id + '.gif' : null };
  entry.frameCount = fs.readdirSync(shotDir).filter(f => /\.png$/.test(f)).length;
  entry.wallSeconds = +((Date.now() - t0) / 1000).toFixed(1); entry.status = 'captured';
  console.log('OK    ' + s.id + ': ' + entry.frameCount + ' frames, ' + entry.wallSeconds + ' s wall time');
  return entry;
}

async function realTime(o, s, env, entry, X) {
  const { p, ctx, keys, ease, tCreate, shotDir, t0 } = X;
  console.log(REAL_BANNER + '  [' + s.id + ', ' + s.duration + ' s]');
  const startMs = Date.now();
  if (keys) await p.evaluate(`(${function (keys, ease, ms, camAtSrc) {
    const camAt = new Function('return ' + camAtSrc)(); const t0 = performance.now();
    const loop = () => { const u = Math.min(1, (performance.now() - t0) / ms); const c = camAt(keys, u, ease); window.__li.setView(c); try { window.__gift.focus(c.tx, c.tz, c.dist, c.theta, c.phi); } catch (e) { /* optional */ } if (u < 1) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }.toString()})(${JSON.stringify(keys)}, ${JSON.stringify(ease)}, ${s.duration * 1000}, ${JSON.stringify(camAt.toString())})`);
  await p.waitForTimeout(s.duration * 1000);
  const video = p.video(); await p.close(); const vp = await video.path(); await ctx.close();
  const skip = (startMs - tCreate) / 1000;   /* the video starts when the page was created; cut the loading and setup */
  const out = path.join(env.outDir, s.id + '.mp4');
  const a = webmToMp4Args({ input: vp, skip, duration: s.duration, fps: s.fps, out, comment: REAL_BANNER });
  const r = run('ffmpeg', a); entry.ffmpeg = { mp4: ['ffmpeg'].concat(a).join(' ') };
  if (!r.ok) { entry.reason = 'ffmpeg failed: ' + r.err.slice(0, 300); return entry; }
  const ea = extractArgs({ input: vp, skip, duration: s.duration, fps: s.fps, pattern: path.join(shotDir, 'frame_%05d.png') }); const er = run('ffmpeg', ea); entry.ffmpeg.frames = ['ffmpeg'].concat(ea).join(' ');
  let gifOk = false; if (o.gif) { const g = gifArgs({ input: out, out: path.join(env.outDir, s.id + '.gif'), width: 400, fps: Math.min(s.fps, 10) }); gifOk = run('ffmpeg', g).ok; }
  entry.realTime = { banner: REAL_BANNER, videoStartOffsetSeconds: +skip.toFixed(2), recordedSeconds: s.duration };
  entry.files = { frames: path.relative(env.outDir, shotDir), mp4: s.id + '.mp4', gif: gifOk ? s.id + '.gif' : null, webm: path.relative(env.outDir, vp) };
  entry.frameCount = er.ok ? fs.readdirSync(shotDir).filter(f => /\.png$/.test(f)).length : 0; entry.wallSeconds = +((Date.now() - t0) / 1000).toFixed(1); entry.status = 'captured';
  console.log('OK    ' + s.id + ' (real time): ' + entry.frameCount + ' frames extracted'); return entry;
}

module.exports = { BANNER, REAL_BANNER, SWIFTSHADER_ARGS, DEFAULT_BASE, EASES, MAX_CLOCK_STEP, validateShotList, parseQuery, buildUrl, stepFor, stepBanner, pageReadsParam, checkStaticNeeds, easeFn, camAt, resolveKeys, mp4Args, gifArgs, concatArgs, extractArgs, webmToMp4Args, frameName, newLog, logShot, parseArgs, resolveHandleInPage, anchorsInPage, readSources };

if (require.main === module) main(process.argv.slice(2)).then(c => process.exit(c), e => { console.error('capture failed: ' + (e && e.message)); process.exit(1); });
