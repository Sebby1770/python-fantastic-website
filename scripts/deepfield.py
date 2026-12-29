"""Build the standalone Deepfield publisher with no external assets."""

from base64 import b64encode
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "deepfield"
FONTS = ROOT / "static" / "fonts"


def typography(book: bool = False) -> tuple[str, str]:
    fonts = (
        ("DM Sans", "normal", "100 1000", "dm-sans-latin-wght-normal.woff2"),
        ("Newsreader", "italic", "400", "newsreader-latin-400-italic.woff2"),
    )
    if book:
        fonts += (("Newsreader", "normal", "400", "newsreader-latin-400-normal.woff2"),)
    faces = []
    for family, style, weight, filename in fonts:
        encoded = b64encode((FONTS / filename).read_bytes()).decode("ascii")
        faces.append(
            f'@font-face{{font-family:"{family}";font-style:{style};font-weight:{weight};'
            f'src:url(data:font/woff2;base64,{encoded})}}'
        )
    licenses = "\n".join((FONTS / name).read_text(encoding="utf-8")
                         for name in ("dm-sans.txt", "newsreader.txt"))
    return "\n".join(faces), escape(licenses)


def build_book() -> str:
    """Build the offline ocean book editor with a self-contained reader."""
    def read(name: str) -> str:
        return (SOURCE / "ocean" / name).read_text(encoding="utf-8")

    faces, licenses = typography(book=True)
    core = "\n".join(read(name) for name in ("record.js", "drawing.js", "animals.js", "scenes.js", "music.js", "reader.js"))
    editor = read("editor.js")
    if "</script" in (core + editor).lower():
        raise ValueError("A storybook script contains an unescaped script terminator")
    return (
        read("book.html")
        .replace("{{STYLE}}", faces + "\n" + read("book.css"))
        .replace("{{LICENSES}}", licenses)
        .replace("{{CORE}}", core)
        .replace("{{EDITOR}}", editor)
    )


def build_film() -> str:
    """Build the Skyborne studio and embed its portable film player."""
    def read(name: str) -> str:
        return (SOURCE / "sky" / name).read_text(encoding="utf-8")

    faces, licenses = typography(book=True)
    core = "\n".join(read(name) for name in (
        "model.js", "music.js", "scenery.js", "aircraft.js", "film.js", "player.js",
    ))
    video = (ROOT / "static" / "js" / "webm.js").read_text(encoding="utf-8")
    editor = video + "\n" + read("editor.js")
    if "</script" in (core + editor).lower():
        raise ValueError("A travel film script contains an unescaped script terminator")
    return (
        read("sky.html")
        .replace("{{STYLE}}", faces + "\n" + read("sky.css"))
        .replace("{{LICENSES}}", licenses)
        .replace("{{CORE}}", core)
        .replace("{{EDITOR}}", editor)
    )


def build_editor() -> str:
    def read(name: str) -> str:
        return (SOURCE / name).read_text(encoding="utf-8")

    faces, licenses = typography()
    scripts = [(ROOT / "static/js/worlds.js").read_text(encoding="utf-8")]
    scripts.append((ROOT / "static/js/webm.js").read_text(encoding="utf-8"))
    scripts.extend(read(name) for name in ("mission.js", "example.js", "reader.js", "score.js", "frames.js", "cinema.js", "collection.js", "models.js", "hall.js", "exhibition.js", "publisher.js"))
    if any("</script" in script.lower() for script in scripts):
        raise ValueError("A source file contains an unescaped script terminator")
    return (
        read("editor.html")
        .replace("{{READER_STYLE}}", faces + "\n" + read("reader.css") + "\n" + read("cinema.css") + "\n" + read("exhibition.css"))
        .replace("{{EDITOR_STYLE}}", read("editor.css"))
        .replace("{{LICENSES}}", licenses)
        .replace("{{PAGES}}", read("pages.html"))
        .replace("{{SCRIPTS}}", "\n".join(scripts))
    )


if __name__ == "__main__":
    dest = ROOT / "docs" / "deepfield.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(build_editor(), encoding="utf-8")
    (dest.parent / "ocean.html").write_text(build_book(), encoding="utf-8")
    (dest.parent / "sky.html").write_text(build_film(), encoding="utf-8")
    print(f"Built {dest}")
