(async () => {
  const root = document.querySelector("[data-kit]");
  const get = (selector) => root.querySelector(selector);
  const all = (selector) => root.querySelectorAll(selector);
  const stage = get("[data-stage]");
  const frame = get("[data-page]");
  const graphic = get("[data-graphic]");
  const asset = get("[data-asset]");
  const zip = get("[data-zip]");
  const feedback = get("[data-feedback]");
  const example = kitExample(location.search);
  const draftKey = "asteria.launch.v1";
  let project = structuredClone(example);
  let kit;
  let view = "site";
  let version = 0;
  let feedbackTimer;
  const previewFile = {
    site: "index.html", mobile: "index.html", card: "social.png",
    logo: "logo.svg", icon: "favicon.svg", sheet: "identity.svg",
  };

  function notify(message) {
    clearTimeout(feedbackTimer);
    feedback.textContent = message;
    feedbackTimer = setTimeout(() => { feedback.textContent = ""; }, 4000);
  }

  if (!window.crypto?.subtle) {
    feedback.textContent = "Use localhost or HTTPS to enable the launch kit.";
    return;
  }
  try {
    const draft = sessionStorage.getItem(draftKey);
    if (draft) {
      project = readProject(draft);
      if (location.search) project.recipe = example.recipe;
    }
  } catch { /* Private browsing can disable storage. Keep the editor usable. */ }

  function resize() {
    if (frame.hidden) return;
    const width = view === "mobile" ? 390 : 1200;
    const height = view === "mobile" ? 844 : 750;
    const scale = Math.min(stage.clientWidth / width, view === "mobile" ? .72 : 1.5);
    frame.width = width;
    frame.height = height;
    frame.style.transform = `scale(${scale})`;
    frame.style.left = Math.max(0, (stage.clientWidth - width * scale) / 2) + "px";
    stage.style.height = Math.round(height * scale) + "px";
  }
  new ResizeObserver(resize).observe(stage);

  function showView() {
    all("[data-view]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    });
    stage.dataset.view = view;
    const page = ["site", "mobile"].includes(view);
    frame.hidden = !page;
    graphic.hidden = page;
    if (page) {
      resize();
      // A preview stays inside the editor, even when the real CTA is live.
      stage.style.backgroundColor = "";
      frame.srcdoc = kit.files["index.html"].replace(/<a href="[^"]*">/, '<a aria-disabled="true">');
    } else {
      stage.style.height = "";
      stage.style.backgroundColor = view === "logo" ? kit.bg : "";
      graphic.src = svgURL(kit.files[view === "card" ? "social.svg" : previewFile[view]]);
      graphic.alt = { card: "Social preview", logo: "Product wordmark", icon: "App icon", sheet: "Identity sheet" }[view];
    }
    asset.firstChild.textContent = "Download " + previewFile[view].split(".")[1].toUpperCase() + " ";
  }

  function checkInputs() {
    const { name, headline, cta, href } = project.copy;
    const hasButton = Boolean(cta.trim());
    const link = kitLink(href);
    const note = get("[data-link-note]");
    const check = get("[data-check]");
    const warning = !hasButton ? "The button is hidden. Add a label to show it." :
      !link ? "Use HTTPS, local HTTP or mailto, or clear the button label." :
      link === KIT_EXAMPLE.href ? "Replace the sample email address before publishing." : "";
    note.textContent = warning;
    check.hidden = !warning;
    check.textContent = warning;
    const valid = Boolean(name.trim() && headline.trim() && (!hasButton || link));
    zip.disabled = !valid;
    asset.disabled = !valid && ["site", "mobile"].includes(view);
    get('[data-copy="href"]').setAttribute("aria-invalid", String(hasButton && !link));
    return valid;
  }

  async function draw() {
    const revision = ++version;
    root.setAttribute("aria-busy", "true");
    const next = await buildKit(structuredClone(project));
    if (revision !== version) return;
    kit = next;
    all("[data-style]").forEach((button) => {
      const style = button.dataset.style;
      button.setAttribute("aria-pressed", String(style === project.style));
    });
    get("[data-variant]").textContent = "Variation " + String(project.variant + 1).padStart(2, "0");
    get("[data-prev]").disabled = project.variant === 0;
    get("[data-colors]").innerHTML = kit.palette.map((hex) =>
      `<span title="${hex}" style="background:${hex}"></span>`).join("");
    const lab = new URL(get("[data-lab-return]").href);
    lab.search = recipeQuery(project.recipe);
    get("[data-lab-return]").href = lab.href;
    if (location.search && location.search !== lab.search) {
      history.replaceState(null, "", location.pathname + lab.search);
    }
    get("[data-contrast]").textContent =
      `AA · ${kit.score.toFixed(2)}:1 ${kit.corrected ? "· Text adjusted for contrast" : "text contrast"}`;
    showView();
    checkInputs();
    root.setAttribute("aria-busy", "false");
    try { sessionStorage.setItem(draftKey, writeProject(project)); } catch { /* Optional. */ }
  }

  // Pass the latest form, including edits made while a preview is rendering.
  all("[data-motion], [data-story]").forEach(link => link.addEventListener("click", (event) => {
    try { sessionStorage.setItem(draftKey, writeProject(project)); }
    catch {
      event.preventDefault();
      notify("Session storage is unavailable. Use Open project to import your project.json instead.");
    }
  }));

  function load(next) {
    project = next;
    all("[data-copy]").forEach((input) => { input.value = project.copy[input.dataset.copy]; });
    draw();
  }

  all("[data-copy]").forEach((input) => input.addEventListener("input", () => {
    project.copy[input.dataset.copy] = input.value;
    draw();
  }));
  const samples = await sha256Bytes("Asteria");
  all("[data-style]").forEach((button) => {
    button.querySelector("span").innerHTML = svgCanvas(36, 36, "",
      `<g transform="scale(.36)">${kitMark(button.dataset.style, samples, "currentColor")}</g>`);
    button.addEventListener("click", () => {
      project.style = button.dataset.style;
      draw();
    });
  });
  all("[data-view]").forEach((button) => button.addEventListener("click", () => {
    if (!kit) return;
    view = button.dataset.view;
    showView();
    checkInputs();
  }));
  get("[data-next]").addEventListener("click", () => {
    project.variant = (project.variant + 1) % 1000;
    draw();
  });
  get("[data-prev]").addEventListener("click", () => {
    project.variant = Math.max(0, project.variant - 1);
    draw();
  });
  get("[data-shuffle]").addEventListener("click", () => {
    if (Object.keys(project.recipe.locks).length === 5) {
      return notify("Unlock a color in Studio Lab to shuffle.");
    }
    project.recipe.seed = "launch-" + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    draw();
  });
  get("[data-reset-kit]").addEventListener("click", () => {
    load(structuredClone(example));
  });
  get("[data-check]").addEventListener("click", () => {
    get("[data-more]").open = true;
    get('[data-copy="href"]').focus();
  });

  const picker = get("[data-import]");
  get("[data-open]").addEventListener("click", () => picker.click());
  picker.addEventListener("change", async () => {
    const file = picker.files[0];
    if (!file) return;
    try {
      if (file.size > 128 * 1024) throw new Error("File too large");
      load(readProject(await file.text()));
      notify("Project opened.");
    } catch {
      notify("Choose a valid Asteria project.json file.");
    } finally {
      picker.value = "";
    }
  });

  async function socialPNG(source) {
    const image = new Image();
    image.src = svgURL(source);
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    canvas.getContext("2d").drawImage(image, 0, 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function download(filename) {
    if (!kit || root.getAttribute("aria-busy") === "true") return;
    if (["index.html", "zip"].includes(filename) && !checkInputs()) {
      return notify("Check the product name, headline and button link.");
    }
    const files = { ...kit.files };
    const name = project.copy.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    try {
      if (filename === "zip" || filename === "social.png") {
        files["social.png"] = await socialPNG(files["social.svg"]);
      }
      const types = { html: "text/html", png: "image/png", svg: "image/svg+xml", css: "text/css", json: "application/json" };
      const blob = filename === "zip" ? kitArchive(files) :
        new Blob([files[filename]], { type: types[filename.split(".")[1]] });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename === "zip" ? `${name || "product"}-launch-kit.zip` : filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch {
      notify("Couldn’t prepare that download. Individual assets are available below.");
    }
  }
  asset.addEventListener("click", () => download(previewFile[view]));
  zip.addEventListener("click", () => download("zip"));
  all("[data-file]").forEach((button) =>
    button.addEventListener("click", () => download(button.dataset.file)));
  load(project);
})();
