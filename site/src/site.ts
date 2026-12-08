import "./site.css";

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

// Paper / Graphite: recolour the page and swap every screenshot to the same theme.
type Theme = "light" | "dark";
const BAR_COLOUR: Record<Theme, string> = { light: "#ebe8e1", dark: "#0c0d10" };
const shots = document.querySelectorAll<HTMLElement>("[data-shot]");
// Only the buttons: <html> carries data-theme too.
const themeButtons = document.querySelectorAll<HTMLButtonElement>("button[data-theme]");
function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR_COLOUR[theme]);
  for (const fig of shots) {
    const img = fig.querySelector("img");
    if (!img) continue;
    const base = `/shots/${fig.dataset.shot}-${theme}`;
    img.srcset = `${base}-1200.webp 1200w, ${base}-2400.webp 2400w`;
    img.src = `${base}-1200.webp`;
  }
  for (const b of themeButtons) b.setAttribute("aria-pressed", String(b.dataset.theme === theme));
}
for (const b of themeButtons) {
  b.addEventListener("click", () => setTheme(b.dataset.theme === "dark" ? "dark" : "light"));
}

// The tab of the section in view is the open tab.
const tabs = document.querySelectorAll<HTMLAnchorElement>("[data-tab]");
const sections = [...tabs]
  .map((t) => document.getElementById(t.dataset.tab ?? ""))
  .filter((s): s is HTMLElement => s !== null);
function markTab() {
  // The last section whose top has passed the upper third of the window.
  const line = window.innerHeight / 3;
  let current = "";
  for (const s of sections) if (s.getBoundingClientRect().top <= line) current = s.id;
  for (const t of tabs) {
    if (t.dataset.tab === current) t.setAttribute("aria-current", "true");
    else t.removeAttribute("aria-current");
  }
}

// Inside: the stage shows the picture of the last step whose top has passed the middle of the
// window. The pictures that are not shown are hidden from screen readers too (the phone layout
// has its own copy of each picture under its text).
const steps = document.querySelectorAll<HTMLElement>("[data-step]");
const stageShots = document.querySelectorAll<HTMLElement>("[data-stage]");
function markStep() {
  const middle = window.innerHeight / 2;
  let current = steps[0]?.dataset.step ?? "";
  for (const s of steps) if (s.getBoundingClientRect().top <= middle) current = s.dataset.step ?? current;
  for (const s of steps) s.toggleAttribute("data-current", s.dataset.step === current);
  for (const f of stageShots) {
    const shown = f.dataset.stage === current;
    f.toggleAttribute("data-active", shown);
    if (shown) f.removeAttribute("aria-hidden");
    else f.setAttribute("aria-hidden", "true");
  }
}

let queued = false;
function onScroll() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    markTab();
    markStep();
  });
}
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
onScroll();
