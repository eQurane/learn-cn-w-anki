"""Local web server for the character map. Only the worker touches Anki."""
import argparse
from http.client import HTTPConnection, HTTPException
import json
import socket
import tempfile
import threading
import uuid
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import yaml
from anki.collection import Collection

import report

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "private"
DB = DATA / "collection.anki2"


def credentials(path=ROOT / "settings.yaml"):
    values = yaml.safe_load(path.read_text(encoding="utf-8-sig"))
    if not isinstance(values, dict) or not all(
        isinstance(values.get(key), str) for key in ("email", "password")
    ):
        raise ValueError("Invalid settings")
    return values["email"].strip(), values["password"]


def download(path, user, password, auth):
    col = Collection(str(path))
    try:
        if auth is None:
            auth = col.sync_login(user, password, None)
        status = col.sync_status(auth)
        if status.new_endpoint:
            auth.endpoint = status.new_endpoint
        col.close_for_full_sync()
        try:
            col.full_upload_or_download(auth=auth, server_usn=None, upload=False)
        finally:
            col.reopen(after_full_sync=True)
        if not col.card_count():
            raise ValueError("Коллекция пуста")
        return auth
    finally:
        col.close()


class Core:
    def __init__(self, db=DB):
        self.db = db
        self.lock = threading.Lock()
        self.phase = "idle"
        self.error = ""
        self.version = ""
        self.payload = None
        self.auth = None

    def state(self):
        with self.lock:
            return dict(phase=self.phase, error=self.error, version=self.version)

    def start(self, action, user="", password=""):
        with self.lock:
            if self.phase != "idle":
                return False
            self.phase = "local" if action in ("startup", "local") else "sync"
            self.error = ""
        threading.Thread(target=self._run, args=(action, user, password), daemon=True).start()
        return True

    def _publish(self, path):
        data = report.build(path)
        payload = json.dumps(data, ensure_ascii=False).encode()
        # Commit only when both the database and its report are usable.
        if path != self.db:
            path.replace(self.db)
        with self.lock:
            self.payload = payload
            self.version = uuid.uuid4().hex
        print(f"Карта готова. Карточек — {data['cards']}, частей — {len(data['items'])}.", flush=True)

    def _run(self, action, user, password):
        error = ""
        try:
            if action in ("startup", "local"):
                if self.db.exists():
                    try:
                        self._publish(self.db)
                    except Exception:
                        error = "Не удалось прочитать локальную коллекцию. Обновите её из AnkiWeb."
                elif action == "local":
                    error = "Локальной копии пока нет."
                if action == "local":
                    return

            auth = None if user else self.auth
            if not user and auth is None:
                try:
                    user, password = credentials()
                except FileNotFoundError:
                    user, password = "", ""
                except (OSError, ValueError, yaml.YAMLError):
                    error = "Проверьте settings.yaml или войдите вручную."
                    return
                if not user or not password:
                    if action != "startup" or user or password:
                        error = "Укажите почту и пароль AnkiWeb."
                    return

            with self.lock:
                self.phase = "sync"
            print("Загрузка из AnkiWeb…", flush=True)
            with tempfile.TemporaryDirectory(dir=self.db.parent, ignore_cleanup_errors=True) as tmp:
                path = Path(tmp) / "collection.anki2"
                self.auth = download(path, user, password, auth)
                self._publish(path)
            error = ""
        except Exception as exc:
            self.auth = None
            print(f"Ошибка обновления ({type(exc).__name__}).", flush=True)
            error = "Не удалось обновить коллекцию. Проверьте сеть и данные входа."
        finally:
            if error:
                print(error, flush=True)
            with self.lock:
                self.phase = "idle"
                self.error = error


ASSETS = {
    "/": ("template.html", "text/html"),
    "/style.css": ("style.css", "text/css"),
    "/app.js": ("app.js", "text/javascript"),
}


class LocalServer(ThreadingHTTPServer):
    # On Windows SO_REUSEADDR lets two processes accept the same requests.
    allow_reuse_address = not hasattr(socket, "SO_EXCLUSIVEADDRUSE")


class Handler(BaseHTTPRequestHandler):
    timeout = 10

    def log_message(self, *args):
        pass

    def reply(self, code, body=b"", mime="application/json"):
        self.send_response(code)
        self.send_header("X-CN-Radicals", "1")
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

    def allowed(self):
        host = "%s:%s" % self.server.server_address
        return (self.headers.get("Host") == host
                and self.headers.get("Origin", "http://" + host) == "http://" + host
                and self.headers.get("Sec-Fetch-Site") in (None, "none", "same-origin"))

    def do_GET(self):
        if self.path != "/" and not self.allowed():
            return self.reply(403)
        core = self.server.core
        if self.path in ASSETS:
            filename, mime = ASSETS[self.path]
            return self.reply(200, (ROOT / filename).read_bytes(), mime)
        if self.path == "/api/state":
            return self.reply(200, json.dumps(core.state()).encode())
        if self.path == "/api/report":
            with core.lock:
                payload = core.payload
            return self.reply(200, payload) if payload else self.reply(204)
        self.reply(404)

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 8192:
                return self.reply(400)
            body = self.rfile.read(size)
            if not self.allowed() or self.headers.get_content_type() != "application/json":
                return self.reply(403)
            if self.path not in ("/api/sync", "/api/local"):
                return self.reply(404)
            values = json.loads(body)
            user = values.get("email", "").strip()
            password = values.get("password", "")
            if not isinstance(password, str) or bool(user) != bool(password):
                return self.reply(400)
        except (ValueError, AttributeError, RecursionError):
            return self.reply(400)
        started = self.server.core.start(self.path.split("/")[-1], user, password)
        self.reply(202 if started else 409)


def running(port):
    client = HTTPConnection("127.0.0.1", port, timeout=2)
    try:
        client.request("GET", "/api/state")
        with client.getresponse() as response:
            return response.status == 200 and response.getheader("X-CN-Radicals") == "1"
    except (OSError, HTTPException):
        return False
    finally:
        client.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--offline", action="store_true", help="Без загрузки при запуске")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Недопустимый номер порта")
    DATA.mkdir(exist_ok=True)
    try:
        server = LocalServer(("127.0.0.1", args.port), Handler)
    except OSError as exc:
        if running(args.port):
            url = f"http://127.0.0.1:{args.port}/"
            print(f"Ядро уже работает — {url}")
            if not args.no_browser:
                webbrowser.open(url)
            return
        parser.error(f"Порт {args.port} недоступен. Проверьте, запущено ли ядро, или укажите --port. {exc}")
    with server:
        url = "http://%s:%s/" % server.server_address
        print(f"Карта иероглифов — {url}\nДля остановки нажмите Ctrl+C.", flush=True)
        server.core = Core()
        server.core.start("local" if args.offline else "startup")
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nЯдро остановлено.")


if __name__ == "__main__":
    main()
