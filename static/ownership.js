"use strict";

(() => {
  const shares = new Intl.NumberFormat("en-US");
  const change = new Intl.NumberFormat("en-US", { signDisplay: "exceptZero" });
  const reports = [
    ["BlackRock", 1940885915, 1941918386, "2026-11-13", "https://www.sec.gov/Archives/edgar/data/2012383/000201238326003985/0002012383-26-003985-index.htm"],
    ["Vanguard Capital Management", 1540600742, 1540816358, "2026-11-13", "https://www.sec.gov/Archives/edgar/data/2100119/000210011926001711/0002100119-26-001711-index.htm"],
    ["State Street", 1025075347, 1009783437, "2026-11-12", "https://www.sec.gov/Archives/edgar/data/93751/000009375126000747/0000093751-26-000747-index.htm"],
    ["FMR", 932807820, 1026051548, "2026-11-10", "https://www.sec.gov/Archives/edgar/data/315066/000031506626002964/0000315066-26-002964-index.htm"],
    ["Geode Capital Management", 613740577, 606216492, "2026-11-06", "https://www.sec.gov/Archives/edgar/data/1214717/000121471726000012/0001214717-26-000012-index.htm"],
  ];

  window.WorkbenchPanels.register({
    code: "OWN",
    label: "Ownership",
    description: "NVIDIA reporting managers and separately filed insider transactions.",
    context: { security: "NVDA", source: "13f.info and SEC EDGAR", observed: "2026-09-30", freshness: "Quarter-end filings" },
    actions: [
      { text: "Open NVDA on 13f.info ↗", href: "https://13f.info/cusip/67066G104/2026/3" },
      { text: "OpenInsider ↗", href: "http://openinsider.com/screener?s=NVDA" },
    ],
    reports: [{
      title: "Largest reporting holders of common shares",
      columns: ["Reporting holder", { title: "Sep. 30 shares", numeric: true },
        { title: "Jun. 30 shares", numeric: true }, { title: "Quarterly change", numeric: true }, "Filed"],
      rows: reports.map(([name, current, prior, date, href]) => [
        name, shares.format(current), shares.format(prior),
        { text: change.format(current - prior), direction: current < prior ? "down" : "up" }, { text: date, href },
      ]),
      note: "Positions are as of September 30, 2026, 66 days before the December 5 check. Changes compare June 30 with September 30. Filing dates link to each manager’s 13F.",
    }, {
      title: "Recent insider filings",
      columns: ["Insider", "Transaction", { title: "Shares", numeric: true }, "Transaction date", "Filed"],
      rows: [
        ["Tench Coxe", "Gift", "500,000", "2026-12-02", { text: "2026-12-04", href: "https://www.sec.gov/Archives/edgar/data/1045810/000119764726000015/0001197647-26-000015-index.htm" }],
        ["Timothy Teter", "Sale under 10b5-1 plan", "30,000", "2026-11-19", { text: "2026-11-23", href: "https://www.sec.gov/Archives/edgar/data/1045810/000169684126000016/0001696841-26-000016-index.htm" }],
        ["Tench Coxe", "Gift", "500,000", "2026-11-04", { text: "2026-11-06", href: "https://www.sec.gov/Archives/edgar/data/1045810/000119764726000013/0001197647-26-000013-index.htm" }],
      ],
      note: "OpenInsider could not be retrieved in this workspace. These transactions use the dated SEC Forms 4.",
    }],
  });
})();
