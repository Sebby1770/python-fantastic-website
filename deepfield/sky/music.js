// One bar-pair per scene. The same mono PCM master drives preview, the
// rendered video and the WAV file. Sequencing against samples also makes
// scrubbing independent of browser timer resolution.
const SkyScore = (() => {
  const rate = 48000;
  const wave = Float32Array.from({ length: 8192 }, (_, i) => Math.sin((i * Math.PI) / 4096));
  const pitch = [220, 247, 262, 294, 330, 392, 440, 494];
  // Bass, third, fifth and colour tones of Am9, Fmaj7, C6, G6.
  const chords = [
    [110, 262, 330, 494],
    [87.31, 220, 262, 330],
    [130.81, 330, 392, 440],
    [98, 247, 294, 330],
  ];
  function compose(m, film) {
    if (film.music === "Silent") return null;
    const { cuts, total } = Sky.sequence(film);
    const data = new Float32Array(rate * total),
      rand = Sky.rng(m.seed);
    function voice(t, duration, hz, amp, attack, pluck = false) {
      const start = Math.round(t * rate),
        length = Math.round(duration * rate);
      const end = Math.min(length, data.length - start),
        rise = attack * rate;
      let a = 0,
        b = 0,
        c = 0;
      const step = (8192 * hz) / rate;
      const detune = 1.002 + rand() * 0.0016;
      for (let i = 0; i < end; i++) {
        const x = i / length;
        const e = Math.min(1, i / rise) * (1 - x) * (pluck ? (1 - x) ** 3 : 1);
        const y =
          wave[a & 8191] +
          wave[b & 8191] * (pluck ? 0.32 : 0.58) +
          wave[c & 8191] * (pluck ? 0.18 * (1 - x) : 0.13);
        data[start + i] += amp * e * y;
        a += step;
        b += step * (pluck ? 2.002 : detune);
        c += step * (pluck ? 4.015 : 2.005);
      }
    }
    const orchestra = film.music === "Orchestra";
    for (const { start, seconds, id, index } of cuts) {
      const part = seconds / 16;
      const chord = chords[[0, 1, 2, 3, 1, 2][index]];
      for (let j = 0; j < 2; j++) {
        const bar = start + 8 * part * j;
        if (orchestra) {
          voice(bar, part * 13, chord[0], 0.14, 0.19);
          chord.slice(1).forEach((hz, k) => voice(bar + k * 0.04, part * 15, hz, 0.034, 0.45));
        }
        const pattern = [0, 2, 1, 2, 3, 2, 1, 2];
        pattern.forEach((p, n) => {
          if (id === 5 && j && n > 0) return;
          const hz = chord[p] * (p === 0 ? 2 : 1);
          voice(bar + n * part, 1.65, hz, n % 4 ? 0.05 : 0.084, 0.011, true);
        });
      }
      const melody = m.notes.map((n) => pitch[n] * 2);
      if (id === 1 || id === 4) melody.reverse();
      if (id === 2) melody.push(...melody.splice(0, 2));
      const beats = [
        [0, 3, 6, 10, 12],
        [0, 2, 5, 8, 11],
      ][id % 2];
      melody.forEach((hz, k) => {
        const t = start + beats[k] * part;
        const f = id === 5 && k === 4 ? 524 : hz;
        voice(t, 2.3, f, orchestra ? 0.119 : 0.146, 0.009, true);
        if (orchestra) voice(t + 0.028, part * 5, f / 2, 0.045, 0.17);
        if (id === 2 || id === 4) voice(t + part, 1, f * 2, 0.034, 0.006, true);
      });
      if (id === 2 && m.soar.track.length) {
        // An upper voice follows the glider, rising through the scale with
        // the recorded altitude. The original five-note call stays below.
        for (let i = 0; i < 8; i++) {
          const altitude = Sky.sampleAt(m.soar.track, i / 7)[2];
          const hz = pitch[Math.round(altitude * 7)];
          voice(start + part * (2 * i + 0.5), part * 6, hz * 2, 0.024, part);
        }
      }
    }
    let breeze = 0;
    for (let i = 0; i < data.length; i++) {
      if (i > 12347) data[i] += data[i - 12347] * 0.19 + data[i - 7131] * 0.12;
      breeze = breeze * 0.994 + (rand() - 0.5) * 0.002;
      const envelope = Math.min(1, (data.length - i) / rate, i / 720);
      data[i] = Math.tanh(data[i] + (orchestra ? breeze : 0)) * envelope;
    }
    return data;
  }
  function wav(samples) {
    const bytes = new ArrayBuffer(44 + samples.length * 2),
      v = new DataView(bytes);
    const text = (i, s) => [...s].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0)));
    text(0, "RIFF");
    v.setUint32(4, bytes.byteLength - 8, true);
    text(8, "WAVEfmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    text(36, "data");
    v.setUint32(40, samples.length * 2, true);
    samples.forEach((s, i) => v.setInt16(44 + 2 * i, Math.round(s * 32767), true));
    return new Blob([bytes], { type: "audio/wav" });
  }
  return { rate, compose, wav };
})();
