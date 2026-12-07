import tempfile
import unittest
from pathlib import Path
from unittest import mock

from sie import db, homologation

VALUES = {"hs": 100.0, "k": 90.0, "hn": 0.546, "alpha": 10.8, "beta": 33.0, "issued": "2026-12-06",
          "valid_till": "2026-12-10", "remarks": None, "gates": 31, "gate_text": "31 gates"}


class ExtraCertificateTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.path = Path(self.directory.name) / "sie.db"
        connection = db.connect(self.path)
        with connection:
            connection.execute("INSERT INTO hill(hill_id, hs, k) VALUES ('Lahti HS100', 100, 90)")
        connection.close()
        patches = [mock.patch.object(homologation, "fetch", return_value=b"%PDF"),
                   mock.patch.object(homologation, "read_certificate", return_value=dict(VALUES)),
                   mock.patch.object(homologation, "places", return_value=[])]   # the FIS list: not there
        for patch in patches:
            patch.start()
            self.addCleanup(patch.stop)

    def tearDown(self):
        self.directory.cleanup()

    def row(self):
        connection = db.connect(self.path)
        try:
            return connection.execute("SELECT hom_no, place, hill_id, hs, valid_till, remarks FROM homologation "
                                      "WHERE certificate = 39134").fetchone()
        finally:
            connection.close()

    def test_added_and_kept_over_an_update(self):
        homologation.add_certificate(self.path, 39134, "180/FIN", "Lahti", "FIN",
                                     note="temporary certificate for COC 2026", log=lambda line: None)
        expected = ("180/FIN", "Lahti", "Lahti HS100", 100.0, "2026-12-10", "(temporary certificate for COC 2026)")
        self.assertEqual(self.row(), expected)
        homologation.update(self.path, log=lambda line: None)   # replaces the table with the FIS list
        self.assertEqual(self.row(), expected)


if __name__ == "__main__":
    unittest.main()
