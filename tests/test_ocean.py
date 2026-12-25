"""The Singing Sea. Publication, typed records, sound and portable reader checks."""

from pathlib import Path
import re
import shutil
import subprocess

import pytest

from app import create_app
from scripts.deepfield import build_book
from scripts.freeze import freeze, rewrite_urls

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "deepfield" / "ocean"


def test_studio_flask_and_frozen_singing_sea_match(tmp_path):
    book = build_book()
    with create_app().test_client() as client:
        assert client.get("/ocean.html").text == book
        assert 'href="/ocean.html"' in client.get("/").text
    site = freeze(tmp_path / "edition")
    assert 'href="ocean.html"' in (site / "index.html").read_text()
    assert 'href="ocean.html"' in (site / "deepfield.html").read_text()
    assert (site / "ocean.html").read_text() == book
    assert rewrite_urls('href="/ocean.html"', 2) == 'href="../../ocean.html"'
    for required in ("<head>", "window.deepfieldMission", 'stage: "book"', "deepfield:",
                     "SIL OPEN FONT LICENSE", "prefers-reduced-motion", "beforeprint"):
        assert required in book
    assert book.count("data:font/woff2;base64,") == 3
    # The mission iframe allows scripts, downloads and modals, but blocks forms.
    for forbidden in ("<script src=", "<form", "fetch(", "url(http", "{{CORE}}"):
        assert forbidden not in book


@pytest.fixture(scope="module")
def client_js():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node needed for browser-side pure functions")
    source = build_book()
    core = re.search(r'<script id="core">(.*?)</script>', source, re.DOTALL)
    assert core
    prelude = 'const assert = require("node:assert/strict");\n' + core[1]

    def run(test):
        subprocess.run([node], input=prelude + "\n" + test, text=True, check=True, timeout=8)

    return run


def test_six_illustrations_use_recorded_finds_and_moon(client_js):
    client_js("""
      const m=Sea.record({
        ...Sea.sample,moon:"Solitude",name:"Aster",
        echo:{...Sea.sample.echo,depth:1005},
        dive:{...Sea.sample.dive,finds:[{id:5,name:"Singer",depth:925}]},
        reef:{...Sea.sample.reef,name:"Westminster"}
      });
      const book=Sea.edit(m);
      assert.equal(book.pages.length,6);
      assert.match(book.pages[0].body,/Solitude/);
      assert.match(book.pages[1].body,/1005/);
      assert.match(book.pages[3].body,/925 metres.*singer/);
      assert.match(book.pages[4].body,/Westminster/);
      assert.match(book.pages[5].body,/Aster/);
      m.dive.song=false;
      assert.notEqual(Sea.edit(m).pages[5].body,book.pages[5].body);
      assert.equal(Sea.edit(m,{animal:5}).animal,0);
    """)


def test_image_and_navigation_boundaries(client_js):
    client_js("""
      const png="data:image/png;base64,iVBORw==";
      const jpeg="data:image/jpeg;base64,/9j/2Q==";
      const r=Sea.record({
        secret:"redacted",
        echo:{notes:[6,8,-3,null,4], image:jpeg, confidence:5},
        dive:{image:"https://example.org/image",finds:[
          {id:2,sprite:png},{id:2},{id:-1},{id:4,sprite:"data:text/html;base64,QUJD"},
          {id:1,sprite:"data:image/svg+xml;base64,QUJD"}
        ],route:[[-1,5],[.2,.5],null,[],[1,Infinity]]},
        reef:{image:"data:image/png;base64,"+"A".repeat(850000)}
      });
      assert.deepEqual(r.dive.finds.map(f=>f.sprite),[png,"",""]);
      assert.equal(r.dive.image,"");
      assert.equal(r.reef.image,"");
      assert.equal(r.echo.image,jpeg);
      assert.deepEqual(r.echo.notes,[6,7,0,0,4]);
      assert.equal(r.echo.confidence,1);
      assert.deepEqual(r.dive.route,[[0,1],[.2,.5]]);
      assert(!Sea.json(r).includes("redacted"));
      assert.equal(Sea.record({dive:{route:Array(200).fill([0,1])}}).dive.route.length,160);
      assert.equal(Sea.edit(Sea.record(null)).pages.length,6);
    """)


def test_editor_roundtrip_never_serializes_live_markup(client_js):
    client_js("""
      const r=Sea.record(Sea.sample);
      const message='</script><img src=x><script>';
      const draft=Sea.edit(r,{pages:[{title:message}],author:"Pilot",theme:"Dusk",page:3,animal:4});
      const data=Sea.json(draft);
      assert(!data.includes("<"));
      assert(!data.includes(">"));
      assert(data.length<100000);
      assert.deepEqual(Sea.edit(r,JSON.parse(data)),draft);
      assert.deepEqual(Sea.output(draft),{title:message,author:"Pilot"});
      const bounded=Sea.edit(r,{pages:[{title:" ",body:"a".repeat(300)}],theme:"invalid",page:98,animal:-1});
      assert.equal(bounded.pages[0].body.length,245);
      assert.equal(bounded.page,5);
      assert.equal(bounded.animal,0);
      assert.equal(bounded.theme,"Tide");
      assert.equal(Sea.output(bounded).title,"The Singing Sea");
    """)


def test_live_and_exported_scores_use_the_five_notes(client_js):
    client_js("""
      const notes=[7,3,5,2,1];
      const lead=notes.map((_,i)=>scoreBeat(notes,0,i).at(-1)[0]);
      assert.deepEqual(lead,[494,294,392,262,247]);
      for(let page=0;page<6;page++){
        for(let beat=0;beat<10;beat++){
          for(const voice of scoreBeat(notes,page,beat)){
            assert(voice.every(Number.isFinite));
            const [freq,level,duration,pan,delay]=voice;
            assert(freq>0&&level>0&&duration>0&&Math.abs(pan)<=1);
            assert((page*10+beat)*.74+delay+duration<50);
          }
        }
      }
    """)


def test_stereo_score_is_interleaved_and_has_a_valid_wav_header(client_js):
    client_js("""
      const b=Buffer.from(stereoWave(32000,[0,1,-2],[1,0,-.5]));
      assert.equal(b.toString("ascii",0,4),"RIFF");
      assert.equal(b.toString("ascii",8,16),"WAVEfmt ");
      assert.equal(b.readUInt32LE(4),b.length-8);
      assert.equal(b.readUInt16LE(22),2);
      assert.equal(b.readUInt32LE(24),32000);
      assert.equal(b.readUInt16LE(34),16);
      assert.equal(b.readUInt32LE(40),12);
      assert.deepEqual([44,46,48,50,52,54].map(i=>b.readInt16LE(i)),[0,32767,32767,0,-32767,-16383]);
    """)


def test_painting_is_deterministic_for_one_seed(client_js):
    client_js("""
      const roll=seed=>{const r=Pen.random(seed);return Array.from({length:30},()=>r(-23,31));};
      assert.deepEqual(roll(1043),roll(1043));
      assert.notDeepEqual(roll(1043),roll(1044));
      for(const theme of Sea.themes)assert.equal(Pen.palette(theme).length,12);
    """)
