(async () => {
  const root = document.querySelector("[data-story]");
  const get = key => root.querySelector(`[data-${key}]`);
  const all = key => root.querySelectorAll(`[data-${key}]`);
  const frame = get("frame");
  const viewer = get("viewer");
  const list = get("chapters");
  const status = get("status");
  const media = get("media");
  const picker = get("pin");
  const params = new URLSearchParams(location.search);
  const direct = ["worlds", "camera"].includes(params.get("view"));
  let template = direct ? params.get("view") : "worlds";
  let story = storyTemplate(template);
  let current = 0, selected = 0, ready = false, placing = false, saved = true;
  let db, autosave, assets, update, previousFocus, pending = false;
  const chapter = () => story.chapters[current];
  const pin = () => chapter().pins[selected];
  const two = n => String(n).padStart(2, "0");
  const filename = () => story.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "story";

  function notify(message) {
    status.textContent = message;
  }

  function openDraft() {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("asteria.stories", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("editor");
      open.onerror = open.onblocked = () => reject(new Error("Storage unavailable"));
      open.onsuccess = () => {
        db = open.result;
        const read = db.transaction("editor").objectStore("editor").get("draft");
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      };
    });
  }
  function store() {
    clearTimeout(autosave);
    if (!db || !pending) return;
    const failed = () => notify("Draft storage unavailable. Choose Save project to keep your changes.");
    try {
      const transaction = db.transaction("editor", "readwrite");
      transaction.onabort = failed;
      pending = false;
      transaction.objectStore("editor").put({ template, story: JSON.stringify(story) }, "draft");
    } catch { failed(); }
  }
  function modified() {
    saved = false;
    pending = true;
    clearTimeout(autosave);
    autosave = setTimeout(store, 350);
  }
  addEventListener("pagehide", store);

  function send() {
    clearTimeout(update);
    if (ready) frame.contentWindow.postMessage({
      type: "story-update", story: displayStory(story), index: current, placing,
    }, "*");
  }

  function expand(open) {
    viewer.classList.toggle("expanded", open);
    get("exit").hidden = !open;
    for (const item of document.querySelectorAll(".site-header,.site-footer,.story-header,.preview-head,.chapters-head,.inspector,.chapters,.story-help")) {
      item.inert = open;
    }
    if (open) {
      previousFocus = document.activeElement;
      frame.focus();
    } else {
      if (direct) history.replaceState(null, "", location.pathname);
      (previousFocus === document.body ? get("expand") : previousFocus)?.focus();
    }
  }

  // A single cached surface supplies every thumbnail. Defer expensive maps for
  // non-active planets until after the primary interactive preview is visible.
  const surface = document.createElement("canvas");
  const drawWorld = createWorldRenderer(surface, 256);
  function thumbnail(canvas, scene) {
    const ctx = canvas.getContext("2d");
    const angle = scene.angle / 180 * Math.PI;
    const paper = story.theme === "Paper";
    ctx.fillStyle = paper ? "#eee8df" : "#151722";
    ctx.fillRect(0, 0, 100, 100);
    canvas.style.background = ctx.fillStyle;
    if (scene.media === "photo") {
      const image = new Image();
      image.onload = () => {
        const scale = 100 / Math.min(image.width, image.height);
        const w = image.width * scale, h = image.height * scale;
        ctx.drawImage(image, (100 - w) / 2, (100 - h) / 2, w, h);
      };
      image.src = scene.photo;
    } else if (scene.media === "identity") {
      drawSculpture(ctx, story.brand, 50, 50, 40, angle, story.accent);
    } else {
      if (scene.media === "camera") drawCamera(surface, angle, 100, story.accent);
      else drawWorld(scene.media, angle, 100);
      ctx.drawImage(surface, -32, -32, 164, 164);
    }
  }

  function chapterList() {
    get("count").textContent = `Chapters / ${two(story.chapters.length)}`;
    get("add").disabled = get("duplicate").disabled = story.chapters.length >= STORY_LIMIT;
    get("remove").disabled = story.chapters.length === 1;
    const buttons = story.chapters.map((scene, index) => {
      const button = document.createElement("button");
      button.innerHTML = '<canvas aria-hidden="true" width="100" height="100"></canvas><span><b class="label"></b></span>';
      button.lastElementChild.firstElementChild.textContent = two(index + 1);
      button.lastElementChild.append(scene.title || scene.label || "Chapter");
      button.setAttribute("aria-pressed", String(index === current));
      button.addEventListener("click", () => {
        setCurrent(index);
        send();
      });
      setTimeout(() => {
        if (button.isConnected) thumbnail(button.firstElementChild, scene);
      }, 60 + 80 * index);
      return button;
    });
    list.replaceChildren(...buttons);
  }

  function place(value) {
    placing = value;
    get("place").textContent = placing ? "Cancel placement" : "Place on artwork";
    notify(placing ? "Select a spot inside the outlined artwork." : "");
    if (placing && matchMedia("(max-width: 910px)").matches) viewer.scrollIntoView({ block: "center" });
  }

  function points() {
    const pins = chapter().pins;
    selected = Math.min(selected, Math.max(0, pins.length - 1));
    picker.replaceChildren(...pins.map((p, i) => new Option(p.label || "Detail " + (i + 1), i)));
    if (!pins.length) picker.add(new Option("No hotspots"));
    picker.value = pins.length ? String(selected) : "No hotspots";
    picker.disabled = !pins.length;
    get("pin-controls").hidden = !pins.length;
    get("add-pin").disabled = pins.length >= 5;
    if (pin()) all("point").forEach(field => { field.value = pin()[field.dataset.point]; });
  }

  function destination() {
    const href = kitLink(story.href);
    get("destination").textContent = !story.cta.trim() ? "Add a label and a link to show a button on the final chapter."
      : !href ? "The button stays hidden until you enter an HTTPS, local HTTP or mailto destination."
      : href === KIT_EXAMPLE.href ? "Replace this sample email address before sharing." : "The final button will open your destination.";
  }

  function setCurrent(index) {
    current = index;
    selected = 0;
    if (placing) place(false);
    get("number").textContent = "Chapter " + two(current + 1);
    get("earlier").disabled = current === 0;
    get("later").disabled = current === story.chapters.length - 1;
    all("field").forEach(field => { field.value = chapter()[field.dataset.field]; });
    get("angle").textContent = chapter().angle + "°";
    media.value = chapter().media;
    media.querySelector('[value="photo"]').disabled = !chapter().photo;
    get("angle-box").hidden = chapter().media === "photo";
    get("alt-box").hidden = chapter().media !== "photo";
    get("clear").hidden = !chapter().photo;
    Array.from(list.children).forEach((button, i) => button.setAttribute("aria-pressed", String(i === current)));
    points();
  }

  function load(next, name, index = 0) {
    story = next;
    template = name;
    get("template").value = name;
    current = index;
    all("site").forEach(field => { field.value = story[field.dataset.site]; });
    destination();
    chapterList();
    setCurrent(index);
    send();
  }

  window.addEventListener("message", event => {
    if (event.source !== frame.contentWindow) return;
    const data = event.data;
    if (data?.type === "story-ready") {
      ready = true;
      get("loading").hidden = true;
      send();
    } else if (data?.type === "story-exit" && viewer.classList.contains("expanded")) {
      expand(false);
    } else if (ready && Number.isInteger(data?.index) && story.chapters[data.index]) {
      if (data.type === "story-active" && current !== data.index) {
        setCurrent(data.index);
      } else if (data.type === "story-place" && placing && data.index === current && pin() &&
          [data.x, data.y].every(n => Number.isInteger(n) && n >= 0 && n <= 100)) {
        pin().x = data.x;
        pin().y = data.y;
        place(false);
        points();
        modified();
        send();
      }
    }
  });

  for (const [id, label] of Object.entries(STORY_MEDIA)) media.add(new Option(label, id));
  all("tab").forEach(tab => tab.addEventListener("click", () => {
    if (placing) { place(false); send(); }
    all("tab").forEach(button => button.setAttribute("aria-pressed", String(button === tab)));
    all("panel").forEach(panel => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
  }));
  all("device").forEach(control => control.addEventListener("click", () => {
    viewer.dataset.size = control.dataset.device;
    all("device").forEach(button => button.setAttribute("aria-pressed", String(button === control)));
  }));
  get("expand").addEventListener("click", () => expand(true));
  get("exit").addEventListener("click", () => expand(false));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && viewer.classList.contains("expanded")) expand(false);
  });

  all("field").forEach(field => field.addEventListener("input", () => {
    const key = field.dataset.field;
    chapter()[key] = key === "angle" ? field.valueAsNumber : field.value;
    const item = list.children[current];
    if (key === "angle") {
      get("angle").textContent = chapter().angle + "°";
      thumbnail(item.firstElementChild, chapter());
    }
    if (key === "title") item.lastElementChild.lastChild.textContent = chapter().title || chapter().label || "Chapter";
    modified();
    clearTimeout(update);
    update = setTimeout(send, 60);
  }));
  all("site").forEach(field => field.addEventListener("input", () => {
    const key = field.dataset.site;
    story[key] = field.value;
    if (key === "theme" || key === "accent") chapterList();
    destination();
    modified();
    send();
  }));
  all("point").forEach(field => field.addEventListener("input", () => {
    const key = field.dataset.point;
    pin()[key] = field.type === "range" ? field.valueAsNumber : field.value;
    if (key === "label") picker.options[selected].textContent = field.value || "Detail " + (selected + 1);
    modified();
    send();
  }));
  picker.addEventListener("change", () => {
    selected = Number(picker.value);
    points();
  });
  get("add-pin").addEventListener("click", () => {
    const n = chapter().pins.length;
    chapter().pins.push({ label: "Detail " + (n + 1), note: "Describe this feature.", x: 50, y: 50 });
    selected = n;
    points();
    place(true);
    modified();
    send();
  });
  get("place").addEventListener("click", () => { place(!placing); send(); });
  get("delete-pin").addEventListener("click", () => {
    chapter().pins.splice(selected, 1);
    place(false);
    points();
    modified();
    send();
  });

  function changed(index) {
    current = index;
    chapterList();
    setCurrent(index);
    modified();
    send();
  }
  function move(delta) {
    const next = current + delta;
    const [item] = story.chapters.splice(current, 1);
    story.chapters.splice(next, 0, item);
    changed(next);
  }
  get("earlier").addEventListener("click", () => move(-1));
  get("later").addEventListener("click", () => move(1));
  get("add").addEventListener("click", () => {
    story.chapters.splice(current + 1, 0, storyChapter("New chapter", "identity"));
    changed(current + 1);
    get("tab").click();
    get("field").select();
  });
  get("duplicate").addEventListener("click", () => {
    story.chapters.splice(current + 1, 0, structuredClone(chapter()));
    changed(current + 1);
  });
  get("remove").addEventListener("click", () => {
    story.chapters.splice(current, 1);
    changed(Math.min(story.chapters.length - 1, current));
  });
  media.addEventListener("change", () => {
    chapter().media = media.value;
    changed(current);
  });
  get("upload").addEventListener("click", () => get("image").click());
  get("clear").addEventListener("click", () => {
    if (chapter().media === "photo") chapter().media = "identity";
    chapter().photo = chapter().alt = "";
    changed(current);
  });
  get("image").addEventListener("change", async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const target = chapter();
    let image;
    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 16000000) throw new Error();
      image = await createImageBitmap(file);
      const output = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      output.width = Math.max(1, Math.round(image.width * scale));
      output.height = Math.max(1, Math.round(image.height * scale));
      output.getContext("2d").drawImage(image, 0, 0, output.width, output.height);
      const data = output.toDataURL("image/webp", .88);
      if (data.length > 2800000) throw new Error();
      if (target !== chapter()) return;
      target.photo = data;
      target.alt = "";
      target.media = "photo";
      changed(current);
      notify("Image added. Describe it for readers who use screen readers.");
    } catch { notify("Choose a smaller PNG, JPEG or WebP up to 16 MB."); }
    finally { image?.close(); }
  });

  function canReplace() {
    return saved || confirm("Replace your current story? Save project first to keep a copy of your edits.");
  }
  get("template").addEventListener("change", event => {
    const selected = event.target.value;
    if (!canReplace()) {
      event.target.value = template;
      return;
    }
    load(storyTemplate(selected), selected);
    modified();
    saved = true;
    store();
    notify("");
  });
  get("open").addEventListener("click", () => get("file").click());
  get("file").addEventListener("change", async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > STORY_SIZE) throw new Error();
      const next = await readStory(await file.text());
      if (!canReplace()) return;
      load(next, "custom");
      modified();
      notify("Project opened.");
    } catch { notify("Open a valid Story, Motion or Launch kit JSON file up to 24 MB."); }
  });
  get("save").addEventListener("click", () => {
    downloadText(filename() + ".json", JSON.stringify(story, null, 2), "application/json");
    store();
    saved = true;
    notify("Editable project saved.");
  });
  get("export").addEventListener("click", () => {
    downloadText(filename() + ".html", storyHTML(story, assets), "text/html");
    notify("Your offline story is ready. Open the downloaded HTML in a browser.");
  });

  try {
    const draft = await openDraft().catch(() => null);
    const from = params.get("from");
    if (from === "motion" || from === "kit") {
      const source = sessionStorage.getItem(from === "motion" ? "asteria.motion.v1" : "asteria.launch.v1");
      story = await readStory(source);
      template = "custom";
      history.replaceState(null, "", location.pathname);
    } else if (!direct && draft) {
      story = await readStory(draft.story);
      template = draft.template;
      saved = JSON.stringify(story) === JSON.stringify(storyTemplate(template));
    }
  } catch { notify("Could not restore the previous project. Choose Open project to import your JSON."); }
  load(story, template);
  if (direct) expand(true);
  try {
    async function local(key) {
      const response = await fetch(root.dataset[key]);
      if (!response.ok) throw new Error();
      return key === "font" ? btoa(String.fromCharCode(...new Uint8Array(await response.arrayBuffer()))) : response.text();
    }
    const [font, css, license] = await Promise.all(["font", "reader", "license"].map(local));
    assets = { font, css, license };
    frame.srcdoc = storyHTML(story, assets, true);
    get("export").disabled = false;
  } catch {
    get("loading").textContent = "Preview assets unavailable. Reload the studio to try again.";
  }
})();
