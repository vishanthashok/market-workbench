"use strict";

(() => {
  const form = document.getElementById("command-form");
  const command = document.getElementById("command-input");
  const feedback = document.getElementById("command-feedback");
  const nav = document.getElementById("screen-nav");
  const screens = new Map();
  const stockSymbol = /^[A-Z0-9^][A-Z0-9.^=_-]{0,23}$/;
  let active;

  function setContext({ security = "—", source = "—", observed = "—", freshness = "—", fetchedAt = "" } = {}) {
    document.getElementById("active-security").textContent = security;
    document.getElementById("active-source").textContent = source;
    document.getElementById("active-freshness").textContent = freshness;
    const date = document.getElementById("active-observed");
    date.textContent = observed;
    if (observed !== "—") date.dateTime = observed;
    else date.removeAttribute("datetime");
    date.title = fetchedAt ? `Retrieved ${fetchedAt}` : "";
  }

  function writeLocation(code, ticker, comparison, sample) {
    const url = new URL(location.href);
    url.searchParams.delete("sample");
    url.searchParams.delete("comparison");
    url.searchParams.set("screen", code);
    if (ticker) url.searchParams.set("ticker", ticker);
    else url.searchParams.delete("ticker");
    if (comparison) url.searchParams.set("comparison", comparison);
    if (sample) url.searchParams.set("sample", "1");
    if (url.href !== location.href) history.pushState({}, "", url);
  }

  function open(code, ticker, options = {}) {
    const screen = screens.get(code);
    if (!screen) throw new Error(`Screen ${code} is unavailable. Choose a screen in the toolbar.`);
    active = code;
    for (const [name, item] of screens) {
      item.view.hidden = name !== code;
      if (name === code) item.button.setAttribute("aria-current", "page");
      else item.button.removeAttribute("aria-current");
    }
    document.getElementById("active-screen").textContent = code;
    document.title = `${screen.label} | Market Workbench`;
    setContext({ security: ticker });
    feedback.hidden = true;
    const state = screen.open(ticker, options);
    if (options.write !== false) writeLocation(code, state?.ticker ?? ticker, state?.comparison ?? options.comparison, options.sample);
  }

  function parse(value) {
    const [first, ...rest] = value.trim().toUpperCase().split(/\s+/);
    if (!first) throw new Error("Enter a screen code, or a ticker and a screen code.");
    if (rest.length === 0) return { code: first };
    if (!stockSymbol.test(first) || (rest.length !== 1 && (rest.length !== 3 || rest[0] !== "US" || rest[1] !== "EQUITY"))) {
      throw new Error("Use TICKER SCREEN or TICKER US Equity SCREEN.");
    }
    return { code: rest.at(-1), ticker: first };
  }

  function restore() {
    const params = new URLSearchParams(location.search);
    const code = params.get("screen")?.toUpperCase();
    const ticker = params.get("ticker")?.toUpperCase();
    const comparison = params.get("comparison")?.toUpperCase();
    open(screens.has(code) ? code : "GP", stockSymbol.test(ticker ?? "") ? ticker : undefined, {
      comparison: stockSymbol.test(comparison ?? "") ? comparison : undefined,
      sample: params.get("sample") === "1", write: false,
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      const { code, ticker } = parse(command.value);
      open(code, ticker);
      command.value = "";
      command.blur();
    } catch (error) {
      feedback.textContent = error.message;
      feedback.hidden = false;
    }
  });
  window.addEventListener("popstate", restore);
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey &&
        !event.target.matches?.("input, textarea, select, [contenteditable]")) {
      event.preventDefault();
      command.focus();
    }
    if (event.key === "Escape" && document.activeElement === command) {
      command.blur();
      feedback.hidden = true;
    }
  });

  window.MarketTerminal = {
    register(code, label, handler) {
      const button = document.createElement("button");
      const abbreviation = document.createElement("strong");
      abbreviation.textContent = code;
      button.type = "button";
      button.append(abbreviation, ` ${label}`);
      button.addEventListener("click", () => open(code));
      nav.append(button);
      screens.set(code, {
        label, open: handler, button,
        view: document.querySelector(`[data-screen-view="${code}"]`),
      });
    },
    setContext(code, values) {
      if (code === active) setContext(values);
    },
    saveLocation(code, ticker, comparison, sample) {
      if (code === active) writeLocation(code, ticker, comparison, sample);
    },
  };

  document.addEventListener("DOMContentLoaded", restore, { once: true });
})();
