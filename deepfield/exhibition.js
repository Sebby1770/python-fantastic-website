/* This controller is shared by the publisher, portable journals and exhibitions.
   Mission values only enter the DOM as text, safe media or validated settings. */
function exhibition(getBook, saveSettings, savePlayer, startHere = false) {
  const dialog = document.createElement("dialog");
  dialog.id = "exhibition";
  dialog.setAttribute("aria-label", "Expedition exhibition");
  dialog.innerHTML = `
    <canvas id="gallery" tabindex="0" aria-label="Exhibition hall. Drag to turn. Arrow keys move between exhibits. Enter to inspect."></canvas>
    <header class="gallery-head">
      <div class="gallery-sign">
        <svg viewBox="0 0 52 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3">
          <circle cx="26" cy="24" r="17"/><circle cx="26" cy="24" r="13"/>
          <ellipse cx="26" cy="24" rx="26" ry="8" transform="rotate(-33 26 24)"/>
          <circle cx="44" cy="8" r="3" fill="currentColor"/>
        </svg>
        <div><small>Deepfield &nbsp; / &nbsp; Exhibition</small><strong id="gallery-name"></strong></div>
      </div>
      <div class="gallery-tools">
        <button id="ambience" aria-label="Ambient sound" aria-pressed="false" title="Ambient sound">
          <svg viewBox="0 0 24 20" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true">
            <path d="M2 8v4M7 4v12M12 1v18M17 5v10M22 8v4"/>
          </svg><span>Sound</span>
        </button>
        <button id="curate" aria-label="Curate exhibition" aria-controls="curator" aria-expanded="false" title="Lighting and tour settings">
          <svg viewBox="0 0 24 20" stroke="currentColor" stroke-width="1.65" fill="none" aria-hidden="true">
            <path d="M1 5h6m5 0h11M1 15h12m5 0h5"/><circle cx="9.5" cy="5" r="2.5"/><circle cx="15.5" cy="15" r="2.5"/>
          </svg><span>Curate</span>
        </button>
        <button id="save-exhibition" aria-label="Save exhibition HTML"><span>Save exhibition</span> ↓</button>
        <button id="leave" aria-label="Back to journal" title="Back to journal">×</button>
      </div>
    </header>
    <button class="room-prev" aria-label="Previous exhibit">←</button>
    <button class="room-next" aria-label="Next exhibit">→</button>
    <div class="gallery-base">
      <div class="gallery-feature">
        <div class="gallery-caption" aria-live="polite" aria-atomic="true">
          <small id="room-no"></small><h2 id="room-title"></h2><p id="room-summary"></p>
        </div>
        <div class="gallery-actions">
          <button id="inspect" aria-controls="provenance" aria-expanded="false">Inspect ↗</button>
          <button id="tour" aria-pressed="false">▶ Guided tour</button>
        </div>
      </div>
      <nav id="exhibits" aria-label="Exhibits"></nav>
    </div>
    <div id="gallery-status" role="status"></div>
    <aside id="museum-panel" hidden>
      <button id="close-panel" aria-label="Close details">×</button>
      <section id="provenance" hidden>
        <small id="item-kind"></small>
        <h3 id="item-name"></h3>
        <p id="item-description"></p>
        <dl id="item-data"></dl>
        <audio id="reception" aria-label="Radio recording" controls hidden></audio>
        <button id="enlarge" hidden>View full observation ↗</button>
        <div id="item-list"></div>
        <div id="pose">
          <label>Rotate object<input type="range" id="orbit-angle" min="-180" max="180" value="0"></label>
          <label>Table tilt<input type="range" id="table-tilt" min="20" max="75" value="37"></label>
        </div>
        <div class="inspect-nav"><button id="item-prev">← Previous</button><button id="item-next">Next →</button></div>
      </section>
      <section id="curator" hidden>
        <small>Exhibition design</small>
        <h3>Curate</h3>
        <label>Exhibition name<input id="show-title" maxlength="70" placeholder="Moonfall"></label>
        <label>Gallery light<select id="lighting">
          <option>Dusk</option><option>Glacier</option><option>Solstice</option></select></label>
        <label>Open on<select id="first-item"></select></label>
        <label>Tour pace<select id="tour-duration"><option value="7">7 seconds per stop</option>
          <option value="12">12 seconds per stop</option><option value="20">20 seconds per stop</option></select></label>
        <label class="still-choice"><input type="checkbox" id="still-world"> Pause object motion</label>
        <button id="gallery-photo">Save view as PNG ↓</button>
        <p id="save-help">Save the exhibition to share your gallery as one offline HTML file, including the film and journal.</p>
        <p>Drag to turn, scroll to move closer, or use the arrow keys. Select an object to inspect it. Press Escape to return.</p>
      </section>
    </aside>
    <div class="gallery-image" hidden>
      <button id="close-observation">Close ×</button>
      <img alt="">
    </div>
  `;
  document.body.append(dialog);
  const $ = (id) => dialog.querySelector("#" + id);
  const canvas = $("gallery"),
    panel = $("museum-panel"),
    audio = $("reception"),
    nav = $("exhibits");
  const lightbox = dialog.querySelector(".gallery-image");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = 2 * Math.PI;
  const cam = {
    active: 0,
    yaw: 0,
    walk: 0,
    center: 0.5,
    horizon: 0.4,
    rotation: 0,
    time: 0,
    tilt: 0.64577,
    selected: -1,
  };
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  let book,
    items,
    renderer,
    direction,
    destination,
    step,
    last,
    frames,
    tourTime = 0,
    tourStops = 0;
  let inspecting = false,
    touring = false,
    hold,
    narrow = false,
    volume,
    context,
    lastChord = -1;
  let flashTimer, updateFlight;
  const audible = () => $("ambience").getAttribute("aria-pressed") === "true";

  function notify(message) {
    $("gallery-status").textContent = message;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => ($("gallery-status").textContent = ""), 3500);
  }
  // A quiet room tone with one chord per exhibit. The five receiver notes
  // supply the melody when a transmission was answered.
  function chord() {
    if (!audible() || !context || !dialog.open) return;
    const now = context.currentTime;
    lastChord = now;
    const motif = book.chapters[2].contact?.notes || [0, 2, 4, 3, 1];
    const bass = [0, -5, -2, 3, 5, 0, -4][cam.active];
    for (let i = 0; i < 8; i++) {
      const osc = context.createOscillator(),
        gain = context.createGain();
      const note = i < 3 ? bass + [-12, 0, 7][i] : [12, 14, 16, 19, 21, 24, 26, 28][motif[i - 3]];
      const start = now + (i < 3 ? i * 0.14 : (i - 2) * 0.87),
        end = start + (i < 3 ? 8 : 2.75);
      osc.frequency.value = 110 * 2 ** (note / 12);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(i < 3 ? 0.075 : 0.036, start + (i < 3 ? 1.65 : 0.075));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain).connect(volume);
      osc.start(start);
      osc.stop(end);
    }
  }
  function silence() {
    $("ambience").setAttribute("aria-pressed", "false");
    if (context) context.close().catch(() => {});
    context = volume = null;
  }
  $("ambience").onclick = () => {
    if (audible()) {
      if (touring) audio.pause();
      return silence();
    }
    try {
      context = new AudioContext();
      context.resume().catch(() => notify("Enable audio in your browser to hear the gallery."));
      volume = context.createGain();
      volume.connect(context.destination);
      $("ambience").setAttribute("aria-pressed", "true");
      chord();
    } catch {
      silence();
      notify("Ambient audio is unavailable in this browser.");
    }
  };
  audio.onplay = () => {
    if (volume) volume.gain.value = 0.12;
  };
  audio.onpause = () => {
    if (volume) volume.gain.value = 1;
  };
  function configure() {
    rootTitle();
    cam.light = direction.light;
    dialog.dataset.color = cam.light;
    book.exhibition = { ...direction };
    saveSettings?.({ ...direction });
  }
  function rootTitle() {
    $("gallery-name").textContent = direction.title.trim() || "Moonfall";
  }
  function roomDetails() {
    const item = items[cam.active];
    $("item-kind").textContent = "0" + (cam.active + 1) + "   /   " + item.label;
    $("item-name").textContent = item.title;
    $("item-description").textContent = item.caption;
    $("item-data").replaceChildren(
      ...item.facts.map(([label, value]) => {
        const row = document.createElement("div");
        const dt = document.createElement("dt"),
          dd = document.createElement("dd");
        dt.textContent = label;
        dd.textContent = value;
        row.append(dt, dd);
        return row;
      }),
    );
    const recording = item.id === "receiver" && book.chapters[2].audio;
    audio.pause();
    audio.hidden = !recording;
    if (recording) audio.src = recording;
    else audio.removeAttribute("src");
    $("enlarge").hidden = !item.photo;
    const list = $("item-list");
    list.replaceChildren(
      ...item.list.map((text) => {
        const p = document.createElement("p");
        p.textContent = text;
        return p;
      }),
    );
    if (item.id === "terrain" && item.photo && item.list.length) {
      const label = document.createElement("label"),
        sites = document.createElement("select");
      sites.id = "specimen";
      const note = document.createElement("p");
      label.textContent = "Survey marker";
      const records = [...book.chapters[3].samples, ...book.chapters[3].sites];
      records.forEach(({ name }, i) => sites.add(new Option(i + 1 + " · " + name, i)));
      sites.value = String(cam.location);
      sites.onchange = () => {
        cam.location = Number(sites.value);
        note.textContent = item.list[cam.location];
      };
      sites.onchange();
      label.append(sites);
      list.replaceChildren(label, note);
    }
    if (item.id === "flight" && book.chapters[2].flight.track) {
      const track = book.chapters[2].flight.track;
      const label = document.createElement("label"),
        slider = document.createElement("input");
      label.textContent = "Flight recorder";
      slider.type = "range";
      slider.min = 0;
      slider.max = track.length - 1;
      slider.id = "waypoint";
      const sample = document.createElement("output");
      const replay = document.createElement("button");
      replay.textContent = "Replay route ↻";
      replay.id = "replay-route";
      replay.onclick = () => {
        cam.waypoint = null;
        cam.time = 0;
      };
      slider.oninput = () => {
        cam.waypoint = Number(slider.value);
      };
      label.append(slider, sample);
      list.append(label, replay);
      updateFlight = () => {
        const index = cam.waypoint ?? Math.floor(((cam.time * 0.115) % 1) * track.length);
        if (sample.dataset.index === String(index)) return;
        slider.value = index;
        sample.dataset.index = index;
        sample.textContent =
          index +
          1 +
          " / " +
          track.length +
          "    ·    XYZ  " +
          track[index].map((n) => n.toFixed(1)).join("  ");
      };
    } else updateFlight = null;
    if (item.id === "outpost") {
      const label = document.createElement("label");
      label.textContent = "Locate a module";
      const options = document.createElement("select");
      options.id = "module";
      options.add(new Option("Entire outpost", "-1"));
      book.chapters[3].outpost.modules.forEach((module, i) => {
        const where = Math.round(module.x * 100) + "%, " + Math.round(module.y * 100) + "%";
        options.add(new Option(i + 1 + " · " + module.type + " · " + where, i));
      });
      options.value = String(cam.selected);
      options.onchange = () => {
        cam.selected = Number(options.value);
      };
      label.append(options);
      list.append(label);
    }
    $("pose").hidden = !["outpost", "moon", "planet", "flight"].includes(item.id);
    $("table-tilt").parentElement.hidden = item.id !== "outpost";
    panel.scrollTop = 0;
  }
  function caption() {
    const item = items[cam.active];
    $("room-no").textContent =
      "0" +
      (cam.active + 1) +
      "  /  0" +
      items.length +
      "   ·   " +
      item.label +
      "   ·   " +
      (book.example ? "Sample" : "Simulation");
    $("room-title").textContent = item.title;
    const text = item.facts
      .slice(0, 2)
      .map(([label, value]) => label + " " + value)
      .join("    ·    ");
    $("room-summary").textContent = touring
      ? item.caption
      : item.id === "planet" && book.author
        ? "An expedition by " + book.author
        : text;
    canvas.setAttribute(
      "aria-label",
      item.title + ". Drag to turn. Arrow keys to explore. Enter to inspect.",
    );
    Array.from(nav.children).forEach((b, i) => b.setAttribute("aria-current", String(cam.active === i)));
    const active = nav.children[cam.active];
    if (active) nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }
  function tour(value) {
    if (touring && !value) audio.pause();
    touring = value;
    tourTime = 0;
    tourStops = 0;
    $("tour").setAttribute("aria-pressed", String(value));
    $("tour").textContent = value ? "Ⅱ Pause tour" : "▶ Guided tour";
    dialog.classList.toggle("touring", value);
    caption();
  }
  function select(index, manual = true, initial = false) {
    if (manual) tour(false);
    cam.active = ((index % items.length) + items.length) % items.length;
    const target = cam.active * step;
    destination = target + tau * Math.round((cam.yaw - target) / tau);
    if (initial || motion.matches) cam.yaw = destination;
    cam.selected = -1;
    cam.location = 0;
    cam.waypoint = null;
    cam.rotation = 0;
    $("orbit-angle").value = "0";
    caption();
    if (inspecting) roomDetails();
    if (touring && audible() && items[cam.active].id === "receiver" && book.chapters[2].audio) {
      audio.src = book.chapters[2].audio;
      audio.play().catch(() => notify("Inspect the radio to play the recording."));
    } else audio.pause();
    if (audible() && context.currentTime - lastChord > 2.5) chord();
  }
  function showPanel(id) {
    tour(false);
    inspecting = cam.inspect = id === "provenance";
    const editing = id === "curator";
    $("provenance").hidden = !inspecting;
    $("curator").hidden = !editing;
    $("inspect").setAttribute("aria-expanded", String(inspecting));
    $("curate").setAttribute("aria-expanded", String(editing));
    dialog.classList.toggle("expanded-info", Boolean(id));
    panel.hidden = !id;
    if (inspecting) roomDetails();
    else {
      audio.pause();
      cam.selected = -1;
    }
    panel.scrollTop = 0;
    if (id) $("close-panel").focus({ preventScroll: true });
    else canvas.focus({ preventScroll: true });
  }
  function open() {
    if (dialog.open) return;
    book = getBook();
    items = collection(book);
    direction = gallerySettings(book.exhibition);
    step = tau / items.length;
    for (const sound of document.querySelectorAll(".book audio")) sound.pause();
    dialog.dataset.color = cam.light = direction.light;
    cam.yaw = cam.walk = cam.time = cam.rotation = 0;
    cam.center = 0.5;
    cam.horizon = 0.387;
    cam.selected = -1;
    cam.tilt = (37 * Math.PI) / 180;
    $("table-tilt").value = "37";
    $("still-world").checked = motion.matches;
    $("lighting").value = direction.light;
    $("show-title").value = direction.title;
    $("tour-duration").value = direction.duration;
    $("first-item").replaceChildren(...items.map((e) => new Option(e.label, e.id)));
    const first = Math.max(
      0,
      items.findIndex((e) => e.id === direction.first),
    );
    $("first-item").value = items[first].id;
    rootTitle();
    $("save-exhibition").hidden = $("save-help").hidden = !savePlayer;
    nav.replaceChildren(
      ...items.map(({ id, label }, i) => {
        const b = document.createElement("button"),
          n = document.createElement("span");
        b.dataset.exhibit = id;
        n.textContent = "0" + (i + 1);
        b.append(n, label);
        b.onclick = () => select(i);
        return b;
      }),
    );
    renderer = museumHall(canvas, book, items);
    dialog.showModal();
    resize();
    select(first, true, true);
    last = performance.now();
    tick(last);
    canvas.focus({ preventScroll: true });
  }
  function resize() {
    if (!dialog.open) return;
    const width = dialog.clientWidth,
      height = dialog.clientHeight;
    const dpr = Math.min(2, devicePixelRatio, 2160 / width, 1800 / height);
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    cam.narrow = narrow = width <= 740 && height > width;
    caption();
  }
  function tick(now) {
    if (!dialog.open) return;
    const dt = clamp((now - last) / 1000, 0, 0.095);
    last = now;
    if (!document.hidden) {
      if (!$("still-world").checked && !hold) cam.time += dt;
      if (touring) {
        tourTime += dt;
        if (tourTime >= direction.duration) {
          if (++tourStops === items.length) {
            tour(false);
            notify("Tour complete. Select any exhibit to explore further.");
          } else {
            tourTime = 0;
            select(cam.active + 1, false);
          }
        }
        dialog.style.setProperty("--through", Math.min(100, (tourTime / direction.duration) * 100) + "%");
      }
      const blend = motion.matches ? 1 : 1 - Math.exp(-6 * dt);
      if (!hold) cam.yaw += (destination - cam.yaw) * blend;
      const x = panel.hidden || narrow ? 0.5 : (1 - panel.offsetWidth / dialog.clientWidth) * 0.5;
      const y = narrow ? (panel.hidden ? 0.385 : 0.274) : 0.387;
      cam.center += (x - cam.center) * blend;
      cam.horizon += (y - cam.horizon) * blend;
      const depth = inspecting
        ? narrow
          ? -1
          : 1.8
        : touring && !$("still-world").checked
          ? 1.26 * Math.sin((tourTime / direction.duration) * Math.PI)
          : 0;
      const view = { ...cam, walk: clamp(cam.walk + depth, -3.5, 3.65) };
      if (!panel.hidden && narrow) view.walk = Math.min(view.walk, -1);
      // Reduced motion avoids the camera's automatic push-in during tours.
      if (motion.matches && touring) view.walk = cam.walk;
      if (inspecting) updateFlight?.();
      renderer.draw(view);
      if (audible() && context.currentTime - lastChord > 6.5) chord();
    }
    frames = requestAnimationFrame(tick);
  }
  function move(by) {
    select(cam.active + by);
  }
  $("item-prev").onclick = dialog.querySelector(".room-prev").onclick = () => move(-1);
  $("item-next").onclick = dialog.querySelector(".room-next").onclick = () => move(1);
  $("inspect").onclick = () => showPanel("provenance");
  $("curate").onclick = () => showPanel($("curator").hidden ? "curator" : null);
  $("close-panel").onclick = () => showPanel(null);
  $("tour").onclick = () => tour(!touring);
  $("leave").onclick = () => dialog.close();
  $("orbit-angle").oninput = (event) => {
    cam.rotation = (Number(event.target.value) * Math.PI) / 180;
  };
  $("table-tilt").oninput = (event) => {
    cam.tilt = (Number(event.target.value) * Math.PI) / 180;
  };
  $("show-title").oninput = (event) => {
    direction.title = event.target.value;
    configure();
  };
  $("lighting").onchange = (event) => {
    direction.light = event.target.value;
    configure();
  };
  $("first-item").onchange = (event) => {
    direction.first = event.target.value;
    select(event.target.selectedIndex);
    configure();
  };
  $("tour-duration").onchange = (event) => {
    direction.duration = Number(event.target.value);
    configure();
  };
  $("save-exhibition").onclick = () => {
    savePlayer?.(book);
    notify("Exhibition saved. Open the HTML file in your browser.");
  };
  $("gallery-photo").onclick = () => {
    const filename = "moonfall-" + items[cam.active].id + ".png";
    const shot = document.createElement("canvas");
    shot.width = 1920;
    shot.height = 1080;
    // Use the already loaded observation images, without moving the visitor.
    const oldW = canvas.width,
      oldH = canvas.height;
    canvas.width = shot.width;
    canvas.height = shot.height;
    renderer.draw({ ...cam, center: 0.5, horizon: 0.47, narrow: false });
    const ctx = shot.getContext("2d");
    ctx.drawImage(canvas, 0, 0);
    canvas.width = oldW;
    canvas.height = oldH;
    ctx.fillStyle = "#fff4dd";
    ctx.font = "500 68px DM Sans, sans-serif";
    ctx.fillText(items[cam.active].title, 78, 978, 1650);
    ctx.font = "23px monospace";
    ctx.fillStyle = "#f6dec6";
    ctx.fillText(
      $("gallery-name").textContent.toUpperCase() + "   /   " + $("room-no").textContent.toUpperCase(),
      80,
      1030,
      1650,
    );
    shot.toBlob((blob) => {
      if (!blob) {
        notify("Could not save this view.");
        return;
      }
      const link = document.createElement("a");
      link.download = filename;
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 15000);
    });
  };
  $("enlarge").onclick = () => {
    const img = lightbox.querySelector("img"),
      e = items[cam.active];
    img.src = e.photo;
    img.alt = e.title;
    lightbox.hidden = false;
    $("close-observation").focus();
  };
  function dismiss() {
    if (!lightbox.hidden) {
      lightbox.hidden = true;
      $("enlarge").focus();
    } else if (!panel.hidden) showPanel(null);
    else dialog.close();
  }
  $("close-observation").onclick = dismiss;
  dialog.oncancel = (e) => {
    e.preventDefault();
    dismiss();
  };
  dialog.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      dismiss();
      return;
    }
    if (e.target.closest("select, input, audio") || !lightbox.hidden) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      move(e.key === "ArrowLeft" ? -1 : 1);
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      cam.walk = clamp(cam.walk + (e.key === "ArrowUp" ? 0.74 : -0.74), -3.5, 3.65);
    }
    if (e.target === canvas && e.key === "Enter") {
      e.preventDefault();
      showPanel(inspecting ? null : "provenance");
    }
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    cam.walk = clamp(cam.walk - e.deltaY * 0.007, -3.5, 3.65);
  };
  canvas.onpointerdown = (e) => {
    if (hold) return;
    canvas.setPointerCapture(e.pointerId);
    hold = { x: e.clientX, y: e.clientY, yaw: cam.yaw, rotation: cam.rotation, id: e.pointerId };
  };
  canvas.onpointermove = (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    const dx = e.clientX - hold.x;
    if (Math.abs(dx) < 5 && !hold.drag) return;
    hold.drag = true;
    if (touring) tour(false);
    if (inspecting && !$("pose").hidden) {
      cam.rotation = hold.rotation + (dx * 6) / canvas.clientWidth;
      $("orbit-angle").value = (Math.atan2(Math.sin(cam.rotation), Math.cos(cam.rotation)) * 180) / Math.PI;
    } else cam.yaw = hold.yaw - (dx * step * 2.78) / canvas.clientWidth;
  };
  canvas.onpointerup = (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    if (hold.drag) {
      if (!inspecting || $("pose").hidden) select(Math.round(cam.yaw / step));
    } else {
      const hit = renderer.pick(
        (e.clientX / canvas.clientWidth) * canvas.width,
        (e.clientY / canvas.clientHeight) * canvas.height,
      );
      if (hit?.location !== undefined) {
        $("specimen").value = String(hit.location);
        $("specimen").onchange();
      } else if (hit?.module !== undefined) {
        cam.selected = hit.module;
        if (!inspecting) showPanel("provenance");
        $("module").value = String(cam.selected);
      } else if (hit) {
        if (hit.i === cam.active) showPanel("provenance");
        else select(hit.i);
      }
    }
    hold = null;
  };
  canvas.onlostpointercapture = () => {
    hold = null;
  };
  dialog.onclose = () => {
    cancelAnimationFrame(frames);
    hold = null;
    silence();
    audio.pause();
    lightbox.hidden = true;
    showPanel(null);
    renderer = null;
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && dialog.open) {
      audio.pause();
      silence();
    }
  });
  const observer = new ResizeObserver(resize);
  observer.observe(dialog);
  document.getElementById("visit").onclick = open;
  if (startHere) open();
}
