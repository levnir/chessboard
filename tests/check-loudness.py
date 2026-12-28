import os; os.environ["AUTO"] = "1"      # press Start for this check
import sys
from common import *
from loud import loud
import numpy as np
port=serve()
HOOK='''(()=>{ const C=window.AudioContext; window.starts=[]; const st=AudioBufferSourceNode.prototype.start, cn=AudioNode.prototype.connect, g=new WeakMap();
AudioNode.prototype.connect=function(n){ if(this instanceof AudioBufferSourceNode) g.set(this,n); return cn.apply(this,arguments)};
AudioBufferSourceNode.prototype.start=function(t,o){ const b=this.buffer; if(b && b.length<44100*2 && !this.loop) starts.push({d:[...b.getChannelData(0)],g:g.get(this).gain.value,state:this.context.state,late:t-this.context.currentTime,rate:this.playbackRate.value}); return st.apply(this,arguments)}; })()'''
with sync_playwright() as p:
    b=browser(p); first=[];later=[]
    for run in range(5):
        c=b.new_context(viewport={'width':375,'height':620},reduced_motion='reduce'); c.add_init_script(HOOK); q=c.new_page(); q.goto(f'http://127.0.0.1:{port}/index.html'); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(2500)
        q.click('#do-view'); q.wait_for_timeout(1200); q.click('#dlg-view .x, #dlg-view button[aria-label="Close"]'); q.wait_for_timeout(1200); q.evaluate('starts.length=0')
        for a,z in (('e2','e4'),('e7','e5'),('g1','f3'),('b8','c6')):
            for s in (a,z): q.mouse.click(*q.evaluate('s=>chessboard.view.screenOf(s,.1)',s)); q.wait_for_timeout(150)
            q.wait_for_timeout(900)
        L=q.evaluate('starts'); v=[loud(np.array(x['d'])*x['g'],True) for x in L]; print('run',run,'moves',len(L),'loudness',['%.1f'%x for x in v],'state',{x['state'] for x in L},'gain',['%.2f'%x['g'] for x in L]); first+=v[:1]; later+=v[1:]; c.close()
    print('first: mean %.1f | later: mean %.1f, from %.1f to %.1f'%(np.mean(first),np.mean(later),min(later),max(later))); b.close()
