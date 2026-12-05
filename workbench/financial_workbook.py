"""Shared financial worksheet layout and Excel export."""

from pathlib import Path
from tempfile import NamedTemporaryFile
from datetime import date

METRICS = {
    "revenue": (("RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet", "Revenue"), ("Total revenue", "Revenue", "Net revenue", "Net sales")),
    "gross": (("GrossProfit",), ("Gross margin", "Gross profit")),
    "operating": (("OperatingIncomeLoss",), ("Operating income",)),
    "netIncome": (("NetIncomeLoss", "ProfitLoss"), ("Net income", "Net earnings")),
    "cashFlow": (("NetCashProvidedByUsedInOperatingActivities",), ("Net cash from operations", "Net cash provided by operating activities")),
    "capex": (("PaymentsToAcquirePropertyPlantAndEquipment",), ("Additions to property and equipment", "Capital expenditures")),
    "shortDebt": (("ShortTermBorrowings", "ShortTermDebtCurrent"), ("Short-term debt", "Short-term borrowings")),
    "currentDebt": (("LongTermDebtCurrent",), ("Current portion of long-term debt",)),
    "longDebt": (("LongTermDebtNoncurrent",), ("Long-term debt",)),
    "totalTermDebt": (("LongTermDebt",), ()),
    "cash": (("CashAndCashEquivalentsAtCarryingValue",), ("Cash and cash equivalents",)),
}


def find_row(rows, metric, period):
    concepts, labels = METRICS[metric]
    available = [row for row in rows if period in row["values"] and not row.get("dimension")]
    for concept in concepts:
        possible = [row for row in available if row.get("concept") == concept]
        if len(possible) == 1:
            return possible[0]
    normalized_labels = {label.lower() for label in labels}
    matches = [row for row in available if row["label"].lower() in normalized_labels]
    if len(matches) == 1:
        return matches[0]
    return None


def number(value, url=None, style="amount"):
    return {"value": value, "url": url, "style": style}


def formula(expression, url=None, style="amount", value="n.a."):
    return {"formula": "=" + expression, "url": url, "style": style, "value": value}


def ratio(numerator, denominator, growth=False):
    if not isinstance(numerator, (int, float)) or not isinstance(denominator, (int, float)) or not denominator:
        return "n.a."
    return numerator / denominator - growth


def difference(left, right):
    if isinstance(left, (int, float)) and isinstance(right, (int, float)):
        return left - right
    return "n.a."


def column(index):
    return chr(ord("C") + index)


def sheet(title, name, note, periods):
    return {"title": title, "name": name, "note": note, "periods": periods, "rows": []}


def append_row(sheet, label, entries=None, kind="normal"):
    sheet["rows"].append({"label": label, "cells": entries or [], "kind": kind})
    return len(sheet["rows"]) + 6


def build_detail(data, table, note, periods):
    detail = sheet(f"{data['ticker']} {table['name'].lower()}", table["name"], note, periods)
    positions = {}
    section = ""
    for item in table["rows"]:
        if item.get("section") and item["section"] != section:
            section = item["section"]
            append_row(detail, section, kind="section")
        style = "decimal" if item["unit"] in {"USD / share", "pure"} else "amount"
        values = index_values(item, periods, style)
        label = item["label"]
        if item["unit"] not in {"", "USD millions"}:
            label += f" ({item['unit']})"
        kind = "total" if re_total(item["label"]) else "normal"
        positions[id(item)] = append_row(detail, label, values, kind)
    return detail, positions


def index_values(row, periods, style):
    entries = []
    for period in periods:
        value = row["values"].get(period)
        entries.append(number(value["value"], value["url"], style) if value else number(None, style=style))
    return entries


def re_total(label):
    return label.lower().startswith(("total ", "net cash from ", "net cash used ", "net cash provided ", "net income", "operating income"))


