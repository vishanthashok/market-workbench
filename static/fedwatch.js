"use strict";

(() => {
  const form = document.getElementById("fed-form");
  const observations = document.getElementById("fed-observations");
  const asOf = document.getElementById("fed-as-of");
  const result = document.getElementById("fed-results");
  const status = document.getElementById("fed-status");
  const numeric = title => ({ title, numeric: true });
  const percent = value => `${value.toFixed(1)}%`;
  let observed;

  function probability(text) {
    const value = Number(text.replace(/%$/, ""));
    if (!/^\d{1,3}(\.\d+)?%?$/.test(text) || value > 100) {
      throw new Error("Each probability must be between 0 and 100.");
    }
    return value;
  }

  function readRows(input) {
    const seen = new Set();
    return input.trim().split(/\r?\n/).filter(line => line.trim()).map(line => {
      const [meeting = "", target = "", latest = "", week = "", ...other] =
        line.split(/[|\t]/).map(value => value.trim());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(meeting) || other.length) {
        throw new Error("Use a meeting date, target range, latest %, and 1 Week % on every row.");
      }
      if (!/^\d+(?:\.\d+)?\s*%?\s*[-–]\s*\d+(?:\.\d+)?\s*%?$/.test(target)) {
        throw new Error("Use a target range such as 375–400 for each row.");
      }
      const key = meeting + target.replace(/[\s%]/g, "").replace("–", "-");
      if (seen.has(key)) throw new Error("Each meeting and rate range must appear once.");
      seen.add(key);
      const current = probability(latest);
      const previous = probability(week);
      const change = Number((current - previous).toFixed(1));
      const direction = change > 0 ? "up" : change < 0 ? "down" : "";
      return [meeting, target, percent(current), percent(previous), {
        text: `${change > 0 ? "+" : ""}${change.toFixed(1)} pp`, direction,
      }];
    }).sort(([a], [b]) => a.localeCompare(b));
  }

  function updateContext() {
    window.MarketTerminal.setContext("FED", {
      security: "FOMC", source: "CME FedWatch", observed,
      freshness: observed ? "Manual entry" : "Awaiting source table",
    });
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    try {
      const rows = readRows(observations.value);
      if (!rows.length) throw new Error("Paste at least one FedWatch row.");
      result.replaceChildren(window.WorkbenchPanels.table({
        title: "FOMC target-rate probabilities",
        columns: ["Meeting", "Target range (bp)", numeric("Latest"), numeric("1 Week"), numeric("Change")],
        rows,
      }));
      observed = asOf.value;
      status.textContent = "Manual CME FedWatch entry. Changes are in percentage points.";
      status.dataset.kind = "";
      updateContext();
    } catch (error) {
      status.textContent = error.message;
      status.dataset.kind = "error";
    }
  });

  window.MarketTerminal.register("FED", "FedWatch", updateContext);
})();
