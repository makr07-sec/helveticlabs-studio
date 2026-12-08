// A made-up demo workspace for screenshots. Never point screenshots at real repos or sessions.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const FILES = {
  "README.md": `# Atlas Weather

A small service that turns raw station readings into clean hourly forecasts.

## How it works

\`\`\`mermaid
flowchart LR
  S[Stations] --> I[Ingest]
  I --> C[(Clean store)]
  C --> F[Forecast]
  F --> A[API]
\`\`\`

| Part | Language | Status |
| --- | --- | --- |
| Ingest | Python | stable |
| Forecast | Python | in progress |
| API | TypeScript | stable |
| Dashboard | Vue | planned |

> Readings older than six hours are ignored. Stations that drift more than 2 °C from their
> neighbours are flagged, not dropped.

## Run it

1. \`pip install -e .\`
2. \`npm --prefix api install\`
3. \`npm --prefix api run dev\`

- [x] Hourly ingest
- [x] Drift check
- [ ] Alerts by email
`,
  "notes.md": `# Notes

## This week
- Drift check: tighten the window from 3 h to 2 h.
- API: add \`/stations/:id/latest\`.
- Look at the Vue dashboard sketch.

## Ideas
- Cache the last forecast per station.
- A small status page.
`,
  "forecast/model.py": `"""Hourly forecast from cleaned station readings."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from statistics import fmean

MAX_AGE = timedelta(hours=6)


@dataclass(frozen=True)
class Reading:
    station: str
    at: datetime
    temp_c: float


def fresh(readings: list[Reading], now: datetime) -> list[Reading]:
    """Drop readings older than MAX_AGE."""
    return [r for r in readings if now - r.at <= MAX_AGE]


def drifting(reading: Reading, neighbours: list[Reading], limit: float = 2.0) -> bool:
    """True when a station is more than \`limit\` degrees off its neighbours."""
    if not neighbours:
        return False
    return abs(reading.temp_c - fmean(n.temp_c for n in neighbours)) > limit


def forecast(readings: list[Reading], now: datetime, hours: int = 6) -> list[float]:
    recent = sorted(fresh(readings, now), key=lambda r: r.at)
    if len(recent) < 2:
        return [recent[-1].temp_c] * hours if recent else []
    slope = (recent[-1].temp_c - recent[0].temp_c) / max(len(recent) - 1, 1)
    return [round(recent[-1].temp_c + slope * (h + 1), 1) for h in range(hours)]
`,
  "forecast/__init__.py": `from .model import Reading, forecast\n\n__all__ = ["Reading", "forecast"]\n`,
  "api/src/server.ts": `import { createServer } from "node:http";
import { latestFor, stations } from "./store";

const PORT = Number(process.env.PORT ?? 8080);

type Handler = (id?: string) => Promise<unknown>;

const routes: Record<string, Handler> = {
  "/stations": async () => stations(),
  "/stations/latest": async (id) => (id ? latestFor(id) : null),
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const handler = routes[url.pathname];
  if (!handler) {
    res.writeHead(404).end();
    return;
  }
  const body = await handler(url.searchParams.get("id") ?? undefined);
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}).listen(PORT, () => console.log(\`atlas api on :\${PORT}\`));
`,
  "api/src/store.ts": `export interface Station {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

const demo: Station[] = [
  { id: "zrh", name: "Zurich", lat: 47.37, lon: 8.54 },
  { id: "brn", name: "Bern", lat: 46.95, lon: 7.44 },
  { id: "gva", name: "Geneva", lat: 46.2, lon: 6.14 },
];

export async function stations(): Promise<Station[]> {
  return demo;
}

export async function latestFor(id: string) {
  const station = demo.find((s) => s.id === id);
  return station ? { station, temp_c: 7.4, at: new Date().toISOString() } : null;
}
`,
  "api/package.json": `{\n  "name": "atlas-api",\n  "private": true,\n  "type": "module",\n  "scripts": { "dev": "tsx watch src/server.ts" }\n}\n`,
  "pyproject.toml": `[project]\nname = "atlas-weather"\nversion = "0.3.0"\nrequires-python = ">=3.12"\n`,
};

// Fake sibling repos so the Home page has projects to show.
const PROJECTS = [
  ["atlas-weather", "main"],
  ["harbor-ui", "feat/dark-mode"],
  ["ledger-cli", "main"],
  ["trail-maps", "fix/tile-cache"],
  ["notes-sync", "main"],
  ["pixel-forge", "release/2.1"],
];

/** Create (or refresh) the demo projects root; returns { root, workspace }. */
export function makeDemo(base) {
  const root = path.join(base, "demo-projects");
  fs.rmSync(root, { recursive: true, force: true });
  const now = Date.now();
  PROJECTS.forEach(([name, branch], i) => {
    const git = path.join(root, name, ".git");
    fs.mkdirSync(path.join(git, "logs"), { recursive: true });
    fs.writeFileSync(path.join(git, "HEAD"), `ref: refs/heads/${branch}\n`);
    const logs = path.join(git, "logs", "HEAD");
    fs.writeFileSync(logs, "");
    const t = new Date(now - [0.2, 3, 26, 50, 120, 400][i] * 3600 * 1000);
    fs.utimesSync(logs, t, t);
  });
  const workspace = path.join(root, "atlas-weather");
  fs.rmSync(path.join(workspace, ".git"), { recursive: true, force: true });
  for (const [rel, text] of Object.entries(FILES)) {
    const p = path.join(workspace, ...rel.split("/"));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  }
  // A real repository for the workspace, so Git views look normal. Demo identity only.
  const git = (...a) => execFileSync("git", a, { cwd: workspace, stdio: "ignore" });
  git("init", "-b", "main");
  git("config", "user.name", "Demo");
  git("config", "user.email", "demo@example.invalid");
  git("config", "commit.gpgsign", "false");
  git("add", "-A");
  git("commit", "-m", "Initial forecast service");
  fs.appendFileSync(path.join(workspace, "notes.md"), "- Check the Bern station drift.\n");
  return { root, workspace };
}
