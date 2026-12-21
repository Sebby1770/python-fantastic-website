"""Regression tests for the same motion engine served by Flask and Pages."""

from pathlib import Path
import shutil
import subprocess

import pytest

from app import create_app
from scripts.freeze import freeze

ROOT = Path(__file__).resolve().parents[1]


def test_motion_entry_points_and_assets(tmp_path):
    with create_app().test_client() as client:
        assert 'href="/motion?from=kit"' in client.get("/launch").text
        page = client.get("/motion")
        assert page.status_code == 200
        assert 'aria-label="Playback position"' in page.text
    site = freeze(tmp_path / "site")
    assert 'href="../motion/?from=kit"' in (site / "launch/index.html").read_text()
    assert 'href="../../motion/"' in (site / "work/meridian/index.html").read_text()
    page = (site / "motion/index.html").read_text()
    assert "/static/" not in page
    assert 'href="../launch/"' in page
    for file in ("js/motion.js", "js/director.js", "js/webm.js", "js/trailer.js", "css/motion.css",
                 "fonts/dm-sans-latin-wght-normal.woff2", "fonts/dm-sans.txt"):
        assert f'"../{file}"' in page
        assert (site / file).read_bytes() == (ROOT / "static" / file).read_bytes()


@pytest.fixture(scope="module")
def motion():
    if not shutil.which("node"):
        pytest.skip("Node.js needed to exercise the browser renderer")
    engine = "\n".join((ROOT / "static/js" / name).read_text()
                       for name in ("lab.js", "kit.js", "motion.js", "webm.js", "trailer.js"))

    def execute(script):
        code = (
            'const assert = require("node:assert/strict");\n'
            'const crypto = require("node:crypto").webcrypto;\n'
            + engine + "\n(async () => {" + script + "})();"
        )
        subprocess.run(["node"], input=code, text=True, check=True, timeout=20, cwd=ROOT)

    return execute


def test_motion_kit_import_and_draft_roundtrip(motion):
    motion("""
      const kit = kitExample("?seed=launch&locks=0:bbbbbb,1:bbbbbb&pair=0,1");
      const film = readFilm(writeProject(kit));
      assert.deepEqual(film.scenes.map(s => s.text), Object.values(kit.copy).slice(0, 4));
      const brand = await motionIdentity(kit);
      const launch = await buildKit(kit);
      assert.deepEqual(brand.palette, launch.palette);
      for (const colors of Object.values(brand.tones)) assert(contrastRatio(...colors) >= 4.5);
      film.scenes.reverse();
      film.scenes[0].seconds = 7.5;
      film.sound = true;
      film.ratio = "9:16";
      assert.deepEqual(readFilm(writeFilm(film)), film);
      assert.equal(locateScene(film.scenes, 7.499).index, 0);
      assert.deepEqual(locateScene(film.scenes, 7.5), { index: 1, start: 7.5, elapsed: 0 });
      assert.equal(locateScene(film.scenes, 999).index, 3);
      const sample = readFilm(require("node:fs").readFileSync("examples/asteria-trailer.json", "utf8"));
      assert.equal(sample.kit.copy.name, "Asteria");
      assert(sample.sound);
    """)


def test_motion_rejects_invalid_projects(motion):
    motion("""
      const valid = JSON.parse(writeFilm(filmFromKit(kitExample())));
      for (const change of [{ seconds: .5 }, { seconds: 1.25 }, { seconds: 11 },
          { text: "a".repeat(181) }, { tone: "sepia" }, { type: "anything" }, { move: "bad" }]) {
        assert.throws(() => readFilm(JSON.stringify({ ...valid, scenes: [{ ...valid.scenes[0], ...change }] })));
      }
      for (const change of [{ ratio: "toString" }, { scenes: [] }, { scenes: Array(9).fill(valid.scenes[0]) }]) {
        assert.throws(() => readFilm(JSON.stringify({ ...valid, ...change })));
      }
    """)


def test_player_escaping_and_destination(motion):
    motion(r"""
      const kit = kitExample("?seed=private-recipe");
      kit.copy.name = "</script><script>alert(1)";
      kit.copy.href = "javascript:alert(1)";
      const film = filmFromKit(kit);
      const brand = await motionIdentity(kit);
      const player = portablePlayer(brand, film.scenes, "1:1", "AAAA", "Copyright", true);
      assert.equal((player.match(/<\/script>/g) || []).length, 1);
      assert.ok(!player.includes("private-recipe"));
      assert.ok(!player.includes("javascript:"));
      assert.ok(!player.includes("<a href="));
      assert.ok(player.includes('width="1080" height="1080"'));
      assert.ok(player.includes("data:font/woff2;base64,AAAA"));
      new Function(player.split("<script>")[1].split("</script>")[0]);
      brand.href = "https://example.com/try?a=1&b=2";
      const linked = portablePlayer(brand, film.scenes, "16:9", "AAAA", "Copyright", false);
      assert.ok(linked.includes('href="https://example.com/try?a=1&amp;b=2"'));
    """)


def test_score_duration_headroom_and_repeatability(motion):
    motion("""
      const film = filmFromKit(kitExample());
      const brand = await motionIdentity(film.kit);
      const samples = scoreFilm(brand, film.scenes);
      assert.equal(samples.length, 48000 * 13);
      assert.deepEqual(samples, scoreFilm(brand, film.scenes));
      assert(samples.some(n => Math.abs(n) > .1));
      assert(samples.every(n => Math.abs(n) < 1));
      assert.equal(samples[48000 * 2.5], 0);
      assert.notDeepEqual(samples, scoreFilm({ ...brand, style: "wave" }, film.scenes));
    """)


def test_webm_writes_timed_clusters_and_checks_frame_count(motion):
    motion("""
      const muxer = webmWriter(1280, 720, 24);
      for (let i = 0; i < 48; i++) {
        muxer.append({ timestamp: Math.round(i * 1e6 / 24), type: i % 24 ? "delta" : "key",
          byteLength: 3, copyTo(bytes) { bytes.set([1, 2, 3]); } });
      }
      assert.throws(() => muxer.finish(50));
      const video = muxer.finish(48);
      const bytes = Buffer.from(await video.arrayBuffer());
      assert.equal(video.type, "video/webm");
      assert.equal(bytes.readUInt32BE(0), 0x1a45dfa3);
      assert.equal(bytes.readDoubleBE(bytes.indexOf(Buffer.from("448988", "hex")) + 3), 2000);
      assert(bytes.includes("V_VP8"));
      assert.equal(bytes.toString("hex").split("1f43b675").length - 1, 2);
      assert(bytes.includes(Buffer.from("1c53bb6b", "hex")));
    """)
