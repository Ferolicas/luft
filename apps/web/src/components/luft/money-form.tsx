"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Field, Header, Icon, MoneyInput, Screen, Sheet, YesNoToggle } from "@/components/luft/ui";
import { api, errorMessage } from "@/lib/api";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, expenseMeta, incomeMeta, todayISO } from "@/lib/money";

export function CategoryGrid({
  kind = "EXPENSE",
  title,
  categories,
  value,
  onChange,
  onCreateCategory,
}: {
  kind?: "INCOME" | "EXPENSE";
  title?: string;
  categories: string[];
  value: string;
  onChange: (value: string) => void;
  onCreateCategory?: (name: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const pick = (name: string) => (kind === "INCOME" ? incomeMeta(name) : expenseMeta(name));

  return (
    <section className="l-stack" style={{ gap: 10 }}>
      {title && (
        <div className="l-row between">
          <strong style={{ fontSize: 14, fontWeight: 500, color: "var(--l-n-900)" }}>{title}</strong>
          {onCreateCategory && (
            <button type="button" className="l-link-button" style={{ fontSize: 14 }} onClick={() => setAdding(true)}>
              + Nueva
            </button>
          )}
        </div>
      )}
      <div className="l-cat-grid" role="group" aria-label={title ?? "Categoría"}>
        {categories.map((item) => {
          const meta = pick(item);
          return (
            <button key={item} type="button" aria-pressed={value === item} onClick={() => onChange(item)}>
              <span className="l-cat-ico" style={{ background: meta.bg, color: meta.ink }}>
                <Icon name={meta.icon} size={18} />
              </span>
              <span>{item}</span>
            </button>
          );
        })}
      </div>
      {adding && onCreateCategory && (
        <Sheet title="Nueva categoría" onClose={() => setAdding(false)}>
          <div className="l-sheet-title">
            <h2>Nueva categoría</h2>
            <button type="button" className="l-round light" aria-label="Cerrar" onClick={() => setAdding(false)}><Icon name="close" /></button>
          </div>
          <Field label="Nombre de la categoría" valid={draft.trim().length >= 2}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ej: Deportes" maxLength={24} autoFocus />
          </Field>
          <Button
            disabled={draft.trim().length < 2}
            onClick={() => {
              onCreateCategory(draft.trim());
              setDraft("");
              setAdding(false);
            }}
          >
            Usar categoría
          </Button>
        </Sheet>
      )}
    </section>
  );
}

export function EntryForm({ direction, title, back }: { direction: "INCOME" | "EXPENSE"; title?: string; back?: string }) {
  const router = useRouter();
  const isIncome = direction === "INCOME";
  const baseCategories = isIncome ? [...INCOME_CATEGORIES] : [...EXPENSE_CATEGORIES];
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [amountCOP, setAmountCOP] = useState<number | null>(null);
  const [category, setCategory] = useState<string>(baseCategories[0]);
  const [label, setLabel] = useState("");
  const [occurredOn, setOccurredOn] = useState(todayISO);
  const [editDate, setEditDate] = useState(false);
  const [toggleValue, setToggleValue] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!amountCOP) return setFailure("Ingresa un monto válido.");
    const entryLabel = label.trim() || category;
    setBusy(true); setFailure("");
    try {
      await api("/luft/money/entries", {
        method: "POST",
        body: JSON.stringify({
          direction,
          category,
          label: entryLabel,
          amountCOP,
          occurredOn,
          ant: !isIncome && toggleValue,
          recurring: isIncome && toggleValue,
        }),
      });
      router.push(isIncome ? "/app/ingresos" : "/app/gastos");
    } catch (cause) { setFailure(errorMessage(cause)); } finally { setBusy(false); }
  }

  return (
    <Screen>
      <Header
        back={back ?? (isIncome ? "/app/ingresos" : "/app/gastos")}
        title={title ?? (isIncome ? "Nuevo ingreso" : "Nuevo gasto")}
        subtitle={isIncome ? "Así sabemos cuánta plata te queda en el mes" : "Clasifícalo para saber en qué se va tu plata"}
      />
      <form className="l-body" onSubmit={submit}>
        <Card className="l-money-hero">
          <div className="l-money-head">
            <span className="l-overline" style={{ color: "var(--l-n-600)" }}>{isIncome ? "¿CUÁNTO TE ENTRÓ?" : "¿CUÁNTO GASTASTE?"}</span>
            <button type="button" className="l-small l-row" style={{ gap: 6, color: "var(--l-n-600)" }} onClick={() => setEditDate((v) => !v)}>
              <Icon name="calendar_today" size={14} />{occurredOn === todayISO() ? "Hoy" : occurredOn}
            </button>
          </div>
          <MoneyInput value={amountCOP} onChange={setAmountCOP} label={isIncome ? "¿Cuánto te entró?" : "¿Cuánto gastaste?"} placeholder="$0" />
          {!isIncome && (
            <Field label="¿En qué?">
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ej: almuerzo, bus, cine" maxLength={80} />
            </Field>
          )}
          {editDate && (
            <Field label="Fecha">
              <input type="date" value={occurredOn} max={todayISO()} onChange={(e) => setOccurredOn(e.target.value)} required />
            </Field>
          )}
        </Card>

        <CategoryGrid
          kind={direction}
          title={isIncome ? "¿De dónde viene?" : "¿En qué categoría?"}
          categories={[...baseCategories, ...customCategories]}
          value={category}
          onChange={setCategory}
          onCreateCategory={(name) => { setCustomCategories((prev) => (prev.includes(name) ? prev : [...prev, name])); setCategory(name); }}
        />

        <YesNoToggle
          title={isIncome ? "¿Te entra cada mes?" : "¿Es un gasto hormiga?"}
          helper={isIncome ? "Se suma solo el 1 de cada mes" : "Café, snacks o domicilios"}
          value={toggleValue}
          onChange={setToggleValue}
        />

        {failure && <Alert>{failure}</Alert>}
        <div className="l-footer" style={{ margin: "auto -16px -24px" }}>
          <Button type="submit" disabled={!amountCOP || busy}>{busy ? "Guardando…" : isIncome ? "Guardar ingreso" : "Guardar gasto"}</Button>
        </div>
      </form>
    </Screen>
  );
}
