const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const code = readFileSync("static/chart.js", "utf8");

function element() {
  return {
    value: "",
    textContent: "",
    dataset: {},
    handlers: {},
    attributes: {},
    addEventListener(event, handler) { this.handlers[event] = handler; },
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; },
    replaceChildren(...parts) {
      this.textContent = parts.map((part) => typeof part === "string" ? part : part.textContent).join("");
    },
  };
}

function day(time, close, volume) {
  return { time, open: close - 1, high: close + 1, low: close - 2, close, volume };
}

test("chart boot, benchmark rebasing, range changes and provider errors", async () => {
  const series = {};
  function addSeries(name) {
    const chartSeries = {
      data: [],
      setData(data) { this.data = data; },
      priceScale() { return { applyOptions() {} }; },
    };
    series[name] = chartSeries;
    return chartSeries;
  }

  let crosshair;
  const chart = {
    addCandlestickSeries: () => addSeries("candles"),
    addHistogramSeries: () => addSeries("volume"),
    addLineSeries: () => addSeries("line"),
    timeScale: () => ({ fitContent() {} }),
    subscribeCrosshairMove(handler) { crosshair = handler; },
  };
  const elements = new Map();
  function getElementById(id) {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  }
  getElementById("ticker").value = "AAPL";
  getElementById("comparison").value = "SPY";

  const tenYears = element();
  tenYears.dataset.years = "10";
  const oneYear = element();
  oneYear.dataset.years = "1";
  const requests = [];
  const data = {
    sample: true,
    source: "Synthetic sample data",
    primary: {
      symbol: "AAPL",
      currency: "USD",
      candles: [day("2016-11-24", 20, 700), day("2026-08-04", 100, 500), day("2026-11-23", 110, 900)],
    },
    benchmark: {
      symbol: "SPY",
      currency: "USD",
      candles: [day("2016-11-24", 40, 100), day("2026-08-04", 400, 120), day("2026-11-23", 500, 110)],
    },
  };

  runInNewContext(code, {
    document: { getElementById, createElement: element, querySelectorAll: () => [oneYear, tenYears] },
    window: { LightweightCharts: { createChart: () => chart, CrosshairMode: { Normal: 0 } } },
    location: { search: "" },
    URLSearchParams,
    AbortController,
    async fetch(url) {
      requests.push(url);
      return url === "/api/chart/sample"
        ? { ok: true, json: async () => data }
        : { ok: false, json: async () => ({ detail: "Yahoo Finance unavailable." }) };
    },
  });

  await new Promise(setImmediate);
  assert.equal(requests[0], "/api/chart?ticker=AAPL&comparison=SPY");
  assert.match(getElementById("notice").textContent, /Yahoo Finance unavailable/);
  assert.equal(series.candles.data.length, 0);

  await getElementById("sample").handlers.click();
  assert.equal(requests[1], "/api/chart/sample");
  assert.match(getElementById("notice").textContent, /Synthetic candles/);
  assert.equal(getElementById("pair").textContent, "AAPL vs SPY");
  assert.equal(getElementById("sessions").textContent, "3");
  assert.equal(series.line.data[0].value, 20);
  assert.equal(series.line.data[2].value, 250);
  assert.equal(series.volume.data[2].value, 900);
  assert.equal(getElementById("last-close").textContent, "110.00 USD");
  assert.equal(getElementById("benchmark-return").textContent, "+1,150.00%");

  crosshair({ time: { year: 2026, month: 11, day: 23 } });
  assert.match(getElementById("inspection").textContent, /C 110.00.*Vol 900/);
  oneYear.handlers.click();
  assert.equal(oneYear.attributes["aria-pressed"], "true");
  assert.equal(tenYears.attributes["aria-pressed"], "false");
  assert.equal(series.candles.data.length, 2);
  assert.equal(series.line.data[1].value, 125);
});

test("the vendored standalone build exposes Lightweight Charts v4.1.3", () => {
  const window = {};
  const vendor = readFileSync("static/vendor/lightweight-charts.js", "utf8");
  runInNewContext(vendor, { window, navigator: { userAgent: "Headless test" } }, { displayErrors: false });
  assert.equal(window.LightweightCharts.version(), "4.1.3");
  assert.equal(typeof window.LightweightCharts.createChart, "function");
});
