// markdown-it plugin: GitHub-style task lists ("- [ ] todo", "- [x] done") as checkboxes in the
// Markdown reader. Read-only boxes; editing happens in the text editor.
"use strict";

const BOX = /^\[([ xX])\][  ]/;

function taskLists(md) {
  md.core.ruler.after("inline", "hls-task-lists", (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      const inline = tokens[i];
      if (inline.type !== "inline" || tokens[i - 1].type !== "paragraph_open") continue;
      if (tokens[i - 2].type !== "list_item_open") continue;
      const m = BOX.exec(inline.content);
      if (!m || !inline.children || !inline.children.length) continue;
      const first = inline.children[0];
      if (first.type !== "text" || !BOX.test(first.content)) continue;

      const checked = m[1] !== " ";
      first.content = first.content.slice(m[0].length);
      inline.content = inline.content.slice(m[0].length);
      const box = new state.Token("html_inline", "", 0);
      box.content = `<span class="hls-check${checked ? " hls-check-done" : ""}" role="img" aria-label="${checked ? "done" : "open"}"></span>`;
      inline.children.unshift(box);

      const item = tokens[i - 2];
      item.attrJoin("class", "task-list-item");
      for (let j = i - 3; j >= 0; j--) {
        const t = tokens[j];
        if ((t.type === "bullet_list_open" || t.type === "ordered_list_open") && t.level === item.level - 1) {
          if (!(t.attrGet("class") || "").includes("contains-task-list")) t.attrJoin("class", "contains-task-list");
          break;
        }
      }
    }
  });
  return md;
}

module.exports = { taskLists };
