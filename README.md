# Market Workbench

## Open the price chart

Clone this repository and run with Python 3.12 or later.

```sh
git clone https://github.com/vishanthashok/market-workbench.git
cd market-workbench
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app:app --port 8000
```

On Windows, activate the environment with `.venv\Scripts\Activate.ps1`.

Open http://127.0.0.1:8000. The page requests AAPL and SPY by default. To
change the pair, enter two Yahoo Finance symbols, then click **Load chart**.
Use **10Y** for the full available window, **1Y**, **3Y**, or **5Y** for a nearer
view, and drag or scroll to explore individual days. **Open sample** loads a
clearly labeled offline illustration at any time.

Daily candles and volume come from yfinance. The benchmark starts at the
stock's price on their first common session in the selected range. Both
returns use closing prices over common dates and exclude dividends. Yahoo may
return fewer than ten years for a newer listing.

## Run the checks

```sh
python -m pip install httpx
python -m unittest discover -s tests -v
node --test tests/chart.test.cjs
```

These checks use controlled data fixtures and run without Yahoo Finance.
The [GitHub Actions browser check](https://github.com/vishanthashok/market-workbench/actions/runs/47534813652)
verified the sample, mobile layout, and live AAPL vs SPY chart. To repeat the
live check, run **Verify price chart** from the repository's Actions tab.

## Deploy on Vercel

In your Vercel dashboard, choose **Add New → Project** and import
`vishanthashok/market-workbench`. Select **FastAPI** and leave the root
directory set to the repository root. The checked-in configuration and
`requirements.txt` handle setup. Choose the Hobby plan for personal use.
No API key is required.

After deployment, open the price chart and confirm that AAPL and SPY
return dated history. Yahoo Finance data is intended for personal use.

## Status

| # | Tool | Status |
|---|---|---|
| 1 | Price chart | Live AAPL vs SPY chart and sample verified in Chromium. |
| 2 | SEC financials and Excel | Pending. SEC request name and email needed. |
| 3 | Finviz screener | Pending |
| 4 | World Monitor news | Pending |
| 5 | SEC filings MCP | Pending |
| 6 | 13F ownership and insider trades | Pending |
| 7 | Riskfolio portfolio report | Pending |
| 8 | Economic calendar | Pending |
| 9 | FedWatch | Pending |
| 10 | FRED yield curve | Pending |
| 11 | QuantLib bond calculator | Pending |
| 12 | Options chains | Pending |
| 13 | Currency board | Pending |
| 14 | ntfy price alerts | Pending |
| 15 | Element group chat | Pending |

## Chart library

TradingView Lightweight Charts™ 4.1.3 is included locally so the page does
not need a chart CDN. Its Apache 2.0 license and notice are under
`static/vendor/`. The standalone build was retrieved from the
[lightweight-charts-python repository](https://github.com/louisnw01/lightweight-charts-python/blob/052d778beda66f569175cbe6774aba5d3e3b1dea/lightweight_charts/js/lightweight-charts.js).
