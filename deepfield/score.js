/* One clock drives playback, frame rendering, sample positions and WebM time.
   Whole-second cuts line up with both 24 fps and the 20 ms Opus packet grid. */
function filmOptions(input) {
  const choice = (value, values) => values.includes(value) ? value : values[0];
  return {
    cut: choice(input?.cut, ["Voyage", "Teaser", "Extended"]),
    score: choice(input?.score, ["Aurora", "Pulse", "Field", "Silent"]),
    look: choice(input?.look, ["Solar", "Glacier", "Silver"]),
    frame: choice(input?.frame, ["Wide", "Vertical"]),
  };
}

function filmPlan(book) {
  const options = filmOptions(book.film);
  const [cover, transit, signal, landing] = book.chapters;
  const shift = { Voyage: 0, Teaser: -2, Extended: 3 }[options.cut];
  const scenes = [];
  let total = 0;
  function add(id, label, title, caption, base) {
    const seconds = base + shift;
    scenes.push({ id, label, title, caption, seconds, start: total, end: total + seconds });
    total += seconds;
  }
  add("arrival", "Arrival", cover.title, cover.caption, 5);
  add("transit", "Transit", transit.title, transit.caption, 6);
  const s = transit.spectrum;
  if (s) add("air", "Atmosphere", s.target,
    "Gases: " + (s.gases.join(", ") || "none") + ". Search confidence " + (s.confidence * 100).toFixed(1) + "%.", 5);
  add("signal", "Signal", signal.title, signal.message || signal.caption, 7);
  const reply = signal.contact;
  if (reply) add("contact", "Contact", reply.reply, reply.answer || "Five notes returned.", 6);
  const samples = landing.samples || [];
  add("landing", "Landing", landing.title, landing.caption, Math.max(7, Math.ceil(samples.length * 1.65)));
  return { scenes, total, ...options };
}

/* Mix the actual reception and five contact tones with a keyed synthesizer.
   The 48 kHz mono master is used unchanged by Web Audio and the video encoder. */
function filmSound(book, plan, reception) {
  if (plan.score === "Silent") return null;
  const rate = 48000;
  const samples = new Float32Array(rate * plan.total);
  const tau = 2 * Math.PI;
  const frequency = semitones => 110 * 2 ** (semitones / 12);
  const root = book.seed % 7;
  function tone(start, duration, hz, volume, attack, decay, phase = 0) {
    const offset = Math.round(start * rate);
    const count = Math.min(Math.round(duration * rate), samples.length - offset);
    const step = tau * hz / rate;
    const drop = Math.exp(-decay / rate);
    const fadeIn = 1 / (attack * rate);
    const fadeOut = 1 / Math.min(count * .38, rate * .75);
    for (let j = 0; j < count; j++) {
      const env = Math.min(1, j * fadeIn, (count - j) * fadeOut);
      samples[offset + j] += Math.sin(j * step + phase) * env * volume;
      volume *= drop;
    }
  }
  const pulse = plan.score === "Pulse";
  for (const [i, scene] of plan.scenes.entries()) {
    const { id, start, seconds } = scene;
    if (plan.score !== "Field") {
      const key = root + [0, -4, 3, -2, -5, 0][i];
      const volume = id === "signal" || id === "contact" ? .042 : .089;
      tone(start, seconds + .35, frequency(key - 12), volume, .58, .06);
      tone(start, seconds + .44, frequency(key), volume * .85, .31, .18);
      tone(start, seconds + .5, frequency(key + 7) + .55, volume * .64, .65, .12);
      tone(start, seconds + .5, frequency(key + 19), volume * .35, .47, .13);
      const scale = [12, 19, 24, 26, 31, 26, 19, 24];
      const interval = pulse ? .5 : 1;
      for (let beat = 0; beat * interval < seconds; beat++) {
        const offset = start + beat * interval;
        const pitch = frequency(key + scale[(book.seed + i + beat) % scale.length]);
        tone(offset, 1.6, pitch, volume, .012, pulse ? 5 : 2.7);
        tone(offset + .375, 1.3, pitch * 1.001, volume * .32, .016, 3.4);
        if (pulse && beat % 2 === 0) tone(offset, .38, frequency(key - 7), .13, .006, 11);
      }
    }
    if (id === "contact") {
      const tones = book.chapters[2].contact.notes;
      tones.forEach((note, index) => {
        const pitch = frequency([12, 14, 16, 19, 21, 24, 26, 28][note]);
        const offset = start + (index + .5) / tones.length * seconds;
        tone(offset, 1.15, pitch, .225, .018, 3.1);
        tone(offset, .68, pitch * 2, .085, .008, 7);
        tone(offset + .29, .72, pitch, .047, .014, 3.7);
      });
    }
    if (id === "signal" && reception?.length) {
      const offset = Math.round((start + .28) * rate);
      const size = Math.min(reception.length, (seconds - .5) * rate);
      let peak = .01;
      for (let k = 0; k < size; k++) peak = Math.max(peak, Math.abs(reception[k]));
      const gain = Math.min(3, .44 / peak);
      for (let k = 0; k < size; k++) {
        samples[offset + k] += reception[k] * gain * Math.min(1, k / 960, (size - k) / 3800);
      }
    }
  }
  const fade = rate * .72;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.max(-.96, Math.min(.96, samples[i])) * Math.min(1, (samples.length - i) / fade);
  }
  return samples;
}
