import asyncio
import re
from datetime import datetime
from playwright.async_api import async_playwright

# RAW, UN-ANALYZED mock reviews to test ML models in real-time
MOCK_SAMSUNG_REVIEWS = [
    # Positive - Quality & Delivery
    {"author": "Алексей М.", "rating": 5, "text": "Отличный смартфон! Качество сборки на высшем уровне, экран супер сочный и яркий.", "date": "17.05.2026"},
    {"author": "Динара К.", "rating": 5, "text": "Доставка очень быстрая, привезли курьером прямо до двери вовремя.", "date": "16.05.2026"},
    
    # Neutral/Mixed - Price
    {"author": "Дмитрий П.", "rating": 3, "text": "Качество нормальное, но цена явно завышена. Ожидал большего за такие деньги.", "date": "15.05.2026"},
    
    # Negative - Service
    {"author": "Мурат А.", "rating": 1, "text": "Ужасный продавец! На вопросы не отвечает, прислали не тот цвет, теперь отказываются оформлять возврат.", "date": "14.05.2026"},
    
    # Anomaly 1: Too short (under 15 words)
    {"author": "Аноним", "rating": 5, "text": "Все хорошо.", "date": "13.05.2026"},
    {"author": "Гость", "rating": 1, "text": "Ужас", "date": "12.05.2026"},
    
    # Anomaly 2: Mismatch (High rating + negative text, or low rating + positive text)
    {"author": "Анонимный критик", "rating": 5, "text": "Сломался в первый же день! Полный отстой, никогда больше не куплю у этого продавца.", "date": "11.05.2026"},
    {"author": "Тимур Б.", "rating": 1, "text": "Великолепный телефон! Идеальное качество сборки, доставка мгновенная, рекомендую всем!", "date": "10.05.2026"},
    
    # Anomaly 3: Cosine Similarity Duplicates (these two reviews are identical and should trigger similarity flag)
    {"author": "Юлия М.", "rating": 5, "text": "Покупаю уже второй раз на подарок маме, качество отличное, доставка быстрая. Все супер!!!", "date": "09.05.2026"},
    {"author": "Ольга С.", "rating": 5, "text": "Покупаю уже второй раз на подарок маме, качество отличное, доставка быстрая. Все супер!!!", "date": "09.05.2026"},
]

MOCK_SONY_REVIEWS = [
    {"author": "Игорь В.", "rating": 5, "text": "Звук просто божественный! Шумоподавление лучшее на рынке, качество материалов шикарное.", "date": "15.05.2026"},
    {"author": "Марина К.", "rating": 4, "text": "Удобно сидят на голове, но цена высокая. Быстрая доставка, оригинальный товар.", "date": "14.05.2026"},
    {"author": "Руслан Т.", "rating": 2, "text": "Ждал доставку целую неделю! Курьер постоянно переносил время. Ужасный сервис.", "date": "13.05.2026"},
    {"author": "Анна Л.", "rating": 2, "text": "Товар пришел с браком, не работает левый наушник. Оформила возврат.", "date": "12.05.2026"},
    {"author": "Пользователь", "rating": 5, "text": "Круто", "date": "11.05.2026"},
    # Duplicate pair for Sony
    {"author": "Сергей А.", "rating": 5, "text": "Лучшие наушники за свою стоимость. Всем советую покупать именно их!", "date": "10.05.2026"},
    {"author": "Денис К.", "rating": 5, "text": "Лучшие наушники за свою стоимость. Всем советую покупать именно их!", "date": "10.05.2026"},
]

def check_mock_url(url: str):
    """Check if the provided URL is a registered testing Mock URL"""
    url_lower = url.lower()
    if "mock-samsung" in url_lower or "mock_samsung" in url_lower:
        return "Смартфон Samsung Galaxy A35 5G 8ГБ/128ГБ (MOCK TEST)", MOCK_SAMSUNG_REVIEWS
    elif "mock-sony" in url_lower or "mock_sony" in url_lower:
        return "Беспроводные наушники Sony WH-1000XM5 (MOCK TEST)", MOCK_SONY_REVIEWS
    return None

