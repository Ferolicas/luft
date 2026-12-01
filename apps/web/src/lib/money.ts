import type { IconName } from "@/components/luft/icon-data";

export const INCOME_CATEGORIES = ["Mesada", "Salario", "Trabajo extra", "Ventas", "Beca", "Regalo", "Reembolso", "Otros"] as const;
export const EXPENSE_CATEGORIES = ["Comida", "Transporte", "Salidas", "Compras", "Estudio", "Servicios", "Celular", "Otros"] as const;

export interface CategoryVisual {
  name: string;
  icon: IconName;
  bg: string;
  ink: string;
  bar: string;
}

const EXPENSE_META: Record<string, CategoryVisual> = {
  Comida: { name: "Comida", icon: "restaurant", bg: "#fff8e7", ink: "#96630b", bar: "#f4bd45" },
  Transporte: { name: "Transporte", icon: "directions_bus", bg: "#f1eeff", ink: "#7657f5", bar: "#7657f5" },
  Salidas: { name: "Salidas", icon: "movie", bg: "#fff0f0", ink: "#dc4141", bar: "#f56b6b" },
  Compras: { name: "Compras", icon: "shopping_bag", bg: "#edf5ff", ink: "#2457f5", bar: "#65a5ff" },
  Estudio: { name: "Estudio", icon: "school", bg: "#e9eeff", ink: "#1342d3", bar: "#1342d3" },
  Servicios: { name: "Servicios", icon: "receipt_long", bg: "#eafbf2", ink: "#087440", bar: "#35c77a" },
  Celular: { name: "Celular", icon: "smartphone", bg: "#f1f4f9", ink: "#4b5870", bar: "#69778d" },
  Otros: { name: "Otros", icon: "more_horiz", bg: "#f1f4f9", ink: "#69778d", bar: "#98a4b8" },
};

const INCOME_META: Record<string, CategoryVisual> = {
  Mesada: { name: "Mesada", icon: "group", bg: "#eafbf2", ink: "#087440", bar: "#087440" },
  Salario: { name: "Salario", icon: "work", bg: "#eafbf2", ink: "#087440", bar: "#159a57" },
  "Trabajo extra": { name: "Trabajo extra", icon: "payments", bg: "#eafbf2", ink: "#087440", bar: "#35c77a" },
  Trabajo: { name: "Trabajo", icon: "work", bg: "#eafbf2", ink: "#087440", bar: "#35c77a" },
  Ventas: { name: "Ventas", icon: "storefront", bg: "#eafbf2", ink: "#087440", bar: "#64d89b" },
  Beca: { name: "Beca", icon: "school", bg: "#eafbf2", ink: "#087440", bar: "#8be4b5" },
  Regalo: { name: "Regalo", icon: "favorite_fill", bg: "#eafbf2", ink: "#087440", bar: "#35c77a" },
  Reembolso: { name: "Reembolso", icon: "sync", bg: "#eafbf2", ink: "#087440", bar: "#8be4b5" },
  Otros: { name: "Otros", icon: "more_horiz", bg: "#eafbf2", ink: "#087440", bar: "#b0eed0" },
};

export function expenseMeta(category: string): CategoryVisual {
  return EXPENSE_META[category] ?? { name: category, icon: "more_horiz", bg: "#f1f4f9", ink: "#4b5870", bar: "#98a4b8" };
}

export function incomeMeta(category: string): CategoryVisual {
  return INCOME_META[category] ?? { name: category, icon: "payments", bg: "#eafbf2", ink: "#087440", bar: "#8be4b5" };
}

export interface MoneyPlan { monthlyIncomeCOP: number; incomeCategory: string; cashOnHandCOP: number; updatedAt: string }
export interface MoneyEntry { id: string; direction: "INCOME" | "EXPENSE"; category: string; label: string; amountCOP: number; occurredOn: string; createdAt: string; ant?: boolean; recurring?: boolean }
export interface MoneyMonth { month: string; incomeCOP: number; expenseCOP: number; todayExpenseCOP: number; todayCount: number; byCategory: Array<{ category: string; amountCOP: number }> }
export interface MoneyView { plan: MoneyPlan | null; entries: MoneyEntry[]; summary: MoneyMonth }

export const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export function monthLabelEs(monthYYYYMM?: string): string {
  if (!monthYYYYMM || !/^\d{4}-\d{2}$/.test(monthYYYYMM)) {
    return new Date().toLocaleDateString("es-CO", { month: "long", timeZone: "America/Bogota" });
  }
  const [y, m] = monthYYYYMM.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("es-CO", { month: "long", timeZone: "UTC" });
}

export function formatHourCO(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Hoy";
  return date.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" });
}

/** Lo que queda después de gastos del mes y de la cuota vigente, si hay una. */
export const leftAfter = (summary: MoneyMonth, installmentCOP: number) => summary.incomeCOP - summary.expenseCOP - Math.max(0, installmentCOP);
