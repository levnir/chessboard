import os; os.environ["AUTO"] = "1"      # press Start for this check
import sys,json,os; pass
from common import *
port=serve(); O='out/'
with sync_playwright() as p:
    b=browser(p)
    c=b.new_context(viewport={'width':375,'height':812},reduced_motion='reduce',accept_downloads=True,device_scale_factor=1.5); pg=c.new_page()
    pg.on('pageerror',lambda e:print('E',e)); pg.on('console',lambda m:m.type=='error' and print('C',m.text[:400]))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function('window.chessboard',timeout=90000)
    ev=pg.evaluate; xy=lambda s:ev('s=>chessboard.view.screenOf(s)',s); shot=lambda n:pg.screenshot(path=O+n+'.png')
    n0=[0]
    def still():
        a=None
        for _ in range(60):
            k=json.dumps(ev('chessboard.view.view'))
            if k==a: return
            a=k; pg.wait_for_timeout(260)
    def mv(*ms):
        n0[0]=ev('chessboard.chess.history().length')
        for m in ms:
            still(); pg.mouse.click(*xy(m[:2])); pg.mouse.click(*xy(m[2:])); pg.wait_for_timeout(250)
            if ev('chessboard.chess.history().length')==n0[0]: print('   MISSED',m,ev('chessboard.chess.history()'),ev('chessboard.view.view'))
            n0[0]=ev('chessboard.chess.history().length')
    def ended(): pg.wait_for_timeout(1300)
    pg.click('#do-new'); pg.fill('#name-w','Tom "N"'); pg.fill('#name-b','רותם'); pg.click('[id="time-3+2"]'); pg.click('#start'); pg.wait_for_timeout(400)
    shot('n_start')
    mv('e2e4','e7e5','d1h5','b8c6','f1c4','g8f6','h5f7'); ended(); print('1',ev('chessboard.store.game.over')); shot('n_end')
    pg.click('#rematch'); pg.wait_for_timeout(300); mv('f2f3','e7e5','g2g4','d8h4'); ended(); print('2',ev('chessboard.store.game.over'),pg.inner_text('#end-tally'))
    pg.click('#end-replay'); pg.wait_for_timeout(500); print('replay open',ev('chessboard.replay.moves.length'),ev('chessboard.replay.i'))
    for _ in range(3): pg.click('#r-next'); pg.wait_for_timeout(350)
    print('step 3',ev('chessboard.replay.chess.fen()'),pg.inner_text('#player-w .note'),'| pick blocked:',ev('chessboard.chess.history().length')); shot('n_replay')
    pg.click('#r-back'); print('back',ev('chessboard.replay.i')); pg.click('#r-play'); pg.wait_for_timeout(3600); print('auto',ev('chessboard.replay.i'),ev('chessboard.replay.timer')); pg.click('#r-first'); print('first',ev('chessboard.replay.i')); pg.click('#r-close'); pg.wait_for_timeout(300); print('closed',ev('chessboard.replay'),ev('chessboard.chess.history().length'))
    # a replay in the middle of a running game must stop the clock and keep the game
    pg.click('#do-new'); pg.click('#start'); pg.wait_for_timeout(300); mv('d2d4','d7d5'); print('runs',ev('chessboard.clock.side'))
    pg.click('#do-game'); pg.click('#tab-past-choice'); pg.wait_for_timeout(300); shot('n_past'); pg.click('#games button >> nth=1'); pg.wait_for_timeout(400); print('clock in replay',ev('chessboard.clock.side'),'paused',ev('chessboard.store.game.paused'))
    pg.click('#r-last'); pg.wait_for_timeout(300); pg.click('#r-close'); pg.wait_for_timeout(300); print('game kept',ev('chessboard.chess.history()')); pg.click('#do-pause'); mv('c2c4'); print('goes on',ev('chessboard.chess.history()'),ev('chessboard.clock.side'))
    pg.click('#do-game'); pg.click('#tab-people-choice'); pg.wait_for_timeout(200); pg.click('#players summary >> nth=0'); pg.wait_for_timeout(200); shot('n_players'); print(pg.inner_text('#players').replace('\n',' / '))
    # backup: save, delete, load, load again, and a wrong file
    pg.click('#tab-past-choice')
    with pg.expect_download() as d: pg.click('#save-file')
    d.value.save_as(O+'backup.json'); print('file',d.value.suggested_filename,os.path.getsize(O+'backup.json'),'bytes')
    pg.click('#forget'); pg.click('#forget'); print('deleted',ev('chessboard.store.games.length'))
    for f in ('backup.json','backup.json'): pg.set_input_files('#file',O+f); pg.wait_for_timeout(300); print('load:',pg.inner_text('#toast'),ev('chessboard.store.games.length')); shot('n_toast')
    open(O+'bad.json','w').write('{"app":"chessboard","format":1,"games":[{"w":"<img src=x onerror=alert(1)>","b":"x","result":"1-0","at":5,"pgn":"1. e4","time":{"base":60}},{"result":"9"}]}'); pg.set_input_files('#file',O+'bad.json'); pg.wait_for_timeout(300); print('load:',pg.inner_text('#toast'),'img in list:',ev("document.querySelectorAll('#games img').length"))
    open(O+'no.json','w').write('hello'); pg.set_input_files('#file',O+'no.json'); pg.wait_for_timeout(300); print('load:',pg.inner_text('#toast'))
    pg.click('#dlg-game .x'); pg.click('#do-view'); pg.wait_for_timeout(200); shot('n_view'); pg.evaluate("()=>{const e=document.getElementById('volume');e.value=0;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))}"); print('volume',pg.inner_text('#volume-out'))
    pg.reload(); pg.wait_for_function('window.chessboard',timeout=90000); print('after reload',ev('chessboard.chess.history()'),ev('chessboard.store.games.length'),ev('chessboard.store.view.volume'))
    # old settings from version 1
    ev("()=>{const s=JSON.parse(localStorage['chessboard.v1']);s.view={seat:'pass',tilt:68,set:'marble',hints:true,sound:true,awake:true};window.onpagehide=null;sessionStorage.v1=JSON.stringify(s)}")
    c2=b.new_context(viewport={'width':1180,'height':820},color_scheme='dark',reduced_motion='reduce'); c2.add_init_script("localStorage.setItem('chessboard.v1',%s)"%json.dumps(ev('sessionStorage.v1'))); q=c2.new_page(); q.on('pageerror',lambda e:print('E2',e)); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); print('v1 settings ->',q.evaluate('chessboard.store.view')); q.wait_for_timeout(900); q.screenshot(path=O+'n_dark_wood.png')
    q.click('#do-view')
    for k in ('graphite','tournament'): q.click('#set-'+k); q.wait_for_timeout(900); q.screenshot(path=O+f'n_dark_{k}.png')
    b.close()
