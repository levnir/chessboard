# Do the two buttons stay in the empty middle of the board, on each screen size?
import sys
from common import *
port=serve()
with sync_playwright() as p:
    b=browser(p); q=b.new_page(reduced_motion='reduce')
    for w,h in ((750,285),(812,330),(1180,820)):
        q.set_viewport_size({'width':w,'height':h}); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(900)
        r=q.evaluate("(()=>{const f=i=>{const r=document.getElementById(i).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)};return [f('ask-go'),f('ask-set'),chessboard.view.screenOf('d7',0),chessboard.view.screenOf('d2',.75),chessboard.view.screenOf('a4',0),chessboard.view.screenOf('h4',0)]})()")
        print(w,h,'free above',round(r[0][1]-r[2][1]),'free below',round(r[3][1]-r[1][3]),'width share %.2f'%((r[0][2]-r[0][0])/(r[5][0]-r[4][0])),'small button',r[1][3]-r[1][1],'px high')
    b.close()
