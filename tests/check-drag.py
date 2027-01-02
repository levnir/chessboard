# During a drag, does the app draw only a part of the screen, and is the picture still right? And does a double tap select nothing?
# The magnifying glass of an iPhone does not exist in Chrome. So this checks only what stops it: the app handles the touch itself.
import json
from common import *
port=serve(); bad=0
def ok(t,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',t,x)
# Compares the picture on the screen with a complete one, without the corner of SPOT. A few values may differ: one pixel on the edge of
# a square flickers between two colours, also between two complete pictures. Returns how many colour values differ, and the largest difference.
SAME="""async()=>{const c=document.getElementById('board'),n=document.createElement('canvas');n.width=c.width;n.height=c.height;const g=n.getContext('2d',{willReadFrequently:true}),f=()=>{g.clearRect(0,0,n.width,n.height);g.drawImage(c,0,0);return g.getImageData(0,0,n.width,n.height).data};
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const a=f();chessboard.view.renderNow();const b=f();let d=0,m=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i]&&!(i/4%n.width<10&&i/4/n.width>=n.height-10)){d++;m=Math.max(m,Math.abs(a[i]-b[i]))}return [d,m]}"""
# The press marks the piece and draws everything once. Wait until this picture is done, on a slow machine too.
DRAWN="()=>new Promise(r=>{let n=3;const f=()=>n--?requestAnimationFrame(f):r();f()})"
# Paints the lower left corner. The spot stays there only if the next pictures do not draw the whole screen.
SPOT="()=>{const g=document.getElementById('board').getContext('webgl2');g.enable(g.SCISSOR_TEST);g.scissor(0,0,8,8);g.clearColor(1,0,1,1);g.clear(g.COLOR_BUFFER_BIT);g.disable(g.SCISSOR_TEST);g.clearColor(0,0,0,0)}"
SEEN="()=>{const c=document.getElementById('board'),n=document.createElement('canvas');n.width=n.height=4;const g=n.getContext('2d');g.drawImage(c,2,c.height-6,4,4,0,0,4,4);const p=g.getImageData(1,1,1,1).data;return p[0]>250&&p[1]<5&&p[2]>250}"
GAME=(('b1',('a3','a1','h1','h8','a8','d5','c3')),('e7',('e6','h5','a5','e5')),('d2',('d7','d4')),('e5',('h8','a1','d4')),('d1',('d8','h4','d4')))   # the last two are captures
with sync_playwright() as p:
    b=browser(p)
    for name,w,h,view in (('tablet',768,928,{}),('phone',390,660,{}),('from above',768,928,{'tilt':90}),('low, graphite',768,928,{'tilt':35,'set':'graphite'}),('face to face',768,928,{'seat':'face'}),('pass the device',1180,745,{'seat':'pass'})):
        c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1 if view else 2); q=c.new_page(); q.on('pageerror',lambda e:ok('no error',False,e))
        q.add_init_script("if(!localStorage['chessboard.v1'])localStorage['chessboard.v1']="+json.dumps(json.dumps({'view':view})))
        q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(1000); q.click('#ask-go'); q.wait_for_timeout(400)
        at=lambda s,u:q.evaluate('([s,u])=>chessboard.view.screenOf(s,u)',[s,u]); worst=[0,0]; drags=parts=0
        for f,way in GAME:
            x0,y0=at(f,.2); q.mouse.move(x0,y0); q.mouse.down(); x,y=at(way[0],0); q.mouse.move(x0+(x-x0)/9,y0+(y-y0)/9); q.evaluate(DRAWN); q.evaluate(SPOT)
            for s in way:
                x,y=at(s,0)
                for i in range(1,10): q.mouse.move(x0+(x-x0)*i/9,y0+(y-y0)*i/9); q.wait_for_timeout(17)      # many small pictures, so a forgotten place stays visible
                x0,y0=x,y
            drags+=1; parts+=q.evaluate(SEEN); r=q.evaluate(SAME); q.mouse.up(); q.wait_for_timeout(1100 if 'seat' in view else 600);   # the board turns to the other player until 0.8 s
            worst=[max(v) for v in zip(worst,r,q.evaluate(SAME))]
        ok(f'{name}: the picture is right in {drags} drags and after them',worst[0]<60,f'at most {worst[0]} values differ, by {worst[1]} of 255'); ok(f'{name}: only a part was drawn',parts==drags,f'{parts} of {drags}'); ok(f'{name}: all moves were made',q.evaluate('chessboard.chess.history().length')==5,q.evaluate("chessboard.chess.history().join(' ')"))
        c.close()
    q=b.new_page(viewport={'width':768,'height':928}); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(800); q.click('#ask-go'); q.wait_for_timeout(300)
    sel=lambda:q.evaluate('String(getSelection())'); x,y=q.evaluate("(()=>{const r=document.querySelector('#player-w .time i').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    q.mouse.dblclick(x,y); d=sel(); q.mouse.click(x,y,click_count=3); ok("a double and a triple click on the clock select nothing",d+sel()=='',repr(d+sel())); q.keyboard.press('Control+a'); ok('"select all" selects nothing',sel()=='',repr(sel()[:60]))
    q.mouse.move(*q.evaluate("(()=>{const r=document.getElementById('do-view').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")); q.wait_for_timeout(100); ok('a mouse makes the button under it grey',q.evaluate("getComputedStyle(document.getElementById('do-view')).backgroundColor")!='rgba(0, 0, 0, 0)')
    left=[]
    for button in ('do-new','do-game','do-view'):
        q.evaluate("i=>document.getElementById(i).click()",button); q.wait_for_timeout(400); left+=q.evaluate("[...document.querySelectorAll('body, body *')].filter(e=>e.tagName!=='INPUT'&&getComputedStyle(e).userSelect!=='none').map(e=>e.id||e.tagName)")
        if button=='do-new': q.fill('#name-w','Test name'); q.dblclick('#name-w'); ok('a name can be typed and selected',q.evaluate("(()=>{const e=document.getElementById('name-w');return e.value.slice(e.selectionStart,e.selectionEnd)})()") in ('Test ','Test','name'))
        q.evaluate("document.querySelector('dialog[open]').close()"); q.wait_for_timeout(200)
    ok('no text can be selected, also in the three menus',not left,' '.join(left[:12]))
    c=b.new_context(viewport={'width':390,'height':660},has_touch=True,is_mobile=True); q=c.new_page(); q.on('pageerror',lambda e:ok('no error',False,e)); loads=[]; q.on('load',lambda:loads.append(1))
    def ready(): q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(1000)
    q.goto(f'http://127.0.0.1:{port}/index.html'); ready(); t=c.new_cdp_session(q); W=q.wait_for_timeout
    q.evaluate("window.T=[];addEventListener('touchstart',e=>T.push(e.defaultPrevented))")     # runs after the listeners of the app
    mid=lambda s:q.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}",s); sq=lambda s,u=.2:q.evaluate('([s,u])=>chessboard.view.screenOf(s,u)',[s,u])
    def finger(k,*a): t.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':a[0],'y':a[1]}] if a else []})
    def tap(x,y): finger('touchStart',x,y); W(40); finger('touchEnd'); W(250)
    def drag(x,y,X,Y):
        finger('touchStart',x,y)
        for i in range(1,9): finger('touchMove',x+(X-x)*i/8,y+(Y-y)*i/8); W(20)
        finger('touchEnd'); W(600)
    def own(x,y): q.evaluate('T.length=0'); tap(x,y); return q.evaluate('T.join()')
    tap(*mid('#ask-go')); ok('Start works by touch',q.evaluate('chessboard.store.game.begun'))
    ok('the app handles the touch: board, beside the board, both clocks',[own(*p) for p in (sq('d5'),(195,112),mid('#player-w .time'),mid('#player-b .time'))]==['true']*4)
    n=lambda:q.evaluate("chessboard.chess.history().join(' ')"); tap(*sq('e2')); tap(*sq('e4',0)); W(400); ok('a move by two taps',n()=='e4',n()); drag(*sq('e7'),*sq('e5',0)); ok('a move by a drag',n()=='e4 e5',n())
    ok('a button gets the tap of the browser',own(*mid('#do-undo'))=='false' and n()=='e4',n()); ok('the name opens the menu',own(*mid('#player-w .who'))=='false' and q.evaluate("document.getElementById('dlg-new').open")); q.evaluate("document.getElementById('dlg-new').close()"); W(300)
    grey=lambda:q.evaluate("[...document.querySelectorAll('nav:not(#replay) button')].filter(b=>getComputedStyle(b).backgroundColor!=='rgba(0, 0, 0, 0)').map(b=>b.id).join()")
    # A mouse for this line: with an artificial touch, Chrome sets "pressed" only after the end of the touch.
    q.mouse.move(*mid('#do-pause')); W(80); h=grey(); q.mouse.down(); W(80); g=h+'>'+grey(); q.mouse.up(); W(250); ok('on a touch screen, Pause is grey only while it is pressed, then it is the lit Continue',g=='>do-pause' and grey()=='do-pause' and q.evaluate('chessboard.store.game.paused'),g)
    tap(*mid('#do-pause')); g=[grey()]; finger('touchStart',*mid('#player-w .time')); W(1200); g+=[grey()]; finger('touchEnd'); W(250); g+=[grey()]; ok('no button stays grey: after Continue, in and after a long press on the clock',g==['']*3 and q.evaluate("chessboard.clock.side")=='b',g)
    k=len(loads); x,y=mid('#player-b .time'); drag(x,y,x,y+60); ok('a short pull does nothing',len(loads)==k); 
    # Slowly, and from a digit: the clock of the upper player runs, so the digit is replaced under the finger.
    ok('the upper clock runs',q.evaluate('chessboard.clock.side')=='b'); q.evaluate('window.old=1'); x,y=mid('#player-b .time i'); finger('touchStart',x,y)
    for i in range(1,11): finger('touchMove',x,y+19*i); W(130)
    finger('touchEnd')
    try: q.wait_for_function('!window.old',timeout=30000)
    except Exception: pass
    ready(); ok('a long pull loads the app again, the game is still there',len(loads)==k+1 and n()=='e4',n())
    print('BAD:',bad); b.close()
