"""Loopback-only launcher with optional local Tesseract OCR."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
import webbrowser

ROOT = Path(__file__).resolve().parent


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path not in ('/', '/index.html', '/app.js', '/style.css', '/engine.js', '/news.json', '/guides.js'):
            self.send_error(404)
            return
        super().do_GET()

    def do_POST(self):
        if self.path != '/ocr':
            self.send_error(404)
            return
        if self.headers.get('Origin') != f"http://{self.headers.get('Host')}":
            self.send_error(403)
            return
        try:
            size = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            size = 0
        if not 0 < size <= 12_000_000 or self.headers.get_content_type() != 'image/png':
            self.send_error(400)
            return
        executable = shutil.which('tesseract')
        if not executable:
            self.send_error(503, 'Tesseract is not installed')
            return
        frame = self.rfile.read(size)
        if not frame.startswith(b'\x89PNG\r\n\x1a\n'):
            self.send_error(400)
            return
        try:
            available = subprocess.check_output([executable, '--list-langs'], timeout=5)
            language = 'jpn+eng' if b'jpn' in available.splitlines() else 'eng'
            result = subprocess.run([executable, 'stdin', 'stdout', '-l', language, '--psm', '11'],
                                    input=frame, capture_output=True, timeout=25, check=True)
        except (subprocess.SubprocessError, OSError):
            self.send_error(503, 'OCR unavailable')
            return
        self.send_response(200)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(result.stdout)))
        self.end_headers()
        self.wfile.write(result.stdout)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--no-browser', action='store_true')
    args = parser.parse_args()
    from functools import partial
    with ThreadingHTTPServer(('127.0.0.1', args.port), partial(Handler, directory=ROOT)) as server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print(url, flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
