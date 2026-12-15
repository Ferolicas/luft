"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { firstName, useLuft } from "@/components/luft/shell";
import { SignaturePad } from "@/components/signature-pad";
import { Alert, Button, Card, Carousel, Celebration, Checkbox, Chip, Field, Header, Icon, Luft, Lufty, OptionCard, Screen, Sheet, Staircase, Tip } from "@/components/luft/ui";
import { api, errorMessage, money } from "@/lib/api";
import { EXPERIENCE, GOALS } from "@/lib/classification";
import { installmentsLabel, isSettled, nextInstallment, planMilestones, planSteps, statusLabel } from "@/lib/credit";
import { longDate, monthName, monthYear, shortDate, shortDateYear, type CreditExperience, type Goal } from "@/lib/journey";
import { DREAM_GOALS, FAMILY_TARGETS, isFamilyGoal, isYouthGoal, MOMENTS, type DreamCreditGoal, type FamilyTarget, type LifeMoment } from "@/lib/experience";
import { lessonXp } from "@/lib/lessons";
import type { CreditProductCode, CreditQuote } from "@/lib/types";

/** The first builder credit finances the LUFT service; amount, term and rate live in the product (API). */
const PRODUCT: CreditProductCode = "BUILDER_1";
const STEPS = 6;
const POSSIBILITIES = [
  ["vivienda", "Vivienda", "Un hogar propio", "Un buen historial puede facilitarte un crédito de vivienda."],
  ["vehiculo", "Vehículo", "Tu moto o tu carro", "Financiar un vehículo podría ser más accesible para ti."],
  ["viajes", "Viajes", "Ese viaje pendiente", "Más opciones para planear experiencias que hoy ves lejos."],
  ["emprender", "Emprendimiento", "Tu propio negocio", "El historial abre puertas cuando buscas capital para crecer."],
  ["estudios", "Estudios", "Seguir aprendiendo", "Opciones para financiar la formación que quieres."],
];
const YOUTH_POSSIBILITIES = [
  ["estudios", "Tus estudios", "Tu carrera, sin enredos", "Con historial y buenos hábitos, pedir un crédito educativo es más fácil."],
  ["emprender", "Tu emprendimiento", "Tu propio negocio", "Un historial sano y cuentas claras te abren puertas para financiarlo."],
  ["viajes", "Tus metas", "Ese viaje que sueñas", "Presupuesto, ahorro y un historial que te respalda para lograrlo."],
  ["vehiculo", "Tu movilidad", "Tu primera moto o carro", "Con buenos hábitos y un historial que empieza bien, llegas mejor preparado."],
  ["vivienda", "Tu independencia", "Tu propio espacio", "Con historial y hábitos sanos, independizarte es más fácil."],
];
const percent = (rate: number) => new Intl.NumberFormat("es-CO", { style: "percent", maximumFractionDigits: 2 }).format(rate).replace(/\s/g, "");

