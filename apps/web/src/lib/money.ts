export const INCOME_CATEGORIES = ["Mesada", "Salario", "Trabajo extra", "Ventas", "Beca", "Regalo", "Reembolso", "Otros"] as const;
export const EXPENSE_CATEGORIES = ["Comida", "Transporte", "Salidas", "Compras", "Estudio", "Servicios", "Celular", "Otros"] as const;

export interface MoneyPlan { monthlyIncomeCOP: number; incomeCategory: string; cashOnHandCOP: number; updatedAt: string }
export interface MoneyEntry { id: string; direction: "INCOME" | "EXPENSE"; category: string; label: string; amountCOP: number; occurredOn: string; createdAt: string; ant?: boolean; recurring?: boolean }
export interface MoneyMonth { month: string; incomeCOP: number; expenseCOP: number; todayExpenseCOP: number; todayCount: number; byCategory: Array<{ category: string; amountCOP: number }> }
export interface MoneyView { plan: MoneyPlan | null; entries: MoneyEntry[]; summary: MoneyMonth }

export const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/** Lo que queda después de gastos del mes y de la cuota vigente, si hay una. */
export const leftAfter = (summary: MoneyMonth, installmentCOP: number) => summary.incomeCOP - summary.expenseCOP - Math.max(0, installmentCOP);
