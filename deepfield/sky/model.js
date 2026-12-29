// Edits are small independent records. Only flight data used on screen or
// in the score is copied from the expedition into a standalone player.
const Sky = (() => {
  const places = [
    ["Port Sol", 0.5, 0.84],
    ["Bellspire", 0.32, 0.62],
    ["Windmill Cay", 0.16, 0.3],
    ["Highgarden", 0.5, 0.14],
    ["Glass Falls", 0.81, 0.31],
    ["Ember Rock", 0.7, 0.66],
  ];
  const gates = [750, 820, 960, 1060, 890, 740];
  const shots = ["Departure", "Airframe", "Flight path", "Postcard", "Air mail", "Homecoming"];
  const grades = ["Riviera", "Meridian", "Afterglow"];
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const num = (n, lo, hi, alt) => (Number.isFinite(n) ? clamp(n, lo, hi) : alt);
  const line = (s, n, alt = "") =>
    typeof s === "string"
      ? Array.from(s.replace(/[\x00-\x1f]+/g, " ").trim())
          .slice(0, n)
          .join("")
          .slice(0, n) || alt
      : alt;
  const list = (a) => (Array.isArray(a) ? a : []);
  const island = (i) => Number.isInteger(i) && i >= 0 && i < 6;
  const jpeg = (s) =>
    typeof s === "string" && s.length < 1500000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(s)
      ? s
      : "";
  const sample = {
    name: "Lyra 47",
    moon: "Vesper",
    seed: 371,
    source: { notes: [1, 3, 5, 4, 0] },
    design: { name: "Kestrel", span: 16, chord: 1.4, sweep: 12, trim: 2, color: "#f54420", glide: 38, speed: 114 },
    soar: {
      visited: [0, 1, 2, 3, 4, 5],
      time: 324,
      track: [
        [0.5, 0.84, 0.43],
        [0.43, 0.82, 0.52],
        [0.37, 0.75, 0.42],
        [0.32, 0.62, 0.49],
        [0.32, 0.5, 0.46],
        [0.28, 0.39, 0.32],
        [0.16, 0.3, 0.44],
        [0.19, 0.22, 0.63],
        [0.34, 0.16, 0.6],
        [0.5, 0.14, 0.52],
        [0.64, 0.16, 0.44],
        [0.74, 0.21, 0.4],
        [0.81, 0.31, 0.63],
        [0.85, 0.44, 0.6],
        [0.79, 0.57, 0.48],
        [0.7, 0.66, 0.37],
        [0.64, 0.75, 0.28],
        [0.5, 0.84, 0.18],
      ],
    },
    ports: {
      name: "Sunbird Line",
      routes: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 0],
        [1, 5],
      ],
      delivered: 86,
      days: 7,
      score: 94,
    },
  };
  function record(raw = {}) {
    const d = raw.design || {},
      s = raw.soar || {},
      p = raw.ports || {};
    const notes = list(raw.source?.notes);
    const visited = [...new Set(list(s.visited).filter(island))];
    const track = list(s.track)
      .filter((t) => Array.isArray(t) && t.length === 3 && t.every(Number.isFinite))
      .slice(0, 240)
      .map((t) => t.map((n) => clamp(n)));
    const routes = [];
    for (const pair of list(p.routes)) {
      if (
        Array.isArray(pair) &&
        pair.length === 2 &&
        pair.every(island) &&
        pair[0] !== pair[1] &&
        !routes.some((edge) => edge.every((i) => pair.includes(i)))
      )
        routes.push(pair.slice());
    }
    return {
      name: line(raw.name, 60, "Lyra 47"),
      moon: line(raw.moon, 60, "Vesper"),
      seed: num(raw.seed, 0, 4294967295, 0) >>> 0,
      notes: sample.source.notes.map((v, i) => Math.round(num(notes[i], 0, 7, v))),
      design: {
        name: line(d.name, 70, "Glider"),
        color: typeof d.color === "string" && /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : "#f54420",
        span: num(d.span, 9, 22, 16),
        chord: num(d.chord, 0.6, 2.5, 1),
        sweep: num(d.sweep, 0, 30, 0),
        trim: num(d.trim, -10, 10, 0),
        speed: num(d.speed, 30, 240, 100),
        glide: num(d.glide, 2, 100, 30),
        image: jpeg(d.image),
      },
      soar: { track, visited, time: num(s.time, 0, 1e7, 0), assisted: s.assisted === true, image: jpeg(s.image) },
      ports: {
        name: line(p.name, 70, "Air mail"),
        routes,
        image: jpeg(p.image),
        delivered: Math.floor(num(p.delivered, 0, 1e8, 0)),
        days: Math.floor(num(p.days, 0, 1e6, 0)),
        score: Math.round(num(p.score, 0, 100, 0)),
      },
    };
  }
  function edit(m, prior) {
    const p = prior || {},
      d = m.design,
      s = m.soar,
      a = m.ports;
    const captions = [
      "A voyage through the floating isles",
      d.name,
      s.assisted ? "On the guiding wind" : "On the rising air",
      places[s.visited.at(-1) ?? 0][0],
      a.name,
      "Until the next crossing",
    ];
    const order = list(p.order);
    return {
      title: line(p.title, 120, "Above " + m.moon),
      author: line(p.author, 80, m.name),
      grade: grades.includes(p.grade) ? p.grade : grades[0],
      camera: p.camera === "Map" || s.track.length < 2 ? "Map" : "Chase",
      music: ["Orchestra", "Music box", "Silent"].includes(p.music) ? p.music : "Orchestra",
      transition: ["Dissolve", "Flash", "Cut"].includes(p.transition) ? p.transition : "Dissolve",
      order:
        order.length === 6 && order.every(island) && order[0] === 0 && order[5] === 5 && new Set(order).size === 6
          ? order.slice()
          : [0, 1, 2, 3, 4, 5],
      shots: captions.map((cap, i) => {
        const shot = p.shots?.[i];
        const landmark = island(shot?.landmark) ? shot.landmark : i === 3 ? (s.visited.at(-1) ?? 0) : 0;
        return {
          caption: line(shot?.caption, 90, i === 3 ? places[landmark][0] : cap),
          ...(i === 0 || i === 3 ? { landmark } : {}),
          seconds: Math.round(num(shot?.seconds, 2, 10, [5, 4, 8, 4, 5, 4][i])),
          zoom: i === 2 || i === 4 ? 100 : Math.round(num(shot?.zoom, 100, 140, 100)),
          plate:
            i === 0 || i === 5
              ? "Illustration"
              : ["Illustration", "Flight", "Hangar", "Network"].includes(shot?.plate)
                ? shot.plate
                : i === 3 && s.image
                  ? "Flight"
                  : "Illustration",
        };
      }),
    };
  }
  // Avoid including source photos the director left on the cutting-room floor.
  function release(m, film) {
    const plates = new Set(film.shots.map((shot) => shot.plate));
    const data = { ...m };
    for (const [key, name] of [
      ["design", "Hangar"],
      ["soar", "Flight"],
      ["ports", "Network"],
    ]) {
      if (!plates.has(name)) data[key] = { ...m[key], image: "" };
    }
    return { data, film };
  }
  function sequence(film) {
    let total = 0;
    const cuts = film.order.map((id, index) => {
      const cut = { id, index, start: total, ...film.shots[id] };
      total += cut.seconds;
      return cut;
    });
    return { total, cuts };
  }
  function at(seq, time) {
    const t = clamp(time, 0, seq.total);
    const index = seq.cuts.findLastIndex((shot) => shot.start <= t);
    const cut = seq.cuts[index];
    return { ...cut, index, phase: (t - cut.start) / cut.seconds };
  }
  function sampleAt(path, t) {
    if (!path.length) return null;
    const k = clamp(t) * (path.length - 1),
      i = Math.floor(k),
      j = Math.min(i + 1, path.length - 1);
    return path[i].map((n, d) => n + (path[j][d] - n) * (k - i));
  }
  // The camera looks through a short window of recorded flight. Keep the
  // exact position, smooth only the viewing direction, and let the chase
  // plane bank with the signed change in heading.
  function chase(track, t) {
    const point = sampleAt(track, t);
    if (!point) return null;
    function heading(p) {
      const a = sampleAt(track, p - 0.045),
        b = sampleAt(track, p + 0.045);
      const dx = b[0] - a[0],
        dy = b[1] - a[1];
      return Math.hypot(dx, dy) > 1e-7 ? Math.atan2(dy, dx) : -Math.PI / 2;
    }
    const angle = heading(t);
    const turn = heading(t + 0.035) - heading(t - 0.035);
    return { point, dx: Math.cos(angle), dy: Math.sin(angle), bank: clamp(Math.sin(turn) * 0.67, -0.56, 0.56) };
  }
  function rng(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  const json = (value) =>
    JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026");
  return {
    places,
    gates,
    shots,
    grades,
    clamp,
    sample,
    record,
    edit,
    release,
    sequence,
    at,
    sampleAt,
    chase,
    rng,
    json,
  };
})();
