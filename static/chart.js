"use strict";

const byId = (id) => document.getElementById(id);
const form = byId("ticker-form");
const tickerInput = byId("ticker");
const comparisonInput = byId("comparison");
const rangeButtons = [...document.querySelectorAll("[data-years]")];
const price = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4, minimumFractionDigits: 2 });
const whole = new Intl.NumberFormat("en-US");
const shortVolume = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const upColor = "#65d9a0";
const downColor = "#ff7e79";
const inspectHint = "Move the pointer over a candle for daily values.";

let chart;
let candles;
let volume;
let benchmark;
let currentPayload;
let shownSessions = new Map();
let selectedYears = 10;
let activeRequest;

function status(message, kind = "") {
  byId("notice").textContent = message;
  byId("notice").dataset.kind = kind;
}

function createChart() {
  const { createChart, CrosshairMode } = window.LightweightCharts;
  chart = createChart(byId("chart"), {
    autoSize: true,
    layout: { background: { color: "#0e1010" }, textColor: "#a4a59b" },
    grid: { vertLines: { color: "#272927" }, horzLines: { color: "#272927" } },
    rightPriceScale: { borderColor: "#2d302e", scaleMargins: { top: 0.10, bottom: 0.27 } },
    timeScale: { borderColor: "#2d302e", rightOffset: 2, minBarSpacing: 0.15 },
    crosshair: { mode: CrosshairMode.Normal },
  });
  candles = chart.addCandlestickSeries({
    upColor,
    downColor,
    wickUpColor: upColor,
    wickDownColor: downColor,
    borderVisible: false,
    priceLineVisible: false,
    priceFormat: { type: "price", precision: 4, minMove: 0.0001 },
  });
  volume = chart.addHistogramSeries({
    priceScaleId: "volume",
    priceLineVisible: false,
    lastValueVisible: false,
    priceFormat: { type: "volume" },
  });
  volume.priceScale().applyOptions({ scaleMargins: { top: 0.79, bottom: 0 } });
  benchmark = chart.addLineSeries({
    color: "#73cfde",
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: false,
    crosshairMarkerRadius: 3,
  });

  chart.subscribeCrosshairMove((event) => {
    const time = typeof event.time === "string"
      ? event.time
      : event.time && [event.time.year, event.time.month, event.time.day]
        .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
    const day = shownSessions.get(time);
    if (!day) {
      byId("inspection").textContent = inspectHint;
      return;
    }
    const size = day.volume === null ? "—" : shortVolume.format(day.volume);
    byId("inspection").textContent = [
      day.time, `O ${price.format(day.open)}`, `H ${price.format(day.high)}`,
      `L ${price.format(day.low)}`, `C ${price.format(day.close)}`, `Vol ${size}`,
    ].join("    ");
  });
}

function labelPair(ticker, comparison) {
  const versus = document.createElement("span");
  versus.textContent = "vs";
  byId("pair").replaceChildren(ticker + " ", versus, " " + comparison);
  byId("primary-label").textContent = `${ticker} return`;
  byId("benchmark-label").textContent = `${comparison} return`;
  byId("benchmark-key").textContent = comparison;
}

