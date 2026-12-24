"""Local-only helper: serves the garment tools and saves rendered images into templates/assets/garments."""
import http.server, pathlib, re
OUT = pathlib.Path(__file__).resolve().parents[2] / "templates" / "assets" / "garments"
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(pathlib.Path(__file__).parent), **k)
    def end_headers(self): self.send_header("Cache-Control", "no-store"); super().end_headers()
    def do_PUT(self):
        m = re.fullmatch(r"/save/([a-z_]+(?:\.[a-z]+)?\.(?:webp|json))", self.path)
        if not m: return self.send_error(400)
        (OUT / m[1]).write_bytes(self.rfile.read(int(self.headers["Content-Length"]))); self.send_response(204); self.end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(("127.0.0.1", 4175), H).serve_forever()
