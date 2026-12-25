# HelveticLabs Studio — implementation plan

Status 2026-12-08: built (phases 0-7 done). Studio 0.1.0 is installed on the owner's PC and
studio.helveticlabs.org is live. This file is kept as the record of the plan and the probe facts;
day-to-day work follows `README.md` and `CLAUDE.md`.

## Goal

The owner's own editor for daily work. It is VS Code, but nicer, with only Claude Code as AI, and
code stays on the machine. Claude Code itself talks to Anthropic; nothing else does.

What it has to do well (owner's words, 2026-12-04):
- Claude Code always at hand.
- Find and open files fast.
- A good Markdown reader that refreshes when the file changes on disk (Claude edits now.md,
  tasklist.md and the like).
- Its own name, icon, colors, layout and start page, plus preinstalled extensions.

Plus a short project page at **studio.helveticlabs.org** (phase 6).

## Owner decisions (2026-12-04)

| Topic | Decision |
| --- | --- |
| Name | **HelveticLabs Studio** |
| Look | **Graphite + red**: near-black graphite, calm greys, Swiss red `#e5484d` as the accent. A matching light theme "Paper" ships too. |
| Extensions | All four groups: Python, Web (Vue/React/TS), Docker + SQL, Git extra. Claude Code and the Markdown reader always. |
| Settings | Take over the owner's VS Code settings (git, autosave, terminal, Claude Code). Drop the Copilot, Gemini, Cody and Live Server keys. VS Code stays installed, and both run side by side. |
| Updates | The owner lets Claude run updates in a Dependabot round. One command per update (see CLAUDE.md, phase 5). |
| Site | studio.helveticlabs.org. Design follows the Codescry site, with Studio colors and screenshots from the app. Message: VS Code is too basic; no code in the cloud as with Cursor; many IDEs exist, none was good enough. |

Still open, ask the owner when you get there:
1. Should the site offer a download? The default is no: it is a personal project, and the page
   only presents it.
2. Should the GitHub repo be private or public? **Decided 2026-12-25: public, MIT.** The site
   links the source and still offers no installer.
3. Should Studio get an entry in the WIKI `hub.json` registry? The default is no while it is
   private.

## Approach: an overlay on VSCodium, no compile

Studio does **not** build VS Code from source. That route needs the Visual Studio C++ Build Tools
(about 10 GB plus a UAC prompt), 30–60 minutes per build, and patches to rebase every month.

Instead, `npm run build`:
1. downloads the pinned VSCodium Windows zip (`upstream.json`, sha256 checked),
2. lays our branding over it (product.json, workbench CSS, fonts, icons, exe resources, launcher),
3. drops in our built-in extension `helveticlabs-studio-core` (themes, defaults, Home page,
   Markdown reader commands, first-run extension install).

`npm run installer` then wraps the result with Inno Setup. An update means bumping
`upstream.json` and rebuilding. If a later wish needs a real core change (a new workbench
feature), switch to a source build then. The same branding pieces carry over.

**Legal** (checked 2026-12-04):
- The Code-OSS and VSCodium source is MIT. Forking and private use are fine, and so is
  distribution. Keep `LICENSE.txt` and `ThirdPartyNotices.txt`.
- Never use "Visual Studio Code" or the VS Code logo as the name or icon. Describing it as "based
  on VSCodium / Code - OSS, not affiliated with Microsoft" is fine.
- No Microsoft Marketplace: its terms allow only Microsoft's products. VSCodium already points at
  Open VSX.
- Microsoft's proprietary extensions are not allowed in forks: Pylance, C/C++, C# Dev Kit,
  Remote-SSH/WSL/Containers, Live Share and Copilot. Use free replacements.
- **Claude Code is not bundled.** It is "© Anthropic, all rights reserved". The core extension
  installs it from Open VSX on first start (publisher Anthropic, verified, 2.1.336 on
  2026-12-03).

## Phase 0 — done (2026-12-04, not committed)

Repo `helveticlabs-studio`, `git init` on `main`, nothing committed yet.

- `package.json` with scripts and devDependencies (installed): `innosetup@6.4.1` (ISCC.exe in
  `node_modules/innosetup/bin`), `rcedit@5.0.2` (ESM, `import { rcedit } from "rcedit"`),
  `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono` and `playwright-core`.
  Still to add: `@fontsource-variable/archivo` (the brand wordmark font, wdth axis).
- `.gitignore` covers node_modules, .cache, build, dist and site/dist.
- `upstream.json` pins VSCodium **1.143.17232** (2026-10-28), sha256 `a1090868…53c1d`. The zip is
  already downloaded to `.cache/`.
- `scripts/make-icons.py` (Pillow) draws the icon from one geometry: a graphite squircle, the red
  mountain ridge from the HelveticLabs banner, a white Swiss cross and a soft red glow. It uses a
  thicker variant at 32 px and below. The outputs are committed:
  - `branding/icons/`: app.ico (16–256), code_70x70.png, code_150x150.png, icon-512.png, icon.svg,
    installer-wizard.bmp (164×314) and installer-small.bmp (55×58)
  - `site/public/`: favicon.ico, icon-192/512.png, apple-touch-icon.png, icon.svg
  - `extensions/helveticlabs-studio-core/media/`: icon.svg, icon.png
  - Checked by eye at 512, 64, 32 and 16 px and on a dark taskbar strip: readable.
- `scripts/gen-themes.mjs` builds both palettes into
  `extensions/helveticlabs-studio-core/themes/graphite-dark.json` and `paper-light.json`, with
  381 workbench colors, 32 token rules and semantic colors. All values were validated as hex.
  - Layer model: `bg0` is the frame (title, activity and status bar, plus the gaps), `bg1` the
    cards (editor, side bars, panel), `bg2` the widgets, `bg3` hover and `bg4` selection. Red is
    used for the cursor, active markers, buttons, badges and match highlights. Selection is
    neutral blue-grey, not red.

## Facts found while probing (save the next chat the digging)

**VSCodium zip layout:** `VSCodium.exe`, `VSCodium.VisualElementsManifest.xml`,
`bin/{codium.cmd, codium, codium-tunnel.exe}`,
`resources/app/{product.json, package.json, LICENSE.txt, ThirdPartyNotices.txt, out/, extensions/ (95)}`.
- Extract with `C:\Windows\System32\tar.exe -xf` (bsdtar). Git-Bash `tar` fails on zip.
- `bin/codium.cmd` runs `"%~dp0..\VSCodium.exe" "%~dp0..\resources\app\out\cli.js" %*` with
  `ELECTRON_RUN_AS_NODE=1`.

**product.json keys to set:** nameShort, nameLong = `HelveticLabs Studio`; applicationName =
`helveticlabs-studio`; dataFolderName = `.helveticlabs-studio`; sharedDataFolderName;
win32MutexName = `helveticlabsstudio`; win32DirName, win32NameVersion, win32RegValueName and
win32ShellNameShort; win32AppUserModelId = `HelveticLabs.Studio`; win32TunnelServiceMutex and
win32TunnelMutex; urlProtocol = `helveticlabs-studio`; serverApplicationName,
serverDataFolderName and tunnelApplicationName; new GUIDs for win32x64AppId and
win32x64UserAppId; downloadUrl = `https://studio.helveticlabs.org`; add
`https://studio.helveticlabs.org` to linkProtectionTrustedDomains.
- **Delete:** `updateUrl` (otherwise it offers a VSCodium update that would overwrite Studio),
  `releaseNotesUrl`, `reportIssueUrl`, `voiceWsUrl` (a Microsoft voice endpoint),
  `builtInExtensionsEnabledWithAutoUpdates` (Copilot Chat).
- Keep `defaultChatAgent` (removing it may break code that expects it). Hide AI with
  `chat.disableAIFeatures: true` instead.
- **Keep** `version` (1.143.17232): extension compatibility (`engines.vscode`) reads it. Studio's
  own version lives in our package.json and in the exe resources.
- `checksums` has 10 entries, paths relative to `resources/app/out/` (for example
  `vs/workbench/workbench.desktop.main.css`). Value = `sha256(file)` in base64 with `=` stripped.
  Recompute every entry after patching, or the "installation appears to be corrupt" banner shows.
- User data goes to `%APPDATA%\HelveticLabs Studio` (from nameShort), extensions to
  `~/.helveticlabs-studio/extensions`.

**Settings present in 1.143** (grep of workbench.desktop.main.js): `chat.disableAIFeatures`,
`workbench.secondarySideBar.defaultVisibility`, `workbench.activityBar.location`,
`window.commandCenter`, `workbench.startupEditor`, `workbench.editorAssociations`.
- Mermaid in the Markdown preview is **built in** (`extensions/mermaid-markdown-features`). No
  mermaid extension is needed.
- The Markdown preview custom editor id is `vscode.markdown.preview.editor`.

**Claude Code extension** (2.1.280 in the owner's VS Code):
- `claudeCode.preferredLocation`: `sidebar` | `panel`. It contributes a secondary-sidebar container
  `claude-sidebar-secondary`.
- Commands: `claude-vscode.sidebar.open`, `claude-vscode.editor.open`,
  `claude-vscode.newConversation` and `claude-vscode.focus` (Ctrl+Esc).
- Login is shared with the CLI (`~/.claude`), so nothing to set up in Studio.

**Open VSX** (checked 2026-12-04, all verified): `anthropic.claude-code` 2.1.336,
`davidanson.vscode-markdownlint`, `ms-python.python` 2026.10.0, `ms-python.debugpy`,
`detachhead.basedpyright` (replaces Pylance), `charliermarsh.ruff`, `vue.volar`,
`dbaeumer.vscode-eslint`, `bradlc.vscode-tailwindcss`, `docker.docker` 0.19.2, `mtxr.sqltools`,
`mtxr.sqltools-driver-pg`, `eamodio.gitlens`, `donjayamanne.githistory`,
`pkief.material-icon-theme` (MIT) and `miguelsolorio.symbols`.
- `ms-azuretools.vscode-docker` is stale there (2.0.0, 2025-05). Check
  `ms-azuretools.vscode-containers` first, else use only `docker.docker`.
- `miguelsolorio.symbols` and `fluent-icons` show no license on Open VSX. Read their repo
  licenses before making one the default icon theme; otherwise use `pkief.material-icon-theme`.
- Replacement for Remote-SSH if wanted later: `jeanp413.open-remote-ssh` (not checked).

**Owner's VS Code settings** (`%APPDATA%\Code\User\settings.json`, 31 keys, plain JSON, no
keybindings.json, `snippets/` folder present):
- Keep: git.*, files.autoSave `onFocusChange`, explorer.confirm*, `window.zoomLevel: 2`,
  terminal.* (default profile Command Prompt), python.defaultInterpreterPath, files.associations,
  `claudeCode.selectedModel: opus` and `claudeCode.preferredLocation: sidebar`.
- Drop: `github.copilot.*`, `geminicodeassist.*`, `liveServer.*`.

**Brand:** HelveticLabs uses Archivo (expanded, wordmark), Inter and JetBrains Mono
(`brand/helveticlabs-banner/`). The banner is a mountain ridge with a Swiss cross on navy. Studio
swaps navy for graphite and red.

## Phase 1 — core extension `extensions/helveticlabs-studio-core` (~1.5 h)

Plain JS, no bundler, `engines.vscode: ^1.100.0`, `activationEvents: ["onStartupFinished"]`.

**package.json `contributes`:**
- `themes`: HelveticLabs Graphite (vs-dark) and HelveticLabs Paper (vs).
- `markdown.previewStyles`: `./media/markdown.css`. Inter 15 px, line height 1.7, max width
  760 px, calm headings, tables with zebra rows, code blocks on bg2, red left border on quotes.
- `configurationDefaults` (test that each one takes effect; extension defaults may not apply to
  every setting. If one fails, set it in the user settings on first run instead):
  ```jsonc
  "workbench.colorTheme": "HelveticLabs Graphite",
  "workbench.preferredDarkColorTheme": "HelveticLabs Graphite",
  "workbench.preferredLightColorTheme": "HelveticLabs Paper",
  "workbench.iconTheme": "material-icon-theme",          // or symbols, see license check
  "workbench.activityBar.location": "top",
  "workbench.secondarySideBar.defaultVisibility": "visible", // check the enum
  "workbench.startupEditor": "none",
  "workbench.tips.enabled": false,
  "workbench.welcomePage.walkthroughs.openOnInstall": false,
  "workbench.editor.empty.hint": "hidden",
  "workbench.list.smoothScrolling": true,
  "workbench.tree.indent": 14,
  "workbench.layoutControl.enabled": true,
  "window.commandCenter": true,
  "window.titleSeparator": " · ",
  "editor.fontFamily": "'JetBrains Mono Variable', 'JetBrains Mono', Consolas, monospace",
  "editor.fontSize": 14, "editor.lineHeight": 1.65, "editor.fontLigatures": true,
  "editor.minimap.enabled": false,
  "editor.cursorBlinking": "smooth", "editor.cursorSmoothCaretAnimation": "on", "editor.cursorWidth": 2,
  "editor.smoothScrolling": true,
  "editor.renderLineHighlight": "all",
  "editor.bracketPairColorization.enabled": true, "editor.guides.bracketPairs": "active",
  "editor.stickyScroll.enabled": true,
  "editor.padding.top": 12,
  "editor.overviewRulerBorder": false, "editor.hideCursorInOverviewRuler": true,
  "editor.scrollbar.verticalScrollbarSize": 10, "editor.scrollbar.horizontalScrollbarSize": 10,
  "[markdown]": { "editor.wordWrap": "on" },
  "terminal.integrated.fontFamily": "'JetBrains Mono Variable', Consolas, monospace",
  "terminal.integrated.fontSize": 13, "terminal.integrated.cursorStyle": "line",
  "terminal.integrated.smoothScrolling": true,
  "explorer.compactFolders": false,
  "markdown.preview.fontFamily": "'Inter Variable', Inter, 'Segoe UI', sans-serif",
  "markdown.preview.fontSize": 15, "markdown.preview.lineHeight": 1.7,
  "workbench.editorAssociations": { "*.md": "vscode.markdown.preview.editor" },
  "telemetry.telemetryLevel": "off", "telemetry.feedback.enabled": false,
  "workbench.enableExperiments": false,
  "workbench.settings.enableNaturalLanguageSearch": false,
  "chat.disableAIFeatures": true,
  "update.mode": "none", "update.showReleaseNotes": false,
  "claudeCode.preferredLocation": "sidebar"
  ```
- `configuration`: `helveticlabsStudio.projectsRoot` (string, default empty) and
  `helveticlabsStudio.showHomeOnStartup` (bool, default true).
- `commands`:
  - `helveticlabsStudio.home` ("Studio: Home")
  - `helveticlabsStudio.markdown.edit` (icon `$(edit)`)
  - `helveticlabsStudio.markdown.read` (icon `$(book)`)
  - `helveticlabsStudio.installDefaults` ("Studio: Install recommended extensions")
- `menus.editor/title` (group `navigation`): edit shows when
  `activeCustomEditorId == 'vscode.markdown.preview.editor'`; read shows when
  `resourceLangId == markdown && !activeCustomEditorId`.
- `keybindings`: Ctrl+Alt+H for Home. Ctrl+Alt+M toggles read/edit on a Markdown file.

**src/extension.js:**
- **First run**: `media/default-extensions.json` lists Claude Code, markdownlint, Python, debugpy,
  basedpyright, Ruff, Volar, ESLint, Tailwind, Docker, SQLTools + pg driver, GitLens,
  Git History and the icon theme. In `globalState` keep the set of ids already *attempted*. For
  every id that is neither attempted nor installed, run
  `executeCommand('workbench.extensions.installExtension', id)` inside one progress
  notification. Record each attempt, so an extension the owner uninstalls is never pushed back,
  and ids added to the list later still install. Errors go to the "HelveticLabs Studio" output
  channel and one closing notification. Afterwards run `claude-vscode.sidebar.open`.
- **Startup**: if `showHomeOnStartup` is on and no tab is open
  (`window.tabGroups.all.every(g => g.tabs.length === 0)`), open Home.
- **Markdown**: edit runs `vscode.openWith(uri, 'default')`; read runs
  `vscode.openWith(uri, 'vscode.markdown.preview.editor')`. Take the uri from
  `tabGroups.activeTabGroup.activeTab.input` (TabInputCustom or TabInputText).

**Home** (webview panel `helveticlabsStudio.home`, strict CSP with a nonce, fonts from
`media/fonts`, colors from `--vscode-*` variables so both themes fit). English UI like the rest of
the fleet.
- Header: icon, "HELVETICLABS STUDIO" in Archivo expanded and a short greeting.
- Search pill: "Search files, commands, symbols… Ctrl P". The first keystroke sends
  `workbench.action.quickOpen` with the typed text, so Quick Open takes over the focus.
- Four action tiles with their shortcuts: Ask Claude (`claude-vscode.focus`, Ctrl+Esc), Open
  folder, Find in files, New terminal.
- Projects: the git repos directly under `projectsRoot`, shown as cards with name, branch from
  `.git/HEAD` and last change. A click opens the folder; a small button opens it in a new window.
- Recent: folders and files from `executeCommand('_workbench.getRecentlyOpened')` (internal but
  stable; Project Manager uses it). Markdown entries open in the reader.
- Notes: Markdown files in the workspace root, newest first (for example now.md and tasklist.md),
  opening in the reader.
- A small shortcut cheat sheet at the bottom.
- Text never cut off: wrap, no ellipsis (fleet rule).

## Phase 2 — `scripts/build.mjs` + branding (~1 h)

Input `upstream.json`, output `build/HelveticLabsStudio-win32-x64/`.
1. Download the zip if `.cache/` lacks it (GitHub release URL), then check the sha256 against
   `upstream.json`. Abort on a mismatch.
2. Wipe the output, then extract with `C:\Windows\System32\tar.exe`.
3. `product.json`: apply `branding/product.json` (`{ "set": {…}, "delete": […],
   "addTrustedDomains": […] }`), see the key list above.
4. `resources/app/package.json`: set `name` to `helveticlabs-studio` and `author` to HelveticLabs.
5. Fonts: copy the woff2 files of Inter, JetBrains Mono and Archivo (latin + latin-ext) to
   `resources/app/out/vs/workbench/hls-fonts/`. Append the `@font-face` rules plus
   `branding/workbench.css` to `out/vs/workbench/workbench.desktop.main.css`. The URLs are relative
   (`hls-fonts/x.woff2`); the workbench CSP has `font-src 'self'`.
6. Recompute all `product.checksums`.
7. Icons: write app.ico to `resources/app/resources/win32/code.ico` and the two PNGs over
   code_70x70 and code_150x150.
8. Exe: rename `VSCodium.exe` to `HelveticLabsStudio.exe`, and the VisualElementsManifest with it
   (ShortDisplayName "HelveticLabs Studio", BackgroundColor `#0D0E11`). Then run `rcedit`: icon,
   version-string (ProductName, FileDescription "HelveticLabs Studio", CompanyName "HelveticLabs",
   LegalCopyright, OriginalFilename, InternalName), file-version and product-version = our
   package.json version.
9. `bin/`: delete `codium`, `codium.cmd` and `codium-tunnel.exe`. Write `helveticlabs-studio.cmd`
   and `studio.cmd`, both calling the new exe the same way the old cmd did.
10. Copy the core extension to `resources/app/extensions/helveticlabs-studio-core/`, with the fonts
    in its `media/fonts`.
11. Write `HelveticLabsStudio-NOTICE.txt` to the app root: what Studio is, "based on VSCodium,
    not affiliated with Microsoft", and the OFL texts of the three fonts.
12. Print a summary: version, size, changed files.

`scripts/check-upstream.mjs` reads the latest VSCodium release
(`gh api repos/VSCodium/vscodium/releases/latest` or the public API) and prints pinned vs latest,
plus the sha256 of the new zip (from the `.sha256` asset).

**`branding/workbench.css`, the look (iterate in phase 3):**
- Frame and cards: workbench background `bg0`; editor, side bars, auxiliary bar and panel are
  `bg1` cards with about a 6 px gap and 12 px radius.
  - Preferred technique: on the part, `position: relative; overflow: hidden`, plus a `::after`
    with `inset: 0`, `border-radius: 12px`, `box-shadow: 0 0 0 12px var(--frame)` and
    `pointer-events: none`. It paints the gap without touching layout, and `position: fixed`
    hover and suggest widgets are not clipped.
  - **Avoid** `clip-path` on parts: it would cut hover and suggest widgets that reach past the
    editor.
  - The Claude Code panel is an overlay webview positioned over the auxiliary bar, outside the
    part DOM. Look up its element in DevTools and round it with `clip-path: inset(… round 12px)`
    on the overlay itself (no overflow widgets there).
- Tabs as pills (radius 8 px, 4 px vertical margin, active = bg2); a rounded command center;
  quick input, menus, notifications, dialogs, hover and suggest widgets get 10 px radius and a
  soft shadow; list rows rounded with a 4 px side margin; thin scrollbars; a slimmer status bar.
- UI font `'Inter Variable'` on `.monaco-workbench`, with the `--vscode-font-family` override for
  webviews if needed.
- Check both themes at zoom 0 and at the owner's `window.zoomLevel: 2`.

## Phase 3 — screenshots and visual iteration (~1.5 h)

`scripts/screenshots.mjs`:
- Start the built exe with `--user-data-dir .cache/shot-user` (wiped each run),
  `--extensions-dir .cache/shot-ext` (kept, so extensions download only once),
  `--remote-debugging-port=9333` and the demo folder. Then use `chromium.connectOverCDP` from
  playwright-core.
  - Playwright's `_electron.launch` may fail because VSCodium can disable Node inspect fuses. CDP
    over the Chromium flag works regardless.
- **Demo project** `.cache/demo-project/`: a small, made-up project (a few TS and Python files, a
  README.md with a table and a mermaid diagram, a notes.md). **Never** take screenshots of the
  owner's repos or Claude sessions. Claude Code shows the session history per folder, and the
  demo folder has none.
- Shots (1600×1000, light and dark): Home; editor with code plus Claude on the right; Markdown
  reader; Quick Open over the editor.
- Saved to `site/public/shots/*.png` (and webp).
- Iterate on `workbench.css` until it looks exceptional (fleet bar, see memory
  `dashboard-design-bar`). Look at every shot, both themes and both zoom levels.

## Phase 4 — installer, settings import, real test (~1 h)

`installer/studio.iss` + `scripts/installer.mjs` (ISCC from `node_modules/innosetup/bin`, defines
`AppVersion`, `SourceDir` and `OutputDir`); output `dist/HelveticLabsStudio-Setup-<ver>.exe`.
- User install, no admin: `PrivilegesRequired=lowest`, `DefaultDirName={autopf}\HelveticLabs
  Studio` (lands in `%LOCALAPPDATA%\Programs`). Own fixed AppId GUID; `AppMutex=helveticlabsstudio`
  so setup sees a running Studio; English and German, `WizardStyle=modern`, our bmp files and icon.
- `[InstallDelete]` `{app}\resources`, so no stale files remain after an update.
- Tasks: desktop icon (off); "Open with HelveticLabs Studio" for files and folders, including the
  folder background (on; HKCU\Software\Classes, `uninsdeletekey`; on Windows 11 it sits under
  "Show more options"); add `{app}\bin` to the user PATH (on; `[Code]` add/remove in
  HKCU\Environment, `ChangesEnvironment=yes`).
- Start menu shortcut with `AppUserModelID: HelveticLabs.Studio`; "Launch" at the end.
- Unsigned. Locally built files carry no Mark-of-the-Web, so no SmartScreen.

`scripts/import-vscode-settings.mjs [--projects-root <dir>] [--force]`:
- Read `%APPDATA%\Code\User\settings.json` (JSONC tolerant: comments and trailing commas), drop the
  keys above, set `helveticlabsStudio.projectsRoot`.
- Write `%APPDATA%\HelveticLabs Studio\User\settings.json` only if it is missing (with `--force`,
  merge and keep a .bak). Copy `snippets/`.
- Run it for the owner with `--projects-root "<folder with the projects>"`.

**Test on the real install** (write each as a test case in ManualTestPlans.md, from TC-001):
- Install, start, and the first run installs every extension. Claude Code sits in the right side
  bar and is signed in (shared `~/.claude`).
- Ctrl+P opens files fast; Home shows the projects, recent items and notes.
- Open `now.md`: it renders. Change the file from outside (PowerShell `Add-Content`) and the
  reader refreshes without a click. Edit and read switch both ways.
- Settings: theme, fonts and AI off. No Copilot or chat UI anywhere.
- No call to Microsoft: watch with `Get-NetTCPConnection -OwningProcess` or Resource Monitor while
  idle (allowed: open-vsx.org, Anthropic through Claude Code).
- "Open with" on a folder; `studio .` in a new terminal; uninstall removes the menu entries and
  the PATH entry; the user data stays.
- Updating over an existing install keeps settings and extensions.

## Phase 5 — repo docs + GitHub (~0.5 h)

- `README.md`: what it is, build (`npm ci`, `npm run dist`), install, legal notes.
- `CLAUDE.md`: layout, commands, rules (no Microsoft Marketplace, never bundle Claude Code, keep
  `version`, recompute checksums). Also **the update recipe for a Dependabot round**:
  `npm run check-upstream` → set version and sha256 in `upstream.json` → `npm run dist` →
  `npm run screenshots` (look at them) → install over the old one → check the TC smoke list →
  CHANGELOG entry → PR.
- `CHANGELOG.md` (0.1.0, written for users), `LICENSE`, `THIRD_PARTY_NOTICES.md` (VSCodium/Code-OSS
  MIT, fonts OFL, Inno Setup license), `ManualTestPlans.md`.
  - LICENSE: our own code is MIT like the base. Public fleet repos use PolyForm NC; ask the owner
    if the repo goes public.
- `tests/`: node:test for the product.json transform, the checksum function, the JSONC settings
  filter and the theme generator (valid hex, both themes have the same keys).
- GitHub repo (owner decision: private or public), branch, PR, code-review skill, merge as usual.
  No CI needed (Actions minutes; the build needs Windows). Say so in the README.

## Phase 6 — site studio.helveticlabs.org (~2 h)

> **Changed 2026-12-08:** the owner did not want two sites that look alike, so the site now has
> its own look (Graphite by default with a Paper switch for the whole page, tab-strip bar, the
> icon's ridge, a red title with a caret); see README "Site". The Codescry layout below is how
> version 0.1.0 of the site started.

**Design:** follow the Codescry landing page (`codescry/frontend/landing.html`,
`src/landing/landing.css` with 567 lines, `landing.ts`; Vite site config `vite.site.config.ts`).
That means the same structure: grain, top nav, a big display headline, a glow, sections and the
footer. Swap in the Studio palette (graphite, red), Archivo/Inter/JetBrains Mono through
fontsource (no Google Fonts, memory `self-hosted-fonts`), the Studio icon, and the screenshots
from phase 3.

**Content** (English like the fleet sites; keep it short, the owner wants a brief presentation):
1. Hero: "Your editor. Nothing extra." (or similar), one line: an editor built on VSCodium with
   Claude Code, and your code stays on your machine. Screenshot.
2. "Why": VS Code felt too basic; Cursor's approach is good, but its AI features run your code
   through Cursor's servers; tried many IDEs, none fit. So: build one.
   - **Write fair and true** about others. No claim that cannot be backed, for example "Cursor
     routes code through its servers for AI features" (true, including with your own API key).
     No mockery.
3. What it does: Claude Code built in, find and open files fast, a Markdown reader that updates
   live, own look (Graphite / Paper). Three or four tiles, each with a shot.
4. Privacy, honest: no telemetry, no Microsoft services, extensions from Open VSX. **Claude Code
   sends what you give it to Anthropic**: say it plainly.
5. Footer: "Based on VSCodium / Code - OSS (MIT). Not affiliated with Microsoft or Anthropic." Plus
   imprint and privacy links, either to helveticlabs.org's pages or to own pages copied the way
   codescry does it (check what codescry links).
- Download / source only if the owner decides so (open questions 1 and 2).

**Build:** `site/` with its own small Vite setup (`index.html`, `src/site.css`, `src/site.ts`,
`public/` already holds the icons); `npm run site:build` → `site/dist`. Text never cut off; check
320 px; Lighthouse (performance, a11y, SEO); canonical
`https://studio.helveticlabs.org`; OG image from a screenshot. No analytics unless the owner wants
the codescry pattern (check what `codescry/frontend/src/landing/analytics.ts` does first).

**Deploy** (memories `vercel-site-projects-no-git`, `namecheap-dns-api`, `frontend-vercel-deploy`):
- New Vercel project `helveticlabs-studio-site` in the `helveticlabs` team, **not linked to Git**
  (a Git link deploys an empty site to production). `vercel deploy --prod` of `site/dist` by
  hand, the way codescry's pages.yml does.
- Add the domain `studio.helveticlabs.org` to the project. A subdomain needs no www (like
  `status.helveticlabs.org`).
- DNS: from the VPS with the Namecheap API, **getHosts first, then setHosts with every existing
  record plus** `studio` CNAME → `cname.vercel-dns.com`, keeping `EmailType`. setHosts replaces
  all records; a slip takes helveticlabs.org, api, status and mail down. Send the credentials as a
  0600 temp file and shred it afterwards.
  - The owner already named this subdomain (2026-12-04), so it is approved; touch nothing else.
- Verify: `dig`/`nslookup`, `curl -I https://studio.helveticlabs.org` 200, TLS valid, the page in a
  real browser (desktop + 320 px), every link 200.
- Optional: an Uptime Kuma monitor (memory `uptime-kuma-fleet`).

## Phase 7 — wrap up

- tasklist.md: put the chat line back to the template.
- now.md: owner steps only if any remain (for example "install and use Studio").
- Memory `helveticlabs-studio`: update the status and the answers to the open questions.

## Risks

- **`configurationDefaults` scope**: some settings may ignore extension defaults. Fallback: write
  them into the user settings on first run, only keys the user has not set.
- **Workbench CSS breaks on upstream DOM changes**: keep selectors few and broad
  (`.part.editor`, `.quick-input-widget`, …); check the screenshots after every update.
- **Claude Code overlay webview**: its DOM may differ; if clipping fails, accept square corners
  there rather than fighting it.
- **Exe rename**: if anything still expects `VSCodium.exe` (jump list, tunnel), grep `out/` for
  it; worst case keep the old name and only change the icon and resources.
- **Microsoft blocking forks**: not relevant here, since we never use their marketplace or
  extensions.
