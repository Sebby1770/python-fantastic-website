/* A cylindrical gallery with perspective projected architecture, exhibit
   plinths, a moving camera and a panorama generated from the mission seed. */
function museumHall(canvas, book, exhibits) {
  const c = canvas.getContext("2d", { alpha: false });
  const reflection = document.createElement("canvas");
  reflection.width = 288;
  reflection.height = 92;
  const mirror = reflection.getContext("2d");
  const tau = Math.PI * 2;
  const [, transit, signal, landing] = book.chapters;
  const moon = transit.moon;
  const globeCanvas = document.createElement("canvas");
  const planet = createWorldRenderer(globeCanvas, 1024);
  const lunar = moon && lunarGlobe(book.seed);
  const images = exhibits.map((e) => {
    if (!e.photo) return null;
    const img = new Image();
    img.src = e.photo;
    return img;
  });
  const step = tau / exhibits.length;
  let seed = book.seed;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sets = {
    Dusk: ["#ffbd83", "#ff693a", "#8c4b61", "#4d4269", "#9bbefa"],
    Glacier: ["#a4faff", "#17cfff", "#116485", "#255390", "#a2e7ff"],
    Solstice: ["#fff0aa", "#ffa241", "#844841", "#67334d", "#ffe6c4"],
  };
  let highlight, light, wash, sky, edge, W, H, horizon, focal, back, center;
  let moonCanvas,
    glow,
    tile,
    lastLight,
    lastAngle = null;
  const ellipse = (x, y, rx, ry, fill, stroke, width = 1) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, tau);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  };
  const line = (x, y, X, Y, col, thick = 1) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = col;
    c.lineWidth = thick;
    c.stroke();
  };
  function haze(x, y, w, h, col) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const gradient = c.createRadialGradient(0, 0, 0.01, 0, 0, 1);
    gradient.addColorStop(0, col);
    gradient.addColorStop(1, col.slice(0, 7) + "00");
    c.fillStyle = gradient;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function gradient(x, y, u, v, colors) {
    const g = c.createLinearGradient(x, y, u, v);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function backdrop() {
    seed = book.seed;
    tile = document.createElement("canvas");
    tile.width = 2048;
    tile.height = 896;
    const b = tile.getContext("2d");
    b.fillStyle = "#060918";
    b.fillRect(0, 0, 2048, 896);
    for (let i = 0; i < 260; i++) {
      const x = rand() * 2048,
        y = 546 + Math.sin(x / 295) * 70 + rand() * 125 - 95;
      const r = 55 + rand() * 266;
      const color = [wash, sky, edge, sky][i % 4];
      const g = b.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color + "3c");
      g.addColorStop(1, color + "00");
      b.fillStyle = g;
      b.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 4100; i++) {
      const x = rand() * 2048,
        y = rand() * 798;
      const r = 0.46 + rand() ** 19 * 1.57;
      b.fillStyle = i % 6 ? "#f2f6ff" : "#ffdcaf";
      b.globalAlpha = 0.19 + rand() * 0.74;
      b.beginPath();
      b.arc(x, y, r, 0, tau);
      b.fill();
      if (r > 1.82) {
        b.fillRect(x - 6, y - 0.35, 12, 0.7);
        b.fillRect(x - 0.35, y - 7, 0.7, 14);
      }
    }
    b.globalAlpha = 1;
    // Rim of the distant world, with mountain silhouettes on the night side.
    const horizonGlow = b.createLinearGradient(0, 471, 0, 795);
    [sky + "00", wash + "93", light + "95", highlight, "#25243b"].forEach((v, i) =>
      horizonGlow.addColorStop([0, 0.44, 0.78, 0.94, 1][i], v),
    );
    b.fillStyle = horizonGlow;
    b.fillRect(0, 471, 2048, 425);
    for (let j = 0; j < 5; j++) {
      b.beginPath();
      b.moveTo(0, 896);
      let drift = 0;
      for (let x = 0; x <= 2048; x += 2) {
        drift = drift * 0.912 + (rand() - 0.5) * 12;
        const y = 763 + Math.sin(x * 0.01 + j) * 27 + Math.sin(x * 0.031 + j * 7) * 14 + drift + j * 23;
        b.lineTo(x, y);
      }
      b.lineTo(2048, 896);
      b.closePath();
      b.fillStyle = ["#341f4280", "#28213bab", "#171b36d6", "#111729", "#090e20"][j];
      b.fill();
    }
    glow = document.createElement("canvas");
    glow.width = glow.height = 128;
    const k = glow.getContext("2d");
    const g = k.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.06, highlight);
    g.addColorStop(0.18, light + "99");
    g.addColorStop(1, light + "00");
    k.fillStyle = g;
    k.fillRect(0, 0, 128, 128);
  }
  function hall(cam) {
    const floor = horizon + (focal * 3.38) / (back + 14);
    const top = horizon - (focal * 3.51) / (back + 14);
    const span = 2.27 * H;
    const offset = ((((cam.yaw * span) / Math.PI + span * 0.57) % span) + span) % span;
    for (let x = center - offset - span * Math.ceil(W / span); x < W; x += span)
      c.drawImage(tile, x, top - H * 0.09, span + 2, floor - top + H * 0.13);
    c.fillStyle = gradient(0, floor, 0, H, ["#26293d", "#111729", "#0a0e1a", "#050812"]);
    c.fillRect(0, floor, W, H - floor);
    haze(center, floor, W * 0.72, H * 0.53, wash + "69");
    // Radial joints and concentric arcs recede toward the horizon.
    c.save();
    c.beginPath();
    c.rect(0, floor, W, H - floor);
    c.clip();
    // Even spacing on the deck, projected against the vanishing point.
    for (let i = -28; i <= 28; i++) {
      const x = center + (i - ((cam.yaw / step) % 1) * 4) * (H - horizon) * 0.202;
      line(center, horizon, x, H, "#02061290", 2.1);
      line(center, horizon, x + 3, H, edge + "2f", 1);
    }
    for (let j = 0; j < 15; j++) {
      const y = horizon + (focal * 3.38) / (back + 14 - j * 1.47);
      if (y > H || y < floor) break;
      c.beginPath();
      c.moveTo(-10, y + 0.029 * H);
      c.quadraticCurveTo(center, y - 0.029 * H, W + 10, y + 0.029 * H);
      c.strokeStyle = j % 4 ? "#0709199c" : edge + "64";
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.restore();
    // Dome tracks, roof lights and load-bearing window ribs.
    c.fillStyle = gradient(0, 0, 0, top, ["#12192b", "#060912", "#253049"]);
    c.fillRect(0, 0, W, Math.max(0, top));
    for (let i = 0; i < 12; i++) {
      const y = top - H * i * 0.017;
      line(0, y, W, y, i === 1 || i === 7 ? edge + "89" : "#020615", i % 3 ? 1 : 5);
    }
    const ribs = exhibits.length * 3;
    for (let i = 0; i < ribs; i++) {
      const angle = ((i + 0.5) * tau) / ribs - cam.yaw,
        z = back + 14 * Math.cos(angle);
      if (z <= 2) continue;
      const scale = focal / z,
        x = center + Math.sin(angle) * 14 * scale;
      if (x < -0.16 * W || x > 1.16 * W) continue;
      const foot = horizon + 3.38 * scale,
        roof = horizon - 3.51 * scale;
      const w = scale * (i % 3 === 1 ? 0.38 : 0.082);
      c.fillStyle = gradient(x - w, 0, x + w, 0, ["#43506a", "#0c0e1c", "#040712", "#2c3549"]);
      c.fillRect(x - w, roof, w * 2, foot - roof);
      line(x, foot, x, H, light + "10", w * 0.98);
      if (i % 3 === 1) {
        const start = roof + (foot - roof) * 0.11;
        line(x, start, x, foot - scale * 0.35, highlight + "d0", Math.max(1, scale * 0.029));
        c.drawImage(glow, x - w * 3, foot - w * 4, w * 6, w * 6);
        c.drawImage(glow, x - w * 1.9, start - w * 1.9, w * 3.8, w * 3.8);
        haze(x, foot, w * 2.4, H * 0.29, light + "4d");
      }
    }
    // Wrap the illuminated handrail around the glass.
    for (const height of [2.53, 3.19, 3.32]) {
      c.beginPath();
      for (let i = -75; i <= 75; i++) {
        const a = i * 0.019,
          s = focal / (back + 13.8 * Math.cos(a));
        c.lineTo(center + Math.sin(a) * 13.8 * s, horizon + height * s);
      }
      c.strokeStyle = height === 3.19 ? highlight : "#111624";
      c.lineWidth = height === 3.19 ? 1.3 : scaleFor(4);
      c.stroke();
    }
    function scaleFor(n) {
      return Math.max(1, (H * n) / 950);
    }
  }
  function plinth(x, y, s, radius) {
    const w = s * radius;
    haze(x, y + s * 0.1, w * 1.44, s * 0.47, "#02040eef");
    const height = s * 0.53,
      ry = w * 0.155;
    const cast = gradient(x - w, y, x + w, y, [
      "#0f1a2e",
      "#35415b",
      "#141a2a",
      "#070914",
      "#171b2b",
      "#434561",
      "#0d1424",
    ]);
    for (const [h, f, t] of [
      [0, "#030715", 0.98],
      [0.07, highlight, 0.98],
      [0.11, cast, 1],
      [0.42, cast, 1],
      [0.45, edge, 1],
      [0.5, cast, 1],
      [0.53, "#131c2e", 1],
    ]) {
      const a = y - s * h;
      if (h === 0.42) {
        c.fillStyle = cast;
        c.fillRect(x - w, a, 2 * w, s * 0.31);
      }
      ellipse(x, a, w * t, ry * t, f);
    }
    ellipse(x, y - height, w * 0.93, ry * 0.93, null, highlight, 1.8);
    ellipse(x, y - height, w * 0.72, ry * 0.72, null, edge + "90");
    haze(x, y - height, w * 0.8, s * 0.32, highlight + "55");
    haze(x, y + s * 0.37, w * 0.94, s * 0.72, light + "2d");
    for (let i = 0; i < 18; i++) {
      const d = (i - 8.5) * 0.088;
      const Y = y - s * 0.21 + ry * Math.sqrt(1 - d * d);
      line(x + w * d, Y, x + w * d, Y + s * 0.07, "#080d18", 2);
    }
  }
  function orbit(x, y, s, cam, hero) {
    const angle = cam.time * 0.085 + cam.rotation + book.seed * 0.012;
    if (lastAngle === null || Math.abs(lastAngle - angle) > 0.006) {
      planet(book.world, angle, 500);
      if (moon) moonCanvas = lunar(angle * 0.8);
      lastAngle = angle;
    }
    const r = (hero ? 2.17 : 0.87) * s;
    const distance = hero ? 3.84 * s : 3.64 * s;
    const p = (moon?.phase || 0) * tau + cam.time * 0.145 + cam.rotation;
    const anti = hero ? 1 : 0;
    const a = hero ? x : x + Math.cos(p) * distance;
    const b = hero ? y : y + Math.sin(p) * s;
    const moonX = hero ? x + Math.cos(p) * distance : x;
    const moonY = hero ? y + Math.sin(p) * s : y;
    const m = s * (hero ? Math.min(0.77, Math.max(0.43, moon?.radius * 2.25)) : 2.15);
    const showMoon = () => {
      if (moonCanvas) c.drawImage(moonCanvas, moonX - m, moonY - m, m * 2, m * 2);
    };
    const showPlanet = () => c.drawImage(globeCanvas, a - 2 * r, b - 2 * r, 4 * r, 4 * r);
    haze(x, y, 4.4 * s, 4 * s, edge + "33");
    if (moon) ellipse(x, y, distance, s, null, highlight + "92", 1.3);
    if (Math.sin(p) * anti < 0) {
      showMoon();
      showPlanet();
    } else {
      showPlanet();
      showMoon();
    }
  }
  // Flight coordinates keep their original order, including aborted approaches.
  // Show a compressed longitudinal axis so small steering corrections are visible.
  function plot(x, y, s, cam, track) {
    const yaw = cam.rotation + 0.33 + 0.21 * Math.sin(cam.time * 0.32);
    const project = (horizontal, vertical, depth) => {
      const X = (horizontal / 157) * 1.21,
        Z = (depth / 3000 - 0.5) * 5.28;
      const slide = Z * Math.cos(yaw) - X * Math.sin(yaw),
        near = Z * Math.sin(yaw) + X * Math.cos(yaw);
      const k = s / (1 - near * 0.06);
      return [x + k * slide, y + k * ((vertical / 99) * 1.26 + near * 0.4)];
    };
    haze(x, y, s * 4, s * 3, "#071024d5");
    for (let j = 0; j <= 10; j++) {
      const a = j * 300;
      line(...project(-157, 99, a), ...project(157, 99, a), edge + "99", 1);
      line(...project(-157, -99, a), ...project(-157, 99, a), edge + "61", 1);
      if (j % 5 === 0) {
        line(...project(-157, -99, a), ...project(157, -99, a), edge + "99", 1.4);
        line(...project(157, -99, a), ...project(157, 99, a), edge + "99", 1.4);
      }
    }
    for (const [a, b] of [
      [-157, -99],
      [157, -99],
      [-157, 99],
      [157, 99],
      [0, 99],
    ])
      line(...project(a, b, 0), ...project(a, b, 3000), edge + "99", 1);
    const pts = track.map((point) => project(...point));
    const index = cam.waypoint ?? Math.floor(((cam.time * 0.115) % 1) * track.length);
    for (let i = 1; i < pts.length; i++) {
      line(...pts[i - 1], ...pts[i], "#091326", s * 0.088);
      line(...pts[i - 1], ...pts[i], i <= index ? highlight : "#cee5ff", s * 0.045);
      if (i % 8 === 0 || i === pts.length - 1) ellipse(...pts[i], 0.033 * s, 0.033 * s, "#fff");
    }
    const [u, v] = pts[index];
    const [ax, , az] = track[index];
    line(u, v, ...project(ax, 99, az), highlight, s * 0.014);
    c.drawImage(glow, u - 0.72 * s, v - 0.72 * s, s * 1.44, s * 1.44);
    ellipse(u, v, 0.076 * s, 0.076 * s, "white");
    const [X, Y] = pts.at(-1);
    ellipse(X, Y, 0.13 * s, 0.13 * s, null, highlight, 2);
    c.textAlign = "center";
    c.fillStyle = "#fffaec";
    c.font = "500 " + Math.max(12, 0.195 * s) + "px monospace";
    c.fillText("APPROACH    /    " + (index + 1) + " OF " + track.length, x, y - 2.04 * s);
  }
  function journey(x, y, s, cam) {
    if (signal.flight.track) return plot(x, y, s, cam, signal.flight.track);
    const a = s * 3.05,
      b = s * 1.45;
    if (!moonCanvas && lunar) moonCanvas = lunar(moon.phase * tau);
    const p = cam.time * 0.43 + cam.rotation;
    c.save();
    c.translate(x, y);
    c.rotate(-0.31);
    for (let n = 0; n < 3; n++) ellipse(0, 0, a + n * 6, b + n * 3, null, n ? edge + "69" : highlight, 2);
    haze(0, 0, s * 3, s * 3, light + "59");
    if (moonCanvas) c.drawImage(moonCanvas, -s, -s, 2 * s, 2 * s);
    else ellipse(0, 0, s, s, gradient(-s, -s, s, s, [highlight, light, "#0e1326"]));
    for (let n = 0; n < signal.flight.beacons; n++) {
      const t = (tau * (n + 0.15)) / 3;
      const X = a * Math.cos(t),
        Y = b * Math.sin(t);
      c.drawImage(glow, X - 0.54 * s, Y - 0.54 * s, s * 1.08, s * 1.08);
      ellipse(X, Y, 0.09 * s, 0.09 * s, "#fff3d9");
    }
    c.translate(a * Math.cos(p), b * Math.sin(p));
    c.rotate(Math.atan2(b * Math.cos(p), -a * Math.sin(p)));
    c.scale(s * 0.7, s * 0.7);
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.moveTo(0.69, 0);
    c.lineTo(-0.45, -0.45);
    c.lineTo(-0.2, 0);
    c.lineTo(-0.45, 0.45);
    c.closePath();
    c.fill();
    c.fillStyle = highlight;
    c.fillRect(-0.74, -0.05, 0.43, 0.1);
    c.restore();
  }
  function frame(x, y, s, art, skew, item) {
    const aspect = art?.naturalWidth ? art.width / art.height : 1.65;
    const w = Math.min(6.12, 4.2 * aspect) * s;
    const h = w / aspect;
    const width = w * (1 - 0.2 * Math.abs(skew));
    c.save();
    c.translate(x, y);
    const p = width / 2,
      q = h / 2;
    const mat = gradient(-p, -q, p, q, ["#a4b5c9", "#292d3f", "#dac8aa", "#405269"]);
    // Vertical strips converge toward the far side of each display.
    // Face-on views use a single sample to preserve chart legibility.
    const slope = skew * 0.19;
    function edgeY(u) {
      return q * (1 + slope * u);
    }
    function surround(offset, fill) {
      const v = p + offset;
      c.beginPath();
      c.moveTo(-v, -edgeY(-1) - offset);
      c.lineTo(v, -edgeY(1) - offset);
      c.lineTo(v, edgeY(1) + offset);
      c.lineTo(-v, edgeY(-1) + offset);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    surround(0.15 * s, mat);
    surround(0.12 * s, "#111622");
    if (art?.naturalWidth) {
      if (Math.abs(slope) < 0.002) c.drawImage(art, -p, -q, width, h);
      else {
        const count = Math.min(120, Math.ceil(width / 4));
        for (let n = 0; n < count; n++) {
          const v = n / count;
          const height = edgeY(v * 2 - 1);
          c.drawImage(
            art,
            v * art.width,
            0,
            art.width / count,
            art.height,
            -p + v * width,
            -height,
            width / count + 1,
            height * 2,
          );
        }
      }
    } else {
      c.fillStyle = highlight;
      c.font = "500 " + s * 0.32 + "px DM Sans";
      c.textAlign = "center";
      c.fillText(item.title, 0, 0, width * 0.88);
      c.fillStyle = "#d7e7fe";
      c.font = s * 0.17 + "px monospace";
      c.fillText("NO IMAGE RECORDED", 0, s * 0.47, width * 0.8);
    }
    surround(0, gradient(-p, -q, p, q, ["#e3edff14", "#d5eefe00", "#131a2f00", "#ffffff15"]));
    line(-p * 0.85, -edgeY(-0.85) - s * 0.13, p * 0.85, -edgeY(0.85) - s * 0.13, highlight, s * 0.028);
    c.restore();
    return { x: x - p, y: y - q, w: width, h };
  }
  const targets = [];
  let modules = [],
    locations = [];
  return {
    draw(cam) {
      W = canvas.width;
      H = canvas.height;
      center = W * cam.center;
      horizon = H * cam.horizon;
      focal = Math.min(H * 1.23, W * (cam.narrow ? 1.36 : 1.1));
      back = 5.45 - cam.walk;
      [highlight, light, wash, sky, edge] = sets[cam.light];
      if (lastLight !== cam.light) {
        backdrop();
        lastLight = cam.light;
      }
      c.fillStyle = "#070a14";
      c.fillRect(0, 0, W, H);
      hall(cam);
      targets.length = 0;
      modules = [];
      locations = [];
      const visible = [];
      exhibits.forEach((e, i) => {
        const angle = i * step - cam.yaw;
        const z = back + 9 * Math.cos(angle);
        if (z < 2) return;
        const s = focal / z,
          x = center + 9 * Math.sin(angle) * s;
        if (x < -s * 4 || x > W + s * 4) return;
        visible.push({ e, i, angle, s, x, z });
      });
      visible.sort((a, b) => b.z - a.z);
      for (const { e, i, angle, s, x } of visible) {
        const y = horizon;
        const radius = e.id === "outpost" ? 3.1 : 2.6;
        const foot = y + s * 3.38;
        plinth(x, foot, s, radius);
        // Light cone and reflection as seen in the polished deck.
        const paint = gradient(x, y - 3 * s, x, y + 3 * s, [light + "00", light + "02", highlight + "15"]);
        c.fillStyle = paint;
        c.fillRect(x - 1.21 * s, y - 3 * s, s * 2.42, s * 5.77);
        haze(x, y, 4 * s, 3.4 * s, "#0b0b27b9");
        if (e.id === "planet" || e.id === "moon") orbit(x, y, s, cam, e.id === "planet");
        else if (e.id === "outpost") {
          const size = 4.1 * s;
          const positions = settlementModel(
            c,
            landing.outpost,
            x,
            y + 0.1 * s,
            size,
            cam.time * 0.13 + cam.rotation,
            cam.tilt,
            cam.selected,
            highlight,
          );
          if (i === cam.active) modules = positions;
        } else if (e.id === "flight") journey(x, y, s, cam);
        else {
          const bounds = frame(x, y, s, images[i], Math.sin(angle), e);
          if (i === cam.active && cam.inspect && e.id === "terrain" && e.photo) {
            locations = [...landing.samples, ...landing.sites].map((site, j) => {
              const X = bounds.x + site.x * bounds.w,
                Y = bounds.y + site.y * bounds.h;
              const r = Math.max(0.16 * s, (13 * canvas.width) / Math.max(1, canvas.clientWidth));
              const selected = j === cam.location;
              ellipse(X, Y, r, r, selected ? highlight : "#0a0e20dd", selected ? "#fff" : highlight, 1.6);
              c.font = "600 " + r + "px DM Sans";
              c.textAlign = "center";
              c.textBaseline = "middle";
              c.fillStyle = selected ? "#080c1a" : "#fff";
              c.fillText(String(j + 1), X, Y);
              return { index: j, x: X, y: Y, r };
            });
          }
        }
        // Extend a softly blurred copy below the lip of the stand.
        const w = radius * s,
          lip = foot + s * 0.4;
        if (lip < H) {
          mirror.clearRect(0, 0, 288, 92);
          mirror.drawImage(canvas, x - w, y - 2.8 * s, w * 2, 6.6 * s, 0, 0, 288, 92);
          const fade = mirror.createLinearGradient(0, 0, 0, 92);
          fade.addColorStop(0, "#0000");
          fade.addColorStop(0.56, "#000b");
          fade.addColorStop(1, "#000f");
          mirror.globalCompositeOperation = "destination-in";
          mirror.fillStyle = fade;
          mirror.fillRect(0, 0, 288, 92);
          mirror.globalCompositeOperation = "source-over";
          c.save();
          c.translate(x, lip);
          c.scale(1, -1);
          c.globalAlpha = 0.25;
          c.drawImage(reflection, -w, -s * 4, w * 2, s * 4);
          c.restore();
        }
        // Polished front plate and station inscription.
        c.globalAlpha = Math.max(0, (Math.cos(angle) - 0.66) * 3);
        const tagY = foot + s * 0.105;
        c.fillStyle = "#060911e6";
        c.fillRect(x - s * 1.12, tagY - s * 0.13, s * 2.24, s * 0.26);
        c.font = "500 " + Math.max(10, s * 0.151) + "px monospace";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = highlight;
        c.fillText("0" + (i + 1) + "  /  " + e.label.toUpperCase(), x, tagY, 2 * s);
        c.globalAlpha = 1;
        for (let j = 0; j < 18; j++) {
          const t = (j * 0.176 + cam.time * 0.103) % 1;
          const X = x + Math.sin(j * 312.23 + cam.time * 0.11) * s * 1.91;
          const Y = foot - s * (0.56 + t * 2.1);
          c.globalAlpha = (1 - t) * 0.78;
          ellipse(X, Y, 1.2, 1.2, highlight);
        }
        c.globalAlpha = 1;
        targets.push({ i, x, y, r: s * (e.photo ? 3.12 : 2.59) });
      }
      c.fillStyle = gradient(0, 0, 0, H, ["#020516ab", "#05071400", "#05071400", "#05071400", "#040712ee"]);
      c.fillRect(0, 0, W, H);
    },
    pick(x, y) {
      const site = locations
        .slice()
        .reverse()
        .find((p) => Math.hypot(p.x - x, p.y - y) < p.r * 1.25);
      if (site) return { location: site.index };
      const m = modules
        .slice()
        .reverse()
        .find((m) => Math.hypot(m.x - x, m.y - y) < m.r * 1.3);
      if (m) return { module: m.index };
      return targets
        .slice()
        .reverse()
        .find((t) => Math.abs(x - t.x) < t.r && Math.abs(y - t.y) < t.r * 1.28);
    },
  };
}
