import http.client
import json
import tempfile
import threading
import time
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from anki.collection import Collection

from app import Core, Handler, LocalServer, running


class ServerTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db = Path(tmp.name) / "collection.anki2"
        self.server = LocalServer(("127.0.0.1", 0), Handler)
        self.server.core = Core(self.db)
        self.addCleanup(self.server.server_close)
        threading.Thread(target=self.server.serve_forever, args=(.02,), daemon=True).start()
        self.addCleanup(self.server.shutdown)

    def request(self, path, body=None, **headers):
        with closing(http.client.HTTPConnection(*self.server.server_address, timeout=4)) as client:
            if body is not None:
                headers.setdefault("Content-Type", "application/json")
                client.request("POST", path, body=json.dumps(body), headers=headers)
            else:
                client.request("GET", path, headers=headers)
            response = client.getresponse()
            return response.status, response.read()

    def state(self):
        status, body = self.request("/api/state")
        self.assertEqual(status, 200)
        return json.loads(body)

    def wait_idle(self):
        end = time.monotonic() + 5
        while time.monotonic() < end:
            state = self.state()
            if state["phase"] == "idle":
                return state
            time.sleep(.02)
        self.fail("Core did not return to idle")

    def test_private_routes(self):
        self.assertTrue(running(self.server.server_port))
        for path in ("/private/collection.anki2", "/settings.yaml", "/../app.py"):
            self.assertEqual(self.request(path)[0], 404)
        self.assertEqual(self.request("/api/report", Host="other.example")[0], 403)
        self.assertEqual(self.request("/api/sync", {}, Origin="http://other.example")[0], 403)
        self.assertEqual(self.request("/api/sync", {}, **{"Content-Type": "text/plain"})[0], 403)
        self.assertEqual(self.request("/api/sync", {"email": "test"})[0], 400)
        self.assertEqual(self.request("/api/report")[0], 204)
        self.assertEqual(self.request("/api/local", {})[0], 202)
        self.assertTrue(self.wait_idle()["error"])

    def test_refresh(self):
        download = self.enterContext(patch("app.download"))
        release = threading.Event()

        def fixture(path, user, password, auth):
            release.wait(3)
            col = Collection(str(path))
            try:
                note = col.new_note(col.models.current())
                note.fields[:2] = ["明天", "test"]
                col.add_note(note, 1)
            finally:
                col.close()
            return "session"

        download.side_effect = fixture
        self.server.core.start("startup")
        self.assertFalse(self.wait_idle()["error"])
        self.assertEqual(self.request("/api/sync", {})[0], 202)
        self.assertTrue(self.wait_idle()["error"])
        download.assert_not_called()
        login = {"email": "test@example.org", "password": "test-secret"}
        self.assertEqual(self.request("/api/sync", login)[0], 202)
        try:
            self.assertEqual(self.request("/api/local", {})[0], 409)
        finally:
            release.set()
        state = self.wait_idle()
        self.assertTrue(state["signedIn"])
        self.assertEqual(download.call_args.args[1:], (login["email"], login["password"], None))
        self.assertTrue(state["version"])
        self.assertFalse(state["error"])
        self.assertNotIn("test-secret", str(state))
        original = self.db.read_bytes()
        status, body = self.request("/api/report")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)["chars"], 2)

        download.side_effect = OSError("test-secret")
        self.assertEqual(self.request("/api/sync", {})[0], 202)
        failed = self.wait_idle()
        self.assertFalse(failed["signedIn"])
        self.assertEqual(download.call_args.args[-1], "session")
        self.assertTrue(failed["error"])
        self.assertNotIn("test-secret", str(failed))
        self.assertEqual(failed["version"], state["version"])
        self.assertEqual(self.request("/api/report")[1], body)
        self.assertEqual(self.db.read_bytes(), original)

        download.side_effect = lambda path, *_: path.write_bytes(b"invalid collection")
        self.assertEqual(self.request("/api/sync", {"email": "me", "password": "p"})[0], 202)
        self.assertTrue(self.wait_idle()["error"])
        self.assertEqual(self.db.read_bytes(), original)
        self.assertEqual(self.request("/api/local", {})[0], 202)
        self.assertFalse(self.wait_idle()["error"])
        self.assertEqual(self.request("/api/report")[1], body)

