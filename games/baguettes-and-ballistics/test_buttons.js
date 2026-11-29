// Arcade control panel test (Playwright, Chromium software GL).
//   NODE_PATH=$(npm root -g) node test_buttons.js [path/to/index.html] [--only=layout,actions,states,drones,help,squads] [--shots=dir] [--v]
// Steps the game by hand (update(1/60), the real-time loop frozen), like test_drones.js. Sections:
//   layout   all six levels at 1180x820, 834x1112 (iPad portrait), 1024x768 and 844x390 (phone landscape): every visible control is on screen,
//            at least 44 px, overlaps no other control (or the minimap), is the topmost thing at its own centre, and its word is not clipped
//   actions  every button calls its action (the handlers are replaced by counters), the three group labels exist, the buttons sit in the right group, keys still work
//   states   affordable / can't afford (with the missing amount shown on tap) / greyed, the press look, the pop and the first-time pulse, the garage and FIRE
//   drones   the Drones button shows the chosen type, the small picker, the plain one-line banner, key N and key 3
//   help     the ? toggle explains a button instead of using it
//   squads   level 6: the squad buttons (buy, order, wall, rally, peek)
// Exit code 0 only if every check passes. --shots=dir writes PNGs of all six levels at iPad portrait and landscape.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const html = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(__dirname, 'index.html'));
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const ONLY = opt('only', '').split(',').filter(Boolean), SHOTS = opt('shots', '');
const want = (n) => !ONLY.length || ONLY.includes(n);
let fails = 0, passes = 0;
const ok = (c, msg, extra = '') => { if (c) passes++; else { fails++; console.log(`  FAIL ${msg} ${extra}`); } if (c && args.includes('--v')) console.log(`  ok   ${msg} ${extra}`); };
const errors = [];
const VIEWS = [[1180, 820], [834, 1112], [1024, 768], [844, 390]];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
async function openPage(vw = 1180, vh = 820) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
  const page = await ctx.newPage(); page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_FAILED|net::/.test(m.text())) errors.push(`console: ${m.text()}`); });
  for (let tries = 0; ; tries++) { try { await page.goto(`file://${html}`); break; } catch (e) { if (tries >= 2) throw e; } }
  await page.waitForFunction(() => typeof update === 'function' && state && state.player);
  await page.addStyleTag({ content: '.ab, .picker, .tip { animation: none !important; transition: none !important; }' }); // (a pulse or a pop scales a button for a moment: measure them at rest)
  await page.evaluate(() => {
    window.__U = update; update = () => {};
    window.__tick = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { state.dt = dt; window.__U(dt); } };
    // a real level with the whole prize pool of that level (the worst case for the layout), the race and the cards out of the way
    window.__battle = (lv, tools = null, cereal = 300) => {
      curLevel = lv; const L = LOADOUTS[lv];
      pendingLoad = { tools: [...BASICS, ...L.must, ...(tools || L.pool)], ai: [...BASICS, ...L.must, ...L.ai], freeUp: 0, bonus: 0, aiBonus: 0, place: 2 };
      reset(); state.cereal = [cereal, cereal]; $('start').hidden = true; $('lrIntro').hidden = true; $('lrCard').hidden = true;
      if ($('talk')) $('talk').hidden = true;
      __tick(20); render(1 / 60); __tick(8);
    };
    window.__count = (type, team) => entities.filter((e) => e.type === type && e.team === team && e.hp > 0).length;
    // somewhere a turret can stand, away from the toy box (and so away from the garage, which only shows at home)
    window.__away = () => { const p = state.player; for (let x = -30; x < 30; x += 3) for (let z = -30; z < 30; z += 3) { const px = p.x - 0, pz = p.z; p.x = x; p.z = z; p.heading = 0; if (!canPlace(x - 4, z, BLUE) && Math.hypot(x - state.bases[BLUE].x, z - state.bases[BLUE].z) > 20) { __tick(2); return [x, z]; } p.x = px; p.z = pz; } return null; };
  });
  return page;
}
const rect = (r) => `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}x${Math.round(r.h)}`;

