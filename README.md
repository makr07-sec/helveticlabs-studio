# HelveticLabs Studio

A personal editor for daily work: VSCodium with its own look, a calm layout, a Home page, a Markdown
reader that refreshes live, and Claude Code as the only AI. Code stays on the machine; only Claude
Code talks to Anthropic, and only with what you give it.

Studio is not a fork of the VS Code source. `npm run build` takes the pinned VSCodium Windows
release and lays our branding, theme, defaults and a built-in extension over it. An update is a
version bump and a rebuild.

Site: <https://studio.helveticlabs.org>

It is a personal project, open source under the MIT license. Take it, change it, build your own.
There is no ready-made installer to download: build it yourself with the two commands below.
Issues and ideas are welcome, but there is no support promise and no roadmap.

## What is different from VS Code

- **Name, icon, colors:** HelveticLabs Studio, a graphite and Swiss-red icon, the themes
  *HelveticLabs Graphite* (dark) and *HelveticLabs Paper* (light), Inter and JetBrains Mono.
- **Layout:** rounded cards with gaps, the activity bar on top, Claude Code fixed in the right
  side bar, no minimap, no chat or Copilot UI (`chat.disableAIFeatures`).
- **Home page** (`Ctrl+Alt+H`): search, quick actions, your git projects, recent items and the
  Markdown notes of the workspace.
- **Markdown reader:** `.md` files open rendered and update when the file changes on disk.
  `Ctrl+Alt+M` or the pencil/book button switches between reading and editing. Task lists render
  as checkboxes, Mermaid diagrams work.
- **Extensions on first start** (from Open VSX): Claude Code, markdownlint, Symbols icons, Python,
  debugpy, basedpyright, Ruff, Vue, ESLint, Tailwind, Docker DX, Container Tools, SQLTools + the
  PostgreSQL driver, GitLens and Git History. Each one is installed once; if you remove one, it
  stays removed. An install that fails (no internet) is tried again on the next start, up to three
  times.
- **Quiet:** no telemetry, no experiments, no update checks against VSCodium, GitLens AI and
  Launchpad off.

## Build

Windows, Node 22+.

