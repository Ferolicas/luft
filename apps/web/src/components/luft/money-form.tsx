"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, todayISO } from "@/lib/money";
import { api, errorMessage } from "@/lib/api";
import { Alert, Button, Card, Checkbox, Field, Header, MoneyInput, Screen } from "./ui";

export function CategoryGrid({ options, value, onChange, label }: { options: readonly string[]; value: string; onChange: (next: string) => void; label: string }) {
  return (
    <div className="l-cat-grid" role="group" aria-label={label}>
      {options.map((item) => (
        <button type="button" key={item} aria-pressed={value === item} onClick={() => onChange(item)}>{item}</button>
      ))}
    </div>
  );
}

export function EntryForm({ direction, title, back }: { direction: "INCOME" | "EXPENSE"; title: string; back: string }) {
  const router = useRouter();
  const options = direction === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const [category, setCategory] = useState<string>(options[0]);
  const [custom, setCustom] = useState("");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [when, setWhen] = useState(todayISO());
  const [ant, setAnt] = useState(false);
  const [recurring, setRecurring] = useState(false);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const source = category === "Otra" ? custom.trim() : category;

  async function save() {
    if (!amount || !label.trim() || source.length < 2) return setFailure(direction === "INCOME" ? "Escribe de dónde viene y el monto." : "Escribe en qué se fue y el monto.");
    setBusy(true); setFailure("");
    try {
      await api("/luft/money/entries", { method: "POST", body: JSON.stringify({ direction, category: source, label: label.trim(), amountCOP: amount, occurredOn: when, ant: direction === "EXPENSE" && ant, recurring: direction === "INCOME" && recurring }) });
      router.push(back);
    } catch (cause) { setFailure(errorMessage(cause)); setBusy(false); }
  }

  return (
    <Screen>
      <Header back={back} title={title} subtitle={direction === "INCOME" ? "Así sabemos cuánta plata te queda en el mes" : "Clasifícalo para saber en qué se va tu plata"} />
      <div className="l-body">
        <Card>
          <MoneyInput label={direction === "INCOME" ? "¿Cuánto te entró?" : "¿Cuánto gastaste?"} value={amount} onChange={setAmount} />
          <div className="l-stack" style={{ gap: 8 }}>
            <div className="l-row between">
              <span className="l-small" style={{ fontWeight: 500, color: "var(--l-n-900)" }}>{direction === "INCOME" ? "¿De dónde viene?" : "¿En qué categoría?"}</span>
              <button type="button" className="l-link-button" onClick={() => setCategory("Otra")}>+ Nueva</button>
            </div>
            <CategoryGrid options={options} value={category} onChange={setCategory} label={direction === "INCOME" ? "Fuente del ingreso" : "Categoría del gasto"} />
          </div>
          {category === "Otra" && <Field label="Nueva categoría"><input value={custom} onChange={(event) => setCustom(event.target.value)} maxLength={40} placeholder="Escribe la categoría" /></Field>}
          <Field label={direction === "INCOME" ? "Concepto" : "¿Qué fue?"}><input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={80} placeholder={direction === "INCOME" ? "Ej.: Trabajo de fin de semana" : "Ej.: Almuerzo, bus, café…"} required /></Field>
          <Field label="Fecha"><input type="date" value={when} max={todayISO()} onChange={(event) => setWhen(event.target.value)} required /></Field>
          {direction === "EXPENSE" ? <Checkbox checked={ant} onChange={setAnt}>¿Es un gasto hormiga? Café, snacks o domicilios.</Checkbox> : <Checkbox checked={recurring} onChange={setRecurring}>¿Te entra cada mes? Lo marcamos para reconocerlo. El total del mes suma lo que registres.</Checkbox>}
        </Card>
        {failure && <Alert>{failure}</Alert>}
      </div>
      <div className="l-footer">
        <Button onClick={save} disabled={busy}>{busy ? "Guardando…" : "Guardar"}</Button>
      </div>
    </Screen>
  );
}
