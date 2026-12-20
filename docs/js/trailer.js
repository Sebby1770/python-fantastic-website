/* Transport for the editor and the standalone HTML export. No autoplay. */
function createTransport(root, render, score) {
  const seek = root.querySelector("[data-seek]");
  const clock = root.querySelector("[data-clock]");
  const play = root.querySelector("[data-play]");
  const format = seconds => seconds.toFixed(1).padStart(4, "0");
  let time = 0, origin = 0, frame = 0;
  let audio, source;
  const mute = root.querySelector("[data-mute]");
  let muted = false;
  function stop() {
    if (source) {
      source.stop();
      source.disconnect();
      source = null;
    }
    cancelAnimationFrame(frame);
    frame = 0;
    play.setAttribute("aria-label", time >= Number(seek.max) ? "Replay" : "Play");
    play.dataset.playing = "false";
  }
  function show(next) {
    time = Math.min(Math.max(next, 0), Number(seek.max));
    seek.value = time;
    seek.setAttribute("aria-valuetext", time.toFixed(1) + " seconds");
    clock.textContent = format(time) + " / " + format(Number(seek.max));
    render(time);
  }
  function jump(next) {
    show(next);
    stop();
  }
  function tick(now) {
    show((now - origin) / 1000);
    if (time >= Number(seek.max)) stop();
    else frame = requestAnimationFrame(tick);
  }
  function toggle() {
    if (frame) return stop();
    if (time >= Number(seek.max)) time = 0;
    if (score && window.AudioContext) {
      const samples = !muted && score();
      if (samples) {
        audio ??= new AudioContext();
        audio.resume();
        const buffer = audio.createBuffer(1, samples.length, 48000);
        buffer.copyToChannel(samples, 0);
        source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
        source.start(0, time);
      }
    }
    origin = performance.now() - time * 1000;
    play.setAttribute("aria-label", "Pause");
    play.dataset.playing = "true";
    frame = requestAnimationFrame(tick);
  }
  mute?.addEventListener("click", () => {
    muted = !muted;
    mute.textContent = muted ? "Unmute" : "Mute";
    if (frame) {
      stop();
      toggle();
    }
  });
  play.addEventListener("click", toggle);
  seek.addEventListener("input", () => jump(Number(seek.value)));
  root.querySelector("[data-rewind]").addEventListener("click", () => jump(0));
  document.addEventListener("keydown", event => {
    if (event.code === "Space" && event.target === document.body) {
      event.preventDefault();
      if (!event.repeat) toggle();
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  return { jump, stop, get time() { return time; } };
}

function portablePlayer(brand, scenes, ratio, font, license, sound) {
  const [width, height] = FRAME_SIZES[ratio];
  const duration = scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  // Rendered data excludes the editable Lab seed and unused launch copy.
  const { name, style, tones, palette, hash } = brand;
  const data = JSON.stringify({ brand: { name, style, tones, palette, hash }, scenes }).replaceAll("<", "\\u003c");
  const action = scenes.find(scene => scene.type === "Action")?.text.trim();
  const link = kitLink(brand.href);
  const label = xml(brand.name || "Trailer");
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${label}</title>
<link rel="icon" href="data:,">
<style>
@font-face{font-family:"DM Sans";font-weight:100 1000;src:url(data:font/woff2;base64,${font})}
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;place-items:center;background:#121312;color:#f6f6f2;font:16px "DM Sans",Arial,sans-serif}
main{width:min(94vw, max(300px, (100svh - 135px) * ${width / height}));max-width:94vw;padding:16px 0}
canvas{display:block;width:100%;height:auto}
div,footer{display:flex;align-items:center;gap:12px;padding-top:12px}
button,a{font:inherit;color:inherit;cursor:pointer;border:1px solid #ffffff70;border-radius:36px;padding:9px 16px;background:none}
[data-play]{background:#faf9f4;color:#121312;min-width:79px}
[data-play]::before{content:attr(aria-label)}
input{width:100%;min-width:40px;accent-color:white;cursor:pointer}
output{font:13px monospace;white-space:nowrap}
footer{justify-content:space-between;flex-wrap:wrap;font-size:14px}
[data-mute]{font-size:14px}
summary{cursor:pointer}
details{max-width:100%;overflow-wrap:anywhere}
a{text-decoration:none;overflow-wrap:anywhere}
@media(max-width:520px){div{gap:7px}button{padding:8px}output{font-size:11px}}
</style>
<main>
<canvas width="${width}" height="${height}" role="img" aria-label="${label} trailer"></canvas>
<div>
<button data-rewind aria-label="Return to start">↺</button>
<button data-play aria-label="Play"></button>
<input data-seek type="range" aria-label="Playback position" min="0" max="${duration}" value="0" step="0.01">
<output data-clock aria-live="off"></output>
</div>
<footer>
<details><summary>Transcript</summary>${scenes.map(s => `<p>${xml(s.text)}</p>`).join("")}</details>
${sound ? '<button data-mute>Mute</button>' : ""}
${action && link ? `<a href="${xml(link)}">${xml(action)} ↗</a>` : ""}
</footer>
<noscript>Enable JavaScript to play the trailer.</noscript>
</main>
<template id="dm-sans-license">${license.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</template>
<script>
${locateScene}
${drawSculpture}
${drawFilm}
${scoreFilm}
${createTransport}
const {brand, scenes} = ${data};
const canvas = document.querySelector("canvas");
const player = createTransport(document, time => drawFilm(canvas, brand, scenes, time),
  () => ${Boolean(sound)} && scoreFilm(brand, scenes));
player.jump(0);
document.fonts.load('600 24px "DM Sans"').then(() => drawFilm(canvas, brand, scenes, player.time));
</script>
</html>`;
}

/* Single-track, seekable WebM. Each one-second cluster starts on a VP8 key
   frame. Times are encoded in milliseconds, derived from absolute frame numbers. */
function webmWriter(width, height, fps, audio) {
  const text = value => new TextEncoder().encode(value);
  const bytes = (n, count) => Uint8Array.from({ length: count }, (_, i) =>
    Math.floor(n / 256 ** (count - i - 1)) & 255);
  const uint = n => bytes(n, Math.max(1, Math.ceil(Math.log2(n + 1) / 8)));
  function element(id, ...parts) {
    const payload = new Blob(parts);
    // EBML variable integers reserve the all-ones value for unknown lengths.
    const count = Math.ceil(Math.log2(payload.size + 2) / 7);
    return new Blob([uint(id), bytes(2 ** (7 * count) + payload.size, count), payload]);
  }
  const header = element(0x1a45dfa3,
    element(0x4286, uint(1)), element(0x42f7, uint(1)), element(0x42f2, uint(4)),
    element(0x42f3, uint(8)), element(0x4282, text("webm")),
    element(0x4287, uint(2)), element(0x4285, uint(2)));
  const soundTrack = [];
  if (audio) {
    const sampleRate = new DataView(new ArrayBuffer(8));
    sampleRate.setFloat64(0, 48000);
    soundTrack.push(element(0xae, element(0xd7, uint(2)), element(0x73c5, uint(2)),
      element(0x83, uint(2)), element(0x86, text("A_OPUS")), element(0x63a2, audio.header),
      element(0x56aa, uint(audio.delay)), element(0x56bb, uint(80000000)),
      element(0xe1, element(0xb5, sampleRate), element(0x9f, uint(1)))));
  }
  const tracks = element(0x1654ae6b, element(0xae,
    element(0xd7, uint(1)), element(0x73c5, uint(1)), element(0x83, uint(1)),
    element(0x86, text("V_VP8")), element(0x23e383, uint(Math.round(1e9 / fps))),
    element(0xe0, element(0xb0, uint(width)), element(0xba, uint(height)))), ...soundTrack);
  const clusters = [];
  let frames = 0;
  return {
    append(chunk) {
      const ms = Math.round(chunk.timestamp / 1000);
      const key = chunk.type === "key";
      if (key) clusters.push({ start: ms, blocks: [] });
      const cluster = clusters.at(-1);
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      cluster.blocks.push({ ms, data, key, track: 0x81 });
      frames++;
    },
    finish(expected) {
      if (!frames || frames !== expected) throw new Error("Incomplete video");
      const duration = new DataView(new ArrayBuffer(8));
      duration.setFloat64(0, frames * 1000 / fps);
      const info = element(0x1549a966, element(0x2ad7b1, uint(1000000)),
        element(0x4d80, text("Asteria")), element(0x5741, text("Asteria")), element(0x4489, duration));
      let offset = info.size + tracks.size;
      const cues = [];
      let audioIndex = 0;
      const blocks = clusters.map(({ start, blocks }, i) => {
        const end = clusters[i + 1]?.start ?? frames * 1000 / fps;
        while (audio && audioIndex < audio.blocks.length && audio.blocks[audioIndex].ms < end) {
          blocks.push(audio.blocks[audioIndex++]);
        }
        blocks.sort((a, b) => a.ms - b.ms);
        cues.push(element(0xbb, element(0xb3, uint(start)),
          element(0xb7, element(0xf7, uint(1)), element(0xf1, uint(offset)))));
        const packets = blocks.map(({ ms, data, key, track }) =>
          element(0xa3, uint(track), bytes(ms - start, 2), uint(key ? 0x80 : 0), data));
        const cluster = element(0x1f43b675, element(0xe7, uint(start)), ...packets);
        offset += cluster.size;
        return cluster;
      });
      const segment = element(0x18538067, info, tracks, ...blocks, element(0x1c53bb6b, ...cues));
      return new Blob([header, segment], { type: "video/webm" });
    },
  };
}

const AUDIO_CONFIG = { codec: "opus", sampleRate: 48000, numberOfChannels: 1, bitrate: 96000 };

async function encodeScore(samples, signal) {
  const blocks = [];
  let header, failure;
  const encoder = new AudioEncoder({
    output(chunk, metadata) {
      header ??= metadata?.decoderConfig?.description;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      // Opus packets cover exactly 960 samples at 48kHz.
      blocks.push({ ms: blocks.length * 20, track: 0x82, data, key: true });
    },
    error(error) { failure = error; },
  });
  try {
    encoder.configure(AUDIO_CONFIG);
    for (let pos = 0; pos < samples.length; pos += 960) {
      if (failure) throw failure;
      signal.throwIfAborted();
      const packet = new AudioData({ format: "f32", sampleRate: 48000, numberOfChannels: 1,
        numberOfFrames: 960, timestamp: pos / 960 * 20000, data: samples.subarray(pos, pos + 960) });
      try { encoder.encode(packet); } finally { packet.close(); }
      if (encoder.encodeQueueSize > 64) await new Promise(resolve => setTimeout(resolve, 4));
    }
    await encoder.flush();
    if (!header || blocks.length < samples.length / 960) throw new Error("Incomplete soundtrack");
    const delay = Math.round(new DataView(header).getUint16(10, true) * 1e9 / 48000);
    return { header, delay, blocks };
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}

function videoConfig(ratio) {
  const [width, height] = FRAME_SIZES[ratio];
  return { codec: "vp8", width, height, framerate: 24, bitrate: 4800000 };
}

async function renderVideo(brand, film, signal, progress) {
  const config = videoConfig(film.ratio);
  const fps = config.framerate;
  const length = film.scenes.reduce((sum, scene) => sum + scene.seconds, 0) * fps;
  const canvas = document.createElement("canvas");
  canvas.width = config.width;
  canvas.height = config.height;
  const audio = film.sound ? await encodeScore(scoreFilm(brand, film.scenes), signal) : null;
  const muxer = webmWriter(canvas.width, canvas.height, fps, audio);
  let failure;
  const encoder = new VideoEncoder({
    output: chunk => muxer.append(chunk),
    error: error => { failure = error; },
  });
  try {
    encoder.configure(config);
    for (let i = 0; i < length; i++) {
      signal.throwIfAborted();
      if (failure) throw failure;
      drawFilm(canvas, brand, film.scenes, i / fps);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps) });
      try { encoder.encode(frame, { keyFrame: i % fps === 0 }); }
      finally { frame.close(); }
      if (i % 4 === 0 || encoder.encodeQueueSize > 6) {
        progress((i + 1) / length);
        // Bound memory and give cancel, progress and browser painting a turn.
        do {
          await new Promise(resolve => setTimeout(resolve, 4));
          signal.throwIfAborted();
        } while (encoder.encodeQueueSize > 6 && !failure);
      }
    }
    await encoder.flush();
    signal.throwIfAborted();
    return muxer.finish(length);
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}
