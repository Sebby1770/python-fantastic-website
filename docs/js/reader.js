/* The editor and offline HTML run exactly this reader. Only the sandboxed
   preview listens for edits. The published reader owns its own chapter URLs. */
function storyReader(initial, preview) {
  const byId = id => document.getElementById(id);
  const root = document.documentElement;
  const object = byId("object");
  const canvas = byId("subject");
  const photo = byId("photo");
  const points = byId("points");
  const contents = byId("contents");
  const callout = byId("callout");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const renderWorld = createWorldRenderer(canvas);
  const ctx = canvas.getContext("2d");
  const two = n => String(n).padStart(2, "0");
  const tau = 2 * Math.PI;
  const bounded = (x, max) => Math.max(0, Math.min(x, max));
  const current = () => book.chapters[active];
  const send = data => { if (preview) parent.postMessage(data, "*"); };
  let book = initial, active = -1, turn = 0, frame = 0, placing = false, grab;
  let dirty = true, oldAngle, oldSize, returnTarget, noticeTimer;
  const isWorld = () => ["rings", "ocean", "ember", "frost"].includes(current().media);

  function stars() {
    const layer = byId("stars");
    const light = book.theme === "Paper";
    const density = Math.min(2, devicePixelRatio);
    layer.width = innerWidth * density;
    layer.height = innerHeight * density;
    const sky = layer.getContext("2d");
    sky.scale(density, density);
    let value = 91;
    const random = () => (value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < innerWidth * innerHeight / (light ? 760 : 460); i++) {
      const x = random() * innerWidth, y = random() * innerHeight;
      const r = .25 + random() ** 9 * 1.08;
      sky.fillStyle = light ? "#56483c" : i % 4 ? "#fff4e6" : "#c8d7ff";
      sky.globalAlpha = light ? .09 : .24 + random() * .68;
      sky.beginPath();
      sky.arc(x, y, r, 0, tau);
      sky.fill();
      if (!light && r > 1.28) {
        sky.fillRect(x - 3, y, 6, .6);
        sky.fillRect(x, y - 3, .6, 6);
      }
    }
  }

  function menu(open) {
    contents.hidden = !open;
    byId("index").setAttribute("aria-expanded", String(open));
    byId("index").lastElementChild.textContent = open ? "−" : "+";
    if (open) contents.children[active]?.focus();
  }

  function dismiss(focus = false) {
    callout.hidden = true;
    if (focus && returnTarget?.isConnected) returnTarget.focus();
    returnTarget = null;
  }

  function notice(text) {
    clearTimeout(noticeTimer);
    byId("notice").hidden = false;
    byId("notice").textContent = text;
    noticeTimer = setTimeout(() => { byId("notice").hidden = true; }, 3200);
  }

  function detail(pin, button) {
    returnTarget = button;
    byId("pin-title").textContent = pin.label || "Detail";
    byId("pin-note").textContent = pin.note;
    callout.hidden = false;
    byId("dismiss").focus();
  }

  function select(index) {
    active = index;
    dirty = true;
    turn = 0;
    const chapter = current();
    const media = chapter.media;
    dismiss();
    menu(false);
    root.dataset.media = media;
    root.dataset.transition = chapter.transition;
    byId("label").textContent = chapter.label || "Chapter " + two(index + 1);
    byId("title").textContent = chapter.title;
    byId("title").dataset.length = chapter.title.length < 11 ? "short" : chapter.title.length < 29 ? "medium" : "long";
    byId("body").textContent = chapter.body;
    byId("body").parentElement.scrollTop = 0;
    const action = byId("action");
    action.hidden = !(book.href && index === book.chapters.length - 1);
    if (!action.hidden) {
      action.href = book.href;
      action.textContent = book.cta + " ↗";
    }
    byId("counter").textContent = two(index + 1);
    byId("previous").disabled = index === 0;
    byId("next").firstChild.textContent = index === book.chapters.length - 1 ? "Restart " : "Next ";
    byId("next").lastElementChild.textContent = index === book.chapters.length - 1 ? "↑" : "↓";
    Array.from(contents.children).forEach((button, i) => button.setAttribute("aria-current", String(i === active)));
    photo.hidden = media !== "photo";
    canvas.hidden = !photo.hidden;
    if (!photo.hidden) {
      photo.src = chapter.photo;
      photo.alt = chapter.alt;
    }
    const description = {
      rings: "Golden ringed planet", ocean: "Ocean planet", ember: "Volcanic planet",
      frost: "Ice world", camera: "A camera with an adjustable iris", identity: "Kinetic brand sculpture",
    };
    canvas.setAttribute("aria-label", description[media] || "Chapter illustration");
    byId("rotate").hidden = !photo.hidden || placing;
    byId("hint").textContent = media === "camera" ? "Drag to focus" : "Drag to turn";
    points.replaceChildren(...chapter.pins.map((pin, i) => {
      const button = document.createElement("button");
      button.textContent = "+";
      button.setAttribute("aria-label", pin.label || "Detail " + (i + 1));
      button.title = pin.label;
      button.addEventListener("click", () => detail(pin, button));
      return button;
    }));
    if (!preview) {
      try { history.replaceState(null, "", "#chapter-" + (index + 1)); }
      catch { /* A local file reader can restrict history. */ }
    }
    send({ type: "story-active", index });
  }

  function placePins(rotation) {
    // Pins with a surface point follow the actual sphere and disappear behind
    // its limb. Points outside the disk can annotate the rings themselves.
    const spin = isWorld() ? rotation : 0;
    const c = Math.cos(.335), s = Math.sin(.335);
    current().pins.forEach((pin, i) => {
      const button = points.children[i];
      const x = (pin.x - 50) / 50, y = (pin.y - 50) / 50;
      const u = x * c - y * s, v = x * s + y * c;
      const z2 = 1 - u * u - v * v;
      let px = pin.x, py = pin.y, behind = false;
      if (spin && z2 > 0) {
        const z = Math.sqrt(z2);
        const nx = u * Math.cos(spin) + z * Math.sin(spin);
        behind = z * Math.cos(spin) - u * Math.sin(spin) <= 0;
        px = 50 + 50 * (nx * c + v * s);
        py = 50 + 50 * (v * c - nx * s);
      }
      button.hidden = behind;
      button.style.left = px + "%";
      button.style.top = py + "%";
    });
  }

  function render() {
    frame = 0;
    if (active < 0) return;
    const position = bounded(scrollY / innerHeight, book.chapters.length - 1);
    const nearest = Math.round(position);
    if (nearest !== active) select(nearest);
    const chapter = current();
    const delta = reduce.matches ? 0 : position - active;
    const orbit = chapter.transition === "Orbit";
    const lift = chapter.transition === "Lift";
    const fraction = Math.abs(delta * 2);
    const rotation = turn + (orbit ? delta * 1.7 : 0);
    const angle = chapter.angle / 360 * tau + rotation;
    const spread = byId("spread");
    spread.style.opacity = 1 - fraction ** 2;
    object.style.transform = `translate(${orbit ? delta * 18 : 0}%, ${lift ? -delta * 48 : 0}%) scale(${orbit ? 1 + fraction * .15 : 1})`;
    byId("body").parentElement.style.transform = `translateY(${-delta * (lift ? 32 : 12)}%)`;
    byId("progress").firstElementChild.style.width = (position + 1) / book.chapters.length * 100 + "%";
    byId("stars").style.transform = `translateY(${reduce.matches ? 0 : -position * 1.6}%)`;
    const size = Math.max(200, Math.min(940, Math.round(object.clientWidth * Math.min(2, devicePixelRatio + .25))));
    if (!dirty && size === oldSize && angle === oldAngle) return;
    if (isWorld()) {
      renderWorld(chapter.media, angle, size);
    } else if (chapter.media === "camera") {
      drawCamera(canvas, angle, size, book.accent);
    } else if (chapter.media === "identity") {
      if (canvas.width !== 2 * size) canvas.width = canvas.height = 2 * size;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawSculpture(ctx, book.brand, size, size, size * .45, angle, book.accent);
    }
    placePins(rotation);
    dirty = false;
    oldAngle = angle;
    oldSize = size;
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function go(index, instant = false) {
    const to = bounded(index, book.chapters.length - 1);
    if (!contents.hidden) byId("index").focus();
    dismiss();
    menu(false);
    scrollTo({ top: to * innerHeight, behavior: instant || reduce.matches ? "instant" : "smooth" });
    request();
  }

  function mount(data, chapter, pick = false) {
    book = data;
    placing = pick;
    root.dataset.placing = String(placing);
    root.dataset.theme = book.theme;
    root.style.setProperty("--accent", book.accent);
    byId("name").textContent = book.name;
    byId("total").textContent = two(book.chapters.length);
    byId("steps").replaceChildren(...book.chapters.map(() => document.createElement("div")));
    contents.replaceChildren(...book.chapters.map((item, index) => {
      const button = document.createElement("button");
      button.textContent = two(index + 1) + "   " + (item.title || item.label || "Chapter");
      button.addEventListener("click", () => go(index));
      return button;
    }));
    stars();
    select(bounded(chapter, book.chapters.length - 1));
    go(active, true);
    request();
  }

  function turnBy(amount) {
    dismiss();
    turn += amount;
    request();
  }
  object.addEventListener("pointerdown", event => {
    if (event.target.closest("button") || event.button !== 0) return;
    if (placing) {
      const rect = object.getBoundingClientRect();
      const x = Math.round((event.clientX - rect.left) / rect.width * 100);
      const y = Math.round((event.clientY - rect.top) / rect.height * 100);
      send({ type: "story-place", index: active, x: bounded(x, 100), y: bounded(y, 100) });
    } else if (photo.hidden) {
      grab = event.clientX;
      object.setPointerCapture(event.pointerId);
    }
  });
  object.addEventListener("pointermove", event => {
    if (grab === undefined || !object.hasPointerCapture(event.pointerId)) return;
    turnBy((event.clientX - grab) * 4 / object.clientWidth);
    grab = event.clientX;
  });
  object.addEventListener("lostpointercapture", () => { grab = undefined; });
  byId("dismiss").addEventListener("click", () => dismiss(true));
  byId("left").addEventListener("click", () => turnBy(-tau / 12));
  byId("right").addEventListener("click", () => turnBy(tau / 12));
  byId("previous").addEventListener("click", () => go(active - 1));
  byId("next").addEventListener("click", () => go((active + 1) % book.chapters.length));
  byId("index").addEventListener("click", () => menu(contents.hidden));
  byId("action").addEventListener("click", event => {
    if (preview) {
      event.preventDefault();
      notice("The link opens in your exported story.");
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (!callout.hidden) dismiss(true);
      else if (!contents.hidden) { menu(false); byId("index").focus(); }
      else send({ type: "story-exit" });
      return;
    }
    if (!contents.hidden || !callout.hidden) return;
    const destinations = {
      ArrowLeft: active - 1, ArrowRight: active + 1, PageUp: active - 1, PageDown: active + 1,
      Home: 0, End: book.chapters.length - 1,
    };
    if (Object.hasOwn(destinations, event.key)) {
      event.preventDefault();
      go(destinations[event.key]);
    }
  });
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => { stars(); go(active, true); });
  const linked = () => Math.max(0, Number(location.hash.match(/^#chapter-(\d+)$/)?.[1] || 1) - 1);
  if (preview) {
    addEventListener("message", event => {
      if (event.source !== parent || event.data?.type !== "story-update") return;
      mount(event.data.story, event.data.index, event.data.placing);
    });
  } else {
    addEventListener("hashchange", () => go(linked(), true));
  }
  mount(book, preview ? 0 : linked());
  send({ type: "story-ready" });
}
