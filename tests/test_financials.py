import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import pandas as pd
from openpyxl import load_workbook

from workbench.financials import annual_columns, read_statement
from workbench.financial_workbook import find_row, make_plan, save_workbook

PERIOD = "2024-06-30"
URL = "https://www.sec.gov/Archives/edgar/data/789019/000095017024087843/msft-20240630.htm"


def fact(name, concept, value, dimension=""):
    return {
        "label": name,
        "concept": f"us-gaap_{concept}",
        "unit": "usd",
        "dimension": dimension,
        f"{PERIOD} (FY)": value * 1_000_000,
    }


class FinancialTests(unittest.TestCase):
    def test_preserves_dated_units_and_uses_consolidated_revenue(self):
        df = pd.DataFrame([
            fact("Product", "RevenueFromContractWithCustomerExcludingAssessedTax", 64773, "Product"),
            fact("Total revenue", "RevenueFromContractWithCustomerExcludingAssessedTax", 245122),
        ])
        df[PERIOD] = [0, 0]
        self.assertEqual(annual_columns(df)[PERIOD], f"{PERIOD} (FY)")
        entries = [row for _, row in read_statement(df, PERIOD, URL)]
        revenue = find_row(entries, "revenue", PERIOD)
        self.assertEqual(revenue["values"][PERIOD]["value"], 245122)
        self.assertEqual(revenue["values"][PERIOD]["url"], URL)

    def test_export_retains_original_numeric_inputs_and_filing_links(self):
        statements = [
            ("Income statement", [fact("Total revenue", "Revenues", 245122), fact("Net income", "NetIncomeLoss", 88136)]),
            ("Balance sheet", [fact("Long-term debt", "LongTermDebtNoncurrent", 42688)]),
            ("Cash flow", [fact("Cash from operations", "NetCashProvidedByUsedInOperatingActivities", 118548)]),
        ]
        data = {
            "ticker": "MSFT", "company": "Microsoft Corporation", "periods": [PERIOD],
            "tables": [
                {"name": name, "rows": [row for _, row in read_statement(pd.DataFrame(rows), PERIOD, URL)]}
                for name, rows in statements
            ],
        }
        with TemporaryDirectory() as folder:
            workbook = Path(folder) / "msft.xlsx"
            save_workbook(make_plan(data), workbook)
            loaded = load_workbook(workbook)
            self.assertEqual(loaded["Income statement"]["C7"].value, 245122)
            self.assertEqual(loaded["Income statement"]["C7"].hyperlink.target, URL)
            self.assertEqual(loaded["Summary"]["C8"].value, "='Income statement'!C7")
            self.assertEqual(loaded["Summary"]["C8"].hyperlink.target, URL)
            self.assertEqual(loaded["Summary"]["C21"].value, "='Balance sheet'!C7")


if __name__ == "__main__":
    unittest.main()
