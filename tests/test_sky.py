"""Deepfield Skyborne. Verify the shared playback core and both build paths."""

from pathlib import Path
import re
import shutil
import subprocess

import pytest

from app import create_app
from scripts.deepfield import build_film
from scripts.freeze import freeze, rewrite_urls


def test_skyborne_offline_build(tmp_path: Path):
    page = build_film()
    with create_app().test_client() as client:
        assert client.get("/sky.html").text == page
        assert 'href="/sky.html"' in client.get("/").text
    site = freeze(tmp_path / "site")
    assert (site / "sky.html").read_text() == page
    assert "sky.html" in (site / "sitemap.xml").read_text()
    for document in ("index.html", "deepfield.html"):
        assert 'href="sky.html"' in (site / document).read_text()
    assert rewrite_urls('href="/sky.html"', 2) == 'href="../../sky.html"'
    assert page.count("<head>") == 1
    assert page.count("data:font/woff2;base64,") == 3
    for expected in ("window.deepfieldMission", '"deepfield:"', 'stage: "film"',
                     "SIL OPEN FONT LICENSE", "recordWebM", "SkyScore.wav",
                     "SkyFilm", "Sky.chase", "visibilitychange"):
        assert expected in page
    for disallowed in ("<form", "<script src=", "fetch(", "url(http", "{{CORE}}"):
        assert disallowed not in page


@pytest.fixture(scope="module")
def client_js():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node needed to test the playback core")
    scripts = re.findall(r"<script[^>]*>(.*?)</script>", build_film(), re.DOTALL)
    assert len(scripts) == 2
    core, editor = scripts
    assert all(s not in core for s in ("postMessage(", "localStorage", "window.deepfieldMission"))
    subprocess.run([node, "--check"], input=editor, text=True, check=True, timeout=5)

    def run(source):
        setup = 'const assert=require("node:assert/strict");\n' + core
        setup += "\nconst demo=Sky.record(Sky.sample);\n"
        subprocess.run([node], input=setup + source, text=True, check=True, timeout=15)

    return run


def test_typed_input_and_nested_editor_state(client_js):
    client_js("""
        const jpeg="data:image/jpeg;base64,/9j/2Q==";
        const data=Sky.record({
          version:1, mode:"sky", moon:"Iola", seed:-1, source:{notes:[9,1,-5,0,2]},
          design:{image:jpeg,color:["#ff3322"],name:"Lark",span:58,chord:-1},
          soar:{visited:[2,2,0,4,-4,7],track:[[2,.4,-5],null,[NaN,.2,.4],[.2,.5,.35]],
            image:"https://example.com",assisted:true},
          ports:{routes:[[2,4],[4,2],[1,2],[0,0],[3,9],null],image:"data:image/svg+xml;base64,AAAA"},
          private:"do not export"
        });
        assert.equal(data.design.image,jpeg);
        assert.equal(data.design.span,22);
        assert.equal(data.design.chord,.6);
        assert.equal(data.design.color,"#f54420");
        assert.equal(data.soar.image,"");
        assert.equal(data.ports.image,"");
        assert.deepEqual(data.notes,[7,1,0,0,2]);
        assert.deepEqual(data.ports.routes,[[2,4],[1,2]]);
        assert.deepEqual(data.soar.visited,[2,0,4]);
        assert.deepEqual(data.soar.track,[[1,.4,0],[.2,.5,.35]]);
        assert.ok(!Sky.json(data).includes("private"));
        const film=Sky.edit(data,{title:"x".repeat(135),author:"A".repeat(99),
          grade:"Unknown",order:[0,2,2,3,4,5],
          shots:[{seconds:90,plate:"Network"},{seconds:-4,zoom:901},null]});
        assert.equal(film.title.length,120);
        assert.equal(film.author.length,80);
        assert.equal(film.grade,"Riviera");
        assert.equal(film.shots[0].seconds,10);
        assert.equal(film.shots[0].plate,"Illustration");
        assert.equal(film.shots[1].caption,"Lark");
        assert.equal(film.shots[1].seconds,2);
        assert.equal(film.shots[1].zoom,140);
        assert.equal(film.shots[2].caption,"On the guiding wind");
        assert.equal(film.shots[3].caption,"Glass Falls");
        assert.deepEqual(film.order,[0,1,2,3,4,5]);
        assert.deepEqual(Sky.edit(data,film),film);
        assert.ok(Sky.json(film).length<110000);
    """)


def test_untrusted_film_strings_stay_json(client_js):
    client_js("""
        const title="</script><script>evil()</script>& Café";
        const film=Sky.edit(demo,{title});
        const source=Sky.json({data:demo,film});
        assert.doesNotMatch(source,/[<>&]/);
        assert.equal(JSON.parse(source).film.title,title);
        const image="data:image/jpeg;base64,/9j/"+"A".repeat(1510000);
        assert.equal(Sky.record({soar:{image}}).soar.image,"");
    """)


def test_only_selected_photos_and_named_landmarks_reach_the_offline_player(client_js):
    client_js("""
        const image="data:image/jpeg;base64,/9j/2Q==";
        const m=Sky.record({
          design:{image},soar:{image,visited:[2,5]},ports:{image}
        });
        const film=Sky.edit(m,{shots:[{landmark:1},null,null,{landmark:2}]});
        assert.equal(film.shots[0].landmark,1);
        assert.equal(film.shots[3].caption,"Windmill Cay");
        const release=Sky.release(m,film);
        assert.equal(release.data.soar.image,image);
        assert.equal(release.data.design.image,"");
        assert.equal(release.data.ports.image,"");
        assert.equal(m.ports.image,image);
        assert.ok(!Sky.json(Sky.release(m,Sky.edit(m,{shots:[null,null,null,{plate:"Illustration"}]}))).includes(image));
    """)


