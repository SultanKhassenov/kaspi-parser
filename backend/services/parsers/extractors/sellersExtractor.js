/**
 * Извлечение продавцов с пагинацией.
 */

/**
 * Извлечение всех продавцов с пагинацией
 */
async function extractAllSellers(page) {
  const maxSellersEnv = process.env.MAX_SELLERS;
  const maxSellers = maxSellersEnv ? parseInt(maxSellersEnv, 10) : 0; // 0 = без лимита
  const sellers = [];
  const seen = new Set();

  const getSellersOnPage = async () =>
    page.evaluate(() => {
      const text = (el) => el?.textContent?.trim() || null;
      const num = (value) => {
        if (!value) return null;
        const n = Number(String(value).replace(/[^\d]/g, ""));
        return Number.isNaN(n) ? null : n;
      };

      const rows = document.querySelectorAll("#offers table tbody tr, .sellers-table__self tbody tr");
      const list = [];
      rows.forEach((row) => {
        const cells = row.querySelectorAll("td");
        const nameCell = cells[0];
        const nameRaw = text(nameCell?.querySelector("a")) || text(nameCell);
        const reviewsMatch = nameCell?.textContent?.match(/\((\d+)\s*отзыв/);
        const reviewsCount = reviewsMatch ? Number(reviewsMatch[1]) : null;

        const priceTextRow = text(cells[3]) || text(cells[cells.length - 1]);
        const price = num(priceTextRow);

        const installmentText = Array.from(row.querySelectorAll("td"))
          .map((c) => c.textContent || "")
          .find((t) => /₸/.test(t) && /x\s*\d+\s*мес/i.test(t));
        const installment = installmentText ? installmentText.trim() : null;

        const delivery = Array.from(row.querySelectorAll("td"))
          .map((c) => c.textContent || "")
          .find((t) => /Самовывоз|Доставка|Express|Postomat/i.test(t));

        if (nameRaw && price) {
          list.push({
            name: nameRaw.replace(/\(.*\)/, "").trim(),
            reviewsCount,
            price,
            installment,
            delivery: delivery ? delivery.trim() : null
          });
        }
      });
      return list;
    });

  // Определяем количество страниц пагинации
  const pageCount = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll("#offers .pagination__el"));
    const nums = items
      .map((el) => Number((el.textContent || "").trim()))
      .filter((n) => !Number.isNaN(n));
    return nums.length ? Math.max(...nums) : 1;
  });

  const delay = (ms) => new Promise((r) => setTimeout(r, ms));

  // ЦИКЛ ПАГИНАЦИИ: кликаем по каждой странице и собираем продавцов
  for (let pageIndex = 1; pageIndex <= pageCount; pageIndex += 1) {
    const pageSellers = await getSellersOnPage();
    
    // Дедупликация: добавляем только уникальных продавцов (по имени + цена)
    pageSellers.forEach((s) => {
      const key = `${s.name}|${s.price}`;
      if (!seen.has(key)) {
        seen.add(key);
        sellers.push(s);
      }
    });

    if (maxSellers > 0 && sellers.length >= maxSellers) {
      return sellers.slice(0, maxSellers);
    }

    // Если не последняя страница - кликаем на следующую
    if (pageIndex < pageCount) {
      const clicked = await page.evaluate((idx) => {
        const items = Array.from(document.querySelectorAll("#offers .pagination__el"));
        const link = items.find((el) => Number((el.textContent || "").trim()) === idx + 1);
        if (link) {
          link.click();
          return true;
        }
        return false;
      }, pageIndex);

      if (clicked) {
        // Ждем 1.5 секунды чтобы страница обновилась
        await delay(1500);
        await page.waitForSelector("#offers table tbody tr", { timeout: 5000 }).catch(() => null);
      }
    }
  }

  return maxSellers > 0 ? sellers.slice(0, maxSellers) : sellers;
}

module.exports = { extractAllSellers };
