// Start the built Studio with an isolated profile and attach over CDP (playwright-core).
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

export const BUILD = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "build",
  "HelveticLabsStudio-win32-x64",
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Delete a folder, waiting while it is locked: after Studio closes, its helpers and language
 * servers can hold files for 10-30 s on Windows.
 */
export async function removeDir(dir, timeoutMs = 90000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      return;
    } catch (err) {
      if (Date.now() > deadline || !["EPERM", "EBUSY", "ENOTEMPTY"].includes(err.code)) throw err;
      await sleep(2000);
    }
  }
}

/** PIDs of `pid` and everything below it (Windows, via CIM). */
function descendants(pid) {
  const out = spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      "Get-CimInstance Win32_Process | ForEach-Object { \"$($_.ProcessId) $($_.ParentProcessId)\" }",
    ],
    { encoding: "utf8" },
  ).stdout;
  const children = new Map();
  for (const line of (out || "").split(/\r?\n/)) {
    const [p, parent] = line.trim().split(" ").map(Number);
    if (!p) continue;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(p);
  }
  const all = [pid];
  for (let i = 0; i < all.length; i++) all.push(...(children.get(all[i]) ?? []));
  return all;
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {{ userDataDir: string, extensionsDir: string, args?: string[], port?: number,
 *   settings?: object, wipeUserData?: boolean }} o
 */
export async function launchStudio(o) {
  const port = o.port ?? 9333;
  // Studio keeps some state (recently opened folders) in ~/.helveticlabs-studio-shared, which every
  // profile shares, including the real install. A test profile gets its own, or the owner's recent
  // folders would show up in screenshots.
  const sharedDataDir = `${o.userDataDir}-shared`;
  if (o.wipeUserData) {
    await removeDir(o.userDataDir);
    await removeDir(sharedDataDir);
  }
  fs.mkdirSync(path.join(o.userDataDir, "User"), { recursive: true });
  fs.mkdirSync(o.extensionsDir, { recursive: true });
  if (o.settings) {
    fs.writeFileSync(path.join(o.userDataDir, "User", "settings.json"), JSON.stringify(o.settings, null, 2));
  }
  const exe = path.join(BUILD, "HelveticLabsStudio.exe");
  const child = spawn(
    exe,
    [
      `--user-data-dir=${o.userDataDir}`,
      `--shared-data-dir=${sharedDataDir}`,
      `--extensions-dir=${o.extensionsDir}`,
      `--remote-debugging-port=${port}`,
      "--disable-workspace-trust",
      "--skip-release-notes",
      "--disable-telemetry",
      ...(o.args ?? []),
    ],
    { stdio: "ignore", detached: false },
  );

  let browser;
  for (let i = 0; i < 60 && !browser; i++) {
    await sleep(500);
    try {
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    } catch {
      /* not up yet */
    }
  }
  if (!browser) throw new Error("Studio did not open the debug port");

  let page;
  for (let i = 0; i < 60 && !page; i++) {
    page = browser
      .contexts()
      .flatMap((c) => c.pages())
      .find((p) => p.url().includes("workbench.html"));
    if (!page) await sleep(500);
  }
  if (!page) throw new Error("workbench page not found");
  await page.waitForSelector(".monaco-workbench", { timeout: 60000 });

  const close = async () => {
    try {
      await browser.close();
    } catch {
      /* ignore */
    }
    // child.kill() ends only the main process on Windows; the renderer and extension host would
    // keep the demo folder locked, and a late exit would write its state (recent folders) into the
    // next run's fresh profile. Kill the whole tree and wait until every process is gone.
    const tree = descendants(child.pid);
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    for (let i = 0; i < 60 && tree.some(alive); i++) await sleep(500);
    await sleep(1000);
  };
  return { browser, page, child, close };
}

/**
 * Open Quick Open by clicking the command center (works even while a webview has the focus,
 * where synthetic key events never reach the workbench) and type `text`.
 */
export async function quickOpen(page, text) {
  const input = page.locator(".quick-input-widget .quick-input-box input");
  // A click on the command center toggles Quick Open, so a picker still open from a slow previous
  // step would close instead. Retry until the input shows.
  for (let attempt = 0; ; attempt++) {
    if (!(await input.isVisible())) {
      await page.click(".part.titlebar .command-center .action-item.command-center-center", { timeout: 10000 });
    }
    try {
      await input.waitFor({ state: "visible", timeout: 5000 });
      break;
    } catch (err) {
      if (attempt >= 3) throw err;
    }
  }
  await input.fill(text);
  // Wait for the list to match the text before the caller presses Enter.
  await page
    .locator(".quick-input-widget .monaco-list-row")
    .first()
    .waitFor({ state: "visible", timeout: 5000 })
    .catch(() => {});
  await sleep(900);
}

/** Run a workbench command by its palette label. */
export async function runCommand(page, label) {
  await quickOpen(page, `>${label}`);
  await page.keyboard.press("Enter");
  await page
    .locator(".quick-input-widget .quick-input-box input")
    .waitFor({ state: "hidden", timeout: 5000 })
    .catch(() => {});
  await sleep(900);
}

export { sleep };
