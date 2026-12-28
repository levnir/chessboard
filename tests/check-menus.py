import os; os.environ["AUTO"] = "1"      # press Start for this check
# The View menu: resize with the grip, scroll the content, and see the whole board above it.
import sys
from common import *
port=serve(); O='out/'
with sync_playwright() as p:
    b=browser(p)
    for name,w,h in (('phone',375,620),('pad',820,1100),('padl',1180,800),('phl',750,320)):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=1); q=c.new_page(); q.on('pageerror',lambda e:print('E',name,e)); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000)
        cdp=c.new_cdp_session(q); ev=q.evaluate; up=w<h
        def calm(): q.wait_for_timeout(200); q.wait_for_function("()=>[...document.querySelectorAll('dialog[open]')].every(d=>!d.getAnimations().length)&&!window.chessboard.view.busy?.()",timeout=20000); q.wait_for_timeout(300)
        def swipe(x,y,dy,steps=10,wait=20,rest=250):
            calm()
            import time; T=time.time()
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','timestamp':T,'touchPoints':[{'x':x,'y':y}]})
            for k in range(1,steps+1): cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','timestamp':T+k*wait/1000,'touchPoints':[{'x':x,'y':y+dy*k/steps}]})
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','timestamp':T+(steps*wait+rest+4)/1000,'touchPoints':[]}); q.wait_for_timeout(1500); calm()
        box=lambda s:ev('s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.top,r.height]}',s)
        H=lambda:round(box('#dlg-view')[3]); isopen=lambda:ev("document.getElementById('dlg-view').open")
        # the four corners of the board, on the screen: is the whole board in the part that the menu leaves free?
        seen=lambda:ev('''()=>{const v=chessboard.view,m=document.getElementById('dlg-view').getBoundingClientRect(),up=innerWidth<=innerHeight,P=['a1','h1','a8','h8'].map(s=>v.screenOf(s)); const e=(P[1][0]-P[0][0])/7*.8;
          return P.every(([x,y])=>x>e*.6&&y>e*.6&&(up?y<m.top-e*.6&&x<innerWidth-e*.6:x<m.left-e*.6&&y<innerHeight-e*.6))+' square '+Math.round(e/.8)}''')
        def check(t,ok,more=''): print('ok  ' if ok else 'FAULT',name,t,more)
        q.tap('#do-view'); calm(); s=seen(); check('whole board visible beside the open menu',s.startswith('true'),s); q.screenshot(path=O+f'me_{name}_1.png')
        grip=ev("getComputedStyle(document.querySelector('#dlg-view header'),'::before').height"); check('grip visible',grip=='5px')
        if up:
            h0=H(); calm(); x,y,_,_=box('#h-view'); swipe(x,y,-160); h1=H(); check('grip up makes it taller',h1>h0+100,f'{h0}->{h1}'); q.screenshot(path=O+f'me_{name}_2.png')
            s0=ev("document.getElementById('dlg-view').scrollTop"); swipe(w/2,h-40,-120,rest=50); s1=ev("document.getElementById('dlg-view').scrollTop"); check('content scrolls and the height stays',H()==h1 and s1>s0,f'scroll {s0:.0f}->{s1:.0f}'); check('title stays at the top',abs(box('#h-view')[2]-box('#dlg-view')[2])<40)
            ev("document.getElementById('dlg-view').scrollTop=0"); calm(); x,y,_,_=box('#h-view'); swipe(x,y,h1-215); h2=H(); check('grip down makes it lower and it stays open',isopen() and 140<h2<h1-80,f'{h1}->{h2}'); s=seen(); check('whole board visible beside the low menu',s.startswith('true'),s); q.screenshot(path=O+f'me_{name}_3.png')
            q.tap('#set-tournament'); q.wait_for_timeout(700); check('a choice works in the low menu',ev('chessboard.store.view.set')=='tournament'); q.screenshot(path=O+f'me_{name}_4.png')
            x,y,_,_=box('#dlg-view .x'); q.tap('#dlg-view .x'); q.wait_for_timeout(3000); check('X closes, the clocks return',not isopen() and ev("getComputedStyle(document.querySelector('#player-w')).opacity")=='1',str(isopen())+ev("getComputedStyle(document.querySelector('#player-w')).opacity+document.body.className")); q.tap('#do-view'); calm(); check('the menu remembers its height',abs(H()-h2)<3,f'{H()}')
            calm(); x,y,_,_=box('#h-view'); swipe(x,y,-60,steps=3,wait=6,rest=0); check('a flick up opens it fully',H()>h2+150,f'{H()}'); q.wait_for_timeout(300)
            calm(); x,y,_,_=box('#h-view'); swipe(x,y,90,steps=3,wait=6,rest=0); check('a flick down closes it',not isopen()); q.tap('#do-view'); calm()
            calm(); x,y,t,_=box('#h-view'); swipe(x,y,h-y-10,steps=14); check('a pull to the lower edge closes it',not isopen())
        else:
            calm(); x,y,_,_=box('#h-view'); swipe(x,y,200); check('a pull down closes the side menu',not isopen())
        for btn,d in (('#do-new','dlg-new'),('#do-game','dlg-game')):
            q.tap(btn); calm(); check(d+' shows the grip',ev("d=>getComputedStyle(document.querySelector('#'+d+' header'),'::before').width",d)=='48px'); 
            if btn=='#do-new': q.screenshot(path=O+f'me_{name}_n.png')
            x,y,_,_=box(f'#{d} h2'); swipe(x,y,170); check(d+' closes with a pull',not ev('d=>document.getElementById(d).open',d))
        c.close()
    b.close()
