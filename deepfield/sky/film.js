function SkyFilm(m, film) {
  const { canvas, rect, oval, line, path, birds, drawCity } = Scenery;
  const { clamp } = Sky;
  const paper = "#fffae7",
    ink = "#12334b",
    orange = "#ff6038";
  let l, mix;
  const images = {};
  const ready = Promise.all(
    [
      ["Flight", m.soar.image],
      ["Hangar", m.design.image],
      ["Network", m.ports.image],
    ].map(async ([key, url]) => {
      if (!url) return;
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
        if (img.naturalHeight && img.naturalWidth) images[key] = img;
      } catch {
        /* Missing plates always fall back to local illustrations. */
      }
    }),
  );
  function text(g, s, x, y, size, max, color = paper, style = "", align = "left", tracking = 0) {
    g.save();
    g.fillStyle = color;
    g.textAlign = align;
    g.font = style.includes("serif")
      ? (style.startsWith("i") ? "italic " : "") + size + "px Newsreader, Georgia, serif"
      : (style || "600") + " " + size + 'px "DM Sans", sans-serif';
    if ("letterSpacing" in g) g.letterSpacing = tracking + "px";
    g.fillText(s, x, y, max);
    g.restore();
  }
  function badge(g, x, y, k, color) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    oval(g, color, 0, -6, 13);
    for (let i = 0; i < 3; i++) {
      const w = 42 - i * 9,
        h = 11 + i * 8;
      path(g, color, -w, h - 5, 0, h, w, h - 5, w - 6, h, 0, h + 5, -w + 6, h);
    }
    g.restore();
  }
  function title(g, x, y, max, size, color = paper) {
    const words = film.title.split(/\s+/);
    if (words.length === 1) {
      text(g, words[0], x, y + size * 0.44, size, max, color, "serif");
      return;
    }
    let i = 1;
    while (i < words.length - 1 && words.slice(0, i).join(" ").length < film.title.length * 0.42) i++;
    text(g, words.slice(0, i).join(" "), x, y, size, max, color, "serif");
    text(g, words.slice(i).join(" "), x, y + 0.89 * size, size * 1.1, max, color, "i-serif");
  }
  function shade(g, strong = false) {
    const grad = g.createLinearGradient(0, 0, 980, 300);
    grad.addColorStop(0, strong ? "#092f47ef" : "#0a3249a7");
    grad.addColorStop(0.59, strong ? "#092f47a8" : "#0a32494d");
    grad.addColorStop(1, "#092f4700");
    rect(g, grad, 0, 0, 1600, 900);
  }
  function legend(g, cut, label, foot) {
    badge(g, 109, 112, 1.03, paper);
    text(g, label, 184, 128, 24, 440, paper, "650", "left", 5);
    text(g, cut.caption, 70, 266, 84, 596, paper, "i-serif");
    line(g, paper + "8a", 2, 73, 302, 578, 302);
    text(g, foot, 73, 364, 28, 535, paper, "550");
  }
  function scenery(g, t, variant) {
    g.drawImage(l.skybox, 0, 0);
    g.drawImage(l.back, -162 - t * 4, 318);
    g.drawImage(l.mid, -195 - t * 7, 442);
    if (variant !== 1) {
      g.save();
      g.globalAlpha = 0.59;
      drawCity(g, l, 175 - t * 9, 592, 0.38, 3, t);
      g.restore();
    }
    birds(g, l.p, 840 + t * 13, 202 + Math.cos(t) * 7, t, 0.82);
  }
  function first(g, cut, t, u) {
    scenery(g, t, 0);
    drawCity(g, l, 1228 - u * 86, 638 + u * 21, 0.93 + u * 0.1, cut.landmark, t);
    g.drawImage(l.front, -87 - u * 384, 633);
    shade(g);
    const contrast = g.createLinearGradient(0, 462, 0, 900);
    contrast.addColorStop(0, ink + "00");
    contrast.addColorStop(1, ink + "b1");
    rect(g, contrast, 0, 462, 1600, 438);
    glider(
      g,
      m.design,
      549 - u * 73,
      678 - Math.sin(u * 2.4) * 25,
      887 + u * 37,
      -0.69 - 0.19 * u,
      0.54 - 0.16 * u,
      0.1 + 0.18 * u,
    );
  }
  function airframe(g, cut, t, u) {
    scenery(g, t, 1);
    g.drawImage(l.front, -236 - t * 23, 585);
    rect(g, ink + "42", 0, 0, 1600, 900);
    shade(g, true);
    // Draughtsman's arcs, sweep readings and a complete orbit.
    const p = m.design;
    g.strokeStyle = paper + "87";
    g.lineWidth = 2;
    for (const r of [286, 319]) {
      g.beginPath();
      g.arc(1067, 455, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 72; i++) {
      const a = (i * Math.PI) / 36,
        r = i % 6 ? 310 : 290;
      line(
        g,
        paper,
        2,
        1067 + Math.cos(a) * r,
        455 + Math.sin(a) * r,
        1067 + Math.cos(a) * 319,
        455 + Math.sin(a) * 319,
      );
    }
    glider(g, p, 1067, 462, 876, -0.66 + u * Math.PI * 2, 0.61, 0.2 * Math.sin(6 * u));
  }
  function map(g, cut, u, network) {
    const s = m.soar,
      p = m.ports;
    rect(g, l.p[0], 0, 0, 1600, 900);
    g.save();
    g.globalAlpha = 0.38;
    g.drawImage(l.skybox, 0, 0);
    g.restore();
    for (let i = 0; i < 1600; i += 72) {
      line(g, paper + "28", 1, i, 0, i, 900);
      line(g, paper + "28", 1, 0, i, 1600, i);
    }
    const xy = ([x, y]) => [660 + x * 850, 91 + y * 721];
    const point = (i) => xy(Sky.places[i].slice(1));
    const flight = Sky.sampleAt(s.track, u);
    for (let i = 0; i < 6; i++) {
      const [x, y] = point(i);
      const found = network ? p.routes.some((a) => a.includes(i)) : s.visited.includes(i);
      g.save();
      g.globalAlpha = found ? 1 : 0.43;
      drawCity(g, l, x, y, 0.224, i, u * cut.seconds);
      g.restore();
      g.strokeStyle = paper + "71";
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y, 106, 57, 0, 0, 2 * Math.PI);
      g.stroke();
    }
    if (network) {
      for (const [a, b] of p.routes) {
        const [x, y] = point(a),
          [w, h] = point(b);
        const height = Math.hypot(x - w, y - h) * 0.3;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo((x + w) / 2, (y + h) / 2 - height, w, h);
        g.strokeStyle = paper;
        g.lineWidth = 3;
        g.stroke();
        const f = (u + (a + b) * 0.13) % 1;
        const dx = x + (w - x) * f,
          dy = y + (h - y) * f - 2 * height * f * (1 - f);
        // A miniature airship on each active route.
        oval(g, ink, dx, dy + 9, 10, 6);
        oval(g, l.p[11], dx, dy, 25, 12);
        oval(g, paper, dx, dy - 4, 22, 7);
        path(g, orange, dx - 20, dy, dx - 31, dy - 13, dx - 31, dy + 11);
      }
    } else if (flight) {
      g.save();
      g.setLineDash([6, 10]);
      line(g, paper + "aa", 3, ...s.track.flatMap(xy));
      g.setLineDash([]);
      const k = Math.floor((s.track.length - 1) * u);
      const trail = [...s.track.slice(0, k + 1), flight].flatMap(xy);
      line(g, ink, 10, ...trail);
      line(g, "#ffb761", 6, ...trail);
      const [x, y] = xy(flight),
        [px, py] = xy(s.track[k]),
        [nx, ny] = xy(s.track[Math.min(s.track.length - 1, k + 1)]);
      g.translate(x, y);
      g.rotate(Math.atan2(ny - py, nx - px) + Math.PI / 2);
      oval(g, orange, 0, 0, 29);
      path(
        g,
        paper,
        0,
        -22,
        5,
        -6,
        24,
        1,
        24,
        5,
        4,
        3,
        2,
        12,
        9,
        18,
        -9,
        18,
        -2,
        12,
        -4,
        3,
        -24,
        5,
        -24,
        1,
        -5,
        -6,
      );
      g.restore();
    }
    for (let i = 0; i < 6; i++) {
      const [x, y] = point(i);
      rect(g, ink, x - 84, y + 46, 168, 35);
      text(g, Sky.places[i][0], x, y + 71, 22, 154, paper, "600", "center");
    }
    shade(g, true);
  }
  function chase(g, cut, t, u) {
    const { track, time, visited } = m.soar;
    const {
      point: [x, y, z],
      dx,
      dy,
      bank,
    } = Sky.chase(track, u);
    const height = 1600 * z;
    const angle = Math.atan2(dy, dx);
    const horizon = 210 + Math.cos(t) * 9;
    g.drawImage(l.skybox, 0, 0);
    g.drawImage(l.back, -284 + 180 * dx, horizon - 90);
    g.drawImage(l.mid, -288 + 172 * dx, horizon + 60);
    g.drawImage(l.front, -256 + 213 * dx, horizon + 246);
    const water = g.createLinearGradient(0, 533, 0, 910);
    water.addColorStop(0, l.p[5] + "00");
    water.addColorStop(1, l.p[6]);
    rect(g, water, 0, 533, 1600, 389);
    birds(g, l.p, 812 + Math.sin(t * 0.38 + angle) * 310, 163, t, 0.94);
    // All world units below are metres. Project the six landmarks from
    // a camera 600 m behind and 215 m above the glider. Near landmarks
    // slide past the edges while the far islands fade into a haze.
    const landmarks = Sky.places
      .map((place, id) => {
        const a = (place[1] - x) * 6000,
          b = (place[2] - y) * 6000;
        const depth = 600 + a * dx + b * dy,
          lateral = dx * b - dy * a;
        const scale = 840 / depth;
        return {
          id,
          name: place[0],
          depth,
          scale,
          X: 800 + scale * lateral,
          Y: horizon + scale * (height + 215 - Sky.gates[id]),
        };
      })
      .filter((v) => v.depth > 190 && v.X > -440 * v.scale && v.X < 1600 + 440 * v.scale)
      .sort((a, b) => b.depth - a.depth);
    const tags = [];
    for (const { X, Y, id, name, scale, depth } of landmarks) {
      g.save();
      g.globalAlpha = clamp((depth - 190) / 340) * clamp(1.25 - depth / 5800, 0.31, 1);
      drawCity(g, l, X, Y + 280 * scale, 0.79 * scale, id, t);
      const radius = scale * 98;
      g.strokeStyle = paper + "ce";
      g.lineWidth = clamp(6 * scale, 1.5, 12);
      g.beginPath();
      g.arc(X, Y, radius, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = orange;
      g.beginPath();
      g.arc(X, Y, radius, -1.8, -1.14);
      g.stroke();
      g.restore();
      const top = Y - radius - 39;
      if (X > 250 && X < 1490 && top > 42 && top < 602) tags.push({ X, top, name });
    }
    const shown = [];
    for (const tag of tags.reverse()) {
      const { X, top, name } = tag;
      if (shown.some((v) => Math.abs(v.X - X) < 210 && Math.abs(v.top - top) < 50)) continue;
      shown.push(tag);
      rect(g, ink + "ca", X - 98, top - 26, 196, 43);
      text(g, name, X, top + 4, 25, 176, paper, "600", "center");
    }
    const contrast = g.createLinearGradient(0, 91, 0, 771);
    contrast.addColorStop(0, ink + "00");
    contrast.addColorStop(0.65, ink + "6b");
    contrast.addColorStop(1, ink + "00");
    rect(g, contrast, 0, 91, 1600, 680);
    glider(g, m.design, 800, horizon + 300, 814, Math.PI + 0.27 + 0.21 * bank, 0.49 + 0.06 * Math.sin(t), bank);
    const panel = g.createLinearGradient(0, 592, 0, 900);
    panel.addColorStop(0, ink + "00");
    panel.addColorStop(1, ink + "ee");
    rect(g, panel, 0, 592, 1600, 320);
    text(g, cut.caption, 76, 813, 84, 912, paper, "i-serif");
    text(g, Math.round(height) + " m", 1528, 803, 76, 398, paper, "serif", "right");
    text(g, "ALTITUDE   /   " + Math.round(time * u) + " S", 1528, 851, 21, 430, paper, "600", "right", 4);
    // The inset keeps north up regardless of the chase camera's heading.
    const at = ([a, b]) => [47 + a * 214, 43 + b * 214];
    rect(g, ink + "ba", 44, 40, 220, 220);
    for (const [i, place] of Sky.places.entries()) {
      const [a, b] = at(place.slice(1));
      oval(g, visited.includes(i) ? paper : l.p[7], a, b, 7);
    }
    line(g, paper + "73", 3, ...track.flatMap(at));
    const k = Math.floor((track.length - 1) * u);
    line(g, "#ffc05e", 4, ...track.slice(0, k + 1).flatMap(at), ...at([x, y]));
    g.save();
    g.translate(...at([x, y]));
    g.rotate(angle);
    path(g, orange, 16, 0, -11, -10, -6, 0, -11, 10);
    g.restore();
  }
  function postcard(g, cut, t, u) {
    scenery(g, t, 3);
    drawCity(g, l, 997 - u * 210, 713 + u * 35, 1.57 + u * 0.07, cut.landmark, t);
    g.drawImage(l.front, -80 - u * 343, 628);
    glider(g, m.design, 530 + u * 170, 409 - u * 63, 573, 0.54 + 0.21 * u, 0.49, 0.09 + 0.18 * u, true);
    birds(g, l.p, 1414 - t * 7, 529, t, 1.34);
    const grad = g.createLinearGradient(0, 560, 0, 900);
    grad.addColorStop(0, ink + "00");
    grad.addColorStop(1, ink + "d6");
    rect(g, grad, 0, 550, 1600, 350);
  }
  function home(g, cut, t, u) {
    scenery(g, t, 5);
    drawCity(g, l, 1400 + 170 * u, 657, 0.83);
    g.drawImage(l.front, -182 - u * 294, 580);
    glider(g, m.design, 489 + u * 495, 371 - u * 161, 710 - u * 435, 2.54 + u * 0.57, 0.35, 0.11 + u * 0.28);
    const grad = g.createLinearGradient(0, 90, 0, 900);
    grad.addColorStop(0, ink + "00");
    grad.addColorStop(0.8, ink + "d6");
    rect(g, grad, 0, 0, 1600, 900);
  }
  function plate(g, img, t) {
    scenery(g, t, 2);
    g.drawImage(l.front, -85 - t * 27, 582);
    shade(g, true);
    g.save();
    g.translate(1090, 422);
    g.rotate(-0.069 + t * 0.007);
    const k = Math.min(827 / img.width, 637 / img.height) * (1 + t * 0.009);
    const w = img.width * k,
      h = img.height * k;
    rect(g, ink + "59", -w / 2 - 4, -h / 2 - 4, w + 44, h + 93);
    rect(g, paper, -w / 2 - 22, -h / 2 - 22, w + 44, h + 93);
    g.drawImage(img, -w / 2, -h / 2, w, h);
    text(g, m.moon, 0, h / 2 + 49, 34, w, ink, "i-serif", "center");
    g.restore();
  }
  const scenes = [first, airframe, map, postcard, map, home];
  function drawShot(g, cut, phase) {
    const t = phase * cut.seconds,
      id = cut.id,
      d = m.design,
      s = m.soar,
      p = m.ports;
    const photo = images[cut.plate];
    // Finish the measured flight before the outgoing transition starts.
    const u = id === 2 ? clamp((phase * cut.seconds) / (cut.seconds - 0.48)) : phase;
    const following = id === 2 && film.camera === "Chase" && !photo;
    g.save();
    const scale = cut.zoom / 100,
      anchor = id === 2 || id === 4 || photo ? 1050 : 881;
    g.translate(anchor * (1 - scale), 452 * (1 - scale));
    g.scale(scale, scale);
    if (photo) plate(g, photo, t);
    else if (following) chase(g, cut, t, u);
    else if (id === 2 || id === 4) map(g, cut, u, id === 4);
    else scenes[id](g, cut, t, u);
    g.restore();
    const texture = g.createPattern(l.grain, "repeat");
    rect(g, texture, 0, 0, 1600, 900);
    if (following) return;
    if (id === 0) {
      badge(g, 127, 103, 1.1, paper);
      text(g, cut.caption.toUpperCase(), 211, 117, 24, 705, paper, "650", "left", 5);
      title(g, 86, 301, 635, 161);
      text(g, film.author.toUpperCase(), 93, 827, 24, 785, paper, "600", "left", 6);
    } else if (id === 1) {
      legend(g, cut, "THE GLIDER", d.span.toFixed(1) + " m span   /   " + d.chord.toFixed(2) + " m chord");
      text(g, Math.round(d.speed) + " km/h", 72, 676, 91, 490, paper, "serif");
      text(g, "CRUISE SPEED", 74, 735, 23, 430, paper, "650", "left", 5);
      text(g, Math.round(d.sweep) + "° sweep    ·    " + d.glide.toFixed(1) + " ∶ 1 glide", 74, 811, 29, 546);
    } else if (id === 2) {
      const altitude = Sky.sampleAt(s.track, u)?.[2];
      legend(g, cut, "THE CROSSING", s.visited.length + " of 6 islands   /   " + Math.round(s.time * u) + " s");
      text(g, altitude == null ? "—" : Math.round(altitude * 1600) + " m", 72, 612, 97, 510, paper, "serif");
      text(g, "ALTITUDE", 76, 660, 22, 345, paper, "650", "left", 6);
      if (s.track.length > 1) {
        const profile = s.track.flatMap((v, i) => [76 + (i / (s.track.length - 1)) * 475, 844 - 150 * v[2]]);
        line(g, paper + "97", 3, ...profile);
        oval(g, "#ffc059", 76 + 475 * u, 844 - 150 * altitude, 10);
      }
    } else if (id === 3) {
      if (photo) legend(g, cut, "FIELD NOTES", d.name + "    /    " + m.moon);
      else {
        text(g, m.moon.toUpperCase(), 87, 687, 24, 550, paper, "600", "left", 6);
        text(g, cut.caption, 81, 820, 113, 1260, paper, "i-serif");
      }
    } else if (id === 4) {
      legend(
        g,
        cut,
        "AIR MAIL",
        p.routes.length +
          (p.routes.length === 1 ? " route" : " routes") +
          "    /    " +
          p.days +
          (p.days === 1 ? " day" : " days"),
      );
      text(g, p.delivered.toLocaleString("en") + " delivered", 73, 678, 84, 512, paper, "serif");
      text(g, "NETWORK SCORE    " + p.score + " / 100", 76, 738, 24, 516, paper, "600", "left", 4);
    } else {
      text(g, cut.caption, 800, 597, 121, 1320, paper, "i-serif", "center");
      text(g, "A FILM BY", 800, 697, 24, 820, paper, "600", "center", 7);
      text(g, film.author, 800, 774, 58, 1160, paper, "serif", "center");
    }
  }
  function ensure() {
    if (!l || l.grade !== film.grade) l = { grade: film.grade, ...Scenery.layers(film.grade, m.seed) };
  }
  function draw(target, time, thumbnail = false) {
    ensure();
    const seq = Sky.sequence(film),
      cut = Sky.at(seq, time);
    const g = target.getContext("2d");
    g.save();
    g.scale(target.width / 1600, target.height / 900);
    drawShot(g, cut, cut.phase);
    const left = (1 - cut.phase) * cut.seconds;
    if (!thumbnail && cut.index < 5 && left < 0.42 && film.transition !== "Cut") {
      const x = 1 - left / 0.42;
      if (film.transition === "Flash") {
        if (x > 0.5) drawShot(g, seq.cuts[cut.index + 1], 0);
        rect(
          g,
          paper +
            Math.floor(Math.sin(Math.PI * x) * 255)
              .toString(16)
              .padStart(2, "0"),
          0,
          0,
          1600,
          900,
        );
      } else {
        // The next shot needs its own surface for correct premultiplied alpha.
        if (!mix || mix.width !== target.width || mix.height !== target.height) {
          mix = canvas(target.width, target.height, (ctx) => ctx.scale(target.width / 1600, target.height / 900));
        }
        drawShot(mix.getContext("2d"), seq.cuts[cut.index + 1], 0);
        g.globalAlpha = x;
        g.drawImage(mix, 0, 0, 1600, 900);
      }
    }
    g.restore();
    return cut;
  }
  function poster() {
    ensure();
    return canvas(1800, 2400, (g) => {
      g.scale(1.5, 1.5);
      rect(g, paper, 0, 0, 1200, 1600);
      g.save();
      g.beginPath();
      g.rect(48, 48, 1104, 1304);
      g.clip();
      g.save();
      g.translate(-910, 0);
      g.scale(1.5, 1.5);
      g.drawImage(l.skybox, 0, 0);
      g.restore();
      g.drawImage(l.back, -300, 798);
      g.drawImage(l.mid, -220, 851);
      drawCity(g, l, 811, 1070, 1.24, film.shots[0].landmark);
      g.drawImage(l.front, -723, 1106);
      birds(g, l.p, 781, 638, 0, 1);
      const gradient = g.createLinearGradient(0, 699, 0, 1355);
      gradient.addColorStop(0, ink + "00");
      gradient.addColorStop(1, ink + "ac");
      rect(g, gradient, 40, 699, 1115, 674);
      const top = g.createLinearGradient(0, 0, 600, 0);
      top.addColorStop(0, ink + "68");
      top.addColorStop(1, ink + "00");
      rect(g, top, 42, 45, 658, 661);
      glider(g, m.design, 427, 691, 940, -0.64, 0.47, 0.32, true);
      badge(g, 152, 138, 1.1, paper);
      text(g, "SKYBORNE", 225, 151, 29, 540, paper, "650", "left", 8);
      title(g, 114, 347, 594, 172);
      text(g, film.shots[0].caption, 107, 1273, 47, 985, paper, "i-serif");
      rect(g, g.createPattern(l.grain, "repeat"), 0, 0, 1200, 1500);
      g.restore();
      text(g, "A FILM BY", 54, 1425, 20, 410, ink, "700", "left", 5);
      text(g, film.author, 51, 1512, 60, 689, ink, "serif");
      text(g, m.design.name, 1146, 1430, 31, 364, ink, "650", "right");
      text(
        g,
        m.soar.visited.length +
          (m.soar.visited.length === 1 ? " ISLAND" : " ISLANDS") +
          "   /   " +
          m.ports.routes.length +
          (m.ports.routes.length === 1 ? " ROUTE" : " ROUTES"),
        1146,
        1506,
        21,
        367,
        ink,
        "600",
        "right",
        3,
      );
      rect(g, orange, 53, 1549, 1094, 5);
    });
  }
  return { draw, poster, ready, images };
}
