import logging
import math
import re
import time
from datetime import UTC, date, datetime, timedelta
from functools import lru_cache
from pathlib import Path
from random import Random
from tempfile import gettempdir

LOGGER = logging.getLogger(__name__)
CANDLE_FIELDS = ("Open", "High", "Low", "Close")
TICKER_PATTERN = re.compile(r"[A-Z0-9^][A-Z0-9.^=_-]{0,23}")
CACHE_SECONDS = 900


class DataUnavailable(Exception):
    pass


class ProviderMissing(Exception):
    pass


def ticker_symbol(value):
    symbol = value.strip().upper()
    if not TICKER_PATTERN.fullmatch(symbol):
        raise ValueError("Enter a Yahoo Finance ticker, such as AAPL, BRK-B, or ^GSPC.")
    return symbol


@lru_cache(maxsize=1)
def yahoo_provider():
    try:
        import yfinance
    except ImportError as exc:
        raise ProviderMissing("Install the Python dependencies to request Yahoo Finance data.") from exc

    yfinance.set_tz_cache_location(str(Path(gettempdir()) / "market-workbench-yfinance"))
    return yfinance


def read_candles(frame):
    candles = {}
    for timestamp, row in frame.iterrows():
        values = [float(row[field]) for field in CANDLE_FIELDS]
        if not all(math.isfinite(value) for value in values):
            continue

        open_, high, low, close = values
        if high < max(open_, low, close) or low > min(open_, high, close):
            continue

        # Preserve the provider's exchange-session date, including for non-US tickers.
        day = timestamp.date().isoformat()
        volume = float(row.get("Volume", 0))
        candles[day] = {
            "time": day,
            "open": open_,
            "high": high,
            "low": low,
            "close": close,
            "volume": int(volume) if math.isfinite(volume) and volume >= 0 else None,
        }
    return [candles[day] for day in sorted(candles)]


@lru_cache(maxsize=96)
def history(symbol, cache_window):
    provider = yahoo_provider()
    try:
        ticker = provider.Ticker(symbol)
        frame = ticker.history(period="10y", interval="1d", auto_adjust=False, timeout=8)
        candles = read_candles(frame)
    except Exception as exc:
        LOGGER.warning("History request failed for %s (%s)", symbol, type(exc).__name__)
        raise DataUnavailable(f"Yahoo Finance could not return daily history for {symbol}.") from exc

    if not candles:
        raise DataUnavailable(f"Yahoo Finance returned no daily history for {symbol}. Check the ticker and try again.")

    try:
        currency = ticker.get_history_metadata().get("currency")
    except Exception:
        currency = None

    return {
        "symbol": symbol,
        "currency": currency,
        "candles": candles,
        "fetchedAt": datetime.now(UTC).isoformat(timespec="seconds"),
    }


def get_chart(symbol, comparison):
    cache_window = int(time.time()) // CACHE_SECONDS
    return {
        "source": "Yahoo Finance via yfinance",
        "sample": False,
        "primary": history(symbol, cache_window),
        "benchmark": history(comparison, cache_window),
    }


def sample_series(symbol, starting_price, seed):
    random = Random(seed)
    day = date(2015, 12, 5)
    previous_close = starting_price
    candles = []
    while day < date(2025, 12, 5):
        if day.weekday() < 5:
            open_ = previous_close * (1 + random.uniform(-0.009, 0.009))
            close = open_ * (1 + random.gauss(0.00065, 0.0135))
            candles.append({
                "time": day.isoformat(),
                "open": round(open_, 2),
                "high": round(max(open_, close) * (1 + random.uniform(0.001, 0.013)), 2),
                "low": round(min(open_, close) * (1 - random.uniform(0.001, 0.013)), 2),
                "close": round(close, 2),
                "volume": random.randrange(12_000_000, 84_000_000),
            })
            previous_close = close
        day += timedelta(days=1)

    return {"symbol": symbol, "currency": "USD", "candles": candles}


@lru_cache(maxsize=1)
def get_sample():
    return {
        "source": "Synthetic sample data",
        "sample": True,
        "primary": sample_series("AAPL", 27.40, 137),
        "benchmark": sample_series("SPY", 28.20, 19),
    }
