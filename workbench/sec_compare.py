"""Request the latest two annual reports through SEC EDGAR MCP and diff Item 1A."""

import argparse
import asyncio
import difflib
import json
import os
import re

START = re.compile(r"\bitem\s+1a[.\s*–—]+risk\s+factors\b", re.I)
END = re.compile(r"\bitem\s+1b[.\s*–—]+unresolved\s+staff\s+comments\b", re.I)


def risk_factors(filing):
    for match in START.finditer(filing):
        finish = END.search(filing, match.end())
        if finish and finish.start() - match.end() >= 500:
            return filing[match.end():finish.start()].strip()
    return None


async def call(session, tool, arguments):
    result = await session.call_tool(tool, arguments)
    if result.isError:
        raise RuntimeError(f"{tool} returned an MCP error.")
    response = result.structuredContent
    if response is None:
        response = json.loads(result.content[0].text)
    response = response.get("result", response)
    if not response.get("success"):
        raise RuntimeError(f"{tool} could not retrieve SEC data: {response.get('error', 'unknown error')}")
    return response


async def fetch_risks(session, ticker, accession):
    filing = ""
    offset = 0
    while offset is not None:
        page = await call(session, "get_filing_content", {
            "identifier": ticker, "accession_number": accession, "offset": offset, "max_chars": 50_000,
        })
        filing += page["content"]
        if extracted := risk_factors(filing):
            return page["url"], extracted
        next_offset = page["next_offset"]
        if next_offset is not None and next_offset <= offset:
            raise RuntimeError("The MCP paging offset did not advance.")
        offset = next_offset
    raise RuntimeError(f"Item 1A and its closing heading were not found in {accession}.")


async def compare(session, ticker):
    response = await call(session, "get_recent_filings", {
        "identifier": ticker, "form_type": "10-K", "days": 1100, "limit": 6,
    })
    annual = sorted(
        (report for report in response["filings"] if report["form_type"] == "10-K"),
        key=lambda report: report["filing_date"], reverse=True,
    )
    if len(annual) < 2:
        raise RuntimeError(f"The server returned fewer than two original 10-K filings for {ticker}.")
    latest, prior = annual[:2]
    old_url, old = await fetch_risks(session, ticker, prior["accession_number"])
    new_url, new = await fetch_risks(session, ticker, latest["accession_number"])
    return "\n".join(difflib.unified_diff(
        old.splitlines(), new.splitlines(), fromfile=old_url, tofile=new_url, lineterm="",
    ))


async def run(ticker, identity):
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client

    server = StdioServerParameters(
        command="uvx",
        args=["--from", "sec-edgar-mcp==1.1.0", "sec-edgar-mcp"],
        env={"SEC_EDGAR_USER_AGENT": identity},
    )
    async with asyncio.timeout(180):
        async with stdio_client(server) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()
                print(await compare(session, ticker))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ticker", nargs="?", default="TSLA")
    args = parser.parse_args()
    identity = os.environ.get("SEC_EDGAR_USER_AGENT", "").strip()
    if not identity or "@" not in identity:
        parser.error("Set SEC_EDGAR_USER_AGENT to your name and email before calling the SEC.")
    try:
        asyncio.run(run(args.ticker.strip().upper(), identity))
    except Exception as exc:
        parser.exit(1, f"SEC MCP comparison failed: {exc}\n")


if __name__ == "__main__":
    main()
