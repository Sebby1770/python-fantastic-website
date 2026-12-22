/* Import only the public observations. The hub's other drafts, internal state
   and unpublished fields never reach the portable journal. */
function expedition(source, example = false) {
  const string = (x, fallback, n = 90) => typeof x === "string" && x.trim() ? x.trim().slice(0, n) : fallback;
  const value = (x, unit, digits = 2, multiplier = 1) =>
    Number.isFinite(x) && Number.isFinite(x * multiplier) ? (x * multiplier).toFixed(digits) + unit : "—";
  const media = (s, type) => {
    if (typeof s !== "string" || s.length > 1000000) return "";
    const allowed = type === "audio" ? /^data:audio\/(?:wav|wave|x-wav);base64,[A-Za-z0-9+/]+={0,2}$/
      : /^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/;
    return allowed.test(s) ? s : "";
  };
  const d = source.discover || {}, l = source.listen || {}, m = source.land || {};
  const name = string(source.name, "Unknown system", 60);
  const planet = string(d.name, name, 60);
  const sites = (Array.isArray(m.sites) ? m.sites : [])
    .filter(p => p && [p.x, p.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1))
    .slice(0, 24).map((p, i) => ({
      name: string(p.name, "Site " + (i + 1), 64), x: p.x, y: p.y,
    }));
  const period = value(d.period, " d", 3);
  const depth = value(d.depth, "%", 3, 100);
  const frequency = value(l.frequency, " MHz", 6);
  const terrain = string(m.title, "Surface survey");
  const message = string(l.message, "", 1400);
  const code = string(l.code, "—", 72);
  const signal = media(l.audio, "audio");
  const seed = Number.isInteger(source.seed) ? source.seed >>> 0 : 0;
  const s = d.spectrum;
  const validGas = g => typeof g === "string" && /^[A-Z][A-Za-z0-9]{0,11}$/.test(g);
  const spectrum = s && Array.isArray(s.gases) && validGas(s.target) &&
    Number.isFinite(s.confidence) && s.confidence >= 0 && s.confidence <= 1 &&
    Number.isFinite(s.exposure) && s.exposure >= 0
    ? { gases: [...new Set(s.gases.filter(validGas))].slice(0, 12), target: s.target,
        exposure: s.exposure, confidence: s.confidence } : null;
  const t = l.contact;
  const contact = t && Array.isArray(t.notes) && t.notes.length === 5 &&
    t.notes.every(n => Number.isInteger(n) && n >= 0 && n <= 7) &&
    ["greet", "trace", "echo"].includes(t.reply)
    ? { notes: [...t.notes], reply: t.reply, answer: string(t.answer, "", 200) } : null;
  const samples = (Array.isArray(m.samples) ? m.samples : [])
    .filter(p => p && [p.x, p.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1))
    .slice(0, 8).map((p, i) => ({
      name: string(p.name, "Sample " + (i + 1), 64), x: p.x, y: p.y,
      detail: string(p.detail, "", 320),
    }));
  const q = d.moon, f = l.flight, o = m.outpost;
  const bounded = (n, max = 1) => Number.isFinite(n) && n >= 0 && n <= max;
  const moon = q && Number.isFinite(q.period) && q.period > 0 && Number.isFinite(q.phase) &&
    bounded(q.radius) && bounded(q.confidence) && bounded(q.window, 1e6)
    ? { name: string(q.name, "Companion", 64), period: q.period, phase: q.phase,
        radius: q.radius, confidence: q.confidence, window: q.window } : null;
  const flight = f && bounded(f.time, 1e7) && bounded(f.fuel, 100) &&
    Number.isInteger(f.beacons) && bounded(f.beacons, 3) && typeof f.assisted === "boolean"
    ? { destination: string(f.destination, "Approach", 64), time: f.time,
        fuel: f.fuel, beacons: f.beacons, assisted: f.assisted } : null;
  if (flight && Array.isArray(f.track) && f.track.length >= 2 && f.track.length <= 180 &&
      f.track.every(point => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite) &&
        Math.abs(point[0]) <= 157 && Math.abs(point[1]) <= 99 && bounded(point[2], 3000))) {
    flight.track = f.track.map(point => point.slice());
  }
  const modules = (Array.isArray(o?.modules) ? o.modules : [])
    .filter(p => p && bounded(p.x) && bounded(p.y) && typeof p.type === "string")
    .slice(0, 36).map(p => ({ type: string(p.type, "module", 32), x: p.x, y: p.y }));
  const outpost = modules.length && Number.isInteger(o.crew) && bounded(o.crew, 1e6) &&
    Number.isFinite(o.power) && bounded(o.days, 1e7) && typeof o.stable === "boolean"
    ? { name: string(o.name, "Survey base", 64), crew: o.crew, power: o.power,
        days: o.days, stable: o.stable, modules } : null;
  const chapters = [
    {
      section: "Cover", title: planet,
      caption: d.name && message && m.title
        ? "We followed a fading star and a radio signal to " + terrain + "."
        : "A field journal from the " + name + " system.",
      metrics: [["Orbit", period], ["Carrier", frequency], ["Elevation", value(m.elevation, " m", 0)]],
    },
    {
      section: "Transit", title: "A dip in the light",
      caption: Number.isFinite(d.period) && Number.isFinite(d.depth)
        ? `Each pass of ${planet} dims its star by ${depth}. The pattern returns every ${d.period.toFixed(3)} days.`
        : "No transit was recorded. This observation remains open.",
      image: media(d.image), alt: "Transit light curve", spectrum, moon,
      depth: Number.isFinite(d.depth) && d.depth >= 0 && d.depth <= 1 ? d.depth : null,
      metrics: [["Period", period], ["Depth", depth], ["Duration", value(d.duration, " h")],
        ["Holdout depth", value(d.holdout, "%", 3, 100)], ["Repeats", value(d.repeats, "", 0)]],
    },
    {
      section: "Signal", title: "A voice in the noise",
      caption: message ? "The receiver resolved a sequence of pulses. The original decoded transmission is reproduced below."
        : "The receiver is still listening. No message was decoded.",
      image: media(l.image), alt: "Receiver observation", audio: signal, message, contact, flight,
      metrics: [["Carrier", frequency], ["Call sign", code]],
    },
    {
      section: "Landing", title: terrain,
      caption: m.title ? `The final approach brought ${terrain} into view.${sites.length ? " Select a marker to inspect the survey notes." : ""}`
        : "The mission has no landing record yet.",
      image: media(m.image), alt: "Terrain survey of " + terrain,
      metrics: [["Elevation", value(m.elevation, " m", 0)], ["Sites", String(sites.length)]],
      sites, samples, outpost,
    },
  ];
  return { name, seed, planet, example, chapters };
}

