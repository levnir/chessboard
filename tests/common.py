"""For all checks: a server for the project folder, and Chrome.

Needs the package "playwright" and an installed Google Chrome.
ROOT=<folder>  checks another version, for example versions/v9 (default: the project folder)
SOFT=1         draws without the graphics card, as in the cloud: slow, but the same everywhere
"""
import functools
import os
import sys
import threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = str(Path(os.environ.get("ROOT", HERE.parent)).resolve())
os.chdir(HERE)                                    # the checks write their pictures to out/
os.makedirs("out", exist_ok=True)
sys.path.insert(0, str(HERE.parent))
from serve import Files, Server                   # noqa: E402

from playwright.sync_api import sync_playwright   # noqa: E402,F401

# Checks that are older than the Start button (version 10) set AUTO=1, and this script presses it for them.
PRESS = """<script>setInterval(()=>{const a=document.getElementById('ask'),g=document.getElementById('ask-go');
if(window.chessboard&&a&&!a.hidden&&g.textContent==='Start'&&!document.querySelector('dialog[open]'))g.click()},30)</script></body>"""


# Compares the picture on the screen with a complete one, without the lower left corner (check-drag.py paints it). A few values may differ: one pixel on the edge of
# a square flickers between two colours, also between two complete pictures. Returns how many colour values differ, and the largest difference.
SAME="""async()=>{const c=document.getElementById('board'),n=document.createElement('canvas');n.width=c.width;n.height=c.height;const g=n.getContext('2d',{willReadFrequently:true}),f=()=>{g.clearRect(0,0,n.width,n.height);g.drawImage(c,0,0);return g.getImageData(0,0,n.width,n.height).data};
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const a=f();chessboard.view.renderNow();const b=f();let d=0,m=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i]&&!(i/4%n.width<10&&i/4/n.width>=n.height-10)){d++;m=Math.max(m,Math.abs(a[i]-b[i]))}return [d,m]}"""


class Checked(Files):
    def do_GET(self):
        if os.environ.get("AUTO") and self.path.split("?")[0] in ("/", "/index.html"):
            page = Path(ROOT, "index.html").read_text(encoding="utf-8").replace("</body>", PRESS).encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.end_headers()
            self.wfile.write(page)
            return
        super().do_GET()


def serve(directory=ROOT, port=0, handler=Checked):
    server = Server(("127.0.0.1", port), functools.partial(handler, directory=str(directory)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    serve.last = server
    return server.server_port


def browser(p, *more):
    args = list(more)
    if os.environ.get("SOFT"):
        args += ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    if hasattr(os, "geteuid") and os.geteuid() == 0:
        args.append("--no-sandbox")               # Chrome refuses to start as root without it
    return p.chromium.launch(channel="chrome", args=args)
