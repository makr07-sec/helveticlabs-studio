# HelveticLabs Studio — Manual Test Plan

The hand-run tests for HelveticLabs Studio. Before a release (and after every VSCodium update), run
all of it; for a small fix, at least the smoke test at the end. After a change, run the sections
the UI Surface Index maps to the files you touched. A case passes only when everything after the
arrow holds. Tick a case by writing `[x]`; Studio's Markdown reader shows the box.

Studio is VSCodium with its own branding, theme, defaults and the built-in extension
`helveticlabs-studio-core`. There is no account and no server. Network use: Open VSX (extensions)
and Claude Code (Anthropic).

## Maintenance rules

1. **Everything reachable in the UI has at least one case:** the Home page, every command and
   button of the core extension, the installer tasks and the first-run behaviour.
2. **Update the plan in the same change that changes the UI.**
3. **IDs are stable.** New cases take the next free number (currently **TC-028**) and go in their
   topical section. Numbers are never reused. A retired case is marked `**RETIRED —** reason`.
4. **Commands with no UI entry** (palette only) are marked `[palette]`.
5. **When a case fails because Studio changed on purpose,** fix the case. When it fails because
   Studio broke, fix Studio. Never delete a failing case to make the run pass.

## Environment

| What | Value |
| --- | --- |
| OS | Windows 11, x64 |
| Installer | `dist/HelveticLabsStudio-Setup-<version>.exe` from `npm run dist` |
| Install folder | `%LOCALAPPDATA%\Programs\HelveticLabs Studio` |
| User data | `%APPDATA%\HelveticLabs Studio`, extensions in `~/.helveticlabs-studio/extensions` |
| Fresh first run | Uninstall, then delete `%APPDATA%\HelveticLabs Studio` and `~/.helveticlabs-studio` |
| Claude Code | Signed in through the CLI (`~/.claude`), shared with VS Code |

## UI Surface Index

| Area | Files | Cases |
| --- | --- | --- |
| Installer | `installer/studio.iss`, `scripts/installer.mjs` | TC-001, TC-002, TC-019–TC-021 |
| Branding and look | `branding/*`, `scripts/build.mjs`, `themes/*` | TC-003, TC-004, TC-022 |
| First run and defaults | `src/firstRun.js`, `src/defaults.js`, `media/*.json` | TC-005–TC-008, TC-027 |
| Home page | `src/home.js`, `media/home.*` | TC-009–TC-013 |
| Markdown reader | `src/markdown.js`, `src/taskLists.js`, `media/markdown.css` | TC-014–TC-017 |
| Privacy | `branding/product.json`, defaults | TC-018 |
| Settings import | `scripts/import-vscode-settings.mjs` | TC-023 |
| Site | `site/*`, `scripts/site-images.py` | TC-024–TC-026, TC-029, TC-030 |

## 1. Install

- [ ] **TC-001** Run the setup without admin rights, keep both tasks on ("Open with", `studio`
  command), finish with "Launch".
  → No UAC prompt. Studio starts. The Start menu has "HelveticLabs Studio" with the new icon.
- [ ] **TC-002** Install a newer build over the running Studio.
  → Setup asks to close Studio, then updates. Settings, extensions and open folders stay.

## 2. Branding and look

- [ ] **TC-003** Look at the title bar, taskbar, Alt+Tab and Help → About.
  → Name "HelveticLabs Studio", the graphite and red icon everywhere; About says VSCodium 1.143
  based. No "Visual Studio Code" anywhere, no "installation appears to be corrupt" banner.
- [ ] **TC-004** Switch between HelveticLabs Graphite and HelveticLabs Paper (Ctrl+K Ctrl+T), at
  `window.zoomLevel` 0 and 2.
  → Rounded panels with gaps, pill tabs, Inter in the UI, JetBrains Mono in editor and terminal.
  No text cut off; hover, suggest and find widgets are not clipped at the panel edges.
- [ ] **TC-022** Close all editors in a window.
  → The empty editor shows the mountain mark as a faint watermark (not the VSCodium logo).

## 3. First run and defaults

- [ ] **TC-005** First start on a fresh profile with internet.
  → A progress notification installs 16 extensions one by one, then "HelveticLabs Studio is
  ready". Welcome and walkthrough tabs that extensions open are closed again; Explorer and Home
  are shown; Claude Code is open in the right side bar.
- [ ] **TC-006** Ask Claude something in the right side bar.
  → Claude answers; it is signed in without a new login (shared with the CLI).
- [ ] **TC-007** Uninstall GitLens, restart Studio twice.
  → GitLens is not installed again.
- [ ] **TC-027** First start on a fresh profile without internet, close the warning, then start
  again with internet.
  → The first start warns that the installs failed and says Studio tries again; the second start
  installs them without a click. After three failed starts in a row Studio stops trying on its own.
- [ ] **TC-008** `Studio: Install Recommended Extensions` [palette] after uninstalling one.
  → It installs only the missing one. With nothing missing: "All recommended extensions are
  installed."

## 4. Home page

