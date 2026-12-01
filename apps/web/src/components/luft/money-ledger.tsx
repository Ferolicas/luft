"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Card, Chip, Header, Screen } from "@/components/luft/ui";
import { api, errorMessage, money } from "@/lib/api";
import { monthYear } from "@/lib/journey";
import { leftAfter, type MoneyEntry, type MoneyView } from "@/lib/money";

function download(name: string, rows: MoneyEntry[]) {
  const lines = ["fecha,categoria,concepto,monto_cop,hormiga,cada_mes", ...rows.map((entry) => [entry.occurredOn, entry.category, entry.label, entry.amountCOP, entry.ant ? "si" : "no", entry.recurring ? "si" : "no"].map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))];
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Lista real de ingresos o gastos del mes, con filtros y exportación de lo que la persona registró. */
export function MoneyLedger({ direction }: { direction: "INCOME" | "EXPENSE" }) {
  const expense = direction === "EXPENSE";
  const [data, setData] = useState<MoneyView | null>(null);
  const [failure, setFailure] = useState("");
  const [filter, setFilter] = useState("Todos");
  const load = () => api<MoneyView>("/luft/money").then(setData).catch((cause) => setFailure(errorMessage(cause)));
  useEffect(() => { void load(); }, []);
  const rows = useMemo(() => (data?.entries ?? []).filter((entry) => entry.direction === direction), [data, direction]);
  const month = data?.summary.month ?? "";
  const inMonth = rows.filter((entry) => entry.occurredOn.startsWith(month));
  const total = inMonth.reduce((sum, entry) => sum + entry.amountCOP, 0);
  const antTotal = inMonth.filter((entry) => entry.ant).reduce((sum, entry) => sum + entry.amountCOP, 0);
  const categories = [...inMonth.reduce((map, entry) => map.set(entry.category, (map.get(entry.category) ?? 0) + entry.amountCOP), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const chips = expense ? ["Todos", "Hormiga", ...categories.map(([name]) => name)] : ["Todos", "Cada mes", ...categories.map(([name]) => name)];
  const visible = rows.filter((entry) => {
    if (filter === "Todos") return true;
    if (filter === "Hormiga") return Boolean(entry.ant);
    if (filter === "Cada mes") return Boolean(entry.recurring);
    return entry.category === filter;
  });
  const groups = [...visible.reduce((map, entry) => {
    const key = entry.occurredOn.slice(0, 7);
    map.set(key, [...(map.get(key) ?? []), entry]);
    return map;
  }, new Map<string, MoneyEntry[]>())].sort((a, b) => b[0].localeCompare(a[0]));
  const left = data ? leftAfter(data.summary, 0) : null;

  return (
    <Screen>
      <Header back="/app" title={expense ? "Mis gastos" : "Mis ingresos"} subtitle={expense ? "Registra y clasifica en qué se va tu plata" : "Registra y clasifica de dónde viene tu plata"} />
      <div className="l-body">
        {failure && <p className="l-muted">{failure}</p>}
        {!data?.plan && <Card><p className="l-muted">Primero cuéntanos cuánto te entra al mes.</p><Button href="/app/plata">Armar mi resumen</Button></Card>}
        {data?.plan && (
          <Card>
            <span className="l-small">{expense ? "Gastaste este mes" : "Te entró este mes"}</span>
            <div className="l-big-number">{money(expense ? data.summary.expenseCOP : total || data.summary.incomeCOP)}</div>
            {expense && antTotal > 0 && <p className="l-muted">Gastos hormiga: {money(antTotal)}{total > 0 ? ` · ${Math.round((antTotal / total) * 100)}% del mes` : ""}</p>}
            {!expense && left != null && <p className="l-muted">Después de los gastos de este mes te quedan {money(Math.max(0, left))}. La cuota, si ya tienes crédito, se resta en el inicio.</p>}
            {categories.length > 0 && <div className="l-stack">{categories.map(([name, amount]) => <div key={name} className="l-row between"><span>{name}{total > 0 ? ` · ${Math.round((amount / total) * 100)}%` : ""}</span><strong>{money(amount)}</strong></div>)}</div>}
          </Card>
        )}
        {!expense && <p className="l-fine">Tu crédito LUFT no cuenta como ingreso: es plata que debes devolver. Su cuota se reserva de lo que te entra.</p>}
        <div className="l-row" style={{ flexWrap: "wrap", gap: 8 }} role="tablist" aria-label="Filtros">
          {chips.map((chip) => <button type="button" key={chip} onClick={() => setFilter(chip)}><Chip tone={filter === chip ? "blue" : ""}>{chip}</Chip></button>)}
        </div>
        {groups.length === 0 ? <Card><p className="l-muted">{expense ? "Aún no registras gastos." : "Aún no registras ingresos además de lo declarado."}</p></Card> : groups.map(([key, entries]) => (
          <Card key={key} className="tight">
            <span className="l-overline">{monthYear(`${key}-02`)} · {expense ? "−" : "+"}{money(entries.reduce((sum, entry) => sum + entry.amountCOP, 0))}</span>
            <div className="l-list">{entries.map((entry) => (
              <div key={entry.id}>
                <span className="l-grow"><strong>{entry.label}</strong><small>{entry.occurredOn}{entry.ant ? " · Hormiga" : ""}{entry.recurring ? " · Cada mes" : ""}</small></span>
                <span>{expense ? "−" : "+"}{money(entry.amountCOP)} <button type="button" className="l-link-button" onClick={() => api(`/luft/money/entries/${entry.id}`, { method: "DELETE" }).then(load)}>Quitar</button></span>
              </div>
            ))}</div>
          </Card>
        ))}
        {rows.length > 0 && <button type="button" className="l-link-button" onClick={() => download(expense ? "gastos-luft.csv" : "ingresos-luft.csv", rows)}>{expense ? "Exportar mis gastos" : "Exportar mis ingresos"}</button>}
        <Button href={expense ? "/app/gastos/nuevo" : "/app/ingresos/nuevo"} icon="add">{expense ? "Agregar gasto" : "Agregar ingreso"}</Button>
      </div>
    </Screen>
  );
}