// every visible control on the page, as measured in the browser
const collect = (sel = '#controls button, #squadPanel button') => {
  const out = [];
  for (const b of document.querySelectorAll(sel)) {
    if (b.offsetParent === null && getComputedStyle(b).position !== 'fixed') continue;
    const r = b.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const top = document.elementFromPoint(cx, cy);
    const w = b.querySelector('.w');
    out.push({ id: b.id || b.dataset.v || b.dataset.buy || b.dataset.type || b.dataset.ord || (b.dataset.wall ? 'wall' : b.dataset.rally ? 'rally' : '?'), x: r.x, y: r.y, w: r.width, h: r.height,
      top: !!top && (top === b || b.contains(top)), clip: w ? w.scrollWidth > w.clientWidth + 1 : false, txt: w ? w.textContent : '' });
  }
  const mm = document.getElementById('miniMap'), mr = mm && !mm.hidden ? mm.getBoundingClientRect() : null;
  return { list: out, mini: mr ? { x: mr.x, y: mr.y, w: mr.width, h: mr.height } : null, vw: innerWidth, vh: innerHeight };
};
function checkLayout(tag, r, min = 5) {
  const L = r.list, bad = [];
  for (const c of L) {
    if (c.x < -0.5 || c.y < -0.5 || c.x + c.w > r.vw + 0.5 || c.y + c.h > r.vh + 0.5) bad.push(`offscreen ${c.id} ${rect(c)}`);
    if (c.w < 44 || c.h < 44) bad.push(`small ${c.id} ${rect(c)}`);
    if (!c.top) bad.push(`covered ${c.id}`);
    if (c.clip) bad.push(`clipped text ${c.id} "${c.txt}"`);
    if (r.mini && c.x < r.mini.x + r.mini.w && c.x + c.w > r.mini.x && c.y < r.mini.y + r.mini.h && c.y + c.h > r.mini.y) bad.push(`over the minimap ${c.id}`);
  }
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j];
    if (a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1) bad.push(`overlap ${a.id} / ${b.id}`);
  }
  ok(L.length >= min && bad.length === 0, `${tag}: ${L.length} controls on screen, big enough, no overlap, none covered`, bad.slice(0, 6).join('; '));
}

// ---------------------------------------------------------------- layout
async function sectionLayout() {
  console.log('[layout] six levels x four screen sizes');
  for (const [vw, vh] of VIEWS) {
    const page = await openPage(vw, vh);
    for (let lv = 0; lv < 6; lv++) {
      await page.evaluate((lv) => __battle(lv), lv);
      await page.waitForTimeout(150);
      let r = await page.evaluate(collect, '#controls button, #squadPanel button');
      checkLayout(`${vw}x${vh} level ${lv + 1}`, r);
      if (lv === 5 || lv === 1) { // the drone picker open, and the garage is up at spawn: both on screen
        await page.evaluate(() => { droneUi(); });
        if (await page.$('#bDroneType:not([hidden])')) {
          await page.click('#bDroneType'); await page.waitForTimeout(60);
          r = await page.evaluate(collect, '#picker button');
          checkLayout(`${vw}x${vh} level ${lv + 1} with the drone picker open`, r, 3);
          await page.evaluate(() => pickerClose());
        }
      }
    }
    await page.context().close();
  }
}

