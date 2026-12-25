// The same five pitches become a quiet pulse, a held harmony and a glassy lead.
function scoreBeat(notes, chapter, beat) {
  const i = (chapter + Math.floor(beat / 5)) % 5,
    voices = [];
  if (beat % 5 === 0) {
    voices.push([Sea.notes[notes[i]] / 4, 0.37, 6.5, -0.28, 0]);
    voices.push([Sea.notes[notes[(i + 1) % 5]] / 2, 0.1, 5.8, 0.37, 0.45]);
  }
  if (beat % 10 < 5) voices.push([Sea.notes[notes[beat % 5]], 0.17, 1.7, Math.sin(beat * 9) * 0.6, 0]);
  else if (beat % 2) voices.push([Sea.notes[notes[(i + beat) % 5]] * 2, 0.076, 2.6, 0.15, 0.24]);
  return voices;
}

function oceanOrchestra(c) {
  const master = c.createGain();
  master.gain.value = 0.33;
  const echo = c.createDelay(),
    feedback = c.createGain(),
    filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1250;
  echo.delayTime.value = 0.53;
  feedback.gain.value = 0.28;
  master.connect(echo).connect(filter).connect(feedback).connect(echo);
  feedback.connect(c.destination);
  master.connect(c.destination);
  return function tone(hz, level, duration, pan = 0, offset = 0) {
    const time = c.currentTime + offset,
      voice = c.createOscillator(),
      volume = c.createGain();
    voice.frequency.value = hz;
    volume.gain.setValueAtTime(0.0001, time);
    volume.gain.exponentialRampToValueAtTime(level, time + duration * 0.09);
    volume.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    voice.connect(volume);
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      volume.connect(p).connect(master);
    } else volume.connect(master);
    voice.start(time);
    voice.stop(time + duration + 0.03);
  };
}

function oceanSound(notes, onChange) {
  let context,
    tone,
    loop,
    playing = false,
    chapter = 0,
    beat = 0;
  function connect() {
    try {
      if (!context) {
        context = new AudioContext();
        tone = oceanOrchestra(context);
      }
      if (context.state === "suspended") context.resume().catch(() => onChange(false, true));
      return true;
    } catch {
      onChange(false, true);
      return false;
    }
  }
  function chime(i) {
    if (!connect()) return;
    const pitch = Sea.notes[notes[i]];
    tone(pitch, 0.56, 1.52, (i - 2) / 4);
    tone(pitch * 2, 0.24, 0.7, (2 - i) / 4, 0.01);
    tone(pitch * 3, 0.08, 0.6, 0, 0.04);
  }
  function step() {
    if (!playing) return;
    for (const voice of scoreBeat(notes, chapter, beat)) tone(...voice);
    beat++;
    loop = setTimeout(step, 740);
  }
  function play(enabled) {
    clearTimeout(loop);
    if (enabled && !connect()) return;
    playing = enabled;
    if (playing) {
      beat = 0;
      step();
    } else if (context) context.suspend().catch(() => {});
    onChange(playing, false);
  }
  return {
    play,
    chime,
    turn(i) {
      chapter = i;
      if (playing) chime(i % 5);
    },
  };
}

// Render a six-part arrangement using the same oscillators and space as the
// live performance. Let the echoes die out before the last sample.
async function renderScore(notes) {
  const rate = 32000,
    context = new OfflineAudioContext(2, rate * 50, rate);
  const tone = oceanOrchestra(context);
  for (let chapter = 0; chapter < 6; chapter++) {
    for (let beat = 0; beat < 10; beat++) {
      for (const [hz, v, d, p, t] of scoreBeat(notes, chapter, beat)) {
        tone(hz, v, d, p, (chapter * 10 + beat) * 0.74 + t);
      }
    }
  }
  const buffer = await context.startRendering();
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1);
  let peak = 0.01;
  for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  // Use one gain for both channels so the stereo position of each note stays intact.
  const gain = 0.87 / peak;
  for (let i = 0; i < left.length; i++) {
    left[i] *= gain;
    right[i] *= gain;
  }
  return stereoWave(rate, left, right);
}

function stereoWave(rate, left, right) {
  const bytes = left.length * 4;
  const output = new ArrayBuffer(44 + bytes),
    v = new DataView(output);
  const tag = (i, s) => Array.from(s, (c, j) => v.setUint8(i + j, c.charCodeAt(0)));
  const u16 = (i, x) => v.setUint16(i, x, true),
    u32 = (i, x) => v.setUint32(i, x, true);
  tag(0, "RIFF");
  u32(4, bytes + 36);
  tag(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, 2);
  u32(24, rate);
  u32(28, rate * 4);
  u16(32, 4);
  u16(34, 16);
  tag(36, "data");
  u32(40, bytes);
  const integer = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < left.length; i++) {
    v.setInt16(44 + 4 * i, integer(left[i]), true);
    v.setInt16(46 + 4 * i, integer(right[i]), true);
  }
  return output;
}
