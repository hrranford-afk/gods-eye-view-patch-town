// Page test for board.html (needs playwright and a static server on the buildpack folder).
// Serve first:  python3 -m http.server 8771 --directory <buildpack folder>
// Run:          PORT=8771 PIC=<any jpg> OUT=<folder for screenshots> node tests/board-page-test.js
const { chromium } = require('playwright');
const port = process.env.PORT || 8771, pic = process.env.PIC, out = process.env.OUT || '.';
let n = 0;
function ok(c, why) { n++; if (!c) { console.error('FAIL: ' + why); process.exit(1); } }
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  for (const vp of [{ w: 1180, h: 820, name: 'ipad' }, { w: 390, h: 844, name: 'phone' }]) {
    const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    const p = await ctx.newPage(); const errs = [];
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:' + port + '/board.html'); await p.waitForSelector('.card');
    ok((await p.$$('.card')).length === 4, vp.name + ': four cards must show');
    ok((await p.$$eval('.badge', (a) => a.map((x) => x.textContent))).every((t) => t === 'Waiting for picture'), vp.name + ': all cards start as Waiting for picture');
    const t0 = await p.locator('.card').first().innerText(), t1 = await p.locator('.card').nth(1).innerText(), t2 = await p.locator('.card').nth(2).innerText();
    ok(/Timber grapple \(W1\)/.test(t0) && /Padded fingers \(W1\)/.test(t0), vp.name + ': the viewing platform card must show its tools with their mounts');
    ok(/Fork saddle \(D2\)/.test(t1) && /tender order: turbine wheel/.test(t1) && /2 metal makes 1 tin sheet \(workshop rack, 20 min, energy 2, waste 1\)/.test(t1), vp.name + ': the turbine shed card must show tools, tender orders and its recipe');
    ok(/Level 3 or later/.test(t1) && /2 plank makes 1 sawn timber/.test(t2) && /2 tin makes 1 tin sheet/.test(t2), vp.name + ': level note and crane recipes must show');
    ok(await p.$$eval('.act button', (a) => a.every((x) => x.disabled)), vp.name + ': Yes, Redo and No are off until a picture is added');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), vp.name + ': no sideways scroll');
    const first = p.locator('.card').first();
    await first.locator('input[type=file]').setInputFiles(pic);
    await p.waitForSelector('.card:first-child .pic img');
    ok((await first.locator('.badge').textContent()) === 'Needs your call', vp.name + ': after a picture the card says Needs your call');
    await first.locator('button[data-d=yes]').click();
    ok((await p.locator('.card').first().locator('.badge').textContent()) === 'Approved', vp.name + ': Yes makes it Approved');
    await p.locator('.card').first().locator('input.note').fill('good deck');
    await p.locator('#copyAll').click(); await p.waitForTimeout(200);
    const txt = await p.inputValue('#out');
    ok(/viewing_platform: yes - good deck/.test(txt) && /turbine_shed: no-picture-yet/.test(txt), vp.name + ': Copy my answers must list each card and the note, got: ' + txt);
    await p.locator('.card').nth(1).locator('button', { hasText: 'Copy picture ask' }).click(); await p.waitForTimeout(200);
    const ask = await p.inputValue('#out');
    ok(/turbine shed/i.test(ask) && /no text/.test(ask), vp.name + ': Copy picture ask must give the ask for that card');
    const small = await p.$$eval('button, label.btn, input.note', (a) => a.filter((x) => x.offsetParent && x.getBoundingClientRect().height < 44).length);
    ok(small === 0, vp.name + ': every button and field must be at least 44 px tall, ' + small + ' are smaller');
    await p.locator('#filters button', { hasText: 'Approved' }).click();
    ok((await p.$$('.card')).length === 1, vp.name + ': the Approved filter must show one card');
    await p.locator('#filters button', { hasText: /^All$/ }).click();
    await p.screenshot({ path: out + '/board-' + vp.name + '.png', fullPage: true });
    ok(errs.length === 0, vp.name + ': no console errors, got ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log('PASS: board page, ' + n + ' checks on iPad and phone sizes');
})();
