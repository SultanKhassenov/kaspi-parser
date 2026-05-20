/**
 * Извлечение основных данных о товаре со страницы Kaspi.kz.
 */

/**
 * Извлечение основных данных о товаре со страницы
 */
async function extractPageData(page) {
  return page.evaluate(() => {
    const text = (el) => el?.textContent?.trim() || null;
    const num = (value) => {
      if (!value) return null;
      const n = Number(String(value).replace(/[^\d]/g, ""));
      return Number.isNaN(n) ? null : n;
    };

    const title = text(document.querySelector("h1"));
    const priceText =
      text(document.querySelector("[data-testid='product-price']")) ||
      text(document.querySelector(".item__price-once")) ||
      text(document.querySelector(".item__price"));

    const ratingText = (() => {
      // Сначала пробуем найти элемент с рейтингом
      const ratingEl = document.querySelector("[data-testid='rating']") || 
                      document.querySelector(".rating__value") ||
                      document.querySelector(".rating._seller");
      
      if (!ratingEl) return null;
      
      // Если есть текстовое значение - используем его
      const textValue = text(ratingEl);
      if (textValue) return textValue;
      
      // Иначе парсим класс вида "_47" (означает 4.7)
      const classes = ratingEl.className || '';
      const ratingMatch = classes.match(/_(\d+)/);
      
      if (ratingMatch) {
        const ratingInt = ratingMatch[1]; // "47"
        // Преобразуем "47" в "4.7"
        const rating = ratingInt.length >= 2 
          ? ratingInt.slice(0, -1) + '.' + ratingInt.slice(-1)
          : ratingInt;
        return rating;
      }
      
      return null;
    })();

    const bodyText = document.body?.innerText || "";
    const codeMatch = bodyText.match(/Код товара\s*:?\s*(\d+)/i);
    const productCode = codeMatch ? codeMatch[1] : null;

    let description =
      text(document.querySelector("[data-testid='product-description']")) ||
      text(document.querySelector(".item__description")) ||
      text(document.querySelector(".product-description")) ||
      null;

    if (!description) {
      const descriptionHeader = Array.from(document.querySelectorAll("h2, h3, h4, div"))
        .find((el) => /Описание/i.test(el.textContent || ""));
      const block = descriptionHeader?.nextElementSibling;
      if (block) description = text(block);
    }

    if (!description) {
      description = text(document.querySelector("meta[name='description']"));
    }

    const images = Array.from(document.querySelectorAll("img"))
      .map((img) => img.getAttribute("src") || img.getAttribute("data-src"))
      .filter(Boolean)
      .filter((src) => /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(src))
      .filter((src) => src.includes("resources.cdn-kaspi.kz"));

    const uniqueImages = Array.from(new Set(images));

    const characteristics = [];
    const specsRoot =
      document.querySelector("#specifications") ||
      document.querySelector("[data-testid='specifications']") ||
      Array.from(document.querySelectorAll("section, div")).find((el) =>
        /Характеристики/i.test(el.textContent || "")
      );

    if (specsRoot) {
      const specRows = specsRoot.querySelectorAll("tr, .specifications__row");
      specRows.forEach((row) => {
        const cells = row.querySelectorAll("td, .specifications__name, .specifications__value");
        if (cells.length >= 2) {
          const name = text(cells[0]);
          const value = text(cells[cells.length - 1]);
          if (name && value && value !== "Выбрать") {
            characteristics.push({ name, value });
          }
        }
      });

      const dlItems = specsRoot.querySelectorAll("dl");
      dlItems.forEach((dl) => {
        const name = text(dl.querySelector("dt"));
        const value = text(dl.querySelector("dd"));
        if (name && value && value !== "Выбрать") characteristics.push({ name, value });
      });
    }

    const selectedOptions = [];
    const optionBlocks = Array.from(document.querySelectorAll(".item__variant, .item__variants, [data-testid='product-variants']"));
    optionBlocks.forEach((block) => {
      const label =
        text(block.querySelector(".item__variant-title")) ||
        text(block.querySelector(".item__variant-name")) ||
        text(block.querySelector("h3"));
      const active =
        text(block.querySelector(".item__variant-selected")) ||
        text(block.querySelector(".item__variant-value")) ||
        text(block.querySelector(".is-active")) ||
        text(block.querySelector(".active"));
      if (label && active) selectedOptions.push({ name: label, value: active });
    });

    return {
      title,
      productCode,
      price: num(priceText),
      rating: ratingText,
      description,
      images: uniqueImages,
      characteristics,
      selectedOptions
    };
  });
}

module.exports = { extractPageData };
