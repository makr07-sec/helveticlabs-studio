// Screenshots of the built Studio for the site and for checking the look after an update.
// Uses a made-up demo workspace only (scripts/lib/demo.mjs). Never point this at real repos.
//
//   npm run screenshots                 all scenes, dark + light, into site/shots-src/ (then npm run site:images)
//   npm run screenshots -- --out <dir>  somewhere else (for a quick look)
//   npm run screenshots -- --zoom 2     at the owner's zoom level
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeDemo } from "./lib/demo.mjs";
import { launchStudio, quickOpen, removeDir, runCommand, sleep } from "./lib/launch.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const OUT = path.resolve(opt("out", path.join(ROOT, "site", "shots-src")));
const ZOOM = Number(opt("zoom", "0"));
const ONLY = opt("only", "");
const WIDTH = 1600;
const HEIGHT = 1000;
const SCALE = Number(opt("scale", "1.5"));

const THEMES = { dark: "HelveticLabs Graphite", light: "HelveticLabs Paper" };

async function setViewport(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: SCALE,
    mobile: false,
  });
  await sleep(800);
}

/**
 * Wait until the extension host has started everything: no "Activating Extensions" and no
 * "... loading" in the status bar, three checks in a row (on a busy machine this takes a minute).
 */
async function settle(page) {
  await sleep(3000);
  let quiet = 0;
  for (let i = 0; i < 180 && quiet < 3; i++) {
    const busy = await page
      .locator(".part.statusbar")
      .innerText()
      .then((t) => /Activating Extensions|loading/i.test(t))
      .catch(() => true);
    quiet = busy ? 0 : quiet + 1;
    await sleep(1000);
  }
  await sleep(2000);
}

/** Wait until an editor tab with this label is open. */
async function waitForTab(page, label) {
  await page
    .locator(".tabs-container .tab .label-name", { hasText: label })
    .first()
    .waitFor({ state: "visible", timeout: 30000 })
    .catch(() => console.warn(`  ! no "${label}" tab`));
}

/** Wait until the Claude Code view shows its prompt box (it renders in a nested webview). */
async function waitForClaude(page) {
  for (let i = 0; i < 60; i++) {
    for (const frame of page.frames()) {
      const n = await frame
        .locator("textarea, [contenteditable='true']")
        .count()
        .catch(() => 0);
      if (n > 0 && frame !== page.mainFrame()) return;
    }
    await sleep(1000);
  }
  console.warn("  ! Claude Code view did not render");
}

/**
 * Close the one-time tips and announcements inside the Claude Code view (they change with each
 * release; best effort): find the tip text, then the nearest close button around it.
 */
async function dismissClaudeTips(page) {
  let closed = 0;
  for (const frame of page.frames()) {
    if (frame === page.mainFrame()) continue;
    closed += await frame
      .evaluate(() => {
        const TIP = /is now the default|Prefer the terminal|new year|privacy settings|What's new|Tip:/i;
        let n = 0;
        const leaves = [...document.querySelectorAll("body *")].filter(
          (el) => el.children.length === 0 && TIP.test(el.textContent || ""),
        );
        const label = (b) => `${b.getAttribute("aria-label") ?? ""} ${b.getAttribute("title") ?? ""}`;
        for (const leaf of leaves) {
          let box = leaf.parentElement;
          for (let k = 0; k < 6 && box; k++, box = box.parentElement) {
            const buttons = [...box.querySelectorAll("button, [role='button']")];
            // A labelled close button, else the last icon-only one (the ✕ sits at the end).
            const close =
              buttons.find((b) => /close|dismiss/i.test(label(b))) ??
              buttons.filter((b) => !(b.textContent || "").trim()).pop();
            if (close) {
              close.click();
              n++;
              break;
            }
          }
        }
        return n;
      })
      .catch(() => 0);
  }
  return closed;
}

/** Remove everything that is not Studio from the frame: toasts, Claude tips, hovers. */
async function tidyForShot(page) {
  await runCommand(page, "Notifications: Clear All Notifications");
  // Twice: closing one tip can reveal the next.
  await dismissClaudeTips(page);
  await sleep(400);
  await dismissClaudeTips(page);
  // Park the mouse over the empty Explorer area, where nothing shows a hover.
  await page.mouse.move(120, HEIGHT - 260);
  await sleep(900);
}

async function closeAllEditors(page) {
  await runCommand(page, "View: Close All Editors");
  await sleep(500);
}

async function openFile(page, rel) {
  await quickOpen(page, rel);
  await page.keyboard.press("Enter");
  await sleep(1500);
}

const SCENES = {
  async home(page) {
    await closeAllEditors(page);
    await runCommand(page, "Studio: Home");
    await waitForTab(page, "Home");
    await sleep(2500);
  },
  async editor(page) {
    await closeAllEditors(page);
    await openFile(page, "forecast/model.py");
    await waitForTab(page, "model.py");
    await quickOpen(page, ":30");
    await page.keyboard.press("Enter");
    await sleep(1200);
  },
  async markdown(page) {
    await closeAllEditors(page);
    await openFile(page, "README.md");
    await waitForTab(page, "README");
    await sleep(2500); // mermaid renders after load
  },
  async quickopen(page) {
    await closeAllEditors(page);
    await openFile(page, "api/src/store.ts");
    await waitForTab(page, "store.ts");
  },
};

async function run(themeKey) {
  await removeDir(path.join(CACHE, "demo-projects")); // the previous run may still hold it
  const { root, workspace } = makeDemo(CACHE);
  const app = await launchStudio({
    userDataDir: path.join(CACHE, "shot-user"),
    extensionsDir: path.join(CACHE, "shot-ext"),
    wipeUserData: true,
    settings: {
      "helveticlabsStudio.projectsRoot": root,
      "workbench.colorTheme": THEMES[themeKey],
      "window.zoomLevel": ZOOM,
      "window.restoreWindows": "none",
      "git.openRepositoryInParentFolders": "never",
      // An update landing mid-run would ask for a restart and blank the Claude view.
      "extensions.autoUpdate": false,
      "extensions.autoCheckUpdates": false,
    },
    args: [workspace],
  });
  try {
    const { page } = app;
    // Emulated metrics fight the zoom level; zoomed runs shoot the real window instead.
    if (!ZOOM) await setViewport(page);
    await settle(page);
    // The demo profile has every extension already; make sure Claude sits on the right.
    await runCommand(page, "Claude Code: Open in Side Bar");
    await waitForClaude(page);
    await sleep(2000);
    await dismissClaudeTips(page);
    for (const [name, scene] of Object.entries(SCENES)) {
      if (ONLY && !ONLY.split(",").includes(name)) continue;
      await scene(page);
      await runCommand(page, "View: Show Explorer");
      await tidyForShot(page);
      if (name === "quickopen") await quickOpen(page, "st");
      const file = path.join(OUT, `${name}-${themeKey}${ZOOM ? `-z${ZOOM}` : ""}.png`);
      await page.screenshot({ path: file });
      console.log(`  ${path.relative(ROOT, file)}`);
      await page.keyboard.press("Escape");
    }
  } finally {
    await app.close();
  }
}

fs.mkdirSync(OUT, { recursive: true });
for (const theme of (opt("theme", "dark,light")).split(",")) {
  console.log(`▸ ${theme}`);
  await run(theme);
}
