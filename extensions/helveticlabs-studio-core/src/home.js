// Home page: search pill, quick actions, projects, recent items and notes. A webview panel whose
// HTML is rendered here from fresh data each time it becomes visible.
"use strict";

const vscode = require("vscode");
const path = require("node:path");
const fs = require("node:fs/promises");
const crypto = require("node:crypto");
const markdown = require("./markdown");
const { timeAgo, branchFromHead, escapeHtml: esc } = require("./util");
const icons = require("./icons");

const VIEW_TYPE = "helveticlabsStudio.home";
// The built-in Markdown preview editor is registered for *.md only.
const MD_PATH = /\.md$/i;

// Commands the page may run. Anything else posted from the webview is ignored.
const ACTIONS = {
  claude: { title: "Ask Claude", hint: "Open Claude Code on the right", keys: ["Ctrl", "Esc"], icon: "spark" },
  openFolder: { title: "Open folder", hint: "Pick a project folder", keys: ["Ctrl", "K", "Ctrl", "O"], icon: "folder" },
  findInFiles: { title: "Find in files", hint: "Search the whole workspace", keys: ["Ctrl", "Shift", "F"], icon: "search" },
  terminal: { title: "New terminal", hint: "Open a shell in the panel", keys: ["Ctrl", "Shift", "`"], icon: "terminal" },
};

const SHORTCUTS = [
  [["Ctrl", "P"], "Open a file"],
  [["Ctrl", "Shift", "P"], "Run a command"],
  [["Ctrl", "Esc"], "Focus Claude"],
  [["Ctrl", "Alt", "M"], "Read / edit Markdown"],
  [["Ctrl", "B"], "Toggle side bar"],
  [["Ctrl", "J"], "Toggle panel"],
  [["Ctrl", "Alt", "B"], "Toggle Claude bar"],
  [["Ctrl", "Alt", "H"], "Home"],
];

class HomePanel {
  static viewType = VIEW_TYPE;
  /** @type {HomePanel | undefined} */
  static current;

  /** @param {vscode.ExtensionContext} context */
  static show(context, { preserveFocus = false } = {}) {
    if (HomePanel.current) {
      HomePanel.current.panel.reveal(undefined, preserveFocus);
      HomePanel.current.render();
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      VIEW_TYPE,
      "Home",
      { viewColumn: vscode.ViewColumn.One, preserveFocus },
      HomePanel.options(context),
    );
    HomePanel.current = new HomePanel(context, panel);
  }

  static revive(context, panel) {
    panel.webview.options = HomePanel.options(context);
    HomePanel.current = new HomePanel(context, panel);
  }

  static options(context) {
    return {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, "media")],
    };
  }

  constructor(context, panel) {
    this.context = context;
    this.panel = panel;
    this.disposables = [];
    panel.iconPath = {
      light: vscode.Uri.joinPath(context.extensionUri, "media", "home-light.svg"),
      dark: vscode.Uri.joinPath(context.extensionUri, "media", "home-dark.svg"),
    };
    panel.onDidDispose(() => this.dispose(), null, this.disposables);
    panel.onDidChangeViewState((e) => e.webviewPanel.visible && this.render(), null, this.disposables);
    panel.webview.onDidReceiveMessage((m) => this.onMessage(m), null, this.disposables);
    vscode.workspace.onDidChangeWorkspaceFolders(() => this.render(), null, this.disposables);
    vscode.workspace.onDidChangeConfiguration(
      (e) => e.affectsConfiguration("helveticlabsStudio.projectsRoot") && this.render(),
      null,
      this.disposables,
    );
    this.render();
  }

  dispose() {
    this.disposed = true;
    HomePanel.current = undefined;
    for (const d of this.disposables.splice(0)) d.dispose();
  }

  async onMessage(msg) {
    if (!msg || typeof msg.type !== "string") return;
    const run = (id, ...args) => vscode.commands.executeCommand(id, ...args);
    try {
      switch (msg.type) {
        case "quickOpen":
          return run("workbench.action.quickOpen", typeof msg.text === "string" ? msg.text : "");
        case "action":
          return this.runAction(msg.id);
        case "openFolder": {
          const uri = this.knownUri(msg.uri);
          if (uri) return run("vscode.openFolder", uri, { forceNewWindow: !!msg.newWindow });
          return;
        }
        case "openFile": {
          const uri = this.knownUri(msg.uri);
          if (!uri) return;
          if (MD_PATH.test(uri.path)) return markdown.read(uri);
          return run("vscode.open", uri, { preview: false });
        }
        case "settings":
          return run("workbench.action.openSettings", "helveticlabsStudio.projectsRoot");
        case "refresh":
          return this.render();
      }
    } catch (err) {
      vscode.window.showErrorMessage(`Home: ${err && err.message ? err.message : err}`);
    }
  }

  async runAction(id) {
    const run = (cmd, ...args) => vscode.commands.executeCommand(cmd, ...args);
    switch (id) {
      case "claude": {
        const all = await vscode.commands.getCommands(true);
        if (all.includes("claude-vscode.sidebar.open")) return run("claude-vscode.sidebar.open");
        const pick = await vscode.window.showInformationMessage(
          "Claude Code is not installed yet.",
          "Install now",
        );
        if (pick) return run("helveticlabsStudio.installDefaults");
        return;
      }
      case "openFolder":
        return run("workbench.action.files.openFolder");
      case "findInFiles":
        return run("workbench.action.findInFiles");
      case "terminal":
        return run("workbench.action.terminal.new");
    }
  }

  /** Only URIs the page was given may be opened (no arbitrary paths from the webview). */
  knownUri(value) {
    if (typeof value !== "string" || !this.allowed || !this.allowed.has(value)) return undefined;
    return vscode.Uri.parse(value, true);
  }

  async render() {
    const token = (this.renderToken = (this.renderToken || 0) + 1);
    let data;
    try {
      data = await collect();
    } catch (err) {
      console.error("[home] collect failed", err);
      return;
    }
    // A newer render started meanwhile, or the tab was closed while the folders were read.
    if (token !== this.renderToken || this.disposed) return;
    this.allowed = new Set([
      ...data.projects.map((p) => p.uri),
      ...data.recentFolders.map((r) => r.uri),
      ...data.recentFiles.map((r) => r.uri),
      ...data.notes.map((n) => n.uri),
    ]);
    this.panel.webview.html = html(this.panel.webview, this.context, data);
  }
}

