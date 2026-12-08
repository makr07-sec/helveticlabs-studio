// First run: install the recommended extensions from Open VSX. Every id that installed once is
// remembered, so an extension the user uninstalls is never pushed back, and ids added to the list
// in a later Studio version still install. A failed id is tried again on the next start, up to
// MAX_TRIES times (an offline first start must not leave Studio without Claude Code).
"use strict";

const vscode = require("vscode");
const path = require("node:path");
const fs = require("node:fs");

const ATTEMPTED_KEY = "hls.extensionsAttempted";
const FAILED_KEY = "hls.extensionsFailed";
const MAX_TRIES = 3;
const CLAUDE_ID = "anthropic.claude-code";

let running = false;
/** @type {vscode.Disposable | undefined} */
let waitingForTrust;

function readList(context) {
  const file = path.join(context.extensionPath, "media", "default-extensions.json");
  return JSON.parse(fs.readFileSync(file, "utf8")).extensions;
}

function isInstalled(id) {
  return vscode.extensions.all.some((e) => e.id.toLowerCase() === id.toLowerCase());
}

/** Resolve once `command` is registered, or after `ms`. */
async function waitForCommand(command, ms) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const all = await vscode.commands.getCommands(true);
    if (all.includes(command)) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

// Freshly installed extensions open welcome pages, walkthroughs and their own views. On the very
// first run, close those tabs (matched by title, internal or webview editors only) and go back to
// Explorer + Home, so Studio starts calm.
const NOISE_TITLE = /welcome|walkthrough|getting started|get started|what's new|release notes|gitlens/i;

const TIDY_WINDOW_MS = 45000;

const isNoise = (t) =>
  NOISE_TITLE.test(t.label) &&
  (t.input === undefined || t.input instanceof vscode.TabInputWebview) &&
  !(t.input instanceof vscode.TabInputWebview && t.input.viewType.includes("helveticlabsStudio.home")) &&
  !t.isDirty;

async function closeNoise() {
  const strays = vscode.window.tabGroups.all.flatMap((g) => g.tabs).filter(isNoise);
  if (strays.length) await vscode.window.tabGroups.close(strays, true);
  return strays.length;
}

async function tidyAfterInstall(output) {
  await new Promise((r) => setTimeout(r, 2000));
  let closed = 0;
  try {
    closed += await closeNoise();
    await vscode.commands.executeCommand("workbench.view.explorer");
    await vscode.commands.executeCommand("helveticlabsStudio.home");
  } catch (err) {
    output.appendLine(`[install] tidy: ${err && err.message ? err.message : err}`);
  }
  // Some extensions open their welcome page on their own first activation, a little later.
  // Watch for a short while and close those too.
  const sub = vscode.window.tabGroups.onDidChangeTabs((e) => {
    if (!e.opened.some(isNoise)) return;
    closeNoise()
      .then((n) => {
        closed += n;
        return vscode.commands.executeCommand("workbench.view.explorer");
      })
      .catch(() => {});
  });
  // GitLens also reveals its Commit Graph in the side bar on first activation, without a tab.
  // There is no event for that, so bring Explorer back twice in the window.
  const explorer = () => vscode.commands.executeCommand("workbench.view.explorer").then(undefined, () => {});
  const early = setTimeout(explorer, 15000);
  setTimeout(() => {
    clearTimeout(early);
    sub.dispose();
    explorer();
    output.appendLine(`[install] closed ${closed} welcome tab(s)`);
  }, TIDY_WINDOW_MS);
}

/**
 * @param {vscode.ExtensionContext} context
 * @param {vscode.OutputChannel} output
 * @param {{ force: boolean }} options force = retry ids attempted before (the command palette
 *   entry); still skips installed ones
 */
