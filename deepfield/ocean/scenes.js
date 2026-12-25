function oceanArt(mission) {
  const photos = new Map();
  function photo(src) {
    if (!src) return null;
    if (!photos.has(src)) {
      const img = new Image();
      img.src = src;
      photos.set(src, img);
    }
    const img = photos.get(src);
    return img.complete && img.naturalWidth ? img : null;
  }
  const finds = mission.dive.finds;
  finds.forEach((f) => photo(f.sprite));

  function branches(g, rng, x, y, h, color, tip, n = 6) {
    const { dot, line } = Pen.brush(g);
    function stem(u, v, r, a, k) {
      const i = u + r * Math.sin(a),
        j = v - r * Math.cos(a);
      line(u, v, i, j, color, k ** 1.53 * 0.86 + 1);
      if (!k) {
        dot(i, j, 3, tip);
        return;
      }
      stem(i, j, r * rng(0.66, 0.92), a + rng(-0.35, 0.19), k - 1);
      stem(i, j, r * rng(0.54, 0.83), a + (rng() > 0.5 ? 1 : -1) * rng(0.44, 0.83), k - 1);
      if (k % 3 === 0) stem(i, j, r * 0.67, a + 0.55, k - 1);
    }
    stem(x, y, h / 4, rng(-0.38, 0.38), n);
  }
  function fronds(g, p, rng, x, y, h, c) {
    const { path } = Pen.brush(g);
    for (let j = 0; j < 8; j++) {
      g.save();
      g.translate(x, y);
      g.rotate(rng(-0.95, 0.95));
      const r = h * rng(0.5, 1.1);
      path("M0 0 Q-63 " + -r * 0.7 + " 15 " + -r + " Q13 " + -r * 0.7 + " 0 0", c, p[5] + "99", 1.6);
      path("M0 0 Q-24 " + -r * 0.5 + " 15 " + -r, null, p[4] + "86", 1);
      g.restore();
    }
  }
  function seabed(g, p, rng, chapter, number) {
    const { linear, halo, path, line, dot } = Pen.brush(g);
    const rich = chapter === 4;
    const sparse = chapter === 3 || chapter === 2;
    const side = sparse ? 132 : 285;
    const crest = rich ? 300 : sparse ? 85 : 115;
    g.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const x = rng(-50, 1050),
        y = 1110 - rng(0, crest);
      branches(g, rng, x, y, rng(72, 160), p[5] + "96", p[4] + "77", 5);
    }
    const floor =
      "M-30 1090 V" +
      (905 - crest) +
      " Q110 " +
      (1030 - crest) +
      " 312 1005 Q450 1098 783 " +
      (1053 - crest) +
      " Q900 " +
      (932 - crest) +
      " 1040 " +
      (884 - crest) +
      " V1090Z";
    path(floor, linear(0, 850 - crest, 0, 1080, p[6], p[8]), p[5], 4);
    for (let i = 0; i < (rich ? 25 : 10); i++) {
      const x = rich ? rng(-20, 1020) : i % 2 ? rng(-30, side) : rng(1000 - side, 1030),
        y = 1000 - rng(0, crest) * 0.55;
      const h = (rich ? 170 : 65) + Math.abs(500 - x) * rng(0.07, 0.33);
      fronds(g, p, rng, x, y, h, p[i % 3 ? 5 : 6]);
    }
    const count = rich ? Math.min(68, Math.max(8, number)) : sparse ? 4 : 10;
    for (let i = 0; i < count; i++) {
      const x = rich ? rng(-50, 1050) : i % 2 ? rng(-12, side) : rng(1000 - side, 1030);
      const y = rich ? 870 + (i * 235) / count : 1036 - 0.14 * Math.abs(x - 500) + rng(-52, 85);
      const height = (rich ? 200 : sparse ? 70 : 100) + 0.25 * Math.abs(x - 500) + rng(-75, 90);
      branches(g, rng, x, y, height, p[[9, 4, 10, 5, 9, 6][i % 6]], p[i % 3 ? 3 : 11]);
    }
    for (let i = 0; i < 85; i++) {
      const x = rng(-55, 1055),
        y = 1070 + rng(-4, 62) - Math.abs(500 - x) * 0.19,
        r = rng(27, 95);
      dot(x, y, r, linear(x, y - r, x, y, p[6], p[8]), 0.72);
      if (i % 3 === 0) {
        for (let j = 0; j < 8; j++) {
          const a = x + rng(-25, 25),
            b = y - rng(45, 133);
          line(x, y, a, b, p[5], 4);
          halo(a, b, 12, p[9]);
          dot(a, b, rng(3, 8), p[j % 2 ? 10 : 9]);
        }
      }
    }
    for (const x of [0, 1030]) fronds(g, p, rng, x, 1150, rich ? 500 : sparse ? 225 : 335, p[8]);
    Pen.flecks(g, rng, 300, 820, 1075, [p[3], p[4]]);
  }
  function hydrophone(g, p, at, chord) {
    const { dot, ring, line, path, halo, star } = Pen.brush(g);
    const x = 224 + mission.echo.x * 550,
      y = 239 + mission.echo.y * 516;
    g.save();
    g.translate(x, y);
    for (let i = 0; i < 9; i++) ring(0, 0, 73 + i * 55, p[4] + "77", 1.5);
    for (let i = 0; i < 144; i++) {
      g.rotate(Pen.tau / 144);
      line(0, 347, 0, i % 6 ? 356 : 373, p[4] + "9c", 2);
    }
    g.restore();
    path("M80 190 L" + x + " " + y + " L865 142 M" + x + " " + y + " L730 781", null, p[4], 2);
    for (const [u, v] of [
      [80, 190],
      [865, 142],
      [730, 781],
    ]) {
      ring(u, v, 13, p[11], 2);
      dot(u, v, 6, p[4]);
    }
    for (let j = 0; j < 3; j++) {
      const f = (at * 0.25 + j / 3) % 1;
      g.globalAlpha = 1 - f;
      ring(x, y, 370 * f, p[3], 4);
    }
    g.globalAlpha = 1;
    halo(x, y, 170, p[9]);
    star(x, y, 53, p[3]);
    dot(x, y, 7, p[11]);
    for (let i = 0; i < 5; i++) {
      const px = 216 + 142 * i,
        py = 774 - mission.echo.notes[i] * 19;
      const lit = i < chord;
      line(px, py, px, 933, p[3] + "99", 2);
      halo(px, py, lit ? 98 : 45, p[lit ? 3 : 9]);
      ring(px, py, 21, p[3], 2);
      dot(px, py, 8, p[11]);
      if (lit) star(px, py, 44, p[11]);
    }
  }
  function descent(g, p, t) {
    const { linear, line, ring, dot, path, halo } = Pen.brush(g);
    const route = mission.dive.route;
    let x = 492,
      y = 535;
    if (route.length) {
      const r = new Path2D();
      const n = Math.floor(((t * 0.055) % 1) * route.length);
      route.forEach((point, i) => {
        const a = 226 + point[0] * 550,
          b = 187 + point[1] * 583;
        r.lineTo(a, b);
        if (i === n) {
          x = a;
          y = b;
        }
      });
      path(r, null, p[3] + "dd", 3);
      for (let i = 0; i < route.length; i += Math.max(1, Math.ceil(route.length / 13))) {
        dot(226 + route[i][0] * 550, 187 + route[i][1] * 583, 5, p[3]);
      }
      // Interpolate consecutive positions rather than teleporting the boat.
      const frac = ((t * 0.055) % 1) * route.length - n,
        next = route[n + 1] || route[n];
      x += frac * (226 + next[0] * 550 - x);
      y += frac * (187 + next[1] * 583 - y);
    }
    g.save();
    g.translate(x, y + 4 * Math.sin(3 * t));
    g.rotate(0.14 + 0.1 * Math.sin(t));
    path("M81 0 L710 -163 V190Z", linear(81, 0, 652, 0, p[3] + "9c", p[3] + "00"));
    path("M-65 -7 l-49 -32 v84 l49 -14 Z", p[6], p[4], 3);
    dot(0, 5, 97, linear(0, -47, 0, 62, p[3], p[9], p[7]), 0.63);
    dot(24, -19, 52, linear(0, -62, 0, 32, p[11], p[4], p[5], p[7]));
    ring(24, -19, 52, p[3], 6);
    path("M-17 -41 Q12 -81 48 -54", null, p[11], 6);
    for (let i = -2; i <= 2; i++) line(-82 + 8 * i, -11, -82 + 8 * i, 13, p[8], 4);
    line(-46, -34, -46, -81, p[10], 5);
    halo(-46, -81, 27, p[9]);
    dot(-46, -81, 7, p[3]);
    halo(84, 2, 93, p[3]);
    dot(84, 2, 13, p[11]);
    g.restore();
  }
  function swimmer(g, p, t, i, x, y, w, mirror = false) {
    const f = finds[i];
    if (!f) return;
    g.save();
    g.translate(x, y);
    g.rotate(0.08 * Math.sin(t));
    g.scale(mirror ? -w : w, w);
    const img = photo(f.sprite);
    if (img) {
      const r = Math.max(img.naturalWidth, img.naturalHeight),
        a = img.naturalWidth / r,
        b = img.naturalHeight / r;
      g.drawImage(img, -a / 2, -b / 2, a, b);
    } else {
      const k = f.id === 5 ? 1 / 975 : 0.00147;
      g.scale(k, k);
      Shoal.specimen(g, p, t, f.id);
    }
    g.restore();
  }
  function plate(g, p, t, i) {
    const { ring, line, halo, star } = Pen.brush(g);
    g.save();
    g.translate(500, 476);
    for (let j = 0; j < 3; j++) ring(0, 0, 355 + j * 19, p[3] + "a6", 1.5);
    for (let j = 0; j < 120; j++) {
      g.rotate(Pen.tau / 120);
      line(0, 356, 0, j % 5 ? 362 : 374, p[3], 2);
      if (!(j % 30)) star(0, 393, 15, p[3]);
    }
    halo(0, 0, 379, p[5] + "bb");
    g.restore();
    swimmer(g, p, t, i, 502 + Math.sin(t * 0.55) * 18, 472 + Math.sin(t) * 14, 716);
  }
  function layers(chapter, theme) {
    const p = Pen.palette(theme);
    const bg = Pen.canvas(),
      fg = Pen.canvas();
    const back = bg.getContext("2d"),
      front = fg.getContext("2d");
    const rng = Pen.random(mission.seed + chapter * 7451);
    const horizon = chapter === 0 ? 273 : chapter === 5 ? 575 : 0;
    if (horizon) Pen.sky(back, p, rng, horizon, chapter === 5);
    Pen.water(back, p, rng, horizon, chapter !== 0 && chapter !== 5);
    if (chapter === 5) Pen.flecks(back, rng, 1200, 0, 470, [p[11], p[3]]);
    seabed(front, p, rng, chapter, mission.reef.corals);
    Pen.grain(back, 19, rng(0, 1e7));
    Pen.grain(front, 19, rng(0, 1e7));
    return function draw(g, t, i, tilt = 0, lift = 0, flash = 0, chord = 0) {
      const { dot, halo } = Pen.brush(g);
      g.save();
      g.scale(g.canvas.width / 1000, g.canvas.height / 1080);
      g.drawImage(bg, -10 - tilt * 8, -8 - lift * 5, 1020, 1096);
      for (let j = 0; j < 62; j++) {
        const x = ((j * 37 + t * 21) % 1340) - 170;
        const y =
          (chapter === 5 ? 742 : 571) +
          Math.sin(x * 0.006 + j * 0.13) * 89 +
          Math.sin(j * 4) * 73 +
          (j % 5) * 40;
        Shoal.fish(g, x, y, 4 + (j % 11), p[8] + "ad", t + j);
      }
      g.save();
      g.translate(tilt * 16, lift * 14);
      if (chapter === 0) {
        g.save();
        g.translate(506 + Math.sin(t * 0.58) * 22, 553 + Math.sin(t * 0.92) * 21);
        g.scale(0.86, 0.86);
        Shoal.ray(g, p, t);
        g.restore();
        Shoal.jelly(g, p, t * 0.86, 765, 748 + Math.sin(t) * 27, 0.56);
        Shoal.jelly(g, p, t, 858, 687 + Math.cos(t) * 29, 0.23);
        Shoal.jelly(g, p, t + 2, 175, 613 + Math.sin(t) * 20, 0.34);
      } else if (chapter === 1) hydrophone(g, p, t, chord);
      else if (chapter === 2) descent(g, p, t);
      else if (chapter === 3) plate(g, p, t, i);
      else if (chapter === 4) {
        finds.forEach((_, k) => {
          const reverse = k % 2 === 0,
            v = ((k * 227 + 650 + t * (32 - k * 2)) % 1340) - 165;
          swimmer(
            g,
            p,
            t + k,
            k,
            reverse ? 1000 - v : v,
            208 + 68 * k + Math.sin(t + k) * 41,
            203 + k * 21,
            reverse,
          );
        });
      } else {
        g.save();
        g.translate(473, 824);
        g.scale(0.53, 0.53);
        Shoal.ray(g, p, t);
        g.restore();
        for (let j = 0; j < 5; j++) {
          const y = 204 + mission.echo.notes[j] * 22;
          Pen.brush(g).star(239 + j * 135, y, 14 + Math.sin(t * 2 + j) * 5, p[11]);
        }
      }
      g.restore();
      for (let j = 0; j < 145; j++) {
        const x = ((j * 353) % 1024) + Math.sin(j + t * 0.74) * 13,
          y = 1080 - ((j * 733 + t * ((j % 5) + 2) * 4) % (1080 - horizon));
        if (j % 9 === 0) halo(x, y, 13, p[4] + "66");
        dot(x, y, 0.5 + (j % 7) * 0.45, p[j % 4 ? 4 : 10] + "b9");
      }
      g.drawImage(fg, -23 + tilt * 19, -24 + lift * 16, 1046, 1128);
      if (flash > 0) {
        g.globalAlpha = flash;
        halo(512, 592, 680, p[3] + "8d");
        g.globalAlpha = 1;
      }
      g.restore();
    };
  }
  return { layers, photo };
}
