"use client";

import { useState } from "react";
import { useLuft } from "@/components/luft/shell";
import { Alert, Bar, Button, Card, Chip, Field, Header, Icon, MoneyInput, Screen, Sheet, Tip } from "@/components/luft/ui";
import { Labeled } from "@/components/luft/v2/household";
import { Facts, Fold, PageState, SheetHead, StatusChip } from "@/components/luft/v2/kit";
import { ApiError } from "@/lib/api";
import { cop, describeError, errorCode, fmtDate, inDays, send, useAction, useResource } from "@/lib/v2/api";
import type { CreditInstallment, CreditsView, CreditView } from "@/lib/v2/types";

type Tone = "" | "green" | "blue" | "amber" | "red" | "violet";
const STAGE: Record<string, [Tone, string]> = {
  borrador: ["", "Solicitud iniciada"],
  solicitado: ["blue", "Solicitado"],
  en_estudio: ["violet", "En estudio"],
  aprobado: ["green", "Aprobado"],
  rechazado: ["red", "No aprobado"],
  firmado: ["blue", "Firmado"],
  desembolsado: ["blue", "Desembolsado"],
  vigente: ["green", "Vigente"],
  pagado: ["green", "Pagado"],
  mora: ["red", "En mora"],
  castigado: ["red", "Castigado"],
};
const INSTALLMENT: Record<string, [Tone, string]> = {
  PENDING: ["", "Pendiente"],
  DUE: ["blue", "Por pagar"],
  PARTIALLY_PAID: ["amber", "Pago parcial"],
  PAID: ["green", "Pagada"],
  OVERDUE: ["red", "En mora"],
  WAIVED: ["green", "Condonada"],
};
const settled = (row: CreditInstallment) => row.status === "PAID" || row.status === "WAIVED";
const dueDate = (value: string) => fmtDate(String(value).slice(0, 10));
const daysTo = (value: string) => Math.round((new Date(String(value).slice(0, 10)).getTime() - Date.now()) / 86_400_000);
const PURPOSE_LABEL: Record<string, string> = { SERVICIO_LUFT: "Financia tu servicio LUFT" };

function query(purpose: string, description: string, amount: number | null) {
  const params = new URLSearchParams();
  if (purpose) params.set("purpose", purpose);
  if (purpose === "OTRO" && description.trim()) params.set("purposeDescription", description.trim());
  if (amount) params.set("amountCOP", String(amount));
  const text = params.toString();
  return `/startif/credits${text ? `?${text}` : ""}`;
}

