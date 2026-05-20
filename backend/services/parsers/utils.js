/**
 * Утилиты парсера: загрузка HTML, безопасный JSON и нормализация продавцов.
 */
const axios = require("axios");

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36";

async function fetchHtml(url) {
  const res = await axios.get(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
    timeout: 15000
  });
  return res.data;
}

function safeJsonParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeSeller(seller) {
  return {
    name: seller.name || seller.merchantName || null,
    reviewsCount: seller.reviewsCount || seller.aggregateRating?.reviewCount || 0,
    price: seller.price || seller.offers?.price || null,
    installment: seller.installment || null,
    rating: seller.rating || seller.aggregateRating?.ratingValue || null
  };
}

function deduplicateSellers(sellers) {
  const seen = new Set();
  return sellers.filter((s) => {
    const key = `${s.name}|${s.price}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

module.exports = {
  USER_AGENT,
  fetchHtml,
  safeJsonParse,
  normalizeSeller,
  deduplicateSellers
};
