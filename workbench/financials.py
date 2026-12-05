"""Export five annual SEC statements and ratios to one Excel workbook."""

import argparse
import math
import os
import re
from collections import Counter
from numbers import Real
from pathlib import Path

from workbench.financial_workbook import find_row, make_plan, save_workbook

STATEMENTS = (
    ("Income statement", "income_statement"),
    ("Balance sheet", "balance_sheet"),
    ("Cash flow", "cash_flow_statement"),
)
DATE_COLUMN = re.compile(r"^\d{4}-\d{2}-\d{2}")
TICKER = re.compile(r"[A-Z0-9][A-Z0-9.-]{0,11}")
IDENTITY = re.compile(r"\S.+\s+[^\s@]+@[^\s@]+\.[^\s@]+")


def statement_frame(filing_xbrl, method):
    statement = getattr(filing_xbrl.statements, method)(view="standard")
    if statement is None:
        raise ValueError(f"The filing has no {method.replace('_', ' ')}.")
    return statement.to_dataframe(
        standard=False, view="standard", include_unit=True, presentation=True,
    )


def annual_columns(frame):
    columns = {}
    for column in frame.columns:
        label = str(column)
        if match := DATE_COLUMN.match(label):
            day = match.group()
            if day not in columns or "(FY)" in label:
                columns[day] = column
    return columns


def native_text(value):
    return value.strip() if isinstance(value, str) else ""


def read_statement(frame, period, filing_url):
    annual = annual_columns(frame)
    if period not in annual:
        raise ValueError(f"The filing statement has no values for {period}.")
    column = annual[period]
    counts = Counter()
    for _, row in frame.iterrows():
        amount = row[column]
        if not isinstance(amount, Real) or not math.isfinite(amount):
            continue
        label = native_text(row.get("label"))
        concept = native_text(row.get("concept")).replace(":", "_").split("_", 1)[-1]
        dimension = native_text(row.get("dimension")) or native_text(row.get("dimension_label"))
        unit = native_text(row.get("unit")).lower().split(":")[-1]
        if not label:
            continue
        row_key = (concept or label, dimension, unit)
        counts[row_key] += 1
        key = (*row_key, counts[row_key])
        if unit in {"usd", "shares"}:
            amount = float(amount) / 1_000_000
        display_unit = {"usd": "USD millions", "shares": "Millions of shares", "usdpershare": "USD / share"}.get(unit, unit)
        yield key, {
            "label": label,
            "concept": concept,
            "dimension": dimension,
            "unit": display_unit,
            "values": {period: {"value": float(amount), "url": filing_url}},
        }


def fetch_statements(symbol, identity):
    if not IDENTITY.fullmatch(identity):
        raise ValueError("Set EDGAR_IDENTITY to your full name followed by your email address.")
    try:
        from edgar import Company, set_identity
    except ImportError as exc:
        raise ValueError("Install requirements-financials.txt first.") from exc

    set_identity(identity)
    company = Company(symbol)
    reports = company.get_filings(form="10-K", amendments=False)
    grids = {name: {} for name, _ in STATEMENTS}
    periods = []
    prior = {}
    for filing in reports.head(8):
        content = filing.xbrl()
        if content is None:
            continue
        income = statement_frame(content, "income_statement")
        endpoints = sorted(annual_columns(income), reverse=True)
        if not endpoints or endpoints[0] in periods:
            continue
        period = endpoints[0]
        periods.append(period)
        for name, method in STATEMENTS:
            frame = income if method == "income_statement" else statement_frame(content, method)
            for key, new in read_statement(frame, period, filing.homepage_url):
                if key in grids[name]:
                    grids[name][key]["values"].update(new["values"])
                else:
                    grids[name][key] = new
        if len(periods) == 5:
            if len(endpoints) > 1 and int(period[:4]) - int(endpoints[1][:4]) == 1:
                previous_period = endpoints[1]
                earlier = [row for _, row in read_statement(income, previous_period, filing.homepage_url)]
                for key in ("revenue", "netIncome"):
                    if row := find_row(earlier, key, previous_period):
                        prior[key] = row["values"][previous_period]
            break

    if not periods:
        raise ValueError(f"No annual 10-K statements were found for {symbol}.")
    return {
        "ticker": symbol,
        "company": company.name or symbol,
        "periods": sorted(periods),
        "tables": [{"name": name, "rows": list(grid.values())} for name, grid in grids.items()],
        "prior": prior,
        "sourceNote": "SEC EDGAR annual 10-Ks. Amounts in USD millions unless shown otherwise.",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ticker", nargs="?", help="US issuer ticker, for example MSFT")
    parser.add_argument("-o", "--output", type=Path, help="Destination .xlsx filename")
    args = parser.parse_args()
    symbol = (args.ticker or input("US ticker: ")).strip().upper()
    if not TICKER.fullmatch(symbol):
        parser.error("Enter a valid ticker such as MSFT or BRK-B.")
    destination = args.output or Path(f"{symbol}-financials.xlsx")
    if destination.suffix.lower() != ".xlsx":
        parser.error("The output filename must end in .xlsx.")
    try:
        data = fetch_statements(symbol, os.getenv("EDGAR_IDENTITY", "").strip())
        save_workbook(make_plan(data), destination)
    except Exception as exc:
        parser.exit(1, f"Export failed ({type(exc).__name__}). Check your ticker, SEC identity, and connection.\n{exc}\n")
    print(f"Wrote {destination} with {len(data['periods'])} annual reporting periods.")


if __name__ == "__main__":
    main()
