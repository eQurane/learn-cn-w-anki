import tempfile
import unittest
from pathlib import Path
from app import credentials

class SettingsTest(unittest.TestCase):
    def test_credentials(self):
        with tempfile.TemporaryDirectory() as tmp:
            config = Path(tmp) / "settings.yaml"
            config.write_text("email: ' me@example.org '\npassword: ' 0#x: ''я '", encoding="utf-8-sig")
            self.assertEqual(credentials(config), ("me@example.org", " 0#x: 'я "))
            config.write_text("email: test\npassword: 123")
            with self.assertRaises(ValueError):
                credentials(config)