function Offer() {
  const router = useRouter();
  const { reload, data } = useLuft();
  const youth = isYouthGoal(data.journey.classification?.goal) || data.route?.categoryCode === "JOVEN";
  const [step, setStep] = useState(1);
  const [quote, setQuote] = useState<CreditQuote | null>(null);
  const [quoteFailure, setQuoteFailure] = useState("");
  const [dreamGoal, setDreamGoal] = useState<DreamCreditGoal>(
    data.journey.dreamCreditGoal ?? data.journey.classification?.dreamCreditGoal ?? "LIBRE_INVERSION",
  );
  const [understood, setUnderstood] = useState(false);
  const [biometric, setBiometric] = useState(false);
  const [modulesOpen, setModulesOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const loadQuote = useCallback(() => {
    setQuoteFailure("");
    api<CreditQuote>("/startif/quote", { method: "POST", body: JSON.stringify({ productCode: PRODUCT }) }).then(setQuote).catch((cause) => setQuoteFailure(errorMessage(cause)));
  }, []);
  useEffect(() => {
    loadQuote();
  }, [loadQuote]);
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const rows = quote?.installments ?? [];
  const first = rows[0];
  const last = rows.at(-1);
  const count = quote?.termMonths ?? 6;
  const decreasing = rows.length > 1 && rows.every((row, index) => index === 0 || row.amountCOP < rows[index - 1].amountCOP);
  const highest = Math.max(1, ...rows.map((row) => row.amountCOP));
  const milestones = planMilestones(count);
  const avgInstallmentCOP = quote ? Math.round(quote.totalCOP / Math.max(1, count)) : 190_000;
  const dreamItem = DREAM_GOALS.find((g) => g.value === dreamGoal) ?? DREAM_GOALS[0];

  async function continueFromStep() {
    if (!youth && step === 2) {
      setBusy(true);
      setFailure("");
      try {
        await api("/luft/dream-credit", { method: "PUT", body: JSON.stringify({ dreamCreditGoal: dreamGoal }) });
        await reload();
        setStep(3);
      } catch (cause) {
        setFailure(errorMessage(cause));
      } finally {
        setBusy(false);
      }
      return;
    }
    setStep(step + 1);
  }

  async function chooseLimitedAccess() {
    setBusy(true);
    setFailure("");
    try {
      await api("/luft/limited-access", { method: "POST", body: "{}" });
      await reload();
      router.push("/app");
    } catch (cause) {
      setFailure(errorMessage(cause));
      setBusy(false);
    }
  }

  async function accept() {
    setBusy(true); setFailure("");
    try {
      await api("/luft/consents", { method: "POST", body: JSON.stringify({ kind: "SCORE_SHARE_WITH_STARTIF", accepted: true, version: "2026-09-01" }) });
      await api("/startif/consents", { method: "POST", body: JSON.stringify({ accepted: true, version: "2026-11-23" }) });
      await api("/startif/applications", { method: "POST", body: JSON.stringify({ productCode: PRODUCT }) });
      await reload();
      if (youth) router.push("/app/credito/recibir");
    } catch (cause) { setFailure(errorMessage(cause)); setBusy(false); }
  }
  const steps = youth ? 5 : STEPS;
  const slot = (youth
    ? ["possibilities", "program", "plan", "stairs", "review"]
    : ["possibilities", "dream", "amount", "plan", "stairs", "review"])[step - 1];
  const cards = youth ? YOUTH_POSSIBILITIES : POSSIBILITIES;
  const modules = data.learning ?? [];
  const heads: Array<[React.ReactNode, React.ReactNode]> = youth ? [
    ["Construye y aprende", "Un crédito para empezar tu historial y un programa para manejar bien tu plata."],
    ["Tu crédito + tu programa", "Construyes tu historial mientras aprendes a manejar tu plata."],
    [count ? `Tu plan de ${installmentsLabel(count)}` : "Tu plan de cuotas", "Pagas más al inicio y menos al final."],
    ["Pagas y aprendes", "Cada cuota a tiempo suma a tu historial. Cada módulo, a tus hábitos."],
    ["Antes de aceptar", "Revisa tu crédito y tu programa. Todo claro."],
  ] : [
    ["Abre nuevos caminos", "Un buen historial es una inversión en tus posibilidades. Mira lo que podría facilitarte."],
    [<>¿Qué te gustaría<br />financiar?</>, "Elige tu objetivo principal."],
    [count ? `Tu plan de ${installmentsLabel(count)}` : "Tu plan de 6 cuotas", "Pensado para empezar a construir tu historial."],
    [count ? `Tu plan de ${installmentsLabel(count)}` : "Tu plan de cuotas", decreasing ? "Pagas más al inicio y menos al final." : "Un plan claro, cuota a cuota."],
    ["Construye tu historial", "Cada cuota pagada a tiempo es un escalón más hacia un historial sólido."],
    ["Antes de aceptar", "Revisa tu plan. Todo claro, sin letra pequeña."],
  ];
  const head = heads[step - 1];
  const needsQuote = youth ? step >= 2 : step >= 3;
  return (
    <Screen>
      <Header back={step === 1 ? "/app" : true} onBack={step === 1 ? undefined : () => setStep(step - 1)} progress={(step / steps) * 100} step={`Paso ${step} de ${steps}`} title={head[0]} subtitle={head[1]} />
      <div className="l-body">
        {slot === "possibilities" && <>
          <Carousel label="Lo que un buen historial podría facilitarte">{cards.map(([art, kind, title, text]) => (
            // eslint-disable-next-line @next/next/no-img-element
            <article className="l-poscard" key={art}><div className="art"><img src={`/luft/posibilidad-${art}.svg`} alt="" /></div><div className="copy"><span className="l-overline">{kind}</span><h3>{title}</h3><p className="l-small">{text}</p></div></article>
          ))}</Carousel>
          {youth ? (
            <Card className="tight">
              <strong style={{ fontSize: 14, fontWeight: 500 }}>Lo que recibes</strong>
              <div className="l-pillars">
                <div className="l-pillar">
                  <span className="head"><span className="ico"><Icon name="trending_up" size={16} /></span>Tu historial</span>
                  <small>{quote ? `Crédito de ${money(quote.amountCOP)} en ${installmentsLabel(count)}` : "Según la cotización de tu crédito"}</small>
                </div>
                <div className="l-pillar">
                  <span className="head"><span className="ico"><Icon name="school" size={16} /></span>Tu formación</span>
                  <small>{modules.length > 0 ? `Programa de ${modules.length} módulos incluido` : "Programa de Aprender incluido"}</small>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="tight">
              <strong style={{ fontWeight: 500 }}>Paso a paso, así se construye</strong>
              <div className="l-steps3">
                <div><span><Lufty width={26} motion="hop soft" /></span><strong>Hoy</strong><small>Tu punto de<br />partida</small></div>
                <div><span><Icon name="check" size={16} /></span><strong>Mes a mes</strong><small>Cada pago a<br />tiempo suma</small></div>
                <div><span><Icon name="flag" size={16} /></span><strong>Con el tiempo</strong><small>Más<br />posibilidades</small></div>
              </div>
            </Card>
          )}
          <p className="l-fine">{youth ? <>Crédito sujeto a la evaluación de <Luft />. Pagar a tiempo construye tu historial; los atrasos lo afectan.</> : "Son ejemplos, no promesas. El acceso a un crédito depende de cada entidad y de tu situación."}</p>
        </>}
        {slot === "dream" && <>
          <div className="l-stack" style={{ gap: 10 }} role="radiogroup" aria-label="¿Qué te gustaría financiar?">
            {DREAM_GOALS.map((item) => (
              <OptionCard
                key={item.value}
                icon={item.icon}
                title={item.title}
                description={item.text}
                selected={dreamGoal === item.value}
                onSelect={() => setDreamGoal(item.value)}
              />
            ))}
          </div>
          <p className="l-fine" style={{ fontWeight: 500, color: "var(--l-n-600)", marginTop: 4 }}>
            No es una solicitud. Puedes cambiarla después.
          </p>
        </>}
        {/* Sin la cotización del producto no se puede seguir: se explica y se ofrece reintentar. */}
        {needsQuote && !quote && quoteFailure && <><Alert>No pudimos consultar las condiciones de tu crédito. {quoteFailure}</Alert><button type="button" className="l-link-button" onClick={loadQuote}>Reintentar</button></>}
        {needsQuote && !quote && !quoteFailure && <p className="l-muted" role="status" style={{ padding: "32px 0", textAlign: "center" }}>Consultando las condiciones de tu plan…</p>}
        {slot === "program" && quote && <>
          <Card className="l-center">
            <span className="l-small" style={{ letterSpacing: ".04em" }}>Tu crédito <Luft /></span>
            <div className="l-big-number">{money(quote.amountCOP)}</div>
            <div className="l-facts" style={{ width: "100%" }}>
              <div>Plazo<strong>{count}</strong>{count === 1 ? "mes" : "meses"}</div>
              <div>Módulos<strong>{modules.length || "—"}</strong>incluidos</div>
              <div>Reporte<strong>Mensual</strong>a centrales</div>
            </div>
            <p className="l-muted">En {installmentsLabel(count)}, con {modules.length > 0 ? `${modules.length} módulos` : "los módulos"} de educación financiera incluidos en tu crédito.</p>
          </Card>
          <section className="l-stack" style={{ gap: 12 }}>
            <strong style={{ fontSize: 18, fontWeight: 500 }}>Tu programa incluye</strong>
            {modules.length === 0 ? <p className="l-muted">Los módulos se publican en Aprender. Esta oferta no inventa un temario.</p> : <ul className="l-checks">{modules.slice(0, 3).map((item) => <li key={item.id}><Icon name="check_circle" /><span>{item.title} · {item.lessons.length} lecciones</span></li>)}</ul>}
            {modules.length > 0 && <button type="button" className="l-link-button" style={{ alignSelf: "flex-start" }} onClick={() => setModulesOpen(true)}>Ver los {modules.length} módulos</button>}
          </section>
          {modulesOpen && (
            <Sheet title={`Los ${modules.length} módulos del programa`} onClose={() => setModulesOpen(false)}>
              <div className="l-sheet-title"><h2>Los {modules.length} módulos del programa</h2><button type="button" className="l-round light" aria-label="Cerrar módulos" onClick={() => setModulesOpen(false)}><Icon name="close" /></button></div>
              <p className="l-muted">Se desbloquean a medida que avanzas y subes de nivel.</p>
              <div className="l-list" style={{ margin: "0 -16px" }}>
                {modules.map((item, idx) => (
                  <div key={item.id}>
                    <span className="l-icon-box"><Icon name={(["account_balance", "receipt_long", "speed", "account_balance_wallet", "credit_card"] as const)[idx % 5]} size={20} /></span>
                    <span className="l-grow"><strong>{item.title}</strong><small>{item.lessons.length} lecciones · {item.durationMin} min</small></span>
                    <Icon name="chevron_right" />
                  </div>
                ))}
              </div>
              <Button onClick={() => setModulesOpen(false)}>Listo</Button>
            </Sheet>
          )}
        </>}
        {slot === "amount" && quote && <>
          <Card className="l-center">
            <span className="l-small" style={{ letterSpacing: ".08em", fontWeight: 500 }}>Tu plan con Startif</span>
            <div className="l-big-number">{money(quote.amountCOP)}</div>
            <p className="l-muted" style={{ textWrap: "balance" }}>
              Total a pagar en {installmentsLabel(count)}: {money(quote.totalCOP)}. Lo financia Startif, aliado de LUFT.
            </p>
            <div className="l-facts" style={{ width: "100%" }}>
              <div>Plazo<strong>{count}</strong>{count === 1 ? "mes" : "meses"}<span className="viz bars" aria-hidden="true">{Array.from({ length: Math.max(12, count) }, (_, index) => <i key={index} className={index < count ? "on" : ""} />)}</span></div>
              <div>Cuota<strong>{money(avgInstallmentCOP)}</strong>al mes<span className="viz blocks" aria-hidden="true"><i /><i /><i /></span></div>
              <div>Reporte<strong>Mensual</strong>a centrales<span className="viz line" aria-hidden="true"><svg viewBox="0 0 78 22" preserveAspectRatio="none" fill="none"><path d="M1 19l22-4 20 2 33-12v17H1z" fill="#35c77a" fillOpacity=".14" /><path d="M1 19l22-4 20 2 33-12" stroke="#35c77a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg></span></div>
            </div>
          </Card>
          <Tip lufty title="Cómo funciona">Cada cuota pagada a tiempo se reporta a las centrales de riesgo y fortalece tu historial.</Tip>
        </>}
        {slot === "plan" && quote && first && last && <>
          <Card>
            <div>
              <span className="l-overline" style={{ letterSpacing: ".08em" }}>TU PLAN DE PAGOS</span>
              <h2 className="l-plan-title">{decreasing ? `${installmentsLabel(count)} decrecientes` : installmentsLabel(count)}</h2>
              <p className="l-muted" style={{ marginTop: 6 }}>{decreasing ? "Bajan cada mes. " : ""}La primera se paga el {shortDateYear(first.dueDate)} y la última en {monthYear(last.dueDate)}.</p>
            </div>
            <ol className="l-plan-bars">{rows.map((row, index) => (
              <li key={row.sequence} className={index === 0 ? "first" : ""}><span>{monthName(row.dueDate)}</span><span className="track"><i style={{ width: `calc((100% - 92px) * ${(row.amountCOP / highest).toFixed(4)})` }} /><strong>{money(row.amountCOP)}</strong></span></li>
            ))}</ol>
          </Card>
          {decreasing && <div className="l-why"><span><Icon name="trending_up" /></span><div><strong>¿Por qué pagas más al inicio?</strong><p>Pagar más en los primeros meses muestra a los bancos que puedes cumplir con pagos altos.</p></div></div>}
          {!youth && <p className="l-fine" style={{ fontSize: 11 }}>*Valores de ejemplo. Verás las cuotas finales antes de firmar.</p>}
        </>}
        {slot === "stairs" && quote && first && <Card>
          <div><span className="l-overline">TU PLAN</span><div style={{ fontSize: 18, fontWeight: 500 }}>{count} escalones, uno por mes</div></div>
          <Staircase full steps={planSteps(count, 0, 1)} callout={{ overline: "EMPIEZA AQUÍ", text: `Cuota 1 · ${shortDate(first.dueDate)}` }} goal="Meta" label={`Escalera de ${installmentsLabel(count)}: empiezas en la cuota 1 y la meta es la cuota ${count}`} />
          <hr className="l-divider" />
          <ul className="l-milestones">
            {milestones.constancy && (
              <li>
                <span className="l-icon-box amber"><Icon name="workspace_premium" /></span>
                <span className="l-grow">
                  <strong>Cuota {milestones.constancy} · Constancia</strong>
                  <small>{youth ? `${milestones.constancy} pagos a tiempo y tus primeros módulos` : `${milestones.constancy} pagos seguidos a tiempo`}</small>
                </span>
                <Chip tone="violet">Medalla</Chip>
              </li>
            )}
            {milestones.review && (
              <li>
                <span className="l-icon-box violet"><Icon name="local_fire_department_fill" /></span>
                <span className="l-grow">
                  <strong>Cuota {milestones.review} · Racha de {milestones.review} meses</strong>
                  <small>{milestones.review} pagos al día, sin interrupciones</small>
                </span>
                <Chip tone="violet">Racha</Chip>
              </li>
            )}
            <li>
              <span className="l-icon-box green"><Icon name="flag" /></span>
              <span className="l-grow">
                <strong>Cuota {milestones.goal} · Plan completado</strong>
                <small>{milestones.goal} de {milestones.goal} pagos a tiempo</small>
              </span>
              <Chip tone="violet">Medalla</Chip>
            </li>
          </ul>
        </Card>}
        {slot === "review" && quote && first && (youth ? <>
          <Card>
            <div className="l-row"><span className="l-icon-box"><Icon name="account_balance_wallet" /></span><span><strong style={{ fontWeight: 500 }}>{quote.product.name}</strong><span className="l-small" style={{ display: "block" }}>{quote.product.purpose}</span></span></div>
            <div className="l-kv">
              <div>Monto<strong className="blue">{money(quote.amountCOP)}</strong></div>
              <div>Plazo<strong>{installmentsLabel(count)} mensuales</strong></div>
              <div>Primera cuota<strong>{money(quote.firstInstallmentCOP)}</strong></div>
              <div>Última cuota<strong>{money(quote.lastInstallmentCOP)}</strong></div>
              <div>Tasa de interés<strong>{percent(quote.monthlyRate)} mensual</strong></div>
              <div>Intereses del plan<strong>{money(quote.totalInterestCOP)}</strong></div>
              <div>Total a pagar<strong>{money(quote.totalCOP)}</strong></div>
              <div>Fecha de la primera cuota*<strong>{longDate(first.dueDate)}</strong></div>
              <div>Reporte a centrales<strong>Cada mes</strong></div>
              <div>Programa<strong>{modules.length > 0 ? `${modules.length} módulos incluidos` : "Módulos de Aprender"}</strong></div>
            </div>
          </Card>
          <Tip tone="amber" icon="warning" title="Es un crédito real">Debes pagar cada cuota. Los atrasos se reportan y pueden bajar tu puntaje.</Tip>
          <Checkbox checked={understood} onChange={setUnderstood} row>Entiendo que debo pagar cada cuota a tiempo y autorizo compartir mi diagnóstico con StartIF para estudiar la solicitud.</Checkbox>
          <Checkbox checked={biometric} onChange={setBiometric} row>Autorizo usar la imagen de mi rostro y de mi documento solo para validar mi identidad. Son datos sensibles y no estoy obligado a autorizarlos, pero sin esa validación no se puede estudiar el crédito.</Checkbox>
          <p className="l-fine">*{quote.note} La solicitud no implica aprobación; verás el plan definitivo antes de firmar.</p>
        </> : <>
          <Card>
            <div className="l-row">
              <span className="l-icon-box"><Icon name={dreamItem.icon} size={24} /></span>
              <span className="l-grow">
                <strong style={{ fontWeight: 500, fontSize: 16 }}>Plan de {installmentsLabel(count)}</strong>
                <span className="l-small" style={{ display: "block" }}>Financiado por Startif, aliado de LUFT</span>
              </span>
            </div>
            <div className="l-kv">
              <div>Valor del plan<strong className="blue">{money(quote.amountCOP)}</strong></div>
              <div>Plazo<strong>{count} meses</strong></div>
              <div>Cuota mensual*<strong>{money(avgInstallmentCOP)}</strong></div>
              <div>Primera cuota<strong>{shortDateYear(first.dueDate)}</strong></div>
              <div>Total a pagar*<strong>{money(quote.totalCOP)}</strong></div>
            </div>
          </Card>
          <Tip tone="amber" icon="warning" title="Es una financiación real de Startif">Debes pagar cada cuota. Los atrasos se reportan y pueden bajar tu score.</Tip>
          <Checkbox checked={understood} onChange={setUnderstood} row>Entiendo que debo pagar cada cuota a tiempo.</Checkbox>
          <p className="l-fine" style={{ fontWeight: 500, color: "var(--l-n-600)" }}>*Valores de ejemplo. Antes de firmar verás la tasa y el total final de Startif.</p>
        </>)}
        {failure && <Alert>{failure}</Alert>}
      </div>
      <div className="l-footer">
        {step < steps ? (
          <>
            <Button arrow disabled={busy || (needsQuote && !quote)} onClick={() => void continueFromStep()}>
              {(youth ? ["Ver mi oferta", "Ver mi plan de pago", "Continuar", "Continuar"] : ["Empezar a construirlo", "Continuar", "Ver mi plan de pago", "Continuar", "Continuar"])[step - 1]}
            </Button>
            {!youth && slot === "amount" && (
              <Button variant="secondary" disabled={busy} onClick={() => void chooseLimitedAccess()}>
                Continuar con acceso limitado
              </Button>
            )}
          </>
        ) : youth ? (
          <>
            <Button onClick={accept} disabled={!quote || !understood || !biometric || busy}>
              {busy ? "Creando tu solicitud…" : "Aceptar mi crédito y programa"}
            </Button>
            <Button variant="secondary" href="/app">Ahora no, seguir explorando</Button>
          </>
        ) : (
          <>
            <Button onClick={accept} disabled={!quote || !understood || busy}>
              {busy ? "Creando tu solicitud…" : "Aceptar mi plan"}
            </Button>
            <Link href="/app" className="l-link" style={{ fontSize: 12, textAlign: "center", padding: "6px 0" }}>
              Ahora no, seguir explorando
            </Link>
          </>
        )}
        {slot === "amount" && <small>Financiación de Startif, sujeta a su evaluación.</small>}
        {slot === "program" && <small>Crédito sujeto a la evaluación de <Luft /></small>}
      </div>
    </Screen>
  );
}

function Application() {
  const { data, reload } = useLuft();
  const credit = data.credit!;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [challenge, setChallenge] = useState("");
  const [signature, setSignature] = useState("");
  const [accepted, setAccepted] = useState(false);
  async function run(action: () => Promise<string | void>) { setBusy(true); setFailure(""); setMessage(""); try { const text = await action(); if (text) setMessage(text); await reload(); } catch (cause) { setFailure(errorMessage(cause)); await reload(); } finally { setBusy(false); } }
  const kyc = () => run(async () => { const result = await api<{ verificationUrl?: string }>(`/startif/applications/${credit.id}/kyc`, { method: "POST" }); if (result.verificationUrl) { window.location.assign(result.verificationUrl); return; } return "Validación iniciada. Te avisaremos cuando cambie su estado."; });
  const otp = () => run(async () => { const result = await api<{ challengeId: string }>(`/startif/applications/${credit.id}/signature-otp`, { method: "POST" }); setChallenge(result.challengeId); return "Enviamos el código de firma al correo de tu cuenta."; });
  const sign = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!signature) return setFailure("Dibuja tu firma antes de continuar."); const code = new FormData(event.currentTarget).get("code"); void run(async () => { await api(`/startif/applications/${credit.id}/sign`, { method: "POST", body: JSON.stringify({ signatureData: signature, challengeId: challenge, code, accepted: true }) }); return "Pagaré firmado. Tu solicitud pasó a revisión."; }); };
  const kycStatus = credit.kycProcesses?.[0]?.status;
  const needsKyc = ["PENDING_KYC", "CONFIGURATION_REQUIRED"].includes(credit.status);
  const needsSignature = credit.status === "PENDING_SIGNATURE";
  const stage = needsKyc ? 1 : needsSignature ? 2 : 3;
  const steps = [["Solicitud creada", "Recibimos tu solicitud"], ["Validación de identidad", kycStatus ? statusLabel(kycStatus) : "Confirma que eres tú"], ["Firma del pagaré", "Firma electrónica con código"], ["Revisión y desembolso", "Te avisamos en tiempo real"]];
  return (
    <Screen>
      <Header back="/app" title="Tu solicitud" subtitle={`${money(credit.amountCOP)} en ${installmentsLabel(credit.termMonths)}`} />
      <div className="l-body">
        <Card>
          <div className="l-row between"><strong style={{ fontWeight: 500 }}>Estado</strong><Chip tone={credit.status === "REJECTED" ? "red" : "blue"} dot>{statusLabel(credit.status)}</Chip></div>
          <div className="l-list" style={{ margin: "0 -16px" }}>{steps.map(([title, text], index) => <div key={title}><span className={`l-lesson-num ${index < stage ? "done" : ""}`}>{index < stage ? <Icon name="check" size={16} /> : index + 1}</span><span className="l-grow"><strong>{title}</strong><small>{text}</small></span>{index === stage && <Chip tone="blue">Ahora</Chip>}</div>)}</div>
        </Card>
        {message && <Alert type="success">{message}</Alert>}
        {failure && <Alert>{failure}</Alert>}
        {credit.status === "CONFIGURATION_REQUIRED" && <Tip tone="amber" icon="warning" title="Validación pendiente de habilitar">El proveedor de verificación de identidad aún no está conectado. Tu solicitud queda guardada y podrás continuar apenas lo esté.</Tip>}
        {needsSignature && <Card as="div">
          <div><strong style={{ fontWeight: 500 }}>Firma tu pagaré</strong><p className="l-muted" style={{ marginTop: 4 }}>Guardamos los trazos, el dispositivo, el documento íntegro y el código como evidencia de tu firma.</p></div>
          {!challenge ? <Button onClick={otp} disabled={busy}>Solicitar código de firma</Button> : <form className="l-stack" onSubmit={sign}>
            <SignaturePad onChange={setSignature} />
            <Field label="Código de firma"><input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></Field>
            <Checkbox checked={accepted} onChange={setAccepted} required>Acepto firmar electrónicamente el pagaré y declaro que revisé su contenido.</Checkbox>
            <Button type="submit" disabled={busy || !accepted}>Firmar y enviar a revisión</Button>
          </form>}
        </Card>}
        {!needsKyc && !needsSignature && credit.status !== "REJECTED" && <Tip lufty title="Estamos revisando tu solicitud">Cada cambio se registra y te llega en tiempo real. No tienes que hacer nada más por ahora.</Tip>}
        {credit.status === "REJECTED" && <Tip lufty title="Esta vez no fue posible">Sigue construyendo hábitos con LUFT: completa tu perfil financiero y las lecciones para volver a intentarlo más adelante.</Tip>}
      </div>
      <div className="l-footer">{needsKyc ? <Button arrow onClick={kyc} disabled={busy}>{busy ? "Abriendo…" : "Validar mi identidad"}</Button> : <Button variant="secondary" href="/app">Volver a mi inicio</Button>}</div>
    </Screen>
  );
}

