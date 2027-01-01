import { preview } from "./studio-config.mjs";

const menu = document.querySelector(".menu");
const nav = document.querySelector("#site-nav");
if (menu && nav) {
  document.querySelector(".demo-label").hidden = !preview;
  function toggleMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.querySelector("use").setAttribute("href", open ? "#i-x" : "#i-menu");
    nav.classList.toggle("expanded", open);
  }
  menu.addEventListener("click", () => toggleMenu(!nav.classList.contains("expanded")));
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target) && nav.classList.contains("expanded")) toggleMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("expanded")) {
      toggleMenu(false);
      menu.focus();
    }
  });
}

const topButton = document.createElement("button");
topButton.type = "button";
topButton.className = "to-top";
topButton.setAttribute("aria-label", "Наверх");
topButton.title = "Наверх";
topButton.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>';
document.body.append(topButton);
function updateTop() {
  topButton.hidden = scrollY < Math.min(520, innerHeight * 0.65);
  if (topButton.hidden || innerWidth > 760) return;
  const rightEdge = document.documentElement.clientWidth - 60;
  const controls = document.querySelectorAll("form input, form select, form textarea, form button, .save-idea, .view-plan, .project-actions a");
  const overlaps = [...controls].some(control => {
    const box = control.getBoundingClientRect();
    return box.right > rightEdge && box.bottom > innerHeight - 70 && box.top < innerHeight - 10;
  });
  topButton.classList.toggle("near-field", overlaps);
}
topButton.addEventListener("click", () => {
  const logo = document.querySelector("header a");
  logo?.focus({ preventScroll:true });
  window.scrollTo({ top:0, behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
});
for (const event of ["scroll", "resize", "pageshow"]) window.addEventListener(event, updateTop, {passive:true});
new ResizeObserver(updateTop).observe(document.body);
updateTop();
