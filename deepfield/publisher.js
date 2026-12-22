(() => {
  const $ = id => document.getElementById(id);
  const hub = window.deepfieldMission;
  document.body.classList.toggle("embedded", Boolean(hub));
  const mission = expedition(hub || exampleMission(), !hub);
  let draft;
  if (hub) draft = hub.draft;
  else {
    try { draft = JSON.parse(localStorage.getItem("asteria.deepfield")); }
    catch { /* Standalone file viewers can block storage. */ }
  }
  const edits = initialEdits(mission, draft);
  const defaults = initialEdits(mission);
  let current = edits.chapter;
  const viewer = document.querySelector(".viewer");
  const controls = document.querySelector(".chapters");
  const worlds = document.querySelectorAll("[data-world]");
  $("edition").append($("pages").content.cloneNode(true));
  const reader = editionReader($("edition"), applyEdits(mission, edits), select);
  const sources = [
    "The cover uses an artistic reconstruction. Your mission measurements are preserved in the following chapters.",
    "Period and depth come from the transit analysis. Holdout depth is reported only when the mission supplies it.",
    "The decoded message stays with the original observation. Add your interpretation to the field notes.",
    "Numbered markers follow the recorded surface positions. Add a personal note to each survey site.",
  ];

  function save() {
    if (hub) parent.postMessage({ type: "deepfield:draft", stage: "publish", value: edits }, "*");
    else {
      try { localStorage.setItem("asteria.deepfield", JSON.stringify(edits)); }
      catch { /* Editing and export remain available. */ }
    }
  }

  function redraw() {
    $("status").textContent = "";
    reader.show(current, applyEdits(mission, edits));
    worlds.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.world === edits.world)));
    controls.querySelector("i").dataset.world = edits.world;
    save();
  }

  function select(i) {
    current = edits.chapter = i;
    $("chapter").textContent = "0" + (i + 1) + " / " + mission.chapters[i].section;
    $("title-label").textContent = i === 0 ? "Journal title" : "Chapter title";
    $("title").value = edits.chapters[i].title;
    $("caption").value = edits.chapters[i].caption;
    $("author").value = edits.author;
    $("cover").hidden = i !== 0;
    $("landing").hidden = i !== 3 || !edits.notes.length;
    $("origin").textContent = mission.example ? "Synthetic sample" : "Mission record";
    $("explain").textContent = sources[i];
    Array.from(controls.children).forEach((button, n) => button.setAttribute("aria-pressed", String(n === i)));
    redraw();
  }

  mission.chapters.forEach((c, i) => {
    const button = document.createElement("button");
    const thumb = document.createElement(c.image ? "img" : "i");
    if (c.image) { thumb.src = c.image; thumb.alt = ""; }
    const label = document.createElement("span");
    label.innerHTML = "<b>0" + (i + 1) + "</b>";
    label.append(c.section);
    button.append(thumb, label);
    button.addEventListener("click", () => select(i));
    controls.append(button);
  });
  worlds.forEach(button => button.addEventListener("click", () => {
    edits.world = button.dataset.world;
    redraw();
  }));
  for (const id of ["title", "caption"]) {
    $(id).addEventListener("input", event => {
      edits.chapters[current][id] = event.target.value;
      redraw();
    });
  }
  $("author").addEventListener("input", event => { edits.author = event.target.value; redraw(); });
  $("reset").addEventListener("click", () => {
    edits.chapters[current] = { ...defaults.chapters[current] };
    if (!current) edits.author = defaults.author;
    select(current);
  });
  mission.chapters[3].sites.forEach((site, i) => $("site").add(new Option((i + 1) + ". " + site.name, i)));
  $("note").value = edits.notes[0] || "";
  $("site").addEventListener("change", () => {
    const i = Number($("site").value);
    $("note").value = edits.notes[i];
    reader.annotate(i);
  });
  $("note").addEventListener("input", event => {
    const i = Number($("site").value);
    edits.notes[i] = event.target.value;
    redraw();
    reader.annotate(i);
  });
  function expand(value) {
    viewer.classList.toggle("expanded", value);
    $("exit").hidden = !value;
    for (const section of document.querySelectorAll(".actions,.inspector,.chapters,.hub")) section.inert = value;
    if (value) $("exit").focus();
    else $("preview").focus();
  }
  $("preview").onclick = () => expand(true);
  $("exit").onclick = () => expand(false);
  document.addEventListener("keydown", event => {
    if (!document.querySelector("dialog[open]") && event.key === "Escape" && viewer.classList.contains("expanded")) expand(false);
  });

  function download(content, type, title, ext) {
    const file = new Blob([content], { type });
    const link = document.createElement("a");
    const basename = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "deepfield";
    link.download = basename + ext;
    link.href = URL.createObjectURL(file);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  $("project").onclick = () => {
    const project = asStoryProject(applyEdits(mission, edits));
    download(JSON.stringify(project, null, 2), "application/json", project.name, "-story.json");
    $("status").textContent = "Open this project in Story studio. The HTML export also includes audio and instrument readings.";
  };
  const journalAssets = () => ({
    style: $("reader-style").textContent, pages: $("pages").innerHTML,
    license: $("font-licenses").innerHTML,
  });
  $("download").onclick = () => {
    const book = applyEdits(mission, edits);
    const title = book.chapters[0].title;
    const html = portableExpedition(book, journalAssets());
    download(html, "text/html;charset=utf-8", title, "-journal.html");
    $("status").textContent = "Journal ready. Open the HTML file in a browser to explore offline.";
    if (hub) setTimeout(() => {
      parent.postMessage({ type: "deepfield:complete", stage: "publish", value: { title } }, "*");
    }, 200);
  };
  select(current);
  cinemaPlayer(() => applyEdits(mission, edits), film => {
    edits.film = film;
    save();
  }, book => {
    const html = portableExpedition(book, journalAssets(), true);
    download(html, "text/html;charset=utf-8", book.chapters[0].title, "-film.html");
  }, location.hash === "#cinema");
  exhibition(() => applyEdits(mission, edits), settings => {
    edits.exhibition = settings;
    save();
  }, book => {
    const html = portableExpedition(book, journalAssets(), "exhibition");
    download(html, "text/html;charset=utf-8", book.chapters[0].title, "-exhibition.html");
  }, location.hash === "#exhibition");
})();
