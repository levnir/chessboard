# Record without gaps what reaches the speaker (in the audio thread), and note each touch on the same time line.
import sys,math; pass
from common import *
port=serve()
HOOK='''(()=>{ const cn=AudioNode.prototype.connect, C=window.AudioContext; window.P=[]; window.T=[]; let wk=null; const early=[];
const code=`registerProcessor('rec',class extends AudioWorkletProcessor{constructor(){super();this.m=0;this.e=0;this.n=0;this.t=currentTime}process(i){const c=i[0][0];for(let k=0;k<128;k++){const x=c?c[k]:0;this.m=Math.max(this.m,Math.abs(x));this.e+=x*x}this.n+=128;if(this.n>=4410){this.port.postMessage([this.t,this.m,Math.sqrt(this.e/this.n)]);this.m=this.e=this.n=0;this.t=currentTime}return true}})`;
window.AudioContext=function(){ const c=new C(); window.ctx=c; c.audioWorklet.addModule(URL.createObjectURL(new Blob([code],{type:'text/javascript'}))).then(()=>{ wk=new AudioWorkletNode(c,'rec'); wk.port.onmessage=e=>P.push(e.data); cn.call(wk,c.destination); early.forEach(n=>cn.call(n,wk)); window.recording=true }); return c }; AudioContext.prototype=C.prototype;
AudioNode.prototype.connect=function(n){ if(n instanceof AudioDestinationNode){ wk?cn.call(this,wk):early.push(this) } return cn.apply(this,arguments)};
for(const t of ['pointerdown','pointerup']) addEventListener(t,()=>window.ctx&&T.push([t,ctx.currentTime]),true); })()'''
db=lambda x:'exactly 0' if x==0 else '%.0f dB'%(20*math.log10(x))
with sync_playwright() as p:
    b=browser(p); q=b.new_page(viewport={'width':375,'height':620},reduced_motion='reduce'); q.on('pageerror',lambda e:print('E',e)); q.add_init_script(HOOK); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(2500)
    at=lambda s,h=.1:q.evaluate('([s,h])=>chessboard.view.screenOf(s,h)',[s,h])
    q.click('#ask-go'); q.wait_for_function('window.recording'); q.wait_for_timeout(5000); q.evaluate('T.length=0')
    q.mouse.click(*at('e5')); q.wait_for_timeout(5000)
    q.mouse.move(*at('e2')); q.mouse.down(); q.mouse.move(*at('e3'),steps=3); q.wait_for_timeout(2000); q.mouse.move(*at('e4',0),steps=3); q.mouse.up(); q.wait_for_timeout(6000)
    P,T=q.evaluate('P'),q.evaluate('T'); d1,u1,d2,u2=[x[1] for x in T]; end=P[-1][0]
    def part(t,a,z):
        r=[x for x in P if a<=x[0]<z]; print('  ',t.ljust(42),'%.1f s recorded'%(len(r)*.1),'| highest',db(max(x[1] for x in r)).ljust(10),'| level',db(max(x[2] for x in r)))
    part('tap on an empty square, until the grip',d1,d2-.15); part('piece in the hand, before it is placed',d2,u2-.15); part('the move (first 0.6 s)',u2-.1,u2+.6); part('after the move',u2+.7,end); print('   moves',q.evaluate('chessboard.chess.history()')); b.close()
