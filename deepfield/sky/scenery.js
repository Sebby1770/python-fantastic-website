// Screen-print layers for the panorama. Distant rock, cloud banks and the
// harbour are painted once at different depths, then tracked independently.
const Scenery = (() => {
  const palettes = {
    Riviera: [
      "#14506d",
      "#399bbc",
      "#e5e6bf",
      "#fff1c7",
      "#f6b955",
      "#fffcdf",
      "#fcdfb7",
      "#92bcc3",
      "#317e92",
      "#143c52",
      "#e94e25",
      "#ff9c50",
      "#326d5c",
      "#a6b55e",
    ],
    Meridian: [
      "#183c78",
      "#567bba",
      "#ffab79",
      "#ffe9b1",
      "#ff9950",
      "#ffe3c0",
      "#f1a381",
      "#9e8aa2",
      "#706692",
      "#302d54",
      "#d64637",
      "#ff945c",
      "#485366",
      "#b2a063",
    ],
    Afterglow: [
      "#191c46",
      "#574586",
      "#d47286",
      "#fdb990",
      "#ffc998",
      "#fbc7a3",
      "#bd7393",
      "#705286",
      "#453671",
      "#211841",
      "#db4975",
      "#ff8775",
      "#35355f",
      "#8a7896",
    ],
  };
  const tau = 2 * Math.PI;
  function canvas(width, height, draw) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    draw(c.getContext("2d"));
    return c;
  }
  function rect(g, c, x, y, w, h) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function oval(g, c, x, y, w, h = w) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, tau);
    g.fill();
  }
  function path(g, c, ...a) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
    g.closePath();
    g.fill();
  }
  function line(g, c, w, ...a) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
    g.stroke();
  }
  function sky(g, p, seed, sunX = 1220, sunY = 260) {
    const r = Sky.rng(seed);
    const gradient = g.createLinearGradient(0, 0, 0, 850);
    [0, 0.42, 0.76, 1].forEach((x, i) => gradient.addColorStop(x, p[i]));
    rect(g, gradient, 0, 0, 1600, 900);
    const halo = g.createRadialGradient(sunX, sunY, 80, sunX, sunY, 710);
    halo.addColorStop(0, p[4] + "98");
    halo.addColorStop(1, p[4] + "00");
    rect(g, halo, 0, 0, 1600, 900);
    if (p === palettes.Afterglow) {
      for (let i = 0; i < 290; i++) oval(g, p[3], r() * 1600, r() * r() * 480, r() * 1.8);
    }
    oval(g, p[3], sunX, sunY, 146);
    oval(g, p[5] + "2b", sunX, sunY, 158);
    for (let i = 0; i < 51; i++) {
      const x = r() * 2100 - 260,
        y = 180 + 410 * r(),
        w = r() * 290;
      path(g, p[5] + "48", x, y, x + w * 0.4, y - r() * 6, x + w, y - 4, x + w * 0.25, y + 2);
    }
  }
  function cloud(g, p, x, y, s, c, r) {
    // Each bank has a lit rim, scalloped core and a long windward streak.
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    const parts = [];
    for (let i = 0; i < 13; i++) {
      const w = 8 + 40 * Math.sin((i * Math.PI) / 13) * (0.4 + r());
      parts.push([-172 + 28 * i, w]);
    }
    for (const [x, w] of parts) oval(g, c, x, -w * 0.59, w * 1.42, w);
    oval(g, c, 0, 0, 240, 13);
    for (const [x, w] of parts) oval(g, p[7] + "24", x - 3, -w * 0.22, w * 1.12, w * 0.68);
    for (let i = 0; i < 7; i++) {
      const x = r() * 270 - 200,
        y = r() * 26 - 17;
      path(g, c, x, y, x + 88, y - 3, x + r() * 110 + 110, y, x + 105, y + 2);
    }
    g.restore();
  }
  function clouds(g, p, seed, near) {
    const r = Sky.rng(seed);
    for (let i = 0; i < (near ? 10 : 28); i++) {
      const x = r() * 2200;
      const y = near ? 225 + r() * 118 : r() * 180 + 100;
      cloud(g, p, x, y, near ? 1.25 + r() * 1.9 : 0.55 + r(), near ? p[5] : i % 3 === 0 ? p[6] : p[5], r);
    }
  }
  function distant(g, p, seed) {
    const r = Sky.rng(seed);
    for (let i = 0; i < 15; i++) {
      const x = 110 + i * 150,
        y = 120 + r() * 230,
        w = 35 + r() * 98;
      const c = i % 3 ? p[7] : p[8];
      path(
        g,
        c,
        x - w,
        y,
        x + w,
        y,
        x + w * 0.43,
        y + w * 0.51,
        x + w * 0.19,
        y + w * 0.45,
        x - w * 0.12,
        y + w * 1.32,
        x - w * 0.45,
        y + w * 0.89,
      );
      oval(g, c, x, y, w, w * 0.18);
      for (let k = 0; k < 16; k++) {
        const h = (k === 7 ? 0.72 : r() * 0.37) * w;
        rect(g, c, x - w * 0.65 + w * k * 0.079, y - h, w * 0.08, h);
      }
      line(g, c, 1, x, y - 0.6 * w, x, y - 0.96 * w);
      line(g, p[5], 1, x + w * 0.7, y, x + w * 0.3, y + w * 1.3);
    }
  }
  function cypress(g, p, x, y, h) {
    rect(g, p[9], x - 1.7, y - h * 0.34, 3, h * 0.34);
    const w = h * 0.116;
    g.fillStyle = p[9];
    g.beginPath();
    g.moveTo(x, y - h);
    g.bezierCurveTo(x - w, y - h * 0.73, x - 2 * w, y - h * 0.07, x, y - h * 0.09);
    g.bezierCurveTo(x + 2 * w, y - h * 0.15, x + w, y - h * 0.8, x, y - h);
    g.fill();
    path(g, p[12], x, y - h, x + w, y - h * 0.32, x, y - h * 0.17);
  }
  function home(g, p, x, y, w, h, r) {
    const z = w * 0.4,
      peak = h * 0.3;
    g.save();
    g.translate(x, y);
    rect(g, r() > 0.5 ? p[5] : p[6], 0, -h, w, h);
    rect(g, p[7], 0, -h, z, h);
    path(g, p[7], 0, -h, z * 0.51, -h - peak, z, -h);
    path(g, p[11], z * 0.51, -h - peak, w * 0.82, -h - peak, w + 3, -h, z, -h);
    path(g, p[10], -3, -h, z * 0.51, -h - peak, z + 3, -h, z, -h, z * 0.51, -h - peak * 0.68, 1, -h);
    rect(g, p[10], z, -h, w - z, 3);
    for (let t = 0; t < 3; t++) line(g, p[10] + "8f", 1, z * 0.51 + 7 * t, -h - peak, z + 7 * t, -h);
    rect(g, p[9], w * 0.14, -h * 0.72, w * 0.12, h * 0.28);
    rect(g, p[9], w * 0.52, -h * 0.72, w * 0.1, h * 0.24);
    rect(g, p[9], w * 0.76, -h * 0.72, w * 0.1, h * 0.24);
    rect(g, p[8], w * 0.56, -h * 0.32, w * 0.16, h * 0.32);
    if (r() > 0.8) rect(g, p[6], w * 0.66, -h - peak - 6, 5, 12);
    g.restore();
  }
  // Local coordinates span -400..400, the harbour edge lies at y=0.
  function harbour(g, p, seed, id = 0) {
    const r = Sky.rng(seed);
    const cliff = [
      -405, 0, -368, 100, -328, 118, -297, 203, -261, 199, -213, 253, -184, 251, -170, 289, -142, 267, -89, 394,
      -59, 361, -19, 435, 20, 331, 80, 287, 115, 312, 161, 202, 238, 202, 284, 97, 352, 97, 405, 0,
    ];
    path(g, p[8], ...cliff);
    g.save();
    g.clip();
    for (let i = 0; i < 70; i++) {
      const x = -418 + i * 12,
        y = r() * 390;
      const c = x > 100 ? [p[6], p[7], p[5], p[8]] : [p[8], p[9], p[7], p[8]];
      path(g, c[Math.floor(r() * 4)], x, 0, x + 46, 0, x + 45 - r() * 76, y);
      path(g, p[9] + "75", x, 0, x + 24, 0, x + r() * 240, 430);
    }
    path(g, p[9] + "90", -410, 0, -25, 0, 36, 183, -46, 214, 0, 475, -410, 452);
    g.restore();
    // Spillways and hanging gardens.
    for (const x of [-308, 233, 242]) {
      const h = x < 0 ? 280 : 370;
      path(g, p[5], x, 0, x + 9, 0, x - 18, h);
      line(g, p[5], 2, x - 5, 0, x - 26, h * 0.94);
    }
    oval(g, p[12], 0, -1, 406, 38);
    oval(g, p[13], 11, -9, 384, 30);
    if (id === 5) {
      // Basalt rim, lit fissures and steam above Ember Rock.
      path(g, p[9], -318, -25, -201, -115, -114, -283, -15, -289, 89, -206, 131, -158, 233, -92, 340, -25);
      path(g, p[8], -59, -275, -13, -281, 135, -105, 234, -91, 310, -25, -117, -26);
      path(
        g,
        p[10],
        -113,
        -286,
        -6,
        -281,
        22,
        -217,
        -8,
        -246,
        23,
        -122,
        -40,
        -209,
        -65,
        -250,
        -88,
        -176,
        -93,
        -122,
        -130,
        -165,
        -196,
        -94,
      );
      path(g, p[4], -115, -285, -10, -283, -48, -256, -68, -268, -88, -203, -92, -242);
      for (let k = 0; k < 8; k++) oval(g, p[5] + "9a", -53 - k * 10, -307 - k * 12, 15 + k * 1.2);
    }
    for (let i = 0; i < 47; i++) {
      const x = r() * 660 - 330,
        y = -48 + r() * 17;
      oval(g, p[12], x, y + 17, 24, 28);
      if (i % 3 === 0) cypress(g, p, x, y, 70 + r() * 100);
    }
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 13; i++) {
        const x = -324 + i * 49 + r() * 20 - 14,
          y = -46 + row * 28 + Math.abs(x) * 0.019;
        home(g, p, x, y, 36 + r() * 30, 35 + r() * 48, r);
        if (r() > 0.72) cypress(g, p, x, y, 56 + r() * 64);
      }
    }
    // Bell tower with a red spire and gilt clock.
    if (id === 0 || id === 1)
      for (const offset of id === 1 ? [-166, -24, 121] : [-110]) {
        g.save();
        g.translate(offset, offset === -24 ? -151 : -72);
        rect(g, p[6], -22, -139, 44, 143);
        rect(g, p[7], -22, -139, 14, 143);
        path(g, id === 1 ? p[9] : p[10], -31, -136, 1, -218, 29, -136);
        path(g, id === 1 ? p[8] : p[11], 1, -218, 29, -136, 0, -136);
        rect(g, p[5], -26, -140, 51, 9);
        line(g, p[9], 2, 0, -206, 0, -231);
        oval(g, p[4], 0, -227, 5);
        for (const x of [-13, 2, 14]) {
          oval(g, p[9], x, -118, 4);
          rect(g, p[9], x - 4, -118, 8, 18);
        }
        oval(g, p[9], 2, -73, 14);
        oval(g, p[5], 2, -73, 11);
        line(g, p[9], 2, 1, -81, 1, -73, 8, -70);
        g.restore();
      }
    // Harbour fort and stone arcades.
    path(g, p[6], -382, -11, -226, 5, 98, 2, 339, -15, 308, 39, 38, 73, -202, 62, -363, 39);
    path(g, p[7], -382, -11, -226, 5, -202, 62, -363, 39);
    for (let i = 0; i < 17; i++) {
      const x = -330 + 38 * i,
        y = 37 - Math.abs(x) * 0.054;
      const c = i < 4 ? p[9] : p[8];
      oval(g, c, x, y, 12, 15);
      rect(g, c, x - 12, y, 24, 18);
    }
    for (let i = 0; i < 80; i++) {
      const x = r() * 725 - 360,
        y = 55 - Math.abs(x) * 0.08 + r() * 6;
      oval(g, x < 0 ? p[12] : p[13], x, y, 8 + r() * 12, r() * 15 + 7);
    }
    if (id === 2)
      for (const x of [-139, 172]) {
        // The sails are separate so their angular speed can follow the shot.
        const y = x < 0 ? -215 : -285;
        path(g, p[5], x - 55, 0, x - 31, y, x + 31, y, x + 55, 0);
        path(g, p[7], x - 55, 0, x - 31, y, x - 12, y, x - 10, 0);
        path(g, p[10], x - 44, y, x, y - 54, x + 44, y);
        for (let i = 0; i < 3; i++) rect(g, p[9], x + 3, y + 32 + i * 60, 12, 21);
      }
    if (id === 3) {
      rect(g, p[5], -139, -222, 304, 171);
      rect(g, p[7], -139, -222, 98, 171);
      for (let i = 0; i < 7; i++) {
        oval(g, p[9], -110 + 40 * i, -171, 12);
        rect(g, p[9], -122 + 40 * i, -171, 24, 96);
      }
      g.beginPath();
      g.arc(13, -222, 152, Math.PI, Math.PI * 2);
      g.fillStyle = p[8];
      g.fill();
      path(g, p[9], -41, -372, 11, -378, 52, -218, 3, -218);
      line(g, p[6], 21, 19, -324, 142, -395);
      line(g, p[9], 34, 125, -386, 145, -398);
      rect(g, p[9], -155, -227, 336, 14);
    }
    if (id === 4) {
      for (let i = 0; i < 5; i++) {
        const x = -187 + i * 91,
          y = -256 + Math.sin(i * 1.58) * 88;
        path(g, p[8], x - 71, -12, x - 32, y, x + 20, y, x + 86, -12);
        path(g, p[12], x + 8, y, x + 29, y, x + 104, -12, x - 16, -12);
        oval(g, p[13], x, y, 59, 14);
        cypress(g, p, x + 11, y, 64);
        const far = x - 105 + r() * 76;
        path(g, p[7], x - 22, y, x + 11, y, far + 56, 367, far, 357);
        path(g, p[5], x - 22, y, x - 9, y, far + 16, 377, far, 351);
        line(g, p[5], 1.8, x + 8, y, far + 61, 381);
      }
    }
    if (id === 0) {
      // Lighthouse, iron guardrail and pennant.
      g.save();
      g.translate(161, 4);
      path(g, p[5], -40, 0, -23, -236, 21, -236, 42, 0);
      path(g, p[7], -40, 0, -23, -236, -7, -236, -10, 0);
      for (let i = 0; i < 3; i++) {
        const y = -193 + i * 67,
          w = 27 + i * 5;
        path(g, p[10], -w, y, w, y, w + 2, y + 28, -w - 2, y + 28);
        rect(g, p[9], 0, y + 34, 9, 14);
      }
      rect(g, p[9], -36, -245, 72, 13);
      rect(g, p[10], -27, -301, 54, 56);
      rect(g, p[3], -23, -296, 46, 36);
      for (const x of [-10, 11]) rect(g, p[9], x, -296, 3, 36);
      path(g, p[10], -36, -301, 0, -333, 36, -301);
      path(g, p[11], 0, -333, 36, -301, 1, -301);
      for (let i = -4; i <= 4; i++) rect(g, p[9], i * 10, -262, 2, 17);
      rect(g, p[9], -40, -264, 82, 3);
      line(g, p[9], 2, 0, -328, 0, -381);
      path(g, p[10], 0, -378, -73, -364, 0, -355);
      oval(g, p[3], 0, -381, 4);
      for (const x of [-69, 64, 81]) cypress(g, p, x, 0, 94 + r() * 67);
      g.restore();
    }
    // Hairline mooring cables, mast and lift platform.
    line(g, p[9], 3, 285, 8, 285, -188);
    line(g, p[9], 1, 214, -33, 285, -166, 402, -17, 452, 14);
    rect(g, p[9], 310, -17, 142, 6);
    line(g, p[9], 3, 325, 23, 429, -16);
    for (let i = 0; i < 5; i++) oval(g, p[10], 285 + 18 * i, -163 + 23 * i, 4);
  }
  function layers(grade, seed) {
    const p = palettes[grade];
    const skybox = canvas(1600, 900, (g) => sky(g, p, seed));
    const back = canvas(2200, 490, (g) => distant(g, p, seed + 13));
    const mid = canvas(2200, 380, (g) => clouds(g, p, seed + 11, false));
    const front = canvas(2200, 480, (g) => clouds(g, p, seed + 21, true));
    const city = canvas(1450, 1320, (g) => {
      g.translate(705, 610);
      g.scale(1.5, 1.5);
      harbour(g, p, seed + 3);
    });
    const r = Sky.rng(seed + 7);
    const grain = canvas(380, 280, (g) => {
      const img = g.createImageData(380, 280);
      for (let i = 0; i < img.data.length; i += 4) {
        img.data[i] = img.data[i + 1] = img.data[i + 2] = r() > 0.5 ? 255 : 0;
        img.data[i + 3] = r() * 23;
      }
      g.putImageData(img, 0, 0);
    });
    return { p, skybox, back, mid, front, city, grain, seed, landmarks: new Map() };
  }
  function drawCity(g, l, x, y, s, id = 0, t = 0) {
    const factor = id === 0 || s > 1.5 ? 1.5 : s > 0.55 ? 0.84 : 0.35;
    const key = id + "-" + factor;
    if (id !== 0 && !l.landmarks.has(key)) {
      l.landmarks.set(
        key,
        canvas(966 * factor, 896 * factor, (ctx) => {
          ctx.scale(factor, factor);
          ctx.translate(470, 447);
          harbour(ctx, l.p, l.seed + id * 5, id);
        }),
      );
    }
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    if (id === 0) g.drawImage(l.city, -470, -610 / 1.5, 1450 / 1.5, 880);
    else g.drawImage(l.landmarks.get(key), -470, -447, 966, 896);
    if (id === 2)
      for (const x of [-139, 172]) {
        g.save();
        g.translate(x, x < 0 ? -215 : -285);
        g.rotate(t * 0.56 + x);
        for (let n = 0; n < 4; n++) {
          g.rotate(Math.PI / 2);
          line(g, l.p[9], 5, 0, 0, 0, -131);
          path(g, l.p[5], -3, -37, -3, -128, -29, -138, -15, -41);
          for (let j = 0; j < 6; j++) line(g, l.p[7], 2, -4, -47 - j * 15, -16 - j * 2, -47 - j * 15);
        }
        oval(g, l.p[9], 0, 0, 13);
        oval(g, l.p[11], 0, 0, 6);
        g.restore();
      }
    g.restore();
  }
  function birds(g, p, x, y, t, scale = 1) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    for (let i = 0; i < 7; i++) {
      const dx = 37 * i,
        dy = (i - 2) ** 2 * 2 + Math.sin(i * 5) * 24;
      const wing = 6 * Math.sin(i * 9 + t * 3) - 5;
      path(g, p[9], dx - 16, dy + wing, dx, dy, dx + 16, dy + wing, dx + 7, dy + 1, dx, dy + 5, dx - 7, dy + 1);
    }
    g.restore();
  }
  function swatch(grade) {
    return canvas(196, 110, (g) => {
      const p = palettes[grade];
      g.scale(196 / 1600, 110 / 900);
      sky(g, p, 16, 1080, 347);
      const rand = Sky.rng(4);
      cloud(g, p, 169, 731, 3, p[5], rand);
      cloud(g, p, 950, 837, 3, p[6], rand);
      cloud(g, p, 1527, 709, 3, p[5], rand);
      birds(g, p, 348, 339, 1, 1.8);
    });
  }
  return { canvas, sky, rect, oval, path, line, layers, drawCity, birds, swatch };
})();
