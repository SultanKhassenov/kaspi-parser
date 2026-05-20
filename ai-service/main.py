from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import uvicorn
import os

# Import modules
from scraper import scrape_kaspi_reviews
from analyzer import run_deep_analysis

app = FastAPI(
    title="ReviewScan AI Microservice",
    description="Python FastAPI service for review scraping and ML analysis (RoBERTa & sklearn)",
    version="1.0.0"
)

class AnalyzeRequest(BaseModel):
    url: str
    max_reviews: int = 300

@app.post("/analyze")
async def analyze_product_reviews(request: AnalyzeRequest):
    url = request.url.strip()
    max_reviews = request.max_reviews or 300
    if not url:
        raise HTTPException(status_code=400, detail="Product URL cannot be empty")
        
    print(f"[FastAPI] Request received for URL: {url} (max_reviews={max_reviews})")
    
    try:
        # 1. Scrape Reviews
        title, reviews = await scrape_kaspi_reviews(url, max_reviews=max_reviews)
        
        if not reviews:
            # Return empty structure gracefully if no reviews exist
            return {
                "product_title": title,
                "total_reviews": 0,
                "sentiment_summary": {"positive": 0, "neutral": 0, "negative": 0},
                "aspects": {
                    "delivery": {"positive": 0, "neutral": 0, "negative": 0},
                    "quality": {"positive": 0, "neutral": 0, "negative": 0},
                    "price": {"positive": 0, "neutral": 0, "negative": 0},
                    "service": {"positive": 0, "neutral": 0, "negative": 0}
                },
                "anomalies": {
                    "duplicate_text": [],
                    "rating_mismatch": [],
                    "too_short": []
                },
                "reviews": []
            }
            
        # 2. Run NLP sentiment and anomaly analysis on the raw scraped reviews
        analysis_result = run_deep_analysis(title, reviews)
        return analysis_result
        
    except Exception as e:
        print(f"[FastAPI] Error processing request: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port)
