# Does the app look the same in an old Safari (16)? Chrome without the features that Safari 16 lacks, compared with the normal Chrome.
# This is not the old engine itself, so it finds only the gaps that are listed here. And: no element lets a touch enlarge the page.
import io
from pathlib import Path
from PIL import Image, ImageChops
from common import *
port=serve(); bad=0; U=f'http://127.0.0.1:{port}/index.html'
def ok(t,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',t,x)
CSS=Path(ROOT,'style.css').read_text(encoding='utf-8').replace('light-dark(','not-known(')
HTML=Path(ROOT,'index.html').read_text(encoding='utf-8').replace(' popover="manual"','')
GONE="for(const k of ['showPopover','hidePopover','togglePopover','popover'])delete HTMLElement.prototype[k]"
FILE={'name':'x.json','mimeType':'application/json','buffer':b'{}'}   # not a backup: the app answers with a message
ZOOMS="[...document.querySelectorAll('body, body *')].filter(e=>/auto|manipulation|pinch/.test(getComputedStyle(e).touchAction)).map(e=>e.id||e.tagName)"
SHOWN="document.getElementById('toast').getBoundingClientRect().width>0"
def shots(b,theme,old):
    c=b.new_context(viewport={'width':768,'height':928},color_scheme=theme,has_touch=True,reduced_motion='reduce'); q=c.new_page(); errors=[]; q.on('pageerror',lambda e:errors.append(str(e)))
    if old:
        q.add_init_script(GONE); q.route('**/style.css',lambda r:r.fulfill(body=CSS,content_type='text/css')); q.route(U,lambda r:r.fulfill(body=HTML,content_type='text/html; charset=utf-8'))
    q.goto(U); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(1500); out={}
    def shot(n): out[n]=Image.open(io.BytesIO(q.screenshot())).convert('RGB'); out[n].save(f"out/old_{theme}_{n}_{'old' if old else 'new'}.png")
    shot('start'); q.click('#ask-set'); q.wait_for_timeout(500); shot('menu'); q.click('#start'); q.wait_for_timeout(300)
    q.click('#do-game'); q.wait_for_timeout(300); q.evaluate("document.querySelector('#tab-past-choice').click()"); q.wait_for_timeout(300)
    q.set_input_files('#file',FILE); q.wait_for_timeout(500); shot('message'); text=q.inner_text('#toast'); seen=q.evaluate(SHOWN)
    for _ in range(60):
        if not q.evaluate(SHOWN): break
        q.wait_for_timeout(200)
    gone=not q.evaluate(SHOWN); zooms=q.evaluate(ZOOMS); c.close(); return out,(text,seen,gone),errors,zooms
with sync_playwright() as p:
    b=browser(p)
    for theme in ('light','dark'):
        new,m1,e1,z=shots(b,theme,False); old,m2,e2,_=shots(b,theme,True)
        for n in new:
            d=ImageChops.difference(new[n],old[n]).convert('L').point(lambda v:255 if v>8 else 0); k=d.histogram()[255]; ok(f'{theme}, {n}: the old browser looks the same',k<50,f'{k} pixels differ')
        ok(f'{theme}: the message appears in both, and goes away',bool(m1[0]) and m1[1] and m1[2] and m1==m2,m2); ok(f'{theme}: no errors',not e1+e2,' | '.join(e1+e2)[:200])
        ok(f'{theme}: no element allows a zoom by touch',not z,' '.join(z[:12]))
    print('BAD:',bad); b.close()
