"use client";

import { EntryForm } from "@/components/luft/money-form";
export default function NewIncomePage() {
  return <EntryForm direction="INCOME" title="Nuevo ingreso" back="/app/ingresos" />;
}
