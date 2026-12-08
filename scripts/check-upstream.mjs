// Compare the pinned VSCodium release (upstream.json) with the latest one on GitHub.
// Prints the values to paste into upstream.json when an update exists. Changes nothing.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pinned = JSON.parse(fs.readFileSync(path.join(ROOT, "upstream.json"), "utf8")).vscodium;

const headers = { accept: "application/vnd.github+json", "user-agent": "helveticlabs-studio-build" };
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

// process.exit() right after fetch trips a libuv assertion on Windows; set exitCode instead.
async function main() {
  const res = await fetch("https://api.github.com/repos/VSCodium/vscodium/releases/latest", { headers });
  if (!res.ok) throw new Error(`GitHub API: ${res.status} ${res.statusText}`);
  const release = await res.json();
  const version = release.tag_name;
  const assetName = `VSCodium-win32-x64-${version}.zip`;
  const asset = release.assets.find((a) => a.name === assetName);
  const shaAsset = release.assets.find((a) => a.name === `${assetName}.sha256`);

  console.log(`pinned  ${pinned.version}  (${pinned.published})`);
  console.log(`latest  ${version}  (${release.published_at.slice(0, 10)})`);
  if (version === pinned.version) {
    console.log("✓ up to date");
    return;
  }
  if (!asset || !shaAsset) throw new Error(`${assetName} or its .sha256 is missing in the release`);

  const shaText = await (await fetch(shaAsset.browser_download_url, { headers })).text();
  const sha256 = shaText.trim().split(/\s+/)[0].toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Error(`unexpected .sha256 content: ${shaText.slice(0, 80)}`);

  const next = {
    vscodium: { version, published: release.published_at.slice(0, 10), asset: assetName, sha256 },
  };
  console.log(`\nupdate available. New upstream.json:\n${JSON.stringify(next, null, 2)}`);
  console.log(`\nrelease notes: ${release.html_url}`);
}

main().catch((err) => {
  console.error(`✗ ${err.message || err}`);
  process.exitCode = 1;
});
