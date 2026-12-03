/* THE WORKSHOP PAGE, headless page test (chromium, software GL is not even needed: the page is 2D). NOT a device: no iPad, no touch.
   Run (not from a folder whose path has the words story or crew): NODE_PATH=$(npm root -g) node games/living-islands/workshop/tests/workshop-page-test.js
   It opens workshop/index.html?nofont=1&fast=1 in portrait (820x1180) and landscape (1180x820) and checks, per stage:
   no console error, no page error, no sideways scroll; every button is at least 48 px tall and its text at least 18 px; a drawn canvas is not blank;
   every click changes the real model by what its sentence says (the page shows a green "Checked" line and the count table equals the model's own counts);
   a refused click shows its plain reason and changes nothing; Reset empties the stage; Auto-play finishes by itself; dark theme keeps the text readable;
   and, once with the real replay on, the buttons are disabled while the replay runs and enabled after. Screenshots: SHOTS=dir. */
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const SHOTS = process.env.SHOTS || '';
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const VPS = [['portrait', { width: 820, height: 1180 }], ['landscape', { width: 1180, height: 820 }]];

async function clickStep(p, id) {
  await p.click('#b-' + id);
  await p.waitForFunction(() => !window.__workshop.state().busy, null, { timeout: 120000 });
  return p.evaluate(() => {
    const cl = document.querySelector('#claimline'), cnt = {};
    document.querySelectorAll('#counts tr').forEach((tr, i) => { if (i) { const td = tr.querySelectorAll('td'); cnt[td[0].textContent.replace(/ /g, '_')] = +td[2].textContent; } });
    const refused = document.querySelector('#claim .refused');
    const S = window.__workshop.stages[window.__workshop.state().cur];
    return { claimCls: cl ? cl.className : '', claimText: cl ? cl.textContent : '', refused: refused ? refused.textContent : '', shown: cnt, model: S.counts(), said: [...document.querySelectorAll('#said li .t')].map(e => e.textContent) };
  });
}
const SAME = (a, b) => Object.keys(b).every(k => a[k] === b[k]);

