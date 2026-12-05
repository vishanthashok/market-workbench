"use strict";

(() => {
  function element(tag, value, classes) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (classes) node.className = classes;
    return node;
  }

  function link(spec, classes) {
    const anchor = element("a", spec.text, classes);
    anchor.href = spec.href;
    if (/^https?:/.test(spec.href)) {
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
    }
    return anchor;
  }

  function tableFor(report) {
    const table = element("table", undefined, "desk-table");
    table.setAttribute("aria-label", report.title);
    const heading = table.createTHead().insertRow();
    for (const column of report.columns) {
      const header = element("th", column.title ?? column, column.numeric ? "numeric" : "");
      header.scope = "col";
      heading.append(header);
    }
    const body = table.createTBody();
    for (const row of report.rows) {
      const line = body.insertRow();
      for (const [index, value] of row.entries()) {
        const cell = line.insertCell();
        if (report.columns[index].numeric) cell.className = "numeric";
        if (value?.href) cell.append(link(value));
        else cell.textContent = value?.text ?? value;
        if (value?.direction) cell.dataset.direction = value.direction;
      }
    }
    const scroll = element("div", undefined, "table-scroll");
    scroll.append(table);
    return scroll;
  }

  window.WorkbenchPanels = {
    table: tableFor,
    register(spec) {
      const view = element("section");
      view.dataset.screenView = spec.code;
      view.hidden = true;

      const heading = element("div", undefined, "workspace-heading");
      const intro = element("div");
      const title = element("h1", spec.label);
      title.id = spec.code.toLowerCase() + "-title";
      intro.append(title);
      if (spec.description) intro.append(element("p", spec.description, "lede"));
      heading.append(intro);
      const actions = element("div", undefined, "footer-actions");
      for (const [index, action] of (spec.actions ?? []).entries()) {
        actions.append(link(action, index === 0 ? "primary-action download" : "text-button"));
      }
      if (actions.children.length) heading.append(actions);
      view.append(heading);
      view.setAttribute("aria-labelledby", title.id);

      for (const report of spec.reports) {
        const panel = element("div", undefined, "panel desk-panel");
        const header = element("header", undefined, "panel-header");
        header.append(element("h2", report.title));
        panel.append(header, tableFor(report));
        if (report.note) panel.append(element("p", report.note, "panel-footer"));
        view.append(panel);
      }

      document.querySelector("main.workbench").append(view);
      window.MarketTerminal.register(spec.code, spec.label, () => {
        window.MarketTerminal.setContext(spec.code, spec.context);
      });
    },
  };
})();
