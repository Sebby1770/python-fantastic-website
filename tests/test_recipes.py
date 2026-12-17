"""The same recipe must survive Flask rendering, a shared URL and the Pages build."""
import json
import shutil
import subprocess
from pathlib import Path
from urllib.parse import urlencode

import pytest

from app import CONTACT_RATE_LIMIT, create_app
from studio import TYPE_RATIOS, contrast_ratio, mix_hex, palette_from_seed, type_scale

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture()
def client():
    with create_app().test_client() as client:
        yield client


def test_custom_palette_updates_every_export_and_preview(client):
    args = {
        "seed": "moss & rain", "ratio": "perfect-fifth", "base": 18,
        "locks": "0:AFAB01,2:123456", "mix": "0,2,.4", "pair": "2,6", "detail": "full",
    }
    data = client.get("/lab.json", query_string=args).get_json()
    palette = palette_from_seed(args["seed"])
    palette[0], palette[2] = "#afab01", "#123456"
    assert data["palette"] == palette
    assert data["mix"]["hex"] == mix_hex(palette[0], palette[2], .4)
    recipe = data["recipe"]
    assert recipe["locks"] == {"0": "#afab01", "2": "#123456"}
    assert recipe["score"] == pytest.approx(contrast_ratio("#123456", "#ffffff"))
    assert recipe["scale"] == type_scale(18, 1.5)
    assert "--studio-type-4: 91.12px;" in recipe["theme"]
    assert "--studio-text: #123456;" in recipe["theme"]
    assert "--studio-paper: #ffffff;" in recipe["theme"]
    for key in ("css", "tokens", "scss", "tailwind", "svg"):
        assert all(hex_value in data[key] for hex_value in palette)
    html = client.get("/lab", query_string=args).get_data(as_text=True)
    assert recipe["theme"] in html
    assert 'aria-label="Lock swatch 3" aria-pressed="true"' in html
    assert 'moss &amp; rain' in html


@pytest.mark.parametrize("mix", ["0,2,nan", "0,2,Infinity", "1,2,1e999", "2,5", "0,2,", "1,,.5"])
def test_invalid_parameters_use_defaults(client, mix):
    query = {"mix": mix, "base": 32, "ratio": "constructor", "pair": "2,9", "detail": "full"}
    data = client.get("/lab.json", query_string=query).get_json()
    assert "mix" not in data
    assert data["recipe"]["mix"]["t"] == .5
    assert data["recipe"]["fg"] == 5
    assert data["recipe"]["scale"] == type_scale()
    assert client.get("/lab", query_string=query).status_code == 200


def test_only_valid_locks_reach_markup(client):
    query = {"locks": '3:abc" onload="alert(1),9:000000,1:ABC123', "seed": '"><script>bad()</script>'}
    html = client.get("/lab", query_string=query).get_data(as_text=True)
    assert "<script>bad()" not in html
    assert "onload=" not in html
    assert "#abc123" in html


def test_contact_form_validation_and_rate_limit(client):
    valid = {"name": "Lee", "email": "lee@example.org", "message": "A new website"}
    for invalid in ([], {"name": 1}, {**valid, "message": "a" * 4001}, {**valid, "email": "a@b."}):
        assert client.post("/contact", json=invalid).status_code == 400
    assert client.post("/contact", data=valid).status_code == 200
    assert client.post("/contact", json={**valid, "message": "a" * 70000}).status_code == 413
    for i in range(CONTACT_RATE_LIMIT):
        response = client.post("/contact", json=valid, headers={"X-Forwarded-For": f"192.0.2.{i}"})
    assert response.status_code == 429


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js needed for browser parity")
def test_javascript_matches_python_for_all_scales_and_shared_queries(client):
    queries = [
        urlencode({"seed": f"café / {base} & 海", "base": base, "ratio": ratio,
                   "locks": "0:AA0000,3:0000aa", "mix": "0,4,0.35", "pair": "5,3"})
        for base in range(12, 25) for ratio in TYPE_RATIOS
    ]
    queries.extend(["", "seed=northline&mix=4,0", "mix=1,3,nan&base=NaN&ratio=constructor",
                    "locks=1:abcd,2:xxxxxx&pair=0,7", "locks=2:ABCDEF&pair=6,0&mix=2,1,-4"])
    engine = (ROOT / "static/js/lab.js").read_text()
    script = """
    const crypto = require('node:crypto').webcrypto;
    const assert = require('node:assert/strict');
    const cases = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
    Promise.all(cases.map(async query => {
      const recipe = readRecipe(query);
      assert.deepEqual(readRecipe(recipeQuery(recipe)), recipe);
      const model = await composeRecipe(recipe);
      const [a, b, t] = recipe.mix;
      return {
        palette: model.palette,
        mix: mixHex(model.palette[a], model.palette[b], t),
        theme: themeTokens(model),
        scale: model.scale,
        svg: svgStrip(model.palette),
        score: model.score
      };
    })).then(results => console.log(JSON.stringify(results)));
    """
    result = subprocess.run(
        ["node", "-e", engine + script], input=json.dumps(queries), text=True,
        capture_output=True, check=True, timeout=15,
    )
    for query, js in zip(queries, json.loads(result.stdout), strict=True):
        data = client.get("/lab.json?detail=full&" + query).get_json()
        assert js["palette"] == data["palette"], query
        assert js["svg"] == data["svg"]
        recipe = data["recipe"]
        assert js["scale"] == recipe["scale"], query
        assert js["theme"] == recipe["theme"]
        assert js["mix"] == recipe["mix"]["hex"]
        assert js["score"] == pytest.approx(recipe["score"])
