/* The editable document contains only a launch kit, a format and timed scenes.
   Rendering is a pure function of playhead time, including across cuts. */
const FRAME_SIZES = { "16:9": [1280, 720], "1:1": [1080, 1080], "9:16": [720, 1280] };
const SCENE_TYPES = ["Title", "Pitch", "Story", "Action"];
const MOVES = ["Drift", "Spin", "Pulse"];
const TONES = ["Ink", "Paper", "Accent"];

function filmFromKit(kit) {
  const { name, headline, description, cta } = kit.copy;
  const scenes = [
    { type: "Title", text: name, seconds: 2.5, move: "Drift", tone: "Ink" },
    { type: "Pitch", text: headline, seconds: 3, move: "Spin", tone: "Paper" },
    { type: "Story", text: description, seconds: 5, move: "Drift", tone: "Accent" },
    { type: "Action", text: cta, seconds: 2.5, move: "Pulse", tone: "Ink" },
  ];
  return { kit, ratio: "16:9", sound: false, scenes: scenes.filter(s => s.text.trim() || s.type === "Title") };
}

function writeFilm(film) {
  const { kit, ratio, sound, scenes } = film;
  return JSON.stringify({ format: "asteria-motion-1", kit: JSON.parse(writeProject(kit)), ratio, sound, scenes }, null, 2);
}

function readFilm(source) {
  const file = JSON.parse(source);
  if (file?.format === "asteria-kit-1") return filmFromKit(readProject(source));
  if (file?.format !== "asteria-motion-1" || !Object.hasOwn(FRAME_SIZES, file.ratio) ||
      !Array.isArray(file.scenes) || file.scenes.length < 1 || file.scenes.length > 8) {
    throw new Error("Invalid film");
  }
  const kit = readProject(JSON.stringify(file.kit));
  const scenes = file.scenes.map(({ type, text, move, seconds, tone }) => {
    if (!SCENE_TYPES.includes(type) || !MOVES.includes(move) || !TONES.includes(tone) ||
        typeof text !== "string" || text.length > 180 || !Number.isFinite(seconds) ||
        seconds < 1 || seconds > 10 || !Number.isInteger(seconds * 2)) throw new Error("Invalid scene");
    return { type, text, seconds, move, tone };
  });
  return { kit, ratio: file.ratio, sound: file.sound === true, scenes };
}

async function motionIdentity(kit) {
  const name = cleanCopy(kit.copy.name);
  const [model, hash] = await Promise.all([
    composeRecipe(kit.recipe), sha256Bytes(JSON.stringify([name, kit.variant])),
  ]);
  const { palette, bg } = model;
  const fg = readableInk(model.fg, bg);
  const ink = relativeLuminance(fg) < relativeLuminance(bg) ? fg : bg;
  const paper = ink === fg ? bg : fg;
  const accent = palette[0];
  return {
    name, style: kit.style, hash: Array.from(hash.slice(0, 3)), palette,
    tones: { Ink: [ink, paper], Paper: [paper, ink], Accent: [accent, readableInk(paper, accent)] },
    href: kitLink(kit.copy.href),
  };
}

function locateScene(scenes, time) {
  let start = 0;
  for (const [index, scene] of scenes.entries()) {
    if (time < start + scene.seconds || index === scenes.length - 1) {
      return { index, start, elapsed: Math.max(0, Math.min(scene.seconds, time - start)) };
    }
    start += scene.seconds;
  }
}

