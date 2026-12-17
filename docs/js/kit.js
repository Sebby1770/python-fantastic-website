/* Deterministic, network-free identity and launch page renderer. Shares Lab's math. */
const KIT_STYLES = ["bloom", "orbit", "wave"];
const KIT_LIMITS = { name: 32, headline: 72, description: 180, cta: 32, href: 512 };
const KIT_EXAMPLE = {
  name: "Morrow",
  headline: "A second home for ideas.",
  description: "Collect notes, links and sketches in one searchable workspace for your team.",
  cta: "Request access",
  href: "mailto:hello@example.com",
};

function kitExample(query = "") {
  const recipe = readRecipe(query || "?seed=Morrow");
  return { copy: { ...KIT_EXAMPLE }, style: "bloom", variant: 0, recipe };
}

// Only content, named art directions and Lab query parameters can enter a project.
// No generated markup or CSS is loaded from the file.
function writeProject(project) {
  const { copy, style, variant, recipe } = project;
  return JSON.stringify({ format: "asteria-kit-1", copy, style, variant, lab: recipeQuery(recipe) }, null, 2);
}

function readProject(source) {
  const file = JSON.parse(source);
  if (file?.format !== "asteria-kit-1" || !KIT_STYLES.includes(file.style) ||
      !Number.isInteger(file.variant) || file.variant < 0 || file.variant > 999 ||
      typeof file.lab !== "string") throw new Error("Invalid project");
  const project = kitExample(file.lab);
  for (const [key, limit] of Object.entries(KIT_LIMITS)) {
    const field = file.copy?.[key];
    if (typeof field !== "string" || field.length > limit) throw new Error("Invalid copy");
    project.copy[key] = field;
  }
  project.style = file.style;
  project.variant = file.variant;
  return project;
}

