/**
 * Стратегия парсинга inline JSON (__NEXT_DATA__ и похожие блоки).
 */
const { safeJsonParse } = require("../utils");

function extractFromInlineJson(html) {
  const candidates = [];
  const patterns = [
    /__NEXT_DATA__\s*=\s*(\{.*?\})\s*;\s*<\/script>/s,
    /__INITIAL_STATE__\s*=\s*(\{.*?\})\s*;\s*<\/script>/s
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      const parsed = safeJsonParse(match[1]);
      if (parsed) candidates.push(parsed);
    }
  }

  return candidates;
}

function deepFindSellers(obj) {
  const sellers = [];
  function walk(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }

    const keys = Object.keys(node);
    if (keys.includes("seller") && keys.includes("price")) {
      const name = node?.seller?.name || node?.seller?.legalName;
      const price = node?.price;
      if (name && price) sellers.push({ name, price: Number(price) });
    }

    for (const key of keys) walk(node[key]);
  }
  walk(obj);
  return sellers;
}

module.exports = { extractFromInlineJson, deepFindSellers };
