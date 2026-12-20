/* The project is a small, strictly typed document. Editor state and generated
   markup never become executable input when a saved project is reopened. */
const STORY_MEDIA = {
  rings: "Ringed planet", ocean: "Ocean planet", ember: "Lava planet", frost: "Ice planet",
  camera: "Camera", identity: "Kinetic logo", photo: "Your image",
};
const STORY_TRANSITIONS = ["Orbit", "Lift", "Dissolve"];
const STORY_LIMIT = 8;
const STORY_SIZE = 24 * 1024 * 1024;

function storyChapter(title, media = "rings", label = "", body = "", pins = []) {
  return { title, label, body, media, pins, angle: 0, transition: "Orbit", photo: "", alt: "" };
}

function storyTemplate(template = "worlds") {
  const pin = (x, y, label, note) => ({ x, y, label, note });
  const chapter = storyChapter;
  const story = {
    format: "asteria-story-1", name: "Far Orbit", theme: "Night", accent: "#ffab74", cta: "", href: "",
    brand: { hash: [32, 97, 123], style: "bloom", palette: ["#833719", "#fd642d", "#fd9844", "#f6d67e", "#ffecd3"] },
    chapters: [
      chapter("Aurea", "rings", "The amber giant", "At the edge of the Lyra Drift, a trillion shards of ice turn the light of two suns into a single golden line.", [
        pin(34, 33, "The long storm", "A storm two continents wide has followed the same latitude for three centuries."),
        pin(67, 63, "The glass belt", "The first explorers mistook this bright seam of ice for a bridge across the sky."),
      ]),
      chapter("Neris", "ocean", "The blue archive", "An ocean with no shores. Beneath the pale currents, reefs preserve the sounds of extinct languages.", [
        pin(44, 53, "Echo reef", "Every drifting shell adds a note to the oldest living recording in the Drift."),
        pin(71, 27, "The cold stream", "Here the water moves against the wind, carrying blue spores toward the pole."),
      ]),
      chapter("Vesper", "ember", "The burning seam", "A cooling world writes in fire. Every night the dark hemisphere opens along a new fault line.", [
        pin(58, 39, "The furnace", "Tidal stress pulls the crust apart. A river of molten glass widens beneath the survey ship."),
        pin(38, 68, "Cinder plain", "Glass beads collect in the hollows, chiming like bells whenever the ground shakes."),
      ]),
      chapter("Kivo", "frost", "The quiet moon", "The last light in the Drift. A frozen sky hangs over the abandoned dishes of a listening station.", [
        pin(37, 36, "Station 07", "The final recorded signal was a map. All four worlds were there, drawn by someone looking back."),
      ]),
    ],
  };
  if (template === "camera") {
    story.name = "Forma 01";
    story.theme = "Paper";
    story.accent = "#d64a1c";
    story.chapters = [
      chapter("Stay curious.", "camera", "01 / Pocket camera", "A camera for the long way home. Drag the lens to see the mechanical iris open and close.", [
        pin(55, 51, "Six stops of light", "Turn the aperture ring to move from a soft portrait to a crisp street scene."),
        pin(15, 34, "Optical finder", "Frame the shot without turning on a screen. The viewfinder stays bright even after sunset."),
      ]),
      chapter("By feel.", "camera", "02 / Controls", "A ridged grip, two knurled dials and a single shutter button. Find every control without looking down.", [
        pin(27, 24, "Shutter release", "Half a press locks focus. A full press catches the moment."),
        pin(16, 61, "Grip", "Fine grooves give your fingers a secure hold in light rain."),
      ]),
      chapter("After dark.", "camera", "03 / Optics", "Open the iris for the last shot of the evening. A nine-blade aperture shapes the streetlights behind your subject.", [
        pin(57, 55, "The iris", "Drag horizontally to watch nine curved blades change the size of the entrance pupil."),
      ]),
    ];
    story.chapters[1].angle = 180;
    story.chapters[1].transition = "Lift";
    story.chapters[2].angle = 45;
    story.chapters[2].transition = "Dissolve";
  }
  return story;
}

async function storyFromFilm(film) {
  const { name, style, hash, palette, href } = await motionIdentity(film.kit);
  const story = storyTemplate();
  story.name = name || "New story";
  story.brand = { style, hash, palette };
  story.href = href;
  story.cta = film.scenes.find(s => s.type === "Action")?.text.slice(0, 32) || film.kit.copy.cta;
  story.accent = palette[2];
  story.chapters = film.scenes.map((scene, i) => {
    const short = scene.text.length <= 60;
    const title = short ? scene.text : scene.type === "Story" ? "In detail" : story.name;
    const body = short ? "" : scene.text;
    const chapter = storyChapter(title, "identity", story.name + " / " + scene.type, body);
    chapter.angle = i * 45;
    chapter.transition = { Spin: "Orbit", Pulse: "Lift", Drift: "Dissolve" }[scene.move];
    return chapter;
  });
  return story;
}