export default function CreditsPage() {
  const { notify, reload: reloadDashboard } = useLuft();
  const [stepView, setStepView] = useState<"route" | "requirements">("route");
  const [purposeSheet, setPurposeSheet] = useState(false);
  const [purpose, setPurpose] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [applied, setApplied] = useState({ purpose: "", description: "", amount: null as number | null });
  const credits = useResource<CreditsView>(query(applied.purpose, applied.description, applied.amount));
  const [prepay, setPrepay] = useState<CreditView | null>(null);
  const request = useAction();
  const data = credits.data;

  if (!data) {
    return <PageState title="Créditos constructores" back="/app/finanzas" failure={credits.failure} onRetry={credits.reload} label="Revisando tus créditos…" />;
  }

  const { second } = data;
  const product = second.product;
  const purposeLabels = new Map(second.purposes.map((item) => [item.code, item.label]));
  const appliedPurposeLabel = applied.purpose ? purposeLabels.get(applied.purpose) ?? applied.purpose : "";
  const descriptionOk = purpose !== "OTRO" || description.trim().length >= 10;
  const hasRange = Boolean(product && product.minAmountCOP !== product.maxAmountCOP);
  const met = second.requirements.filter((item) => item.met).length;
  const totalReqs = second.requirements.length;
  const secondCredit = data.credits.find((credit) => credit.productCode === "BUILDER_2") ?? null;
  const firstCredit = data.credits.find((credit) => credit.productCode === "BUILDER_1") ?? null;
  const secondOpen = data.credits.some((credit) => credit.productCode === "BUILDER_2" && !["rechazado", "pagado"].includes(credit.stage ?? ""));

  const todayCodes = new Set(["CAPACITY", "NO_OVERINDEBTEDNESS", "FINANCIAL_PROFILE", "PURPOSE", "VALID_PURPOSE"]);
  const todayReqs = second.requirements.filter((r) => todayCodes.has(r.code));
  const timeReqs = second.requirements.filter((r) => !todayCodes.has(r.code));
  const profileMet = todayReqs.filter((r) => !r.code.includes("PURPOSE")).every((r) => r.met) && todayReqs.some((r) => !r.code.includes("PURPOSE"));
  const purposeMet = Boolean(applied.purpose) || second.requirements.some((r) => r.code.includes("PURPOSE") && r.met);

  const savePurpose = () => {
    setApplied({ purpose, description, amount });
    setPurposeSheet(false);
    notify("Finalidad registrada para tu evaluación.");
  };

  const apply = () =>
    request.run(async () => {
      await send("POST", "/startif/applications", {
        productCode: "BUILDER_2",
        purpose: applied.purpose || purpose,
        ...((applied.purpose || purpose) === "OTRO" ? { purposeDescription: (applied.description || description).trim() } : {}),
        ...(hasRange && (applied.amount ?? amount) ? { amountCOP: applied.amount ?? amount } : {}),
      });
      notify("Solicitud creada. Continúa con tu validación y tu firma.");
      await Promise.all([credits.reload(), reloadDashboard()]);
      setStepView("route");
    });

  if (stepView === "requirements") {
    const remainingToday = (profileMet ? 0 : 1) + (purposeMet ? 0 : 1);
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setStepView("route")}
          title="Requisitos del crédito 2"
          subtitle={product?.name ?? "Consolidación o propósito definido"}
        />
        <div className="l-body">
          <div className="v2-cols even">
            <div className="v2-main">
              <Card>
                <div className="v2-card-head">
                  <div>
                    <span className="l-overline">Tu avance</span>
                    <div className="v2-big">
                      <strong>{met} de {totalReqs}</strong>
                      <span>cumplidos</span>
                    </div>
                  </div>
                  <Chip tone={second.eligible ? "green" : ""}>{second.eligible ? "Listo para solicitar" : "En progreso"}</Chip>
                </div>
                <p className="l-muted">
                  Adelanta 2 requisitos hoy. Los otros se cumplen con el tiempo, a medida que pagas tu primer crédito.
                </p>
                <Facts
                  items={[
                    { label: "Finalidad", value: appliedPurposeLabel || "Sin elegir" },
                    {
                      label: "Monto evaluado",
                      value: product ? cop(product.amountCOP) : "Por definir",
                      hint: product ? `${product.termMonths} meses` : undefined,
                    },
                  ]}
                />
              </Card>

              <Card>
                <div className="v2-card-head">
                  <div>
                    <h3>Hazlo hoy</h3>
                    <p className="l-small">
                      {remainingToday === 0 ? "Completaste las tareas de hoy" : `${remainingToday === 2 ? "2 tareas · 6 min" : "Te falta 1 · 5 min"}`}
                    </p>
                  </div>
                </div>
                <div className="l-stack">
                  <div className="v2-member">
                    <div className="l-row between">
                      <strong style={{ fontWeight: 500 }}>Completa tu perfil financiero</strong>
                      <StatusChip tone={profileMet ? "green" : "blue"}>{profileMet ? "Cumplido" : "Pendiente"}</StatusChip>
                    </div>
                    <p className="l-small">Ingresos, gastos y deudas · muestra tu capacidad de pago y que no tienes sobreendeudamiento.</p>
                    {!profileMet && (
                      <div className="v2-actions">
                        <Button variant="secondary" href="/app/perfil">Completar mi perfil</Button>
                      </div>
                    )}
                  </div>

                  <div className="v2-member">
                    <div className="l-row between">
                      <strong style={{ fontWeight: 500 }}>
                        {appliedPurposeLabel ? "Finalidad elegida" : "Elige para qué lo usarías"}
                      </strong>
                      <StatusChip tone={purposeMet ? "green" : "blue"}>{purposeMet ? "Elegida" : "1 min"}</StatusChip>
                    </div>
                    <p className="l-small">
                      {appliedPurposeLabel
                        ? `${appliedPurposeLabel} · Hace parte de la evaluación`
                        : "Consolidar deudas, estudio, proyecto…"}
                    </p>
                    <div className="v2-actions">
                      <button
                        type="button"
                        className="v2-mini"
                        onClick={() => {
                          setPurpose(applied.purpose);
                          setDescription(applied.description);
                          setAmount(applied.amount);
                          setPurposeSheet(true);
                        }}
                      >
                        {appliedPurposeLabel ? "Cambiar" : "Elegir finalidad"}
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            <aside className="v2-side">
              <Card>
                <div className="v2-card-head">
                  <div>
                    <h3>Se cumplen con el tiempo</h3>
                    <p className="l-small">{timeReqs.length || 3} requisitos</p>
                  </div>
                </div>
                <ul className="v2-reqs">
                  {(timeReqs.length > 0
                    ? timeReqs
                    : [
                        { code: "B1_PAY", label: "Paga al día tu crédito Servicio LUFT", met: false, detail: "Así demuestras buen comportamiento." },
                        { code: "NO_ACTIVE", label: "Termina tu crédito en curso", met: false, detail: "Solo puedes tener una solicitud o un crédito activo a la vez." },
                        { code: "STARTIF_ENABLE", label: "Habilitamos tu crédito 2", met: false, detail: "Verificamos que esté disponible para ti y te avisamos." },
                      ]
                  ).map((item) => (
                    <li key={item.code} className={item.met ? "met" : ""}>
                      <span className="mark"><Icon name={item.met ? "check" : "schedule"} size={14} /></span>
                      <span>
                        <strong>{item.label}</strong>
                        <small>{item.met ? "Cumplido" : item.detail || "Se cumple con tu avance"}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              {credits.failure && <Alert>{credits.failure}</Alert>}
              {request.failure && <Alert>{request.failure}</Alert>}

              {second.eligible && !secondOpen && (applied.purpose || purpose) && (
                <Card>
                  <Button arrow disabled={request.busy} onClick={apply}>
                    {request.busy ? "Creando solicitud…" : "Solicitar crédito 2"}
                  </Button>
                </Card>
              )}

              <p className="l-fine">Solicitarlo no garantiza su aprobación: StartIF estudia cada solicitud.</p>
            </aside>
          </div>
        </div>

        {purposeSheet && (
          <Sheet title="¿Para qué usarías el crédito 2?" onClose={() => setPurposeSheet(false)}>
            <SheetHead title="¿Para qué usarías el crédito 2?">
              Queda registrada en tu solicitud y hace parte de la evaluación.
            </SheetHead>
            <div className="v2-form">
              <Field label="Finalidad" trailing={<Icon name="keyboard_arrow_down" />}>
                <select value={purpose} onChange={(event) => setPurpose(event.target.value)}>
                  <option value="">Elige una finalidad</option>
                  {second.purposes.map((item) => (
                    <option key={item.code} value={item.code}>{item.label}</option>
                  ))}
                </select>
              </Field>
              {purpose === "OTRO" && (
                <Field label="Describe la finalidad" hint={descriptionOk ? undefined : "Escribe al menos 10 caracteres."}>
                  <input value={description} maxLength={300} onChange={(event) => setDescription(event.target.value)} />
                </Field>
              )}
              {hasRange && product && (
                <Labeled label="Monto que necesitas" hint={`Entre ${cop(product.minAmountCOP)} y ${cop(product.maxAmountCOP)}`}>
                  <MoneyInput label="Monto que necesitas" value={amount} onChange={setAmount} />
                </Labeled>
              )}
            </div>
            <Button disabled={!purpose || !descriptionOk} onClick={savePurpose}>
              Guardar finalidad
            </Button>
            <button type="button" className="l-link-button" onClick={() => setPurposeSheet(false)}>
              Cancelar
            </button>
          </Sheet>
        )}
      </Screen>
    );
  }

  return (
    <Screen className="v2-wide">
      <Header back="/app/finanzas" title="Créditos constructores" subtitle="Primero demuestras, luego avanzas." />
      <div className="l-body">
        <div className="v2-cols even">
          <div className="v2-main">
            {firstCredit ? (
              <CreditCard
                credit={firstCredit}
                index={0}
                purposeLabel={purposeLabels.get(firstCredit.purpose ?? "") ?? PURPOSE_LABEL[firstCredit.purpose ?? ""] ?? ""}
                onPrepay={() => setPrepay(firstCredit)}
              />
            ) : (
              <Card>
                <div className="v2-credit-row">
                  <span className="n">1</span>
                  <span className="l-grow">
                    <strong>Paso 1 · Crédito Servicio LUFT</strong>
                    <small>Financia tu servicio LUFT</small>
                  </span>
                  <Chip>Sin solicitar</Chip>
                </div>
                <p className="v2-lead">
                  Tu primer crédito financia el servicio LUFT y permite observar tu primer comportamiento de pago. El monto, el plazo y las cuotas son fijos y los verás antes de aceptar.
                </p>
                <Button href="/app/credito" arrow>Conocer mi primer crédito</Button>
              </Card>
            )}

            {secondCredit && (
              <CreditCard
                credit={secondCredit}
                index={1}
                purposeLabel={purposeLabels.get(secondCredit.purpose ?? "") ?? ""}
                onPrepay={() => setPrepay(secondCredit)}
              />
            )}
          </div>

          <aside className="v2-side">
            <Card>
              <div className="v2-card-head">
                <div className="l-row">
                  <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">2</span></span>
                  <div>
                    <span className="l-overline">Paso 2</span>
                    <h3>Crédito 2 · {product?.name ?? "Consolidación o propósito definido"}</h3>
                  </div>
                </div>
                <Chip tone={second.eligible ? "green" : ""} icon={second.eligible ? undefined : "lock"}>
                  {second.eligible ? "Disponible" : "Bloqueado"}
                </Chip>
              </div>
              <p className="v2-lead">
                Se abre cuando verifiquemos tu comportamiento en el crédito 1, una finalidad válida, tu capacidad disponible y que no haya sobreendeudamiento.
              </p>
              {appliedPurposeLabel && (
                <p className="l-small">
                  <strong style={{ color: "var(--l-n-900)" }}>Finalidad registrada:</strong> {appliedPurposeLabel}
                </p>
              )}
              <Facts
                items={[
                  { label: "Requisitos cumplidos", value: `${met} de ${totalReqs}` },
                  ...(product ? [{ label: "Plazo", value: `${product.termMonths} meses` }] : []),
                ]}
              />
              <Button variant="secondary" arrow onClick={() => setStepView("requirements")}>
                Ver requisitos
              </Button>
            </Card>

            {!secondOpen && (
              <Tip icon="trending_up" title="Puedes adelantar 2 requisitos hoy">
                Completa tu perfil financiero (ingresos, gastos y deudas) y elige tu finalidad para mostrar tu capacidad de pago.
              </Tip>
            )}

            <p className="l-fine">
              Nunca se aprueba solo para subir un puntaje. Solicitarlo no garantiza su aprobación: StartIF estudia cada solicitud.
            </p>
          </aside>
        </div>
      </div>
      {prepay?.loan && <PrepaySheet credit={prepay} onClose={() => setPrepay(null)} />}
    </Screen>
  );
}

function CreditCard({ credit, index, purposeLabel, onPrepay }: { credit: CreditView; index: number; purposeLabel: string; onPrepay: () => void }) {
  const [tone, label] = STAGE[credit.stage ?? ""] ?? ["blue", credit.status];
  const loan = credit.loan ?? null;
  const rows = loan?.installments ?? [];
  const paid = rows.filter(settled).length;
  const next = rows.find((row) => !settled(row));
  const overdue = rows.some((row) => row.status === "OVERDUE");
  const open = ["borrador", "solicitado", "en_estudio", "aprobado", "firmado"].includes(credit.stage ?? "");
  const name = credit.productName ?? (credit.productCode === "BUILDER_2" ? "Crédito 2" : "Crédito Servicio LUFT");
  return (
    <Card>
      <div className="v2-card-head">
        <div className="l-row">
          <span className="v2-credit-row" style={{ padding: 0 }}><span className="n">{index + 1}</span></span>
          <div>
            <span className="l-overline">Paso {index + 1}</span>
            <h3>{name}</h3>
            <p className="l-small">
              {purposeLabel || "Financia tu servicio LUFT."}
              {credit.purposeDescription ? ` · ${credit.purposeDescription}` : ""}
            </p>
          </div>
        </div>
        <StatusChip tone={tone}>{label}</StatusChip>
      </div>
      <Facts
        items={[
          { label: "Monto", value: cop(credit.amountCOP) },
          { label: "Plazo", value: `${credit.termMonths} meses` },
        ]}
      />
      {loan ? (
        <>
          <div className="l-stack" style={{ gap: 6 }}>
            <div className="l-row between">
              <span className="l-small" style={{ fontWeight: 500 }}>{paid} de {rows.length} cuotas pagadas</span>
              <span className="l-small">{next ? (overdue ? "Tienes cuotas en mora" : "Al día") : "Plan completado"}</span>
            </div>
            <Bar value={rows.length ? (paid / rows.length) * 100 : 0} tone={overdue ? "amber" : "green"} label={`Avance de pago de ${name}`} />
          </div>
          <Facts
            items={[
              { label: "Saldo de capital", value: cop(loan.outstandingBalanceCOP), hint: `De ${cop(loan.principalCOP)}` },
              next
                ? { label: "Próxima cuota", value: cop(Number(next.amountCOP) - Number(next.paidCOP)), hint: `${dueDate(next.dueDate)} · ${inDays(daysTo(next.dueDate))}` }
                : { label: "Próxima cuota", value: "—", hint: "No tienes cuotas pendientes" },
            ]}
          />
          <Fold summary={`Calendario de pagos (${rows.length} cuotas)`} open={index === 0}>
            <div className="v2-schedule">
              {rows.map((row) => {
                const [rowTone, rowLabel] = INSTALLMENT[row.status] ?? ["", row.status];
                return (
                  <div key={row.id} className={settled(row) ? "paid" : ""}>
                    <span className="seq">{settled(row) ? <Icon name="check" size={14} /> : row.sequence}</span>
                    <span>
                      <strong>{cop(row.amountCOP)}</strong>
                      <small>{dueDate(row.dueDate)}{row.principalCOP != null ? ` · capital ${cop(row.principalCOP)} + interés ${cop(row.interestCOP ?? 0)}` : ""}</small>
                    </span>
                    <StatusChip tone={rowTone}>{rowLabel}</StatusChip>
                  </div>
                );
              })}
            </div>
          </Fold>
          {next && (
            <div className="l-row" style={{ gap: 10 }}>
              <Button variant="secondary" onClick={onPrepay}>Abonar a capital</Button>
              <Button href="/app/pagar">Pagar cuota</Button>
            </div>
          )}
          {!next && <Tip tone="green" icon="check_circle" title="Crédito pagado">Terminaste tu plan de pagos. Este comportamiento queda en tu historia.</Tip>}
        </>
      ) : credit.stage === "rechazado" ? (
        <Tip tone="amber" icon="info" title="Esta solicitud no fue aprobada">Puedes revisar el detalle y tus opciones en la pantalla de tu crédito.</Tip>
      ) : credit.disbursement?.status === "PENDING" ? (
        <Tip icon="schedule" title="Aprobado: desembolso en trámite">Tu plan de pagos empieza a contar desde la fecha del giro.</Tip>
      ) : open ? (
        <Button variant="secondary" href={credit.productCode === "BUILDER_2" ? `/app/credito?solicitud=${credit.id}` : "/app/credito"} arrow>
          Continuar mi solicitud
        </Button>
      ) : null}
    </Card>
  );
}

function PrepaySheet({ credit, onClose }: { credit: CreditView; onClose: () => void }) {
  const { notify } = useLuft();
  const loan = credit.loan!;
  const [amount, setAmount] = useState<number | null>(null);
  const [mode, setMode] = useState<"REDUCE_TERM" | "REDUCE_INSTALLMENT">("REDUCE_TERM");
  const [preview, setPreview] = useState<{ savedInterestCOP: number; remainingInstallments: number } | null>(null);
  const [message, setMessage] = useState("");
  const action = useAction();

  const quote = () =>
    action.run(async () => {
      setMessage("");
      setPreview(await send("POST", `/startif/loans/${loan.id}/prepayments/quote`, { amountCOP: amount, mode }));
    });
  const confirm = () =>
    action.run(async () => {
      try {
        const result = await send<{ checkoutUrl?: string }>("POST", `/startif/loans/${loan.id}/prepayments`, { amountCOP: amount, mode });
        if (result.checkoutUrl) {
          window.location.assign(result.checkoutUrl);
          return;
        }
        notify("Abono registrado.");
        onClose();
      } catch (cause) {
        if (cause instanceof ApiError && errorCode(cause) === "configuration_required") {
          setMessage(describeError(cause));
          return;
        }
        throw cause;
      }
    });

  return (
    <Sheet title="Abonar a capital" onClose={onClose}>
      <SheetHead title="Abonar a capital">Saldo de capital: {cop(loan.outstandingBalanceCOP)}. Elige si prefieres bajar el plazo o el valor de las cuotas.</SheetHead>
      <div className="v2-form">
        <Labeled label="¿Cuánto quieres abonar?">
          <MoneyInput label="Valor del abono" value={amount} onChange={(value) => { setAmount(value); setPreview(null); }} />
        </Labeled>
        <div className="v2-choices" role="radiogroup" aria-label="Efecto del abono">
          <button type="button" className={mode === "REDUCE_TERM" ? "on" : ""} onClick={() => { setMode("REDUCE_TERM"); setPreview(null); }}>Bajar el plazo</button>
          <button type="button" className={mode === "REDUCE_INSTALLMENT" ? "on" : ""} onClick={() => { setMode("REDUCE_INSTALLMENT"); setPreview(null); }}>Bajar la cuota</button>
        </div>
      </div>
      {preview && (
        <Tip tone="green" icon="paid" title="Así quedaría tu crédito">
          Ahorras {cop(preview.savedInterestCOP)} en intereses y te quedan {preview.remainingInstallments} cuotas.
        </Tip>
      )}
      {message && <Tip tone="amber" icon="warning" title="Falta habilitar la pasarela">{message}</Tip>}
      {action.failure && <Alert>{action.failure}</Alert>}
      {!preview ? (
        <Button disabled={!amount || amount <= 0 || action.busy} onClick={quote}>{action.busy ? "Calculando…" : "Ver ahorro"}</Button>
      ) : (
        <Button disabled={action.busy} onClick={confirm}>{action.busy ? "Abriendo pago…" : "Ir a pagar el abono"}</Button>
      )}
      <button type="button" className="l-link-button" onClick={onClose}>Cancelar</button>
    </Sheet>
  );
}
