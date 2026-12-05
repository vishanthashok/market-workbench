"use strict";

window.WorkbenchPanels.register({
  code: "EQS",
  label: "Equity screener",
  description: "Positive trailing earnings and positive sales growth versus the same quarter last year. Any sector and market cap.",
  context: { security: "All listed stocks", source: "Finviz", observed: "2026-12-04", freshness: "Verified snapshot" },
  actions: [
    { text: "Open filtered Finviz ↗", href: "https://finviz.com/screener.ashx?v=111&f=fa_pe_profitable,fa_salesqoq_pos&o=-marketcap" },
    { text: "Filter definitions ↗", href: "https://finviz.com/help/screener" },
  ],
  reports: [{
    title: "Profitable growth by market cap",
    columns: ["Ticker", "Company", { title: "Market cap ($T)", numeric: true },
      { title: "Trailing EPS ($)", numeric: true }, { title: "Trailing P/E", numeric: true },
      { title: "Quarterly sales YoY", numeric: true }],
    rows: [
      [{ text: "AAPL", href: "https://finviz.com/stock?t=AAPL" }, "Apple", "5.026", "8.97", "38.54×", { text: "+11.72%", direction: "up" }],
      [{ text: "GOOGL", href: "https://finviz.com/stock?t=GOOGL" }, "Alphabet", "3.468", "19.15", "14.90×", { text: "+24.21%", direction: "up" }],
      [{ text: "NVDA", href: "https://finviz.com/stock?t=NVDA" }, "NVIDIA", "3.345", "9.31", "14.91×", { text: "+103.21%", direction: "up" }],
      [{ text: "MSFT", href: "https://finviz.com/stock?t=MSFT" }, "Microsoft", "3.342", "19.15", "23.50×", { text: "+18.80%", direction: "up" }],
      [{ text: "AMZN", href: "https://finviz.com/stock?t=AMZN" }, "Amazon", "2.752", "12.37", "20.57×", { text: "+12.09%", direction: "up" }],
    ],
    note: "Checked December 5, 2026. The five largest distinct issuers in the December 4 ranking qualified on their Finviz quote pages. Finviz restricts automated access to the full filtered result.",
  }],
});