def make_plan(data):
    periods = data["periods"]
    note = data.get("sourceNote", "Amounts in USD millions unless shown otherwise. Select a figure to open its filing.")
    details = [build_detail(data, table, note, periods) for table in data["tables"]]
    sheets = [detail for detail, _ in details]
    summary = sheet(data["company"], "Summary", "USD millions, except ratios. Select a figure to open its filing.", periods)
    items = {table["name"]: (table["rows"], positions) for table, (_, positions) in zip(data["tables"], details)}
    metric_sheets = {
        "revenue": "Income statement", "gross": "Income statement", "operating": "Income statement", "netIncome": "Income statement",
        "cashFlow": "Cash flow", "capex": "Cash flow",
        "shortDebt": "Balance sheet", "currentDebt": "Balance sheet", "longDebt": "Balance sheet", "totalTermDebt": "Balance sheet", "cash": "Balance sheet",
    }

    def ref(metric, position):
        tab = metric_sheets[metric]
        rows, positions = items[tab]
        period = periods[position]
        row = find_row(rows, metric, period)
        if row is None:
            return None, None, None
        entry = row["values"][period]
        return f"'{tab}'!{column(position)}{positions[id(row)]}", entry["url"], entry["value"]

    prior_rows = {}
    for metric, label in (("revenue", "Prior-year revenue"), ("netIncome", "Prior-year net income")):
        if previous := data.get("prior", {}).get(metric):
            prior_rows[metric] = append_row(
                sheets[0], label, [number(previous["value"], previous["url"])],
            )

    append_row(summary, "Profitability", kind="section")
    row_numbers = {}
    summary_values = {}

    def add_direct(label, metric, kind="total", positive=False):
        cells = []
        for i in range(len(periods)):
            reference, url, value = ref(metric, i)
            if reference:
                cells.append(formula(f"ABS({reference})" if positive else reference, url, value=abs(value) if positive else value))
            else:
                cells.append(number("n.a."))
        row_numbers[metric] = append_row(summary, label, cells, kind)
        summary_values[metric] = [cell["value"] for cell in cells]

    def add_percentage(label, numerator, denominator=None):
        cells = []
        for i in range(len(periods)):
            _, url, _ = ref(numerator, i)
            col = column(i)
            value = f"{col}{row_numbers[numerator]}"
            if denominator:
                base = f"{col}{row_numbers[denominator]}"
                operation = f"{value}/{base}"
                comparator = summary_values[denominator][i]
            elif i and int(periods[i][:4]) - int(periods[i - 1][:4]) == 1:
                operation = f"{value}/{column(i - 1)}{row_numbers[numerator]}-1"
                comparator = summary_values[numerator][i - 1]
            elif not i and numerator in prior_rows:
                operation = f"{value}/'Income statement'!C{prior_rows[numerator]}-1"
                comparator = data["prior"][numerator]["value"]
            else:
                cells.append(number("n.a.", style="rate"))
                continue
            cached = ratio(summary_values[numerator][i], comparator, growth=denominator is None)
            cells.append(formula(f'IFERROR({operation},"n.a.")', url, "rate", cached))
        append_row(summary, label, cells, "support")

    add_direct("Revenue", "revenue")
    add_percentage("Revenue growth", "revenue")
    add_direct("Gross profit", "gross")
    add_percentage("Gross margin", "gross", "revenue")
    add_direct("Operating income", "operating")
    add_percentage("Operating margin", "operating", "revenue")
    add_direct("Net income", "netIncome")
    add_percentage("Net margin", "netIncome", "revenue")
    add_percentage("Net income growth", "netIncome")

    append_row(summary, "Cash flow and debt", kind="section")
    add_direct("Cash from operations", "cashFlow")
    add_direct("Capital expenditure", "capex", kind="normal", positive=True)
    free_cash, debt, net_debt = [], [], []
    for i in range(len(periods)):
        letter = column(i)
        _, cashflow_url, _ = ref("cashFlow", i)
        free_cash.append(formula(
            f'IFERROR({letter}{row_numbers["cashFlow"]}-{letter}{row_numbers["capex"]},"n.a.")',
            cashflow_url, value=difference(summary_values["cashFlow"][i], summary_values["capex"][i]),
        ))
        term_total = ref("totalTermDebt", i)
        term_parts = [term_total] if term_total[0] else [ref("currentDebt", i), ref("longDebt", i)]
        components = [component for component in [ref("shortDebt", i), *term_parts] if component[0]]
        if components:
            debt.append(formula("+".join(addr for addr, _, _ in components), components[0][1],
                                value=sum(amount for _, _, amount in components)))
        else:
            debt.append(number("n.a."))
        net_debt.append(ref("cash", i))
    append_row(summary, "Free cash flow", free_cash, "total")
    debt_row = append_row(summary, "Reported borrowings", debt, "total")
    append_row(summary, "Borrowings less cash and equivalents", [
        formula(f'IFERROR({column(i)}{debt_row}-{cash},"n.a.")', url,
                value=difference(debt[i]["value"], amount)) if cash else number("n.a.")
        for i, (cash, url, amount) in enumerate(net_debt)
    ])
    append_row(summary, "Borrowings include disclosed short-term and long-term debt. Lease liabilities are excluded.", kind="note")
    append_row(summary, "Growth uses the prior fiscal year. Its source is linked from the comparison column or statement.", kind="note")
    return [summary, *sheets]


