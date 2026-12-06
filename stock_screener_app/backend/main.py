from fastapi import FastAPI, BackgroundTasks, Header, HTTPException, Body, Request
from fastapi.responses import JSONResponse
import json as _json
import backend.account_state as account_state
from fastapi.middleware.cors import CORSMiddleware
import sqlite3
from pydantic import BaseModel
import os
from fastapi.staticfiles import StaticFiles
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import backend.news_engine as news_engine
import backend.screener as screener
import backend.market_data as md
import backend.telegram_alerts as tg
from backend.ai_guard import RULES, clean_json, safe_text

app = FastAPI(title="Advanced Stock Screener API")

os.makedirs(news_engine.ARCHIVE_DIR, exist_ok=True)
app.mount("/api/podcasts/audio", StaticFiles(directory=news_engine.ARCHIVE_DIR), name="audio")

@app.on_event("startup")
async def startup_event():
    print("Starting background scheduler and checking for updates...")
    await news_engine.check_and_update_podcast()
    scheduler = AsyncIOScheduler()
    scheduler.add_job(news_engine.create_edition, 'cron', hour=12, minute=0)
    scheduler.add_job(news_engine.create_edition, 'cron', hour=22, minute=0)
    # Telegram alerts: check every linked browser's rules every 5 minutes (only if a bot token is set)
    if tg.configured():
        scheduler.add_job(tg.check_all, 'interval', minutes=5, max_instances=1, coalesce=True)
        tg.start_polling()
        if tg.keepalive_url():
            scheduler.add_job(tg.ping_self, 'interval', minutes=10, max_instances=1, coalesce=True)
            print(f"[telegram] keep-alive every 10 minutes: {tg.keepalive_url()}")
    scheduler.start()

# Allow CORS for local React development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'screener_data.db')

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

@app.get("/api/universe")
def get_universe():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT symbol FROM tickers")
    tickers = [row['symbol'] for row in cursor.fetchall()]
    conn.close()
    return {"tickers": tickers, "count": len(tickers)}

@app.get("/api/screener-results")
def get_screener_results():
    """Screener rows from Yahoo Finance with descriptive AI text. Shape: {items, source, fetched_at, ai_available}."""
    return screener.get_live_screener_results()

@app.get("/api/security/{ticker}")
def get_security_card(ticker: str):
    """Everything for the security card: price, performance vs index, volatility, fundamentals or fund data."""
    import backend.security as security
    data = security.get_security(ticker)
    return data if data else {"ticker": ticker.upper(), "unavailable": True}

@app.get("/api/about/{ticker}")
def get_company_about(ticker: str):
    """What a US company does, from the business section of its latest 10-K at SEC EDGAR.
    about_he is an AI summary of that text (None when the AI is off); about_en is quoted from it."""
    from backend import company_about
    data = company_about.get_about(ticker)
    return data if data else {"ticker": ticker.upper(), "unavailable": True}

@app.get("/api/search")
def search_securities(q: str = ""):
    """Ticker search by name or symbol (US and Tel Aviv listings only)."""
    import backend.security as security
    return security.search(q)

@app.get("/api/quotes")
def get_quotes(symbols: str = ""):
    """Latest prices for the virtual portfolio (comma-separated symbols), plus USD/ILS and the two indices."""
    return md.get_quotes([s.strip() for s in symbols.split(",") if s.strip()])

@app.get("/api/earnings")
def get_earnings(symbols: str = ""):
    """Next quarterly report date for each symbol (comma-separated)."""
    import backend.security as security
    return security.get_earnings([s.strip() for s in symbols.split(",") if s.strip()])

def _device_token(authorization: str | None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="missing device token")
    return authorization[7:].strip()

@app.get("/api/telegram/status")
def telegram_status(authorization: str | None = Header(default=None), since: int = 0,
                    x_telegram_restore: str | None = Header(default=None)):
    """Whether Telegram is set up on the server, whether this browser is linked, and alerts the server sent since `since`."""
    if not tg.configured():
        return {"configured": False}
    if not authorization:
        return {"configured": True, "linked": False, "known": False}
    return tg.status(_device_token(authorization), since, x_telegram_restore)

@app.post("/api/telegram/link")
def telegram_link():
    """Start linking: returns a device token for this browser and a one-time t.me link."""
    res = tg.create_link()
    if not res:
        raise HTTPException(status_code=503, detail="telegram not available")
    return res

