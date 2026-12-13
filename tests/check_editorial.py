"""Independent static verification of committed editorial artifacts (stdlib only)."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from email.utils import parsedate_to_datetime
import binascii
import json
import struct
import unittest
import xml.etree.ElementTree as ET
import zlib

ROOT = Path(__file__).resolve().parents[1]
CAT = json.loads((ROOT / "_editorial/catalog.json").read_text(encoding="utf-8"))
BASE = CAT["site"]["base_url"]
PUBS = CAT["publications"]
MANIFEST = json.loads((ROOT / "_editorial/generated.json").read_text(encoding="utf-8"))
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}


class Document(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.links = []
        self.tags = []
        self.meta = {}
        self.canonicals = []
        self.feeds = []
        self.h1 = 0
        self.main_nav_count = 0
        self.in_main_nav = False
        self.main_nav_links = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "nav" and a.get("aria-label") == "Main navigation":
            self.main_nav_count += 1
            self.in_main_nav = True
        if tag == "a" and self.in_main_nav:
            self.main_nav_links.append(a.get("href"))
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "h1":
            self.h1 += 1
        for key in ("href", "src"):
            if key in a:
                self.links.append(a[key])
        if tag == "a" and a.get("rel") == "tag":
            self.tags.append(a["href"])
        if tag == "meta":
            key = a.get("property", a.get("name"))
            if key:
                self.meta.setdefault(key, []).append(a.get("content", ""))
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href"))
        if tag == "link" and a.get("type") == "application/rss+xml":
            self.feeds.append(a.get("href"))

    def handle_endtag(self, tag):
        if tag == "nav" and self.in_main_nav:
            self.in_main_nav = False


def html_url(path):
    return BASE + path.removesuffix("index.html")


def png_pixels(path):
    raw = path.read_bytes()
    assert raw[:8] == b"\x89PNG\r\n\x1a\n", path
    offset = 8
    chunks = []
    while offset < len(raw):
        assert offset + 12 <= len(raw), path
        length = struct.unpack_from(">I", raw, offset)[0]
        end = offset + 8 + length
        assert end + 4 <= len(raw), path
        name = raw[offset + 4:offset + 8]
        payload = raw[offset + 8:end]
        crc = struct.unpack_from(">I", raw, end)[0]
        assert binascii.crc32(name + payload) & 0xFFFFFFFF == crc, (path, name)
        chunks.append((name, payload))
        offset = end + 4
    assert chunks[0][0] == b"IHDR" and chunks[-1] == (b"IEND", b""), path
    width, height, depth, kind, comp, filt, interlace = struct.unpack(">IIBBBBB", chunks[0][1])
    assert (width, height, depth, kind, comp, filt, interlace) == (1200, 630, 8, 3, 0, 0, 0), path
    palette = next(data for name, data in chunks if name == b"PLTE")
    assert len(palette) % 3 == 0 and 0 < len(palette) <= 768
    pixels = zlib.decompress(b"".join(data for name, data in chunks if name == b"IDAT"))
    assert len(pixels) == (width + 1) * height, path
    rows = [pixels[y * (width + 1):(y + 1) * (width + 1)] for y in range(height)]
    assert all(row[0] == 0 and max(row[1:]) < len(palette) // 3 for row in rows), path
    colors = Counter(v for row in rows for v in row[1:])
    assert len(colors) >= 5 and colors[0] < width * height, path
    return pixels


class EditorialChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.docs = {path: Document(ROOT / path) for path in MANIFEST if path.endswith(".html")}

    def test_manifest(self):
        self.assertEqual(len(MANIFEST), len(set(MANIFEST)))
        for path in MANIFEST:
            self.assertTrue((ROOT / path).is_file(), path)

    def test_html_structure_and_local_links(self):
        for path, doc in self.docs.items():
            current = html_url(path)
            self.assertEqual(doc.h1, 1, path)
            self.assertEqual(len(doc.ids), len(set(doc.ids)), path)
            if path == "404.html":
                self.assertEqual(doc.canonicals, [])
                self.assertIn("noindex, follow", doc.meta.get("robots", []))
            else:
                self.assertEqual(doc.canonicals, [current], path)
            self.assertEqual([urljoin(current, link) for link in doc.feeds], [BASE + "feed.xml"], path)
            for link in doc.links:
                if link.startswith(("data:", "mailto:")):
                    continue
                absolute = urljoin(current, link)
                if not absolute.startswith(BASE):
                    continue
                parts = urlsplit(absolute)
                relative = unquote(parts.path[len(urlsplit(BASE).path):])
                if not relative or relative.endswith("/"):
                    relative += "index.html"
                target = (ROOT / relative).resolve()
                self.assertTrue(target.is_relative_to(ROOT) and target.is_file(), (path, link))
                if parts.fragment:
                    self.assertIn(unquote(parts.fragment), self.docs[relative].ids, (path, link))

    def test_consistent_main_navigation(self):
        expected = [BASE + "#radar", BASE + "#investigations",
                    BASE + "topics/", BASE + "search/", BASE + "#manifesto", "https://x.com/BugNaR0k"]
        for path, doc in self.docs.items():
            self.assertEqual(doc.main_nav_count, 1, path)
            self.assertEqual([urljoin(html_url(path), link)
                              for link in doc.main_nav_links], expected, path)

    def test_feed_and_sitemap(self):
        feed = ET.parse(ROOT / "feed.xml").getroot()
        self.assertEqual(feed.tag, "rss")
        self.assertEqual(feed.get("version"), "2.0")
        items = feed.findall("./channel/item")
        expected = {BASE + p["path"]: p for p in PUBS}
        self.assertEqual({i.findtext("link") for i in items}, set(expected))
        self.assertEqual(len(items), len(expected))
        for item in items:
            link = item.findtext("link")
            p = expected[link]
            self.assertEqual(item.findtext("guid"), link)
            self.assertEqual(item.findtext("title"), p["title"])
            self.assertEqual(parsedate_to_datetime(item.findtext("pubDate")).date().isoformat(), p["revisions"][0]["date"])
            self.assertEqual({e.text for e in item.findall("category")}, {CAT["topics"][t]["name"] for t in p["tags"]})
        sitemap = ET.parse(ROOT / "sitemap.xml")
        urls = [e.text for e in sitemap.findall("./s:url/s:loc", NS)]
        self.assertEqual(set(urls), {html_url(path) for path in self.docs if path != "404.html"})
        self.assertEqual(len(urls), len(set(urls)))

    def test_publication_metadata_sources_and_share_cards(self):
        seen_images = set()
        for p in PUBS:
            path = p["path"] + "index.html"
            doc = self.docs[path]
            current = html_url(path)
            expected_tags = {BASE + "topics/" + t + "/" for t in p["tags"]}
            self.assertEqual({urljoin(current, link) for link in doc.tags}, expected_tags, path)
            self.assertIn("revisions", doc.ids)
            self.assertIn("#revisions", doc.links)
            self.assertEqual(doc.meta["article:modified_time"], [p["revisions"][-1]["date"]])
            card = "assets/share/" + p["id"].lower() + ".png"
            self.assertEqual(doc.meta["og:image"], [BASE + card])
            self.assertEqual(doc.meta["twitter:image"], [BASE + card])
            self.assertEqual(doc.meta["twitter:card"], ["summary_large_image"])
            self.assertEqual(doc.meta["og:image:width"], ["1200"])
            self.assertEqual(doc.meta["og:image:height"], ["630"])
            self.assertTrue(doc.meta["og:image:alt"][0])
            self.assertTrue(doc.meta["twitter:image:alt"][0])
            pixels = png_pixels(ROOT / card)
            self.assertNotIn(pixels, seen_images)
            seen_images.add(pixels)
            for i, source in enumerate(p.get("sources", []), 1):
                self.assertIn(f"source-{i}", doc.ids)
                self.assertIn(source["url"], doc.links)
            for relation in p["related"]:
                target = next(q for q in PUBS if q["id"] == relation["id"])
                self.assertIn(BASE + target["path"], {urljoin(current, link) for link in doc.links})
            # Dossiers retain every original authored external evidence link.
            if p["source"].endswith(".html"):
                original = Document(ROOT / p["source"])
                expected_links = {link for link in original.links if link.startswith("https://")}
                self.assertTrue(expected_links.issubset(doc.links), path)

    def test_knowledge_graph_and_library(self):
        graph = json.loads((ROOT / "network/graph.json").read_text(encoding="utf-8"))
        nodes = {node["id"]: node for node in graph["nodes"]}
        self.assertEqual(len(nodes), len(graph["nodes"]))
        self.assertIn(graph["defaultId"], nodes)
        edges = {(frozenset((e["a"], e["b"])), e["type"]) for e in graph["edges"]}
        self.assertEqual(len(edges), len(graph["edges"]))
        expected = set()
        source_ids = {}
        # Independent FNV-1a derivation of the stable URL reference IDs.
        for p in PUBS:
            self.assertEqual(nodes[p["id"]]["kind"], "publication")
            for tag in p["tags"]:
                expected.add((frozenset((p["id"], "topic:" + tag)), "topic"))
            for relation in p["related"]:
                expected.add((frozenset((p["id"], relation["id"])), "related"))
            for source in p["sources"]:
                h = 2166136261
                for c in source["url"]:
                    h = ((h ^ ord(c)) * 16777619) & 0xFFFFFFFF
                ref = f"ref-{h:08x}"
                source_ids[source["url"]] = ref
                expected.add((frozenset((p["id"], ref)), "source"))
                self.assertIn(ref, self.docs["sources/index.html"].ids)
                self.assertIn(source["url"], self.docs["sources/index.html"].links)
        self.assertEqual(edges, expected)
        self.assertEqual({n["id"] for n in nodes.values() if n["kind"] == "source"}, set(source_ids.values()))
        self.assertTrue(all(a in nodes for edge, _ in edges for a in edge))
        for p in PUBS:
            exported = (ROOT / ("exports/" + p["id"].lower() + ".md")).read_text(encoding="utf-8")
            self.assertIn(BASE + p["path"], exported)
            self.assertTrue(all(s["url"] in exported for s in p["sources"]))
            self.assertNotIn("](#source-", exported)
        self.assertIn("66/66", (ROOT / "exports/inv-002.md").read_text(encoding="utf-8"))
        self.assertIn("198 800", (ROOT / "exports/inv-002.md").read_text(encoding="utf-8"))

    def test_static_runtime_budget(self):
        # Budget is a regression guard, not a Lighthouse score.
        for asset in ["assets/knowledge.js", "assets/knowledge.css", "assets/radar.js"]:
            self.assertLess((ROOT / asset).stat().st_size, 16000, asset)
        for path in self.docs:
            html = (ROOT / path).read_text(encoding="utf-8")
            self.assertNotIn(chr(0x2014), html, path)
            self.assertLess(len(html.encode("utf-8")), 150000, path)
            for link in self.docs[path].links:
                if link.startswith(("http://", "https://")):
                    continue
                # External executable resources are checked separately in the browser.
        for path in ["search/index.html", "network/index.html"]:
            self.assertIn("../assets/knowledge.js", self.docs[path].links)

    def test_topic_membership(self):
        for tag in {t for p in PUBS for t in p["tags"]}:
            path = "topics/" + tag + "/index.html"
            doc = self.docs[path]
            current = html_url(path)
            found = {urljoin(current, link) for link in doc.links}
            for p in PUBS:
                self.assertEqual(BASE + p["path"] in found, tag in p["tags"], (tag, p["id"]))


if __name__ == "__main__":
    unittest.main(verbosity=2)
