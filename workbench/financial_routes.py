"""Server-side statement loading for the financial analysis screen."""

import json
import logging
import os
import time
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi import APIRouter, HTTPException, Query, Response

from workbench.financial_workbook import make_plan, save_workbook
from workbench.financials import TICKER, fetch_statements

router = APIRouter(prefix="/api/financials")
logger = logging.getLogger(__name__)
SNAPSHOT = Path(__file__).resolve().parents[1] / "data" / "msft-statements.json"


@lru_cache(maxsize=1)
def msft_snapshot():
    source = json.loads(SNAPSHOT.read_text())
    filings = source.pop("filings")

    def expand(entry):
        return {"value": entry[0], "url": filings[entry[1]]}

    for table in source["tables"]:
        for row in table["rows"]:
            row["values"] = {p: expand(v) for p, v in zip(source["periods"], row["values"]) if v is not None}
    source["prior"] = {name: expand(value) for name, value in source["prior"].items()}
    return source


@lru_cache(maxsize=20)
def live_statements(ticker, identity, window):
    return fetch_statements(ticker, identity), datetime.now(UTC).isoformat(timespec="seconds")


def load(ticker, mode):
    ticker = ticker.strip().upper()
    if not TICKER.fullmatch(ticker):
        raise HTTPException(422, "Enter a US issuer ticker, such as MSFT or BRK-B.")
    if mode not in {"auto", "sec", "snapshot"}:
        raise HTTPException(422, "Invalid source mode.")
    identity = os.getenv("EDGAR_IDENTITY", "").strip()
    failure = "Live SEC requests need EdgarTools and a server-side EDGAR_IDENTITY."
    if mode != "snapshot" and identity:
        try:
            data, fetched = live_statements(ticker, identity, int(time.time()) // 3600)
            return data, "sec", fetched, ""
        except Exception as error:
            logger.warning("SEC statement request failed for %s (%s)", ticker, type(error).__name__)
            failure = "The SEC financial statement request failed. Check the ticker and the server's SEC access."
    if ticker == "MSFT" and mode != "sec":
        return msft_snapshot(), "snapshot", None, failure if mode == "auto" else ""
    if mode == "snapshot":
        raise HTTPException(404, "The saved SEC statement snapshot is available for MSFT.")
    raise HTTPException(502 if identity else 503, failure)


@router.get("")
def financials(ticker: str = Query("MSFT", max_length=24), mode: str = Query("auto", max_length=12)):
    data, source, fetched, message = load(ticker, mode)
    return {
        "ticker": data["ticker"],
        "company": data["company"],
        "source": "SEC EDGAR",
        "mode": source,
        "observed": data["periods"][-1],
        "fetchedAt": fetched,
        "message": message,
        "tabs": make_plan(data),
    }


@router.get("/download")
def download(ticker: str = Query("MSFT", max_length=24), mode: str = Query("auto", max_length=12)):
    data, _, _, _ = load(ticker, mode)
    with TemporaryDirectory() as directory:
        path = Path(directory) / "statements.xlsx"
        save_workbook(make_plan(data), path)
        body = path.read_bytes()
    filename = f"{data['ticker']}-financials.xlsx"
    return Response(
        body,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
