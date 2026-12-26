"""Check the pinned SEO source and optionally one built HTML page, offline.

Run from the repository root with Python 3.10+. No project code is executed.
Re-review the baseline if any pinned source changes. This is not a deploy gate.
"""
import argparse
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

# Original SEO baseline. RC44 updates the reviewed seller guide and template pins.
BASE = 'b666d4b146aeeb1095ff0b2e89a3a5183eb0c64d'
PAGE = 'https://รับซื้อไอทีโคราช.com/รับซื้อ-playstation-โคราช'
SEO = 'src/components/SeoHead.astro'
BLOBS = {'src/components/IntakeTip.astro': '724d2d346d7bf49e3acdacf8ea7571b89ba3dc67',
 'src/components/SellerGuide.astro': '0281ab13dc5e8d9f769324341d19d55e16ec0284',
 'package.json': '898e65948ab0f57f49920763dff87a1bab139158',
 'src/components/SeoHead.astro': '4ee70bab428806d79f5bc7d82145cb14bcf2e760',
 'src/pages/[slug].astro': '2281406b41658138ca19573e9b6c5422595e5170',
 'src/utils/seo.ts': 'dcf737a4395e841a469f1c4ec6bc32ab9a933e58'}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def canonical_key(url):
    parts = urlsplit(url)
    require(parts.scheme == "https" and parts.hostname and
            parts.username is None and parts.port is None and
            "?" not in url and "#" not in url, "invalid canonical")
    path = parts.path or "/"
    require(not re.search(r"%(?![\da-f]{2})|%2f|%5c", path, re.I), "encoded separator or malformed URL")
    return parts.hostname.encode("idna").decode(), unquote(path, errors="strict")


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.titles = []
        self.in_title = False
        self.in_head = False
        self.hidden = 0
        self.svg = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("template", "noscript"):
            self.hidden += 1
        if self.hidden:
            return
        if tag == "svg":
            self.svg += 1
        if tag == "head":
            self.in_head = True
        if tag == "body":
            self.in_head = False
        if tag == "title" and self.in_head and not self.svg:
            self.titles.append("")
            self.in_title = True
        self.tags.append((tag, dict(attrs), self.in_head))

    def handle_data(self, data):
        if self.in_title:
            self.titles[-1] += data

    def handle_endtag(self, tag):
        if tag in ("template", "noscript") and self.hidden:
            self.hidden -= 1
            return
        if self.hidden:
            return
        if tag == "svg" and self.svg:
            self.svg -= 1
        if tag == "title":
            self.in_title = False
        if tag == "head":
            self.in_head = False


def check_html(html):
    doc = Document()
    doc.feed(html)
    doc.close()
    refs = [(a.get("href") or "", head) for tag, a, head in doc.tags
            if tag == "link" and "canonical" in (a.get("rel") or "").lower().split()]
    target = canonical_key(PAGE)
    require(len(refs) == 1 and refs[0][1] and canonical_key(refs[0][0]) == target, "canonical mismatch")
    require(len(doc.titles) == 1 and doc.titles[0].strip(), "missing or duplicate page title")
    require(sum(tag == "h1" for tag, _, _ in doc.tags) == 1, "expected one H1")
    require(not any(t == "base" for t, _, _ in doc.tags), "base URL needs manual review")
    ids = [a["id"] for _, a, _ in doc.tags if a.get("id")]
    paths = set()
    anchors = 0
    for tag, a, _ in doc.tags:
        if tag == "meta" and (a.get("name") or "").strip().lower() in ("robots", "googlebot"):
            require(not re.search(r"\b(noindex|none)\b", a.get("content") or "", re.I), "robots excludes page")
        if tag == "a" and a.get("href"):
            u = urlsplit(urljoin(PAGE, a["href"]))
            if u.hostname and u.hostname.encode("idna").decode() == target[0]:
                path = unquote(u.path or "/")
                if path != target[1]:
                    paths.add(path)
                elif u.fragment:
                    require(ids.count(unquote(u.fragment)) == 1, "missing or duplicate anchor")
                    anchors += 1
    return {"internal_paths": len(paths), "anchors": anchors}


def check_source(root):
    sources = {}
    for name, expected in BLOBS.items():
        path = (root / name).resolve()
        require(path.is_relative_to(root.resolve()), "source outside repository")
        raw = path.read_bytes()
        blob = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
        require(blob == expected, "review changed source: " + name)
        sources[name] = raw.decode()
    require(re.search(r'<link\s+rel="canonical"', sources[SEO]), "canonical template")
    host, path = canonical_key(PAGE)
    require("absoluteUrl(resolvedPath)" in sources[SEO], "canonical source")
    require("canonical={entry.data.canonical ?? path}" in sources["src/pages/[slug].astro"], "route canonical")
    return {"source_blobs": len(sources), "base": BASE}


def self_test():
    link = f'<link rel="canonical" href="{PAGE}">'
    valid = f'<head>{link}<title>Page</title></head><body><h1 id="top">Page</h1><a href="#top">Top</a></body>'
    require(check_html(valid)["anchors"] == 1, "anchor count")
    check_html(valid + "<svg><title>Icon</title></svg>")
    check_html(valid + "<template><h1>Hidden</h1></template>")
    invalid = [
        valid + link, valid.replace(link, ""), valid.replace(PAGE, "https://example.invalid/"),
        valid.replace(PAGE, PAGE + "?utm_source=x"), valid.replace(link, "") + link,
        valid + '<meta name="Googlebot" content="NOINDEX,follow">',
        valid.replace("#top", "#missing"), valid + '<p id="top"></p>',
        valid.replace("<title>Page", "<title> "), valid + "<h1>Extra</h1>",
        valid + '<base href="/">', valid.replace("<title>Page</title>", "<svg><title>Icon</title></svg>"),
    ]
    for index, sample in enumerate(invalid):
        try:
            check_html(sample)
        except ValueError:
            continue
        raise AssertionError(f"invalid fixture accepted: {index}")
    return len(invalid) + 3


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--html", type=Path, help="built HTML for " + PAGE)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    result = check_source(Path.cwd())
    result["html"] = check_html(args.html.read_text(encoding="utf-8")) if args.html else "UNVERIFIED"
    if args.self_test:
        result["synthetic_checks"] = self_test()
    print(json.dumps(result))
