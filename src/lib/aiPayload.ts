// Lista do que pode ser enviado à IA. Tudo que não está aqui fica de fora:
// nome, e-mail, telefone, idade, renda, profissão, banco e identificadores da conta.
// O navegador usa para enviar menos; o servidor aplica de novo antes de chamar o Gemini.

type Row = Record<string, unknown>;

const EXPENSE = ["category", "name", "value", "date"];
const GOAL = ["category", "amount"];
const TASK = ["id", "listId", "title", "dueDate", "priority", "amount", "isPayment", "completed"];
const TASK_LIST = ["id", "name"];
const INVESTMENT = ["code", "type", "qty", "price", "date", "category", "dividendType", "status"];

const isPlain = (value: unknown) =>
  value === null || ["string", "number", "boolean"].includes(typeof value);

const pick = (rows: unknown, fields: string[]): Row[] =>
  Array.isArray(rows)
    ? rows
        .filter((row): row is Row => !!row && typeof row === "object")
        .map(row => Object.fromEntries(fields.filter(f => isPlain(row[f])).map(f => [f, row[f]])))
    : [];

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

export function chatContext(input: any) {
  return {
    expenses: pick(input?.expenses, EXPENSE).slice(-35),
    totalSpentMonth: num(input?.totalSpentMonth),
    generalGoal: num(input?.generalGoal),
    pendingTasks: pick(input?.pendingTasks, TASK).filter(t => !t.completed),
    goals: pick(input?.goals, GOAL),
    investments: pick(input?.investments, INVESTMENT)
  };
}

export function tasksPayload(input: any) {
  return {
    tasks: pick(input?.tasks, TASK).filter(t => !t.completed),
    taskLists: pick(input?.taskLists, TASK_LIST),
    expenses: pick(input?.expenses, EXPENSE).slice(0, 30)
  };
}

export function insightsPayload(input: any) {
  return {
    expenses: pick(input?.expenses, EXPENSE).slice(0, 50),
    goals: pick(input?.goals, GOAL),
    tasks: pick(input?.tasks, TASK).slice(0, 50),
    taskLists: pick(input?.taskLists, TASK_LIST)
  };
}
