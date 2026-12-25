(() => {
  const $ = (id) => document.getElementById(id);
  const mission = window.deepfieldMission;
  const data = Sea.record(mission || Sea.sample);
  const key = "asteria.singing-sea.v1";
  let prior = mission?.draft;
  if (mission && !prior && mission.book)
    prior = { pages: [{ title: mission.book.title }], author: mission.book.author };
  if (!mission)
    try {
      prior = JSON.parse(localStorage.getItem(key));
    } catch {
      /* Files may be opened in a private context. */
    }
  const state = Sea.edit(data, prior);
  const send = (type, value) => parent.postMessage({ type: "deepfield:" + type, stage: "book", value }, "*");
  const reader = bindBook(data, state, {
    edit: true,
    embedded: !!mission,
    save(draft) {
      if (mission) send("draft", draft);
      else
        try {
          localStorage.setItem(key, JSON.stringify(draft));
        } catch {
          /* Download remains available. */
        }
    },
  });
  document.querySelector(".controls").append($("author-tools").content.cloneNode(true));
  const defaults = Sea.edit(data);
  let work;
  function select(page) {
    work.page = page;
    $("choose").value = page;
    $("title-label").textContent = page === 0 ? "Book title" : "Chapter title";
    $("book-title").value = work.pages[page].title;
    $("book-text").value = work.pages[page].body;
    for (const b of $("themes").children)
      b.setAttribute("aria-pressed", String(b.textContent === work.theme));
  }
  Sea.pageNames.forEach((name, i) => $("choose").add(new Option("0" + (i + 1) + "  ·  " + name, i)));
  Sea.themes.forEach((name) => {
    const b = document.createElement("button");
    const p = Pen.palette(name);
    b.type = "button";
    b.textContent = name;
    b.style.setProperty("--ocean", "linear-gradient(" + p[4] + "," + p[6] + " 60%," + p[8] + ")");
    b.onclick = () => {
      work.theme = name;
      select(work.page);
    };
    $("themes").append(b);
  });
  $("choose").onchange = (e) => select(Number(e.target.value));
  $("book-title").oninput = (e) => {
    work.pages[work.page].title = e.target.value;
  };
  $("book-text").oninput = (e) => {
    work.pages[work.page].body = e.target.value;
  };
  $("edit-book").onclick = () => {
    reader.pauseTour();
    work = Sea.edit(data, state);
    select(state.page);
    $("book-author").value = work.author;
    $("book-dedication").value = work.dedication;
    $("editor").showModal();
    $("editor").scrollTop = 0;
  };
  $("restore").onclick = () => {
    work.pages[work.page] = { ...defaults.pages[work.page] };
    select(work.page);
  };
  $("discard").onclick = () => $("editor").close();
  $("apply-book").onclick = () => {
    work.author = $("book-author").value;
    work.dedication = $("book-dedication").value;
    Object.assign(state, Sea.edit(data, work));
    reader.refresh();
    $("editor").close();
  };

  // Serialize an allowlisted reader and a fresh record, never the live editor
  // or a parent project's script injected into the head of this document.
  function exportHTML() {
    const parts = [
      '<!doctype html><html lang="en"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>The Singing Sea</title><link rel="icon" href="data:,">',
      $("ink").outerHTML,
      "</head><body>",
      $("shell").outerHTML,
      $("licenses").outerHTML,
      '<script type="application/json" id="story">',
      Sea.json({ data, draft: state }),
      "<" + "/script>",
      $("core").outerHTML,
      '<script>const saved=JSON.parse(document.getElementById("story").textContent);',
      "bindBook(saved.data,saved.draft);<" + "/script></body></html>",
    ];
    return parts.join("\n");
  }
  $("save-book").onclick = () => {
    const file = URL.createObjectURL(new Blob([exportHTML()], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = file;
    const summary = Sea.output(state);
    a.download =
      (summary.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "ocean-story") + ".html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(file), 45000);
    if (mission) {
      send("draft", state);
      send("complete", summary);
    } else reader.announce("Open the downloaded HTML to read or print the book offline.");
  };
})();