async function readStory(source) {
  if (typeof source !== "string" || source.length > STORY_SIZE) throw new Error("File too large");
  const doc = JSON.parse(source);
  if (["asteria-kit-1", "asteria-motion-1"].includes(doc?.format)) return storyFromFilm(readFilm(source));
  function valid(condition) {
    if (!condition) throw new Error("Invalid project");
  }
  function text(value, max) {
    valid(typeof value === "string" && value.length <= max);
    return value;
  }
  function color(hex) {
    valid(typeof hex === "string" && /^#[\da-f]{6}$/i.test(hex));
    return hex;
  }
  function position(value, max) {
    valid(Number.isInteger(value) && value >= 0 && value <= max);
    return value;
  }
  valid(doc?.format === "asteria-story-1" && ["Night", "Paper"].includes(doc.theme));
  valid(Array.isArray(doc.chapters) && doc.chapters.length > 0 && doc.chapters.length <= STORY_LIMIT);
  const { style, hash, palette } = doc.brand;
  valid(KIT_STYLES.includes(style) && Array.isArray(hash) && hash.length === 3);
  valid(Array.isArray(palette) && palette.length === 5);
  return {
    format: doc.format, name: text(doc.name, 32), theme: doc.theme, accent: color(doc.accent),
    cta: text(doc.cta, 32), href: text(doc.href, 512),
    brand: { style, hash: hash.map(byte => position(byte, 255)), palette: palette.map(color) },
    chapters: doc.chapters.map(c => {
      valid(typeof c.media === "string" && Object.hasOwn(STORY_MEDIA, c.media));
      valid(Array.isArray(c.pins) && c.pins.length <= 5 && STORY_TRANSITIONS.includes(c.transition));
      const photo = text(c.photo, 2800000);
      valid(!photo || /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/]+={0,2}$/i.test(photo));
      valid(c.media !== "photo" || !!photo);
      const pins = c.pins.map(pin => ({
        x: position(pin.x, 100), y: position(pin.y, 100),
        label: text(pin.label, 40), note: text(pin.note, 220),
      }));
      return {
        ...storyChapter(text(c.title, 60), c.media, text(c.label, 48), text(c.body, 260), pins),
        angle: position(c.angle, 360), transition: c.transition, photo, alt: text(c.alt, 160),
      };
    }),
  };
}

// The reader receives display content only. In particular, a hidden upload or
// an unfinished destination must not accidentally travel with a published page.
function displayStory(story) {
  return {
    ...story, href: story.cta.trim() ? kitLink(story.href) : "",
    chapters: story.chapters.map(c => c.media === "photo" ? c : { ...c, photo: "", alt: "" }),
  };
}

function storyHTML(story, assets, preview = false) {
  const visible = displayStory(story);
  const data = JSON.stringify(visible).replaceAll("<", "\\u003c");
  const transcript = visible.chapters.map(c => `<h2>${xml(c.title)}</h2><p>${xml(c.body)}</p>`).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,">
<title>${xml(story.name || "Story")}</title>
<style>
@font-face{font-family:"DM Sans";font-weight:100 1000;src:url(data:font/woff2;base64,${assets.font})}
${assets.css}
</style>
</head>
<body>
<noscript>${transcript}</noscript>
<div id="steps" aria-hidden="true"></div>
<main>
  <canvas id="stars" aria-hidden="true"></canvas>
  <header>
    <span class="signature"><svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="20" cy="20" r="13"/><ellipse cx="20" cy="20" rx="20" ry="5" transform="rotate(-27 20 20)"/></svg><span id="name"></span></span>
    <button id="index" aria-expanded="false" aria-controls="contents">Index <span>+</span></button>
  </header>
  <div id="spread">
    <div id="visual">
      <div id="object">
        <canvas id="subject" role="img" aria-label="Chapter artwork"></canvas>
        <img id="photo" alt="" hidden draggable="false">
        <div id="points"></div>
      </div>
      <div id="rotate">
        <button id="left" aria-label="Turn left">←</button><span id="hint"></span><button id="right" aria-label="Turn right">→</button>
      </div>
    </div>
    <article aria-live="polite" aria-atomic="true">
      <p id="label"></p>
      <h1 id="title"></h1>
      <p id="body"></p>
      <a id="action" hidden></a>
    </article>
  </div>
  <footer>
    <button id="previous" aria-label="Previous chapter">←</button>
    <span id="counter"></span><div id="progress"><span></span></div><span id="total"></span>
    <button id="next">Next <span>↓</span></button>
  </footer>
  <nav id="contents" aria-label="Chapters" hidden></nav>
  <div id="callout" role="dialog" aria-labelledby="pin-title" hidden>
    <button id="dismiss" aria-label="Close detail">×</button>
    <strong id="pin-title"></strong>
    <p id="pin-note"></p>
  </div>
  <div id="notice" role="status" hidden></div>
</main>
<template id="dm-sans-license">${assets.license.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</template>
<script>
${createWorldRenderer}
${drawCamera}
${drawSculpture}
(${storyReader})(${data}, ${preview});
</script>
</body>
</html>`;
}
