# Loudness and highest value of every variant after its own gain, at full volume
import sys
from common import *
from loud import loud
import numpy as np
port=serve()
HOOK='''(()=>{ window.starts=[]; const st=AudioBufferSourceNode.prototype.start, cn=AudioNode.prototype.connect, g=new WeakMap();
AudioNode.prototype.connect=function(n){ if(this instanceof AudioBufferSourceNode) g.set(this,n); return cn.apply(this,arguments)};
AudioBufferSourceNode.prototype.start=function(t,o){ const b=this.buffer; starts.push(b.duration>2?{murmur:1}:{b,k:[...b.getChannelData(0).slice(0,40)].join(),g:g.get(this).gain.value}); return st.apply(this,arguments)}; })()'''
with sync_playwright() as p:
    b=browser(p); q=b.new_page(); q.add_init_script(HOOK); q.goto(f'http://127.0.0.1:{port}/vendor/three.LICENSE.txt')
    q.evaluate("async()=>{ window.s=await import('/src/sound.js'); s.fetchAll(); document.body.onclick=()=>s.wake(); }"); q.wait_for_timeout(2500); q.mouse.click(50,50); q.wait_for_timeout(500)
    for v in ('model','light','plank','tap'):
        R=q.evaluate("async v=>{ s.setVoice(v); starts.length=0; for(let i=0;i<90;i++) s.play('move'); const m=new Map(); for(const x of starts) if(!x.murmur){ if(!m.has(x.k)) m.set(x.k,{d:[...x.b.getChannelData(0)],g:[]}); m.get(x.k).g.push(x.g) } await new Promise(r=>setTimeout(r,700)); return [...m.values()] }",v)
        D=[np.array(x['d']) for x in R]; G=[np.mean(x['g']) for x in R]
        P=[loud(d*g,True) for d,g in zip(D,G)]; E=[loud(d*g,False) for d,g in zip(D,G)]
        print(v.ljust(6),len(R),'| phone speaker: mean %.1f, spread %.1f dB'%(np.mean(P),max(P)-min(P)),'| ear: mean %.1f, spread %.1f dB'%(np.mean(E),max(E)-min(E)),'| gain %.2f-%.2f'%(min(G),max(G)),'| highest value %.2f'%max(np.abs(d).max()*g for d,g in zip(D,G)))
    b.close()
