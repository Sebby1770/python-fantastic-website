// A page is painted in 1000 × 1080 illustration units. The ground and the
// foreground are printed once. A living layer swims between them.
const Pen = (() => {
  const tau = 2 * Math.PI;
  const palettes = {
    Tide: [
      "#0c1839",
      "#245474",
      "#ff9d69",
      "#ffe2a0",
      "#97ffe1",
      "#078e9b",
      "#095079",
      "#101e48",
      "#081535",
      "#ff835d",
      "#ffcb69",
      "#edfff8",
    ],
    Dusk: [
      "#170e43",
      "#8f447f",
      "#fc806f",
      "#ffcc95",
      "#ffc9c9",
      "#7765bf",
      "#353782",
      "#221b5a",
      "#130e35",
      "#ff8361",
      "#ffd479",
      "#fffcf3",
    ],
    Lagoon: [
      "#092841",
      "#028691",
      "#efa076",
      "#ffe6a2",
      "#a7f6d3",
      "#37aea6",
      "#157a77",
      "#074654",
      "#082636",
      "#ff8b79",
      "#ffdc7c",
      "#fff5d6",
    ],
  };
  function random(seed) {
    let state = seed >>> 0;
    return (a = 0, b = 1) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return a + ((b - a) * state) / 4294967296;
    };
  }
  function canvas(w = 1000, h = 1080) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  function brush(g) {
    const shade = (grad, colors) => {
      colors.forEach((c, i) =>
        Array.isArray(c) ? grad.addColorStop(c[0], c[1]) : grad.addColorStop(i / (colors.length - 1), c),
      );
      return grad;
    };
    const linear = (x, y, X, Y, ...colors) => shade(g.createLinearGradient(x, y, X, Y), colors);
    function dot(x, y, r, color, squash = 1) {
      g.beginPath();
      g.ellipse(x, y, r, r * squash, 0, 0, tau);
      g.fillStyle = color;
      g.fill();
    }
    function halo(x, y, r, color, squash = 1) {
      g.save();
      g.translate(x, y);
      g.scale(1, squash);
      const gradient = shade(g.createRadialGradient(0, 0, 0, 0, 0, r), [color, color.slice(0, 7) + "00"]);
      dot(0, 0, r, gradient);
      g.restore();
    }
    function path(d, fill, stroke, width = 1) {
      const p = typeof d === "string" ? new Path2D(d) : d;
      if (fill) {
        g.fillStyle = fill;
        g.fill(p);
      }
      if (stroke) {
        g.lineWidth = width;
        g.strokeStyle = stroke;
        g.stroke(p);
      }
      return p;
    }
    function line(x, y, X, Y, color, width = 1) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(X, Y);
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    }
    function ring(x, y, r, color, width = 1) {
      g.beginPath();
      g.arc(x, y, r, 0, tau);
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    }
    function star(x, y, r, c) {
      halo(x, y, r * 2, c + "5c");
      path(
        "M" +
          x +
          " " +
          (y - r) +
          " q0 " +
          r +
          " " +
          r * 0.63 +
          " " +
          r +
          " q" +
          -r * 0.63 +
          " 0 " +
          -r * 0.63 +
          " " +
          r +
          " q0 " +
          -r +
          " " +
          -r * 0.63 +
          " " +
          -r +
          " q" +
          r * 0.63 +
          " 0 " +
          r * 0.63 +
          " " +
          -r,
        c,
      );
    }
    return { linear, dot, halo, path, line, ring, star };
  }
  // Fine mottling over the entire painted scene gives the plates a paper tooth.
  function grain(g, amount, seed) {
    const w = g.canvas.width,
      h = g.canvas.height,
      img = g.getImageData(0, 0, w, h),
      rng = random(seed);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const d = (rng() - 0.5) * amount;
      data[i] += d;
      data[i + 1] += d;
      data[i + 2] += d;
    }
    g.putImageData(img, 0, 0);
  }
  function flecks(g, rng, n, y, h, colors) {
    const { dot, star } = brush(g);
    for (let i = 0; i < n; i++) {
      const x = rng(-25, 1025),
        b = rng(y, h),
        size = 0.5 + rng() ** 4 * 2;
      const col = colors[Math.floor(rng() * colors.length)];
      if (rng() < 0.014) star(x, b, rng(6, 13), col);
      else dot(x, b, size, col + (rng() < 0.4 ? "66" : "cc"));
    }
  }
  function planet(g, p, rng, x, y, r) {
    const { linear, line, halo, dot, ring } = brush(g);
    g.save();
    g.translate(x, y);
    g.rotate(-0.24);
    halo(0, 0, 2.6 * r, p[3] + "75");
    ring(0, 0, r + 13, p[3] + "ad", 1);
    ring(0, 0, r + 24, p[3] + "84", 1.2);
    dot(0, 0, r, linear(-60, -r, 40, r, p[11], p[3], p[2]));
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, tau);
    g.clip();
    for (let i = 0; i < 85; i++) {
      const b = rng(-r, r);
      line(-r, b, r, b, p[i % 2 ? 11 : 9] + "32", rng(0.4, 5));
    }
    for (let i = 0; i < 85; i++) dot(rng(-r, r), rng(-r, r), rng(1, r / 10), p[9] + "29");
    g.restore();
    for (let i = 0; i < 20; i++) {
      const d = 1.5 * r + i * 2;
      g.beginPath();
      g.ellipse(0, 0, d, d * 0.115, 0, -0.8, Math.PI + 0.8);
      g.strokeStyle = i % 4 ? p[3] + "8c" : p[11] + "99";
      g.lineWidth = rng(0.5, 2);
      g.stroke();
    }
    dot(r * 1.83, 0, r * 0.065, p[11]);
    g.restore();
  }
  function mountains(g, p, rng, y, near) {
    const { path, linear } = brush(g);
    const span = near ? 110 : 75;
    for (let x = -160; x < 1180; x += rng(0.55, 1) * span) {
      const dist = Math.abs(x + span / 2 - 500) / 500;
      const peak = y - (near ? 130 : 55) * dist ** 2 - rng(4, near ? 75 : 32);
      const point = x + rng(0.22, 0.66) * span;
      const face = near ? linear(0, peak, 0, y, p[4], p[5], p[6]) : p[1];
      path(
        "M" +
          x +
          " " +
          y +
          " L" +
          (point - 16) +
          " " +
          (peak + 14) +
          " L" +
          point +
          " " +
          peak +
          " L" +
          (point + 24) +
          " " +
          (peak + 6) +
          " L" +
          (x + span * 1.45) +
          " " +
          y +
          "Z",
        face,
      );
      path(
        "M" +
          x +
          " " +
          y +
          " L" +
          (point - 16) +
          " " +
          (peak + 14) +
          " L" +
          point +
          " " +
          peak +
          " L" +
          (point + 6) +
          " " +
          (peak + 17) +
          " L" +
          (point - 4) +
          " " +
          y +
          "Z",
        near ? p[7] + "bb" : p[0] + "72",
      );
      path(
        "M" +
          (point - 16) +
          " " +
          (peak + 14) +
          " L" +
          point +
          " " +
          peak +
          " L" +
          (point + 24) +
          " " +
          (peak + 6) +
          " L" +
          (point + 3) +
          " " +
          (peak + 5) +
          "Z",
        p[11],
      );
    }
  }
  function sky(g, p, rng, y, finale = false) {
    const { linear, halo, dot } = brush(g);
    g.fillStyle = linear(0, 0, 0, y, p[0], p[1], p[2], p[3]);
    g.fillRect(0, 0, 1000, y);
    flecks(g, rng, 420, 0, y, [p[3], p[11], p[4]]);
    planet(g, p, rng, finale ? 497 : 537, y * 0.61, y * 0.305);
    for (let i = 0; i < 80; i++) {
      const x = rng(-50, 1050),
        b = rng(0.6 * y, y);
      dot(x, b, rng(14, 150), p[3] + "30", rng(0.007, 0.035));
    }
    mountains(g, p, rng, y, false);
    mountains(g, p, rng, y, true);
    halo(530, y, 400, p[3] + "d9", 0.15);
  }
  function water(g, p, rng, y, deep) {
    const { linear, line, dot, halo, path } = brush(g);
    g.save();
    g.beginPath();
    g.rect(0, y, 1000, 1100);
    g.clip();
    g.fillStyle = linear(
      0,
      y,
      0,
      1080,
      ...(deep ? [p[5], p[6], p[7], p[8]] : [p[4], p[5], p[6], p[7], p[8]]),
    );
    g.fillRect(0, y, 1000, 1080);
    halo(510, y, 620, p[4] + "cc", 0.8);
    for (let i = 0; i < 68; i++) {
      const x = rng(-100, 1100),
        end = x + (x - 560) * 1.05 - 200;
      const shade = linear(x, y, end, 920, p[11] + (i % 4 ? "1b" : "45"), p[11] + "00");
      path("M" + x + " " + y + " h" + rng(3, 45) + " L" + (end + 80) + " 920 H" + end + "Z", shade);
    }
    halo(495, y + 5, 205, p[11] + "f5", 0.62);
    for (let i = 0; i < 950; i++) {
      const x = rng(-100, 1100),
        b = y + rng() ** 2 * 100;
      const opacity = (1 - (b - y) / 100) * rng(0.3, 0.9);
      g.globalAlpha = opacity;
      line(x, b, x + rng(3, 98), b + rng(-3, 3), p[rng() < 0.58 ? 11 : 6], rng(0.5, 4));
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 300; i++) dot(rng(0, 1000), y + rng() ** 4 * 38, rng(1, 5), p[11] + "b0", 0.55);
    // Trench walls overlap at different depths.
    for (const side of [0, 1]) {
      g.save();
      if (side) {
        g.translate(1000, 0);
        g.scale(-1, 1);
      }
      for (let i = 0; i < 3; i++) {
        const x = 420 - i * 105;
        let d = "M-50 1100 L-50 " + (y + rng(40, 160) + i * 183);
        for (let j = 1; j <= 12; j++) {
          d +=
            " L" +
            (x * (j / 12) ** 1.3 + rng(-40, 12)) +
            " " +
            (y + (1100 - y) * (0.2 + j * 0.06) + i * 48 + rng(-30, 40));
        }
        path(d + " V1100 Z", p[6 + i] + "87", p[4] + "36", 2);
      }
      g.restore();
    }
    flecks(g, rng, 1350, y, 1080, [p[4], p[11], p[3]]);
    g.restore();
  }
  return {
    palette: (t) => palettes[t] || palettes.Tide,
    canvas,
    grain,
    random,
    brush,
    tau,
    flecks,
    sky,
    water,
  };
})();
