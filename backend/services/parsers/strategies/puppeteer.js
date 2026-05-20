/**
 * Стратегия парсинга через Puppeteer для Kaspi.kz.
 */

const puppeteer = require("puppeteer");
const { USER_AGENT } = require("../utils");
const { extractPageData } = require("../extractors/pageDataExtractor");
const { extractAllSellers } = require("../extractors/sellersExtractor");

/**
 * Парсинг страницы товара через Puppeteer
 */
async function parseWithPuppeteer(url) {
  // Запускаем headless Chrome с флагами для Docker окружения
  const browser = await puppeteer.launch({
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
    headless: "new"
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(USER_AGENT);
    
    // Ждем пока сеть успокоится (все запросы завершены)
    await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });

    // Ждем загрузки ключевых элементов
    await page.waitForSelector("h1", { timeout: 15000 }).catch(() => null);
    await page.waitForSelector("#offers", { timeout: 15000 }).catch(() => null);

    // Извлекаем данные о товаре
    const data = await extractPageData(page);
    
    // Извлекаем всех продавцов с пагинацией
    const sellers = await extractAllSellers(page);

    // Сохраняем HTML для fallback стратегий
    const html = await page.content();

    await browser.close();
    return { ...data, sellers, html };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

module.exports = { parseWithPuppeteer };
