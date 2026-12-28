#!/usr/bin/env python3
"""Show the chessboard in a browser on this machine and on the phones and tablets in the same network.

The page consists of JavaScript modules, and a browser loads them only from a server, not from a file.

Usage:
    python serve.py                 http://localhost:8000, without the offline copy
    python serve.py --offline       with the offline copy (sw.js), to test it on this machine
    python serve.py --port 9000     another port
    python serve.py --here-only     no access from other devices

Stop it with Ctrl+C. Exit codes: 1 = stopped with Ctrl+C or a fault at run time, 2 = wrong argument or
the port is in use.
"""
import argparse
import functools
import http.server
import socket
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = 8000


def say(text=""):
    print(text, file=sys.stderr, flush=True)      # stderr: this script has no answer for stdout


class Files(http.server.SimpleHTTPRequestHandler):
    """Files of the project, always fresh."""

    offline = False
    # On Windows, Python reads the types from the registry, and some programs set .js to text/plain there.
    # A browser then refuses each module, and the page stays empty.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8",
        ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".md": "text/plain; charset=utf-8",
    }

    def do_GET(self):
        # With sw.js, the browser shows its own old copy after each change of a file, until the version
        # text changes. That is right for the players and wrong for the work on the app.
        if self.path.split("?")[0].endswith("/sw.js") and not self.offline:
            self.send_error(404, "Left out on purpose, see --offline")
            return
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


def own_address():
    """The address of this machine in the local network, or None. Nothing is sent."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))           # an address for documentation only: it makes the system choose a network
            return s.getsockname()[0]
        except OSError:
            return None


class Server(http.server.ThreadingHTTPServer):
    # On Windows, "reuse" would let a second server take the same port without a message.
    allow_reuse_address = sys.platform != "win32"
    # The browser opens many connections at once at the start. Python lets only 5 wait, and Windows refuses the next one.
    request_queue_size = 128


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--port", type=int, default=PORT, help=f"port number (default: {PORT})")
    p.add_argument("--offline", action="store_true", help="serve sw.js too (default: no)")
    p.add_argument("--here-only", action="store_true", help="only this machine can open the page (default: the local network too)")
    a = p.parse_args()
    if not 1 <= a.port <= 65535:
        p.error("the port must be between 1 and 65535")
    Files.offline = a.offline
    try:
        server = Server(("127.0.0.1" if a.here_only else "", a.port), functools.partial(Files, directory=str(ROOT)))
    except OSError as e:
        say(f"Cannot use port {a.port}: {e}. Try another one with --port.")
        return 2
    say(f"Folder:        {ROOT}")
    say(f"This machine:  http://localhost:{a.port}")
    address = None if a.here_only else own_address()
    if address:
        say(f"Other devices: http://{address}:{a.port}   (same Wi-Fi. No offline copy and no \"keep the screen on\" there: both need https)")
    say(f"Offline copy:  {'yes' if a.offline else 'no'}")
    say("Stop with Ctrl+C.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        say("\nStopped.")
        return 1
    finally:
        server.server_close()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:
        say(f"Unexpected fault: {e}")
        sys.exit(1)