function Loan() {
  const { user, data } = useLuft();
  const credit = data.credit!; const loan = credit.loan!;
  const key = `luft_loan_welcome_${loan.id}`;
  const [welcome, setWelcome] = useState(false);
  useEffect(() => { try { setWelcome(!localStorage.getItem(key)); } catch { /* sin almacenamiento */ } }, [key]);
  const dismiss = () => { try { localStorage.setItem(key, "1"); } catch { /* sin almacenamiento */ } setWelcome(false); };
  const next = nextInstallment(credit);
  const youth = isYouthGoal(data.journey.classification?.goal) || data.route?.categoryCode === "JOVEN";
  const levelSpan = Math.max(1, data.progress.nextLevelXp - data.progress.floorXp);
  const shareAchievement = () => {
    const text = `Acabo de activar mi plan en LUFT para construir mi historial financiero.`;
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: "LUFT", text }).catch(() => undefined);
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text).catch(() => undefined);
    }
  };
  if (welcome) return (
    <Celebration
      badge="Insignia desbloqueada: Primer paso"
      title={`¡Lo lograste, ${firstName(user.fullName)}!`}
      text={`Tu plan de ${money(loan.principalCOP)} con Startif está activo. Hoy empieza tu camino para construir historial.`}
      duoStats={[
        { label: "NIVEL", value: data.progress.level, icon: "verified_user_fill", tone: "blue" },
        { label: "1ª CUOTA", value: loan.installments[0] ? shortDate(loan.installments[0].dueDate) : "—", icon: "calendar_today", tone: "amber" },
      ]}
      barLabel={`Nivel ${data.progress.level} → Nivel ${data.progress.level + 1}`}
      barText={`${data.progress.xp} / ${data.progress.nextLevelXp} XP`}
      barValue={((data.progress.xp - data.progress.floorXp) / levelSpan) * 100}
      next={{ label: "TU PRIMERA MISIÓN", text: `Una lección de 3 minutos · +${lessonXp(data.progress)} XP`, icon: "school" }}
    >
      <Button variant="white" arrow href={youth ? "/app/aprender" : "/app"} onClick={dismiss}>
        {youth ? "Empezar a aprender" : "Ir a mi inicio"}
      </Button>
      <button type="button" className="l-share-foot" onClick={shareAchievement}>
        <Icon name="ios_share" size={14} />
        <span>Compartir mi logro</span>
      </button>
    </Celebration>
  );
  return (
    <Screen className="d-wide">
      <Header back="/app" title={next ? "Tu plan con Startif" : "Tu crédito LUFT"} subtitle={`${data.progress.installmentsPaid} de ${installmentsLabel(loan.installments.length)} pagadas`} />
      <div className="l-body">
        <Card className="l-center"><span className="l-small">Saldo pendiente</span><div className="l-big-number">{money(loan.outstandingBalanceCOP)}</div><span className="l-small">de {money(loan.principalCOP)}</span></Card>
        <Card className="flush"><div className="l-list">{loan.installments.map((row) => <div key={row.id}><span className={`l-lesson-num ${isSettled(row) ? "done" : ""}`}>{isSettled(row) ? <Icon name="check" size={16} /> : row.sequence}</span><span className="l-grow"><strong>Cuota {row.sequence} · {money(row.amountCOP)}</strong><small>Vence el {longDate(row.dueDate)}</small></span><Chip tone={row.status === "PAID" ? "green" : row.status === "OVERDUE" ? "red" : row.id === next?.id ? "blue" : ""} dot>{statusLabel(row.status)}</Chip></div>)}</div></Card>
      </div>
      <div className="l-footer">{next ? <Button href="/app/pagar">Pagar cuota {next.sequence}</Button> : <Button variant="secondary" href="/app/historial">Ver mi historial</Button>}</div>
    </Screen>
  );
}