```sh
git clone https://github.com/makr07-sec/helveticlabs-studio.git
cd helveticlabs-studio
npm ci
npm run build       # build/HelveticLabsStudio-win32-x64/ (about 20 s; downloads VSCodium once)
npm run installer   # dist/HelveticLabsStudio-Setup-<version>.exe (about 7 min, lzma2/max)
npm run dist        # both
npm test            # unit tests (node:test)
```

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run check-upstream` | Shows the pinned and the latest VSCodium release, with the new sha256. |
| `npm run screenshots` | Starts the build on a made-up demo project and saves raw shots to `site/shots-src/` (git-ignored). Options: `--theme dark`, `--only home,editor`, `--zoom 2`, `--out <dir>`. |
| `npm run site:images` | Turns the raw shots into the site's webp files (1200 and 2400 px), the OG card and the icons in `site/public/` (needs Python + Pillow). |
| `npm run site:dev` / `site:build` | Runs or builds the site; output in `site/dist/`. |
| `npm run import-settings` | Copies VS Code's user settings and snippets into Studio, minus other AI assistants. `--projects-root <dir>`, `--force`, `--dry-run`. |
| `npm run themes` | Regenerates both themes from the palettes in `scripts/gen-themes.mjs`. |
| `npm run icons` | Redraws every icon from `scripts/make-icons.py` (needs Python + Pillow). |

There is no CI: the build needs Windows and Actions minutes are scarce. Run `npm test` and a build
locally before every PR.

## Install

Run `dist/HelveticLabsStudio-Setup-<version>.exe`. It installs per user (no admin) to
`%LOCALAPPDATA%\Programs\HelveticLabs Studio`, adds "Open with HelveticLabs Studio" to the Explorer
context menu and the `studio` command to PATH (both optional). Settings live in
`%APPDATA%\HelveticLabs Studio`, extensions in `~/.helveticlabs-studio/extensions`. VS Code and
Studio run side by side without sharing anything. Uninstalling keeps your settings.

The installer is not code-signed. A locally built file carries no Mark of the Web, so SmartScreen
does not ask.

## Your own version

Colors: edit the palettes in `scripts/gen-themes.mjs` and run `npm run themes`. Layout:
`branding/workbench.css`. Then `npm run dist` again. For a build that stays on your own machine that
is all.

Before you publish a version, give it its own identity. Otherwise it calls itself HelveticLabs
Studio, shares settings with it, and its setup file replaces an installed Studio instead of sitting
next to it. The name and the IDs are in these places:

| Where | What to change |
| --- | --- |
| `branding/product.json` | Every name, folder, mutex and protocol, and new GUIDs for the five `AppId` and `clsid` values. |
| `installer/studio.iss` | `AppName`, `AppExe`, `AppPublisher`, `AppId` (the same GUID as `win32x64UserAppId`), `AppMutex`, `OutputBaseFilename`, the `AppUserModelID`s and the registry keys. |
| `scripts/build.mjs`, `scripts/installer.mjs`, `scripts/lib/launch.mjs`, `scripts/import-vscode-settings.mjs` | The exe name, the build folder and the data folders. |
| `extensions/helveticlabs-studio-core/` | The display name in `package.json` and the messages in `src/`. The folder and the setting names can stay. |
| `scripts/make-icons.py` | The icon: redraw it and run `npm run icons`. |

`git grep -i "helveticlabs.\?studio"` finds what is left, spelled with a space, a dot, a hyphen or
nothing in between; `npm test` checks the name in `product.json`, so change it in
`tests/brand.test.mjs` too. New GUIDs come from PowerShell: `[guid]::NewGuid()`.

## Site

<https://studio.helveticlabs.org> is the static page in `site/`, on the Vercel project
`helveticlabs-studio-site` (team helveticlabs). The project is **not linked to Git** on purpose; a
Git build would deploy an empty site.

The site has its own look on purpose, not the one of the other HelveticLabs sites (Codescry has
big all-caps type, grain and a marquee). It wears Studio's Graphite theme, a Paper switch
recolours the whole page and the screenshots, the title ends in red with an editor caret, the bar
is an editor tab strip, the red ridge comes from the icon, and the type is Inter in sentence case.
Keep it that way when sections change.

Deploy by hand:

```sh
npm run screenshots && npm run site:images   # only when the look changed
npm run site:build
cd site/dist
VERCEL_ORG_ID=<team id> VERCEL_PROJECT_ID=<project id> npx --yes vercel@latest deploy --prod --yes --token "$VERCEL_TOKEN"
```

DNS: `studio` CNAME `cname.vercel-dns.com` on helveticlabs.org (Namecheap).

## Layout

```text
branding/          product.json overrides, workbench.css, icons
extensions/helveticlabs-studio-core/
                   built-in extension: themes, defaults, Home, Markdown reader, first-run install
installer/         Inno Setup script
scripts/           build, installer, screenshots, settings import, upstream check, generators
site/              studio.helveticlabs.org (Vite)
tests/             node:test unit tests
upstream.json      pinned VSCodium version + sha256
```

## Legal

- Code - OSS and VSCodium are MIT licensed; their license and third-party notices ship unchanged
  in `resources/app`. Studio's own code is MIT too (see `LICENSE`). That license covers the code in
  this repository; the VSCodium binaries the build downloads, the fonts and the extensions
  installed at runtime keep their own (see `THIRD_PARTY_NOTICES.md`).
- The names HelveticLabs and HelveticLabs Studio and the icon stand for this project. If you
  publish your own version, give it another name and icon (`branding/product.json`,
  `scripts/make-icons.py`).
- Studio is not affiliated with or endorsed by Microsoft. It does not use the name or logo of
  Visual Studio Code, and it never talks to the Microsoft Marketplace (its terms allow Microsoft
  products only). Extensions come from [Open VSX](https://open-vsx.org).
- Microsoft's proprietary extensions (Pylance, C/C++, C# Dev Kit, Remote, Live Share, Copilot) are
  not allowed in builds like this; Studio uses open replacements.
- Claude Code is © Anthropic and not bundled. Studio installs it from Open VSX on first start; it
  runs under Anthropic's terms.
- Fonts (Inter, JetBrains Mono, Archivo) are under the SIL Open Font License 1.1. Details in
  `THIRD_PARTY_NOTICES.md`.
