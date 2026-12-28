import os; os.environ["AUTO"] = "1"      # press Start for this check
# Tap every movable piece at its foot, middle and head, in every seat position, at phone size. Does the page select that piece?
import sys,json; pass
from common import *
port=serve()
with sync_playwright() as p:
    b=browser(p); c=b.new_context(viewport={'width':375,'height':620},reduced_motion='reduce'); q=c.new_page(); q.on('pageerror',lambda e:print('E',e))
    q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000)
    for tilt in (68,55,90):
        for fen in ('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','r1b1kb1r/ppp2ppp/2n1b3/3q4/3pN3/5N2/PPP2PPP/R1BQ1RK1 b kq - 0 9'):
            r=q.evaluate('''async([tilt,fen])=>{
              const {chess,view,store}=chessboard; chess.load(fen); store.view.tilt=tilt; const m=new Map(); for(const x of chess.board().flat()) if(x) m.set(x.square,x.color+x.type);
              view.show(m,{animate:false}); view.look({tilt:chess.turn()==='b'?180-tilt:tilt,yaw:0},false); await new Promise(r=>setTimeout(r,700));
              const H={p:.9,r:1.06,n:1.4,b:1.6,q:1.71,k:2.04}, cv=document.getElementById('board'); let ok=0, bad=[];
              for(const x of chess.board().flat()) if(x&&x.color===chess.turn()&&chess.moves({square:x.square}).length) for(const [n,f] of [['foot',0],['middle',.5],['head',.95]]){
                const [px,py]=view.screenOf(x.square,H[x.type]*f);
                const picked=chessboard.pickAt(px,py); picked===x.square?ok++:bad.push(x.type+x.square+' '+n+'->'+picked);
              }
              return [ok,bad]}''',[tilt,fen]); print('angle',tilt,fen.split()[1],'right',r[0],'wrong',r[1])
    b.close()
