"""Serve the prebuilt static site locally; no third-party Python packages required."""
import argparse
import functools
import http.server
from pathlib import Path
import webbrowser

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('port', nargs='?', type=int, default=8000)
parser.add_argument('--no-browser', action='store_true')
args = parser.parse_args()
root = Path(__file__).resolve().parent / 'site'
if not (root / 'index.html').is_file() or not (root / 'data').is_dir():
    parser.exit(1, 'Missing site files. Extract the full ZIP first.\n')

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css'}

handler = functools.partial(Handler, directory=str(root))
try:
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', args.port), handler)
except OSError:
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
with srv:
    url = f'http://127.0.0.1:{srv.server_address[1]}/'
    print(f'Open {url} (Ctrl+C to stop)', flush=True)
    if not args.no_browser:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
