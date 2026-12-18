const test = require("node:test");
const assert = require("node:assert/strict");
const { groupSalesTickets } = require("../sales-tickets");

const sales = [
  { id: "a", finishedOn: "2026-01-05", chargedAmountCents: 10000, title: "Revisão" },
  { id: "b", finishedOn: "2026-01-05", chargedAmountCents: 5000, title: "Revisão" },
  { id: "c", finishedOn: "2026-01-04", chargedAmountCents: null },
  { id: "d", finishedOn: "2026-01-03", chargedAmountCents: 0 },
  { id: "e", finishedOn: "2025-12-31", chargedAmountCents: 4001 },
];

test("ticket diário soma o mesmo dia, ignora dias sem valor e inclui zero informado", () => {
  const { rows, averageCents, maxCents } = groupSalesTickets(sales, "day");
  assert.deepEqual(rows.map(row => [row.day, row.count, row.cents]), [
    ["2026-01-05", 2, 15000], ["2026-01-03", 1, 0], ["2025-12-31", 1, 4001],
  ]);
  assert.equal(averageCents, 6334);
  assert.equal(maxCents, 15000);
});

test("por serviço considera cada ordem com valor, mesmo que tenha o mesmo título", () => {
  const { rows, averageCents } = groupSalesTickets(sales, "service");
  assert.deepEqual(rows.map(row => row.cents), [10000, 5000, 0, 4001]);
  assert.equal(averageCents, 4750);
});

test("semana começa na segunda e atravessa a virada do ano, mês respeita o calendário", () => {
  const sunday = { id: "f", finishedOn: "2026-01-04", chargedAmountCents: 100 };
  const report = [sales[0], sunday, sales[4]];
  const weekly = groupSalesTickets(report, "week");
  assert.deepEqual(weekly.rows.map(row => [row.day, row.cents]), [["2026-01-05", 10000], ["2025-12-29", 4101]]);
  const monthly = groupSalesTickets(report, "month");
  assert.deepEqual(monthly.rows.map(row => row.cents), [10100, 4001]);
  assert.equal(monthly.averageCents, 7051);
  assert.equal(weekly.averageCents, 7051);
});

test("período vazio ou sem valores não apresenta média fictícia", () => {
  for (const unit of ["day", "service", "week", "month"]) {
    for (const input of [[], [sales[2]]]) {
      assert.deepEqual(groupSalesTickets(input, unit), { rows: [], averageCents: null, maxCents: 0 });
    }
  }
});
