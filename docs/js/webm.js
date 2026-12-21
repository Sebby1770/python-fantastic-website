/* Seekable WebM with an optional mono Opus track. Each one-second cluster starts on a VP8 key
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

// Shared by Motion studio and Deepfield. Render against frame timestamps,
// independent of playback speed and the browser's display refresh rate.
async function recordWebM(config, seconds, samples, draw, signal, progress) {
  const fps = config.framerate;
  const length = Math.round(seconds * fps);
  const canvas = document.createElement("canvas");
  canvas.width = config.width;
  canvas.height = config.height;
  const audio = samples ? await encodeScore(samples, signal) : null;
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
      draw(canvas, i / fps);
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
