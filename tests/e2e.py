"""Plays whole games in a real browser by clicking what is on the screen.
Run: /home/dev/.venvs/pw/bin/python tests/e2e.py [offline|online] (needs Playwright; online needs internet for the PeerJS broker)
Offline: every clicked button must be on top and reachable, nothing may overflow, no script errors, and the game must end.
Online: two windows play a match, one reloads in the middle, then a rematch and one player leaves; both must always agree."""
import functools, http.server, os, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'
FAST = """const T=setTimeout,P=performance.now.bind(performance);window.setTimeout=(f,m,...a)=>T(f,(m||0)/25,...a);performance.now=()=>P()*25;window.AudioContext=window.webkitAudioContext=undefined;"""
# One click on a random enabled control. Returns what went wrong, '' when fine, 'wait' when there is nothing to click.
CLICK = """(seed)=>{window._r=window._r||seed;const rnd=n=>{_r=(_r*16807)%2147483647;return _r%n};
const vis=[...document.querySelectorAll('.over button,.ctl button:not(:disabled),.mkt button:not(:disabled),.bd [onclick]')].filter(e=>!(e.matches('.die')&&!canTog([...e.parentNode.children].indexOf(e))));
if(!vis.length)return 'wait';let l=vis.filter(e=>e.closest('.over'));if(!l.length||rnd(8)==0&&!vis.some(e=>e.closest('.over')))l=vis;
const main=l.filter(e=>!e.matches('.die')&&!e.closest('.bd'));if(main.length&&rnd(3))l=main;const e=l[rnd(l.length)];
e.scrollIntoView({block:'nearest',inline:'nearest'});const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,t=document.elementFromPoint(x,y),name=(e.textContent.trim()||e.getAttribute('onclick')||e.className);
window._last=name;if(!t||!(e===t||e.contains(t)))return 'covered: '+name+' by '+(t?t.outerHTML.slice(0,120):'nothing')+' at '+[x,y].map(Math.round);
e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));return ''}"""
CHECK = """()=>{const d=document.documentElement,w=innerWidth,bad=[];if(d.scrollWidth>w)bad.push('page is '+(d.scrollWidth-w)+'px too wide');if(w>=1100&&d.scrollHeight>innerHeight)bad.push('page scrolls on a PC');if(w<1100&&innerHeight>=(w>innerHeight?340:550)&&d.scrollHeight>innerHeight+1)bad.push('page scrolls on a phone');const q=document.querySelector('.ctl,.bar.end');if(w<1100&&q&&(q.getBoundingClientRect().bottom>innerHeight+1||q.getBoundingClientRect().top<0))bad.push('action box is off screen');
const c=document.querySelector('.ctl,.bar.end');if(w>=1100&&c&&c.offsetHeight!=172)bad.push('action box is '+c.offsetHeight+'px');const a=document.querySelector('.ctl .act');if(w>=1300&&a&&a.scrollWidth>a.clientWidth+1&&!document.querySelector('.ctl .sm'))bad.push('main buttons cut off: '+a.textContent);
if(/undefined|NaN|\\[object/.test(app.innerText))bad.push('broken text');return bad.join('; ')}"""
fails = []
def page(b, size, fast=True):
    c = b.new_context(viewport={'width': size[0], 'height': size[1]}); p = c.new_page(); p.errs = []
    p.on('pageerror', lambda e: p.errs.append(str(e))); p.on('dialog', lambda d: d.accept())
    p.route('**/ice.js', lambda r: r.fulfill(body='window.RR_ICE=[]', content_type='text/javascript'))
    if fast: p.add_init_script(FAST)
    p.goto(URL); return p
def offline(b, ed='c'):
    for size in [(1366, 657), (1920, 960), (1200, 800), (390, 844), (360, 640), (844, 390), (667, 375), (768, 1024)]:
        for m in range(6):
            p = page(b, size)
            if ed == 'b': p.click('#edbox button:has-text("Tokyo Bay")'); assert p.evaluate('ED.id') == 'b' and p.evaluate('!!G||true') and p.evaluate('localStorage.ss_edition') == 'b'
            p.locator('.pick .tc').nth(m * (2 if ed == 'b' else 1)).click(); n = 0; t = time.time(); why = ''
            p.evaluate(f"G.en=[{m * 4},{m * 4}];draw_()")
            while p.evaluate('G.over') is None and time.time() - t < 90 and not why:
                why = p.evaluate(CLICK, 1000 * size[0] + m); n += why == ''
                if why == 'wait': why = ''; p.wait_for_timeout(15)
                why = why or p.evaluate(CHECK) or '; '.join(p.errs)
                p.wait_for_timeout(16)
            over = p.evaluate('G.over')
            if over is None and not why: why = f"no end after {n} clicks: phase {p.evaluate('G.ph')}, last {p.evaluate('_last')}"
            if not why: why = p.evaluate(CHECK) or ('' if p.locator('.bar.end .why').inner_text().strip() else 'no reason for the win')
            print('ok  ' if not why else 'FAIL', size, ed, p.evaluate('(G.ed?TBM:T)[G.t[0]].n'), f'{n} clicks, winner {over}', why, flush=True)
            if why: fails.append(why); p.screenshot(path=f'e2e-fail-{ed}-{size[0]}-{m}.png')
            p.context.close()
