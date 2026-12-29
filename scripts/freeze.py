from __future__ import annotations

import re
import sys
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app import JOURNAL, WORK, create_app  # noqa: E402

DOCS = ROOT / "docs"
STATIC = ROOT / "static"
PAGES_ORIGIN = "https://sebby1770.github.io/python-fantastic-website"


def rewrite_urls(html: str, depth: int) -> str:
    prefix = "../" * depth
    html = html.replace("/static/", prefix)
    html = re.sub(r'\b(href|action)="/journal/([a-z0-9-]+)"', rf'\1="{prefix}journal/\2/"', html)
    html = re.sub(r'\b(href|action)="/journal"', rf'\1="{prefix}journal/"', html)
    html = re.sub(r'\b(href|action)="/work/([a-z0-9-]+)"', rf'\1="{prefix}work/\2/"', html)
    html = re.sub(r'\b(href|action)="/lab(?=[?"#])', rf'\1="{prefix}lab/', html)
    html = re.sub(r'\bhref="/motion(?=[?"#])', rf'href="{prefix}motion/', html)
    html = re.sub(r'\bhref="/story(?=[?"#])', rf'href="{prefix}story/', html)
    html = html.replace('href="/deepfield.html', f'href="{prefix}deepfield.html')
    html = html.replace('href="/ocean.html', f'href="{prefix}ocean.html')
    html = html.replace('href="/sky.html', f'href="{prefix}sky.html')
    html = html.replace('href="/launch"', f'href="{prefix}launch/"')
    html = html.replace('href="/#', f'href="{prefix}index.html#')
    html = re.sub(r'\bhref="/"', f'href="{prefix}index.html"', html)
    return re.sub(r"(?m)^[ \t]+$", "", html)


def sitemap_locs() -> list[str]:
    locs = [
        f"{PAGES_ORIGIN}/",
        f"{PAGES_ORIGIN}/lab/",
        f"{PAGES_ORIGIN}/launch/",
        f"{PAGES_ORIGIN}/motion/",
        f"{PAGES_ORIGIN}/story/",
        f"{PAGES_ORIGIN}/deepfield.html",
        f"{PAGES_ORIGIN}/ocean.html",
        f"{PAGES_ORIGIN}/sky.html",
        f"{PAGES_ORIGIN}/journal/",
    ]
    locs.extend(f"{PAGES_ORIGIN}/work/{item.slug}/" for item in WORK)
    locs.extend(f"{PAGES_ORIGIN}/journal/{post.slug}/" for post in JOURNAL)
    return locs


def write_sitemap(dest: Path) -> None:
    rows = "\n".join(f"  <url>\n    <loc>{loc}</loc>\n  </url>" for loc in sitemap_locs())
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{rows}\n"
        "</urlset>\n"
    )
    (dest / "sitemap.xml").write_text(xml, encoding="utf-8")


def write_robots(dest: Path) -> None:
    (dest / "robots.txt").write_text(
        "User-agent: *\n"
        "Allow: /\n"
        "\n"
        f"Sitemap: {PAGES_ORIGIN}/sitemap.xml\n",
        encoding="utf-8",
    )


def xml_text(value: str) -> str:
    return (
        value.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


def write_feed(dest: Path) -> None:
    items = []
    for post in JOURNAL:
        link = f"{PAGES_ORIGIN}/journal/{post.slug}/"
        items.append(
            "    <item>\n"
            f"      <title>{xml_text(post.title)}</title>\n"
            f"      <link>{xml_text(link)}</link>\n"
            f"      <description>{xml_text(post.dek)}</description>\n"
            "    </item>"
        )
    body = "\n".join(items)
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0">\n'
        "  <channel>\n"
        "    <title>Asteria Studio Journal</title>\n"
        f"    <link>{PAGES_ORIGIN}/journal/</link>\n"
        "    <description>Notes from Asteria Studio on color, type, contrast, and the systems behind the work.</description>\n"
        f"{body}\n"
        "  </channel>\n"
        "</rss>\n"
    )
    (dest / "feed.xml").write_text(xml, encoding="utf-8")


def freeze(dest: Path | None = None) -> Path:
    dest = dest or DOCS
    if dest.is_symlink():
        raise ValueError("Refusing to replace a symlink")
    dest = dest.resolve()
    if dest == ROOT or dest in ROOT.parents:
        raise ValueError("Refusing to replace the project root or a parent")
    if dest.exists() and any(dest.iterdir()) and not (dest / ".nojekyll").is_file():
        raise ValueError("Refusing to replace an unrelated directory")
    dest.parent.mkdir(parents=True, exist_ok=True)
    # Keep the previous build intact if any template, asset or route fails.
    with TemporaryDirectory(dir=dest.parent) as temp:
        staging = Path(temp) / "build"
        previous = Path(temp) / "previous"
        staging.mkdir()
        _render_site(staging)
        if dest.exists():
            dest.rename(previous)
        try:
            staging.rename(dest)
        except OSError:
            if previous.exists():
                previous.rename(dest)
            raise
    return dest


def _render_site(dest: Path) -> None:
    for folder in ("css", "js", "img", "fonts"):
        source = STATIC / folder
        if source.exists():
            copytree(source, dest / folder)

    (dest / ".nojekyll").write_text("", encoding="utf-8")
    (dest / "lab.js").write_text((STATIC / "js" / "lab.js").read_text(encoding="utf-8"), encoding="utf-8")

    pages = [
        ("/", dest / "index.html", 0),
        ("/lab", dest / "lab" / "index.html", 1),
        ("/launch", dest / "launch" / "index.html", 1),
        ("/motion", dest / "motion" / "index.html", 1),
        ("/story", dest / "story" / "index.html", 1),
        ("/journal", dest / "journal" / "index.html", 1),
    ]
    for item in WORK:
        pages.append((f"/work/{item.slug}", dest / "work" / item.slug / "index.html", 2))
    for post in JOURNAL:
        pages.append((f"/journal/{post.slug}", dest / "journal" / post.slug / "index.html", 2))

    app = create_app()
    app.config["FROZEN"] = True
    with app.test_client() as client:
        for url, path, depth in pages:
            response = client.get(url)
            if response.status_code != 200:
                raise RuntimeError(f"Failed to freeze {url}: {response.status_code}")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(rewrite_urls(response.get_data(as_text=True), depth), encoding="utf-8")

    from scripts.deepfield import build_book, build_editor, build_film
    (dest / "deepfield.html").write_text(build_editor(), encoding="utf-8")
    (dest / "ocean.html").write_text(build_book(), encoding="utf-8")
    (dest / "sky.html").write_text(build_film(), encoding="utf-8")
    write_sitemap(dest)
    write_robots(dest)
    write_feed(dest)


def main() -> None:
    target = freeze()
    print(f"Froze site to {target}")


if __name__ == "__main__":
    main()