// ---------------------------------------------------------------- data

async function collect() {
  const root = vscode.workspace.getConfiguration("helveticlabsStudio").get("projectsRoot", "");
  const [projects, recent, notes] = await Promise.all([
    root ? listProjects(root) : Promise.resolve([]),
    listRecent(),
    listNotes(),
  ]);
  return { root, projects, ...recent, notes };
}

async function mtimeOf(p) {
  try {
    return (await fs.stat(p)).mtimeMs;
  } catch {
    return 0;
  }
}

async function listProjects(root) {
  let entries;
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch {
    return [];
  }
  const repos = await Promise.all(
    entries
      .filter((e) => e.isDirectory() && !e.name.startsWith("."))
      .map(async (e) => {
        const dir = path.join(root, e.name);
        const git = path.join(dir, ".git");
        let stat;
        try {
          stat = await fs.stat(git);
        } catch {
          return undefined;
        }
        let branch = "";
        let changed = 0;
        if (stat.isDirectory()) {
          branch = branchFromHead(await fs.readFile(path.join(git, "HEAD"), "utf8").catch(() => ""));
          changed = Math.max(
            await mtimeOf(path.join(git, "logs", "HEAD")),
            await mtimeOf(path.join(git, "index")),
            await mtimeOf(path.join(git, "FETCH_HEAD")),
          );
        } else {
          changed = stat.mtimeMs;
        }
        return { name: e.name, path: dir, uri: vscode.Uri.file(dir).toString(), branch, changed };
      }),
  );
  return repos.filter(Boolean).sort((a, b) => b.changed - a.changed);
}

function toUri(value) {
  if (!value) return undefined;
  if (value instanceof vscode.Uri) return value;
  try {
    return vscode.Uri.from(value);
  } catch {
    return undefined;
  }
}

function describe(uri) {
  const fsPath = uri.scheme === "file" ? uri.fsPath : uri.toString();
  const name = path.basename(uri.path) || fsPath;
  const parent = uri.scheme === "file" ? path.dirname(fsPath) : uri.authority || uri.scheme;
  return { name, parent };
}

async function listRecent() {
  let recent;
  try {
    recent = await vscode.commands.executeCommand("_workbench.getRecentlyOpened");
  } catch {
    recent = undefined;
  }
  const open = new Set((vscode.workspace.workspaceFolders || []).map((f) => f.uri.toString()));
  const recentFolders = [];
  for (const w of (recent && recent.workspaces) || []) {
    const uri = toUri(w.folderUri) || toUri(w.workspace && w.workspace.configPath);
    if (!uri || open.has(uri.toString())) continue;
    recentFolders.push({ uri: uri.toString(), ...describe(uri), workspace: !w.folderUri });
    if (recentFolders.length >= 8) break;
  }
  const recentFiles = [];
  for (const f of (recent && recent.files) || []) {
    const uri = toUri(f.fileUri);
    if (!uri) continue;
    recentFiles.push({ uri: uri.toString(), ...describe(uri), md: MD_PATH.test(uri.path) });
    if (recentFiles.length >= 8) break;
  }
  return { recentFolders, recentFiles };
}

