import asyncio
import sys
from scraper import scrape_kaspi_reviews

async def test():
    url = "https://kaspi.kz/shop/p/mizone-pascal-1060-15-6-16-gb-ssd-512-gb-win-10-mizone-pascal-1060-podarok-139697403/?c=750000000"
    print(f"Testing live reviews scraper with URL:\n{url}\n")
    try:
        title, reviews = await scrape_kaspi_reviews(url, max_reviews=10)
        print("\n=== TEST RESULTS ===")
        print(f"Product Title: {title}")
        print(f"Scraped Reviews Count: {len(reviews)}")
        for idx, r in enumerate(reviews):
            print(f"\nReview #{idx + 1}:")
            print(f"  Author: {r['author']}")
            print(f"  Rating: {r['rating']}")
            print(f"  Date:   {r['date']}")
            print(f"  Text:   {r['text']}")
    except Exception as e:
        print(f"Error occurred during test: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test())