async function installDefaults(context, output, { force }) {
  if (running) return;
  const list = readList(context);
  // ATTEMPTED_KEY holds the ids installed once (never pushed back after the user removes them);
  // FAILED_KEY counts failed tries, so an offline first start is retried on later starts.
  const attempted = new Set(context.globalState.get(ATTEMPTED_KEY, []));
  const fails = { ...context.globalState.get(FAILED_KEY, {}) };
  const firstRun = attempted.size === 0;
  const todo = list.filter((e) => {
    const id = e.id.toLowerCase();
    if (isInstalled(e.id)) return false;
    return force || (!attempted.has(id) && (fails[id] ?? 0) < MAX_TRIES);
  });
  if (!todo.length) {
    if (force) vscode.window.showInformationMessage("All recommended extensions are installed.");
    return;
  }

  // In Restricted Mode every install of an extension that needs trust opens a modal "trust this
  // folder?" dialog and blocks the queue. Wait for trust instead and say so once.
  if (!vscode.workspace.isTrusted) {
    output.appendLine("[install] waiting for workspace trust");
    if (!waitingForTrust) {
      waitingForTrust = vscode.workspace.onDidGrantWorkspaceTrust(() => {
        waitingForTrust.dispose();
        waitingForTrust = undefined;
        installDefaults(context, output, { force }).catch((err) =>
          output.appendLine(`[install] ${err && err.stack ? err.stack : err}`),
        );
      });
      context.subscriptions.push(waitingForTrust);
      const claude = todo.some((e) => e.id === CLAUDE_ID) ? ", including Claude Code," : "";
      vscode.window
        .showInformationMessage(
          `HelveticLabs Studio installs ${todo.length} extension(s)${claude} as soon as this folder is trusted.`,
          "Trust folder",
        )
        .then((pick) => pick && vscode.commands.executeCommand("workbench.trust.manage"));
    }
    return;
  }

  running = true;
  const failed = [];
  const installed = [];
  try {
    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: "HelveticLabs Studio: setting up extensions",
        cancellable: false,
      },
      async (progress) => {
        for (const [i, ext] of todo.entries()) {
          progress.report({
            message: `${ext.name} (${i + 1}/${todo.length})`,
            increment: i === 0 ? 0 : 100 / todo.length,
          });
          try {
            await vscode.commands.executeCommand("workbench.extensions.installExtension", ext.id, {
              donotSync: true,
              // No walkthrough tabs popping up for each new extension.
              context: { skipWalkthrough: true },
            });
            installed.push(ext);
            attempted.add(ext.id.toLowerCase());
            delete fails[ext.id.toLowerCase()];
            output.appendLine(`[install] ${ext.id}: ok`);
          } catch (err) {
            failed.push(ext);
            fails[ext.id.toLowerCase()] = (fails[ext.id.toLowerCase()] ?? 0) + 1;
            output.appendLine(`[install] ${ext.id}: ${err && err.message ? err.message : err}`);
          }
          await context.globalState.update(ATTEMPTED_KEY, [...attempted]);
          await context.globalState.update(FAILED_KEY, fails);
        }
      },
    );

    if (firstRun && installed.length) await tidyAfterInstall(output);

    if (installed.some((e) => e.id === CLAUDE_ID)) {
      if (await waitForCommand("claude-vscode.sidebar.open", 15000)) {
        try {
          await vscode.commands.executeCommand("claude-vscode.sidebar.open");
        } catch (err) {
          output.appendLine(`[install] open Claude: ${err && err.message ? err.message : err}`);
        }
      }
    }
  } finally {
    running = false;
  }

  // Outside the try: a warning the user leaves open must not keep `running` set.
  if (failed.length) {
    const again = failed.some((e) => (fails[e.id.toLowerCase()] ?? 0) < MAX_TRIES)
      ? " Studio tries again on the next start."
      : "";
    vscode.window
      .showWarningMessage(
        `${installed.length} extension(s) installed, ${failed.length} failed: ${failed
          .map((e) => e.name)
          .join(", ")}.${again}`,
        "Show log",
        "Retry",
      )
      .then((pick) => {
        if (pick === "Show log") output.show(true);
        if (pick === "Retry") {
          installDefaults(context, output, { force: true }).catch((err) =>
            output.appendLine(`[install] ${err && err.stack ? err.stack : err}`),
          );
        }
      });
  } else if (installed.length) {
    vscode.window.showInformationMessage(
      `HelveticLabs Studio is ready: ${installed.length} extension(s) installed.`,
    );
  }
}

module.exports = { installDefaults };
