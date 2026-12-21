/* A seekable canvas renderer. Every pose and camera move is derived from the
   absolute time. Scrubbing and exporting therefore pass through the same shot. */
function filmArtist(book, plan, images, reception) {
  const [cover, transit, signal, landing] = book.chapters;
  const wide = plan.frame === "Wide";
  const W = wide ? 1280 : 720;
  const H = wide ? 720 : 1280;
  const pad = 60;
  const number = id => String(plan.scenes.findIndex(scene => scene.id === id)).padStart(2, "0");
  const tau = 2 * Math.PI;
  const clamp = n => Math.max(0, Math.min(n, 1));
  const ease = n => n * n * (3 - 2 * n);
  const white = "#fff7ec";
  const [gold, deep, glow] = {
    Solar: ["#ffc38a", "#3c203b", "#de6529"],
    Glacier: ["#a7ebff", "#073555", "#26aadb"],
    Silver: ["#e8e4dd", "#2b2e34", "#a6a8b1"],
  }[plan.look];
  let seed = book.seed;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const surface = document.createElement("canvas");
  const renderWorld = createWorldRenderer(surface);
  let c;
  function circle(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function line(x, y, u, v, color, thickness = 1) {
    c.strokeStyle = color;
    c.lineWidth = thickness;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function bloom(x, y, radius, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    circle(x, y, radius, g);
  }
  function vignette(vertical, reverse = false) {
    const gradient = c.createLinearGradient(0, 0, vertical ? 0 : W, vertical ? H : 0);
    gradient.addColorStop(0, "#030610e8");
    gradient.addColorStop(.44, "#030610a6");
    gradient.addColorStop(.78, "#03061000");
    c.save();
    if (reverse) { c.translate(W, H); c.rotate(Math.PI); }
    c.fillStyle = gradient;
    c.fillRect(0, 0, W, H);
    c.restore();
  }
  function lettering(size, font = "sans") {
    const fonts = {
      sans: `540 ${size}px "DM Sans", Arial, sans-serif`,
      serif: `italic ${size}px Newsreader, Georgia, serif`,
      tag: `500 ${size}px "SFMono-Regular", Consolas, monospace`,
    };
    c.font = fonts[font];
    c.letterSpacing = (font === "tag" ? size * .09 : -size * .048) + "px";
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
  }
  function tag(text, x, y, maxWidth = W - 2 * pad, color = gold, size = 17) {
    lettering(size, "tag");
    c.fillStyle = color;
    c.fillText(text.toUpperCase(), x, y, maxWidth);
  }
  function title(text, x, y, width, height, maxSize, font = "sans", color = white) {
    const words = text.trim().split(/\s+/);
    let lines = [], size = maxSize;
    for (;;) {
      lettering(size, font);
      lines = [""];
      for (const word of words) {
        let candidate = (lines.at(-1) + " " + word).trim();
        if (c.measureText(candidate).width <= width || !lines.at(-1)) lines[lines.length - 1] = candidate;
        else lines.push(word);
      }
      if ((lines.length * size * 1.07 <= height && lines.every(l => c.measureText(l).width <= width)) || size <= 21) break;
      size *= .945;
    }
    c.fillStyle = color;
    const lead = size * 1.07;
    lines.slice(0, Math.floor(height / lead) || 1).forEach((s, i) => {
      const clipped = (i + 2) * lead > height && i < lines.length - 1;
      c.fillText(s + (clipped ? "…" : ""), x, y + size * .82 + i * lead, width);
    });
    return Math.min(lines.length * lead, height);
  }
  function plate(w, h) {
    const p = document.createElement("canvas");
    p.width = w;
    p.height = h;
    c = p.getContext("2d");
    return p;
  }

  // Two depth planes of stars and a static long-exposure texture.
  const sky = plate(W + 190, H + 128);
  c.fillStyle = "#050811";
  c.fillRect(0, 0, sky.width, sky.height);
  bloom(W * .85, H * .42, 690, deep);
  bloom(W * .59, H * .83, 570, "#22345d80");
  for (let i = 0; i < 520; i++) {
    const x = random() * sky.width;
    const y = sky.height * .78 - x * .34 + (random() + random() - 1) * 280;
    bloom(x, y, 30 + random() * 109, i % 3 ? "#8d8eb608" : gold + "08");
  }
  const starLayer = plate(W + 190, H + 128);
  for (let i = 0; i < 1700; i++) {
    const x = random() * starLayer.width, y = random() * starLayer.height;
    const r = .36 + random() ** 13 * 1.4;
    c.globalAlpha = .26 + random() * .72;
    circle(x, y, r, i % 3 ? "#eaf3ff" : "#ffe4bd");
    if (r > 1.65) {
      bloom(x, y, 11, "#d6eeff66");
      line(x - 5, y, x + 5, y, "#ffffff88");
      line(x, y - 5, x, y + 5, "#ffffff88");
    }
  }
  c.globalAlpha = 1;
  const star = plate(660, 660);
  const disc = c.createRadialGradient(304, 320, 0, 330, 330, 325);
  disc.addColorStop(0, white);
  disc.addColorStop(.6, gold);
  disc.addColorStop(.96, glow);
  disc.addColorStop(1, gold);
  circle(330, 330, 325, disc);
  c.beginPath(); c.arc(330, 330, 325, 0, tau); c.clip();
  for (let i = 0; i < 38000; i++) {
    const x = random() * 660, y = random() * 660;
    const a = .6 + 1.8 * random();
    circle(x, y, a, i % 3 ? "#ffd39517" : "#56231920");
  }
  const peaks = Array.from({ length: 180 }, (_, i) => {
    if (!reception) return 0;
    const a = Math.floor(i * reception.length / 180), b = Math.floor((i + 1) * reception.length / 180);
    let max = 0;
    for (let n = a; n < b; n++) max = Math.max(max, Math.abs(reception[n]));
    return max;
  });
  const peak = Math.max(.01, ...peaks);
  function opening(p) {
    const radius = (wide ? 366 : 280) * (1 + .16 * p);
    const x = W * (wide ? .791 : .49) + 42 * (1 - p);
    const y = H * (wide ? .53 : .7) - 36 * p;
    bloom(x, y, radius * 1.58, glow + "77");
    renderWorld(book.world, book.seed % 360 / 360 * tau + p * .82, 528);
    c.drawImage(surface, x - 2 * radius, y - 2 * radius, radius * 4, radius * 4);
    vignette(!wide);
    const top = (wide ? 188 : 157) - 16 * p;
    const width = wide ? W * .53 : W - pad * 2;
    tag("A Deepfield expedition", pad + 4, top, width, gold, 19);
    const size = title(cover.title, pad, top + 32, width, 230, wide ? 130 : 125);
    if (book.author) title("By " + book.author, pad + 5, top + 59 + size, width, 85, 38, "serif");
    tag("Orbit  " + cover.metrics[0][1], pad, H - 90, 290, "#fff1d8");
  }

  function eclipse(p) {
    const x = wide ? 936 : 360, y = wide ? 311 : 408;
    const radius = 224 + p * 35;
    bloom(x, y, radius * 1.72, glow + "ec");
    c.drawImage(star, x - radius, y - radius, radius * 2, radius * 2);
    const planetRadius = radius * Math.sqrt(transit.depth ?? .018);
    const path = (p - .5) * (radius * 2.67);
    const px = x + path, py = y - path * .19;
    bloom(px, py, planetRadius + 9, "#090813d0");
    circle(px, py, planetRadius, "#100f19");
    const top = wide ? 174 : 742;
    tag("01   /   Transit model", pad, top);
    const height = title(transit.title, pad, top + 24, wide ? 505 : W - 2 * pad, 185, 83);
    tag("Depth   " + transit.metrics[1][1], pad, top + height + 72, 420, white, 21);
    tag("Period  " + transit.metrics[0][1], pad, top + height + 108, 420, white, 21);
    // The actual observed plate enters alongside its geometric reconstruction.
    if (images[1] && p > .57) {
      c.save();
      c.globalAlpha = ease(clamp((p - .57) / .22));
      const scale = Math.min((wide ? 568 : 604) / images[1].width, 440 / images[1].height);
      const w = images[1].width * scale, h = images[1].height * scale;
      c.fillStyle = "#070812";
      c.fillRect(x - w / 2 - 8, y - h / 2 - 8, w + 16, h + 16);
      c.drawImage(images[1], x - w / 2, y - h / 2, w, h);
      tag("Recorded light curve", x - w / 2, y + h / 2 + 45, w, white);
      c.restore();
    }
  }

  function atmosphere(p) {
    const s = transit.spectrum;
    const x = wide ? 920 : 360, y = wide ? 356 : 400;
    const r = wide ? 224 : 231;
    bloom(x, y, r * 1.8, glow + "80");
    // A projected ball-and-stick diagram for common targets. Unknown molecules
    // use a neutral orbital graphic rather than a fabricated structure.
    const atoms = {
      H2O: [["O",0,0,0],["H",.79,.61,0],["H",-.79,.61,0]],
      CO2: [["C",0,0,0],["O",-1,0,0],["O",1,0,0]],
      O2: [["O",-.56,0,0],["O",.56,0,0]], CO: [["C",-.56,0,0],["O",.56,0,0]],
      CH4: [["C",0,0,0],["H",.64,.64,.64],["H",-.64,-.64,.64],["H",-.64,.64,-.64],["H",.64,-.64,-.64]],
      NH3: [["N",0,-.36,0],["H",-.8,.4,.36],["H",.8,.4,.36],["H",0,.4,-.9]],
    }[s.target];
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.ellipse(x, y, r * 1.3, r * .74, p * 1.4 + i * .16, 0, tau);
      c.strokeStyle = gold + "48"; c.lineWidth = 1; c.stroke();
    }
    if (atoms) {
      const a = (p - .5) * 2.05;
      const particles = atoms.map(([symbol, u, v, z]) => {
        const depth = Math.sin(a) * u + Math.cos(a) * z;
        const rx = (Math.cos(a) * u - Math.sin(a) * z) * r * .82;
        return { symbol, depth, x: x + rx, y: y + v * r * .84 - rx * .24 };
      });
      for (const atom of particles.slice(1)) line(particles[0].x, particles[0].y, atom.x, atom.y, gold + "ba", 10);
      for (const atom of particles.sort((a, b) => a.depth - b.depth)) {
        const radius = (atom.symbol === "H" ? 59 : 88) * (1 + atom.depth * .24);
        const g = c.createRadialGradient(atom.x - .42 * radius, atom.y - .55 * radius, 1, atom.x, atom.y, radius);
        g.addColorStop(0, "#ffffff"); g.addColorStop(.28, atom.symbol === "H" ? "#d6e8ff" : gold);
        g.addColorStop(.82, "#1c2036"); g.addColorStop(1, "#050918");
        circle(atom.x, atom.y, radius, g);
        tag(atom.symbol, atom.x - 8, atom.y + 10, 44, white, 28);
      }
    }
    const top = wide ? 172 : 790;
    tag("02   /   Atmospheric search", pad, top);
    title(s.target, pad, top + 26, 495, 153, 140);
    title((s.confidence * 100).toFixed(1) + "% confidence", pad, top + 197, 590, 70, 52, "serif", gold);
    tag("Exposure  " + s.exposure, pad, top + 287, 430, white);
    if (s.gases.length) tag("Gases  " + s.gases.join(" · "), pad, top + 324, 550, gold, 18);
  }

  function radio(p, local) {
    const art = images[2];
    if (art) {
      c.save();
      const span = Math.min(W * .72, 900);
      c.globalAlpha = .32;
      c.drawImage(art, W - span + 160 * p, H * .08, span, span * art.height / art.width);
      c.restore();
      vignette(false);
    }
    const y = wide ? 365 : 667;
    const top = wide ? 140 : 255;
    tag(number("signal") + "   /   Receiver · " + signal.metrics[1][1], pad, top, W - pad * 2);
    title(signal.metrics[0][1], pad, top + 24, W - pad * 2, 129, wide ? 102 : 86);
    const progress = reception ? clamp((local - .28) / (reception.length / 48000)) : p;
    const cursor = pad + (W - pad * 2) * progress;
    bloom(cursor, y, 155, glow + "a8");
    line(cursor, y - 120, cursor, y + 120, white, 2);
    peaks.forEach((v, i) => {
      const x = pad + i / (peaks.length - 1) * (W - pad * 2);
      const h = 1.6 + v / peak * (wide ? 71 : 121) * (.8 + .2 * Math.sin(i * .3 + p * 3));
      line(x, y - h, x, y + h, x <= cursor ? gold : "#b7cce587", wide ? 3 : 2);
    });
    const message = signal.message || signal.title;
    const end = Math.ceil(message.length * clamp(p * 1.6));
    title(message.slice(0, end), pad, y + (wide ? 117 : 188), W - 2 * pad, 140, wide ? 52 : 58, "serif");
  }

  function exchange(p) {
    const contact = signal.contact;
    const center = wide ? 280 : 434;
    const span = W - 2 * pad - 108;
    tag(number("contact") + "   /   Contact · " + contact.reply, pad, wide ? 125 : 177);
    const dots = contact.notes.map((n, i) => ({
      x: pad + 54 + i / 4 * span, y: center + (3.5 - n) * (wide ? 22 : 41),
    }));
    for (let j = 0; j < 27; j++) {
      c.beginPath();
      c.moveTo(dots[0].x, dots[0].y);
      for (let i = 1; i < dots.length; i++) {
        const a = dots[i - 1], b = dots[i];
        const offset = (j - 13) * 3 * Math.sin(p * tau + i);
        c.bezierCurveTo(a.x + span / 10, a.y + offset, b.x - span / 10, b.y - offset, b.x, b.y);
      }
      c.strokeStyle = j === 13 ? gold : gold + "25";
      c.lineWidth = j === 13 ? 2 : 1;
      c.stroke();
    }
    dots.forEach(({ x, y }, i) => {
      const t = p * 5 - i - .5;
      bloom(x, y, 70, t >= 0 ? glow + "b0" : "#54799870");
      if (t >= 0 && t < 1) {
        c.beginPath(); c.arc(x, y, 20 + t * 95, 0, tau);
        c.strokeStyle = gold; c.globalAlpha = 1 - t; c.stroke(); c.globalAlpha = 1;
      }
      circle(x, y, 11, t >= 0 ? white : "#8797b3");
      tag(String(contact.notes[i] + 1), x - 7, y + 53, 40, white, 20);
    });
    title(contact.answer || signal.title, pad, wide ? 478 : 785, W - 2 * pad, wide ? 153 : 298, 63, "serif");
  }

  function descent(p) {
    const img = images[3];
    const samples = landing.samples?.length ? landing.samples : landing.sites;
    const i = Math.min(samples.length - 1, Math.floor(clamp((p - .22) / .71) * samples.length));
    const site = p > .22 ? samples[i] : null;
    const captionAbove = site && site.y > .5;
    if (img) {
      const scale = Math.max(W / img.width, H / img.height) * (1.04 + .2 * p);
      const iw = img.width * scale, ih = img.height * scale;
      const x = (W - iw) * (site?.x ?? .5);
      const y = (H - ih) * (site?.y ?? .5);
      c.drawImage(img, x, y, iw, ih);
      vignette(true, !captionAbove);
      if (site) {
        const mx = x + site.x * iw, my = y + site.y * ih;
        bloom(mx, my, 52, glow + "d0");
        circle(mx, my, 6, white);
        [20, 27 + 9 * Math.sin(p * tau * 7)].forEach(radius => {
          c.beginPath(); c.arc(mx, my, radius, 0, tau); c.strokeStyle = white; c.stroke();
        });
      }
    }
    const y = captionAbove ? (wide ? 125 : 205) : (wide ? 378 : 854);
    tag(site ? "Field record   /   " + (i + 1) + " of " + samples.length : "Surface · " + landing.metrics[0][1], pad, y);
    const height = title(site?.name || landing.title, pad, y + 22, W - 2 * pad, 141, 87);
    title(site?.detail || site?.note || landing.caption, pad, y + 40 + height, W - 2 * pad, 125, 31);
  }

  return (canvas, time) => {
    c = canvas.getContext("2d", { alpha: false });
    const scene = plan.scenes.find(item => item.end > time) || plan.scenes.at(-1);
    const local = Math.max(0, time - scene.start);
    const p = clamp(local / scene.seconds);
    c.save();
    c.scale(canvas.width / W, canvas.height / H);
    if (plan.look === "Silver") c.filter = "grayscale(100%)";
    c.drawImage(sky, -55 - p * 46, -58 + p * 27);
    c.drawImage(starLayer, -16 - p * 112, -22 - p * 45);
    const shots = { arrival: opening, transit: eclipse, air: atmosphere, signal: radio, contact: exchange, landing: descent };
    shots[scene.id](p, local);
    tag("DEEPFIELD    /    " + (book.example ? "SAMPLE" : "SIMULATION"), pad, 55, W * .5, "#ffffffcc", 15);
    lettering(15, "tag");
    c.textAlign = "right";
    c.fillText(book.name.toUpperCase(), W - pad, 55, W * .37);
    const fade = Math.min(scene.start ? clamp(local / .32) : 1,
      scene.end < plan.total ? clamp((scene.end - time) / .34) : 1);
    if (fade < 1) {
      c.globalAlpha = 1 - ease(fade);
      c.fillStyle = "#04060c";
      c.fillRect(0, 0, W, H);
    }
    c.restore();
  };
}
