from __future__ import annotations

import math
import re
from collections import defaultdict, deque
from dataclasses import dataclass
from email.utils import parseaddr
from threading import Lock
from time import monotonic

from flask import Flask, abort, jsonify, render_template, request

from scripts.deepfield import build_book, build_editor, build_film
from studio import (
    INK,
    TYPE_RATIOS,
    best_on_ink,
    closest_pair,
    contrast_ratio,
    css_variables,
    farthest_pair,
    hex_to_hsl,
    json_tokens,
    lab_query,
    mix_hex,
    palette_from_seed,
    pairing_table,
    passes_aa,
    passes_aaa,
    recommend_body,
    scss_map,
    sort_by_luminance,
    svg_strip,
    tailwind_theme,
    theme_tokens,
    type_scale,
)

CONTACT_RATE_LIMIT = 8
CONTACT_RATE_WINDOW = 600


@dataclass(frozen=True)
class WorkItem:
    name: str
    slug: str
    category: str
    summary: str
    image: str
    year: str
    client: str
    role: str
    challenge: str
    approach: str
    outcome: str
    highlights: tuple[str, ...]


@dataclass(frozen=True)
class Service:
    title: str
    summary: str


@dataclass(frozen=True)
class ProcessStep:
    label: str
    title: str
    summary: str


@dataclass(frozen=True)
class Swatch:
    hex: str
    label: str
    hsl: dict[str, int]


@dataclass(frozen=True)
class JournalPost:
    title: str
    slug: str
    date: str
    dek: str
    body: tuple[str, ...]


class RateLimiter:
    def __init__(self, max_hits: int, window_seconds: float) -> None:
        self.max_hits = max_hits
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()
        self._next_cleanup = monotonic() + window_seconds

    def allow(self, key: str) -> bool:
        now = monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            if now >= self._next_cleanup:
                self._next_cleanup = now + self.window_seconds
                self._hits = defaultdict(deque, {
                    k: hits for k, hits in self._hits.items() if hits[-1] > cutoff
                })
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_hits:
                return False
            bucket.append(now)
            return True


WORK = [
    WorkItem(
        "Northline",
        "northline",
        "Brand platform",
        "A new identity and website for a technical consulting firm.",
        "img/work-northline.png",
        "2025",
        "Northline Advisory",
        "Brand, site, and launch",
        "The firm needed a public presence as precise as the work behind closed doors. "
        "The previous site buried the offer in generic language, slow templates, and a "
        "contact path that asked for too much too soon.",
        "We used a landscape of overlapping ridgelines to frame the Northline mark. "
        "Each service page pairs a concise description with an example of the work.",
        "Clients can now read about a service, see an example and start a brief from the same page.",
        ("Custom landscape artwork", "Sub-2s first load target", "Identity and website"),
    ),
    WorkItem(
        "Meridian",
        "meridian",
        "Product website",
        "One product site with separate paths for buyers and partners.",
        "img/work-meridian.png",
        "2025",
        "Meridian",
        "Product site and conversion",
        "Buyers and partners arrived on the same page and were both asked to contact sales. "
        "Buyers wanted to compare products. Partners needed to understand the business.",
        "The new navigation asks visitors to choose a path early. Buyers can compare the "
        "catalogue while partners get an overview of the company and a dedicated brief.",
        "The same product information now serves two audiences. The team can update the "
        "catalogue once and keep both paths current.",
        ("Separate buyer and partner pages", "Product comparisons", "Partner briefs"),
    ),
    WorkItem(
        "Cobalt Room",
        "cobalt-room",
        "Experience design",
        "A cinematic editorial presence for an intimate events venue.",
        "img/work-cobalt.png",
        "2024",
        "Cobalt Room",
        "Editorial site and atmosphere",
        "The room had atmosphere in person and a brochure online. Night photography fought a "
        "generic template, and the booking path felt like an inquiry form rather than an invitation.",
        "We sampled the blue light from the stage for the palette. We gave each photograph "
        "a full spread and kept the booking details close to the event description.",
        "Visitors can see what an evening feels like and find booking details without "
        "leaving the event page.",
        ("Event pages", "Night photography", "Booking flow"),
    ),
]

SERVICES = [
    Service(
        "Python web builds",
        "We build server-rendered sites in Flask and write tests for the routes your visitors use most.",
    ),
    Service(
        "Visual systems",
        "We design the marks, colors and type that identify your work, then turn them into reusable page components.",
    ),
    Service(
        "Launch readiness",
        "We check keyboard access and mobile layouts, measure page speed and leave your team a deployment guide.",
    ),
]

PROCESS = [
    ProcessStep(
        "01",
        "Shape the story",
        "Clarify the offer, audience, and strongest first impression before touching the interface.",
    ),
    ProcessStep(
        "02",
        "Build the system",
        "Turn the visual direction into resilient templates, styling, and Python routes.",
    ),
    ProcessStep(
        "03",
        "Polish the launch",
        "Test the important paths, tune the responsive details, and prepare the repo for GitHub.",
    ),
]

