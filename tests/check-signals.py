# The signals: when does each tick start, what stops them, and does the bell stand alone?
import sys
from common import *
port=serve(); bad=0
def ok(t,c,x=''):
    global bad; bad+=not c; print('ok  ' if c else 'BAD ',t,x)
HOOK='''(()=>{ window.S=[]; const n=[]; const st=AudioBufferSourceNode.prototype.start, sp=AudioBufferSourceNode.prototype.stop, D=BaseAudioContext.prototype.decodeAudioData, F=window.fetch; const name=new WeakMap(), bufs=new WeakMap();
window.fetch=(u,...a)=>F(u,...a).then(r=>{const g=r.arrayBuffer.bind(r); r.arrayBuffer=()=>g().then(b=>{name.set(b,String(u).split('/').pop().replace('.mp3',''));return b}); return r});
BaseAudioContext.prototype.decodeAudioData=function(b,...a){const k=name.get(b);return D.call(this,b,...a).then(x=>{bufs.set(x,k);return x})};
AudioBufferSourceNode.prototype.start=function(t,...a){ this._e={k:bufs.get(this.buffer),t,now:this.context.currentTime,left:chessboard.clock.side&&chessboard.clock.read(chessboard.clock.side)}; S.push(this._e); return st.call(this,t,...a)};
AudioBufferSourceNode.prototype.stop=function(...a){ this._e.cancelled=true; return sp.apply(this,a)}; })()'''
with sync_playwright() as p:
    b=browser(p); q=b.new_page(viewport={'width':375,'height':620},reduced_motion='reduce'); q.on('pageerror',lambda e:ok('no error',False,e)); q.add_init_script(HOOK); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(2500); J=q.evaluate; W=q.wait_for_timeout
    J("chessboard.store.time.base"); q.click('#ask-set'); J("[...document.querySelectorAll('#times input')].find(i=>i.value==='1+0').click()"); q.click('#start'); q.click('#ask-go'); W(400)
    left=lambda s,ms:J("([s,ms])=>{const c=chessboard.clock;c.left[s]=ms;if(c.side===s)c.since=Date.now()}",[s,ms])
    def mv(a,z):
        for s in (a,z): q.mouse.click(*J('s=>chessboard.view.screenOf(s,.1)',s))
    J('S.length=0'); left('w',12300); W(6000); L=[x for x in J('S')]; kinds=[x['k'] for x in L]; gaps=[round(y['t']-x['t'],3) for x,y in zip(L,L[1:])]
    ok('ticks start at 10 seconds left, tick and tock in turn',kinds[:4]==['tick','tock','tick','tock'],kinds); ok('one second between them',all(abs(g-1)<.03 for g in gaps),gaps); ok('the first one at 10 s',abs(L[0]['left']-1000*(L[0]['t']-L[0]['now'])-10000)<30,round(L[0]['left']-1000*(L[0]['t']-L[0]['now'])))
    J('S.length=0'); mv('e2','e4'); W(2500); L=J('S'); after=[x['k'] for x in L if not x.get('cancelled')]; ok('the move stops the ticks',after[-1:]!=['tick'] and sum(k in('tick','tock') for k in after)<=4 and J('chessboard.clock.side')=='b',after); k=len(J('S')); W(2500); ok('black has much time: silence',len(J('S'))==k)
    # order a tick, and stop the clock before it sounds
    left('b',5100); J('S.length=0'); q.wait_for_function('S.length>0',timeout=5000); J("()=>{}"); r=J("()=>new Promise(d=>{S.length=0;const c=chessboard.clock;c.left.b=4180;c.since=Date.now();const i=setInterval(()=>{if(S.length){clearInterval(i);document.getElementById('do-pause').click();d(S.map(x=>[x.k,Math.round(1000*(x.t-x.now)),!!x.cancelled]))}},1)})"); ok('a tick that is ordered is taken back by a pause',r[-1][2] is True,r); J('S.length=0'); W(1500); ok('silence in a pause',len(J('S'))==0)
    q.click('#do-pause'); W(300); left('b',2400); J('S.length=0'); W(6000); L=J('S'); ok('the end by time: tick, tick, bell, and no notes after it',[x['k'] for x in L]==['tick','tock','bell'],[(x['k'],round(x['t'],2)) for x in L]); ok('result',J("document.getElementById('dlg-end').open"),J("document.getElementById('end-why').textContent"))
    J("document.getElementById('rematch').click()"); W(900); q.click('#ask-go'); J('S.length=0')
    for a,z in (('f2','f3'),('e7','e5'),('g2','g4'),('d8','h4')): mv(a,z); W(900)
    W(2500); L=[x['k'] for x in J('S')]; ok('mate: four moves in wood, then the two notes',L[-1]=='notes' and len(L)==5 and all(k.startswith('light') for k in L[:4]),L)
    J("chessboard.store.view.volume=0"); print('BAD:',bad); b.close()