@app.put("/api/telegram/sync")
def telegram_sync(payload: dict = Body(...), authorization: str | None = Header(default=None),
                  x_telegram_restore: str | None = Header(default=None)):
    """The browser's alert rules and a summary of its virtual portfolio."""
    ok = tg.sync(_device_token(authorization), payload.get("rules"), payload.get("portfolio"), payload.get("lang", "he"), x_telegram_restore)
    if not ok:
        raise HTTPException(status_code=404, detail="unknown device")
    return {"ok": True}

# Shared state of an account (every device linked to the same Telegram chat): alert rules and the
# virtual portfolio. The account comes from the device token on the server, never from the request.
# Errors are generic and never echo the token or the body.

@app.get("/api/account/state")
def account_get(authorization: str | None = Header(default=None), x_telegram_restore: str | None = Header(default=None)):
    if not tg.configured():
        raise HTTPException(status_code=404, detail="not available")
    try:
        return tg.get_state(_device_token(authorization), x_telegram_restore)
    except PermissionError:
        raise HTTPException(status_code=401, detail="unauthorized")
    except tg.NotLinked:
        raise HTTPException(status_code=403, detail="device not linked")

@app.put("/api/account/state")
async def account_put(request: Request, authorization: str | None = Header(default=None),
                      x_telegram_restore: str | None = Header(default=None)):
    if not tg.configured():
        raise HTTPException(status_code=404, detail="not available")
    token = _device_token(authorization)
    size = request.headers.get("content-length")
    if size is not None and (not size.isdigit() or int(size) > account_state.MAX_BODY_BYTES):
        raise HTTPException(status_code=413, detail="too large")
    raw = await request.body()
    if len(raw) > account_state.MAX_BODY_BYTES:
        raise HTTPException(status_code=413, detail="too large")
    try:
        body = _json.loads(raw)
        if not isinstance(body, dict) or set(body) - {"base_version", "state", "lang"}:
            raise account_state.Invalid("body")
        return tg.put_state(token, body.get("base_version"), body.get("state"), body.get("lang", "he"), x_telegram_restore)
    except (ValueError, account_state.Invalid):
        raise HTTPException(status_code=400, detail="invalid request")
    except PermissionError:
        raise HTTPException(status_code=401, detail="unauthorized")
    except tg.NotLinked:
        raise HTTPException(status_code=403, detail="device not linked")
    except tg.RateLimited:
        raise HTTPException(status_code=429, detail="too many requests", headers={"Retry-After": "60"})
    except tg.Conflict as c:
        return JSONResponse(status_code=409, content={"detail": "version conflict", "current": c.current})

@app.post("/api/telegram/test")
def telegram_test(authorization: str | None = Header(default=None)):
    return {"ok": tg.send_test(_device_token(authorization))}

@app.delete("/api/telegram/link")
def telegram_unlink(authorization: str | None = Header(default=None)):
    return {"ok": tg.unlink(_device_token(authorization))}

@app.get("/api/market-overview")
def get_market_overview():
    """Indices, VIX, USD/ILS and US sector ETFs, all real. Shape: {items, sectors, source, fetched_at}."""
    return md.get_market_overview()

class ChatMessage(BaseModel):
    role: str # 'user' or 'model'
    parts: list[str]

class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []
    language: str = 'he'

# Define tools for the AI model
def get_stock_metrics(ticker: str) -> str:
    """
    Fetches current financial data for a stock ticker (e.g. NVDA, AAPL, ESLT.TA) from Yahoo Finance:
    price, 6-month return vs. its benchmark index, quarterly EPS growth and return on equity (ROE).
    """
    import yfinance as yf
    ticker = (ticker or "").upper().strip()
    if not md.valid_ticker(ticker):
        return f"סימול לא תקין: {ticker}"
    try:
        stock = yf.Ticker(ticker)
        info = stock.info or {}
        hist = stock.history(period="1y", auto_adjust=True)["Close"].dropna()
        if hist.empty:
            return f"לא התקבלו נתונים עבור {ticker} מ-Yahoo Finance. ייתכן שהסימול שגוי או שהשירות לא זמין כרגע."
        scale, currency = md.price_scale(info.get("currency"))
        price = float(hist.iloc[-1]) * scale
        ret_6m = None
        if len(hist) > md.SIX_MONTHS:
            ret_6m = (float(hist.iloc[-1]) / float(hist.iloc[-md.SIX_MONTHS - 1]) - 1) * 100
        bench, bench_6m = md.benchmark_return_6m(ticker)

        def pct(v):
            return "אין נתון" if v is None else f"{v * 100:.1f}%"

        def signed(v):
            return "אין נתון" if v is None else f"{v:+.1f}%"

        return (
            f"מניה: {ticker} ({info.get('shortName') or ticker})\n"
            f"מחיר אחרון: {price:,.2f} {currency or ''} (נכון ל-{hist.index[-1].date()}, מקור: Yahoo Finance)\n"
            f"תשואה ב-6 חודשים: {signed(ret_6m)}, לעומת {signed(bench_6m)} במדד {bench['he']}\n"
            f"צמיחת רווח למניה ברבעון (לעומת שנה קודמת): {pct(info.get('earningsQuarterlyGrowth'))}\n"
            f"תשואה על ההון (ROE): {pct(info.get('returnOnEquity'))}"
        )
    except Exception as e:
        return f"שגיאה בקבלת נתונים עבור {ticker}: {e}"

