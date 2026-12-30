import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { chatContext, insightsPayload, tasksPayload } from "../src/lib/aiPayload.ts";

// Dados fictícios. "SEGREDO" marca tudo que não pode chegar à IA.
const profile = { name: "SEGREDO", email: "SEGREDO", plannerPhone: "SEGREDO", salary: "SEGREDO", age: "SEGREDO", profession: "SEGREDO" };
const input = {
  profile, userName: "SEGREDO",
  expenses: [{ id: "SEGREDO", userId: "SEGREDO", bank: "SEGREDO", createdAt: "SEGREDO", category: "Lazer", name: "Cinema", value: 40, date: "2026-01-10" }],
  goals: [{ id: "SEGREDO", userId: "SEGREDO", category: "GERAL", amount: 1000 }],
  tasks: [{ id: "t1", userId: "SEGREDO", listId: "l1", title: "Pagar luz", completed: false, amount: { oculto: "SEGREDO" } }, { id: "t2", title: "Feita", completed: true }],
  pendingTasks: [{ id: "t1", userId: "SEGREDO", title: "Pagar luz", completed: false }],
  taskLists: [{ id: "l1", userId: "SEGREDO", name: "Casa" }],
  investments: [{ id: "SEGREDO", code: "ABCD3", name: "SEGREDO", type: "compra", qty: 1, price: 10, date: "2026-01-02" }]
};

for (const [name, build] of Object.entries({ chatContext, tasksPayload, insightsPayload })) {
  test(`${name} não envia perfil nem identificadores`, () => {
    assert.ok(!JSON.stringify(build(input)).includes("SEGREDO"));
  });
  test(`${name} aceita entrada vazia ou inválida`, () => {
    assert.doesNotThrow(() => build(undefined));
    assert.doesNotThrow(() => build({ expenses: "x", tasks: [null] }));
  });
}

test("mantém o que a IA precisa para responder", () => {
  assert.deepEqual(chatContext(input).expenses, [{ category: "Lazer", name: "Cinema", value: 40, date: "2026-01-10" }]);
  assert.equal(tasksPayload(input).tasks.length, 1);
  assert.equal(tasksPayload(input).tasks[0].id, "t1");
});

test("não há ranking nem selo de compra no código", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter(f => /\.(tsx?|txt)$/.test(f)).map(f => `src/${f}`);
  for (const file of ["server.ts", ...files]) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /buyDecision|CNPI|"COMPRAR"|\/api\/b3/, file);
  }
});
