import unittest
from pathlib import Path

from release_guard import BASE, README, SITE, inspect_release, validate


class GuardTests(unittest.TestCase):
    def test_old_readme(self):
        text = README.read_text(encoding='utf-8')
        with self.assertRaises(ValueError):
            validate(README, text, 'v99.98.97')

    def test_wrong_download(self):
        text = README.read_text(encoding='utf-8')
        tag = text.split('ガイドの確認対象　`')[1].split('`')[0]
        with self.assertRaises(ValueError):
            validate(README, text.replace(SITE + 'download.html', BASE + 'download/v0/bad.jar'), tag)

    def test_stale_html(self):
        for html in ['<a href="old.jar">旧版</a>', '開発版 v0.0.2']:
            with self.assertRaises(ValueError):
                validate(Path('guide.html'), html, 'v1.2.3')

    def test_no_resolver(self):
        with self.assertRaises(ValueError):
            validate(Path('start.html'), '<p>missing</p>', 'v1.2.3')

    def test_missing_asset(self):
        with self.assertRaises(ValueError):
            inspect_release(dict(tag_name='v1.2.3', draft=False, prerelease=False, assets=[]))
