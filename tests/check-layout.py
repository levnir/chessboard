import sys,json; pass
from common import *
port=serve(); O='out/'
with sync_playwright() as p:
    b=browser(p)
    for i,(w,h) in enumerate(((750,285),(812,330),(667,375),(1024,700),(1180,820),(360,560),(430,860),(768,960))):
        c=b.new_context(viewport={'width':w,'height':h},reduced_motion='reduce',color_scheme='dark'); q=c.new_page(); q.on('pageerror',lambda e:print('E',e))
        q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(900)
        # Is each part inside the window, and does no part cover another?
        print(w,h,q.evaluate('''()=>{const R=['#player-w','#player-b','nav:not(#replay)','#slot'].map(s=>[s,document.querySelector(s).getBoundingClientRect()]); const out=R.filter(([,r])=>r.left<-9||r.top<-1||r.right>innerWidth+9||r.bottom>innerHeight+1).map(x=>x[0]+' outside');
          for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const a=R[i][1],b=R[j][1]; if(a.left<b.right-2&&b.left<a.right-2&&a.top<b.bottom-2&&b.top<a.bottom-2) out.push(R[i][0]+' covers '+R[j][0]);}
          for(const t of document.querySelectorAll('.time,.name')){const p=t.closest('.player').getBoundingClientRect(),r=t.getBoundingClientRect(); if(r.right>p.right+1||r.bottom>p.bottom+1||r.top<p.top-1) out.push(t.className+' leaves its panel');}
          return (out.length?out.join(', '):'fits')+' | square '+Math.round(chessboard.view.screenOf('b4')[0]-chessboard.view.screenOf('a4')[0])}'''))
        if i<3: q.screenshot(path=O+f'land{i}.png')
        c.close()
    b.close()
