"""Servidor do Jogo da Cobrinha.

Serve os arquivos estáticos (HTML/CSS/JS) e uma API simples de ranking
persistida em scores.json. Usa apenas a biblioteca padrão do Python.
"""

import json
import threading
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
SCORES_FILE = BASE_DIR / "scores.json"
MAX_SCORES = 10
MAX_NAME_LEN = 12

_lock = threading.Lock()


def load_scores():
    try:
        return json.loads(SCORES_FILE.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def save_score(name, score, level):
    with _lock:
        scores = load_scores()
        scores.append({"name": name, "score": score, "level": level})
        scores.sort(key=lambda s: s["score"], reverse=True)
        scores = scores[:MAX_SCORES]
        SCORES_FILE.write_text(json.dumps(scores, ensure_ascii=False, indent=2), encoding="utf-8")
        return scores


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(STATIC_DIR), **kwargs)

    def _send_json(self, data, status=HTTPStatus.OK):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/scores":
            with _lock:
                self._send_json(load_scores())
            return
        super().do_GET()

    def do_POST(self):
        if self.path != "/api/scores":
            self._send_json({"error": "not found"}, HTTPStatus.NOT_FOUND)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            payload = json.loads(self.rfile.read(length))
            name = str(payload.get("name", "")).strip()[:MAX_NAME_LEN] or "Anônimo"
            score = int(payload["score"])
            level = int(payload.get("level", 1))
            if score < 0 or level < 1:
                raise ValueError
        except (KeyError, ValueError, TypeError, json.JSONDecodeError):
            self._send_json({"error": "payload inválido"}, HTTPStatus.BAD_REQUEST)
            return
        self._send_json(save_score(name, score, level), HTTPStatus.CREATED)


def main(host="127.0.0.1", port=8000):
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"Jogo da Cobrinha rodando em http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
