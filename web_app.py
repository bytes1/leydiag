"""Serve the local LeyDiag browser interface using the Python standard library."""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

from demo import CHECKLISTS, MODEL_SERVER, infer


WEB_ROOT = Path(__file__).with_name('web')
ASSETS = {
    '/': ('index.html', 'text/html; charset=utf-8'),
    '/styles.css': ('styles.css', 'text/css; charset=utf-8'),
    '/app.js': ('app.js', 'text/javascript; charset=utf-8'),
    '/workshop-truck.jpg': ('workshop-truck.jpg', 'image/jpeg'),
}
SYSTEM_NAMES = {
    'dpf': 'Diesel particulate filter (DPF)',
    'scr_adblue': 'AdBlue / exhaust aftertreatment',
    'fuel': 'Fuel system',
    'engine_protection': 'Engine protection',
    'electrical_ecu': 'Electrical / engine computer',
}
SEVERITIES = {'low', 'medium', 'high', 'stop_engine'}
OTHER_RESULTS = {'refuse_tamper', 'unknown_code', 'unsupported'}


def model_status():
    try:
        with urlopen(f'{MODEL_SERVER}/health', timeout=2) as response:
            return 'ready' if json.load(response).get('status') == 'ok' else 'offline'
    except HTTPError as error:
        return 'loading' if error.code == 503 else 'offline'
    except (URLError, OSError, ValueError, AttributeError):
        return 'offline'


def diagnosis(description):
    result = json.loads(infer(description))
    if not isinstance(result, dict) or not isinstance(result.get('status'), str):
        raise ValueError('Invalid model response')

    status = result['status']
    if status in OTHER_RESULTS:
        return {'status': status}
    if status != 'diagnose':
        raise ValueError('Unrecognized diagnosis status')

    code, system, severity, action = (
        result.get(key) for key in ('code', 'system', 'severity', 'action')
    )
    if type(code) is int:
        code = str(code)
    safe_to_drive = result.get('safe_to_drive')
    if (
        not all(isinstance(field, str) for field in (code, system, severity))
        or system not in SYSTEM_NAMES
        or severity not in SEVERITIES
        or not isinstance(safe_to_drive, bool)
    ):
        raise ValueError('Incomplete diagnosis')

    return {
        'status': status,
        'code': code.strip(),
        'system': SYSTEM_NAMES[system],
        'severity': severity,
        'safe_to_drive': safe_to_drive and severity != 'stop_engine',
        'steps': CHECKLISTS.get(action, []) if isinstance(action, str) else [],
    }


class LeyDiagHandler(BaseHTTPRequestHandler):
    def reply(self, status, content, content_type):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(content)))
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(content)

    def reply_json(self, status, payload):
        self.reply(status, json.dumps(payload).encode('utf-8'), 'application/json')

    def do_GET(self):
        if self.path == '/api/status':
            self.reply_json(200, {'status': model_status()})
            return

        asset = ASSETS.get(self.path)
        if asset is None:
            self.send_error(404)
            return

        filename, content_type = asset
        self.reply(200, (WEB_ROOT / filename).read_bytes(), content_type)

    def do_POST(self):
        if self.path != '/api/diagnose':
            self.send_error(404)
            return

        if self.headers.get_content_type() != 'application/json':
            self.reply_json(415, {'error': 'Send the fault description as JSON.'})
            return

        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 16384:
                raise ValueError('Invalid request size')
            payload = json.loads(self.rfile.read(length))
            description = payload.get('description') if isinstance(payload, dict) else None
            if not isinstance(description, str) or not 1 <= len(description.strip()) <= 1000:
                raise ValueError('Invalid description')
        except (UnicodeError, ValueError):
            self.reply_json(400, {'error': 'Enter a warning, fault code, or symptom (up to 1,000 characters).'})
            return

        try:
            result = diagnosis(description.strip())
        except HTTPError as error:
            if error.code == 503:
                self.reply_json(503, {'error': 'The local model is still loading. Try again in a moment.'})
            else:
                self.reply_json(502, {'error': 'The local model could not check this fault. Try again with a shorter description.'})
        except TimeoutError:
            self.reply_json(504, {'error': 'The local model took too long to respond. Try again in a moment.'})
        except (URLError, OSError):
            self.reply_json(503, {'error': 'The local model is offline. Start llama-server on port 8081 and try again.'})
        except (ValueError, LookupError, AttributeError, TypeError):
            self.reply_json(502, {'error': 'The model did not return a usable diagnosis. Try adding the truck model or exact fault code.'})
        else:
            self.reply_json(200, result)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 8000), LeyDiagHandler) as server:
        print('Open http://localhost:8000 in your browser.', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