(async () => {
  const browser = await chromium.launch();
  for (const [vname, vp] of VPS) {
    const ctx = await browser.newContext({ viewport: vp }), p = await ctx.newPage(), errs = [];
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await p.goto(URL + '?nofont=1&fast=1');
    await p.waitForSelector('#tab-crew');
    ok((await p.$$('#tabs button')).length === 4, vname + ': four stage tabs');
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabs button')].map(b => b.getBoundingClientRect().height));
    ok(tabs.every(h => h >= 48), vname + ': tab buttons are at least 48 px tall (' + tabs.map(Math.round).join(',') + ')');

    const stageRun = async (st, steps, expect) => {
      await p.click('#tab-' + st); await p.waitForSelector('#steps button');
      const sizes = await p.evaluate(() => [...document.querySelectorAll('button, label.tg, summary')].map(b => ({ h: b.getBoundingClientRect().height, w: b.getBoundingClientRect().width, f: parseFloat(getComputedStyle(b).fontSize), t: (b.textContent || '').trim().slice(0, 20) })));
      ok(sizes.every(s => s.h >= 48 && s.w >= 48 && s.f >= 18), vname + ' ' + st + ': every button, switch and summary is at least 48 px and its text at least 18 px (min ' + Math.round(Math.min(...sizes.map(s => s.h))) + ' px, ' + Math.min(...sizes.map(s => s.f)) + ' px text)');
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(ov <= 1, vname + ' ' + st + ': no sideways scroll (' + ov + ' px over)');
      for (const [id, check] of steps) {
        const before = await p.evaluate(() => window.__workshop.stages[window.__workshop.state().cur].counts());
        const r = await clickStep(p, id);
        ok(SAME(r.shown, r.model), vname + ' ' + st + ' ' + id + ': the count table on the page equals the model\'s own counts');
        check(r, before);
      }
    };
    /* ---- crew ---- */
    await stageRun('crew', [
      ['place', (r) => ok(/ok/.test(r.claimCls) && r.model.shore === 3 && r.model.stock === 0, vname + ' crew place: 3 on the shore, stock 0, a green Checked line')],
      ['sort', (r) => ok(r.refused && /empty|Drop/.test(r.refused), vname + ' crew sort too early: refused in words (' + r.refused.slice(0, 60) + ')')],
      ['pickup', (r, b) => ok(/ok/.test(r.claimCls) && r.model.shore === b.shore - 1 && r.said.some(s => /lifts/.test(s)), vname + ' crew pickup: shore -1 and the log says lifts')],
      ['carry', (r, b) => ok(/ok/.test(r.claimCls) && r.model.shore === b.shore, vname + ' crew carry: counts unchanged, green')],
      ['drop', (r) => ok(/ok/.test(r.claimCls) && r.model.stock === 0, vname + ' crew drop: on the pad, stock still 0')],
      ['sort', (r, b) => ok(/ok/.test(r.claimCls) && r.model.stock === b.stock + 1, vname + ' crew sort: stock +1 (' + b.stock + ' to ' + r.model.stock + ')')]
    ]);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/page_crew_' + vname + '.png', fullPage: true });
    const cv = await p.evaluate(() => { const c = document.querySelector('#cv'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let col = new Set(); for (let i = 0; i < d.length; i += 4 * 97) col.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return col.size; });
    ok(cv > 4, vname + ' crew: the canvas is drawn (' + cv + ' sampled colours)');
    /* beam */
    await p.click('#reset'); let r = await p.evaluate(() => window.__workshop.stages.crew.counts()); ok(r.total === 0, vname + ' crew: Reset empties the stage');
    r = await clickStep(p, 'beam_place'); ok(/ok/.test(r.claimCls) && r.model.shore === 1, vname + ' crew beam: laid');
    let guard = 0, last = null; while (guard++ < 12) { r = await clickStep(p, 'beam_next'); if (r.refused || !/ok/.test(r.claimCls)) break; if (await p.evaluate(() => window.__workshop.stages.crew.view().done)) break; }
    ok(r.model.stock === 1 && r.model.heap === 1 && /ok/.test(r.claimCls), vname + ' crew beam: after the phases the beam is on the heap and the stock is 1');
    const lg = await p.evaluate(() => { document.querySelector('#ledgerbox').open = true; return document.querySelector('#ledger').textContent; });
    ok(/approach/.test(lg) && /lift/.test(lg) && /return/.test(lg), vname + ' crew: the team ledger box shows approach, lift and return');
    /* ---- plank ---- */
    const PL = ['water', 'tender', 'dock', 'bay', 'reserve', 'approach', 'align', 'engage', 'transfer', 'travel', 'align_dest', 'lower', 'release', 'ret', 'install'];
    await stageRun('plank', PL.map((id, i) => [id, (r, b) => { ok(/ok/.test(r.claimCls) && r.model.log === b.log + (id === 'water' ? 3 : 1), vname + ' plank ' + id + ': the ledger log grew by ' + (id === 'water' ? 3 : 1) + ' and the page says Checked'); }]));
    ok(await p.evaluate(() => window.__workshop.stages.plank.view().place) === 'installed:cistern:lining1', vname + ' plank: fitted at the end');
    if (SHOTS) await p.screenshot({ path: SHOTS + '/page_plank_' + vname + '.png', fullPage: true });
    await p.click('#reset'); await clickStep(p, 'water'); await clickStep(p, 'tender'); await p.check('#tg-spoil');
    r = await clickStep(p, 'dock'); ok(r.refused && /witness/.test(r.refused) && r.model.log === 4 && /itemSupportedOnDock|witness/.test(r.said.join(' ')), vname + ' plank: a spoiled measurement is refused with the witness named and the log does not grow');
    await p.uncheck('#tg-spoil'); r = await clickStep(p, 'dock'); ok(/ok/.test(r.claimCls), vname + ' plank: the same step then passes');
    /* ---- drones ---- */
    const DR = ['start', 'send_routes', 'fly', 'fly', 'fly', 'fly', 'fly', 'fly'];
    await stageRun('drones', DR.map((id, i) => [id, (r, b) => {
      if (i === 0) ok(r.model.known === 0 && r.model.battery === 100, vname + ' drones start: all fog');
      else if (i === 1) ok(r.model.flying === 1 && r.model.known === 0, vname + ' drones send: flying, still fog');
      else if (i < 7) ok(r.model.known === 0 && /ok/.test(r.claimCls), vname + ' drones fly step ' + (i - 1) + ': the map is still fog and the battery is ' + r.model.battery);
      else ok(r.model.known === 9 && /ok/.test(r.claimCls) && r.model.flying === 0, vname + ' drones last step: the upload lifts the fog: 9 cells known');
    }]));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/page_drones_' + vname + '.png', fullPage: true });
    r = await clickStep(p, 'send_far'); ok(r.refused && /Too far/.test(r.refused), vname + ' drones: too far is refused in words');
    await p.check('#tg-rain'); r = await clickStep(p, 'send_soil'); ok(r.refused && /rain/i.test(r.refused), vname + ' drones: rain is refused'); await p.uncheck('#tg-rain');
    /* ---- market ---- */
    const MKT = ['receive', 'sort', 'clean', 'day'];
    await stageRun('market', [
      ['receive', (r) => ok(r.model.L0_raw === 8 && r.model.cash === 0, vname + ' market receive: 8 raw')],
      ['sort', (r) => ok(r.model.L0_raw === 7 && r.model.L1_sorted === 1, vname + ' market sort: raw 7, sorted 1')],
      ['sort', () => { }], ['sort', () => { }], ['sort', () => { }],
      ['clean', (r) => ok(r.model.L2_graded === 1, vname + ' market clean: one graded')],
      ['arrive', (r) => ok(r.refused && /no parcel boat on day 1/.test(r.refused) && /day 2/.test(r.refused), vname + ' market: day 1 has no boat and says the next is day 2')],
      ['day', (r, b) => ok(r.model.day === b.day + 1 && r.model.log === b.log, vname + ' market day: only the calendar moved')],
      ['arrive', (r) => ok(/ok/.test(r.claimCls) && r.model.log > 0, vname + ' market: the day 2 boat docks')],
      ['offer', (r) => ok(r.model.offered > 0 && /ok/.test(r.claimCls), vname + ' market: offered ' + r.model.offered)],
      ['load', (r) => ok(r.model.aboard > 0 && r.model.cash === 0, vname + ' market: loaded, no cash yet')],
      ['depart', (r) => ok(r.model.cash > 0 && r.model.sold > 0 && /ok/.test(r.claimCls), vname + ' market: sailed, cash ' + r.model.cash)]
    ]);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/page_market_' + vname + '.png', fullPage: true });
    /* ---- auto-play, theme ---- */
    await p.click('#tab-crew'); await p.click('#reset'); await p.click('#auto');
    await p.waitForFunction(() => !window.__workshop.state().auto, null, { timeout: 120000 });
    r = await p.evaluate(() => ({ c: window.__workshop.stages.crew.counts(), v: window.__workshop.stages.crew.view() }));
    ok(r.c.stock === 1 && r.c.heap === 1, vname + ' crew auto-play ran every step by itself to the end of the beam job (stock ' + r.c.stock + ')');
    await p.click('#tab-market'); await p.click('#reset'); await p.click('#auto');
    await p.waitForFunction(() => !window.__workshop.state().auto, null, { timeout: 120000 });
    r = await p.evaluate(() => window.__workshop.stages.market.counts()); ok(r.sold > 0 && r.cash > 0, vname + ' market auto-play reached a sale (cash ' + r.cash + ')');
    await p.click('#theme'); await p.click('#theme');   /* auto -> light -> dark */
    const th = await p.evaluate(() => ({ t: document.documentElement.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor, fg: getComputedStyle(document.body).color }));
    const lum = (c) => { const m = c.match(/\d+/g).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
    const cr = (Math.max(lum(th.bg), lum(th.fg)) + .05) / (Math.min(lum(th.bg), lum(th.fg)) + .05);
    ok(th.t === 'dark' && cr >= 7, vname + ' dark theme: text contrast ' + cr.toFixed(1) + ' to 1 (at least 7)');
    if (SHOTS) { await p.click('#tab-drones'); await p.screenshot({ path: SHOTS + '/page_dark_' + vname + '.png', fullPage: true }); }
    ok(errs.length === 0, vname + ': zero console errors or warnings' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    ok((await p.evaluate(() => window.__workshop.errors())).length === 0, vname + ': the page caught no error of its own');
    await ctx.close();
  }
  /* the real replay: buttons are off while the model's frames are played back */
  {
    const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 } }), p = await ctx.newPage();
    await p.goto(URL + '?nofont=1'); await p.click('#tab-drones'); await p.click('#b-start'); await p.waitForFunction(() => !window.__workshop.state().busy);
    await p.click('#b-send_routes'); await p.waitForFunction(() => !window.__workshop.state().busy);
    await p.click('#b-fly');
    const during = await p.evaluate(() => ({ busy: window.__workshop.state().busy, dis: [...document.querySelectorAll('#steps button')].every(b => b.disabled) }));
    ok(during.busy && during.dis, 'replay: while the model\'s frames play back, every step button is disabled');
    await p.waitForFunction(() => !window.__workshop.state().busy, null, { timeout: 60000 });
    ok(await p.evaluate(() => [...document.querySelectorAll('#steps button')].every(b => !b.disabled)), 'replay: after it, the buttons are enabled again');
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? 'FAILED ' + fails + ' of ' + n : 'ALL PASS ' + n);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL: crashed ' + (e && e.stack || e)); process.exit(1); });
