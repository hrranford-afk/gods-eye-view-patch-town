/* STORY GLUE, page test (software GL, headless chromium: not a device): the story engine in the playable Gift behind &story=1.
   1  the default look page is unchanged (hash 8d962c0c, 88,790 triangles) and loads nothing of the story
   2  the Gift without &story=1 loads none of the three story files, has no __story, and saves exactly the keys the base page saved (no story key)
   3  &story=1: zero console errors; the prelude papers fire once; a note and a letter reach the screen through the page's own card and toast;
      a day skip at the hut and at the yard fires the expected notes and letter four exactly once; save, reload: nothing fires again; a flag-off page drops the key
   Screenshots: shots/story-glue-papers.png (the Notebook with the Papers), shots/story-glue-letter.png (a paper card), shots/story-glue-note.png (a note toast), shots/story-glue-letter-four.png.
   Run: NODE_PATH=$(npm root -g) node games/living-islands/tests/story-glue-page-test.js   (three.js r128 from THREE_JS or /tmp/three.js when offline) */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const BASE_KEYS = ["boards","boardsGh","boat","bottle","build","crate1","declinedGift","delivered","dial","dockDone","dry","easy","fault","finds","fixed","gh","hutOpen","jobs","keyUsed","kits","ledger","letter1","letter2","mods","night","opening","ordered","orders","partFrom","parts","phys","plank","robots","saved","seed","shipSeen","sp","spares","stage","stock","storm","v","water"];   /* the save keys of the Gift page at stage=yard BEFORE the glue, measured on origin/citylab/cloud-islands (43 keys) */
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
const local = process.env.THREE_JS || '/tmp/three.js'; if (fs.existsSync(local)) await ctx.route('**/three.min.js', r => r.fulfill({ path: local, contentType: 'application/javascript' }));
const errs = [];
async function open(qs, tag) {
  const p = await ctx.newPage(); p.setDefaultTimeout(240000);
  p.on('console', m => { if (m.type() === 'error') errs.push(tag + ' console error: ' + m.text()); });
  p.on('pageerror', e => errs.push(tag + ' pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  return p;
}
async function gift(qs, tag) {
  const p = await open(qs, tag);
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 }).catch(() => { }); await p.waitForTimeout(2500);
  return p;
}
const GIFT = '?game=gift&q=low&device=ipad&giftsave=1&dev=1&glide=0';

