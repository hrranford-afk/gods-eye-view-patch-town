/* SOUND CHECK page test (headless chromium, software GL). Headless can start a WebAudio context and count the game's voices,
   but it CANNOT judge how anything sounds: this proves the page works, not that the audio is good.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/soundcheck/soundcheck-test.js
   Serves games/living-islands over python3 -m http.server so ../audio.js loads from the same origin, as it will when deployed. */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const PORT = 8000 + Math.floor(Math.random() * 1500);
const URL = 'http://127.0.0.1:' + PORT + '/soundcheck/soundcheck.html';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1200));
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const shots = process.env.SHOTS || path.join((await import('node:os')).tmpdir(), 'soundcheck-shots');
try { fs.mkdirSync(shots, { recursive: true }); } catch (e) { /* none */ }
async function open(w, h, ctx) {
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('requestfailed', r => errs.push('requestfailed: ' + r.url()));
  await p.setViewportSize({ width: w, height: h }); await p.goto(URL); await p.waitForFunction(() => window.__sc);
  return { p, errs };
}
async function layout(p, label, w) {
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  const r = await p.evaluate(() => {
    const small = [], seen = [];
    document.querySelectorAll('button').forEach(b => { const r = b.getBoundingClientRect(); if (r.width === 0) return; seen.push(1); const sz = Math.min(r.height, b.classList.contains('btn') ? 999 : 999); if (r.height < 51.5 || r.width < 51.5) small.push((b.id || b.textContent).slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); });
    const d = document.documentElement;
    return { small, n: seen.length, sw: d.scrollWidth, cw: d.clientWidth, bw: document.body.scrollWidth };
  });
  ok(r.small.length === 0, label + ': all ' + r.n + ' buttons are at least 52 px both ways' + (r.small.length ? ' (small: ' + r.small.slice(0, 5).join('; ') + ')' : ''));
  ok(r.sw <= r.cw + 1 && r.bw <= r.cw + 1, label + ': no sideways scroll (scrollWidth ' + r.sw + ' of ' + r.cw + ')');
}

