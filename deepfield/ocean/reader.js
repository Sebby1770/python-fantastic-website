function bindBook(m, draft, options = {}) {
  const $ = (id) => document.getElementById(id);
  document.body.insertBefore($("shell").content.cloneNode(true), document.body.firstChild);
  const editor = !!options.edit,
    art = oceanArt(m),
    g = $("art").getContext("2d");
  const sheet = document.querySelector(".spread"),
    copy = document.querySelector(".copy");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
    phone = matchMedia("(max-width:740px)");
  const texture = Pen.canvas(192, 192),
    ctx = texture.getContext("2d");
  const pixels = ctx.createImageData(192, 192),
    rng = Pen.random(523);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = 80;
    pixels.data[i + 1] = 41;
    pixels.data[i + 3] = rng(0, 16);
  }
  ctx.putImageData(pixels, 0, 0);
  document.documentElement.style.setProperty("--texture", "url(" + texture.toDataURL() + ")");
  let current = editor ? draft.page : 0,
    render,
    flash = 0,
    elapsed = 1,
    last = 0,
    tilt = 0,
    lift = 0,
    tx = 0,
    ty = 0;
  let finishTurn,
    playing = false,
    tour,
    announcement,
    pulse = 0,
    chord = 0;
  const titles = [
    "Under the ice",
    "The five-note call",
    "The dive track",
    "Recorded life",
    "The coral garden",
    "The return",
  ];
  const descriptions = [
    "An illustrated manta glides above a glowing reef under a ringed planet.",
    "Five lanterns and three hydrophone lines mark the position of the singer.",
    "A brass submarine traces the recorded course.",
    "The selected creature floats inside a circular specimen scale.",
    "The expedition’s creatures swim over a garden of branching coral.",
    "Five points of light answer the call above the ice.",
  ];
  const announce = (message) => {
    $("announce").textContent = message;
    clearTimeout(announcement);
    announcement = setTimeout(() => {
      $("announce").textContent = "";
    }, 3800);
  };
  const score = oceanSound(m.echo.notes, (on, error) => {
    playing = on;
    $("sound").setAttribute("aria-pressed", String(on));
    if (error) announce("Audio is unavailable here. The score can still be read on the Signal page.");
  });
  const button = (label, action, aria = label) => {
    const element = document.createElement("button");
    element.textContent = label;
    element.setAttribute("aria-label", aria);
    element.onclick = action;
    return element;
  };
  const save = () => {
    draft.page = current;
    options.save?.(draft);
  };
  const find = () => m.dive.finds[draft.animal];
  function label(i) {
    if (i === 0) return m.moon + "   /   " + m.name;
    return "0" + i + "   ·   " + Sea.pageNames[i];
  }
  const byline = (i) => (i === 0 ? draft.author : i === 5 ? draft.dedication : "");
  function heading(el, i) {
    const name = draft.pages[i].title.trim() || Sea.words(m)[i][0];
    const k = name.lastIndexOf(" ");
    const em = document.createElement("em");
    em.textContent = name.slice(k + 1);
    el.replaceChildren(name.slice(0, k + 1), em);
  }
  const datum = (i) =>
    [
      "",
      m.echo.frequency.toFixed(1) + " Hz  ·  " + (100 * m.echo.confidence).toFixed(1) + "% confidence",
      Math.round(m.dive.time) +
        " s  ·  " +
        m.dive.route.length +
        (m.dive.route.length === 1 ? " track point" : " track points"),
      find() ? find().name + "  ·  " + find().depth + " m" : "",
      m.reef.corals +
        (m.reef.corals === 1 ? " coral" : " corals") +
        "  ·  " +
        m.reef.visitors +
        (m.reef.visitors === 1 ? " visitor" : " visitors") +
        "  ·  " +
        m.reef.diversity +
        "% diversity",
      "",
    ][i];
  const evidence = (i) => [null, m.echo.image, m.dive.image, find()?.sprite, m.reef.image, null][i];
  function inspect() {
    pauseTour();
    $("original").src = evidence(current);
    $("evidence-title").textContent = current === 3 ? find().name : titles[current];
    $("evidence-copy").textContent =
      datum(current) + (current === 4 ? "  ·  " + m.reef.cycles + " cycles" : "");
    $("evidence").showModal();
  }
  async function downloadMusic(event) {
    pauseTour();
    const link = event.currentTarget;
    link.disabled = true;
    link.textContent = "Mixing…";
    try {
      const wave = await renderScore(m.echo.notes);
      const url = URL.createObjectURL(new Blob([wave], { type: "audio/wav" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "the-singing-sea-" + m.seed + ".wav";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      announce("This browser could not render the stereo score.");
    } finally {
      link.disabled = false;
      link.textContent = "Save score ↓";
    }
  }
  function updateAnimal() {
    const f = find();
    if (!f) return;
    const name = document.querySelector(".animal-name");
    name.textContent = f.name;
    const count = document.createElement("small");
    count.textContent = draft.animal + 1 + " of " + m.dive.finds.length + "  ·  " + f.depth + " m";
    name.append(count);
    $("art").setAttribute("aria-label", f.name + " at " + f.depth + " m");
    $("inspect").hidden = !f.sprite;
  }
  function detail(i) {
    const box = $("detail");
    box.replaceChildren();
    chord = 0;
    $("inspect").hidden = !evidence(i);
    $("inspect").textContent = i === 3 ? "View specimen ↗" : "Original plate ↗";
    if (i === 0) {
      box.append(button("Open the book  →", () => jump(1)));
    } else if (i === 5) {
      const actions = document.createElement("div");
      actions.className = "last";
      actions.append(button("Cover  ↺", () => jump(0), "Return to cover"));
      if (typeof OfflineAudioContext !== "undefined") {
        const music = button("Save score ↓", downloadMusic, "Save score");
        music.id = "score-wav";
        music.title = "Download a 50-second stereo WAV of your five-note call";
        actions.append(music);
      }
      box.append(actions);
    } else if (i === 1) {
      const bar = document.createElement("div");
      bar.className = "soundbar";
      const caption = document.createElement("small");
      caption.textContent = "Play the five notes from left to right";
      m.echo.notes.forEach((pitch, k) => {
        const key = button(
          ["A", "B", "C", "D", "E", "G", "A", "B"][pitch],
          () => {
            pauseTour();
            score.chime(k);
            chord = k === chord ? chord + 1 : k === 0 ? 1 : 0;
            flash = chord === 5 ? 1 : 0.35;
            [...bar.children].forEach((b, j) => b.classList.toggle("lit", j < chord));
            caption.textContent =
              chord === 5
                ? "The ocean sings back."
                : chord
                  ? "Note " + chord + " of 5"
                  : "Start with the first note";
            if (chord === 5) {
              const seq = ++pulse;
              [4, 3, 2, 1, 0].forEach((n, j) =>
                setTimeout(
                  () => {
                    if (seq !== pulse || current !== 1 || document.hidden) return;
                    score.chime(n);
                    flash = 0.85;
                  },
                  (j + 1) * 345,
                ),
              );
            }
          },
          "Note " + (k + 1) + ", " + Sea.notes[pitch] + " Hz",
        );
        bar.append(key);
      });
      box.append(bar, caption);
    } else if (i === 3 && find()) {
      const row = document.createElement("div");
      row.className = "switch";
      const name = document.createElement("div");
      name.className = "animal-name";
      name.setAttribute("aria-live", "polite");
      const cycle = (n) => {
        pauseTour();
        draft.animal = (draft.animal + n + m.dive.finds.length) % m.dive.finds.length;
        updateAnimal();
        fit();
        save();
        flash = 0.5;
        if (playing) score.chime(draft.animal % 5);
      };
      if (m.dive.finds.length > 1)
        row.append(
          button("←", () => cycle(-1), "Previous creature"),
          name,
          button("→", () => cycle(1), "Next creature"),
        );
      else row.append(name);
      box.append(row);
      updateAnimal();
    } else box.textContent = datum(i);
  }
  function size(el) {
    return parseFloat(getComputedStyle(el).fontSize);
  }
  // Keep the folio and prose separate even on a narrow phone or edited spread.
  function fit() {
    const title = $("heading"),
      body = $("prose"),
      credit = $("credit");
    for (const el of [title, body, credit]) el.style.fontSize = "";
    let a = size(title),
      b = size(body),
      c = size(credit);
    const max = $("paper").clientHeight * (phone.matches ? 0.74 : 0.69);
    for (let i = 0; i < 54 && copy.scrollHeight > max; i++) {
      a = Math.max(18, a * 0.952);
      title.style.fontSize = a + "px";
      if (i > 4) {
        b = Math.max(14, b * 0.97);
        c = Math.max(13, c * 0.97);
        body.style.fontSize = b + "px";
        credit.style.fontSize = c + "px";
      }
    }
    const scroll = copy.scrollHeight > max;
    $("paper").classList.toggle("long", scroll);
    if (scroll) copy.tabIndex = 0;
    else copy.removeAttribute("tabindex");
  }
  function frame(t) {
    const dt = Math.min(0.12, (t - last) / 1000);
    if (dt < 0.032) {
      requestAnimationFrame(frame);
      return;
    }
    last = t;
    if (!reduced.matches) {
      tilt += (tx - tilt) * 0.08;
      lift += (ty - lift) * 0.08;
      elapsed += dt;
    }
    if (!reduced.matches || flash > 0) {
      flash = Math.max(0, flash - dt * 0.9);
      draw();
    }
    requestAnimationFrame(frame);
  }
  function draw() {
    render(g, elapsed, draft.animal, tilt, lift, flash, chord);
  }
  function paint() {
    const i = current;
    document.title = Sea.output(draft).title + " · Deepfield";
    $("paper").classList.toggle("cover", i === 0);
    $("rubric").textContent = label(i);
    heading($("heading"), i);
    $("credit").textContent = byline(i);
    $("prose").textContent = draft.pages[i].body;
    $("art").setAttribute("aria-label", descriptions[i]);
    document.querySelector(".folio").textContent = ["✧", "I", "II", "III", "IV", "V"][i];
    [...$("contents").children].forEach((b, j) => {
      if (i === j) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    $("prev-page").disabled = i === 0;
    $("next-page").disabled = i === 5;
    detail(i);
    fit();
    copy.scrollTop = 0;
    render = art.layers(i, draft.theme);
    elapsed = i === 2 ? 7 : 1;
    draw();
  }
  function surface(node) {
    const clone = node.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.inert = true;
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    const to = clone.querySelector("canvas");
    if (to) to.getContext("2d").drawImage($("art"), 0, 0);
    return clone;
  }
  function turn(i) {
    if (current === i || i < 0 || i > 5) return;
    finishTurn?.();
    const forward = i > current,
      old = forward ? $("plate") : $("paper"),
      other = forward ? $("paper") : $("plate");
    const animate = !reduced.matches && !!sheet.animate && !phone.matches;
    const lag = animate && surface(other),
      front = animate && surface(old);
    current = i;
    paint();
    score.turn(i);
    save();
    pulse++;
    if (reduced.matches || !sheet.animate) return;
    if (!animate) {
      sheet.animate(
        [
          { opacity: 0.68, transform: "translateX(" + (forward ? 10 : -10) + "px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 250 },
      );
      return;
    }
    const fold = document.createElement("div");
    fold.className = "flip" + (forward ? "" : " prev");
    fold.append(front, surface(other));
    lag.classList.add("lag");
    sheet.append(lag, fold);
    // Old text stays in place until the new reverse face physically covers it.
    const animation = fold.animate(
      [{ transform: "rotateY(0deg)" }, { transform: "rotateY(" + (forward ? -180 : 180) + "deg)" }],
      { duration: 640, easing: "cubic-bezier(.35,.04,.21,1)" },
    );
    finishTurn = animation.onfinish = () => {
      animation.onfinish = null;
      animation.cancel();
      lag.remove();
      fold.remove();
      finishTurn = undefined;
    };
  }
  function pauseTour() {
    clearInterval(tour);
    tour = undefined;
    $("tour").setAttribute("aria-pressed", "false");
    $("tour").querySelector("span").textContent = "Auto turn";
  }
  function jump(i) {
    pauseTour();
    turn(i);
  }
  function printing() {
    const target = $("printed");
    target.replaceChildren();
    for (let i = 0; i < 6; i++) {
      const section = document.createElement("section"),
        left = document.createElement("article"),
        right = document.createElement("div");
      left.className = "paper" + (i === 0 ? " cover" : "");
      left.innerHTML =
        '<div class="mark"><span></span></div><div class="copy"><h2></h2><p class="prose"></p><p class="credit"></p></div><div class="folio"></div>';
      left.querySelector(".mark span").textContent = label(i);
      heading(left.querySelector("h2"), i);
      left.querySelector(".prose").textContent = draft.pages[i].body;
      left.querySelector(".credit").textContent = byline(i) || datum(i);
      left.querySelector(".folio").textContent = String(i + 1).padStart(2, "0");
      const picture = Pen.canvas();
      right.className = "plate";
      right.append(picture);
      art.layers(i, draft.theme)(picture.getContext("2d"), i === 2 ? 7 : 1, draft.animal);
      section.append(left, right);
      target.append(section);
    }
  }
  $("inspect").onclick = inspect;
  $("close-evidence").onclick = () => $("evidence").close();
  $("sound").onclick = () => {
    pulse++;
    score.play(!playing);
  };
  $("tour").onclick = () => {
    if (tour) {
      pauseTour();
      return;
    }
    if (current === 5) turn(0);
    $("tour").setAttribute("aria-pressed", "true");
    $("tour").querySelector("span").textContent = "Pause";
    tour = setInterval(() => (current === 5 ? pauseTour() : turn(current + 1)), 8500);
  };
  $("prev-page").onclick = () => jump(current - 1);
  $("next-page").onclick = () => jump(current + 1);
  $("print-book").onclick = () => {
    pauseTour();
    window.print();
  };
  addEventListener("beforeprint", printing);
  addEventListener("afterprint", () => $("printed").replaceChildren());
  $("join").hidden = options.embedded;
  Sea.pageNames.forEach((name, i) => {
    const tab = button("", () => jump(i), name);
    tab.dataset.page = i;
    tab.title = name;
    const number = document.createElement("b"),
      label = document.createElement("span");
    number.textContent = "0" + (i + 1);
    label.textContent = name;
    tab.append(number, label);
    $("contents").append(tab);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pauseTour();
      score.play(false);
      pulse++;
    }
  });
  addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]") || e.altKey || e.metaKey || e.ctrlKey) return;
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      jump(e.key === "Home" ? 0 : e.key === "End" ? 5 : current + (e.key === "ArrowLeft" ? -1 : 1));
    }
  });
  let swipe;
  sheet.addEventListener("pointerdown", (e) => {
    if (e.isPrimary && !e.target.closest("button")) swipe = [e.clientX, e.clientY];
  });
  addEventListener("pointercancel", () => {
    swipe = null;
  });
  addEventListener("pointerup", (e) => {
    if (!swipe) return;
    const dx = e.clientX - swipe[0],
      dy = e.clientY - swipe[1];
    swipe = null;
    if (Math.abs(dx) > Math.max(65, Math.abs(dy) * 1.6)) jump(current + (dx < 0 ? 1 : -1));
  });
  $("plate").addEventListener("pointermove", (e) => {
    const box = $("plate").getBoundingClientRect();
    tx = ((e.clientX - box.left) / box.width) * 2 - 1;
    ty = ((e.clientY - box.top) / box.height) * 2 - 1;
  });
  $("plate").addEventListener("pointerleave", () => {
    tx = 0;
    ty = 0;
  });
  new ResizeObserver(fit).observe($("paper"));
  document.fonts.ready.then(fit);
  paint();
  requestAnimationFrame(frame);
  if (reduced.matches) window.addEventListener("load", draw);
  return {
    pauseTour,
    announce,
    refresh() {
      current = draft.page;
      paint();
      save();
    },
  };
}