def get_latest_market_news() -> str:
    """
    Fetches the latest financial market news headlines from Globes and Ynet RSS feeds.
    """
    import backend.news_engine as news_engine
    try:
        news = news_engine.fetch_top_news()
        return "כותרות החדשות האחרונות:\n" + "\n".join([f"- {item}" for item in news])
    except Exception as e:
        return f"שגיאה בקבלת חדשות: {e}"

def get_tase_watchlist() -> str:
    """
    Fetches the app's Tel Aviv watchlist: last price and 1-month change for a few Israeli stocks.
    Facts only; these are not recommendations.
    """
    import json
    try:
        data = screener.get_tase_watchlist()
        return "רשימת מעקב תל אביב (עובדות בלבד):\n" + json.dumps(data, ensure_ascii=False, indent=2)
    except Exception as e:
        return f"שגיאה בקבלת נתונים: {e}"

def get_live_screener_results() -> str:
    """
    Fetches the live results of the stock screener (breakout stocks, alert statuses, ROE, RPS).
    """
    import backend.screener as screener
    import json
    try:
        results = screener.get_live_screener_results()
        return "תוצאות סורק המניות:\n" + json.dumps(results, ensure_ascii=False, indent=2)
    except Exception as e:
        return f"שגיאה בקבלת נתוני סורק: {e}"

@app.post("/api/chat")
def chat_endpoint(request: ChatRequest):
    """
    Live AI Endpoint using Gemini with tools and history support.
    """
    try:
        from backend.screener import api_key
        import google.generativeai as genai
        
        if request.message.lower() == "debug models":
            if not api_key:
                return {"reply": "No API key found"}
            try:
                genai.configure(api_key=api_key)
                models = [m.name for m in genai.list_models() if 'generateContent' in m.supported_generation_methods]
                return {"reply": f"Available models: {', '.join(models)}"}
            except Exception as ex:
                return {"reply": f"Error listing models: {str(ex)}"}
                
        if request.message.lower() == "debug podcast":
            try:
                import backend.news_engine as ne
                import asyncio
                import traceback
                asyncio.run(ne.check_and_update_podcast())
                return {"reply": f"Debug run complete! Current archive: {ne.get_archive()}"}
            except Exception as ex:
                import traceback
                return {"reply": f"Error running podcast check: {str(ex)}\n{traceback.format_exc()}"}
                
        if request.message.lower() == "debug create":
            try:
                import backend.news_engine as ne
                import asyncio
                import traceback
                res = asyncio.run(ne.create_edition())
                return {"reply": f"Debug create complete! Created: {res}"}
            except Exception as ex:
                import traceback
                return {"reply": f"Error running create_edition: {str(ex)}\n{traceback.format_exc()}"}
                
        if not api_key:
            return {"reply": "מפתח GEMINI_API_KEY חסר במערכת. ה-AI אינו זמין כרגע." if request.language == 'he' else "GEMINI_API_KEY is missing. AI is currently unavailable."}
            
        genai.configure(api_key=api_key)
        
        # Configure model with tools and system instruction
        system_instruction = (
            "You are the plain-language guide of a Hebrew investing-education app for complete beginners. "
            "Users may type a stock ticker (e.g. NVDA, ESLT.TA), a term they do not understand, or a general question.\n\n"
            "For a ticker: call get_stock_metrics, then explain in simple Hebrew what the company does, what the numbers mean "
            "(compare the 6-month return with its benchmark index), and the main risks. "
            "For a term or concept: explain it with a short numeric example. "
            "For market news: call get_latest_market_news and summarise it neutrally.\n\n"
            + RULES +
            "\n- If the user asks whether to buy or sell, explain that you cannot give personal investment advice, "
            "and describe instead what a beginner could check (diversification, fees, time horizon, emergency fund). "
            "Personal advice in Israel requires a licensed investment adviser.\n"
            "- When a tool returns no data, say so plainly.\n"
            "Always answer in Hebrew unless the user writes in English. No tables, short paragraphs."
        )

        chat_model = genai.GenerativeModel(
            model_name='gemini-3.1-flash-lite',
            system_instruction=system_instruction,
            tools=[get_stock_metrics, get_latest_market_news, get_tase_watchlist, get_live_screener_results]
        )
        
        # Convert request history to SDK format
        sdk_history = []
        for msg in request.history:
            sdk_history.append({
                "role": msg.role,
                "parts": msg.parts
            })
            
        # Start chat with history and automatic function calling
        chat = chat_model.start_chat(history=sdk_history, enable_automatic_function_calling=True)
        response = chat.send_message(request.message)
        return {"reply": response.text.strip()}
    except Exception as e:
        err_msg = str(e)
        import traceback
        print(f"Chat AI error: {err_msg}\n{traceback.format_exc()}")
        return {"reply": f"שגיאת תקשורת עם ה-AI: {err_msg}" if request.language == 'he' else f"AI communication error: {err_msg}"}

