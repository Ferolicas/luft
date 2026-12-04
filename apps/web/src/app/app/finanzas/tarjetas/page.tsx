"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Button, Card, Checkbox, Chip, Header, Icon, MoneyInput, Screen, Sheet, Tip } from "@/components/luft/ui";
import { CardSheet, GuidanceCard, GuidanceHistoryRow, PurchaseSheet, VisualCreditCard, cardName } from "@/components/luft/v2/cards";
import { BAND_LABEL, bandTone, ConfirmSheet, Empty, Facts, Fold, Meter, PageState, SectionTitle } from "@/components/luft/v2/kit";
import { cop, fmtDate, fmtShort, inDays, plural, send, useAction, useResource } from "@/lib/v2/api";
import type { CardSimulation, CardsOverview, CardView, Guidance } from "@/lib/v2/types";

type View =
  | { kind: "overview" }
  | { kind: "detail"; cardId: string }
  | { kind: "simulate"; cardId: string; from: "overview" | "detail" }
  | { kind: "recommendations"; tab: "pending" | "history"; from: "overview" | "detail"; cardId?: string };

type SheetModal =
  | { kind: "new" }
  | { kind: "edit" | "purchase" | "delete"; card: CardView }
  | { kind: "pick-card" }
  | null;

const SEVERITY_ORDER: Record<Guidance["severity"], number> = { ALERT: 0, WARNING: 1, INFO: 2 };
const SIM_TERMS = [1, 3, 6, 12, 18, 24];
const COMPARE_TERMS = [3, 6, 12];

