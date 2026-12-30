// Datas do app são strings "YYYY-MM-DD" sem fuso. new Date("YYYY-MM-DD") lê a
// string como UTC e, no Brasil, devolve o dia anterior. Use estes helpers.

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const todayKey = () => toDateKey(new Date());
export const currentMonthKey = () => todayKey().slice(0, 7);

export function parseLocalDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? new Date(+match[1], +match[2] - 1, +match[3]) : new Date(value);
}

// 31/01 + 1 mês vira o último dia de fevereiro, não 03/03.
export function addMonths(dateKey: string, months: number): string {
  const base = parseLocalDate(dateKey);
  const lastDay = new Date(base.getFullYear(), base.getMonth() + months + 1, 0).getDate();
  return toDateKey(new Date(base.getFullYear(), base.getMonth() + months, Math.min(base.getDate(), lastDay)));
}
