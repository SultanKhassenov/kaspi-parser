import os
import re
from typing import List, Dict, Any
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Try loading transformers. If it fails, use rule-based fallback.
TRANSFORMERS_AVAILABLE = False
sentiment_pipeline = None

try:
    from transformers import pipeline
    print("[Analyzer] Loading RoBERTa Russian sentiment model from HuggingFace...")
    # Load model on CPU
    sentiment_pipeline = pipeline(
        "sentiment-analysis", 
        model="seara/rubert-tiny2-russian-sentiment",
        device=-1 # CPU
    )
    TRANSFORMERS_AVAILABLE = True
    print("[Analyzer] RoBERTa Russian sentiment model loaded successfully!")
except Exception as e:
    print(f"[Analyzer] Failed to load transformers: {e}. Fallback to rule-based lexicon.")

# Keywords for aspects
ASPECTS_DICTIONARY = {
    "delivery": ["доставка", "курьер", "привезли", "получил", "ждал", "опоздал", "быстро", "вовремя", "посылка", "срок"],
    "quality": ["качество", "материал", "сломался", "брак", "прочный", "хрупкий", "износ", "долговечн", "звук", "экран", "пластик", "сборка"],
    "price": ["цена", "стоимость", "дорого", "дёшево", "переплатил", "выгодно", "скидка", "акция", "бюджетн", "куплен", "рублей", "тенге"],
    "service": ["продавец", "поддержка", "ответил", "хамство", "вежливо", "возврат", "претензия", "гарантия", "магазин", "консультант"]
}

# Lexicon for Fallback
SENTIMENT_LEXICON = {
    "positive": [
        "отличн", "хорош", "супер", "класс", "идеальн", "быстр", "вовремя", "вежлив", "рекоменду", 
        "выгодн", "понравил", "доволен", "довольна", "прекрасн", "замечательн", "прочн", "лучш"
    ],
    "negative": [
        "ужас", "плох", "сломал", "брак", "хам", "опоздал", "дорого", "переплатил", "хрупк", 
        "недоволен", "недовольна", "царапин", "дешев", "глючит", "разочарован", "отстой", "задержк"
    ]
}

def clean_text(text: str) -> str:
    return re.sub(r'[^\w\s]', '', text.lower())

def analyze_sentiment_fallback(text: str) -> str:
    cleaned = clean_text(text)
    pos_count = sum(1 for word in SENTIMENT_LEXICON["positive"] if word in cleaned)
    neg_count = sum(1 for word in SENTIMENT_LEXICON["negative"] if word in cleaned)
    
    if pos_count > neg_count:
        return "positive"
    elif neg_count > pos_count:
        return "negative"
    else:
        return "neutral"

def get_review_sentiment(text: str) -> str:
    if not text.strip():
        return "neutral"
        
    if TRANSFORMERS_AVAILABLE and sentiment_pipeline:
        try:
            res = sentiment_pipeline(text[:512])
            label = res[0]["label"]
            lbl = label.lower()
            if "pos" in lbl or "label_2" in lbl or "2" in lbl:
                return "positive"
            elif "neg" in lbl or "label_0" in lbl or "0" in lbl:
                return "negative"
            else:
                return "neutral"
        except Exception as e:
            print(f"[Analyzer] Model inference error: {e}. Using fallback...")
            return analyze_sentiment_fallback(text)
    else:
        return analyze_sentiment_fallback(text)

def detect_aspects(text: str) -> List[str]:
    cleaned = clean_text(text)
    detected = []
    
    for aspect, keywords in ASPECTS_DICTIONARY.items():
        for kw in keywords:
            if kw in cleaned:
                detected.append(aspect)
                break
                
    return detected

def detect_duplicates(reviews: List[Dict[str, Any]]) -> List[int]:
    if len(reviews) < 2:
        return []
        
    texts = [r["text"] for r in reviews]
    valid_indices = [i for i, t in enumerate(texts) if len(t.strip()) > 5]
    
    if len(valid_indices) < 2:
        return []
        
    valid_texts = [texts[i] for i in valid_indices]
    
    try:
        vectorizer = TfidfVectorizer(token_pattern=r'(?u)\b\w+\b')
        tfidf_matrix = vectorizer.fit_transform(valid_texts)
        similarity_matrix = cosine_similarity(tfidf_matrix)
        
        duplicates = set()
        for i in range(len(valid_texts)):
            for j in range(i + 1, len(valid_texts)):
                if similarity_matrix[i, j] > 0.85:
                    duplicates.add(valid_indices[i])
                    duplicates.add(valid_indices[j])
                    
        return list(duplicates)
    except Exception as e:
        print(f"[Analyzer] Cosine similarity duplicate detection failed: {e}")
        return []

def run_deep_analysis(product_title: str, reviews: List[Dict[str, Any]]) -> Dict[str, Any]:
    print(f"[Analyzer] Deep ML/NLP Analysis for '{product_title}' started ({len(reviews)} reviews)")
    
    analyzed_reviews = []
    
    # Statistical counters
    sentiment_summary = {"positive": 0, "neutral": 0, "negative": 0}
    aspects = {
        "delivery": {"positive": 0, "neutral": 0, "negative": 0},
        "quality": {"positive": 0, "neutral": 0, "negative": 0},
        "price": {"positive": 0, "neutral": 0, "negative": 0},
        "service": {"positive": 0, "neutral": 0, "negative": 0}
    }
    
    too_short_indices = []
    rating_mismatch_indices = []
    
    for idx, r in enumerate(reviews):
        text = r["text"]
        rating = r["rating"]
        
        # 1. Classify Sentiment
        sentiment = get_review_sentiment(text)
        sentiment_summary[sentiment] += 1
        
        # 2. Extract Aspects
        review_aspects = detect_aspects(text)
        for aspect in review_aspects:
            aspects[aspect][sentiment] += 1
            
        # 3. Detect Heuristic Anomalies
        flags = []
        
        # Short review flag
        words_count = len(text.split())
        if words_count < 15 and text.strip():
            flags.append("too_short")
            too_short_indices.append(idx)
            
        # Rating mismatch flag
        if (rating >= 4 and sentiment == "negative") or (rating <= 2 and sentiment == "positive"):
            flags.append("rating_mismatch")
            rating_mismatch_indices.append(idx)
            
        analyzed_reviews.append({
            "author": r["author"],
            "rating": rating,
            "text": text,
            "date": r["date"],
            "sentiment": sentiment,
            "flags": flags
        })
        
    # 4. Duplicate texts detection (Cosine Similarity via sklearn)
    duplicate_indices = detect_duplicates(reviews)
    for idx in duplicate_indices:
        analyzed_reviews[idx]["flags"].append("duplicate_text")
        
    return {
        "product_title": product_title,
        "total_reviews": len(reviews),
        "sentiment_summary": sentiment_summary,
        "aspects": aspects,
        "anomalies": {
            "duplicate_text": duplicate_indices,
            "rating_mismatch": rating_mismatch_indices,
            "too_short": too_short_indices
        },
        "reviews": analyzed_reviews
    }
