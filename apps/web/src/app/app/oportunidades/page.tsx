"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLuft } from "@/components/luft/shell";
import { UnlockAccess } from "@/components/luft/unlock-access";
import { Alert, Button, Card, Celebration, Chip, Field, Header, Icon, MoneyInput, Screen, Tip } from "@/components/luft/ui";
import { Labeled } from "@/components/luft/v2/household";
import { ConfirmSheet, Empty, Facts, ListRow, PageState, StatusChip } from "@/components/luft/v2/kit";
import { AuthorizeSheet, PRESENTATION, ResultCard } from "@/components/luft/v2/matching";
import { api } from "@/lib/api";
import { isLimitedSenior } from "@/lib/experience";
import { cop, fmtDate, fmtDateTime, plural, send, useAction, useResource } from "@/lib/v2/api";
import type { MatchHistory, MatchingView, MatchResult, Presentation, RunView } from "@/lib/v2/types";

type SubView = "main" | "presentations" | "history";

const readinessHref = (item: { code: string; href: string }) => (item.code === "ARCHETYPE" ? "/app/ruta" : item.href);

function presentationStep(status: Presentation["status"]): number {
  if (status === "APROBADA" || status === "RECHAZADA" || status === "DESISTIDA" || status === "REVOCADA") return 3;
  if (status === "PRESENTADA") return 2;
  return 1;
}

