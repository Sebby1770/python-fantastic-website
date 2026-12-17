"""Exercise the exact JavaScript renderer and inspect exported files independently."""

import io
import json
from pathlib import Path
import shutil
import subprocess
from xml.etree import ElementTree
from zipfile import ZipFile

import pytest

from app import create_app
from scripts.freeze import freeze
from studio import contrast_ratio, palette_from_seed, type_scale

ROOT = Path(__file__).resolve().parents[1]


def test_flask_and_frozen_build_link_to_the_same_editor(tmp_path):
    with create_app().test_client() as client:
        assert 'href="/launch"' in client.get("/").text
        assert 'href="/launch"' in client.get("/lab").text
        response = client.get("/launch?seed=unique")
        assert response.status_code == 200
        assert "Download kit" in response.text
    site = freeze(tmp_path / "docs")
    assert 'href="launch/"' in (site / "index.html").read_text()
    assert 'href="../launch/"' in (site / "lab/index.html").read_text()
    html = (site / "launch/index.html").read_text()
    assert '/static/' not in html
    assert 'href="../lab/"' in html
    assert 'sandbox=""' in html
    for filename in ("lab.js", "kit.js", "archive.js", "launch.js"):
        assert f'src="../js/{filename}"' in html
        assert (site / "js" / filename).read_bytes() == (ROOT / "static/js" / filename).read_bytes()


@pytest.fixture(scope="module")
def renderer():
    if not shutil.which("node"):
        pytest.skip("Node.js needed to exercise the browser renderer")
    engine = "\n".join((ROOT / "static/js" / name).read_text()
                       for name in ("lab.js", "kit.js", "archive.js"))
    prelude = """
    const crypto = require("node:crypto").webcrypto;
    const assert = require("node:assert/strict");
    """

    def execute(script):
        code = prelude + engine + "\n(async () => {" + script + "})();"
        result = subprocess.run(["node", "-e", code], check=True, timeout=20, capture_output=True)
        return result.stdout

    return execute


def test_launch_archive_round_trip(renderer):
    output = renderer("""
      const project = kitExample("?seed=design&base=18&ratio=perfect-fifth&pair=0,1&locks=0:909090,1:909090");
      project.copy.name = "A & B 海";
      project.copy.headline = "Test <script>alert('x')</script>";
      project.copy.href = "https://example.com/signup?a=1&b=2";
      const kit = await buildKit(project);
      assert(kit.corrected);
      assert(kit.score >= 4.5);
      const reopened = await buildKit(readProject(kit.files["project.json"]));
      assert.deepEqual(kit, reopened);
      const zip = kitArchive({ ...kit.files, "binary.png": new Uint8Array([0, 255, 127, 10]) });
      process.stdout.write(Buffer.from(await zip.arrayBuffer()));
    """)
    with ZipFile(io.BytesIO(output)) as archive:
        assert archive.testzip() is None
        assert set(archive.namelist()) == {
            "index.html", "social.svg", "identity.svg", "logo.svg", "mark.svg", "favicon.svg",
            "artwork.svg", "project.json", "tokens.css", "binary.png",
        }
        assert archive.read("binary.png") == bytes([0, 255, 127, 10])
        page = archive.read("index.html").decode()
        assert "<script" not in page
        assert "&lt;script&gt;" in page
        assert 'href="https://example.com/signup?a=1&amp;b=2"' in page
        assert "A &amp; B 海" in page
        assert "data:image/svg+xml" in page
        assert "@media(max-width:720px)" in page
        tokens = archive.read("tokens.css").decode()
        assert tokens in page
        assert "--studio-1: #909090;" in tokens
        assert palette_from_seed("design")[2] in tokens
        assert f"--studio-type-5: {type_scale(18, 1.5)[5]}px;" in tokens
        ink = tokens.split("--studio-text: ")[1].split(";")[0]
        assert contrast_ratio(ink, "#909090") >= 4.5
        for name in archive.namelist():
            if name.endswith(".svg"):
                root = ElementTree.fromstring(archive.read(name))
                assert root.tag == "{http://www.w3.org/2000/svg}svg"
                if name == "social.svg":
                    assert root.get("viewBox") == "0 0 1200 630"
        project = json.loads(archive.read("project.json"))
        assert project["copy"]["name"] == "A & B 海"


def test_directions_and_variations_change_the_art(renderer):
    renderer("""
      const artworks = new Set();
      const project = kitExample();
      project.copy.headline = "海".repeat(72);
      project.copy.name = "W".repeat(32);
      for (const style of KIT_STYLES) {
        project.style = style;
        for (const variant of [0, 1, 999]) {
          project.variant = variant;
          const kit = await buildKit(project);
          artworks.add(kit.files["artwork.svg"]);
          assert(!kit.files["social.svg"].includes("NaN"));
          assert(kit.files["identity.svg"].includes("FOREGROUND"));
        }
      }
      assert.equal(artworks.size, 9);
      for (const shade of ["#fff", "#000", "#888", "#757575", "#abcdef"]) {
        assert(passesAa(readableInk(shade, shade), shade));
      }
    """)


def test_import_rejects_unknown_fields_and_unsafe_link_schemes(renderer):
    renderer("""
      assert.equal(kitLink("javascript:alert(1)"), "");
      assert.equal(kitLink("http://127.0.0.1:8731/postcard.html"), "http://127.0.0.1:8731/postcard.html");
      assert.equal(kitLink("http://127.0.0.1.example.org"), "");
      assert.equal(kitLink("http://example.org"), "");
      assert.equal(kitLink("https://user:pass@example.org"), "");
      assert.equal(kitLink("mailto:test@example.org"), "mailto:test@example.org");
      assert.equal(kitLink("data:text/html,example"), "");
      const project = kitExample();
      project.copy.href = "javascript:alert(1)";
      assert(!(await buildKit(project)).files["index.html"].includes("javascript:"));
      const valid = JSON.parse(writeProject(project));
      for (const invalid of [{ format: "other" }, { style: "<script>" }, { copy: {} },
                              { variant: -1 }, { lab: [] }, { variant: 0.5 }]) {
        assert.throws(() => readProject(JSON.stringify({ ...valid, ...invalid })));
      }
      const restored = readProject(JSON.stringify({ ...valid, markup: "bad" }));
      assert(!Object.hasOwn(restored, "markup"));
    """)
