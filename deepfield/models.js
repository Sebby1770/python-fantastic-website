/* A seeded relief globe. Generate crater rims in a wrapping cylindrical
   heightfield once, then light its normals from the upper left. */
function lunarGlobe(seed) {
  const W = 768,
    H = W / 2,
    D = 368;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const relief = Float32Array.from({ length: W * H }, () => rand() * 0.3);
  const wrap = (x, y) => Math.max(0, Math.min(H - 1, y)) * W + ((x + W) % W);
  for (let i = 0; i < 2600; i++) {
    const x = Math.floor(rand() * W),
      y = Math.floor(rand() * H);
    const r = 1.5 + rand() ** 9 * (i < 120 ? 53 : 17);
    const m = Math.ceil(r * 1.28);
    for (let j = -m; j <= m; j++) {
      if (y + j < 0 || y + j >= H) continue;
      for (let k = -m; k <= m; k++) {
        const d = Math.hypot(j, k) / r;
        if (d > 1.28) continue;
        relief[wrap(x + k, y + j)] +=
          (0.48 * Math.exp(-115 * (d - 0.95) ** 2) - 0.62 * Math.max(0, 1 - d * d)) * Math.sqrt(r);
      }
    }
  }
  const values = new Float32Array(W * H);
  for (let i = 0; i < values.length; i++) {
    const x = i % W,
      y = Math.floor(i / W);
    const mare = Math.sin(x * 0.049 + Math.sin(y * 0.04)) + Math.sin(y * 0.061 + Math.sin(x * 0.09));
    const slope =
      relief[wrap(x + 1, y)] -
      relief[wrap(x - 1, y)] +
      0.63 * (relief[wrap(x, y + 1)] - relief[wrap(x, y - 1)]);
    values[i] = Math.min(1.4, Math.max(0.12, 0.81 + slope * 0.33 + 0.037 * relief[i] + mare * 0.11));
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = D;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(D, D),
    pix = img.data;
  const u = new Uint16Array(D * D),
    row = new Uint32Array(D * D),
    sun = new Float32Array(D * D);
  for (let n = 0; n < u.length; n++) {
    const x = (((n % D) + 0.5) * 2) / D - 1,
      y = ((Math.floor(n / D) + 0.5) * 2) / D - 1;
    const z = 1 - x * x - y * y;
    if (z < 0) continue;
    const depth = Math.sqrt(z);
    u[n] = Math.floor(W * (0.5 + Math.atan2(x, depth) / (2 * Math.PI)));
    row[n] = Math.floor((H - 1) * (0.5 + Math.asin(y) / Math.PI)) * W;
    sun[n] = 0.085 + 1.14 * Math.max(0, -0.74 * x - 0.45 * y + 0.45 * depth) ** 0.63;
    pix[n * 4 + 3] = 255 * Math.min(1, z * D * 0.25);
  }
  return (angle) => {
    const offset = Math.floor((angle / (2 * Math.PI)) * W) % W;
    for (let n = 0; n < u.length; n++) {
      if (!sun[n]) continue;
      const L = values[row[n] + ((u[n] + W - offset) % W)] * sun[n];
      pix[4 * n] = 246 * L + 3;
      pix[4 * n + 1] = 244 * L + 6;
      pix[4 * n + 2] = 249 * L + 14;
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  };
}

/* Parametric scale model. Positions are the normalized coordinates from the
   mission map, with the camera facing north at zero rotation. The projected
   roofs serve as the picking targets for visitors. */
function settlementModel(c, base, cx, cy, size, yaw, tilt, selected, color) {
  const cs = Math.cos(yaw),
    sn = Math.sin(yaw),
    up = Math.sin(tilt),
    rise = Math.cos(tilt);
  const transform = (x, z, y = 0) => {
    const right = x * cs - z * sn,
      depth = x * sn + z * cs;
    const k = 1 / (1 - (depth * rise + y * up) * 0.13);
    return [cx + size * k * right, cy + size * k * (depth * up - y * rise), depth];
  };
  const path = (pts, fill, stroke, width = 0.003) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = Math.max(0.6, size * width);
      c.strokeStyle = stroke;
      c.stroke();
    }
  };
  const dot = ([x, y], r, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r * size, 0, Math.PI * 2);
    c.fill();
  };
  const ring = (x, z, y, r, n = 40) =>
    Array.from({ length: n }, (_, i) =>
      transform(x + Math.cos((i * 2 * Math.PI) / n) * r, z + Math.sin((i * 2 * Math.PI) / n) * r, y),
    );
  const basePlate = ring(0, 0, 0, 0.79, 64);
  path(ring(0, 0, -0.04, 0.79, 64), "#101525", color, 0.004);
  path(basePlate, "#1e3048", color, 0.002);
  c.save();
  c.clip();
  for (let i = -8; i <= 8; i++) {
    path([transform(i / 10, -1), transform(i / 10, 1)], null, "#a9d0f945", 0.002);
    path([transform(-1, i / 10), transform(1, i / 10)], null, "#a9d0f945", 0.002);
  }
  c.restore();
  const modules = base.modules.map((m, i) => {
    const x = m.x - 0.5,
      z = m.y - 0.5;
    return { ...m, i, x, z, depth: transform(x, z)[2] };
  });
  const hub = modules.find((m) => m.type === "hub") || modules[0];
  for (const m of modules) {
    const points = [transform(hub.x, hub.z), transform(m.x, m.z)];
    path(points, null, "#101722", 0.025);
    path(points, null, "#9dddfd", 0.006);
    path(ring(m.x + 0.024, m.z + 0.024, 0, 0.109, 10), "#06091a99");
  }
  const targets = [];
  modules
    .sort((a, b) => a.depth - b.depth)
    .forEach(({ x, z, i, type }) => {
      const steel = ["#354761", "#647287", "#dae3e7"];
      const gold = ["#80442d", "#c37635", "#ffc969"];
      function walls(bottom, top, paint) {
        for (let j = 0; j < bottom.length; j++) {
          const k = (j + 1) % bottom.length;
          if (bottom[k][0] > bottom[j][0]) continue;
          path(
            [bottom[j], bottom[k], top[k], top[j]],
            paint[bottom[j][1] > bottom[k][1] ? 1 : 0],
            "#06091663",
            0.0018,
          );
        }
        path(top, paint[2], "#dff6ff80", 0.0015);
      }
      function tower(y, r, h, n, paint = steel) {
        walls(ring(x, z, y, r, n), ring(x, z, y + h, r, n), paint);
      }
      function box(y, w, d, h, paint = steel, ox = 0, oz = 0) {
        const edge = (level) =>
          [
            [-w, -d],
            [w, -d],
            [w, d],
            [-w, d],
          ].map(([a, b]) => transform(x + ox + a, z + oz + b, level));
        walls(edge(y), edge(y + h), paint);
      }
      const active = i === selected;
      const glow = active ? "#fff5a1" : color;
      tower(0.002, 0.093, 0.022, 8, active ? gold : steel);
      let height = 0.15;
      if (type === "hub" || type === "habitat") {
        const r = type === "hub" ? 0.106 : 0.078;
        tower(0.024, r, 0.057, 10);
        tower(0.081, r * 1.02, 0.025, 10, ["#14445b", "#68cdd8", "#2c5188"]);
        tower(0.106, r, 0.018, 10);
        tower(0.124, r * 0.64, 0.02, 10, gold);
        tower(0.144, r * 0.29, 0.006, 10);
      } else if (type === "solar") {
        height = 0.089;
        tower(0.024, 0.019, 0.045, 6);
        box(0.069, 0.101, 0.07, 0.012);
        for (let a = -2; a <= 2; a++)
          for (let b = -1; b <= 1; b++)
            box(0.081, 0.017, 0.02, 0.003, ["#193047", "#153573", "#436ad2"], a * 0.039, b * 0.045);
      } else if (type === "greenhouse") {
        tower(0.024, 0.09, 0.022, 10);
        for (let j = 0; j < 6; j++) {
          const band = (n) =>
            ring(
              x,
              z,
              0.046 + Math.sin((n * Math.PI) / 12) * 0.091,
              Math.cos((n * Math.PI) / 12) * 0.089,
              12,
            );
          walls(band(j), band(j + 1), ["#247467", "#83dbc1", "#c2ffe5"]);
        }
      } else if (type === "relay" || type === "drill") {
        height = 0.29;
        tower(0.024, 0.068, 0.056, 8, gold);
        tower(0.08, 0.012, 0.195, 6);
        for (let j = 0; j < 4; j++) {
          path(
            [
              transform(x + 0.061 * Math.cos(j * 1.57), z + 0.061 * Math.sin(j * 1.57), 0.07),
              transform(x, z, 0.226),
            ],
            null,
            "#dae2ec",
            0.009,
          );
        }
        if (type === "relay") {
          walls(ring(x, z, 0.19, 0.023, 12), ring(x, z, 0.244, 0.084, 12), steel);
          path(ring(x, z, 0.245, 0.065, 12), "#648199");
        } else tower(0.23, 0.041, 0.034, 6, gold);
        dot(transform(x, z, 0.29), 0.012, "#ff7754");
      } else {
        for (let j = -1; j <= 1; j++) box(0.025, 0.026, 0.068, 0.091, gold, j * 0.059);
        box(0.116, 0.076, 0.019, 0.016);
      }
      const roof = transform(x, z, height);
      targets.push({ index: i, x: roof[0], y: roof[1], r: size * 0.105 });
      if (active) {
        path([roof, [roof[0], roof[1] - size * 0.12]], null, glow, 0.006);
        dot([roof[0], roof[1] - size * 0.12], 0.018, glow);
      }
    });
  return targets;
}
