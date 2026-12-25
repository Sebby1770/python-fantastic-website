// Keep this record independent from the editor, outer flight log and other stages.
// Only printable text, finite measurements and embedded raster images can travel.
const Sea = (() => {
  const pageNames = ["Cover", "Signal", "Descent", "Creatures", "Reef", "Coda"];
  const notes = [220, 247, 262, 294, 330, 392, 440, 494];
  const names = ["Crown jelly", "Lanternfish", "Glass squid", "Tide nautilus", "Leaf dragon", "Choir ray"];
  const themes = ["Tide", "Dusk", "Lagoon"];
  const sample = {
    name: "Lyra 47",
    seed: 98531,
    moon: "Vesper",
    echo: { x: 0.63, y: 0.38, depth: 715, frequency: 329.8, confidence: 0.962, notes: [0, 4, 5, 2, 7] },
    dive: {
      time: 167,
      song: true,
      finds: names.map((name, id) => ({
        id,
        name,
        depth: [125, 298, 457, 648, 687, 715][id],
      })),
      route: [
        [0.15, 0.01],
        [0.1, 0.12],
        [0.2, 0.19],
        [0.31, 0.28],
        [0.34, 0.27],
        [0.37, 0.35],
        [0.47, 0.42],
        [0.5, 0.35],
        [0.63, 0.38],
      ],
    },
    reef: { name: "Lantern Garden", cycles: 8, visitors: 24, diversity: 94, corals: 37 },
  };
  const value = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a);
  const text = (v, max, fallback = "") => (typeof v === "string" ? v.normalize().slice(0, max) : fallback);
  const number = (v, max = 1) => Math.round(value(v, 0, max));
  function photo(s) {
    return typeof s === "string" &&
      s.length <= 850000 &&
      /^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/]+={0,2}$/.test(s)
      ? s
      : "";
  }
  function record(r) {
    const e = r?.echo || {},
      d = r?.dive || {},
      g = r?.reef || {};
    const points = Array.isArray(d.route) ? d.route : [];
    const entries = Array.isArray(d.finds) ? d.finds : [];
    const used = new Set(),
      finds = [];
    for (const f of entries.slice(0, 6)) {
      if (!Number.isInteger(f?.id) || !names[f.id] || used.has(f.id)) continue;
      used.add(f.id);
      finds.push({
        id: f.id,
        name: text(f.name, 52, names[f.id]),
        depth: number(f.depth, 100000),
        sprite: photo(f.sprite),
      });
    }
    return {
      name: text(r?.name, 48, "Lyra 47"),
      moon: text(r?.moon, 64, "Vesper"),
      seed: number(r?.seed, 4294967295),
      echo: {
        x: value(e.x, 0, 1),
        y: value(e.y, 0, 1),
        depth: number(e.depth, 100000),
        frequency: value(e.frequency, 0, 10000),
        confidence: value(e.confidence, 0, 1),
        notes: Array.from({ length: 5 }, (_, i) => number(e.notes?.[i], 7)),
        image: photo(e.image),
      },
      dive: {
        time: value(d.time, 0, 1e7),
        song: d.song === true,
        finds,
        route: points
          .slice(0, 160)
          .filter((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
          .map((p) => p.map((v) => value(v, 0, 1))),
        image: photo(d.image),
      },
      reef: {
        name: text(g.name, 64, "The reef"),
        cycles: number(g.cycles, 1e7),
        visitors: number(g.visitors, 1e7),
        corals: number(g.corals, 1e7),
        diversity: number(g.diversity, 100),
        image: photo(g.image),
      },
    };
  }
  function words(m) {
    const { moon, name, echo: e, dive: d, reef: r } = m;
    const plural = d.finds.length !== 1;
    const first = d.finds[0];
    return [
      [
        "The Singing Sea",
        "Beneath the ice of " +
          moon +
          ", a small light blinked in the dark. Then a second. Then the ocean began to sing.",
      ],
      [
        "Five notes",
        "It was hardly a sound. We heard it in the hull first, a tremor of glass and brass. Below us, " +
          e.depth +
          " metres down, someone was calling.",
      ],
      [
        "Past the blue",
        "We slipped through the last handspan of daylight. Our little boat threaded the dark like a needle pulling a line of gold.",
      ],
      [
        "A moving sky",
        first
          ? "At " +
            first.depth +
            " metres, we met the " +
            first.name.toLowerCase() +
            ". " +
            (plural
              ? "Every creature we saw after that seemed to carry a different piece of the sky."
              : "It drifted up to our window, carrying a sky full of stars.")
          : "We waited in the blue, watching for a glimmer.",
      ],
      [
        "A place to stay",
        "We called it " +
          r.name +
          ". Frond by frond, a garden took root in the light of our lamps. " +
          (r.visitors
            ? "By the time we left, it had visitors of its own."
            : "We left a lamp on for the first visitor."),
      ],
      [
        "The answer",
        d.song
          ? "The sea sang again. This time, we knew the tune. As we climbed back to " +
            name +
            ", the five notes followed us all the way to the stars."
          : "The ice closed over us. On the long voyage back to " +
            name +
            ", we kept the receiver open. Some songs take a little longer to answer.",
      ],
    ];
  }
  function edit(m, draft) {
    const pages = words(m).map(([title, body], i) => ({
      title: text(draft?.pages?.[i]?.title, 58, title),
      body: text(draft?.pages?.[i]?.body, 245, body),
    }));
    return {
      pages,
      author: text(draft?.author, 60, "The " + m.name + " expedition"),
      theme: themes.includes(draft?.theme) ? draft.theme : themes[0],
      dedication: text(draft?.dedication, 86, "For those who listen."),
      animal: number(draft?.animal, Math.max(0, m.dive.finds.length - 1)),
      page: number(draft?.page, 5),
    };
  }
  // Escaping angle brackets also prevents the HTML parser from opening a nested
  // script or comment while reading inert JSON inside an exported book.
  function json(data) {
    return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
  }
  function output(draft) {
    return {
      title: draft.pages[0].title.trim() || "The Singing Sea",
      author: draft.author.trim() || "Anonymous",
    };
  }
  return { record, edit, sample, notes, themes, names, pageNames, json, output };
})();
