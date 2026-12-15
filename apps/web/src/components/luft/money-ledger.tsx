"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Card, Chip, Header, Icon, Screen, Tip } from "@/components/luft/ui";
import { api, errorMessage, money } from "@/lib/api";
import { nextInstallment } from "@/lib/credit";
import { shortDate } from "@/lib/journey";
import { expenseMeta, incomeMeta, leftAfter, monthLabelEs, type MoneyEntry, type MoneyView } from "@/lib/money";

export function MoneyLedger({ direction }: { direction: "INCOME" | "EXPENSE" }) {
  const { data } = useLuft();
  const [view, setView] = useState<MoneyView | null>(null);
  const [filter, setFilter] = useState("ALL");
  const [failure, setFailure] = useState("");
  const isIncome = direction === "INCOME";

  useEffect(() => {
    api<MoneyView>("/luft/money").then(setView).catch((cause) => setFailure(errorMessage(cause)));
  }, []);

  async function remove(id: string) {
    try {
      const next = await api<MoneyView>(`/luft/money/entries/${id}`, { method: "DELETE" });
      setView(next);
    } catch (cause) { setFailure(errorMessage(cause)); }
  }

  function exportCsv() {
    const header = "Fecha,Tipo,Categoria,Detalle,MontoCOP\n";
    const body = entries.map((e) => `${e.occurredOn},${e.direction},"${e.category.replace(/"/g, '""')}","${e.label.replace(/"/g, '""')}",${e.amountCOP}`).join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = isIncome ? "mis-ingresos-luft.csv" : "mis-gastos-luft.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const all = (view?.entries ?? []).filter((e) => e.direction === direction);
  const entries = all.filter((e) => {
    if (filter === "ALL") return true;
    if (filter === "ANT") return Boolean(e.ant);
    if (filter === "RECURRING") return Boolean(e.recurring);
    if (filter === "EXTRA") return !e.recurring;
    return e.category === filter;
  });

  const next = nextInstallment(data.credit);
  const quota = next ? Number(next.amountCOP) - Number(next.paidCOP) : 0;
  const remaining = view ? leftAfter(view.summary, quota) : 0;
  const monthTotal = view ? (isIncome ? view.summary.incomeCOP : view.summary.expenseCOP) : 0;
  const monthName = monthLabelEs(view?.summary.month);
  const antTotal = all.filter((e) => e.ant && e.occurredOn.startsWith(view?.summary.month ?? "")).reduce((s, e) => s + e.amountCOP, 0);
  const antPct = monthTotal > 0 ? Math.round((antTotal / monthTotal) * 100) : 0;

  const breakdownMap = new Map<string, number>();
  for (const e of all) {
    if (view?.summary.month && !e.occurredOn.startsWith(view.summary.month)) continue;
    breakdownMap.set(e.category, (breakdownMap.get(e.category) ?? 0) + e.amountCOP);
  }
  const breakdown = [...breakdownMap.entries()].map(([category, amountCOP]) => ({ category, amountCOP })).sort((a, b) => b.amountCOP - a.amountCOP);
  const breakdownTotal = Math.max(1, breakdown.reduce((s, b) => s + b.amountCOP, 0));

  const groups = new Map<string, MoneyEntry[]>();
  for (const e of entries) {
    const [y, m] = e.occurredOn.split("-").map(Number);
    const label = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
    groups.set(label, [...(groups.get(label) ?? []), e]);
  }

  const filterChips = isIncome
    ? [["ALL", "Todos"], ["RECURRING", "Fijos"], ["EXTRA", "Extras"]]
    : [["ALL", "Todos"], ["ANT", "Hormiga"], ...breakdown.slice(0, 3).map((b) => [b.category, b.category])];

  return (
    <Screen className="d-wide">
      <Header
        back="/app"
        title={isIncome ? "Mis ingresos" : "Mis gastos"}
        subtitle={isIncome ? "Registra y clasifica de dónde viene tu plata" : "Registra y clasifica en qué se va tu plata"}
      />
      <div className="l-body">
        {failure && <Alert>{failure}</Alert>}

        <Card className="l-center" style={{ gap: 10, padding: "24px 20px" }}>
          <span className="l-muted" style={{ fontSize: 14 }}>{isIncome ? `Te entró en ${monthName}` : `Gastaste en ${monthName}`}</span>
          <div className="l-big-number" style={{ fontSize: 40, lineHeight: "46px" }}>{money(monthTotal)}</div>
          <div>
            {isIncome ? (
              <Chip tone={remaining >= 0 ? "green" : "amber"} icon="check_circle">
                Te quedan {money(remaining)} después de gastos y cuota
              </Chip>
            ) : (
              <Chip tone="amber" icon="check_circle">
                Gastos hormiga: {money(antTotal)} · {antPct}% del mes
              </Chip>
            )}
          </div>
        </Card>

        {breakdown.length > 0 && (
          <Card>
            <div className="l-row between">
              <strong style={{ fontSize: 18, fontWeight: 500 }}>{isIncome ? "Por tipo" : "Por categoría"}</strong>
              <span className="l-small" style={{ textTransform: "capitalize", fontWeight: 500 }}>{monthName}</span>
            </div>
            <div className="l-stacked-bar">
              {breakdown.map((b) => {
                const meta = isIncome ? incomeMeta(b.category) : expenseMeta(b.category);
                return <i key={b.category} style={{ width: `${(b.amountCOP / breakdownTotal) * 100}%`, background: meta.bar }} />;
              })}
            </div>
            <div className="l-stack" style={{ gap: 10 }}>
              {breakdown.map((b) => {
                const meta = isIncome ? incomeMeta(b.category) : expenseMeta(b.category);
                const pct = Math.round((b.amountCOP / breakdownTotal) * 100);
                return (
                  <div key={b.category} className="l-breakdown-row">
                    <span className="l-icon-box" style={{ background: meta.bg, color: meta.ink }}><Icon name={meta.icon} size={18} /></span>
                    <strong className="l-grow" style={{ fontSize: 15, fontWeight: 500 }}>{b.category}</strong>
                    <span className="l-muted" style={{ fontSize: 14, fontWeight: 500 }}>{pct}%</span>
                    <strong style={{ fontSize: 15, fontWeight: 600, minWidth: 88, textAlign: "right" }}>{money(b.amountCOP)}</strong>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {isIncome && (
          <Tip icon="info">
            Tu crédito LUFT no cuenta como ingreso: es plata que debes devolver. Su cuota ya se reserva de lo que te entra.
          </Tip>
        )}

        <div className="l-pills" role="group" aria-label={isIncome ? "Filtrar ingresos" : "Filtrar gastos"}>
          {filterChips.map(([key, text]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{text}</button>
          ))}
        </div>

        {entries.length === 0 ? (
          <Tip lufty title="Sin registros">{isIncome ? "Registra lo que te entra para saber cuánto puedes destinar a tus gastos." : "Anotar tus gastos diarios ayuda a identificar gastos hormiga."}</Tip>
        ) : (
          [...groups.entries()].map(([label, items]) => {
            const sum = items.reduce((s, i) => s + i.amountCOP, 0);
            return (
              <section key={label} className="l-stack" style={{ gap: 10 }}>
                <span className="l-overline" style={{ color: "var(--l-n-600)" }}>
                  {label.toUpperCase()} · {isIncome ? `+${money(sum)}` : `−${money(sum)}`}
                </span>
                <Card className="flush">
                  <div className="l-list">
                    {items.map((item) => {
                      const meta = isIncome ? incomeMeta(item.category) : expenseMeta(item.category);
                      return (
                        <div key={item.id}>
                          <span className="l-cat-badge" style={{ background: meta.bg, color: meta.ink }}><Icon name={meta.icon} size={20} /></span>
                          <span className="l-grow">
                            <strong>{item.label}</strong>
                            <small>{shortDate(item.occurredOn)} · {item.category}</small>
                            {item.ant && <span style={{ marginTop: 4, display: "inline-block" }}><Chip tone="amber">Hormiga</Chip></span>}
                            {item.recurring && <span style={{ marginTop: 4, display: "inline-block" }}><Chip tone="green">Cada mes</Chip></span>}
                          </span>
                          <strong style={{ color: isIncome ? "var(--l-green-500)" : "var(--l-n-900)" }}>
                            {isIncome ? `+${money(item.amountCOP)}` : `−${money(item.amountCOP)}`}
                          </strong>
                          <button type="button" className="l-round light" aria-label={`Eliminar ${item.label}`} onClick={() => remove(item.id)}>
                            <Icon name="delete" size={18} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </section>
            );
          })
        )}

        {all.length > 0 && (
          <button type="button" className="l-row" style={{ gap: 6, color: "var(--l-blue-500)", fontSize: 14, fontWeight: 500, alignSelf: "flex-start" }} onClick={exportCsv}>
            <Icon name="description" size={16} />{isIncome ? "Exportar mis ingresos" : "Exportar mis gastos"}
          </button>
        )}

        <div className="l-fab-wrap">
          <Link href={isIncome ? "/app/ingresos/nuevo" : "/app/gastos/nuevo"} className="l-fab">
            <Icon name="add" size={20} />{isIncome ? "Agregar ingreso" : "Agregar gasto"}
          </Link>
        </div>
      </div>
    </Screen>
  );
}
