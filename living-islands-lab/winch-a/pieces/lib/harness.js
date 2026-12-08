/* harness.js (node, CommonJS): serves the repo, opens a piece page in headless chromium and measures it from OUTSIDE.
   Used by tests/piece-shots.js and every pieces/<name>/check.js. Needs NODE_PATH=/opt/node22/lib/node_modules (playwright).
   open(name, {dir, viewport}) -> {page, errors, url, close()}
     dir: serve this folder at pieces/<name>/ instead of the real one (used to prove a check on other pages).
   In the page the harness adds its own copy of obb.js as window.__H.obb and helpers window.__H:
     __H.get(name)  first object with that name in __piece.scene;  __H.size(name) [x,y,z] in metres (own frame);
     __H.aabb(name) {min:[..], max:[..]} world box;  __H.stats() {triangles, drawCalls};  __H.cross(names, allow, tol) pairs passing through
   check(name, fn): runs fn(t, ctx) with t.ok(cond, text) / t.near(v, want, tol, text) / t.range(v, lo, hi, text); prints PASS:/FAIL: lines
     and the last line "RESULT PASS" or "RESULT FAIL" (exit code 1 on fail). */
const http = require('http'), fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '../../../..');
const PIECES_URL = '/games/living-islands/pieces/';
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.css': 'text/css', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };

function serve(over) {
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split('?')[0]), file = null;
      for (const [pre, dir] of Object.entries(over || {})) if (u.startsWith(pre)) file = path.join(dir, u.slice(pre.length));
      if (!file) file = path.join(REPO, u);
      if (file.endsWith('/')) file += 'index.html';
      fs.readFile(file, (e, d) => { if (e) { r.writeHead(404); r.end('not found'); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); r.end(d); });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

const HELPERS = `(function(){ const O = window.__H_OBB; window.__H = {
  obb: O,
  get(n){ const s = window.__piece && window.__piece.scene; return s ? s.getObjectByName(n) : null; },
  size(n){ const o = this.get(n); return o ? O.size(o) : null; },
  aabb(n){ const o = this.get(n); const p = o && O.box(o); if(!p) return null; const mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
    for(const v of p){ const a=[v.x,v.y,v.z]; for(let i=0;i<3;i++){ mn[i]=Math.min(mn[i],a[i]); mx[i]=Math.max(mx[i],a[i]); } } return {min:mn,max:mx}; },
  center(n){ const b = this.aabb(n); return b && b.min.map((v,i)=>(v+b.max[i])/2); },
  stats(){ let tri=0, calls=0; const s = window.__piece && window.__piece.scene; if(!s) return {triangles:0, drawCalls:0};
    s.traverseVisible(o=>{ if(!o.isMesh||!o.geometry) return; const g=o.geometry, n=g.index?g.index.count:(g.attributes.position?g.attributes.position.count:0);
      tri += n/3*(o.isInstancedMesh?o.count:1); calls++; }); return {triangles:Math.round(tri), drawCalls:calls}; },
  tris(n){ const o=this.get(n); let t=0; if(!o) return 0; o.traverse(c=>{ if(!c.isMesh||!c.geometry) return; const g=c.geometry; t+=(g.index?g.index.count:g.attributes.position.count)/3; }); return Math.round(t); },
  cross(names, allow, tol){ const objs = names.map(n=>this.get(n)).filter(Boolean); return O.passThrough(objs, allow||[], tol); },
  view(n){ const c = window.__piece.camera, b = this.aabb(n); if(!c||!b) return null; c.updateMatrixWorld(); const T=window.THREE;
    const ctr = new T.Vector3((b.min[0]+b.max[0])/2,(b.min[1]+b.max[1])/2,(b.min[2]+b.max[2])/2);
    const fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix, new T.Matrix4().copy(c.matrixWorld).invert()));
    const longest = Math.max(b.max[0]-b.min[0], b.max[1]-b.min[1], b.max[2]-b.min[2]);
    return { inView: fr.containsPoint(ctr), dist: c.position.distanceTo(ctr), longest }; },
  missing(names){ return names.filter(n=>!this.get(n)); }
}; })();`;

