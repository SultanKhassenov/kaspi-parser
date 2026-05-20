/**
 * Главный парсер карточки товара Kaspi.kz с каскадом стратегий.
 */
const cheerio = require("cheerio");
const { fetchHtml, deduplicateSellers } = require("./utils");
const { parseLdJson, extractFromLdJson } = require("./strategies/ldJson");
const { extractFromInlineJson, deepFindSellers } = require("./strategies/inlineJson");
const { extractFromDom } = require("./strategies/dom");
const { parseWithPuppeteer } = require("./strategies/puppeteer");

async function parseKaspiProduct(url) {
  const debug = process.env.DEBUG === "true";
  const usePuppeteer = process.env.USE_PUPPETEER !== "false";
  let html = null;
  let puppeteerData = null;

  // СТРАТЕГИЯ 1: Puppeteer (приоритет)
  // Запускаем headless Chrome для динамического контента и пагинации продавцов
  if (usePuppeteer) {
    if (debug) console.log("[parser] using puppeteer as primary source");
    puppeteerData = await parseWithPuppeteer(url);
    html = puppeteerData?.html || null;
  }

  // Резервный путь: если Puppeteer отключен или не вернул HTML, загружаем статический HTML
  if (!html && !puppeteerData) {
    html = await fetchHtml(url);
  } else if (!html && puppeteerData) {
    try {
      html = await fetchHtml(url);
    } catch (err) {
      if (debug) console.warn("[parser] fetchHtml failed, using puppeteer data only:", err.message);
      html = "<html></html>";
    }
  }

  const $ = cheerio.load(html);

  // СТРАТЕГИЯ 2: LD+JSON (структурированные данные)
  // Ищем <script type="application/ld+json"> блоки со структурированными данными
  const ldJson = parseLdJson($);
  const fromLd = extractFromLdJson(ldJson);

  // СТРАТЕГИЯ 3: Inline JSON (данные в <script>)
  // Ищем __NEXT_DATA__ и другие JSON блоки в HTML
  const inlineJson = extractFromInlineJson(html);
  let sellers = fromLd.sellers;
  if (!sellers.length) {
    for (const obj of inlineJson) {
      sellers = sellers.concat(deepFindSellers(obj));
    }
  }

  // СТРАТЕГИЯ 4: DOM scraping (парсинг HTML селекторов)
  const fromDom = extractFromDom($);

  // Начальный merge данных из fallback стратегий (без Puppeteer)
  const title = fromLd.title || fromDom.title || "Unknown product";
  const images = Array.from(new Set([...(fromLd.images || []), ...(fromDom.images || [])]));

  let mergedSellers = sellers.length ? sellers : fromDom.sellers;
  let finalTitle = title;
  let finalImages = images;
  let finalPrice = null;
  let finalDescription = null;
  let finalRating = null;
  let finalCharacteristics = [];
  let finalProductCode = null;
  let finalSelectedOptions = [];

  if (debug) {
    console.log("[parser] ldjson sellers:", fromLd.sellers.length);
    console.log("[parser] inline sellers:", sellers.length);
    console.log("[parser] dom sellers:", fromDom.sellers.length);
    console.log("[parser] images:", images.length);
  }

  // ПРИОРИТЕТ: данные Puppeteer перезаписывают fallback стратегии
  // Puppeteer дает самые точные данные т.к. работает с реальным DOM
  if (puppeteerData) {
    if (puppeteerData?.title) finalTitle = puppeteerData.title;
    if (Array.isArray(puppeteerData?.images) && puppeteerData.images.length) {
      finalImages = Array.from(new Set([...(finalImages || []), ...puppeteerData.images]));
    }
    // Продавцы из Puppeteer важнее всего - там есть пагинация
    if (Array.isArray(puppeteerData?.sellers) && puppeteerData.sellers.length) {
      mergedSellers = puppeteerData.sellers;
    }
    if (puppeteerData?.price) finalPrice = puppeteerData.price;
    if (puppeteerData?.description) finalDescription = puppeteerData.description;
    if (puppeteerData?.rating) finalRating = puppeteerData.rating;
    if (Array.isArray(puppeteerData?.characteristics)) {
      // Фильтруем дубликаты и слишком длинные значения
      const seen = new Set();
      finalCharacteristics = puppeteerData.characteristics.filter((c) => {
        if (!c?.name || !c?.value) return false;
        // Пропускаем если value > 200 символов при коротком name (вероятно ошибка)
        if (String(c.value).length > 200 && String(c.name).length < 30) return false;
        const key = `${c.name}|${c.value}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    if (puppeteerData?.productCode) finalProductCode = puppeteerData.productCode;
    if (Array.isArray(puppeteerData?.selectedOptions)) finalSelectedOptions = puppeteerData.selectedOptions;
    if (debug) {
      console.log("[parser] puppeteer sellers:", puppeteerData?.sellers?.length || 0);
      console.log("[parser] puppeteer images:", puppeteerData?.images?.length || 0);
    }
  }

  return {
    url,
    title: finalTitle,
    images: finalImages,
    sellers: deduplicateSellers(mergedSellers || []),
    price: finalPrice,
    description: finalDescription,
    rating: finalRating,
    characteristics: finalCharacteristics,
    productCode: finalProductCode,
    selectedOptions: finalSelectedOptions
  };
}

module.exports = { parseKaspiProduct };