// These functions also run inside the portable player. Keep them independent of
// the editor, the DOM, external assets and the number of previously drawn frames.
function drawFilm(canvas, brand, scenes, time) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const { width: w, height: h } = canvas;
  const unit = Math.min(w, h);
  const wide = w > h;
  const tall = h > w;
  const tau = Math.PI * 2;
  const { palette, hash, style, name } = brand;
  const { index, elapsed } = locateScene(scenes, time);
  const ease = t => 1 - (1 - t) ** 3;

  // Project a twisting spine of elliptical fins. The moving light changes with
  // each surface's angle. Bloom folds back on itself, Orbit traces a torus and
  // Wave opens the loop into a ribbon.
  function sculpture(x, y, radius, phase, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((hash[1] / 255 - .5) * .7 + Math.sin(phase) * .25);
    ctx.scale(radius, radius);
    const count = 162;
    const fins = [];
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const a = tau * t;
      const pitch = a * (2 + hash[0] % 3) + phase;
      const wave = style === "wave";
      const bloom = style === "bloom";
      const r = bloom ? .54 + .09 * Math.sin(pitch) : .63;
      const cx = wave ? (t - .5) * 2.1 : Math.cos(a) * r;
      const cy = wave ? .4 * Math.sin(a + phase) : Math.sin(a) * r * (bloom ? .96 : .68);
      const depth = wave ? t : Math.sin((bloom ? pitch : a * 2) + phase * .25);
      const angle = wave ? .75 * Math.cos(a + phase) : a + Math.sin(pitch + phase * .15) * .92;
      const rx = wave ? .28 : bloom ? .42 + .095 * depth : .38;
      const ry = wave ? .67 : .14 + .14 * Math.cos(pitch) ** 2;
      fins.push({ cx, cy, depth, angle, rx, ry, t });
    }
    fins.sort((a, b) => a.depth - b.depth);
    for (const { cx, cy, depth, angle, rx, ry, t } of fins) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const light = .5 + .5 * Math.cos(angle + phase + t * tau);
      const gradient = ctx.createLinearGradient(-rx, -.5 * ry, rx, .5 * ry);
      gradient.addColorStop(0, palette[0]);
      gradient.addColorStop(.24, palette[1]);
      gradient.addColorStop(.35 + .44 * light, palette[2]);
      gradient.addColorStop(.87, palette[3]);
      gradient.addColorStop(1, palette[4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, tau);
      ctx.fillStyle = gradient;
      ctx.fill();
      const sheen = ctx.createLinearGradient(0, -ry, 0, ry);
      sheen.addColorStop(0, "rgba(255,255,255,.68)");
      sheen.addColorStop(.17, "rgba(255,255,255,.03)");
      sheen.addColorStop(.8, "rgba(0,0,0,.12)");
      sheen.addColorStop(1, "rgba(0,0,0,.64)");
      ctx.fillStyle = sheen;
      ctx.fill();
      ctx.fillStyle = `rgba(0,0,0,${.4 * (1 - depth)})`;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.globalAlpha = .22 + .63 * light;
      ctx.lineWidth = .0038;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // Same geometry and seed bytes as kitMark, drawn natively at every resolution.
  function mark(x, y, size, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 100, size / 100);
    ctx.rotate(phase);
    ctx.lineCap = "round";
    if (style === "bloom") {
      const n = 5 + hash[0] % 6;
      ctx.rotate(hash[1] % 48 * tau / 360);
      for (let i = 0; i < n; i++) {
        ctx.rotate(tau / n);
        ctx.beginPath();
        ctx.ellipse(0, -25, 9 + hash[2] % 6, 24, 0, 0, tau);
        ctx.fill();
      }
    } else if (style === "orbit") {
      ctx.rotate((hash[1] % 48 - 36) * tau / 360);
      ctx.lineWidth = 6;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(0, -24 + i * 16, 41, 14, 0, 0, tau);
        ctx.stroke();
      }
    } else {
      ctx.lineWidth = 8;
      for (let i = 0; i < 4; i++) {
        const y = -38 + i * 15, rise = 20 + hash[2] % 14, bend = 28 + hash[0] % 40;
        ctx.beginPath();
        ctx.moveTo(-41, y + rise);
        ctx.bezierCurveTo(bend - 50, y + rise, 50 - bend, y, 41, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function type(text, x, y, width, height, maxSize, centered, intro) {
    const words = text.trim().split(/\s+/);
    let size = maxSize, lines;
    do {
      ctx.font = `600 ${size}px "DM Sans", Arial, sans-serif`;
      ctx.letterSpacing = `${-size * .055}px`;
      if (size > maxSize * .42 && words.some(word => ctx.measureText(word).width > width)) {
        size *= .93;
        continue;
      }
      lines = [""];
      const add = (part, gap) => {
        const join = lines.at(-1) + gap + part;
        if (ctx.measureText(join).width <= width) lines[lines.length - 1] = join;
        else lines.push(part);
      };
      for (const word of words) {
        if (ctx.measureText(word).width <= width) add(word, lines.at(-1) ? " " : "");
        else for (const char of word) add(char, "");
      }
      if (lines.length * size <= height && lines.every(line => ctx.measureText(line).width <= width)) break;
      size *= .93;
    } while (size > 1);
    ctx.textAlign = centered ? "center" : "left";
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => {
      const dy = (i - (lines.length - 1) / 2) * size;
      ctx.fillText(line, x, y + dy + size * (1 - intro) * (.25 + i * .05), width);
    });
  }

  function paint(scene, local, ordinal) {
    ctx.save();
    const [bg, fg] = brand.tones[scene.tone];
    const progress = local / scene.seconds;
    const entry = ordinal ? ease(Math.min(1, local / .55)) : 1;
    const pulse = scene.move === "Pulse";
    const phase = hash[2] / 37 + progress * (scene.move === "Spin" ? tau : 1.6);
    const zoom = (pulse ? 1 + .12 * Math.sin(progress * tau * 2) : 1 + progress * .08);
    const pad = .065 * unit;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ctx.strokeStyle = fg;
    const title = scene.type === "Title", action = scene.type === "Action";
    const story = scene.type === "Story";
    if (action) {
      mark(w / 2, h * .34, unit * .24 * zoom, phase * .35);
      type(scene.text, w / 2, .595 * h, .84 * w, .23 * h, .145 * unit, true, entry);
    } else {
      // Reserve a separate caption area at the narrowest point of a pulse.
      const ribbon = style === "wave";
      const radius = wide ? (ribbon ? .39 : .5) : tall ? (ribbon ? .48 : .565) : (ribbon ? .29 : .36);
      const x = wide ? (story ? .12 : .87) : (story ? .095 : .68);
      const y = wide ? (title ? .49 : .59) : (story ? (tall ? .14 : .055) : (tall ? .79 : .875));
      sculpture(w * x, h * y, radius * unit * zoom, phase, fg);
      const left = wide && story ? .51 * w : pad;
      const room = wide ? (story ? .43 : .48) : .85;
      const cy = wide ? .53 : story ? .72 : tall ? .265 : .272;
      type(scene.text, left, h * cy, w * room, (wide ? .61 : tall ? .28 : .235) * h,
        (title ? .21 : story ? .104 : .157) * unit, false, entry);
    }
    const right = story;
    const corner = right ? w - pad : pad;
    const direction = right ? -1 : 1;
    const top = pad + .026 * unit;
    mark(corner + direction * .03 * unit, top, .062 * unit, 0);
    ctx.textBaseline = "middle";
    ctx.textAlign = right ? "right" : "left";
    ctx.font = `600 ${.036 * unit}px "DM Sans", Arial, sans-serif`;
    ctx.letterSpacing = `${-.001 * unit}px`;
    ctx.fillText(name, corner + direction * .105 * unit, top, (story && !wide ? .23 : .4) * w);
    ctx.fillRect(corner, h - pad, direction * unit * .13, .003 * unit);
    ctx.beginPath();
    ctx.arc(corner + direction * unit * .13 * progress, h - pad, .008 * unit, 0, tau);
    ctx.fill();
    ctx.restore();
  }

  const scene = scenes[index];
  paint(scene, elapsed, index);
  const remaining = scene.seconds - elapsed;
  if (index + 1 < scenes.length && remaining < .32) {
    ctx.save();
    const sweep = (1 - Math.cos(Math.PI * (1 - remaining / .32))) / 2;
    const x = w * (1.2 - 1.2 * sweep);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(x - .2 * w, h);
    ctx.closePath();
    ctx.clip();
    paint(scenes[index + 1], 0, index + 1);
    ctx.restore();
  }
}

// The same mono samples feed Web Audio and the video encoder. Each half-second
// beat lands on the scene grid, with a new chord at each edit and a soft release.
function scoreFilm(brand, scenes) {
  const rate = 48000;
  const duration = scenes.reduce((total, scene) => total + scene.seconds, 0);
  const samples = new Float32Array(duration * rate);
  const root = 48 + brand.hash[0] % 10;
  const wave = brand.style === "wave";
  function note(start, length, pitch, gain, decay) {
    const frequency = 440 * 2 ** ((root + pitch - 69) / 12);
    const step = Math.PI * 2 * frequency / rate;
    const count = Math.round(length * rate);
    const offset = Math.round(start * rate);
    const release = Math.exp(-decay / rate);
    let amplitude = gain;
    for (let i = 0; i < count; i++) {
      const angle = i * step;
      const envelope = Math.min(1, i / 720, (count - i) / 4400);
      const tone = Math.sin(angle) + .25 * Math.sin(angle * (wave ? 3.005 : 2.002));
      samples[offset + i] += amplitude * envelope * tone;
      amplitude *= release;
    }
  }
  let start = 0;
  scenes.forEach(({ seconds, move, type }, i) => {
    const chord = type === "Action" ? 0 : i % 4;
    const bass = [0, -3, -7, -5][chord];
    const intervals = [0, chord === 1 ? 3 : 4, 7, 14];
    note(start, seconds, bass - 12, .18, .74);
    note(start, seconds, bass + 7, .06, .9);
    const step = move === "Spin" ? .25 : .5;
    for (let j = 0; j * step < seconds; j++) {
      const offset = j * step;
      const key = (j + brand.hash[1]) % intervals.length;
      const octave = move === "Pulse" && j % 2 ? 12 : 0;
      note(start + offset, Math.min(1, seconds - offset), bass + intervals[key] + octave,
        j === 0 ? .16 : .104, 4.9);
    }
    start += seconds;
  });
  return samples;
}