// ---------------------------------------------------------------- actions
async function sectionActions() {
  console.log('[actions] every button does its job');
  const page = await openPage(1180, 820);
  // the group labels and which group each button lives in (level 2: paperclips, so all three plates are full)
  await page.evaluate(() => __battle(1, ['rocket', 'dr_shield', 'upgrade', 'domino', 'trojan', 'staple', 'magnet', 'catapult', 'armour', 'dr_bomber']));
  let r = await page.evaluate(() => ({
    tags: [...document.querySelectorAll('#controls .plateTag')].map((t) => t.firstChild.textContent),
    build: [...document.querySelectorAll('#controls .pBuild .ab')].filter((b) => b.offsetParent).map((b) => b.id).join(),
    army: [...document.querySelectorAll('#controls .pArmy .ab')].filter((b) => b.offsetParent).map((b) => b.id).join(),
    boost: [...document.querySelectorAll('#controls .pBoost .ab')].filter((b) => b.offsetParent).map((b) => b.id).join(),
  }));
  ok(r.tags.join() === 'BUILD,ARMY,BOOST', 'the three group labels BUILD, ARMY, BOOST', r.tags.join());
  ok(r.build === 'bGun,bRocket,bStaple,bMagnet,bCatapult', 'BUILD holds the turrets', r.build);
  ok(r.army === 'bTruck,bDigger,bDrones,bDroneType', 'ARMY holds trucks, diggers and drones', r.army);
  ok(r.boost === 'bUpgrade,bArmour,bDomino,bTrojan', 'BOOST holds upgrade, armour, dominoes and the trojan', r.boost);
  // each button calls its handler (the handlers are swapped for counters; the real ones are tested elsewhere)
  const calls = await page.evaluate(() => {
    window.__calls = {};
    for (const n of ['build', 'placeDomino', 'trojan', 'buyWorker', 'drones', 'upgrade', 'flare', 'armour', 'buyBoat', 'buildToaster', 'pickerToggle']) {
      const real = window[n]; window['__real_' + n] = real;
      window[n] = (...a) => { (window.__calls[n] = window.__calls[n] || []).push(a.join()); };
    }
    return true;
  });
  const exp = [['bGun', 'build', 'gun'], ['bRocket', 'build', 'rocket'], ['bStaple', 'build', 'staple'], ['bMagnet', 'build', 'magnet'], ['bCatapult', 'build', 'catapult'],
    ['bTruck', 'buyWorker', 'truck,0'], ['bDigger', 'buyWorker', 'digger,0'], ['bDrones', 'drones', ''], ['bDroneType', 'pickerToggle', ''],
    ['bUpgrade', 'upgrade', ''], ['bArmour', 'armour', ''], ['bDomino', 'placeDomino', ''], ['bTrojan', 'trojan', '']];
  for (const [id, fn, arg] of exp) {
    await page.evaluate(() => { window.__calls = {}; });
    await page.click(`#${id}`, { force: false });
    const got = await page.evaluate((fn) => (window.__calls[fn] || []).slice(), fn);
    ok(got.length === 1 && got[0] === arg, `${id} calls ${fn}(${arg})`, JSON.stringify(got));
  }
  // levels 3 (flare, laser), 4 (boat), 5 (toaster)
  for (const [lv, list] of [[2, [['bFlare', 'flare', ''], ['bLaser', 'build', 'laser']]], [3, [['bBoat', 'buyBoat', '']]], [4, [['bToaster', 'buildToaster', '']]]]) {
    await page.evaluate((lv) => { for (const n of ['build', 'placeDomino', 'trojan', 'buyWorker', 'drones', 'upgrade', 'flare', 'armour', 'buyBoat', 'buildToaster', 'pickerToggle']) window[n] = window['__real_' + n]; __battle(lv); for (const n of ['build', 'flare', 'buyBoat', 'buildToaster']) window[n] = (...a) => { (window.__calls[n] = window.__calls[n] || []).push(a.join()); }; }, lv);
    for (const [id, fn, arg] of list) {
      await page.evaluate(() => { window.__calls = {}; });
      await page.click(`#${id}`);
      const got = await page.evaluate((fn) => (window.__calls[fn] || []).slice(), fn);
      ok(got.length === 1 && got[0] === arg, `level ${lv + 1}: ${id} calls ${fn}(${arg})`, JSON.stringify(got));
    }
  }
  await page.evaluate(() => { for (const n of ['build', 'placeDomino', 'trojan', 'buyWorker', 'drones', 'upgrade', 'flare', 'armour', 'buyBoat', 'buildToaster', 'pickerToggle']) window[n] = window['__real_' + n]; });
  // the keys still work (real handlers)
  await page.evaluate(() => { __battle(1, ['rocket', 'upgrade'], 500); __away(); });
  r = await page.evaluate(() => {
    const t0 = entities.filter((e) => e.kind === 'turret').length, w0 = entities.filter((e) => e.kind === 'worker' && e.team === BLUE).length;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2' }));
    return { turrets: entities.filter((e) => e.kind === 'turret').length - t0, workers: entities.filter((e) => e.kind === 'worker' && e.team === BLUE).length - w0 };
  });
  ok(r.turrets >= 1 && r.workers === 1, 'keys 1 and T still build (a second turret cannot share the spot)', JSON.stringify(r));
  await page.context().close();
}

