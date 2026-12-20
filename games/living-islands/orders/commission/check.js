#!/usr/bin/env node
/* C1 MILL CANARY. Run ON THE MILL from games/living-islands:  node orders/commission/check.js
   It proves the machine can do town work by doing it, and writes answers/mill_report.json. DO NOT EDIT. */
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
let n = 0, bad = 0; const R = { host: os.hostname(), platform: process.platform, cpus: os.cpus().length, ram_gb: +(os.totalmem() / 2 ** 30).toFixed(1), when: new Date().toISOString(), results: {} };
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; return c; };
const sh = (cmd, t) => { try { return { out: cp.execSync(cmd, { encoding: 'utf8', timeout: t || 120000, stdio: ['ignore', 'pipe', 'pipe'] }), code: 0 }; } catch (e) { return { out: (e.stdout || '') + (e.stderr || ''), code: e.status == null ? 1 : e.status }; } };
const ROOT = path.resolve(__dirname, '..', '..');
// 1 tools
for (const [k, cmd] of [['git', 'git --version'], ['node', 'node --version'], ['ffmpeg', 'ffmpeg -version'], ['blender', 'blender --version'], ['vulkaninfo', 'vulkaninfo --summary']]) {
  const r = sh(cmd); R.results[k] = r.out.split('\n')[0].slice(0, 120); ok(r.code === 0, k + ' runs: ' + R.results[k]);
  if (k === 'vulkaninfo') { const gpu = /RX ?580|Polaris|POLARIS10|Ellesmere/i.test(r.out); R.results.vulkan_rx580 = gpu; ok(gpu, 'Vulkan sees the RX 580 (needed for llama.cpp Vulkan and fast renders)'); }
}
// 2 the repo's own checks behave
const t = Date.now(), a = sh('node orders/blender2/prove.js', 300000); R.results.prove_s = (Date.now() - t) / 1000;
ok(/PROOF OK/.test(a.out), 'shape proof runs and says PROOF OK (' + R.results.prove_s + ' s)');
const b = sh('node orders/jobs/L11/check.js', 300000); ok(/RESULT (PASS|FAIL)/.test(b.out.trim().split('\n').pop() || ''), 'a job checker runs to its RESULT line');
const d = sh('node orders/design/check.js orders/design', 60000); ok(/RESULT FAIL/.test(d.out), 'the design checker runs (and fails an empty folder, as it should)');
// 3 numbers you measure (the check reads them from answers/mill_numbers.json, written by you)
const nf = path.join(__dirname, 'answers', 'mill_numbers.json');
if (!fs.existsSync(nf)) { console.log('\nNOW MEASURE, then write ' + path.relative(ROOT, nf) + ' as {"llama_tok_s_gen":N,"llama_tok_s_prompt":N,"model":"file name","blender_render_s":N,"chrome_gpu":"Hardware accelerated"|"Software"}');
  console.log('  llama: llama-bench -m <model.gguf> -ngl 99   (use the tg128 and pp512 numbers)');
  console.log('  blender: time blender -b --python-expr "import bpy; bpy.context.scene.render.resolution_x=1280; bpy.context.scene.render.resolution_y=720; bpy.context.scene.render.engine=\'BLENDER_EEVEE_NEXT\' if \'BLENDER_EEVEE_NEXT\' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties[\'engine\'].enum_items] else \'BLENDER_EEVEE\'; bpy.context.scene.render.filepath=\'/tmp/mill.png\'; bpy.ops.render.render(write_still=True)"');
  console.log('  chrome: open chrome://gpu in the Playwright Chromium, read the WebGL line\n'); ok(false, 'mill_numbers.json written'); }
else { let N = {}; try { N = JSON.parse(fs.readFileSync(nf, 'utf8')); } catch (e) {} R.results.numbers = N;
  ok(N.llama_tok_s_gen > 5, 'llama.cpp on the GPU makes more than 5 tokens/s (' + N.llama_tok_s_gen + ')');
  ok(N.blender_render_s > 0 && N.blender_render_s < 120, 'a 1280x720 Blender render takes under 2 minutes (' + N.blender_render_s + ' s)');
  ok(typeof N.chrome_gpu === 'string', 'chrome://gpu result recorded (' + N.chrome_gpu + ')'); }
fs.mkdirSync(path.join(__dirname, 'answers'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'answers', 'mill_report.json'), JSON.stringify(R, null, 1));
console.log('C1 MILL: ' + n + ' checks, ' + bad + ' failed'); console.log(bad ? 'RESULT FAIL (' + bad + ')' : 'RESULT PASS'); process.exit(bad ? 1 : 0);
