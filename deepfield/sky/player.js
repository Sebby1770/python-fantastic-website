// A local, clock-driven player is shared verbatim with exported films.
function bindFilm(m, film, editor = {}) {
  const $ = (id) => document.getElementById(id);
  const art = SkyFilm(m, film);
  let seq = Sky.sequence(film),
    t = 0,
    current = -1,
    playing = false,
    origin = 0,
    frame;
  let muted = false,
    audio,
    node,
    samples,
    key;
  const pad = (n) => String(n).padStart(2, "0");
  const clock = (s) => pad(Math.floor(s / 60)) + ":" + pad(Math.floor(s % 60));
  const seek = $("seek"),
    screen = $("screen");
  function score() {
    const fingerprint = [film.music, ...seq.cuts.flatMap((c) => [c.id, c.seconds])].join(":");
    if (key !== fingerprint) {
      samples = SkyScore.compose(m, film);
      key = fingerprint;
    }
    return samples;
  }
  function hush() {
    if (node) {
      node.stop();
      node.disconnect();
      node = null;
    }
  }
  function sound() {
    hush();
    if (muted || film.music === "Silent" || !playing) return;
    try {
      audio ??= new AudioContext();
      audio.resume().catch(() => editor.notify?.("Sound is unavailable in this browser."));
      const track = score(),
        buffer = audio.createBuffer(1, track.length, SkyScore.rate);
      buffer.copyToChannel(track, 0);
      node = audio.createBufferSource();
      node.buffer = buffer;
      node.connect(audio.destination);
      node.start(0, t);
    } catch {
      muted = true;
      indicator();
      editor.notify?.("Sound is unavailable in this browser.");
    }
  }
  function indicator() {
    $("film-sound").disabled = film.music === "Silent";
    $("film-sound").setAttribute("aria-pressed", !muted && film.music !== "Silent");
    $("film-play").setAttribute("aria-label", playing ? "Pause" : t >= seq.total ? "Replay" : "Play");
    $("film-play")
      .querySelector("path")
      .setAttribute("d", playing ? "M5 3h5v18H5ZM14 3h5v18h-5Z" : "M5 2v20l16-10Z");
  }
  function paint() {
    const cut = art.draw(screen, t);
    seek.value = t;
    $("time").value = clock(t);
    seek.setAttribute("aria-valuetext", clock(t) + " of " + clock(seq.total));
    if (current !== cut.index) {
      current = cut.index;
      for (const [i, b] of [...$("strip").children].entries()) b.setAttribute("aria-current", current === i);
      const description = cut.id === 2 ? ". " + m.soar.visited.map((id) => Sky.places[id][0]).join(", ") : "";
      screen.setAttribute("aria-label", Sky.shots[cut.id] + ". " + cut.caption + description);
      editor.focusShot?.(cut);
    }
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    hush();
    indicator();
  }
  function tick(now) {
    t = Sky.clamp((now - origin) / 1000, 0, seq.total);
    paint();
    if (t >= seq.total) pause();
    else frame = requestAnimationFrame(tick);
  }
  function play() {
    if (playing) return pause();
    if (t >= seq.total) t = 0;
    playing = true;
    sound();
    indicator();
    origin = performance.now() - t * 1000;
    frame = requestAnimationFrame(tick);
  }
  function move(time) {
    pause();
    t = Sky.clamp(time, 0, seq.total);
    paint();
    indicator();
  }
  function jump(i) {
    const cut = seq.cuts[Sky.clamp(i, 0, 5)];
    move(cut.start);
    editor.selectShot?.(cut);
  }
  function refresh(index, phase) {
    pause();
    seq = Sky.sequence(film);
    if (index != null) t = seq.cuts[index].start + seq.cuts[index].seconds * phase;
    t = Math.min(t, seq.total);
    seek.max = seq.total;
    $("length").value = clock(seq.total);
    for (const [i, cut] of seq.cuts.entries()) {
      let button = $("shot-" + (i + 1));
      if (!button) {
        button = document.createElement("button");
        button.id = "shot-" + (i + 1);
        const thumb = document.createElement("canvas");
        thumb.width = 288;
        thumb.height = 162;
        thumb.setAttribute("aria-hidden", "true");
        button.append(thumb, document.createElement("span"), document.createTextNode(""));
        button.onclick = () => jump(i);
        $("strip").append(button);
      }
      button.querySelector("span").textContent = pad(i + 1);
      button.lastChild.textContent = Sky.shots[cut.id];
      button.title = cut.seconds + " seconds · " + cut.caption;
      art.draw(button.firstChild, cut.start + cut.seconds * 0.37, true);
    }
    current = -1;
    paint();
    indicator();
  }
  function cinema() {
    const open = document.body.classList.toggle("cinema");
    $("expand").setAttribute("aria-pressed", open);
    $("expand").title = open ? "Exit cinema view (Esc)" : "Cinema view";
  }
  $("expand").onclick = cinema;
  $("film-play").onclick = screen.onclick = play;
  $("film-sound").onclick = () => {
    muted = !muted;
    indicator();
    if (playing) {
      sound();
      origin = performance.now() - t * 1000;
    }
  };
  seek.oninput = () => move(Number(seek.value));
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
    if (e.key === "Escape" && document.body.classList.contains("cinema")) cinema();
    if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      jump(current + (e.key === "ArrowRight" ? 1 : -1));
    }
    if (e.code === "Space" && !e.target.closest("button,a")) {
      e.preventDefault();
      play();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  // Canvas text uses the same local fonts even when opened via file://.
  const ready = Promise.allSettled([
    art.ready,
    document.fonts.load("100px Newsreader"),
    document.fonts.load("italic 100px Newsreader"),
    document.fonts.load('650 40px "DM Sans"'),
  ]).then(() => {
    refresh();
    editor.ready?.();
  });
  return { ready, art, refresh, score, pause, move, cut: () => Sky.at(seq, t) };
}
