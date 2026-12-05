from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from workbench.financial_routes import router as financial_router
from workbench.portfolio import router as portfolio_router
from workbench.prices import DataUnavailable, ProviderMissing, get_chart, get_sample, ticker_symbol

ROOT = Path(__file__).resolve().parent

app = FastAPI(title="Market Workbench")
app.include_router(financial_router)
app.include_router(portfolio_router)
app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(ROOT / "static" / "index.html")


@app.get("/guide", include_in_schema=False)
def guide():
    return FileResponse(ROOT / "README.md", media_type="text/plain; charset=utf-8")


@app.get("/api/chart")
def price_chart(ticker: str = Query("AAPL", max_length=32),
                comparison: str = Query("SPY", max_length=32)):
    try:
        return get_chart(ticker_symbol(ticker), ticker_symbol(comparison))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except ProviderMissing as exc:
        raise HTTPException(503, str(exc)) from exc
    except DataUnavailable as exc:
        raise HTTPException(502, str(exc)) from exc


@app.get("/api/chart/sample")
def sample_chart():
    return get_sample()
