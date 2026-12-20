/* Orthographic software renderer. Cache a seamless terrain map and the inverse
   sphere projection separately so dragging changes longitude, not the lighting. */
function createWorldRenderer(canvas, width = 1024) {
  const ctx = canvas.getContext("2d");
  const tau = 2 * Math.PI;
  const modes = ["rings", "ocean", "ember", "frost"];
  const palettes = [
    ["#3e2531", "#863b34", "#cf623a", "#f19558", "#f6c698", "#ffe6c7", "#ffeeda"],
    ["#0b1736", "#112c56", "#0b4e81", "#0e7fa1", "#45b6bb", "#bee4dc", "#f6f0e1"],
    ["#26182b", "#493041", "#764344", "#af4b2c", "#e76228", "#ffad45", "#fff4b2"],
    ["#223a73", "#3a6b96", "#618dbe", "#85b5de", "#a7d6e8", "#d4e9f6", "#fbf8ff"],
  ];
  const height = width / 2;
  const clamp = value => Math.max(0, Math.min(1, value));
  const maps = new Map();
  const globe = document.createElement("canvas");
  const surface = globe.getContext("2d");
  let diameter, frame, texel, intensity, edge;
  function mapFor(mode) {
    if (maps.has(mode)) return maps.get(mode);
    const style = modes.indexOf(mode);
    const stops = palettes[style].map(hex => hex.slice(1).match(/../g).map(n => parseInt(n, 16)));
    const colors = new Uint8ClampedArray(256 * 3);
    const heightMap = new Uint8ClampedArray(width * height);
    let seed = 141 + style * 727;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const grid = Float32Array.from({ length: 256 * 256 }, random);
    function noise(x, y, period) {
      x *= period;
      y *= period / 2;
      const ix = Math.floor(x), iy = Math.floor(y);
      let fx = x - ix, fy = y - iy;
      fx *= fx * (3 - 2 * fx);
      fy *= fy * (3 - 2 * fy);
      const left = ix & (period - 1) & 255, right = (ix + 1) & (period - 1) & 255;
      const lower = (iy & 255) << 8, upper = ((iy + 1) & 255) << 8;
      return (grid[lower + left] * (1 - fx) + grid[lower + right] * fx) * (1 - fy) +
        (grid[upper + left] * (1 - fx) + grid[upper + right] * fx) * fy;
    }
    function terrain(x, y) {
      return noise(x, y, 8) * .43 + noise(x, y, 16) * .25 + noise(x, y, 32) * .14 +
        noise(x, y, 64) * .09 + noise(x, y, 128) * .055 + noise(x, y, 256) * .035;
    }
    for (let i = 0; i < 256; i++) {
      const k = i / 255 * (stops.length - 1);
      const a = Math.min(stops.length - 2, Math.floor(k));
      for (let c = 0; c < 3; c++) colors[i * 3 + c] = stops[a][c] * (1 - k + a) + stops[a + 1][c] * (k - a);
    }
    for (let y = 0; y < height; y++) {
      const v = y / height;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const a = terrain(u, v);
        const b = terrain(u + a * .083, v + a * .16);
        const d = terrain(u + .085 * b, v + .13 * b);
        let color;
        if (style === 0) {
          const t = v + .034 * (b - .5) + .012 * Math.sin(2 * tau * u + 7 * v);
          const band = Math.sin(t * 62) * .13 + Math.sin(t * 249) * .061 + Math.sin(t * 670) * .05;
          color = .55 + (d - .5) * .85 + band + .095 * Math.sin(t * 33);
        } else if (style === 1) {
          const cloud = clamp((b - .55) * 5);
          color = .31 + (a - .5) * .52 + .24 * clamp((d - .52) * 20) + cloud * .49 + Math.abs(v - .5) ** 4 * 7;
        } else if (style === 2) {
          color = .16 + (a - .45) * .82 + .83 * Math.exp(-Math.abs(d - .495) * 68) + .12 * b;
        } else {
          color = .65 + (a - .5) * .72 + .19 * Math.sin(32 * b + 4 * d) - .55 * Math.exp(-Math.abs(d - .49) * 72);
        }
        heightMap[y * width + x] = (color + (random() - .5) * .075) * 255;
      }
    }
    const map = { colors, heightMap, glow: stops[4] };
    maps.set(mode, map);
    return map;
  }

  function project(size) {
    diameter = globe.width = globe.height = size;
    canvas.width = canvas.height = size * 2;
    frame = surface.createImageData(size, size);
    texel = new Uint32Array(size * size);
    intensity = new Float32Array(size * size);
    edge = new Float32Array(size * size);
    for (let j = 0; j < size; j++) {
      const y = 2 * (j + .5) / size - 1;
      const row = Math.floor((.5 + Math.asin(y) / Math.PI) * (height - 1)) * width;
      for (let i = 0; i < size; i++) {
        const x = 2 * (i + .5) / size - 1;
        const distance = x * x + y * y;
        if (distance >= 1) continue;
        const z = Math.sqrt(1 - distance);
        const n = j * size + i;
        texel[n] = row + Math.floor((.5 + Math.atan2(x, z) / tau) * width);
        const sun = -.75 * x - .49 * y + .365 * z;
        const rim = (1 - z) ** 3.2;
        intensity[n] = .036 + 1.1 * clamp(sun + .05) ** .74;
        edge[n] = rim * (.095 + 1.25 * clamp(sun + .13));
        frame.data[4 * n + 3] = 255 * clamp((1 - distance) * size / 4);
      }
    }
  }

  function rings(front) {
    ctx.save();
    const gradient = ctx.createLinearGradient(-1, 0, 1, .15);
    gradient.addColorStop(0, "#c66c41");
    gradient.addColorStop(.24, "#ffdfbb");
    gradient.addColorStop(.52, "#fcbd7d");
    gradient.addColorStop(.72, "#b06b50");
    gradient.addColorStop(1, "#774335");
    ctx.strokeStyle = gradient;
    ctx.lineWidth = .0037;
    for (let i = 0; i < 213; i++) {
      if ((i > 143 && i < 156) || (i > 49 && i < 53) || (i > 193 && i < 199)) continue;
      const radius = 1.19 + i * .0033;
      ctx.globalAlpha = (.48 + .21 * Math.sin(i * 37) + .22 * Math.cos(i * .18)) * (i < 42 ? .38 : 1);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * .237, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
      ctx.stroke();
    }
    ctx.restore();
  }

  return (mode, angle, size) => {
    if (!modes.includes(mode)) return;
    if (diameter !== size || canvas.width !== 2 * size) project(size);
    const { colors, heightMap, glow } = mapFor(mode);
    const pixels = frame.data;
    const offset = Math.round(angle / tau * width);
    for (let n = 0; n < texel.length; n++) {
      const t = texel[n];
      if (!t) continue;
      const u = (t & ~(width - 1)) | ((t - offset) & (width - 1));
      const value = heightMap[u];
      const light = intensity[n] + (mode === "ember" ? .87 * clamp((value - 115) / 120) : 0);
      const k = value * 3;
      pixels[n * 4] = colors[k] * light + glow[0] * edge[n];
      pixels[n * 4 + 1] = colors[k + 1] * light + glow[1] * edge[n];
      pixels[n * 4 + 2] = colors[k + 2] * light + glow[2] * edge[n];
    }
    surface.putImageData(frame, 0, 0);
    ctx.clearRect(0, 0, size * 2, size * 2);
    ctx.save();
    ctx.translate(size, size);
    ctx.scale(size / 2, size / 2);
    ctx.rotate(-.335);
    const halo = ctx.createRadialGradient(0, 0, .97, 0, 0, 1.3);
    halo.addColorStop(0, `rgba(${glow},.38)`);
    halo.addColorStop(.15, `rgba(${glow},.115)`);
    halo.addColorStop(1, `rgba(${glow},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(-1.4, -1.4, 2.8, 2.8);
    if (mode === "rings") rings(false);
    ctx.drawImage(globe, -1, -1, 2, 2);
    if (mode === "rings") rings(true);
    ctx.restore();
  };
}
