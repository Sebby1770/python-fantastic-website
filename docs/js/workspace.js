/* The Flask view and frozen Pages build enhance the same rendered template. */
(() => {
  const root = document.querySelector("[data-lab]");
  const get = (selector) => root.querySelector(selector);
  const all = (selector) => root.querySelectorAll(selector);
  const form = get("[data-lab-form]");
  const seed = form.elements.seed;
  const ratio = form.elements.ratio;
  const base = form.elements.base;
  const status = get("[data-status]");
  const dialog = get("dialog");
  const savedKey = "asteria.saved.v1";
  const mixControls = ["a", "b", "t"].map((id) => get(`[data-mix-${id}]`));
  const colorControls = [get("[data-fg]"), get("[data-bg]")];
  let recipe = readRecipe(location.search);
  let model;
  let revision = 0;
  let timeout;

  function notify(message) {
    clearTimeout(timeout);
    status.textContent = message;
    timeout = setTimeout(() => { status.textContent = ""; }, 3600);
  }

  if (!window.crypto?.subtle) {
    notify("Live previews require HTTPS or localhost.");
    return;
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      notify("Copied to clipboard.");
    } catch {
      window.prompt("Select and copy this text", text);
    }
  }

  function updateKitLink() {
    const launch = new URL(get("[data-launch]").href);
    launch.search = recipeQuery(recipe);
    get("[data-launch]").href = launch.href;
  }

  function syncURL() {
    const url = new URL(location.href);
    url.search = recipeQuery(recipe);
    history.replaceState(null, "", url);
  }

  function updateOptions(select, colors, index) {
    const names = ["01", "02", "03", "04", "05", "Ink", "White"];
    select.options.length = 0;
    colors.forEach((hex, i) => select.add(new Option(`${names[i]} · ${hex}`, i)));
    select.value = String(index);
  }

  // Only six-digit hex values from the generator or validated locks enter these snippets.
  function chip(hex) {
    return `<span class="chip" style="background:${hex}"></span>${hex}`;
  }

  function renderSwatches() {
    all("[data-swatch]").forEach((card, i) => {
      const hex = model.palette[i];
      const { h, s, l } = hexToHsl(hex);
      card.style.background = hex;
      card.style.color = passesAa(hex, INK) ? INK : passesAa(hex, "#fff") ? "#fff" : "#000";
      card.querySelector("[data-swatch-hex]").textContent = hex;
      card.querySelector("[data-hsl]").textContent = `${h}° ${s}% ${l}%`;
      card.querySelector("input").value = hex;
      const lock = card.querySelector("[data-lock]");
      lock.setAttribute("aria-pressed", String(i in recipe.locks));
      lock.title = i in recipe.locks ? "Unlock and reset to seed" : "Lock color";
    });
    get("[data-reset]").disabled = !Object.keys(recipe.locks).length;
  }

  function renderReport() {
    const { palette, best } = model;
    const adjacent = recommendBody(palette);
    get("[data-body-pair]").hidden = !adjacent;
    if (adjacent) get("[data-body-pair] p").innerHTML = chip(adjacent.fg) + " " + chip(adjacent.bg);
    get("[data-best]").innerHTML = chip(best.hex) + " · " + best.ratio.toFixed(2) + ":1";
    const describe = ({ a, b, delta_e }) => `${chip(a)} ${chip(b)} · ΔE ${delta_e.toFixed(1)}`;
    get("[data-closest]").innerHTML = describe(closestPair(palette));
    get("[data-farthest]").innerHTML = describe(farthestPair(palette));
    const tests = [["AA", 4.5], ["AAA", 7], ["AA large", 3], ["AAA large", 4.5], ["UI", 3]];
    get("[data-pairs]").innerHTML = pairingTable(palette).map(({ fg, bg, ratio }) => {
      const cells = tests.map(([name, threshold]) => {
        const grade = ratio >= threshold ? "pass" : "fail";
        return `<td class="${grade}">${name} ${grade}</td>`;
      }).join("");
      return `<tr><td>${chip(fg)}</td><td>${chip(bg)}</td><td>${ratio.toFixed(2)}:1</td>${cells}</tr>`;
    }).join("");
    get("[data-light]").innerHTML = sortByLuminance(palette).map((hex) =>
      `<span style="background:${hex}"><span>${hex}</span></span>`).join("");
  }

  function renderPreview() {
    const { pair, colors, fg, bg, scale, score } = model;
    colorControls.forEach((input, i) => updateOptions(input, colors, pair[i]));
    get("[data-score]").textContent = score.toFixed(2) + ":1";
    get("[data-grade]").textContent = score >= 7 ? "AAA for body text" :
      score >= 4.5 ? "AA for body text" : score >= 3 ? "Large text and UI only" : "Below AA for text and UI";
    const sample = get("[data-sample]");
    sample.style.color = fg;
    sample.style.background = bg;
    get("[data-title]").style.fontSize = `${scale[4]}px`;
    get("[data-caption]").style.fontSize = `${scale[0]}px`;
    get("[data-type-heading]").textContent = `${ratioLabel(recipe.ratio)} from ${scale[0]}px`;
    all("[data-scale] div").forEach((row, i) => {
      row.querySelector("span").textContent = `${scale[i]}px`;
      row.querySelector("p").style.fontSize = `${scale[i]}px`;
    });
  }

  function renderExports() {
    const { palette } = model;
    const exports = {
      theme: themeTokens(model), css: cssVariables(palette), scss: scssMap(palette),
      json: jsonTokens(palette), tailwind: tailwindTheme(palette), svg: svgStrip(palette),
    };
    get(".svg-strip").innerHTML = exports.svg;
    all("[data-export]").forEach((pre) => { pre.textContent = exports[pre.dataset.export]; });
  }

  function renderMix() {
    const [a, b, t] = recipe.mix;
    const mixed = mixHex(model.palette[a], model.palette[b], t);
    get("[data-mix-hex]").innerHTML = chip(mixed);
    get("[data-amount]").textContent = Math.round(t * 100) + "%";
    get("[data-mix-score]").textContent = contrastRatio(mixed, INK).toFixed(2) + ":1 vs ink";
  }

  async function render(sync = true) {
    // A slow Web Crypto response must never repaint an earlier seed.
    const version = ++revision;
    const next = await composeRecipe({ ...recipe });
    if (version !== revision) return;
    model = next;
    renderSwatches();
    renderPreview();
    renderReport();
    renderExports();
    mixControls.slice(0, 2).forEach((control, i) => updateOptions(control, model.palette, recipe.mix[i]));
    mixControls[2].value = recipe.mix[2];
    renderMix();
    updateKitLink();
    if (sync) syncURL();
    root.classList.add("ready");
  }

  function loadRecipe(next, sync = true) {
    recipe = next;
    seed.value = recipe.seed;
    ratio.value = recipe.ratio;
    base.value = recipe.base;
    render(sync);
  }

  function saved() {
    try {
      const records = JSON.parse(localStorage.getItem(savedKey) || "[]");
      return Array.isArray(records) ? records.filter((item) => typeof item === "string").slice(0, 30) : [];
    } catch {
      return [];
    }
  }

  function store(records) {
    try {
      localStorage.setItem(savedKey, JSON.stringify(records));
      get("[data-count]").textContent = records.length;
      return true;
    } catch {
      if (dialog.open) dialog.close();
      notify("Storage unavailable. Copy the lab link instead.");
      return false;
    }
  }

  function showSaved() {
    const list = get("[data-saved]");
    const entries = saved();
    list.textContent = entries.length ? "" : "No palettes saved yet.";
    get("[data-count]").textContent = entries.length;
    entries.forEach((query, index) => {
      const entry = readRecipe(query);
      const row = document.createElement("div");
      const open = document.createElement("button");
      const remove = document.createElement("button");
      const preview = document.createElement("span");
      composeRecipe(entry).then(({ palette }) => {
        preview.innerHTML = svgStrip(palette, 115, 28);
      });
      open.textContent = `${entry.seed} · ${ratioLabel(entry.ratio)} · ${entry.base}px`;
      open.prepend(preview);
      open.addEventListener("click", () => {
        loadRecipe(entry);
        dialog.close();
        notify("Palette restored.");
      });
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${entry.seed}`);
      remove.addEventListener("click", () => {
        if (!store(entries.filter((_, i) => i !== index))) return;
        showSaved();
        (list.querySelector("button") || get("[data-close]")).focus();
      });
      row.append(open, remove);
      list.append(row);
    });
    if (!dialog.open) dialog.showModal();
  }

  get("[data-save]").addEventListener("click", () => {
    const entries = saved();
    const query = recipeQuery(recipe);
    if (entries.includes(query)) return notify("This palette is already saved.");
    if (entries.length >= 30) return notify("Remove a saved palette to make room for another.");
    if (store([query, ...entries])) notify("Palette saved in this browser.");
  });
  get("[data-show-saved]").addEventListener("click", showSaved);
  get("[data-close]").addEventListener("click", () => dialog.close());
  get("[data-count]").textContent = saved().length;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    seed.value = recipe.seed;
  });
  form.addEventListener("input", () => {
    recipe.seed = seed.value.trim() || "asteria";
    recipe.base = Number(base.value);
    recipe.ratio = ratio.value;
    render();
  });
  get("[data-shuffle]").addEventListener("click", () => {
    const locked = Object.keys(recipe.locks).length;
    if (locked === 5) return notify("Unlock a swatch to shuffle.");
    seed.value = recipe.seed = "study-" + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    render();
    notify(`New palette. ${locked} locked.`);
  });
  get("[data-reset]").addEventListener("click", () => {
    recipe.locks = {};
    render();
  });
  all("[data-swatch]").forEach((card, i) => {
    card.querySelector("[data-lock]").addEventListener("click", () => {
      if (i in recipe.locks) delete recipe.locks[i];
      else recipe.locks[i] = model.palette[i];
      render();
    });
    card.querySelector("input").addEventListener("change", (event) => {
      recipe.locks[i] = event.target.value;
      render();
    });
    card.querySelector("[data-swatch-hex]").addEventListener("click", () => copy(model.palette[i]));
  });
  colorControls.forEach((input) => input.addEventListener("change", () => {
    recipe.pair = colorControls.map((control) => Number(control.value));
    render();
  }));
  get("[data-swap]").addEventListener("click", () => {
    recipe.pair = [...model.pair].reverse();
    render();
  });
  get("[data-auto]").addEventListener("click", () => {
    recipe.pair = [model.palette.indexOf(model.best.hex), 5];
    render();
  });
  get("[data-text]").addEventListener("input", (event) => {
    const text = event.target.value || "After the rain";
    all("[data-title], [data-scale] p").forEach((node) => { node.textContent = text; });
  });
  mixControls.forEach((input, i) => input.addEventListener("input", () => {
    recipe.mix[i] = Number(input.value);
    renderMix();
    syncURL();
    updateKitLink();
  }));
  get("[data-mix-hex]").addEventListener("click", (event) => copy(event.currentTarget.textContent));
  get("[data-copy-lab-link]").addEventListener("click", () => {
    const url = new URL(location.href);
    url.search = recipeQuery(recipe);
    url.hash = "";
    copy(url.href);
  });
  all("[data-copy]").forEach((button) => button.addEventListener("click", () => {
    copy(get(`[data-export="${button.dataset.copy}"]`).textContent);
  }));
  all("[data-download]").forEach((button) => button.addEventListener("click", () => {
    const key = button.dataset.download;
    const extension = { theme: "css", tailwind: "txt" }[key] || key;
    const type = { json: "application/json", svg: "image/svg+xml", css: "text/css" }[extension];
    downloadText(`asteria-${key}.${extension}`, get(`[data-export="${key}"]`).textContent, type);
  }));

  window.addEventListener("popstate", () => loadRecipe(readRecipe(location.search), false));
  loadRecipe(recipe, false);
})();