def test_film_sequence_and_reordered_edits(client_js):
    client_js("""
        const film=Sky.edit(demo,{order:[0,4,2,1,3,5]});
        const seq=Sky.sequence(film);
        assert.equal(seq.total,30);
        assert.deepEqual(seq.cuts.map(s=>s.start),[0,5,10,18,22,26]);
        assert.equal(Sky.at(seq,-1).id,0);
        assert.equal(Sky.at(seq,5).id,4);
        assert.equal(Sky.at(seq,14).phase,.5);
        assert.equal(Sky.at(seq,18).caption,"Kestrel");
        assert.equal(Sky.at(seq,80).phase,1);
        assert.equal(Sky.edit(demo).camera,"Chase");
        assert.equal(Sky.edit(demo,{camera:"Map"}).camera,"Map");
        assert.equal(Sky.edit(Sky.record({})).camera,"Map");
    """)


def test_camera_uses_exact_xyz_and_handles_stationary_or_turning_tracks(client_js):
    client_js("""
        const path=[[.25,.3,.2],[.75,.3,.4],[.75,.8,.8]];
        const cut=Sky.chase(path,.25);
        assert.equal(cut.dx,1);
        assert.equal(cut.dy,0);
        assert.ok(Math.abs(cut.point[2]-.3)<1e-10);
        assert.ok(Sky.chase(path,.5).bank>0);
        assert.ok(Math.abs(Sky.chase(path,.5).bank)<=.56);
        assert.deepEqual(Sky.sampleAt(path,1),path[2]);
        assert.deepEqual(Sky.sampleAt(path,.5),path[1]);
        assert.equal(Sky.sampleAt([],0),null);
        assert.equal(Sky.chase([[0,0,.1],[0,0,.1]],.5).bank,0);
        assert.deepEqual(Sky.gates,[750,820,960,1060,890,740]);
    """)


def test_seeded_motif_and_altitude_determine_the_pcm_master(client_js):
    client_js("""
        const film=Sky.edit(demo,{shots:Array(6).fill({seconds:2})});
        const samples=SkyScore.compose(demo,film);
        assert.equal(samples.length,48000*12);
        assert.ok(samples.every(x=>Number.isFinite(x) && Math.abs(x)<=1));
        assert.ok(samples.some(x=>Math.abs(x)>.1));
        assert.deepEqual(samples,SkyScore.compose(demo,film));
        const motif=SkyScore.compose({...demo,notes:[5,5,5,5,5]},film);
        assert.ok(motif[1234]!==samples[1234]);
        const high=SkyScore.compose({...demo,soar:{track:[[0,0,1],[.5,.5,1]]}},film);
        assert.deepEqual(high.slice(0,48000*4),samples.slice(0,48000*4));
        assert.ok(high[230123]!==samples[230123]);
        const wav=SkyScore.wav(samples);
        assert.equal(wav.type,"audio/wav");
        assert.equal(wav.size,44+samples.length*2);
        assert.equal(SkyScore.compose(demo,{...film,music:"Silent"}),null);
    """)


def test_webm_requires_explicit_save_before_delayed_completion(client_js):
    # Model transient activation and a host that tears down its iframe on
    # completion. Rendering, and later discarding a render, must do neither.
    editor = re.findall(r"<script[^>]*>(.*?)</script>", build_film(), re.DOTALL)[1]
    client_js("""
        const messages=[],downloads=[],jobs=[],elements=new Map();
        function element(id) {
          if (!elements.has(id)) elements.set(id,{
            children:[], add(){}, append(...items){ this.children.push(...items); },
            setAttribute(){}, focus(){}, showModal(){}, close(){this.onclose();}
          });
          return elements.get(id);
        }
        const document={
          getElementById:element,
          createElement:()=>({append(){},setAttribute(){},click(){downloads.push(this.download);}})
        };
        const setTimeout=(callback,ms)=>jobs.push({callback,ms});
        const Option=class {};
        const window={deepfieldMission:Sky.sample};
        const parent={postMessage:event=>messages.push(event)};
        const VideoEncoder=window.VideoEncoder={isConfigSupported:async()=>({supported:true})};
        const AudioEncoder=window.AudioEncoder=VideoEncoder;
        Scenery.swatch=()=>({setAttribute(){}});
        bindFilm=()=>({ready:Promise.resolve(),pause(){},score(){}});
    """ + editor + """
        recordWebM=async()=>new Blob(["mock video"]);
        (async()=>{
          await element("film-video").onclick();
          assert.equal(element("save-webm").hidden,false);
          assert.equal(downloads.length,0);
          assert.equal(messages.length,0);
          element("cancel").onclick();
          assert.equal(messages.length,0);
          assert.equal(downloads.length,0);
          await element("film-video").onclick();
          element("save-webm").onclick();
          assert.deepEqual(downloads,["above-vesper.webm"]);
          assert.deepEqual(messages,[]);
          jobs.find(job=>job.ms===500).callback();
          assert.deepEqual(messages.at(-1),{
            type:"deepfield:complete",stage:"film",value:{title:"Above Vesper",author:"Lyra 47"}
          });
        })().catch(error=>{console.error(error);process.exitCode=1;});
    """)
