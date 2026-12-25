# Changelog

## Unreleased

- Studio is open source under the MIT license: the code is on GitHub, and the website has a new
  section "Build your own" with the steps from the source to the installed editor.
- The website studio.helveticlabs.org has its own look: dark Graphite by default with a Paper
  switch for the whole page, a red title with an editor caret, a bar like the editor's tabs, the
  ridge from the icon above the first screenshot, and a "What's inside" tour whose picture changes
  as you scroll.

## 0.1.0 (2026-12-08)

The first version of HelveticLabs Studio.

- Its own look: the Graphite (dark) and Paper (light) themes, rounded panels with space between
  them, Inter and JetBrains Mono, and a new icon.
- Claude Code is installed on first start and sits in the right side bar. No other AI features.
- A Home page with search, quick actions, your projects, recent folders and files, and the
  Markdown notes of the open folder.
- Markdown files open as a clean, readable page that refreshes when the file changes. One click
  or `Ctrl+Alt+M` switches to editing. Checkboxes and Mermaid diagrams render.
- The extensions for Python, web (Vue, TypeScript, Tailwind), Docker, SQL and Git install on first
  start. An extension you remove stays removed.
- Quiet by default: no telemetry, no experiments, fewer pop-ups.
- Installer for Windows without admin rights, with "Open with HelveticLabs Studio" in Explorer and
  the `studio` command in the terminal.
- Based on VSCodium 1.143.
