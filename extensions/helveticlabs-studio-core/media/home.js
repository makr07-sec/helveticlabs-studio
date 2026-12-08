// Home page client: forwards clicks and the search pill to the extension. No state, no network.
(function () {
  "use strict";
  const vscode = acquireVsCodeApi();
  const post = (msg) => vscode.postMessage(msg);

  document.addEventListener("click", (e) => {
    const el = e.target instanceof Element ? e.target.closest("button") : null;
    if (!el) return;
    if (el.dataset.action) post({ type: "action", id: el.dataset.action });
    else if (el.dataset.openFolder) {
      post({ type: "openFolder", uri: el.dataset.openFolder, newWindow: el.dataset.newWindow === "1" });
    } else if (el.dataset.openFile) post({ type: "openFile", uri: el.dataset.openFile });
    else if ("settings" in el.dataset) post({ type: "settings" });
  });

  // The search pill hands off to Quick Open on the first keystroke: Quick Open opens with the typed
  // text and takes the focus, so the rest of the typing lands there.
  const search = document.getElementById("search");
  if (search) {
    search.addEventListener("input", () => {
      const text = search.value;
      if (!text) return;
      search.value = "";
      post({ type: "quickOpen", text });
    });
    search.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        post({ type: "quickOpen", text: search.value });
        search.value = "";
      }
    });
    search.focus();
  }
})();
