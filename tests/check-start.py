# Every way into a game: Start, Continue, new game, rematch, reload, other app. And the sound under the rule of iOS.
import sys
from common import *
from ios_rule import LOG, IOS
port=serve(); bad=0
def ok(t,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',t,x)
with sync_playwright() as p:
    b=browser(p)
    c=b.new_context(viewport={'width':375,'height':620},has_touch=True,reduced_motion='reduce'); q=c.new_page(); q.on('pageerror',lambda e:ok('no error',False,e)); q.add_init_script('window.IOS=1;'+LOG+IOS)
    U=f'http://127.0.0.1:{port}/index.html'
    def load(): q.goto(U); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(1800)
    load(); t=c.new_cdp_session(q); J=q.evaluate; W=q.wait_for_timeout
    def touch(k,*a): t.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':a[0],'y':a[1]}] if a else []})
    def tap(sel): x,y=J("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}",sel); touch('touchStart',x,y); W(50); touch('touchEnd'); W(350)
    def drag(f,z):
        a=J('s=>chessboard.view.screenOf(s,.2)',f); z=J('s=>chessboard.view.screenOf(s)',z); touch('touchStart',*a)
        for k in range(1,6): touch('touchMove',a[0]+(z[0]-a[0])*k/5,a[1]+(z[1]-a[1])*k/5); W(25)
        touch('touchEnd'); W(1100)
    n=lambda:J('chessboard.chess.history().length'); side=lambda:J('chessboard.clock.side'); s=lambda:J('S.length')
    ms=lambda x:J('s=>chessboard.clock.read(s)',x)
    # Start lies on the board. Continue is the lit button in the row, and nothing lies on the board then.
    label=lambda:J("(()=>{const a=document.getElementById('ask'),p=document.getElementById('do-pause');return !a.hidden?document.getElementById('ask-go').textContent:p.classList.contains('go')&&!p.disabled?p.textContent.trim():null})()")
    free=lambda:J("(()=>{for(const f of 'abcdefgh')for(let r=1;r<9;r++){const [x,y]=chessboard.view.screenOf(f+r,0);if(document.elementFromPoint(x,y)?.id!=='board')return false}return true})()")
    # The places of the five buttons, and the room beside the word of the Pause button.
    row=lambda:J("[...document.querySelectorAll('nav:not(#replay) button')].map(b=>{const r=b.getBoundingClientRect();return [r.left,r.width].map(Math.round)}).join(' ')")
    room=lambda:J("(()=>{const p=document.getElementById('do-pause'),q=document.createRange();q.selectNodeContents(p.querySelector('span'));return Math.round((p.getBoundingClientRect().width-q.getBoundingClientRect().width)/2)})()")
    ok('opening: Start, no clock runs',label()=='Start' and side() is None and not free())
    drag('a2','a4'); ok('no move before the start',n()==0 and side() is None)
    ok('no panel is lit before the start',J("document.querySelectorAll('.player.turn').length")==0)
    tap('#ask-set'); ok('Players and clock opens the menu, button says Done',J("document.getElementById('dlg-new').open") and J("document.getElementById('start').textContent")=='Done')
    J("[...document.querySelectorAll('#times input')].find(i=>i.value==='3+2').click()"); W(200); tap('#start'); ok('Done closes it, the clock shows the choice, still Start',label()=='Start' and ms('w')==180000,J("document.querySelector('#player-w .time').textContent"))
    k=s(); tap('#ask-go'); W(300); ok('Start: button gone, white clock runs, no old sound',label() is None and side()=='w' and s()==k)
    W(1200); a=ms('w'); drag('e2','e4'); ok('first move by drag: sound',n()==1 and s()==k+1,f'{s()-k} sound'); ok('white got the 2 seconds, black runs',side()=='b' and J("chessboard.clock.left.w-chessboard.store.game.left.w>=0 && chessboard.store.game.time.inc")==2 and J("(()=>{const b=chessboard.store.game.times[0].w;return chessboard.clock.left.w-b})()") in range(1990,2011),J("chessboard.clock.left.w-chessboard.store.game.times[0].w"))
    drag('e7','e5'); drag('g1','f3'); ok('each drag one sound',s()==k+3 and n()==3)
    a=row(); tap('#do-pause'); ok('Pause shows Continue, all 64 squares are free',label()=='Continue' and side() is None and free()); ok('the row of buttons stays in place, the word has room',row()==a and room()>=12,f'{room()} px')
    drag('b8','c6'); ok('no move in a pause',n()==3); tap('#do-pause'); ok('Continue: black runs',label() is None and side()=='b')
    for _ in range(3): tap('#do-undo')
    ok('back to the first position: white runs',n()==0 and side()=='w' and label() is None)
    drag('e2','e4'); drag('e7','e5')
    # another app
    J("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"); W(200); ok('another app: the clock stops',side() is None and label()=='Continue'); J("()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"); W(200); ok('back: Continue, the board is free',label()=='Continue' and free())
    a=ms('w'); load(); ok('reload: Continue, the board is free, the time stands, the moves are there',label()=='Continue' and free() and side() is None and n()==2 and abs(ms('w')-a)<50)
    k=s(); tap('#do-pause'); drag('g1','f3'); ok('after the reload the first drag has a sound',n()==3 and s()==k+1)
    tap('#do-pause'); tap('#do-new'); ok('New game asks first',J("document.getElementById('start').textContent")=='End this game and set up a new one'); tap('#start'); W(700); ok('new game: Start',label()=='Start' and n()==0)
    tap('#do-view'); W(900); ok('View open: no button over the board',J("document.getElementById('ask').checkVisibility({opacityProperty:true,visibilityProperty:true})")==False); J("document.querySelector('#dlg-view .x').click()"); W(700); ok('View closed: it is back',J("document.getElementById('ask').checkVisibility({opacityProperty:true,visibilityProperty:true})"))
    # no clock
    tap('#ask-set'); J("document.querySelector('#times input[value=none]').click()"); W(200); tap('#start'); ok('no clock: Start too',label()=='Start'); tap('#ask-go'); drag('f2','f3'); ok('no clock: game runs',n()==1 and side() is None and label() is None)
    load(); ok('no clock, reload: Continue, the board is free',label()=='Continue' and n()==1 and free()); k=s(); tap('#do-pause'); ok('no clock: no Pause while the game runs',label() is None and J("document.getElementById('do-pause').disabled")); drag('e7','e5'); ok('and the drag has a sound',s()==k+1)
    J("ctx.suspend()"); W(300); J("document.dispatchEvent(new Event('visibilitychange'))"); W(200); ok('no clock, sound lost in another app: Continue',label()=='Continue'); tap('#do-pause'); W(300); k=s(); drag('g2','g4'); ok('the sound is back',s()==k+1)
    drag('d8','h4'); W(1500); ok('mate',J("document.getElementById('dlg-end').open")); tap('#rematch'); W(900); ok('rematch: Start',label()=='Start' and n()==0); tap('#ask-go')
    for f,z in (('f2','f3'),('e7','e5'),('g2','g4'),('d8','h4')): drag(f,z)
    W(1200); load(); ok('reload after a mate: the next game is ready, two games in the history',label()=='Start' and n()==0 and J('chessboard.store.games.length')==2)
    # time out before the first move
    tap('#ask-set'); J("[...document.querySelectorAll('#times input')].find(i=>i.value==='1+0').click()"); W(100); tap('#start'); print('   before',label(),side(),ms('w')); tap('#ask-go'); print('   after',label(),side(),ms('w'),J("document.querySelector('dialog[open]')?.id")); J("chessboard.clock.left.w=700"); W(2800); print('   then',label(),side(),ms('w'),J('chessboard.store.games.length'),J('chessboard.store.game.over')); ok('time out before the first move',J('chessboard.store.games[0].result')=='0-1' and J("document.getElementById('dlg-end').open"),J('chessboard.store.games[0].reason')); tap('#end-replay'); W(600); ok('replay of a game without moves does not fail',J('chessboard.replay?.moves.length')==0 and label() is None); J("document.getElementById('r-close').click()"); W(300)
    # a store of version 9
    J("()=>{const s=JSON.parse(localStorage['chessboard.v1']);s.game={moves:[{from:'e2',to:'e4'}],times:[{w:600000,b:600000}],left:{w:600000,b:500000},time:{base:600,inc:0},paused:false,over:null};window.name=JSON.stringify(s);}"); keep=J('window.name'); q.add_init_script("if(window.name&&!sessionStorage.x){sessionStorage.x=1;localStorage['chessboard.v1']=window.name}"); load(); ok('a game saved by version 9 goes on',label()=='Continue' and n()==1 and ms('b')==500000)
    print('BAD:',bad); b.close()