function CardsPageInner() {
  const router = useRouter();
  const search = useSearchParams();
  const requestedCardId = search.get("card");
  const { user, notify } = useLuft();
  const overview = useResource<CardsOverview>("/luft/cards/overview");
  const [view, setView] = useState<View>(() => (requestedCardId ? { kind: "detail", cardId: requestedCardId } : { kind: "overview" }));
  const [modal, setModal] = useState<SheetModal>(null);
  const action = useAction();
  const data = overview.data;

  useEffect(() => {
    if (!data || data.cards.length === 0) return;
    if (view.kind === "overview") {
      const target = requestedCardId && data.cards.some((c) => c.id === requestedCardId) ? requestedCardId : data.cards[0].id;
      setView({ kind: "detail", cardId: target });
    }
  }, [data, requestedCardId, view.kind]);

  if (!data) {
    return <PageState title="Orientador de tarjetas" back="/app/finanzas" failure={overview.failure} onRetry={overview.reload} label="Revisando tus tarjetas…" />;
  }

  const applied = (next: CardsOverview, message: string) => {
    overview.setData(next);
    setModal(null);
    notify(message);
  };
  const mutate = (work: () => Promise<CardsOverview>, message: string) =>
    action.run(async () => applied(await work(), message));

  const sortedRecommendations = [...data.recommendations].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );
  const { totals, capacity } = data;
  const activeCard =
    view.kind === "detail" || view.kind === "simulate"
      ? data.cards.find((c) => c.id === view.cardId) ?? data.cards[0] ?? null
      : data.cards[0] ?? null;

  const modals = (
    <>
      {modal?.kind === "new" && <CardSheet card={null} onClose={() => setModal(null)} onSaved={applied} />}
      {modal?.kind === "edit" && <CardSheet card={modal.card} onClose={() => setModal(null)} onSaved={applied} />}
      {modal?.kind === "purchase" && <PurchaseSheet card={modal.card} onClose={() => setModal(null)} onSaved={applied} />}
      {modal?.kind === "delete" && (
        <ConfirmSheet
          title={`¿Eliminar tu tarjeta ${cardName(modal.card)}?`}
          confirm="Sí, eliminar tarjeta"
          danger
          busy={action.busy}
          failure={action.failure}
          onClose={() => setModal(null)}
          onConfirm={() =>
            mutate(async () => {
              const next = await send<CardsOverview>("DELETE", `/luft/cards/${modal.card.id}`);
              setView({ kind: "overview" });
              return next;
            }, "Tarjeta eliminada.")
          }
        >
          <p>Dejarás de ver la salud de su cupo, sus fechas y sus recomendaciones. Puedes registrarla de nuevo cuando quieras.</p>
        </ConfirmSheet>
      )}
    </>
  );

  if (view.kind === "simulate" && activeCard) {
    return (
      <SimulatorView
        card={activeCard}
        cards={data.cards}
        onBack={() =>
          setView(view.from === "detail" ? { kind: "detail", cardId: activeCard.id } : { kind: "overview" })
        }
        onSelectCard={(cardId) => setView({ ...view, cardId })}
        modal={modal}
        setModal={setModal}
      />
    );
  }

  if (view.kind === "recommendations") {
    const scopedRecs = view.cardId
      ? sortedRecommendations.filter((item) => item.cardId === view.cardId)
      : sortedRecommendations;
    const displayRecs = scopedRecs.length > 0 ? scopedRecs : sortedRecommendations;
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() =>
            setView(
              view.from === "detail" && view.cardId
                ? { kind: "detail", cardId: view.cardId }
                : { kind: "overview" },
            )
          }
          title="Recomendaciones"
          subtitle="Según tu cupo, tus plazos y tus fechas."
        />
        <div className="l-body">
          <div className="v2-tabs" role="tablist" aria-label="Recomendaciones">
            <button
              type="button"
              role="tab"
              aria-selected={view.tab === "pending"}
              className={view.tab === "pending" ? "on" : ""}
              onClick={() => setView({ ...view, tab: "pending" })}
            >
              Pendientes ({displayRecs.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view.tab === "history"}
              className={view.tab === "history" ? "on" : ""}
              onClick={() => setView({ ...view, tab: "history" })}
            >
              Historial ({data.history.length})
            </button>
          </div>
          {action.failure && <Alert>{action.failure}</Alert>}
          {view.tab === "pending" ? (
            displayRecs.length === 0 ? (
              <Card>
                <Empty title="No tienes recomendaciones pendientes">
                  Aparecen cuando cambia tu uso del cupo o se acerca una fecha de corte o pago.
                </Empty>
              </Card>
            ) : (
              <div className="l-stack">
                {displayRecs.map((item) => (
                  <GuidanceCard
                    key={item.id}
                    item={item}
                    busy={action.busy}
                    onRespond={(decision) =>
                      mutate(
                        () => send<CardsOverview>("POST", `/luft/cards/guidance/${item.id}/${decision}`),
                        decision === "accept" ? "Anotado: la vas a seguir." : "Recomendación descartada.",
                      )
                    }
                  />
                ))}
              </div>
            )
          ) : data.history.length === 0 ? (
            <Card>
              <Empty title="Aún no has respondido recomendaciones">
                Cuando sigas o descartes una, aquí verás qué hiciste y qué pasó después con tu uso del cupo.
              </Empty>
            </Card>
          ) : (
            <Card>
              <div className="v2-contribs">
                {data.history.map((item) => (
                  <GuidanceHistoryRow key={item.id} item={item} />
                ))}
              </div>
            </Card>
          )}
          <p className="l-fine">{data.disclaimer}</p>
        </div>
        {modals}
      </Screen>
    );
  }

  if (view.kind === "detail" && activeCard) {
    const cardRecs = sortedRecommendations.filter((item) => item.cardId === activeCard.id);
    const topRec = cardRecs[0] ?? null;
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => router.push("/app/finanzas")}
          title={activeCard.alias || activeCard.issuer}
          subtitle={`${activeCard.issuer}${activeCard.last4 ? ` · •••• ${activeCard.last4}` : ""}`}
        />
        <div className="l-body">
          <div className="v2-cols">
            <div className="v2-main">
              <VisualCreditCard card={activeCard} holder={user.fullName} />
              <Card>
                <div className="v2-card-head">
                  <div>
                    <span className="l-small">Disponible para usar</span>
                    <div className="v2-big">
                      <strong>{cop(activeCard.summary.availableCOP)}</strong>
                    </div>
                  </div>
                  <Chip tone={bandTone(activeCard.summary.band)}>{BAND_LABEL[activeCard.summary.band]}</Chip>
                </div>
                <Meter
                  value={activeCard.summary.utilizationPercent}
                  band={activeCard.summary.band}
                  label={`Uso del cupo de ${cardName(activeCard)}`}
                />
                <div className="l-row between">
                  <span className="l-small">
                    Usado {cop(activeCard.usedBalanceCOP)}
                  </span>
                  <span className="l-small">Cupo {cop(activeCard.creditLimitCOP)}</span>
                </div>
                {activeCard.summary.utilizationPercent > 30 && (
                  <div style={{ padding: "10px 14px", borderRadius: 12, background: "var(--l-amber-50)", color: "var(--l-amber-500)", fontSize: 13, fontWeight: 500 }}>
                    Has usado más del {activeCard.summary.utilizationPercent >= 60 ? "60%" : "30%"} de tu cupo máximo
                  </div>
                )}
                <div className="v2-dates">
                  <div>
                    <Icon name="calendar_today" />
                    <span>
                      <strong>Corte: {fmtShort(activeCard.summary.statement.date)}</strong>
                      {inDays(activeCard.summary.statement.days)}
                    </span>
                  </div>
                  <div>
                    <Icon name="schedule" />
                    <span>
                      <strong>Pago: {fmtShort(activeCard.summary.payment.date)}</strong>
                      {inDays(activeCard.summary.payment.days)}
                    </span>
                  </div>
                </div>
                <Button icon="receipt_long" onClick={() => setModal({ kind: "purchase", card: activeCard })}>
                  Registrar compra
                </Button>
                <Button variant="secondary" icon="calculate" onClick={() => setView({ kind: "simulate", cardId: activeCard.id, from: "detail" })}>
                  Simular una compra
                </Button>
              </Card>

              <section className="l-stack" style={{ gap: 12 }}>
                <div className="l-section-title">
                  <h2 style={{ fontSize: 18 }}>Pagos y compras</h2>
                </div>
                <Card>
                  <div className="l-row between" style={{ alignItems: "center" }}>
                    <div>
                      <span className="l-small">Pago mínimo</span>
                      <strong style={{ display: "block", fontSize: 22, lineHeight: "28px", fontWeight: 700, marginTop: 2 }}>
                        {activeCard.minimumPaymentCOP != null ? cop(activeCard.minimumPaymentCOP) : "Sin registrar"}
                      </strong>
                    </div>
                    <Chip tone="amber">Antes del {fmtShort(activeCard.summary.payment.date)}</Chip>
                  </div>
                  <hr className="l-divider" />
                  <div className="l-kv">
                    <div>
                      Compras a plazos vigentes
                      <strong>
                        {activeCard.summary.deferredPurchases}
                        {activeCard.summary.longestTermMonths ? ` · la más larga a ${activeCard.summary.longestTermMonths} meses` : ""}
                      </strong>
                    </div>
                    <div>
                      Cuotas de compras al mes
                      <strong>{cop(activeCard.summary.monthlyInstallmentsCOP)}</strong>
                    </div>
                    {activeCard.summary.cashAdvances > 0 && (
                      <div>
                        Avances en efectivo
                        <strong>{activeCard.summary.cashAdvances}</strong>
                      </div>
                    )}
                    <div>
                      Tasa efectiva anual
                      <strong>
                        {activeCard.annualEffectiveRatePercent != null
                          ? `${String(activeCard.annualEffectiveRatePercent).replace(".", ",")} %`
                          : "Sin registrar"}
                      </strong>
                    </div>
                  </div>
                  {activeCard.purchases.length > 0 && (
                    <Fold summary={`Compras registradas (${activeCard.purchases.length})`}>
                      <div className="v2-docs">
                        {activeCard.purchases.map((purchase) => (
                          <div className="v2-doc" key={purchase.id}>
                            <span className="l-grow">
                              <strong>
                                {purchase.description} · {cop(purchase.amountCOP)}
                              </strong>
                              <small>
                                {fmtDate(purchase.purchasedAt)} · {purchase.isCashAdvance ? "avance · " : ""}
                                {purchase.installments === 1
                                  ? "1 cuota"
                                  : `faltan ${purchase.remainingInstallments} de ${purchase.installments} cuotas`}
                              </small>
                            </span>
                            <button
                              type="button"
                              className="v2-icon-btn danger"
                              disabled={action.busy}
                              aria-label={`Eliminar la compra ${purchase.description}`}
                              onClick={() =>
                                mutate(
                                  () => send<CardsOverview>("DELETE", `/luft/cards/${activeCard.id}/purchases/${purchase.id}`),
                                  "Compra eliminada.",
                                )
                              }
                            >
                              <Icon name="delete" size={18} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </Fold>
                  )}
                </Card>
              </section>
            </div>

            <aside className="v2-side">
              <section className="l-stack" style={{ gap: 12 }}>
                <div className="l-section-title">
                  <h2 style={{ fontSize: 18 }}>Recomendaciones para ti</h2>
                  <button
                    type="button"
                    className="l-link-button"
                    onClick={() =>
                      setView({ kind: "recommendations", tab: "pending", from: "detail", cardId: activeCard.id })
                    }
                  >
                    Ver todas ({cardRecs.length})
                  </button>
                </div>
                {topRec ? (
                  <GuidanceCard
                    item={topRec}
                    busy={action.busy}
                    onRespond={(decision) =>
                      mutate(
                        () => send<CardsOverview>("POST", `/luft/cards/guidance/${topRec.id}/${decision}`),
                        decision === "accept" ? "Anotado: la vas a seguir." : "Recomendación descartada.",
                      )
                    }
                  />
                ) : (
                  <Card>
                    <p className="l-muted">No tienes recomendaciones pendientes para esta tarjeta.</p>
                  </Card>
                )}
              </section>

              <section className="l-stack" style={{ gap: 12 }}>
                <div className="l-section-title">
                  <h2 style={{ fontSize: 18 }}>Gestionar tarjeta</h2>
                </div>
                <Card className="flush">
                  <div className="l-list">
                    <button
                      type="button"
                      style={{ width: "100%", textAlign: "left", background: "transparent", border: 0, cursor: "pointer" }}
                      onClick={() => setModal({ kind: "edit", card: activeCard })}
                    >
                      <span className="l-icon-box"><Icon name="description" size={20} /></span>
                      <span className="l-grow">
                        <strong>Editar datos</strong>
                        <small>Cupo, saldo, fechas y tasa</small>
                      </span>
                      <Icon name="chevron_right" size={18} />
                    </button>
                    <button
                      type="button"
                      style={{ width: "100%", textAlign: "left", background: "transparent", border: 0, cursor: "pointer" }}
                      onClick={() => setModal({ kind: "delete", card: activeCard })}
                    >
                      <span className="l-icon-box" style={{ background: "#FFF0F0", color: "#DC4141" }}>
                        <Icon name="delete" size={20} />
                      </span>
                      <span className="l-grow">
                        <strong style={{ color: "#DC4141" }}>Eliminar tarjeta</strong>
                      </span>
                    </button>
                  </div>
                </Card>
              </section>
            </aside>
          </div>
          <p className="l-fine l-row" style={{ gap: 6, alignItems: "flex-start" }}>
            <Icon name="info" size={14} />
            <span>
              Datos declarados por ti, actualizados el {fmtDate(activeCard.updatedAt)}. Actualízalos cuando cambie tu saldo para que las recomendaciones sean precisas.
            </span>
          </p>
          <p className="l-fine">{data.disclaimer}</p>
        </div>
        {modals}
      </Screen>
    );
  }

  return (
    <Screen className="v2-wide">
      <Header back="/app/finanzas" title="Orientador de tarjetas" subtitle="Cuida tu cupo, tus plazos y tus fechas antes de cada compra." />
      <div className="l-body">
        {data.cards.length === 0 ? (
          <Card>
            <Empty
              title="Registra tu primera tarjeta"
              action={
                <Button icon="add" onClick={() => setModal({ kind: "new" })}>
                  Registrar tarjeta
                </Button>
              }
            >
              Con el cupo, el saldo y tus fechas de corte y pago te mostramos la salud de tu cupo y simulamos compras. Nunca pedimos el número completo ni la clave.
            </Empty>
          </Card>
        ) : (
          <div className="v2-cols">
            <div className="v2-main">
              {totals && (
                <Card>
                  <div className="v2-card-head">
                    <div>
                      <span className="l-overline">Salud de tu cupo</span>
                      <div className="v2-big">
                        <strong>{totals.utilizationPercent}%</strong>
                        <span>de uso en {plural(data.cards.length, "tarjeta", "tarjetas")}</span>
                      </div>
                    </div>
                    <Chip tone={bandTone(totals.band)}>{BAND_LABEL[totals.band]}</Chip>
                  </div>
                  <Meter value={totals.utilizationPercent} band={totals.band} label="Uso total del cupo" />
                  <Facts
                    columns={3}
                    rows
                    items={[
                      { label: "Cupo total", value: cop(totals.creditLimitCOP) },
                      { label: "Usado", value: cop(totals.usedBalanceCOP) },
                      { label: "Disponible", value: cop(totals.availableCOP) },
                    ]}
                  />
                  <Facts
                    items={[
                      {
                        label: "Cuotas de compras al mes",
                        value: cop(totals.monthlyInstallmentsCOP),
                        hint: plural(data.obligations, "obligación simultánea", "obligaciones simultáneas"),
                      },
                      {
                        label: "Capacidad disponible",
                        value: capacity ? cop(capacity.availableCOP) : "—",
                        hint: capacity
                          ? `Ingresos ${cop(capacity.monthlyIncomeCOP)} − compromisos ${cop(capacity.monthlyCommitmentsCOP)}`
                          : "Completa ingresos y gastos en tu perfil",
                      },
                    ]}
                  />
                  <Button
                    icon="calculate"
                    onClick={() => setView({ kind: "simulate", cardId: data.cards[0].id, from: "overview" })}
                  >
                    Simular una compra
                  </Button>
                </Card>
              )}

              <SectionTitle action={<button type="button" onClick={() => setModal({ kind: "new" })}>Agregar tarjeta</button>}>
                Tus tarjetas
              </SectionTitle>
              {action.failure && !modal && <Alert>{action.failure}</Alert>}
              {data.cards.map((card) => (
                <Card key={card.id}>
                  <div className="v2-card-head">
                    <div className="l-row">
                      <span className="l-icon-box"><Icon name="credit_card" /></span>
                      <div>
                        <h3>{cardName(card)}</h3>
                        <p className="l-small">
                          {card.issuer}{card.last4 ? ` · •••• ${card.last4}` : ""} · Disponible {cop(card.summary.availableCOP)}
                        </p>
                      </div>
                    </div>
                    <Chip tone={bandTone(card.summary.band)}>{card.summary.utilizationPercent}%</Chip>
                  </div>
                  <Meter value={card.summary.utilizationPercent} band={card.summary.band} label={`Uso del cupo de ${cardName(card)}`} />
                  <div className="v2-dates">
                    <div>
                      <Icon name="calendar_today" />
                      <span>
                        <strong>Corte: {fmtShort(card.summary.statement.date)}</strong>
                        {inDays(card.summary.statement.days)}
                      </span>
                    </div>
                    <div>
                      <Icon name="schedule" />
                      <span>
                        <strong>Pago: {fmtShort(card.summary.payment.date)}</strong>
                        {inDays(card.summary.payment.days)}
                      </span>
                    </div>
                  </div>
                  <Button variant="secondary" arrow onClick={() => setView({ kind: "detail", cardId: card.id })}>
                    Ver detalle y gestionar
                  </Button>
                </Card>
              ))}
            </div>

            <aside className="v2-side">
              <Card>
                <div className="v2-card-head">
                  <div>
                    <h3>Recomendaciones para ti</h3>
                    <p className="l-small">Según tu cupo, tus plazos y tus fechas.</p>
                  </div>
                  <button
                    type="button"
                    className="l-link-button"
                    onClick={() => setView({ kind: "recommendations", tab: "pending", from: "overview" })}
                  >
                    Ver todas ({sortedRecommendations.length})
                  </button>
                </div>
                {sortedRecommendations.length === 0 ? (
                  <p className="l-muted">
                    No tienes recomendaciones pendientes. Aparecen cuando cambia tu uso del cupo o se acerca una fecha.
                  </p>
                ) : (
                  sortedRecommendations.slice(0, 2).map((item) => (
                    <GuidanceCard
                      key={item.id}
                      item={item}
                      busy={action.busy}
                      onRespond={(decision) =>
                        mutate(
                          () => send<CardsOverview>("POST", `/luft/cards/guidance/${item.id}/${decision}`),
                          decision === "accept" ? "Anotado: la vas a seguir." : "Recomendación descartada.",
                        )
                      }
                    />
                  ))
                )}
              </Card>
            </aside>
          </div>
        )}
        <p className="l-fine">{data.disclaimer}</p>
      </div>
      {modals}
    </Screen>
  );
}

