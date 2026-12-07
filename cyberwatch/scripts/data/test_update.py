import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import update


class Collapse(unittest.TestCase):
    def test_small_change_is_fine(self):
        self.assertEqual(update.collapsed({'kev': 1795}, {'kev': 1800}), [])

    def test_big_drop_is_refused(self):
        self.assertEqual(len(update.collapsed({'kev': 1000}, {'kev': 100})), 1)

    def test_missing_dataset_is_a_collapse(self):
        self.assertEqual(len(update.collapsed({'news': 200}, {})), 1)

    def test_tiny_datasets_are_ignored(self):
        self.assertEqual(update.collapsed({'notable': 19}, {'notable': 1}), [])

    def test_every_source_has_a_step(self):
        self.assertEqual(set(update.SOURCES), set(update.STEPS))


if __name__ == '__main__':
    unittest.main()
