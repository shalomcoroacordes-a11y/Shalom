"""Exercise data-protection assertions using temporary real SQLite databases."""
import importlib.util
from pathlib import Path
import sqlite3
import tempfile
import unittest

file = Path(__file__).resolve().parent.parent / "scripts" / "upgrade-rehearsal-fixtures.py"
spec = importlib.util.spec_from_file_location("fixture", file)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class UpgradeFixtures(unittest.TestCase):
    def test_public_and_loss(self):
        with tempfile.TemporaryDirectory() as where:
            db = Path(where) / "pub.sqlite"
            with sqlite3.connect(db) as conn:
                conn.executescript("PRAGMA journal_mode=WAL; CREATE TABLE metadata (meta_key PRIMARY KEY,meta_value); CREATE TABLE catalog_records (table_name,record_id,payload,PRIMARY KEY(table_name,record_id));")
            module.fixture(db, "public", "seed")
            module.fixture(db, "public", "verify")
            with sqlite3.connect(db) as conn:
                conn.execute("DELETE FROM metadata WHERE meta_key='liked_song_ids_local_v1'")
            with self.assertRaisesRegex(RuntimeError, "liked_song"):
                module.fixture(db, "public", "verify")

    def test_admin_and_modified_draft(self):
        with tempfile.TemporaryDirectory() as where:
            db = Path(where) / "admin.sqlite"
            module.fixture(db, "admin", "seed")
            module.fixture(db, "admin", "verify")
            with sqlite3.connect(db) as conn:
                conn.execute("UPDATE drafts SET status='queued'")
            with self.assertRaisesRegex(RuntimeError, "borrador"):
                module.fixture(db, "admin", "verify")


if __name__ == "__main__":
    unittest.main()
