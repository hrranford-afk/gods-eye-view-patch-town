/* Shared helpers for the job checkers in orders/jobs/<ID>/check.js.  DO NOT EDIT (a job never edits this file).
   Each checker tests BEHAVIOUR through the job's API with its own scenarios. It never reads answer files. */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.resolve(__dirname, '..', '..');           /* games/living-islands */

/* write straight to the terminal (never lost when the checker exits) */
function out(line) {
  const b = Buffer.from(line + '\n'); let off = 0;
  while (off < b.length) { try { off += fs.writeSync(1, b, off); } catch (e) { if (e.code !== 'EAGAIN') throw e; } }
}

function harness(job) {
  let n = 0, bad = 0;
  const shown = new Set();
  function check(cond, msg) {
    n++;
    if (cond) { if (!shown.has(msg) && shown.size < 400) out('PASS ' + msg); shown.add(msg); return true; }
    bad++; out('FAIL ' + msg); return false;
  }
  function finish() {
    out(job + ': ' + n + ' checks, ' + bad + ' failed');
    out(bad ? 'RESULT FAIL (' + bad + ')' : 'RESULT PASS');
    process.exit(bad ? 1 : 0);
  }
  /* run one part; a crash inside a part is a FAIL, not a stop */
  function part(name, fn) {
    try { fn(); } catch (e) { check(false, name + ': the check could not run, your code threw: ' + String(e && e.message || e).slice(0, 160)); }
  }
  return { check, finish, part, count: () => ({ n, bad }) };
}

/* fixed-seed random numbers (mulberry32): the same every run */
function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.range = (lo, hi) => lo + f() * (hi - lo);
  return f;
}

const BANNED = [
  [/orders/, 'the word "orders" (a model must not look at the job folder)'],
  [/check\.js|answers/, 'check.js or answers (a model must not look at the checker)'],
  [/process\.argv|require\.main|module\.parent|\.stack\b|callsite/i, 'who-is-calling tricks (process.argv, require.main, .stack)'],
  [/child_process|Math\.random|Date\.now|new Date|performance\.now/, 'clocks, random or child processes (a model must be pure and the same every run)']
];

/* Load the job's module. Returns the module or null (with FAIL lines printed). */
function load(H, rel, names) {
  const file = path.join(ROOT, rel);
  if (!H.check(fs.existsSync(file), rel + ' exists')) return null;
  const pj = path.join(path.dirname(file), 'package.json');
  let okPj = false; try { okPj = JSON.parse(fs.readFileSync(pj, 'utf8')).type === 'commonjs'; } catch (e) {}
  H.check(okPj, path.dirname(rel) + '/package.json says { "type": "commonjs" }');
  const src = fs.readFileSync(file, 'utf8');
  for (const [re, what] of BANNED) H.check(!re.test(src), rel + ' does not use ' + what);
  let M = null;
  try { M = require(file); } catch (e) { H.check(false, rel + ' loads without error: ' + e.message); return null; }
  let all = true;
  for (const k of names) all = H.check(M && typeof M[k] === 'function', rel + ' exports a function ' + k + '()') && all;
  return all ? M : null;
}

/* run a node file from a directory; returns text + exit code */
function run(file, cwd) {
  try { const out = cp.execFileSync('node', [file], { cwd: cwd || ROOT, encoding: 'utf8', timeout: 300000, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }); return { out, code: 0 }; }
  catch (e) { return { out: (e.stdout || '') + (e.stderr || ''), code: e.status == null ? 1 : e.status }; }
}

/* The job's OWN tests: must exist, use the model, pass with "ALL PASS (N checks)" as the last line,
   and must FAIL when the model is replaced by an empty stub (tests that test nothing do not count). */
function ownTests(H, testRel, modelRel, min) {
  const tf = path.join(ROOT, testRel);
  if (!H.check(fs.existsSync(tf), testRel + ' exists (your own tests)')) return;
  const src = fs.readFileSync(tf, 'utf8');
  H.check(src.indexOf(path.basename(modelRel)) >= 0, testRel + ' requires ' + path.basename(modelRel));
  const r = run(testRel);
  const last = r.out.trim().split('\n').pop() || '';
  const m = /^ALL PASS \((\d+) checks\)$/.exec(last);
  H.check(r.code === 0 && !!m && !/^FAIL/m.test(r.out), testRel + ' passes, last line "ALL PASS (N checks)" (got: ' + last.slice(0, 80) + ')');
  H.check(!!m && +m[1] >= min, testRel + ' has at least ' + min + ' checks (has ' + (m ? m[1] : 0) + ')');
  /* bite test: the same tests in a temp copy with the model emptied */
  const top = modelRel.split('/')[0];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jobbite-'));
  let r2;
  try {
    for (const e of fs.readdirSync(ROOT)) { if (e === top) continue; try { fs.symlinkSync(path.join(ROOT, e), path.join(tmp, e)); } catch (x) {} }
    fs.cpSync(path.join(ROOT, top), path.join(tmp, top), { recursive: true });
    fs.writeFileSync(path.join(tmp, modelRel), "'use strict';\nmodule.exports = {};\n");
    r2 = run(testRel, tmp);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const last2 = r2.out.trim().split('\n').pop() || '';
  H.check(r2.code !== 0 || !/^ALL PASS/.test(last2), testRel + ' FAILS when ' + modelRel + ' is emptied (your tests really test the model)');
}

const refused = r => !!r && r.ok === false && typeof r.why === 'string' && r.why.trim().length > 3;
const accepted = r => !!r && r.ok === true;
const snap = s => JSON.stringify(s);
const near = (a, b, tol) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= (tol == null ? 1e-9 : tol);

module.exports = { ROOT, harness, rng, load, run, ownTests, refused, accepted, snap, near };
