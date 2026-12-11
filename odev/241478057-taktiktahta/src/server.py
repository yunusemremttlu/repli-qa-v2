#!/usr/bin/env python3
"""Small standard-library HTTP server for the TaktikTahta demo."""

import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from router import CATALOG, route

ROOT = Path(__file__).parent
STATIC_FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/styles.css": ("styles.css", "text/css; charset=utf-8"),
    "/app.js": ("app.js", "text/javascript; charset=utf-8"),
    "/coach.svg": ("coach.svg", "image/svg+xml"),
    "/soccer-ball.svg": ("soccer-ball.svg", "image/svg+xml"),
}


class Handler(BaseHTTPRequestHandler):
    def _json(self, payload: dict, status: int = 200) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        if self.path == "/api/clips":
            self._json({"clips": CATALOG})
            return
        if self.path == "/api/health":
            self._json({"status": "ok"})
            return
        file_entry = STATIC_FILES.get(self.path)
        if file_entry is None:
            self.send_error(404)
            return
        filename, content_type = file_entry
        data = (ROOT / filename).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self) -> None:
        if self.path != "/api/route":
            self.send_error(404)
            return
        content_length = int(self.headers.get("Content-Length", "0"))
        if content_length > 4096:
            self._json({"error": "Soru 4096 bayttan kısa olmalı."}, 413)
            return
        try:
            body = json.loads(self.rfile.read(content_length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._json({"error": "Geçerli JSON gövdesi gerekli."}, 400)
            return
        if not isinstance(body, dict) or not isinstance(body.get("query"), str):
            self._json({"error": "query alanı metin olmalı."}, 400)
            return
        self._json(route(body["query"]))

    def log_message(self, format: str, *args: object) -> None:
        print("%s - %s" % (self.address_string(), format % args))


if __name__ == "__main__":
    print("TaktikTahta çalışıyor: http://localhost:8000")
    HTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
