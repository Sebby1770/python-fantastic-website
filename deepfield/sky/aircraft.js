// A miniature in metres, viewed from a camera orbiting the glider. Split
// the airfoils into panels so they still sort against the canopy and tail
// when the aircraft banks in front of the camera.
function glider(g, d, x, y, size, azimuth, elevation, bank = 0, trail = false) {
  const { path, line } = Scenery;
  const sin = Math.sin,
    cos = Math.cos,
    rad = Math.PI / 180;
  const pitch = d.trim * rad;
  const tip = d.span * 0.5,
    sweep = Math.tan(d.sweep * rad) * tip;
  const scale = size / Math.max(d.span, 12);
  function project([a, b, c]) {
    const u = a * cos(bank) - c * sin(bank),
      v = c * cos(bank) + a * sin(bank);
    const f = b * cos(pitch) - v * sin(pitch),
      h = v * cos(pitch) + b * sin(pitch);
    const right = u * cos(azimuth) + f * sin(azimuth);
    const near = f * cos(azimuth) - u * sin(azimuth);
    const up = h * cos(elevation) - near * sin(elevation);
    const z = near * cos(elevation) + h * sin(elevation);
    const k = (scale * 26) / (26 - z);
    return [right * k, -up * k, z];
  }
  const polygons = [];
  function panel(color, ...points) {
    const p = points.map(project);
    polygons.push({
      color,
      z: p.reduce((a, v) => a + v[2], 0) / p.length,
      points: p.flatMap((v) => v.slice(0, 2)),
    });
  }
  const light = "#fffde9",
    shadow = "#9cb6bb",
    ink = "#143449",
    vermilion = d.color;
  const body = [
    [-5.3, 0.065, 0.08, 0.23],
    [-4, 0.11, 0.12, 0.19],
    [-2, 0.14, 0.19, 0.1],
    [-1, 0.21, 0.29, 0.08],
    [0, 0.31, 0.35, 0],
    [0.54, 0.42, 0.42, 0],
    [1.23, 0.47, 0.51, 0.06],
    [1.87, 0.4, 0.47, 0.04],
    [2.4, 0.27, 0.32, -0.04],
    [2.78, 0.16, 0.18, -0.09],
    [2.92, 0.02, 0.02, -0.12],
  ];
  function ring(i, k) {
    const [b, w, h, c] = body[i],
      r = (k * Math.PI) / 5;
    return [sin(r) * w, b, c + cos(r) * h];
  }
  for (let i = 0; i < body.length - 1; i++)
    for (let k = 0; k < 10; k++) {
      let c = k >= 2 && k < 7 ? shadow : light;
      if (i >= 5 && i <= 7 && (k < 2 || k >= 8)) c = k === 0 ? "#38758b" : ink;
      if (i >= 9 || k === 2 || k === 7) c = vermilion;
      panel(c, ring(i, k), ring(i, k + 1), ring(i + 1, k + 1), ring(i + 1, k));
    }
  g.save();
  g.translate(x, y);
  for (const sign of [-1, 1]) {
    function wing(t, s) {
      const chord = d.chord * (1 - t * 0.64);
      return [sign * t * tip, 0.33 - t * sweep - s * chord, 0.22 + t * 0.26 + 0.26 * Math.max(0, 10 * t - 9)];
    }
    if (trail) {
      const [a, b] = project(wing(1, 1));
      const [u, v] = project([sign * tip, -14, 0.55]);
      line(g, "#fff8cfb8", 1.8, a, b, u, v);
      line(g, "#fff8cf55", 4, a, b + 6, u, v + 23);
    }
    for (let i = 0; i < 20; i++) {
      const t = i / 20,
        k = t + 0.05;
      const c = i >= 18 || i === 16 ? vermilion : light;
      panel(c, wing(t, 0), wing(k, 0), wing(k, 0.8), wing(t, 0.8));
      panel(c === light ? shadow : c, wing(t, 0.8), wing(t, 1), wing(k, 1), wing(k, 0.8));
    }
    panel(light, [0, -5.35, 1.47], [0, -4.61, 1.47], [sign * 1.72, -4.96, 1.47], [sign * 1.72, -5.38, 1.47]);
    panel(
      vermilion,
      [sign * 1.72, -5.38, 1.47],
      [sign * 1.72, -4.96, 1.47],
      [sign * 2, -5, 1.47],
      [sign * 2, -5.38, 1.47],
    );
  }
  panel(vermilion, [0, -5.26, 0.21], [0, -4, 0.21], [0, -4.72, 1.47], [0, -5.29, 1.47]);
  polygons.sort((a, b) => a.z - b.z);
  g.lineJoin = "round";
  for (const { color, points } of polygons) {
    path(g, color, ...points);
    // Close hairline rasterisation gaps between neighbouring faces.
    g.strokeStyle = color;
    g.lineWidth = Math.min(1.25, scale * 0.04);
    g.stroke();
  }
  g.restore();
}
