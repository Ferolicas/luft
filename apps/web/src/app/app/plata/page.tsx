"use client";

import Link from "next/link";
import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Celebration, Field, Header, Icon, MoneyInput, Screen } from "@/components/luft/ui";
import { CategoryGrid } from "@/components/luft/money-form";
import { api, errorMessage, money } from "@/lib/api";
import { nextInstallment } from "@/lib/credit";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, expenseMeta, todayISO, type MoneyView } from "@/lib/money";

export default function PlataPage() {
  const { data } = useLuft();
  const [step, setStep] = useState(1);
  const [incomeMode, setIncomeMode] = useState<"monthly" | "cash">("monthly");
  const [incomeAmount, setIncomeAmount] = useState<number | null>(null);
  const [incomeCategory, setIncomeCategory] = useState<string>(INCOME_CATEGORIES[0]);
  const [expenses, setExpenses] = useState<Array<{ amountCOP: number | null; label: string; category: string }>>([
    { amountCOP: null, label: "", category: EXPENSE_CATEGORIES[0] },
    { amountCOP: null, label: "", category: EXPENSE_CATEGORIES[1] },
    { amountCOP: null, label: "", category: EXPENSE_CATEGORIES[2] },
  ]);
  const [customIncome, setCustomIncome] = useState<string[]>([]);
  const [customExpense, setCustomExpense] = useState<string[]>([]);
  const [summary, setSummary] = useState<MoneyView | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const active = step >= 2 ? expenses[step - 2] : null;
  const setExpense = (patch: Partial<{ amountCOP: number | null; label: string; category: string }>) => {
    setExpenses((prev) => prev.map((item, idx) => (idx === step - 2 ? { ...item, ...patch } : item)));
  };

  async function savePlan() {
    if (!incomeAmount) return;
    setBusy(true); setFailure("");
    try {
      await api("/luft/money/plan", {
        method: "PUT",
        body: JSON.stringify({
          monthlyIncomeCOP: incomeAmount,
          incomeCategory,
          cashOnHandCOP: incomeMode === "cash" ? incomeAmount : 0,
        }),
      });
      await api("/luft/money/entries", {
        method: "POST",
        body: JSON.stringify({
          direction: "INCOME",
          category: incomeCategory,
          label: incomeMode === "monthly" ? `Ingreso mensual · ${incomeCategory}` : `Lo que tengo · ${incomeCategory}`,
          amountCOP: incomeAmount,
          occurredOn: todayISO(),
          recurring: incomeMode === "monthly",
        }),
      });
      setStep(2);
    } catch (cause) { setFailure(errorMessage(cause)); } finally { setBusy(false); }
  }

  async function saveExpense() {
    if (!active?.amountCOP || !active.label.trim()) return;
    setBusy(true); setFailure("");
    try {
      const next = await api<MoneyView>("/luft/money/entries", {
        method: "POST",
        body: JSON.stringify({ direction: "EXPENSE", category: active.category, label: active.label.trim(), amountCOP: active.amountCOP, occurredOn: todayISO(), ant: false }),
      });
      if (step < 4) {
        setStep(step + 1);
      } else {
        setSummary(next);
        setStep(5);
      }
    } catch (cause) { setFailure(errorMessage(cause)); } finally { setBusy(false); }
  }

  if (step === 5 && summary) {
    const next = nextInstallment(data.credit);
    const quota = next ? Number(next.amountCOP) - Number(next.paidCOP) : 0;
    const totalIncome = Math.max(1, summary.summary.incomeCOP);
    const totalExpenses = summary.summary.expenseCOP;
    const remaining = Math.max(0, summary.summary.incomeCOP - quota - totalExpenses);
    const quotaPct = Math.round((quota / totalIncome) * 100);
    const expPct = Math.round((totalExpenses / totalIncome) * 100);
    const leftPct = Math.max(0, 100 - quotaPct - expPct);
    const topCategory = summary.summary.byCategory[0] ?? null;
    const topCatPct = topCategory && totalExpenses > 0 ? Math.round((topCategory.amountCOP / totalExpenses) * 100) : 0;

    return (
      <Celebration
        badge="Tu primer resumen está listo"
        title={`Te quedan ${money(remaining)}`}
        text={`De los ${money(summary.summary.incomeCOP)} que te entran este mes, ya ${quota > 0 ? "apartamos tu cuota y " : ""}restamos tus gastos.`}
      >
        <div className="l-card l-stack" style={{ textAlign: "left", marginBottom: 14, color: "var(--l-n-900)" }}>
          <strong style={{ fontSize: 14, fontWeight: 500 }}>Así se reparte tu plata del mes</strong>
          <div className="l-stacked-bar">
            {quota > 0 && <i style={{ width: `${Math.max(4, quotaPct)}%`, background: "#041b62" }} />}
            {totalExpenses > 0 && <i style={{ width: `${Math.max(4, expPct)}%`, background: "#1342d3" }} />}
            <i style={{ width: `${Math.max(4, leftPct)}%`, background: "#35c77a" }} />
          </div>
          {quota > 0 && (
            <div className="l-row" style={{ gap: 10 }}>
              <span style={{ width: 10, height: 10, borderRadius: 999, background: "#041b62", flex: "none" }} />
              <span className="l-grow" style={{ fontSize: 14 }}>Tu cuota del mes</span>
              <span className="l-small">{quotaPct}%</span>
              <strong style={{ fontSize: 14, fontWeight: 500 }}>{money(quota)}</strong>
            </div>
          )}
          <div className="l-row" style={{ gap: 10 }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: "#1342d3", flex: "none" }} />
            <span className="l-grow" style={{ fontSize: 14 }}>Tus gastos</span>
            <span className="l-small">{expPct}%</span>
            <strong style={{ fontSize: 14, fontWeight: 500 }}>{money(totalExpenses)}</strong>
          </div>
          <div className="l-row" style={{ gap: 10 }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: "#35c77a", flex: "none" }} />
            <span className="l-grow" style={{ fontSize: 14 }}>Te queda</span>
            <span className="l-small">{leftPct}%</span>
            <strong style={{ fontSize: 14, fontWeight: 500, color: "var(--l-green-500)" }}>{money(remaining)}</strong>
          </div>
          <hr className="l-divider" />
          {quota > 0 && (
            <div className="l-row" style={{ gap: 10 }}>
              <span className="l-icon-box sm"><Icon name="credit_card" size={16} /></span>
              <span className="l-small" style={{ color: "var(--l-n-600)" }}>Tu cuota se lleva el {quotaPct}% de lo que te entra{quotaPct <= 25 ? ": una proporción manejable de tu mes" : ""}.</span>
            </div>
          )}
          {topCategory && (
            <div className="l-row" style={{ gap: 10 }}>
              <span className="l-cat-badge" style={{ width: 32, height: 32, borderRadius: 10, background: expenseMeta(topCategory.category).bg, color: expenseMeta(topCategory.category).ink }}>
                <Icon name={expenseMeta(topCategory.category).icon} size={16} />
              </span>
              <span className="l-small" style={{ color: "var(--l-n-600)" }}>{topCategory.category} fue el {topCatPct}% de tus gastos. Ahí tienes el mayor control.</span>
            </div>
          )}
        </div>
        <Button variant="white" href="/app" arrow>Volver al inicio</Button>
      </Celebration>
    );
  }

  return (
    <Screen>
      <Header
        back={step === 1 ? "/app" : true}
        onBack={step === 1 ? undefined : () => setStep(step - 1)}
        step={step >= 2 ? `Gasto ${step - 1} de 3` : undefined}
        progress={step >= 2 ? ((step - 1) / 3) * 100 : undefined}
        title={step === 1 ? "Tu plata del mes" : "Nuevo gasto"}
        subtitle={step === 1 ? "Con esto calculamos cuánto te queda" : "Clasifícalo para saber en qué se va tu plata"}
      />
      <div className="l-body">
        {step === 1 && (
          <>
            <Card className="l-money-hero">
              <div className="l-money-pill-tabs" role="group" aria-label="Tipo de ingreso inicial">
                <button type="button" aria-pressed={incomeMode === "monthly"} onClick={() => setIncomeMode("monthly")}>Me entra cada mes</button>
                <button type="button" aria-pressed={incomeMode === "cash"} onClick={() => setIncomeMode("cash")}>Tengo ahora</button>
              </div>
              <Field
                label={incomeMode === "monthly" ? "¿CUÁNTO TE ENTRA AL MES?" : "¿CUÁNTO TIENES AHORA?"}
                hint="Toca el monto para escribir el tuyo"
              >
                <MoneyInput value={incomeAmount} onChange={setIncomeAmount} label={incomeMode === "monthly" ? "¿Cuánto te entra al mes?" : "¿Cuánto tienes ahora?"} placeholder="$0" />
              </Field>
            </Card>
            <CategoryGrid
              kind="INCOME"
              title="¿De dónde viene?"
              categories={[...INCOME_CATEGORIES, ...customIncome]}
              value={incomeCategory}
              onChange={setIncomeCategory}
              onCreateCategory={(name) => { setCustomIncome((prev) => (prev.includes(name) ? prev : [...prev, name])); setIncomeCategory(name); }}
            />
          </>
        )}

        {active && (
          <>
            <Card className="l-money-hero">
              <div className="l-money-head">
                <span className="l-overline" style={{ color: "var(--l-n-600)" }}>¿CUÁNTO GASTASTE?</span>
                <span className="l-small l-row" style={{ gap: 6 }}><Icon name="calendar_today" size={14} />Hoy</span>
              </div>
              <MoneyInput value={active.amountCOP} onChange={(amountCOP) => setExpense({ amountCOP })} label="¿Cuánto gastaste?" placeholder="$0" />
              <Field label="¿En qué?">
                <input value={active.label} onChange={(e) => setExpense({ label: e.target.value })} placeholder="Ej: almuerzo, bus, cine" maxLength={80} />
              </Field>
            </Card>
            <CategoryGrid
              kind="EXPENSE"
              title="Categoría"
              categories={[...EXPENSE_CATEGORIES, ...customExpense]}
              value={active.category}
              onChange={(category) => setExpense({ category })}
              onCreateCategory={(name) => { setCustomExpense((prev) => (prev.includes(name) ? prev : [...prev, name])); setExpense({ category: name }); }}
            />
          </>
        )}
        {failure && <Alert>{failure}</Alert>}
      </div>
      <div className="l-footer">
        {step === 1
          ? <Button onClick={savePlan} disabled={!incomeAmount || busy}>{busy ? "Guardando…" : "Guardar y seguir"}</Button>
          : <><Button onClick={saveExpense} disabled={!active?.amountCOP || !active.label.trim() || busy}>{busy ? "Guardando…" : step < 4 ? "Guardar gasto y seguir" : "Guardar gasto"}</Button><Link href="/app" className="l-link" style={{ fontSize: 13 }}>Saltar por ahora</Link></>}
      </div>
    </Screen>
  );
}