function kitLink(value) {
  const text = value.trim();
  if (/^mailto:[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/i.test(text)) return text;
  try {
    const url = new URL(text);
    const local = url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if ((url.protocol === "https:" || local) && !url.username && !url.password) return url.href;
  } catch { /* Missing or incomplete links have no active destination. */ }
  return "";
}

function cleanCopy(value) {
  return value.replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().toWellFormed();
}

function xml(value) {
  return cleanCopy(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// Search along both shade and tint ramps. Choose the smallest perceptual change
// that clears the body-text threshold, preserving the selected background.
function readableInk(fg, bg) {
  if (passesAa(fg, bg)) return fg;
  const options = ["#000000", "#ffffff"].filter((end) => passesAa(end, bg));
  const fixes = options.map((end) => {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 12; i++) {
      const t = (low + high) / 2;
      if (passesAa(mixHex(fg, end, t), bg)) high = t;
      else low = t;
    }
    return mixHex(fg, end, high);
  });
  return fixes.sort((a, b) => deltaE76(fg, a) - deltaE76(fg, b))[0];
}

function svgCanvas(width, height, label, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${xml(label)}">${body}</svg>`;
}

function svgURL(svg) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function repeatShape(count, draw) {
  return Array.from({ length: count }, (_, index) => draw(index, index / count)).join("");
}

function kitMark(style, hash, color) {
  const count = 5 + hash[0] % 6;
  const tilt = hash[1] % 48;
  if (style === "wave") {
    const rise = 20 + hash[2] % 14;
    const bend = 28 + hash[0] % 40;
    return `<g stroke="${color}" fill="none" stroke-width="8" stroke-linecap="round">` +
      repeatShape(4, (i) => {
        const y = 12 + i * 15;
        return `<path d="M9 ${y + rise}C${bend} ${y + rise} ${100 - bend} ${y} 91 ${y}"/>`;
      }) + "</g>";
  }
  if (style === "orbit") {
    return `<g transform="rotate(${tilt - 36} 50 50)" stroke="${color}" stroke-width="6" fill="none">` +
      repeatShape(4, (i) => `<ellipse cx="50" cy="${26 + i * 16}" rx="41" ry="14"/>`) + "</g>";
  }
  return `<g fill="${color}">` + repeatShape(count, (_, t) =>
    `<ellipse transform="rotate(${360 * t + tilt} 50 50)" cx="50" cy="25" rx="${9 + hash[2] % 6}" ry="24"/>`) + "</g>";
}

function kitArtwork(style, hash, palette, fg, bg) {
  // Independent of text length and device dimensions: the SVG is the master.
  const [one, two, three, four, five] = palette;
  const dark = shade(one, .5);
  const light = tint(four, .38);
  const phase = hash[1] % 90;
  const gradient = (id, colors) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">` +
    colors.map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join("") +
    "</linearGradient>";
  let shape;
  if (style === "orbit") {
    const count = 58 + hash[0] % 28;
    shape = repeatShape(count, (i, t) => {
      const angle = t * 180 + phase;
      const radius = Math.round(220 + 42 * Math.sin(4 * t * Math.PI));
      return `<ellipse transform="rotate(${angle} 300 300)" cx="300" cy="300" rx="${radius}" ry="${86 + hash[2] % 48}" fill="none" stroke="url(#skin)" stroke-width="3.4"/>`;
    });
  } else if (style === "wave") {
    const offset = 28 + hash[2] % 120;
    shape = repeatShape(34, (i, t) => {
      const y = Math.round(55 + 372 * t);
      const a = Math.round(82 * Math.cos(t * Math.PI));
      const b = Math.round(offset * Math.sin(t * Math.PI));
      return `<path transform="rotate(-10 300 300)" d="M40 ${y + 32} C190 ${y - a} 285 ${y + 2 * b} 390 ${y + 10} Q480 ${y - b} 560 ${y} L560 ${y + 56} C410 ${y - b} 340 ${y + 260} 40 ${y + 72}Z" fill="url(#skin)" stroke="${light}" stroke-width=".8"/>`;
    });
  } else {
    const count = (5 + hash[0] % 6) * 3;
    const sweep = 6 + hash[2] % 38;
    // Share the Bézier edge of each petal with its neighbor to close the spiral.
    const rim = (t) => {
      const angle = t * Math.PI * 2 + phase * Math.PI / 180;
      const point = (x, y) => [
        300 + x * Math.cos(angle) - y * Math.sin(angle),
        300 + x * Math.sin(angle) + y * Math.cos(angle),
      ].map(Math.round).join(" ");
      const r = 237 + 15 * Math.cos(t * Math.PI * 6);
      return {
        tip: point(0, -r), peak: point(45, -r - 45),
        base: point(0, -10), near: point(65 + sweep, -76), far: point(-145 - sweep, -148),
      };
    };
    shape = repeatShape(count, (i, t) => {
      const a = rim(t);
      const b = rim((i + 1) / count);
      const path = `M${a.base} C${a.near} ${a.far} ${a.tip} Q${a.peak} ${b.tip} C${b.far} ${b.near} ${b.base}Z`;
      return `<path d="${path}" fill="url(#skin)" stroke="${light}" stroke-width=".75"/>`;
    });
  }
  const stops = style === "wave" ? [two, one, five, three, dark] : [light, three, two, one, dark];
  // A monochrome user palette still yields a recognisable silhouette.
  if (stops.every((color) => contrastRatio(color, bg) < 1.6)) stops.splice(1, 3, fg, bg, fg);
  return svgCanvas(600, 600, "Generative " + style, `<defs>${gradient("skin", stops)}</defs>${shape}`);
}

function wrapCard(text) {
  // Approximate in em and fit each line into the available width. Long product
  // names and scripts without spaces may break between code points.
  function units(point) {
    if (/\s/.test(point)) return .29;
    if (/[iIl!.,':;|]/.test(point)) return .27;
    if (/[MWmw]/.test(point) || point.codePointAt(0) >= 0x3000) return .99;
    return /[A-Z]/.test(point) ? .74 : .57;
  }
  for (let size = 88; size >= 24; size -= 2) {
    const lines = [];
    let line = "";
    let width = 0;
    for (const word of text.split(" ")) {
      const length = Array.from(word).reduce((sum, c) => sum + units(c), 0);
      if (line && (width + length + .29) * size > 506) {
        lines.push(line);
        line = "";
        width = 0;
      }
      if (line) { line += " "; width += .29; }
      for (const c of word) {
        if ((width + units(c)) * size > 506) {
          lines.push(line);
          line = "";
          width = 0;
        }
        line += c;
        width += units(c);
      }
    }
    if (line) lines.push(line);
    if (lines.length * size * 1.07 < 355) return { lines, size };
  }
}

function kitLogo(copy, mark, fg) {
  const { name } = copy;
  const fontSize = Math.min(96, 720 / Math.max(1, Array.from(name).length));
  const label = `<text x="150" y="110" dominant-baseline="central" font-family="Arial,sans-serif" font-size="${fontSize}" font-weight="bold" letter-spacing="-.05em" fill="${fg}">${xml(name)}</text>`;
  return svgCanvas(900, 220, name, `<g transform="translate(18 50) scale(1.2)">${mark}</g>${label}`);
}

function kitCard(copy, tone, logo, artwork) {
  const { fg, bg } = tone;
  const { lines, size } = wrapCard(copy.headline);
  const baseline = 335 - (lines.length - 1) * size * .535 + size * .34;
  const heading = lines.map((line, i) =>
    `<text x="62" y="${baseline + i * size * 1.07}" font-family="Arial,sans-serif" font-weight="bold" letter-spacing="-.055em" font-size="${size}" fill="${fg}">${xml(line)}</text>`).join("");
  return svgCanvas(1200, 630, copy.name + " — " + copy.headline,
    `<rect width="1200" height="630" fill="${bg}"/><g transform="translate(52 22) scale(.45)">${logo}</g>` +
    heading + `<g transform="translate(580 15)">${artwork}</g>`);
}

function identitySheet(project, tone, logo, artwork) {
  const { palette, fg, bg, scale } = tone;
  const { ratio, base } = project.recipe;
  const rule = '<path d="M56 793 H1384" stroke="#c6c8c3"/>';
  const caption = (x, y, text, size = 21) =>
    `<text x="${x}" y="${y}" font-family="Arial,sans-serif" font-size="${size}" fill="#161a1d">${xml(text)}</text>`;
  const swatches = palette.map((hex, i) => {
    const x = 56 + i * 268;
    return `<rect x="${x}" y="546" width="256" height="150" fill="${hex}"/>` +
      caption(x, 738, `0${i + 1}   /   ${hex}`, 23);
  }).join("");
  const steps = scale.map((size, i) => caption(56 + i * 160, 925, size + "px", 26)).join("");
  return svgCanvas(1440, 990, "Brand guidelines for " + project.copy.name,
    `<rect width="1440" height="990" fill="#fafaf5"/>` +
    caption(56, 64, "IDENTITY SHEET", 24) +
    caption(1094, 64, `AA   /   ${contrastRatio(fg, bg).toFixed(2)}:1 contrast`) +
    `<rect x="56" y="105" width="1328" height="413" fill="${bg}"/>` +
    `<g transform="translate(100 215) scale(.84)">${logo}</g>` +
    `<g transform="translate(930 105) scale(.685)">${artwork}</g>` +
    swatches + rule +
    caption(56, 852, `TYPE SCALE    /    ${ratioLabel(ratio)} × ${TYPE_RATIOS[ratio]}    /    ${base}px base`) +
    steps + caption(1094, 852, "FOREGROUND  /  " + fg) + caption(1094, 925, "BACKGROUND  /  " + bg));
}

function kitPage(copy, style, tone, mark, artwork, icon) {
  const { fg, bg, scale } = tone;
  const href = kitLink(copy.href);
  const button = href && copy.cta
    ? `<a href="${xml(href)}">${xml(copy.cta)} <span aria-hidden="true">↗</span></a>` : "";
  const display = Math.round(clamp(scale[4] * 2, 56, 110));
  const title = copy.headline.length > 48 ? display * .75 : display;
  const font = style === "orbit" ? "Georgia,serif" : "Arial,sans-serif";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${xml(copy.name)} — ${xml(copy.headline)}</title>
<meta name="description" content="${xml(copy.description)}">
<meta name="theme-color" content="${bg}">
<link rel="icon" href="${svgURL(icon)}">
<style>
${themeTokens(tone)}
*{box-sizing:border-box}
body{margin:0 auto;width:min(90%,1450px);font:var(--studio-type-0)/1.46 Arial,sans-serif;background:var(--studio-paper);color:var(--studio-text);overflow-wrap:anywhere}
header,main,a{display:flex;align-items:center}
header{gap:.38em;font-size:clamp(24px,2.35vw,36px);padding:1em 0;letter-spacing:-.055em;font-weight:700}
header svg{width:1.35em;flex:none}
main{min-height:calc(100svh - 8em);gap:2vw;padding-bottom:5vw}
section{flex:1;min-width:0}
h1{font-family:${font};font-weight:${style === "orbit" ? 400 : 700};font-size:clamp(2.6rem,${title / 12}vw,${title}px);line-height:.97;letter-spacing:-.066em;margin:0;text-wrap:balance}
p{font-size:clamp(16px,var(--studio-type-1),24px);max-width:23em;margin:1.5em 0;letter-spacing:-.02em;text-wrap:pretty}
a{border-radius:${style === "wave" ? "6px" : "3em"};width:fit-content;max-width:100%;padding:1em 1.6em;background:var(--studio-text);color:var(--studio-paper);font-weight:bold;gap:1em;text-decoration:none}
a:hover{text-decoration:underline}
a:focus-visible{outline:3px solid;outline-offset:4px;outline-color:var(--studio-text)}
.art{width:49%;line-height:0}
.art svg{width:100%;height:auto}
@media(max-width:720px){main{flex-direction:column;align-items:start;min-height:0;padding:2.5em 0;gap:1.6em}section{width:100%}h1{font-size:clamp(2.5rem,12vw,${title}px)}.art{width:min(100%,420px);align-self:center}}
</style>
</head>
<body>
<header><svg aria-hidden="true" viewBox="0 0 100 100">${mark}</svg>${xml(copy.name)}</header>
<main>
<section>
<h1>${xml(copy.headline)}</h1>
<p>${xml(copy.description)}</p>
${button}
</section>
<div class="art" aria-hidden="true">${artwork}</div>
</main>
</body>
</html>`;
}

async function buildKit(project) {
  const { style, variant, recipe } = project;
  const copy = Object.fromEntries(Object.entries(project.copy).map(([k, text]) => [k, cleanCopy(text)]));
  const [model, hash] = await Promise.all([
    composeRecipe(recipe), sha256Bytes(JSON.stringify([copy.name, variant])),
  ]);
  const { palette, bg } = model;
  const fg = readableInk(model.fg, bg);
  const tone = { ...model, fg };
  const mark = kitMark(style, hash, fg);
  const icon = svgCanvas(100, 100, copy.name, `<rect width="100" height="100" rx="22" fill="${bg}"/>` +
    `<g transform="translate(9 9) scale(.82)">${mark}</g>`);
  const artwork = kitArtwork(style, hash, palette, fg, bg);
  const logo = kitLogo(copy, mark, fg);
  return {
    palette, bg, fg, score: contrastRatio(fg, bg), corrected: model.fg !== fg,
    files: {
      "index.html": kitPage(copy, style, tone, mark, artwork, icon),
      "social.svg": kitCard(copy, tone, logo, artwork),
      "identity.svg": identitySheet(project, tone, logo, artwork),
      "logo.svg": logo,
      "mark.svg": svgCanvas(100, 100, copy.name, mark),
      "artwork.svg": artwork,
      "favicon.svg": icon,
      "tokens.css": themeTokens(tone),
      "project.json": writeProject(project),
    },
  };
}