async function open(name, o) {
  o = o || {};
  const { chromium } = require('playwright');
  const over = {}; if (o.dir) over[PIECES_URL + name + '/'] = path.resolve(o.dir) + '/';
  const srv = await serve(over);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: o.viewport || { width: 698, height: 890 }, hasTouch: true });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  page.on('requestfailed', q => errors.push('request failed: ' + q.url()));
  page.on('response', r => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ': ' + r.url()); });
  const url = 'http://127.0.0.1:' + srv.address().port + PIECES_URL + name + '/index.html';
  const close = async () => { await browser.close(); srv.close(); };
  let ready = false;
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.__piece && window.__piece.ready === true && window.__piece.scene, null, { timeout: o.readyTimeout || 30000 });
    ready = true;
  } catch (e) { errors.push('not ready: no window.__piece with ready:true and scene within the time (' + e.message.split('\n')[0] + ')'); }
  if (ready) {
    const obb = fs.readFileSync(path.join(__dirname, 'obb.js'), 'utf8').replace('root.PieceOBB =', 'root.__H_OBB =');
    await page.addScriptTag({ content: obb }); await page.addScriptTag({ content: HELPERS });
  }
  return { page, errors, url, ready, close, browser };
}

function argDir() { const i = process.argv.indexOf('--dir'); return i > 0 ? process.argv[i + 1] : null; }

async function check(name, fn) {
  let fails = 0, passes = 0;
  const say = (ok, text) => { if (ok) passes++; else fails++; console.log((ok ? 'PASS: ' : 'FAIL: ') + text); return ok; };
  const t = {
    ok: (c, text) => say(!!c, text),
    near: (v, want, tol, text) => say(typeof v === 'number' && Math.abs(v - want) <= tol, `${text}: ${fmt(v)} (want ${want} +-${tol})`),
    range: (v, lo, hi, text) => say(typeof v === 'number' && v >= lo && v <= hi, `${text}: ${fmt(v)} (want ${lo}..${hi})`),
  };
  let ctx = null;
  try {
    ctx = await open(name, { dir: argDir() });
    if (!t.ok(ctx.ready, 'page ready with window.__piece (scene, ready:true)')) throw new Error('stop');
    await fn(t, ctx);
    await new Promise(r => setTimeout(r, 300));
  } catch (e) { if (e.message !== 'stop') say(false, 'check crashed: ' + e.message.split('\n')[0]); }
  if (ctx) { t.ok(ctx.errors.length === 0, 'no page errors' + (ctx.errors.length ? ': ' + ctx.errors.slice(0, 3).join(' | ') : '')); await ctx.close(); }
  console.log(`${passes} passed, ${fails} failed`);
  console.log(fails === 0 && passes > 0 ? 'RESULT PASS' : 'RESULT FAIL');
  process.exitCode = fails === 0 && passes > 0 ? 0 : 1;
}
function fmt(v) { return typeof v === 'number' ? +v.toFixed(4) : String(v); }

/* common checks every piece uses. budget: {triangles, drawCalls} for iPad. */
async function common(t, page, o) {
  const shots = await page.evaluate(() => (window.__piece.shots || []).map(s => s && s.name));
  t.ok(shots.length === 12 && shots.every(n => typeof n === 'string' && n), `__piece.shots has 12 named shots (has ${shots.length})`);
  const miss = await page.evaluate(n => __H.missing(n), o.objects);
  t.ok(miss.length === 0, 'required objects exist' + (miss.length ? ': missing ' + miss.join(', ') : ''));
  let worst = { triangles: 0, drawCalls: 0 };
  const dur = await page.evaluate(() => +window.__piece.duration || 0);
  for (const f of [0, 0.25, 0.5, 0.75, 1]) {
    const s = await page.evaluate(t => { window.__piece.seek(t); return __H.stats(); }, dur * f);
    worst.triangles = Math.max(worst.triangles, s.triangles); worst.drawCalls = Math.max(worst.drawCalls, s.drawCalls);
  }
  t.range(worst.triangles, 1, o.budget.triangles, 'iPad budget: most triangles seen');
  t.range(worst.drawCalls, 1, o.budget.drawCalls, 'iPad budget: most draw calls seen');
  return dur;
}

/* sample(page, dur, dt, fnSource): seeks through the whole piece every dt seconds and evaluates fnSource (a function body string
   run in the page, returns any JSON). Returns [{t, v}]. */
async function sample(page, dur, dt, body) {
  return page.evaluate(([dur, dt, body]) => {
    const f = new Function('t', body), out = [];
    const n = Math.ceil(dur / dt - 1e-9); for (let i = 0; i <= n; i++) { const t = Math.min(dur, i * dt); window.__piece.seek(t); out.push({ t: +t.toFixed(4), v: f(t) }); }
    return out;
  }, [dur, dt, body]);
}

/* names of actions in log order, and whether "want" appears as an ordered subsequence */
function inOrder(names, want) { let i = 0; for (const n of names) if (n === want[i]) i++; return i === want.length; }

module.exports = { REPO, serve, open, check, common, sample, inOrder, argDir };