FORMATS = {
    "amount": '#,##0.##;(#,##0.##);"-"',
    "decimal": '0.00;(0.00);"-"',
    "rate": "0.0%;(0.0%);0.0%",
}


def save_workbook(plan, path):
    import xlsxwriter

    path = Path(path)
    with NamedTemporaryFile(dir=path.parent, suffix=".xlsx", delete=False) as handle:
        temporary = Path(handle.name)
    try:
        with xlsxwriter.Workbook(temporary, {"strings_to_formulas": False, "strings_to_urls": False}) as workbook:
            workbook.set_calc_mode("auto")
            basic = {"font_name": "Helvetica Neue", "font_size": 10, "valign": "vcenter"}
            title = workbook.add_format({**basic, "font_size": 14, "bold": True, "bottom": 1, "bottom_color": "#A5C4D4"})
            header = workbook.add_format({**basic, "num_format": '"FY "yyyy', "align": "center", "bg_color": "#F2F2F2", "bold": True})
            section = workbook.add_format({**basic, "bold": True, "bg_color": "#EDF3F6", "font_color": "#233B50"})
            notes = workbook.add_format({**basic, "italic": True, "font_color": "#536575"})
            labels = {
                "normal": workbook.add_format(basic),
                "support": workbook.add_format({**basic, "indent": 2, "italic": True}),
                "total": workbook.add_format({**basic, "bold": True}),
            }
            formats = {}
            for kind, num_format in FORMATS.items():
                for linked in (True, False):
                    formats[kind, linked] = workbook.add_format({
                        **basic, "num_format": num_format, "align": "right",
                        "font_color": "#176650" if linked else "#1B2936", "underline": int(linked),
                    })

            for view in plan:
                ws = workbook.add_worksheet(view["name"])
                ws.hide_gridlines(2)
                ws.set_column("A:A", 2)
                ws.set_column("B:B", 53)
                end = 1 + len(view["periods"])
                ws.set_column(2, end, 16)
                ws.write_string(1, 1, view["title"], title)
                for col in range(2, end + 1):
                    ws.write_blank(1, col, None, title)
                ws.write_string(2, 1, view["name"], labels["normal"])
                ws.write_string(4, 1, view["note"], notes)
                ws.write_string(5, 1, "Line item", header)
                for idx, period in enumerate(view["periods"], 2):
                    ws.write_datetime(5, idx, date.fromisoformat(period), header)
                if view["name"] != "Summary":
                    ws.freeze_panes(6, 2)
                for idx, row in enumerate(view["rows"], 6):
                    ws.set_row(idx, 14)
                    if row["kind"] in {"section", "note"}:
                        fmt = section if row["kind"] == "section" else notes
                        ws.write_string(idx, 1, row["label"], fmt)
                        if row["kind"] == "section":
                            for col in range(2, end + 1):
                                ws.write_blank(idx, col, None, fmt)
                        continue
                    ws.write_string(idx, 1, row["label"], labels[row["kind"]])
                    for col, data in enumerate(row["cells"], 2):
                        url = data.get("url")
                        fmt = formats[data["style"], bool(url)]
                        if url:
                            ws.write_url(idx, col, url, fmt)
                        if "formula" in data:
                            ws.write_formula(idx, col, data["formula"], fmt, data["value"])
                        else:
                            ws.write(idx, col, data.get("value"), fmt)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)
