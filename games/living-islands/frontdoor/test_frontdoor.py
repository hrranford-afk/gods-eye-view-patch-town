#!/usr/bin/env python3
"""Playwright test for frontdoor.html (software GL chromium, python http.server from the repo root).
Run:  python3 games/living-islands/frontdoor/test_frontdoor.py [screenshot_dir]
"""
import os, subprocess, sys, time, socket, tempfile
from playwright.sync_api import sync_playwright

REPO = subprocess.check_output(['git', 'rev-parse', '--show-toplevel'], cwd=os.path.dirname(os.path.abspath(__file__))).decode().strip()
SHOTS = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(prefix='frontdoor-')
os.makedirs(SHOTS, exist_ok=True)

s = socket.socket(); s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]; s.close()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=REPO, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
URL = 'http://127.0.0.1:%d/games/living-islands/frontdoor/frontdoor.html' % PORT

results = []
def check(name, ok, extra=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + (('  ' + str(extra)) if extra and not ok else ''))

SCREENS = ['title', 'how-1', 'how-2', 'how-3', 'settings', 'credits']
SIZES = [(390, 844), (1180, 820)]

def small_targets(page):
    return page.evaluate('''() => {
      const out = [];
      document.querySelectorAll('button, a.btn, [role=button], [role=radio], [role=switch], input[type=range]').forEach(e => {
        const r = e.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if (r.width < 51.5 || r.height < 51.5) out.push((e.id || e.textContent.trim()) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      });
      return out; }''')

def overflow(page):
    return page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')

