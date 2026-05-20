/**
 * Стратегия парсинга structured data (LD+JSON).
 */
const { safeJsonParse } = require("../utils");

function parseLdJson($) {
  const jsonBlocks = [];
  $("script[type='application/ld+json']").each((_, el) => {
    const text = $(el).contents().text();
    if (!text) return;
    const parsed = safeJsonParse(text.trim());
    if (parsed) jsonBlocks.push(parsed);
  });
  return jsonBlocks.flatMap((block) => (Array.isArray(block) ? block : [block]));
}

function extractFromLdJson(ldJsonBlocks) {
  let title = null;
  let images = [];
  let sellers = [];

  for (const block of ldJsonBlocks) {
    const isProduct =
      block["@type"] === "Product" ||
      (Array.isArray(block["@type"]) && block["@type"].includes("Product"));

    if (isProduct || block.name) {
      if (!title && block.name) title = block.name;
      if (block.image) {
        const imgs = Array.isArray(block.image) ? block.image : [block.image];
        images = images.concat(imgs.filter(Boolean));
      }

      const offers = block.offers;
      if (offers) {
        const offersArr = Array.isArray(offers) ? offers : [offers];
        for (const offer of offersArr) {
          const sellerName = offer?.seller?.name || offer?.seller?.legalName || null;
          const price = offer?.price || offer?.priceSpecification?.price || null;
          if (sellerName && price) {
            sellers.push({ name: sellerName, price: Number(price) });
          }
        }
      }
    }
  }

  return { title, images, sellers };
}

module.exports = { parseLdJson, extractFromLdJson };
