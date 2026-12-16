import json
import os
import threading
import unittest
from pathlib import Path
from http.client import HTTPConnection
from unittest.mock import patch

from server import Handler, ThreadingHTTPServer


class ServiceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.server_close)
        cls.addClassCleanup(cls.server.shutdown)

    def request(self, path, status=200, method="GET"):
        conn = HTTPConnection(*self.server.server_address, timeout=2)
        try:
            conn.request(method, path)
            response = conn.getresponse()
            self.assertEqual(response.status, status)
            return response.headers, response.read()
        finally:
            conn.close()

    def test_health(self):
        manifest = json.loads(Path("k12/service.json").read_text())
        self.assertEqual(manifest["runtime"]["port"], 8080)
        self.assertEqual(manifest["service_id"], "exif")
        health = manifest["health"]
        self.assertEqual(json.loads(self.request(health["path"])[1]), {"ok": True})
        commit = "abcde12345" * 4
        with patch.dict(os.environ, K12_COMMIT=commit):
            headers, body = self.request(health["version_path"])
            self.assertEqual(headers.get_content_type(), "application/json")
            self.assertEqual(json.loads(body), {"version": commit})

    def test_page(self):
        headers, page = self.request("/")
        self.assertIn("사진은 서버로 전송되지 않습니다", page.decode())
        self.assertIn("default-src 'none'", headers["Content-Security-Policy"])
        for asset in ("style.css", "photos.svg", "app.js", "metadata.js", "encode.js",
                      "vendor/exifr.js", "vendor/exifr-LICENSE.txt"):
            headers, body = self.request("/" + asset)
            self.assertTrue(body)
            if asset.endswith(".js"):
                self.assertEqual(headers.get_content_type(), "text/javascript")
        self.request("/server.py", 404)
        self.request("/", 501, "POST")



if __name__ == "__main__":
    unittest.main()