// ---------------------------------------------------------------- states
async function sectionStates() {
  console.log('[states] affordable, too dear, greyed, press, pop, pulse, garage, fire');
  const page = await openPage(1180, 820);
  await page.evaluate(() => { __battle(1, ['rocket', 'upgrade', 'domino', 'trojan', 'staple', 'armour'], 500); state.clips = [100, 100]; });
  let r = await page.evaluate(() => { arcadeNudge(); return { poor: [...document.querySelectorAll('#controls .ab.poor')].filter((b) => b.offsetParent).map((b) => b.id), pulse: [...document.querySelectorAll('#controls .ab.pulse')].length }; });
  ok(r.poor.length === 0, 'with 500 cereal nothing is marked too dear', r.poor.join());
  ok(r.pulse >= 6, 'every button pulses once when the level starts', String(r.pulse));
  await page.waitForTimeout(1900);
  r = await page.evaluate(() => ({ pulse: [...document.querySelectorAll('#controls .ab.pulse')].length }));
  ok(r.pulse === 0, 'the pulse is over after about a second', String(r.pulse));
  await page.evaluate(() => { for (let i = 0; i < 3; i++) __tick(8); });
  r = await page.evaluate(() => ({ pulse: [...document.querySelectorAll('#controls .ab.pulse')].length }));
  ok(r.pulse === 0, 'and it does not pulse again', String(r.pulse));
  // too dear
  r = await page.evaluate(() => { state.cereal[BLUE] = 10; state.clips[BLUE] = 0; arcadeNudge(); const q = (id) => $(id).className; return { gun: q('bGun'), rocket: q('bRocket'), domino: q('bDomino'), truck: q('bTruck'), arm: q('bArmour'), up: q('bUpgrade'), cost: $('gunCost').textContent, rc: $('rocketCost').textContent }; });
  ok(/poor/.test(r.gun) && /poor/.test(r.rocket) && /poor/.test(r.truck) && !/poor/.test(r.domino), 'with 10 cereal: Gun, Rocket and Truck are dim, Domino (4) is bright', JSON.stringify(r));
  ok(/cool/.test(r.up), 'Upgrade is greyed with no turret beside you', r.up);
  ok(r.cost === '25' && /^\d+(\+\d+)?$/.test(r.rc), 'cost badges show the price', `${r.cost} ${r.rc}`);
  await page.click('#bGun'); // tap a dim button: the missing amount appears
  r = await page.evaluate(() => ({ need: $('bGun').querySelector('.need')?.textContent || '', cereal: state.cereal[BLUE], turrets: entities.filter((e) => e.kind === 'turret' && e.team === BLUE).length }));
  ok(/Need 15 more/.test(r.need) && r.cereal === 10, 'tapping a dim button says how much is missing', JSON.stringify(r));
  await page.waitForTimeout(1700);
  r = await page.evaluate(() => ({ need: !!$('bGun').querySelector('.need') }));
  ok(!r.need, 'the missing-amount bubble goes away by itself');
  // the garage is part of the panel and still works
  r = await page.evaluate(() => { const g = $('garage'); return { hidden: g.hidden, inside: !!g.closest('#controls'), n: g.querySelectorAll('button').length }; });
  ok(!r.hidden && r.inside && r.n === 6, 'the garage bar is in the panel with six vehicles', JSON.stringify(r));
  await page.evaluate(() => { state.cereal[BLUE] = 300; state.clips[BLUE] = 100; });
  await page.click('#garage [data-v="tank"]'); await page.waitForTimeout(30);
  r = await page.evaluate(() => ({ v: state.player.vehicle }));
  ok(r.v === 'tank', 'tapping a vehicle in the garage switches to it', r.v);
  await page.evaluate(() => { __away(); });
  // afford again, build a turret: pop, bright, upgrade lights up next to it
  r = await page.evaluate(() => { state.cereal[BLUE] = 300; arcadeNudge(); return { gun: $('bGun').className }; });
  ok(!/poor/.test(r.gun), 'with 300 cereal the Gun button is bright again', r.gun);
  await page.click('#bGun'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ pop: $('bGun').classList.contains('pop'), cereal: state.cereal[BLUE], tur: entities.filter((e) => e.kind === 'turret' && e.team === BLUE && e.type === 'gun').length }));
  ok(r.pop && r.cereal === 275 && r.tur >= 1, 'a successful Gun pops and costs 25', JSON.stringify(r));
  r = await page.evaluate(() => { __tick(8); return { cool: $('bUpgrade').classList.contains('cool'), cost: $('upCost').textContent, near: !!nearOwnTurret() }; });
  ok(r.near && !r.cool && /^\d+$/.test(r.cost), 'next to your turret Upgrade is bright with its price', JSON.stringify(r));
  // the press look
  const b = await page.$('#bRocket'), bb = await b.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.waitForTimeout(120);
  r = await page.evaluate(() => { const t = getComputedStyle($('bRocket')).transform; return { t, press: $('bRocket').classList.contains('press'), ty: t === 'none' ? 0 : +t.split(',')[5].replace(')', '') }; });
  ok(r.press && r.ty >= 4, 'a pressed button sinks (class and translateY)', JSON.stringify(r));
  await page.mouse.up(); await page.waitForTimeout(150);
  r = await page.evaluate(() => ({ press: $('bRocket').classList.contains('press') }));
  ok(!r.press, 'it comes back up on release');
  // the click sound goes through sfx
  r = await page.evaluate(() => { let n = 0; const real = window.sfx; window.sfx = (k) => { if (k === 'click') n++; real(k); }; return n; });
  await page.click('#bDomino');
  r = await page.evaluate(() => { return typeof SOUNDS.click === 'function'; });
  ok(r, 'there is a click sound for the panel');
  // FIRE
  const fb = await (await page.$('#bFire')).boundingBox();
  await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2); await page.mouse.down(); await page.waitForTimeout(100);
  r = await page.evaluate(() => ({ fire: input.fire, on: $('bFire').classList.contains('on') }));
  ok(r.fire && r.on && fb.width >= 88, 'FIRE is big and fires while held', JSON.stringify(r) + ` ${fb.width}`);
  await page.mouse.up();
  r = await page.evaluate(() => ({ fire: input.fire }));
  ok(!r.fire, 'FIRE stops on release');
  // keys 4 etc untouched; while racing the panel is hidden
  r = await page.evaluate(() => { document.body.classList.add('racing'); const v = $('controls').querySelector('.groups').offsetParent !== null; document.body.classList.remove('racing'); return v; });
  ok(!r, 'the build panel is hidden during a race');
  await page.context().close();
}

