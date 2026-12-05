"use strict";

window.WorkbenchPanels.register({
  code: "NEWS",
  label: "Market news",
  description: "Saturday, December 5 briefing. Market prices are from Friday’s session.",
  context: { security: "Global markets", source: "EDGAR, BLS, market wires", observed: "2026-12-05", freshness: "Dated brief" },
  actions: [{ text: "Open World Monitor Finance ↗", href: "https://finance.worldmonitor.app/dashboard" }],
  reports: [{
    title: "Five events to watch",
    columns: ["Event date", "Event", "Market impact", "Source"],
    rows: [
      ["Dec. 4", "NVIDIA files a late-report notice", "The company disclosed material weaknesses in its financial controls and said prior financial statements were unaffected. Shares fell 7.8% in Friday’s session.", { text: "SEC Form NT 10-Q ↗", href: "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000095/q3fy27nt10-q.htm" }],
      ["Dec. 4", "U.S. payrolls decline by 6,000", "Unemployment was 4.0%. The weaker hiring figure pulled Treasury yields lower as traders reassessed the rate outlook.", { text: "BLS release ↗", href: "https://www.bls.gov/news.release/archives/empsit_12042026.pdf" }],
      ["Dec. 4", "Bitcoin falls below $50,000", "Bitcoin traded near $48,260 Friday afternoon as long-term cryptography concerns weighed on crypto prices.", { text: "Associated Press ↗", href: "https://apnews.com/article/1e6abba3256a98cad39f81ef2f42677d" }],
      ["Dec. 4", "Brent settles at $91.63", "Brent and WTI both fell about 1.4%. Rising inventories and weaker U.S. hiring weighed on demand expectations.", { text: "PFL energy report ↗", href: "https://pflpetroleum.com/reports/petroleum-daily-report-12-4-2026/" }],
      ["Dec. 4", "Bank of Japan rate outlook tightens", "Reuters reported growing inflation risks and expectations of a 25 basis point hike to 1.5% at the December 17–18 meeting.", { text: "Reuters ↗", href: "https://www.streetinsider.com/Reuters/BOJ%2Bsees%2Brising%2Binflation%2Brisks%2C%2Bbut%2Bno%2Bwage-price%2Bspiral%2C%2Bsources%2Bsay/27436412.html" }],
    ],
  }],
});
