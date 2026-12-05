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

Open http://127.0.0.1:8000. The terminal opens **GP** with AAPL and SPY.
Enter `AAPL US Equity GP` in the command bar, or press `/` to focus it. The
**Guide** opens a one-page index of all 15 tools and their setup status.
To change the pair, enter two Yahoo Finance symbols and select **Load chart**.
Use **10Y** for the full available window, **1Y**, **3Y**, or **5Y** for a nearer
view, and drag or scroll to explore individual days. **Open sample** loads a
clearly labeled offline illustration at any time.

The header shows the active screen and source, the latest observed session,
and the data status. Daily candles are cached for up to 15 minutes.
Daily candles and volume come from yfinance. The benchmark starts at the
stock's price on their first common session in the selected range. Both
returns use closing prices over common dates and exclude dividends. Yahoo may
return fewer than ten years for a newer listing.

## Run the checks

```sh
python -m pip install httpx
python -m unittest discover -s tests -p test_prices.py -v
node --test tests/chart.test.cjs
```

These checks use controlled data fixtures and run without Yahoo Finance.
The [GitHub Actions browser check](https://github.com/vishanthashok/market-workbench/actions/runs/47546087026)
verified the sample, mobile layout, and live AAPL vs SPY chart. To repeat the
live check, run **Verify price chart** from the repository's Actions tab.

## Export annual financials

Enter `MSFT US Equity FA` in the terminal. Use the statement tabs to review
five annual periods and select **Download Excel**. Click a reported value to
open its filing. The included MSFT snapshot covers FY2022–FY2026.

For live SEC requests, install the financial dependencies and export the
identity on the server. Restart Uvicorn in that shell. The same setup also
supports the direct command-line export.

```sh
python -m pip install -r requirements-financials.txt
export EDGAR_IDENTITY="Your Name you@example.com"
python -m workbench.financials MSFT
```

The identity goes in SEC request headers. Keep it in your local environment.
The export is saved as `MSFT-financials.xlsx`. Pass `-o` to choose a filename.

## Screen for profitable growth

Enter `EQS` in the terminal to see the checked results. Open the [saved Finviz screen](https://finviz.com/screener.ashx?v=111&f=fa_pe_profitable,fa_salesqoq_pos&o=-marketcap).
It uses **P/E → Profitable** and **Sales growth qtr over qtr → Positive**.
Finviz compares the latest quarter with the same quarter a year earlier.
Market cap, sector, industry, country, and exchange are set to **Any**.
Results are ordered by market cap descending.

## Open the news dashboard

Enter `NEWS` for the dated brief. Open [World Monitor Finance](https://finance.worldmonitor.app/dashboard) for
global equity, rates, currency, commodity, and crypto coverage. Save that
link to return to the finance layout directly.

## Open SEC filings in Codex

Enter `FILINGS` for the Tesla 10-K comparison. The project has a Codex stdio configuration for
[SEC EDGAR MCP](https://github.com/stefanoamorelli/sec-edgar-mcp).
From a trusted local checkout with `uvx` and Python 3.11 or later, set the
contact header and start Codex in the project directory.

```sh
export SEC_EDGAR_USER_AGENT='Your Name (you@example.com)'
codex
```

Ask for Tesla's FY2025 and FY2024 10-K risk factors to try the filing
sections tool. For a full textual comparison outside Codex, install
`mcp` with `python -m pip install 'mcp>=1.7,<2'` and run
`python -m workbench.sec_compare TSLA` from the same shell. The comparison
pages through filing text because the sections tool truncates long Item 1A
disclosures.

## View NVDA ownership

Enter `NVDA US Equity OWN`. The initial view shows the latest verified
13F quarter and selected recent Form 4 transactions. The quarter-end date
describes positions. Filing dates show when the disclosures became public.
OpenInsider is available as a manual comparison link.

## Compare portfolio risk

Enter `RISK` and enter two to eight tickers with weight percentages, such as
`SPY:60, TLT:30, GLD:10`. For live recomputation, install
`requirements-portfolio.txt` alongside the main requirements and restart
Uvicorn. The report uses five years of Yahoo-adjusted closes, aligned to
common trading dates. Each portfolio is rebalanced daily in the backtest.
The alternatives are a Riskfolio minimum-volatility mix and a halfway
blend with the input weights. The default example includes a snapshot
[verified using live Yahoo data](https://github.com/vishanthashok/market-workbench/actions/runs/47547663109).

## Check the economic calendar

Enter `ECO` for the dated U.S. and euro-area release table. Times are in
America/Chicago. The forecast column uses Trading Economics consensus.
Each release links to its source, and the calendar button opens the live
[Trading Economics calendar](https://tradingeconomics.com/calendar).

## Compare FedWatch probabilities

Enter `FED` and open [CME FedWatch](https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html).
Select a meeting and use its **Current** tab to find the latest and **1 Week**
columns. Set the source date, then enter the meeting date, target range in
basis points, latest probability, and week-ago probability on each line.
Separate fields with a tab or a pipe. **Compare** calculates the
percentage-point change in your browser.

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
| 2 | SEC financials and Excel | FA screen and MSFT snapshot. Live requests require the local EdgarTools setup. |
| 3 | Finviz screener | Filters saved. Five matches verified against the Dec. 4 Finviz quote pages. |
| 4 | World Monitor news | Hosted Finance dashboard verified. |
| 5 | SEC filings MCP | [Installation and tool discovery verified](https://github.com/vishanthashok/market-workbench/actions/runs/47536865948). Live access from ChatGPT Work is pending. |
| 6 | 13F ownership and insider trades | NVDA Q3 2026 and recent SEC Forms 4. |
| 7 | Riskfolio portfolio report | Portfolio comparison, annual returns, drawdown, and correlation. |
| 8 | Economic calendar | Source-checked Nov. 30–Dec. 6 calendar in Central Time. |
| 9 | FedWatch | Manual comparison screen. CME snapshot access blocked in the setup environment. |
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
