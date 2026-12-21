import subprocess
import sys
import unittest
from pathlib import Path


class ImportOrderTests(unittest.TestCase):
    def test_each_module_loads_first(self):
        """The update imports tournament first: no module may read another one's constants while loading
        (2026-12-21: golf read tournament.MODEL_VERSION, the nightly update stopped)."""
        root = Path(__file__).resolve().parents[1]
        for module in ("tournament", "golf", "jumper_info", "api", "update", "web", "rankings"):
            with self.subTest(module=module):
                run = subprocess.run([sys.executable, "-c", f"from sie import {module}"], cwd=root,
                                     capture_output=True, text=True)
                self.assertEqual(run.returncode, 0, run.stderr[-500:])


if __name__ == "__main__":
    unittest.main()
