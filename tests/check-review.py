import sys
from common import *
from PIL import Image
port=serve()
with sync_playwright() as p:
    b=browser(p); q=b.new_page(viewport={'width':360,'height':620},reduced_motion='reduce'); q.on('pageerror',lambda e:print('E',e)); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(2000); q.click('#ask-go')
    for a in ('f2','f3','e7','e5','g2','g4','d8','h4'): q.mouse.click(*q.evaluate('s=>chessboard.view.screenOf(s,.1)',a)); q.wait_for_timeout(350)
    q.wait_for_function("document.getElementById('dlg-end').open",timeout=20000); q.wait_for_timeout(600); q.screenshot(path='out/r1.png')
    q.click('text=Review this game'); q.wait_for_timeout(1200); n=lambda:q.evaluate('chessboard.replay.i'); r=[n()]
    for i in ('r-last','r-first','r-next','r-back'): q.click('#'+i); q.wait_for_timeout(500); r.append(n())
    print('position after open, Last, First, Next, Back:',r); q.click('#r-next'); q.wait_for_timeout(1200); q.screenshot(path='out/r2.png'); print('one line each:',q.evaluate("[...document.querySelectorAll('#replay button')].map(b=>[b.textContent,b.scrollWidth<=b.clientWidth])"))
    q.click('#r-close'); q.wait_for_timeout(500); q.click('#do-game'); q.wait_for_timeout(500); q.click('#tab-past-choice'); q.wait_for_timeout(500); q.screenshot(path='out/r3.png'); q.click('#games button'); q.wait_for_timeout(600); print('review from the history opens:',q.evaluate('Boolean(chessboard.replay)')); print('the word Replay is on the screen:',q.evaluate("/replay/i.test(document.body.innerText)")); b.close()
I=[Image.open(f'out/r{k}.png').convert('RGB') for k in (1,2,3)]; m=Image.new('RGB',(3*370,620),'white')
for k,x in enumerate(I): m.paste(x,(k*370,0))
m.save('out/r.png')
