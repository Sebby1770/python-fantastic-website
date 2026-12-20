function downloadText(filename, text, type = "text/plain") {
  const file = new Blob([text], { type: type + ";charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector("#site-nav");
const mobile = matchMedia("(max-width: 1090px)");
function setMenu(open) {
  menu.hidden = !mobile.matches;
  nav.hidden = mobile.matches && !open;
  menu.setAttribute("aria-expanded", String(open));
  menu.textContent = open ? "Close" : "Menu";
}

setMenu(false);
mobile.addEventListener("change", () => setMenu(false));
menu.addEventListener("click", () => setMenu(nav.hidden));
nav.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !nav.hidden && !menu.hidden) {
    setMenu(false);
    menu.focus();
  }
});

const studies = document.querySelector("[data-studies]");
if (studies) {
  const images = studies.querySelectorAll("img");
  let active = 0;
  studies.querySelector(".study-controls").hidden = false;
  studies.querySelectorAll("button").forEach((button, i) => {
    button.addEventListener("click", () => {
      images[active].hidden = true;
      active = (active + images.length + (i ? 1 : -1)) % images.length;
      images[active].hidden = false;
      studies.querySelector("figcaption span").textContent =
        `Fig. 0${active + 1}  /  ${images[active].dataset.title}`;
    });
  });
}

const form = document.querySelector("[data-contact-form]");
if (form) {
  const button = form.querySelector("button");
  const status = form.querySelector("[data-form-status]");
  button.hidden = false;
  button.disabled = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const { name, email, message } = Object.fromEntries(new FormData(form));
    if (!name.trim() || !message.trim() || !email.includes(".", email.lastIndexOf("@"))) {
      status.textContent = "Check your name, email and project note.";
      return;
    }
    button.disabled = true;
    status.textContent = "";
    try {
      // Only the Flask template provides a validation endpoint.
      if (form.hasAttribute("action")) {
        const response = await fetch(form.action, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, message }),
        });
        if (!response.ok) {
          status.textContent = (await response.json()).message;
          return;
        }
      }
      downloadText("asteria-brief.txt",
        `Asteria Studio — Project brief\n\n${name.trim()} <${email}>\n\n${message.trim()}\n`);
      status.textContent = "Your brief is ready. Check your downloads.";
    } catch {
      status.textContent = "Couldn’t prepare the file. Your details are still here. Try again.";
    } finally {
      button.disabled = false;
    }
  });
}