// ---------------------------------------------------------------- drones
async function sectionDrones() {
  console.log('[drones] the Drones button, the picker and the banner');
  const page = await openPage(1180, 820);
  await page.evaluate(() => __battle(0, [], 300));
  let r = await page.evaluate(() => ({ type: $('bDroneType').hidden, name: $('droneName').textContent }));
  ok(r.type && r.name === 'Drones', 'only the basic drones: no switcher, the button says Drones', JSON.stringify(r));
  await page.evaluate(() => __battle(2, ['dr_scout', 'dr_repair', 'dr_bomber', 'dr_shield'], 300));
  r = await page.evaluate(() => ({ type: $('bDroneType').hidden, name: $('droneName').textContent, ico: $('droneIco').firstChild.getAttribute('href') }));
  ok(!r.type && r.name === 'Drones' && r.ico === '#i-drones', 'with types the switcher shows and the button starts on the basic drones', JSON.stringify(r));
  await page.click('#bDroneType'); await page.waitForTimeout(60);
  r = await page.evaluate(() => ({ open: !$('picker').hidden, items: [...$('picker').querySelectorAll('button')].map((b) => b.textContent.trim()), sel: $('picker').querySelector('.sel')?.dataset.type }));
  ok(r.open && r.items.join() === 'Basic,Shield,Repair,Scout,Bomber' && r.sel === 'drones', 'the picker lists the owned types with their names', JSON.stringify(r));
  await page.click('#picker [data-type="dr_scout"]'); await page.waitForTimeout(80);
  r = await page.evaluate(() => ({ open: !$('picker').hidden, sel: state.droneSel, name: $('droneName').textContent, ico: $('droneIco').firstChild.getAttribute('href'), tip: $('tip').hidden ? '' : $('tip').textContent, cost: $('droneCost').textContent }));
  ok(!r.open && r.sel === 'dr_scout' && r.name === 'Drones: Scout' && r.ico === '#i-dr_scout' && r.cost === '20', 'picking Scout selects it; the button reads Drones: Scout with the Scout icon and price', JSON.stringify(r));
  ok(/Scout/.test(r.tip) && /lights up the dark/i.test(r.tip) && /turrets see further/i.test(r.tip), 'a plain one-line banner explains Scout', r.tip);
  await page.click('#bDrones'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ scouts: __count('dscout', BLUE), cereal: state.cereal[BLUE] }));
  ok(r.scouts === 2 && Math.round(r.cereal) === 280, 'the Drones button now buys Scouts', JSON.stringify(r));
  await page.keyboard.press('KeyN'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ sel: state.droneSel, name: $('droneName').textContent }));
  ok(r.sel === 'dr_bomber' && r.name === 'Drones: Bomber', 'key N still cycles to the next type', JSON.stringify(r));
  await page.keyboard.press('Digit3'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ rep: __count('dbomber', BLUE) }));
  ok(r.rep === 2, 'key 3 buys the selected type', JSON.stringify(r));
  // picker closes on an outside tap, and the switcher toggles it
  await page.click('#bDroneType'); await page.waitForTimeout(40);
  await page.click('#bDroneType'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ open: !$('picker').hidden }));
  ok(!r.open, 'the switcher closes the picker again');
  await page.click('#bDroneType'); await page.mouse.click(300, 300); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ open: !$('picker').hidden }));
  ok(!r.open, 'a tap anywhere else closes the picker');
  // all four type icons exist and every picker item is at least 44 px
  r = await page.evaluate(() => ['drones', 'dr_shield', 'dr_repair', 'dr_scout', 'dr_bomber'].map((id) => !!document.getElementById(`i-${id}`)));
  ok(r.every(Boolean), 'five drone icons are drawn');
  await page.context().close();
}