export default function OpportunitiesPage() {
  const router = useRouter();
  const { data: luftData, notify, reload: reloadDashboard } = useLuft();
  const limited = isLimitedSenior(luftData);
  const latest = useResource<MatchingView>("/matching");
  const presentations = useResource<{ items: Presentation[] }>("/matching/presentations");
  const history = useResource<MatchHistory>("/matching/history");
  const [subView, setSubView] = useState<SubView>("main");
  const [amount, setAmount] = useState<number | null>(null);
  const [term, setTerm] = useState("");
  const [past, setPast] = useState<RunView | null>(null);
  const [authorizing, setAuthorizing] = useState<MatchResult | null>(null);
  const [presented, setPresented] = useState<Presentation | null>(null);
  const [revoking, setRevoking] = useState<Presentation | null>(null);
  const run = useAction();
  const action = useAction();
  const data = latest.data;

  if (limited) {
    return (
      <UnlockAccess
        variant="dream"
        dreamGoal={luftData.journey.dreamCreditGoal ?? luftData.journey.classification?.dreamCreditGoal}
        onClose={() => router.push("/app")}
      />
    );
  }

  if (!data) {
    return <PageState title="Oportunidades" back="/app" failure={latest.failure} onRetry={latest.reload} label="Revisando tus oportunidades…" />;
  }

  const { readiness } = data;
  const view = past ?? data;
  const declared = readiness.declared;
  const declaredCount = [declared.birthDate, declared.city, declared.department, declared.activityStartDate].filter(Boolean).length;
  const termValue = Number(term);
  const termValid = term === "" || (Number.isInteger(termValue) && termValue >= 1 && termValue <= 360);
  const tracked = presentations.data?.items ?? [];
  const historyItems = history.data?.items ?? [];

  const refresh = async () => {
    await Promise.all([latest.reload(), presentations.reload(), history.reload()]);
    if (past?.run) setPast(await api<RunView>(`/matching/runs/${past.run.id}`));
  };

  const execute = () =>
    run.run(async () => {
      const result = await send<RunView>("POST", "/matching/run", {
        ...(amount ? { requestedAmountCOP: amount } : {}),
        ...(term ? { requestedTermMonths: termValue } : {}),
      });
      latest.setData({ ...result, readiness });
      setPast(null);
      notify(`Evaluamos ${plural(result.run?.productsEvaluated ?? 0, "producto", "productos")} con las políticas vigentes.`);
      void history.reload();
      void presentations.reload();
      void reloadDashboard();
    });

  const openRun = (id: string) =>
    action.run(async () => {
      if (id === data.run?.id) {
        setPast(null);
      } else {
        setPast(await api<RunView>(`/matching/runs/${id}`));
      }
      setSubView("main");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

  const revoke = () =>
    action.run(async () => {
      const next = await send<Presentation>("POST", `/matching/results/${revoking!.resultId}/revoke`);
      setRevoking(null);
      notify(next.status === "DESISTIDA" ? "Desististe del proceso." : "Autorización revocada.");
      await refresh();
    });

  if (presented) {
    return (
      <Celebration
        badge="Perfil presentado"
        title="¡Perfil presentado!"
        text={`${presented.institution.name} ya tiene tu perfil para estudiar tu solicitud de ${presented.product.name}.`}
        stats={[
          { label: "Entidad", value: presented.institution.name, icon: "account_balance" },
          { label: "Producto", value: presented.product.name, icon: "workspace_premium" },
        ]}
        next={{
          label: "La entidad lo estudia",
          text: "Puede contactarte para pedirte más información. Verás su decisión en Mis presentaciones.",
          icon: "schedule",
        }}
      >
        <Button variant="white" onClick={() => setPresented(null)}>
          Volver a Oportunidades
        </Button>
      </Celebration>
    );
  }

  if (subView === "presentations") {
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setSubView("main")}
          title="Mis presentaciones"
          subtitle="Lo que autorizaste y qué decidió cada entidad"
        />
        <div className="l-body">
          {presentations.failure && <Alert>{presentations.failure}</Alert>}
          {tracked.length === 0 ? (
            <div className="l-stack">
              <Card>
                <Empty title="Aún no has presentado tu perfil">
                  Cuando autorices presentarlo a una entidad, aquí verás qué compartiste y qué decidió.
                </Empty>
              </Card>
              <Card>
                <div className="v2-card-head">
                  <div>
                    <h3>Qué verás aquí</h3>
                    <p className="l-small">Cada presentación pasa por 3 pasos</p>
                  </div>
                </div>
                <div className="l-row" style={{ gap: 8 }}>
                  <Chip>1. Presentado</Chip>
                  <Chip>2. En revisión</Chip>
                  <Chip>3. Decisión</Chip>
                </div>
                <hr className="l-divider" />
                <div className="l-stack" style={{ gap: 8 }}>
                  <div className="l-row between">
                    <StatusChip tone="blue">En revisión</StatusChip>
                    <span className="l-small">La entidad está revisando tu perfil.</span>
                  </div>
                  <div className="l-row between">
                    <StatusChip tone="green">Aprobada</StatusChip>
                    <span className="l-small">La entidad te contactará para continuar.</span>
                  </div>
                  <div className="l-row between">
                    <StatusChip tone="">No aprobada</StatusChip>
                    <span className="l-small">La entidad no aprobó tu solicitud esta vez.</span>
                  </div>
                </div>
              </Card>
            </div>
          ) : (
            <div className="l-stack">
              {tracked.map((item) => {
                const stepNum = presentationStep(item.status);
                const finished = stepNum === 3;
                return (
                  <Card key={item.id}>
                    <div className="v2-card-head">
                      <div>
                        <h3>{item.institution.name}</h3>
                        <p className="l-small">{item.product.name}</p>
                      </div>
                      <StatusChip tone={PRESENTATION[item.status]}>{item.statusLabel}</StatusChip>
                    </div>
                    <div className="l-row between">
                      <span className="l-small">{finished ? "Proceso terminado" : `Paso ${stepNum} de 3`}</span>
                      <span className="l-small">Presentado el {fmtDate(item.authorizedAt)}</span>
                    </div>
                    <div className="l-row" style={{ gap: 6 }}>
                      <Chip tone={stepNum >= 1 ? "green" : ""}>Presentado</Chip>
                      <Chip tone={stepNum >= 2 ? (finished ? "green" : "blue") : ""}>En revisión</Chip>
                      <Chip tone={finished ? (item.status === "APROBADA" ? "green" : "amber") : ""}>Decisión</Chip>
                    </div>
                    {item.status === "APROBADA" && (
                      <p className="l-small">
                        Aprobado: {item.approvedAmountCOP != null ? cop(item.approvedAmountCOP) : "monto por confirmar"}
                        {item.approvedTermMonths ? ` a ${item.approvedTermMonths} meses` : ""}.
                      </p>
                    )}
                    {item.decisionReason && item.status !== "APROBADA" && (
                      <p className="l-small">Motivo: {item.decisionReason}</p>
                    )}
                    <p className="l-small">Compartiste perfil y datos declarados.</p>
                    {item.canRevoke && (
                      <button type="button" className="v2-mini danger" onClick={() => setRevoking(item)}>
                        {item.status === "PRESENTADA" ? "Desistir" : "Revocar"}
                      </button>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
        {revoking && (
          <ConfirmSheet
            title={revoking.status === "PRESENTADA" ? "¿Desistir de este proceso?" : "¿Revocar esta autorización?"}
            confirm={revoking.status === "PRESENTADA" ? "Sí, desistir" : "Sí, revocar"}
            danger
            busy={action.busy}
            failure={action.failure}
            onClose={() => setRevoking(null)}
            onConfirm={revoke}
          >
            <p>
              {revoking.status === "PRESENTADA"
                ? `${revoking.institution.name} ya recibió los datos que autorizaste. Al desistir, el proceso se cierra y la entidad deja de evaluarlo.`
                : `Aún no hemos presentado tus datos a ${revoking.institution.name}. Al revocar se destruye la copia preparada para compartir.`}
            </p>
          </ConfirmSheet>
        )}
      </Screen>
    );
  }

  if (subView === "history") {
    return (
      <Screen className="v2-wide">
        <Header
          back
          onBack={() => setSubView("main")}
          title="Historial de búsquedas"
          subtitle="Cada búsqueda guarda la política que usó"
        />
        <div className="l-body">
          {view.run && (
            <Card>
              <div className="v2-card-head">
                <div>
                  <span className="l-overline">Estás viendo</span>
                  <h3>{fmtDateTime(view.run.createdAt)}</h3>
                </div>
                {view.run.id === data.run?.id && <Chip tone="blue">La más reciente</Chip>}
              </div>
              <Facts
                columns={3}
                items={[
                  { label: "Cumples", value: view.run.summary.eligible },
                  { label: "Brechas", value: view.run.summary.withGaps },
                  { label: "No aplican", value: view.run.summary.excluded },
                ]}
              />
              <span className="l-small">
                {view.run.requestedAmountCOP ? `${cop(view.run.requestedAmountCOP)} · ` : ""}
                {view.run.requestedTermMonths ? `${view.run.requestedTermMonths} meses · ` : ""}
                {plural(view.run.productsEvaluated, "producto evaluado", "productos evaluados")}
              </span>
            </Card>
          )}

          <Card>
            {history.failure ? (
              <Alert>{history.failure}</Alert>
            ) : historyItems.length === 0 ? (
              <Empty title="Aquí quedarán tus búsquedas">
                Cuando compares tu perfil con las políticas vigentes, guardaremos cada búsqueda aquí.
              </Empty>
            ) : (
              <div className="l-list" style={{ margin: "0 -16px" }}>
                {historyItems.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => openRun(item.id)}
                    aria-current={view.run?.id === item.id ? "true" : undefined}
                  >
                    <span className="l-grow">
                      <strong>
                        {fmtDateTime(item.createdAt)}
                        {item.id === data.run?.id ? " · más reciente" : ""}
                      </strong>
                      <small>
                        {plural(item.productsEvaluated, "producto", "productos")} · {item.summary.eligible} cumplen ·{" "}
                        {item.summary.withGaps} con brechas · {item.summary.excluded} no aplican
                      </small>
                    </span>
                    {view.run?.id === item.id ? <Chip tone="blue">Viendo</Chip> : <Icon name="chevron_right" />}
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Tip icon="info" title="¿Por qué cambian los resultados?">
            Las entidades actualizan sus políticas. Cada búsqueda guarda la versión que usó, para que puedas comparar.
          </Tip>
        </div>
      </Screen>
    );
  }

  return (
    <Screen className="v2-wide">
      <Header
        back="/app"
        title="Oportunidades"
        subtitle="Productos de aliados comparados con tu perfil"
      />
      <div className="l-body">
        <div className="v2-cols">
          <div className="v2-main">
            {!readiness.ready && (
              <Card>
                <div className="v2-card-head">
                  <div>
                    <h3>Antes de buscar</h3>
                    <p className="l-small">Sin estos datos no podemos compararte con ninguna política.</p>
                  </div>
                  <Chip tone="amber">{plural(readiness.missing.length, "pendiente", "pendientes")}</Chip>
                </div>
                <div className="l-list" style={{ margin: "0 -16px" }}>
                  {readiness.missing.map((item) => (
                    <ListRow
                      key={item.code}
                      icon={item.kind === "CONSENT" ? "verified_user" : "person"}
                      tone="amber"
                      title={item.label}
                      text={item.kind === "CONSENT" ? "Autorización" : "Perfil"}
                      href={readinessHref(item)}
                    />
                  ))}
                </div>
              </Card>
            )}

            <Card>
              <div className="v2-card-head">
                <div>
                  <h3>{data.run ? "Buscar de nuevo" : "Busca tus oportunidades"}</h3>
                  <p className="l-small">Opcional: dinos cuánto necesitas y a qué plazo para afinar el resultado.</p>
                </div>
              </div>
              <div className="v2-form-row">
                <Labeled label="Monto deseado">
                  <MoneyInput label="Monto deseado" value={amount} onChange={setAmount} placeholder="$ 0" />
                </Labeled>
                <Field label="Plazo en meses" hint={termValid ? undefined : "Entre 1 y 360."}>
                  <input
                    value={term}
                    inputMode="numeric"
                    maxLength={3}
                    placeholder="24"
                    onChange={(event) => setTerm(event.target.value.replace(/\D/g, ""))}
                  />
                </Field>
              </div>
              {run.failure && <Alert>{run.failure}</Alert>}
              <Button icon="search" disabled={!readiness.ready || !termValid || run.busy} onClick={execute}>
                {run.busy
                  ? "Comparando con las políticas…"
                  : data.run
                    ? "Buscar de nuevo"
                    : "Buscar oportunidades"}
              </Button>
              {!readiness.ready && (
                <span className="l-small">
                  Disponible cuando completes los {readiness.missing.length} datos de tu perfil.
                </span>
              )}
            </Card>

            {past?.run && (
              <div className="v2-banner">
                <Icon name="schedule" />
                <span className="l-grow">
                  <strong>Estás viendo la búsqueda del {fmtDateTime(past.run.createdAt)}</strong>
                  Sus resultados conservan la política que estaba vigente ese día.
                </span>
                <button type="button" className="v2-mini" onClick={() => setPast(null)}>
                  Ver la más reciente
                </button>
              </div>
            )}

            {view.run && (
              <>
                <Card className="tight">
                  <div className="l-row between">
                    <strong>{past ? "Resultados de esa búsqueda" : "Tus resultados"}</strong>
                    <span className="l-small">{fmtDateTime(view.run.createdAt)}</span>
                  </div>
                  <Facts
                    columns={3}
                    items={[
                      { label: "Cumples criterios", value: view.run.summary.eligible },
                      { label: "Con brechas", value: view.run.summary.withGaps },
                      { label: "No aplican hoy", value: view.run.summary.excluded },
                    ]}
                  />
                  <span className="l-small">
                    {plural(view.run.productsEvaluated, "producto evaluado", "productos evaluados")}
                    {view.run.requestedAmountCOP ? ` para ${cop(view.run.requestedAmountCOP)}` : ""}
                    {view.run.requestedTermMonths ? ` a ${view.run.requestedTermMonths} meses` : ""}.
                  </span>
                </Card>
                {action.failure && !revoking && <Alert>{action.failure}</Alert>}
                {view.results.length === 0 ? (
                  <Card>
                    <Empty title="Aún no hay productos para comparar" lufty>
                      Cuando una entidad aliada publique una política vigente, aparecerá aquí con su explicación.
                    </Empty>
                  </Card>
                ) : (
                  view.results.map((result, index) => (
                    <ResultCard
                      key={result.id}
                      result={result}
                      open={index === 0 || result.explanation.gaps.some((rule) => rule.completeHref)}
                      busy={action.busy}
                      onAuthorize={() => setAuthorizing(result)}
                      onRevoke={() => result.presentation && setRevoking(result.presentation)}
                    />
                  ))
                )}
              </>
            )}
          </div>

          <aside className="v2-side">
            <Card>
              <div className="v2-card-head">
                <div>
                  <h3>Datos que tú declaras</h3>
                  <p className="l-small">Edad, ubicación y antigüedad: varias políticas los piden.</p>
                </div>
                <Chip tone={declaredCount === 4 ? "green" : "amber"}>{declaredCount} de 4</Chip>
              </div>
              <div className="l-kv">
                <div>Fecha de nacimiento<strong>{fmtDate(declared.birthDate) || "Sin declarar"}</strong></div>
                <div>Departamento<strong>{declared.department ?? "Sin declarar"}</strong></div>
                <div>Ciudad<strong>{declared.city ?? "Sin declarar"}</strong></div>
                <div>Inicio de tu actividad<strong>{fmtDate(declared.activityStartDate) || "Sin declarar"}</strong></div>
              </div>
              <Button variant="secondary" href="/app/oportunidades/datos">
                {declaredCount ? "Actualizar mis datos" : "Completar mis datos"}
              </Button>
            </Card>

            <section className="l-stack">
              <div className="l-section-title"><h2 style={{ fontSize: 16 }}>Tu actividad</h2></div>
              <Card>
                <div className="l-list" style={{ margin: "0 -16px" }}>
                  <button
                    type="button"
                    style={{ width: "100%", textAlign: "left", background: "transparent", border: 0, cursor: "pointer" }}
                    onClick={() => setSubView("presentations")}
                  >
                    <span className="l-icon-box"><Icon name="description" size={20} /></span>
                    <span className="l-grow">
                      <strong>Mis presentaciones</strong>
                      <small>
                        {tracked.length === 0
                          ? "Aún no has presentado tu perfil a ninguna entidad"
                          : `${plural(tracked.length, "presentación", "presentaciones")}`}
                      </small>
                    </span>
                    <Icon name="chevron_right" size={18} />
                  </button>
                  <button
                    type="button"
                    style={{ width: "100%", textAlign: "left", background: "transparent", border: 0, cursor: "pointer" }}
                    onClick={() => setSubView("history")}
                  >
                    <span className="l-icon-box violet"><Icon name="schedule" size={20} /></span>
                    <span className="l-grow">
                      <strong>Historial de búsquedas</strong>
                      <small>
                        {historyItems.length === 0
                          ? "Aquí quedarán tus búsquedas"
                          : `${plural(history.data?.total ?? historyItems.length, "búsqueda", "búsquedas")} · la más reciente el ${fmtDate(historyItems[0].createdAt)}`}
                      </small>
                    </span>
                    <Icon name="chevron_right" size={18} />
                  </button>
                </div>
              </Card>
            </section>

            <Tip icon="verified_user" title="Sin promesas de aprobación">
              Comparamos tu perfil con los criterios que cada entidad publicó. No es una oferta ni una aprobación: la decisión final es de la entidad.
            </Tip>
          </aside>
        </div>
      </div>

      {authorizing && (
        <AuthorizeSheet
          result={authorizing}
          onClose={() => setAuthorizing(null)}
          onDone={async (presentation) => {
            setAuthorizing(null);
            setPresented(presentation);
            await refresh();
          }}
        />
      )}
      {revoking && (
        <ConfirmSheet
          title={revoking.status === "PRESENTADA" ? "¿Desistir de este proceso?" : "¿Revocar esta autorización?"}
          confirm={revoking.status === "PRESENTADA" ? "Sí, desistir" : "Sí, revocar"}
          danger
          busy={action.busy}
          failure={action.failure}
          onClose={() => setRevoking(null)}
          onConfirm={revoke}
        >
          <p>
            {revoking.status === "PRESENTADA"
              ? `${revoking.institution.name} ya recibió los datos que autorizaste. Al desistir, el proceso se cierra y la entidad deja de evaluarlo.`
              : `Aún no hemos presentado tus datos a ${revoking.institution.name}. Al revocar se destruye la copia preparada para compartir.`}
          </p>
        </ConfirmSheet>
      )}
    </Screen>
  );
}
