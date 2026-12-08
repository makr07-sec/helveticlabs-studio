// Pure helpers shared by build.mjs, import-vscode-settings.mjs and the tests.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

/**
 * Apply branding/product.json ({ set, delete, addTrustedDomains }) to VSCodium's product.json.
 * Returns a new object; `version` and `checksums` are never touched here.
 */
export function applyProductBranding(product, branding) {
  const out = structuredClone(product);
  for (const [key, value] of Object.entries(branding.set ?? {})) {
    if (key === "version" || key === "checksums") throw new Error(`branding must not set ${key}`);
    out[key] = value;
  }
  for (const key of branding.delete ?? []) delete out[key];
  const domains = new Set(out.linkProtectionTrustedDomains ?? []);
  for (const d of branding.addTrustedDomains ?? []) domains.add(d);
  out.linkProtectionTrustedDomains = [...domains];
  return out;
}

/** VS Code's integrity checksum: sha256 in base64 without padding. */
export function checksumOf(buffer) {
  return createHash("sha256").update(buffer).digest("base64").replace(/=+$/, "");
}

export function sha256Hex(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

// Fonts: fontsource CSS files we take the latin and latin-ext faces from.
export const FONT_SOURCES = [
  { pkg: "@fontsource-variable/inter", css: ["wght.css", "wght-italic.css"] },
  { pkg: "@fontsource-variable/jetbrains-mono", css: ["wght.css", "wght-italic.css"] },
  { pkg: "@fontsource-variable/archivo", css: ["wdth.css"] },
];
const SUBSETS = new Set(["latin", "latin-ext"]);

/**
 * Parse a fontsource CSS file into its @font-face blocks for the subsets we ship.
 * Returns [{ subset, css, file }] where `file` is the woff2 file name the block points at.
 */
export function parseFontsourceCss(text) {
  const faces = [];
  const re = /\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g;
  for (const m of text.matchAll(re)) {
    const block = m[2];
    const url = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(block);
    if (!url) continue;
    const file = url[1];
    const subset = /-(latin-ext|latin|cyrillic-ext|cyrillic|greek-ext|greek|vietnamese)-/.exec(file)?.[1];
    if (!SUBSETS.has(subset)) continue;
    faces.push({ subset, css: block, file });
  }
  return faces;
}

/**
 * Build @font-face CSS for all shipped fonts with urls `${prefix}${file}` plus the list of
 * source files to copy. `font-display: block` keeps the editor from measuring a fallback font.
 */
export function fontFaces(prefix) {
  const files = [];
  const blocks = [];
  for (const { pkg, css } of FONT_SOURCES) {
    const dir = path.dirname(require.resolve(`${pkg}/package.json`));
    for (const name of css) {
      for (const face of parseFontsourceCss(readFileSync(path.join(dir, name), "utf8"))) {
        files.push({ src: path.join(dir, "files", face.file), name: face.file });
        blocks.push(
          face.css
            .replace(/url\(\.\/files\/([^)]+)\)/, (_, f) => `url(${prefix}${f})`)
            .replace(/font-display:\s*swap/, "font-display: block"),
        );
      }
    }
  }
  return { css: blocks.join("\n"), files };
}

/** Licenses of the shipped fonts (OFL texts), for the notice file. */
export function fontLicenses() {
  return FONT_SOURCES.map(({ pkg }) => {
    const dir = path.dirname(require.resolve(`${pkg}/package.json`));
    return { pkg, text: readFileSync(path.join(dir, "LICENSE"), "utf8") };
  });
}

/**
 * Tolerant JSONC parse: line and block comments and trailing commas, strings kept intact.
 */
export function parseJsonc(text) {
  let out = "";
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < n && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (c === "/" && text[i + 1] === "/") {
      while (i < n && text[i] !== "\n") i++;
    } else if (c === "/" && text[i + 1] === "*") {
      i = text.indexOf("*/", i + 2);
      i = i < 0 ? n : i + 2;
    } else {
      out += c;
      i++;
    }
  }
  return JSON.parse(dropTrailingCommas(out).replace(/^﻿/, "") || "{}");
}

/** Remove commas before `}` or `]`, outside strings only (a string may hold ",}" or ",]"). */
function dropTrailingCommas(text) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (c === ",") {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j++;
      if (text[j] !== "}" && text[j] !== "]") out += c;
    } else {
      out += c;
    }
  }
  return out;
}

// VS Code settings that must not come along: other AI assistants and tools Studio leaves out.
export const DROPPED_SETTING_PREFIXES = [
  "github.copilot",
  "geminicodeassist",
  "cody.",
  "sourcegraph",
  "liveServer",
  "tabnine",
  "codeium",
  "windsurf",
  "chat.",
  "inlineChat.",
  "workbench.colorTheme",
  "workbench.iconTheme",
  "workbench.productIconTheme",
  "workbench.startupEditor",
  "update.",
  "telemetry.",
  "extensions.autoUpdate",
];

/** Drop the keys above (including language blocks that only held such keys). */
export function filterSettings(settings) {
  const dropped = [];
  const kept = {};
  for (const [key, value] of Object.entries(settings)) {
    if (DROPPED_SETTING_PREFIXES.some((p) => key === p || key.startsWith(p))) {
      dropped.push(key);
      continue;
    }
    if (key.startsWith("[") && value && typeof value === "object") {
      const inner = filterSettings(value);
      dropped.push(...inner.dropped.map((k) => `${key}.${k}`));
      if (Object.keys(inner.kept).length) kept[key] = inner.kept;
      continue;
    }
    kept[key] = value;
  }
  return { kept, dropped };
}