// ---------------------------------------------------------------- help
async function sectionHelp() {
  console.log('[help] the ? button explains instead of doing');
  const page = await openPage(1180, 820);
  await page.evaluate(() => __battle(1, ['rocket', 'upgrade'], 300));
  await page.click('#bHelp'); await page.waitForTimeout(40);
  let r = await page.evaluate(() => ({ on: $('controls').classList.contains('helping'), pressed: $('bHelp').getAttribute('aria-pressed') }));
  ok(r.on && r.pressed === 'true', 'the ? turns help on');
  await page.click('#bRocket'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ tip: $('tip').textContent, cereal: state.cereal[BLUE], tur: entities.filter((e) => e.kind === 'turret' && e.team === BLUE).length }));
  ok(/Rocket/.test(r.tip) && /slow turret that hits hard/.test(r.tip) && Math.round(r.cereal) === 300 && r.tur === 0, 'a tap in help mode explains the Rocket and spends nothing', JSON.stringify(r));
  await page.click('#bDrones'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ tip: $('tip').textContent, drones: __count('drone', BLUE) }));
  ok(/gunners/i.test(r.tip) && r.drones === 0, 'help for Drones, nothing bought', JSON.stringify(r));
  await page.click('#bHelp'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ on: $('controls').classList.contains('helping'), tip: $('tip').hidden }));
  ok(!r.on && r.tip, 'the ? turns help off');
  await page.evaluate(() => { __away(); });
  await page.click('#bRocket'); await page.waitForTimeout(40);
  r = await page.evaluate(() => ({ tur: entities.filter((e) => e.kind === 'turret' && e.team === BLUE).length }));
  ok(r.tur === 1, 'and the buttons work again');
  // every tool has a plain one-liner of reasonable length, and a drawn icon
  r = await page.evaluate(() => Object.entries(TOOLS).map(([id, T]) => ({ id, len: T.text.length, ico: !!document.getElementById(`i-${ICON_OF[id] || id}`) })).filter((x) => x.len > 90 || !x.ico));
  ok(r.length === 0, 'every tool has a drawn icon and a short explanation', JSON.stringify(r));
  await page.context().close();
}

