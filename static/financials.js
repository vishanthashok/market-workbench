"use strict";

(() => {
  const byId = (id) => document.getElementById(id);
  const input = byId("financial-ticker");
  const tabs = byId("financial-tabs");
  const table = byId("financial-table");
  const status = byId("financial-status");
  const download = byId("financial-download");
  const formats = {
    amount: new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }),
    decimal: new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    rate: new Intl.NumberFormat("en-US", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  };
  let request;
  let selected = 0;
  let payload;

  function setNotice(message, kind = "") {
    status.textContent = message;
    status.dataset.kind = kind;
  }

  function renderStatement(index) {
    selected = index;
    const view = payload.tabs[index];
    for (const [i, button] of [...tabs.children].entries()) button.setAttribute("aria-pressed", String(i === index));

    const report = document.createElement("table");
    report.className = "statement";
    report.setAttribute("aria-label", view.name);
    const heading = report.createTHead().insertRow();
    const metric = document.createElement("th");
    metric.scope = "col";
    metric.textContent = "Line item";
    heading.append(metric);
    for (const end of view.periods) {
      const year = document.createElement("th");
      year.className = "numeric";
      year.scope = "col";
      year.textContent = "FY " + end.slice(0, 4);
      year.title = "Fiscal period ended " + end;
      heading.append(year);
    }

    const rows = report.createTBody();
    for (const item of view.rows) {
      const row = rows.insertRow();
      row.dataset.kind = item.kind;
      const label = document.createElement("th");
      label.scope = "row";
      label.textContent = item.label;
      if (!item.cells.length) label.colSpan = view.periods.length + 1;
      row.append(label);
      for (const cell of item.cells) {
        const value = row.insertCell();
        value.className = "numeric";
        const displayed = typeof cell.value === "number"
          ? formats[cell.style].format(cell.value)
          : cell.value ?? "—";
        if (cell.url?.startsWith("https://www.sec.gov/Archives/")) {
          const link = document.createElement("a");
          link.href = cell.url;
          link.target = "_blank";
          link.rel = "noreferrer";
          link.title = "Open the source filing";
          link.textContent = displayed;
          value.append(link);
        } else {
          value.textContent = displayed;
        }
        if (item.kind === "support" && typeof cell.value === "number") {
          value.dataset.direction = cell.value < 0 ? "down" : "up";
        }
      }
    }
    table.replaceChildren(report);
    const note = byId("financial-note");
    note.textContent = view.note;
    note.hidden = false;
  }

  async function load(ticker, mode = "auto") {
    request?.abort();
    const current = new AbortController();
    request = current;
    payload = undefined;
    tabs.replaceChildren();
    table.replaceChildren();
    download.hidden = true;
    byId("financial-note").hidden = true;
    byId("financial-company").textContent = ticker;
    byId("financial-periods").textContent = "";
    byId("load-financials").disabled = true;
    window.MarketTerminal.setContext("FA", { security: ticker, source: "SEC EDGAR", freshness: "Loading" });
    setNotice(`Loading ${ticker} annual statements…`);
    try {
      const params = new URLSearchParams({ ticker, mode });
      const response = await fetch("/api/financials?" + params, { signal: current.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not load financials.");
      payload = data;
      setNotice(data.mode === "snapshot" ? ["Saved SEC filing snapshot.", data.message].filter(Boolean).join(" ") : "", data.mode === "snapshot" ? "sample" : "");
      byId("financial-company").textContent = data.company;
      byId("financial-periods").textContent = `${data.tabs[0].periods.length} annual periods through ${data.observed}`;
      download.href = "/api/financials/download?" + new URLSearchParams({ ticker: data.ticker, mode: data.mode });
      download.hidden = false;
      window.MarketTerminal.setContext("FA", {
        security: data.ticker,
        source: data.source,
        observed: data.observed,
        freshness: data.mode === "snapshot" ? "Filed snapshot" : "Annual filings · 1h cache",
        fetchedAt: data.fetchedAt,
      });
      for (const [index, view] of data.tabs.entries()) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = view.name;
        button.addEventListener("click", () => renderStatement(index));
        tabs.append(button);
      }
      renderStatement(Math.min(selected, data.tabs.length - 1));
    } catch (error) {
      if (current.signal.aborted) return;
      setNotice(error.message, "error");
      window.MarketTerminal.setContext("FA", { security: ticker, source: "SEC EDGAR", freshness: "Unavailable" });
    } finally {
      if (request === current) byId("load-financials").disabled = false;
    }
  }

  byId("financial-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const ticker = input.value.trim().toUpperCase();
    window.MarketTerminal.saveLocation("FA", ticker);
    load(ticker);
  });
  byId("financial-snapshot").addEventListener("click", () => {
    input.value = "MSFT";
    window.MarketTerminal.saveLocation("FA", "MSFT");
    load("MSFT", "snapshot");
  });
  window.MarketTerminal.register("FA", "Financial analysis", (ticker, options) => {
    input.value = ticker ?? (options.write === false ? "MSFT" : input.value);
    load(input.value);
    return { ticker: input.value };
  });
})();