async function listNotes() {
  const notes = [];
  for (const folder of vscode.workspace.workspaceFolders || []) {
    if (folder.uri.scheme !== "file") continue;
    let entries;
    try {
      entries = await fs.readdir(folder.uri.fsPath, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (!e.isFile() || !MD_PATH.test(e.name)) continue;
      const p = path.join(folder.uri.fsPath, e.name);
      notes.push({
        name: e.name,
        folder: folder.name,
        uri: vscode.Uri.file(p).toString(),
        changed: await mtimeOf(p),
      });
    }
  }
  return notes.sort((a, b) => b.changed - a.changed).slice(0, 10);
}

// ---------------------------------------------------------------- html

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const kbd = (keys) =>
  `<span class="keys">${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join("")}</span>`;

function projectCard(p) {
  return `<li class="project">
    <button class="project-main" data-open-folder="${esc(p.uri)}" title="${esc(p.path)}">
      <span class="project-name">${esc(p.name)}</span>
      <span class="project-meta">
        ${p.branch ? `<span class="chip">${icons.branch}${esc(p.branch)}</span>` : ""}
        ${p.changed ? `<span class="when">${esc(timeAgo(p.changed))}</span>` : ""}
      </span>
    </button>
    <button class="icon-btn" data-open-folder="${esc(p.uri)}" data-new-window="1"
      aria-label="Open ${esc(p.name)} in a new window" title="Open in new window">${icons.external}</button>
  </li>`;
}

function rowItem({ uri, name, parent, kind }) {
  const attr = kind === "folder" ? "data-open-folder" : "data-open-file";
  const icon = kind === "folder" ? icons.folder : kind === "md" ? icons.book : icons.file;
  return `<li><button class="row" ${attr}="${esc(uri)}">
    <span class="row-icon">${icon}</span>
    <span class="row-text"><span class="row-name">${esc(name)}</span>
    <span class="row-path">${esc(parent)}</span></span>
  </button></li>`;
}

function section(title, body, extra = "") {
  return `<section class="block"><header class="block-head"><h2>${esc(title)}</h2>${extra}</header>${body}</section>`;
}

function html(webview, context, data) {
  const nonce = crypto.randomBytes(16).toString("base64");
  const media = (...p) => webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, "media", ...p));
  const csp = [
    "default-src 'none'",
    `style-src ${webview.cspSource}`,
    `font-src ${webview.cspSource}`,
    `img-src ${webview.cspSource} data:`,
    `script-src 'nonce-${nonce}'`,
  ].join("; ");

  const projects = data.root
    ? data.projects.length
      ? `<ul class="projects">${data.projects.map(projectCard).join("")}</ul>`
      : `<p class="empty">No git repositories in <code>${esc(data.root)}</code>.</p>`
    : `<p class="empty">Set a projects folder to list your repositories here.
         <button class="link" data-settings>Choose folder</button></p>`;

  const recentFolders = data.recentFolders.map((r) => rowItem({ ...r, kind: "folder" })).join("");
  const recentFiles = data.recentFiles
    .map((r) => rowItem({ ...r, kind: r.md ? "md" : "file" }))
    .join("");
  const notes = data.notes
    .map((n) => rowItem({ uri: n.uri, name: n.name, parent: `${n.folder} · ${timeAgo(n.changed)}`, kind: "md" }))
    .join("");

  const actions = Object.entries(ACTIONS)
    .map(
      ([id, a]) => `<button class="action ${id === "claude" ? "action-primary" : ""}" data-action="${id}">
        <span class="action-icon">${icons[a.icon]}</span>
        <span class="action-title">${esc(a.title)}</span>
        <span class="action-hint">${esc(a.hint)}</span>
        ${kbd(a.keys)}
      </button>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${media("fonts", "fonts.css")}">
<link rel="stylesheet" href="${media("home.css")}">
<title>Home</title>
</head>
<body>
<main class="home">
  <header class="hero">
    <img class="hero-icon" src="${media("icon.svg")}" alt="" width="56" height="56">
    <div class="hero-text">
      <h1 class="wordmark">HelveticLabs <span>Studio</span></h1>
      <p class="greeting">${esc(greeting())}. ${
        vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length
          ? `You are in <strong>${esc(vscode.workspace.name || "")}</strong>.`
          : "Pick up where you left off."
      }</p>
    </div>
  </header>

  <label class="search" for="search">
    <span class="search-icon">${icons.search}</span>
    <input id="search" type="text" autocomplete="off" spellcheck="false"
      placeholder="Search files, commands, symbols…" aria-label="Search files, commands and symbols">
    ${kbd(["Ctrl", "P"])}
  </label>

  <nav class="actions" aria-label="Quick actions">${actions}</nav>

  <div class="columns">
    ${section(
      "Projects",
      projects,
      data.root ? `<button class="link" data-settings title="${esc(data.root)}">Change folder</button>` : "",
    )}
    <div class="side">
      ${notes ? section("Notes in this workspace", `<ul class="rows">${notes}</ul>`) : ""}
      ${recentFolders ? section("Recent folders", `<ul class="rows">${recentFolders}</ul>`) : ""}
      ${recentFiles ? section("Recent files", `<ul class="rows">${recentFiles}</ul>`) : ""}
    </div>
  </div>

  <footer class="shortcuts" aria-label="Keyboard shortcuts">
    ${SHORTCUTS.map(([k, label]) => `<div class="shortcut">${kbd(k)}<span>${esc(label)}</span></div>`).join("")}
  </footer>
</main>
<script nonce="${nonce}" src="${media("home.js")}"></script>
</body>
</html>`;
}

module.exports = { HomePanel, greeting };
