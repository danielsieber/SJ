"""The archive of the FIS documents: every version is kept, nothing twice, only files of the index are served."""
import gzip
import re
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from sie import documents, web
from tests.test_web import get as get_page

URL = "https://assets.fis-ski.com/f/252177/x/1/coc-2024.pdf"
LINKS = [("Quotas", [("COC quota: men", "x/1/coc-2024.pdf"), ("A page", "https://www.fis-ski.com/x")])]


class RuleLinkTests(unittest.TestCase):
    def test_addresses_of_the_judges_deductions(self):
        """The two PDFs of Lists › Judges deductions (judging.js) have the addresses of LINKS."""
        script = (Path(documents.__file__).parent / "static" / "judging.js").read_text(encoding="utf-8")
        known = {address for _, links in documents.LINKS for _, address in links}
        used = re.findall(r"https://assets\.fis-ski\.com/f/252177/([^\"#`]+)", script)
        self.assertEqual(len(used), 2)
        self.assertLessEqual(set(used), known)

    def test_addresses_of_the_lists(self):
        """The links «art. 4.1» in the lists (FIS_RULES in ranking-views.js) have the addresses of LINKS."""
        script = (Path(documents.__file__).parent / "static" / "ranking-views.js").read_text(encoding="utf-8")
        found = re.findall(r'url: "(x/[^"]+)", name: "([^"]+)"', script)
        known = {title: url for _, links in documents.LINKS for title, url in links}
        self.assertEqual(len(found), 4)
        for url, title in found:
            self.assertEqual(known.get(title), url, title)


class DocumentTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.folder = Path(self.directory.name) / "fis-documents"
        patch = mock.patch.object(documents, "LINKS", LINKS)
        patch.start()
        self.addCleanup(patch.stop)
        self.log = []

    def fis(self, data, etag, day):
        calls = []

        def get(url, method="GET"):
            calls.append(method)
            return (b"" if method == "HEAD" else data), {"etag": etag, "last-modified": day}
        return get, calls

    def run_update(self, *reply):
        get, calls = self.fis(*reply)
        return documents.update(self.folder, self.log.append, get, 0), calls

    def versions(self):
        return documents.load(self.folder)["documents"]["Quotas/COC quota: men"]["versions"]

    def test_versions_are_kept(self):
        first, _ = self.run_update(b"%PDF one", "a", "Mon, 05 Oct 2026 09:58:24 GMT")
        self.assertEqual(first["new"], ["Quotas/COC quota: men"])
        again, calls = self.run_update(b"%PDF one", "a", "Mon, 05 Oct 2026 09:58:24 GMT")
        self.assertEqual((again["new"], calls), ([], ["HEAD"]))   # not changed: not downloaded
        self.run_update(b"%PDF two", "b", "Mon, 21 Dec 2026 09:58:24 GMT")
        self.assertEqual([v["date"] for v in self.versions()], ["2026-12-21", "2026-10-05"])
        self.assertEqual([(self.folder / v["file"]).read_bytes() for v in self.versions()], [b"%PDF two", b"%PDF one"])
        self.assertEqual(self.versions()[0]["file"], "Quotas/COC quota men/2026-12-21 coc-2024.pdf")
        # the same file with another ETag: no second version
        same, _ = self.run_update(b"%PDF two", "c", "Tue, 22 Dec 2026 09:58:24 GMT")
        self.assertEqual((same["new"], len(self.versions())), ([], 2))
        # two versions of one day
        self.run_update(b"%PDF three", "d", "Tue, 22 Dec 2026 10:58:24 GMT")
        self.run_update(b"%PDF four", "e", "Tue, 22 Dec 2026 11:58:24 GMT")
        self.assertEqual(len({v["file"] for v in self.versions()}), 4)

    def test_not_read(self):
        def refused(url, method="GET"):
            raise urllib.error.HTTPError(url, 404, "Not Found", None, None)
        result = documents.update(self.folder, self.log.append, refused, 0)
        self.assertEqual(result["failed"], ["Quotas/COC quota: men"])
        self.assertIn("FIS documents: not read: COC quota: men (HTTP Error 404: Not Found)", self.log)
        result, _ = self.run_update(b"<html>no PDF", "a", None)
        self.assertEqual((result["new"], result["failed"]), ([], ["Quotas/COC quota: men"]))

    def test_wayback(self):
        self.run_update(b"%PDF new", "a", "Mon, 21 Dec 2026 09:58:24 GMT")
        copies = {"20251005095346": gzip.compress(b"%PDF old"), "20261222000000": b"%PDF new"}
        asked = []

        def get(url, method="GET"):
            asked.append(url)
            if "/cdx/" in url:
                return "\n".join(copies).encode(), {}
            return copies[url.split("/web/")[1][:14]], {}
        self.assertEqual(documents.wayback(self.folder, self.log.append, get, 0), 1)
        self.assertEqual([(v["date"], v["source"]) for v in self.versions()],
                         [("2026-12-21", "FIS"), ("2025-10-05", "web.archive.org")])
        asked.clear()
        self.assertEqual(documents.wayback(self.folder, self.log.append, get, 0), 0)
        self.assertEqual(len(asked), 1)   # only the list: the copies are known

    def test_wayback_stops_when_refused(self):
        asked = []

        def get(url, method="GET"):
            asked.append(url)
            raise urllib.error.URLError(ConnectionRefusedError(10061, "refused"))
        with mock.patch.object(documents, "LINKS", [("G", [("a", "a.pdf"), ("b", "b.pdf")])]):
            self.assertEqual(documents.wayback(self.folder, self.log.append, get, 0), 0)
        self.assertEqual(len(asked), 1)

    def test_pages(self):
        self.run_update(b"%PDF one", "a", "Mon, 05 Oct 2026 09:58:24 GMT")
        root = Path(self.directory.name)
        app = web.create_app(root / "sie.db", root / "pdf-archive", require_login=False)
        import json
        status, _, body = get_page(app, "/api/documents")
        quota, page = json.loads(body)["groups"][0]["links"]
        self.assertEqual((status, quota["url"], page["versions"]), (200, URL, []))
        status, headers, body = get_page(app, f"/document/{quota['versions'][0]['id']}")
        self.assertEqual((status, headers["content-type"], body), (200, "application/pdf", b"%PDF one"))
        self.assertTrue(headers["content-disposition"].startswith("inline"))
        self.assertEqual(get_page(app, "/document/index.json")[0], 404)


if __name__ == "__main__":
    unittest.main()
