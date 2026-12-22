// Standalone demonstration. No sample values are substituted into hub records.
function exampleMission() {
  let seed = 43118;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const canvas = document.createElement("canvas");
  const w = canvas.width = 1024, h = canvas.height = 640;
  const ctx = canvas.getContext("2d");
  const image = () => canvas.toDataURL("image/jpeg", .89);
  function plate(heading, label) {
    ctx.fillStyle = "#0d1420";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#edf0e7";
    ctx.font = "bold 35px Arial";
    ctx.fillText(heading, 52, 70);
    ctx.font = "19px monospace";
    ctx.fillStyle = "#a4b4c6";
    ctx.fillText(label, 52, 112);
    ctx.strokeStyle = "#ffffff20";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 54; x < w; x += 114) { ctx.moveTo(x, 160); ctx.lineTo(x, 560); }
    for (let y = 160; y <= 560; y += 50) { ctx.moveTo(54, y); ctx.lineTo(966, y); }
    ctx.stroke();
  }

  plate("Transit profile", "LYRA 47 b    /    SYNTHETIC PHOTOMETRY");
  const profile = t => 228 + Math.min(1, Math.max(0, (1.92 - Math.abs(t)) / .44)) * 245;
  ctx.fillStyle = "#8fd4eac9";
  for (let n = 0; n < 1200; n++) {
    const t = 10 * random() - 5;
    ctx.fillRect(510 + 91.2 * t, profile(t) + (random() + random() - 1) * 63, 4, 4);
  }
  ctx.beginPath();
  for (let i = 0; i <= 912; i++) ctx.lineTo(54 + i, profile(i / 91.2 - 5));
  ctx.strokeStyle = "#ffae68";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#d5ddec";
  ctx.fillText("−5 h                              MID-TRANSIT                              +5 h", 52, 600);
  const transit = image();

  const bits = Array.from("AE-714", char => char.charCodeAt(0).toString(2).padStart(8, "0")).join("");
  plate("Carrier lock", "142.303 MHz    /    SYNTHETIC BINARY FSK");
  for (let y = 0; y < 175; y++) {
    for (let x = 0; x < 456; x++) {
      const peak = bits[Math.floor(x / 456 * bits.length)] === "1" ? 42 : 126;
      const strength = Math.exp(-Math.abs(y - peak) / 5);
      const light = random() ** 5 * 55;
      ctx.fillStyle = `rgb(${11 + light + strength * 250},${24 + light + strength * 156},${43 + light + strength * 55})`;
      ctx.fillRect(54 + x * 2, 165 + y * 2, 2, 2);
    }
  }
  ctx.fillStyle = "#d5ddec";
  ctx.fillText("0.00 s                              AE-714                               3.84 s", 50, 593);
  const spectrum = image();

  const sky = ctx.createLinearGradient(0, 0, 0, 328);
  sky.addColorStop(0, "#141329"); sky.addColorStop(.6, "#6f4d78"); sky.addColorStop(1, "#ffc889");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 290; i++) {
    ctx.fillStyle = "rgba(255,240,214," + random() * .7 + ")";
    ctx.fillRect(random() * w, random() * 198, 1.7, 1.7);
  }
  ctx.fillStyle = "#ffedc9"; ctx.beginPath(); ctx.arc(723, 196, 54, 0, 2 * Math.PI); ctx.fill();
  const noise = Float32Array.from({ length: 8192 }, random);
  function terrain(x) {
    let amp = 1, sum = 0;
    for (let i = 0; i < 9; i++) {
      const t = Math.floor(x), f = x - t;
      sum += (noise[t & 8191] * (1 - f) + noise[(t + 1) & 8191] * f - .5) * amp;
      x *= 2.1;
      amp *= .54;
    }
    return sum;
  }
  for (let layer = 0; layer < 6; layer++) {
    for (let x = 0; x < w; x++) {
      const a = (x + layer * 2624) / 170;
      const y = 266 + layer * 69 + terrain(a) * (110 + layer * 18);
      const slope = (terrain(a + .07) - terrain(a)) * 290;
      const intensity = Math.max(-16, Math.min(92, slope - layer * 21 + 67));
      const gradient = ctx.createLinearGradient(0, y, 0, y + 133);
      gradient.addColorStop(0, `rgb(${36 + intensity * 2},${29 + intensity * 1.1},${53 + intensity})`);
      gradient.addColorStop(1, "#19152d");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, 1, h - y);
    }
  }
  const terrainImage = image();

  const rate = 16000, count = bits.length * 1280;
  const wav = new Uint8Array(44 + count * 2);
  const view = new DataView(wav.buffer);
  function write(offset, text) { wav.set(new TextEncoder().encode(text), offset); }
  write(0, "RIFF"); view.setUint32(4, wav.length - 8, true); write(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, count * 2, true);
  for (let i = 0; i < count; i++) {
    const local = i % 1280;
    const frequency = bits[Math.floor(i / 1280)] === "1" ? 660 : 440;
    const sample = Math.sin(2 * Math.PI * frequency * i / rate) * Math.min(1, local / 120, (1280 - local) / 120);
    view.setInt16(44 + i * 2, 5500 * sample, true);
  }
  let bytes = "";
  for (let i = 0; i < wav.length; i += 16384) bytes += String.fromCharCode(...wav.subarray(i, i + 16384));

  return {
    name: "Lyra 47", seed: 43118,
    discover: { name: "Lyra 47 b", period: 3.2, depth: .01315, duration: 3.84, holdout: .01289, repeats: 9, image: transit,
      moon: { name: "Coryne", period: 1.82, phase: .41, radius: .275, confidence: .964, window: 5.75 },
      spectrum: { gases: ["H2O", "CO2", "CH4"], target: "H2O", exposure: 5, confidence: .927 } },
    listen: { frequency: 142.303, code: "AE-714", message: "AE-714", image: spectrum,
      flight: { destination: "Coryne", time: 86.4, fuel: 38.1, beacons: 3, assisted: false,
        track: Array.from({length:151},(_,i)=>{
          const t=i/150,offset=Math.sin(Math.PI*t);
          return [offset*131*Math.sin(12*t),offset*85*Math.cos(9.5*t),t*3000];
        }) },
      contact: { notes: [1, 4, 3, 6, 5], reply: "echo", answer: "The mountains remember your first transmission." }, audio: "data:audio/wav;base64," + btoa(bytes) },
    land: {
      title: "Amethyst Reach", elevation: 831, image: terrainImage,
      outpost: { name: "Daybreak Station", crew: 18, power: 42.8, days: 28, stable: true,
        modules: [
          ["hub",.5,.5], ["relay",.6,.21], ["greenhouse",.25,.29], ["greenhouse",.24,.48],
          ["solar",.38,.83], ["solar",.58,.83], ["battery",.68,.64], ["drill",.87,.47],
          ["habitat",.43,.28], ["habitat",.71,.41], ["habitat",.22,.68],
        ].map(([type,x,y]) => ({type,x,y})) },
      samples: [
        { name: "Violet basalt", x: .21, y: .57, detail: "A ribbon of pale crystals crosses the fractured rock." },
        { name: "Sunlit shale", x: .63, y: .66, detail: "Thin layers of sediment follow the western slope." },
        { name: "Glass beads", x: .86, y: .76, detail: "Small spheres scatter light across the valley floor." },
      ],
      sites: [{ name: "Sunfall Ridge", x: .7, y: .49 }, { name: "The saddle", x: .35, y: .64 }, { name: "Aster landing", x: .53, y: .82 }],
    },
  };
}
