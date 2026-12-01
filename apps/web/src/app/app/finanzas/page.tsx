"use client";

import Link from "next/link";
import { Alert, Chip, Header, Icon, Screen } from "@/components/luft/ui";
import { BAND_LABEL, bandTone, Meter, StatusChip } from "@/components/luft/v2/kit";
import { cop, fmtDate, plural, useResource } from "@/lib/v2/api";
import { CONNECTION, CONNECTION_OPEN } from "@/lib/v2/labels";
import type { CardsOverview, CreditsView, OpenFinanceView } from "@/lib/v2/types";

const settled = (status: string) => status === "PAID" || status === "WAIVED";

export default function FinancePage() {
  const cards = useResource<CardsOverview>("/luft/cards/overview");
  const credits = useResource<CreditsView>("/startif/credits");
  const openFinance = useResource<OpenFinanceView>("/luft/open-finance");
  const totals = cards.data?.totals ?? null;
  const tip = cards.data?.recommendations[0] ?? null;
  const first = credits.data?.credits.find((credit) => credit.productCode === "BUILDER_1") ?? null;
  const secondCredit = credits.data?.credits.find((credit) => credit.productCode === "BUILDER_2") ?? null;
  const second = credits.data?.second ?? null;
  const rows = first?.loan?.installments ?? [];
  const paid = rows.filter((row) => settled(row.status)).length;
  const overdue = rows.some((row) => row.status === "OVERDUE");
  const metReqs = second?.requirements.filter((item) => item.met).length ?? 0;
  const totalReqs = second?.requirements.length ?? 5;
  const connection = openFinance.data?.connections.find((item) => CONNECTION_OPEN.includes(item.status)) ?? null;
  const loading = <span className="l-small">Cargando…</span>;

  const firstStatus = first?.loan
    ? paid === rows.length
      ? { tone: "green" as const, label: "Pagado" }
      : overdue
        ? { tone: "red" as const, label: "En mora" }
        : { tone: "green" as const, label: "Al día" }
    : first
      ? { tone: "blue" as const, label: "Solicitado" }
      : { tone: "" as const, label: "Sin solicitar" };

  const secondStatus = secondCredit
    ? { tone: "blue" as const, label: "En curso" }
    : second?.eligible
      ? { tone: "green" as const, label: "Disponible" }
      : { tone: "" as const, label: "Bloqueado" };

  return (
    <Screen className="v2-wide">
      <Header back="/app" title="Mis finanzas" subtitle="Cuida tus tarjetas, sigue tus créditos y conecta tus cuentas." />
      <div className="l-body">
        <div className="v2-hub">
          <Link href="/app/finanzas/tarjetas" className="v2-hub-card">
            <div className="head">
              <span className="l-icon-box"><Icon name="credit_card" /></span>
              <span className="l-grow">
                <strong>Orientador de tarjetas</strong>
                <small>{totals ? `${plural(cards.data!.cards.length, "tarjeta", "tarjetas")} · uso total ${totals.utilizationPercent}%` : "Cupo, fechas y simulador"}</small>
              </span>
              {totals && <Chip tone={bandTone(totals.band)}>{BAND_LABEL[totals.band]}</Chip>}
            </div>
            <div className="l-stack">
              {cards.failure ? <Alert>{cards.failure}</Alert> : !cards.data ? loading : totals ? <>
                <Meter value={totals.utilizationPercent} band={totals.band} label="Uso total del cupo" />
                {tip ? (
                  <p className="l-muted"><strong style={{ fontWeight: 500, color: "var(--l-n-900)" }}>{tip.title}.</strong> {tip.body}</p>
                ) : (
                  <p className="l-muted">Disponible: {cop(totals.availableCOP)} de {cop(totals.creditLimitCOP)}.</p>
                )}
              </> : <>
                <p className="l-muted">Registra tu tarjeta para ver la salud de tu cupo y simular compras por monto y plazo.</p>
                <span className="l-small">Nunca pedimos el número completo ni la clave.</span>
              </>}
            </div>
            <div className="foot"><span>{totals ? "Abrir orientador" : "Registrar mi tarjeta"}</span><Icon name="arrow_forward" /></div>
          </Link>

          <Link href="/app/finanzas/creditos" className="v2-hub-card">
            <div className="head">
              <span className="l-icon-box green"><Icon name="account_balance_wallet" /></span>
              <span className="l-grow">
                <strong>Créditos constructores</strong>
                <small>Tu historial, paso a paso · con StartIF</small>
              </span>
            </div>
            <div>
              {credits.failure ? <Alert>{credits.failure}</Alert> : !credits.data ? loading : <>
                <div className="v2-credit-row">
                  <span className="n">1</span>
                  <span className="l-grow">
                    <strong>{first?.productName ?? "Crédito Servicio LUFT"}</strong>
                    <small>{first ? `${cop(first.amountCOP)} · ${first.termMonths} meses${first.loan ? ` (${paid}/${rows.length} cuotas)` : ""}` : "Financia tu servicio LUFT"}</small>
                  </span>
                  <StatusChip tone={firstStatus.tone}>{firstStatus.label}</StatusChip>
                </div>
                <div className={`v2-credit-row ${secondCredit || second?.eligible ? "" : "muted"}`}>
                  <span className="n">2</span>
                  <span className="l-grow">
                    <strong>{secondCredit?.productName ?? "Crédito 2"}</strong>
                    <small>{secondCredit ? `${cop(secondCredit.amountCOP)} · ${secondCredit.termMonths} meses` : `${metReqs} de ${totalReqs} requisitos`}</small>
                  </span>
                  <StatusChip tone={secondStatus.tone}>{secondStatus.label}</StatusChip>
                </div>
              </>}
            </div>
            <div className="foot"><span>Ver mi ruta de créditos</span><Icon name="arrow_forward" /></div>
          </Link>

          <Link href="/app/finanzas/conexiones" className="v2-hub-card">
            <div className="head">
              <span className="l-icon-box violet"><Icon name="sync" /></span>
              <span className="l-grow">
                <strong>Open Finance</strong>
                <small>Conecta tus cuentas con tu permiso</small>
              </span>
              {openFinance.data && (
                connection
                  ? <StatusChip tone={CONNECTION[connection.status][0]}>{openFinance.data.available ? CONNECTION[connection.status][1] : "En espera"}</StatusChip>
                  : <Chip>{openFinance.data.available ? "Sin conectar" : "No habilitado"}</Chip>
              )}
            </div>
            <div className="l-stack">
              {openFinance.failure ? <Alert>{openFinance.failure}</Alert> : !openFinance.data ? loading : connection ? <>
                <p className="l-muted">
                  <strong style={{ fontWeight: 500, color: "var(--l-n-900)" }}>{connection.institution ?? "Entidad por elegir"}</strong>
                  {" · "}{connection.scopes.length} tipos de datos · solo lectura
                </p>
                <span className="l-small">Autorización registrada el {fmtDate(connection.requestedAt)}.</span>
              </> : <>
                <p className="l-muted">
                  {openFinance.data.available
                    ? "Autoriza temporalmente la lectura de las cuentas que elijas para observar ingresos, pagos recurrentes y capacidad."
                    : "Aún no podemos leer tus cuentas. Puedes dejar registrada tu autorización desde ya."}
                </p>
                <span className="l-small">Nunca pediremos tus claves bancarias.</span>
              </>}
            </div>
            <div className="foot"><span>{connection ? "Gestionar autorización" : "Autorizar una conexión"}</span><Icon name="arrow_forward" /></div>
          </Link>
        </div>
        {cards.data && <p className="l-fine">{cards.data.disclaimer}</p>}
      </div>
    </Screen>
  );
}
