// Take over VS Code's user settings and snippets into HelveticLabs Studio.
//
//   npm run import-settings -- [--projects-root <dir>] [--force] [--dry-run]
//
// Without --force it only writes when Studio has no settings yet. With --force it merges: Studio's
// existing values win, VS Code's fill the gaps, and the old file is kept as settings.json.bak.
// Snippet files Studio already has are never overwritten. --dry-run only prints the result.
// Keys of other AI assistants and tools Studio leaves out are dropped (see lib/brand.mjs).
import fs from "node:fs";
import path from "node:path";
import { filterSettings, parseJsonc } from "./lib/brand.mjs";

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const appData = process.env.APPDATA;
if (!appData) {
  console.error("✗ APPDATA is not set (Windows only).");
  process.exit(1);
}
const from = path.join(appData, "Code", "User");
const to = path.join(appData, "HelveticLabs Studio", "User");
const fromSettings = path.join(from, "settings.json");
const toSettings = path.join(to, "settings.json");

if (!fs.existsSync(fromSettings)) {
  console.error(`✗ no VS Code settings at ${fromSettings}`);
  process.exit(1);
}

const source = parseJsonc(fs.readFileSync(fromSettings, "utf8"));
const { kept, dropped } = filterSettings(source);
const root = opt("projects-root");
if (root) kept["helveticlabsStudio.projectsRoot"] = path.resolve(root);

const exists = fs.existsSync(toSettings);
if (exists && !flag("force") && !flag("dry-run")) {
  console.error(`✗ Studio already has settings (${toSettings}). Use --force to merge.`);
  process.exit(1);
}
let result = kept;
if (exists) {
  const current = parseJsonc(fs.readFileSync(toSettings, "utf8"));
  result = { ...kept, ...current };
  if (root) result["helveticlabsStudio.projectsRoot"] = kept["helveticlabsStudio.projectsRoot"];
}

console.log(`VS Code: ${Object.keys(source).length} keys → Studio: ${Object.keys(result).length} keys`);
if (dropped.length) console.log(`dropped: ${dropped.join(", ")}`);
if (flag("dry-run")) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

fs.mkdirSync(to, { recursive: true });
if (exists) fs.copyFileSync(toSettings, toSettings + ".bak");
fs.writeFileSync(toSettings, JSON.stringify(result, null, 2) + "\n");
console.log(`✓ ${toSettings}`);

const snippets = path.join(from, "snippets");
if (fs.existsSync(snippets)) {
  const target = path.join(to, "snippets");
  fs.mkdirSync(target, { recursive: true });
  let n = 0;
  for (const f of fs.readdirSync(snippets)) {
    const dst = path.join(target, f);
    // Like the settings: what Studio already has wins, also with --force.
    if (fs.existsSync(dst)) continue;
    fs.copyFileSync(path.join(snippets, f), dst);
    n++;
  }
  console.log(`✓ ${n} snippet file(s) → ${target}`);
}
