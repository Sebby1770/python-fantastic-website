(async () => {
  const root = document.querySelector("[data-motion-studio]");
  const get = key => root.querySelector(`[data-${key}]`);
  const all = key => root.querySelectorAll(`[data-${key}]`);
  const canvas = get("film");
  const timeline = get("scenes");
  const dialog = get("exports");
  const status = get("status");
  const key = "asteria.motion.v1";
  const filename = () => (brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "asteria") + "-trailer";
  const duration = () => film.scenes.reduce((total, scene) => total + scene.seconds, 0);
  const start = index => film.scenes.slice(0, index).reduce((total, scene) => total + scene.seconds, 0);
  const current = () => film.scenes[active];
  let film, brand, active = -1, revision = 0, cancel;
  let draft = "", kit = "";
  if (!window.crypto?.subtle) {
    status.textContent = "Open this editor on HTTPS or localhost to enable Motion studio.";
    return;
  }

  try {
    draft = sessionStorage.getItem(key);
    kit = sessionStorage.getItem("asteria.launch.v1");
  } catch { /* File import and export still work when storage is blocked. */ }
  const fromKit = new URLSearchParams(location.search).get("from") === "kit";
  if (fromKit) history.replaceState(null, "", location.pathname);
  try {
    if (draft) film = readFilm(draft);
    if (kit && (!film || fromKit)) {
      const project = readProject(kit);
      if (!film || writeProject(project) !== writeProject(film.kit)) film = filmFromKit(project);
    }
  } catch { status.textContent = "Could not restore the last project. Open a saved JSON file to continue."; }
  film ??= filmFromKit(kitExample());
  await document.fonts.load('600 24px "DM Sans"').catch(() => {});
  brand = await motionIdentity(film.kit);

  function updateInspector(index) {
    active = index;
    const scene = current();
    get("number").textContent = `Scene ${String(index + 1).padStart(2, "0")} / ${String(film.scenes.length).padStart(2, "0")}`;
    get("earlier").disabled = index === 0;
    get("later").disabled = index === film.scenes.length - 1;
    get("remove").disabled = film.scenes.length === 1;
    get("add").disabled = film.scenes.length >= 8;
    get("text").value = scene.text;
    get("text").rows = scene.text.length > 65 ? 4 : 2;
    all("setting").forEach(control => { control.value = scene[control.dataset.setting]; });
    get("seconds").textContent = scene.seconds.toFixed(1) + " s";
    all("tone").forEach(button => {
      button.setAttribute("aria-pressed", String(scene.tone === button.dataset.tone));
      const [background, color] = brand.tones[button.dataset.tone];
      Object.assign(button.firstElementChild.style, { background, color });
    });
    Array.from(timeline.children).forEach((button, i) => button.setAttribute("aria-pressed", String(index === i)));
  }

  const player = createTransport(root, time => {
    const { index } = locateScene(film.scenes, time);
    if (index !== active) updateInspector(index);
    drawFilm(canvas, brand, film.scenes, time);
    canvas.setAttribute("aria-label", `Scene ${index + 1}, ${current().type}. ${current().text}`);
  }, () => film.sound && scoreFilm(brand, film.scenes));

  function saveDraft() {
    try { sessionStorage.setItem(key, writeFilm(film)); }
    catch { status.textContent = "Automatic saving is unavailable. Save project to keep your edits."; }
  }

  function thumbnail(index) {
    const scene = film.scenes[index];
    let button = timeline.children[index];
    if (!button) {
      button = document.createElement("button");
      button.innerHTML = '<canvas aria-hidden="true"></canvas><span><b></b><small></small></span>';
      button.addEventListener("click", () => player.jump(start(index) + .4 * film.scenes[index].seconds));
      timeline.append(button);
    }
    const preview = button.querySelector("canvas");
    const [width, height] = FRAME_SIZES[film.ratio];
    preview.width = width / 4;
    preview.height = height / 4;
    drawFilm(preview, brand, film.scenes, start(index) + scene.seconds * .4);
    button.querySelector("b").textContent = `0${index + 1}  ${scene.type}`;
    button.querySelector("small").textContent = scene.seconds.toFixed(1) + "s";
    button.setAttribute("aria-label", `Scene ${index + 1}, ${scene.type}, ${scene.seconds} seconds`);
  }

  function checkLink() {
    const link = kitLink(film.kit.copy.href);
    const warning = link === KIT_EXAMPLE.href
      ? "Replace the example email address before sharing."
      : !link ? "No active link. Use HTTPS, local HTTP or mailto." : "";
    get("link-info").textContent = warning;
    return warning;
  }

  function refresh(time = 0) {
    player.stop();
    const [width, height] = FRAME_SIZES[film.ratio];
    canvas.width = width;
    canvas.height = height;
    canvas.parentElement.dataset.ratio = film.ratio;
    all("ratio").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.ratio === film.ratio)));
    get("name").value = film.kit.copy.name;
    get("url").value = film.kit.copy.href;
    checkLink();
    get("style").value = film.kit.style;
    get("brand").textContent = brand.name || "Product identity";
    get("palette").replaceChildren(...brand.palette.map(color => {
      const swatch = document.createElement("span");
      swatch.style.background = color;
      return swatch;
    }));
    get("sound").setAttribute("aria-pressed", String(film.sound));
    get("sound").querySelector("span").textContent = film.sound ? "On" : "Off";
    get("seek").max = duration();
    while (timeline.children.length > film.scenes.length) timeline.lastChild.remove();
    film.scenes.forEach((_, i) => thumbnail(i));
    active = -1;
    player.jump(time);
    saveDraft();
  }

  async function updateBrand(next, time) {
    player.stop();
    const request = ++revision;
    const result = await motionIdentity(next.kit);
    if (request !== revision) return;
    brand = result;
    film = next;
    refresh(time);
  }

  function edit(field, value) {
    const scene = current();
    scene[field] = value;
    get("seek").max = duration();
    get("seconds").textContent = scene.seconds.toFixed(1) + " s";
    thumbnail(active);
    // Keep the playhead clear of the outgoing wipe while editing short scenes.
    const offset = Math.max(.32, Math.min(player.time - start(active), scene.seconds - .4));
    player.jump(start(active) + offset);
    saveDraft();
  }
  get("text").addEventListener("input", event => edit("text", event.target.value));
  all("setting").forEach(control => control.addEventListener("input", () => {
    edit(control.dataset.setting, control.type === "range" ? control.valueAsNumber : control.value);
  }));
  all("tone").forEach(button => button.addEventListener("click", () => {
    edit("tone", button.dataset.tone);
    updateInspector(active);
  }));
  all("ratio").forEach(button => button.addEventListener("click", () => {
    film.ratio = button.dataset.ratio;
    refresh(player.time);
  }));
  function move(delta) {
    const next = active + delta;
    [film.scenes[active], film.scenes[next]] = [film.scenes[next], current()];
    refresh(start(next) + .4);
  }
  get("earlier").addEventListener("click", () => move(-1));
  get("later").addEventListener("click", () => move(1));
  get("add").addEventListener("click", () => {
    film.scenes.splice(active + 1, 0, { ...current() });
    refresh(start(active + 1) + .4);
    get("text").select();
  });
  get("remove").addEventListener("click", () => {
    film.scenes.splice(active, 1);
    refresh(start(Math.min(active, film.scenes.length - 1)) + .4);
  });
  get("sound").addEventListener("click", () => {
    film.sound = !film.sound;
    refresh(player.time);
  });
  get("name").addEventListener("input", event => {
    const next = event.target.value;
    for (const scene of film.scenes) {
      if (scene.type === "Title" && scene.text === film.kit.copy.name) scene.text = next;
    }
    film.kit.copy.name = next;
    updateBrand(film, player.time);
  });
  get("style").addEventListener("change", event => {
    film.kit.style = event.target.value;
    updateBrand(film, player.time);
  });
  get("url").addEventListener("input", event => {
    film.kit.copy.href = event.target.value;
    brand.href = kitLink(event.target.value);
    checkLink();
    saveDraft();
  });
  root.querySelector('a[href*="from=motion"]').addEventListener("click", event => {
    try { sessionStorage.setItem(key, writeFilm(film)); }
    catch {
      event.preventDefault();
      status.textContent = "Use Save project, then open the JSON in Story studio.";
    }
  });
  get("save").addEventListener("click", () => downloadText(filename() + ".json", writeFilm(film), "application/json"));
  get("open").addEventListener("click", () => {
    player.stop();
    get("import").click();
  });
  get("import").addEventListener("change", async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 64000) throw new Error("Too large");
      const next = readFilm(await file.text());
      status.textContent = "";
      await updateBrand(next, 0);
    } catch { status.textContent = "Open a Motion project or launch kit project.json file. Your current film is unchanged."; }
  });

  function download(blob, ext) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename() + ext;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  const message = get("message");
  const video = get("video");
  get("export").addEventListener("click", async () => {
    player.stop();
    get("summary").textContent = `${canvas.width} × ${canvas.height}  /  ${film.scenes.length} scenes  /  ${duration().toFixed(1)} seconds`;
    message.textContent = film.scenes.some(s => s.type === "Action") ? checkLink() : "";
    video.disabled = true;
    dialog.showModal();
    let supported = false;
    try {
      const videoSupport = await VideoEncoder.isConfigSupported(videoConfig(film.ratio));
      supported = videoSupport.supported && (!film.sound || (await AudioEncoder.isConfigSupported(AUDIO_CONFIG)).supported);
    }
    catch { /* Downloadable HTML and PNG stay available. */ }
    get("support").textContent = supported
      ? (film.sound ? "24 fps with the original score." : "Silent VP8 video at 24 frames per second.")
      : "Encoding unavailable. Try Chrome or Edge, or export the HTML player.";
    video.disabled = !supported;
  });
  get("close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => cancel?.abort());
  get("cancel").addEventListener("click", () => cancel?.abort());
  get("poster").addEventListener("click", () => canvas.toBlob(blob => {
    if (blob) download(blob, ".png");
    else message.textContent = "This browser could not encode a PNG.";
  }));
  get("html").addEventListener("click", async () => {
    try {
      const [fontResponse, licenseResponse] = await Promise.all([fetch(root.dataset.font), fetch(root.dataset.license)]);
      if (!fontResponse.ok || !licenseResponse.ok) throw new Error("Font missing");
      const font = btoa(String.fromCharCode(...new Uint8Array(await fontResponse.arrayBuffer())));
      const html = portablePlayer(brand, film.scenes, film.ratio, font, await licenseResponse.text(), film.sound);
      downloadText(filename() + ".html", html, "text/html");
    } catch { message.textContent = "Could not embed the local font. Reload the studio and try again."; }
  });
  video.addEventListener("click", async () => {
    cancel = new AbortController();
    const meter = get("progress").querySelector("progress");
    meter.value = 0;
    get("progress").hidden = false;
    video.disabled = true;
    message.textContent = film.sound ? "Scoring the film…" : "Rendering…";
    try {
      const file = await renderVideo(brand, film, cancel.signal, fraction => {
        meter.value = fraction;
        message.textContent = `Rendering ${Math.floor(100 * fraction)}%`;
      });
      download(file, ".webm");
      message.textContent = "Video ready. Check your downloads.";
    } catch (error) {
      message.textContent = error.name === "AbortError" ? "Render cancelled." :
        "Could not encode the video. Try another browser or the HTML player.";
    } finally {
      cancel = null;
      get("progress").hidden = true;
      video.disabled = false;
    }
  });

  refresh();
})();
