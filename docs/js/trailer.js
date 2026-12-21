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

function videoConfig(ratio) {
  const [width, height] = FRAME_SIZES[ratio];
  return { codec: "vp8", width, height, framerate: 24, bitrate: 4800000 };
}

async function renderVideo(brand, film, signal, progress) {
  const config = videoConfig(film.ratio);
  const seconds = film.scenes.reduce((sum, scene) => sum + scene.seconds, 0);
  return recordWebM(config, seconds, film.sound ? scoreFilm(brand, film.scenes) : null,
    (canvas, time) => drawFilm(canvas, brand, film.scenes, time), signal, progress);
}
