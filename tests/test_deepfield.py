"""Contract, standalone build and Story Studio compatibility for Deepfield."""

from pathlib import Path
import shutil
import subprocess

import pytest

from app import create_app
from scripts.deepfield import build_editor
from scripts.freeze import freeze

ROOT = Path(__file__).resolve().parents[1]


def test_publisher_is_self_contained_and_reproducible(tmp_path):
    editor = build_editor()
    with create_app().test_client() as client:
        assert client.get("/deepfield.html").text == editor
        assert 'href="/deepfield.html"' in client.get("/story").text
    site = freeze(tmp_path / "pages")
    assert (site / "deepfield.html").read_text() == editor
    assert 'href="../deepfield.html"' in (site / "story/index.html").read_text()
    assert '<script src=' not in editor
    assert 'fetch(' not in editor
    assert 'url(http' not in editor
    assert editor.count('data:font/woff2;base64,') == 2
    assert 'SIL OPEN FONT LICENSE' in editor
    assert 'deepfield:complete' in editor
    assert 'deepfield:draft' in editor


@pytest.fixture(scope="module")
def publisher():
    if not shutil.which("node"):
        pytest.skip("Node.js needed for client-side tests")
    sources = [
        "static/js/kit.js", "static/js/worlds.js", "static/js/story.js", "deepfield/mission.js", "deepfield/reader.js",
    ]
    scripts = "\n".join((ROOT / name).read_text() for name in sources)
    prelude = """
    const assert = require("node:assert/strict");
    const image = "data:image/jpeg;base64,QUJD";
    const audio = "data:audio/wav;base64,QUJD";
    const source = {
      version:1, name:"Orbit", seed:35, extra:"INTERNAL_ONLY",
      discover:{ name:"Orbit c", period:3.2, depth:0.01315, duration:3.84, holdout:null, repeats:9, image },
      listen:{ frequency:142.002070, code:"AC-109", message:"Signal decoded", image, audio },
      land:{ title:"Ridge", elevation:-319, image, sites:[{name:"Delta", x:.47, y:.56}] },
    };
    """

    def run(body):
        subprocess.run(
            ["node"], text=True, input=prelude + scripts + "\n(async () => {" + body + "})();",
            check=True, timeout=10,
        )

    return run


def test_interpretation_preserves_measurements_and_validates_attachments(publisher):
    publisher("""
      const mission = expedition(source);
      const [cover, transit, signal, landing] = mission.chapters;
      assert.equal(cover.metrics[1][1], "142.002070 MHz");
      assert.equal(transit.metrics[1][1], "1.315%");
      assert.equal(transit.metrics[3][1], "—");
      assert.equal(signal.audio, audio);
      assert.equal(signal.message, "Signal decoded");
      assert.equal(landing.image, image);
      assert.equal(landing.metrics[0][1], "-319 m");
      source.land.sites.push({ x:1.001, y:0, name:"Off map" });
      source.land.image = "https://example.org/tracker";
      source.listen.audio = "data:text/html;base64,QUJD";
      const checked = expedition(source).chapters;
      assert.equal(checked[3].sites.length, 1);
      assert.equal(checked[3].image, "");
      assert.equal(checked[2].audio, "");
      assert(!JSON.stringify(mission).includes("INTERNAL_ONLY"));
      assert.equal(expedition({}).chapters[0].metrics[1][1], "—");
    """)


def test_draft_roundtrip_and_story_import(publisher):
    publisher("""
      const mission = expedition(source);
      const draft = initialEdits(mission);
      draft.chapter = 3;
      draft.world = "frost";
      draft.notes[0] = "Our original landing site";
      draft.chapters[0].title = "A new record";
      const restored = initialEdits(mission, JSON.parse(JSON.stringify(draft)));
      assert.deepEqual(restored, draft);
      const book = applyEdits(mission, restored);
      const story = await readStory(JSON.stringify(asStoryProject(book)));
      assert.equal(story.chapters.length, 4);
      assert.equal(story.chapters[0].media, "frost");
      assert.equal(story.chapters[1].photo, image);
      assert.equal(story.chapters[3].pins[0].note, draft.notes[0]);
      assert.equal(story.chapters[3].pins[0].x, 47);
      assert.equal(mission.chapters[0].title, "Orbit c");
    """)


def test_export_is_inert_until_reader_starts(publisher):
    publisher(r"""
      const mission = expedition(source);
      const draft = initialEdits(mission);
      draft.chapters[0].title = "</title><script>bad()</script>";
      draft.notes[0] = "</script><img src=x>";
      const html = portableExpedition(applyEdits(mission, draft), { style:"", pages:"", license:"" });
      assert.equal((html.match(/<\/script>/g) || []).length, 1);
      assert(!html.includes("INTERNAL_ONLY"));
      assert(!html.includes("<img src=x>"));
      assert(!html.includes("postMessage"));
      assert(html.includes(audio));
      new Function(html.split("<script>")[1].split("</script>")[0]);
    """)
