# Visit once, stop the server, and open the app again in a new tab. Then a new version: does it arrive?
import sys,threading,http.server,functools,shutil,os,re,json; pass
from common import browser,sync_playwright
from common import ROOT as SRC, Files
Files.offline=True; W='out/site'; PARTS=('index.html','style.css','sw.js','src','vendor','assets')
for x in PARTS:
    shutil.copytree(f'{SRC}/{x}',f'{W}/chess/{x}',dirs_exist_ok=True) if os.path.isdir(f'{SRC}/{x}') else (os.makedirs(f'{W}/chess',exist_ok=True),shutil.copy(f'{SRC}/{x}',f'{W}/chess/{x}'))
def start(port=0):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(Files,directory=W)); threading.Thread(target=s.serve_forever,daemon=True).start(); return s
sw=open(SRC+'/sw.js',encoding='utf-8').read(); m=open(SRC+'/src/main.js',encoding='utf-8').read(); V=re.search(r"VERSION = '(.*?)'",sw)[1]; print('same version text in both files:',V==re.search(r"VERSION = '(.*?)'",m)[1])
s=start(); port=s.server_address[1]; U=f'http://127.0.0.1:{port}/chess/'
with sync_playwright() as p:
    b=browser(p); c=b.new_context(viewport={'width':375,'height':620},reduced_motion='reduce'); q=c.new_page(); q.on('pageerror',lambda e:print('E',e)); q.goto(U); q.wait_for_function('window.chessboard',timeout=90000)
    q.wait_for_function("!document.getElementById('offline').hidden",timeout=30000); q.wait_for_timeout(2500)
    kept=q.evaluate("async()=>{const k=await caches.keys(); const c=await caches.open(k[0]); return [k,(await c.keys()).map(r=>new URL(r.url).pathname)]}"); print('store',kept[0],len(kept[1]),'files')
    disk={('/chess/'+os.path.relpath(os.path.join(d,f),W+'/chess').replace(os.sep,'/')) for d,_,fs in os.walk(W+'/chess') for f in fs}; print('on disk, not kept:',sorted(disk-set(kept[1])))
    q.click('#ask-go'); q.wait_for_timeout(400)
    for a in ('e2','e4'): q.mouse.click(*q.evaluate('s=>chessboard.view.screenOf(s,.1)',a))
    q.wait_for_timeout(400); q.close(); s.shutdown(); s.server_close(); print('server stopped')
    for path in ('','index.html','index.html?x=1'):
        q=c.new_page(); bad=[]; q.on('pageerror',lambda e:print('E',e)); q.on('requestfailed',lambda r:bad.append(r.url)); q.goto(U+path); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(2500)
        print('offline',repr(path),'moves kept',q.evaluate('chessboard.chess.history()'),'font',q.evaluate("document.fonts.check('600 20px \"Barlow Semi Condensed\"')"),'failed requests',bad)
        if path!='index.html?x=1': q.close()
    q.evaluate("()=>{window.n=0;const s=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(){if(this.buffer.duration<2)n++;return s.apply(this,arguments)}}"); q.click('#do-view'); q.wait_for_timeout(500); q.evaluate("document.querySelector('#voices input[value=plank], #voices label:nth-child(3) input').click()"); q.wait_for_timeout(1500); print('sounds in the menu, offline:',q.evaluate('n')); q.evaluate("document.getElementById('version').scrollIntoView()"); q.wait_for_timeout(500); q.screenshot(path='out/off10.png'); q.close()
    # a new version
    for f in ('sw.js','src/main.js'): t=open(W+'/chess/'+f,encoding='utf-8').read(); open(W+'/chess/'+f,'w',encoding='utf-8',newline='\n').write(t.replace(V,'2030-01-01 00:00:00 UTC'))
    s=start(port); seen=[]
    for k in range(3):
        q=c.new_page(); q.goto(U); q.wait_for_function('window.chessboard',timeout=90000); q.wait_for_timeout(2500); seen.append(q.evaluate("document.getElementById('version').textContent")); n=q.evaluate('caches.keys()'); q.close()
    print('openings after a release:',seen,'stores',n); b.close()