@app.get("/api/ta100")
def get_ta100_watchlist():
    """Tel Aviv watchlist: last price and 1-month change. Facts only. Shape: {items, source, fetched_at}."""
    return screener.get_tase_watchlist()

@app.get("/api/sectors/deep-dive")
def get_sectors_deep_dive():
    """
    Live endpoint for deep dive sector analysis using Gemini.
    """
    return screener.get_sector_deep_dives()

@app.get("/api/thesis/{ticker}")
def get_company_profile(ticker: str):
    """
    Plain-language company profile: what it does, its strengths, and its risks.
    Descriptive only. Returns {"unavailable": true} when the AI is not configured or fails.
    """
    ticker_upper = ticker.upper()
    if not md.valid_ticker(ticker_upper):
        return {"Ticker": ticker_upper, "unavailable": True}

    from backend.screener import api_key
    import google.generativeai as genai

    if api_key:
        try:
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel('gemini-3.1-flash-lite')
            prompt = f"""
Write a short company profile in Hebrew for complete beginners, for the stock ticker "{ticker_upper}".
You have no live data: describe the business structurally, without recent prices, percentages, dates or news.
{RULES}
Return ONLY raw JSON with these keys:
- "Ticker": "{ticker_upper}"
- "Name": the company name in Hebrew
- "Sector": its sector in Hebrew
- "WhatItDoes": what the company sells and to whom (about 40 words)
- "Strengths": what gives it an advantage over competitors (about 40 words)
- "Risks": what could go wrong for the business or the share price (about 40 words)
"""
            data = clean_json(model.generate_content(prompt).text)
            fields = ["WhatItDoes", "Strengths", "Risks"]
            if all(safe_text(data.get(f), None) for f in fields):
                data["Ticker"] = ticker_upper
                data["generated_by"] = "ai"
                return data
        except Exception as e:
            print(f"Error generating profile for {ticker_upper}: {e}")

    return {"Ticker": ticker_upper, "unavailable": True}

@app.get("/api/chart/{ticker}")
def get_historical_chart_data(ticker: str):
    """
    Up to 10 years of real monthly closes from Yahoo Finance, plus the benchmark index
    rescaled to the same starting value. Returns {"unavailable": true} if there is no data.
    """
    data = md.get_price_history(ticker)
    return data if data else {"ticker": ticker.upper(), "unavailable": True}

@app.get("/api/podcasts")
def get_podcasts(background_tasks: BackgroundTasks):
    """
    Returns the archive of generated podcasts.
    """
    background_tasks.add_task(news_engine.check_and_update_podcast)
    return news_engine.get_archive()

from fastapi.responses import FileResponse

frontend_dist = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")
if os.path.isdir(frontend_dist):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist, "assets")), name="frontend-assets")
    
    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        # Ignore API routes that somehow fell through (they shouldn't if defined above)
        if full_path.startswith("api/"):
            return {"error": "API route not found"}
            
        file_path = os.path.join(frontend_dist, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(frontend_dist, "index.html"))
