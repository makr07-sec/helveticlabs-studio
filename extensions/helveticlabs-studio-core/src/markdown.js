// Markdown files open in the rendered preview by default (workbench.editorAssociations). These
// commands switch a file between reading (preview) and editing (text) in place: the new editor
// opens in the same group and the tab of the other mode closes, so there is never a pair of tabs.
"use strict";

const vscode = require("vscode");

const PREVIEW = "vscode.markdown.preview.editor";
// The built-in Markdown preview editor is registered for *.md only.
const MD_PATH = /\.md$/i;

/** Uri and mode of a tab, if it shows a Markdown file. */
function markdownOf(tab) {
  const input = tab && tab.input;
  if (input instanceof vscode.TabInputCustom && input.viewType === PREVIEW) {
    return { uri: input.uri, mode: "read" };
  }
  if (input instanceof vscode.TabInputText && MD_PATH.test(input.uri.path)) {
    return { uri: input.uri, mode: "edit" };
  }
  return undefined;
}

const activeMarkdown = () => markdownOf(vscode.window.tabGroups.activeTabGroup.activeTab);

async function switchTo(uri, mode) {
  const target = uri instanceof vscode.Uri ? uri : activeMarkdown()?.uri;
  if (!target) return;
  const group = vscode.window.tabGroups.activeTabGroup;
  const key = target.toString();

  const others = () =>
    group.tabs.filter((t) => {
      const md = markdownOf(t);
      return md && md.mode !== mode && md.uri.toString() === key;
    });

  // Save a dirty text tab first so closing it never asks.
  for (const tab of others()) {
    if (tab.isDirty) await vscode.workspace.save(target);
  }

  await vscode.commands.executeCommand(
    "vscode.openWith",
    target,
    mode === "read" ? PREVIEW : "default",
    { preview: false, viewColumn: group.viewColumn },
  );

  const stale = others();
  if (stale.length) await vscode.window.tabGroups.close(stale, true);
}

const edit = (uri) => switchTo(uri, "edit");
const read = (uri) => switchTo(uri, "read");

async function toggle() {
  const current = activeMarkdown();
  if (!current) return;
  await switchTo(current.uri, current.mode === "read" ? "edit" : "read");
}

module.exports = { edit, read, toggle, PREVIEW };