function SimulatorView({
  card,
  cards,
  onBack,
  onSelectCard,
  modal,
  setModal,
}: {
  card: CardView;
  cards: CardView[];
  onBack: () => void;
  onSelectCard: (id: string) => void;
  modal: SheetModal;
  setModal: (next: SheetModal) => void;
}) {
  const [amount, setAmount] = useState<number | null>(null);
  const [installments, setInstallments] = useState(6);
  const [advance, setAdvance] = useState(false);
  const [result, setResult] = useState<CardSimulation | null>(null);
  const [compare, setCompare] = useState<Record<number, CardSimulation>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    if (!amount || amount <= 0) {
      setResult(null);
      setCompare({});
      setFailure("");
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setBusy(true);
      setFailure("");
      try {
        const terms = Array.from(new Set([installments, ...COMPARE_TERMS]));
        const entries = await Promise.all(
          terms.map(async (term) => [
            term,
            await send<CardSimulation>("POST", `/luft/cards/${card.id}/simulate`, {
              amountCOP: amount,
              installments: term,
              isCashAdvance: advance,
            }),
          ] as const),
        );
        if (cancelled) return;
        const map = Object.fromEntries(entries) as Record<number, CardSimulation>;
        setResult(map[installments] ?? null);
        setCompare(map);
      } catch (cause) {
        if (!cancelled) setFailure(cause instanceof Error ? cause.message : "No pudimos simular esta compra.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [card.id, amount, installments, advance]);

  const three = compare[3];
  const current = result;
  const interestDiff =
    three?.totalInterestCOP != null && current?.totalInterestCOP != null && installments > 3
      ? current.totalInterestCOP - three.totalInterestCOP
      : 0;

  return (
    <Screen className="v2-wide">
      <Header back onBack={onBack} title="Simular una compra" subtitle="Calcula cuánto pagarías antes de comprar." />
      <div className="l-body">
        <Card>
          <div className="l-row between">
            <div>
              <strong>{cardName(card)}</strong>
              <p className="l-small">
                {card.issuer} · Disponible {cop(card.summary.availableCOP)}
              </p>
            </div>
            {cards.length > 1 && (
              <button type="button" className="l-link-button" onClick={() => setModal({ kind: "pick-card" })}>
                Cambiar
              </button>
            )}
          </div>
          <MoneyInput label="¿Cuánto cuesta la compra?" value={amount} onChange={setAmount} placeholder="$ 0" />
          <div className="l-stack" style={{ gap: 8 }}>
            <span className="l-small" style={{ fontWeight: 500, color: "var(--l-n-900)" }}>¿En cuántas cuotas?</span>
            <div className="v2-wrap">
              {SIM_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  className={`l-choice ${installments === term ? "on" : ""}`}
                  onClick={() => setInstallments(term)}
                >
                  {term} {term === 1 ? "cuota" : "cuotas"}
                </button>
              ))}
            </div>
          </div>
          <Checkbox checked={advance} onChange={setAdvance}>Es un avance en efectivo</Checkbox>
        </Card>

        {failure && <Alert>{failure}</Alert>}

        {!amount || amount <= 0 ? (
          <Card>
            <Empty title="Escribe el valor y elige las cuotas">
              Te mostraremos la cuota mensual, los intereses y cómo queda tu cupo.
            </Empty>
          </Card>
        ) : busy && !current ? (
          <Card>
            <p className="l-muted" role="status">Calculando tu simulación…</p>
          </Card>
        ) : current ? (
          <>
            <Card>
              <span className="l-overline">Cuota mensual estimada</span>
              <div className="v2-big">
                <strong>{cop(current.firstInstallmentCOP)}</strong>
                <span>{current.installments === 1 ? "pago único" : `durante ${current.installments} meses`}</span>
              </div>
              <Facts
                items={[
                  { label: "Intereses estimados", value: current.totalInterestCOP != null ? cop(current.totalInterestCOP) : "—" },
                  { label: "Total a pagar", value: current.totalCOP != null ? cop(current.totalCOP) : "—" },
                ]}
              />
              <hr className="l-divider" />
              <div className="l-row between">
                <span className="l-small" style={{ fontWeight: 500 }}>Tu cupo después de la compra</span>
                <Chip tone={bandTone(current.bandAfter)}>{current.utilizationAfterPercent}%</Chip>
              </div>
              <Meter value={current.utilizationAfterPercent} band={current.bandAfter} label="Uso del cupo después de la compra" />
              <p className="l-muted">
                Pasarías de {current.utilizationBeforePercent}% a {current.utilizationAfterPercent}% de uso y te quedarían{" "}
                {cop(current.availableAfterCOP)} disponibles.
              </p>
              {current.exceedsLimit && <Alert type="warning">Esta compra supera tu cupo disponible.</Alert>}
            </Card>

            <Card>
              <div className="v2-card-head">
                <h3>Compara plazos</h3>
              </div>
              <div className="l-kv">
                {COMPARE_TERMS.map((term) => {
                  const row = compare[term];
                  if (!row) return null;
                  return (
                    <div key={term}>
                      {term} cuotas · {cop(row.firstInstallmentCOP)}/mes
                      <strong>{row.totalInterestCOP != null ? `${cop(row.totalInterestCOP)} intereses` : "—"}</strong>
                    </div>
                  );
                })}
              </div>
              {interestDiff > 0 && (
                <Tip icon="info" title="Menor costo en intereses">
                  Con 3 cuotas pagarías {cop(interestDiff)} menos en intereses.
                </Tip>
              )}
            </Card>
          </>
        ) : null}

        <p className="l-fine">
          {card.annualEffectiveRatePercent != null
            ? `Estimación con tu tasa efectiva anual de ${String(card.annualEffectiveRatePercent).replace(".", ",")}%. Tu banco puede calcular un valor distinto.`
            : "Registra la tasa efectiva anual de tu tarjeta para estimar intereses. Tu banco puede calcular un valor distinto."}
        </p>
      </div>
      {modal?.kind === "pick-card" && (
        <Sheet title="Elige una tarjeta" onClose={() => setModal(null)}>
          <div className="l-sheet-title">
            <h2>Elige una tarjeta</h2>
            <button type="button" className="l-round light" aria-label="Cerrar" onClick={() => setModal(null)}>
              <Icon name="close" />
            </button>
          </div>
          <div className="l-stack">
            {cards.map((item) => (
              <button
                key={item.id}
                type="button"
                className="v2-mini"
                style={{ justifyContent: "space-between", padding: "12px 14px" }}
                onClick={() => {
                  onSelectCard(item.id);
                  setModal(null);
                }}
              >
                <span>
                  <strong>{cardName(item)}</strong>
                  <small className="l-small"> · Disponible {cop(item.summary.availableCOP)}</small>
                </span>
                {item.id === card.id && <Icon name="check" size={18} />}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </Screen>
  );
}

export default function CardsPage() {
  return (
    <Suspense fallback={<PageState title="Orientador de tarjetas" back="/app/finanzas" failure="" onRetry={() => undefined} label="Revisando tus tarjetas…" />}>
      <CardsPageInner />
    </Suspense>
  );
}
