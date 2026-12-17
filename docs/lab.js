/* Mirrors studio.py: SHA-256 seed, HSL palette, WCAG contrast, mix/shade/tint, CIE76, pairings, CSS/SCSS/JSON/Tailwind/SVG tokens, type scale. */

const XYZ_D65 = [0.95047, 1, 1.08883];
const LAB_DELTA = 6 / 29;
const LAB_DELTA_CUBE = LAB_DELTA ** 3;

const INK = "#101418";
const HUE_OFFSETS = [0, 24, 48, 172, 208];
const SATS = [0.58, 0.52, 0.46, 0.5, 0.42];
const LIGHTS = [0.3, 0.42, 0.54, 0.66, 0.78];
const TYPE_RATIOS = {
  "minor-third": 1.2,
  "major-third": 1.25,
  "perfect-fourth": 1.333,
  "perfect-fifth": 1.5,
};

function clamp(value, low, high) {
  if (value < low) return low;
  if (value > high) return high;
  return value;
}

function hueToRgb(p, q, t) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

function hslToHex(h, s, l) {
  h = (((h % 360) + 360) % 360) / 360;
  s = clamp(s, 0, 1);
  l = clamp(l, 0, 1);
  const toChannel = (value) => Math.floor(value * 255 + 0.5).toString(16).padStart(2, "0");
  if (s === 0) {
    const channel = toChannel(l);
    return `#${channel}${channel}${channel}`;
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return `#${toChannel(hueToRgb(p, q, h + 1 / 3))}${toChannel(hueToRgb(p, q, h))}${toChannel(hueToRgb(p, q, h - 1 / 3))}`;
}

function paletteFromDigest(digest) {
  const baseHue = ((digest[0] << 8) | digest[1]) % 360;
  const colors = [];
  for (let index = 0; index < 5; index += 1) {
    const hue = (baseHue + HUE_OFFSETS[index] + (digest[2 + index] / 255) * 36 - 18) % 360;
    const sat = clamp(SATS[index] + (digest[8 + index] / 255) * 0.1 - 0.05, 0.28, 0.78);
    const light = clamp(LIGHTS[index] + (digest[14 + index] / 255) * 0.08 - 0.04, 0.18, 0.86);
    colors.push(hslToHex(hue, sat, light));
  }
  return colors;
}

function linearize(channel) {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function hexToRgb(color) {
  let raw = String(color).trim().replace(/^#/, "");
  if (raw.length === 3) {
    raw = raw.split("").map((part) => part + part).join("");
  }
  if (raw.length !== 6) {
    throw new Error(`Invalid hex color: ${color}`);
  }
  return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16)];
}

function mixHex(a, b, t) {
  const amount = clamp(Number(t), 0, 1);
  const [redA, greenA, blueA] = hexToRgb(a);
  const [redB, greenB, blueB] = hexToRgb(b);
  const mix = (left, right) => {
    const value = (left / 255) * (1 - amount) + (right / 255) * amount;
    return Math.floor(value * 255 + 0.5);
  };
  const hex = (channel) => channel.toString(16).padStart(2, "0");
  return `#${hex(mix(redA, redB))}${hex(mix(greenA, greenB))}${hex(mix(blueA, blueB))}`;
}

function shade(hexColor, amount = 0.15) {
  return mixHex(hexColor, "#000000", amount);
}

function tint(hexColor, amount = 0.15) {
  return mixHex(hexColor, "#ffffff", amount);
}

function relativeLuminance(color) {
  const [red, green, blue] = hexToRgb(color);
  return 0.2126 * linearize(red) + 0.7152 * linearize(green) + 0.0722 * linearize(blue);
}

function contrastRatio(hexA, hexB) {
  const first = relativeLuminance(hexA);
  const second = relativeLuminance(hexB);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

function passesAa(hexA, hexB, large = false) {
  return contrastRatio(hexA, hexB) >= (large ? 3 : 4.5);
}

function passesAaa(hexA, hexB, large = false) {
  return contrastRatio(hexA, hexB) >= (large ? 4.5 : 7);
}

function passesUi(hexA, hexB) {
  return contrastRatio(hexA, hexB) >= 3;
}

function cssVariables(palette) {
  const tokens = palette.map((color, index) => `--studio-${index + 1}: ${color};`);
  tokens.push(`--studio-ink: ${INK};`);
  return `:root { ${tokens.join(" ")} }`;
}

function scssMap(palette) {
  const tokens = palette.map((color, index) => `"${index + 1}": ${color}`);
  tokens.push(`"ink": ${INK}`);
  return `$studio: (${tokens.join(", ")});`;
}

function roundInt(value) {
  return Math.floor(value + 0.5);
}

function hexToHsl(color) {
  const [red, green, blue] = hexToRgb(color).map((channel) => channel / 255);
  const maxC = Math.max(red, green, blue);
  const minC = Math.min(red, green, blue);
  const light = (maxC + minC) / 2;
  let hue = 0;
  let sat = 0;
  if (maxC !== minC) {
    const delta = maxC - minC;
    const denom = 1 - Math.abs(2 * light - 1);
    sat = denom ? delta / denom : 0;
    if (maxC === red) {
      hue = ((green - blue) / delta) % 6;
      if (hue < 0) hue += 6;
    } else if (maxC === green) {
      hue = (blue - red) / delta + 2;
    } else {
      hue = (red - green) / delta + 4;
    }
    hue *= 60;
  }
  if (hue < 0) hue += 360;
  return {
    h: roundInt(hue) % 360,
    s: clamp(roundInt(sat * 100), 0, 100),
    l: clamp(roundInt(light * 100), 0, 100),
  };
}

function labF(t) {
  if (t > LAB_DELTA_CUBE) return t ** (1 / 3);
  return t / (3 * LAB_DELTA * LAB_DELTA) + 4 / 29;
}

function hexToLab(color) {
  const [red, green, blue] = hexToRgb(color);
  const r = linearize(red);
  const g = linearize(green);
  const b = linearize(blue);
  const x = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b;
  const fx = labF(x / XYZ_D65[0]);
  const fy = labF(y / XYZ_D65[1]);
  const fz = labF(z / XYZ_D65[2]);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE76(a, b) {
  const [l1, a1, b1] = hexToLab(a);
  const [l2, a2, b2] = hexToLab(b);
  return Math.sqrt((l1 - l2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2);
}

function closestPair(palette) {
  if (palette.length < 2) return null;
  let bestI = 0;
  let bestJ = 1;
  let bestDelta = deltaE76(palette[0], palette[1]);
  for (let i = 0; i < palette.length; i += 1) {
    for (let j = i + 1; j < palette.length; j += 1) {
      if (i === 0 && j === 1) continue;
      const delta = deltaE76(palette[i], palette[j]);
      if (delta < bestDelta) {
        bestDelta = delta;
        bestI = i;
        bestJ = j;
      }
    }
  }
  return { a: palette[bestI], b: palette[bestJ], i: bestI, j: bestJ, delta_e: bestDelta };
}

function farthestPair(palette) {
  if (palette.length < 2) return null;
  let bestI = 0;
  let bestJ = 1;
  let bestDelta = deltaE76(palette[0], palette[1]);
  for (let i = 0; i < palette.length; i += 1) {
    for (let j = i + 1; j < palette.length; j += 1) {
      if (i === 0 && j === 1) continue;
      const delta = deltaE76(palette[i], palette[j]);
      if (delta > bestDelta) {
        bestDelta = delta;
        bestI = i;
        bestJ = j;
      }
    }
  }
  return { a: palette[bestI], b: palette[bestJ], i: bestI, j: bestJ, delta_e: bestDelta };
}

function sortByLuminance(palette) {
  return palette
    .map((color, index) => ({ color, index, lum: relativeLuminance(color) }))
    .sort((a, b) => b.lum - a.lum || a.index - b.index)
    .map((row) => row.color);
}

function svgNum(value) {
  const rounded = Math.round(value * 10000) / 10000;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded));
  return String(rounded);
}

function svgStrip(palette, width = 300, height = 48) {
  if (width < 1 || height < 1) {
    throw new Error("width and height must be at least 1");
  }
  if (!palette.length) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"></svg>`;
  }
  const sliceW = width / palette.length;
  const rects = palette.map((color, index) => {
    return `<rect x="${svgNum(index * sliceW)}" y="0" width="${svgNum(sliceW)}" height="${height}" fill="${color}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${rects.join("")}</svg>`;
}

function jsonTokens(palette) {
  const studio = {};
  palette.forEach((color, index) => {
    studio[String(index + 1)] = color;
  });
  return JSON.stringify({ ink: INK, studio });
}

function tailwindTheme(palette) {
  const pairs = palette.map((color, index) => `${index + 1}: '${color}'`);
  pairs.push(`ink: '${INK}'`);
  return `theme: { extend: { colors: { studio: { ${pairs.join(", ")} } } } }`;
}

function bestOnInk(palette, ink = INK) {
  let hex = palette[0];
  let ratio = contrastRatio(hex, ink);
  for (let index = 1; index < palette.length; index += 1) {
    const next = contrastRatio(palette[index], ink);
    if (next > ratio) {
      hex = palette[index];
      ratio = next;
    }
  }
  return { hex, ratio, aa: passesAa(hex, ink), aaa: passesAaa(hex, ink) };
}

function recommendBody(palette) {
  const consecutive = pairingTable(palette).slice(palette.length);
  return consecutive.find((row) => row.aa) || null;
}

function pairingTable(palette, ink = INK) {
  const row = (fg, bg) => {
    const ratio = contrastRatio(fg, bg);
    return { fg, bg, ratio, aa: passesAa(fg, bg), aaa: passesAaa(fg, bg) };
  };
  const rows = palette.map((color) => row(color, ink));
  for (let index = 0; index < palette.length - 1; index += 1) {
    rows.push(row(palette[index], palette[index + 1]));
  }
  return rows;
}

function typeScale(basePx = 16, ratio = 1.25, steps = 6) {
  if (steps < 1) {
    throw new Error("steps must be at least 1");
  }
  const sizes = [];
  for (let index = 0; index < steps; index += 1) {
    // Match Python round(x, 2), including exact half-even ties (e.g. 28.125).
    const size = basePx * ratio ** index;
    const hundredths = Math.floor(size * 100);
    const exactTie = size * 8 % 2 === 1;
    sizes.push(exactTie && hundredths % 2 === 0 ? hundredths / 100 : Number(size.toFixed(2)));
  }
  return sizes;
}

function ratioLabel(name) {
  const text = name.replace(/-/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

async function sha256Bytes(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return new Uint8Array(digest);
}

function readRecipe(query) {
  const params = new URLSearchParams(query);
  const seed = params.get("seed")?.trim() || "asteria";
  const ratio = params.get("ratio")?.trim();
  const base = params.get("base");
  const locks = {};
  for (const lock of (params.get("locks") || "").split(",")) {
    if (/^[0-4]:[a-f0-9]{6}$/i.test(lock)) locks[lock[0]] = "#" + lock.slice(2).toLowerCase();
  }
  const pair = params.get("pair");
  const parts = (params.get("mix") || "").split(",").map((s) => s.trim());
  const amount = parts[2] ?? "0.5";
  const valid = [2, 3].includes(parts.length) &&
    parts.slice(0, 2).every((part) => /^[0-4]$/.test(part)) &&
    /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(amount) && Number.isFinite(Number(amount));
  return {
    seed, locks,
    base: /^(1[2-9]|2[0-4])$/.test(base) ? Number(base) : 16,
    ratio: Object.hasOwn(TYPE_RATIOS, ratio) ? ratio : "major-third",
    pair: /^[0-6],[0-6]$/.test(pair) ? pair.split(",").map(Number) : null,
    mix: valid ? [Number(parts[0]), Number(parts[1]), clamp(Number(amount), 0, 1)] : [0, 1, .5],
  };
}

function recipeQuery({ seed, ratio, base, locks, pair, mix }) {
  const params = new URLSearchParams({ seed, ratio, base, mix: mix.join(",") });
  if (pair) params.set("pair", pair.join(","));
  const pins = Object.entries(locks).map(([i, hex]) => i + ":" + hex.slice(1));
  if (pins.length) params.set("locks", pins.join(","));
  return params.toString();
}

async function composeRecipe(recipe) {
  const { seed, ratio, base, locks } = recipe;
  const palette = paletteFromDigest(await sha256Bytes(seed)).map((hex, i) => locks[i] || hex);
  const scale = typeScale(base, TYPE_RATIOS[ratio]);
  const colors = [...palette, INK, "#ffffff"];
  const best = bestOnInk(palette);
  const pair = recipe.pair || [5, palette.indexOf(best.hex)];
  const [fg, bg] = pair.map((i) => colors[i]);
  return { palette, colors, best, pair, fg, bg, scale, score: contrastRatio(fg, bg) };
}

function themeTokens({ palette, scale, fg, bg }) {
  return [
    ":root {",
    ...palette.map((hex, i) => `  --studio-${i + 1}: ${hex};`),
    `  --studio-ink: ${INK};`,
    `  --studio-text: ${fg};`,
    `  --studio-paper: ${bg};`,
    ...scale.map((px, i) => `  --studio-type-${i}: ${px}px;`),
    "}",
  ].join("\n");
}
