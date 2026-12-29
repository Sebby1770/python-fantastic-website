# Asteria Studio

A Flask design studio that turns a product pitch into a working launch page, a visual identity, a social card, a scored product trailer and an interactive scrolling website. The project ships with a standalone static build in [docs/](docs/). Both editions use the same templates, local fonts and artwork.

![Asteria Studio homepage with an orange radial paper sculpture](screenshots/studio.png)

## Try it locally

Use Python 3.11 or later. The artwork is already generated.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
flask --app app run --debug
```

Open [the studio](http://127.0.0.1:5000/) and cycle through the three paper sculptures. Each case study links to the palette used to draw its artwork. The [journal](http://127.0.0.1:5000/journal) links directly to the relevant tools.

## Direct a Skyborne travel film

[Open the sample studio](https://sebby1770.github.io/python-fantastic-website/sky.html) · [Fly your own glider](https://sebby1770.github.io/murmurarium/deepfield.html?view=sky) · [See the chase camera](screenshots/sky-flight.png) · [View the phone layout](screenshots/sky-mobile.png)

![Skyborne film studio with a white glider circling a lighthouse above the clouds](screenshots/sky.png)

The last chapter of **Deepfield · Skyborne** turns a simulated flight into a short travel film. Press **Play** for a 30-second sample trip over Vesper. A connected expedition brings your aircraft design, flight recorder, photographs, airship routes and musical motif into the studio.

1. Choose **Flight path** on the storyboard. Scrub through the flight in **Chase** or switch to **Route map** for the altitude profile. The chase camera projects landmarks from the recorded positions, with banking inferred from changes of heading.
2. Select **Departure** to choose an island for the opening and poster. Try Windmill Cay or the observatory on Highgarden. **Postcard** has its own island setting. Connected films can use photographs from the hangar, flight or network in the four middle shots.
3. Edit captions and shot lengths, change the framing of the illustrated scenes, or move a middle shot earlier or later. Return to **Film** to edit the title and credits, choose a colour grade and transition, and switch between Orchestra, Music box and Silent. The sound button mutes the preview. Choose **Silent** to omit music from the exports.
4. The five-note melody changes with the expedition. During the crossing, the glider's altitude controls a second voice. **Download score** saves a 48 kHz WAV. **Poster** saves an illustrated 1800 × 2400 PNG.
5. **Save film** downloads an offline HTML player. For a video file, choose **Video**, wait for rendering to finish and click **Save WebM**. Video export uses VP8 and Opus WebCodecs at 1280 × 720 and 24 fps. Either download completes the Direct chapter. The HTML player includes the selected photos, music synthesizer, route and local fonts. Open it in a browser, use the arrow keys to jump between shots and press Escape to leave cinema view.

The [standalone studio](docs/sky.html) also runs from disk. Edits persist in the expedition or, for the sample flight, in browser storage when available. Flask serves it at `/sky.html`. Edit the [source files](deepfield/sky/) and run `python scripts/freeze.py` to rebuild the site.

## Illustrate The Singing Sea

[Read the sample book](https://sebby1770.github.io/python-fantastic-website/ocean.html) · [Begin an ocean expedition](https://sebby1770.github.io/murmurarium/deepfield.html?view=ocean) · [View the phone layout](screenshots/ocean-mobile.png)

![An open illustrated book with a silver and turquoise ray swimming beneath the ice, coral and a ringed planet](screenshots/ocean.png)

The last stage of **Deepfield · The Singing Sea** turns a dive into a six-spread picture book. The standalone editor opens a fictional expedition to Vesper. A connected expedition brings your own sonar readings, dive path, animals and reef into the story.

1. Turn the pages with a swipe, the arrow keys or **Auto turn**. The cover, animal studies and coral garden are drawn in the browser. Move the pointer over a plate for depth. The book respects reduced motion.
2. On **Signal**, play the five notes from left to right and listen for the reply. **Sound** switches on a continuous score based on those pitches. On **Coda**, choose **Save score** for a 50-second stereo WAV in browsers with offline Web Audio support.
3. Follow the miniature submarine on **Descent**. Choose a specimen on **Creatures**. A connected book includes **Original plate** or **View specimen** where a mission image is available. The illustrated garden reflects your discoveries. Its layout and the timing of the submarine replay are artistic interpretations.
4. Choose **Edit book** to revise the text for each page, change the byline and dedication or select Tide, Dusk or Lagoon colours. **Apply changes** keeps the draft in the expedition or in local browser storage when available.
5. **Save book** downloads a self-contained HTML reader with the artwork and music. It also completes the Story stage in Deepfield. **Print** lays out six landscape spreads for paper or PDF. Keep the editor draft or the original mission if you plan to edit again.

The [standalone editor](docs/ocean.html) also opens offline. Flask serves it at `/ocean.html`. The [source files](deepfield/ocean/) assemble the book from an allowlisted set of readings, images and editable fields. The reader loads its own embedded fonts and runs without a server.

## Visit the Moonfall exhibition

[Open the exhibition](https://sebby1770.github.io/python-fantastic-website/deepfield.html#exhibition) · [See the outpost model](screenshots/exhibition-outpost.png) · [View the phone layout](screenshots/exhibition-mobile.png)

![Moonfall observatory with a ringed planet, cratered moon and captured measurements](screenshots/exhibition.png)

Choose **Exhibition** in the Deepfield publisher or an exported journal. The standalone example reconstructs a simulated mission to Lyra 47 b. In the mission hub the room uses your own observations. Missions with no moon, flight or outpost keep their original four exhibits.

1. Drag across the room or press **←** and **→** to turn. Scroll or press **↑** and **↓** to move closer or back. The numbered strip jumps to an exhibit. **Guided tour** visits each stop once. Switch on **Sound** to hear the ambient score and, during the radio stop, a recording if one was captured.
2. Choose **Inspect** or select the object itself. Rotate the planet and its moon, enlarge the recorded light curve, listen to the decoded signal or select a marker in the landing photo. Escape backs out of a detail view.
3. At **Flight**, move the flight recorder slider through the measured XYZ positions in acquisition order. Forward distance is compressed to make steering visible. If a flight has no waypoints, the exhibit shows an illustrative orbit. At **Outpost**, tilt the table and select a module directly or from the list. The model preserves the recorded map positions. Building shapes, planet textures, relative sizes and orbital speeds are illustrative.
4. **Curate** changes the exhibition name, lighting, first stop and tour pace. Use **Pause object motion** for a still view, or **Save view as PNG** for a 1920 × 1080 picture. Object motion defaults to paused when the browser requests reduced motion.
5. **Save exhibition** creates one offline HTML file with the museum, film and journal. Open that file in a browser. No server or assets folder is required. The publisher’s **Download HTML** still opens the journal first and completes the publishing stage in the hub.

The exhibition uses a local Canvas renderer for the projected room, relief globe, flight path and outpost. The optional mission records are `discover.moon`, `listen.flight` and `land.outpost`. The recorder accepts up to 180 ordered XYZ samples, including reversals, and the outpost supports up to 36 modules. The standalone example runs from [docs/deepfield.html](docs/deepfield.html).

## Direct an expedition film

[Open Deepfield Cinema](https://sebby1770.github.io/python-fantastic-website/deepfield.html#cinema) · [View the vertical cut](screenshots/cinema-mobile.png)

![A ringed planet fills the opening shot of Lyra 47 b in Deepfield Cinema](screenshots/cinema.png)

Choose **Play film** in the publisher or in any newly exported journal. The film follows your expedition from orbit to the landing site. The eclipse uses your recorded transit depth. A moving cursor traces the received waveform and the soundtrack includes a clip of your radio capture. A spectrum adds a molecular illustration, a successful contact plays back the five beacon pitches, and collected samples guide the camera over the landing photo. Older mission records work with four core scenes.

1. Scrub the timeline, select a chapter or read the **Film transcript**. Go **Back to journal** to change the title, credits, text and cover planet.
2. Choose a cut and a color treatment. **Aurora** and **Pulse** build musical arrangements from the mission seed. **Field audio** keeps the radio and beacon tones. **Mute** affects playback only. Choose **Silent** for a video without audio.
3. Switch between wide (1280 × 720) and vertical (720 × 1280) compositions. **Save frame** downloads a PNG of the current shot.
4. **Save film player** in the publisher packages the film and journal in one offline HTML file. It opens paused. In the mission hub, use **Download HTML** in the journal editor to complete the expedition.
5. **Export video** renders a 24 fps WebM with VP8 video and optional Opus audio. It requires browser support for the corresponding WebCodecs encoders, usually on HTTPS or localhost. The standalone player and PNG snapshots also work without WebCodecs.

## Publish a Deepfield expedition

[Open the standalone publisher](https://sebby1770.github.io/python-fantastic-website/deepfield.html) · [Play the full mission](https://sebby1770.github.io/murmurarium/deepfield.html) · [View the phone layout](screenshots/deepfield-mobile.png)

![Deepfield expedition journal editor with a rotating planet, simulated measurements and four editable chapters](screenshots/deepfield.png)

**Publish** assembles a four-chapter journal from the simulated mission. The cover planet is an artistic reconstruction. The transit, receiver and surface pages use the mission’s captured images and readings. Opening [the local build](docs/deepfield.html) directly starts a synthetic sample with a light curve, an audio transmission and an illustrated landscape.

1. Change the title, byline and cover illustration. Drag the globe or use its turn buttons.
2. Review the period, depth and holdout measurement on the transit page. Use **Inspect** to enlarge an observation. Play the received WAV and add an interpretation beside the original decoded message.
3. Select a landing site to edit its annotation. **Preview** opens a reading view. Use the arrows to move between pages and Escape to return.
4. **Download HTML** packages the journal, audio, images, renderer and licensed fonts into one offline file. No data upload or external service is required. Inside Deepfield, downloading also marks the publishing stage complete.

In standalone mode, **Save for Story studio** creates a separate editable JSON project. Open it in Story studio to reuse the chapter art and copy. That format supports up to 260 characters of body text and five markers per chapter. The HTML journal preserves the full readings, audio and annotations.

### Building the publisher

Run `python scripts/deepfield.py` to regenerate both portable editors, or `python scripts/freeze.py` for the full Pages build. Flask serves the journal editor at `/deepfield.html`. The builder combines the files in `deepfield/` with Story studio’s globe renderer, the shared WebM encoder and bundled fonts. No JavaScript bundler or CDN is needed.

The hub injects `window.deepfieldMission` before the editor starts. The editor posts only editable fields through `deepfield:draft` and the published title through `deepfield:complete`. In a standalone browser it uses local storage for edits where available. The completed journal contains the displayed mission record and omits unrelated hub state.

## Build a scrolling website in Story studio

[Explore Far Orbit](https://sebby1770.github.io/python-fantastic-website/story/?view=worlds) · [Try the Forma 01 camera](https://sebby1770.github.io/python-fantastic-website/story/?view=camera) · [Open the editor](https://sebby1770.github.io/python-fantastic-website/story/)

[![A ringed planet with two explorable points in Far Orbit](screenshots/far-orbit.png)](https://sebby1770.github.io/python-fantastic-website/story/?view=worlds)

Far Orbit is a fictional field guide to a ringed giant, an ocean world, a volcanic planet and a frozen moon. Drag a globe to turn it, select a **+** to uncover a detail, and scroll or open the index to change chapters. The stars and artwork move at different rates. The [phone layout](screenshots/story-mobile.png) stacks the scene above the story. In Forma 01, drag the camera to adjust its nine-blade iris.

![Story studio editor with a live preview, chapter list and artwork controls](screenshots/story.png)

1. Open [Story studio locally](http://127.0.0.1:5000/story). Select a template, or choose **Build an interactive story** in Launch kit or Motion studio to bring across your copy, colors, kinetic artwork and destination. **Open project** also reads JSON from all three studios. A film import uses its scene order, copy and movements. The reader uses scroll position to direct the transitions and plays no audio.
2. Add, duplicate and reorder up to eight chapters. Give each a heading, short label, body, artwork and transition. Turn the artwork to set the starting view. To use your own image, select a PNG, JPEG or WebP up to 16 MB. The editor resizes it to at most 1600 pixels on the long edge and embeds the result. If a detailed image still exceeds the embed limit, use a smaller source. Add alternative text for screen readers.
3. Open **Hotspots** to add up to five details per chapter. Select a position on the artwork or use the horizontal and vertical sliders. Points on a globe follow the surface and disappear as they rotate out of view.
4. Open **Site** to set the site name, light or dark theme, accent and optional final button. HTTPS, local HTTP and mailto destinations are supported. The preview keeps the link inactive. Review the expanded view, phone layout and index before exporting.
5. **Save project** downloads an editable JSON file with the images. **Export HTML** downloads a responsive standalone site with all visible images, fonts, artwork and interactions embedded. Open that file locally or serve it from a static host. A chapter link ends in `#chapter-2`, for example.