for (const theme of ['light', 'dark']) {
  const ctx = await browser.newContext({ colorScheme: theme, viewport: { width: 1180, height: 820 } });
  const { p, errs } = await open(1180, 820, ctx);
  if (theme === 'light') {
    const info = await p.evaluate(() => ({ cues: window.__sc.cues.length, groups: window.__sc.groups.map(g => g.name), cards: document.querySelectorAll('.cue').length, hear: document.querySelectorAll('#hearlist li').length, audio: typeof LI_AUDIO, song: typeof LI_SONG, gs: typeof LI_GSOUND }));
    ok(info.audio === 'object' && info.song === 'object' && info.gs === 'object', 'the three sound files load from ../ (' + info.audio + ', ' + info.song + ', ' + info.gs + ')');
    ok(info.groups.join('|') === 'Ambience|The song|Sea and weather|Boat|Robots and building|Storm|Interface', 'the seven groups in order');
    ok(info.cards === info.cues && info.cues >= 40, info.cues + ' cues, each with a card');
    ok(info.hear === info.cues, 'What am I hearing? lists one line for each cue (' + info.hear + ')');
    const per = await p.evaluate(() => [...document.querySelectorAll('.cue')].every(c => c.querySelector('[data-act=play]') && c.querySelector('[data-act=stop]') && c.querySelectorAll('[data-tag]').length === 3 && c.querySelector('.note') && c.querySelector('.pill')));
    ok(per, 'every cue has Play, Stop, a playing pill, Good / Weird / Too loud and a note box');
    await layout(p, '1180 light', 1180);
    /* start the sound: a real tap */
    await p.click('#start'); await p.waitForTimeout(1500);
    const st = await p.evaluate(() => ({ run: LI_AUDIO.isRunning(), state: LI_AUDIO.stats().state, status: document.getElementById('status').textContent }));
    console.log('INFO audio state after Start sound tap: ' + st.state + ' | ' + st.status);
    ok(st.run, 'Start sound unlocks the audio context (state ' + st.state + ')');
    /* a one-shot, a loop, a robot loop, a song, a scene */
    const check = async (id, what, fn) => {
      await p.click('#cue-' + id + ' [data-act=play]'); await p.waitForTimeout(700);
      const r = await p.evaluate(fn); const pl = await p.evaluate(i => document.querySelector('#cue-' + i + ' .pill').textContent, id);
      ok(pl === 'Playing' && r, id + ': Play shows Playing and ' + what);
      await p.click('#cue-' + id + ' [data-act=stop]'); await p.waitForTimeout(300);
      ok(await p.evaluate(i => document.querySelector('#cue-' + i + ' .pill').textContent, id) === 'Ready', id + ': Stop returns to Ready');
    };
    await check('boat-horn', 'the audio code has voices running', () => LI_AUDIO.voices() > 0);
    await check('sea-bay', 'the sea bed is raised', () => LI_AUDIO.stats().params.sea > 0.1);
    await check('sea-rain', 'the rain bed is raised', () => LI_AUDIO.stats().params.rain > 0.3);
    await check('rob-hauler', 'a robot is registered', () => LI_AUDIO.stats().robots === 1);
    await check('song-plain', 'the song is running with a mood', () => LI_SONG.stats().running && !!LI_SONG.stats().mood);
    await check('storm-thunder', 'thunder voices are running', () => LI_AUDIO.voices() > 0);
    await check('ui-key', 'a key voice is running', () => LI_AUDIO.voices() > 0);
    await p.click('#cue-song-calm-day [data-act=play]'); await p.waitForTimeout(1800);
    const sc = await p.evaluate(() => ({ pill: document.querySelector('#cue-song-calm-day .pill').textContent, song: LI_SONG.stats().running, sea: LI_AUDIO.stats().params.sea }));
    ok(sc.pill === 'Playing' && sc.song && sc.sea > 0.05, 'the calm-day scene runs the Gift sound logic: song running, sea bed raised');
    await p.click('#stopall'); await p.waitForTimeout(500);
    const sa = await p.evaluate(() => ({ pills: [...document.querySelectorAll('.pill.playing')].length, song: LI_SONG.stats().running, sea: LI_AUDIO.stats().params.sea, muted: LI_AUDIO.isMuted() }));
    ok(sa.pills === 0 && !sa.song && sa.sea === 0, 'Stop everything: nothing marked Playing, song stopped, beds at zero (muted while tails die: ' + sa.muted + ')');
    /* master volume */
    await p.evaluate(() => { const m = document.getElementById('master'); m.value = 40; m.dispatchEvent(new Event('input')); });
    ok(Math.abs(await p.evaluate(() => LI_AUDIO.stats().master) - 0.4) < 0.01, 'the master volume slider drives the audio master');
    /* tags and notes */
    await p.click('#cue-amb-gull [data-tag=weird]'); await p.click('#cue-amb-gull [data-tag=loud]');
    await p.fill('#cue-amb-gull .note', 'sounds like a squeaky toy');
    await p.click('#cue-sea-bay [data-tag=good]');
    await p.click('#cue-song-plain [data-tag=weird]'); await p.fill('#cue-song-plain .note', 'chords wobble | slightly sour');
    await p.click('#cue-song-plain [data-tag=weird]');   /* toggled off again */
    await p.click('#cue-ui-key [data-tag=good]'); await p.click('#cue-ui-key [data-tag=good]');
    await p.screenshot({ path: path.join(shots, 'sc-1180-light.png'), fullPage: false });
    await p.reload(); await p.waitForFunction(() => window.__sc);
    const mem = await p.evaluate(() => ({
      gull: [...document.querySelectorAll('#cue-amb-gull [data-tag][aria-pressed=true]')].map(b => b.dataset.tag).join(','), gnote: document.querySelector('#cue-amb-gull .note').value,
      bay: document.querySelector('#cue-sea-bay [data-tag=good]').getAttribute('aria-pressed'), plainWeird: document.querySelector('#cue-song-plain [data-tag=weird]').getAttribute('aria-pressed'), plainNote: document.querySelector('#cue-song-plain .note').value,
      master: document.getElementById('master').value }));
    ok(mem.gull === 'weird,loud' && mem.gnote === 'sounds like a squeaky toy' && mem.bay === 'true', 'tags and notes are remembered after a reload (' + JSON.stringify(mem) + ')');
    ok(mem.plainWeird === 'false' && mem.plainNote.indexOf('chords wobble') === 0, 'a tag tapped twice is off after reload, its note is kept');
    ok(mem.master === '40', 'the volume is remembered');
    /* copy */
    await p.click('#copy'); await p.waitForTimeout(400);
    const txt = await p.inputValue('#out'); console.log('--- copied text ---\n' + txt + '\n---');
    const lines = txt.split('\n');
    ok(lines.includes('amb-gull | Weird, Too loud | sounds like a squeaky toy'), 'Copy: gull line is "cue id | tags | note"');
    ok(lines.includes('sea-bay | Good | '.trimEnd()) || lines.includes('sea-bay | Good |') || lines.some(l => /^sea-bay \| Good \|\s*$/.test(l)), 'Copy: sea-bay line with a Good tag and no note');
    ok(lines.some(l => l === 'song-plain | - | chords wobble / slightly sour' || l === 'song-plain | - | chords wobble slightly sour' || /^song-plain \| - \| chords wobble.*slightly sour$/.test(l)), 'Copy: a note with a pipe stays on one line');
    ok(!lines.some(l => l.startsWith('ui-key')), 'Copy: a cue with nothing marked is left out');
    ok(lines[0] === 'SOUND CHECK NOTES' && /3 of \d+ sounds marked/.test(txt), 'Copy: header and count');
    ok(await p.evaluate(() => !document.getElementById('out').hidden) && (await p.inputValue('#out')).length > 50, 'the textarea fallback shows the same text');
    await p.click('#clear'); await p.click('#clear'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('li.soundcheck.v1')).notes)) === '{}', 'Clear all my notes (two taps) empties them');
  } else {
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
    await layout(p, '1180 dark', 1180);
    await p.screenshot({ path: path.join(shots, 'sc-1180-dark.png'), fullPage: false });
  }
  ok(errs.length === 0, 'no page errors at 1180 ' + theme + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
/* phone width */
{
  const ctx = await browser.newContext({ colorScheme: 'light', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const { p, errs } = await open(390, 844, ctx);
  await p.screenshot({ path: path.join(shots, 'sc-390-top.png') });
  await layout(p, '390 light', 390);
  await p.evaluate(() => document.getElementById('cue-rob-hauler').scrollIntoView());
  await p.screenshot({ path: path.join(shots, 'sc-390-cue.png') });
  await p.evaluate(() => { document.getElementById('hear').scrollIntoView(); });
  await p.screenshot({ path: path.join(shots, 'sc-390-hear.png') });
  ok(errs.length === 0, 'no page errors at 390' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
  const c2 = await browser.newContext({ colorScheme: 'dark', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const o2 = await open(390, 844, c2); await layout(o2.p, '390 dark', 390); await o2.p.screenshot({ path: path.join(shots, 'sc-390-dark.png') });
  ok(o2.errs.length === 0, 'no page errors at 390 dark'); await c2.close();
}
await browser.close(); srv.kill();
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
