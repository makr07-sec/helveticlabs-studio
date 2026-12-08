# HelveticLabs Studio: notes for Claude

The owner's own editor: an overlay on the VSCodium Windows release (no source build). Read
`README.md` first. The original plan with all probe facts is `docs/IMPLEMENTATION_PLAN.md`.

## Commands

```sh
npm ci
npm test                 # unit tests, run before every commit
npm run build            # ~20 s, build/HelveticLabsStudio-win32-x64/
npm run screenshots      # look at every shot after a change to the look or an update
npm run installer        # ~7 min
npm run check-upstream
```

## Rules

- **Never** point Studio at the Microsoft Marketplace or ship a Microsoft proprietary extension.
- **Never** bundle Claude Code. It is installed from Open VSX on first start.
- **Never** change `version` or hand-edit `checksums` in product.json. The build recomputes the
  checksums of everything it touches (otherwise "installation appears to be corrupt").
- Deleting product.json keys can crash the workbench (`builtInExtensionsEnabledWithAutoUpdates`
  must be an array). Set an empty value instead of deleting, and test with a real start.
- Extension `configurationDefaults` only work for window/resource/language-scoped settings.
  Application- or machine-scope keys go into `media/user-defaults.json` (written once into the
  user settings). The test suite checks the split.
- A new default extension needs its publisher in `branding/product.json`
  `trustedExtensionPublishers`, otherwise VS Code asks the user to trust it (test checks this).
- Keep `branding/workbench.css` selectors few and broad. Upstream DOM changes break narrow ones.
  The card look uses `::after` frames; no `clip-path` on parts (it would cut hover widgets).
- Screenshots only of the made-up demo project (`scripts/lib/demo.mjs`). Never of real repos,
  never of Claude sessions.
- Text is never cut off (wrap, no ellipsis); check narrow widths and `window.zoomLevel: 2`.
- A UI change updates `ManualTestPlans.md` (next free TC number) and `CHANGELOG.md`.
- `installer/studio.iss` stays UTF-8 with a BOM (German texts; ISCC reads BOM-less files as ANSI).
  The test suite checks it.
- In Git-Bash heredocs, `\n` inside strings turns into a real newline. Write files with the Write
  tool instead.

## Update recipe (Dependabot round)

1. `npm run check-upstream`. If a newer VSCodium exists, put its version, asset and sha256 into
   `upstream.json`.
2. `npm run build`. Read the output: all 10 checksums must update without errors.
3. `npm run screenshots` and look at every shot (dark, light). Fix `branding/workbench.css` if
   the DOM moved. Also `npm run screenshots -- --zoom 2 --theme dark --only home,markdown`.
4. `npm test`, then `npm run installer` and install over the existing Studio. Check the smoke
   cases in `ManualTestPlans.md` (TC-001, TC-003, TC-004, TC-006).
5. Bump `version` in `package.json`, add a `CHANGELOG.md` entry, open a PR.

npm devDependencies (`rcedit`, `innosetup`, fontsource, `playwright-core`) update the usual way;
after a fontsource bump run the build and check that the fonts still load (test counts 10 files).

## Layout

- `scripts/build.mjs`: download + verify zip, extract, product.json, fonts + workbench.css,
  icons, core extension, checksums, exe rename + rcedit, launchers, notice.
- `scripts/lib/brand.mjs`: pure helpers (product transform, checksum, fonts, JSONC, settings
  filter), covered by `tests/`.
- `extensions/helveticlabs-studio-core/`: plain CommonJS, no bundler, no dependencies.
  `src/defaults.js` (self-check of defaults), `src/firstRun.js` (extension install + tidy),
  `src/home.js` (Home webview), `src/markdown.js` (read/edit), `src/taskLists.js` (markdown-it).
- `site/`: studio.helveticlabs.org, deployed by hand to Vercel (project not linked to Git).