async def scrape_kaspi_reviews(url: str, max_reviews: int = 300):
    """
    Async reviews scraper using Playwright.
    Navigates to the Kaspi page, extracts title, switches to the Reviews tab,
    scrapes reviews with pagination, and returns raw review elements.
    """
    # 1. First, check if it's a testing mock URL
    mock_data = check_mock_url(url)
    if mock_data:
        title, reviews = mock_data
        print(f"[Scraper] Registered Mock URL detected. Returning {len(reviews)} raw, un-analyzed reviews.")
        return title, reviews

    print(f"[Scraper] Starting live scrape for URL: {url}")
    
    async with async_playwright() as p:
        # Launch headless browser (arguments optimize Docker/VPS compatibility)
        browser = await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"]
        )
        
        # Setup realistic user agent and viewport size
        context = await browser.new_context(
            viewport={"width": 1280, "height": 800},
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        )
        
        page = await context.new_page()
        
        try:
            # Use domcontentloaded to prevent hangs on background analytics tracker scripts
            print("[Scraper] Navigating to page...")
            await page.goto(url, wait_until="domcontentloaded", timeout=25000)
            
            # Explicitly wait for main content (h1 product title)
            await page.wait_for_selector("h1", timeout=10000)
            
            # Extract product title
            title_element = await page.query_selector("h1")
            title = await title_element.inner_text() if title_element else "Неизвестный товар"
            title = title.strip()
            print(f"[Scraper] Live page title found: '{title}'")
            
            # ─── КРИТИЧЕСКИЙ ШАГ 1: Даем время на выполнение JS-скриптов и гидратацию табов ───
            print("[Scraper] Waiting 4 seconds for JS-scripts hydration...")
            await page.wait_for_timeout(4000)
            
            # ─── КРИТИЧЕСКИЙ ШАГ 2: Закрываем модальное окно выбора города (или выбираем Алматы) ───
            print("[Scraper] Dismissing city selection modal popup...")
            city_element = None
            
            potential_cities = await page.query_selector_all("text=Алматы") or \
                               await page.query_selector_all("a:has-text('Алматы')") or \
                               await page.query_selector_all("span:has-text('Алматы')")
            
            if potential_cities:
                city_element = potential_cities[0]
                print("[Scraper] Found 'Almaty' option inside city modal.")
            else:
                city_element = await page.query_selector(".dialog__close") or \
                               await page.query_selector(".dialog-close") or \
                               await page.query_selector(".close")
                if city_element:
                    print("[Scraper] Found close button ('X') inside city modal.")
            
            if city_element:
                try:
                    await page.evaluate("el => el.click()", city_element)
                    print("[Scraper] Successfully dismissed city modal.")
                    await page.wait_for_timeout(2000)
                except Exception as city_err:
                    print(f"[Scraper] Failed to click city element: {city_err}")
            else:
                print("[Scraper] City selection modal was not active or already dismissed.")
            
            # ─── КРИТИЧЕСКИЙ ШАГ 3: Переключаемся на вкладку "Отзывы" ───
            print("[Scraper] Searching for Reviews tab in DOM...")
            reviews_tab = await page.query_selector("li[data-tab='reviews']") or \
                          await page.query_selector("text=Отзывы") or \
                          await page.query_selector(".tabs-content__tab:has-text('Отзывы')")
            
            if reviews_tab:
                print("[Scraper] Clicking Reviews tab...")
                try:
                    await page.evaluate("el => el.click()", reviews_tab)
                    print("[Scraper] Clicked Reviews tab successfully via JS evaluation.")
                    await page.wait_for_timeout(2000)
                except Exception as click_err:
                    print(f"[Scraper] JS click failed: {click_err}. Trying force click...")
                    await reviews_tab.click(force=True)
            else:
                print("[Scraper] WARNING: Reviews tab not found!")
            
            # ─── КРИТИЧЕСКИЙ ШАГ 4: Пошаговая прокрутка страницы для Lazy Loading ───
            print("[Scraper] Performing gradual page scrolling to trigger lazy loaders...")
            for i in range(1, 6):
                await page.evaluate(f"window.scrollTo(0, (document.body.scrollHeight / 5) * {i})")
                await page.wait_for_timeout(800)
            
            # ─── КРИТИЧЕСКИЙ ШАГ 5: Бесконечный скролл с нажатием кнопки "Показать ещё" ───
            print("[Scraper] Waiting for reviews to appear in DOM...")
            await page.wait_for_selector(".reviews__review", timeout=5000)
            
            review_elements = await page.query_selector_all(".reviews__review")
            print(f"[Scraper] Initial scan found {len(review_elements)} review cards.")
            
            click_count = 0
            while len(review_elements) < max_reviews and click_count < 120:
                more_btn = await page.query_selector(".reviews__more") or \
                           await page.query_selector("text='Показать ещё'")
                
                if not more_btn:
                    print("[Scraper] 'Show more' button not found. End of reviews list.")
                    break
                
                # Скроллим к кнопке
                await more_btn.scroll_into_view_if_needed()
                await page.wait_for_timeout(500)
                
                print(f"[Scraper] Clicking 'Show more' button (click #{click_count + 1})...")
                try:
                    await page.evaluate("el => el.click()", more_btn)
                    await page.wait_for_timeout(1500)
                    click_count += 1
                    
                    review_elements = await page.query_selector_all(".reviews__review")
                    print(f"[Scraper] Loaded {len(review_elements)} review cards.")
                except Exception as click_err:
                    print(f"[Scraper] Failed to click 'Show more' button: {click_err}")
                    break
            
            # ─── КРИТИЧЕСКИЙ ШАГ 6: Извлечение данных из карточек ───
            reviews = []
            for idx, el in enumerate(review_elements[:max_reviews]):
                try:
                    # Автор
                    author_el = await el.query_selector(".reviews__author")
                    author = await author_el.inner_text() if author_el else "Аноним"
                    author = author.strip()
                    
                    # Дата
                    date_el = await el.query_selector(".reviews__date")
                    date = await date_el.inner_text() if date_el else datetime.now().strftime("%d.%m.%Y")
                    date = date.strip()
                    
                    # Текст отзыва
                    text_el = await el.query_selector(".reviews__review-text p") or \
                              await el.query_selector(".reviews__review-text")
                    text = await text_el.inner_text() if text_el else ""
                    # Очищаем префикс "Комментарий:" или "Достоинства:" или "Недостатки:"
                    text = re.sub(r'^(Комментарий|Достоинства|Недостатки|Описание):\s*', '', text, flags=re.IGNORECASE).strip()
                    # Если отзыв посчитали полезным, удаляем эту часть на случай, если захватился весь блок
                    text = re.sub(r'\s*\d+\s*человек\(а\)\s*посчитал\(и\)\s*отзыв\s*полезным.*', '', text, flags=re.IGNORECASE).strip()
                    
                    # Рейтинг (извлекаем класс вида rating _50, rating _40)
                    rating = 5
                    rating_el = await el.query_selector(".rating")
                    if rating_el:
                        rating_classes = await rating_el.evaluate("el => el.className")
                        match = re.search(r'_([1-5])0', rating_classes)
                        if match:
                            rating = int(match.group(1))
                    
                    reviews.append({
                        "author": author,
                        "rating": rating,
                        "text": text,
                        "date": date
                    })
                except Exception as item_err:
                    print(f"[Scraper] Error parsing single review item #{idx}: {item_err}")
                    continue
            
            await browser.close()
            print(f"[Scraper] Successfully scraped {len(reviews)} reviews.")
            return title, reviews
            
        except Exception as e:
            # Сохраняем скриншот ошибки
            try:
                await page.screenshot(path="/app/debug_screenshot.png")
                print("[Scraper] Error screenshot saved to /app/debug_screenshot.png")
            except:
                pass
            await browser.close()
            print(f"[Scraper] Scraper error: {e}")
            raise e
