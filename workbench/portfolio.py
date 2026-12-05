"""Analyze and optimize a portfolio from five years of Yahoo adjusted closes."""

import argparse
import json
import math
import time
from functools import lru_cache
from importlib.util import find_spec
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Query

from workbench.prices import ticker_symbol, yahoo_provider

router = APIRouter()
EXAMPLE = "SPY:60,TLT:30,GLD:10"
EXAMPLE_PATH = Path(__file__).resolve().parents[1] / "data" / "portfolio-example.json"
ANNUAL_DAYS = 252


def weights_from_text(text):
    weights = {}
    try:
        for entry in text.replace("\n", ",").split(","):
            if not entry.strip():
                continue
            symbol, weight = entry.split(":")
            ticker = ticker_symbol(symbol)
            number = float(weight)
            if ticker in weights or not math.isfinite(number) or number <= 0:
                raise ValueError
            weights[ticker] = number / 100
    except ValueError as exc:
        raise ValueError("Use TICKER:percent pairs with distinct symbols and positive weights.") from exc
    if not 2 <= len(weights) <= 8 or not math.isclose(sum(weights.values()), 1, abs_tol=1e-6):
        raise ValueError("Enter two to eight tickers with weights totaling 100%.")
    return weights


def get_returns(symbols):
    provider = yahoo_provider()
    prices = []
    for symbol in symbols:
        frame = provider.Ticker(symbol).history(period="5y", interval="1d", auto_adjust=True, timeout=8)
        if frame.empty or "Close" not in frame:
            raise ValueError(f"Yahoo Finance returned no adjusted prices for {symbol}.")
        close = frame["Close"].rename(symbol)
        close.index = pd.to_datetime(close.index.date)
        prices.append(close[~close.index.duplicated(keep="last")])
    joined = pd.concat(prices, axis=1, join="inner").sort_index().dropna()
    if len(joined) < 61 or not np.isfinite(joined.to_numpy()).all() or (joined <= 0).any().any():
        raise ValueError("At least 61 common sessions with usable adjusted prices are required.")
    return joined.pct_change(fill_method=None).iloc[1:]


def calculate(returns, weights):
    try:
        import riskfolio
    except ImportError as exc:
        raise ValueError("Install the optional portfolio dependencies to optimize a new mix.") from exc
    order = list(weights)
    supplied = pd.Series(weights)
    floor = min(0.01, supplied.min())
    optimizer = riskfolio.Portfolio(
        returns=returns[order], ainequality=-np.eye(len(order)),
        binequality=np.full((len(order), 1), -floor),
    )
    optimizer.assets_stats(method_mu="hist", method_cov="hist")
    solution = optimizer.optimization(model="Classic", rm="MV", obj="MinRisk", hist=True)
    if solution is None:
        raise ValueError("Riskfolio could not find a feasible long-only solution.")
    minimum = solution["weights"].loc[order]
    if (minimum < floor - 1e-5).any() or not np.isfinite(minimum).all():
        raise ValueError("Riskfolio returned weights outside the requested constraints.")
    minimum = minimum / minimum.sum()

    daily = {
        "Input mix": returns[order] @ supplied,
        "Minimum volatility": returns[order] @ minimum,
        "Halfway blend": returns[order] @ ((supplied + minimum) / 2),
    }
    models = []
    for (name, series), mix in zip(daily.items(), (supplied, minimum, (supplied + minimum) / 2)):
        growth = (1 + series).cumprod()
        peak = growth.cummax().clip(lower=1)
        returns_by_year = (1 + series).groupby(series.index.year).prod() - 1
        models.append({
            "name": name,
            "weights": {symbol: float(mix[symbol]) for symbol in order},
            "annualizedReturn": float(growth.iloc[-1] ** (ANNUAL_DAYS / len(series)) - 1),
            "annualizedVolatility": float(series.std(ddof=1) * math.sqrt(ANNUAL_DAYS)),
            "drawdown": float((growth / peak - 1).min()),
            "calendar": {str(year): float(value) for year, value in returns_by_year.items()},
        })

    correlation = returns[order].corr()
    return {
        "source": "Yahoo Finance adjusted closes and Riskfolio-Lib",
        "observed": returns.index[-1].date().isoformat(),
        "start": returns.index[0].date().isoformat(),
        "sessions": len(returns),
        "symbols": order,
        "portfolios": models,
        "correlation": [[float(correlation.loc[row, column]) if pd.notna(correlation.loc[row, column]) else None
                         for column in order] for row in order],
        "hasLowerVolatility": all(m["annualizedVolatility"] < models[0]["annualizedVolatility"] - 1e-8 for m in models[1:]),
    }


@lru_cache(maxsize=12)
def cached_report(ordered, window):
    if find_spec("riskfolio") is None:
        raise ValueError("Riskfolio-Lib is not installed.")
    weights = dict(ordered)
    return calculate(get_returns(list(weights)), weights)


@router.get("/api/portfolio")
def portfolio(holdings: str = Query(EXAMPLE, max_length=300)):
    try:
        weights = weights_from_text(holdings)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    try:
        result = cached_report(tuple(weights.items()), int(time.time()) // 3600)
        return {**result, "mode": "source"}
    except Exception as exc:
        if weights == weights_from_text(EXAMPLE) and EXAMPLE_PATH.exists():
            return {**json.loads(EXAMPLE_PATH.read_text()), "mode": "snapshot"}
        raise HTTPException(502, "Price data or Riskfolio is unavailable. Check the local portfolio setup.") from exc


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("holdings", nargs="?", default=EXAMPLE)
    args = parser.parse_args()
    weights = weights_from_text(args.holdings)
    print(json.dumps(calculate(get_returns(list(weights)), weights), allow_nan=False))


if __name__ == "__main__":
    main()
