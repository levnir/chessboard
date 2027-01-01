# During a drag, does the app draw only a part of the screen, and is the picture still right? And does a double tap select nothing?
import json
from common import *
port=serve(); bad=0
def ok(t,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',t,x)
# Compares the picture on the screen with a complete one, without the corner of SPOT. Returns how many colour values differ, and the largest difference.
SAME="""async()=>{const c=document.getElementById('board'),n=document.createElement('canvas');n.width=c.width;n.height=c.height;const g=n.getContext('2d',{willReadFrequently:true}),f=()=>{g.clearRect(0,0,n.width,n.height);g.drawImage(c,0,0);return g.getImageData(0,0,n.width,n.height).data};
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const a=f();chessboard.view.renderNow();const b=f();let d=0,m=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i]&&!(i/4%n.width<10&&i/4/n.width>=n.height-10)){d++;m=Math.max(m,Math.abs(a[i]-b[i]))}return [d,m]}"""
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
            x0,y0=at(f,.2); q.mouse.move(x0,y0); q.mouse.down(); x,y=at(way[0],0); q.mouse.move(x0+(x-x0)/9,y0+(y-y0)/9); q.wait_for_timeout(80); q.evaluate(SPOT)
            for s in way:
                x,y=at(s,0)
                for i in range(1,10): q.mouse.move(x0+(x-x0)*i/9,y0+(y-y0)*i/9); q.wait_for_timeout(17)      # many small pictures, so a forgotten place stays visible
                x0,y0=x,y
            drags+=1; parts+=q.evaluate(SEEN); r=q.evaluate(SAME); q.mouse.up(); q.wait_for_timeout(1100 if 'seat' in view else 600);   # the board turns to the other player until 0.8 s
            worst=[max(v) for v in zip(worst,r,q.evaluate(SAME))]
        ok(f'{name}: the picture is right in {drags} drags and after them',worst[0]<60 and worst[1]<3,f'at most {worst[0]} values differ, by {worst[1]} of 255'); ok(f'{name}: only a part was drawn',parts==drags,f'{parts} of {drags}'); ok(f'{name}: all moves were made',q.evaluate('chessboard.chess.history().length')==5,q.evaluate("chessboard.chess.history().join(' ')"))
        c.close()
    q=b.new_page(viewport={'width':768,'height':928}); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(800); q.click('#ask-go'); q.wait_for_timeout(300)
    sel=lambda:q.evaluate('String(getSelection())'); x,y=q.evaluate("(()=>{const r=document.querySelector('#player-w .time i').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    q.mouse.dblclick(x,y); d=sel(); q.mouse.click(x,y,click_count=3); ok("a double and a triple click on the clock select nothing",d+sel()=='',repr(d+sel())); q.keyboard.press('Control+a'); ok('"select all" selects nothing',sel()=='',repr(sel()[:60]))
    left=[]
    for button in ('do-new','do-game','do-view'):
        q.evaluate("i=>document.getElementById(i).click()",button); q.wait_for_timeout(400); left+=q.evaluate("[...document.querySelectorAll('body, body *')].filter(e=>e.tagName!=='INPUT'&&getComputedStyle(e).userSelect!=='none').map(e=>e.id||e.tagName)")
        if button=='do-new': q.fill('#name-w','Test name'); q.dblclick('#name-w'); ok('a name can be typed and selected',q.evaluate("(()=>{const e=document.getElementById('name-w');return e.value.slice(e.selectionStart,e.selectionEnd)})()") in ('Test ','Test','name'))
        q.evaluate("document.querySelector('dialog[open]').close()"); q.wait_for_timeout(200)
    ok('no text can be selected, also in the three menus',not left,' '.join(left[:12])); print('BAD:',bad); b.close()
