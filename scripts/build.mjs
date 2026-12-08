// Build HelveticLabs Studio: the pinned VSCodium Windows zip plus our branding and core extension.
// Output: build/HelveticLabsStudio-win32-x64/. Usage: npm run build
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rcedit } from "rcedit";
import {
  applyProductBranding,
  checksumOf,
  fontFaces,
  fontLicenses,
  sha256Hex,
} from "./lib/brand.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache");
const OUT = path.join(ROOT, "build", "HelveticLabsStudio-win32-x64");
const APP = path.join(OUT, "resources", "app");
const EXE = "HelveticLabsStudio.exe";
const TAR = "C:\\Windows\\System32\\tar.exe";

const pkg = readJson(path.join(ROOT, "package.json"));
const upstream = readJson(path.join(ROOT, "upstream.json")).vscodium;
const changed = [];

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}
function writeJson(p, data) {
  fs.writeFileSync(p, JSON.stringify(data, null, "\t") + "\n");
  changed.push(path.relative(OUT, p));
}
function step(msg) {
  console.log(`\n▸ ${msg}`);
}

// 1. zip: download if missing, verify sha256 ---------------------------------------------
async function ensureZip() {
  step(`VSCodium ${upstream.version}`);
  fs.mkdirSync(CACHE, { recursive: true });
  const zip = path.join(CACHE, upstream.asset);
  if (!fs.existsSync(zip)) {
    const url = `https://github.com/VSCodium/vscodium/releases/download/${upstream.version}/${upstream.asset}`;
    console.log(`  downloading ${url}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`download failed: ${res.status} ${res.statusText}`);
    fs.writeFileSync(zip + ".part", Buffer.from(await res.arrayBuffer()));
    fs.renameSync(zip + ".part", zip);
  }
  const sum = sha256Hex(fs.readFileSync(zip));
  if (sum !== upstream.sha256) {
    throw new Error(`sha256 mismatch for ${upstream.asset}\n  expected ${upstream.sha256}\n  got      ${sum}`);
  }
  console.log("  sha256 ok");
  return zip;
}

// 2. extract ------------------------------------------------------------------------------
function extract(zip) {
  step("extract");
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const r = spawnSync(TAR, ["-xf", zip, "-C", OUT], { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`tar failed (${r.status})`);
}

// 3./4. product.json and package.json -----------------------------------------------------
function brandProduct() {
  step("product.json");
  const file = path.join(APP, "product.json");
  const branding = readJson(path.join(ROOT, "branding", "product.json"));
  const product = applyProductBranding(readJson(file), branding);
  writeJson(file, product);

  const appPkgFile = path.join(APP, "package.json");
  const appPkg = readJson(appPkgFile);
  appPkg.name = "helveticlabs-studio";
  appPkg.author = { name: "HelveticLabs" };
  writeJson(appPkgFile, appPkg);
  return product;
}

// 5. fonts + workbench css ----------------------------------------------------------------
function brandWorkbench() {
  step("workbench css + fonts");
  const fontDir = path.join(APP, "out", "vs", "workbench", "hls-fonts");
  fs.mkdirSync(fontDir, { recursive: true });
  const { css: faces, files } = fontFaces("hls-fonts/");
  for (const f of files) fs.copyFileSync(f.src, path.join(fontDir, f.name));
  const cssFile = path.join(APP, "out", "vs", "workbench", "workbench.desktop.main.css");
  const ours = fs.readFileSync(path.join(ROOT, "branding", "workbench.css"), "utf8");
  fs.appendFileSync(
    cssFile,
    `\n/* ---- HelveticLabs Studio ${pkg.version} ---- */\n${faces}\n${ours}\n`,
  );
  changed.push(path.relative(OUT, cssFile), `${path.relative(OUT, fontDir)}/ (${files.length} fonts)`);
}

// 6. checksums ----------------------------------------------------------------------------
function fixChecksums(product) {
  step("checksums");
  const outDir = path.join(APP, "out");
  let updated = 0;
  for (const rel of Object.keys(product.checksums ?? {})) {
    const file = path.join(outDir, ...rel.split("/"));
    const sum = checksumOf(fs.readFileSync(file));
    if (product.checksums[rel] !== sum) {
      product.checksums[rel] = sum;
      updated++;
    }
  }
  fs.writeFileSync(path.join(APP, "product.json"), JSON.stringify(product, null, "\t") + "\n");
  console.log(`  ${updated} of ${Object.keys(product.checksums).length} updated`);
}

// 7. icons --------------------------------------------------------------------------------
function brandIcons() {
  step("icons");
  const src = path.join(ROOT, "branding", "icons");
  const dst = path.join(APP, "resources", "win32");
  for (const [from, to] of [
    ["app.ico", "code.ico"],
    ["code_70x70.png", "code_70x70.png"],
    ["code_150x150.png", "code_150x150.png"],
  ]) {
    fs.copyFileSync(path.join(src, from), path.join(dst, to));
    changed.push(path.relative(OUT, path.join(dst, to)));
  }
  // Title bar icon and the empty-editor watermark (out/media, referenced by workbench css).
  const media = path.join(APP, "out", "media");
  for (const [from, to] of [
    ["code-icon.svg", "code-icon.svg"],
    ["letterpress-dark.svg", "letterpress-dark.svg"],
    ["letterpress-dark.svg", "letterpress-hcDark.svg"],
    ["letterpress-light.svg", "letterpress-light.svg"],
    ["letterpress-light.svg", "letterpress-hcLight.svg"],
  ]) {
    fs.copyFileSync(path.join(src, from), path.join(media, to));
    changed.push(path.relative(OUT, path.join(media, to)));
  }
}

// 8. exe + visual elements + resources ----------------------------------------------------
async function brandExe() {
  step("exe");
  fs.renameSync(path.join(OUT, "VSCodium.exe"), path.join(OUT, EXE));
  const manifestOld = path.join(OUT, "VSCodium.VisualElementsManifest.xml");
  const manifest = fs
    .readFileSync(manifestOld, "utf8")
    .replace(/BackgroundColor="[^"]*"/, 'BackgroundColor="#0D0E11"')
    .replace(/ShortDisplayName="[^"]*"/, 'ShortDisplayName="HelveticLabs Studio"');
  fs.rmSync(manifestOld);
  fs.writeFileSync(path.join(OUT, "HelveticLabsStudio.VisualElementsManifest.xml"), manifest);

  const year = new Date().getFullYear();
  await rcedit(path.join(OUT, EXE), {
    icon: path.join(ROOT, "branding", "icons", "app.ico"),
    "file-version": pkg.version,
    "product-version": pkg.version,
    "version-string": {
      ProductName: "HelveticLabs Studio",
      FileDescription: "HelveticLabs Studio",
      CompanyName: "HelveticLabs",
      LegalCopyright: `© ${year} HelveticLabs. Based on VSCodium (MIT).`,
      OriginalFilename: EXE,
      InternalName: "HelveticLabsStudio",
    },
  });
  changed.push(EXE, "HelveticLabsStudio.VisualElementsManifest.xml");
}

// 9. launchers ----------------------------------------------------------------------------
function brandBin() {
  step("bin");
  const bin = path.join(OUT, "bin");
  // Shells like Git Bash, MSYS and WSL do not run a .cmd from a bare command name, so VSCodium ships
  // a sh launcher next to codium.cmd. Keep it, pointed at Studio.
  const product = JSON.parse(fs.readFileSync(path.join(OUT, "resources", "app", "product.json"), "utf8"));
  const sh = fs
    .readFileSync(path.join(bin, "codium"), "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/^APP_NAME=".*"$/m, `APP_NAME="${product.applicationName}"`)
    .replace(/^NAME=".*"$/m, `NAME="${EXE.replace(/\.exe$/, "")}"`)
    .replace(/^SERVERDATAFOLDER=".*"$/m, `SERVERDATAFOLDER="${product.serverDataFolderName}"`);
  if (!sh.includes(`NAME="${EXE.replace(/\.exe$/, "")}"`)) throw new Error("bin/codium changed upstream");
  for (const name of ["helveticlabs-studio", "studio"]) {
    fs.writeFileSync(path.join(bin, name), sh);
    changed.push(`bin/${name}`);
  }
  for (const f of ["codium", "codium.cmd", "codium-tunnel.exe"]) fs.rmSync(path.join(bin, f), { force: true });
  const cmd = [
    "@echo off",
    "setlocal",
    "set VSCODE_DEV=",
    "set ELECTRON_RUN_AS_NODE=1",
    `"%~dp0..\\${EXE}" "%~dp0..\\resources\\app\\out\\cli.js" %*`,
    "IF %ERRORLEVEL% NEQ 0 EXIT /b %ERRORLEVEL%",
    "endlocal",
    "",
  ].join("\r\n");
  for (const name of ["helveticlabs-studio.cmd", "studio.cmd"]) {
    fs.writeFileSync(path.join(bin, name), cmd);
    changed.push(`bin/${name}`);
  }
}

// 10. core extension ----------------------------------------------------------------------
function addCoreExtension() {
  step("core extension");
  const src = path.join(ROOT, "extensions", "helveticlabs-studio-core");
  const fontDir = path.join(src, "media", "fonts");
  fs.rmSync(fontDir, { recursive: true, force: true });
  fs.mkdirSync(fontDir, { recursive: true });
  const { css, files } = fontFaces("");
  for (const f of files) fs.copyFileSync(f.src, path.join(fontDir, f.name));
  fs.writeFileSync(path.join(fontDir, "fonts.css"), css + "\n");

  const dst = path.join(APP, "extensions", "helveticlabs-studio-core");
  fs.cpSync(src, dst, { recursive: true });
  changed.push(path.relative(OUT, dst) + "/");
}

// 11. notice ------------------------------------------------------------------------------
function writeNotice() {
  step("notice");
  const fonts = fontLicenses()
    .map(({ pkg: p, text }) => `---------------------------------------------------------------\n${p}\n\n${text.trim()}\n`)
    .join("\n");
  const text = `HelveticLabs Studio ${pkg.version}

HelveticLabs Studio is a personal editor by HelveticLabs. It is VSCodium ${upstream.version}
(https://vscodium.com, MIT) with its own branding, theme, defaults and a built-in extension.

It is not affiliated with or endorsed by Microsoft. "Visual Studio Code" is a trademark of
Microsoft. Code - OSS and VSCodium are licensed under the MIT license (LICENSE.txt in
resources/app); third-party notices are in resources/app/ThirdPartyNotices.txt.

Extensions are installed from Open VSX (https://open-vsx.org), never from the Microsoft
Marketplace. Claude Code is installed from Open VSX on first start and is not part of this
distribution; it is (c) Anthropic PBC under its own terms.

Fonts shipped with Studio (SIL Open Font License 1.1):

${fonts}`;
  fs.writeFileSync(path.join(OUT, "HelveticLabsStudio-NOTICE.txt"), text.replace(/\r?\n/g, "\r\n"));
  changed.push("HelveticLabsStudio-NOTICE.txt");
}

// 12. summary -----------------------------------------------------------------------------
function dirSize(dir) {
  let total = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    total += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

async function main() {
  const t0 = Date.now();
  const zip = await ensureZip();
  extract(zip);
  const product = brandProduct();
  brandWorkbench();
  brandIcons();
  addCoreExtension();
  fixChecksums(product);
  await brandExe();
  brandBin();
  writeNotice();

  step("done");
  console.log(`  HelveticLabs Studio ${pkg.version} on VSCodium ${upstream.version}`);
  console.log(`  ${path.relative(ROOT, OUT)}  ${(dirSize(OUT) / 1048576).toFixed(0)} MB  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const c of changed) console.log(`  · ${c.replaceAll("\\", "/")}`);
}

main().catch((err) => {
  console.error(`\n✗ ${err.stack || err}`);
  process.exit(1);
});
