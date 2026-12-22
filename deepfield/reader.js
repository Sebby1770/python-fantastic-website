/* Runs in both the authoring surface and the exported journal. */
function editionReader(container, initial, change) {
  const el = selector => container.querySelector(selector);
  const canvas = el(".planet");
  const render = createWorldRenderer(canvas);
  const stars = el(".stars");
  const image = el(".picture img");
  const audio = el("audio");
  const panel = el(".annotation");
  const lightbox = el(".lightbox");
  const book = el(".book");
  let data = initial, page = -1, rotation = 0, hold, frame = 0, previous;
  const chapter = () => data.chapters[page];
  if (!change) {
    const watch = document.createElement("button");
    watch.id = "watch";
    watch.textContent = "▶ Play film";
    const visit = document.createElement("button");
    visit.id = "visit";
    visit.textContent = "Exhibition ↗";
    el(".mast").append(watch, visit);
  }
  function paint() {
    if (page !== 0 || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const size = Math.max(220, Math.min(890, Math.round(el(".sphere").clientWidth * Math.min(2, devicePixelRatio + .5))));
      render(data.world, rotation + (data.seed % 360) * Math.PI / 180, size);
    });
  }
  function background() {
    let seed = data.seed;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const ctx = stars.getContext("2d");
    stars.width = Math.min(2680, Math.ceil(book.clientWidth * 1.5));
    stars.height = Math.min(1900, Math.ceil(book.clientHeight * 1.5));
    for (let j = 0; j < stars.width * stars.height / 1200; j++) {
      const x = rand() * stars.width, y = rand() * stars.height;
      const r = .48 + rand() ** 10 * 1.32;
      ctx.fillStyle = j % 3 ? "#fff4e5" : "#b7d8ff";
      ctx.globalAlpha = rand() * .65 + .22;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      if (r > 1.68) { ctx.fillRect(x - 4, y, 8, .8); ctx.fillRect(x, y - 4, .8, 8); }
    }
    paint();
  }
  function annotate(i) {
    const site = chapter().sites?.[i];
    panel.hidden = !site;
    if (site) {
      panel.querySelector("strong").textContent = site.name;
      panel.querySelector("p").textContent = site.note;
    }
  }
  function show(next, edited = data) {
    const moved = page !== next;
    const old = data.chapters[page];
    page = next;
    data = edited;
    const c = chapter();
    book.dataset.cover = String(page === 0);
    book.dataset.world = data.world;
    el(".record").textContent = (data.example ? "Sample" : "Simulation") + "  /  " + data.name;
    el(".kicker").textContent = ["Expedition journal", "01   /   Photometry", "02   /   Transmission", "03   /   Surface survey"][page];
    const h = el("h1");
    h.textContent = c.title;
    h.dataset.length = c.title.length <= 12 ? "short" : c.title.length <= 26 ? "medium" : "long";
    el(".caption").textContent = c.caption;
    el(".byline").textContent = page === 0 && data.author ? "By " + data.author : "";
    el("blockquote").hidden = !c.message;
    el("blockquote").textContent = c.message || "";
    el("dl").replaceChildren(...c.metrics.map(([label, value]) => {
      const group = document.createElement("div");
      group.innerHTML = "<dt></dt><dd></dd>";
      group.firstChild.textContent = label;
      group.lastChild.textContent = value;
      return group;
    }));
    const findings = el(".findings");
    findings.replaceChildren();
    if (c.spectrum) {
      const s = c.spectrum;
      findings.textContent = "Search for " + s.target + " · " + (s.confidence * 100).toFixed(1) +
        "% confidence · Exposure " + s.exposure + ". Gases: " + (s.gases.join(", ") || "none") + ".";
    }
    if (c.contact) {
      findings.textContent = "Reply · " + c.contact.reply + "  /  " + c.contact.notes.map(n => n + 1).join(" ") +
        (c.contact.answer ? " — " + c.contact.answer : "");
    }
    for (const sample of c.samples || []) {
      const item = document.createElement("details");
      const name = document.createElement("summary");
      name.textContent = sample.name;
      item.append(name, sample.detail);
      findings.append(item);
    }
    findings.hidden = !findings.childNodes.length;
    if (moved) {
      el(".copy").scrollTop = 0;
      panel.hidden = true;
      lightbox.hidden = true;
      audio.pause();
      el(".sphere").hidden = page !== 0;
      el(".artifact").hidden = !page;
    }
    if (page) {
      const uploaded = Boolean(c.image);
      el(".picture").hidden = !uploaded;
      el(".credit").hidden = !uploaded;
      el(".missing").hidden = uploaded;
      el(".missing").textContent = uploaded ? "" : "No observation image captured.";
      if (uploaded && (moved || c.image !== old?.image)) {
        image.src = c.image;
        image.alt = c.alt;
        el(".credit span").textContent = "Fig. 0" + page + "   /   " + c.alt;
      }
      audio.hidden = !c.audio;
      if (c.audio && (moved || c.audio !== old?.audio)) audio.src = c.audio;
      if (!c.audio) audio.removeAttribute("src");
      el(".markers").replaceChildren(...(c.sites || []).map((site, i) => {
        const pin = document.createElement("button");
        pin.className = "pin";
        pin.style.left = site.x * 100 + "%";
        pin.style.top = site.y * 100 + "%";
        pin.setAttribute("aria-label", site.name);
        pin.title = site.name;
        pin.textContent = i + 1;
        pin.addEventListener("click", () => { previous = i; annotate(i); panel.querySelector("button").focus(); });
        return pin;
      }));
      if (!panel.hidden) annotate(previous);
    } else paint();
    el(".folio").textContent = "0" + (page + 1) + " / 04";
    el(".track i").style.width = (page + 1) * 25 + "%";
    el(".back").disabled = !page;
    el(".next").textContent = page === 3 ? "Cover ↺" : data.chapters[page + 1].section + " →";
    if (moved && !change) {
      try { history.replaceState(null, "", "#page-" + (page + 1)); } catch { /* Local history can be restricted. */ }
    }
  }
  function go(index) {
    show(Math.max(0, Math.min(3, index)));
    change?.(page);
  }
  function close() {
    if (!lightbox.hidden) { lightbox.hidden = true; el(".zoom").focus(); }
    else if (!panel.hidden) { panel.hidden = true; el(".markers").children[previous]?.focus(); }
  }
  el(".next").onclick = () => go((page + 1) % 4);
  el(".back").onclick = () => go(page - 1);
  el(".zoom").onclick = () => {
    lightbox.hidden = false;
    lightbox.querySelector("img").src = chapter().image;
    lightbox.querySelector("img").alt = chapter().alt;
    el(".close").focus();
  };
  el(".close").onclick = close;
  panel.querySelector("button").onclick = close;
  const sphere = el(".sphere");
  sphere.onpointerdown = e => {
    if (e.target.closest("button")) return;
    sphere.setPointerCapture(e.pointerId);
    hold = e.clientX;
  };
  sphere.onpointermove = e => {
    if (hold === undefined || !sphere.hasPointerCapture(e.pointerId)) return;
    rotation += (e.clientX - hold) * 4 / sphere.clientWidth;
    hold = e.clientX;
    paint();
  };
  sphere.onlostpointercapture = () => { hold = undefined; };
  sphere.querySelectorAll("button").forEach((b, i) => {
    b.onclick = () => { rotation += i ? .43 : -.43; paint(); };
  });
  document.addEventListener("keydown", e => {
    if (document.querySelector("#cinema[open],#exhibition[open]")) return;
    if (e.key === "Escape" && (!lightbox.hidden || !panel.hidden)) { e.stopImmediatePropagation(); close(); return; }
    if (e.target.closest("input,textarea,select,audio,button:not(#edition button)") || !lightbox.hidden) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      go(page + (e.key === "ArrowLeft" ? -1 : 1));
    }
  });
  const linked = !change && location.hash.match(/^#page-([1-4])$/);
  show(linked ? Number(linked[1]) - 1 : 0);
  new ResizeObserver(background).observe(book);
  background();
  return { show, annotate };
}
