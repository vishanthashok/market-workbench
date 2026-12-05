import unittest
from datetime import datetime
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from app import app
from workbench.prices import get_sample, history


class PriceChartTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        history.cache_clear()

    def test_live_route_uses_daily_yahoo_history_and_sorts_sessions(self):
        provider = Mock()
        client = provider.Ticker.return_value
        client.history.return_value.iterrows.return_value = [
            (datetime(2026, 12, 4), {"Open": 99, "High": 104, "Low": 98, "Close": 103, "Volume": 12}),
            (datetime(2026, 12, 3), {"Open": 96, "High": 100, "Low": 95, "Close": 99, "Volume": 15}),
            (datetime(2026, 12, 2), {"Open": 95, "High": 96, "Low": 95, "Close": float("nan"), "Volume": 9}),
        ]
        client.get_history_metadata.return_value = {"currency": "USD"}
        with patch("workbench.prices.yahoo_provider", return_value=provider):
            response = self.client.get("/api/chart", params={"ticker": " aapl ", "comparison": "spy"})
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertFalse(payload["sample"])
        self.assertEqual([arguments.args[0] for arguments in provider.Ticker.call_args_list], ["AAPL", "SPY"])
        client.history.assert_called_with(period="10y", interval="1d", auto_adjust=False, timeout=8)
        self.assertEqual([day["time"] for day in payload["primary"]["candles"]], ["2026-12-03", "2026-12-04"])
        self.assertEqual(payload["primary"]["candles"][-1]["close"], 103)
        self.assertEqual(payload["primary"]["currency"], "USD")

    def test_provider_error_remains_an_error(self):
        provider = Mock()
        provider.Ticker.return_value.history.side_effect = ConnectionError
        with patch("workbench.prices.yahoo_provider", return_value=provider):
            response = self.client.get("/api/chart")
        self.assertEqual(response.status_code, 502)
        self.assertIn("AAPL", response.json()["detail"])

    def test_sample_has_ten_years_of_distinct_sessions_and_explicit_provenance(self):
        response = self.client.get("/api/chart/sample")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), get_sample())
        self.assertTrue(response.json()["sample"])
        self.assertEqual(response.json()["source"], "Synthetic sample data")
        primary = response.json()["primary"]["candles"]
        dates = [row["time"] for row in primary]
        self.assertEqual(dates, sorted(set(dates)))
        self.assertGreater(len(dates), 2500)
        self.assertEqual(self.client.get("/api/chart", params={"ticker": "aapl /"}).status_code, 422)

    def test_page_and_local_chart_library_are_served(self):
        self.assertIn("Market Workbench", self.client.get("/").text)
        self.assertEqual(self.client.get("/static/vendor/lightweight-charts.js").status_code, 200)
        self.assertIn("Market Workbench", self.client.get("/guide").text)


if __name__ == "__main__":
    unittest.main()
