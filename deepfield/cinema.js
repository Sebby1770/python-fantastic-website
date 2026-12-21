/* This function travels with the journal. All styles, fonts and media are
   embedded. The two optional callbacks belong only to the publishing editor. */
function cinemaPlayer(getBook, saveOptions, savePlayer, premiere) {
  const dialog = document.createElement("dialog");
  dialog.id = "cinema";
  dialog.setAttribute("aria-labelledby", "film-title");
  dialog.innerHTML = `
    <div class="cinema-inner">
      <header class="film-head">
        <div><span class="film-tag">Deepfield &nbsp; / &nbsp; Cinema</span><h2 id="film-title">Expedition film</h2></div>
        <button id="close-film">Back to journal &nbsp; ×</button>
      </header>
      <div class="cinema-work">
        <section class="screening" aria-label="Documentary player">
          <div class="movie-wrap">
            <canvas id="movie" width="1280" height="720" role="img" aria-label="Documentary"></canvas>
            <p id="preparing">Preparing the film…</p>
          </div>
          <div class="film-transport">
            <button id="play" aria-label="Play" disabled>▶</button>
            <button id="rewind" aria-label="Return to beginning" title="Return to beginning">↺</button>
            <input id="scrub" type="range" min="0" max="1" value="0" step="0.01" aria-label="Film position">
            <output id="film-time" aria-live="off"></output>
            <button id="mute" aria-pressed="false">Mute</button>
          </div>
          <nav class="film-chapters" aria-label="Film chapters"></nav>
        </section>
        <aside class="cut-room" aria-label="Film settings">
          <div class="film-title-row">
            <p class="film-tag">Direction</p>
            <span id="runtime"></span>
          </div>
          <div class="film-settings">
            <label>Cut<select id="cut">
              <option value="Voyage">Voyage</option><option value="Teaser">Teaser</option><option value="Extended">Extended</option>
            </select></label>
            <label>Sound<select id="score">
              <option value="Aurora">Aurora</option><option value="Pulse">Pulse</option><option value="Field">Field audio</option><option value="Silent">Silent</option>
            </select></label>
            <label>Color<select id="look">
              <option value="Solar">Solar</option><option value="Glacier">Glacier</option><option value="Silver">Silver</option>
            </select></label>
            <label>Frame<select id="frame">
              <option value="Wide">16:9 wide</option><option value="Vertical">9:16 vertical</option>
            </select></label>
          </div>
          <div class="film-actions">
            <button id="film-html">Save film player <span>HTML ↓</span></button>
            <button id="video">Export video <span>WebM ↓</span></button>
            <button id="still">Save frame <span>PNG ↓</span></button>
            <button id="cancel-video" hidden>Cancel export</button>
            <progress id="video-progress" aria-label="Encoding progress" max="1" hidden></progress>
          </div>
          <p id="film-status" role="status"></p>
          <details id="transcript"><summary>Film transcript</summary><div></div></details>
          <p class="film-note">Simulated mission. The planet and molecular diagrams are illustrations. The soundtrack uses a clip of the recording when available.</p>
        </aside>
      </div>
    </div>`;
  document.body.append(dialog);
  const $ = id => document.getElementById(id);
  const canvas = $("movie");
  const play = $("play");
  const scrub = $("scrub");
  const video = $("video");
  const status = $("film-status");
  const choices = ["cut", "score", "look", "frame"];
  const clock = n => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
  let book, plan, draw, images, clip, samples, audio, audioSource, active = -1;
  let position = 0, raf = 0, origin = 0, muted = false, rendering, ready = false, revision = 0;
  let config, canExport = false, masterVolume, soundWarning = "";
  const title = () => book.chapters[0].title;
  const name = () => title().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "deepfield";
  const chapters = dialog.querySelector(".film-chapters");
  const controls = [play, $("rewind"), scrub, $("mute"), $("still"), $("film-html"), ...choices.map($)];
  $("film-html").hidden = !savePlayer;

  function setControls() {
    const disabled = !ready || Boolean(rendering);
    controls.forEach(control => { control.disabled = disabled; });
    video.disabled = disabled || !canExport;
    $("mute").disabled = disabled || !samples;
    $("cancel-video").hidden = $("video-progress").hidden = !rendering;
    Array.from(chapters.children).forEach(button => { button.disabled = disabled; });
    $("preparing").hidden = ready;
  }

  function pause() {
    cancelAnimationFrame(raf);
    raf = 0;
    if (audioSource) {
      audioSource.stop();
      audioSource.disconnect();
      audioSource = null;
    }
    play.textContent = position >= (plan?.total || Infinity) ? "↻" : "▶";
    play.setAttribute("aria-label", position >= (plan?.total || Infinity) ? "Replay" : "Play");
  }

  function show(time) {
    position = Math.max(0, Math.min(time, plan.total));
    scrub.value = position;
    scrub.setAttribute("aria-valuetext", position.toFixed(1) + " seconds");
    $("film-time").textContent = clock(position) + " / " + clock(plan.total);
    const index = plan.scenes.findLastIndex(scene => position >= scene.start);
    if (index !== active) {
      active = index;
      const scene = plan.scenes[index];
      canvas.setAttribute("aria-label", scene.label + ". " + scene.title + ". " + scene.caption);
      Array.from(chapters.children).forEach((button, i) => button.setAttribute("aria-current", String(i === index)));
    }
    draw(canvas, position);
  }

  function jump(time) {
    if (rendering || !ready) return;
    pause();
    show(time);
    pause();
  }
  function tick(now) {
    show((now - origin) / 1000);
    if (position >= plan.total) pause();
    else raf = requestAnimationFrame(tick);
  }

  // Resume audio within the click gesture, before any asynchronous media work.
  function unlock() {
    if (book.film.score === "Silent" || !window.AudioContext) return;
    try {
      if (!audio) {
        audio = new AudioContext();
        masterVolume = audio.createGain();
        masterVolume.connect(audio.destination);
      }
      if (audio.state === "suspended") audio.resume().catch(() => {
        status.textContent = "Audio is paused by this browser. Press play to resume.";
      });
    } catch { soundWarning = "Audio preview is unavailable in this browser."; }
  }

  function toggle() {
    if (!ready || rendering) return;
    if (raf) { pause(); return; }
    if (position >= plan.total) position = 0;
    unlock();
    if (samples && audio && masterVolume) {
      const buffer = audio.createBuffer(1, samples.length, 48000);
      buffer.copyToChannel(samples, 0);
      audioSource = audio.createBufferSource();
      audioSource.buffer = buffer;
      audioSource.connect(masterVolume);
      masterVolume.gain.value = muted ? 0 : 1;
      audioSource.start(0, position);
    }
    origin = performance.now() - position * 1000;
    play.textContent = "Ⅱ";
    play.setAttribute("aria-label", "Pause");
    raf = requestAnimationFrame(tick);
  }

  function download(blob, extension) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name() + "-expedition." + extension;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  async function movieSupport(request) {
    let supported = false;
    try {
      const vp8 = await VideoEncoder.isConfigSupported(config);
      supported = vp8.supported && (!samples || (await AudioEncoder.isConfigSupported(AUDIO_CONFIG)).supported);
    } catch { /* Portable HTML works without WebCodecs. */ }
    if (request !== revision) return;
    canExport = supported;
    status.textContent = [soundWarning, supported ? "" : "WebM encoding is unavailable. Try a current Chromium browser."].filter(Boolean).join(" ");
    setControls();
  }

  function configure(time = 0) {
    pause();
    const request = ++revision;
    const wide = book.film.frame === "Wide";
    config = { codec: "vp8", width: wide ? 1280 : 720, height: wide ? 720 : 1280, framerate: 24, bitrate: 4600000 };
    canvas.width = config.width;
    canvas.height = config.height;
    plan = filmPlan(book);
    samples = filmSound(book, plan, clip);
    draw = filmArtist(book, plan, images, clip);
    choices.forEach(id => { $(id).value = book.film[id]; });
    $("cut").querySelectorAll("option").forEach(option => {
      const other = filmPlan({ ...book, film: { ...book.film, cut: option.value } });
      option.textContent = option.value + " · " + other.total + "s";
    });
    $("runtime").textContent = plan.total + "s · 24 fps";
    $("score").querySelector('[value="Field"]').disabled = !clip && !book.chapters[2].contact;
    scrub.max = plan.total;
    active = -1;
    chapters.replaceChildren(...plan.scenes.map((scene, i) => {
      const button = document.createElement("button");
      button.dataset.jump = scene.id;
      const start = document.createElement("small");
      start.textContent = clock(scene.start);
      button.append(start, scene.label);
      button.addEventListener("click", () => jump(scene.start + .37));
      return button;
    }));
    const transcript = $("transcript").querySelector("div");
    transcript.replaceChildren(...plan.scenes.map(scene => {
      const p = document.createElement("p");
      const heading = document.createElement("strong");
      heading.textContent = clock(scene.start) + "   " + scene.label;
      p.append(heading, scene.title + ". " + scene.caption);
      return p;
    }));
    for (const record of book.chapters[3].samples || []) {
      const p = document.createElement("p");
      p.textContent = record.name + " · " + record.detail;
      transcript.append(p);
    }
    status.textContent = "";
    ready = true;
    canExport = false;
    setControls();
    jump(time);
    movieSupport(request);
  }

  async function decode(url) {
    if (!url) return null;
    try {
      const binary = atob(url.split(",")[1]);
      const reader = new OfflineAudioContext(1, 1, 48000);
      const decoded = await reader.decodeAudioData(Uint8Array.from(binary, char => char.charCodeAt(0)).buffer);
      return decoded.getChannelData(0);
    } catch {
      soundWarning = "The receiver clip could not be decoded. Other sound remains available.";
      return null;
    }
  }

  async function open(autoplay) {
    book = getBook();
    book.film = filmOptions(book.film);
    $("film-title").textContent = title();
    document.querySelectorAll("audio").forEach(a => a.pause());
    const request = ++revision;
    ready = false;
    soundWarning = "";
    if (autoplay) unlock();
    setControls();
    dialog.showModal();
    dialog.scrollTop = 0;
    try {
      const [pictures, radio] = await Promise.all([
        Promise.all(book.chapters.map(async chapter => {
          if (!chapter.image) return null;
          const img = new Image();
          img.src = chapter.image;
          try { await img.decode(); return img; } catch { return null; }
        })),
        decode(book.chapters[2].audio),
        document.fonts.load('540 60px "DM Sans"'),
        document.fonts.load('italic 60px Newsreader'),
      ]);
      if (request !== revision || !dialog.open) return;
      images = pictures;
      clip = radio;
      configure();
      if (autoplay) toggle();
    } catch {
      $("preparing").textContent = "Could not prepare this film. Return to the journal to inspect the mission.";
    }
  }

  choices.forEach(key => $(key).addEventListener("change", () => {
    if (!ready || rendering) return;
    const scene = plan.scenes[active];
    const relative = (position - scene.start) / scene.seconds;
    const playing = Boolean(raf);
    book.film[key] = $(key).value;
    const next = filmPlan(book).scenes[active];
    configure(next.start + next.seconds * relative);
    saveOptions?.({ ...book.film });
    if (playing) toggle();
  }));
  play.onclick = toggle;
  canvas.onclick = toggle;
  scrub.oninput = () => jump(Number(scrub.value));
  $("rewind").onclick = () => jump(0);
  $("mute").onclick = () => {
    muted = !muted;
    $("mute").textContent = muted ? "Unmute" : "Mute";
    $("mute").setAttribute("aria-pressed", String(muted));
    if (masterVolume) masterVolume.gain.value = muted ? 0 : 1;
  };
  $("film-html").onclick = () => {
    pause();
    savePlayer?.(book);
    status.textContent = "Offline player saved with your current cut and soundtrack.";
  };
  $("still").onclick = () => {
    pause();
    canvas.toBlob(blob => {
      if (blob) download(blob, "png");
      else status.textContent = "The browser could not save this frame.";
    });
  };
  $("cancel-video").onclick = () => rendering?.abort();
  video.onclick = async () => {
    pause();
    const controller = new AbortController();
    rendering = controller;
    setControls();
    const meter = $("video-progress");
    meter.value = 0;
    status.textContent = "Preparing soundtrack…";
    try {
      const file = await recordWebM(config, plan.total, samples, draw, controller.signal, fraction => {
        meter.value = fraction;
        status.textContent = "Rendering " + Math.round(100 * fraction) + "%";
      });
      download(file, "webm");
      status.textContent = "Film ready. Check your downloads.";
    } catch (error) {
      status.textContent = error.name === "AbortError" ? "Render cancelled." : "Encoding failed. Try the HTML player or the Silent soundtrack.";
    } finally {
      rendering = null;
      setControls();
    }
  };
  dialog.addEventListener("keydown", event => {
    if (!ready || rendering || event.target.closest("input,select,summary")) return;
    if (event.key === " " && !event.target.closest("button")) {
      event.preventDefault(); toggle();
    }
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault(); jump(position + (event.key === "ArrowRight" ? 1 : -1));
    }
  });
  dialog.onclose = () => {
    ++revision;
    rendering?.abort();
    pause();
    audio?.suspend().catch(() => {});
  };
  $("close-film").onclick = () => dialog.close();
  $("watch").onclick = () => open(true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  if (premiere) open(false);
}
