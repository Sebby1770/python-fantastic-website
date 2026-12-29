# Changelog

## Unreleased

- Added Skyborne, a six-shot animated travel film studio with an editable storyboard, camera controls, three colour grades, title and credits.
- Added six illustrated floating islands, a glider model driven by wing geometry, an altitude-aware chase replay, flight photos and a map of airship deliveries.
- Added a seeded musical score with a melody that follows glider altitude, standalone HTML players, 720p WebM video, WAV soundtrack and an illustrated travel poster.

- Added The Singing Sea, a six-spread illustrated book assembled from an expedition’s underwater recordings, route, animal studies and reef.
- Added animated page turns, an interactive five-note call, three colour palettes, chapter editing and a custom dedication.
- Added standalone HTML readers, a six-spread print layout and a downloadable 50-second stereo arrangement of the expedition’s call.

- Added Moonfall, a walkable exhibition with a guided tour, interactive planet and moon models, original mission observations and an optional score.
- Added a flight recorder with measured XYZ positions, a rotating settlement model and selectable terrain markers. Older missions omit missing exhibits.
- Added gallery lighting, opening exhibit and pacing controls, 1080p PNG snapshots and single-file offline exhibitions that include the journal and film.

- Added Deepfield Cinema to the publisher and exported journals. Direct a wide or vertical expedition film with chapter navigation, a transcript, three cuts, three color treatments and a soundtrack that includes the radio signal.
- Added optional atmospheric findings, beacon replies and collected samples to the journal and film. Existing four-chapter missions still play.
- Added standalone HTML film players, PNG frame captures and 24 fps WebM exports using Motion studio’s shared encoder.

- Added the offline Deepfield expedition publisher with a rotating cover, recorded mission imagery, transit statistics, playable radio captures and editable surface annotations.
- Added an independent simulated example, standalone HTML journals, Story studio project exports and deterministic builds for Flask and Pages.

- Added Story studio with editable scrolling chapters, clickable hotspots, photo imports, a sandboxed responsive preview and portable single-file HTML.
- Added Far Orbit, an interactive fictional planet guide, and Forma 01, a product story with an adjustable camera iris.
- Added imports from Launch kit and Motion, local story drafts, JSON round trips and tests for the standalone reader.

- Added Motion studio with a launch kit handoff, editable scenes, animated artwork, scrubbing and landscape, square and portrait compositions.
- Added an optional synthesized score, portable HTML player, WebM video, PNG frames and a reopenable Motion project with an example.
- Added Flask and static route parity, timeline, soundtrack, import validation and export tests.

- Added Launch kit with editable product copy, three procedural art directions, responsive previews and automatic text contrast correction.
- Added a ten-file launch bundle including a self-contained HTML page, SVG brand sheet, social card, vector assets, CSS and a reopenable project.

- Rebuilt the portfolio, case studies and journal with local typography, original Python-rendered artwork and direct links into Studio Lab.
- Added editable and lockable swatches, saved recipes, complete share links, a live contrast specimen, adjustable base sizes and downloadable themes.
- Added optional `detail=full` to the Flask JSON API while preserving its default response fields.
- Fixed shared seeds and mixer state on static Pages. The project brief now downloads locally in both builds.
- Added browser and Python parity checks, safer freeze staging and stricter contact validation.

## [2.5.0] - 2026-08-21

### Added

- `farthest_pair`, `sort_by_luminance`, `svg_strip`, and `passes_ui` (WCAG 1.4.11, 3:1) in `studio.py`
- Studio Lab UI contrast badges, farthest-pair callout, luminance order row, and copyable SVG strip
- `GET /lab.json` includes `farthest`, `luminance`, and `svg`

### Changed

- README and project metadata at 2.5.0

## [2.4.0] - 2026-08-21

### Added

- `hex_to_hsl`, `delta_e76`, `closest_pair`, `json_tokens`, and `tailwind_theme` in `studio.py`
- Studio Lab HSL readout on each swatch, closest-pair CIE76 callout, and copyable JSON + Tailwind tokens
- `GET /lab.json` includes `tokens`, `tailwind`, and `closest`

### Changed

- README and project metadata at 2.4.0

## [2.3.0] - 2026-08-21

### Added

- `mix_hex`, `shade`, `tint`, and `lab_query` in `studio.py` (sRGB mix rounds like HSL, so black/white at 0.5 is `#808080`)
- Studio Lab mix row (swatch indexes 0–4 and t) plus a “Copy lab link” control for `?seed=&ratio=`
- `GET /lab.json` includes `query` from `lab_query`; `mix=a,b,t` is optional and not required
- Frozen `docs/feed.xml` RSS 2.0 for the two journal posts, linked from the journal index

### Changed

- README and project metadata at 2.3.0

## [2.2.0] - 2026-08-21

### Added

- `best_on_ink`, `scss_map`, and `recommend_body` in `studio.py`
- Studio Lab callouts for the best-on-ink swatch and a recommended body pair, plus a copyable SCSS map
- `GET /lab.json?seed=` JSON export (`seed`, `palette`, `ink`, `css`, `scss`, `best_on_ink`)
- Frozen `docs/sitemap.xml` and `docs/robots.txt` for GitHub Pages

### Changed

- Print stylesheet hides header nav, the menu toggle, and the contact form so work and journal articles stay readable
- README and project metadata at 2.2.0

## [2.1.0] - 2026-08-21

### Added

- WCAG AAA checks (`passes_aaa`), CSS variable export, pairing table, and named type ratios in `studio.py`
- Studio Lab ratio select (GET `ratio`, default major-third), AAA badges, pairing table, and copyable CSS tokens
- Journal index at `/journal` with two notes, plus `/journal/<slug>` article pages
- Frozen `docs/journal/` (index at depth 1, posts at depth 2)

### Changed

- Header navigation now includes Journal
- README and project metadata at 2.1.0

## [2.0.0] - 2026-08-21

### Added

- Studio Lab (`studio.py`) with deterministic seed palettes, WCAG contrast, and a major-third type scale
- `/lab` for live palette and type-scale previews, plus a static `lab.js` twin for GitHub Pages
- Case study routes at `/work/northline`, `/work/meridian`, and `/work/cobalt-room`
- In-memory per-IP contact rate limit (8 briefs / 10 minutes) with `429` JSON
- Static freeze into `docs/` via `scripts/freeze.py`, including `.nojekyll`
- CI on Python 3.11 and 3.12, plus an optional GitHub Pages workflow

### Changed

- Header navigation now includes Lab and work case links
- Work cards link through to case study pages
- README documents the lab, case studies, freeze, and Pages URL
