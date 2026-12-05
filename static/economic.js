"use strict";

(() => {
  const economics = "https://tradingeconomics.com";
  const numeric = title => ({ title, numeric: true });
  const release = (day, time, region, name, path, previous, forecast, actual, impact) =>
    [day, time, region, { text: name, href: economics + path }, previous, forecast, actual, impact];

  window.WorkbenchPanels.register({
    code: "ECO",
    label: "Economic calendar",
    description: "November 30–December 6, 2026 · U.S. and euro area · America/Chicago",
    context: { security: "U.S. / Euro area", source: "Trading Economics", observed: "2026-12-05", freshness: "Dated calendar" },
    actions: [{ text: "Open Trading Economics calendar ↗", href: economics + "/calendar" }],
    reports: [{
      title: "Selected releases",
      columns: ["Release day", "Time CT", "Region", "Release", numeric("Previous"), numeric("Consensus"), numeric("Actual"), "Why it matters"],
      rows: [
        release("Tue Dec. 1", "04:00", "Euro area", "Flash HICP (Nov, YoY)", "/euro-area/inflation-cpi", "4.0%", "3.9%", "3.7%", "An early inflation reading for ECB rate expectations."),
        release("Tue Dec. 1", "09:00", "U.S.", "ISM manufacturing (Nov)", "/united-states/business-confidence", "55.5", "55.0", "55.4", "New orders and pricing signal factory demand and cost pressure."),
        release("Tue Dec. 1", "09:00", "U.S.", "JOLTS openings (Oct)", "/united-states/job-offers", "7.525M", "7.46M", "7.739M", "Openings gauge employer demand and potential wage pressure."),
        release("Wed Dec. 2", "04:00", "Euro area", "Unemployment (Oct)", "/euro-area/unemployment-rate", "6.5%", "6.5%", "6.6%", "Labor-market slack affects household spending and wage growth."),
        release("Wed Dec. 2", "07:15", "U.S.", "ADP payrolls (Nov)", "/united-states/adp-employment-change", "+67K", "+80K", "+76K", "Private hiring offers an early read on labor demand."),
        release("Thu Dec. 3", "09:00", "U.S.", "ISM services (Nov)", "/united-states/non-manufacturing-pmi", "54.5", "54.5", "55.8", "Services drive most U.S. economic activity and can sustain inflation."),
        release("Fri Dec. 4", "04:00", "Euro area", "Retail sales (Oct, MoM)", "/euro-area/retail-sales", "−0.7%", "+0.4%", "+0.4%", "Retail demand shows how households are responding to prices and rates."),
        release("Fri Dec. 4", "07:30", "U.S.", "Nonfarm payrolls (Nov)", "/united-states/non-farm-payrolls", "+144K", "+90K", "−6K", "Hiring surprises can move Treasury yields and Fed expectations."),
        release("Fri Dec. 4", "07:30", "U.S.", "Unemployment (Nov)", "/united-states/unemployment-rate", "4.1%", "4.1%", "4.0%", "The Fed uses joblessness to gauge labor-market slack."),
      ],
      note: "Forecasts are Trading Economics consensus. Previous values are as reported alongside this release and can include revisions.",
    }],
  });
})();
