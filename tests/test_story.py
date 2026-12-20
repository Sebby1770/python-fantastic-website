"""Test the portable reader, document boundary and connections to other studios."""

from pathlib import Path
import shutil
import subprocess

import pytest

from app import create_app
from scripts.freeze import freeze

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ["lab", "kit", "motion", "worlds", "object", "reader", "story"]


def test_story_editor_and_frozen_subpaths(tmp_path):
    with create_app().test_client() as client:
        assert client.get("/story?view=worlds").status_code == 200
        assert 'href="/story?from=kit"' in client.get("/launch").text
        assert 'href="/story?from=motion"' in client.get("/motion").text
    site = freeze(tmp_path / "site")
    html = (site / "story/index.html").read_text()
    assert 'sandbox="allow-scripts"' in html
    assert "/static/" not in html
    assert 'href="../story/?from=kit"' in (site / "launch/index.html").read_text()
    assert 'href="../story/?from=motion"' in (site / "motion/index.html").read_text()
    assert 'href="../../story/"' in (site / "work/meridian/index.html").read_text()
    assets = [f"js/{name}.js" for name in SCRIPTS + ["story-editor"]]
    for filename in assets + ["css/reader.css", "css/story.css", "fonts/dm-sans.txt"]:
        assert f'"../{filename}"' in html
        assert (site / filename).read_bytes() == (ROOT / "static" / filename).read_bytes()


@pytest.fixture(scope="module")
def engine():
    if not shutil.which("node"):
        pytest.skip("Node.js needed for the browser code")
    scripts = "\n".join((ROOT / f"static/js/{name}.js").read_text() for name in SCRIPTS)

    def run(body):
        code = (
            'const assert = require("node:assert/strict");\n'
            'const crypto = require("node:crypto").webcrypto;\n' +
            scripts + "\n(async () => {" + body + "})();"
        )
        subprocess.run(["node"], input=code, text=True, check=True, timeout=25)

    return run


def test_templates_and_raster_roundtrip(engine):
    engine("""
      for (const mode of ["worlds", "camera"]) {
        const story = storyTemplate(mode);
        assert.deepEqual(await readStory(JSON.stringify(story)), story);
        assert(story.chapters.every(c => c.pins.length > 0));
      }
      const story = storyTemplate();
      Object.assign(story.chapters[0], { media: "photo", photo: "data:image/png;base64,AAAA", alt: "Hill" });
      assert.deepEqual(await readStory(JSON.stringify(story)), story);
      assert.equal(displayStory(story).chapters[0].alt, "Hill");
      story.chapters[0].media = "camera";
      assert.equal(displayStory(story).chapters[0].photo, "");
    """)


def test_story_rejects_untrusted_project_fields(engine):
    engine("""
      const story = storyTemplate();
      for (const changes of [
        { title: "a".repeat(61) }, { media: "toString" }, { transition: "CSS" },
        { angle: 372 }, { pins: Array(6).fill(story.chapters[0].pins[0]) },
        { media: "photo", photo: "https://example.com/pixel" },
        { media: "photo", photo: "data:image/svg+xml;base64,AAAA" }
      ]) {
        const invalid = { ...story, chapters: [{ ...story.chapters[0], ...changes }] };
        await assert.rejects(readStory(JSON.stringify(invalid)));
      }
      await assert.rejects(readStory(JSON.stringify({ ...story, chapters: [] })));
      await assert.rejects(readStory(JSON.stringify({ ...story, accent: "red" })));
    """)


def test_story_imports_kit_and_motion(engine):
    engine("""
      const kit = kitExample("?seed=test&locks=2:152c74");
      kit.style = "orbit";
      kit.copy.href = "https://example.com/waitlist";
      const fromKit = await readStory(writeProject(kit));
      assert.equal(fromKit.brand.style, "orbit");
      assert.equal(fromKit.accent, "#152c74");
      assert.equal(fromKit.href, kit.copy.href);
      const film = filmFromKit(kit);
      film.scenes.reverse();
      film.scenes[0].text = "Join the club";
      const story = await readStory(writeFilm(film));
      assert.equal(story.chapters[0].title, "Join the club");
      assert.equal(story.cta, "Join the club");
      assert.deepEqual(await readStory(JSON.stringify(story)), story);
    """)


def test_reader_is_standalone_and_escapes_copy(engine):
    engine(r"""
      const story = storyTemplate();
      story.name = "</title><script>bad()";
      story.chapters[0].pins[0].note = "</script><script>bad()</script>";
      story.cta = "Apply";
      story.href = "javascript:bad()";
      const assets = { font: "AAAA", license: "Copyright", css: "body{}" };
      const html = storyHTML(story, assets);
      assert.equal((html.match(/<\/script>/g) || []).length, 1);
      assert(!html.includes("javascript:"));
      assert(!html.includes("src="));
      assert(!html.includes("fetch("));
      assert(html.includes("data:font/woff2;base64,AAAA"));
      new Function(html.split("<script>")[1].split("</script>")[0]);
      story.href = "https://example.com/ok";
      assert.equal(displayStory(story).href, story.href);
    """)