/** People who registered without the guided start answer the two questions here. */
function Classify() {
  const router = useRouter();
  const { reload } = useLuft();
  const [goal, setGoal] = useState<Goal | null>(null);
  const [failure, setFailure] = useState("");
  const youth = isYouthGoal(goal);
  const family = isFamilyGoal(goal);
  async function save(creditExperience: CreditExperience) {
    setFailure("");
    try { await api("/luft/classification", { method: "PUT", body: JSON.stringify({ goal, creditExperience }) }); await reload(); } catch (cause) { setFailure(errorMessage(cause)); }
  }
  async function saveMoment(lifeMoment: LifeMoment) {
    setFailure("");
    try { await api("/luft/classification", { method: "PUT", body: JSON.stringify({ goal, creditExperience: "NONE", lifeMoment }) }); await reload(); } catch (cause) { setFailure(errorMessage(cause)); }
  }
  async function saveFamilyTarget(familyTarget: FamilyTarget) {
    setFailure("");
    try {
      await api("/luft/classification", { method: "PUT", body: JSON.stringify({ goal, creditExperience: "NONE", familyTarget }) });
      await reload();
      router.push("/app/familia");
    } catch (cause) {
      setFailure(errorMessage(cause));
    }
  }
  return (
    <Screen>
      <Header
        back={goal ? true : "/app"}
        onBack={goal ? () => setGoal(null) : undefined}
        progress={goal ? 100 : 50}
        step={`Pregunta ${goal ? 2 : 1} de 2`}
        title={goal ? (family ? "¿A quién quieres acompañar?" : youth ? "¿En qué momento estás hoy?" : "¿Tienes o has tenido créditos a tu nombre?") : <>¿Qué te gustaría lograr con <Luft />?</>}
        subtitle={goal && family ? "Así armamos el plan de tu hogar." : "Así adaptamos tu camino antes de mostrarte tu plan."}
      />
      <div className="l-body">
        <div className="l-stack" role="radiogroup" aria-label={family ? "A quién quieres acompañar" : youth ? "Tu momento" : "Opciones"}>
          {goal
            ? family
              ? FAMILY_TARGETS.map((item) => <OptionCard key={item.value} icon={item.icon} title={item.title} description={item.text} selected={false} onSelect={() => void saveFamilyTarget(item.value)} />)
              : youth
                ? MOMENTS.map((item) => <OptionCard key={item.value} icon={item.icon} title={item.title} description={item.text} selected={false} onSelect={() => void saveMoment(item.value)} />)
                : EXPERIENCE.map((item) => <OptionCard key={item.value} icon={item.icon} title={item.title} description={item.text} selected={false} onSelect={() => void save(item.value)} />)
            : GOALS.map((item) => <OptionCard key={item.value} icon={item.icon} title={item.title} description={item.text} selected={false} onSelect={() => setGoal(item.value)} />)}
        </div>
        {failure && <Alert>{failure}</Alert>}
      </div>
      <div className="l-footer"><small>Toca una opción para continuar</small></div>
    </Screen>
  );
}

export default function CreditPage() {
  const { data } = useLuft();
  if (!data.credit && !data.profile.archetype) return <Classify />;
  if (!data.credit) return <Offer />;
  return data.credit.loan ? <Loan /> : <Application />;
}