def online(b, ed='c'):
    def same(why):
        for _ in range(60):
            if a.evaluate('hashG()') == g.evaluate('hashG()'): return
            a.wait_for_timeout(50)
        raise AssertionError('windows differ ' + why)
    a, g = page(b, (1366, 657), False), page(b, (390, 844), False)
    a.fill('#pn', 'Anna'); a.press('#pn', 'Tab'); g.fill('#pn', 'Bo'); g.press('#pn', 'Tab')
    a.click('button:has-text("Host a game")'); code = a.evaluate('LB.code'); a.wait_for_function('NETPEER&&NETPEER.open', timeout=20000)
    g.fill('#cd', code.lower()); g.press('#cd', 'Enter'); g.wait_for_function('NET', timeout=20000); a.wait_for_function('NET')
    if ed == 'b': a.click('#edbox button:has-text("Tokyo Bay")'); g.wait_for_function("ED.id=='b'", timeout=10000); assert g.locator('#edbox button').first.is_disabled(), 'guest can change the edition'
    a.locator('.pick .tc').nth(3).click(); a.wait_for_timeout(300); g.locator('.pick .tc').nth(0).click(); assert a.locator('button:has-text("Start match")').is_disabled(); g.click('button:has-text("Ready")'); a.wait_for_selector('button:has-text("Start match"):not([disabled])'); a.click('button:has-text("Start match")')
    g.wait_for_function('STARTED&&G'); same('at the start'); assert a.evaluate('G.ed||"c"') == ed and g.evaluate('G.ed||"c"') == ed and g.evaluate('ED.id') == ed, 'guest does not follow the host edition'; assert a.evaluate('rivName()') == 'Bo' and g.evaluate('rivName()') == 'Anna'; print('ok  ', ed, 'connected, named and started, guest follows the edition', flush=True)
    def play(limit, stop):
        n = 0; t = time.time()
        while time.time() - t < limit and a.evaluate('G.over') is None and not stop(n):
            moved = False
            for p in (a, g):
                r = p.evaluate(CLICK, 4321 + n)
                if r == '': moved = True; n += 1
                elif r != 'wait' and 'id="peek"' not in r: raise AssertionError(r)
            assert not a.errs and not g.errs, a.errs + g.errs
            if moved: same('after ' + str(a.evaluate('window._last')) + ' / ' + str(g.evaluate('window._last')))
            a.wait_for_timeout(120)
        return n
    n = play(60, lambda n: n > 40); print(f'ok   {n} clicks, both windows equal', flush=True)
    for p, o, who in ((g, a, 'guest'), (a, g, 'host')):
        if a.evaluate('G.over') is not None: break
        before = o.evaluate('hashG()'); p.reload(); p.wait_for_function('G&&!DISC&&NET&&!NET.dead', timeout=60000); o.wait_for_function('!DISC', timeout=60000); same(f'after the {who} reloaded'); assert o.evaluate('hashG()') == before; print(f'ok   {who} reloaded and resumed', flush=True)
        play(20, lambda n: n > 12)
    if a.evaluate('G.over') is None: # bring the match to its end quickly, the same way in both windows
        for p in (a, g): p.evaluate('G.hp=[1,1];G.keep=[[],[]];void 0')
        play(150, lambda n: False)
    assert a.evaluate('G.over') is not None, 'the match did not end'; same('at the end'); w = a.evaluate('G.over'); assert ('won' in a.locator('.bar.end').get_attribute('class')) == (w == 0) and ('won' in g.locator('.bar.end').get_attribute('class')) == (w == 1); print('ok   finished, winner and loser see the right screen', flush=True)
    a.click('button:has-text("Play again")'); g.click('button:has-text("Play again")'); a.wait_for_function('G&&G.over==null', timeout=15000); g.wait_for_function('G&&G.over==null', timeout=15000); same('in the rematch'); print('ok   rematch', flush=True)
    g.click('.mtop button:has-text("Menu")'); g.click('button:has-text("Leave game")'); a.wait_for_function('G.over===0', timeout=10000); a.wait_for_timeout(1500); t = a.inner_text('.bar.end'); assert 'Bo has left' in t, 'end screen says: ' + t; g.wait_for_selector('button:has-text("Host a game")'); assert g.locator('button:has-text("Host a game")').count(); assert not a.errs and not g.errs, a.errs + g.errs; print('ok   leaving ends the match for both', flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--disable-features=WebRtcHideLocalIpsWithMdns'])
    what = sys.argv[1:] or ['offline', 'online']
    if 'offline' in what: offline(b, 'c'); offline(b, 'b')
    if 'online' in what:
        for ed in 'cb':
            try: online(b, ed)
            except Exception as e: fails.append(str(e)); print('FAIL online', ed, e)
    b.close()
print('FAILED' if fails else 'ALL PASSED', len(fails)); sys.exit(bool(fails))