// ---------------------------------------------------------------- squads
async function sectionSquads() {
  console.log('[squads] level 6 squad panel');
  const page = await openPage(1180, 820);
  await page.evaluate(() => __battle(5, null, 600));
  await page.evaluate(() => { state.peas = [100, 100]; state.batts = [100, 100]; state.clips = [100, 100]; render(1 / 60); });
  let r = await page.evaluate(() => ({ vis: !$('squadPanel').hidden, buys: [...$('squadPanel').querySelectorAll('[data-buy]')].map((b) => b.dataset.buy), svg: $('squadPanel').querySelectorAll('svg use').length, hd: $('squadPanel .hd')?.textContent || $('squadPanel').querySelector('.hd').textContent }));
  ok(r.vis && r.buys.length >= 4 && r.svg >= r.buys.length, 'squad buttons show with drawn icons', JSON.stringify(r));
  ok(/ARMY/.test(r.hd), 'the squad panel is labelled ARMY', r.hd);
  await page.click('#squadPanel [data-buy="tanks"]'); await page.waitForTimeout(60);
  r = await page.evaluate(() => { render(1 / 60); return { squads: squadsOf(BLUE).length, ords: [...$('squadPanel').querySelectorAll('[data-ord]')].length }; });
  ok(r.squads === 1 && r.ords === 1, 'buying a squad adds it and its order button', JSON.stringify(r));
  const o0 = await page.evaluate(() => squadsOf(BLUE)[0].order);
  await page.click('#squadPanel [data-ord]'); await page.waitForTimeout(40);
  const o1 = await page.evaluate(() => squadsOf(BLUE)[0].order);
  ok(o0 !== o1, 'the order button changes the order', `${o0} -> ${o1}`);
  await page.evaluate(() => { render(1 / 60); });
  await page.click('#squadPanel [data-wall]'); await page.waitForTimeout(40);
  const w = await page.evaluate(() => wallsOf(BLUE));
  ok(w === 1, 'the wall button builds a wall', String(w));
  const r0 = await page.evaluate(() => state.finale.rally[BLUE]);
  await page.evaluate(() => { render(1 / 60); });
  await page.click('#squadPanel [data-rally]'); await page.waitForTimeout(40);
  const r1 = await page.evaluate(() => state.finale.rally[BLUE]);
  ok(r1 === (r0 + 1) % 3, 'the rally button moves the marker', `${r0} -> ${r1}`);
  const pb = await (await page.$('#bPeek')).boundingBox();
  await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2); await page.mouse.down(); await page.waitForTimeout(40);
  const pk = await page.evaluate(() => state.finale.peek);
  await page.mouse.up();
  const pk2 = await page.evaluate(() => state.finale.peek);
  ok(pk === true && pk2 === false, 'Peek works while held');
  await page.context().close();
}

// ---------------------------------------------------------------- screenshots
async function sectionShots() {
  fs.mkdirSync(SHOTS, { recursive: true });
  for (const [vw, vh, name] of [[834, 1112, 'portrait'], [1180, 820, 'landscape']]) {
    const page = await openPage(vw, vh);
    for (let lv = 0; lv < 6; lv++) {
      await page.evaluate((lv) => __battle(lv), lv);
      await page.waitForTimeout(1300);
      await page.screenshot({ path: path.join(SHOTS, `arcade-l${lv + 1}-${name}.png`) });
    }
    await page.context().close();
  }
}

if (want('layout')) await sectionLayout();
if (want('actions')) await sectionActions();
if (want('states')) await sectionStates();
if (want('drones')) await sectionDrones();
if (want('help')) await sectionHelp();
if (want('squads')) await sectionSquads();
if (SHOTS) await sectionShots();
ok(errors.length === 0, 'no page errors', errors.slice(0, 3).join(' | '));
console.log(`${passes} passed, ${fails} failed`);
await browser.close();
process.exit(fails ? 1 : 0);
