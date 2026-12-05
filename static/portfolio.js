"use strict";

(() => {
  const byId = (id) => document.getElementById(id);
  const holdings = byId("risk-weights");
  const status = byId("risk-status");
  const results = byId("risk-results");
  const run = byId("run-risk");
  const percent = new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const decimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let request;

  function add(report, note) {
    const panel = document.createElement("div");
    panel.className = "panel desk-panel";
    const header = document.createElement("header");
    header.className = "panel-header";
    const title = document.createElement("h2");
    title.textContent = report.title;
    header.append(title);
    panel.append(header, window.WorkbenchPanels.table(report));
    if (note) {
      const foot = document.createElement("p");
      foot.textContent = note;
      foot.className = "panel-footer";
      panel.append(foot);
    }
    results.append(panel);
  }

  function direction(value) {
    return { text: percent.format(value), direction: value < 0 ? "down" : "up" };
  }

  function draw(data) {
    const numerical = (title) => ({ title, numeric: true });
    add({
      title: "Allocation and risk",
      columns: ["Portfolio", ...data.symbols.map(numerical), numerical("Annualized return"),
        numerical("Annualized volatility"), numerical("Max drawdown")],
      rows: data.portfolios.map((mix) => [mix.name, ...data.symbols.map((symbol) => percent.format(mix.weights[symbol])),
        direction(mix.annualizedReturn), percent.format(mix.annualizedVolatility), direction(mix.drawdown)]),
    }, `${data.start} to ${data.observed}. ${data.sessions.toLocaleString()} shared sessions. Daily rebalancing and annualization at 252 sessions.`);

    add({
      title: "Calendar-year return",
      columns: ["Year", ...data.portfolios.map((portfolio) => numerical(portfolio.name))],
      rows: Object.keys(data.portfolios[0].calendar).map((year) => [
        year + ((data.start.startsWith(year) && data.start.slice(5) > "01-07") ||
          (data.observed.startsWith(year) && data.observed.slice(5) < "12-25") ? " (partial)" : ""),
        ...data.portfolios.map((mix) => direction(mix.calendar[year])),
      ]),
    });

    add({
      title: "Daily return correlations",
      columns: ["Holding", ...data.symbols.map(numerical)],
      rows: data.correlation.map((row, i) => [
        data.symbols[i], ...row.map((number) => number === null ? "—" : decimal.format(number)),
      ]),
    }, "The two mixes use the same observations as the input mix. Optimized weights were estimated on this period.");
  }

  async function load() {
    request?.abort();
    const controller = new AbortController();
    request = controller;
    run.disabled = true;
    results.replaceChildren();
    status.textContent = "Loading adjusted closes and calculating portfolio risk…";
    status.dataset.kind = "";
    window.MarketTerminal.setContext("RISK", { security: "Portfolio", source: "Yahoo Finance", freshness: "Loading" });
    try {
      const params = new URLSearchParams({ holdings: holdings.value });
      const response = await fetch("/api/portfolio?" + params, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not load portfolio data.");
      const note = data.hasLowerVolatility ? "" : " The period did not produce two strictly lower-volatility mixes.";
      status.textContent = (data.mode === "snapshot" ? "Saved report from verified Yahoo adjusted closes." : "") + note;
      status.dataset.kind = data.mode === "snapshot" ? "sample" : "";
      window.MarketTerminal.setContext("RISK", {
        security: data.symbols.join(" · "),
        source: "Yahoo Finance and Riskfolio",
        observed: data.observed,
        freshness: data.mode === "snapshot" ? "Verified snapshot" : "Daily history · 1h cache",
      });
      draw(data);
    } catch (error) {
      if (controller.signal.aborted) return;
      status.textContent = error.message;
      status.dataset.kind = "error";
      window.MarketTerminal.setContext("RISK", {
        security: "Portfolio",
        source: "Yahoo Finance and Riskfolio",
        freshness: "Unavailable",
      });
    } finally {
      if (request === controller) run.disabled = false;
    }
  }

  byId("risk-form").addEventListener("submit", (event) => {
    event.preventDefault();
    load();
  });
  window.MarketTerminal.register("RISK", "Portfolio risk", load);
})();
