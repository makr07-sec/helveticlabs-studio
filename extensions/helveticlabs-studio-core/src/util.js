"use strict";

/**
 * True when `want` is contained in `have`: equal primitives, or every key of a wanted object is
 * present with a matching value (object settings merge extension defaults into their own).
 */
function isSubset(want, have) {
  if (want === have) return true;
  if (typeof want !== "object" || want === null || typeof have !== "object" || have === null) {
    return false;
  }
  if (Array.isArray(want)) {
    return Array.isArray(have) && want.length === have.length && want.every((v, i) => isSubset(v, have[i]));
  }
  return Object.keys(want).every((k) => isSubset(want[k], have[k]));
}

/** Human "3 min ago" style time for the Home page. */
function timeAgo(ms, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return d === 1 ? "yesterday" : `${d} days ago`;
  const mo = Math.round(d / 30);
  if (mo < 12) return `${mo} mo ago`;
  return `${Math.round(mo / 12)} y ago`;
}

/** Branch name from the text of a .git/HEAD file, or a short sha when detached. */
function branchFromHead(text) {
  const t = String(text || "").trim();
  const m = /^ref:\s*refs\/heads\/(.+)$/.exec(t);
  if (m) return m[1];
  if (/^[0-9a-f]{7,40}$/i.test(t)) return t.slice(0, 7);
  return "";
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

module.exports = { isSubset, timeAgo, branchFromHead, escapeHtml };