The editor needs JavaScript and a local or HTTPS server. It stores one working draft in IndexedDB where available. Save a project file before switching templates, opening another project or clearing browser data. Project imports are limited to 24 MB. The reader supports left and right arrows, Home, End and reduced motion. Escape closes details, the index or the expanded preview.

## Direct a trailer in Motion studio

![Asteria trailer editor with the pitch scene, orange folded sculpture, four scene thumbnails and original score enabled](screenshots/motion.png)

Open [Motion studio](http://127.0.0.1:5000/motion) and press **Play**. For the film above, choose **Open project** and select [the editable example](examples/asteria-trailer.json). To tell your own story, start in [Launch kit](http://127.0.0.1:5000/launch) and choose **Make a trailer**, or open a kit’s `project.json` in Motion.

1. Select a thumbnail. Edit its text and choose a layout, movement and color treatment. Each scene lasts 1–10 seconds in half-second increments. Use the arrows to reorder scenes, duplicate one to create a new beat, or remove a scene. A film supports one to eight scenes.
2. Pick **16:9**, **1:1** or **9:16** to recompose text and artwork for a presentation, square post or vertical reel. The [mobile preview](screenshots/motion-mobile.png) uses the same renderer. Expand the product name to edit the shared logo, direction and action link. Replace any sample email address before sharing.
3. Turn on **Original score** to hear a synthesized accompaniment. The product identity sets the key and timbre. Scene boundaries trigger chord changes, and the movement setting changes the pattern. Playback starts only on request. Use Space outside controls to play or pause, or focus the timeline and use the arrow keys to scrub.
4. **Save project** writes a JSON file containing your original kit, including copy, destination and Lab recipe, plus the scene sequence, frame shape and sound setting. The editor remembers one draft in this tab if storage is available. Save before switching to another kit or closing the tab.

Choose **Export film** to download a finished asset. The files are generated locally.

| Format | What you get |
| --- | --- |
| HTML | One offline player with the renderer, DM Sans and its license, playback controls, transcript and optional score. The first Action scene supplies the button label when the kit has a valid destination. |
| WebM | A seekable 24 fps VP8 video, optionally with a 48 kHz mono Opus soundtrack. Sizes are 1280 × 720, 1080 × 1080 or 720 × 1280. |
| PNG | The exact paused frame at the current output resolution. |

Use HTTPS or localhost with JavaScript enabled. WebM requires WebCodecs support for the selected tracks. The studio checks codec availability before rendering. On browsers without those encoders, the player and still image remain available.

## Build a launch kit

![Launch kit editor showing a procedural product identity and landing page](screenshots/launch-kit.png)

1. Open [Launch kit](http://127.0.0.1:5000/launch) or choose **Build launch kit** in Studio Lab to use the current palette, locked colors, type scale and text pairing.
2. Enter a product name and headline. Pick Bloom, Orbit or Wave, then use the arrows to explore variations. The name and variation number determine the geometry. Color changes preserve the geometry.
3. Use **Edit in Lab** to adjust colors and type, then return via **Build launch kit**. If the chosen pairing falls below 4.5:1, the generator searches lighter and darker text colors and uses the closer passing option by CIE76 distance. The editor flags any correction and leaves your original recipe intact.
4. Open **Page copy & link** to replace the sample description and email address. Set an HTTPS or mailto destination, or clear the button label to omit the action. For local demos, HTTP links to 127.0.0.1, localhost and [::1] are supported. The preview keeps links inactive. The downloaded page uses your real destination.
5. Review desktop, mobile, social, brand sheet, logo and icon previews. **Download kit** produces one ZIP. Expand **Inside the download** to save individual files.

| Export | How to use it |
| --- | --- |
| `index.html` | Open this self-contained responsive page directly in a browser. The CSS, SVG artwork and favicon are embedded. |
| `social.png`, `social.svg` | Share the 1200 × 630 PNG or edit the original vector card. |
| `identity.svg` | Give your team the brand sheet with colors, six type sizes and text contrast. |
| `logo.svg`, `mark.svg`, `artwork.svg`, `favicon.svg` | Reuse the wordmark, symbol, hero graphic and icon independently. |
| `tokens.css` | Apply the generated CSS variables to another page. |
| `project.json` | Choose **Open project** in the editor to restore the copy, art direction, variation and Lab recipe. |

The editor runs in a modern browser with JavaScript and HTTPS or localhost. It keeps a draft in session storage when available. Download the project file to keep your work after closing the tab. The project file includes your copy and destination URL. Exports use system fonts and work without Asteria or a build step.

## Studio Lab

1. Open [a sample recipe](http://127.0.0.1:5000/lab?seed=meridian&base=18&ratio=perfect-fourth&locks=1:ae5031&mix=0,4,0.35&pair=5,3). Change a phrase to generate five colors, or use **Shuffle**. A seed always produces the same starting palette.
2. Select a hex code to copy it. Use the pencil to edit a color or the lock to hold it while regenerating the others. Unlocking a swatch restores the current seed’s original color.
3. Try a foreground and background on the type specimen. Check the contrast report, mix colors or test your own headline at six sizes.
4. Download the full CSS theme with numbered colors, ink, foreground, background and six type sizes. Separate CSS, SCSS, JSON, Tailwind and SVG exports are available for colors alone.
5. **Save palette** keeps up to 30 recipes in this browser. **Copy lab link** shares the seed, locks, type settings, contrast selection and mixer settings. Custom preview text stays on the page. Shared URLs can expose the seed in browser history or server logs.

The interactive lab uses Web Crypto. Use HTTPS or localhost and enable JavaScript. Flask can also render submitted seeds, base sizes and ratios without JavaScript.

### Flask API

`GET /lab` and `GET /lab.json` accept the same recipe parameters.

| Parameter | Example | Meaning |
| --- | --- | --- |
| `seed` | `meridian` | Phrase hashed with SHA-256. Defaults to `asteria`. |
| `ratio` | `perfect-fourth` | `minor-third`, `major-third` (default), `perfect-fourth` or `perfect-fifth`. |
| `base` | `18` | Integer size from 12 to 24 pixels. Defaults to 16. |
| `locks` | `0:315866,3:ffe0ad` | Zero-based palette slots and six hex digits. |
| `pair` | `5,3` | Foreground and background slots. Ink is 5 and white is 6. |
| `mix` | `0,4,0.35` | Two palette slots and an optional blend fraction from 0 to 1. |

Append `detail=full` on the JSON route to include `recipe` with the resolved scale, locks, pair indexes, contrast score, mix and full CSS theme. The original `query` property contains only seed and ratio for compatibility. `GET /health` returns the service status.

### Project briefs

The form downloads a plain-text brief. Flask validates the name, email and project note through `POST /contact`. The static site prepares the file in the browser. Neither edition stores briefs or sends email.

Flask limits contact requests to eight per client address per ten minutes in each process. The application uses the connection address. Configure trusted proxy handling at deployment if your hosting stack places a proxy in front of Flask.

## Test and build

```bash
python -m pytest -q
python scripts/freeze.py
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the static preview](http://127.0.0.1:8000/). The build writes relative asset and route paths, a sitemap, a robots file and a journal RSS feed. The JSON API and health route require Flask. The [Pages address](https://sebby1770.github.io/python-fantastic-website/) is configured in `scripts/freeze.py`.

With Node.js 22 installed, pytest compares the browser and Python engines across every supported scale and a range of shared URLs. CI also checks JavaScript syntax and detects stale generated files. After template, asset or content edits, rebuild `docs/` before committing.

## Source

- `app.py` contains the Flask routes, project descriptions, journal and form validation.
- `studio.py` and `static/js/lab.js` handle the palette, WCAG contrast, CIE76 distances, mixes, type scales and exports. `static/js/workspace.js` handles interactions and browser storage.
- `static/js/kit.js` draws the identity and formats the standalone page. `launch.js` manages drafts, previews, imports and PNG rendering. `archive.js` assembles the ZIP locally.
- `static/js/motion.js` defines the editable film, deterministic frame renderer and score generator. `director.js` runs the editor and `trailer.js` handles playback and the standalone player. Motion and Deepfield Cinema share the two-track WebCodecs encoder and WebM writer in `static/js/webm.js`.
- `static/js/story.js` handles templates, project validation and portable HTML. `story-editor.js` manages the sandboxed preview and draft storage. `reader.js` handles scrolling, keyboard navigation and hotspots. `worlds.js` projects cached, tileable terrain maps onto lit spheres. `object.js` draws the camera and adjustable iris.
- `templates/` and `static/css/` provide layouts, responsive styles, reduced motion and print styles.
- `python scripts/make_assets.py` redraws the three paper studies and three project prints with the Python standard library. The renderer projects overlapping elliptical sheets into a depth buffer. Each project print uses colors from its own seed.
- The bundled Latin subsets of DM Sans and Newsreader come from Fontsource. Their SIL Open Font Licenses are in [static/fonts/](static/fonts/).
