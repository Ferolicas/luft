"use client";

import { EntryForm } from "@/components/luft/money-form";
export default function NewExpensePage() {
  return <EntryForm direction="EXPENSE" title="Nuevo gasto" back="/app/gastos" />;
}
