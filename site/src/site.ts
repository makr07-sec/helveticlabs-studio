import "./site.css";

// Sticky nav turns solid once the page scrolls.
const nav = document.getElementById("topnav");
const onScroll = () => nav?.classList.toggle("solid", window.scrollY > 12);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Phone menu.
const toggle = document.querySelector<HTMLButtonElement>("[data-menu-toggle]");
const menu = document.querySelector<HTMLElement>("[data-mobmenu]");
function setMenu(open: boolean) {
  if (!toggle || !menu) return;
  menu.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("menu-open", open);
}
toggle?.addEventListener("click", () => {
  setMenu(true);
  menu?.querySelector<HTMLElement>("[data-menu-close]")?.focus();
});
menu?.addEventListener("click", (e) => {
  const target = e.target as HTMLElement;
  if (target.closest("a")) setMenu(false);
  if (target.closest("[data-menu-close]")) {
    setMenu(false);
    toggle?.focus();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu && !menu.hidden) {
    setMenu(false);
    toggle?.focus();
  }
});
window.matchMedia("(min-width: 921px)").addEventListener("change", (e) => {
  if (e.matches) setMenu(false);
});

// Graphite / Paper: swap every screenshot to the chosen theme.
type Theme = "dark" | "light";
const shots = document.querySelectorAll<HTMLElement>("[data-shot]");
const buttons = document.querySelectorAll<HTMLButtonElement>("[data-theme]");
function setTheme(theme: Theme) {
  for (const fig of shots) {
    const img = fig.querySelector("img");
    if (!img) continue;
    const base = `/shots/${fig.dataset.shot}-${theme}`;
    img.srcset = `${base}-1200.webp 1200w, ${base}-2400.webp 2400w`;
    img.src = `${base}-1200.webp`;
  }
  for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.theme === theme));
}
for (const b of buttons) {
  b.addEventListener("click", () => setTheme(b.dataset.theme === "light" ? "light" : "dark"));
}
