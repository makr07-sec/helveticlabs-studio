import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  applyProductBranding,
  checksumOf,
  filterSettings,
  fontFaces,
  parseFontsourceCss,
  parseJsonc,
} from "../scripts/lib/brand.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (...p) => readFileSync(path.join(ROOT, ...p), "utf8");

test("product branding sets, deletes and adds trusted domains without touching version", () => {
  const product = {
    nameShort: "VSCodium",
    version: "1.143.1",
    checksums: { a: "x" },
    updateUrl: "https://example.invalid",
    linkProtectionTrustedDomains: ["https://open-vsx.org"],
  };
  const branding = JSON.parse(read("branding", "product.json"));
  const out = applyProductBranding(product, branding);
  assert.equal(out.nameShort, "HelveticLabs Studio");
  assert.equal(out.version, "1.143.1");
  assert.deepEqual(out.checksums, { a: "x" });
  assert.equal("updateUrl" in out, false);
  assert.deepEqual(out.builtInExtensionsEnabledWithAutoUpdates, []);
  assert.deepEqual(out.linkProtectionTrustedDomains, [
    "https://open-vsx.org",
    "https://studio.helveticlabs.org",
  ]);
  assert.equal(product.nameShort, "VSCodium", "input is not mutated");
});

test("branding never sets version or checksums", () => {
  assert.throws(() => applyProductBranding({}, { set: { version: "1" } }), /version/);
  assert.throws(() => applyProductBranding({}, { set: { checksums: {} } }), /checksums/);
});

test("trusted publishers cover every default extension", () => {
  const { set } = JSON.parse(read("branding", "product.json"));
  const list = JSON.parse(read("extensions", "helveticlabs-studio-core", "media", "default-extensions.json"));
  for (const { id } of list.extensions) {
    assert.ok(set.trustedExtensionPublishers.includes(id.split(".")[0]), `${id} publisher trusted`);
  }
});

test("checksum is base64 sha256 without padding", () => {
  // sha256("") = e3b0c442...; base64 47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=
  assert.equal(checksumOf(Buffer.from("")), "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU");
});

test("jsonc parser handles comments, trailing commas and slashes inside strings", () => {
  const text = `{
    // line comment
    "a": "http://x.y/*not a comment*/", /* block */
    "b": [1, 2,],
    "c": "quote \\" // still string",
  }`;
  assert.deepEqual(parseJsonc(text), {
    a: "http://x.y/*not a comment*/",
    b: [1, 2],
    c: 'quote " // still string',
  });
  assert.deepEqual(parseJsonc("﻿{}"), {});
});

test("jsonc parser keeps commas inside strings that look trailing", () => {
  const text = `{ "search.exclude": { "**/{a,}": true, }, "re": "[a,]", "x": "a, }" }`;
  assert.deepEqual(parseJsonc(text), {
    "search.exclude": { "**/{a,}": true },
    re: "[a,]",
    x: "a, }",
  });
});

test("settings filter drops other assistants and Studio-owned keys, keeps the rest", () => {
  const { kept, dropped } = filterSettings({
    "github.copilot.enable": { "*": true },
    "geminicodeassist.project": "p",
    "liveServer.settings.port": 5500,
    "workbench.colorTheme": "Default Dark Modern",
    "workbench.startupEditor": "welcomePage",
    "chat.agent.enabled": true,
    "files.autoSave": "onFocusChange",
    "window.zoomLevel": 2,
    "[python]": { "editor.tabSize": 4, "github.copilot.enable": false },
    "[markdown]": { "github.copilot.enable": false },
  });
  assert.deepEqual(kept, {
    "files.autoSave": "onFocusChange",
    "window.zoomLevel": 2,
    "[python]": { "editor.tabSize": 4 },
  });
  assert.ok(dropped.includes("github.copilot.enable"));
  assert.ok(dropped.includes("[markdown].github.copilot.enable"));
});

test("fontsource css parser keeps latin and latin-ext only", () => {
  const css = `/* x-cyrillic-wght-normal */
@font-face { font-family: 'X'; src: url(./files/x-cyrillic-wght-normal.woff2) format('woff2-variations'); }
/* x-latin-ext-wght-normal */
@font-face { font-family: 'X'; src: url(./files/x-latin-ext-wght-normal.woff2) format('woff2-variations'); }
/* x-latin-wght-normal */
@font-face { font-family: 'X'; src: url(./files/x-latin-wght-normal.woff2) format('woff2-variations'); }`;
  assert.deepEqual(
    parseFontsourceCss(css).map((f) => [f.subset, f.file]),
    [
      ["latin-ext", "x-latin-ext-wght-normal.woff2"],
      ["latin", "x-latin-wght-normal.woff2"],
    ],
  );
});

