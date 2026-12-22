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
    assert 'href="deepfield.html#exhibition"' in (site / "index.html").read_text()
    assert 'id="visit"' in editor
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
        "static/js/kit.js", "static/js/worlds.js", "static/js/story.js", "static/js/webm.js",
        "deepfield/mission.js", "deepfield/reader.js", "deepfield/score.js",
        "deepfield/frames.js", "deepfield/cinema.js",
        "deepfield/collection.js", "deepfield/models.js", "deepfield/hall.js", "deepfield/exhibition.js",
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


def test_optional_science_fields_and_old_missions(publisher):
    publisher("""
      const previous = expedition(source);
      const old = applyEdits(previous, initialEdits(previous, { version:1, author:"Kai" }));
      assert.deepEqual(filmPlan(old).scenes.map(s => s.id), ["arrival", "transit", "signal", "landing"]);
      assert.equal(old.author, "Kai");
      source.discover.spectrum = { gases:["CO", "O2", "CO"], target:"CO", confidence:.93, exposure:5 };
      source.listen.contact = { notes:[2, 5, 7, 3, 0], reply:"echo", answer:"We hear you" };
      source.land.samples = [{name:"Quartz", x:.45, y:.32, detail:"Violet"}];
      const mission = expedition(source);
      assert.deepEqual(mission.chapters[1].spectrum.gases, ["CO", "O2"]);
      assert.equal(mission.chapters[2].contact.answer, "We hear you");
      assert.equal(mission.chapters[3].samples[0].detail, "Violet");
      const draft = initialEdits(mission);
      draft.film = { cut:"Teaser", score:"Pulse", look:"Silver", frame:"Vertical" };
      const book = applyEdits(mission, initialEdits(mission, draft));
      const plan = filmPlan(book);
      assert.equal(plan.scenes.length, 6);
      assert.equal(plan.frame, "Vertical");
      assert.equal(plan.look, "Silver");
      assert.equal(plan.scenes[0].start, 0);
      assert.equal(plan.total, plan.scenes.at(-1).end);
      assert(plan.scenes.every((s,i) => s.end - s.start === s.seconds && (!i || s.start === plan.scenes[i-1].end)));
      source.listen.contact.notes = [0, 8, 1, 2, 3];
      source.discover.spectrum.confidence = 2;
      source.land.samples.push({name:"Outside", x:1.01, y:.3});
      const malformed = expedition(source);
      assert.equal(malformed.chapters[1].spectrum, null);
      assert.equal(malformed.chapters[2].contact, null);
      assert.equal(malformed.chapters[3].samples.length, 1);
      assert.equal(initialEdits(mission, {version:1,film:{score:"toString"}}).film.score, "Aurora");
    """)


def test_score_uses_the_recording_and_returned_notes(publisher):
    publisher("""
      source.listen.contact = { notes:[3, 4, 0, 6, 7], reply:"trace", answer:"A point of light" };
      const mission = expedition(source);
      const book = applyEdits(mission, initialEdits(mission));
      book.film.cut = "Teaser";
      book.film.score = "Field";
      const plan = filmPlan(book);
      const clip = new Float32Array(48000).fill(.4);
      const pcm = filmSound(book, plan, clip);
      assert.equal(pcm.length, plan.total * 48000);
      const radio = plan.scenes.find(s => s.id === "signal");
      assert.equal(pcm[radio.start * 48000], 0);
      assert(pcm[(radio.start + 1) * 48000] > .3);
      const reply = plan.scenes.find(s => s.id === "contact");
      assert(pcm.slice(reply.start * 48000, reply.end * 48000).some(v => Math.abs(v) > .1));
      // Pad four (zero-based note 3) is 19 semitones above 110 Hz.
      const start = Math.round(48000 * (reply.start + .1 * reply.seconds + .025));
      let cycles = 0;
      for (let i = start; i < start + 9600; i++) {
        if (pcm[i] <= 0 && pcm[i + 1] > 0) cycles++;
      }
      assert(Math.abs(cycles / .2 - 329.63) < 5);
      assert(pcm.every(n => Math.abs(n) <= 1));
      assert.equal(filmSound(book, {...plan, score:"Silent"}, clip), null);
    """)


