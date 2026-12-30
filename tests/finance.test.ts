import test from "node:test";
import assert from "node:assert/strict";
import { summarizePortfolio, type Transaction } from "../src/lib/portfolio.ts";
import { latestGoals, monthTotal, splitInstallments } from "../src/lib/budget.ts";
import { addMonths, parseLocalDate, toDateKey } from "../src/lib/dates.ts";

const tx = (over: Partial<Transaction>): Transaction => ({
  id: "x", code: "ABCD3", name: "Teste", qty: 1, price: 1, date: "2026-01-01",
  type: "compra", category: "Ações", sector: "", ...over
});
const buy = tx({ qty: 100, price: 20 });
const sell = tx({ type: "venda", qty: 50, price: 25, date: "2026-06-01" });

test("venda baixa o custo e mantém o preço médio", () => {
  const s = summarizePortfolio([sell, buy], { ABCD3: 27.5 }, null);
  assert.equal(s.positions[0].avgPrice, 20);
  assert.equal(s.cost, 1000);
  assert.equal(s.realized, 250);
  assert.equal(s.unrealizedPercent, 37.5);
});

test("recompra depois de zerar começa com custo novo", () => {
  const s = summarizePortfolio([buy, tx({ type: "venda", qty: 100, price: 30, date: "2026-02-01" }), tx({ qty: 10, price: 40, date: "2026-03-01" })], {}, null);
  assert.equal(s.positions[0].avgPrice, 40);
  assert.equal(s.realized, 1000);
});

test("posição sem cotação fica ao custo e fora da rentabilidade", () => {
  const s = summarizePortfolio([buy, tx({ code: "WXYZ3", qty: 10, price: 10 })], { ABCD3: 22 }, null);
  assert.equal(s.value, 2300);
  assert.equal(s.quotedCount, 1);
  assert.equal(s.unrealizedPercent, 10);
  assert.equal(summarizePortfolio([buy], {}, null).unrealizedPercent, null);
});

test("ativo em dólar é convertido, ou sai do total sem câmbio", () => {
  const ivv = tx({ code: "IVV", price: 500, category: "ETFs" });
  assert.equal(summarizePortfolio([ivv], {}, 5).value, 2500);
  const semCambio = summarizePortfolio([ivv], {}, null);
  assert.equal(semCambio.value, 0);
  assert.deepEqual(semCambio.missingFx, ["IVV"]);
});

test("proventos recebidos contam, a receber não, e venda excessiva é sinalizada", () => {
  const s = summarizePortfolio([
    buy, tx({ type: "dividendo", price: 12, status: "Recebido" }), tx({ type: "dividendo", price: 99, status: "A Receber" }),
    tx({ type: "venda", qty: 101, price: 20, date: "2026-02-01" })
  ], {}, null);
  assert.equal(s.dividends, 12);
  assert.deepEqual(s.oversold, ["ABCD3"]);
  assert.equal(s.positions.length, 0);
});

test("dia 1º pertence ao próprio mês", () => {
  assert.equal(toDateKey(parseLocalDate("2026-12-01")), "2026-12-01");
  assert.equal(monthTotal([{ date: "2026-12-01", value: 10 }, { date: "2026-11-30", value: 5 }], "2026-12"), 10);
});

test("parcelas somam o total e respeitam fim de mês", () => {
  assert.deepEqual(splitInstallments(100, 3), [33.33, 33.33, 33.34]);
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-11-30", 3), "2027-02-28");
});

test("vale o limite mais recente de cada categoria", () => {
  const g = (id: string, amount: number, updatedAt: string) => ({ id, userId: "u", category: "GERAL" as const, amount, updatedAt });
  assert.equal(latestGoals([g("a", 1500, "2026-01-01"), g("b", 3000, "2026-12-01"), g("c", 2000, "2026-06-01")])[0].id, "b");
});
