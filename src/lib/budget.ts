import type { Goal } from "../types";

// Cada alteração de limite já criou um documento novo, então vale o mais recente.
export function latestGoals(goals: Goal[]): Goal[] {
  const latest = new Map<string, Goal>();
  for (const goal of goals) {
    const current = latest.get(goal.category);
    if (!current || (goal.updatedAt || "") > (current.updatedAt || "")) latest.set(goal.category, goal);
  }
  return [...latest.values()];
}

export function monthTotal(expenses: { date: string; value: number }[], monthKey: string): number {
  return expenses.reduce((sum, e) => (e.date?.startsWith(monthKey) ? sum + e.value : sum), 0);
}

// Divide em centavos; a última parcela absorve a sobra para a soma bater.
export function splitInstallments(total: number, count: number): number[] {
  const cents = Math.round(total * 100);
  const each = Math.floor(cents / count);
  return Array.from({ length: count }, (_, i) => (i === count - 1 ? cents - each * (count - 1) : each) / 100);
}