test("shipped font faces point at the prefix and block instead of swap", () => {
  const { css, files } = fontFaces("hls-fonts/");
  assert.equal(files.length, 10);
  for (const f of files) assert.ok(css.includes(`url(hls-fonts/${f.name})`));
  assert.ok(!css.includes("font-display: swap"));
  for (const family of ["Inter Variable", "JetBrains Mono Variable", "Archivo Variable"]) {
    assert.ok(css.includes(`'${family}'`), family);
  }
});

test("themes: valid colors and the same keys in both", () => {
  const dark = JSON.parse(read("extensions", "helveticlabs-studio-core", "themes", "graphite-dark.json"));
  const light = JSON.parse(read("extensions", "helveticlabs-studio-core", "themes", "paper-light.json"));
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  for (const theme of [dark, light]) {
    for (const [k, v] of Object.entries(theme.colors)) assert.match(v, hex, `${theme.name} ${k}`);
    for (const rule of theme.tokenColors) {
      if (rule.settings.foreground) assert.match(rule.settings.foreground, hex);
    }
  }
  assert.deepEqual(Object.keys(dark.colors).sort(), Object.keys(light.colors).sort());
  assert.equal(dark.tokenColors.length, light.tokenColors.length);
});

test("extension manifest: themes, commands and defaults are consistent", () => {
  const pkg = JSON.parse(read("extensions", "helveticlabs-studio-core", "package.json"));
  const labels = pkg.contributes.themes.map((t) => t.label);
  const d = pkg.contributes.configurationDefaults;
  assert.ok(labels.includes(d["workbench.colorTheme"]));
  assert.ok(labels.includes(d["workbench.preferredLightColorTheme"]));
  assert.equal(d["chat.disableAIFeatures"], true);
  assert.equal(d["gitlens.ai.enabled"], false);
  const commands = new Set(pkg.contributes.commands.map((c) => c.command));
  for (const k of pkg.contributes.keybindings) assert.ok(commands.has(k.command), k.command);
  for (const m of pkg.contributes.menus["editor/title"]) assert.ok(commands.has(m.command), m.command);
  // Application-scope keys live in user-defaults.json; VS Code refuses them as extension defaults.
  const user = JSON.parse(read("extensions", "helveticlabs-studio-core", "media", "user-defaults.json"));
  for (const k of Object.keys(user.settings)) assert.equal(k in d, false, k);
  assert.equal(user.settings["update.mode"], "none");
});

test("extension util helpers", () => {
  const { isSubset, branchFromHead, timeAgo, escapeHtml } = require(
    "../extensions/helveticlabs-studio-core/src/util.js",
  );
  assert.ok(isSubset({ "*.md": "x" }, { "*.md": "x", "*.html": "y" }));
  assert.ok(!isSubset({ "*.md": "x" }, { "*.md": "z" }));
  assert.ok(isSubset([1, 2], [1, 2]));
  assert.ok(!isSubset("a", undefined));
  assert.equal(branchFromHead("ref: refs/heads/feat/x\n"), "feat/x");
  assert.equal(branchFromHead("0123456789abcdef0123456789abcdef01234567"), "0123456");
  assert.equal(branchFromHead(""), "");
  const now = Date.UTC(2026, 0, 10);
  assert.equal(timeAgo(now - 30_000, now), "just now");
  assert.equal(timeAgo(now - 5 * 60_000, now), "5 min ago");
  assert.equal(timeAgo(now - 3 * 3600_000, now), "3 h ago");
  assert.equal(timeAgo(now - 30 * 3600_000, now), "yesterday");
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});

test("task list plugin renders boxes and leaves other lists alone", () => {
  const MarkdownIt = require("markdown-it");
  const { taskLists } = require("../extensions/helveticlabs-studio-core/src/taskLists.js");
  const md = new MarkdownIt({ html: false }).use(taskLists);
  const html = md.render("- [ ] open\n- [x] done\n- plain\n\n1. [X] numbered\n\n- [ ]no space\n");
  assert.match(html, /<ul class="contains-task-list">/);
  assert.match(html, /<li class="task-list-item"><span class="hls-check" role="img" aria-label="open"><\/span>open<\/li>/);
  assert.match(html, /<span class="hls-check hls-check-done" role="img" aria-label="done"><\/span>done/);
  assert.match(html, /<li>plain<\/li>/);
  assert.match(html, /<ol class="contains-task-list">/);
  assert.match(html, /\[ \]no space/);
});

test("installer script is UTF-8 with a BOM (ISCC reads a script without one as ANSI)", () => {
  const bytes = readFileSync(path.join(ROOT, "installer", "studio.iss"));
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
});
