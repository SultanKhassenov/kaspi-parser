import asyncio
from playwright.async_api import async_playwright

async def debug_scrape():
    url = "https://kaspi.kz/shop/p/mizone-pascal-1060-15-6-16-gb-ssd-512-gb-win-10-mizone-pascal-1060-podarok-139697403/?c=750000000"
    print("Starting Playwright debug session...")
    
    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"]
        )
        context = await browser.new_context(
            viewport={"width": 1280, "height": 800},
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        
        try:
            print("Navigating to URL...")
            await page.goto(url, wait_until="domcontentloaded", timeout=25000)
            await page.wait_for_selector("h1", timeout=10000)
            
            title = await page.locator("h1").inner_text()
            print(f"H1 Title: {title.strip()}")
            
            # Wait 4 seconds for JS hydration
            print("Waiting 4 seconds for page scripts to load...")
            await page.wait_for_timeout(4000)
            
            # Take screenshot of the page
            print("Taking screenshot...")
            await page.screenshot(path="C:/Users/asd/OneDrive/Рабочий стол/SDM/kaspikz test/ai-service/debug_screenshot.png")
            print("Screenshot saved to ai-service/debug_screenshot.png")
            
            # Let's search for "Отзывы" in the page content
            content = await page.content()
            print(f"Length of HTML content: {len(content)}")
            
            # Find all clickable tabs or buttons
            buttons = await page.query_selector_all("button, a, li, span")
            print(f"Total interactive elements found: {len(buttons)}")
            
            reviews_elements = []
            for btn in buttons:
                try:
                    text = await btn.inner_text()
                    if "отзывы" in text.lower():
                        reviews_elements.append({
                            "tag": await btn.evaluate("el => el.tagName"),
                            "class": await btn.evaluate("el => el.className"),
                            "text": text.strip()
                        })
                except:
                    continue
            
            print("Elements matching 'отзывы':")
            for idx, el in enumerate(reviews_elements):
                print(f"[{idx}] TAG: {el['tag']}, CLASS: {el['class']}, TEXT: {el['text']}")
                
            await browser.close()
        except Exception as e:
            print(f"Error during debug scrape: {e}")
            await browser.close()

if __name__ == "__main__":
    asyncio.run(debug_scrape())