function initialEdits(mission, draft = {}) {
  const edits = draft && draft.version === 1 ? draft : {};
  const text = (value, fallback, max) => typeof value === "string" ? value.slice(0, max) : fallback.slice(0, max);
  return {
    version: 1,
    chapter: Number.isInteger(edits.chapter) && edits.chapter >= 0 && edits.chapter < 4 ? edits.chapter : 0,
    exhibition: gallerySettings(edits.exhibition), film: filmOptions(edits.film),
    author: text(edits.author, "Deepfield survey team", 64),
    world: ["rings", "ocean", "ember", "frost"].includes(edits.world) ? edits.world : "rings",
    chapters: mission.chapters.map((chapter, i) => ({
      title: text(edits.chapters?.[i]?.title, chapter.title, 68),
      caption: text(edits.chapters?.[i]?.caption, chapter.caption, 340),
    })),
    notes: mission.chapters[3].sites.map((site, i) =>
      text(edits.notes?.[i], `Survey position · ${(site.x * 100).toFixed(1)}% east, ${(site.y * 100).toFixed(1)}% south of the upper left corner.`, 240)),
  };
}

function applyEdits(mission, edits) {
  const chapters = mission.chapters.map((c, i) => ({
    ...c, title: edits.chapters[i].title.trim() || c.title, caption: edits.chapters[i].caption.trim(),
  }));
  chapters[3].sites = chapters[3].sites.map((site, i) => ({ ...site, note: edits.notes[i].trim() }));
  return { ...mission, chapters, exhibition: gallerySettings(edits.exhibition), film: filmOptions(edits.film), author: edits.author.trim(), world: edits.world };
}

// JSON is inert inside the script even if any title or annotation contains a
// script end tag. Only the reader, visible data and licensed typography travel.
function portableExpedition(book, assets, premiere = false) {
  const title = book.chapters[0].title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const record = JSON.stringify(book).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Deepfield</title>
<link rel="icon" href="data:,">
<style>${assets.style}</style>
</head>
<body class="standalone">
<main id="edition">${assets.pages}</main>
<template id="font-licenses">${assets.license}</template>
<script>
${createWorldRenderer}
${editionReader}
${webmWriter}
const AUDIO_CONFIG = ${JSON.stringify(AUDIO_CONFIG)};
${encodeScore}
${recordWebM}
${filmOptions}
${filmPlan}
${filmSound}
${filmArtist}
${cinemaPlayer}
${gallerySettings}
${collection}
${lunarGlobe}
${settlementModel}
${museumHall}
${exhibition}
const publication = ${record};
editionReader(document.querySelector("#edition"), publication);
cinemaPlayer(() => publication, null, null, ${premiere === true});
exhibition(() => publication, null, null, ${premiere === "exhibition"});
<\/script>
</body>
</html>`;
}

// Asteria Story Studio is a general-purpose format with a 260-character body
// and five pins per page. Keep the original observations as reusable images.
function asStoryProject(book) {
  return {
    format: "asteria-story-1", name: book.chapters[0].title.slice(0, 32),
    accent: "#ffab62", theme: "Night", cta: "", href: "",
    brand: {
      style: "orbit", hash: [book.seed & 255, (book.seed >> 8) & 255, (book.seed >> 16) & 255],
      palette: ["#273056", "#57548c", "#e06f45", "#ffab62", "#ffebd3"],
    },
    chapters: book.chapters.map((c, i) => ({
      title: c.title.slice(0, 60), label: c.section,
      body: [c.caption, c.message, i === 0 ? book.author : ""].filter(Boolean).join(" · ").slice(0, 260),
      media: c.image ? "photo" : book.world, photo: c.image || "", alt: (c.alt || "").slice(0, 160),
      angle: book.seed % 360, transition: i ? "Lift" : "Orbit",
      pins: (c.sites || []).slice(0, 5).map(site => ({
        label: site.name.slice(0, 40), note: site.note.slice(0, 220),
        x: Math.round(site.x * 100), y: Math.round(site.y * 100),
      })),
    })),
  };
}
