"""Serves the web build and sends unknown paths to index.html, like a real host."""
import http.server, os, sys
root = sys.argv[1] if len(sys.argv) > 1 else 'dist'
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=root, **k)
    def send_head(self):
        if not os.path.isfile(self.translate_path(self.path)): self.path = '/index.html'
        return super().send_head()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[2]) if len(sys.argv)>2 else 8099), H).serve_forever()
