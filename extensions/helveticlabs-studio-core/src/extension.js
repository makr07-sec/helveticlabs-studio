// HelveticLabs Studio core: defaults self-check, first-run extension install, Home page and the
// Markdown read/edit switch. Plain CommonJS, no bundler, no dependencies.
"use strict";

const vscode = require("vscode");
const { ensureDefaults } = require("./defaults");
const { installDefaults } = require("./firstRun");
const markdown = require("./markdown");
const { HomePanel } = require("./home");
const { taskLists } = require("./taskLists");

/** @param {vscode.ExtensionContext} context */
async function activate(context) {
  const output = vscode.window.createOutputChannel("HelveticLabs Studio");
  context.subscriptions.push(output);

  context.subscriptions.push(
    vscode.commands.registerCommand("helveticlabsStudio.home", () => HomePanel.show(context)),
    vscode.commands.registerCommand("helveticlabsStudio.markdown.edit", (uri) => markdown.edit(uri)),
    vscode.commands.registerCommand("helveticlabsStudio.markdown.read", (uri) => markdown.read(uri)),
    vscode.commands.registerCommand("helveticlabsStudio.markdown.toggle", () => markdown.toggle()),
    vscode.commands.registerCommand("helveticlabsStudio.installDefaults", () =>
      installDefaults(context, output, { force: true }),
    ),
    vscode.commands.registerCommand("helveticlabsStudio.applyDefaults", () =>
      ensureDefaults(context, output, { force: true }),
    ),
    vscode.window.registerWebviewPanelSerializer(HomePanel.viewType, {
      deserializeWebviewPanel: async (panel) => HomePanel.revive(context, panel),
    }),
  );

  try {
    await ensureDefaults(context, output, { force: false });
  } catch (err) {
    output.appendLine(`[defaults] ${err && err.stack ? err.stack : err}`);
  }

  // VS Code may still open its own Welcome page at start (Restricted Mode, first launch). When it
  // is the only thing open, Home takes its place.
  const config = vscode.workspace.getConfiguration("helveticlabsStudio");
  const tabs = vscode.window.tabGroups.all.flatMap((group) => group.tabs);
  const welcomeOnly =
    tabs.length > 0 && tabs.every((t) => t.input === undefined && /^welcome$/i.test(t.label));
  if (config.get("showHomeOnStartup", true) && !HomePanel.current && (tabs.length === 0 || welcomeOnly)) {
    if (welcomeOnly) await vscode.window.tabGroups.close(tabs, true).catch(() => {});
    HomePanel.show(context, { preserveFocus: false });
  }

  // Not awaited: the install runs in a progress notification while the window is usable.
  installDefaults(context, output, { force: false }).catch((err) =>
    output.appendLine(`[install] ${err && err.stack ? err.stack : err}`),
  );

  // Picked up by the built-in Markdown preview (contributes.markdown.markdownItPlugins).
  return { extendMarkdownIt: (md) => md.use(taskLists) };
}

function deactivate() {}

module.exports = { activate, deactivate };
