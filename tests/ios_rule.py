# LOG notes each sound that starts. IOS imitates the rule of iPhone and iPad: a tap allows sound, a touch that slides does not.
LOG='''(()=>{ window.S=[]; const s=AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start=function(t){ if(this.buffer.duration<2) S.push([performance.now()|0, this.context.state]); return s.apply(this,arguments)};
 const C=window.AudioContext; window.AudioContext=function(){ window.ctx=new C(); if(window.IOS) ctx.suspend(); return ctx }; AudioContext.prototype=C.prototype; })();'''
IOS='''(()=>{ let ok=false; const r=AudioContext.prototype.resume, wait=[]; window.allowed=()=>ok;
 let x=0,y=0,far=false; const o={capture:true,passive:true};
 addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY;far=false},o); addEventListener('touchmove',e=>{far||=Math.hypot(e.touches[0].clientX-x,e.touches[0].clientY-y)>10},o);
 addEventListener('touchend',()=>{ if(!far) ok=true },o); addEventListener('click',()=>{ok=true},o);
 AudioContext.prototype.resume=function(){ if(ok){ const p=r.call(this); p.then(()=>wait.splice(0).forEach(f=>f())); return p } return new Promise(f=>wait.push(f)) }; })();'''
