/**
 * Стратегия парсинга через DOM/селекторы (Cheerio).
 */
function extractFromDom($) {
  let title = $("h1").first().text().trim();
  if (!title) {
    title = $("meta[property='og:title']").attr("content") || null;
  }

  const images = new Set();
  const ogImage = $("meta[property='og:image']").attr("content");
  if (ogImage) images.add(ogImage);

  $("img").each((_, el) => {
    const src = $(el).attr("src") || $(el).attr("data-src");
    if (src && /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(src)) {
      images.add(src);
    }
  });

  const sellers = [];
  const sellerRows = $("#offers table tbody tr");
  if (sellerRows.length) {
    sellerRows.each((_, row) => {
      const name = $(row).find("td").eq(0).find("a").text().trim();
      const priceText = $(row).find("td").eq(3).text();
      const price = Number(String(priceText).replace(/[^\d]/g, "")) || null;
      if (name && price) sellers.push({ name, price });
    });
  }

  return { title: title || null, images: Array.from(images), sellers };
}

module.exports = { extractFromDom };