def test_moonfall_artifacts_are_optional_and_bounded(publisher):
    publisher("""
      const legacy = expedition(source);
      assert.deepEqual(collection(legacy).map(a => a.id), ["planet","transit","receiver","terrain"]);
      source.discover.moon = {name:"Siva",period:1.2,phase:.44,radius:.19,confidence:.73,window:22,secret:"hidden"};
      source.listen.flight = {destination:"Siva",time:75,fuel:25,beacons:3,assisted:false};
      const part = {type:"solar",x:.12,y:.83,private:"hidden"};
      source.land.outpost = { name:"Outpost", modules:[{type:"hub",x:-1,y:0}, ...Array(42).fill(part)],
        crew:3, power:-2.5, days:1, stable:false };
      const mission = expedition(source);
      assert.deepEqual(collection(mission).map(a=>a.id), ["planet","transit","receiver","flight","moon","outpost","terrain"]);
      assert.equal(mission.chapters[1].moon.phase, .44);
      assert.equal(mission.chapters[3].outpost.modules.length, 36);
      assert.deepEqual(mission.chapters[3].outpost.modules[0], {type:"solar",x:.12,y:.83});
      assert(!JSON.stringify(mission).includes("hidden"));
      source.discover.moon.period = NaN;
      source.listen.flight.beacons = 4;
      source.land.outpost.modules = [{x:0,y:1.01,type:"hub"}];
      assert.deepEqual(collection(expedition(source)),collection(legacy));
    """)


def test_exhibition_draft_and_safe_standalone_entry(publisher):
    publisher(r"""
      const mission = expedition(source);
      const settings = {light:"Glacier",duration:7,title:"Late </script><script>night",first:"terrain"};
      const edits = initialEdits(mission,{version:1,exhibition:settings});
      assert.deepEqual(edits.exhibition,settings);
      const book = applyEdits(mission,edits);
      assert.deepEqual(book.exhibition,settings);
      assert.deepEqual(gallerySettings({light:"constructor",duration:-1,first:"inspect"}),gallerySettings());
      const assets = {style:"",pages:"",license:""};
      const gallery = portableExpedition(book,assets,"exhibition");
      assert(gallery.includes("exhibition(() => publication, null, null, true)"));
      assert(gallery.includes("cinemaPlayer(() => publication, null, null, false)"));
      assert(!gallery.includes("postMessage"));
      assert(!gallery.includes("Late </script>"));
      assert(gallery.includes(audio) && gallery.includes(image));
      assert.equal((gallery.match(/<\/script>/g)||[]).length,1);
      new Function(gallery.split("<script>")[1].split("</script>")[0]);
      const film = portableExpedition(book,assets,true);
      assert(film.includes("exhibition(() => publication, null, null, false)"));
      assert(film.includes("cinemaPlayer(() => publication, null, null, true)"));
    """)


def test_flight_recorder_keeps_aborted_approaches_in_time_order(publisher):
    publisher("""
      const track = [[0,0,0],[12,-45,3000],[4,-2,2530],[0,0,3000]];
      const flight = source.listen.flight = {
        destination:"Dock",time:65.1,fuel:7,beacons:0,assisted:true,track
      };
      const record = expedition(source).chapters[2].flight;
      assert.deepEqual(record.track,track);
      track[1][0] = 158;
      assert.equal(record.track[1][0],12);
      assert.equal(expedition(source).chapters[2].flight.track,undefined);
      flight.track = Array(181).fill([0,0,1]);
      assert.equal(expedition(source).chapters[2].flight.track,undefined);
      flight.track = [[0,0,0], [4,6,100,"private"]];
      assert(!JSON.stringify(expedition(source)).includes("private"));
    """)
