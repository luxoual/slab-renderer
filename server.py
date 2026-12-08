"""Local dev server: serves the app and proxies card images from an allowlist of
hosts that don't send CORS headers (WebGL textures need CORS).

Run: python3 server.py   ->  http://localhost:5173
"""

import functools
import http.server
import os
import ssl
import urllib.parse
import urllib.request
from pathlib import Path

PORT = 5173
ROOT = Path(__file__).resolve().parent
ALLOWED_HOSTS = {
    "www.pokemon-card.com",  # official Japanese card database
    "images.pokemontcg.io",
    "assets.tcgdex.net",
}


def _ssl_context():
    # python.org builds on macOS ship without a CA bundle; fall back to certifi
    # or the system bundle instead of disabling verification.
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        pass
    if os.path.exists("/etc/ssl/cert.pem"):
        return ssl.create_default_context(cafile="/etc/ssl/cert.pem")
    return ssl.create_default_context()


SSL_CONTEXT = _ssl_context()


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/proxy":
            return super().do_GET()

        url = urllib.parse.parse_qs(parsed.query).get("url", [""])[0]
        target = urllib.parse.urlparse(url)
        if target.scheme != "https" or target.hostname not in ALLOWED_HOSTS:
            self.send_error(403, "host not allowed")
            return
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "slab-renderer/0.1"})
            with urllib.request.urlopen(req, timeout=20, context=SSL_CONTEXT) as resp:
                content_type = resp.headers.get("Content-Type", "")
                body = resp.read()
        except Exception as exc:  # noqa: BLE001 - report any upstream failure
            self.send_error(502, f"upstream error: {exc}")
            return
        if not content_type.startswith("image/"):
            self.send_error(502, "upstream did not return an image")
            return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "max-age=86400")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler) as httpd:
        print(f"Serving {ROOT} at http://localhost:{PORT}")
        httpd.serve_forever()
