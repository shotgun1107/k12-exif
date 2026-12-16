import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).parent / "public"
TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript",
         ".txt": "text/plain", ".svg": "image/svg+xml"}
ASSETS = {"/" + path.relative_to(ROOT).as_posix(): path
          for path in ROOT.rglob("*") if path.suffix in TYPES}
ASSETS["/"] = ASSETS["/index.html"]


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        route = self.path.partition("?")[0]
        if route in ("/healthz", "/version"):
            value = ({"ok": True} if route == "/healthz"
                     else {"version": os.environ.get("K12_COMMIT", "local")})
            body = json.dumps(value).encode()
            mime = "application/json"
        elif route in ASSETS:
            path = ASSETS[route]
            body = path.read_bytes()
            mime = TYPES[path.suffix]
        else:
            self.send_error(404)
            return

        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self'; "
                         "style-src 'self'; img-src 'self' blob:; base-uri 'none'; "
                         "form-action 'none'; frame-ancestors 'none'")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(body)

    do_HEAD = do_GET


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