JOURNAL = [
    JournalPost(
        "Ink, paper, and the seven-to-one line",
        "ink-and-paper",
        "2026-08-21",
        "Why the studio measures every swatch against #101418, and why AAA is a different brief from AA.",
        (
            "Try a new phrase in Studio Lab and the whole palette changes. One color stays put. "
            "#101418 is dark enough to carry headlines and quiet enough to sit under a photograph. "
            "We test each generated swatch against this ink before using it for text.",
            "AA is the floor we will not go below for body copy. It is 4.5:1 for normal text and 3:1 "
            "for large type. Small captions and labels need the full 4.5:1. "
            "AAA is a stricter brief: 7:1 for normal text, 4.5:1 when the type is large. "
            "The pairing table in Studio Lab now reports both, so a seed can be judged instead of guessed.",
            "Consecutive pairs matter as much as the ink test. A five-color ramp can look tuned in isolation "
            "and still fail when two neighbors are asked to sit on top of each other. "
            "If the coral cannot hold a line of type on the gold, the system is not finished.",
            "We export the palette as CSS variables. The colors run from --studio-1 through "
            "--studio-5, with the same --studio-ink for every seed.",
        ),
    ),
    JournalPost(
        "A scale you can hear",
        "a-scale-you-can-hear",
        "2026-08-14",
        "Major thirds, perfect fifths, and the reason a marketing site should feel tuned.",
        (
            "Type is easier to trust when the sizes are related. A modular scale takes a base—16px here—"
            "and multiplies it by the same ratio at each step. The default in Studio Lab is a major third, "
            "1.25, which gives a ramp that can hold an eyebrow, a deck, a section title, and a display line "
            "without inventing a new size for each block.",
            "The other ratios in the lab are musical on purpose. A minor third (1.2) stays compact, useful "
            "when the page is already dense. A perfect fourth (1.333) adds space between steps. "
            "A perfect fifth (1.5) gives the larger sizes the scale of a poster.",
            "A ratio gives you a starting point. Read each line in the face you plan to use, then see "
            "where you need more space. When the scale is consistent, the color "
            "can be quieter, and the site reads as one system instead of a stack of decisions.",
            "Keep the palette and change the ratio. Then try 18px as a base instead of 16px. "
            "You can keep the steps in tune while making the smallest size easier to read.",
        ),
    ),
]