- [ ] **TC-009** Start Studio on a folder with no open editors; also press Ctrl+Alt+H.
  → Home opens: wordmark, greeting, search pill, four action tiles, Projects, Notes, Recent,
  shortcuts. Turning off `helveticlabsStudio.showHomeOnStartup` stops it opening at start.
- [ ] **TC-010** Type a letter into the search pill.
  → Quick Open opens with that letter and keeps the focus; Enter on an empty pill opens it too.
- [ ] **TC-011** Click each action tile.
  → Ask Claude focuses Claude Code (or offers to install it); Open folder, Find in files and New
  terminal do what they say.
- [ ] **TC-012** Projects with `helveticlabsStudio.projectsRoot` set, then empty.
  → Set: every git repository of that folder as a card with branch and last change, newest first;
  a click opens it, the arrow button opens it in a new window. Empty: a hint with "Choose folder".
- [ ] **TC-013** Notes and Recent.
  → Notes lists the Markdown files of the workspace root and opens them in the reader; Recent
  folders and files open on click. Long names wrap, nothing is cut off (also at a narrow window).

## 5. Markdown reader

- [ ] **TC-014** Open `now.md` from the Explorer.
  → It opens rendered (Inter, reading column, styled tables, quotes and code).
- [ ] **TC-015** While it is open, append a line from PowerShell:
  `Add-Content now.md "- test line"`.
  → The reader shows the new line within a second, without a click.
- [ ] **TC-016** Pencil button, then book button; also Ctrl+Alt+M twice.
  → Switches to the text editor and back in the same tab; never two tabs of the same file.
- [ ] **TC-017** A file with `- [ ]` / `- [x]` items and a mermaid block.
  → Open items show an empty box, done items a red checked box with dimmed text; the diagram
  renders.

## 6. Privacy

- [ ] **TC-018** Idle Studio for 5 minutes with Resource Monitor → Network open (or
  `Get-NetTCPConnection -OwningProcess`).
  → Connections only to open-vsx.org, GitHub (extension updates) and Anthropic (Claude Code). No
  Microsoft telemetry or marketplace hosts. No Copilot or chat UI anywhere.

## 7. Shell integration and uninstall

- [ ] **TC-019** Right-click a folder, a file and the background of a folder (Windows 11: "Show
  more options").
  → "Open with HelveticLabs Studio" opens each in Studio.
- [ ] **TC-020** New terminal, in PowerShell and in Git Bash: `studio .` and `studio --version`.
  → Opens the folder in Studio; the version prints (both shells).
- [ ] **TC-021** Uninstall from Windows Settings.
  → Program, shortcuts, context menu entries and the PATH entry are gone;
  `%APPDATA%\HelveticLabs Studio` (settings) stays.

## 8. Settings import

- [ ] **TC-023** `npm run import-settings -- --projects-root "<dir>"` on a machine with VS Code.
  → Studio gets VS Code's settings minus Copilot, Gemini, Live Server, theme and startup editor;
  the projects root is set; a second run without `--force` refuses to overwrite.

## 9. Site (studio.helveticlabs.org)

- [ ] **TC-024** Open the site on a desktop browser and click every tab in the bar.
  → Each jumps to its section below the sticky bar; the tab of the section in view looks open
  (page colour, red line on top) and follows the scrolling. The footer's Imprint and Privacy open
  the pages on helveticlabs.org.
- [ ] **TC-025** Open the site, then click Paper in the bar (phone: under the first screenshot),
  then Graphite.
  → The page opens dark (Graphite). Paper turns the whole page and every screenshot light, and
  Graphite back; the pressed button is filled; the red ridge stays visible in both. Clicking
  anywhere else on the page does not change the theme.
- [ ] **TC-026** Phone width 320 px (DevTools): open and close the menu, scroll the whole page.
  → No sideways scrolling, no text cut off; the menu covers the page, ✕ and Esc close it; each
  "Inside" item shows its own screenshot under its text.
- [ ] **TC-029** Desktop width (1280 px or more): scroll slowly through "What's inside".
  → The screenshot on the right stays in place and changes to match the text beside it (editor,
  Quick Open, Markdown, Home); the current item's heading is darker than the others. With
  "reduce motion" turned on in the system, it changes without fading and the ridge appears
  without being drawn.
- [ ] **TC-030** Open the site at 1440 px, then at 320, 340 and 360 px (DevTools).
  → "Nothing extra." is red and a red caret follows the full stop on the same line at every
  width; the caret blinks a few times after loading, then stays. With "reduce motion" turned on
  in the system it does not blink.

- [ ] **TC-031** Open the site at 1440 px and at 320 px and click "Build your own" in the bar (phone:
  in the menu). → The section says Studio is open source (MIT) with no ready-made installer and lists
  four steps with the commands; its button and "Source on GitHub" in the footer open the public
  repository. The commands wrap on a phone, nothing is cut off.

## Smoke test

TC-001, TC-003, TC-005, TC-006, TC-009, TC-014, TC-015, TC-016.

## Coverage notes

- The build itself is covered by `npm test` (product transform, checksums, fonts, themes,
  manifest consistency, task lists) and by `npm run screenshots` for the look.
- Open VSX availability is outside our control; TC-005 fails without internet by design (the
  failure notification offers "Retry", and TC-027 covers the retry on the next start).