try:
    with sync_playwright() as p:
        import glob
        exe = os.environ.get('CHROMIUM') or next(iter(glob.glob('/opt/pw-browsers/chromium-*/chrome-linux*/chrome')), None)
        browser = p.chromium.launch(executable_path=exe, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for (w, h) in SIZES:
            ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=(w < 800))
            page = ctx.new_page()
            errors = []
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('dialog', lambda d: (errors.append('browser dialog ' + d.type), d.dismiss()))
            for name in SCREENS:
                page.goto(URL + '#' + name); page.wait_for_timeout(250)
                visible = page.evaluate('n => { const s=[...document.querySelectorAll("[data-screen]")].filter(e=>!e.hidden); return s.length===1 && s[0].dataset.screen===n && s[0].getBoundingClientRect().height>100 }', name)
                check('%d: %s renders' % (w, name), visible)
                check('%d: %s no sideways scroll' % (w, name), overflow(page) <= 0, overflow(page))
                st = small_targets(page)
                check('%d: %s all targets >= 52 px' % (w, name), not st, st)
                page.wait_for_timeout(300)
                page.screenshot(path=os.path.join(SHOTS, '%s-%d.png' % (name, w)))
            # large text, no sideways scroll
            page.goto(URL + '#settings'); page.click('#size-opts [data-size=large]'); page.wait_for_timeout(200)
            for name in SCREENS:
                page.goto(URL + '#' + name); page.wait_for_timeout(150)
                check('%d: %s large text no sideways scroll' % (w, name), overflow(page) <= 0, overflow(page))
                check('%d: %s large text targets >= 52 px' % (w, name), not small_targets(page), small_targets(page))
            page.screenshot(path=os.path.join(SHOTS, 'credits-large-%d.png' % w))
            page.goto(URL + '#title'); page.wait_for_timeout(200)
            page.screenshot(path=os.path.join(SHOTS, 'title-large-%d.png' % w))
            page.goto(URL + '#settings'); page.click('#size-opts [data-size=medium]')

            # router: clicking buttons moves the hash, bad hash falls back to title
            page.goto(URL); page.wait_for_timeout(150)
            page.click('[data-screen]:not([hidden]) >> text=How to play'); page.wait_for_timeout(100)
            check('%d: router how-1 via button' % w, page.evaluate('location.hash') == '#how-1')
            page.click('[data-screen]:not([hidden]) >> text=Next'); page.wait_for_timeout(150); page.click('[data-screen]:not([hidden]) >> text=Next'); page.wait_for_timeout(100)
            check('%d: router reaches how-3' % w, page.evaluate('location.hash') == '#how-3')
            page.click('[data-screen]:not([hidden]) >> text=Back'); page.wait_for_timeout(100)
            check('%d: router Back to how-2' % w, page.evaluate('location.hash') == '#how-2')
            page.click('[data-screen]:not([hidden]) >> text=Skip'); page.wait_for_timeout(100)
            check('%d: Skip returns to title' % w, page.evaluate('location.hash') == '#title')
            page.goto(URL + '#nonsense'); page.wait_for_timeout(100)
            check('%d: bad hash falls back to title' % w, page.evaluate('document.querySelector("[data-screen=title]").hidden') is False)
            page.goto(URL + '#how'); page.wait_for_timeout(100)
            check('%d: #how goes to step 1' % w, page.evaluate('location.hash') == '#how-1')

            # Continue disabled with a reason when no save
            page.goto(URL + '#title'); page.evaluate('localStorage.clear()'); page.reload(); page.wait_for_timeout(150)
            check('%d: Continue disabled with no save' % w, page.evaluate('document.getElementById("cont").disabled'))
            check('%d: Continue shows a plain reason' % w, 'No saved place' in page.inner_text('#cont-why'))
            page.evaluate('localStorage.setItem("li.frontdoor.demo.save","demo")'); page.reload(); page.wait_for_timeout(150)
            check('%d: Continue enabled with demo save' % w, not page.evaluate('document.getElementById("cont").disabled'))
            page.evaluate('localStorage.removeItem("li.frontdoor.demo.save")')
            check('%d: real save key never created' % w, page.evaluate('localStorage.getItem("li.gift.day1")') is None)

            # Begin: card fades, shot stays
            page.goto(URL + '#title'); page.reload(); page.wait_for_timeout(150)
            page.click('#begin'); page.wait_for_timeout(2200)
            check('%d: Begin fades the card, shot stays' % w, page.evaluate('document.getElementById("card").hidden && getComputedStyle(document.querySelector(".shot")).opacity==="1"'))
            page.screenshot(path=os.path.join(SHOTS, 'after-begin-%d.png' % w))

            # Settings remembered after reload
            page.goto(URL + '#settings'); page.wait_for_timeout(150)
            page.click('#q-opts [data-q=ultra]'); page.click('#size-opts [data-size=large]')
            page.click('#motion'); page.click('#snd')
            page.evaluate('() => { const v=document.getElementById("vol"); v.value=35; v.dispatchEvent(new Event("input")); v.dispatchEvent(new Event("change")); }')
            check('%d: li.quality written' % w, page.evaluate('localStorage.getItem("li.quality")') == 'ultra')
            page.reload(); page.wait_for_timeout(200)
            got = page.evaluate('''() => ({
              q: document.querySelector('#q-opts [aria-checked=true]').dataset.q,
              size: document.querySelector('#size-opts [aria-checked=true]').dataset.size,
              motion: document.getElementById('motion').getAttribute('aria-checked'),
              sound: document.getElementById('snd').getAttribute('aria-checked'),
              vol: document.getElementById('vol').value })''')
            check('%d: settings remembered after reload' % w, got == {'q': 'ultra', 'size': 'large', 'motion': 'true', 'sound': 'false', 'vol': '35'}, got)
            page.screenshot(path=os.path.join(SHOTS, 'settings-changed-%d.png' % w))
            page.click('#q-opts [data-q=auto]')
            check('%d: Auto removes li.quality (game default)' % w, page.evaluate('localStorage.getItem("li.quality")') is None)

            # Start again: two steps, no browser dialog
            page.evaluate('localStorage.setItem("li.frontdoor.demo.save","demo")')
            page.click('#again1'); page.wait_for_timeout(100)
            check('%d: Start again asks a second time' % w, page.is_visible('#again2') and page.evaluate('localStorage.getItem("li.frontdoor.demo.save")') == 'demo')
            page.click('#again-no')
            check('%d: No keeps the save' % w, page.evaluate('localStorage.getItem("li.frontdoor.demo.save")') == 'demo')
            page.click('#again1'); page.click('#again-yes'); page.wait_for_timeout(100)
            check('%d: Yes clears the demo save' % w, page.evaluate('localStorage.getItem("li.frontdoor.demo.save")') is None)
            page.screenshot(path=os.path.join(SHOTS, 'settings-again-%d.png' % w))

            check('%d: no console errors' % w, not errors, errors)
            ctx.close()
        browser.close()
finally:
    srv.terminate()

bad = [n for n, ok in results if not ok]
print('\n%d checks, %d failed. Screenshots: %s' % (len(results), len(bad), SHOTS))
sys.exit(1 if bad else 0)
