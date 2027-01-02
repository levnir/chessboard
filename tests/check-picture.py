# Is the picture right after everything that is not a drag? A frame draws only what changed, so a forgotten place would keep the old picture.
from common import *
port=serve(); bad=0
def ok(t,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',t,x)
with sync_playwright() as p:
    b=browser(p); q=b.new_page(viewport={'width':768,'height':928}); errors=[]; q.on('pageerror',lambda e:errors.append(str(e))); J=q.evaluate; W=q.wait_for_timeout
    q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); W(1000); q.click('#ask-go'); W(300)
    def see(name,ms=450): W(ms); r=J(SAME); ok(name,r[0]<60,f'{r[0]} values differ')
    def tap(*squares):
        for s in squares: q.mouse.click(*J('s=>chessboard.view.screenOf(s,.15)',s)); W(90)
    def move(*m):
        for x in m: tap(*x.split()); W(300)
    move('e2 e4'); see('a move by two taps'); move('a7 a6','e4 e5','d7 d5','e5 d6'); see('en passant'); move('h7 h6','g1 f3','h6 h5','f1 e2','h5 h4','e1 g1'); see('castling'); move('h4 h3','d6 c7'); see('a capture')
    move('h3 g2','c7 d8'); W(300); ok('the promotion menu is open',J("document.getElementById('dlg-promo').open")); q.click('#promo button'); see('the promotion',900)
    tap('b7'); see('a selected piece'); tap('b7'); see('the selection taken back'); q.click('#do-undo'); see('undo of the promotion'); q.click('#do-undo'); see('undo of a capture')
    q.click('#do-view'); see('the View menu opens',700); q.click('#dlg-view .x'); see('the View menu closes',700)
    q.emulate_media(color_scheme='dark'); see('the dark theme'); q.set_viewport_size({'width':1100,'height':760}); see('a new size of the window'); q.emulate_media(color_scheme='light'); see('the light theme')
    J("()=>{const g=document.getElementById('board').getContext('webgl2');g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);document.dispatchEvent(new Event('visibilitychange'))}"); see('back to the page, the picture was lost')
    J("()=>{const x=document.getElementById('board').getContext('webgl2').getExtension('WEBGL_lose_context');x.loseContext();setTimeout(()=>x.restoreContext(),300)}"); see('the browser restarted the graphics',1500); move('a6 a5'); see('a move after that')
    ok('all moves were made',J("chessboard.chess.history().join(' ')")=='e4 a6 e5 d5 exd6 h6 Nf3 h5 Be2 h4 O-O h3 dxc7 a5',J("chessboard.chess.history().join(' ')"))
    q.click('#do-game'); W(400)
    for _ in range(2): J("document.getElementById('draw').click()"); W(300)      # the second press confirms
    W(1200); q.click('#end-replay'); see('a review starts',900)
    for i,name in (('last','the last move'),('back','one move back'),('first','the first position'),('next','one move on')): q.click('#r-'+i); see('review: '+name,700)
    ok('no errors',not errors,' | '.join(errors)); print('BAD:',bad); b.close()
