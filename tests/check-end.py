import os; os.environ["AUTO"] = "1"      # press Start for this check
import sys,json; pass
from common import *
port=serve(); O='out/'
with sync_playwright() as p:
    b=browser(p)
    c=b.new_context(viewport={'width':820,'height':1180},reduced_motion='reduce'); pg=c.new_page()
    pg.on('pageerror',lambda e:print('E',e)); pg.on('console',lambda m:m.type=='error' and print('C',m.text[:400]))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function('window.chessboard',timeout=90000)
    xy=lambda s:pg.evaluate('s=>chessboard.view.screenOf(s)',s)
    ev=pg.evaluate
    def mv(*ms):
        for m in ms:
            pg.mouse.click(*xy(m[:2])); pg.mouse.click(*xy(m[2:])); pg.wait_for_timeout(700)
    # players sheet
    pg.click('#do-new'); pg.fill('#name-w','Tom'); pg.fill('#name-b','רותם'); pg.click('[id="time-3+2"]'); pg.wait_for_timeout(400); pg.screenshot(path=O+'s_new.png'); pg.click('#start')
    pg.wait_for_timeout(500)
    # a drag, and an illegal drag
    def drag(a,z):
        pg.mouse.move(*xy(a)); pg.mouse.down(); x,y=xy(z); pg.mouse.move(x-20,y-20,steps=3); pg.mouse.move(x,y,steps=3); pg.mouse.up(); pg.wait_for_timeout(700)
    drag('e2','e5'); print('illegal drag ->',ev('chessboard.chess.history()'))
    drag('e2','e4'); print('drag ->',ev('chessboard.chess.history()'),ev('chessboard.clock.side'))
    pg.wait_for_timeout(500); pg.mouse.click(*xy('g8')); pg.wait_for_timeout(500); pg.screenshot(path=O+'s_black.png'); pg.mouse.click(*xy('g8'))
    mv('e7e5','d1h5','b8c6','f1c4','g8f6','h5f7'); print(ev('chessboard.store.game.over')); pg.wait_for_timeout(1300); pg.screenshot(path=O+'s_end.png')
    pg.click('#dlg-end button[value=close]'); pg.click('#do-undo'); print('undo after mate',ev('chessboard.store.game.over'),ev('chessboard.store.games.length'),ev('chessboard.store.game.paused'))
    pg.click('#do-pause'); mv('h5f7'); pg.wait_for_timeout(1300); print('tally',pg.inner_text('#end-tally')); pg.click('#rematch'); pg.wait_for_timeout(400)
    print('names',pg.inner_text('#player-w .name'),pg.inner_text('#player-b .name'),'scores',pg.inner_text('#player-w .score'),pg.inner_text('#player-b .score'))
    # promotion: set a position through moves
    mv('a2a4','b7b5','a4b5','a7a6','b5a6','h7h6','a6a7','h6h5'); mv('a7b8'); pg.wait_for_timeout(400); print('promo open',ev("document.getElementById('dlg-promo').open")); pg.screenshot(path=O+'s_promo.png')
    pg.click('#promo button >> nth=0'); pg.wait_for_timeout(500); print(ev('chessboard.chess.history().at(-1)'), ev('chessboard.chess.fen()'))
    # time out
    ev("()=>{const c=chessboard.clock;c.left[c.side]=700;c.since=Date.now()}"); pg.wait_for_timeout(2200); print(ev('chessboard.store.game.over')); pg.click('#dlg-end button[value=close]')
    # past games, view sheet, marble
    pg.click('#do-game'); pg.wait_for_timeout(300); pg.screenshot(path=O+'s_game.png'); pg.click('#dlg-game .x')
    pg.click('#do-view'); pg.click('#set-tournament'); pg.wait_for_timeout(600); pg.screenshot(path=O+'s_view.png')
    b.close()
