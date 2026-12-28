#!/usr/bin/env bash
# Runs tests/index.html in headless Chrome/Chromium and prints the report (Linux/macOS
# counterpart of run-tests.ps1). Starts its own static server, which also accepts the
# page's POST /__test-result and writes tests/last-run.txt.
# Usage: tools/run-tests.sh [port] [timeout-seconds]   Exit code 0 = PASS.
# Set CHROME=/path/to/browser to choose the browser.
PORT=${1:-8000}; TIMEOUT=${2:-180}
ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT="$ROOT/tests/last-run.txt"
BROWSER=${CHROME:-$(command -v chrome-headless-shell google-chrome chromium chromium-browser 2>/dev/null | head -1)}
[ -z "$BROWSER" ] && BROWSER=$(ls /inner_container/opt/playwright/chromium_headless_shell-*/*/chrome-headless-shell \
  ~/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell 2>/dev/null | head -1)
[ -z "$BROWSER" ] && { echo "No Chrome/Chromium found (set CHROME=/path)"; exit 2; }

python3 - "$ROOT" "$PORT" >/dev/null 2>&1 <<'PY' &
import os, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
root, port = sys.argv[1], int(sys.argv[2])
class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=root, **k)
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        with open(os.path.join(root, 'tests', 'last-run.txt'), 'wb') as f: f.write(body)
        self.send_response(204); self.end_headers()
ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
PY
SERVER=$!
PROFILE=$(mktemp -d)
cleanup() { kill $B $SERVER 2>/dev/null; wait $B 2>/dev/null; rm -rf "$PROFILE" 2>/dev/null; }
trap cleanup EXIT
rm -f "$OUT"; sleep 1
kill -0 $SERVER 2>/dev/null || { echo "Server failed to start (port $PORT in use?)"; exit 2; }

ARGS=(--no-sandbox --disable-gpu --no-proxy-server --user-data-dir="$PROFILE")
case "$BROWSER" in *headless-shell*) ;; *) ARGS+=(--headless=new) ;; esac
"$BROWSER" "${ARGS[@]}" "http://127.0.0.1:$PORT/tests/index.html?report=1" >/dev/null 2>&1 & B=$!

for ((i=0; i<TIMEOUT*2; i++)); do
  [ -f "$OUT" ] && break
  kill -0 $B 2>/dev/null || { echo "Browser exited before reporting"; exit 1; }
  sleep 0.5
done
if [ -f "$OUT" ]; then cat "$OUT"; echo; head -1 "$OUT" | grep -q '^PASS'
else echo "TIMEOUT: no report after ${TIMEOUT}s"; exit 1; fi
