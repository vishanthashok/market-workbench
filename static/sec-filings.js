"use strict";

(() => {
  const prior = "https://www.sec.gov/Archives/edgar/data/1318605/000162828025003063/tsla-20241231.htm";
  const latest = "https://www.sec.gov/Archives/edgar/data/1318605/000162828026003952/tsla-20251231.htm";

  window.WorkbenchPanels.register({
    code: "FILINGS",
    label: "SEC filings",
    description: "Tesla FY2025 and FY2024 Item 1A. EDGAR comparison verified. Live MCP retrieval is unverified in this workspace.",
    context: { security: "TSLA", source: "SEC EDGAR", observed: "2026-01-29", freshness: "Filed comparison" },
    actions: [{ text: "Open FY2025 10-K ↗", href: latest }, { text: "Open FY2024 10-K ↗", href: prior }],
    reports: [{
      title: "Material changes to Tesla’s risk disclosures",
      columns: ["Change", "FY2024 language", "FY2025 addition"],
      rows: [
        ["New risk: Optimus commercialization", { text: "“future products, features and services based on artificial intelligence”", href: prior }, { text: "“commercialize Bots, including Optimus” adds distinct demand, investment, and competition risks.", href: latest }],
        ["New risk: CEO award spending priorities", { text: "FY2024 Item 1A had no award-specific counterpart.", href: prior }, { text: "“misaligned with current or future consumer demand” describes the risk that award goals divert capital from stronger opportunities.", href: latest }],
        ["Expanded: Robotaxi adoption and regulation", { text: "“driver assistance features”", href: prior }, { text: "“adoption by consumers” after launch, plus rules that could limit a broader rollout.", href: latest }],
        ["Expanded: eligibility for credits", { text: "“local suppliers”", href: prior }, { text: "“origin of critical minerals” adds a documentation risk to credit eligibility.", href: latest }],
        ["Expanded: tariffs and component access", { text: "“trade restrictions, customs regulations, tariffs”", href: prior }, { text: "“retaliatory export controls” adds detail about potential limits on component availability.", href: latest }],
      ],
    }],
  });
})();
