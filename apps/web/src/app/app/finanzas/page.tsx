"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Chip, Header, Icon, Screen } from "@/components/luft/ui";
import { CardSheet, VisualCreditCard } from "@/components/luft/v2/cards";
import { BAND_LABEL, bandTone, Meter, StatusChip } from "@/components/luft/v2/kit";
import { cop, fmtDate, plural, useResource } from "@/lib/v2/api";
import { CONNECTION, CONNECTION_OPEN } from "@/lib/v2/labels";
import type { CardsOverview, CreditsView, OpenFinanceView } from "@/lib/v2/types";

const settled = (status: string) => status === "PAID" || status === "WAIVED";

export default function FinancePage() {
  const router = useRouter();
  const { user, notify } = useLuft();
  const cards = useResource<CardsOverview>("/luft/cards/overview");
  const credits = useResource<CreditsView>("/startif/credits");
  const openFinance = useResource<OpenFinanceView>("/luft/open-finance");
  const [cardIdx, setCardIdx] = useState(0);
  const [addingCard, setAddingCard] = useState(false);

  const cardList = cards.data?.cards ?? [];
  const totals = cards.data?.totals ?? null;
  const activeCard = cardList[Math.min(cardIdx, Math.max(0, cardList.length - 1))] ?? null;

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
          <section className="v2-hub-card">
            <div className="head">
              <span className="l-icon-box"><Icon name="credit_card" /></span>
              <span className="l-grow">
                <strong>Orientador de tarjetas</strong>
                <small>{totals ? `${plural(cardList.length, "tarjeta", "tarjetas")} · uso total ${totals.utilizationPercent}%` : "Cupo, fechas y simulador"}</small>
              </span>
            </div>

            {cards.failure ? (
              <Alert>{cards.failure}</Alert>
            ) : !cards.data ? (
              loading
            ) : activeCard ? (
              <div className="l-stack" style={{ gap: 14 }}>
                <VisualCreditCard
                  card={activeCard}
                  holder={user.fullName}
                  onClick={() => router.push(`/app/finanzas/tarjetas?card=${encodeURIComponent(activeCard.id)}`)}
                />

                {cardList.length > 1 && (
                  <div className="l-row" style={{ justifyContent: "center", gap: 10 }}>
                    <button
                      type="button"
                      className="l-round light"
                      style={{ width: 28, height: 28 }}
                      aria-label="Tarjeta anterior"
                      onClick={() => setCardIdx((i) => (i - 1 + cardList.length) % cardList.length)}
                    >
                      <Icon name="chevron_left" size={16} />
                    </button>
                    <div className="l-dots sm" aria-hidden="true">
                      {cardList.map((c, idx) => (
                        <i key={c.id} className={idx === cardIdx ? "on" : ""} />
                      ))}
                    </div>
                    <span className="l-small">{cardIdx + 1} de {cardList.length} · toca para ver detalle</span>
                    <button
                      type="button"
                      className="l-round light"
                      style={{ width: 28, height: 28 }}
                      aria-label="Siguiente tarjeta"
                      onClick={() => setCardIdx((i) => (i + 1) % cardList.length)}
                    >
                      <Icon name="chevron_right" size={16} />
                    </button>
                  </div>
                )}

                <div className="l-row between">
                  <div className="l-row" style={{ gap: 6, alignItems: "baseline" }}>
                    <strong style={{ fontSize: 22, fontWeight: 700 }}>{activeCard.summary.utilizationPercent}%</strong>
                    <span className="l-small">en uso · {activeCard.alias || activeCard.issuer}</span>
                  </div>
                  <Chip tone={bandTone(activeCard.summary.band)}>{BAND_LABEL[activeCard.summary.band]}</Chip>
                </div>

                <Meter value={activeCard.summary.utilizationPercent} band={activeCard.summary.band} label="Uso del cupo" />

                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                  <div>
                    <span className="l-small" style={{ display: "block" }}>Disponible</span>
                    <strong style={{ fontSize: 13, fontWeight: 700 }}>{cop(activeCard.summary.availableCOP)}</strong>
                  </div>
                  <div>
                    <span className="l-small" style={{ display: "block" }}>Usado</span>
                    <strong style={{ fontSize: 13, fontWeight: 700 }}>{cop(activeCard.usedBalanceCOP)}</strong>
                  </div>
                  <div>
                    <span className="l-small" style={{ display: "block" }}>Cupo total</span>
                    <strong style={{ fontSize: 13, fontWeight: 700 }}>{cop(activeCard.creditLimitCOP)}</strong>
                  </div>
                </div>

                <Button variant="secondary" icon="add" onClick={() => setAddingCard(true)}>
                  Registrar mi tarjeta
                </Button>
              </div>
            ) : (
              <div className="l-stack" style={{ gap: 12 }}>
                <p className="l-muted">Registra tu tarjeta para ver la salud de tu cupo y simular compras por monto y plazo.</p>
                <span className="l-small">Nunca pedimos el número completo ni la clave.</span>
                <Button variant="secondary" icon="add" onClick={() => setAddingCard(true)}>
                  Registrar mi tarjeta
                </Button>
              </div>
            )}
          </section>

          <Link href="/app/finanzas/creditos" className="v2-hub-card">
            <div className="head">
              <span className="l-icon-box green"><Icon name="trending_up" /></span>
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
                <span className="l-small l-row" style={{ gap: 6 }}><Icon name="lock" size={14} />Nunca pediremos tus claves bancarias.</span>
              </>}
            </div>
            <div className="foot"><span>{connection ? "Gestionar autorización" : "Autorizar una conexión"}</span><Icon name="arrow_forward" /></div>
          </Link>
        </div>
        {cards.data && <p className="l-fine">{cards.data.disclaimer}</p>}
      </div>

      {addingCard && (
        <CardSheet
          card={null}
          onClose={() => setAddingCard(false)}
          onSaved={(next, message) => {
            cards.setData(next);
            setAddingCard(false);
            setCardIdx(Math.max(0, next.cards.length - 1));
            notify(message);
          }}
        />
      )}
    </Screen>
  );
}