/* 1: the default page */
{
  const p = await open('?ui=0&q=high&seed=1122', 'default');
  const r = await p.evaluate(() => ({ hash: __li.hashStatic(), tris: __li.stats().tris, glue: typeof window.LI_STORY_GLUE, story: typeof window.__story, scripts: [...document.scripts].map(s => s.src).filter(s => /story/.test(s)) }));
  ok(r.hash === '8d962c0c' && r.tris === 88790, 'default page unchanged: hash ' + r.hash + ', ' + r.tris + ' triangles');
  ok(r.glue === 'undefined' && r.story === 'undefined' && r.scripts.length === 0, 'default page: no story glue, no __story, no story script');
  await p.close();
}
/* 2: the Gift, flag off */
let offKeys;
{
  const p = await gift(GIFT + '&stage=yard', 'flag-off');
  const r = await p.evaluate(() => { __gift.save(); const j = JSON.parse(localStorage.getItem(__gift.core.SAVE_KEY)); return { glue: typeof window.LI_STORY_GLUE, story: typeof window.__story, scripts: [...document.scripts].map(s => s.src).filter(s => /story/.test(s)), keys: Object.keys(j).sort(), st: Object.keys(__gift.state()).sort(), err: __gift.err() }; });
  offKeys = r.keys;
  ok(r.glue === 'undefined' && r.story === 'undefined' && r.scripts.length === 0, 'flag off: no glue, no __story, no story script on the page');
  ok(!r.keys.includes('story') && !r.st.includes('story'), 'flag off: the save has no story key (keys: ' + r.keys.length + ')');
  ok(JSON.stringify(r.keys) === JSON.stringify(BASE_KEYS), 'flag off: the save has exactly the keys of the base page');
  ok(r.err.length === 0, 'flag off: no gift error');
  await p.evaluate(() => localStorage.clear());
  await p.close();
}
/* 3: the flag on */
const URL_ON = GIFT + '&story=1';
let logIds, state1;
{
  const p = await gift(URL_ON + '&stage=yard', 'flag-on');
  const S = (f, a) => p.evaluate(f, a);
  ok(await S(() => !!window.__story && __story.ready() && !!window.LI_STORY_GLUE), 'flag on: the glue is on the page and attached');
  ok(await S(() => [...document.scripts].map(s => s.src).filter(s => /story/.test(s)).length === 3), 'flag on: exactly three story scripts (engine, deck twin, glue)');
  await S(() => __story.poll());
  let log = await S(() => __story.log().map(e => e.id + '@' + e.day));
  ok(log[0] === 'p0_P1@0' && log[1] === 'p0_P2@0' && log.filter(x => /^p0_/.test(x)).length === 2, 'the two prelude papers fired, cover letter first: ' + log.join(' '));
  ok(await S(() => __gift.toast().indexOf('Notebook') >= 0), 'a line points to the Notebook: ' + await S(() => __gift.toast()));
  // the Notebook with the Papers (the page's own Notebook card)
  await S(() => { __gift.closeCard(); __gift.notebook(); });
  const nb = await S(() => __gift.cardText());
  ok(/Papers/.test(nb) && /From the office/.test(nb) && /A letter/.test(nb), 'the Notebook lists the Papers: ' + nb.replace(/\s+/g, ' ').slice(-170));
  await p.screenshot({ path: path.join(ROOT, 'shots', 'story-glue-papers.png') });
  const read = await S(() => { const bs = [...document.querySelectorAll('.gd-card button')].filter(b => b.textContent === 'Read'); bs[0].click(); return { card: __gift.card(), text: __gift.cardText(), paper: !!document.querySelector('#gd-card-story.gd-paper') }; });
  ok(read.card === 'story' && read.paper && /With love, from a distance/.test(read.text), 'Read opens the paper card (gd-paper) with the letter: ' + read.text.replace(/\s+/g, ' ').slice(0, 90));
  await p.waitForTimeout(600); await p.screenshot({ path: path.join(ROOT, 'shots', 'story-glue-letter.png') });
  await S(() => __gift.closeCard());
  // the hut: the camera on the hut is the place
  const hut = await S(() => __gift.spots().hut);
  await S(h => { __gift.focus(h.x, h.z, 26); }, hut); await p.waitForTimeout(4000);
  const plc = await S(() => __story.facts().place);
  ok(plc === 'hut', 'the camera on the hut reports the place hut (' + plc + ')');
  await S(() => { __story.poll(); });
  log = await S(() => __story.log().map(e => e.id));
  ok(log.filter(x => x === 'a1_coat_hook').length === 1 && log.filter(x => x === 'a1_chair_lamp').length === 1, 'at the hut with the key both hut notes fired once each: ' + log.join(' '));
  const t1 = await S(() => __gift.toast()); ok(/hut|coat|chair|lamp|tide/i.test(t1) && !/Notebook/.test(t1), 'a note is on screen as a toast: ' + t1.slice(0, 80));
  await p.waitForTimeout(500); await p.screenshot({ path: path.join(ROOT, 'shots', 'story-glue-note.png') });
  for (let i = 0; i < 4; i++) await S(() => __story.poll());
  const log2 = await S(() => __story.log().map(e => e.id));
  ok(JSON.stringify(log2) === JSON.stringify(log), 'polling again at the hut fires nothing more (' + log2.length + ' entries)');
  // the day skip: day 211 (first winter), the camera on the yard
  const fire = await S(() => __li.camp());
  await S(() => { __gift.closeCard(); __gift.setHour(24 * 210 + 7); });
  await S(f => { __gift.focus(f.x, f.z, 30); }, fire); await p.waitForTimeout(4000);
  const f1 = await S(() => ({ day: __story.state().day, place: __story.facts().place, held: (__story.last() || {}).held }));
  ok(f1.day === 211 && f1.place === 'home_yard', 'the page clock says day 211 and the camera is on the yard: ' + JSON.stringify(f1));
  await S(() => __story.poll()); await p.waitForTimeout(1500);
  log = await S(() => __story.log().filter(e => e.type === 'fire').map(e => e.id + '@' + e.day));
  const l4 = log.filter(x => /^a1_L4_winter@/.test(x));
  ok(l4.length === 1 && /@211$/.test(l4[0]), 'the day skip fired letter four once, on day 211: ' + l4.join());
  const card = await S(() => ({ id: __gift.card(), text: __gift.cardText(), paper: !!document.querySelector('#gd-card-story.gd-paper') }));
  ok(card.id === 'story' && card.paper && /Winter is not a punishment/.test(card.text) && /Letter four/.test(card.text), 'letter four is on screen on the page card: ' + card.text.replace(/\s+/g, ' ').slice(0, 80));
  await p.screenshot({ path: path.join(ROOT, 'shots', 'story-glue-letter-four.png') });
  await S(() => __gift.closeCard());
  const mid = await S(() => ({ ids: __story.log().map(e => e.id), err: __story.err(), gerr: __gift.err(), audit: __story.audit() }));
  ok(mid.audit === true && mid.err.length === 0 && mid.gerr.length === 0, 'the engine audit passes and neither the glue nor the page logged an error ' + JSON.stringify(mid.err.concat(mid.gerr)));
  const ids = mid.ids; const fireIds = ids.slice();
  const dup = fireIds.filter((x, i) => fireIds.indexOf(x) !== i && !/^$/.test(x));
  ok(dup.filter(x => ['p0_P1', 'p0_P2', 'a1_coat_hook', 'a1_chair_lamp', 'a1_L4_winter'].includes(x)).length === 0, 'none of the expected papers, notes and the letter appears twice in the log');
  // stock and ledger untouched by the story: nothing the glue does can change them
  const money = await S(() => { const s = __gift.state(); return { cash: s.ledger.cash, credit: s.ledger.credit, entries: s.ledger.entries.length, pend: __story.log().filter(e => e.type === 'apply').length }; });
  ok(money.pend === 0, 'the story applied no effect to any ledger (no apply entry in its log)');
  // save
  const sv = await S(() => { __gift.save(); const j = JSON.parse(localStorage.getItem(__gift.core.SAVE_KEY)); return { keys: Object.keys(j).sort(), story: j.story && { n: j.story.log.length, v: j.story.version, seed: j.story.seed }, gseed: j.seed }; });
  ok(sv.keys.includes('story') && sv.keys.filter(k => !offKeys.includes(k)).join() === 'story' && offKeys.filter(k => !sv.keys.includes(k)).length === 0, 'the save has exactly one more key than flag off: story');
  ok(sv.story && sv.story.n === (await S(() => __story.log().length)) && sv.story.seed === sv.gseed, 'the saved story has the whole log and the page seed');
  logIds = await S(() => __story.log().map(e => e.id + '@' + e.day + '#' + e.n));
  state1 = await S(() => ({ gh: __gift.state().gh }));
  await p.close();
}
/* reload from the save: nothing fires again */
{
  const p = await gift(URL_ON, 'reload');
  const S = (f, a) => p.evaluate(f, a);
  ok(await S(() => __story.restored()), 'after the reload the story was restored from the save');
  const same = await S(() => __story.log().map(e => e.id + '@' + e.day + '#' + e.n));
  ok(JSON.stringify(same) === JSON.stringify(logIds), 'the restored log is the saved log (' + same.length + ' entries)');
  const hut = await S(() => __gift.spots().hut), fire = await S(() => __li.camp());
  for (const w of [hut, fire]) { await S(h => { __gift.focus(h.x, h.z, 28); }, w); await p.waitForTimeout(3500); for (let i = 0; i < 3; i++) await S(() => __story.poll()); }
  await p.waitForTimeout(2500);
  const after = await S(() => __story.log().map(e => e.id + '@' + e.day + '#' + e.n));
  ok(JSON.stringify(after) === JSON.stringify(logIds), 'after the reload, at the hut and at the yard, nothing was fired again (log unchanged, ' + after.length + ' entries)');
  const gs = await S(() => ({ day: __story.state().day, cardId: __gift.card(), err: __story.err().concat(__gift.err()) }));
  ok(gs.day === 211 && gs.err.length === 0 && gs.cardId !== 'story', 'the game came back on day 211, no letter card re-opened, no error: ' + JSON.stringify(gs));
  const dups = after.map(x => x.split('#')[0].split('@')[0]).filter((x, i, a) => a.indexOf(x) !== i && ['p0_P1', 'p0_P2', 'a1_coat_hook', 'a1_chair_lamp', 'a1_L4_winter'].includes(x));
  ok(dups.length === 0, 'no once-only paper is in the log twice');
  await S(() => __gift.save());
  await p.close();
}
/* a flag-off page opening the flag-on save: plays on, drops the story key */
{
  const p = await gift(GIFT, 'off-after-on');
  const r = await p.evaluate(() => { __gift.save(); const j = JSON.parse(localStorage.getItem(__gift.core.SAVE_KEY)); return { story: typeof window.__story, hasKey: 'story' in j, err: __gift.err(), gh: __gift.state().gh }; });
  ok(r.story === 'undefined' && !r.hasKey && r.err.length === 0 && r.gh > 24 * 200, 'a flag-off page loads the flag-on save, plays on and writes it back without the story key');
  await p.evaluate(() => localStorage.clear());
  await p.close();
}
/* beside the other switches: custody, polish and graphics on the same page */
{
  const p = await gift(URL_ON + '&stage=yard&custody=1&polish=1&gfx=1', 'with-others');
  const r = await p.evaluate(() => { __story.poll(); return { ready: __story.ready(), ids: __story.log().map(e => e.id), err: __story.err().concat(__gift.err()), custody: typeof window.__custody }; });
  ok(r.ready && r.ids.join() === 'p0_P1,p0_P2' && r.err.length === 0, 'beside &custody=1&polish=1&gfx=1 the story still runs, no glue or gift error (custody present: ' + (r.custody !== 'undefined') + ')');
  await p.evaluate(() => localStorage.clear()); await p.close();
}
ok(errs.length === 0, 'zero console errors and zero page errors in every page above' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fails ? 'FAILED ' + fails + ' of ' + n : n + ' of ' + n + ' checks passed'); process.exit(fails ? 1 : 0);
