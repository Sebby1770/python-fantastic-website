(() => {
  const $ = (id) => document.getElementById(id);
  const mission = window.deepfieldMission;
  const m = Sky.record(mission || Sky.sample);
  const key = "asteria.skyborne.film.v1";
  let prior = mission?.draft || mission?.film;
  if (!mission)
    try {
      prior = JSON.parse(localStorage.getItem(key));
    } catch {}
  const film = Sky.edit(m, prior),
    defaults = Sky.edit(m);
  const send = (type, value) => parent.postMessage({ type: "deepfield:" + type, stage: "film", value }, "*");
  const notify = (s) => {
    $("status").textContent = s;
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => ($("status").textContent = ""), 4700);
  };
  function saveDraft() {
    if (mission) send("draft", film);
    else
      try {
        localStorage.setItem(key, JSON.stringify(film));
      } catch {}
  }
  let selected = 0;
  Sky.places.forEach(([name], id) => $("landmark").add(new Option(name, id)));
  const shot = () => film.shots[film.order[selected]];
  function field(id, value) {
    if (document.activeElement !== $(id)) $(id).value = value;
  }
  function inspector() {
    const id = film.order[selected],
      s = shot(),
      fixed = id === 0 || id === 5;
    $("shot-number").textContent = "0" + (selected + 1);
    $("shot-name").textContent = Sky.shots[id];
    $("camera").hidden = id !== 2 || m.soar.track.length < 2;
    for (const mode of ["Chase", "Map"])
      $(mode.toLowerCase()).setAttribute("aria-pressed", s.plate === "Illustration" && film.camera === mode);
    field("caption", s.caption);
    field("duration", s.seconds);
    field("zoom", s.zoom);
    $("duration-num").value = s.seconds + " s";
    $("zoom-num").value = s.zoom + "%";
    $("reorder").hidden = fixed;
    $("earlier").disabled = selected <= 1;
    $("later").disabled = selected >= 4;
    $("plate-label").hidden = fixed || $("plate").length === 1;
    field("plate", s.plate);
    $("landmark-label").hidden = s.landmark == null || s.plate !== "Illustration";
    $("landmark-name").textContent = id === 0 ? "Opening and poster island" : "Postcard island";
    field("landmark", s.landmark);
    $("zoom-label").hidden = id === 2 || id === 4;
  }
  function tabs(useFilm) {
    player.pause();
    $("film-panel").hidden = !useFilm;
    $("shot-panel").hidden = useFilm;
    $("film-tab").setAttribute("aria-pressed", useFilm);
    $("shot-tab").setAttribute("aria-pressed", !useFilm);
  }
  const player = bindFilm(m, film, {
    notify,
    focusShot(cut) {
      selected = cut.index;
      inspector();
    },
    selectShot() {
      tabs(false);
    },
    ready() {
      for (const k of ["Flight", "Hangar", "Network"])
        if (player.art.images[k]) $("plate").add(new Option(k + " photo", k));
      for (const s of film.shots) if (!player.art.images[s.plate]) s.plate = "Illustration";
      inspector();
    },
  });
  function update(index, phase) {
    saveDraft();
    player.refresh(index, phase);
    $("wav").disabled = film.music === "Silent";
  }
  $("film-tab").onclick = () => tabs(true);
  $("shot-tab").onclick = () => tabs(false);
  $("film-title").value = film.title;
  $("film-author").value = film.author;
  $("transition").value = film.transition;
  $("music").value = film.music;
  $("wav").disabled = film.music === "Silent";
  $("credits").textContent = [mission ? m.name : "Sample flight", m.design.name, m.moon].join("   /   ");
  $("join").hidden = !!mission;
  const clean = (s, alt) => s.replace(/[\x00-\x1f]/g, " ").trim() || alt;
  for (const id of ["title", "author"]) {
    const input = $("film-" + id);
    input.oninput = () => {
      film[id] = clean(input.value, defaults[id]);
      update(0, 0);
    };
    input.onblur = () => (input.value = film[id]);
  }
  $("caption").oninput = () => {
    shot().caption = clean($("caption").value, defaults.shots[film.order[selected]].caption);
    update();
  };
  $("caption").onblur = () => ($("caption").value = shot().caption);
  for (const id of ["transition", "music"])
    $(id).onchange = () => {
      film[id] = $(id).value;
      update();
    };
  $("plate").onchange = () => {
    shot().plate = $("plate").value;
    update();
  };
  $("landmark").onchange = () => {
    const current = shot(),
      next = Number($("landmark").value);
    if (film.order[selected] === 3 && current.caption === Sky.places[current.landmark][0]) {
      current.caption = Sky.places[next][0];
    }
    current.landmark = next;
    update();
  };
  for (const mode of ["Chase", "Map"])
    $(mode.toLowerCase()).onclick = () => {
      shot().plate = "Illustration";
      film.camera = mode;
      update();
    };
  $("duration").oninput = () => {
    const current = player.cut();
    shot().seconds = Number($("duration").value);
    update(selected, current.phase);
  };
  $("zoom").oninput = () => {
    shot().zoom = Number($("zoom").value);
    update();
  };
  function move(by) {
    const to = selected + by;
    const a = film.order;
    [a[selected], a[to]] = [a[to], a[selected]];
    update(to, 0);
  }
  $("earlier").onclick = () => move(-1);
  $("later").onclick = () => move(1);
  $("reset-shot").onclick = () => {
    const id = film.order[selected];
    if (id === 2) film.camera = defaults.camera;
    film.shots[id] = { ...defaults.shots[id] };
    update(selected, 0);
  };
  function grade() {
    for (const b of $("grades").children) b.setAttribute("aria-pressed", b.textContent === film.grade);
  }
  for (const name of Sky.grades) {
    const b = document.createElement("button");
    const thumb = Scenery.swatch(name);
    thumb.setAttribute("aria-hidden", "true");
    b.append(thumb, name);
    b.onclick = () => {
      film.grade = name;
      grade();
      update();
    };
    $("grades").append(b);
  }
  grade();
  function download(blob, suffix) {
    const a = document.createElement("a");
    const slug =
      film.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "skyborne";
    a.download = slug + suffix;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 45000);
  }
  function complete() {
    saveDraft();
    if (mission) send("complete", { title: film.title, author: film.author });
  }
  function portable() {
    // Copy only the fixed playback shell. No injected head scripts, host
    // messages, project storage, editor widgets or network dependencies.
    const close = "<" + "/script>";
    const view = $("viewer").cloneNode(true);
    const strip = $("timeline").cloneNode(true);
    strip.querySelector("#strip").replaceChildren();
    strip.querySelector("#guide").textContent = "Select a shot to jump";
    view.querySelector("#expand").setAttribute("aria-pressed", "false");
    return [
      '<!doctype html><html lang="en"><' + 'head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<link rel="icon" href="data:,"><title>Skyborne</title>',
      $("style").outerHTML,
      '</head><body class="player"><div class="mark">',
      document.querySelector(".mark svg").outerHTML,
      '<div id="name"></div></div>',
      "<main>",
      view.outerHTML,
      strip.outerHTML,
      "</main>",
      $("licenses").outerHTML,
      '<script type="application/json" id="flight">',
      Sky.json(Sky.release(m, film)),
      close,
      $("core").outerHTML,
      '<script>const saved=JSON.parse(document.getElementById("flight").textContent);',
      'document.getElementById("name").textContent=document.title=saved.film.title;',
      "bindFilm(saved.data,saved.film);",
      close,
      "</body></html>",
    ].join("\n");
  }
  $("film-save").onclick = () => {
    player.pause();
    download(new Blob([portable()], { type: "text/html;charset=utf-8" }), ".html");
    complete();
    notify("Offline HTML film ready. Open it in a browser.");
  };
  $("film-poster").onclick = async () => {
    player.pause();
    await player.ready;
    player.art.poster().toBlob((blob) => {
      if (blob) {
        download(blob, "-poster.png");
        notify("Poster ready · 1800 × 2400 PNG");
      } else notify("Could not create the poster.");
    });
  };
  $("wav").onclick = () => {
    player.pause();
    download(SkyScore.wav(player.score()), "-score.wav");
    notify("Score ready · 48 kHz WAV");
  };
  $("film-video").onclick = async () => {
    player.pause();
    await player.ready;
    const config = { codec: "vp8", width: 1280, height: 720, framerate: 24, bitrate: 5000000 };
    const audio = film.music !== "Silent";
    const dialog = $("render"),
      progress = $("progress"),
      message = $("message");
    const ctrl = new AbortController();
    const save = $("save-webm");
    save.hidden = true;
    save.disabled = false;
    save.textContent = "Save WebM";
    $("cancel").hidden = false;
    progress.hidden = false;
    progress.value = 0;
    $("render-title").textContent = "Rendering your film";
    message.textContent = "Checking 720p video support…";
    $("cancel").textContent = "Cancel";
    $("cancel").onclick = () => dialog.close();
    dialog.oncancel = (e) => {
      if (save.disabled) e.preventDefault();
    };
    dialog.onclose = () => {
      ctrl.abort();
      save.onclick = null;
    };
    dialog.showModal();
    try {
      if (!window.VideoEncoder || !(await VideoEncoder.isConfigSupported(config)).supported)
        throw Error("This browser cannot encode VP8. Use Save film for offline playback.");
      if (audio && (!window.AudioEncoder || !(await AudioEncoder.isConfigSupported(AUDIO_CONFIG)).supported))
        throw Error("Opus audio is unavailable. Choose Silent for video only or Save film for the full score.");
      ctrl.signal.throwIfAborted();
      const { total } = Sky.sequence(film);
      const blob = await recordWebM(
        config,
        total,
        player.score(),
        (canvas, t) => player.art.draw(canvas, t),
        ctrl.signal,
        (f) => {
          progress.value = f * 100;
          message.textContent = "720p WebM   ·   " + Math.round(f * 100) + "%   ·   " + total + " seconds";
        },
      );
      // Encoding can outlive the original activation. A separate trusted
      // click keeps downloads available in sandboxed mission frames.
      progress.hidden = true;
      $("render-title").textContent = "Your film is ready";
      message.textContent =
        "720p WebM   ·   " + total + " seconds   ·   " + (blob.size / 1000000).toFixed(1) + " MB";
      $("cancel").textContent = "Discard";
      save.hidden = false;
      save.onclick = () => {
        download(blob, ".webm");
        save.disabled = true;
        save.textContent = "Saving…";
        $("cancel").hidden = true;
        // The hub may remove this iframe immediately on completion. Give
        // the browser time to start reading the object URL first.
        setTimeout(() => {
          dialog.close();
          notify("Film ready · 720p WebM");
          complete();
        }, 500);
      };
      save.focus();
    } catch (error) {
      if (ctrl.signal.aborted) return;
      $("render-title").textContent = "Video unavailable";
      progress.hidden = true;
      message.textContent = error.message + " Try a recent version of Chrome.";
      $("cancel").textContent = "Close";
    }
  };
})();