def _parse_lab_mix(raw: str | None) -> tuple[int, int, float] | None:
    if not raw:
        return None
    parts = [part.strip() for part in raw.split(",")]
    if len(parts) not in {2, 3} or any(not re.fullmatch("[0-4]", k) for k in parts[:2]):
        return None
    value = parts[2] if len(parts) == 3 else "0.5"
    if not re.fullmatch(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?", value):
        return None
    amount = float(value)
    if not math.isfinite(amount):
        return None
    return int(parts[0]), int(parts[1]), min(1, max(0, amount))


def _lab_data() -> dict:
    args = request.args
    seed = (args.get("seed") or "").strip() or "asteria"
    ratio_name = (args.get("ratio") or "").strip()
    if ratio_name not in TYPE_RATIOS:
        ratio_name = "major-third"
    base = int(args["base"]) if args.get("base") in {str(i) for i in range(12, 25)} else 16
    palette = palette_from_seed(seed)
    locks = {}
    for pin in args.get("locks", "").split(","):
        if re.fullmatch("[0-4]:[a-fA-F0-9]{6}", pin):
            slot, color = pin.split(":")
            locks[int(slot)] = "#" + color.lower()
    for slot, color in locks.items():
        palette[slot] = color

    colors = [*palette, INK, "#ffffff"]
    best = best_on_ink(palette)
    fg, bg = 5, palette.index(best["hex"])
    if re.fullmatch("[0-6],[0-6]", args.get("pair", "")):
        fg, bg = map(int, args["pair"].split(","))
    score = contrast_ratio(colors[fg], colors[bg])
    parsed = _parse_lab_mix(args.get("mix"))
    mix = _mix_view(palette, *parsed) if parsed else _mix_view(palette)
    scale = type_scale(base, TYPE_RATIOS[ratio_name])
    return {
        "seed": seed,
        "palette": palette,
        "ink": INK,
        "scale": scale,
        "base": base,
        "ratio_name": ratio_name,
        "ratio_label": ratio_name.replace("-", " ").capitalize(),
        "locks": locks,
        "colors": colors,
        "fg": fg,
        "bg": bg,
        "score": score,
        "best": best,
        "mix": mix,
        "css_vars": css_variables(palette),
        "scss": scss_map(palette),
        "tokens": json_tokens(palette),
        "tailwind": tailwind_theme(palette),
        "closest": closest_pair(palette),
        "farthest": farthest_pair(palette),
        "luminance": sort_by_luminance(palette),
        "svg": svg_strip(palette),
        "theme": theme_tokens(palette, scale, colors[fg], colors[bg]),
    }


def _mix_view(palette: list[str], first: int = 0, second: int = 1, amount: float = 0.5) -> dict:
    mixed = mix_hex(palette[first], palette[second], amount)
    ratio = contrast_ratio(mixed, INK)
    return {
        "a": first,
        "b": second,
        "t": amount,
        "hex": mixed,
        "ratio": ratio,
        "aa": passes_aa(mixed, INK),
        "aaa": passes_aaa(mixed, INK),
    }


def _lab_swatches(palette: list[str]) -> list[Swatch]:
    swatches: list[Swatch] = []
    for color in palette:
        label = INK if passes_aa(color, INK) else "#fff" if passes_aa(color, "#fff") else "#000"
        swatches.append(Swatch(hex=color, label=label, hsl=hex_to_hsl(color)))
    return swatches


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 65536
    limiter = RateLimiter(CONTACT_RATE_LIMIT, CONTACT_RATE_WINDOW)

    @app.context_processor
    def inject_nav() -> dict[str, object]:
        return {"nav_work": WORK}

    @app.get("/")
    def index():
        return render_template(
            "index.html",
            work=WORK,
            services=SERVICES,
            process=PROCESS,
        )

    @app.get("/deepfield.html")
    def deepfield():
        return build_editor()

    @app.get("/ocean.html")
    def ocean():
        return build_book()

    @app.get("/sky.html")
    def sky():
        return build_film()

    @app.get("/story")
    def story():
        return render_template("story.html")

    @app.get("/motion")
    def motion():
        return render_template("motion.html")

    @app.get("/launch")
    def launch():
        return render_template("launch.html")

    @app.get("/lab")
    def lab():
        data = _lab_data()
        palette = data["palette"]
        return render_template(
            "lab.html",
            **data,
            swatches=_lab_swatches(palette),
            ratios=TYPE_RATIOS,
            pairings=pairing_table(palette),
            body_pair=recommend_body(palette),
        )

    @app.get("/lab.json")
    def lab_json():
        data = _lab_data()
        fields = ("seed", "palette", "ink", "scss", "tokens", "tailwind",
                  "closest", "farthest", "luminance", "svg")
        payload = {name: data[name] for name in fields}
        payload["css"] = data["css_vars"]
        payload["best_on_ink"] = data["best"]
        # Keep the original query field for existing API consumers.
        payload["query"] = lab_query(data["seed"], data["ratio_name"])
        if _parse_lab_mix(request.args.get("mix")):
            payload["mix"] = data["mix"]
        if request.args.get("detail") == "full":
            payload["recipe"] = {
                name: data[name] for name in (
                    "base", "scale", "ratio_name", "fg", "bg", "score", "locks", "mix", "theme"
                )
            }
        return jsonify(payload)

    @app.get("/journal")
    def journal_index():
        return render_template("journal_index.html", posts=JOURNAL)

    @app.get("/journal/<slug>")
    def journal_detail(slug: str):
        post = next((entry for entry in JOURNAL if entry.slug == slug), None)
        if post is None:
            abort(404)
        others = [entry for entry in JOURNAL if entry.slug != slug]
        return render_template("journal.html", post=post, others=others)

    @app.get("/work/<slug>")
    def work_detail(slug: str):
        item = next((entry for entry in WORK if entry.slug == slug), None)
        if item is None:
            abort(404)
        related = [entry for entry in WORK if entry.slug != slug]
        return render_template("work.html", item=item, related=related)

    @app.get("/health")
    def health():
        return jsonify({"ok": True, "service": "asteria-studio"})

    @app.errorhandler(413)
    def too_large(_error):
        return jsonify({"ok": False, "message": "Please send a shorter brief."}), 413

    @app.post("/contact")
    def contact():
        if not limiter.allow(request.remote_addr or "unknown"):
            return (
                jsonify(
                    {
                        "ok": False,
                        "message": "Too many briefs from this network. Please wait a few minutes and try again.",
                    }
                ),
                429,
            )

        payload = request.get_json(silent=True) if request.is_json else request.form
        limits = {"name": 100, "email": 254, "message": 4000}
        if not isinstance(payload, dict) or any(
            not isinstance(payload.get(key, ""), str) or len(payload.get(key, "")) > limit
            for key, limit in limits.items()
        ):
            return jsonify({"ok": False, "message": "Check the length and format of each field."}), 400
        name, email, message = (payload.get(key, "").strip() for key in limits)

        if not name or not email or not message:
            return (
                jsonify(
                    {
                        "ok": False,
                        "message": "Please add your name, email, and a short project note.",
                    }
                ),
                400,
            )

        parsed_email = parseaddr(email)[1]
        if parsed_email != email or not re.fullmatch(r"[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+", email):
            return jsonify({"ok": False, "message": "Please enter a valid email address."}), 400

        first_name = name.split()[0]
        return jsonify(
            {
                "ok": True,
                "message": f"Thanks, {first_name}. Your brief is ready for the next conversation.",
            }
        )

    @app.errorhandler(404)
    def not_found(_error):
        return render_template("404.html"), 404

    return app


if __name__ == "__main__":
    create_app().run(debug=True)
