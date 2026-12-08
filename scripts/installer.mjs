// Wrap build/HelveticLabsStudio-win32-x64 into dist/HelveticLabsStudio-Setup-<version>.exe with
// Inno Setup (ISCC from the innosetup npm package). Run `npm run build` first.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(ROOT, "build", "HelveticLabsStudio-win32-x64");
const OUT = path.join(ROOT, "dist");
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));

if (!fs.existsSync(path.join(SOURCE, "HelveticLabsStudio.exe"))) {
  console.error("✗ no build found. Run `npm run build` first.");
  process.exit(1);
}

const iscc = path.join(path.dirname(require.resolve("innosetup/package.json")), "bin", "ISCC.exe");
fs.mkdirSync(OUT, { recursive: true });
const t0 = Date.now();
const r = spawnSync(
  iscc,
  [
    `/DAppVersion=${version}`,
    `/DSourceDir=${SOURCE}`,
    `/DOutputDir=${OUT}`,
    "/Q",
    path.join(ROOT, "installer", "studio.iss"),
  ],
  { stdio: "inherit" },
);
if (r.status !== 0) {
  console.error(`✗ ISCC failed (${r.status ?? r.error})`);
  process.exit(1);
}
const file = path.join(OUT, `HelveticLabsStudio-Setup-${version}.exe`);
const mb = (fs.statSync(file).size / 1048576).toFixed(0);
console.log(`✓ ${path.relative(ROOT, file)}  ${mb} MB  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
