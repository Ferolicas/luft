"use client";

import { useState } from "react";
import { CategoryGrid } from "@/components/luft/money-form";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Celebration, Checkbox, Field, Header, MoneyInput, Screen, Segmented } from "@/components/luft/ui";
import { api, errorMessage, money } from "@/lib/api";
import { nextInstallment } from "@/lib/credit";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, todayISO, type MoneyView } from "@/lib/money";

const TARGET_EXPENSES = 3;

export default function FirstMoneyPage() {
  const { data } = useLuft();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [setupMode, setSetupMode] = useState<"INCOME" | "CASH">("INCOME");
  const [income, setIncome] = useState<number | null>(null);
  const [cash, setCash] = useState<number | null>(null);
  const [category, setCategory] = useState<string>(INCOME_CATEGORIES[0]);
  const [custom, setCustom] = useState("");
  const [expenses, setExpenses] = useState<Array<{ category: string; label: string; amountCOP: number; ant: boolean }>>([]);
  const [draft, setDraft] = useState({ category: EXPENSE_CATEGORIES[0] as string, custom: "", label: "", amount: null as number | null, ant: false });
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const source = category === "Otra" ? custom.trim() : category;
  const draftCat = draft.category === "Otra" ? draft.custom.trim() : draft.category;
  const currentIndex = Math.min(expenses.length + 1, TARGET_EXPENSES);
  const installment = Number(nextInstallment(data.credit)?.amountCOP ?? 0);

  async function saveAll(list: typeof expenses) {
    if (!income || income < 1 || source.length < 2) return setFailure("Escribe cuánto te entra y de dónde viene.");
    setBusy(true); setFailure("");
    try {
      await api("/luft/money/plan", { method: "PUT", body: JSON.stringify({ monthlyIncomeCOP: income, incomeCategory: source, cashOnHandCOP: cash ?? 0 }) });
      for (const entry of list) {
        await api<MoneyView>("/luft/money/entries", { method: "POST", body: JSON.stringify({ direction: "EXPENSE", category: entry.category, label: entry.label, amountCOP: entry.amountCOP, occurredOn: todayISO(), ant: entry.ant }) });
      }
      setStep(3);
    } catch (cause) { setFailure(errorMessage(cause)); } finally { setBusy(false); }
  }

  async function addDraftExpense() {
    if (!draft.amount || draft.amount < 1 || !draft.label.trim() || draftCat.length < 2) {
      setFailure("Escribe el monto, la categoría y qué fue este gasto.");
      return;
    }
    setFailure("");
    const next = [...expenses, { category: draftCat, label: draft.label.trim(), amountCOP: draft.amount, ant: draft.ant }];
    setExpenses(next);
    setDraft({ category: EXPENSE_CATEGORIES[0], custom: "", label: "", amount: null, ant: false });
    if (next.length >= TARGET_EXPENSES) {
      await saveAll(next);
    }
  }

  const spent = expenses.reduce((sum, entry) => sum + entry.amountCOP, 0);
  const remaining = Math.max(0, (income ?? 0) - spent - installment);
  const pct = (part: number) => (income && income > 0 ? Math.round((part / income) * 100) : 0);

  if (step === 3 && income != null) {
    return (
      <Celebration
        badge="Tu primer resumen está listo"
        title={`Te quedan ${money(remaining)}`}
        text={`De los ${money(income)} que te entran este mes, ${installment > 0 ? "ya apartamos tu cuota y " : ""}restamos tus gastos.`}
        stats={[
          ...(installment > 0 ? [{ label: `Cuota (${pct(installment)}%)`, value: money(installment), icon: "account_balance_wallet" as const }] : []),
          { label: `Gastos (${pct(spent)}%)`, value: money(spent), icon: "receipt_long" as const },
          { label: `Te queda (${pct(remaining)}%)`, value: money(remaining), icon: "verified_user" as const },
        ]}
        next={{
          label: "Así se reparte tu plata del mes",
          text: spent > 0 ? `Tus gastos representan el ${pct(spent)}% de lo que te entra.` : "Ya puedes registrar tus gastos diarios desde el inicio.",
          icon: "speed",
        }}
      >
        <Button variant="white" href="/app">Volver al inicio</Button>
      </Celebration>
    );
  }

  return (
    <Screen>
      <Header
        back={step === 1 ? "/app" : true}
        onBack={step === 1 ? undefined : () => setStep(1)}
        progress={step === 2 ? (currentIndex / TARGET_EXPENSES) * 100 : undefined}
        step={step === 2 ? `Gasto ${currentIndex} de ${TARGET_EXPENSES}` : undefined}
        title={step === 1 ? "Tu plata del mes" : "Nuevo gasto"}
        subtitle={step === 1 ? "Con esto calculamos cuánto te queda" : "Clasifícalo para saber en qué se va tu plata"}
      />
      <div className="l-body">
        {step === 1 && <>
          <Card>
            <Segmented label="¿Qué monto quieres ingresar?" value={setupMode} onChange={setSetupMode} options={[{ value: "INCOME", label: "Me entra cada mes" }, { value: "CASH", label: "Tengo ahora" }]} />
            {setupMode === "INCOME"
              ? <MoneyInput label="¿Cuánto te entra al mes?" value={income} onChange={setIncome} placeholder="$ 900.000" />
              : <MoneyInput label="¿Cuánto tienes ahora en la mano?" value={cash} onChange={setCash} placeholder="$ 0" />}
            <p className="l-small">Toca el monto para escribir el tuyo. “Tengo ahora” es lo que ya tienes en la mano; no se suma al ingreso del mes.</p>
            <div className="l-stack" style={{ gap: 8 }}>
              <div className="l-row between">
                <span className="l-small" style={{ fontWeight: 500, color: "var(--l-n-900)" }}>¿De dónde viene?</span>
                <button type="button" className="l-link-button" onClick={() => setCategory("Otra")}>+ Nueva</button>
              </div>
              <CategoryGrid options={INCOME_CATEGORIES} value={category} onChange={setCategory} label="Fuente de ingreso" />
            </div>
            {category === "Otra" && <Field label="Nueva fuente"><input value={custom} onChange={(event) => setCustom(event.target.value)} maxLength={40} placeholder="Escribe la fuente" /></Field>}
          </Card>
          {failure && <Alert>{failure}</Alert>}
        </>}
        {step === 2 && <>
          <Card>
            <MoneyInput label="¿Cuánto gastaste?" value={draft.amount} onChange={(amount) => setDraft({ ...draft, amount })} />
            <div className="l-stack" style={{ gap: 8 }}>
              <div className="l-row between">
                <span className="l-small" style={{ fontWeight: 500, color: "var(--l-n-900)" }}>Categoría</span>
                <button type="button" className="l-link-button" onClick={() => setDraft({ ...draft, category: "Otra" })}>+ Nueva</button>
              </div>
              <CategoryGrid options={EXPENSE_CATEGORIES} value={draft.category} onChange={(next) => setDraft({ ...draft, category: next })} label="Categoría del gasto" />
            </div>
            {draft.category === "Otra" && <Field label="Nueva categoría"><input value={draft.custom} onChange={(event) => setDraft({ ...draft, custom: event.target.value })} maxLength={40} placeholder="Escribe la categoría" /></Field>}
            <Field label="¿Qué fue?"><input value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} maxLength={80} placeholder="Almuerzo, bus, café…" /></Field>
            <Checkbox checked={draft.ant} onChange={(ant) => setDraft({ ...draft, ant })}>¿Es un gasto hormiga? Café, snacks o domicilios.</Checkbox>
          </Card>
          {expenses.length > 0 && <Card className="tight"><div className="l-list">{expenses.map((entry, index) => <div key={`${entry.label}-${index}`}><span className="l-grow"><strong>{entry.label}</strong><small>{entry.category}</small></span><span>−{money(entry.amountCOP)}</span></div>)}</div></Card>}
          {failure && <Alert>{failure}</Alert>}
        </>}
      </div>
      <div className="l-footer">
        {step === 1 ? (
          <Button arrow onClick={() => { if (!income || income < 1 || source.length < 2) return setFailure("Escribe cuánto te entra al mes y elige de dónde viene."); setFailure(""); setStep(2); }}>Guardar y seguir</Button>
        ) : (
          <>
            <Button onClick={addDraftExpense} disabled={busy}>{busy ? "Guardando…" : expenses.length + 1 >= TARGET_EXPENSES ? "Guardar y ver mi resumen" : `Agregar gasto (${currentIndex} de ${TARGET_EXPENSES})`}</Button>
            <button type="button" className="l-link-button" disabled={busy} onClick={() => void saveAll(expenses)}>
              {expenses.length > 0 ? "Ver mi resumen ahora" : "Saltar gastos por ahora"}
            </button>
          </>
        )}
      </div>
    </Screen>
  );
}