function setReturn(id, current, initial) {
  const element = byId(id);
  element.removeAttribute("data-direction");
  if (!Number.isFinite(current) || !initial) {
    element.textContent = "—";
    return;
  }
  const gain = current / initial - 1;
  element.dataset.direction = gain >= 0 ? "up" : "down";
  element.textContent = (gain > 0 ? "+" : "") + gain.toLocaleString("en-US", {
    style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

function windowStart(end, years) {
  const date = new Date(end + "T00:00:00Z");
  const month = date.getUTCMonth();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  if (date.getUTCMonth() !== month) {
    date.setUTCDate(0);
  }
  return date.toISOString().slice(0, 10);
}

function draw() {
  if (!currentPayload) return;

  const { primary, benchmark: other } = currentPayload;
  const last = primary.candles.at(-1);
  const cutoff = windowStart(last.time, selectedYears);
  const visible = primary.candles.filter((point) => point.time >= cutoff);
  const comparisonByDate = new Map(other.candles.map((point) => [point.time, point]));
  const commonDays = visible.filter((point) => comparisonByDate.has(point.time));
  const firstShared = commonDays.find((point) => point.close > 0 && comparisonByDate.get(point.time).close > 0);
  const lastShared = commonDays.at(-1);
  const base = firstShared && comparisonByDate.get(firstShared.time);
  const line = base ? other.candles
    .filter((point) => point.time >= base.time && point.time <= last.time)
    .map((point) => ({ time: point.time, value: point.close / base.close * firstShared.close })) : [];

  shownSessions = new Map(visible.map((point) => [point.time, point]));
  volume.setData(visible.map((point) => point.volume === null ? { time: point.time } : {
    time: point.time,
    value: point.volume,
    color: point.close >= point.open ? "#36624d" : "#713f36",
  }));
  candles.setData(visible.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
  benchmark.setData(line);
  chart.timeScale().fitContent();

  byId("coverage").textContent = `${visible[0].time} to ${last.time} · Daily candles`;
  byId("last-close").textContent = price.format(last.close) + (primary.currency ? " " + primary.currency : "");
  byId("sessions").textContent = whole.format(visible.length);
  setReturn("primary-return", firstShared ? lastShared.close : last.close,
    firstShared ? firstShared.close : visible[0].close);
  setReturn("benchmark-return", base && comparisonByDate.get(lastShared.time).close, base && base.close);
  byId("anchor").textContent = base
    ? `${other.symbol} is rebased to ${primary.symbol}’s close on ${base.time}. Returns through ${lastShared.time} exclude dividends.`
    : "There are no shared sessions with a usable starting price. The stock’s return excludes dividends.";
}

function resetChart() {
  currentPayload = undefined;
  shownSessions.clear();
  candles.setData([]);
  volume.setData([]);
  benchmark.setData([]);
  byId("source").textContent = "Yahoo Finance via yfinance";
  byId("coverage").textContent = "Daily history · Up to 10 years";
  byId("anchor").textContent = "Benchmark line starts at the ticker’s close on their first shared session.";
  byId("inspection").textContent = inspectHint;
  byId("last-close").textContent = "—";
  byId("sessions").textContent = "—";
  setReturn("primary-return");
  setReturn("benchmark-return");
}

async function load(sample = false) {
  if (!chart) return;

  activeRequest?.abort();
  const controller = new AbortController();
  activeRequest = controller;
  const ticker = sample ? "AAPL" : tickerInput.value.trim().toUpperCase();
  const comparison = sample ? "SPY" : comparisonInput.value.trim().toUpperCase();
  const params = new URLSearchParams({ ticker, comparison });
  window.MarketTerminal?.setContext("GP", { security: ticker, source: "Yahoo Finance", freshness: "Loading" });
  const url = sample ? "/api/chart/sample" : "/api/chart?" + params;

  resetChart();
  labelPair(ticker, comparison);
  status(sample ? "Loading the chart sample…" : `Requesting daily history for ${ticker} and ${comparison}…`);
  byId("load-chart").disabled = true;
  byId("sample").disabled = sample;
  for (const button of rangeButtons) button.disabled = true;

  try {
    const response = await fetch(url, { signal: controller.signal });
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not load daily history.");
    currentPayload = data;
    tickerInput.value = data.primary.symbol;
    comparisonInput.value = data.benchmark.symbol;
    labelPair(data.primary.symbol, data.benchmark.symbol);
    byId("source").textContent = data.source;
    status(data.sample ? "Sample data · Synthetic candles and volume. Use Load chart to request Yahoo Finance prices." : "", data.sample ? "sample" : "");
    draw();
    window.MarketTerminal?.setContext("GP", {
      security: data.primary.symbol,
      source: data.source,
      observed: data.primary.candles.at(-1).time,
      fetchedAt: data.primary.fetchedAt,
      freshness: data.sample ? "Synthetic sample" : "Daily history · 15m cache",
    });
  } catch (error) {
    if (controller.signal.aborted) return;
    resetChart();
    window.MarketTerminal?.setContext("GP", { security: ticker, source: "Yahoo Finance", freshness: "Unavailable" });
    status(error.message + " You can open the sample to try the chart.", "error");
  } finally {
    if (activeRequest === controller) {
      byId("load-chart").disabled = false;
      byId("sample").disabled = false;
      for (const button of rangeButtons) button.disabled = false;
    }
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  window.MarketTerminal?.saveLocation("GP", tickerInput.value.trim().toUpperCase(), comparisonInput.value.trim().toUpperCase(), false);
  load();
});
byId("sample").addEventListener("click", () => {
  window.MarketTerminal?.saveLocation("GP", "AAPL", "SPY", true);
  return load(true);
});
for (const button of rangeButtons) {
  button.addEventListener("click", () => {
    selectedYears = Number(button.dataset.years);
    for (const other of rangeButtons) other.setAttribute("aria-pressed", String(other === button));
    draw();
  });
}

if (window.LightweightCharts) {
  createChart();
  if (window.MarketTerminal) {
    window.MarketTerminal.register("GP", "Price chart", (ticker, options) => {
      tickerInput.value = ticker ?? (options.write === false ? "AAPL" : tickerInput.value);
      comparisonInput.value = options.comparison ?? (options.write === false ? "SPY" : comparisonInput.value);
      load(options.sample);
      return { ticker: tickerInput.value, comparison: comparisonInput.value };
    });
  } else {
    load(new URLSearchParams(location.search).get("sample") === "1");
  }
} else {
  status("The chart library could not load. Reload the page or check the local installation.", "error");
}
