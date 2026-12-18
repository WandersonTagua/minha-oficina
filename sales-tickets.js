// finishedOn já é a data local da venda. UTC serve apenas para avançar no calendário.
function salesWeekStart(day) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}

function groupSalesTickets(services, unit) {
  const groups = new Map();
  let serviceCount = 0;
  let totalCents = 0;
  let maxCents = 0;
  // O relatório vem da ordem mais recente para a mais antiga.
  for (const service of services) {
    const { finishedOn, chargedAmountCents: amount } = service;
    if (!Number.isInteger(amount) || amount === 0) continue;
    totalCents += amount;
    serviceCount++;
    if (unit === "service") continue;
    let key = finishedOn;
    if (unit === "week") key = salesWeekStart(finishedOn);
    if (unit === "month") key = finishedOn.slice(0, 7);
    if (!groups.has(key)) {
      groups.set(key, { day: unit === "week" ? key : finishedOn, cents: 0, count: 0 });
    }
    const group = groups.get(key);
    group.cents += amount;
    group.count++;
    maxCents = Math.max(maxCents, group.cents);
  }
  const divisor = unit === "service" ? serviceCount : groups.size;
  return {
    rows: Array.from(groups.values()),
    divisor,
    averageCents: divisor ? Math.round(totalCents / divisor) : null,
    maxCents,
  };
}

if (typeof module !== "undefined") module.exports = { groupSalesTickets };
