// Studio defaults come from two places:
// 1. package.json configurationDefaults: window/resource-scope settings VS Code accepts as
//    extension defaults. A self-check confirms each one took effect.
// 2. media/user-defaults.json: application/machine-scope settings VS Code refuses as extension
//    defaults (update.mode, telemetry, ...).
// Anything that did not take effect is written once into the user settings, only where the user
// has no value of their own. A key written once is never written again unless forced, so removing
// it is respected.
"use strict";

const vscode = require("vscode");
const fs = require("node:fs");
const path = require("node:path");
const { isSubset } = require("./util");

const WRITTEN_KEY = "hls.defaultsWritten";

function wantedDefaults(context) {
  const fromManifest = context.extension.packageJSON.contributes.configurationDefaults || {};
  const file = path.join(context.extensionPath, "media", "user-defaults.json");
  const fromUser = JSON.parse(fs.readFileSync(file, "utf8")).settings || {};
  return { ...fromManifest, ...fromUser };
}

/**
 * @param {vscode.ExtensionContext} context
 * @param {vscode.OutputChannel} output
 * @param {{ force: boolean }} options force = also rewrite keys written before (still never
 *   overrides a value the user set)
 */
async function ensureDefaults(context, output, { force }) {
  const wanted = wantedDefaults(context);
  const written = new Set(context.globalState.get(WRITTEN_KEY, []));
  const config = vscode.workspace.getConfiguration();
  const applied = [];

  for (const [key, value] of Object.entries(wanted)) {
    if (key.startsWith("[")) continue; // language overrides always apply
    const info = config.inspect(key);
    if (!info || info.defaultValue === undefined) {
      // Setting not registered (yet): its extension is not installed. Retried next start.
      continue;
    }
    if (isSubset(value, info.defaultValue)) continue; // the extension default took effect
    if (info.globalValue !== undefined) continue; // the user decided
    if (written.has(key) && !force) continue; // written once, the user removed it since
    await config.update(key, value, vscode.ConfigurationTarget.Global);
    written.add(key);
    applied.push(key);
  }

  await context.globalState.update(WRITTEN_KEY, [...written]);
  if (applied.length) {
    output.appendLine(`[defaults] written to user settings: ${applied.join(", ")}`);
  }
  if (force) {
    vscode.window.showInformationMessage(
      applied.length
        ? `Studio defaults applied: ${applied.length} setting(s).`
        : "Studio defaults are already in place.",
    );
  }
  return applied;
}

module.exports = { ensureDefaults };
